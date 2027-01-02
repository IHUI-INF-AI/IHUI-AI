# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""M-7 换人重跑（run_retry + reassignTo）：只换执行者，不猜多参与者。"""

from __future__ import annotations

from types import SimpleNamespace
from unittest.mock import AsyncMock

import httpx
import pytest

import app.services.agent_definition_provider as provider_module
import app.services.master_tools.ops as ops_module
from app.services.master_tools.ops import AgentOpsTool, OpsToolError


def _tool() -> AgentOpsTool:
    return AgentOpsTool(
        base_url="http://test",
        transport=httpx.MockTransport(lambda _request: httpx.Response(200, json={"code": 0})),
    )


def _failed_run(payload: dict[str, object], *, status: str = "failed") -> dict[str, object]:
    return {"id": "run-1", "status": status, "metadata": {"dispatchPayload": payload}}


@pytest.mark.asyncio
async def test_multi_participant_reassign_is_rejected_not_guessed() -> None:
    run = _failed_run(
        {
            "mode": "pipeline",
            "goal": "出周报",
            "agents": [{"definitionId": "def-a"}, {"definitionId": "def-b"}],
        }
    )
    with pytest.raises(OpsToolError) as exc:
        await _tool()._retry_run(run, run_id="run-1", user_id="u-1", reassign_to="小周")
    assert exc.value.code == "AGENT_REASSIGN_UNSUPPORTED"
    assert exc.value.details["mode"] == "pipeline"


@pytest.mark.asyncio
async def test_single_reassign_swaps_definition_and_keeps_goal(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    async def _prepare(self: object) -> None:
        return None

    monkeypatch.setattr(provider_module.AgentDefinitionProvider, "prepare", _prepare)
    monkeypatch.setattr(
        ops_module,
        "_resolve_dispatchable",
        lambda _provider, _ref: SimpleNamespace(
            id="def-new", name="zhou-bao", display_name="小周"
        ),
    )

    tool = _tool()
    dispatch = AsyncMock(return_value={"id": "run-2", "status": "queued"})
    tool._dispatch = dispatch  # type: ignore[method-assign]

    run = _failed_run({"mode": "single", "definitionId": "def-old", "goal": "出周报"})
    result = await tool._retry_run(run, run_id="run-1", user_id="u-1", reassign_to="小周")

    assert result["retriedFrom"] == "run-1"
    assert result["reassignedTo"] == "小周"
    payload = dispatch.await_args.args[0]  # type: ignore[union-attr]
    assert payload["definitionId"] == "def-new"
    assert payload["name"] is None
    assert payload["goal"] == "出周报"


@pytest.mark.asyncio
async def test_retry_without_reassign_keeps_original_definition() -> None:
    tool = _tool()
    dispatch = AsyncMock(return_value={"id": "run-2"})
    tool._dispatch = dispatch  # type: ignore[method-assign]

    run = _failed_run({"mode": "single", "definitionId": "def-old", "goal": "出周报"})
    result = await tool._retry_run(run, run_id="run-1", user_id="u-1")

    assert result["reassignedTo"] is None
    payload = dispatch.await_args.args[0]  # type: ignore[union-attr]
    assert payload["definitionId"] == "def-old"


@pytest.mark.asyncio
async def test_background_retry_marks_dispatch_async() -> None:
    tool = _tool()
    dispatch = AsyncMock(return_value={"runId": "run-2", "status": "queued"})
    tool._dispatch = dispatch  # type: ignore[method-assign]

    run = _failed_run({"mode": "single", "definitionId": "def-old", "goal": "出周报"})
    result = await tool._retry_run(run, run_id="run-1", user_id="u-1", background=True)

    payload = dispatch.await_args.args[0]  # type: ignore[union-attr]
    assert payload["async"] is True
    assert result["run"]["status"] == "queued"


def test_http_background_flag_survives_payload_build() -> None:
    tool = _tool()
    payload = tool._build_payload(
        {"action": "run_retry", "runId": "run-1", "background": True}
    )
    assert payload["background"] is True
    assert "background" not in ops_module.INPUT_SCHEMA["properties"]


@pytest.mark.asyncio
async def test_default_retry_keeps_snapshot_execution_mode() -> None:
    tool = _tool()
    dispatch = AsyncMock(return_value={"runId": "run-2"})
    tool._dispatch = dispatch  # type: ignore[method-assign]

    run = _failed_run({"mode": "single", "definitionId": "def-old", "goal": "出周报"})
    await tool._retry_run(run, run_id="run-1", user_id="u-1")

    payload = dispatch.await_args.args[0]  # type: ignore[union-attr]
    assert "async" not in payload


@pytest.mark.asyncio
async def test_non_retryable_status_still_rejected() -> None:
    with pytest.raises(OpsToolError) as exc:
        await _tool()._retry_run(
            _failed_run({"mode": "single", "definitionId": "d", "goal": "g"}, status="running"),
            run_id="run-1",
            user_id="u-1",
            reassign_to="小周",
        )
    assert exc.value.code == "AGENT_RUN_NOT_RETRYABLE"
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
