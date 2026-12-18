# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""返回契约审计的三处判据修正守卫（2026-12-06）。

三处修正都源于"量具与真实运行时契约脱节"，而不是工具缺陷：
  ① `ok` 由 `call_tool` 出口 `_normalize_tool_envelope` 100% 补齐（有
     `apps/ai-service/tests/test_tool_envelope_normalize.py` 钉住），
     handler 字面量没写 `ok` 不该再判漂移；
  ② 失败原因可以机器读（`errorCode`/`code`/`reason`），判据不该只认 `error`/`message`；
  ③ 工厂返回的 handler 源码带前导缩进，`ast.parse` 直接 IndentationError，
     37 枚 browser/computer/terminal 工具曾因此全被记成 `ast-failed`。

另加两条：
  ④ `**denied` 一类展开若已验构造器恒带原因，不判"缺原因"（白名单每条指向实据）；
  ⑤ `return _helper(...)` 这种"handler 只做转发"，递归追进被调函数看字面量。
"""

from __future__ import annotations

import ast
import textwrap
from pathlib import Path
import sys

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from audit_output_contracts import (  # noqa: E402
    _REASON_SPREAD_SOURCES,
    _scan_node,
    scan_handler,
)


def _fn(source: str):
    """把源码字符串编成真函数（scan_handler 要靠 getsource，故写进模块级临时对象）。"""
    module = ast.parse(source)
    assert len(module.body) == 1
    node = module.body[0]
    assert isinstance(node, (ast.FunctionDef, ast.AsyncFunctionDef))
    return node


def _scan_source(source: str, globals_map: dict | None = None) -> dict:
    node = _fn(textwrap.dedent(source))
    return _scan_node(node, globals_map=globals_map or {})


def test_reason_via_error_code_counts_as_reason():
    """`ok=False` + `errorCode` 是机器可读原因，不算漂移。"""
    acc = _scan_source(
        """
        def handler(arguments):
            if not arguments:
                return {"tool": "x", "ok": False, "errorCode": "PATH_DENIED"}
            return {"tool": "x", "ok": True}
        """
    )
    assert acc["false_without_reason"] == 0


def test_reason_via_code_and_reason_also_count():
    for key in ("code", "reason", "message", "error"):
        acc = _scan_source(
            f"""
            def handler(arguments):
                return {{"tool": "x", "ok": False, "{key}": "为什么呢"}}
            """
        )
        assert acc["false_without_reason"] == 0, key


def test_false_without_any_reason_still_flagged():
    """真缺陷必须仍然被拦：ok=False 连一个原因字段都没有。"""
    acc = _scan_source(
        """
        def handler(arguments):
            return {"tool": "x", "ok": False, "path": arguments.get("p")}
        """
    )
    assert acc["false_without_reason"] == 1


def test_spread_denied_whitelisted():
    """`**denied` 展开已验恒带 error+errorCode，不判缺原因，但计数可观测。"""
    assert "denied" in _REASON_SPREAD_SOURCES
    acc = _scan_source(
        """
        def handler(arguments):
            denied = _cursorignore_denial(arguments.get("p"))
            if denied is not None:
                return {"tool": "x", "ok": False, **denied}
            return {"tool": "x", "ok": True}
        """
    )
    assert acc["false_without_reason"] == 0
    assert acc["reason_via_spread"] == 1


def test_spread_not_in_whitelist_still_flagged():
    """不在白名单里的展开不放行 —— 白名单是逐条验过的，不是"有展开就免"。"""
    acc = _scan_source(
        """
        def handler(arguments):
            mystery = arguments.get("m") or {}
            return {"tool": "x", "ok": False, **mystery}
        """
    )
    assert acc["false_without_reason"] == 1


def test_follow_local_callee():
    """`return _err(...)` 追进局部函数，看它的字面量返回。"""
    acc = _scan_source(
        """
        def handler(arguments):
            def _err(code, msg):
                return {"tool": "x", "ok": False, "errorCode": code, "error": msg}

            if not arguments:
                return _err("BAD", "缺参数")
            return {"tool": "x", "ok": True}
        """
    )
    assert acc["literal"] == 2
    assert acc["unknown"] == 0
    assert acc["false_without_reason"] == 0


def test_follow_module_callee():
    """`return helper(...)` 追进同模块函数。"""

    def helper(arguments):
        return {"tool": "x", "ok": True, "data": arguments}

    acc = _scan_source(
        """
        def handler(arguments):
            return helper(arguments)
        """,
        globals_map={"helper": helper},
    )
    assert acc["literal"] == 1
    assert acc["unknown"] == 0


def test_follow_boolop_branches():
    """`return a(...) or b(...)` 两个分支都要追。"""

    def left(arguments):
        return {"tool": "x", "ok": True, "side": "left"}

    def right(arguments):
        return {"tool": "x", "ok": True, "side": "right"}

    acc = _scan_source(
        """
        def handler(arguments):
            return left(arguments) or right(arguments)
        """,
        globals_map={"left": left, "right": right},
    )
    assert acc["literal"] == 2
    assert acc["unknown"] == 0


def test_dedent_indented_closure_source():
    """闭包 handler 源码带前导缩进，解析不能失败（37 枚曾因此全被判 ast-failed）。"""
    source = textwrap.indent(
        """
        async def handler(arguments):
            return {"tool": "x", "ok": True}
        """,
        "    ",
    )
    node = _fn(textwrap.dedent(source))
    assert node is not None
    acc = _scan_node(node, globals_map={})
    assert acc["literal"] == 1


def test_cycle_between_callees_terminates():
    """互相递归的 callee 不能把审计器转晕。"""

    def a(arguments):
        return b(arguments)

    def b(arguments):
        return a(arguments)

    acc = _scan_source(
        """
        def handler(arguments):
            return a(arguments)
        """,
        globals_map={"a": a, "b": b},
    )
    # 全部追不到字面量 → 记 unknown，但不崩、不无限递归
    assert acc["unknown"] == 1


def test_real_handlers_stable_floor():
    """真表里至少有 100 枚判 stable —— 低于这个数说明判据退化了。

    现读现算，不钉死具体数字（工具面会变），只钉"不能退回 44 那种规模"。
    """
    from app.services.mcp_server import _TOOL_HANDLERS

    stable = 0
    for name, func in _TOOL_HANDLERS.items():
        if scan_handler(func)["tier"] == "stable":
            stable += 1
    assert stable >= 100, f"stable 只剩 {stable} 枚，判据可能退回旧形态"
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
