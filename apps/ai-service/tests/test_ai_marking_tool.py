# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍‌​‌​‌​‌‍‍‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍‌​‌​‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""ai_tutor.grade 接线单测：复用 /api/ai-marking/grade，不扣智汇值、不另建接口。"""

from __future__ import annotations

from typing import Any

import pytest

from app.tools import learning_tools


@pytest.mark.asyncio
async def test_grade_dispatches_to_existing_marking_route(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    captured: dict[str, Any] = {}

    async def _fake_dispatch(tool: str, arguments: dict[str, Any], routes: dict[str, Any], **kwargs: Any) -> dict[str, Any]:
        captured.update({"tool": tool, "arguments": arguments, "routes": routes, "kwargs": kwargs})
        return {"ok": True, "data": {"score": 75, "recordId": "r-1"}}

    monkeypatch.setattr(learning_tools, "dispatch", _fake_dispatch)

    result = await learning_tools.ai_tutor(
        {
            "action": "grade",
            "images": ["/uploads/homework.png"],
            "subject": "数学",
            "__user_id": "u-1",
        }
    )

    assert result["ok"] is True
    assert captured["routes"]["grade"] == ("POST", "/api/ai-marking/grade")
    assert captured["arguments"]["payload"]["images"] == ["/uploads/homework.png"]
    assert captured["arguments"]["payload"]["subject"] == "数学"
    assert captured["kwargs"]["timeouts"]["grade"] >= 180


@pytest.mark.asyncio
async def test_grade_without_images_fails_fast() -> None:
    result = await learning_tools.ai_tutor({"action": "grade"})
    assert result["ok"] is False
    assert result["errorCode"] == "MISSING_IMAGES"