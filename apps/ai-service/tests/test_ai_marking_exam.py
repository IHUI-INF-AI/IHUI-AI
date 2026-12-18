# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""ai_marking 整卷批改路径单测(2026-12-10 立)。

覆盖不改网络的四条链路:
- 逐题结果按 id 回填(模型编造的 id 丢弃、漏题进 missing 而不是补 0 分);
- 分数按该题满分夹逼,verdict 缺失时按分数推断;
- 模型失败返回 error 与空 items,绝不伪造分数;
- 入参边界(空 items / 超 50 题)。
"""

from __future__ import annotations

import pytest
from pydantic import ValidationError

from app.routers import ai_marking
from app.routers.ai_marking import ExamGradeItem, ExamGradeRequest, grade_exam


def _req(*items: ExamGradeItem) -> ExamGradeRequest:
    return ExamGradeRequest(items=list(items))


class TestExamGrade:
    async def test_items_mapped_by_id_and_missing_listed(self, monkeypatch):
        """模型只回了两题中的一题:一题有分,另一题进 missing,不补 0 分。"""
        captured: dict = {}

        async def fake_call(messages, model):
            captured["text"] = messages[1]["content"]
            return {
                "items": [
                    {"id": "q1", "score": 8, "verdict": "部分正确", "comment": "步骤不全"},
                    {"id": "made-up", "score": 10, "verdict": "正确"},
                ],
                "comment": "整体尚可",
            }

        monkeypatch.setattr(ai_marking, "_call_exam", fake_call)
        out = await grade_exam(
            _req(
                ExamGradeItem(id="q1", stem="1+1=?", studentAnswer="3", maxScore=10),
                ExamGradeItem(id="q2", stem="2*3=?", studentAnswer="6", maxScore=10),
            )
        )
        assert [i["id"] for i in out["items"]] == ["q1"]
        assert out["items"][0]["score"] == 8
        assert out["missing"] == ["q2"]
        assert out["maxScore"] == 20
        # 题干与学生作答确实进了 prompt
        assert "q1" in captured["text"] and "1+1=?" in captured["text"]

    async def test_score_clamped_and_verdict_inferred(self, monkeypatch):
        """模型给出超过满分的分数时按满分夹逼;verdict 非法时由分数推断。"""

        async def fake_call(messages, model):
            return {
                "items": [
                    {"id": "q1", "score": 99, "verdict": "乱写"},
                    {"id": "q2", "score": 0},
                    {"id": "q3", "score": 4},
                ],
                "comment": "ok",
            }

        monkeypatch.setattr(ai_marking, "_call_exam", fake_call)
        out = await grade_exam(
            _req(
                ExamGradeItem(id="q1", stem="a", maxScore=10),
                ExamGradeItem(id="q2", stem="b", maxScore=10),
                ExamGradeItem(id="q3", stem="c", maxScore=10),
            )
        )
        by_id = {i["id"]: i for i in out["items"]}
        assert by_id["q1"]["score"] == 10
        assert by_id["q1"]["verdict"] == "正确"
        assert by_id["q2"]["verdict"] == "错误"
        assert by_id["q3"]["verdict"] == "部分正确"

    async def test_model_failure_returns_error_without_score(self, monkeypatch):
        """模型失败:error 透出、items 为空,maxScore 仍按题面汇总(便于前端提示)。"""

        async def fake_call(messages, model):
            return {"error": "RateLimitError: 限流"}

        monkeypatch.setattr(ai_marking, "_call_exam", fake_call)
        out = await grade_exam(_req(ExamGradeItem(id="q1", stem="a", maxScore=10)))
        assert out["items"] == []
        assert "限流" in out["error"]
        assert out["maxScore"] == 10

    async def test_empty_items_rejected(self):
        with pytest.raises(ValidationError):
            ExamGradeRequest(items=[])

    async def test_too_many_items_rejected(self):
        with pytest.raises(ValidationError):
            ExamGradeRequest(
                items=[ExamGradeItem(id=f"q{i}", stem="a", maxScore=1) for i in range(51)]
            )

# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
