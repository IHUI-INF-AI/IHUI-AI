from __future__ import annotations

from typing import Any

from app.tools import learning_report_tools
from app.tools.learning_report_tools import generate_learning_report, get_parent_progress

_UID = "11111111-2222-4333-8444-555555555555"


def _mock(method, path, **kwargs):
    calls = []

    async def fake(m, p, **kw):
        calls.append({"method": m, "path": p, **kw})
        if p == "/api/ai-marking/report":
            return {
                "ok": True,
                "totalCount": 2,
                "avgRate": 82.5,
                "highlights": ["已完成 2 次批改，平均得分率 82.5%"],
                "subjects": [{"subject": "数学", "count": 2, "avgRate": 82.5, "wrongCount": 1}],
                "weakPoints": [{"errorType": "计算错误", "count": 1, "advice": "慢算多验算"}],
                "suggestions": ["把错题重做一遍"],
            }
        if p == "/api/ai-marking/analysis":
            return {
                "ok": True,
                "totalCount": 2,
                "avgRate": 82.5,
                "suggestions": ["把错题重做一遍"],
                "weakPoints": [],
            }
        raise AssertionError(p)

    return fake, calls


class TestLearningReportTools:
    async def test_report_builds_readable_text(self, monkeypatch):
        fake, calls = _mock(None, None)
        monkeypatch.setattr(learning_report_tools, "api_request", fake)
        res = await generate_learning_report({"__user_id": _UID, "days": 7})
        assert res["ok"] is True
        assert res["days"] == 7
        assert res["totalCount"] == 2
        assert "近 7 天学习报告" in res["report"]
        assert "计算错误：慢算多验算" in res["weakPoints"]
        assert "建议：把错题重做一遍" in res["report"]
        assert calls[0]["path"] == "/api/ai-marking/report"
        assert calls[0]["params"] == {"days": 7}

    async def test_progress_maps_rate_to_ratio(self, monkeypatch):
        fake, calls = _mock(None, None)
        monkeypatch.setattr(learning_report_tools, "api_request", fake)
        res = await get_parent_progress({"__user_id": _UID})
        assert res["ok"] is True
        assert res["days"] == 7
        assert res["progress"] == 0.825
        assert res["next"] == "把错题重做一遍"
        assert calls[0]["path"] == "/api/ai-marking/analysis"

    async def test_invalid_days_and_missing_user(self):
        res = await generate_learning_report({"__user_id": _UID, "days": 0})
        assert res["ok"] is False and res["errorCode"] == "INVALID_DAYS"
        res = await get_parent_progress({"days": 7})
        assert res["ok"] is False and res["errorCode"] == "MISSING_USER"

    async def test_upstream_failure_is_structured(self, monkeypatch):
        async def fake_fail(m, p, **kw):
            return {"ok": False, "errorCode": "HTTP_500", "message": "学情分析生成失败"}

        monkeypatch.setattr(learning_report_tools, "api_request", fake_fail)
        res = await get_parent_progress({"__user_id": _UID, "days": 7})
        assert res["ok"] is False and res["errorCode"] == "HTTP_500"