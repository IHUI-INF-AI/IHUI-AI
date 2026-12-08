# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""P3-06 master_memory：用户作用域、团队作用域内部票、显式写入、遗忘归属校验。"""

from __future__ import annotations

import json
from typing import Any

import httpx
import pytest

from app.core.config import settings
from app.services.master_tools.memory import MasterMemoryTool

SECRET = "unit-test-shared-jwt-secret-0123456789-abcdefgh"
UID = "6b8cd0f6-546f-44c8-853a-5f96edbe08be"
TEAM_ID = "3f2b1c9d-8e7a-4b6c-9d0e-1f2a3b4c5d6e"


@pytest.fixture()
def with_jwt_secret(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr(settings, "jwt_secret", SECRET, raising=False)
    monkeypatch.delenv("AI_CALLBACK_SECRET", raising=False)


class FakeMemoryService:
    def __init__(self) -> None:
        self.saved: list[dict[str, Any]] = []
        self.deleted: list[tuple[str, str]] = []
        self.exists = True
        # 命中过滤类用例用：给定时按原样返回，不造 "query:top_k" 假条目
        self.rows: list[dict[str, Any]] | None = None

    async def recall(self, user_id: str, query: str, top_k: int) -> list[dict[str, Any]]:
        if self.rows is not None:
            return list(self.rows)
        return [{"id": "mem-1", "content": f"{query}:{top_k}", "userId": user_id}]

    async def save(self, **kwargs: Any) -> dict[str, Any]:
        self.saved.append(kwargs)
        return {"id": "mem-2", **kwargs}

    async def delete_semantic(self, user_id: str, memory_id: str) -> bool:
        self.deleted.append((user_id, memory_id))
        return self.exists


@pytest.mark.asyncio
async def test_search_returns_items() -> None:
    envelope = await MasterMemoryTool(FakeMemoryService()).handle(
        {"action": "memory_search", "query": "偏好", "limit": 3}, user_id="user-1"
    )

    assert envelope["ok"] is True
    assert envelope["data"]["items"][0]["content"] == "偏好:3"


@pytest.mark.asyncio
async def test_write_forces_semantic_layer_and_metadata() -> None:
    service = FakeMemoryService()
    envelope = await MasterMemoryTool(service).handle(
        {
            "action": "memory_write",
            "content": "用户偏好中文回复",
            "kind": "preference",
            "source": "conversation:1",
            "importance": 0.9,
        },
        user_id="user-1",
    )

    assert envelope["ok"] is True
    saved = service.saved[0]
    assert saved["layer"] == "semantic"
    assert saved["metadata"] == {"kind": "preference", "source": "conversation:1"}
    assert saved["importance_score"] == 0.9


@pytest.mark.asyncio
async def test_forget_rejects_other_users_memory() -> None:
    service = FakeMemoryService()
    service.exists = False
    envelope = await MasterMemoryTool(service).handle(
        {"action": "memory_forget", "memoryId": "mem-1", "reason": "过期"},
        user_id="user-1",
    )

    assert envelope["ok"] is False
    assert envelope["error"]["code"] == "MEMORY_NOT_FOUND"
    assert service.deleted == [("user-1", "mem-1")]


@pytest.mark.asyncio
async def test_agent_scope_requires_scope_id() -> None:
    envelope = await MasterMemoryTool(FakeMemoryService()).handle(
        {"action": "memory_search", "query": "决策", "scope": "agent"},
        user_id="user-1",
    )

    assert envelope["ok"] is False
    assert envelope["error"]["code"] == "MEMORY_SCOPE_ID_REQUIRED"


@pytest.mark.asyncio
async def test_agent_scope_write_marks_metadata_and_keeps_user_owner() -> None:
    service = FakeMemoryService()
    envelope = await MasterMemoryTool(service).handle(
        {
            "action": "memory_write",
            "content": "这个子智能体偏好先跑单测",
            "scope": "agent",
            "scopeId": "agent-a",
            "kind": "preference",
        },
        user_id="user-1",
    )

    assert envelope["ok"] is True
    assert envelope["data"]["scope"] == "agent"
    assert envelope["data"]["agentId"] == "agent-a"
    saved = service.saved[0]
    assert saved["user_id"] == "user-1"
    assert saved["metadata"] == {
        "kind": "preference",
        "scope": "agent",
        "agent": "agent-a",
        "source": None,
    }


@pytest.mark.asyncio
async def test_agent_scope_search_filters_by_agent_and_widens_recall() -> None:
    service = FakeMemoryService()
    service.rows = [
        {"id": "m-a", "entry": {"metadata": {"scope": "agent", "agent": "agent-a"}}},
        {"id": "m-b", "entry": {"metadata": {"scope": "agent", "agent": "agent-b"}}},
        {"id": "m-user", "entry": {"metadata": {"kind": "fact"}}},
        {"id": "m-plain", "content": "没有 entry 的旧行"},
    ]

    envelope = await MasterMemoryTool(service).handle(
        {"action": "memory_search", "query": "偏好", "scope": "agent", "scopeId": "agent-a"},
        user_id="user-1",
    )

    assert envelope["ok"] is True
    assert [item["id"] for item in envelope["data"]["items"]] == ["m-a"]
    assert envelope["data"]["agentId"] == "agent-a"

    # 语义召回先放宽 4 倍再过滤：别的 agent / 别的 scope 一条都不能串进来
    widened = await MasterMemoryTool(FakeMemoryService()).handle(
        {"action": "memory_search", "query": "偏好", "scope": "agent", "scopeId": "agent-a"},
        user_id="user-1",
    )
    assert widened["data"]["items"] == []
    assert widened["data"]["agentId"] == "agent-a"


def _team_tool(handler: Any) -> MasterMemoryTool:
    return MasterMemoryTool(
        base_url="http://api.test",
        transport=httpx.MockTransport(handler),
    )


@pytest.mark.asyncio
async def test_team_search_uses_scoped_internal_ticket(with_jwt_secret: None) -> None:
    seen: dict[str, Any] = {}

    def handler(request: httpx.Request) -> httpx.Response:
        seen["url"] = str(request.url)
        seen["headers"] = dict(request.headers)
        return httpx.Response(
            200,
            json={
                "code": 0,
                "message": "success",
                "data": [{"id": "tm-1", "kind": "decision", "title": "发布约定"}],
            },
        )

    tool = _team_tool(handler)
    envelope = await tool.handle(
        {
            "action": "memory_search",
            "scope": "team",
            "scopeId": TEAM_ID,
            "query": "发布",
            "kind": "decision",
            "limit": 3,
        },
        user_id=UID,
    )

    assert envelope["ok"] is True
    assert envelope["data"]["items"][0]["id"] == "tm-1"
    assert envelope["data"]["scopeId"] == TEAM_ID
    assert f"scopeId={TEAM_ID}" in seen["url"]
    assert "keyword=%E5%8F%91%E5%B8%83" in seen["url"]
    assert seen["headers"]["x-user-id"] == UID
    assert seen["headers"]["x-internal-service-ticket"]


@pytest.mark.asyncio
async def test_team_write_maps_summary_to_title_and_rejects_user_kind(
    with_jwt_secret: None,
) -> None:
    seen: dict[str, Any] = {}

    def handler(request: httpx.Request) -> httpx.Response:
        if request.method == "POST":
            seen["body"] = json.loads(request.content)
            return httpx.Response(
                200,
                json={"code": 0, "message": "success", "data": {"id": "tm-2", **seen["body"]}},
            )
        raise AssertionError("unexpected request")

    tool = _team_tool(handler)
    envelope = await tool.handle(
        {
            "action": "memory_write",
            "scope": "team",
            "scopeId": TEAM_ID,
            "kind": "decision",
            "summary": "数据库迁移窗口",
            "content": "迁移必须在低峰期执行。",
            "tags": ["db", "ops"],
        },
        user_id=UID,
    )

    assert envelope["ok"] is True
    assert seen["body"]["title"] == "数据库迁移窗口"
    assert seen["body"]["kind"] == "decision"

    bad = await tool.handle(
        {
            "action": "memory_write",
            "scope": "team",
            "scopeId": TEAM_ID,
            "kind": "preference",
            "content": "x",
        },
        user_id=UID,
    )
    assert bad["ok"] is False
    assert bad["error"]["code"] == "MEMORY_KIND_UNSUPPORTED"


@pytest.mark.asyncio
async def test_team_requires_scope_id_and_maps_forbidden(
    with_jwt_secret: None,
) -> None:
    tool = _team_tool(lambda request: httpx.Response(403, json={"code": 403, "message": "无权"}))
    missing = await tool.handle(
        {"action": "memory_search", "scope": "team", "query": "x"},
        user_id=UID,
    )
    assert missing["error"]["code"] == "MEMORY_SCOPE_ID_REQUIRED"

    forbidden = await tool.handle(
        {"action": "memory_search", "scope": "team", "scopeId": TEAM_ID, "query": "x"},
        user_id=UID,
    )
    assert forbidden["error"]["code"] == "MEMORY_SCOPE_FORBIDDEN"



# ── project 作用域（2026-12-03） ──────────────────────────────────────────


def _make_project(tmp_path: Any) -> Any:
    project = tmp_path / "demo-project"
    project.mkdir()
    (project / "AGENTS.md").write_text("# AGENTS\n\n项目约定：中文回复。\n", encoding="utf-8")
    (project / "PROJECT_PLAN.md").write_text(
        "- [ ] 未完成任务A\n- [x] 已完成任务B\n", encoding="utf-8"
    )
    (project / "package.json").write_text(
        '{"name":"demo","version":"1.2.3","scripts":{"dev":"vite"}}', encoding="utf-8"
    )
    (project / "src").mkdir()
    (project / "src" / "main.ts").write_text("export const needle = '找得到';\n", encoding="utf-8")
    return project


@pytest.mark.asyncio
async def test_project_brief_reads_whitelisted_files(
    tmp_path: Any, monkeypatch: pytest.MonkeyPatch
) -> None:
    project = _make_project(tmp_path)
    monkeypatch.setenv("MASTER_PROJECT_ROOTS", str(tmp_path))

    envelope = await MasterMemoryTool(FakeMemoryService()).handle(
        {"action": "project_brief", "scope": "project", "projectPath": str(project)},
        user_id="user-1",
    )

    assert envelope["ok"] is True
    data = envelope["data"]
    assert data["name"] == "demo-project"
    assert data["plan"]["openCount"] == 1
    assert data["package"]["name"] == "demo"
    assert "项目约定" in data["brief"]


@pytest.mark.asyncio
async def test_project_search_is_bounded_and_returns_line_hits(
    tmp_path: Any, monkeypatch: pytest.MonkeyPatch
) -> None:
    project = _make_project(tmp_path)
    monkeypatch.setenv("MASTER_PROJECT_ROOTS", str(tmp_path))

    envelope = await MasterMemoryTool(FakeMemoryService()).handle(
        {
            "action": "memory_search",
            "scope": "project",
            "projectPath": str(project),
            "query": "找得到",
            "source": "files",
        },
        user_id="user-1",
    )

    assert envelope["ok"] is True
    items = envelope["data"]["items"]
    assert items and items[0]["file"] == "src/main.ts"
    assert items[0]["line"] == 1


@pytest.mark.asyncio
async def test_project_write_lands_in_project_scoped_memory(
    tmp_path: Any, monkeypatch: pytest.MonkeyPatch
) -> None:
    project = _make_project(tmp_path)
    monkeypatch.setenv("MASTER_PROJECT_ROOTS", str(tmp_path))
    service = FakeMemoryService()

    envelope = await MasterMemoryTool(service).handle(
        {
            "action": "memory_write",
            "scope": "project",
            "projectPath": str(project),
            "content": "该项目的发布分支是 main",
            "kind": "fact",
        },
        user_id="user-1",
    )

    assert envelope["ok"] is True
    saved = service.saved[0]
    assert saved["metadata"]["scope"] == "project"
    assert saved["metadata"]["project"] == str(project.resolve())


@pytest.mark.asyncio
async def test_project_path_outside_roots_is_denied(
    tmp_path: Any, monkeypatch: pytest.MonkeyPatch
) -> None:
    project = _make_project(tmp_path)
    allowed = tmp_path / "allowed"
    allowed.mkdir()
    monkeypatch.setenv("MASTER_PROJECT_ROOTS", str(allowed))

    envelope = await MasterMemoryTool(FakeMemoryService()).handle(
        {"action": "project_brief", "scope": "project", "projectPath": str(project)},
        user_id="user-1",
    )

    assert envelope["ok"] is False
    assert envelope["error"]["code"] == "MEMORY_PROJECT_FORBIDDEN"
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
