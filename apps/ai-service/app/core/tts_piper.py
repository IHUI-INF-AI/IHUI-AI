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
import threading
import wave
from pathlib import Path
from typing import Any

logger = logging.getLogger(__name__)

DEFAULT_MODEL_PATH = r"D:\IHUI-AI-models\piper\zh\zh_CN\huayan\medium\zh_CN-huayan-medium.onnx"

_voice: Any = None
# onnxruntime session 对同一 PiperVoice 的并发调用不是线程安全的:预热填充音与首个
# 回合的合成如果同时进到同一个 session,生产上出现过 6 秒超时并连带后续合成卡死。
# 所有合成统一串行过这把锁(跨事件循环/线程都有效)。
_synth_lock = threading.Lock()
# 等锁上限:正常单句合成 40~300ms,多会话排队也远小于 2 秒。若某次 native 调用
# 病态挂住不归还锁,后续等待者不能无限排在它后面(会一直接连 6 秒超时),
# 到点直接放弃本段并回落 edge-tts,不堆积后台线程。
_SYNTH_LOCK_TIMEOUT_SECONDS = float(os.environ.get("PIPER_SYNTH_LOCK_TIMEOUT") or "2")
# 单段合成上限。正常一段 5~30 字只要 40~200ms；给到 6 秒已经是很宽的余量，
# 再久说明撞上了 piper 的病态路径，及早放弃让上层回落比干等更划算。
_SYNTH_TIMEOUT_SECONDS = float(os.environ.get("PIPER_SYNTH_TIMEOUT") or "6")


def _cfg() -> Any:
    """合成参数(语速/音量)。**每次新建**,不做全局单例。

    语速默认 0.95:默认 1.0 是"播报腔",念长句明显拖;0.95 在实测里听感更利落,
    又不至于快到吃字。可用 PIPER_LENGTH_SCALE 覆盖(>1 变慢,<1 变快)。

    为什么不再缓存(2026-12-03 现场):合成都跑在 asyncio.to_thread 的线程池里,
    多个请求会同时进 piper;原先共享同一个 SynthesisConfig,一旦 piper 内部对它
    做了写操作,另一条线程就会拿着被改过的参数去跑 —— 现场表现是解码器上采样层
    申请 10GB 内存(BFCArena 分配失败)并卡住三十多秒。构造一个 config 只是几个
    float,不值得为这点开销留一个共享可变状态。
    """
    from piper import SynthesisConfig

    try:
        scale = float(os.environ.get("PIPER_LENGTH_SCALE") or "0.95")
    except ValueError:
        scale = 0.95
    return SynthesisConfig(length_scale=scale, volume=1.0)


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
        import json

        import onnxruntime as ort
        from piper import PiperConfig, PiperVoice

        path = model_path()
        config_path = Path(f"{path}.json")
        with open(config_path, "r", encoding="utf-8") as config_file:
            config = PiperConfig.from_dict(json.load(config_file))
        # 2026-12-28 生产定位:onnxruntime 1.18.1 默认开启内存复用图(enable_mem_pattern),
        # Piper 是动态形状模型,同一会话第一次合成正常、后续反复报 Reshape/GatherElements/
        # ScatterND 越界并返回空音频,导致回落到无超时的 edge-tts 拖出十几秒静默。
        # 关闭内存复用图后同一会话连续合成稳定;不升级 onnxruntime,因为 1.20/1.32 会让
        # 本机 RapidOCR 处理 736×1056 图片时静默退出进程(见 pyproject.toml 的版本锁说明)。
        options = ort.SessionOptions()
        options.enable_mem_pattern = False
        session = ort.InferenceSession(
            str(path), sess_options=options, providers=["CPUExecutionProvider"]
        )
        _voice = PiperVoice(config=config, session=session)
        logger.info("[tts-piper] 模型已加载: %s", path.name)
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
        # 末尾不足 3 字的碎片并入前一块(2026-12-03 现场):"散步"这种两字块
        # 单独送进 piper 会命中 duration 预测的越界索引(GatherElements out of
        # range),而并入前一块读起来还是一句话,听不出接缝。
        if out and len(piece) < 3:
            out[-1] += piece
        else:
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
    # 补救阶段**不能**再把主 wav 交给 piper(2026-12-03 现场):前一块写进帧之后,
    # piper 每块都要 setparams,而 wave 在写过帧之后拒绝改参数,于是从第二块起
    # 一律报「cannot change parameters after starting to write」—— 真正的原因
    # 被这句盖住,看起来像 piper 坏了。改成每块合成到独立缓冲区,只把裸 PCM
    # 帧追加进主 wav,主 wav 的参数在调用方已经设好,不再动。
    wrote = False
    sample_rate = int(getattr(voice.config, "sample_rate", 22050))
    for piece in _chunks(text, 10):
        try:
            # piper 的 synthesize_wav 要的是**已打开的 Wave_write**(它内部会
            # setframerate/setnchannels),给裸 BytesIO 会报
            # `'_io.BytesIO' object has no attribute 'setframerate'`(2026-12-03 现场)。
            # 所以这里自己包一层 wave,块内写完再取裸帧。
            buf = io.BytesIO()
            with wave.open(buf, "wb") as tmp:
                tmp.setnchannels(1)
                tmp.setsampwidth(2)
                tmp.setframerate(sample_rate)
                voice.synthesize_wav(piece, tmp, syn_config=cfg)
            frames = _raw_pcm(buf.getvalue())
            if frames:
                wav.writeframes(frames)
                wrote = True
        except Exception as e2:  # noqa: BLE001 - 小块也失败就跳过这几字
            logger.warning("[tts-piper] 小块合成失败: %r %s", piece, e2)
    return wrote


