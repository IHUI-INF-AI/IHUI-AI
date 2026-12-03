# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""实时语音流式会话(WS)—— 毫秒级上行 + 分句 TTS 边出边发 + 可打断 + 帧级审计。

立因(观察 / 推断 / 未判定,AGENTS.md §0.12):
    · 观察:本仓现网语音是**半双工回合制** —— 说完自动发、整段朗读,即
      `engine_voice.py` 的 `POST /sessions/{sid}/turn`(音频进 → whisper → 引擎 →
      整段 edge-tts → base64 一次返回)。`voice_barge_in.py` 已把「段间静默可打断」
      的基线固化成判据并随 `/voice/tts/stream` 下发,`realtime_voice_session.py`
      已把「帧准入 → 逐帧可回放」写成纯判据 —— 但两者在仓内**都没有 WS 传输层
      接管**,判据层是生产孤儿(除测试外零引用)。
    · 推断:对照产品(豆包一类实时语音)的能力焦点是「连续收发 + 随时打断」,
      但外部无法证明「这次输出基于哪一轮帧读数、写入是否原子」。这一层我们不
      靠提示词约定,靠账本。
    · 未判定:对照内部实现未做二进制取证,不冒充取证;本模块只对齐可观察行为。

本模块做三件事,缺一都不算接上:
    ① 传输:一条 WS 承担「音频帧上行 / 事件与音频块下行」,不再走请求-响应回合。
    ② 时延:commit 之后**不再等整段回复合成**,按句读切段逐段合成逐段下发
       (首段合成数十字,而不是上千字一次合成),metrics 里给出 commit→首块音频
       的真实毫秒数(firstAudioMs),不估算。
    ③ 审计:每个二进制音频帧走一遍 `realtime_voice_session.append_frame`
       —— 指纹由**服务端**算(客户端零负担),序号由服务端单调维护,
       账本落内存,可逐行回放复核。这是对照产品给不出的东西。

刻意不做:
    · 不做 WebRTC/AEC —— 端侧采集与回声消除在客户端,本模块只吃 PCM 16k mono s16le。
    · 不猜引擎 delta 事件结构:回复文本按 `finalResponse` 整段拿,
      分句合成流水下发;直连 LLM 那条路径走真正的流式增量(见 `_direct_stream`),
      引擎回落路径仍是整段。两条路径共用同一套切句与合成队列,协议一致。
    · 不落盘、不新建第二套判据(复用 realtime_voice_session / voice_barge_in)。

协议(客户端 ↔ 服务端):
    上行文本: {"type":"start","threadId":null,"sttLanguage":"zh","ttsVoice":"zh-CN-XiaoxiaoNeural","autoCommit":true}
              {"type":"commit"} / {"type":"interrupt"} / {"type":"close"}
    上行二进制: PCM 16kHz 单声道 16bit 小端(每次 100ms = 3200 字节为佳,不强制)
    下行文本: ready / frame / stt / final / segment_start / segment_end / turn_end /
              interrupted / error
    下行二进制: 逐段音频块(piper 出 WAV、edge-tts 出 MP3,客户端按 `audio/*` 解码)
