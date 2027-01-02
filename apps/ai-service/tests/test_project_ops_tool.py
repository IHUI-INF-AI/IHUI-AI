# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""总管 project_ops 工具：项目状态/健康/部署日志/触发部署与注册接线。"""

from __future__ import annotations

import asyncio
import json
from datetime import datetime
from pathlib import Path
from typing import Any

import httpx
import pytest

from app.agents.master_profile import MASTER_TOOL_NAMES
from app.services.master_tools.project import ProjectOpsTool
from app.services.master_tools.tool_pack import _ALL_EXCLUDED

_HEAD = "a" * 40


def _make_tool(
    tmp_path: Path,
    *,
    transport: httpx.AsyncBaseTransport | None = None,
    dirty: bool = True,
) -> tuple[ProjectOpsTool, Path]:
    deploy_dir = tmp_path / "deploy" / "win"
    deploy_dir.mkdir(parents=True, exist_ok=True)
    state_dir = tmp_path / "state"
    state_dir.mkdir(parents=True, exist_ok=True)
    tool = ProjectOpsTool(root=tmp_path, state_dir=state_dir, transport=transport)

    def fake_git(*args: str) -> str | None:
        if args == ("rev-parse", "HEAD"):
            return _HEAD
        if args == ("rev-parse", "--abbrev-ref", "HEAD"):
            return "main"
        if args == ("rev-parse", "origin/main"):
            return _HEAD
        if args[:2] == ("log", "-1"):
            return "完成总管项目运维入口"
        if args[:1] == ("status",):
            return " M apps/ai-service/app/services/master_tools/project.py\n" if dirty else ""
        if args[:1] == ("log",):
            return "abc1234 完成总管项目运维入口\n"
        if args[:1] == ("rev-list",):
            return "0\t0"
        return None

    tool._git = fake_git  # type: ignore[method-assign] - 单测替换 git 探测，避免依赖真实仓库
    return tool, state_dir


def _ok_transport() -> httpx.MockTransport:
    return httpx.MockTransport(lambda request: httpx.Response(200, json={"ok": True}))


def test_project_ops_is_wired_into_master_surface() -> None:
    from app.services.mcp_server import _TOOL_HANDLERS, _TOOLS

    assert "project_ops" in MASTER_TOOL_NAMES
    assert "project_ops" in _ALL_EXCLUDED
    assert any(tool.name == "project_ops" for tool in _TOOLS)
    assert "project_ops" in _TOOL_HANDLERS


def test_project_ops_wrapper_requires_identity() -> None:
    from app.services.mcp_server import _TOOL_HANDLERS

    handler = _TOOL_HANDLERS["project_ops"]
    result = asyncio.run(handler({"action": "deploy"}))
    assert result["ok"] is False
    assert result["error"]["code"] == "IDENTITY_REQUIRED"


def test_status_reads_repo_deploy_guard_and_health(tmp_path: Path) -> None:
    tool, state_dir = _make_tool(tmp_path, transport=_ok_transport())
    (state_dir / "ihui-deploy-window.json").write_text(
        json.dumps(
            {
                "phase": "restart",
                "head": "abcdef123456",
                "result": "success",
                "heartbeatAt": "2026-12-27T02:00:00+08:00",
            }
        ),
        encoding="utf-8",
    )
    (state_dir / "production-guard.json").write_text(
        json.dumps(
            {
                "updatedAt": datetime.now().astimezone().isoformat(timespec="seconds"),
                "phase": "ok",
                "summary": {"ok": 5, "warn": 0, "fail": 0},
                "problems": [],
                "checks": [
                    {"name": "接口", "key": "api", "status": "ok", "detail": "200"},
                    {"name": "网页", "key": "web", "status": "fail", "detail": "502"},
                ],
            },
            ensure_ascii=False,
        ),
        encoding="utf-8",
    )
    (tmp_path / "deploy" / "win" / "deploy-loop.log").write_text(
        "[loop] 心跳 ok\n[loop] 开始部署 abc\n[loop] 完成部署 abc\n",
        encoding="utf-8",
    )

    result = asyncio.run(
        tool.handle({"action": "status"}, user_id="u-1", user_role=1)
    )
    assert result["ok"] is True
    assert result["repo"]["available"] is True
    assert result["repo"]["headShort"] == _HEAD[:12]
    assert result["repo"]["inSyncWithOriginMain"] is True
    assert result["repo"]["dirtyCount"] == 1
    assert result["repo"]["recentCommits"] == ["abc1234 完成总管项目运维入口"]
    assert result["deploy"]["window"]["phase"] == "restart"
    assert result["deploy"]["window"]["result"] == "success"
    assert result["deploy"]["recentEvents"] == [
        "[loop] 开始部署 abc",
        "[loop] 完成部署 abc",
    ]
    assert result["health"]["allServicesOk"] is True
    assert result["health"]["guard"]["failedChecks"] == [
        {"name": "网页", "key": "web", "status": "fail", "detail": "502"}
    ]
    assert len(result["health"]["services"]) == 3


