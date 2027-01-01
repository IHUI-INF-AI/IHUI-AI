import json

import httpx
import pytest

from app.services import workbuddy_direct_api as wda


APP = {
    "application_id": "cb_pjTpKgljWZqLsLS5YmZ2",
    "application_name": "活页简报",
}


def _tasks_payload(completed: bool, status: str | None = None) -> dict:
    return {
        "code": 0,
        "data": {
            "tasks": [
                {
                    "task_code": "Buddy_APP_Click",
                    "accept_status": status or ("completed" if completed else "accepted"),
                    "progress": {"current": 1 if completed else 0, "target": 1},
                }
            ]
        },
    }


def test_parse_buddy_applications_reads_real_ids() -> None:
    apps = wda.parse_buddy_applications(
        {"code": 0, "data": {"applications": [APP, {"application_id": "", "application_name": "空"}]}}
    )
    assert apps == [APP]
    assert wda.parse_buddy_applications({"code": 0, "data": {}}) == []


def test_build_buddy_app_click_events_matches_client_fields() -> None:
    events = wda.build_buddy_app_click_events(APP["application_id"], APP["application_name"])
    assert events == [
        {"eventCode": "buddyapp_discover_click"},
        {
            "eventCode": "buddyapp_enter_click",
            "elementId": APP["application_id"],
            "elementName": APP["application_name"],
            "position": 1,
            "isFirstPage": True,
        },
    ]
    assert wda.build_buddy_app_click_events("", "x") == []


@pytest.mark.asyncio
async def test_buddy_app_click_reports_real_app_and_detects_progress() -> None:
    state = {"completed": False, "report_body": None, "order": [], "accept_body": None}

    def transport(request: httpx.Request) -> httpx.Response:
        if request.url.path == "/v2/activity/growth/tasks/accept":
            state["order"].append("accept")
            state["accept_body"] = json.loads(request.content)
            return httpx.Response(200, json={"code": 0, "data": {"results": []}})
        if request.url.path.endswith("/api/v1/open-platform/buddy_application"):
            state["order"].append("app")
            assert request.url.params.get("limit") == "1"
            return httpx.Response(200, json={"code": 0, "data": {"applications": [APP]}})
        if request.url.path == "/v2/report":
            state["order"].append("report")
            state["report_body"] = json.loads(request.content)
            state["completed"] = True
            return httpx.Response(200, json={"code": 0, "msg": "OK"})
        raise AssertionError(f"unexpected request: {request.method} {request.url}")

    async def read_tasks() -> dict:
        return _tasks_payload(state["completed"])

    async with httpx.AsyncClient(transport=httpx.MockTransport(transport)) as client:
        result = await wda.run_buddy_app_click_task(
            client, "token", "uid", "nick", "Buddy_APP_Click", read_tasks
        )

    assert result.ok is True
    assert result.reason == wda.REASON_OK
    # 2027-01-01 修正:新号未接受态必须先 accept,再取真实应用、再上报事件
    assert state["order"] == ["accept", "app", "report"]
    assert state["accept_body"] == {"task_codes": ["Buddy_APP_Click"]}
    events = state["report_body"]
    assert [e["eventCode"] for e in events] == [
        "buddyapp_discover_click",
        "buddyapp_enter_click",
    ]
    assert events[1]["elementId"] == APP["application_id"]
    assert events[1]["elementName"] == APP["application_name"]
    assert events[1]["position"] == 1
    assert events[1]["isFirstPage"] is True
    # 公共指纹由 report_desktop 注入,事件里不再缺字段
    assert events[0].get("deviceId") or events[0].get("uid") or events[0].get("userId")


@pytest.mark.asyncio
async def test_buddy_app_click_report_accepted_but_no_progress_not_ok() -> None:
    def transport(request: httpx.Request) -> httpx.Response:
        if request.url.path == "/v2/activity/growth/tasks/accept":
            return httpx.Response(200, json={"code": 0, "data": {"results": []}})
        if request.url.path.endswith("/api/v1/open-platform/buddy_application"):
            return httpx.Response(200, json={"code": 0, "data": {"applications": [APP]}})
        if request.url.path == "/v2/report":
            return httpx.Response(200, json={"code": 0, "msg": "OK"})
        raise AssertionError(f"unexpected request: {request.method} {request.url}")

    async def read_tasks() -> dict:
        return _tasks_payload(False)

    async with httpx.AsyncClient(transport=httpx.MockTransport(transport)) as client:
        result = await wda.run_buddy_app_click_task(
            client, "token", "uid", "nick", "Buddy_APP_Click", read_tasks
        )

    assert result.ok is False
    assert result.reason == wda.REASON_NO_PROGRESS_ADVANCE


@pytest.mark.asyncio
async def test_buddy_app_click_falls_back_to_search_when_list_empty() -> None:
    called = {"search": False, "completed": False}

    def transport(request: httpx.Request) -> httpx.Response:
        if request.url.path == "/v2/activity/growth/tasks/accept":
            return httpx.Response(200, json={"code": 0, "data": {"results": []}})
        if request.url.path.endswith("/api/v1/open-platform/buddy_application"):
            return httpx.Response(200, json={"code": 0, "data": {"applications": []}})
        if request.url.path.endswith("/api/v1/open-platform/buddy_application/search"):
            called["search"] = True
            return httpx.Response(200, json={"code": 0, "data": {"applications": [APP]}})
        if request.url.path == "/v2/report":
            called["completed"] = True
            return httpx.Response(200, json={"code": 0, "msg": "OK"})
        raise AssertionError(f"unexpected request: {request.method} {request.url}")

    async def read_tasks() -> dict:
        return _tasks_payload(called["completed"])

    async with httpx.AsyncClient(transport=httpx.MockTransport(transport)) as client:
        result = await wda.run_buddy_app_click_task(
            client, "token", "uid", "nick", "Buddy_APP_Click", read_tasks
        )

    assert called["search"] is True
    assert result.ok is True


@pytest.mark.asyncio
async def test_buddy_app_click_accept_status_change_alone_is_not_completion() -> None:
    """新号 not_accepted → accept 后变 accepted 但 progress 仍 0 ⇒ 不得误判完成。"""
    state = {"accepted": False, "reports": 0}

    def transport(request: httpx.Request) -> httpx.Response:
        if request.url.path == "/v2/activity/growth/tasks/accept":
            state["accepted"] = True
            return httpx.Response(200, json={"code": 0, "data": {"results": []}})
        if request.url.path.endswith("/api/v1/open-platform/buddy_application"):
            return httpx.Response(200, json={"code": 0, "data": {"applications": [APP]}})
        if request.url.path == "/v2/report":
            state["reports"] += 1
            return httpx.Response(200, json={"code": 0, "msg": "OK"})
        raise AssertionError(f"unexpected request: {request.method} {request.url}")

    async def read_tasks() -> dict:
        return _tasks_payload(False, status="accepted" if state["accepted"] else "not_accepted")

    async with httpx.AsyncClient(transport=httpx.MockTransport(transport)) as client:
        result = await wda.run_buddy_app_click_task(
            client, "token", "uid", "nick", "Buddy_APP_Click", read_tasks
        )

    assert state["accepted"] is True
    assert state["reports"] >= 1
    assert result.ok is False
    assert result.reason == wda.REASON_NO_PROGRESS_ADVANCE
