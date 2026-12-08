# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""工具调用载荷落历史的体积边界（2026-11-30）。

背景：`_safe_tool_payload` 只判断能否 `json.dumps`，可序列化的大结果会原样写进
assistant 消息 metadata；历史接口刷新时会把整份结果回放给浏览器。这里钉住：

- 小载荷原样保留，不破坏工具卡展示；
- 超长单字符串按预算裁剪；
- 仍超预算的复合结果退化为带原文长度的预览对象；
- 不可 JSON 序列化的对象不抛错；
- `_tool_calls_metadata` 仍最多保留 8 条工具记录。
"""

from __future__ import annotations

import json
from pathlib import Path

from app.services.conversation import (
    ToolCallRecord,
    _safe_tool_payload,
    _tool_calls_metadata,
)


def _json_len(value: object) -> int:
    return len(json.dumps(value, ensure_ascii=False, default=str))


def test_small_payload_is_unchanged() -> None:
    payload = {"ok": True, "data": {"items": [1, 2, 3]}}
    assert _safe_tool_payload(payload) == payload


def test_long_string_is_clipped_but_structure_is_kept() -> None:
    payload = {"ok": True, "text": "x" * 5000}
    result = _safe_tool_payload(payload, max_chars=4000)

    assert result["ok"] is True
    assert result["text"].endswith("…[截断]")
    assert len(result["text"]) < 5000
    assert _json_len(result) <= 4000


def test_complex_payload_falls_back_to_preview_and_reports_original_size() -> None:
    payload = {"ok": True, "data": {"items": [{"id": i, "text": "x" * 500} for i in range(20)]}}
    result = _safe_tool_payload(payload, max_chars=1000)

    assert result["_truncated"] is True
    assert result["_original_chars"] > 1000
    assert len(result["text"]) == 1000
    assert _json_len(result) < 1200


def test_non_serializable_value_does_not_raise() -> None:
    result = _safe_tool_payload({"path": Path("C:/tmp/demo.txt")})
    assert isinstance(result, dict)
    assert "path" in json.dumps(result, ensure_ascii=False)


def test_tool_calls_metadata_caps_at_eight_records() -> None:
    records = [
        ToolCallRecord(
            tool="agent_ops",
            arguments={"action": "health"},
            result={"ok": True, "index": i},
            ok=True,
            duration_ms=float(i),
        )
        for i in range(10)
    ]
    metadata = _tool_calls_metadata(records)

    assert metadata is not None
    assert len(metadata["tool_calls"]) == 8
    assert metadata["tool_calls"][0]["tool"] == "agent_ops"
    assert metadata["tool_calls"][0]["ok"] is True
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
