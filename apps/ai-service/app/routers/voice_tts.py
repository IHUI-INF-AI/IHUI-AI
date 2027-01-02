# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""免费 TTS 语音合成(edge-tts,零 key 零成本)。

- 零成本:不需要任何厂商凭据
- 中文质量高:默认 zh-CN-XiaoxiaoNeural(晓晓),支持多种中文/英文/日语声音
- 输出 MP3 音频字节(音频/mpeg),可直接播放
- 失败降级:网络不可达时返回 503 + 明确提示(不抛 500)
- 异步 TTS 入口保留但已停用，统一返回 503。

用法:
    POST /voice/tts  {"text": "你好", "voice": "zh-CN-XiaoxiaoNeural", "rate": "+0%"}
    → 200 audio/wav 或 audio/mpeg 音频流
    POST /voice/tts/stream {"text": "第一句。第二句。"}
    → 200 application/x-ndjson:policy(打断判据)→ segment × N → done(逐段流式)

2026-12-29 朗读卡顿修复:/voice/tts/stream 原先逐句串行等 edge-tts 网络往返,
单句抖动就会让客户端播完上一段后长时间没声音,而且每段都在客户端新建 <audio>
再等 ended 才起下一段,句间必然有启动/解码空档。现在逐段合成复用实时语音同一条
本地 piper + edge-tts 对冲引擎(单段超时、落败任务非阻塞放弃、有界预取),断网/
慢网时也能先出声;客户端同步改为 WebAudio 时间轴无缝排程(见 voice-stream-speaker)。
"""

from __future__ import annotations

import asyncio
import base64
import json
import logging
import time
from collections.abc import AsyncIterator
from typing import Any

from fastapi import APIRouter, Depends, HTTPException
from fastapi.responses import Response, StreamingResponse
from pydantic import BaseModel, Field

from ..core.jwt_auth import require_request_user_id

logger = logging.getLogger(__name__)

router = APIRouter()

# 常用声音白名单(edge-tts 官方 voices 子集,防滥用任意 voice 参数)
VOICE_WHITELIST: set[str] = {
    # 中文
    "zh-CN-XiaoxiaoNeural",  # 晓晓(女,默认)
    "zh-CN-YunxiNeural",     # 云希(男)
    "zh-CN-YunyangNeural",   # 云扬(新闻男)
    "zh-CN-liaoning-XiaobeiNeural",  # 辽宁小北(东北话)
    "zh-CN-shaanxi-XiaoniNeural",    # 陕西小妮
    "zh-TW-HsiaoChenNeural",  # 台湾晓臻
    "zh-HK-HiuMaanNeural",    # 香港晓曼
    # 英文
    "en-US-AriaNeural",
    "en-US-GuyNeural",
    "en-GB-SoniaNeural",
    # 日/韩
    "ja-JP-NanamiNeural",
    "ko-KR-SunHiNeural",
}

DEFAULT_VOICE = "zh-CN-XiaoxiaoNeural"
MAX_TEXT_CHARS = 2000  # 单次整段合成长度上限(防滥用;/voice/tts 沿用)
# 逐段朗读上限必须 >= 前端 VoiceStreamSpeaker 的 SPEAK_MAX_CHARS(3000):
# 原先服务端 2000、前端截 3000,超过 2000 字的正常长回复会被 400 整轮拒掉,
# 用户看到"AI 不说话"且只有控制台报错。这里统一为 3000。
STREAM_MAX_TEXT_CHARS = 3000
ASYNC_TTS_UNAVAILABLE = "异步语音供应商已下线，当前不可用"


class TTSRequest(BaseModel):
    """TTS 合成请求。"""

    text: str = Field(..., description="要合成的文本(≤2000 字符)")
    voice: str = Field(default=DEFAULT_VOICE, description="声音(白名单内)")
    rate: str = Field(default="+0%", description="语速,如 +10% / -20%")
    engine: str = Field(default="auto", description="TTS 引擎:auto(中文女声优先本地 piper) / edge / piper")


class TTSStreamRequest(BaseModel):
    """逐段流式合成请求(barge-in 用;中文默认音色走本地 piper + edge-tts 对冲)。"""

    text: str = Field(..., description="要合成的文本(≤3000 字符,按句读切段)")
    voice: str = Field(default=DEFAULT_VOICE, description="声音(白名单内)")
    rate: str = Field(default="+0%", description="语速,如 +10% / -20%")




def _ndjson(event: dict[str, Any]) -> str:
    """一行 NDJSON;中文不转义(客户端直接按 UTF-8 解析)。"""
    return json.dumps(event, ensure_ascii=False) + "\n"


@router.post("/voice/tts")
async def synthesize_tts(
    req: TTSRequest,
    _user_id: str = Depends(require_request_user_id),
) -> Response:
    """免费 TTS 合成(零 key)。返回 audio/wav(本地 piper)或 audio/mpeg(edge-tts)音频流。"""
    if req.engine not in ("auto", "edge", "piper"):
        raise HTTPException(status_code=400, detail="engine 仅支持 auto / edge / piper")
    text = req.text.strip()
    if not text:
        raise HTTPException(status_code=400, detail="text 不能为空")
    if len(text) > MAX_TEXT_CHARS:
        raise HTTPException(
            status_code=400,
            detail=f"text 超长({len(text)}>{MAX_TEXT_CHARS} 字符)",
        )
    rate = req.rate if req.rate.startswith(("+", "-")) and req.rate.endswith("%") else "+0%"
    if req.voice not in VOICE_WHITELIST:
        raise HTTPException(status_code=400, detail=f"voice 不在白名单: {req.voice}")
    # 2027-01-02:默认晓晓女声优先走本地 piper(完全离线、~40ms 首块、WAV 可被本地
    # ASR 直接解码),piper 不可用或合成空音频时再回落 edge-tts;显式 engine=edge
    # 保持原样,engine=piper 时不回落以免静默换声。
    prefer_piper = req.engine == "piper" or (
        req.engine == "auto" and req.voice == "zh-CN-XiaoxiaoNeural"
    )
    if prefer_piper:
        try:
            from ..core import tts_piper

            if tts_piper.available():
                wav = await tts_piper.synthesize_wav(text)
                if wav:
                    return Response(
                        content=wav,
                        media_type="audio/wav",
                        headers={"X-TTS-Engine": "piper", "X-TTS-Voice": req.voice},
                    )
        except Exception as exc:  # noqa: BLE001 - 本地合成失败按策略回落或报错
            logger.warning("本地 piper TTS 失败: %s", exc)
        if req.engine == "piper":
            raise HTTPException(status_code=503, detail="本地 piper 语音合成暂不可用")
    try:
        from ..providers.free_voice_provider import FreeVoiceProvider, VoiceProviderError

        audio, content_type = await FreeVoiceProvider().tts(text, voice=req.voice, rate=rate)
        return Response(
            content=audio,
            media_type=content_type or "audio/mpeg",
            headers={"X-TTS-Engine": "edge-tts", "X-TTS-Voice": req.voice},
        )
    except VoiceProviderError as e:
        status = e.status_code if e.status_code == 400 else 503
        logger.warning("免费 TTS 合成失败(edge-tts): %s", e)
        raise HTTPException(status_code=status, detail=str(e)) from None


_STREAM_PREFETCH_SEGMENTS = 2


def _sniff_audio_content_type(audio: bytes, fallback: str | None = None) -> str:
    """按文件头识别 piper WAV / edge-tts MP3;客户端按 contentType 建播放器。"""
    if len(audio) >= 12 and audio[:4] == b"RIFF" and audio[8:12] == b"WAVE":
        return "audio/wav"
    return fallback or "audio/mpeg"


def _abandon_task(task: asyncio.Task[Any]) -> None:
    """取消预取任务且不等待其取消收尾(piper 线程取消不掉,绝不拖住收尾)。"""
    if not task.done():
        task.cancel()

    def _consume(t: asyncio.Future[Any]) -> None:
        if t.cancelled():
            return
        try:
            t.exception()
        except Exception:  # noqa: BLE001 - 收尾只清异常,不抛给事件循环
            pass

    task.add_done_callback(_consume)


@router.post("/voice/tts/stream")
async def synthesize_tts_stream(req: TTSStreamRequest) -> StreamingResponse:
    """逐段流式 TTS(NDJSON):policy → segment × N → done。

    每段合成复用实时语音同源的「本地 piper 优先 + edge-tts 超时对冲」,
    并最多预取 2 段:第 1 段还在播时,后面的段已经合成好排在客户端时间轴上,
    不会因某一句网络往返抖动造成播完上一段后长时间没声音。
    """
    text = req.text.strip()
    if not text:
        raise HTTPException(status_code=400, detail="text 不能为空")
    if len(text) > STREAM_MAX_TEXT_CHARS:
        raise HTTPException(
            status_code=400,
            detail=f"text 超长({len(text)}>{STREAM_MAX_TEXT_CHARS} 字符)",
        )
    if req.voice not in VOICE_WHITELIST:
        raise HTTPException(status_code=400, detail=f"voice 不在白名单: {req.voice}")
    rate = req.rate if req.rate.startswith(("+", "-")) and req.rate.endswith("%") else "+0%"

    from ..core.voice_barge_in import policy_payload, split_speech_segments

    segments = split_speech_segments(text)
    if not segments:
        raise HTTPException(status_code=400, detail="text 不能为空")
    policy = policy_payload()
    # 本地 piper 只有中文普通话女声模型(huayan);其他语种/自定义语速继续走 edge-tts,
    # 但同样在下面的预取管道里有界并发、按顺序下发。
    use_local_hedge = req.voice.startswith("zh-CN-") and rate == "+0%"

    async def _synth_segment(segment: str, index: int) -> tuple[bytes, str]:
        from ..providers.free_voice_provider import FreeVoiceProvider, VoiceProviderError

        try:
            if use_local_hedge:
                # 单一真相源:与实时语音 WS 共用 voice_stream._tts(piper/edge 对冲、
                # 墙钟超时、_abandon_task 非阻塞放弃),不另造第二套回退逻辑。
                from . import voice_stream

                audio = await voice_stream._tts(segment, req.voice)
                if not audio:
                    raise VoiceProviderError("TTS 合成超时或未产出音频(本地与在线引擎均失败)", 503)
                return audio, _sniff_audio_content_type(audio)
            audio, content_type = await FreeVoiceProvider().tts(
                segment, voice=req.voice, rate=rate,
            )
            if not audio:
                raise VoiceProviderError("TTS 未返回音频数据", 502)
            return audio, _sniff_audio_content_type(audio, content_type or "audio/mpeg")
        except (VoiceProviderError, asyncio.CancelledError):
            raise
        except Exception as e:  # noqa: BLE001 - 段级异常统一转成可观测错误帧
            logger.warning(
                "[voice-tts-stream] 第 %d 段合成异常: %s", index, e, exc_info=True
            )
            raise VoiceProviderError(f"TTS 合成失败: {type(e).__name__}: {e}", 503) from e

    async def _events() -> AsyncIterator[str]:
        yield _ndjson(policy)
        from ..providers.free_voice_provider import VoiceProviderError

        started_at = time.perf_counter()
        first_audio_ms: float | None = None
        emitted = 0
        pending: list[tuple[int, asyncio.Task[tuple[bytes, str]]]] = []
        next_index = 0

        def _start_next() -> None:
            nonlocal next_index
            if next_index >= len(segments):
                return
            index = next_index
            next_index += 1
            pending.append((index, asyncio.ensure_future(_synth_segment(segments[index], index))))

        try:
            for _ in range(min(_STREAM_PREFETCH_SEGMENTS, len(segments))):
                _start_next()
            while pending:
                index, task = pending.pop(0)
                try:
                    audio, content_type = await task
                except asyncio.CancelledError:
                    raise
                except VoiceProviderError as e:
                    yield _ndjson({
                        "type": "error",
                        "stage": "tts",
                        "index": index,
                        "status": e.status_code,
                        "message": str(e),
                    })
                    return
                except Exception as e:  # noqa: BLE001 - 未预期异常也必须出声报错
                    logger.warning(
                        "[voice-tts-stream] 第 %d 段合成失败: %s", index, e, exc_info=True
                    )
                    yield _ndjson({
                        "type": "error",
                        "stage": "tts",
                        "index": index,
                        "status": 503,
                        "message": f"TTS 合成失败: {type(e).__name__}: {e}",
                    })
                    return
                if first_audio_ms is None:
                    first_audio_ms = round((time.perf_counter() - started_at) * 1000, 1)
                yield _ndjson({
                    "type": "segment",
                    "index": index,
                    "total": len(segments),
                    "text": segments[index],
                    "contentType": content_type,
                    "audioBase64": base64.b64encode(audio).decode("ascii"),
                })
                emitted += 1
                _start_next()
            yield _ndjson({"type": "done", "segments": emitted})
            logger.info(
                "[voice-tts-stream] segments=%d totalMs=%.0f firstMs=%s voice=%s",
                emitted,
                (time.perf_counter() - started_at) * 1000,
                "%.0f" % first_audio_ms if first_audio_ms is not None else "none",
                req.voice,
            )
        finally:
            for _, task in pending:
                if not task.done():
                    _abandon_task(task)

    return StreamingResponse(
        _events(),
        media_type="application/x-ndjson",
        headers={
            "X-TTS-Engine": "piper-edge-hedge" if use_local_hedge else "edge-tts",
            "X-TTS-Voice": req.voice,
            "X-Barge-In-Policy": policy["policy"],
            "Cache-Control": "no-store",
            "X-Accel-Buffering": "no",
        },
    )


class AsyncTTSRequest(BaseModel):
    """异步语音请求(入口保留,当前不可用)。"""

    text: str = Field(..., min_length=1, max_length=5000, description="要合成的文本(≤5000 字符)")
    voice: str = Field("alloy", description="声音")
    model: str | None = Field(None, description="可选模型")
    speed: float = Field(1.0, description="语速倍率 0.25~4.0")


@router.post("/voice/tts-async")
async def tts_async(req: AsyncTTSRequest) -> dict[str, Any]:
    """异步 TTS 入口已停用。"""
    raise HTTPException(status_code=503, detail=ASYNC_TTS_UNAVAILABLE)


@router.get("/voice/tts-async/{task_id}")
async def tts_async_status(task_id: str) -> dict[str, Any]:
    """异步 TTS 查询入口已停用。"""
    raise HTTPException(status_code=503, detail=ASYNC_TTS_UNAVAILABLE)
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
