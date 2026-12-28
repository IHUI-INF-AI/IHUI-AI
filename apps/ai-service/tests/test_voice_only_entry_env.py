# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""语音专用入口(voice_only_app)必须把 .env 同步进 os.environ —— 回归钉。

现场(2026-12-16):生产公网 `/api/voice/stt` 一直返回 stub 假文本,报
"WHISPER_MODEL_DIR='C:/IHUI-AI/models/faster-whisper-base' 不存在"。而 `.env` 里
明明配了 `D:\\IHUI-AI-models\\faster-whisper\\small`。

根因不是配置写错,是**只在一个入口 import 的副作用**:
  · `.env` → `os.environ` 的同步发生在 `app/core/config.py` 的模块级
    `_sync_env_file_to_os()`;
  · `app/routers/voice_stt.py` 用**模块级常量** `os.environ.get("WHISPER_*")` 读值;
  · 全功能入口 `app.main:app` 会导入 config,所以那边配置是生效的;
  · 语音专用入口 `voice_only_app.py` 原先只 import 三个路由 ⇒ 配置从未进入进程,
    模型目录恒为空 ⇒ 回落代码默认路径 ⇒ 每次都抛异常被兜成 `stub=True`。

这个测试故意用**子进程 + 清空 WHISPER_* 父环境**跑:同进程内其它测试可能已经
import 过 config,`os.environ` 早就被灌满,那样测出来必绿却什么都证明不了。
"""

from __future__ import annotations

import os
import subprocess
import sys
from pathlib import Path

import pytest

SERVICE_DIR = Path(__file__).resolve().parents[1]
ENV_FILE = SERVICE_DIR / ".env"

# 语音链路在模块导入期读的五个键(config.py 白名单里同款五条)
_WHISPER_KEYS = (
    "WHISPER_MODEL_DIR",
    "WHISPER_MODEL_SIZE",
    "WHISPER_DEVICE",
    "WHISPER_COMPUTE_TYPE",
    "WHISPER_INITIAL_PROMPT",
)


def _dotenv_value(key: str) -> str | None:
    """只读解析项目 .env 里某个键(不导入 dotenv,免得测试自己先把环境灌了)。"""
    if not ENV_FILE.is_file():
        return None
    try:
        text = ENV_FILE.read_text(encoding="utf-8", errors="ignore")
    except OSError:  # pragma: no cover - 权限/占用
        return None
    for raw in text.splitlines():
        line = raw.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        name, _, value = line.partition("=")
        if name.strip() != key:
            continue
        return value.strip().strip('"').strip("'")
    return None


def test_voice_only_entry_syncs_whisper_env_from_dotenv() -> None:
    """.env 里配了 WHISPER_* 就必须真的进到语音专用进程的环境里。"""
    expected_dir = _dotenv_value("WHISPER_MODEL_DIR")
    if not expected_dir:
        pytest.skip("项目 .env 未配置 WHISPER_MODEL_DIR,跳过(无现场可验)")

    probe = (
        "import json, os, voice_only_app\n"
        "print('__ENV__' + json.dumps({k: os.environ.get(k, '') for k in "
        f"{list(_WHISPER_KEYS)!r}" + "}, ensure_ascii=False))\n"
    )
    env = {k: v for k, v in os.environ.items() if not k.startswith("WHISPER_")}
    # 子进程从 ai-service 目录起,与生产启动形态(uvicorn voice_only_app:app)一致
    env["PYTHONPATH"] = str(SERVICE_DIR)
    proc = subprocess.run(  # noqa: S603 - 固定解释器 + 固定脚本,无外部输入
        [sys.executable, "-c", probe],
        cwd=str(SERVICE_DIR),
        env=env,
        capture_output=True,
        text=True,
        timeout=300,
    )
    assert proc.returncode == 0, proc.stderr[-3000:]
    marker = [line for line in proc.stdout.splitlines() if line.startswith("__ENV__")]
    assert marker, proc.stdout[-2000:]

    import json

    seen = json.loads(marker[0][len("__ENV__") :])
    assert seen["WHISPER_MODEL_DIR"].strip() == expected_dir, (
        "语音专用入口没有把 .env 的 WHISPER_MODEL_DIR 同步进 os.environ —— "
        "这正是生产 STT 恒返回 stub 假文本的根因(见本文件头注)"
    )
    for key in _WHISPER_KEYS:
        expected = _dotenv_value(key)
        if expected:
            assert seen[key].strip() == expected, f"{key} 未从 .env 同步进 os.environ"


def test_config_syncs_piper_env_from_dotenv(monkeypatch, tmp_path: Path) -> None:
    """PIPER_* 必须进 os.environ，否则 .env 配了模型路径也会回落慢的 edge-tts。"""
    from app.core import config

    env_file = tmp_path / ".env"
    env_file.write_text(
        "PIPER_MODEL_PATH=C:/models/piper/zh_CN-huayan-medium.onnx\n"
        "PIPER_LENGTH_SCALE=0.95\n"
        "PIPER_SYNTH_TIMEOUT=6\n",
        encoding="utf-8",
    )
    keys = ("PIPER_MODEL_PATH", "PIPER_LENGTH_SCALE", "PIPER_SYNTH_TIMEOUT")
    for key in keys:
        monkeypatch.delenv(key, raising=False)
    monkeypatch.setattr(config, "ENV_FILE", env_file)
    config._sync_env_file_to_os()
    assert os.environ["PIPER_MODEL_PATH"] == "C:/models/piper/zh_CN-huayan-medium.onnx"
    assert os.environ["PIPER_LENGTH_SCALE"] == "0.95"
    assert os.environ["PIPER_SYNTH_TIMEOUT"] == "6"


def test_config_syncs_voice_stream_env_from_dotenv(monkeypatch, tmp_path: Path):
    """VOICE_DIRECT_HEDGE_DELAY_SECONDS 等语音流参数必须进 os.environ，否则 .env 静默失效。"""
    from app.core import config

    env_file = tmp_path / ".env"
    env_file.write_text(
        "VOICE_DIRECT_HEDGE_DELAY_SECONDS=1.2\n"
        "VOICE_EDGE_TTS_TIMEOUT=4\n"
        "VOICE_TTS_HEDGE_DELAY_SECONDS=0.35\n"
        "VOICE_TTS_PIPER_COOLDOWN_SECONDS=15\n"
        "PIPER_SYNTH_LOCK_TIMEOUT=2\n",
        encoding="utf-8",
    )
    keys = (
        "VOICE_DIRECT_HEDGE_DELAY_SECONDS",
        "VOICE_EDGE_TTS_TIMEOUT",
        "VOICE_TTS_HEDGE_DELAY_SECONDS",
        "VOICE_TTS_PIPER_COOLDOWN_SECONDS",
        "PIPER_SYNTH_LOCK_TIMEOUT",
    )
    for key in keys:
        monkeypatch.delenv(key, raising=False)
    monkeypatch.setattr(config, "ENV_FILE", env_file)
    config._sync_env_file_to_os()
    assert os.environ["VOICE_DIRECT_HEDGE_DELAY_SECONDS"] == "1.2"
    assert os.environ["VOICE_EDGE_TTS_TIMEOUT"] == "4"
    assert os.environ["VOICE_TTS_HEDGE_DELAY_SECONDS"] == "0.35"
    assert os.environ["VOICE_TTS_PIPER_COOLDOWN_SECONDS"] == "15"
    assert os.environ["PIPER_SYNTH_LOCK_TIMEOUT"] == "2"
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
