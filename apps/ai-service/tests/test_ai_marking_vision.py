# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""ai_marking 拍照批改路径单测(2026-12-10 立)。

覆盖不改网络的三条链路:
- 图片 + 文本 → OpenAI vision 消息结构(文本一条 + 每图一条 image_url);
- 模型回退标记透传 / 单图解码失败不伪造分数 / 超过 6 张 400;
- 视觉候选序(显式模型在前、None 最后、退役前缀跳过)与目录自一致性。
"""

from __future__ import annotations

import pytest
from fastapi import HTTPException

from app.routers import ai_marking
from app.routers.ai_marking import GradeRequest, _load_vision_catalog, _vision_candidates

DATA_URI = "data:image/jpeg;base64,QQ=="


async def _fake_to_data_uri(source: str, budget: list[int]) -> str:
    return DATA_URI


class TestImageGrade:
    async def test_images_build_vision_message(self, monkeypatch):
        """拍照形态:文本一条 + 每张图一条 image_url,显式模型原样下传。"""
        captured: dict = {}

        async def fake_call(messages, max_score, explicit_model):
            captured["messages"] = messages
            captured["model"] = explicit_model
            return (
                {
                    "score": 91,
                    "comment": "整体不错",
                    "items": [{"question": "1", "score": 91, "verdict": "correct"}],
                },
                None,
                "gpt-4o",
                False,
            )

        monkeypatch.setattr(ai_marking, "_to_data_uri", _fake_to_data_uri)
        monkeypatch.setattr(ai_marking, "_call_vision", fake_call)

        resp = await ai_marking.grade(
            GradeRequest(images=["https://cdn.example.com/hw.jpg"], question="第五题", model="gpt-4o")
        )

        assert resp["score"] == 91
        assert resp["model"] == "gpt-4o"
        assert resp["items"][0]["verdict"] == "correct"
        assert "modelFallback" not in resp
        assert captured["model"] == "gpt-4o"
        user_content = captured["messages"][1]["content"]
        assert user_content[0]["type"] == "text"
        assert user_content[1] == {"type": "image_url", "image_url": {"url": DATA_URI}}
        assert "第五题" in user_content[0]["text"]

    async def test_model_fallback_flag_passthrough(self, monkeypatch):
        """候选回退命中 → modelFallback=True 透传给前端提示条。"""

        async def fake_call(messages, max_score, explicit_model):
            return ({"score": 60, "comment": "c"}, None, "gemini/gemini-3.8-flash", True)

        monkeypatch.setattr(ai_marking, "_to_data_uri", _fake_to_data_uri)
        monkeypatch.setattr(ai_marking, "_call_vision", fake_call)

        resp = await ai_marking.grade(GradeRequest(images=["https://cdn.example.com/hw.jpg"]))
        assert resp["modelFallback"] is True
        assert resp["score"] == 60

    async def test_too_many_images_400(self):
        with pytest.raises(HTTPException) as ei:
            await ai_marking.grade(GradeRequest(images=["x"] * 7))
        assert ei.value.status_code == 400

    async def test_broken_image_returns_error_not_fake_score(self, monkeypatch):
        """单图解码失败 → error 字段 + 0 分,不允许拿 0 分冒充真实批改。"""

        async def boom(source: str, budget: list[int]) -> str:
            raise ValueError("下载失败")

        monkeypatch.setattr(ai_marking, "_to_data_uri", boom)
        resp = await ai_marking.grade(GradeRequest(images=["https://cdn.example.com/hw.jpg"]))
        assert resp["score"] == 0
        assert "图片处理失败" in resp["error"]

    async def test_empty_vision_result_is_error_not_zero_score(self, monkeypatch):
        """视觉档「没有逐题也没有评语」= 没看懂图:必须报错,不能落成 0 分。"""

        async def fake_call(messages, max_score, explicit_model):
            return ({"score": 0}, None, "agnes-3-0-flash", False)

        monkeypatch.setattr(ai_marking, "_to_data_uri", _fake_to_data_uri)
        monkeypatch.setattr(ai_marking, "_call_vision", fake_call)
        resp = await ai_marking.grade(GradeRequest(images=["https://cdn.example.com/hw.jpg"]))
        assert resp["score"] == 0
        assert resp["items"] == []
        assert "视觉模型没有返回可用的批改结果" in resp["error"]

    async def test_vision_all_failed_returns_error(self, monkeypatch):
        async def fake_call(messages, max_score, explicit_model):
            return (None, "全部不可用", "", False)

        monkeypatch.setattr(ai_marking, "_to_data_uri", _fake_to_data_uri)
        monkeypatch.setattr(ai_marking, "_call_vision", fake_call)
        resp = await ai_marking.grade(GradeRequest(images=["https://cdn.example.com/hw.jpg"]))
        assert resp["error"] == "全部不可用"
        assert resp["items"] == []


class TestVisionCatalog:
    def test_candidates_order(self):
        seq = _vision_candidates("my/custom-model")
        assert seq[0] == "my/custom-model"
        assert seq[-1] is None
        assert len(seq) == len(set(seq))
        assert all(not str(m).startswith("stepfun/") for m in seq if m)

    def test_pool_models_come_right_after_explicit(self):
        """号池探测通过的档要排在显式模型之后、静态兜底档之前。"""
        seq = _vision_candidates("my/custom-model", ["gemini/gemini-flash-lite-latest"])
        assert seq[0] == "my/custom-model"
        assert seq[1] == "gemini/gemini-flash-lite-latest"
        assert seq.index("gemini/gemini-flash-lite-latest") < seq.index("agnes/agnes-3.0-flash")

    def test_pool_duplicate_is_deduped(self):
        """号池档与兜底档重名时只出现一次,不放大重试次数。"""
        seq = _vision_candidates(None, ["gemini/gemini-flash-lite-latest"])
        assert seq.count("gemini/gemini-flash-lite-latest") == 1

    async def test_pool_read_failure_degrades_to_empty(self, monkeypatch):
        """库读不到(号池查询抛错)时返回空表,由静态候选兜底,不让批改整体不可用。"""

        async def boom():
            raise RuntimeError("db down")

        monkeypatch.setattr(ai_marking, "get_shared_pool", boom)
        monkeypatch.setattr(ai_marking, "_pool_vision_cache", {"at": 0.0, "models": []})
        assert await ai_marking._pool_vision_models() == []

    def test_catalog_rows_are_usable(self):
        rows = _load_vision_catalog()
        assert rows, "视觉目录不应为空"
        for row in rows:
            assert row["id"] and row["name"]
            assert row["provider"]
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
