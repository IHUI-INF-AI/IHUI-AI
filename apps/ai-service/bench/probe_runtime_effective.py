# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""运行时生效值探针：回答「这台机器上这些能力到底开没开」。

前面各批的探针都在读代码文本 —— 它证明得了「代码里有读取点、默认值是什么」，
证明不了「部署配置有没有把它关掉」。台账写 default=true、代码默认 true、探针判
WIRED-FN，三项全绿，而 ``.env`` 里一行 ``X=false`` 就能让它实际不跑。这一类在
代码侧永远抓不到，只能拿运行时真值去对。

四列取证，一列判读：

- ``ledger_default``   台账声称的默认值
- ``settings_default`` pydantic 字段默认（settings 形态的代码真值）
- ``env_file``         ``.env`` 里的显式值（部署侧覆盖）
- ``effective``        运行时生效值（``.env`` 优先，其次 pydantic 默认）

判读：``MATCH`` / ``ENV-SAME`` / ``ENV-CONFLICT`` / ``LEDGER-GAP`` /
``NO-FIELD`` / ``NO-ENV``。

只读，不改任何配置。``ENV-CONFLICT`` 与 ``LEDGER-GAP`` 是两种真问题：
前者说明部署把台账说已开的能力关掉了（或反过来），后者说明台账跟代码默认值对不上。
"""

from __future__ import annotations

import argparse
import json
import os
import re
import sys
from dataclasses import dataclass
from typing import Any

from pydantic_core import PydanticUndefined

from app.core.env_flags import DEFAULTS as FLAG_DEFAULTS
from bench.probe_capability_wiring import APP_ROOT, load_py_files

#: 权威 .env 位置按本文件位置定位（与 app/core/config.py 的 ENV_FILE 同源口径），
#: 不按当前工作目录 —— 脚本从仓库根启动时 cwd 不是 apps/ai-service。
ENV_FILE = os.path.join(
    os.path.dirname(os.path.dirname(os.path.abspath(__file__))), ".env"
)

ON_WORDS = frozenset({"1", "true", "yes", "on"})
OFF_WORDS = frozenset({"0", "false", "no", "off"})
_ENV_KEY_RE = re.compile(r"[A-Za-z_][A-Za-z0-9_]*")

#: 抓「读 env 并给字面量默认值」的调用：os.environ.get("X", "y") / os.getenv("X", "y")。
#: 无默认值的调用（os.environ.get("X")）group(2) 为 None，记为「无默认」，不冒充空串。
#: ``\s*`` 允许跨行，默认值的字符类排除换行 —— 实测有大量 ``os.environ.get(`` 换行后
#: 才写 env 名与默认值的形态（如 agent_loop_v2 的世界状态开关），逐行扫会把它们全漏掉，
#: 表现为大批 NO-FIELD（第三十五批把 38 条从「判不出」拉回可对账，就是这个原因）。
ENV_READ_RE = re.compile(
    r"""os\.environ\.get\(\s*["']([A-Za-z_][A-Za-z0-9_]*)["']\s*(?:,\s*["']([^"'\n]*)["'])?\s*\)"""
    r"""|os\.getenv\(\s*["']([A-Za-z_][A-Za-z0-9_]*)["']\s*(?:,\s*["']([^"'\n]*)["'])?\s*\)"""
)

#: ``ANCHOR_CHECK_ENV = "AGENT_CONTEXT_ANCHOR_CHECK_ENABLED"`` 这类常量定义。
#: 本仓大量能力把 env 名存进模块级常量，读取时写 ``os.environ.get(CONST, "默认")`` ——
#: 只认字面量的扫描器对这些一律取不到（第三十六批把这一类补上）。
CONST_ENV_DEF_RE = re.compile(
    r"""^[ \t]*([A-Z][A-Z0-9_]*)[ \t]*=[ \t]*["']([A-Z][A-Z0-9_]*)["'][ \t]*$""",
    re.MULTILINE,
)

#: ``os.environ.get(CONST_NAME, "默认")`` —— 第一个参数是常量标识符而不是字面量。
VAR_READ_RE = re.compile(
    r"""(?:os\.environ\.get|os\.getenv)\(\s*([A-Z][A-Z0-9_]*)\s*(?:,\s*["']([^"'\n]*)["'])?\s*\)"""
)

#: ``_env_flag(CONST_NAME, default=False)`` —— 默认值不是写在读取点，而是写在
#: 包装函数的实参里（reranker.py 的 ``_env_flag`` 就是这一型）。只认名字里带
#: ``flag`` 的调用且第一个实参是常量，缩小误匹配面。
WRAPPER_FLAG_RE = re.compile(
    r"""\b\w*flag\w*\(\s*([A-Z][A-Z0-9_]*)\s*(?:,\s*default\s*=\s*)?(True|False)\s*\)""",
    re.IGNORECASE,
)


def normalize_flag(raw: str) -> str:
    """把布尔写法归一成 ON / OFF；非布尔值原样返回（数值阈值等）。"""
    text = (raw or "").strip().strip('"').strip("'").strip().lower()
    if text in ON_WORDS:
        return "ON"
    if text in OFF_WORDS:
        return "OFF"
    return text


def boolean_key(value: str) -> str:
    """布尔语义键：空串与各种 falsy 写法都归 OFF。

    只用于判「是否冲突」。不能直接改 ``normalize_flag``：那个还要服务
    ``effective`` 值，「取不到」必须是空串，不能被折成「关」。
    """
    norm = normalize_flag(value)
    return "OFF" if norm == "" else norm


#: 台账 ``default`` 列里可以确定是「布尔开关」的字面量。
#: 刻意不收 ``0``/``1``：在 ``tool_budget_*`` 族里 ``0`` 表示「这一维不拦」，
#: 是数值旋钮的「不限」，按布尔关去比会得出「关着」这种相反结论。
FLAG_LITERALS = frozenset({"true", "false", "on", "off", "yes", "no"})


def is_flag_value(value: str) -> bool:
    """台账 ``default`` 这一列是不是一个布尔开关的取值。

    台账里混着两类条目：布尔开关（``true``/``false``）和取值型旋钮
    （``60``、``server``、``100(MODE 未设置时不生效)``、``0`` 表示不限）。
    后者用真假去比没有意义，归到 KNOB 档，不算「判不出」。
    """
    text = (value or "").strip().strip('"').strip("'").lower()
    return text in FLAG_LITERALS


def parse_env_file(path: str) -> dict[str, str]:
    """读 .env 的显式键值；跳过注释/空行/非法键，键统一大写。

    多行值的续行不含 ``=``，会被 ``partition`` 挡掉；带引号的值只去一层引号由
    ``normalize_flag`` 负责，这里保留原文以便原样展示。
    """
    out: dict[str, str] = {}
    if not os.path.exists(path):
        return out
    with open(path, encoding="utf-8", errors="replace") as fh:
        for line in fh:
            stripped = line.strip()
            if not stripped or stripped.startswith("#") or "=" not in stripped:
                continue
            name, _, value = stripped.partition("=")
            name = name.strip()
            if not _ENV_KEY_RE.fullmatch(name):
                continue
            out[name.upper()] = value.strip()
    return out


@dataclass
class EffectiveRow:
    key: str
    env: str
    ledger_default: str
    settings_field: str = ""
    settings_default: str = ""
    code_default: str = ""
    code_seen: bool = False
    env_file: str = ""
    effective: str = ""
    verdict: str = ""

    def to_dict(self) -> dict[str, object]:
        return {
            "key": self.key,
            "env": self.env,
            "ledger_default": self.ledger_default,
            "settings_field": self.settings_field,
            "settings_default": self.settings_default,
            "code_default": self.code_default,
            "code_seen": self.code_seen,
            "env_file": self.env_file,
            "effective": self.effective,
            "verdict": self.verdict,
        }


def scan_env_defaults(files: dict[str, list[str]]) -> dict[str, list[str]]:
    """env 名 → 代码里出现过的默认值列表（去重前，保留重复以便判「多处一致」）。

    只收带字面量默认值的调用；``os.environ.get("X")`` 无默认的可读点收为空串，
    它意味着「不配置就是 None」，行为取决于调用方，不能算默认值。

    按整个文件拼接后扫描而不是逐行：``os.environ.get(`` 换行之后才写 env 名与
    默认值的写法在本仓很常见，逐行扫会整批漏掉（第三十五批的起因）。

    同时认两种取值形态：字面量（``os.environ.get("X", "y")``）与常量间接
    （``X_ENV = "X"`` 后 ``os.environ.get(X_ENV, "y")``）。常量间接在本仓是主流
    写法之一，只认字面量会让一整个品类落进「判不出」（第三十六批补上）。
    """
    out: dict[str, list[str]] = {}
    windows = ["\n".join(lines) for lines in files.values()]

    const_env: dict[str, str] = {}
    for window in windows:
        for match in CONST_ENV_DEF_RE.finditer(window):
            const_env[match.group(1)] = match.group(2)

    for window in windows:
        for match in ENV_READ_RE.finditer(window):
            name = (match.group(1) or match.group(3) or "").upper()
            if not name:
                continue
            raw = match.group(2) if match.group(1) else match.group(4)
            out.setdefault(name, []).append(raw if raw is not None else "")
        for match in VAR_READ_RE.finditer(window):
            env = const_env.get(match.group(1))
            if not env:
                continue
            raw = match.group(2)
            out.setdefault(env.upper(), []).append(raw if raw is not None else "")
        for match in WRAPPER_FLAG_RE.finditer(window):
            env = const_env.get(match.group(1))
            if not env:
                continue
            out.setdefault(env.upper(), []).append(match.group(2).lower())
    return out


def build_const_env(files: dict[str, list[str]]) -> dict[str, str]:
    """常量名 → env 名。``X_ENV = "SOME_FLAG"`` 这类定义的全仓映射。"""
    const_env: dict[str, str] = {}
    for lines in files.values():
        for match in CONST_ENV_DEF_RE.finditer("\n".join(lines)):
            const_env[match.group(1)] = match.group(2)
    return const_env


def _is_empty_guard(test: object, var: str) -> bool:
    """``test`` 是否在判「这个变量是 None 或空串」。

    只认这三种写法：``x is None`` / ``x == ""`` / ``not x.strip()``。
    不能只看「test 里出现了这个变量名」—— ``if raw: return True`` 是「有值才为真」，
    语义正好相反，放过会把整批结论翻面。
    """
    import ast

    for node in ast.walk(test):  # type: ignore[arg-type]
        if isinstance(node, ast.Compare):
            left = node.left
            if isinstance(left, ast.Name) and left.id == var:
                if any(isinstance(op, (ast.Is, ast.IsNot, ast.Eq, ast.NotEq)) for op in node.ops):
                    return True
        elif isinstance(node, ast.UnaryOp) and isinstance(node.op, ast.Not):
            inner = node.operand
            if isinstance(inner, ast.Call):
                func = inner.func
                if isinstance(func, ast.Attribute) and func.attr == "strip":
                    base = func.value
                    if isinstance(base, ast.Name) and base.id == var:
                        return True
    return False


def scan_function_empty_defaults(
    files: dict[str, list[str]], const_env: dict[str, str]
) -> dict[str, str]:
    """从函数体推断：这个 env 没配或配成空串时，函数返回真还是假。

    有些开关不把默认值写在读取点上，而是写在函数体里的早退分支：

        raw = (env or os.environ).get(SNAPSHOT_FENCE_ENABLED_ENV)
        if raw is None or not raw.strip():
            return True

    这一型用抽象语法树解，比正则稳，也不会误判「返回的是形参」的那一类
    （``reranker._env_flag`` 的 ``return default``，默认值随调用点变）。

    这是从代码现解析出来的，不是另抄一份默认值表：函数体一改，下一次扫描跟着变。
    """
    import ast

    out: dict[str, str] = {}
    for lines in files.values():
        source = "\n".join(lines)
        if ".get(" not in source:
            continue
        try:
            tree = ast.parse(source)
        except SyntaxError:
            continue
        for node in ast.walk(tree):
            if not isinstance(node, ast.FunctionDef):
                continue
            # 变量名 → env 名：只看 `.get(<大写常量>)` 赋值，且该常量确实映射到 env
            var_env: dict[str, str] = {}
            for sub in ast.walk(node):
                if not isinstance(sub, ast.Assign) or len(sub.targets) != 1:
                    continue
                target, value = sub.targets[0], sub.value
                if not isinstance(target, ast.Name) or not isinstance(value, ast.Call):
                    continue
                func = value.func
                if not (isinstance(func, ast.Attribute) and func.attr == "get"):
                    continue
                if not value.args or not isinstance(value.args[0], ast.Name):
                    continue
                env = const_env.get(value.args[0].id)
                if env:
                    var_env[target.id] = env
            if not var_env:
                continue
            for sub in ast.walk(node):
                if not isinstance(sub, ast.If):
                    continue
                names = {n.id for n in ast.walk(sub.test) if isinstance(n, ast.Name)}
                hit = next(
                    (var_env[n] for n in names if n in var_env and _is_empty_guard(sub.test, n)),
                    None,
                )
                if not hit:
                    continue
                for stmt in sub.body:
                    if isinstance(stmt, ast.Return) and isinstance(stmt.value, ast.Constant):
                        value = stmt.value.value
                        if isinstance(value, bool):
                            out[hit.upper()] = "true" if value else "false"
    return out


def classify(row: EffectiveRow) -> str:
    """判读一行：部署显式值 > pydantic 字段默认 > 代码字面量默认，逐层降级。"""
    if not row.env:
        return "NO-ENV"
    if not is_flag_value(row.ledger_default):
        # 台账这一条记的是数值或枚举（``60``、``server``、``100(MODE 未设置时不生效)``），
        # 不是布尔开关 —— 用真假去比它没有意义，单独成档，不算「判不出」。
        return "KNOB"
    if row.env_file:
        same = boolean_key(row.env_file) == boolean_key(row.ledger_default)
        return "ENV-SAME" if same else "ENV-CONFLICT"
    if row.settings_field:
        same = normalize_flag(row.settings_default) == normalize_flag(row.ledger_default)
        return "MATCH" if same else "LEDGER-GAP"
    if row.code_seen:
        if " | " in row.code_default:
            return "MULTI-DEFAULT"
        if not row.code_default.strip():
            # 代码里有读取点，但读到的默认值是空串 —— 空串本身不含语义，真实默认
            # 由调用方决定：provider_capability_snapshot.fence_enabled 空串返回 True
            # （默认开），reranker._env_flag 空串返回 False（默认关）。
            # 静态扫不出「空串在那一支里等于几」，不猜，单独成档。
            return "WRAPPER"
        same = boolean_key(row.code_default) == boolean_key(row.ledger_default)
        return "CODE-MATCH" if same else "CODE-GAP"
    return "NO-FIELD"


def collect(
    only: str | None = None, files: dict[str, list[str]] | None = None
) -> list[EffectiveRow]:
    """对台账每一条取「代码默认 / .env 覆盖 / 生效值」三列。

    取不到 Settings 会向上抛 —— 调用方据此判未判定，不回落成「全部 NO-FIELD」
    冒充已经查过。``files`` 可由调用方传入已扫好的源码表，避免重复遍历。
    """
    from app.core.capability_matrix import get_capability_matrix
    from app.core.config import Settings

    model_fields = Settings.model_fields
    env_map = parse_env_file(ENV_FILE)
    source = files if files is not None else load_py_files(APP_ROOT)
    code_defaults = scan_env_defaults(source)
    empty_defaults = scan_function_empty_defaults(source, build_const_env(source))
    rows: list[EffectiveRow] = []
    for item in get_capability_matrix():
        key = str(item.get("key") or "")
        if only and key != only:
            continue
        env = str(item.get("env") or "")
        row = EffectiveRow(
            key=key,
            env=env,
            ledger_default=str(item.get("default") or ""),
        )
        if env:
            env_name = env.strip().upper()
            field_name = env.strip().lower()
            info = model_fields.get(field_name)
            if info is not None:
                row.settings_field = field_name
                raw: Any = info.default
                row.settings_default = "" if raw is PydanticUndefined else str(raw)
            hits = code_defaults.get(env_name, [])
            # 先按布尔语义归一再判「多值」：`""` 与 `"false"` 在
            # `in ("1","true","yes","on")` 判定下等价（都是关），写不一样但意思一样，
            # 判成 MULTI-DEFAULT 是误报（第三十六批自查纠偏）。
            distinct = sorted({boolean_key(value) for value in hits})
            if distinct:
                # 代码里确实有这个 env 的读取点 —— 与「取到默认值」是两件事。
                # `os.environ.get(X, "")` 这种写法默认值就是空串（语义是「不设=关」），
                # 若只看 code_default 非空会把它当「没扫到」，又把一批打成判不出。
                row.code_seen = True
            if len(distinct) == 1:
                # 取第一个非空值做代表：hits 常是 ``["", "false"]``（一处无默认、
                # 一处显式 false），取 hits[0] 会拿到空串，判读时「有代码默认值」
                # 这一支就进不去，整条形同没扫到（第三十七批自查纠偏）。
                meaningful = [value for value in hits if value.strip()]
                row.code_default = meaningful[0] if meaningful else (hits[0] if hits else "")
            elif len(distinct) > 1:
                # 归一后仍不同 —— 行为确实取决于走哪条调用路径，原样并列出来。
                row.code_default = " | ".join(sorted(set(hits)))
            if not row.code_default and env_name in FLAG_DEFAULTS:
                # 已迁到 app/core/env_flags 的开关：默认值只在 DEFAULTS 里写一次，
                # 代码里不再有字面量，探针必须读同一张表才知道它默认是什么。
                row.code_default = FLAG_DEFAULTS[env_name]
                row.code_seen = True
            if not row.code_default and env_name in empty_defaults:
                # 默认值写在函数体的早退分支里（`if raw is None or not raw.strip():
                # return True`）。这一支从代码现解析，不靠人工登记。
                row.code_default = empty_defaults[env_name]
                row.code_seen = True
            row.env_file = env_map.get(env_name, "")
            if row.env_file:
                row.effective = row.env_file
            elif row.settings_field:
                row.effective = row.settings_default
            elif row.code_default and " | " not in row.code_default:
                row.effective = row.code_default
            else:
                # 纯 env 型且 .env 未设、代码里又无唯一字面量默认：
                # 生效值取不到，留空表示「未取到」，不拿台账冒充实测。
                row.effective = ""
        row.verdict = classify(row)
        rows.append(row)
    return rows


def summarize(rows: list[EffectiveRow]) -> dict[str, int]:
    counts: dict[str, int] = {}
    for row in rows:
        counts[row.verdict] = counts.get(row.verdict, 0) + 1
    return counts


def effective_on_off(rows: list[EffectiveRow]) -> tuple[int, int, int]:
    """返回（判定为 ON 的条数，判定为 OFF 的条数，判不出的条数）。"""
    on = off = unknown = 0
    for row in rows:
        norm = normalize_flag(row.effective)
        if norm == "ON":
            on += 1
        elif norm == "OFF":
            off += 1
        else:
            unknown += 1
    return on, off, unknown


def render_text(rows: list[EffectiveRow]) -> str:
    counts = summarize(rows)
    on, off, unknown = effective_on_off(rows)
    lines = [
        "# 运行时生效值",
        "",
        f"台账 {len(rows)} 条；生效值判读 ON {on} 条 / OFF {off} 条 / 判不出 {unknown} 条。",
        "",
        "## 判读分布",
        "",
    ]
    for verdict in sorted(counts):
        lines.append(f"- {verdict}: {counts[verdict]}")
    conflicts = [r for r in rows if r.verdict == "ENV-CONFLICT"]
    gaps = [r for r in rows if r.verdict == "LEDGER-GAP"]
    multi = [r for r in rows if r.verdict == "MULTI-DEFAULT"]
    codegaps = [r for r in rows if r.verdict == "CODE-GAP"]
    lines.extend(["", f"## 部署覆盖与台账相反（{len(conflicts)} 条）", ""])
    if conflicts:
        for r in conflicts:
            lines.append(
                f"- `{r.key}`：台账 {r.ledger_default!r} → .env {r.env_file!r}"
                f"（{r.env}）"
            )
    else:
        lines.append("无。")
    lines.extend(["", f"## 台账与代码默认不一致（{len(gaps)} 条）", ""])
    if gaps:
        for r in gaps:
            lines.append(
                f"- `{r.key}`：台账 {r.ledger_default!r} vs "
                f"`Settings.{r.settings_field}` {r.settings_default!r}"
            )
    else:
        lines.append("无。")
    lines.extend(["", f"## 同一 env 多个不同默认值（{len(multi)} 条）", ""])
    if multi:
        for r in multi:
            lines.append(f"- `{r.key}`（{r.env}）：{r.code_default}")
    else:
        lines.append("无。")
    lines.extend(["", f"## 台账与代码字面量默认不一致（{len(codegaps)} 条）", ""])
    if codegaps:
        for r in codegaps:
            lines.append(f"- `{r.key}`（{r.env}）：台账 {r.ledger_default!r} vs 代码 {r.code_default!r}")
    else:
        lines.append("无。")
    return "\n".join(lines)


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description="对账运行时生效值：代码默认 / .env / 生效")
    parser.add_argument("--json", action="store_true", help="输出 JSON 而不是 Markdown")
    parser.add_argument("--only", type=str, default=None, help="只看某一条 key")
    args = parser.parse_args(argv)

    try:
        rows = collect(only=args.only)
    except Exception as exc:  # noqa: BLE001 - 取不到 Settings 或台账 ⇒ 未判定
        print(f"运行时生效值取不到，判未判定：{exc}", file=sys.stderr)
        return 2

    if args.json:
        print(
            json.dumps(
                {
                    "total": len(rows),
                    "counts": summarize(rows),
                    "rows": [row.to_dict() for row in rows],
                },
                ensure_ascii=False,
                indent=2,
            )
        )
    else:
        print(render_text(rows))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
