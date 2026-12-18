# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import base64
from pathlib import Path

import pytest

from app.providers import local_music_provider
from app.services import mcp_server as ms


@pytest.mark.asyncio
async def test_music_generation_rejects_song_mode():
    out = await ms._tool_music_generation({"prompt": "一段古风歌曲", "mode": "song"})
    assert out["ok"] is False
    assert out["errorCode"] == "UNSUPPORTED_MODE"


@pytest.mark.asyncio
async def test_music_generation_rejects_task_query():
    out = await ms._tool_music_generation({"task_id": "music-123"})
    assert out["ok"] is False
    assert out["errorCode"] == "TASK_QUERY_UNSUPPORTED"


@pytest.mark.asyncio
async def test_music_generation_requires_prompt():
    out = await ms._tool_music_generation({"mode": "instrumental"})
    assert out["ok"] is False
    assert out["errorCode"] == "MISSING_PARAMS"


@pytest.mark.asyncio
async def test_music_generation_reports_model_not_ready(monkeypatch):
    monkeypatch.setattr(local_music_provider, "is_available", lambda: False)
    out = await ms._tool_music_generation(
        {"prompt": "清晨钢琴", "mode": "instrumental"}
    )
    assert out["ok"] is False
    assert out["errorCode"] == "MODEL_NOT_READY"


@pytest.mark.asyncio
async def test_music_generation_local_success(monkeypatch):
    async def fake_generate(prompt, duration=10, seed=None):
        del prompt, seed
        return (
            b"RIFF....WAVEfmt ",
            32000,
            {
                "provider": "local-musicgen",
                "model": "facebook/musicgen-small",
                "device": "cpu",
                "generate_seconds": 1.0,
                "load_seconds": 0.5,
            },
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
    assert out["ok"] is True, out
    assert out["provider"] == "local-musicgen"
    assert out["duration"] == 5
    assert out["seed"] == 42
    assert out["audio_url"].startswith("data:audio/wav;base64,")
    assert base64.b64decode(out["audio_url"].split(",", 1)[1]) == b"RIFF....WAVEfmt "


@pytest.mark.asyncio
async def test_music_generation_writes_save_path(monkeypatch, tmp_path):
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
    assert out["ok"] is True, out
    assert out["saved_path"] == str(dst)
    assert out["audio_url"] is None
    assert Path(dst).read_bytes() == wav
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
