# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""语音专用精简入口:只挂语音路由,不启动号池/浏览器/发布等后台任务。

为什么单独一个入口(2026-12-03):
  全功能 `app.main:app` 会同时拉起 browser_hub、keepalive、publish.scheduler、
  video_generation 等常驻任务,它们长期占用 CPU 与 asyncio 默认线程池。语音链路
  的转写走 `asyncio.to_thread`,线程池一排队,4 秒音频的推理就从 150 毫秒涨到七八秒;
  模型生成的请求也排在同一个事件循环后面。语音要的是"首响稳定在 1 秒内",必须
  独占一个进程,不跟后台任务抢资源。

用法:
  uvicorn voice_only_app:app --host 127.0.0.1 --port 8808

.env 必须显式加载(2026-12-16 修复"语音服务恒走默认 base 模型、STT 永远是 stub"):
  `app/routers/voice_stt.py` 在**模块导入时**就用 `os.environ.get` 读 WHISPER_* 五键,
  而把 `.env` 灌进 `os.environ` 的动作只发生在 `app/core/config.py` 的模块级
  `_sync_env_file_to_os()` 里。本入口原先只 import 三个路由、从不 import config,
  于是:
    · 进程环境里没有 WHISPER_MODEL_DIR ⇒ 回落到代码默认值
      `C:/IHUI-AI/models/faster-whisper-base`(这个目录在生产根本不存在);
    · 每次请求都抛"目录不存在"被兜成 `stub=True` 的假文本,界面上表现为"能录、
      能返回、内容永远是假的",与全功能入口 `app.main:app` 的行为不一致。
  教训是同一型静默失效:**只在某个入口 import 的副作用,换一个入口就整体消失**。
  所以这里必须先 import config(顺序不能挪到路由之后 —— 路由在导入期读环境变量)。
"""

from __future__ import annotations

import asyncio
import logging
from collections.abc import AsyncIterator
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

# 必须排在任何 `app.routers.*` 之前:导入即把 .env 同步进 os.environ,
# voice_stt 在模块导入期就把 WHISPER_* 读成常量了。
from app.core import config as _core_config  # noqa: F401
from app.routers import voice_stream, voice_stt, voice_tts

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s")
logger = logging.getLogger(__name__)


def _pcm_silence(seconds: float = 1.0) -> bytes:
    """1 秒静音。VAD 会整段过滤，用来触发模型加载后的第一次建图。"""
    import struct

    n = int(16000 * seconds)
    return struct.pack(f"<{n}h", *([0] * n))


def _pcm_tone(seconds: float = 2.0, hz: float = 440.0, amp: float = 0.3) -> bytes:
    """一段能量足够的正弦音。VAD 不会过滤它，能把"有内容"的完整解码路径走一遍。"""
    import math
    import struct

    n = int(16000 * seconds)
    vals = [int(amp * 32767 * math.sin(2 * math.pi * hz * i / 16000)) for i in range(n)]
    return struct.pack(f"<{n}h", *vals)


def _warm_stt_inference() -> None:
    """把模型的真实解码路径一次性跑热。

    首选 SenseVoice 可用时由 ``warmup_stt_engine`` 加载并跑一段静音解码即可;
    否则走既有 faster-whisper 两步预热:静音只覆盖到 VAD 那一层（silero 会把静音和
    纯音都判成"没有人声"整段过滤）,解码器、采样器与后续显存分配根本没走 ——
    新进程的第二次真请求因此仍要 7 秒,用户那边就是"第一句说完等七八秒"。
    """
    import os
    import tempfile
    import wave

    if voice_stt._sensevoice_configured():
        voice_stt.warmup_stt_engine()
        return

    model = voice_stt._get_whisper_model()
    path = ''
    try:
        fd, path = tempfile.mkstemp(suffix=".wav")
        os.close(fd)
        with wave.open(path, "wb") as wav:
            wav.setnchannels(1)
            wav.setsampwidth(2)
            wav.setframerate(16000)
            wav.writeframes(_pcm_silence())
        voice_stt._transcribe_sync(model, path, "zh")
    finally:
        if path:
            try:
                os.remove(path)
            except OSError:
                pass

    import numpy as np

    pcm = np.frombuffer(_pcm_tone(), dtype=np.int16).astype(np.float32) / 32768.0
    segments, _info = model.transcribe(pcm, language="zh", vad_filter=False, beam_size=1)
    for _seg in segments:  # 必须消费生成器，否则解码根本没跑
        pass


@asynccontextmanager
async def lifespan(_app: FastAPI) -> AsyncIterator[None]:
    """启动即预热。为什么不等 WS 连上再热：首次加载 piper 要 1 秒、whisper 要 2~4 秒，
    而用户从拨号到说完第一句往往只有两三秒 —— 预热赶不上，首段合成就得付冷启动时间，
    实测把首响从 1.3 秒推到 3 秒以上。挪到启动期一次性付掉，之后每次通话都是热态。
    """
    try:
        from app.core import tts_piper

        if tts_piper.available():
            await tts_piper.warmup()
            # 预热只加载模型，再合成一小段把 onnxruntime 的图也建起来。
            await tts_piper.synthesize_wav("嗯，我在。")
            # 填充音也放在启动期一次性预生成:否则首条 WS 连接的预热任务会和
            # 首个回合现场的填充合成抢同一个 PiperVoice,生产出现过 6 秒超时。
            await voice_stream.prepare_filler_audio()
            # 高频开场短句「好了，/好的，…」同样启动期预合成:桌面快路径提交后
            # 第一段音频不再等 piper 合成,直接下发。
            await voice_stream.prepare_speak_prewarm_audio()
            logger.info("[voice-app] TTS 预热完成")
    except Exception:  # noqa: BLE001 - 预热失败不能拖垮启动
        logger.warning("[voice-app] TTS 预热失败，首段将付冷启动", exc_info=True)

    try:
        if voice_stt._sensevoice_configured():
            await asyncio.to_thread(voice_stt.warmup_stt_engine)
            logger.info("[voice-app] STT 预热完成(SenseVoice)")
        else:
            await asyncio.to_thread(voice_stt._get_whisper_model)
            # 只加载模型还不够：CUDA 版 faster-whisper 的真正首跑要现场编译算子图，
            # 实测这一刀要 2~4 秒，正好落在用户说完第一句的那次转写上。这里喂一段
            # 1 秒静音把它提前付掉（静音走 VAD 过滤，不产生文本，纯建图）。
            await asyncio.to_thread(_warm_stt_inference)
            logger.info("[voice-app] STT 预热完成")
    except Exception:  # noqa: BLE001
        logger.warning("[voice-app] STT 预热失败", exc_info=True)

    yield


app = FastAPI(
    title="ihui-voice",
    docs_url=None,
    redoc_url=None,
    openapi_url=None,
    lifespan=lifespan,
)
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(voice_stt.router, prefix="/api", tags=["voice"])
app.include_router(voice_tts.router, prefix="/api", tags=["voice"])
app.include_router(voice_stream.router, prefix="/api", tags=["voice"])


@app.get("/health")
async def health() -> dict[str, str]:
    return {"status": "ok", "service": "ihui-voice"}
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