def test_health_reports_unhealthy_service_without_raising(tmp_path: Path) -> None:
    def handler(request: httpx.Request) -> httpx.Response:
        if request.url.path == "/health":
            return httpx.Response(503, text="down")
        return httpx.Response(200, text="ok")

    tool, _state = _make_tool(tmp_path, transport=httpx.MockTransport(handler))
    result = asyncio.run(
        tool.handle({"action": "health"}, user_id="u-1", user_role=1)
    )
    assert result["ok"] is True
    assert result["allServicesOk"] is False
    down = [item for item in result["services"] if not item["ok"]]
    assert len(down) == 1
    assert down[0]["status"] == 503


def test_health_reports_network_error_as_structured_failure(tmp_path: Path) -> None:
    def handler(request: httpx.Request) -> httpx.Response:
        raise httpx.ConnectError("refused", request=request)

    tool, _state = _make_tool(tmp_path, transport=httpx.MockTransport(handler))
    result = asyncio.run(
        tool.handle({"action": "health"}, user_id="u-1", user_role=1)
    )
    assert result["ok"] is True
    assert result["allServicesOk"] is False
    assert all(item["status"] == 0 and item["error"] for item in result["services"])


def test_health_default_urls_probe_ai_service_on_8803(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    """默认健康探测必须打 AI 服务真实端口 8803，不能再误用 8813。"""
    for key in (
        "API_INTERNAL_BASE_URL",
        "PROJECT_OPS_AI_HEALTH_URL",
        "PROJECT_OPS_WEB_HEALTH_URL",
    ):
        monkeypatch.delenv(key, raising=False)
    seen: list[str] = []

    def handler(request: httpx.Request) -> httpx.Response:
        seen.append(str(request.url))
        return httpx.Response(200, text="ok")

    tool, _state = _make_tool(tmp_path, transport=httpx.MockTransport(handler))
    result = asyncio.run(
        tool.handle({"action": "health"}, user_id="u-1", user_role=1)
    )
    assert result["allServicesOk"] is True
    assert seen == [
        "http://127.0.0.1:8802/api/health",
        "http://127.0.0.1:8803/health",
        "http://127.0.0.1:8801/robots.txt",
    ]


def test_health_explicit_url_override_still_wins(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setenv("PROJECT_OPS_AI_HEALTH_URL", "http://127.0.0.1:18803/health")
    seen: list[str] = []

    def handler(request: httpx.Request) -> httpx.Response:
        seen.append(str(request.url))
        return httpx.Response(200, text="ok")

    tool, _state = _make_tool(tmp_path, transport=httpx.MockTransport(handler))
    result = asyncio.run(
        tool.handle({"action": "health"}, user_id="u-1", user_role=1)
    )
    assert result["allServicesOk"] is True
    assert "http://127.0.0.1:18803/health" in seen


def test_deploy_logs_supports_keyword_and_hides_heartbeat_by_default(
    tmp_path: Path,
) -> None:
    tool, _state = _make_tool(tmp_path, transport=_ok_transport())
    log_path = tmp_path / "deploy" / "win" / "deploy-loop.log"
    log_path.write_text(
        "\n".join(
            [
                "[loop] 心跳 2026-12-27T02:00:00",
                "[loop] 开始构建 abc",
                "[loop] 部署失败: 端口被占用",
                "[loop] 心跳 2026-12-27T02:05:00",
                "[loop] 部署成功 abc",
            ]
        ),
        encoding="utf-8",
    )

    default_result = asyncio.run(tool.handle({"action": "deploy_logs", "lines": 10}))
    assert default_result["ok"] is True
    assert default_result["lines"] == [
        "[loop] 开始构建 abc",
        "[loop] 部署失败: 端口被占用",
        "[loop] 部署成功 abc",
    ]
    assert default_result["count"] == 3

    failed = asyncio.run(
        tool.handle({"action": "deploy_logs", "lines": 10, "keyword": "失败"})
    )
    assert failed["lines"] == ["[loop] 部署失败: 端口被占用"]
    assert failed["filteredByKeyword"] is True

    limited = asyncio.run(tool.handle({"action": "deploy_logs", "lines": 1}))
    assert limited["lines"] == ["[loop] 部署成功 abc"]


def test_deploy_requires_admin_confirm_and_reason(tmp_path: Path) -> None:
    tool, _state = _make_tool(tmp_path, transport=_ok_transport())
    request_path = tmp_path / "deploy" / "win" / ".deploy-now.request"

    low_role = asyncio.run(
        tool.handle(
            {"action": "deploy", "confirm": True, "reason": "测试部署"},
            user_id="u-1",
            user_role=0,
        )
    )
    assert low_role["ok"] is False
    assert low_role["error"]["code"] == "PROJECT_OPS_ADMIN_REQUIRED"
    assert not request_path.exists()

    no_confirm = asyncio.run(
        tool.handle(
            {"action": "deploy", "reason": "测试部署"},
            user_id="u-1",
            user_role=1,
        )
    )
    assert no_confirm["ok"] is False
    assert no_confirm["error"]["code"] == "PROJECT_OPS_CONFIRM_REQUIRED"
    assert not request_path.exists()

    no_reason = asyncio.run(
        tool.handle(
            {"action": "deploy", "confirm": True, "reason": " "},
            user_id="u-1",
            user_role=1,
        )
    )
    assert no_reason["ok"] is False
    assert no_reason["error"]["code"] == "PROJECT_OPS_REASON_REQUIRED"
    assert not request_path.exists()


def test_deploy_writes_atomic_trigger_marker(tmp_path: Path) -> None:
    tool, state_dir = _make_tool(tmp_path, transport=_ok_transport())
    (state_dir / "ihui-deploy-window.json").write_text(
        json.dumps({"phase": "restart", "head": _HEAD, "result": ""}),
        encoding="utf-8",
    )
    request_path = tmp_path / "deploy" / "win" / ".deploy-now.request"

    result = asyncio.run(
        tool.handle(
            {"action": "deploy", "confirm": True, "reason": "补齐总管项目运维入口"},
            user_id="u-1",
            user_role=1,
        )
    )
    assert result["ok"] is True
    assert result["requested"] is True
    assert result["deployInProgress"] is True
    assert result["head"] == _HEAD
    assert result["warnings"]
    assert request_path.exists()
    payload: dict[str, Any] = json.loads(request_path.read_text(encoding="utf-8"))
    assert payload["reason"] == "补齐总管项目运维入口"
    assert payload["source"] == "master-project-ops"
    assert payload["sha"] == _HEAD
    requested_at = datetime.fromisoformat(payload["requestedAt"])
    assert requested_at.utcoffset() is not None
    assert requested_at.utcoffset().total_seconds() == 8 * 3600
    assert not list(request_path.parent.glob(".deploy-now.request.tmp-*"))


def test_status_marks_dirty_scan_unavailable_when_git_status_times_out(
    tmp_path: Path,
) -> None:
    tool, _state = _make_tool(tmp_path, transport=_ok_transport())
    fake_git = tool._git  # type: ignore[assignment]

    def timed_out_status(*args: str) -> str | None:
        if args[:1] == ("status",):
            return None
        return fake_git(*args)

    tool._git = timed_out_status  # type: ignore[method-assign]
    result = asyncio.run(
        tool.handle({"action": "status"}, user_id="u-1", user_role=1)
    )
    assert result["ok"] is True
    assert result["repo"]["available"] is True
    assert result["repo"]["dirtyAvailable"] is False
    assert result["repo"]["dirtyCount"] is None
    assert result["repo"]["dirtySample"] == []
    assert "超时" in result["repo"]["note"]


def test_git_uses_no_optional_locks_and_bounded_timeout(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    from app.services.master_tools import project

    tool = ProjectOpsTool(root=tmp_path)
    captured: dict[str, Any] = {}

    class _Proc:
        returncode = 0
        stdout = "ok\n"
        stderr = ""

    def fake_run(cmd: list[str], **kwargs: Any) -> _Proc:
        captured["cmd"] = cmd
        captured["kwargs"] = kwargs
        return _Proc()

    monkeypatch.setattr(project.shutil, "which", lambda _name: "git")
    monkeypatch.setattr(project.subprocess, "run", fake_run)
    assert tool._git("status", "--porcelain=v1", "-uno") == "ok"
    assert "--no-optional-locks" in captured["cmd"]
    assert captured["cmd"][:2] == ["git", "--no-optional-locks"]
    assert captured["kwargs"]["timeout"] <= 2.0


def test_unknown_action_returns_structured_error(tmp_path: Path) -> None:
    tool, _state = _make_tool(tmp_path, transport=_ok_transport())
    result = asyncio.run(tool.handle({"action": "drop_database"}))
    assert result["ok"] is False
    assert result["error"]["code"] == "PROJECT_OPS_ACTION_INVALID"


@pytest.mark.parametrize("action", ["status", "health", "deploy_logs", "deploy"])
def test_description_covers_every_action(action: str) -> None:
    from app.services.master_tools import project

    assert action in project.DESCRIPTION
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
