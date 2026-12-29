# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

"""总管「必有人话收尾」恢复轮加固（2026-12-28 立）。

钉住四条口径：
  1. 恢复轮等待上限 75s，且受整请求剩余预算约束（夹在 8s~75s）；
  2. 普通总管对话的恢复轮使用精简系统提示词，不再把整份总管人格/工具面提示词再喂一遍；
  3. 恢复成功时覆盖 final_response，机器回执标记消失；
  4. 恢复超时/失败时安静返回空串，保留原有诚实兜底，不抛错。
"""

from __future__ import annotations

import asyncio
from typing import Any

import pytest

from app.api.v1 import master_chat as module


def test_recovery_timeout_constants_and_clamp() -> None:
    assert module._MASTER_RECOVERY_TIMEOUT_S == 75.0
    assert module._recovery_effective_timeout(None) == 75.0
    assert module._recovery_effective_timeout(20.0) == 20.0
    assert module._recovery_effective_timeout(2.0) == 8.0
    assert module._recovery_effective_timeout(999.0) == 75.0


@pytest.mark.asyncio
async def test_generic_recovery_uses_slim_system_prompt(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    captured: list[dict[str, Any]] = []

    async def fake_once(**kwargs: Any) -> dict[str, Any]:
        captured.append(dict(kwargs))
        return {
            "final_response": "内置智能体受保护，不能删除；本次只做了预检。",
            "tool_calls": [],
        }

    monkeypatch.setattr(module, "_call_master_once", fake_once)

    data = {
        "final_response": "已按实际工具回执为你整理结果：\n\n- 已完成预检",
        "tool_calls": [
            {
                "tool": "agent_registry",
                "arguments": {"action": "precheck_delete"},
                "ok": True,
                "result": {"ok": True, "data": {"blocked": True}},
            }
        ],
    }
    recovered = await module._recover_master_answer_if_needed(
        data,
        user_id="u-1",
        prompt="强制删除内置智能体",
        system_prompt="大而全的总管人格提示词",
        user_role=1,
        log_tag="test",
        model="nvidia/nemotron-3.5-lightning:free",
        timeout_s=30.0,
    )

    assert recovered.startswith("内置智能体受保护")
    assert data["final_response"] == recovered
    assert captured[0]["system_prompt"] == module._MASTER_RECOVERY_SYSTEM_PROMPT
    assert captured[0]["allowed_tools"] == []
    assert captured[0]["max_iterations"] == 1
    assert captured[0]["strict_tool_use"] is False


@pytest.mark.asyncio
async def test_generic_recovery_timeout_keeps_honest_fallback(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    async def slow_once(**kwargs: Any) -> dict[str, Any]:
        await asyncio.sleep(5)
        return {"final_response": "迟到", "tool_calls": []}

    monkeypatch.setattr(module, "_call_master_once", slow_once)
    monkeypatch.setattr(module, "_recovery_effective_timeout", lambda _t: 0.05)

    fallback = "已按实际工具回执为你整理结果：\n\n- 已完成预检"
    data = {
        "final_response": fallback,
        "tool_calls": [
            {
                "tool": "agent_registry",
                "arguments": {"action": "precheck_delete"},
                "ok": True,
                "result": {"ok": True},
            }
        ],
    }
    recovered = await module._recover_master_answer_if_needed(
        data,
        user_id="u-1",
        prompt="强制删除内置智能体",
        system_prompt="SYS",
        user_role=1,
        log_tag="test",
        model="m",
        timeout_s=30.0,
    )

    assert recovered == ""
    assert data["final_response"] == fallback


@pytest.mark.asyncio
async def test_deliverable_gap_runs_create_artifact_only(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    """用户明确要交付物但本轮没有 create_artifact 时，补一轮只开放 create_artifact 的续做。"""
    captured: list[dict[str, Any]] = []

    async def fake_once(**kwargs: Any) -> dict[str, Any]:
        captured.append(dict(kwargs))
        return {
            "final_response": "《总管办公工具包》表格已生成并保存到当前会话。",
            "tool_calls": [
                {
                    "tool": "create_artifact",
                    "arguments": {"kind": "sheet", "title": "总管办公工具包"},
                    "ok": True,
                    "result": {
                        "ok": True,
                        "artifact": {"id": "a1", "kind": "sheet", "title": "总管办公工具包"},
                    },
                }
            ],
        }

    monkeypatch.setattr(module, "_call_master_once", fake_once)
    data = {
        "final_response": "根据已执行的结果，实际查到的工具包分类如下：code、search。",
        "tool_calls": [{"tool": "tool_pack", "arguments": {"action": "list"}, "ok": True, "result": {"ok": True}}],
    }
    recovered = await module._recover_master_answer_if_needed(
        data,
        user_id="u-1",
        prompt="请先实际调用工具包查看分类，然后基于回执生成一份 sheet 交付物，标题叫「总管办公工具包」。",
        system_prompt="SYS",
        user_role=1,
        log_tag="test",
        model="m",
        timeout_s=30.0,
    )

    assert captured[0]["allowed_tools"] == ["create_artifact"]
    assert captured[0]["max_iterations"] == 3
    assert "交付物" in captured[0]["prompt"]
    assert recovered.startswith("《总管办公工具包》")
    assert data["final_response"] == recovered
    assert [c["tool"] for c in data["tool_calls"]] == ["tool_pack", "create_artifact"]


@pytest.mark.asyncio
async def test_deliverable_gap_skipped_when_artifact_already_created(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    calls: list[dict[str, Any]] = []

    async def fake_once(**kwargs: Any) -> dict[str, Any]:
        calls.append(dict(kwargs))
        return {"final_response": "迟到", "tool_calls": []}

    monkeypatch.setattr(module, "_call_master_once", fake_once)
    data = {
        "final_response": "《说明书》文档已生成，已保存到当前会话。",
        "tool_calls": [
            {
                "tool": "create_artifact",
                "arguments": {"kind": "doc", "title": "说明书"},
                "ok": True,
                "result": {"ok": True, "artifact": {"id": "a1", "kind": "doc"}},
            }
        ],
    }
    recovered = await module._recover_master_answer_if_needed(
        data,
        user_id="u-1",
        prompt="请写一份说明书文档，用 doc 交付物保存。",
        system_prompt="SYS",
        user_role=1,
        log_tag="test",
        model="m",
        timeout_s=30.0,
    )
    assert recovered == ""
    assert calls == []
