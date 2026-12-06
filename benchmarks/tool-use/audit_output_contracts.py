# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""返回契约审计（B02 前置,2026-12-06）。

outputSchema 的价值是"把返回结构写成契约"，前提是**结构本来就稳定**。结构还在漂的
工具补 outputSchema，等于把漂移文档化、再让模型按文档去解析一个不按文档来的返回值，
比不补更糟。

本审计器用 AST 静态扫 `_TOOL_HANDLERS` 的函数体：收集每个 `return {...}` 字面量的键，
把 `return var` / `return await ...` 记成 unknown。输出三种档位：
  stable    全是字面量、失败分支都带原因 —— 可以补 outputSchema
  drifting  有失败分支缺原因，或有非字面量返回 —— 先统一
  opaque    unknown 返回占多数 —— 人工确认后才能补

口径修订（2026-12-06）：`ok` 已由 `call_tool` 出口的 `_normalize_tool_envelope`
100% 保证（`apps/ai-service/tests/test_tool_envelope_normalize.py` 钉住），
handler 字面量没写 `ok` 不再是漂移，只记 `envelope_provided` 计数，
并把 `ok` 强制并入 required —— 出口一定给，契约里就该写。真正要拦的只剩
两件：`ok=False` 却不带失败原因（调用方拿不到为什么）、非字面量返回（结构不可知）。
"""

from __future__ import annotations

import argparse
import ast
import importlib
import inspect
import json
import sys
import textwrap
import types
from pathlib import Path
from typing import Any

sys.path.insert(0, str(Path(__file__).resolve().parents[2] / "apps" / "ai-service"))

from app.services.mcp_server import _TOOL_HANDLERS  # noqa: E402


def _function_node(source: str) -> ast.AST | None:
    try:
        tree = ast.parse(source)
    except SyntaxError:
        return None
    for node in ast.walk(tree):
        if isinstance(node, (ast.FunctionDef, ast.AsyncFunctionDef)):
            return node
    return None


def _dict_entries(node: ast.AST) -> dict[str, ast.AST] | None:
    """dict 字面量的 键→值节点。

    `**spread` 的内容静态不可知，直接跳过、不据此判"缺 ok"（信封键必须显式写才可信）；
    非字符串键返回 None。旧实现一见 spread 就判 None，于是 `search_codebase` 这种
    "主返回带 ok、只多一处条件展开"的工具被误记成非字面量返回。
    """
    if not isinstance(node, ast.Dict):
        return None
    entries: dict[str, ast.AST] = {}
    for key, value in zip(node.keys, node.values):
        if key is None:
            continue
        if isinstance(key, ast.Constant) and isinstance(key.value, str):
            entries[key.value] = value
        else:
            return None
    return entries


# `**某名` 展开、且该名可追到"恒带失败原因"的构造器 —— 这类展开不判"缺原因"。
# 每条都必须指向实据（构造器 + 保证字段），不是凭印象放行；故意只收被审计器实际撞到的
# 那几个名字，新增名字前先读那个构造器确认 error/errorCode/code/reason 之一恒在。
_REASON_SPREAD_SOURCES: dict[str, str] = {
    # tool_surface.capability_denial(): 恒带 error + errorCode（能力门具名拒绝体）
    # app.services.mcp_server._cursorignore_denial(): 恒带 error + errorCode
    "denied": "capability_denial / _cursorignore_denial（恒带 error+errorCode）",
    # capability_denial() 返回值在 get_tool_schema 里叫 _denial
    "_denial": "capability_denial（恒带 error+errorCode）",
    # tool_image_delivery.prepare_image_file() 的错误位: 每个分支都带 error + errorCode
    "error": "prepare_image_file 错误位（每个分支恒带 error+errorCode）",
}


def _spread_names(node: ast.AST) -> set[str]:
    """dict 字面量里 `**name` 展开的变量名（`**x or {}` 也认 x）。"""
    if not isinstance(node, ast.Dict):
        return set()
    names: set[str] = set()
    for key, value in zip(node.keys, node.values):
        if key is not None:
            continue
        inner = value
        if isinstance(inner, ast.BoolOp):
            inner = inner.values[0]
        if isinstance(inner, ast.Name):
            names.add(inner.id)
    return names


def _is_false(node: ast.AST | None) -> bool:
    return isinstance(node, ast.Constant) and node.value is False


def _iter_own_returns(node: ast.AST):
    """只遍历本函数自己的 return。

    `ast.walk` 会钻进嵌套函数（`search_codebase` 里 `_semantic_leg`/`_keyword_leg`
    各有自己的返回 dict），把腿结构当成工具出参判"缺 ok"——那是误报，曾让该工具
    带着 10 条假缺口进 drifting。进到嵌套函数/类就停。
    """
    for child in ast.iter_child_nodes(node):
        if isinstance(child, (ast.FunctionDef, ast.AsyncFunctionDef, ast.Lambda, ast.ClassDef)):
            continue
        if isinstance(child, ast.Return):
            yield child
            continue
        yield from _iter_own_returns(child)


def _iter_own_nodes(node: ast.AST):
    """本函数自己的节点；进到嵌套函数/类就停（它们的 return 不是工具出参）。"""
    for child in ast.iter_child_nodes(node):
        if isinstance(child, (ast.FunctionDef, ast.AsyncFunctionDef, ast.Lambda, ast.ClassDef)):
            continue
        yield child
        yield from _iter_own_nodes(child)


def _assigned_dicts(node: ast.AST) -> dict[str, list[ast.Dict]]:
    """本函数内 `name = {...}` 的赋值表；同名多次赋值保留全部，供"唯一性"判断。"""
    out: dict[str, list[ast.Dict]] = {}
    for child in _iter_own_nodes(node):
        target: ast.AST | None = None
        value: ast.AST | None = None
        if isinstance(child, ast.Assign) and len(child.targets) == 1:
            target, value = child.targets[0], child.value
        elif isinstance(child, ast.AnnAssign) and child.value is not None:
            target, value = child.target, child.value
        if not isinstance(target, ast.Name) or not isinstance(value, ast.Dict):
            continue
        out.setdefault(target.id, []).append(value)
    return out


_MAX_FOLLOW_DEPTH = 3


def _local_functions(node: ast.AST) -> dict[str, ast.AST]:
    """函数体内定义的局部函数（`_err` 这类恒带原因的构造器）。

    刻意不用 `_iter_own_nodes`：它进到嵌套函数就停，而这里要的正是那些嵌套函数本身。
    """
    out: dict[str, ast.AST] = {}
    for child in ast.walk(node):
        if child is node:
            continue
        if isinstance(child, (ast.FunctionDef, ast.AsyncFunctionDef)):
            out.setdefault(child.name, child)
    return out


def _local_imports(node: ast.AST) -> dict[str, tuple[int, str, str]]:
    """本函数体内的 `from X import name [as alias]`：别名 → (level, module, 原名)。

    `run_in_background`/`sandbox_session` 这类 handler 刻意把重依赖放在函数内 import
    （避免模块加载就拉起重依赖），结果既不在 `__globals__` 也不在闭包里，静态解析
    必须自己认这层。
    """
    out: dict[str, tuple[int, str, str]] = {}
    for child in _iter_own_nodes(node):
        if not isinstance(child, ast.ImportFrom):
            continue
        module = child.module or ""
        for alias in child.names:
            out[alias.asname or alias.name] = (child.level or 0, module, alias.name)
    return out


def _resolve_local_import(
    spec: tuple[int, str, str], module_name: str
) -> types.FunctionType | None:
    """把局部 import 解析成真函数；解析不到或不是函数就返回 None。"""
    level, module, name = spec
    if level:
        # `from .x import y`：按调用方模块名回退对应层数
        parts = module_name.split(".")
        if level - 1 >= len(parts):
            return None
        base = ".".join(parts[: len(parts) - level])
        target = f"{base}.{module}" if module else base
    else:
        target = module
    try:
        mod = importlib.import_module(target)
    except Exception:
        return None
    obj = getattr(mod, name, None)
    return obj if isinstance(obj, types.FunctionType) else None


def _callee_ast(
    call: ast.Call,
    *,
    local_funcs: dict[str, ast.AST],
    globals_map: dict[str, Any],
    closure_map: dict[str, Any] | None = None,
    local_imports: dict[str, tuple[int, str, str]] | None = None,
    module_name: str = "",
) -> ast.AST | None:
    """`return _helper(...)` 的被调函数源码节点，按四层找：
    局部 def → 闭包变量 → 同模块顶层函数 → 函数内 import。

    303 处未知返回里 276 处是这种"handler 只做转发"的形态，结构就在被调函数里。
    解析不到（方法调用、动态派发）就返回 None，交回 unknown 计数。
    """
    f = call.func
    if not isinstance(f, ast.Name):
        return None
    hit = local_funcs.get(f.id)
    if hit is not None:
        return hit
    # 工厂返回的闭包里，`_bad`/`_fail` 这类是外层函数的局部 def，
    # handler 自己的 AST 里看不到定义，但 `func.__closure__` 握着真函数对象。
    for source in (closure_map or {}, globals_map):
        obj = source.get(f.id)
        if isinstance(obj, types.FunctionType):
            try:
                return _function_node(textwrap.dedent(inspect.getsource(obj)))
            except (OSError, TypeError):
                continue
    spec = (local_imports or {}).get(f.id)
    if spec is not None:
        obj = _resolve_local_import(spec, module_name)
        if obj is not None:
            try:
                return _function_node(textwrap.dedent(inspect.getsource(obj)))
            except (OSError, TypeError):
                return None
    return None


def _closure_map(func: Any) -> dict[str, Any]:
    """把函数的闭包变量取成 {名字: 对象}（取不到就空表）。"""
    try:
        if func.__closure__ is None:
            return {}
        return {
            str(name): cell.cell_contents
            for name, cell in zip(func.__code__.co_freevars, func.__closure__)
        }
    except (ValueError, AttributeError):
        return {}


def _scan_node(
    node: ast.AST,
    *,
    globals_map: dict[str, Any],
    closure_map: dict[str, Any] | None = None,
    module_name: str = "",
    depth: int = 0,
    seen: frozenset[int] = frozenset(),
) -> dict[str, Any]:
    """扫一个函数节点的 return 字面量；`return _helper(...)` 递归追进被调函数。"""
    local_funcs = _local_functions(node)
    local_imports = _local_imports(node)
    assigned = _assigned_dicts(node)
    literal = 0
    unknown = 0
    missing_ok = 0
    false_without_reason = 0
    reason_via_spread = 0
    followed = 0
    keys_union: set[str] = set()
    key_sets: list[set[str]] = []

    def _merge(sub: dict[str, Any]) -> None:
        nonlocal literal, unknown, missing_ok, false_without_reason, reason_via_spread
        literal += sub["literal"]
        unknown += sub["unknown"]
        missing_ok += sub["missing_ok"]
        false_without_reason += sub["false_without_reason"]
        reason_via_spread += sub["reason_via_spread"]
        keys_union.update(sub["keys_union"])
        key_sets.extend(sub["key_sets"])

    def _follow(expr: ast.AST) -> bool:
        """尝试把表达式当"调用"追进去；成功合并返回 True。"""
        nonlocal followed
        call = expr
        if isinstance(call, ast.Await):
            call = call.value
        if isinstance(call, ast.BoolOp):
            hit = False
            for branch in call.values:
                hit = _follow(branch) or hit
            return hit
        if not isinstance(call, ast.Call) or depth >= _MAX_FOLLOW_DEPTH:
            return False
        target = _callee_ast(
            call,
            local_funcs=local_funcs,
            globals_map=globals_map,
            closure_map=closure_map,
            local_imports=local_imports,
            module_name=module_name,
        )
        if target is None or id(target) in seen:
            return False
        sub = _scan_node(
            target,
            globals_map=globals_map,
            closure_map=closure_map,
            module_name=module_name,
            depth=depth + 1,
            seen=seen | {id(target)},
        )
        if sub["literal"] == 0:
            # 被调函数自己也没有字面量返回，别把它的 unknown 当成本函数的
            return False
        _merge(sub)
        followed += 1
        return True

    for child in _iter_own_returns(node):
        if child.value is None:
            continue
        dict_node = child.value
        entries = _dict_entries(child.value)
        if entries is None and isinstance(child.value, ast.Name):
            # `payload = {...}; ...; return payload`：唯一赋值且是 dict 字面量时按字面量判。
            candidates = assigned.get(child.value.id) or []
            if len(candidates) == 1:
                dict_node = candidates[0]
                entries = _dict_entries(dict_node)
        if entries is None:
            if not _follow(child.value):
                unknown += 1
            continue
        literal += 1
        keys_union |= set(entries)
        key_sets.append(set(entries))
        if "ok" not in entries:
            missing_ok += 1
            continue
        # 失败信封:ok=False 必须带原因,否则调用方拿不到为什么。
        # 原因可以是人读(`error`/`message`)也可以是机器读(`errorCode`/`code`/`reason`)——
        # 判据的本质是"有没有告诉调用方为什么",不是"字段叫什么名字"。
        if _is_false(entries.get("ok")) and not any(
            key in entries for key in ("error", "message", "errorCode", "code", "reason")
        ):
            if _spread_names(dict_node) & set(_REASON_SPREAD_SOURCES):
                # 原因由 `**denied` 一类展开带入（构造器已验恒带 error/errorCode）。
                reason_via_spread += 1
            else:
                false_without_reason += 1
    return {
        "literal": literal,
        "unknown": unknown,
        "missing_ok": missing_ok,
        "false_without_reason": false_without_reason,
        "reason_via_spread": reason_via_spread,
        "followed": followed,
        "keys_union": keys_union,
        "key_sets": key_sets,
    }


def scan_handler(func: Any) -> dict[str, Any]:
    try:
        # 闭包/工厂返回的 handler 源码带前导缩进,ast.parse 会直接 IndentationError
        # (browser/computer/terminal 一族 37 枚曾因此全被记成 ast-failed)。
        source = textwrap.dedent(inspect.getsource(func))
    except (OSError, TypeError):
        return {
            "tier": "opaque",
            "reason": "source-unavailable",
            "keys": [],
            "required": [],
            "literal": 0,
            "unknown": 0,
            "envelope_provided": 0,
            "reason_via_spread": 0,
            "followed_callees": 0,
        }
    node = _function_node(source)
    if node is None:
        return {
            "tier": "opaque",
            "reason": "ast-failed",
            "keys": [],
            "required": [],
            "literal": 0,
            "unknown": 0,
            "envelope_provided": 0,
            "reason_via_spread": 0,
            "followed_callees": 0,
        }
    acc = _scan_node(
        node,
        globals_map=getattr(func, "__globals__", {}),
        closure_map=_closure_map(func),
        module_name=getattr(func, "__module__", "") or "",
    )
    literal = acc["literal"]
    unknown = acc["unknown"]
    missing_ok = acc["missing_ok"]
    false_without_reason = acc["false_without_reason"]
    reason_via_spread = acc["reason_via_spread"]
    keys_union = acc["keys_union"]
    key_sets = acc["key_sets"]
    if literal == 0:
        return {
            "tier": "opaque",
            "reason": "no-literal-return",
            "keys": sorted(keys_union),
            "required": [],
            "literal": literal,
            "unknown": unknown,
            "envelope_provided": missing_ok,
            "reason_via_spread": reason_via_spread,
            "followed_callees": acc["followed"],
        }
    # required = 所有字面量返回键集的交集（每个分支都一定有的键）；只在 unknown==0 时可信。
    # `ok` 恒并入：出口 `_normalize_tool_envelope` 一定补，契约必须写。
    common = set.intersection(*key_sets) if key_sets else set()
    if unknown == 0:
        required = sorted(common | {"ok", "tool"})
    else:
        required = []
    # 判据只看两件事:失败分支必须带原因;返回结构必须静态可知。
    # "成功分支比失败分支多业务字段"是正常形态,不再算漂移;
    # "handler 字面量没写 ok"由出口统一补齐,记 envelope_provided 只作观测。
    if false_without_reason == 0 and unknown == 0:
        return {
            "tier": "stable",
            "reason": "",
            "keys": sorted(keys_union | {"ok"}),
            "required": required,
            "literal": literal,
            "unknown": unknown,
            "envelope_provided": missing_ok,
            "reason_via_spread": reason_via_spread,
            "followed_callees": acc["followed"],
        }
    reasons = []
    if false_without_reason:
        reasons.append(f"ok=False 缺原因 ×{false_without_reason}")
    if unknown:
        reasons.append(f"非字面量返回 ×{unknown}")
    return {
        "tier": "drifting",
        "reason": "；".join(reasons),
        "keys": sorted(keys_union | {"ok"}),
        "required": required,
        "literal": literal,
        "unknown": unknown,
        "envelope_provided": missing_ok,
        "reason_via_spread": reason_via_spread,
        "followed_callees": acc["followed"],
    }


def build_report() -> dict[str, Any]:
    tools: dict[str, Any] = {}
    tiers: dict[str, list[str]] = {"stable": [], "drifting": [], "opaque": []}
    for name, func in sorted(_TOOL_HANDLERS.items()):
        info = scan_handler(func)
        tools[name] = info
        tiers[info["tier"]].append(name)
    return {
        "schema": "ihui-tool-output-contracts/1",
        "tool_count": len(tools),
        "tiers": {key: len(value) for key, value in tiers.items()},
        "stable_tools": tiers["stable"],
        "tools": tools,
    }


def render_md(report: dict[str, Any]) -> str:
    lines = [
        "# 工具返回契约审计",
        "",
        f"- 工具总数：{report['tool_count']}",
        f"- 结构稳定（可补 outputSchema）：{report['tiers']['stable']}",
        f"- 结构漂移（先统一信封）：{report['tiers']['drifting']}",
        f"- 无法静态判定：{report['tiers']['opaque']}",
        "",
        "## 结构稳定的工具",
        "",
    ]
    for name in report["stable_tools"]:
        lines.append(f"- `{name}`：{', '.join(report['tools'][name]['keys'])}")
    return "\n".join(lines)


def main() -> int:
    parser = argparse.ArgumentParser(description="工具返回契约审计")
    parser.add_argument("--json", type=Path)
    parser.add_argument("--md", type=Path)
    parser.add_argument("--quiet", action="store_true")
    args = parser.parse_args()
    report = build_report()
    if args.json:
        args.json.parent.mkdir(parents=True, exist_ok=True)
        args.json.write_text(json.dumps(report, ensure_ascii=False, indent=2), encoding="utf-8")
    if args.md:
        args.md.parent.mkdir(parents=True, exist_ok=True)
        args.md.write_text(render_md(report), encoding="utf-8")
    if not args.quiet:
        print(
            f"[output-contracts] 总数 {report['tool_count']} / stable {report['tiers']['stable']} / "
            f"drifting {report['tiers']['drifting']} / opaque {report['tiers']['opaque']}"
        )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
