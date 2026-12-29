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
        self.updated: list[dict[str, Any]] = []
        self.semantic_rows: dict[str, dict[str, Any]] = {}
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

    async def get_semantic(self, user_id: str, memory_id: str) -> dict[str, Any] | None:
        _ = user_id
        row = self.semantic_rows.get(memory_id)
        return dict(row) if row else None

    async def update_semantic(
        self,
        user_id: str,
        memory_id: str,
        *,
        content: str | None = None,
        importance_score: float | None = None,
        metadata_patch: dict[str, Any] | None = None,
    ) -> dict[str, Any] | None:
        row = self.semantic_rows.get(memory_id)
        if not row:
            return None
        self.updated.append(
            {
                "user_id": user_id,
                "memory_id": memory_id,
                "content": content,
                "importance_score": importance_score,
                "metadata_patch": metadata_patch,
            }
        )
        changed = dict(row)
        if content is not None:
            changed["content"] = content
        if importance_score is not None:
            changed["importanceScore"] = importance_score
        meta = dict(changed.get("metadata") or {})
        meta.update(metadata_patch or {})
        changed["metadata"] = meta
        return changed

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
async def test_write_coerces_string_numeric_scalars() -> None:
    """模型把 importance/limit 写成字符串时按 schema 还原，避免下游拒收。"""
    service = FakeMemoryService()
    written = await MasterMemoryTool(service).handle(
        {
            "action": "memory_write",
            "content": "用户偏好简洁回复",
            "importance": "0.8",
        },
        user_id="user-1",
    )
    assert written["ok"] is True
    assert service.saved[0]["importance_score"] == 0.8

    searched = await MasterMemoryTool(service).handle(
        {"action": "memory_search", "query": "偏好", "limit": "4"},
        user_id="user-1",
    )
    assert searched["ok"] is True
    assert searched["data"]["items"][0]["content"] == "偏好:4"


@pytest.mark.asyncio
async def test_forget_rejects_other_users_memory() -> None:
    service = FakeMemoryService()
    envelope = await MasterMemoryTool(service).handle(
        {"action": "memory_forget", "memoryId": "mem-1", "reason": "过期"},
        user_id="user-1",
    )

    assert envelope["ok"] is False
    assert envelope["error"]["code"] == "MEMORY_NOT_FOUND"
    assert service.deleted == []


@pytest.mark.asyncio
async def test_forget_previews_first_then_deletes_after_confirm() -> None:
    service = FakeMemoryService()
    service.semantic_rows["mem-1"] = {
        "id": "mem-1",
        "summary": "用户偏好深色主题",
        "content": "用户偏好深色主题，长时间使用不刺眼",
        "metadata": {"scope": "user"},
    }
    preview = await MasterMemoryTool(service).handle(
        {"action": "memory_forget", "memoryId": "mem-1", "reason": "用户要求"},
        user_id="user-1",
    )

    assert preview["ok"] is True
    assert preview["data"]["status"] == "preview"
    assert preview["data"]["needsConfirm"] is True
    assert preview["data"]["summary"] == "用户偏好深色主题"
    assert preview["data"]["contentPreview"].startswith("用户偏好深色主题")
    assert service.deleted == []

    deleted = await MasterMemoryTool(service).handle(
        {"action": "memory_forget", "memoryId": "mem-1", "confirm": True},
        user_id="user-1",
    )
    assert deleted["ok"] is True
    assert deleted["data"]["status"] == "deleted"
    assert service.deleted == [("user-1", "mem-1")]


@pytest.mark.asyncio
async def test_user_forget_refuses_memory_owned_by_other_scope() -> None:
    service = FakeMemoryService()
    service.semantic_rows["mem-1"] = {
        "id": "mem-1",
        "content": "子智能体经验",
        "metadata": {"scope": "agent", "agent": "writer"},
    }
    envelope = await MasterMemoryTool(service).handle(
        {"action": "memory_forget", "memoryId": "mem-1", "confirm": True},
        user_id="user-1",
    )

    assert envelope["ok"] is False
    assert envelope["error"]["code"] == "MEMORY_NOT_FOUND"
    assert service.deleted == []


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


