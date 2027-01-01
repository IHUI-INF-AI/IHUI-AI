import json

import httpx
import pytest

from app.services import workbuddy_direct_api as wda


def _tasks_payload(completed: bool) -> dict:
    return {
        "code": 0,
        "data": {
            "tasks": [
                {
                    "task_code": "wb_finder_follow",
                    "accept_status": "completed" if completed else "accepted",
                    "progress": {"current": 1 if completed else 0, "target": 1},
                }
            ]
        },
    }


def test_build_direct_task_events_dedups_and_keeps_order() -> None:
    assert wda.build_direct_task_events(["wb_finder_follow", "", "wb_finder_follow"]) == [
        {"eventCode": "wb_finder_follow"}
    ]
    assert wda.build_direct_task_events([]) == []


@pytest.mark.asyncio
async def test_direct_task_event_reports_task_code_and_detects_progress() -> None:
    state = {"completed": False, "accept": None, "report": None}

    def transport(request: httpx.Request) -> httpx.Response:
        if request.url.path == "/v2/activity/growth/tasks/accept":
            state["accept"] = json.loads(request.content)
            return httpx.Response(200, json={"code": 0, "data": {}})
        if request.url.path == "/v2/report":
            state["report"] = json.loads(request.content)
            state["completed"] = True
            return httpx.Response(200, json={"code": 0, "msg": "OK"})
        raise AssertionError(f"unexpected request: {request.method} {request.url}")

    async def read_tasks() -> dict:
        return _tasks_payload(state["completed"])

    async with httpx.AsyncClient(transport=httpx.MockTransport(transport)) as client:
        result = await wda.run_direct_task_events(
            client, "token", "uid", "nick", "wb_finder_follow", read_tasks,
            event_codes=("wb_finder_follow",),
        )

    assert result.ok is True
    assert result.reason == wda.REASON_OK
    assert state["accept"] == {"task_codes": ["wb_finder_follow"]}
    assert [e["eventCode"] for e in state["report"]] == ["wb_finder_follow"]
    assert state["report"][0].get("userId") == "uid"


@pytest.mark.asyncio
async def test_direct_task_event_no_progress_is_not_ok() -> None:
    def transport(request: httpx.Request) -> httpx.Response:
        if request.url.path == "/v2/activity/growth/tasks/accept":
            return httpx.Response(200, json={"code": 0, "data": {}})
        if request.url.path == "/v2/report":
            return httpx.Response(200, json={"code": 0, "msg": "OK"})
        raise AssertionError(f"unexpected request: {request.method} {request.url}")

    async def read_tasks() -> dict:
        return _tasks_payload(False)

    async with httpx.AsyncClient(transport=httpx.MockTransport(transport)) as client:
        result = await wda.run_direct_task_events(
            client, "token", "uid", "nick", "wb_finder_follow", read_tasks,
            event_codes=("wb_finder_follow",),
        )

    assert result.ok is False
    assert result.reason == wda.REASON_NO_PROGRESS_ADVANCE
