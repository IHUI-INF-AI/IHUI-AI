# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""ai_marking 个人号池算力单测(2026-12-22 立,李总定规:批改只用自己个人账户的算力)。

钉住四件事:
- poolUserId 只认 UUID;缺省/非法 = 老链路(系统调用),行为不变;
- 带 poolUserId 的拍照批改只调个人号池补全,绝不碰 llm_gateway(运营池/官方 key);
- 个人号池没有视觉模型时报明确错误,不静默换池、不伪造分数;
- /models 带 poolUserId 时只列本人个人号池的视觉模型。
"""

from __future__ import annotations

import json

from app.routers import ai_marking
from app.routers.ai_marking import GradeRequest, list_vision_models, pool_user_id_of

UID = "30763d9f-a4c4-4f0c-84c3-16d6b8a67c35"


async def _fake_to_data_uri(source: str, budget: list[int]) -> str:
    return "data:image/jpeg;base64,QQ=="


def test_pool_user_id_of_accepts_uuid_only():
    assert pool_user_id_of(UID) == UID
    assert pool_user_id_of(f"  {UID} ") == UID
    assert pool_user_id_of(None) is None
    assert pool_user_id_of("") is None
    assert pool_user_id_of("not-a-uuid") is None
    assert pool_user_id_of("../../../etc/passwd") is None


async def test_photo_grade_with_pool_user_only_calls_personal_pool(monkeypatch):
    captured: list[dict] = []

    async def fake_personal_models(user_id: str, *, vision: bool):
        assert user_id == UID
        assert vision is True
        return [{"id": "Personal-Vision-1", "name": "个人视觉档", "provider": "trae"}]

    async def fake_complete(user_id: str, messages: list, **kwargs):
        captured.append({"user_id": user_id, "model": kwargs.get("model")})
        return {
            "content": json.dumps(
                {
                    "score": 93,
                    "comment": "很好",
                    "strengths": ["步骤完整"],
                    "weaknesses": [],
                    "suggestions": ["继续保持"],
                    "items": [
                        {"question": "1", "score": 93, "verdict": "正确", "errorType": ""}
                    ],
                },
                ensure_ascii=False,
            ),
            "model": "Personal-Vision-1",
            "usage": {},
        }

    async def boom(*args, **kwargs):  # noqa: ANN002, ANN003
        raise AssertionError("带 poolUserId 的批改不得调用全局 llm_gateway")

    monkeypatch.setattr(ai_marking, "_to_data_uri", _fake_to_data_uri)
    monkeypatch.setattr(ai_marking, "_personal_pool_models", fake_personal_models)
    monkeypatch.setattr(ai_marking, "_personal_pool_complete", fake_complete)
    monkeypatch.setattr(ai_marking.llm_gateway, "complete", boom)

    resp = await ai_marking.grade(
        GradeRequest(images=["https://cdn.example.com/hw.jpg"], poolUserId=UID)
    )

    assert resp["score"] == 93
    assert resp["model"] == "Personal-Vision-1"
    assert resp["items"][0]["verdict"] == "正确"
    assert "error" not in resp
    assert captured and captured[0]["user_id"] == UID
    assert captured[0]["model"] == "Personal-Vision-1"


async def test_photo_grade_without_personal_vision_models_reports_error(monkeypatch):
    async def empty_models(user_id: str, *, vision: bool):
        return []

    async def boom(*args, **kwargs):  # noqa: ANN002, ANN003
        raise AssertionError("个人号池没有视觉模型时不得回退全局通道")

    monkeypatch.setattr(ai_marking, "_to_data_uri", _fake_to_data_uri)
    monkeypatch.setattr(ai_marking, "_personal_pool_models", empty_models)
    monkeypatch.setattr(ai_marking.llm_gateway, "complete", boom)

    resp = await ai_marking.grade(
        GradeRequest(images=["https://cdn.example.com/hw.jpg"], poolUserId=UID)
    )

    assert resp["score"] == 0
    assert "个人号池" in resp["error"]
    assert resp["items"] == []


async def test_text_grade_with_pool_user_uses_personal_models(monkeypatch):
    async def fake_personal_models(user_id: str, *, vision: bool):
        assert vision is False
        return [{"id": "Personal-Text-1", "name": "个人对话档", "provider": "trae"}]

    async def fake_complete(user_id: str, messages: list, **kwargs):
        assert kwargs.get("model") == "Personal-Text-1"
        return {
            "content": json.dumps(
                {"score": 80, "comment": "ok", "strengths": [], "weaknesses": [], "suggestions": []},
                ensure_ascii=False,
            ),
            "model": "Personal-Text-1",
            "usage": {},
        }

    async def boom(*args, **kwargs):  # noqa: ANN002, ANN003
        raise AssertionError("带 poolUserId 的文字批改不得调用全局 llm_gateway")

    monkeypatch.setattr(ai_marking, "_personal_pool_models", fake_personal_models)
    monkeypatch.setattr(ai_marking, "_personal_pool_complete", fake_complete)
    monkeypatch.setattr(ai_marking.llm_gateway, "complete", boom)

    resp = await ai_marking.grade(
        GradeRequest(question="1+1=?", studentAnswer="2", poolUserId=UID)
    )

    assert resp["score"] == 80
    assert resp["model"] == "Personal-Text-1"


async def test_models_endpoint_lists_only_personal_pool_when_pool_user_given(monkeypatch):
    async def fake_personal_models(user_id: str, *, vision: bool):
        assert user_id == UID
        assert vision is True
        return [{"id": "Personal-Vision-1", "name": "个人视觉档", "provider": "trae"}]

    monkeypatch.setattr(ai_marking, "_personal_pool_models", fake_personal_models)

    payload = await list_vision_models(poolUserId=UID)

    assert [m["id"] for m in payload["models"]] == ["Personal-Vision-1"]
    assert payload["models"][0]["source"] == "personal-pool"
    assert "build" in payload
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠


def test_personal_candidates_prefers_hy4flash_free_first():
    models = [
        {"id": "sn-glm-5-3-flash", "provider": "raccoon"},
        {"id": "hy4std", "provider": "workbuddy"},
        {"id": "hy4flash-free", "provider": "workbuddy"},
        {"id": "kimi-k3-1", "provider": "workbuddy"},
    ]
    assert ai_marking._personal_candidates(None, models)[0] == "hy4flash-free"
    # 用户显式选了别的档时尊重显式选择，但自动回退仍先试免费档
    assert ai_marking._personal_candidates("sn-glm-5-3-flash", models)[:2] == [
        "sn-glm-5-3-flash",
        "hy4flash-free",
    ]
