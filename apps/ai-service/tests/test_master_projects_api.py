# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
"""总管项目档案 HTTP 面：白名单项目列表与 /projects/brief 只读档案（2026-12-19）。"""

from __future__ import annotations

from pathlib import Path
from typing import Any

import pytest
from fastapi import HTTPException
from starlette.requests import Request

from app.api.v1 import master_projects as module
from app.services.master_tools import memory as memory_tool


def _request() -> Request:
    return Request({"type": "http", "method": "GET", "path": "/api/v1/ai/master/projects"})


def _make_project(root: Path, name: str) -> Path:
    project = root / name
    project.mkdir(parents=True)
    (project / "package.json").write_text(
        f'{{"name":"{name}","version":"0.1.0","scripts":{{"dev":"vite"}}}}',
        encoding="utf-8",
    )
    (project / "PROJECT_PLAN.md").write_text(
        "- [ ] 待办一\n- [ ] 待办二\n- [x] 已完成一\n", encoding="utf-8"
    )
    return project


@pytest.mark.asyncio
async def test_list_projects_returns_only_marked_entries_with_counts(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    alpha = _make_project(tmp_path, "alpha")
    (tmp_path / "notes").mkdir()
    monkeypatch.setenv("MASTER_PROJECT_ROOTS", str(tmp_path))

    async def fake_principal(_request: Request) -> str:
        return "user-1"

    monkeypatch.setattr(module, "require_request_user_id", fake_principal)

    result = await module.list_master_projects(_request())

    assert result["code"] == 0
    data = result["data"]
    names = [item["name"] for item in data["items"]]
    assert "alpha" in names
    assert "notes" not in names
    alpha_item = next(item for item in data["items"] if item["name"] == "alpha")
    assert alpha_item["path"] == str(alpha.resolve())
    assert alpha_item["package"] == {"name": "alpha", "version": "0.1.0"}
    assert alpha_item["plan"] == {"openCount": 2, "closedCount": 1}
    assert str(tmp_path.resolve()) in data["roots"]
    assert data["truncated"] is False


@pytest.mark.asyncio
async def test_project_brief_route_returns_summary(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    project = _make_project(tmp_path, "beta")
    monkeypatch.setenv("MASTER_PROJECT_ROOTS", str(tmp_path))

    async def fake_principal(_request: Request) -> str:
        return "user-1"

    monkeypatch.setattr(module, "require_request_user_id", fake_principal)

    result = await module.get_master_project_brief(_request(), project_path=str(project))

    assert result["code"] == 0
    assert result["data"]["name"] == "beta"
    assert result["data"]["plan"]["openCount"] == 2
    assert str(project / "package.json") in result["data"]["sources"]


@pytest.mark.asyncio
async def test_project_brief_outside_roots_maps_to_403(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    project = _make_project(tmp_path, "outside")
    allowed = tmp_path / "allowed"
    allowed.mkdir()
    monkeypatch.setenv("MASTER_PROJECT_ROOTS", str(allowed))

    async def fake_principal(_request: Request) -> str:
        return "user-1"

    monkeypatch.setattr(module, "require_request_user_id", fake_principal)

    with pytest.raises(HTTPException) as excinfo:
        await module.get_master_project_brief(_request(), project_path=str(project))

    assert excinfo.value.status_code == 403
    assert excinfo.value.detail["code"] == "MEMORY_PROJECT_FORBIDDEN"


@pytest.mark.asyncio
async def test_project_brief_missing_path_maps_to_404(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setenv("MASTER_PROJECT_ROOTS", str(tmp_path))

    async def fake_principal(_request: Request) -> str:
        return "user-1"

    monkeypatch.setattr(module, "require_request_user_id", fake_principal)

    with pytest.raises(HTTPException) as excinfo:
        await module.get_master_project_brief(
            _request(), project_path=str(tmp_path / "does-not-exist")
        )

    assert excinfo.value.status_code == 404
    assert excinfo.value.detail["code"] == "MEMORY_PROJECT_NOT_FOUND"


def test_project_brief_for_path_rejects_blank_path() -> None:
    with pytest.raises(memory_tool.MemoryToolError) as excinfo:
        memory_tool.project_brief_for_path("   ")
    assert excinfo.value.code == "MEMORY_PROJECT_PATH_REQUIRED"