def _raw_pcm(data: bytes) -> bytes:
    """从一段完整 WAV 字节里取裸 PCM 帧(去掉头)。

    不用固定跳过 44 字节:piper 有时会补 LIST 块,头长度不固定。读不出来就当空,
    让调用方按"这块没声音"处理,不要抛出把整场会话拖垮。
    """
    if len(data) <= 44:
        return b""
    try:
        with wave.open(io.BytesIO(data), "rb") as w:
            return w.readframes(w.getnframes())
    except Exception:  # noqa: BLE001 - 头异常就放弃这一块
        return b""


def _synthesize_wav_serial(text: str) -> bytes:
    if not _synth_lock.acquire(timeout=_SYNTH_LOCK_TIMEOUT_SECONDS):
        logger.warning("[tts-piper] 等待合成锁超过 %.1fs,放弃本段并回落", _SYNTH_LOCK_TIMEOUT_SECONDS)
        return b""
    try:
        return _synthesize_wav_sync(text)
    finally:
        _synth_lock.release()


async def synthesize_wav(text: str) -> bytes:
    """文本 → WAV 字节。放到线程里跑，不占事件循环。

    超时保护(2026-12-03 现场)：piper 的 ONNX 解码器在极少数文本上会申请 10GB
    内存(BFCArena 分配失败)并卡三十多秒 —— 那三十秒里用户听到的是死寂，比读错
    几个字难接受得多。卡住的线程本身没法从外面取消，但调用方不必陪着等：超时
    就返回空字节，上层已经有 edge-tts 回落，能正常出声。

    2026-12-29 改为墙钟 asyncio.wait：asyncio.wait_for 超时会等 to_thread 线程
    取消收尾，线程卡住时 6 秒上限根本回不来；这里到点直接放弃任务（线程留着
    自行结束），保证调用方严格按 6 秒收尾。
    """
    task: asyncio.Task[bytes] = asyncio.ensure_future(
        asyncio.to_thread(_synthesize_wav_serial, text)
    )
    try:
        done, _ = await asyncio.wait({task}, timeout=_SYNTH_TIMEOUT_SECONDS)
    except asyncio.CancelledError:
        task.cancel()
        raise
    if task in done:
        try:
            return task.result()
        except asyncio.CancelledError:
            raise
        except Exception:  # noqa: BLE001 - 单段合成失败返回空,交给上层回落
            logger.warning("[tts-piper] 合成失败,返回空音频: %r", text[:24], exc_info=True)
            return b""
    task.cancel()
    logger.warning(
        "[tts-piper] 合成超时(%.0fs)，放弃这一段并回落: %r",
        _SYNTH_TIMEOUT_SECONDS,
        text[:24],
    )

    def _consume(t: asyncio.Future[object]) -> None:
        if t.cancelled():
            return
        try:
            t.exception()
        except Exception:  # noqa: BLE001 - 回收后台异常,避免未取异常告警
            pass

    task.add_done_callback(_consume)
    return b""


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
