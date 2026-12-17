# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""总管定时派活的隐藏 handler：single 与工作流两种形态的透传与回报（2026-12-11）。

钉住五件事：
1. handler 只挂 `_TOOL_HANDLERS`，**不进 `_TOOLS`** —— LLM 与用户都看不到；
2. single 形态把 name + goal 原样透传给 agent_ops；
3. pipeline 形态透传 mode + steps + goal，agents 形态透传 agents；
4. 缺参数在调 agent_ops 之前就被拒（INVALID_ARGS），不发起半截派单；
5. 成功/失败都写回总管会话（notify_master 被调用，失败也带原因）；
6. 7×24 常驻成功轮写会话但不推 IM（静默成功），失败轮照常推 IM。
"""

from __future__ import annotations

from typing import Any

import pytest

from app.services import mcp_server
from app.services.master_tools.ops import agent_ops_tool


class FakeAgentOps:
    """agent_ops 替身：记录调用，返回固定结果。"""

    def __init__(self) -> None:
        self.calls: list[dict[str, Any]] = []
        self.result: dict[str, Any] = {
            "ok": True,
            "data": {"status": "succeeded", "output": "干完了", "runId": "run-1"},
        }


@pytest.fixture()
def fake_ops(monkeypatch: pytest.MonkeyPatch) -> FakeAgentOps:
    # `agent_ops_tool` 在 _install_master_tools 里是局部 import，闭包已绑定该实例，
    # 替换实例方法才能作用到闭包内调用点（替换模块属性不会生效）。
    fake = FakeAgentOps()

    async def _fake_handle(
        arguments: dict[str, Any], *args: Any, **kwargs: Any
    ) -> dict[str, Any]:
        fake.calls.append({"arguments": arguments, "user_id": kwargs.get("user_id")})
        return fake.result

    monkeypatch.setattr(agent_ops_tool, "handle", _fake_handle)
    return fake


@pytest.fixture()
def notified(monkeypatch: pytest.MonkeyPatch) -> list[dict[str, Any]]:
    calls: list[dict[str, Any]] = []

    async def _fake_notify(**kwargs: Any) -> dict[str, Any]:
        calls.append(kwargs)
        return {"ok": True}

    monkeypatch.setattr("app.services.master_notify.notify_master", _fake_notify)
    return calls


def _handler():
    return mcp_server._TOOL_HANDLERS["master_scheduled_dispatch"]


def test_handler_hidden_from_tool_catalog() -> None:
    names = {tool.name for tool in mcp_server._TOOLS}
    assert "master_scheduled_dispatch" not in names
    assert "master_scheduled_dispatch" in mcp_server._TOOL_HANDLERS


@pytest.mark.asyncio
async def test_single_dispatch_passes_name_and_goal(
    fake_ops: FakeAgentOps, notified: list[dict[str, Any]]
) -> None:
    result = await _handler()(
        {"__user_id": "user-1", "definition": "内容策划助手", "task": "整理本周选题"}
    )

    assert result["ok"] is True
    call = fake_ops.calls[0]
    assert call["arguments"] == {
        "action": "dispatch",
        "mode": "single",
        "goal": "整理本周选题",
        "name": "内容策划助手",
    }
    assert call["user_id"] == "user-1"
    assert notified and notified[0]["user_id"] == "user-1"
    assert notified[0]["push_im"] is True
    assert "内容策划助手" in notified[0]["text"]
    assert "干完了" in notified[0]["text"]


@pytest.mark.asyncio
async def test_pipeline_dispatch_passes_steps(
    fake_ops: FakeAgentOps, notified: list[dict[str, Any]]
) -> None:
    steps = [
        {"name": "选题策划助手", "inputTemplate": "按 {input} 出选题清单"},
        {"name": "内容写手", "inputTemplate": "按 {prev_output} 写三篇初稿"},
    ]
    result = await _handler()(
        {"__user_id": "user-1", "mode": "pipeline", "task": "出三篇初稿", "steps": steps}
    )

    assert result["ok"] is True
    assert fake_ops.calls[0]["arguments"] == {
        "action": "dispatch",
        "mode": "pipeline",
        "goal": "出三篇初稿",
        "steps": steps,
    }
    assert "流水线 2 步" in notified[0]["text"]


@pytest.mark.asyncio
async def test_parallel_dispatch_passes_agents(
    fake_ops: FakeAgentOps, notified: list[dict[str, Any]]
) -> None:
    agents = [{"name": "选题策划助手", "goal": "出候选"}, {"name": "竞品分析助手"}]
    await _handler()(
        {"__user_id": "user-1", "mode": "parallel", "task": "本周调研", "agents": agents}
    )

    assert fake_ops.calls[0]["arguments"] == {
        "action": "dispatch",
        "mode": "parallel",
        "goal": "本周调研",
        "agents": agents,
    }


@pytest.mark.asyncio
async def test_team_dispatch_passes_max_rounds(
    fake_ops: FakeAgentOps, notified: list[dict[str, Any]]
) -> None:
    """7×24 team 常驻回调必须把 maxRounds 传给 agent_ops，不能在隐藏 handler 丢掉。"""
    agents = [{"name": "选题策划助手"}, {"name": "竞品分析助手"}]
    await _handler()(
        {
            "__user_id": "user-1",
            "mode": "team",
            "task": "两轮研讨本周增长方案",
            "agents": agents,
            "maxRounds": 2,
        }
    )

    args = fake_ops.calls[0]["arguments"]
    assert args["mode"] == "team"
    assert args["maxRounds"] == 2
    assert args["agents"] == agents


@pytest.mark.asyncio
async def test_pipeline_without_steps_is_rejected_before_dispatch(
    fake_ops: FakeAgentOps, notified: list[dict[str, Any]]
) -> None:
    result = await _handler()({"__user_id": "user-1", "mode": "pipeline", "task": "出稿"})

    assert result["ok"] is False
    assert result["error"]["code"] == "INVALID_ARGS"
    assert fake_ops.calls == []
    assert notified == []


@pytest.mark.asyncio
async def test_failure_is_reported_back_to_master(
    fake_ops: FakeAgentOps, notified: list[dict[str, Any]]
) -> None:
    fake_ops.result = {"ok": False, "error": {"code": "AGENT_NOT_FOUND", "message": "没有这个智能体"}}

    result = await _handler()(
        {"__user_id": "user-1", "definition": "不存在的人", "task": "干点活"}
    )

    assert result["ok"] is False
    assert notified and "没跑成" in notified[0]["text"]
    assert "没有这个智能体" in notified[0]["text"]


@pytest.mark.asyncio
async def test_always_on_success_skips_im_push_and_static_note(
    fake_ops: FakeAgentOps, notified: list[dict[str, Any]]
) -> None:
    """7×24 常驻成功轮：仍写值班汇报会话，但不推 IM、不重复创建时的静态备注。"""
    result = await _handler()(
        {
            "__user_id": "user-1",
            "definition": "内容策划助手",
            "task": "巡检今日选题",
            "title": "7×24 常驻 · 内容组",
            "note": "已开启 7×24 常驻运转，产出会回报到总管对话。",
        }
    )

    assert result["ok"] is True
    assert notified and notified[0]["push_im"] is False
    assert "已开启 7×24 常驻运转" not in notified[0]["text"]
    assert "干完了" in notified[0]["text"]


@pytest.mark.asyncio
async def test_always_on_failure_still_pushes_im(
    fake_ops: FakeAgentOps, notified: list[dict[str, Any]]
) -> None:
    """7×24 常驻失败轮必须照常推 IM：静默成功，异常必达。"""
    fake_ops.result = {"ok": False, "error": {"code": "AGENT_NOT_FOUND", "message": "没有这个智能体"}}

    await _handler()(
        {
            "__user_id": "user-1",
            "definition": "内容策划助手",
            "task": "巡检今日选题",
            "title": "7×24 常驻 · 内容组",
            "note": "已开启 7×24 常驻运转。",
        }
    )

    assert notified and notified[0]["push_im"] is True
    assert "没跑成" in notified[0]["text"]
    assert "没有这个智能体" in notified[0]["text"]


@pytest.mark.asyncio
async def test_always_on_accepted_but_run_failed_pushes_im_and_reports_failure(
    fake_ops: FakeAgentOps, notified: list[dict[str, Any]]
) -> None:
    """派单受理成功（ok=True）但子任务 status=failed：常驻轮仍须推 IM 且按没跑成回报。"""
    fake_ops.result = {
        "ok": True,
        "data": {
            "status": "failed",
            "error": "子智能体没有产出结果",
            "errorCode": "AGENT_EMPTY_OUTPUT",
            "runId": "run-failed-1",
        },
    }

    result = await _handler()(
        {
            "__user_id": "user-1",
            "definition": "内容策划助手",
            "task": "巡检今日选题",
            "title": "7×24 常驻 · 内容组",
        }
    )

    assert result["ok"] is True
    assert notified and notified[0]["push_im"] is True
    assert "没跑成" in notified[0]["text"]
    assert "子智能体没有产出结果" in notified[0]["text"]
    assert "run-failed-1" in notified[0]["text"]
    # 成功措辞不得与失败原因同时出现。
    assert "收口了" not in notified[0]["text"]
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