@pytest.mark.asyncio
async def test_user_memory_update_rewrites_content_and_guards_scoped_rows() -> None:
    service = FakeMemoryService()
    service.semantic_rows["mem-user"] = {
        "id": "mem-user",
        "content": "用户喜欢英文回复",
        "importanceScore": 0.5,
        "metadata": {"kind": "preference"},
    }
    service.semantic_rows["mem-agent"] = {
        "id": "mem-agent",
        "content": "agent 记忆",
        "importanceScore": 0.5,
        "metadata": {"kind": "fact", "scope": "agent", "agent": "agent-a"},
    }
    tool = MasterMemoryTool(service)

    preview = await tool.handle(
        {
            "action": "memory_update",
            "memoryId": "mem-user",
            "content": "  用户要求永久用中文回复  ",
            "importance": 0.9,
            "kind": "preference",
        },
        user_id="user-1",
    )
    assert preview["ok"] is True
    assert preview["data"]["status"] == "preview"
    assert preview["data"]["needsConfirm"] is True
    assert preview["data"]["before"]["contentPreview"] == "用户喜欢英文回复"
    assert preview["data"]["after"]["content"] == "用户要求永久用中文回复"
    assert service.updated == []

    ok = await tool.handle(
        {
            "action": "memory_update",
            "memoryId": "mem-user",
            "content": "  用户要求永久用中文回复  ",
            "importance": 0.9,
            "kind": "preference",
            "confirm": True,
        },
        user_id="user-1",
    )
    assert ok["ok"] is True, ok
    assert ok["data"]["item"]["content"] == "用户要求永久用中文回复"
    assert ok["data"]["item"]["metadata"] == {"kind": "preference"}
    assert ok["data"]["item"]["importanceScore"] == 0.9
    assert service.updated[0]["metadata_patch"] == {"kind": "preference"}

    scoped = await tool.handle(
        {"action": "memory_update", "memoryId": "mem-agent", "content": "不该改到"},
        user_id="user-1",
    )
    assert scoped["ok"] is False
    assert scoped["error"]["code"] == "MEMORY_NOT_FOUND"

    missing = await tool.handle(
        {"action": "memory_update", "memoryId": "nope", "content": "x"}, user_id="user-1"
    )
    assert missing["ok"] is False
    assert missing["error"]["code"] == "MEMORY_NOT_FOUND"

    empty = await tool.handle(
        {"action": "memory_update", "memoryId": "mem-user"}, user_id="user-1"
    )
    assert empty["ok"] is False
    assert empty["error"]["code"] == "MEMORY_UPDATE_EMPTY"

    no_id = await tool.handle({"action": "memory_update", "content": "x"}, user_id="user-1")
    assert no_id["ok"] is False
    assert no_id["error"]["code"] == "MEMORY_ID_REQUIRED"


@pytest.mark.asyncio
async def test_agent_memory_update_requires_matching_agent_scope() -> None:
    service = FakeMemoryService()
    service.semantic_rows["mem-a"] = {
        "id": "mem-a",
        "content": "旧偏好",
        "importanceScore": 0.5,
        "metadata": {"kind": "preference", "scope": "agent", "agent": "agent-a"},
    }
    tool = MasterMemoryTool(service)

    ok = await tool.handle(
        {
            "action": "memory_update",
            "scope": "agent",
            "scopeId": "agent-a",
            "memoryId": "mem-a",
            "content": "新偏好",
            "confirm": True,
        },
        user_id="user-1",
    )
    assert ok["ok"] is True, ok
    assert ok["data"]["agentId"] == "agent-a"
    assert service.updated[0]["metadata_patch"] is None

    other = await tool.handle(
        {
            "action": "memory_update",
            "scope": "agent",
            "scopeId": "agent-b",
            "memoryId": "mem-a",
            "content": "串号",
        },
        user_id="user-1",
    )
    assert other["ok"] is False
    assert other["error"]["code"] == "MEMORY_NOT_FOUND"
    assert len(service.updated) == 1


