# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""图片检索失败必须留下可判断的错误信息（2026-12-06 立）。

为什么钉它：`httpx` 的连接类异常（`ConnectTimeout` / `ConnectError`）`str(e)` 是空串，
旧实现直接把 `str(e)` 塞进 `error` 字段，调用方与模型只能看到"图片检索失败: "——
分不清是断网、超时、被墙还是上游返回坏数据。真实触发：本机直连 DuckDuckGo 实测
`ConnectTimeout`，`task-media-image-search` 三次调用全部返回空错误。
"""

import asyncio
import sys
from pathlib import Path

import httpx
import pytest

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from app.services import image_search as mod  # noqa: E402


class _TimeoutClient:
    """最小替身：任何 GET 都抛 ConnectTimeout，复现无出网代理的现场。"""

    def __init__(self):
        self.closed = False

    async def get(self, *_args, **_kwargs):
        raise httpx.ConnectTimeout("")

    async def aclose(self):
        self.closed = True


def test_connect_timeout_keeps_error_detail():
    """连接超时：errorCode 归到不可达档，error 落到类型名，message 带可操作提示。"""
    out = asyncio.run(
        mod.search_images("长春南湖公园", 3, client=_TimeoutClient())
    )
    assert out["ok"] is False
    assert out["errorCode"] == "IMAGE_SEARCH_UNREACHABLE"
    assert out["error"] == "ConnectTimeout"
    assert "境外站点" in out["message"]
    assert out["message"].strip().endswith("）")


def test_generic_error_not_collapsed():
    """非连接类异常：errorCode 走通用档，原文照留，不含境外站点提示。"""
    class _Boom:
        async def get(self, *_args, **_kwargs):
            raise ValueError("payload 不是 JSON")

        async def aclose(self):
            pass

    out = asyncio.run(mod.search_images("x", 1, client=_Boom()))
    assert out["ok"] is False
    assert out["errorCode"] == "IMAGE_SEARCH_FAILED"
    assert out["error"] == "payload 不是 JSON"
    assert "DuckDuckGo" not in out["message"]


def test_error_message_never_empty():
    """空消息异常也必须留下类型名，message 不允许以冒号收尾。"""
    class _Silent:
        async def get(self, *_args, **_kwargs):
            raise RuntimeError()

        async def aclose(self):
            pass

    out = asyncio.run(mod.search_images("x", 1, client=_Silent()))
    assert out["error"] == "RuntimeError"
    assert not out["message"].rstrip().endswith(":")
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
