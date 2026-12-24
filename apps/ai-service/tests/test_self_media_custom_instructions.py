# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""第八批:自媒体生成端点接入桌面自定义长期指令(system_prompt)单元测试。"""

from __future__ import annotations

from types import SimpleNamespace
from unittest.mock import AsyncMock, patch

import pytest
from pydantic import ValidationError

from app.routers import self_media as sm
from app.services import koubo_workflow as kfw
from app.services.koubo_workflow import (
    HOT_SCAN_PROMPT,
    WRITE_ARTICLE_PROMPT,
    KouboWorkflowService,
)
from app.services.prompt_supplement import append_system_prompt, normalize_system_prompt


def test_normalize_and_append_system_prompt():
    assert normalize_system_prompt(None) == ""
    assert normalize_system_prompt("  \r\n ") == ""
    assert normalize_system_prompt("  先给结论\r\n再列步骤  ") == "先给结论\n再列步骤"
    assert len(normalize_system_prompt("字" * 5000)) == 4000
    assert append_system_prompt("BASE", "  偏好  ") == "BASE\n\n偏好"
    assert append_system_prompt("BASE", "  ") == "BASE"


@pytest.mark.asyncio
async def test_wechat_generate_md_appends_system_prompt():
    directive = "<<<CUSTOM_INSTRUCTIONS\n口语化自然\nCUSTOM_INSTRUCTIONS>>>"
    with patch.object(
        sm.llm_gateway, "complete", new=AsyncMock(return_value={"content": "# 正文"})
    ) as mock_complete:
        ok, content, err = await sm._generate_md_with_llm(
            "标题", "", "选题", None, None, directive
        )
    assert ok is True
    assert content == "# 正文"
    assert err == ""
    messages = mock_complete.call_args.args[0]
    assert messages[0] == {
        "role": "system",
        "content": f"{sm.WECHAT_SYSTEM_PROMPT}\n\n{directive}",
    }


@pytest.mark.asyncio
async def test_wechat_generate_md_keeps_base_prompt_when_empty():
    with patch.object(
        sm.llm_gateway, "complete", new=AsyncMock(return_value={"content": "# 正文"})
    ) as mock_complete:
        await sm._generate_md_with_llm("标题", "", "", None, None)
    messages = mock_complete.call_args.args[0]
    assert messages[0]["content"] == sm.WECHAT_SYSTEM_PROMPT


@pytest.mark.asyncio
async def test_wechat_generate_route_passes_system_prompt(tmp_path):
    req = sm.WechatGenerateRequest(title="测试标题", system_prompt="偏好")
    with (
        patch.object(sm, "CONTENT_ENGINE_DIR", tmp_path),
        patch.object(
            sm, "_generate_md_with_llm", new=AsyncMock(return_value=(True, "# 正文", ""))
        ) as mock_generate,
        patch.object(sm, "_run_script", new=AsyncMock(return_value=(0, "ok", ""))),
    ):
        res = await sm.wechat_generate(req)
    mock_generate.assert_awaited_once_with("测试标题", "", "", None, None, "偏好")
    assert res["ok"] is True


@pytest.mark.asyncio
async def test_koubo_hot_scan_node_appends_system_prompt():
    directive = "<<<CUSTOM_INSTRUCTIONS\n口语化自然\nCUSTOM_INSTRUCTIONS>>>"
    state = {
        "date": "1224",
        "topic_hint": "",
        "model": None,
        "owner_uuid": None,
        "dry_run": True,
        "system_prompt": directive,
        "trace": [],
    }
    svc = KouboWorkflowService()
    with (
        patch.object(kfw, "_run_koubo_script", new=AsyncMock(return_value=(0, "热点", ""))),
        patch.object(kfw, "llm_gateway") as mock_llm,
    ):
        mock_llm.complete = AsyncMock(return_value={"content": '[{"title":"t1"}]'})
        result = await svc._hot_scan_node(state)
    messages = mock_llm.complete.call_args.args[0]
    assert messages[0]["content"] == f"{HOT_SCAN_PROMPT}\n\n{directive}"
    assert result["hot_topics"] == [{"title": "t1"}]


@pytest.mark.asyncio
async def test_koubo_write_articles_node_appends_system_prompt():
    directive = "<<<CUSTOM_INSTRUCTIONS\n口语化自然\nCUSTOM_INSTRUCTIONS>>>"
    state = {
        "date": "1224",
        "model": None,
        "owner_uuid": None,
        "dry_run": True,
        "system_prompt": directive,
        "selected_topics": [{"title": "t1"}],
        "trace": [],
    }
    svc = KouboWorkflowService()
    with patch.object(kfw, "llm_gateway") as mock_llm:
        mock_llm.complete = AsyncMock(return_value={"content": "正文"})
        result = await svc._write_articles_node(state)
    messages = mock_llm.complete.call_args.args[0]
    assert messages[0]["content"] == f"{WRITE_ARTICLE_PROMPT}\n\n{directive}"
    assert result["articles"][0]["content"] == "正文"


@pytest.mark.asyncio
async def test_koubo_run_carries_system_prompt_into_initial_state():
    svc = KouboWorkflowService()
    svc._available = True
    svc._graph = SimpleNamespace(ainvoke=AsyncMock(return_value={"status": "done"}))
    await svc.run(date="1224", system_prompt="偏好")
    initial = svc._graph.ainvoke.call_args.args[0]
    assert initial["system_prompt"] == "偏好"


@pytest.mark.asyncio
async def test_koubo_generate_route_forwards_system_prompt():
    req = sm.KouboGenerateRequest(date="1224", system_prompt="偏好")
    final_state = {
        "status": "done",
        "articles": [],
        "trace": [],
        "output_path": "",
        "error": None,
    }
    with patch.object(
        sm.koubo_workflow_service, "run", new=AsyncMock(return_value=final_state)
    ) as mock_run:
        res = await sm.koubo_generate(req)
    mock_run.assert_awaited_once_with(
        date="1224",
        topic="",
        model=None,
        owner_uuid=None,
        dry_run=True,
        system_prompt="偏好",
    )
    assert res["ok"] is True


def test_system_prompt_rejects_over_4000_chars():
    with pytest.raises(ValidationError):
        sm.WechatGenerateRequest(title="测试标题", system_prompt="字" * 4001)
    with pytest.raises(ValidationError):
        sm.KouboGenerateRequest(date="1224", system_prompt="字" * 4001)