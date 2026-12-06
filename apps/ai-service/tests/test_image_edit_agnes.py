# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

# -*- coding: utf-8 -*-
"""image_edit 供应商下线后的形状锁（2026-12-06 重写）。

原文件钉的是 image_edit 的完整上游链路（官方 base 选择、私有 URL 前置拒绝、本地图转
data URI、明亮凭据优先级）。2026-12 供应商下线后 `_tool_image_edit` 直接返回
`PROVIDER_UNAVAILABLE`，参数校验整段不再执行 —— 那些链路在当前实现里不可达，
继续断言它们等于测一段不存在的代码。按「实测可达行为」重钉四条：

1. 无论参数怎么给，恒回 `PROVIDER_UNAVAILABLE`（参数校验不再执行）；
2. 下线路径**不得**发出任何上游请求（假客户端一被构造就断言失败）；
3. 下线路径**不得**写盘（给了 save_path 也不产出文件）；
4. 私有 URL 前置判据也不再生效 —— 整条链路不执行，不是「放行了私有地址」。

原链路若恢复，本文件会整体失败 —— 那正是「该重写测试」的正确信号，不许为了让
它们继续绿而给实现加假分支。
"""

from __future__ import annotations

import base64
from typing import Any

import httpx
import pytest

from app.services import mcp_server as ms

_PNG_1X1 = (
    "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8"
    "/x8AAwMCAO+/p9sAAAAASUVORK5CYII="
)


class _BoomClient:
    """一被构造就喊 —— 用来证明下线路径不碰上游。"""

    calls: list[dict[str, Any]] = []

    def __init__(self, *args: Any, **kwargs: Any) -> None:
        _BoomClient.calls.append({"init": True})

    async def __aenter__(self) -> Any:
        raise AssertionError("image_edit 已下线,不得构造上游客户端")

    async def __aexit__(self, *args: Any) -> None:
        return None


@pytest.mark.asyncio
async def test_image_edit_reports_provider_unavailable(monkeypatch) -> None:
    """任意参数组合都回 PROVIDER_UNAVAILABLE，不再按参数分流。"""
    out = await ms._tool_image_edit(
        {"image": "https://cdn.example.com/a.png", "prompt": "把背景改成白色"}
    )
    assert out["ok"] is False
    assert out["errorCode"] == "PROVIDER_UNAVAILABLE"
    assert out["tool"] == "image_edit"
    assert out["saved_path"] is None
    assert "已下线" in out["error"]


@pytest.mark.asyncio
async def test_image_edit_never_calls_upstream(monkeypatch) -> None:
    """下线路径一次上游请求都不发（假客户端构造即断言失败）。"""
    _BoomClient.calls = []
    monkeypatch.setattr(httpx, "AsyncClient", _BoomClient)
    out = await ms._tool_image_edit({"image": "https://cdn.example.com/a.png", "prompt": "x"})
    assert out["errorCode"] == "PROVIDER_UNAVAILABLE"
    assert _BoomClient.calls == [], "下线后不得构造任何上游客户端"


@pytest.mark.asyncio
async def test_image_edit_never_writes_save_path(monkeypatch, tmp_path) -> None:
    """给了 save_path 也不得写盘：不可用路径不能留下半个文件。"""
    monkeypatch.setenv("MCP_WORKSPACE_ROOTS", str(tmp_path))
    src = tmp_path / "input.png"
    src.write_bytes(base64.b64decode(_PNG_1X1))
    dst = tmp_path / "edited.png"
    out = await ms._tool_image_edit(
        {"image": str(src), "prompt": "改成白底", "save_path": str(dst)}
    )
    assert out["errorCode"] == "PROVIDER_UNAVAILABLE"
    assert not dst.exists(), "下线路径不得落盘"


@pytest.mark.asyncio
async def test_image_edit_private_url_guard_no_longer_runs(monkeypatch) -> None:
    """私有 URL 前置拒绝也不再生效：入口在下线分支直接返回。

    这不是「放行了私有地址」，而是整条链路不再执行；若将来恢复链路，本断言会失败，
    提醒把 `IMAGE_URL_NOT_ALLOWED` 那组前置判据连同测试一起补回来。
    """
    out = await ms._tool_image_edit({"image": "http://127.0.0.1/secret.png", "prompt": "x"})
    assert out["errorCode"] == "PROVIDER_UNAVAILABLE"
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