@pytest.mark.asyncio
async def test_project_memory_update_requires_same_project(
    tmp_path: Any, monkeypatch: pytest.MonkeyPatch
) -> None:
    project = _make_project(tmp_path)
    other_project = tmp_path / "other-project"
    other_project.mkdir()
    monkeypatch.setenv("MASTER_PROJECT_ROOTS", str(tmp_path))
    service = FakeMemoryService()
    project_key = str(project.resolve())
    service.semantic_rows["mem-p"] = {
        "id": "mem-p",
        "content": "发布分支是 dev",
        "importanceScore": 0.5,
        "metadata": {"kind": "fact", "scope": "project", "project": project_key},
    }
    tool = MasterMemoryTool(service)

    ok = await tool.handle(
        {
            "action": "memory_update",
            "scope": "project",
            "projectPath": str(project),
            "memoryId": "mem-p",
            "content": "发布分支是 main",
            "confirm": True,
        },
        user_id="user-1",
    )
    assert ok["ok"] is True, ok
    assert ok["data"]["item"]["content"] == "发布分支是 main"

    wrong = await tool.handle(
        {
            "action": "memory_update",
            "scope": "project",
            "projectPath": str(other_project),
            "memoryId": "mem-p",
            "content": "串项目",
        },
        user_id="user-1",
    )
    assert wrong["ok"] is False
    assert wrong["error"]["code"] == "MEMORY_NOT_FOUND"


@pytest.mark.asyncio
async def test_team_memory_update_checks_scope_before_put(with_jwt_secret: None) -> None:
    seen: list[tuple[str, str, Any]] = []

    def handler(request: httpx.Request) -> httpx.Response:
        path = request.url.path
        method = request.method
        if method == "GET" and path == "/api/team-memory/tm-1":
            return httpx.Response(
                200,
                json={"code": 0, "message": "success", "data": {"id": "tm-1", "scopeId": TEAM_ID}},
            )
        if method == "GET" and path == "/api/team-memory/tm-foreign":
            return httpx.Response(
                200,
                json={
                    "code": 0,
                    "message": "success",
                    "data": {"id": "tm-foreign", "scopeId": "other-team"},
                },
            )
        if method == "PUT" and path == "/api/team-memory/tm-1":
            body = json.loads(request.content)
            seen.append((method, path, body))
            return httpx.Response(
                200,
                json={"code": 0, "message": "success", "data": {"id": "tm-1", "scopeId": TEAM_ID, **body}},
            )
        raise AssertionError(f"unexpected request: {method} {path}")

    tool = _team_tool(handler)
    ok = await tool.handle(
        {
            "action": "memory_update",
            "scope": "team",
            "scopeId": TEAM_ID,
            "memoryId": "tm-1",
            "content": "更新后的约定",
            "summary": "新标题",
            "tags": ["convention"],
            "confirm": True,
        },
        user_id=UID,
    )
    assert ok["ok"] is True, ok
    assert seen == [
        (
            "PUT",
            "/api/team-memory/tm-1",
            {"content": "更新后的约定", "title": "新标题", "tags": ["convention"]},
        )
    ]
    assert ok["data"]["item"]["title"] == "新标题"

    foreign = await tool.handle(
        {
            "action": "memory_update",
            "scope": "team",
            "scopeId": TEAM_ID,
            "memoryId": "tm-foreign",
            "content": "越权",
        },
        user_id=UID,
    )
    assert foreign["ok"] is False
    assert foreign["error"]["code"] == "MEMORY_NOT_FOUND"
    assert len(seen) == 1
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
