# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""稳定前缀用例(2026-12-10)。

判据:
  ① 同样的工具集,输入顺序不同 ⇒ 指纹相同(前缀逐字节稳定);
  ② 工具集内容变化 ⇒ 指纹变化(不能对变化视而不见);
  ③ 空工具面指纹稳定,不抛异常。
"""

from __future__ import annotations


def _tool(name: str, desc: str = "d") -> dict:
    return {"type": "function", "function": {"name": name, "description": desc,
                                              "parameters": {"type": "object", "properties": {}}}}


def test_fingerprint_is_order_insensitive() -> None:
    from app.services.agent_loop_v2 import tools_schema_fingerprint

    a = [_tool("alpha"), _tool("beta"), _tool("gamma")]
    b = [_tool("gamma"), _tool("alpha"), _tool("beta")]

    assert tools_schema_fingerprint(a) == tools_schema_fingerprint(b)
    assert len(tools_schema_fingerprint(a)) == 12


def test_fingerprint_changes_with_content() -> None:
    from app.services.agent_loop_v2 import tools_schema_fingerprint

    a = [_tool("alpha", "first")]
    b = [_tool("alpha", "second")]

    assert tools_schema_fingerprint(a) != tools_schema_fingerprint(b)


def test_fingerprint_handles_empty_and_none() -> None:
    from app.services.agent_loop_v2 import tools_schema_fingerprint

    assert tools_schema_fingerprint([]) == tools_schema_fingerprint(None)
    assert len(tools_schema_fingerprint([])) == 12


def test_tool_schema_is_sorted_by_name() -> None:
    """构造点必须按名排序:动态装载只 append,不排序前缀就会随装载顺序抖动."""
    from types import SimpleNamespace

    from app.services.agent_loop_v2 import AgentLoopV2

    class _Fake:
        def __init__(self, name: str) -> None:
            self.name = name
            self.description = "d"
            self.parameters = {"type": "object", "properties": {}}

    loop = object.__new__(AgentLoopV2)
    loop._tools = {"zeta": _Fake("zeta"), "alpha": _Fake("alpha"), "mid": _Fake("mid")}

    names = [s["function"]["name"] for s in loop._build_tools_schema()]
    # 末尾固定追加 get_context_remaining,其余按名排序
    assert names[:3] == ["alpha", "mid", "zeta"]
    assert names[-1] == "get_context_remaining"
    assert loop._tools_prefix_fingerprint != ""
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
