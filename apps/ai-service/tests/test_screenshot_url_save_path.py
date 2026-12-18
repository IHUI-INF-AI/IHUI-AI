# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""`screenshot_url` 的 `save_path`：截图产出必须能进入下游读图链路（2026-12-06 立）。

为什么钉它：旧实现只回 `screenshot_length` 等元数据，base64 全文留在服务端内存等前端
走 HTTP 端点取。模型这侧无处可读 —— `task-media-url-shot-read` 里模型答得完全正确
（"工具没落盘，我没法用 read_file 读它"），但链路是断的：截图产出进不了 read_image /
vision_analyze。

三条判据：① 传 save_path 真落盘且回 file_path/bytes；② 不传时行为与历史一致（不回
file_path）；③ 路径必须过工作区白名单，越界一律 PATH_DENIED 且不落盘。
"""

import asyncio
import base64
import sys
from pathlib import Path

import pytest

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from app.services import mcp_server as mod  # noqa: E402

# 1x1 PNG，省掉真跑 Playwright。
_PNG = base64.b64encode(
    bytes.fromhex(
        "89504e470d0a1a0a0000000d494844520000000100000001080200000090"
        "7753de0000000c4944415408d763f8cfc000000301010018dd8db00000000049454e44ae426082"
    )
).decode("ascii")


@pytest.fixture()
def fake_shot(monkeypatch):
    """替身截图：绕开真浏览器，只验落盘与返回契约。"""
    from app.services import screenshot_service

    async def _fake(url, **_kwargs):
        return {
            "url": url,
            "title": "Example Domain",
            "can_embed": True,
            "screenshot": _PNG,
            "captured_at": 1,
        }

    monkeypatch.setattr(screenshot_service, "take_screenshot", _fake)


def test_save_path_writes_file(fake_shot):
    """落在工作区内的路径：真写盘并回 file_path/bytes。

    刻意不用 pytest 的 `tmp_path`：它在系统临时目录，不在 `MCP_WORKSPACE_ROOTS`
    白名单内，会被 `_validate_write_path_in_workspace` 正当地拒掉（那是另一条判据）。
    """
    import uuid

    repo_root = Path(__file__).resolve().parents[3]
    target = repo_root / ".ihui-agent" / "tmp" / f"shot-{uuid.uuid4().hex[:8]}.png"
    target.parent.mkdir(parents=True, exist_ok=True)
    try:
        out = asyncio.run(
            mod._tool_screenshot_url({"url": "https://example.com", "save_path": str(target)})
        )
        assert out["ok"] is True, out
        assert out["file_path"] == str(target)
        assert out["bytes"] == target.stat().st_size > 0
        assert "read_image" in out["message"]
    finally:
        target.unlink(missing_ok=True)


def test_without_save_path_keeps_old_contract(fake_shot):
    out = asyncio.run(mod._tool_screenshot_url({"url": "https://example.com"}))
    assert out["ok"] is True
    assert "file_path" not in out
    assert out["screenshot_length"] == len(_PNG)


def test_save_path_outside_workspace_denied(fake_shot):
    out = asyncio.run(
        mod._tool_screenshot_url(
            {"url": "https://example.com", "save_path": "C:\\Windows\\System32\\evil.png"}
        )
    )
    assert out["ok"] is False
    assert out["errorCode"] == "PATH_DENIED"
    assert not Path("C:\\Windows\\System32\\evil.png").exists()
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
