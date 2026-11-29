# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""元学习器测试(L4-3 / L4-4,2026-07-25 立)。

覆盖 meta_learner.py:
- MetaLearner.learn_from_failures:从失败案例聚类 + 抽取 lessons
- MetaLearner.record_self_eval:从自评结果沉淀 lessons
- MetaLearner.evaluate_and_record:组合自评 + 沉淀
- MetaLearner._extract_lessons_from_patterns:从 patterns 抽取 lessons
- MetaLearner._upsert_lesson:DB UPSERT + 内存索引合并
- MetaLearner.load_all_lessons:DB → 内存 hydrate
- MetaLearner.delete_lesson:DB + 内存删除
- MetaLearner.build_system_prompt_snippet:system prompt 注入
- MetaLearner.get_cached_lessons / get_status:查询接口
- _build_snippet_for_lesson:单条 snippet 构建
"""

from __future__ import annotations

import json
import sys
from unittest.mock import AsyncMock, MagicMock
from uuid import UUID

import pytest

from app.services._load_lifecycle import LOAD_BACKOFF_BASE_S as _BASE_S
from app.services._load_lifecycle import LOAD_BACKOFF_MAX_S as _MAX_S
from app.services._load_lifecycle import (
    LOAD_MAX_CONSECUTIVE_FAILURES as _MAX_CONSECUTIVE_FAILURES,
)
from app.services.meta_learner import (
    _MAX_LESSONS_IN_PROMPT,
    _MIN_CONFIDENCE_FOR_PROMPT,
    MetaLearner,
    meta_learner,
)

# =============================================================================
# 工厂函数
# =============================================================================


def make_pattern(
    pattern_id: str = "fp_1",
    category: str = "timeout",
    title: str = "T1",
    case_count: int = 5,
    source_skills: list[str] | None = None,
) -> dict:
    return {
        "patternId": pattern_id,
        "category": category,
        "title": title,
        "description": "D1",
        "sourceSkills": source_skills or ["skill-a"],
        "caseCount": case_count,
        "exampleCases": [{"skillName": "skill-a", "failureReason": "r1"}],
        "suggestedFix": "F1",
    }


def make_eval_result(
    score: float = 0.7,
    strengths: list[str] | None = None,
    improvements: list[str] | None = None,
    failure_mode: str | None = None,
    lesson: str | None = None,
) -> dict:
    return {
        "score": score,
        "strengths": strengths if strengths is not None else ["s1"],
        "improvements": improvements if improvements is not None else ["i1"],
        "failureMode": failure_mode,
        "lesson": lesson,
    }


def make_db_row(
    lesson_id: str = "00000000-0000-0000-0000-000000000001",
    lesson_type: str = "failure_pattern",
    title: str = "T1",
    content: str = "C1",
    source_skills: list[str] | None = None,
    occ: int = 1,
    conf: float = 0.6,
    snippet: str = "",
    failure_pattern_id: str | None = None,
) -> dict:
    """构造 asyncpg fetchrow/fetch 返回的行字典(mock 用)。"""
    return {
        "lesson_id": lesson_id,
        "lesson_type": lesson_type,
        "title": title,
        "content": content,
        "source_skills": source_skills if source_skills is not None else [],
        "failure_pattern_id": failure_pattern_id,
        "occ": occ,
        "conf": conf,
        "snippet": snippet,
        "created_at": None,
        "updated_at": None,
    }


# =============================================================================
# learn_from_failures:主入口
# =============================================================================


class TestLearnFromFailures:
    """learn_from_failures:从失败案例聚类 + 抽取 lessons。"""

    @pytest.mark.asyncio
    async def test_no_patterns_returns_empty(self, monkeypatch):
        """FailureClusterer 返回空 patterns → 0 lessons。"""
        learner = MetaLearner()
        monkeypatch.setattr(
            "app.services.failure_clusterer.failure_clusterer.cluster",
            AsyncMock(return_value=[]),
        )
        result = await learner.learn_from_failures([])
        assert result["patternsCount"] == 0
        assert result["lessonsExtracted"] == 0
        assert result["lessonsPersisted"] == 0

    @pytest.mark.asyncio
    async def test_patterns_extract_lessons(self, monkeypatch):
        """有 patterns → 抽取对应 lessons。"""
        learner = MetaLearner()
        patterns = [make_pattern(case_count=5), make_pattern(
            pattern_id="fp_2", case_count=3
        )]
        monkeypatch.setattr(
            "app.services.failure_clusterer.failure_clusterer.cluster",
            AsyncMock(return_value=patterns),
        )
        # mock UPSERT(返回 True)
        upsert_mock = AsyncMock(return_value=True)
        monkeypatch.setattr(learner, "_upsert_lesson", upsert_mock)

        result = await learner.learn_from_failures([{"skillName": "x"}])
        assert result["patternsCount"] == 2
        assert result["lessonsExtracted"] == 2
        assert result["lessonsPersisted"] == 2
        assert upsert_mock.await_count == 2


# =============================================================================
# record_self_eval
# =============================================================================


class TestRecordSelfEval:
    """record_self_eval:从自评结果抽取 lessons。"""

    @pytest.mark.asyncio
    async def test_extracts_improvements_strengths_lesson_failuremode(
        self, monkeypatch
    ):
        """有 improvements + strengths + lesson + failureMode → 抽 4 条 lessons。"""
        learner = MetaLearner()
        eval_result = make_eval_result(
            score=0.8,
            strengths=["s1", "s2"],
            improvements=["i1", "i2"],
            failure_mode="fm1",
            lesson="l1",
        )
        upsert_mock = AsyncMock(return_value=True)
        monkeypatch.setattr(learner, "_upsert_lesson", upsert_mock)

        result = await learner.record_self_eval(eval_result, skill_name="code-review")
        # 2 improvements + 1 lesson + 2 strengths + 1 failureMode = 6
        assert result["lessonsExtracted"] == 6
        assert result["lessonsPersisted"] == 6

    @pytest.mark.asyncio
    async def test_empty_eval_returns_zero(self, monkeypatch):
        """空自评 → 0 lessons。"""
        learner = MetaLearner()
        result = await learner.record_self_eval({
            "score": 0.5,
            "strengths": [],
            "improvements": [],
            "failureMode": None,
            "lesson": None,
        })
        assert result["lessonsExtracted"] == 0
        assert result["lessonsPersisted"] == 0

    @pytest.mark.asyncio
    async def test_no_skill_name_empty_source(self, monkeypatch):
        """skill_name 空 → sourceSkills 也是空。"""
        learner = MetaLearner()
        upsert_mock = AsyncMock(return_value=True)
        monkeypatch.setattr(learner, "_upsert_lesson", upsert_mock)

        await learner.record_self_eval(
            make_eval_result(improvements=["i1"]), skill_name=""
        )
        # 第一个调用的 lesson 是 improvement_tip
        called_lesson = upsert_mock.await_args_list[0].args[0]
        assert called_lesson["sourceSkills"] == []


# =============================================================================
# evaluate_and_record:组合自评 + 沉淀
# =============================================================================


class TestEvaluateAndRecord:
    """evaluate_and_record:组合 SelfEvaluator + record_self_eval。"""

    @pytest.mark.asyncio
    async def test_calls_evaluator_then_records(self, monkeypatch):
        learner = MetaLearner()
        eval_result = make_eval_result(score=0.85)
        monkeypatch.setattr(
            "app.services.self_evaluator.self_evaluator.evaluate",
            AsyncMock(return_value=eval_result),
        )
        upsert_mock = AsyncMock(return_value=True)
        monkeypatch.setattr(learner, "_upsert_lesson", upsert_mock)

        result = await learner.evaluate_and_record(
            {"success": True, "stop_reason": "completed"},
            task_input="test",
            skill_name="code-review",
        )
        assert result["evalResult"]["score"] == 0.85
        assert result["lessonsExtracted"] > 0
        assert result["lessonsPersisted"] > 0


# =============================================================================
# _extract_lessons_from_patterns
# =============================================================================


class TestExtractLessons:
    """_extract_lessons_from_patterns:从 patterns 抽取 lessons。"""

    @pytest.mark.asyncio
    async def test_empty_patterns_returns_empty(self):
        assert await MetaLearner()._extract_lessons_from_patterns([]) == []

    @pytest.mark.asyncio
    async def test_single_pattern_single_lesson(self):
        patterns = [make_pattern(case_count=10)]
        lessons = await MetaLearner()._extract_lessons_from_patterns(patterns)
        assert len(lessons) == 1
        lesson = lessons[0]
        assert lesson["lessonType"] == "failure_pattern"
        assert lesson["title"] == "T1"
        assert lesson["occurrenceCount"] == 10
        assert "症状" in lesson["content"]
        assert "建议" in lesson["content"]
        assert "案例" in lesson["content"]

    @pytest.mark.asyncio
    async def test_confidence_caps_at_09(self):
        """case_count 巨大时 confidence 封顶 0.9。"""
        patterns = [make_pattern(case_count=1000)]
        lessons = await MetaLearner()._extract_lessons_from_patterns(patterns)
        assert lessons[0]["confidence"] <= 0.9

    @pytest.mark.asyncio
    async def test_lesson_has_uuid_id(self):
        patterns = [make_pattern()]
        lessons = await MetaLearner()._extract_lessons_from_patterns(patterns)
        # lessonId 是 UUID 字符串
        assert len(lessons[0]["lessonId"]) == 36


# =============================================================================
# _upsert_lesson:内存合并
# =============================================================================


class TestUpsertLessonMemoryMerge:
    """_upsert_lesson 内存合并逻辑(无 DB mock)。"""

    @pytest.mark.asyncio
    async def test_new_lesson_added_to_memory(self, monkeypatch):
        learner = MetaLearner()
        # 关闭 DB 路径(模拟 DB 异常,只走内存)
        async def fake_pool():
            raise RuntimeError("DB down")
        monkeypatch.setattr(
            "app.services.meta_learner._get_pool", fake_pool
        )

        lesson = {
            "lessonId": "11111111-1111-1111-1111-111111111111",
            "lessonType": "improvement_tip",
            "title": "T1",
            "content": "C1",
            "sourceSkills": ["s1"],
            "failurePatternId": None,
            "occurrenceCount": 1,
            "confidence": 0.6,
        }
        ok = await learner._upsert_lesson(lesson)
        assert ok is True
        assert lesson["lessonId"] in learner._lessons

    @pytest.mark.asyncio
    async def test_existing_lesson_merges_occurrence(self, monkeypatch):
        """同 (lesson_type, title) 二次 UPSERT → occurrence_count 累加。"""
        learner = MetaLearner()
        async def fake_pool():
            raise RuntimeError("DB down")
        monkeypatch.setattr(
            "app.services.meta_learner._get_pool", fake_pool
        )

        lesson1 = {
            "lessonId": "11111111-1111-1111-1111-111111111111",
            "lessonType": "failure_pattern",
            "title": "T1",
            "content": "C1",
            "sourceSkills": ["s1"],
            "failurePatternId": "fp_1",
            "occurrenceCount": 3,
            "confidence": 0.5,
        }
        await learner._upsert_lesson(lesson1)

        lesson2 = {
            "lessonId": "22222222-2222-2222-2222-222222222222",
            "lessonType": "failure_pattern",
            "title": "T1",  # 同 title
            "content": "C2",
            "sourceSkills": ["s2"],
            "failurePatternId": "fp_1",
            "occurrenceCount": 2,
            "confidence": 0.6,
        }
        await learner._upsert_lesson(lesson2)

        # 内存中应只有 1 条(用原 id 11111111)
        assert len(learner._lessons) == 1
        merged = learner._lessons["11111111-1111-1111-1111-111111111111"]
        # occurrence_count 累加 3 + 2 = 5
        assert merged["occurrenceCount"] == 5
        # source_skills 合并
        assert set(merged["sourceSkills"]) == {"s1", "s2"}


# =============================================================================
# load_all_lessons:DB hydrate
# =============================================================================


class TestLoadAllLessons:
    """load_all_lessons:从 DB 全量 hydrate 到内存。"""

    @pytest.mark.asyncio
    async def test_loads_rows_to_memory(self, monkeypatch):
        learner = MetaLearner()
        rows = [
            make_db_row(
                lesson_id="11111111-1111-1111-1111-111111111111",
                lesson_type="failure_pattern",
                title="T1",
                occ=5,
                conf=0.7,
            ),
            make_db_row(
                lesson_id="22222222-2222-2222-2222-222222222222",
                lesson_type="improvement_tip",
                title="T2",
                occ=3,
                conf=0.4,
            ),
        ]
        mock_pool = MagicMock()
        mock_conn = MagicMock()
        mock_pool.acquire.return_value.__aenter__ = AsyncMock(return_value=mock_conn)
        mock_pool.acquire.return_value.__aexit__ = AsyncMock(return_value=None)
        mock_conn.fetch = AsyncMock(return_value=rows)

        async def fake_get_pool():
            return mock_pool
        monkeypatch.setattr(
            "app.services.meta_learner._get_pool", fake_get_pool
        )

        count = await learner.load_all_lessons()
        assert count == 2
        assert len(learner._lessons) == 2

    @pytest.mark.asyncio
    async def test_db_failure_returns_zero(self, monkeypatch):
        learner = MetaLearner()
        async def fake_get_pool():
            raise RuntimeError("DB down")
        monkeypatch.setattr(
            "app.services.meta_learner._get_pool", fake_get_pool
        )

        count = await learner.load_all_lessons()
        assert count == 0


# =============================================================================
# delete_lesson
# =============================================================================


class TestDeleteLesson:
    """delete_lesson:从 DB + 内存删除。"""

    @pytest.mark.asyncio
    async def test_empty_id_returns_false(self):
        learner = MetaLearner()
        assert await learner.delete_lesson("") is False

    @pytest.mark.asyncio
    async def test_memory_cleared(self, monkeypatch):
        learner = MetaLearner()
        # 预置内存
        learner._lessons["11111111-1111-1111-1111-111111111111"] = {
            "lessonId": "11111111-1111-1111-1111-111111111111",
            "lessonType": "failure_pattern",
            "title": "T1",
            "sourceSkills": [],
        }
        learner._title_index[("failure_pattern", "T1")] = "11111111-1111-1111-1111-111111111111"
        # mock DB 失败(只走内存清理)
        async def fake_get_pool():
            raise RuntimeError("DB down")
        monkeypatch.setattr(
            "app.services.meta_learner._get_pool", fake_get_pool
        )

        ok = await learner.delete_lesson("11111111-1111-1111-1111-111111111111")
        assert ok is True
        assert "11111111-1111-1111-1111-111111111111" not in learner._lessons
        assert ("failure_pattern", "T1") not in learner._title_index


# =============================================================================
# build_system_prompt_snippet
# =============================================================================


class TestBuildSnippet:
    """build_system_prompt_snippet:构建 system prompt 片段。"""

    def test_empty_returns_empty(self):
        learner = MetaLearner()
        assert learner.build_system_prompt_snippet() == ""

    def test_low_confidence_filtered(self):
        """confidence < _MIN_CONFIDENCE_FOR_PROMPT 不注入。"""
        learner = MetaLearner()
        learner._lessons["id1"] = {
            "lessonId": "id1",
            "lessonType": "failure_pattern",
            "title": "T1",
            "content": "C1",
            "confidence": _MIN_CONFIDENCE_FOR_PROMPT - 0.1,
            "occurrenceCount": 1,
        }
        snippet = learner.build_system_prompt_snippet()
        assert snippet == ""

    def test_high_confidence_included(self):
        learner = MetaLearner()
        learner._lessons["id1"] = {
            "lessonId": "id1",
            "lessonType": "failure_pattern",
            "title": "T1",
            "content": "C1",
            "confidence": 0.8,
            "occurrenceCount": 3,
            "failurePatternId": "fp_1",
        }
        snippet = learner.build_system_prompt_snippet()
        assert "## 元知识" in snippet
        assert "### 失败模式(避免)" in snippet
        assert "T1" in snippet
        assert "C1" in snippet

    def test_all_three_types_included(self):
        """3 种类型 lesson 都注入对应段落。"""
        learner = MetaLearner()
        learner._lessons["id1"] = {
            "lessonId": "id1",
            "lessonType": "failure_pattern",
            "title": "FT",
            "content": "FC",
            "confidence": 0.7,
            "occurrenceCount": 3,
            "failurePatternId": "fp_1",
        }
        learner._lessons["id2"] = {
            "lessonId": "id2",
            "lessonType": "improvement_tip",
            "title": "IT",
            "content": "IC",
            "confidence": 0.6,
            "occurrenceCount": 2,
        }
        learner._lessons["id3"] = {
            "lessonId": "id3",
            "lessonType": "best_practice",
            "title": "BT",
            "content": "BC",
            "confidence": 0.9,
            "occurrenceCount": 5,
        }
        snippet = learner.build_system_prompt_snippet()
        assert "### 失败模式(避免)" in snippet
        assert "### 改进建议(采纳)" in snippet
        assert "### 最佳实践(遵循)" in snippet

    def test_max_lessons_respected(self):
        """超过 max_lessons 时截断。"""
        learner = MetaLearner()
        for i in range(10):
            learner._lessons[f"id{i}"] = {
                "lessonId": f"id{i}",
                "lessonType": "best_practice",
                "title": f"T{i}",
                "content": f"C{i}",
                "confidence": 0.9,
                "occurrenceCount": i,
            }
        snippet = learner.build_system_prompt_snippet(max_lessons=3)
        # 应该只包含 3 条
        count = snippet.count("- T")
        assert count <= 3

    def test_snippet_truncated_to_1200_chars(self):
        """snippet 长度 ≤ 1200。"""
        learner = MetaLearner()
        learner._lessons["id1"] = {
            "lessonId": "id1",
            "lessonType": "best_practice",
            "title": "T" * 100,
            "content": "C" * 500,
            "confidence": 0.9,
            "occurrenceCount": 100,
        }
        snippet = learner.build_system_prompt_snippet()
        assert len(snippet) <= 1200


# =============================================================================
# _build_snippet_for_lesson
# =============================================================================


class TestBuildSnippetForLesson:
    """_build_snippet_for_lesson:单条 snippet 构建。"""

    def test_full_lesson(self):
        lesson = {
            "lessonType": "failure_pattern",
            "title": "T1",
            "content": "C1",
        }
        snippet = MetaLearner._build_snippet_for_lesson(lesson)
        assert "[失败模式]" in snippet
        assert "T1" in snippet
        assert "C1" in snippet

    def test_truncates_long_content(self):
        lesson = {
            "lessonType": "improvement_tip",
            "title": "T1",
            "content": "X" * 200,
        }
        snippet = MetaLearner._build_snippet_for_lesson(lesson)
        assert len(snippet) < 200
        assert "..." in snippet

    def test_empty_returns_empty(self):
        lesson = {"lessonType": "best_practice", "title": "", "content": ""}
        assert MetaLearner._build_snippet_for_lesson(lesson) == ""


# =============================================================================
# 查询接口
# =============================================================================


class TestQueryInterfaces:
    """get_cached_lessons / get_status:查询接口。"""

    def test_get_cached_lessons_empty(self):
        learner = MetaLearner()
        assert learner.get_cached_lessons() == []

    def test_get_cached_lessons_filters_by_type(self):
        learner = MetaLearner()
        learner._lessons["id1"] = {
            "lessonId": "id1",
            "lessonType": "failure_pattern",
            "title": "T1",
            "confidence": 0.8,
            "occurrenceCount": 5,
        }
        learner._lessons["id2"] = {
            "lessonId": "id2",
            "lessonType": "improvement_tip",
            "title": "T2",
            "confidence": 0.7,
            "occurrenceCount": 3,
        }
        result = learner.get_cached_lessons(lesson_type="failure_pattern")
        assert len(result) == 1
        assert result[0]["lessonType"] == "failure_pattern"

    def test_get_status_empty(self):
        learner = MetaLearner()
        status = learner.get_status()
        assert status["totalLessons"] == 0
        assert status["byType"] == {
            "failure_pattern": 0,
            "improvement_tip": 0,
            "best_practice": 0,
        }

    def test_get_status_with_lessons(self):
        learner = MetaLearner()
        learner._lessons["id1"] = {
            "lessonType": "failure_pattern",
            "confidence": 0.8,
        }
        learner._lessons["id2"] = {
            "lessonType": "improvement_tip",
            "confidence": 0.6,
        }
        learner._lessons["id3"] = {
            "lessonType": "failure_pattern",
            "confidence": 0.4,
        }
        status = learner.get_status()
        assert status["totalLessons"] == 3
        assert status["byType"]["failure_pattern"] == 2
        assert status["byType"]["improvement_tip"] == 1


# =============================================================================
# 常量
# =============================================================================


class TestConstants:
    """模块级常量。"""

    def test_max_lessons_in_prompt(self):
        assert _MAX_LESSONS_IN_PROMPT == 5

    def test_min_confidence_for_prompt(self):
        assert _MIN_CONFIDENCE_FOR_PROMPT == 0.4


# =============================================================================
# 单例
# =============================================================================


class TestSingleton:
    """meta_learner 单例。"""

    def test_singleton_exists(self):
        assert meta_learner is not None
        assert isinstance(meta_learner, MetaLearner)


# =============================================================================
# 回归:agent_meta_lessons.id 为 bigint(禁止向 asyncpg 传 UUID)
# =============================================================================


def _make_pool_mock() -> tuple[MagicMock, MagicMock]:
    """构造 asyncpg mock 连接池 + 连接(不连真实 DB)。"""
    mock_pool = MagicMock()
    mock_conn = MagicMock()
    mock_pool.acquire.return_value.__aenter__ = AsyncMock(return_value=mock_conn)
    mock_pool.acquire.return_value.__aexit__ = AsyncMock(return_value=None)
    mock_conn.execute = AsyncMock(return_value="INSERT 0 1")
    mock_conn.fetchrow = AsyncMock(return_value=None)
    return mock_pool, mock_conn


def _make_lesson(lesson_id: str = "d3483336-d3a9-48fd-a0f8-ca9a5de23255") -> dict:
    return {
        "lessonId": lesson_id,
        "lessonType": "failure_pattern",
        "title": "T1",
        "content": "C1",
        "sourceSkills": ["s1"],
        "failurePatternId": "fp_1",
        "occurrenceCount": 1,
        "confidence": 0.6,
    }


class TestBigintIdWrite:
    """id 列是 bigint:SQL 不得显式写 id,参数不得是 uuid.UUID。"""

    @pytest.mark.asyncio
    async def test_insert_omits_id_and_never_passes_uuid(self, monkeypatch):
        """INSERT 路径:不写 id 列,不传 UUID(交给 DB 序列生成)。"""
        learner = MetaLearner()
        mock_pool, mock_conn = _make_pool_mock()
        mock_conn.fetchrow = AsyncMock(return_value=None)  # 不存在 → INSERT

        async def fake_get_pool():
            return mock_pool

        monkeypatch.setattr("app.services.meta_learner._get_pool", fake_get_pool)

        ok = await learner._upsert_lesson(_make_lesson())
        assert ok is True
        assert mock_conn.execute.await_count == 1  # 只 INSERT,无 UPDATE

        sql, *args = mock_conn.execute.await_args.args
        assert "INSERT INTO agent_meta_lessons" in sql
        # 列清单里没有 id 列(交给 bigint 序列生成)
        col_list = sql.split("(", 1)[1].split(")", 1)[0]
        assert "id" not in [c.strip() for c in col_list.split(",")]
        assert "$9" not in sql
        assert len(args) == 8
        # 关键回归断言:任何参数都不是 UUID 对象
        assert not any(isinstance(a, UUID) for a in args)
        assert args[0] == "failure_pattern"
        assert args[1] == "T1"

    @pytest.mark.asyncio
    async def test_update_and_lookup_pass_int_id(self, monkeypatch):
        """UPDATE 路径:主键查找与 WHERE id 都传 int,不传 UUID。"""
        learner = MetaLearner()
        mock_pool, mock_conn = _make_pool_mock()
        # 第 1 次:主键查找(bigint)→ 第 2 次:_merge_source_skills 查已有 skills
        mock_conn.fetchrow = AsyncMock(
            side_effect=[{"id": 123, "occ": 2}, {"source_skills": ["old"]}]
        )

        async def fake_get_pool():
            return mock_pool

        monkeypatch.setattr("app.services.meta_learner._get_pool", fake_get_pool)

        ok = await learner._upsert_lesson(_make_lesson())
        assert ok is True
        assert mock_conn.execute.await_count == 1

        sql, *args = mock_conn.execute.await_args.args
        assert "UPDATE agent_meta_lessons" in sql
        assert "WHERE id = $6" in sql
        assert args[5] == 123
        assert not any(isinstance(a, UUID) for a in args)
        # _merge_source_skills 的查询同样传 int
        lookup_sql, lookup_arg = mock_conn.fetchrow.await_args_list[1].args
        assert "WHERE id = $1" in lookup_sql
        assert lookup_arg == 123

    @pytest.mark.asyncio
    async def test_delete_numeric_key_passes_int(self, monkeypatch):
        """delete_lesson:hydrate 自 DB 的数字串 key → 按 int 主键删除。"""
        learner = MetaLearner()
        mock_pool, mock_conn = _make_pool_mock()

        async def fake_get_pool():
            return mock_pool

        monkeypatch.setattr("app.services.meta_learner._get_pool", fake_get_pool)

        ok = await learner.delete_lesson("123")
        assert ok is True
        sql, *args = mock_conn.execute.await_args.args
        assert "DELETE FROM agent_meta_lessons WHERE id = $1" in sql
        assert args == [123]
        assert not any(isinstance(a, UUID) for a in args)

    @pytest.mark.asyncio
    async def test_delete_uuid_key_falls_back_to_type_title(self, monkeypatch):
        """delete_lesson:UUID 内存 key 无 bigint 映射 → 按 (lesson_type,title) 删。"""
        learner = MetaLearner()
        mock_pool, mock_conn = _make_pool_mock()
        uuid_key = "d3483336-d3a9-48fd-a0f8-ca9a5de23255"
        learner._lessons[uuid_key] = {
            "lessonId": uuid_key,
            "lessonType": "failure_pattern",
            "title": "T1",
        }
        learner._title_index[("failure_pattern", "T1")] = uuid_key

        async def fake_get_pool():
            return mock_pool

        monkeypatch.setattr("app.services.meta_learner._get_pool", fake_get_pool)

        ok = await learner.delete_lesson(uuid_key)
        assert ok is True
        sql, *args = mock_conn.execute.await_args.args
        assert "lesson_type = $1 AND title = $2" in sql
        assert args == ["failure_pattern", "T1"]
        assert not any(isinstance(a, UUID) for a in args)

    @pytest.mark.asyncio
    async def test_ensure_lesson_table_creates_bigint_id(self, monkeypatch):
        """自愈建表 DDL 的 id 必须是 bigint(与生产库一致),不是 uuid。"""
        learner = MetaLearner()
        mock_pool, mock_conn = _make_pool_mock()

        async def fake_get_pool():
            return mock_pool

        monkeypatch.setattr("app.services.meta_learner._get_pool", fake_get_pool)

        await learner._ensure_lesson_table()
        create_sql = mock_conn.execute.await_args_list[0].args[0]
        assert "CREATE TABLE IF NOT EXISTS agent_meta_lessons" in create_sql
        assert "id bigserial PRIMARY KEY" in create_sql
        assert "id uuid PRIMARY KEY" not in create_sql


# =============================================================================
# 回归:source_skills 生产库为 jsonb(非 text[])
# =============================================================================


class TestSourceSkillsJsonb:
    """source_skills jsonb:DDL / 写入序列化 / 读取归一化三处必须一致。"""

    @pytest.mark.asyncio
    async def test_ddl_uses_jsonb_not_text_array(self, monkeypatch):
        """DDL 必须与生产库一致:jsonb DEFAULT '[]'::jsonb,且不缺列。"""
        learner = MetaLearner()
        mock_pool, mock_conn = _make_pool_mock()

        async def fake_get_pool():
            return mock_pool

        monkeypatch.setattr("app.services.meta_learner._get_pool", fake_get_pool)

        await learner._ensure_lesson_table()
        create_sql = mock_conn.execute.await_args_list[0].args[0]
        assert "source_skills jsonb DEFAULT '[]'::jsonb" in create_sql
        assert "text[]" not in create_sql
        # 生产库存在但旧 DDL 缺失的列,必须补齐
        for col in (
            "user_id text",
            "anonymized_content text",
            "source_user_ids_hash text",
            "dp_noise_added boolean DEFAULT false",
        ):
            assert col in create_sql
        # 默认值与生产库对齐
        assert "occurrence_count integer DEFAULT 0" in create_sql
        assert "confidence double precision DEFAULT 0" in create_sql

    @pytest.mark.asyncio
    async def test_insert_passes_json_string_and_cast(self, monkeypatch):
        """INSERT:source_skills 参数是 JSON 字符串,SQL 含 $4::jsonb。"""
        learner = MetaLearner()
        mock_pool, mock_conn = _make_pool_mock()
        mock_conn.fetchrow = AsyncMock(return_value=None)  # 不存在 → INSERT

        async def fake_get_pool():
            return mock_pool

        monkeypatch.setattr("app.services.meta_learner._get_pool", fake_get_pool)

        lesson = _make_lesson()
        lesson["sourceSkills"] = ["甲-skill", "b"]
        ok = await learner._upsert_lesson(lesson)
        assert ok is True

        sql, *args = mock_conn.execute.await_args.args
        assert "INSERT INTO agent_meta_lessons" in sql
        assert "$4::jsonb" in sql
        assert isinstance(args[3], str)
        assert json.loads(args[3]) == ["甲-skill", "b"]
        # 不得把 list/tuple 直接交给 asyncpg(未注册 codec 会类型报错)
        assert not any(isinstance(a, (list, tuple)) for a in args)

    @pytest.mark.asyncio
    async def test_update_passes_json_string_and_cast(self, monkeypatch):
        """UPDATE:source_skills 参数是 JSON 字符串,SQL 含 $2::jsonb(与 INSERT 一并处理)。"""
        learner = MetaLearner()
        mock_pool, mock_conn = _make_pool_mock()
        # 第 1 次:主键查找;第 2 次:_merge_source_skills 读到 jsonb 的 str 形态
        mock_conn.fetchrow = AsyncMock(
            side_effect=[{"id": 123, "occ": 2}, {"source_skills": '["old"]'}]
        )

        async def fake_get_pool():
            return mock_pool

        monkeypatch.setattr("app.services.meta_learner._get_pool", fake_get_pool)

        ok = await learner._upsert_lesson(_make_lesson())
        assert ok is True

        sql, *args = mock_conn.execute.await_args.args
        assert "UPDATE agent_meta_lessons" in sql
        assert "source_skills = $2::jsonb" in sql
        assert isinstance(args[1], str)
        assert json.loads(args[1]) == ["old", "s1"]
        assert not any(isinstance(a, (list, tuple)) for a in args)

    def test_coerce_source_skills_str_and_list(self):
        """读取归一化:str(jsonb 无 codec)与 list 都得到 list[str]。"""
        coerce = MetaLearner._coerce_source_skills
        assert coerce('["a","b"]') == ["a", "b"]
        assert coerce(["a", "b"]) == ["a", "b"]
        assert coerce(None) == []
        assert coerce("not-json") == []
        assert coerce('{"a":1}') == []

    @pytest.mark.asyncio
    async def test_load_all_lessons_handles_jsonb_str(self, monkeypatch):
        """load_all_lessons 对 str / list 两种返回都得到 list[str]。"""
        learner = MetaLearner()
        rows = [
            make_db_row(
                lesson_id="11111111-1111-1111-1111-111111111111",
                source_skills='["x","y"]',  # asyncpg jsonb 无 codec 时返回 str
            ),
            make_db_row(
                lesson_id="22222222-2222-2222-2222-222222222222",
                title="T2",
                source_skills=["z"],  # 已注册 codec 时返回 list
            ),
        ]
        mock_pool = MagicMock()
        mock_conn = MagicMock()
        mock_pool.acquire.return_value.__aenter__ = AsyncMock(return_value=mock_conn)
        mock_pool.acquire.return_value.__aexit__ = AsyncMock(return_value=None)
        mock_conn.fetch = AsyncMock(return_value=rows)

        async def fake_get_pool():
            return mock_pool

        monkeypatch.setattr("app.services.meta_learner._get_pool", fake_get_pool)

        count = await learner.load_all_lessons()
        assert count == 2
        assert learner._lessons[
            "11111111-1111-1111-1111-111111111111"
        ]["sourceSkills"] == ["x", "y"]
        assert learner._lessons[
            "22222222-2222-2222-2222-222222222222"
        ]["sourceSkills"] == ["z"]

    @pytest.mark.asyncio
    async def test_merge_source_skills_handles_str_and_list(self):
        """_merge_source_skills 对 str / list 都能合并,返回类型恒为 list。"""
        learner = MetaLearner()
        conn = MagicMock()
        for raw in ('["a"]', ["a"]):
            conn.fetchrow = AsyncMock(return_value={"source_skills": raw})
            merged = await learner._merge_source_skills(conn, 1, ["b"])
            assert isinstance(merged, list)
            assert merged == ["a", "b"]


# =============================================================================
# G-759(2026-10-03):get_status 的 loadState 对外投影 —— 四档逐档可读出
# =============================================================================
#
# G-748 把"读失败也固化"收回同一份判据(_load_lifecycle.state_label),
# 但 meta_learner.get_status() 没有对外投影这一层 —— 运维从
# `GET /api/admin/meta-learner/status` 读不到"是没试过 / 退避中 / 已放弃 / 已固化"。
# 本段把四档钉在**对外可读的返回体**上(形状按行为规格 ab_test_tracker.get_status),
# 注入机制逐字独立实现 tests/test_loader_failure_not_frozen.py 的四段形态:
#   _FakeConn(预设异常序列,耗尽即抛) + _FakeClock(替换 _monotonic,不真 sleep)
#   + _inject(替换 _get_pool / _monotonic)。全程零 DB 句柄。


class _FakeConn:
    """fetch 按 outcomes 序列给出;Exception 项抛错;序列耗尽 ⇒ AssertionError。

    "耗尽即抛"是判据的一部分:loaded 之后任何多余的 DB 调用都必须炸出来,
    而不是静默返回空 —— 后者正好复刻本票要防的"把没读到当读到空"。
    """

    def __init__(self, outcomes: list) -> None:
        self._outcomes = list(outcomes)
        self.calls = 0

    def _pop(self, kind: str):
        self.calls += 1
        if not self._outcomes:
            raise AssertionError(
                f"{kind} 在已无预设结果时被再次调用(不应再打 DB)"
            )
        out = self._outcomes.pop(0)
        if isinstance(out, BaseException):
            raise out
        return out

    async def fetch(self, *args):
        return self._pop("fetch")

    async def fetchrow(self, *args):
        return self._pop("fetchrow")

    async def execute(self, *args) -> None:
        """DDL / 自愈建表通道:不消耗预设、不计入 calls。

        用例断言的是"读了几次数据",建表这类写操作不得混进计数里。
        """
        return None


class _AcquireCtx:
    def __init__(self, conn: _FakeConn) -> None:
        self._conn = conn

    async def __aenter__(self) -> _FakeConn:
        return self._conn

    async def __aexit__(self, *exc: object) -> bool:
        return False


class _FakePool:
    def __init__(self, conn: _FakeConn) -> None:
        self._conn = conn

    def acquire(self) -> _AcquireCtx:
        return _AcquireCtx(self._conn)


class _FakeClock:
    """替换 _monotonic:模拟退避时间流逝,不真 sleep。"""

    def __init__(self) -> None:
        self.t = 1000.0

    def __call__(self) -> float:
        return self.t

    def advance(self, seconds: float) -> None:
        self.t += seconds


def _inject_meta(monkeypatch, conn: _FakeConn) -> _FakeClock:
    """把 meta_learner 的 _get_pool / _monotonic 换成假件(注入点=本模块)。"""
    clock = _FakeClock()
    monkeypatch.setattr("app.services.meta_learner._monotonic", clock)

    async def _get_pool() -> _FakePool:
        return _FakePool(conn)

    monkeypatch.setattr("app.services.meta_learner._get_pool", _get_pool)
    return clock


@pytest.mark.asyncio
async def test_meta_load_state_never_tried_then_retry_backoff_then_loaded(monkeypatch):
    """四档前三档逐档可读出:never_tried → retry_backoff → loaded。

    与 ab_test_tracker 的成对①逐字同形:一次读失败**不得**置 loaded,
    退避窗口内不打 DB,窗口过后真重试并固化(读到空表 = 权威的空,可固化)。
    """
    conn = _FakeConn([ConnectionError("transient db down"), []])
    clock = _inject_meta(monkeypatch, conn)
    ml = MetaLearner()

    # 档① 从未尝试:全新实例,还没碰过 DB
    status = ml.get_status()
    assert status["loaded"] is False
    assert status["loadFailures"] == 0
    assert status["loadState"] == "never_tried"

    await ml._ensure_loaded()
    assert conn.calls == 1
    # 档② 退避中:读失败不置 loaded(旧实现在这里已被 finally 置 True)
    assert ml._loaded is False
    assert ml._load_failures == 1
    status = ml.get_status()
    assert status["loaded"] is False
    assert status["loadFailures"] == 1
    assert status["loadState"] == "retry_backoff"

    # 有界退避:窗口内反复调用也不得打爆 IO
    await ml._ensure_loaded()
    await ml._ensure_loaded()
    assert conn.calls == 1

    # 档④ 已固化:窗口过后真重试,这次读到空表(成功)可以固化
    clock.advance(_BASE_S + 0.01)
    await ml._ensure_loaded()
    assert conn.calls == 2
    assert ml._loaded is True
    assert ml._load_failures == 0
    status = ml.get_status()
    assert status["loaded"] is True
    assert status["loadFailures"] == 0
    assert status["loadState"] == "loaded"


@pytest.mark.asyncio
async def test_meta_load_state_gave_up_still_not_loaded(monkeypatch):
    """档③ gave_up:失败计数到上限 ⇒ 停止自动重试,但 loaded 仍 False。

    "试了 N 次都失败"≠"没有数据" —— 投影必须让运维一眼看出这是读不到。
    """
    max_failures = _MAX_CONSECUTIVE_FAILURES
    conn = _FakeConn([ConnectionError(f"db down #{i}") for i in range(max_failures)])
    clock = _inject_meta(monkeypatch, conn)
    ml = MetaLearner()

    for _ in range(max_failures):
        clock.advance(_MAX_S + 1.0)  # 每次都跨过退避窗口
        await ml._ensure_loaded()
    assert conn.calls == max_failures
    assert ml._loaded is False
    assert ml._load_failures == max_failures

    # 放弃后:不再打 DB(有界),但 loaded 仍 False
    clock.advance(_MAX_S + 1.0)
    await ml._ensure_loaded()
    assert conn.calls == max_failures
    status = ml.get_status()
    assert status["loaded"] is False
    assert status["loadFailures"] == max_failures
    assert status["loadState"] == "gave_up"


@pytest.mark.asyncio
async def test_meta_load_state_read_failure_visible_in_api_projection(monkeypatch):
    """API 出口可读:routers/meta_learning 直读 get_status()["learner"]。

    钉住"投影真的到了运维面":读失败时该出口必须能读到 retry_backoff,
    而不是只读到 totalLessons=0(那正是本票要修的运维可见性缺口)。
    """
    from app.services.meta_learner import meta_learner as _singleton

    conn = _FakeConn([ConnectionError("transient db down")])
    _inject_meta(monkeypatch, conn)
    # 隔离:本测试直读单例(与 routers/meta_learning 同对象),先把单例拨回"从未加载"
    # 的干净态。否则上一个测试残留的 _lessons 会让 totalLessons 非 0,把"读失败被读成
    # 确实没有 lessons"的投影缺口掩盖掉(本票要钉住的正好是这条运维可见性)。
    _singleton._lessons = {}
    _singleton._title_index = {}
    _singleton._loaded = False
    _singleton._load_failures = 0
    _singleton._load_next_attempt_s = 0.0
    _singleton._load_give_up_logged = False
    await _singleton._ensure_loaded()

    # routers/meta_learning.py:35 的 `{"learner": meta_learner.get_status()}`
    learner_view = _singleton.get_status()
    assert learner_view["loadState"] == "retry_backoff"
    assert learner_view["loaded"] is False
    # 既有三键语义不变(不得因加投影而改动)
    assert learner_view["totalLessons"] == 0
    assert learner_view["avgConfidence"] == 0.0


def test_meta_get_status_load_state_has_no_fifth_state():
    """形状锁:投影词汇只许来自 _load_lifecycle 四档,不得新增第五档。

    同 tests/test_crash_budget_b76.py 的口径 —— crash-loop-stopped 是崩溃预算
    的终态,与"读不到"的四档不同义,不得混进 loadState 的取值域。
    """
    import inspect

    from app.services import _load_lifecycle as ll

    allowed = {
        ll.STATE_LOADED,
        ll.STATE_NEVER_TRIED,
        ll.STATE_RETRY_BACKOFF,
        ll.STATE_GAVE_UP,
    }
    seen = set()
    for failures, loaded in (
        (0, False),
        (1, False),
        (ll.LOAD_MAX_CONSECUTIVE_FAILURES - 1, False),
        (ll.LOAD_MAX_CONSECUTIVE_FAILURES, False),
        (ll.LOAD_MAX_CONSECUTIVE_FAILURES, True),
        (0, True),
    ):
        seen.add(ll.state_label(loaded=loaded, failures=failures))
    assert seen == allowed
    assert "crash-loop-stopped" not in seen

    # 本模块源码不得写死四档字面量(词汇表唯一来源 = _load_lifecycle)
    src = inspect.getsource(sys.modules[MetaLearner.__module__])
    for literal in ('"never_tried"', '"retry_backoff"', '"gave_up"'):
        assert literal not in src, f"meta_learner 又抄了一份词汇:{literal}"
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
