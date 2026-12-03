# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""本地合成(piper)接入层:把"首块音频"从网络往返里摘出来。

为什么要有这一层:edge-tts 的首字节由到微软服务的往返抖动主导,本机实测 1.0~3.4 秒
且极不稳定;换成完全本地的 piper 之后,同一个探针量到短句热态首块 42 毫秒、19 字
149 毫秒,模型加载 1051 毫秒只付一次。

为什么还要保留 edge-tts:piper 当前只带一个中文女声(huayan-medium),音色、语种、
情感这些面它覆盖不了;而且模型目录不在位、onnxruntime 缺失时必须有回落,不能因为
合成引擎故障把整场语音会话打断。

输出格式是 WAV(PCM s16),不是 mp3 —— 省掉一次转码进程,客户端 AudioContext /
decodeAudioData 直接能吃,浏览器与小程序的播放器都认。
"""

from __future__ import annotations

import asyncio
import io
import logging
import os
import wave
from pathlib import Path
from typing import Any

logger = logging.getLogger(__name__)

DEFAULT_MODEL_PATH = r"D:\IHUI-AI-models\piper\zh\zh_CN\huayan\medium\zh_CN-huayan-medium.onnx"

_voice: Any = None
_syn_config: Any = None


def _cfg() -> Any:
    """合成参数(语速/音量)。只在首次调用时构造。

    语速默认 0.95:默认 1.0 是"播报腔",念长句明显拖;0.95 在实测里听感更利落,
    又不至于快到吃字。可用 PIPER_LENGTH_SCALE 覆盖(>1 变慢,<1 变快)。
    """
    global _syn_config
    if _syn_config is None:
        from piper import SynthesisConfig

        try:
            scale = float(os.environ.get("PIPER_LENGTH_SCALE") or "0.95")
        except ValueError:
            scale = 0.95
        _syn_config = SynthesisConfig(length_scale=scale, volume=1.0)
    return _syn_config


def model_path() -> Path:
    """模型位置:PIPER_MODEL_PATH 优先,否则用部署约定的默认目录。"""
    return Path(os.environ.get("PIPER_MODEL_PATH") or DEFAULT_MODEL_PATH)


def available() -> bool:
    """模型在不在位。只做文件存在性判断,不 import onnxruntime(避免启动期重依赖)。"""
    try:
        return model_path().is_file()
    except OSError:
        return False


def _load_voice() -> Any:
    global _voice
    if _voice is None:
        from piper import PiperVoice

        _voice = PiperVoice.load(str(model_path()))
        logger.info("[tts-piper] 模型已加载: %s", model_path().name)
    return _voice


def _chunks(text: str, size: int) -> list[str]:
    """按标点优先、长度兜底切小块，用于整段失败后的逐块补救。

    piper 的中文模型对个别句子会抛 onnxruntime 内部错（2026-12-03 现场：
    「如果你想更具体，」命中 GatherElements 索引越界，同一段文字单独读没事，
    连着前文一起读就炸）。整段失败时切成小块逐块补，能补多少补多少 ——
    漏几个字远好过让整场会话等一次网络超时。
    """
    out: list[str] = []
    buf = ""
    for ch in text:
        buf += ch
        if ch in "。！？，、；：,.!?;:" or len(buf) >= size:
            piece = "".join(c for c in buf if c.isalnum())
            if piece:
                out.append(piece)
            buf = ""
    piece = "".join(c for c in buf if c.isalnum())
    if piece:
        out.append(piece)
    return out


def _synthesize_wav_sync(text: str) -> bytes:
    voice = _load_voice()
    # 空文本 / 纯标点会让 phonemizer 产出 0 长度序列，onnxruntime 的 Reshape 节点
    # 随后抛「dimension with value zero exceeds ...」（2026-12-03 现场：填充音
    # "嗯," 在并发预热期间命中过这条）。没有可读的音节就直接返回空字节，让调用方
    # 按「这段没声音」处理，不要把一次体验层故障升级成整场会话中断。
    stripped = "".join(ch for ch in text if ch.isalnum())
    if not stripped:
        return b""
    buffer = io.BytesIO()
    # 显式写头参数：piper 内部出错时 wave 的 __exit__ 仍会跑 close()，
    # 没设过 channels 就会抛「# channels not specified」把真正的合成错误盖掉
    # （2026-12-03 现场：日志里只剩 channels 错，onnxruntime 的 Reshape 错被挤到前面）。
    with wave.open(buffer, "wb") as wav:
        wav.setnchannels(1)
        wav.setsampwidth(2)
        wav.setframerate(int(getattr(voice.config, "sample_rate", 22050)))
        if not _write_frames(voice, text, wav):
            return b""
    return buffer.getvalue()


def _write_frames(voice: Any, text: str, wav: Any) -> bool:
    """把 text 合成进已打开的 wav；整段失败就切小块逐块补。返回是否写进了任何音频。"""
    cfg = _cfg()
    try:
        voice.synthesize_wav(text, wav, syn_config=cfg)
        return True
    except Exception as e:  # noqa: BLE001 - 单段失败不上升为链路故障
        logger.warning("[tts-piper] 整段合成失败(%d 字)，改逐块补: %s", len(text), e)
    wrote = False
    for piece in _chunks(text, 4):
        try:
            voice.synthesize_wav(piece, wav, syn_config=cfg)
            wrote = True
        except Exception as e2:  # noqa: BLE001 - 小块也失败就跳过这几字
            logger.warning("[tts-piper] 小块合成失败: %r %s", piece, e2)
    return wrote


async def synthesize_wav(text: str) -> bytes:
    """文本 → WAV 字节。放到线程里跑,不占事件循环。"""
    return await asyncio.to_thread(_synthesize_wav_sync, text)


async def warmup() -> bool:
    """预热模型(首帧前调用可把 1 秒加载挪出首响)。返回是否预热成功。"""
    if not available():
        return False
    try:
        await asyncio.to_thread(_load_voice)
        return True
    except Exception:  # noqa: BLE001 - 预热失败不影响主链路,只是首段会慢一次
        logger.warning("[tts-piper] 预热失败,首段将承担加载耗时", exc_info=True)
        return False
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