"""

from __future__ import annotations

import array
import asyncio
import hashlib
import io
import json
import logging
import time
import uuid
import wave
from typing import Any

from fastapi import APIRouter, WebSocket, WebSocketDisconnect

from ..core.jwt_auth import verify_access_token
from ..core.realtime_voice_session import ACCEPTED, BARGED_IN, append_frame
from ..core.voice_barge_in import (
    FRAME_HOP_MS,
    SEGMENT_TAIL_SILENCE_MS,
    VOICED_RMS_THRESHOLD,
    policy_payload,
)

logger = logging.getLogger(__name__)

router = APIRouter()

# ── 音频契约(客户端必须按这个采样率发帧;不猜、不做重采样) ─────────────────
SAMPLE_RATE = 16000
SAMPLE_WIDTH = 2 # s16le
FRAME_BYTES = SAMPLE_RATE * SAMPLE_WIDTH * FRAME_HOP_MS // 1000  # 100ms = 3200B

# ── 会话状态机(第一版:输出类动作不启用「先用后动」指纹维,只审输入帧) ───────
STATE_OPEN = "open"
STATE_CLOSED = "closed"
_REGISTERED_KINDS = frozenset({"audio", "vad", "commit", "interrupt", "close"})
_POLICY: dict[str, Any] = {
    "registered_kinds": _REGISTERED_KINDS,
    # 空集 = 不启用 V7:本版客户端不发输出动作帧(commit/interrupt 走文本帧),
    # 留待「客户端自算指纹」的下一刀再把 output_kinds 打开。
    "output_kinds": frozenset(),
    "transitions": {
        STATE_OPEN: _REGISTERED_KINDS,
        STATE_CLOSED: frozenset(),
    },
}
_ZERO_FP = "0" * 64  # 合法指纹占位(合型即可,不进真账)

_MAX_FRAMES = 100_000  # ttl(以帧序号为量纲)
_MAX_UTTERANCE_BYTES = SAMPLE_RATE * SAMPLE_WIDTH * 60  # 单次发言上限 60s
_VOICE_WHITELIST_FALLBACK = "zh-CN-XiaoxiaoNeural"


# ── 可替换钩子(测试 monkeypatch 这三个,不真跑模型/网络) ──────────────────────


async def _stt(wav_bytes: bytes, language: str | None) -> str:
    """WAV 字节 → 文本。默认复用 engine_voice 的 faster-whisper 内核。"""
    from .engine_voice import _transcribe_audio

    return await _transcribe_audio(wav_bytes, "turn.wav", language)


async def _engine_prompt(thread_id: str, text: str, user_id: str, role_id: int) -> str:
    """把转写投给引擎线程,拿回整段回复文本(带令牌主体绑定)。"""
    from .engine_voice import _engine_call

    response = await _engine_call(
        {
            "jsonrpc": "2.0",
            "id": 2,
            "method": "thread.prompt",
            "params": {"threadId": thread_id, "input": text},
        },
        user_id,
        role_id,
    )
    if response is None or "error" in response:
        raise RuntimeError(str((response or {}).get("error", {}).get("message", "引擎执行失败")))
    return str(response["result"].get("finalResponse") or "")


# 语音直连对话历史(2026-12-01):按引擎线程 id 存,只留最近 6 轮。
# 为什么自己管:直连路径不经过引擎,历史没人替我们记;而语音的多轮指代
# ("再具体点""那个呢")全靠它。进程重启即丢,语音会话本来就是短时的。
_VOICE_HISTORY: dict[str, list[dict[str, str]]] = {}
_VOICE_HISTORY_TURNS = 12  # 12 条消息 = 6 轮问答


async def _direct_stream(
    thread_id: str, text: str, user_id: str, role_id: int
):
    """直连 LLM 的流式生成器:逐段吐正文增量,失败才回落引擎整段。

    为什么是生成器而不是返回整段(2026-12-01 第二刀):首句 6~20 字一到就能送合成,
    不必等整段回复写完。实测首字 1.7 秒、整段 1.75 秒时差距不大,但回复一长(30 字以上)
    整段等就是白白多等几百毫秒到一两秒 —— 这一刀压的是**真实长回复**的首响。

    回落口径不变:配置缺失 / 上游报错 / 正文为空 —— 三种情况交给引擎,用户至少能听到
    回答。区别只在于**已经吐出过正文之后**不再回落:用户已经听到开头了,再整段重来
    会听到两遍,宁可按已吐出的收尾。
    """
    from app.core import llm_direct
    from app.services.agent_engine import _VOICE_LIGHT_SYSTEM_PROMPT

    if not llm_direct.available():
        # 静默回落会导致 metrics 出现 engineMs 与 firstAudioMs 只差一个固定量的怪象
        # （实测 engineMs ≈ firstAudioMs + 0.16 秒），排查时看不到任何线索。留一行。
        logger.warning("[voice-stream] 直连不可用，回落引擎整段（首响会明显变慢）")
        yield await _engine_prompt(thread_id, text, user_id, role_id)
        return

    history = _VOICE_HISTORY.setdefault(thread_id, [])
    messages: list[dict[str, str]] = [
        {"role": "system", "content": _VOICE_LIGHT_SYSTEM_PROMPT},
        *history,
        {"role": "user", "content": text},
    ]
    parts: list[str] = []
    try:
        async for piece in llm_direct.stream_reply(messages):
            if not piece:
                continue
            parts.append(piece)
            yield piece
    except asyncio.CancelledError:
        raise
    except Exception as e:  # noqa: BLE001 - 直连失败即回落,不让用户白等
        logger.warning("[voice-stream] 直连失败(已吐 %d 段): %s", len(parts), e)
        # 记一笔冷却:主通道确认不可用的这段时间里,后续请求直接走本机,不再白等。
        llm_direct.note_primary_failure()
        # 已经吐过正文就不重来(用户已经听到开头了,重来会听两遍),继续往下收尾。
        if not parts:
            # 主通道挂了以后先试本机 llama(2026-12-03):引擎用的是同一份
            # LLM_PROVIDERS,主通道欠费/限流时它必然再挂一次,用户听到的是沉默。
            # 本机这条路不依赖外网与余额,只在"主通道本来就不是本机"时才有意义。
            if llm_direct.local_fallback_worth_trying():
                try:
                    async for piece in llm_direct.stream_reply_local(messages):
                        if not piece:
                            continue
                        parts.append(piece)
                        yield piece
                    logger.info("[voice-stream] 主通道不可用,已用本机 llama 保底")
                except asyncio.CancelledError:
                    raise
                except Exception as e2:  # noqa: BLE001
                    logger.warning("[voice-stream] 本机保底也失败,回落引擎整段: %s", e2)
                    yield await _engine_prompt(thread_id, text, user_id, role_id)
                    return
            else:
                yield await _engine_prompt(thread_id, text, user_id, role_id)
                return

    reply = "".join(parts).strip()
    if not reply:
        logger.warning("[voice-stream] 直连返回空正文,回落引擎")
        yield await _engine_prompt(thread_id, text, user_id, role_id)
        return

    history.append({"role": "user", "content": text})
    history.append({"role": "assistant", "content": reply})
    del history[:-_VOICE_HISTORY_TURNS]


async def _direct_prompt(thread_id: str, text: str, user_id: str, role_id: int) -> str:
    """整段形态的直连回复(自测脚本与回落路径用),内部消费 `_direct_stream`。"""
    parts: list[str] = []
    async for piece in _direct_stream(thread_id, text, user_id, role_id):
        parts.append(piece)
    return "".join(parts).strip()


# ── 流式切句(2026-12-01 第二刀) ─────────────────────────────────────────────
# 边收正文边切"能开口的整句":句末标点必切,长逗号软切(>=20 字,避免一句话拖太长)。
# 首段门槛比后续低(8 vs 6):首段越早出音频越好,但也不能碎到"我去"两个字一句。
_SPEAK_HARD_BREAKS = "。！？!?；;\n"
_SPEAK_SOFT_BREAKS = "，,、"
_FIRST_SEGMENT_MIN_CHARS = 8
_SEGMENT_MIN_CHARS = 6
_SOFT_BREAK_MIN_CHARS = 20
# 首段的软切门槛更低(实测 2026-12-01):单句长回复(34 字只有一个句号)时,
# 按 20 字软切根本切不出来,首段音频要等到整段生成完(2606ms)。降到 12 字后
# 第一口气在 12~14 字就能出音频,代价是段间拼接处多一次,自然度略降 ——
# 首响优先,后续段仍按 20 字,不让整场都碎。
_FIRST_SOFT_BREAK_MIN_CHARS = 12

# ── 等待填充音(2026-12-01 第三刀) ────────────────────────────────────────────
# 号池渠道的首 token 稳定在 1.8 秒上下,其中约 1 秒是模型自己的"思考"
# (实测 llm_reason_probe:首条思考 1844ms、首条正文 2809ms,思考吃掉 965ms,
# 且 reasoning_effort/enable_thinking/chat_template_kwargs 三种关思考写法全部无效)。
# 这 1 秒本机压不掉,但可以「不让用户听见空白」:超过阈值还没吐正文,先补一声
# 极短的"嗯",把体感首响从 1.8 秒拉到 0.9 秒。这不是假装回答,是完整的、
# 和豆包/Siri 同型的思考提示音 —— 只补一次,不循环,不掩盖真实延迟。
_FILLER_TEXT = "嗯,"
_FILLER_DELAY_SECONDS = 0.9


def _cut_speakable(buf: str, *, first: bool) -> tuple[list[str], str]:
    """从缓冲区切出可合成的整句,返回(切出的句子列表,剩下的尾巴)。

    纯函数、无 IO:只为"什么时候可以开口"做判定,切出来的片段直接进合成队列。
    """
    out: list[str] = []
    start = 0
    min_chars = _FIRST_SEGMENT_MIN_CHARS if first else _SEGMENT_MIN_CHARS
    soft_min = _FIRST_SOFT_BREAK_MIN_CHARS if first else _SOFT_BREAK_MIN_CHARS
    for i, ch in enumerate(buf):
        seg_len = i + 1 - start
        if seg_len < min_chars:
            continue
        if ch in _SPEAK_HARD_BREAKS:
            piece = buf[start : i + 1].strip()
            if piece:
                out.append(piece)
            start = i + 1
        elif ch in _SPEAK_SOFT_BREAKS and seg_len >= soft_min:
            piece = buf[start : i + 1].strip()
            if piece:
                out.append(piece)
            start = i + 1
    return out, buf[start:]


async def _warm_engines() -> None:
    """预热本地合成与本地转写(后台跑,不占会话建立)。

    为什么要有这一步:
      - piper 模型加载本机实测 1051 毫秒,若落在首段合成上,首响就从 194 毫秒变 1.2 秒;
      - faster-whisper 冷加载 400~1700 毫秒(tiny)/更多(small),若落在用户说完话的
        那次转写上,就是白等。
    两者挪到 ready 之后、用户说话的这几秒里并行加载,首轮只付纯推理耗时。失败只记
    日志,不影响会话。
    """
    try:
        from app.core import tts_piper

        await tts_piper.warmup()
    except Exception:  # noqa: BLE001 - 预热是优化不是前提
        import logging

        logging.getLogger(__name__).debug("[voice-stream] TTS 预热失败", exc_info=True)

    try:
        from app.routers import voice_stt

        await asyncio.to_thread(voice_stt._get_whisper_model)
    except Exception:  # noqa: BLE001 - 模型不在位时由真正转写那步报错
        import logging

        logging.getLogger(__name__).debug("[voice-stream] STT 预热失败", exc_info=True)


async def _tts(text: str, voice: str) -> bytes:
    """单段文本 → 音频字节。优先本地 piper(热态首块 42~150 毫秒),失败回落 edge-tts。

    回落而不是失败:合成引擎属于体验层,模型目录不在位、onnxruntime 缺失、单段合成
    报错都不该把整场会话打断 —— edge-tts 慢,但它不依赖本地模型。
    两家的输出格式不同(piper 出 WAV/PCM,edge-tts 出 mp3),客户端按 audio/* 解码即可,
    `VoiceStreamClient` 的注释已同步改成"一块完整音频",不再假定 mp3。
    """
    from app.core import tts_piper

    if tts_piper.available():
        try:
            audio = await tts_piper.synthesize_wav(text)
            # 空字节不等于成功：piper 有"逐块补救也一块都补不出来"的情形（中文模型的
            # phoneme 边界缺陷），它返回空而不抛异常。原先这里直接 return 空，
            # 用户那一段就只剩字幕、没有声音（实测出现过 firstAudioMs=null）。
            # 只要没拿到音频就继续走 edge-tts —— 宁慢一点，也不能让回答没声。
            if audio:
                return audio
            import logging

            logging.getLogger(__name__).warning(
                "[voice-stream] piper 返回空音频,回落 edge-tts: %s", text[:20]
            )
        except Exception:  # noqa: BLE001 - 见 docstring 的回落口径
            import logging

            logging.getLogger(__name__).warning(
                "[voice-stream] piper 合成失败,回落 edge-tts", exc_info=True
            )
    import edge_tts

    communicate = edge_tts.Communicate(text, voice=voice)
    chunks: list[bytes] = []
    async for chunk in communicate.stream():
        if chunk.get("type") == "audio":
            chunks.append(chunk["data"])
    if not chunks:
        raise RuntimeError("edge-tts 未返回音频数据")
    return b"".join(chunks)


async def _new_thread(user_id: str, role_id: int) -> str:
    """建一条引擎线程(语音会话不绑线程时用)。

    2026-12-01:`lightMode=true` 让引擎走语音轻对话档 —— 不带工具(号池渠道不支持
    function calling)、system 换成约 150 token 的短 prompt(通用 prompt 实测 2.2 万
    token,单这一项就把首响推到十几秒)。
    """
    from .engine_voice import _engine_call

    started = await _engine_call(
        {
            "jsonrpc": "2.0",
            "id": 1,
            "method": "thread.start",
            "params": {"lightMode": True},
        },
        user_id,
        role_id,
    )
    if started is None or "error" in started:
        raise RuntimeError("建语音线程失败")
    return str(started["result"]["threadId"])


# ── 工具 ────────────────────────────────────────────────────────────────────


def _pcm_to_wav(pcm: bytes) -> bytes:
    """raw PCM(s16le mono 16k)→ 带 RIFF 头的 WAV(whisper 要文件头判格式)。"""
    buf = io.BytesIO()
    with wave.open(buf, "wb") as w:
        w.setnchannels(1)
        w.setsampwidth(SAMPLE_WIDTH)
        w.setframerate(SAMPLE_RATE)
        w.writeframes(pcm)
    return buf.getvalue()


def _rms(pcm: bytes) -> float:
    """归一化 RMS(0~1)。用于自动断句的静音判据,阈值来自 voice_barge_in 单一源。"""
    if len(pcm) % 2:
        pcm = pcm[:-1]
    if not pcm:
        return 0.0
    samples = array.array("h", pcm)
    total = 0
    for v in samples:
        total += v * v
    return (total / len(samples)) ** 0.5 / 32768.0


class _Conn:
    """单连接的发送器:文本/二进制共用一把锁,避免交错写入半帧。"""

    def __init__(self, ws: WebSocket) -> None:
        self.ws = ws
        self._lock = asyncio.Lock()

    async def text(self, payload: dict[str, Any]) -> None:
        async with self._lock:
            await self.ws.send_text(json.dumps(payload, ensure_ascii=False))

    async def binary(self, data: bytes) -> None:
        async with self._lock:
            await self.ws.send_bytes(data)


def _ws_token(ws: WebSocket) -> str:
    """握手取 token:?token= 优先,其次 Authorization: Bearer。"""
    query_token = ws.query_params.get("token")
    if isinstance(query_token, str) and query_token:
        return query_token
    header = ws.headers.get("authorization", "")
    if header.lower().startswith("bearer "):
        return header[7:].strip()
    return ""


def _coerce_role_id(value: Any) -> int:
    try:
        return int(value or 0)
    except (TypeError, ValueError):
        return 0


@router.websocket("/voice/stream")
async def voice_stream_ws(ws: WebSocket) -> None:
    """一条连接 = 一场实时语音对话(多轮复用同一条引擎线程)。"""
    token = _ws_token(ws)
    payload = verify_access_token(token) if token else None
    if payload is None:
        await ws.close(code=1008, reason="Authentication required")
        return
    await ws.accept()

    user_id = str(payload.get("userId") or payload.get("sub") or "")
    role_id = _coerce_role_id(payload.get("roleId", 0))

    conn = _Conn(ws)
    session_id = f"vsl_{uuid.uuid4().hex[:12]}"
    # 帧审计账本:每帧一行,可逐行回放(见 realtime_voice_session 模块)
    ledger: list[dict[str, Any]] = []
    audit_session: dict[str, Any] = {
        "state": STATE_OPEN,
        "current_frame_sha256": _ZERO_FP,
        "ttl": _MAX_FRAMES,
    }
    seq_next = 1  # append_frame 的账本级判据要求空账本首帧 seq = 1(非 0)

    buffer = bytearray()  # 未 commit 的 PCM
    leftover = bytearray()  # 不足一帧的尾巴
    thread_id = ""
    tts_voice = _VOICE_WHITELIST_FALLBACK
    stt_language: str | None = None
    auto_commit = True
    silent_ms = 0  # 连续静音累计
    opened = time.time()
    turn: asyncio.Task[Any] | None = None

    async def _cancel_turn() -> None:
        nonlocal turn
        if turn is not None and not turn.done():
            turn.cancel()
            try:
                await turn
            except (asyncio.CancelledError, Exception):
                pass
        turn = None

    async def _run_turn(pcm: bytes) -> None:
        """一次发言:WAV → STT → 引擎 → 分句 TTS 逐段下发。"""
        t0 = time.perf_counter()
        if not pcm:
            return
        try:
            wav = _pcm_to_wav(pcm)
        except Exception as e:  # noqa: BLE001 - 编码失败回错误帧
            await conn.text({"type": "error", "stage": "encode", "message": str(e)})
            return
        try:
            transcript = (await _stt(wav, stt_language)).strip()
        except asyncio.CancelledError:
            raise
        except Exception as e:  # noqa: BLE001 - STT 失败不炸连接
            await conn.text({"type": "error", "stage": "stt", "message": f"{type(e).__name__}: {e}"})
            return
        stt_ms = round((time.perf_counter() - t0) * 1000, 1)
        if not transcript:
            await conn.text(
                {"type": "stt", "text": "", "note": "未检测到语音内容", "sttMs": stt_ms}
            )
            return
        await conn.text({"type": "stt", "text": transcript, "sttMs": stt_ms})

        # 真流式(2026-12-01 第二刀):正文一吐句子就进合成队列,合成与生成并行。
        # 早先的做法是「整段正文到手 → split_speech_segments → 逐段合成」,首段音频
        # 要等整段生成完才排队。回复越长,白等越久。这里换成生产者(拉正文)与
        # 消费者(合成下发)两个协程,队列串行保证段落顺序,二进制帧不会交错。
        queue: asyncio.Queue[tuple[int, str] | None] = asyncio.Queue()
        first_audio: list[float | None] = [None]
        first_reply: list[float | None] = [None]
        emitted: list[int] = [0]

        async def _speak_worker() -> None:
            while True:
                item = await queue.get()
                if item is None:
                    return
                index, segment = item
                try:
                    audio = await _tts(segment, tts_voice)
                except asyncio.CancelledError:
                    raise
                except Exception as e:  # noqa: BLE001 - 某段合成失败:跳过该段,继续后面的
                    await conn.text(
                        {
                            "type": "error",
                            "stage": "tts",
                            "index": index,
                            "message": f"{type(e).__name__}: {e}",
                        }
                    )
                    continue
                # 本地合成对个别句子整段失败、连小块补救也全空时，这里会拿到空字节。
                # 照样发字幕（文本已经生成，用户看得见），但不发二进制帧 ——
                # 空音频帧会让客户端解码报错，而为了让这几个字出声去走一次网络回落，
                # 代价是一次 30 秒级超时（2026-12-03 现场：4 段全回落，探针 75 秒没等到收尾）。
                await conn.text({"type": "segment_start", "index": index, "text": segment})
                if audio:
                    if first_audio[0] is None:
                        first_audio[0] = round((time.perf_counter() - t0) * 1000, 1)
                    await conn.binary(audio)
                await conn.text({"type": "segment_end", "index": index})
                emitted[0] += 1

        worker = asyncio.create_task(_speak_worker())

        async def _late_filler() -> None:
            """首字迟迟不来时补一声"嗯",只为不让用户听见静默。

            判据:阈值到点那一刻**还没有任何正文**才补。已经吐字就什么都不做 ——
            用户已经在听了,再插一声反而打断。失败静默(填充音是锦上添花,不是链路)。
            """
            await asyncio.sleep(_FILLER_DELAY_SECONDS)
            if first_reply[0] is not None:
                return
            await queue.put((-1, _FILLER_TEXT))

        filler = asyncio.create_task(_late_filler())
        buf = ""
        seg_index = 0
        reply_parts: list[str] = []
        error_frame: dict[str, Any] | None = None
        try:
            async for piece in _direct_stream(thread_id, transcript, user_id, role_id):
                if first_reply[0] is None:
                    first_reply[0] = round((time.perf_counter() - t0) * 1000, 1)
                reply_parts.append(piece)
                buf += piece
                ready, buf = _cut_speakable(buf, first=seg_index == 0)
                for segment in ready:
                    await queue.put((seg_index, segment))
                    seg_index += 1
        except asyncio.CancelledError:
            # 用户打断:立刻停合成,不再往队列塞尾巴(塞了就是把不该说的话接着说)。
            filler.cancel()
            worker.cancel()
            try:
                await worker
            except (asyncio.CancelledError, Exception):
                pass
            raise
        except Exception as e:  # noqa: BLE001 - 生成失败回错误帧,但已切出的段照旧播完
            error_frame = {
                "type": "error",
                "stage": "engine",
                "message": f"{type(e).__name__}: {e}",
            }

        # 正常收尾:先掐掉没到点的填充音,再把最后不足一句的尾巴补上。
        filler.cancel()
        tail = buf.strip()
        if tail:
            await queue.put((seg_index, tail))
            seg_index += 1
        await queue.put(None)
        await worker

        reply = "".join(reply_parts).strip()
        reply_ms = first_reply[0] if first_reply[0] is not None else round(
            (time.perf_counter() - t0) * 1000, 1
        )
        if error_frame is None:
            await conn.text({"type": "final", "text": reply, "engineMs": reply_ms})
        else:
            # 有正文就先给文本,再报错误帧;一条都没有才只报错
            if reply:
                await conn.text({"type": "final", "text": reply, "engineMs": reply_ms})
            await conn.text(error_frame)

        total_ms = round((time.perf_counter() - t0) * 1000, 1)
        await conn.text(
            {
                "type": "turn_end",
                "metrics": {
                    "sttMs": stt_ms,
                    "engineMs": reply_ms,
                    "firstAudioMs": first_audio[0],
                    "totalMs": total_ms,
                    "segments": emitted[0],
                    "frames": len(ledger),
                },
            }
        )

    def _audit_frame(pcm_frame: bytes) -> dict[str, Any]:
        """服务端自算指纹 + 单调 seq → 过判据并落账,返回 verdict。"""
        nonlocal seq_next, ledger
        frame = {
            "seq": seq_next,
            "kind": "audio",
            "frame_sha256": hashlib.sha256(pcm_frame).hexdigest(),
        }
        new_ledger, verdict = append_frame(ledger, frame, audit_session, _POLICY)
        if new_ledger is not ledger:  # 只有真落账才推进
            ledger = list(new_ledger)
            seq_next += 1
            audit_session["current_frame_sha256"] = frame["frame_sha256"]
        return verdict

    try:
        await conn.text(
            {
                "type": "ready",
                "sessionId": session_id,
                "policy": policy_payload(),
                "sampleRate": SAMPLE_RATE,
                "frameMs": FRAME_HOP_MS,
                "frameBytes": FRAME_BYTES,
            }
        )
        # 预热本地合成:把 1 秒的模型加载挪出首响窗口,不阻塞会话建立
        warm_task = asyncio.create_task(_warm_engines())  # noqa: F841 - 持有引用,防止任务被 GC 回收

        while True:
            message = await ws.receive()
            if message["type"] == "websocket.disconnect":
                break

            if message.get("bytes") is not None:
                pcm = message["bytes"]
                if not pcm:
                    continue
                # ── 帧审计:不通过就丢弃该帧(不静默放行,回一条 frame 事件说明为什么)
                verdict = _audit_frame(pcm)
                if verdict["verdict"] not in (ACCEPTED, BARGED_IN):
                    await conn.text(
                        {
                            "type": "frame",
                            "seq": verdict.get("seq"),
                            "verdict": verdict["verdict"],
                            "reason": verdict["reason"],
                        }
                    )
                    continue
                # ── 自动断句:有声帧累计清零静音;静音超过段尾基线自动 commit
                level = _rms(pcm)
                if level >= VOICED_RMS_THRESHOLD:
                    silent_ms = 0
                else:
                    silent_ms += FRAME_HOP_MS
                if (
                    auto_commit
                    and buffer
                    and silent_ms >= SEGMENT_TAIL_SILENCE_MS
                    and turn is None
                ):
                    pcm_all = bytes(buffer)
                    buffer.clear()
                    silent_ms = 0
                    if len(pcm_all) <= _MAX_UTTERANCE_BYTES:
                        turn = asyncio.ensure_future(_run_turn(pcm_all))
                    continue

                if turn is not None and not turn.done():
                    # 正在回复时用户又说话:音频照收,等 commit 时打断
                    pass
                buffer.extend(pcm)
                if len(buffer) > _MAX_UTTERANCE_BYTES:
                    del buffer[: len(buffer) - _MAX_UTTERANCE_BYTES]
                continue

            raw = message.get("text")
            if not raw:
                continue
            try:
                payload_obj = json.loads(raw)
            except json.JSONDecodeError:
                await conn.text({"type": "error", "stage": "protocol", "message": "非 JSON 文本帧"})
                continue
            kind = payload_obj.get("type")

            if kind == "start":
                if thread_id:
                    await conn.text({"type": "error", "stage": "start", "message": "会话已开始"})
                    continue
                tts_voice = str(payload_obj.get("ttsVoice") or _VOICE_WHITELIST_FALLBACK)
                stt_language = payload_obj.get("sttLanguage") or None
                auto_commit = bool(payload_obj.get("autoCommit", True))
                wanted = payload_obj.get("threadId")
                try:
                    thread_id = str(wanted) if wanted else await _new_thread(user_id, role_id)
                except Exception as e:  # noqa: BLE001 - 建线程失败直接收尾
                    await conn.text({"type": "error", "stage": "thread", "message": f"{type(e).__name__}: {e}"})
                    break
                await conn.text({"type": "started", "threadId": thread_id})
                continue

            if kind == "commit":
                if turn is not None and not turn.done():
                    await _cancel_turn()
                    await conn.text({"type": "interrupted", "reason": "commit"})
                pcm_all = bytes(buffer)
                buffer.clear()
                silent_ms = 0
                if pcm_all:
                    turn = asyncio.ensure_future(_run_turn(pcm_all))
                continue

            if kind == "interrupt":
                await _cancel_turn()
                buffer.clear()
                silent_ms = 0
                await conn.text({"type": "interrupted", "reason": "interrupt"})
                continue

            if kind == "close":
                audit_session["state"] = STATE_CLOSED
                await _cancel_turn()
                await conn.text({"type": "closed", "sessionId": session_id})
                break

            await conn.text(
                {"type": "error", "stage": "protocol", "message": f"未知文本帧类型: {kind!r}"}
            )
    except WebSocketDisconnect:
        pass
    except Exception as e:  # noqa: BLE001 - 连接级异常不冒泡到 ASGI
        logger.warning("[voice-stream] 连接异常结束: %s", e)
    finally:
        audit_session["state"] = STATE_CLOSED
        await _cancel_turn()
        logger.info(
            "[voice-stream] 会话结束 sid=%s frames=%s ledger=%s 时长=%.1fs",
            session_id,
            seq_next,
            len(ledger),
            time.time() - opened,
        )
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
