# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

from pathlib import Path

import pytest

from app.providers import local_music_provider
from app.services import mcp_server as ms


@pytest.mark.asyncio
async def test_music_generation_rejects_song_mode():
    """供应商下线后统一回 PROVIDER_UNAVAILABLE —— 参数校验不再执行。

    下线是产品决定(见 `_tool_music_generation` docstring):入口保留,永远明确说不可用,
    不再假装能按 mode 分流。
    """
    out = await ms._tool_music_generation({"prompt": "一段古风歌曲", "mode": "song"})
    assert out["ok"] is False
    assert out["errorCode"] == "PROVIDER_UNAVAILABLE"
    assert out["audio_url"] is None


@pytest.mark.asyncio
async def test_music_generation_rejects_task_query():
    """任务查询同属"已下线",不再回 TASK_QUERY_UNSUPPORTED。"""
    out = await ms._tool_music_generation({"task_id": "music-123"})
    assert out["ok"] is False
    assert out["errorCode"] == "PROVIDER_UNAVAILABLE"


@pytest.mark.asyncio
async def test_music_generation_requires_prompt():
    """缺参数也先撞"已下线" —— 功能不存在时不该用参数错误误导调用方。"""
    out = await ms._tool_music_generation({"mode": "instrumental"})
    assert out["ok"] is False
    assert out["errorCode"] == "PROVIDER_UNAVAILABLE"


@pytest.mark.asyncio
async def test_music_generation_reports_model_not_ready(monkeypatch):
    """本地模型可用与否都不改变结论:入口恒回 PROVIDER_UNAVAILABLE。"""
    monkeypatch.setattr(local_music_provider, "is_available", lambda: False)
    out = await ms._tool_music_generation(
        {"prompt": "清晨钢琴", "mode": "instrumental"}
    )
    assert out["ok"] is False
    assert out["errorCode"] == "PROVIDER_UNAVAILABLE"


@pytest.mark.asyncio
async def test_music_generation_local_success(monkeypatch):
    """即使本地 provider 声称可用且能生成,也不得再走生成路径。

    这一条钉的是"下线不是文案":provider 被整个绕过,不产出音频、
    不返回 provider/model 这类"看起来成功"的字段。
    """
    calls: list[tuple] = []

    async def fake_generate(prompt, duration=10, seed=None):
        calls.append((prompt, duration, seed))
        return (
            b"RIFF....WAVEfmt ",
            32000,
            {"provider": "local-musicgen", "model": "facebook/musicgen-small"},
        )

    monkeypatch.setattr(local_music_provider, "is_available", lambda: True)
    monkeypatch.setattr(local_music_provider, "generate_music", fake_generate)

    out = await ms._tool_music_generation(
        {
            "prompt": "清晨钢琴",
            "mode": "instrumental",
            "duration": 5,
            "seed": 42,
        }
    )
    assert out["ok"] is False
    assert out["errorCode"] == "PROVIDER_UNAVAILABLE"
    assert out["audio_url"] is None
    assert "provider" not in out
    assert calls == [], "下线后不得再调用本地生成器"


@pytest.mark.asyncio
async def test_music_generation_writes_save_path(monkeypatch, tmp_path):
    """带 save_path 也不得落盘:不可用就不该产生任何文件副作用。"""
    wav = b"RIFF....WAVEfmt "

    async def fake_generate(prompt, duration=10, seed=None):
        del prompt, duration, seed
        return wav, 32000, {"provider": "local-musicgen", "model": "facebook/musicgen-small"}

    monkeypatch.setenv("MCP_WORKSPACE_ROOTS", str(tmp_path))
    monkeypatch.setattr(local_music_provider, "is_available", lambda: True)
    monkeypatch.setattr(local_music_provider, "generate_music", fake_generate)
    dst = tmp_path / "music" / "out.wav"

    out = await ms._tool_music_generation(
        {
            "prompt": "清晨钢琴",
            "mode": "instrumental",
            "duration": 5,
            "save_path": str(dst),
        }
    )
    assert out["ok"] is False
    assert out["errorCode"] == "PROVIDER_UNAVAILABLE"
    assert not Path(dst).exists(), "不可用路径不得写盘"
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
