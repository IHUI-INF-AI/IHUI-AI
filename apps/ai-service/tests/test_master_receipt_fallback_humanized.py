# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""末轮模型总结不可用时，子智能体侧兜底答复必须是中文人话，不得直出 JSON 回执。

2026-12-22 立：总管评测发现只读查询在末轮总结超时后退化成「末轮模型总结不可用，
以下是工具执行回执」+ 原始 JSON。总管对话层已改为中文摘要器；这里钉住子智能体
循环（agent_loop_v2）与编排器（agent_orchestrator）两处同类兜底，防止回潮。
"""

from __future__ import annotations

from app.services.agent_loop_v2 import (
    LoopIteration,
    ToolCall,
    ToolResult,
    _receipt_fallback_text,
)
from app.services.agent_orchestrator import (
    _receipt_fallback_text as orchestrator_receipt_fallback_text,
)


def test_loop_receipt_fallback_text_is_human_agent_list() -> None:
    iteration = LoopIteration(iteration=1)
    iteration.tool_calls = [
        ToolCall(id="call-1", name="agent_registry", args={"action": "list"})
    ]
    result = ToolResult(
        tool_call_id="call-1",
        name="agent_registry",
        result={
            "ok": True,
            "data": {
                "items": [
                    {"displayName": "数据助手"},
                    {"displayName": "运营助手"},
                ],
                "total": 2,
            },
        },
    )
    iteration.tool_results = [result]

    text = _receipt_fallback_text([result], [iteration])

    assert "智能体" in text
    assert "数据助手" in text
    assert "{" not in text
    assert "末轮模型总结不可用" not in text


def test_loop_receipt_fallback_text_never_dumps_raw_json() -> None:
    iteration = LoopIteration(iteration=1)
    iteration.tool_calls = [
        ToolCall(id="call-2", name="unknown_tool", args={"path": "/tmp/a"})
    ]
    result = ToolResult(
        tool_call_id="call-2",
        name="unknown_tool",
        result={"nested": {"should": "not be dumped"}, "list": [1, 2, 3]},
    )
    iteration.tool_results = [result]

    text = _receipt_fallback_text([result], [iteration])

    assert text
    assert "unknown_tool" in text
    assert "{" not in text
    assert '"nested"' not in text


def test_orchestrator_receipt_fallback_text_is_human() -> None:
    text = orchestrator_receipt_fallback_text(
        [
            {"tool": "tool_pack", "ok": True},
            {"tool": "tool_pack", "ok": True},
            {"tool": "agent_registry", "ok": True},
            {"tool": "agent_registry", "ok": False},
        ]
    )

    assert "tool_pack" in text
    assert "agent_registry" in text
    assert "{" not in text
    assert "末轮模型总结不可用" not in text


def test_orchestrator_receipt_fallback_text_empty_without_success() -> None:
    assert orchestrator_receipt_fallback_text([{"tool": "x", "ok": False}]) == ""
    assert orchestrator_receipt_fallback_text([]) == ""
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
