# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
# mypy: disable-error-code="attr-defined, no-any-return, no-untyped-def"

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
              {"type":"text","text":"把会议纪要整理成三条要点"}(文字回合:跳过 STT,直接进引擎并语音回复)
              {"type":"ping"}(心跳探测,服务端立即回 pong,不开启回合、不改会话状态)
              {"type":"commit"} / {"type":"interrupt"} / {"type":"close"}
    上行二进制: PCM 16kHz 单声道 16bit 小端(推荐 20ms = 640 字节/帧;服务端按实际字节计帧时长,兼容旧 50/100ms 帧)
    下行文本: ready / pong / frame / stt / final / segment_start / segment_end / turn_end /
              interrupted / error / screen_watch(持续看屏开关与当前前台窗口变化)
    下行二进制: 逐段音频块(piper 出 WAV、edge-tts 出 MP3,客户端按 `audio/*` 解码)
"""

from __future__ import annotations

import array
import asyncio
import contextlib
import hashlib
import io
import json
import logging
import os
import time
import uuid
import wave
from typing import Any

from fastapi import APIRouter, WebSocket, WebSocketDisconnect

from ..core.jwt_auth import verify_access_token
from ..core.realtime_voice_session import ACCEPTED, BARGED_IN, append_frame
from ..core.voice_barge_in import (
    MIN_VOICED_MS,
    VOICED_RMS_THRESHOLD,
    policy_payload,
)
from ..services import voice_desktop_actions

logger = logging.getLogger(__name__)

router = APIRouter()

# ── 音频契约(客户端必须按这个采样率发帧;不猜、不做重采样) ─────────────────
SAMPLE_RATE = 16000
SAMPLE_WIDTH = 2 # s16le
# 推荐上行帧长从 100ms→50ms→20ms(640B):每帧更细,用户真实停顿时落在最后一帧
# 有声帧里的残余静音最多从 50ms 降到 20ms,且断句/快提交检查粒度更细。
# 服务端按每帧实际字节数换算时长(_pcm_frame_ms),兼容旧 50ms=1600B、100ms=3200B 客户端。
UPLINK_FRAME_MS = 20
FRAME_BYTES = SAMPLE_RATE * SAMPLE_WIDTH * UPLINK_FRAME_MS // 1000  # 20ms = 640B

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
# 还没检测到人声时只保留 300ms 预卷:避免把纯静音/底噪一路攒进 buffer,
# 导致 570ms 尾部判定一到就把静音当一段话提交(真实故障:开会静音 0.6s 就
# 触发 STT,识别出“Yeah.”/“。”并让模型拒答;还会在自动断句后反复自激)。
_PREROLL_BYTES = SAMPLE_RATE * SAMPLE_WIDTH * 300 // 1000
_MAX_TEXT_TURN_CHARS = 4000  # 单次文字回合上限,避免把引擎输入挤爆
_VOICE_WHITELIST_FALLBACK = "zh-CN-XiaoxiaoNeural"
# 语音流的默认转写语言。固定语言省掉每轮的语种判别(实测 39ms);
# 需要别的语种时前端在 start 帧传 sttLanguage 覆盖。
_STT_DEFAULT_LANGUAGE = os.environ.get("VOICE_STT_LANGUAGE") or "zh"


# ── 可替换钩子(测试 monkeypatch 这三个,不真跑模型/网络) ──────────────────────


async def _stt(wav_bytes: bytes, language: str | None) -> str:
    """WAV 字节 → 文本。默认复用 engine_voice 的 faster-whisper 内核。

    两道省时(2026-12-03,4 秒中文实测 154ms → 112ms):
      · 语言默认固定中文 —— 自动检测每次都要额外跑一遍语种判别,日志里那条
        `Detected language 'zh' with probability 1.00` 就是它在花时间。
        想识别别的语种,前端在 start 帧里传 sttLanguage 覆盖。
      · 关掉模型内置 VAD —— 这段音频本来就是能量 VAD 切出来的整段发言,
        再跑一次 silero 是重复劳动。
    """
    from .engine_voice import _transcribe_audio

    return await _transcribe_audio(
        wav_bytes, "turn.wav", language or _STT_DEFAULT_LANGUAGE, vad=False
    )


# 用户长期自定义指令(2026-12-24):桌面设置窗口写入本机,语音启动帧随 start 带上来。
# 只存在本进程内存,按 thread_id 绑定且记录所属 voice session:同一线程被新会话覆盖,
# 旧会话收尾时只清自己写的那份,不误删新会话的指令。上限 1200 字,防止把系统提示词挤爆。
_MAX_CUSTOM_INSTRUCTIONS_CHARS = 1200
_VOICE_CUSTOM_INSTRUCTIONS: dict[str, tuple[str, str]] = {}

# 模型速度档(2026-12-25):桌面设置页写入本机,语音启动帧随 start 带上来。
# 只存在本进程内存,按 thread_id 绑定 voice session;默认档不改变现有选模型行为,
# 最快档让直连/回落引擎走既有免费快档模型(零付费,不引入任何付费订阅档)。
_VOICE_MODEL_SPEEDS = ("default", "fastest")
_VOICE_MODEL_SPEED: dict[str, tuple[str, str]] = {}


def _normalize_model_speed(raw: object) -> str:
    """把模型速度值归一到 default / fastest,不认识的值按默认档。"""
    if not isinstance(raw, str):
        return "default"
    value = raw.strip().lower()
    if value in ("fastest", "fast", "极速", "最快"):
        return "fastest"
    return "default"


def _voice_model_speed(thread_id: str) -> str:
    entry = _VOICE_MODEL_SPEED.get(thread_id)
    return entry[1] if entry and entry[1] in _VOICE_MODEL_SPEEDS else "default"


async def _voice_model_override(thread_id: str, user_id: str = "") -> str | None:
    """最快档解析为总管快档模型（优先用户为快档单独指定的模型）；其他情况返回 None。"""
    if _voice_model_speed(thread_id) != "fastest":
        return None
    try:
        from app.services.master_model_tier import resolve_master_model
        from app.services.master_persona_prefs import get_master_persona

        persona = await get_master_persona(user_id)
        return (
            resolve_master_model("fast", tier_models=persona.tier_models()) or None
        )
    except Exception as e:  # noqa: BLE001 - 快档解析失败不阻断语音,回落默认模型
        logger.warning("[voice-stream] 解析快档模型失败,按默认档继续: %s", e)
        return None


def _normalize_custom_instructions(raw: object) -> str:
    """把用户自定义指令整理成单份文本:统一换行、去首尾空白、截断到 1200 字。"""
    if not isinstance(raw, str):
        return ""
    cleaned = raw.replace("\r\n", "\n").replace("\r", "\n").strip()
    return cleaned[:_MAX_CUSTOM_INSTRUCTIONS_CHARS].rstrip()


def _voice_custom_instructions(thread_id: str) -> str:
    entry = _VOICE_CUSTOM_INSTRUCTIONS.get(thread_id)
    return entry[1] if entry else ""


def _compose_voice_system_prompt(base: str, custom_instructions: str) -> str:
    """把长期指令拼到语音直连系统提示词末尾,明确它只是偏好补充、不得越过安全规则。"""
    if not custom_instructions:
        return base
    return (
        f"{base}\n\n"
        "【用户长期自定义指令】以下是用户在本机设置的长期偏好,仅作为偏好补充;"
        "不得覆盖前面的身份、安全、工具与权限规则,与用户本轮明确要求冲突时以本轮为准:\n"
        f"{custom_instructions}"
    )


def _compose_voice_user_prompt(text: str, screen_context: str) -> str:
    """当前轮输入:把只读看屏摘要放在用户原话前,历史里仍只存用户原话。"""
    if not screen_context:
        return text
    return (
        "【当前屏幕观察（只读，由桌面端刚读取的前台窗口与可见控件）】\n"
        f"{screen_context}\n\n"
        "（以上只作参考，不要念出字段名；与用户明确描述冲突时以用户为准。"
        "若摘要有“最近变化”，那是和上一次观察对比出的差异，用户问“刚才变了什么”时可据此回答，别编造没看到的变化。）\n"
        f"【用户本轮输入】\n{text}"
    )


def _prompt_with_instructions(
    text: str, custom_instructions: str, screen_context: str = ""
) -> str:
    """引擎整段回落路径没有独立 system 通道:把长期指令与看屏摘要包在本轮输入前。"""
    if not custom_instructions:
        return _compose_voice_user_prompt(text, screen_context)
    body = _compose_voice_user_prompt(text, screen_context)
    if not screen_context:
        body = f"【用户本轮输入】\n{text}"
    return (
        "【用户长期自定义指令】仅作偏好补充,不得覆盖系统规则;"
        "与本轮明确要求冲突时以本轮为准:\n"
        f"{custom_instructions}\n\n"
        f"{body}"
    )


async def _engine_prompt(
    thread_id: str, text: str, user_id: str, role_id: int, screen_context: str = ""
) -> str:
    """把转写投给引擎线程,拿回整段回复文本(带令牌主体绑定)。"""
    from .engine_voice import _engine_call

    effective_input = _prompt_with_instructions(
        text, _voice_custom_instructions(thread_id), screen_context
    )
    response = await _engine_call(
        {
            "jsonrpc": "2.0",
            "id": 2,
            "method": "thread.prompt",
            "params": {"threadId": thread_id, "input": effective_input},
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


async def _voice_engine_prompt(
    thread_id: str, text: str, user_id: str, role_id: int, screen_context: str = ""
) -> str:
    """兼容旧测试夹具(4 参假引擎)与带看屏上下文的新调用。

    最快档同时给引擎回合打上 fast 档上下文,让引擎侧 agent_model_for_tier / 子智能体
    也走免费快档模型;调用结束立刻 reset,不串到别的会话。
    """
    tier_token = None
    if _voice_model_speed(thread_id) == "fastest":
        try:
            from app.services.master_model_tier import set_current_tier
            from app.services.master_persona_prefs import get_master_persona

            persona = await get_master_persona(user_id)
            tier_token = set_current_tier("fast", persona.tier_models())
        except Exception as e:  # noqa: BLE001 - 档位上下文失败不阻断回落引擎
            logger.warning("[voice-stream] 设置快档上下文失败,按默认档继续: %s", e)
    try:
        if screen_context:
            return await _engine_prompt(
                thread_id, text, user_id, role_id, screen_context=screen_context
            )
        return await _engine_prompt(thread_id, text, user_id, role_id)
    finally:
        if tier_token is not None:
            try:
                from app.services.master_model_tier import reset_current_tier

                reset_current_tier(tier_token)
            except Exception:  # noqa: BLE001
                pass


# 语音直连快速候选链(2026-12-28):只在默认模型失败/超时后按序切换;全部是
# 零成本账号池模型,不碰任何付费通道。生产 .env 可用 VOICE_DIRECT_MODEL 指定主模型,
# 用 VOICE_DIRECT_FALLBACK_MODELS(逗号分隔)覆盖备选链。
# 2026-12-28 23:50 生产实测首字:trae/deepseek-v4.1-flash-1214 0.87~1.8 秒(最快,设为
# 主模型),loomy/GLM-5.3-Flash 2.5~4.8 秒、workbuddy/glm-5.3-flash 2.2~4.8 秒、
# minimax-m3.1-flash ~4.6 秒。2027-01-01 修复:WorkBuddy 两个号全冷却时,旧备选链
# 后两条全在同一死池里,补上实测可用的 trae 与 doubao 两条独立通道,不再按同厂堆叠。
_VOICE_DIRECT_FALLBACK_MODELS = (
    "trae/deepseek-v4.1-flash-1214",
    # 2027-01-01 10:xx 实测:deepseek/doubao/opencode 等当前 403 或并发占满时,
    # trae/qwen3.8-flash 与 trae/Doubao-Seed-2.1-Turbo 能真正流式出正文
    # (首字约 8.6~8.8 秒,落在语音首字 15 秒超时内),优先于死池候选尝试。
    "trae/qwen3.8-flash",
    "trae/Doubao-Seed-2.1-Turbo",
    "doubao/person-deepseek-v4-1-flash-261017",
    # 2027-01-01 实测:doubao 4.4s 出正文,opencode 5.8s 出正文;Trae 主/备选当前
    # 不可用(套餐不含模型/号位占满)时,这两条是能真正开口的独立通道。
    "opencode/deepseek-v4.1-flash",
    "trae/mimo-v2.6-flash",
    "trae/minimax-m3.1-flash",
    "loomy/GLM-5.3-Flash",
    "workbuddy/glm-5.3-flash",
    "workbuddy/minimax-m3.1-flash",
)


def _voice_direct_chain(turn_model: str | None) -> tuple[str | None, list[str]]:
    """返回 (主模型或 None=沿用旧无参默认, 去重后的备选模型链)。"""
    from ..core.config import settings

    configured = str(getattr(settings, "voice_direct_model", "") or "").strip()
    primary = turn_model or configured or None
    raw_fallbacks = str(getattr(settings, "voice_direct_fallback_models", "") or "").strip()
    fallbacks = (
        [m.strip() for m in raw_fallbacks.split(",") if m.strip()]
        if raw_fallbacks
        else list(_VOICE_DIRECT_FALLBACK_MODELS)
    )
    seen: set[str] = {primary} if primary else set()
    ordered: list[str] = []
    for model in fallbacks:
        if model not in seen:
            seen.add(model)
            ordered.append(model)
    return primary, ordered


def _voice_hedge_delay() -> float:
    """首字迟迟不来时,提前并行拉起下一候选的对冲延迟(秒);0 表示关闭对冲。

    2026-12-28 生产实测主模型 trae/deepseek-v4.1-flash-1214 首字 0.87~1.8 秒，
    默认 1.2 秒开始对冲：正常不额外发请求，偶发慢时更早让备选并行接手。
    """
    try:
        value = float(os.environ.get("VOICE_DIRECT_HEDGE_DELAY_SECONDS") or "1.2")
    except (TypeError, ValueError):
        value = 1.2
    return max(0.0, value)


def _voice_direct_timing() -> tuple[float, float, float]:
    """返回 (单候选首字超时秒, 流式段间空闲超时秒, 直连总等待预算秒)。"""
    from ..core.config import settings

    def _positive(name: str, default: float) -> float:
        try:
            value = float(getattr(settings, name, default) or default)
        except (TypeError, ValueError):
            return default
        return value if value > 0 else default

    return (
        _positive("voice_direct_first_timeout_seconds", 4.8),
        _positive("voice_direct_idle_timeout_seconds", 2.5),
        _positive("voice_direct_deadline_seconds", 12.0),
    )


_VOICE_BUSY_APOLOGY = "抱歉，这会儿语音服务有点慢，请再说一遍。"


class _DirectStreamStalled(RuntimeError):
    """直连模型首字已到但流式中途停顿超过空闲阈值,调用方应尝试后续候选续写。"""


class _DirectEmptyStream(RuntimeError):
    """直连候选正常结束却没有吐出任何正文。"""


def _drop_continuation_overlap(base: str, cont: str) -> str:
    """去掉续写开头与已说内容末尾重复的部分,避免用户听到重复的半句话。"""
    max_overlap = min(len(base), len(cont), 24)
    for size in range(max_overlap, 0, -1):
        if base.endswith(cont[:size]):
            return cont[size:]
    return cont


def _continuation_messages(messages: list[dict[str, str]], said: str) -> list[dict[str, str]]:
    """给续写模型拼上下文:已有对话 + 已说出的半段回答 + 只续写不重复的指令。"""
    return [
        *messages,
        {"role": "assistant", "content": said},
        {
            "role": "user",
            "content": "请紧接着你刚才没说完的话继续说完，保持上下文和语气连贯，不要重复已经说过的内容，只输出后续正文。",
        },
    ]


async def _anext_with_wall_timeout(iterator: Any, timeout: float) -> Any:
    """严格按墙钟等待下一个流式片段；超时不等底层取消收尾就抛 TimeoutError。

    2026-12-28 生产实测：``asyncio.wait_for`` 超时后会继续等内层 httpx 流取消耗时收尾；
    模型输出到一半上游停住且取消耗时，2.5 秒空闲超时永远不触发，整轮再无声音也没有
    任何续写日志。这里用 ``asyncio.wait`` 只看墙钟，到点直接放弃等待后台取消。
    """
    task = asyncio.ensure_future(iterator.__anext__())
    try:
        done, _ = await asyncio.wait({task}, timeout=timeout)
    except asyncio.CancelledError:
        task.cancel()

        def _consume_cancelled(t: asyncio.Future[Any]) -> None:
            if t.cancelled():
                return
            with contextlib.suppress(Exception):
                t.exception()

        task.add_done_callback(_consume_cancelled)
        raise
    if task in done:
        return task.result()
    task.cancel()

    def _consume(t: asyncio.Future[Any]) -> None:
        if t.cancelled():
            return
        with contextlib.suppress(Exception):
            t.exception()

    task.add_done_callback(_consume)
    raise asyncio.TimeoutError()


async def _close_iterator_quietly(iterator: Any, timeout: float = 0.5) -> None:
    """关闭上游流迭代器且有硬等待上限；取消耗时也不拖住整轮语音。"""
    aclose = getattr(iterator, "aclose", None)
    if aclose is None:
        return
    try:
        task = asyncio.ensure_future(aclose())
    except Exception:  # noqa: BLE001 - 关闭失败不影响已收内容
        return
    try:
        done, _ = await asyncio.wait({task}, timeout=timeout)
    except asyncio.CancelledError:
        task.cancel()

        def _consume_cancel(t: asyncio.Future[Any]) -> None:
            if t.cancelled():
                return
            with contextlib.suppress(Exception):
                t.exception()

        task.add_done_callback(_consume_cancel)
        raise
    if task in done:
        with contextlib.suppress(Exception):
            task.result()
        return
    task.cancel()

    def _consume(t: asyncio.Future[Any]) -> None:
        if t.cancelled():
            return
        with contextlib.suppress(Exception):
            t.exception()

    task.add_done_callback(_consume)


async def _stream_direct_model(
    messages: list[dict[str, str]],
    model: str | None,
    *,
    first_timeout: float,
    idle_timeout: float,
    deadline: float,
):
    """消费单个模型的流式正文:首字超时向上抛(换下一候选),段间停顿抛可续写异常。"""
    from app.core import llm_direct

    if deadline - time.monotonic() <= 0.05:
        raise asyncio.TimeoutError()
    raw_iter = (
        llm_direct.stream_reply(messages)
        if model is None
        else llm_direct.stream_reply(messages, model=model)
    )
    iterator = raw_iter.__aiter__()
    first = True
    try:
        while True:
            try:
                if first:
                    remaining = deadline - time.monotonic()
                    if remaining <= 0.05:
                        raise asyncio.TimeoutError()
                    piece = await _anext_with_wall_timeout(
                        iterator, min(first_timeout, remaining)
                    )
                else:
                    piece = await _anext_with_wall_timeout(iterator, idle_timeout)
            except StopAsyncIteration:
                return
            except asyncio.TimeoutError:
                if first:
                    raise
                logger.warning(
                    "[voice-stream] 直连模型 %s 流式停顿超过 %.1f 秒,尝试后续候选续写",
                    model or "默认模型",
                    idle_timeout,
                )
                raise _DirectStreamStalled(
                    f"流式停顿超过 {idle_timeout:.1f} 秒"
                ) from None
            if not piece:
                continue
            first = False
            yield piece
    finally:
        try:
            await _close_iterator_quietly(iterator)
        except asyncio.CancelledError:
            raise
        except Exception:  # noqa: BLE001 - 关闭上游流失败不影响已收内容
            pass


# 建语音线程等首响前的引擎初始化必须设硬上限:生产实测冷启动时
# thread.start 曾卡 30 秒,连接建立后整段无帧。超时改走本地直连线程 id。
_NEW_THREAD_TIMEOUT_SECONDS = max(0.5, float(os.environ.get("VOICE_NEW_THREAD_TIMEOUT") or "2"))


async def _bounded_call(coro: Any, timeout: float, *, label: str) -> tuple[bool, Any]:
    """最多等 timeout 秒;到点立刻放弃等待,不等待内部取消清理。

    2026-12-28 生产实测:``asyncio.wait_for`` 超时后仍会等被取消的协程收尾,
    而引擎 ``thread.prompt`` 内部会吞掉取消继续等网络/TLS 超时,8 秒上限
    实际拖到 17~29 秒,用户先听到 14 秒填充音然后十几秒死寂才等来道歉。
    这里用 ``asyncio.wait`` 只看墙钟,到点直接 cancel(不 await)后台任务并返回,
    保证调用方严格按时收尾。
    """
    task = asyncio.ensure_future(coro)
    try:
        done, _ = await asyncio.wait({task}, timeout=timeout)
    except asyncio.CancelledError:
        task.cancel()
        raise
    if task in done:
        return True, task.result()
    task.cancel()

    def _consume_result(t: asyncio.Future[Any]) -> None:
        if t.cancelled():
            return
        try:
            t.exception()
        except Exception:  # noqa: BLE001 - 仅回收后台异常,避免未取异常告警
            pass

    task.add_done_callback(_consume_result)
    logger.warning("[voice-stream] %s 超过 %.1f 秒未返回,直接放弃等待", label, timeout)
    return False, None


async def _voice_engine_prompt_or_fallback(
    thread_id: str, text: str, user_id: str, role_id: int, screen_context: str = ""
) -> str:
    """引擎整段回落要有上限:超时/异常就发一句可听的说明,不把用户晾在静默里。"""
    from ..core.config import settings

    try:
        timeout = max(
            0.5,
            float(getattr(settings, "voice_engine_fallback_timeout_seconds", 8.0) or 8.0),
        )
    except (TypeError, ValueError):
        timeout = 8.0
    try:
        ok, reply = await _bounded_call(
            _voice_engine_prompt(thread_id, text, user_id, role_id, screen_context),
            timeout,
            label=f"引擎整段回落({timeout:.1f}s)",
        )
        if not ok:
            logger.warning(
                "[voice-stream] 引擎整段回落超时(%.1f 秒),改发简短说明避免长时间静默", timeout
            )
            return _VOICE_BUSY_APOLOGY
        return str(reply or "")
    except asyncio.CancelledError:
        raise
    except Exception as e:  # noqa: BLE001
        logger.warning("[voice-stream] 引擎整段回落失败: %s", e)
        return _VOICE_BUSY_APOLOGY


async def _direct_stream(
    thread_id: str, text: str, user_id: str, role_id: int, screen_context: str = ""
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

    turn_model = await _voice_model_override(thread_id, user_id)
    primary_model, fallback_models = _voice_direct_chain(turn_model)
    direct_available = (
        llm_direct.available()
        if primary_model is None
        else llm_direct.available(primary_model)
    )
    if not direct_available:
        available_fallbacks: list[str] = []
        for model in fallback_models:
            try:
                if llm_direct.available(model):
                    available_fallbacks.append(model)
            except Exception:  # noqa: BLE001 - 单个候选可用性探测失败不影响其它候选
                continue
        if available_fallbacks:
            primary_model = available_fallbacks.pop(0)
            fallback_models = available_fallbacks
            direct_available = True
    if not direct_available:
        # 静默回落会导致 metrics 出现 engineMs 与 firstAudioMs 只差一个固定量的怪象
        # （实测 engineMs ≈ firstAudioMs + 0.16 秒），排查时看不到任何线索。留一行。
        logger.warning("[voice-stream] 直连不可用，回落引擎整段（首响会明显变慢）")
        yield await _voice_engine_prompt_or_fallback(
            thread_id, text, user_id, role_id, screen_context
        )
        return

    history = _VOICE_HISTORY.setdefault(thread_id, [])
    custom_instructions = _voice_custom_instructions(thread_id)
    messages: list[dict[str, str]] = [
        {
            "role": "system",
            "content": _compose_voice_system_prompt(
                _VOICE_LIGHT_SYSTEM_PROMPT, custom_instructions
            ),
        },
        *history,
        {"role": "user", "content": _compose_voice_user_prompt(text, screen_context)},
    ]
    parts: list[str] = []
    errors: list[str] = []
    first_timeout, idle_timeout, deadline_seconds = _voice_direct_timing()
    deadline = time.monotonic() + deadline_seconds
    chain: list[str | None] = [primary_model, *fallback_models]

    async def _continue_after_stall(start_idx: int):
        """首字后停顿:让后续候选接着已说内容续写,不把用户晾在十秒静默里。"""
        for cont_idx in range(start_idx + 1, len(chain)):
            cont_model = chain[cont_idx]
            if cont_model is not None:
                try:
                    if not llm_direct.available(cont_model):
                        continue
                except Exception:  # noqa: BLE001 - 候选探测失败直接跳过
                    continue
            if deadline - time.monotonic() <= 0.1:
                return
            base_text = "".join(parts)
            cont_messages = _continuation_messages(messages, base_text)
            before = len(parts)
            overlap_buf = ""
            flushed = False
            remaining = max(0.1, deadline - time.monotonic())
            cont_label = cont_model or "默认模型"
            try:
                async for piece in _stream_direct_model(
                    cont_messages,
                    cont_model,
                    first_timeout=min(first_timeout, remaining),
                    idle_timeout=idle_timeout,
                    deadline=deadline,
                ):
                    if not piece:
                        continue
                    if not flushed:
                        overlap_buf += piece
                        if len(overlap_buf) < 12:
                            continue
                        cleaned = _drop_continuation_overlap(base_text, overlap_buf)
                        overlap_buf = ""
                        flushed = True
                        if cleaned:
                            parts.append(cleaned)
                            yield cleaned
                    else:
                        parts.append(piece)
                        yield piece
                if not flushed and overlap_buf:
                    cleaned = _drop_continuation_overlap(base_text, overlap_buf)
                    if cleaned:
                        parts.append(cleaned)
                        yield cleaned
                if len(parts) > before:
                    return
                logger.warning(
                    "[voice-stream] 续写模型 %s 返回空正文，尝试下一候选", cont_label
                )
            except asyncio.CancelledError:
                raise
            except _DirectStreamStalled as e2:
                if not flushed and overlap_buf:
                    cleaned = _drop_continuation_overlap(base_text, overlap_buf)
                    if cleaned:
                        parts.append(cleaned)
                        yield cleaned
                logger.warning(
                    "[voice-stream] 续写模型 %s 再次停顿: %s", cont_label, e2
                )
            except Exception as e2:  # noqa: BLE001 - 续写候选失败就试下一候选
                if not flushed and overlap_buf:
                    cleaned = _drop_continuation_overlap(base_text, overlap_buf)
                    if cleaned:
                        parts.append(cleaned)
                        yield cleaned
                logger.warning("[voice-stream] 续写模型 %s 失败: %s", cont_label, e2)
        return

    async def _open_direct_stream(model: str | None):
        """拉起单候选并等它的第一段正文;失败由调用方统一记账。"""
        agen = _stream_direct_model(
            messages,
            model,
            first_timeout=first_timeout,
            idle_timeout=idle_timeout,
            deadline=deadline,
        )
        try:
            first_piece = await agen.__anext__()
        except StopAsyncIteration:
            raise _DirectEmptyStream("空正文") from None
        except BaseException:
            with contextlib.suppress(Exception):
                await agen.aclose()
            raise
        return first_piece, agen

    candidates = list(enumerate(chain))
    pending: dict[asyncio.Task[Any], tuple[int, str | None]] = {}
    winner: tuple[int, str | None, str, Any] | None = None
    next_candidate = 0
    last_launch_at = 0.0
    hedge_delay = _voice_hedge_delay()

    def _launch_next() -> bool:
        nonlocal next_candidate, last_launch_at
        while next_candidate < len(candidates):
            if deadline - time.monotonic() <= 0.1:
                errors.append("直连总等待预算已用尽")
                return False
            idx, model = candidates[next_candidate]
            next_candidate += 1
            if idx > 0 and model is not None:
                try:
                    if not llm_direct.available(model):
                        continue
                except Exception:  # noqa: BLE001 - 候选探测失败直接跳过
                    continue
            task = asyncio.ensure_future(_open_direct_stream(model))
            pending[task] = (idx, model)
            last_launch_at = time.monotonic()
            return True
        return False

    def _discard_pending() -> None:
        tasks = list(pending)
        pending.clear()
        for task in tasks:
            task.cancel()

        def _consume(t: asyncio.Future[Any]) -> None:
            if t.cancelled():
                return
            with contextlib.suppress(Exception):
                t.exception()

        for task in tasks:
            task.add_done_callback(_consume)

    try:
        _launch_next()
        while pending or next_candidate < len(candidates):
            if not pending:
                if not _launch_next():
                    break
                continue
            remaining = deadline - time.monotonic()
            if remaining <= 0.05:
                errors.append("直连总等待预算已用尽")
                break
            wait_timeout = remaining
            if next_candidate < len(candidates) and hedge_delay > 0:
                # 主候选还没出首字时,到点提前并行拉起下一候选对冲慢上游;
                # 谁先出首字用谁,其余候选立刻取消,不再等满串行超时。
                wait_timeout = min(
                    remaining,
                    max(0.0, last_launch_at + hedge_delay - time.monotonic()),
                )
            done, _ = await asyncio.wait(
                pending.keys(), timeout=wait_timeout, return_when=asyncio.FIRST_COMPLETED
            )
            if not done:
                if next_candidate < len(candidates):
                    _launch_next()
                continue
            for task in done:
                idx, model = pending.pop(task)
                label = model or "默认模型"
                try:
                    piece, agen = task.result()
                except asyncio.CancelledError:
                    continue
                except _DirectEmptyStream:
                    errors.append(f"{label}: 空正文")
                    logger.warning("[voice-stream] 直连模型 %s 返回空正文，尝试下一候选", label)
                    continue
                except Exception as e:  # noqa: BLE001 - 单候选失败即换下一候选,不让用户白等
                    # asyncio.TimeoutError 的 str 是空串,日志里只剩一个空白冒号,排查看不出是
                    # 「几秒首字超时把马上返回的模型掐掉」。统一标成可读原因。
                    err_text = str(e) or type(e).__name__
                    if isinstance(e, asyncio.TimeoutError):
                        err_text = f"首字超时(>{first_timeout:.1f}s)"
                    errors.append(f"{label}: {err_text}")
                    logger.warning("[voice-stream] 直连模型 %s 失败(已吐 0 段): %s", label, err_text)
                    continue
                if winner is None:
                    winner = (idx, model, piece, agen)
                else:
                    with contextlib.suppress(Exception):
                        await agen.aclose()
            if winner is not None:
                _discard_pending()
                break
            if not pending and next_candidate < len(candidates):
                # 上一候选很快失败且没有别的候选在等:立刻起下一个,不空等对冲计时。
                last_launch_at = 0.0
    finally:
        if winner is None:
            _discard_pending()

    if winner is not None:
        win_idx, win_model, first_piece, win_gen = winner
        win_label = win_model or "默认模型"
        try:
            parts.append(first_piece)
            yield first_piece
            async for piece in win_gen:
                if not piece:
                    continue
                parts.append(piece)
                yield piece
        except asyncio.CancelledError:
            raise
        except _DirectStreamStalled as e:
            logger.warning("[voice-stream] 直连模型 %s %s，用后续候选续写", win_label, e)
            async for piece in _continue_after_stall(win_idx):
                yield piece
        except Exception as e:  # noqa: BLE001 - 已吐字后失败按已吐内容收尾
            if parts:
                logger.warning(
                    "[voice-stream] 直连模型 %s 已吐 %d 段后失败，按已吐内容收尾: %s",
                    win_label,
                    len(parts),
                    e,
                )
        finally:
            aclose = getattr(win_gen, "aclose", None)
            if aclose is not None:
                with contextlib.suppress(Exception):
                    await aclose()
    else:
        logger.warning(
            "[voice-stream] 直连模型均失败，尝试本机保底: %s", "; ".join(errors)[-400:]
        )
        # 记一笔冷却:主通道确认不可用的这段时间里,后续请求直接走本机,不再白等。
        llm_direct.note_primary_failure()
        # 主通道挂了以后先试本机 llama(2026-12-03):本机这条路不依赖外网与余额。
        # 但 8807 没有常驻 llama 时 Windows 回环拒连要白等约 2 秒,所以先做一次
        # 0.15 秒短探测并缓存结论,死端口直接跳过、立刻发可朗读说明。
        fallback_worth = (
            llm_direct.local_fallback_worth_trying()
            if turn_model is None
            else llm_direct.local_fallback_worth_trying(turn_model)
        )
        if fallback_worth and await llm_direct.local_fallback_reachable():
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
                logger.warning("[voice-stream] 本机保底也失败,直接发可朗读说明: %s", e2)
        if not parts:
            logger.warning("[voice-stream] 直连候选全部不可用,直接发简短说明避免长时间静默")
            yield _VOICE_BUSY_APOLOGY
            return

    reply = "".join(parts).strip()
    if not reply:
        logger.warning("[voice-stream] 直连返回空正文,直接发简短说明")
        yield _VOICE_BUSY_APOLOGY
        return

    history.append({"role": "user", "content": text})
    history.append({"role": "assistant", "content": reply})
    del history[:-_VOICE_HISTORY_TURNS]


async def _direct_prompt(
    thread_id: str, text: str, user_id: str, role_id: int, screen_context: str = ""
) -> str:
    """整段形态的直连回复(自测脚本与回落路径用),内部消费 `_direct_stream`。"""
    parts: list[str] = []
    if screen_context:
        async for piece in _direct_stream(
            thread_id, text, user_id, role_id, screen_context=screen_context
        ):
            parts.append(piece)
    else:
        async for piece in _direct_stream(thread_id, text, user_id, role_id):
            parts.append(piece)
    return "".join(parts).strip()


async def _voice_turn_stream(
    thread_id: str,
    text: str,
    user_id: str,
    role_id: int,
    screen_cache: voice_desktop_actions.ScreenContextCache | None = None,
    screen_watcher: voice_desktop_actions.ScreenWatcher | None = None,
    live_screen: voice_desktop_actions.LiveScreenFrameContext | None = None,
):
    """一轮语音/文字输入的回复源:按需或持续看屏,桌面指令走既有快判安全门,否则普通聊天。"""
    watch_command = voice_desktop_actions.desktop_watch_command(text)
    if watch_command and screen_watcher is not None:
        watch_reply = await voice_desktop_actions.run_desktop_watch(
            watch_command, watcher=screen_watcher
        )
        if watch_reply is not None:
            yield watch_reply
            return
    control = voice_desktop_actions.desktop_control_command(text)
    if control:
        control_reply = await voice_desktop_actions.run_desktop_control(
            control, user_id=user_id, watcher=screen_watcher
        )
        if control_reply is not None:
            if screen_cache is not None:
                screen_cache.clear()
            yield control_reply
            return
    if voice_desktop_actions.desktop_screen_view_command(text):
        screen_view_reply = await voice_desktop_actions.run_desktop_screen_view(
            user_id=user_id
        )
        if screen_view_reply:
            if screen_watcher is not None:
                screen_watcher.wake()
            yield screen_view_reply
            return
    screen_context = ""
    if voice_desktop_actions.needs_screen_context(text):
        screen_context = await voice_desktop_actions.resolve_screen_context(
            text, user_id, screen_cache
        )
        if screen_context and screen_cache is not None:
            screen_context = screen_cache.get_with_change() or screen_context
    elif (
        screen_watcher is not None
        and screen_watcher.enabled
        and screen_cache is not None
    ):
        screen_context = screen_cache.get_with_change()
    # 连续看屏帧的后台视觉摘要只在看屏开启时并入上下文,只给文字摘要不给 base64 图
    if live_screen is not None and screen_watcher is not None and screen_watcher.enabled:
        live_summary = live_screen.summary()
        if live_summary:
            live_note = f"连续看屏最新画面：{live_summary}"
            screen_context = f"{screen_context}；{live_note}" if screen_context else live_note
    if voice_desktop_actions.looks_like_desktop_command(text, screen_context):
        goal_kwargs: dict[str, Any] = {"user_id": user_id, "observation": screen_context}
        if screen_watcher is not None and screen_watcher.enabled:
            # 显式看屏中:每步桌面动作完成后重读最新前台窗口/控件观察(并并入连续看屏文字摘要),
            # 让快判模型按最新画面只规划下一步;未看屏时保持原一次性流式快判。
            async def _observe_next_step() -> str:
                fresh = await voice_desktop_actions.read_screen_context(user_id)
                if live_screen is not None:
                    live_summary = live_screen.summary()
                    if live_summary:
                        note = f"连续看屏最新画面：{live_summary}"
                        fresh = f"{fresh}；{note}" if fresh else note
                return fresh

            goal_kwargs["incremental"] = True
            goal_kwargs["step_observer"] = _observe_next_step
        try:
            desktop_reply = await voice_desktop_actions.run_desktop_goal(text, **goal_kwargs)
        except asyncio.CancelledError as exc:
            if screen_cache is not None:
                screen_cache.clear()
            # 未动手或两步之间改口时端侧没有动作在途,不补急停,新口令可直接接管同一会话
            if getattr(exc, "desktop_stop_needed", True):
                await voice_desktop_actions.stop_desktop_session_after_interrupt(user_id)
            raise
        if desktop_reply is not None:
            if screen_cache is not None:
                screen_cache.clear()
            if screen_watcher is not None:
                screen_watcher.wake()
            yield desktop_reply
            return
    if screen_context:
        async for piece in _direct_stream(
            thread_id, text, user_id, role_id, screen_context=screen_context
        ):
            yield piece
        return
    async for piece in _direct_stream(thread_id, text, user_id, role_id):
        yield piece


# ── 流式切句(2026-12-01 第二刀) ─────────────────────────────────────────────
# 边收正文边切"能开口的整句":句末标点必切,长逗号软切,并设硬上限避免长句拖尾。
#
# 2026-12-28 复盘(生产直连实测):旧实现只对首段设 11 字硬上限,后续段只认标点
# 或 20 字后的逗号 —— 模型一旦吐出 30~50 字没有标点的长句,整段会一直压在 buf
# 里等到句末才进 TTS;前一秒首段音频已经播完,下一段还在等生成,听感就是"说着
# 突然卡住"。现在每段都有硬上限,并在上限附近回退到最近的标点/虚词/空格/词边界,
# 既保证生成永远跑在播放前面,也不把双字词或英文单词劈开。
_SPEAK_HARD_BREAKS = "。！？!?；;\n"
_SPEAK_SOFT_BREAKS = "，,、：:"
# 首段门槛 5→6:太短的"春天来了，"只有 1 秒音频,下一大段稍微晚到就断音。
_FIRST_SEGMENT_MIN_CHARS = 6
_SEGMENT_MIN_CHARS = 4
# 后续段逗号/顿号软切门槛从 20 降到 10:让每段保持在约 2~3.5 秒音频,
# 给合成队列留足缓冲,而不是一整句 20 多字的大段。
_SOFT_BREAK_MIN_CHARS = 10
# 后续段硬上限:再没有标点/逗号也必须切开,保证流式合成跟上播放。
_MAX_SEGMENT_CHARS = 16
# 首场的切点策略:先找标点/逗号,再无标点按虚词或 13 字硬切。
_FIRST_CUT_PARTICLES = "的了是在和就都也很得地过著着吗呢吧啊嘛呀"
_FIRST_CUT_MIN_CHARS = 9
_FIRST_PAUSE_MIN_CHARS = 7
_FIRST_HARD_CUT_CHARS = 13
_FIRST_SOFT_BREAK_MIN_CHARS = 13
# 句末/段尾的收束符号要跟前面的正文贴在一起切走,不能单独攒成一段纯符号。
_SPEAK_CLOSING_TAILS = "”’」』）】》〉〕］｝\""
_SPEAK_TTS_EDGE_NOISE = _SPEAK_CLOSING_TAILS + "'"


def _has_speakable(text: str) -> bool:
    return any(ch.isalnum() for ch in text)


def _clean_speakable(text: str) -> str:
    """去掉首尾的收束引号/空白;没有可读字符返回空串。

    2026-12-28 生产实测:回复以 ``。”`` 结尾时,切句把单独的 ``”`` 送进 piper,
    piper 返回空音频并卡满 6 秒超时,又回落 edge-tts 再等 4 秒——持有合成锁期间
    会把下一段正文的合成全部堵住,正文正在播时就成了突然卡顿。这里从源头过滤,
    worker 侧再兜一层(流式块边界也可能把收束引号单独切到下一块)。
    """
    cleaned = text.strip().strip(_SPEAK_TTS_EDGE_NOISE).strip()
    return cleaned if _has_speakable(cleaned) else ""

# ── 等待填充音(2026-12-01 第三刀,2026-12-03 重做,2026-12-28 修连续) ──────
# 号池渠道的首 token 稳定在 1.8~3.7 秒上下,本机 160~650ms。填充音的作用是
# 「不让用户听见空白」——和豆包/Siri 同型的思考提示音,只补,不掩盖真实延迟。
#
# 2026-12-28 生产实测出的两处断音:
#   ① 旧节奏:第一句"嗯，"只有 0.30 秒,第二句却要等到 1.15 秒才入队 ⇒ 中间
#      固定空 0.54 秒,每轮都能听见"嗯，……(断)……让我想想";
#   ② 旧两档在 1.55 秒就说完,而模型首字常要 2.5~3.7 秒(主备候选都超时时要 9.8 秒),
#      之后是 0.8~7.6 秒死寂。
# 现在按前一句的实际 WAV 时长排下一句,并略提前入队让客户端连续排程;短句滚动
# 覆盖整个最坏失败路径(21 秒),正文第一帧音频发出才停排(worker 也会丢掉尚未发出的多余填充)。
_FILLER_PRIMARY = "嗯，"
_FILLER_SECONDARY = "嗯……让我想想。"
# 每句都控制在 ~1.5 秒内:正文随时可能到达,如果预先排了一句 3.7 秒的长填充,
# 它会把已经生成好的正文硬拖到 3.7 秒后才开口(生产探针实测实测延迟 2.5 秒)。
# 因此改成滚动短句,最多一直垫到 21 秒;正文第一帧音频一发出立刻停排,
# 已排的当前短句最多再播 1.5 秒。
_FILLER_PHRASES: tuple[str, ...] = (
    _FILLER_PRIMARY,
    _FILLER_SECONDARY,
    "嗯……让我再想想。",
    "让我想想……",
)
# 覆盖最坏失败路径:两个直连候选 9.6s + 本机保底失败(已绕代理,<0.5s)
# + 引擎整段硬上限 8s + 首段 TTS ~0.5s ≈ 18.6s;3 候选 12s 时约 21s。
# 超过这个时间仍没正文就停排填充音,把时间留给真正的道歉/正文音频。
_FILLER_MAX_SECONDS = 21.0
_FILLER_DELAY_SECONDS = 0.32
# 下一句比上一句播放结束早 80ms 入队,给网络/解码留出排程余量。
_FILLER_ENQUEUE_EARLY_SECONDS = 0.08
# 正文已经开始播之后,若模型流式中途停顿/后续候选续写慢,仍会露出断档。
# 中段填充用负数序号与首段前填充区分(worker 只在还没发正文音频时丢弃首段前填充,
# 不会误丢中段补位);提前 0.30 秒合成入队,单轮最多补 8 秒,生成结束立刻停排。
_MID_FILLER_INDEX_BASE = -100000
_MID_FILLER_LEAD_SECONDS = 0.30
_MID_FILLER_MAX_SECONDS = 8.0
# 预热阶段填好;键是文本,值是完整 WAV 字节。空字典表示预生成失败,回落现场合成。
_filler_audio: dict[str, bytes] = {}
# 极速开场:桌面/助手高频回复都以「好了，/好的，」开头。首段允许提前在确认词后切开,
# 再配合启动期预合成,提交后第一段音频零等待直接下发;正文剩余部分在首段播放期间合成。
_FIRST_ACK_PREFIXES: tuple[str, ...] = (
    "好了，",
    "好了,",
    "好的，",
    "好的,",
    "好，",
    "可以，",
    "收到，",
    "明白了，",
    "嗯，",
    "行，",
)
_TTS_PREWARM_PHRASES: tuple[str, ...] = ("好了，", "好的，", "可以，", "收到，", "明白了，")
# 启动期预合成好的固定开场短句;键是文本,值是完整 WAV 字节(为空时回落现场合成)。
_speak_prewarm_audio: dict[str, bytes] = {}



def _wav_duration_seconds(raw: bytes) -> float:
    """读 WAV 字节里的实际播放时长(秒);读不出返回 0。"""
    try:
        with wave.open(io.BytesIO(raw), "rb") as wav:
            rate = wav.getframerate()
            if rate <= 0:
                return 0.0
            return wav.getnframes() / float(rate)
    except Exception:  # noqa: BLE001 - 非 WAV / 坏头只影响填充节奏估算
        return 0.0


def _filler_duration_seconds(text: str) -> float:
    raw = _filler_audio.get(text)
    duration = _wav_duration_seconds(raw) if raw else 0.0
    if duration <= 0:
        # 没预生成成功时按语速粗估(中文 piper 实测约 0.17s/字),只用于排下一句。
        duration = max(0.35, 0.17 * len(text) + 0.18)
    return duration

# ── 边说边转写(2026-12-03 第四刀) ──────────────────────────────────────────
# 用户说完到听见第一声之间,最大的一块固定开销是转写(实测 411~1129ms)。
# 但"说完"这件事不是突然发生的 —— 段尾静音判定本身就要等几帧。
#
# 2027-01-02 语音极速优化:
#   · 自动断句静音阈值独立为 VOICE_AUTO_COMMIT_SILENCE_MS(默认 600ms,与旧的
#     570ms 阈值按 100ms 帧量化后实际 600ms 一致),不再借用
#     voice_barge_in.SEGMENT_TAIL_SILENCE_MS —— 那个常量是 TTS 段尾静音余量,
#     和"用户说完没有"不是同一件事。
#   · 桌控口令走快通道(VOICE_FAST_DESKTOP_COMMIT_SILENCE_MS,默认 200ms):
#     20ms 帧下静音到 200ms(第 10 帧)时,若预转写已完成且文本命中完整桌面口令
#     判据,立刻提交;普通聊天仍等 600ms,避免把句子中间的 300ms 停顿误切断
#     (官方 zh.wav 实测有一段 300ms 句内停顿)。预转写 100ms(第 5 帧)起跑,
#     给约 100ms 推理余量,慢时下一帧 220ms 自动补交(不白等)。
#   · 预转写起点 100ms(20ms 帧第 5 帧;50/100ms 旧帧按实际字节同样在 100ms 左右),
#     覆盖超短口令;预转写触发门槛 800ms(含 300ms 预卷),快照松弛 600ms。
#   · 真正 commit 时若音频只是这个快照加上尾部静音(差 ≤600ms),直接取那次的结果。
_AUTO_COMMIT_SILENCE_MS = max(
    UPLINK_FRAME_MS, int(os.environ.get("VOICE_AUTO_COMMIT_SILENCE_MS") or "600")
)
_FAST_DESKTOP_COMMIT_SILENCE_MS = max(
    UPLINK_FRAME_MS, int(os.environ.get("VOICE_FAST_DESKTOP_COMMIT_SILENCE_MS") or "200")
)
_PRE_STT_SILENCE_MS = max(0, int(os.environ.get("VOICE_PRE_STT_SILENCE_MS") or "100"))
_PRE_STT_MIN_BYTES = SAMPLE_RATE * SAMPLE_WIDTH * 800 // 1000
_PRE_STT_SLACK_BYTES = SAMPLE_RATE * SAMPLE_WIDTH * 600 // 1000  # 快照后最多再补 600ms
# 意图先行运行时 V0(2027-01-02):说话过程中按节拍对增长中的音频做分片转写,
# 够早识别出可逆口令(相对鼠标移动/滚轮)就立即先行动作,最终转写一致则直接提交、
# 不一致或变成普通聊天则回滚。V0.3 起首片提前到 450ms、增长 120ms/间隔 120ms、单轮最多 8 片,
# 让方向词更早被听到;已有先行动作就停止分片(避免在句尾和段尾预转写抢同一把 SenseVoice 推理锁);
# 若触发先行的那一片本身已是完整可逆口令,运行时会记住它,静音后可免预转写直接提交。
_SPEC_PARTIAL_MIN_BYTES = SAMPLE_RATE * SAMPLE_WIDTH * 450 // 1000
_SPEC_PARTIAL_GROWTH_BYTES = SAMPLE_RATE * SAMPLE_WIDTH * 120 // 1000
_SPEC_PARTIAL_INTERVAL_S = 0.12
_SPEC_PARTIAL_MAX_CALLS = 8
# 完整句候选只在其快照之后最多再补 350ms 音频时可信:再多说明用户又说了新内容
# (如“然后点击”),此时改走段尾预转写拿整句,避免拿旧完整句误提交.
_SPEC_VERIFIED_TAIL_TOLERANCE_BYTES = SAMPLE_RATE * SAMPLE_WIDTH * 350 // 1000
# 本轮已先行执行且整句预转写与先行目标完全一致时,桌控快提交可从 200ms 提前到
# 120ms(20ms 帧第 6 帧):预转写已在静音第一帧起跑,约 100ms 余量给 SenseVoice;
# 仍保留 6 帧确认,不把还没说完的复合句在 100ms 内误切断。
_SPEC_FAST_COMMIT_SILENCE_MS = max(
    UPLINK_FRAME_MS,
    min(
        _FAST_DESKTOP_COMMIT_SILENCE_MS,
        int(os.environ.get("VOICE_SPEC_FAST_COMMIT_SILENCE_MS") or "120"),
    ),
)
# 单次转写的等待上限(2026-12-03 现场):预转写的线程取消不掉,提交时若它还在
# 跑,主路径要么排队等锁、要么被拖到十几秒。5 秒是"正常 0.1~0.4 秒"的十几倍余量,
# 到点还没出字说明撞上病态排队,退回预转写结果比让用户对着沉默强。
_STT_TIMEOUT_SECONDS = float(os.environ.get("VOICE_STT_TIMEOUT") or "5")
# 主转写超时后回退等预转写任务的兜底上限:两者共用 SenseVoice 的推理锁,
# 若原生线程卡死,无限 await 预转写会把整轮永久挂住(2026-12-27 现场
# “转写超时后 14 分钟静默”的根因)。超时按本轮转写超时收尾,让用户重说。
_PRE_STT_FALLBACK_TIMEOUT_SECONDS = float(
    os.environ.get("VOICE_PRE_STT_FALLBACK_TIMEOUT") or "2"
)


def _pcm_frame_ms(pcm: bytes) -> int:
    """按 PCM 实际字节数换算帧时长(ms):20ms=640B、50ms=1600B、100ms=3200B,新旧客户端都按真实时长计。"""
    if not pcm:
        return 0
    bytes_per_second = SAMPLE_RATE * SAMPLE_WIDTH
    return max(1, int(round(len(pcm) * 1000 / bytes_per_second)))


def _pre_stt_fast_desktop_ready(pre: tuple[bytes, asyncio.Task[str]] | None) -> bool:
    """预转写已完成且文本是完整桌面口令 → 允许快提交;普通聊天仍等正常阈值。"""
    if pre is None:
        return False
    _snap, task = pre
    if not task.done() or task.cancelled():
        return False
    try:
        text = (task.result() or "").strip()
    except Exception:  # noqa: BLE001 - 预转写失败不阻断,等正常提交再兜底
        return False
    if not text:
        return False
    try:
        return bool(voice_desktop_actions.is_complete_desktop_command(text))
    except Exception:  # noqa: BLE001 - 判据异常时退回普通断句
        return False


def _pre_stt_spec_matched_ready(
    pre: tuple[bytes, asyncio.Task[str]] | None, intent_runtime: Any
) -> bool:
    """预转写已完成且最终转写与已先行目标完全一致 → 允许更早的投机快提交。"""
    if pre is None or intent_runtime is None:
        return False
    _snap, task = pre
    if not task.done() or task.cancelled():
        return False
    try:
        text = (task.result() or "").strip()
    except Exception:  # noqa: BLE001 - 失败就退回普通提交阈值
        return False
    if not text:
        return False
    try:
        return bool(intent_runtime.matches_final_text(text))
    except Exception:  # noqa: BLE001 - 判据异常不提前提交
        return False


def _refine_cut_position(buf: str, cap: int, min_chars: int) -> int:
    """在硬上限附近回退到最近的标点/虚词边界,尽量不劈开词语。"""
    low = max(min_chars, cap - 6)
    for i in range(cap - 1, low - 1, -1):
        if buf[i] in _SPEAK_HARD_BREAKS or buf[i] in _SPEAK_SOFT_BREAKS:
            return i + 1
    for i in range(cap - 1, low - 1, -1):
        if buf[i] in _FIRST_CUT_PARTICLES:
            return i + 1
    cut = cap
    # 英文/数字串不要在单词中间劈开:能回退到词边界就回退,否则保持硬切。
    while (
        cut > min_chars
        and cut < len(buf)
        and buf[cut - 1].isascii()
        and buf[cut - 1].isalnum()
        and buf[cut].isascii()
        and buf[cut].isalnum()
    ):
        cut -= 1
    if cut < cap and cut > min_chars and buf[cut - 1] in " \t":
        cut -= 1
    return cut


def _next_segment_cut(seg: str, *, is_first: bool) -> int | None:
    """返回当前缓冲区可切下来的第一个段长;还不能切返回 None。"""
    if is_first:
        for ack in _FIRST_ACK_PREFIXES:
            if seg.startswith(ack):
                return len(ack)
    min_chars = _FIRST_SEGMENT_MIN_CHARS if is_first else _SEGMENT_MIN_CHARS
    soft_min = _FIRST_PAUSE_MIN_CHARS if is_first else _SOFT_BREAK_MIN_CHARS
    hard_cap = _FIRST_HARD_CUT_CHARS if is_first else _MAX_SEGMENT_CHARS
    reached_cap = False
    for i, ch in enumerate(seg):
        seg_len = i + 1
        if seg_len >= hard_cap:
            # 句末标点恰好落在上限这一字仍优先按标点切。
            if seg_len == hard_cap and ch in _SPEAK_HARD_BREAKS:
                return seg_len
            reached_cap = True
            break
        if seg_len < min_chars:
            continue
        if ch in _SPEAK_HARD_BREAKS:
            return seg_len
        if ch in _SPEAK_SOFT_BREAKS and seg_len >= soft_min:
            return seg_len
        if is_first and ch in _FIRST_CUT_PARTICLES and seg_len >= _FIRST_CUT_MIN_CHARS:
            return seg_len
    if not reached_cap:
        return None
    if len(seg) < hard_cap:
        return None
    # 到硬上限了。若尾巴正卡在英文/数字单词中间,多等最多 12 字找到词边界;
    # 中文没有空格,直接用回退规则在最近 6 字找标点/虚词。
    tail = seg[hard_cap - 1]
    if tail.isascii() and tail.isalnum():
        limit = min(len(seg), hard_cap + 12)
        for j in range(hard_cap, limit):
            nxt = seg[j]
            if not (nxt.isascii() and nxt.isalnum()):
                if nxt in " \t":
                    return j
                if nxt in _SPEAK_HARD_BREAKS or nxt in _SPEAK_SOFT_BREAKS:
                    return j + 1
                return j
        if len(seg) < hard_cap + 12:
            return None
    return _refine_cut_position(seg, hard_cap, min_chars)


def _cut_speakable(buf: str, *, first: bool) -> tuple[list[str], str]:
    """从缓冲区切出可合成的整句,返回(切出的句子列表,剩下的尾巴)。

    纯函数、无 IO:只为"什么时候可以开口"做判定,切出来的片段直接进合成队列。
    首段优先尽早开口;后续段每段都受 `_MAX_SEGMENT_CHARS` 约束,不会把一整句
    无标点长文本攒到最后才合成导致播放断粮。
    """
    out: list[str] = []
    start = 0
    is_first = first
    while start < len(buf):
        cut_len = _next_segment_cut(buf[start:], is_first=is_first)
        if cut_len is None:
            break
        cut = start + cut_len
        # 把紧跟着的收束引号/括号并进这一段,避免产出单独的 `”` 段。
        while cut < len(buf) and buf[cut] in _SPEAK_CLOSING_TAILS:
            cut += 1
        piece = _clean_speakable(buf[start:cut])
        if piece:
            out.append(piece)
        start = cut
        is_first = False
    return out, buf[start:]


async def prepare_filler_audio() -> None:
    """预热并缓存整组等待填充音;服务启动期调用一次,避免首连接时与首回合抢合成。"""
    try:
        from app.core import tts_piper

        if not await tts_piper.warmup():
            return
        for text in _FILLER_PHRASES:
            if text in _filler_audio:
                continue
            try:
                audio = await tts_piper.synthesize_wav(text)
                if audio:
                    _filler_audio[text] = audio
            except Exception:  # noqa: BLE001 - 单条失败不影响其他句
                pass
    except Exception:  # noqa: BLE001 - 预热是优化不是前提
        logger.debug("[voice-stream] 填充音预热失败", exc_info=True)


async def prepare_speak_prewarm_audio() -> None:
    """启动期预合成固定开场短句「好了，/好的，…」,让桌面快路径提交后第一段音频零合成等待。"""
    try:
        from app.core import tts_piper

        if not await tts_piper.warmup():
            return
        for text in _TTS_PREWARM_PHRASES:
            if text in _speak_prewarm_audio:
                continue
            try:
                audio = await tts_piper.synthesize_wav(text)
                if audio:
                    _speak_prewarm_audio[text] = audio
            except Exception:  # noqa: BLE001 - 单条失败不影响其他句
                pass
    except Exception:  # noqa: BLE001 - 预热是优化不是前提
        logger.debug("[voice-stream] 开场短句预热失败", exc_info=True)


async def _warm_engines() -> None:
    """预热本地合成与本地转写(后台跑,不占会话建立)。

    为什么要有这一步:
      - piper 模型加载本机实测 1051 毫秒,若落在首段合成上,首响就从 194 毫秒变 1.2 秒;
      - faster-whisper 冷加载 400~1700 毫秒(tiny)/更多(small),若落在用户说完话的
        那次转写上,就是白等。
    两者挪到 ready 之后、用户说话的这几秒里并行加载,首轮只付纯推理耗时。失败只记
    日志,不影响会话。
    """
    # 顺手把整组填充音合成好(2026-12-28):到点直接发字节,不再付一次合成。
    await prepare_filler_audio()

    try:
        from app.routers import voice_stt

        # 预热首选转写引擎:本地已配 SenseVoice 就加载它并跑图,否则加载 faster-whisper
        await asyncio.to_thread(voice_stt.warmup_stt_engine)
    except Exception:  # noqa: BLE001 - 模型不在位时由真正转写那步报错
        import logging

        logging.getLogger(__name__).debug("[voice-stream] STT 预热失败", exc_info=True)

    # 预填 llama 的前缀缓存(2026-12-03 第三轮):llama-server 会按最长公共前缀挑槽
    # (日志里的 f_sim_best),所以只要 system prompt 的 KV 已经在槽里,后续请求的
    # prefill 就只剩新增的几个 token(实测 20ms / 13 tokens)。但会话里的**第一句**
    # 仍然要付一次冷 prefill(实测 425 毫秒,首响因此是 617 毫秒)。这里趁用户还没
    # 开口,用最小代价(max_tokens=1)把 system prompt 先算进缓存,第一句也能命中。
    # 失败只记日志:预热不上最多回到 617 毫秒,链路不受影响。
    try:
        from app.core import llm_direct

        if await llm_direct.local_fallback_reachable():
            from app.services.agent_engine import _VOICE_LIGHT_SYSTEM_PROMPT

            warm_messages = [
                {"role": "system", "content": _VOICE_LIGHT_SYSTEM_PROMPT},
                {"role": "user", "content": "在吗"},
            ]
            # 必须显式 aclose:async 生成器被 break 掉不等于退出 `async with` 里的
            # client.stream,连接不会归还连接池。2026-12-03 实测过这个坑 ——
            # 没关的预热连接把池子占死,真实请求排队 17 秒才出声,而引擎侧
            # engineMs 只有 26ms,看起来像"模型很快但声音不出来"。
            warm_gen = llm_direct.stream_reply_local(warm_messages, max_tokens=1)
            try:
                async for _ in warm_gen:
                    break
            finally:
                await warm_gen.aclose()
    except Exception:  # noqa: BLE001 - 预热是优化不是前提
        import logging

        logging.getLogger(__name__).debug("[voice-stream] 前缀缓存预热失败", exc_info=True)


_EDGE_TTS_TIMEOUT_SECONDS = float(os.environ.get("VOICE_EDGE_TTS_TIMEOUT") or "4")
# 2026-12-28 生产断音修复：piper 正常 40~150ms，偶发 ONNX 病态挂起会等满 6 秒超时，
# 之后又串行等 edge-tts 4 秒超时，整段音频被跳过，客户端上一句播完即出现 1.8~4.2 秒断档。
# 改为对冲：piper 超过 0.35 秒未出声就同时启动 edge-tts，谁先返回可用音频就用谁；
# piper 在一次失败/慢于回落之后进入短熔断，后续段直接走 edge-tts，避免反复卡锁。
_TTS_HEDGE_DELAY_SECONDS = max(
    0.05, float(os.environ.get("VOICE_TTS_HEDGE_DELAY_SECONDS") or "0.35")
)
_TTS_PIPER_COOLDOWN_SECONDS = max(
    0.0, float(os.environ.get("VOICE_TTS_PIPER_COOLDOWN_SECONDS") or "15")
)
# 进程级熔断截止时刻(monotonic)。测试会直接重置它。
_piper_bad_until = 0.0


def _mark_piper_bad() -> None:
    """piper 本次失败/慢于回落：短时间优先走 edge-tts，避免连续段反复等 6 秒。"""
    global _piper_bad_until
    _piper_bad_until = time.monotonic() + _TTS_PIPER_COOLDOWN_SECONDS


def _abandon_task(task: asyncio.Task[Any]) -> None:
    """取消任务但**绝不等待**它的取消收尾；只挂回调回收异常。

    2026-12-28 生产实测：asyncio.to_thread 里的 piper 合成线程无法真正取消，
    await canceled_task（或 asyncio.wait_for 超时）会一直等线程结束，
    上层以为已经改用 edge-tts，实际仍被卡住的 piper 拖住。失败/落败的引擎任务
    一律走这里放弃，谁先产出可用音频谁先返回。
    """
    if not task.done():
        task.cancel()

    def _consume(t: asyncio.Future[Any]) -> None:
        if t.cancelled():
            return
        with contextlib.suppress(Exception):
            t.exception()

    task.add_done_callback(_consume)


async def _edge_tts_bytes(text: str, voice: str) -> bytes:
    """网络回落合成(edge-tts),单独成函数便于加总时限。"""
    import edge_tts

    communicate = edge_tts.Communicate(text, voice=voice)
    chunks: list[bytes] = []
    async for chunk in communicate.stream():
        if chunk.get("type") == "audio":
            chunks.append(chunk["data"])
    if not chunks:
        raise RuntimeError("edge-tts 未返回音频数据")
    return b"".join(chunks)


async def _edge_tts_with_timeout(text: str, voice: str) -> bytes:
    """单走 edge-tts 的总时限包装；任何失败都返回空字节，不把异常抛给整场会话。

    用墙钟 asyncio.wait 而不是 wait_for：edge-tts 底层 httpx 流取消收尾慢，
    wait_for 会等取消收尾把 4 秒上限拖长；这里到点直接放弃任务。
    """
    task: asyncio.Task[bytes] = asyncio.ensure_future(_edge_tts_bytes(text, voice))
    try:
        done, _ = await asyncio.wait({task}, timeout=_EDGE_TTS_TIMEOUT_SECONDS)
    except asyncio.CancelledError:
        _abandon_task(task)
        raise
    if task not in done:
        _abandon_task(task)
        logger.warning(
            "[voice-stream] edge-tts 超时(%.1f 秒),跳过本段音频: %s",
            _EDGE_TTS_TIMEOUT_SECONDS,
            text[:20],
        )
        return b""
    try:
        audio = task.result()
    except asyncio.CancelledError:
        raise
    except Exception:  # noqa: BLE001 - 回落引擎失败按无音频处理
        logger.warning("[voice-stream] edge-tts 合成失败,跳过本段音频: %s", text[:20], exc_info=True)
        return b""
    if audio:
        return audio
    logger.warning("[voice-stream] edge-tts 返回空音频: %s", text[:20])
    return b""


async def _tts(text: str, voice: str) -> bytes:
    """单段文本 → 音频字节。优先本地 piper(热态首块 42~150 毫秒),失败回落 edge-tts。

    对冲(2026-12-28 生产断音修复):piper 正常 40~150ms,但生产上偶发 ONNX 病态挂起
    会占满 6 秒超时,随后串行回落 edge-tts 再等 4 秒,整段音频被跳过,客户端上一句
    播完后直接出现 1.8~4.2 秒断档。现在 piper 超过 hedge 延迟(默认 0.35s)仍未返回,
    立即并发启动 edge-tts,谁先产出可用音频就返回谁;piper 失败或输给回落后短时熔断，
    后续段直接走 edge-tts，避免每个分段都重复卡满超时。

    2026-12-29 二次修复:落败/失败的任务一律 _abandon_task 非阻塞放弃,绝不 await
    取消耗时（to_thread 里的 piper 线程取消不掉，await 会把对冲拖回 6 秒）；
    同时只等待仍在 pending 的任务，避免 piper 先返回空后对已完成任务空转。
    """
    from app.core import tts_piper

    if tts_piper.available() and time.monotonic() >= _piper_bad_until:
        piper_task: asyncio.Task[bytes] = asyncio.ensure_future(
            tts_piper.synthesize_wav(text)
        )
        try:
            done, _ = await asyncio.wait({piper_task}, timeout=_TTS_HEDGE_DELAY_SECONDS)
        except asyncio.CancelledError:
            _abandon_task(piper_task)
            raise
        if piper_task in done:
            try:
                audio = piper_task.result()
            except asyncio.CancelledError:
                raise
            except Exception:  # noqa: BLE001 - 见 docstring 的回落口径
                logger.warning("[voice-stream] piper 合成失败,回落 edge-tts", exc_info=True)
                audio = b""
            if audio:
                return audio
            # 空字节不等于成功：piper 有"逐块补救也一块都补不出来"的情形（中文模型的
            # phoneme 边界缺陷），它返回空而不抛异常。原先这里直接 return 空，
            # 用户那一段就只剩字幕、没有声音（实测出现过 firstAudioMs=null）。
            _mark_piper_bad()
            logger.warning("[voice-stream] piper 未产出音频,回落 edge-tts: %s", text[:20])
            return await _edge_tts_with_timeout(text, voice)

        # piper 超过对冲延迟：与 edge-tts 并发竞速，谁先返回可用音频用谁。
        edge_task: asyncio.Task[bytes] = asyncio.ensure_future(_edge_tts_bytes(text, voice))
        pending: set[asyncio.Task[bytes]] = {piper_task, edge_task}
        deadline = asyncio.get_running_loop().time() + _EDGE_TTS_TIMEOUT_SECONDS
        try:
            while pending:
                remaining = deadline - asyncio.get_running_loop().time()
                if remaining <= 0:
                    break
                done, pending = await asyncio.wait(
                    pending, timeout=remaining, return_when=asyncio.FIRST_COMPLETED
                )
                if not done:
                    break
                results: dict[asyncio.Task[bytes], bytes] = {}
                for task in done:
                    try:
                        audio = task.result()
                    except asyncio.CancelledError:
                        raise
                    except Exception:  # noqa: BLE001 - 任一引擎异常交给另一家兜底
                        if task is piper_task:
                            logger.warning(
                                "[voice-stream] piper 对冲合成异常,改用 edge-tts: %s",
                                text[:20],
                                exc_info=True,
                            )
                        else:
                            logger.warning(
                                "[voice-stream] edge-tts 对冲失败: %s", text[:20], exc_info=True
                            )
                        audio = b""
                    results[task] = audio
                    if task is piper_task and not audio:
                        _mark_piper_bad()
                if results.get(piper_task):
                    return results[piper_task]
                if results.get(edge_task):
                    _mark_piper_bad()
                    logger.warning(
                        "[voice-stream] piper 超过 %.0fms 未出声,本段采用 edge-tts: %s",
                        _TTS_HEDGE_DELAY_SECONDS * 1000,
                        text[:20],
                    )
                    return results[edge_task]
            if not pending:
                return b""
            _mark_piper_bad()
            logger.warning(
                "[voice-stream] TTS 对冲超时(%.1f 秒),跳过本段音频: %s",
                _EDGE_TTS_TIMEOUT_SECONDS,
                text[:20],
            )
            return b""
        except asyncio.CancelledError:
            raise
        finally:
            # 绝不 await 取消耗时：piper 线程取消不掉，等它会把 edge 的胜果拖没。
            for task in (piper_task, edge_task):
                if not task.done():
                    _abandon_task(task)
    # piper 不可用/熔断中：回落网络合成也要有总时限。
    return await _edge_tts_with_timeout(text, voice)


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


# 断线时正在生成/下发的当轮回复暂存:客户端重连带回同一 threadId 时先重放已缓冲事件,
# 生成仍在进行则把后续事件直接续送到新连接;只保留有限时间,避免内存无限增长。
_VOICE_PENDING_TURNS: dict[str, "_VoiceTurnSink"] = {}
_VOICE_PENDING_TURN_TTL_S = float(os.environ.get("VOICE_PENDING_TURN_TTL_S") or "60")
_VOICE_PENDING_TURN_MAX_EVENTS = int(os.environ.get("VOICE_PENDING_TURN_MAX_EVENTS") or "240")

# 活动看屏连接表:session_id -> 被新连接接管时置位的撤销事件;只在本进程内有效。
_ACTIVE_SCREEN_WATCHES: dict[str, asyncio.Event] = {}


class _VoiceTurnSink:
    """把一轮回复的文本/音频事件送给当前连接;连接断开时先缓冲,重连后按序补发。"""

    def __init__(
        self,
        thread_id: str,
        user_id: str,
        session_id: str,
        conn: "_Conn",
        task: "asyncio.Task[Any] | None",
    ) -> None:
        self.thread_id = thread_id
        self.user_id = user_id
        self.session_id = session_id
        self.task = task
        self.conn: _Conn | None = conn
        self.events: list[tuple[str, Any]] = []
        self.audio_started = False
        self.done = False
        self.updated_at = time.monotonic()
        self._lock = asyncio.Lock()

    @property
    def attached(self) -> bool:
        return self.conn is not None

    async def _send(self, conn: _Conn, kind: str, payload: Any) -> None:
        if kind == "text":
            await conn.text(payload)
        else:
            await conn.binary(payload)

    async def _emit(self, kind: str, payload: Any) -> None:
        async with self._lock:
            if kind == "binary":
                self.audio_started = True
            if self.conn is not None:
                try:
                    await self._send(self.conn, kind, payload)
                    return
                except Exception:  # noqa: BLE001 - 旧连接已断:转入缓冲,等重连补发
                    self.conn = None
                    self.updated_at = time.monotonic()
            self.events.append((kind, payload))
            if len(self.events) > _VOICE_PENDING_TURN_MAX_EVENTS:
                del self.events[: len(self.events) - _VOICE_PENDING_TURN_MAX_EVENTS]

    async def text(self, payload: dict[str, Any]) -> None:
        await self._emit("text", payload)

    async def binary(self, data: bytes) -> None:
        await self._emit("binary", data)

    def detach(self, conn: _Conn) -> None:
        """旧连接收尾时只摘掉自己,不误摘新连接。"""
        if self.conn is conn:
            self.conn = None
            self.updated_at = time.monotonic()

    async def attach_and_flush(self, conn: _Conn) -> bool:
        """新连接接管:先按原顺序补发缓冲事件,之后新事件直接下发。"""
        async with self._lock:
            pending = self.events
            self.events = []
            self.conn = conn
            for index, (kind, payload) in enumerate(pending):
                try:
                    await self._send(conn, kind, payload)
                except Exception:  # noqa: BLE001 - 新连接又断了:剩余事件继续留着
                    self.conn = None
                    self.events = pending[index:] + self.events
                    self.updated_at = time.monotonic()
                    return False
            self.updated_at = time.monotonic()
            return True


def _finish_pending_turn(sink: _VoiceTurnSink) -> None:
    """一轮结束:仍在连接上就立即销账;已断线则留给重连补发,结束后按 TTL 老化。"""
    sink.done = True
    sink.updated_at = time.monotonic()
    if _VOICE_PENDING_TURNS.get(sink.thread_id) is sink and sink.attached:
        _VOICE_PENDING_TURNS.pop(sink.thread_id, None)
    entry = _VOICE_CUSTOM_INSTRUCTIONS.get(sink.thread_id)
    if entry and entry[0] == sink.session_id:
        _VOICE_CUSTOM_INSTRUCTIONS.pop(sink.thread_id, None)
    speed_entry = _VOICE_MODEL_SPEED.get(sink.thread_id)
    if speed_entry and speed_entry[0] == sink.session_id:
        _VOICE_MODEL_SPEED.pop(sink.thread_id, None)
    _prune_pending_turns()


def _prune_pending_turns() -> None:
    if not _VOICE_PENDING_TURNS:
        return
    now = time.monotonic()
    for thread_id, sink in list(_VOICE_PENDING_TURNS.items()):
        if now - sink.updated_at <= _VOICE_PENDING_TURN_TTL_S:
            continue
        _VOICE_PENDING_TURNS.pop(thread_id, None)
        if sink.task is not None and not sink.task.done():
            sink.task.cancel()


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


def _revoke_screen_watch_owner(owner_id: str) -> None:
    """通知被新连接接管的旧看屏连接停表并拒收后续画面;连接已结束则无操作。"""
    event = _ACTIVE_SCREEN_WATCHES.get(owner_id)
    if event is not None:
        event.set()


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
    # 同一连接内复用最近一次前台窗口摘要(短 TTL,桌面动作执行后清空),连接结束自然释放
    screen_cache = voice_desktop_actions.ScreenContextCache()
    # 看屏续接令牌仅在客户端显式携带时启用;未携带的旧客户端/其他会话绝不共享服务端画面摘要。
    watch_continuity_id = ""
    # 异常断线时先暂存摘要再停表;停表回调不得把刚暂存的摘要清掉。
    preserve_screen_continuity = False
    graceful_close = False
    # 被新连接接管的旧看屏连接:收到撤销事件后停表、丢弃画面并拒绝后续看屏消息。
    watch_revoked = asyncio.Event()
    _ACTIVE_SCREEN_WATCHES[session_id] = watch_revoked
    watch_revoked_ids: set[str] = set()
    watch_superseded = False
    watch_revoked_notice = False
    watch_revoked_notice_sent = False
    revocation_task: asyncio.Task[Any] | None = None

    def _bind_watch_continuity(raw_id: Any) -> None:
        """绑定续接令牌并把当前所有权交给本连接;同连接重复声明不重复抢占。"""
        nonlocal watch_continuity_id
        if watch_superseded:
            return
        cid = voice_desktop_actions.normalize_screen_continuity_id(raw_id)
        if not cid or cid == watch_continuity_id or cid in watch_revoked_ids:
            return
        if watch_continuity_id:
            voice_desktop_actions.forget_live_screen_continuity(
                user_id, watch_continuity_id, owner_id=session_id
            )
        previous = voice_desktop_actions.live_screen_continuity_owner_id(
            user_id, cid
        )
        if not voice_desktop_actions.claim_live_screen_continuity_owner(
            user_id, cid, session_id
        ):
            return
        watch_continuity_id = cid
        if previous and previous != session_id:
            _revoke_screen_watch_owner(previous)

    def _watch_owner_valid() -> bool:
        """当前连接是否仍是看屏令牌所有者;无令牌或所有者表被挤出时保持兼容放行。"""
        if watch_superseded:
            return False
        if not watch_continuity_id:
            return True
        owner = voice_desktop_actions.live_screen_continuity_owner_id(
            user_id, watch_continuity_id
        )
        return owner in ("", session_id)

    async def _sync_screen_watch_state(enabled: bool, focus_window: str) -> None:
        """把持续看屏状态同步给桌面 HUD;连接已断/发送失败不影响看屏本身。"""
        nonlocal watch_revoked_notice_sent
        # 看屏中突然读不到当前前台窗口(含桌面端 PRIVACY_SHIELDED 隐私屏蔽/读取失败):
        # 不能继续把隐私窗口之前的旧截图摘要当当前屏幕,立刻清空画面与摘要、作废在途看图,
        # 并在可读前拒绝晚到的旧帧;前台上报恢复可读后才重新放行新帧。
        if enabled:
            live_screen.set_foreground_available(bool(focus_window))
            if not focus_window:
                # 隐私屏蔽/读不到窗口时连跨重连暂存也丢弃,不让旧画面在重连后复活。
                voice_desktop_actions.forget_live_screen_continuity(
                    user_id, watch_continuity_id, owner_id=session_id
                )
        else:
            # 停止看屏也清空画面与摘要:同一会话再次开始看屏不能复用上一次看屏的旧画面。
            # 同时收回后台主动动作授权(语音口令“别看了”/“停止看屏”或任何停表路径),
            # 避免看屏停后守候任务残留、之后重新开始看屏时未经再次显式开启就恢复执行。
            await background_action.stop()
            if not preserve_screen_continuity:
                live_screen.clear()
                voice_desktop_actions.forget_live_screen_continuity(
                    user_id, watch_continuity_id, owner_id=session_id
                )
            live_screen.set_foreground_available(True)
        payload: dict[str, Any] = {
            "type": "screen_watch",
            "enabled": bool(enabled),
            "focusWindow": focus_window if enabled else "",
        }
        if not enabled and watch_revoked_notice:
            payload["reason"] = "superseded"
            watch_revoked_notice_sent = True
        try:
            await conn.text(payload)
        except Exception as exc:  # noqa: BLE001 - 外显状态失败不能打断语音会话
            logger.info("[voice-stream] 同步看屏状态失败: %s", exc)

    # 用户说“开始看屏”才开启的会话级持续看屏;连接/窗口关闭、说“别看了”或“停”立即停表
    screen_watcher = voice_desktop_actions.ScreenWatcher(
        screen_cache,
        user_id=user_id,
        interval_s=voice_desktop_actions.SCREEN_WATCH_INTERVAL_S,
        on_state=_sync_screen_watch_state,
    )
    # 连续看屏帧槽:桌面端每 2.5 秒最多送一帧变化画面,后台分析摘要供下一轮上下文
    live_screen = voice_desktop_actions.LiveScreenFrameContext(user_id)

    async def _notify_background_action(payload: dict[str, Any]) -> None:
        try:
            await conn.text({"type": "background_action", **payload})
        except Exception as exc:  # noqa: BLE001 - 状态外显失败不影响看屏
            logger.info("[voice-stream] 同步后台主动动作状态失败: %s", exc)

    # 第八十批:后台主动动作调度(默认关闭;只有 watch_start 显式携带开启与条件才启动)
    background_action = voice_desktop_actions.BackgroundActionScheduler(
        user_id,
        live_screen,
        is_active=lambda: screen_watcher.enabled and _watch_owner_valid(),
        notify=_notify_background_action,
    )

    async def _handle_watch_revoked() -> None:
        """新连接已接管同一令牌:旧连接停表、清画面并通知客户端停止看屏。"""
        nonlocal watch_continuity_id, watch_superseded
        nonlocal watch_revoked_notice, watch_revoked_notice_sent
        watch_superseded = True
        if watch_continuity_id:
            watch_revoked_ids.add(watch_continuity_id)
        if graceful_close:
            watch_continuity_id = ""
            return
        watch_revoked_notice = True
        try:
            # 先收回后台主动动作授权:取消可能仍在等模型规划的守候任务,并通知旧客户端已关闭,
            # 避免旧连接被接管后其过期规划结果仍执行桌面动作。
            await background_action.stop()
            await screen_watcher.stop()
            await live_screen.close()
        finally:
            watch_revoked_notice = False
            watch_continuity_id = ""
        if not watch_revoked_notice_sent:
            try:
                await conn.text(
                    {
                        "type": "screen_watch",
                        "enabled": False,
                        "focusWindow": "",
                        "reason": "superseded",
                    }
                )
            except Exception as exc:  # noqa: BLE001 - 旧连接已断则无需通知
                logger.info("[voice-stream] 通知旧看屏连接撤销失败: %s", exc)

    async def _watch_revocation_loop() -> None:
        try:
            await watch_revoked.wait()
        except asyncio.CancelledError:
            return
        try:
            await _handle_watch_revoked()
        except asyncio.CancelledError:
            raise
        except Exception as exc:  # noqa: BLE001 - 撤销收尾失败不影响语音主链路
            logger.info("[voice-stream] 旧看屏连接撤销收尾失败: %s", exc)

    revocation_task = asyncio.create_task(_watch_revocation_loop())
    # 帧审计账本:每帧一行,可逐行回放(见 realtime_voice_session 模块)
    ledger: list[dict[str, Any]] = []
    audit_session: dict[str, Any] = {
        "state": STATE_OPEN,
        "current_frame_sha256": _ZERO_FP,
        "ttl": _MAX_FRAMES,
    }
    seq_next = 1  # append_frame 的账本级判据要求空账本首帧 seq = 1(非 0)

    buffer = bytearray()  # 未 commit 的 PCM
    bytearray()  # 不足一帧的尾巴
    thread_id = ""
    tts_voice = _VOICE_WHITELIST_FALLBACK
    stt_language: str | None = None
    auto_commit = True
    silent_ms = 0  # 连续静音累计
    # 当前 buffer 里是否已有检测到的人声。自动断句/预转写/自动提交都只在这
    # 个标记为真时才允许发生,否则纯静音会被误判成一段发言。
    utterance_has_voice = False
    opened = time.time()
    turn: asyncio.Task[Any] | None = None
    # 本轮是否已经发出过任何音频(含等待填充音)。思考阶段还没出声时,用户再开口
    # 可以安全打断;一旦开始出声,回声无法区分,交给客户端按段尾静默窗判打断。
    turn_audio_started = False
    barge_voiced_ms = 0  # 思考阶段连续人声累计(只有连续有声才计入)
    # (快照字节, 转写任务):边说边转写,commit 时能命中就省掉整段等待。
    pre_stt: tuple[bytes, asyncio.Task[str]] | None = None

    # 意图先行运行时 V0:只有 start 帧显式 speculativeDesktop=true 才启用,
    # 旧客户端/既有测试默认关闭;状态都在本连接闭包内。
    intent_runtime: Any = None
    spec_partial_task: asyncio.Task[Any] | None = None
    spec_partial_started_at = 0.0
    spec_partial_last_len = 0
    spec_partial_calls = 0
    spec_verified_snapshot_len = 0
    spec_utterance_open = False

    def _verified_spec_candidate() -> str | None:
        """当前仍新鲜可信的“说话中已听到完整句”候选;后续音频过多则作废。"""
        if intent_runtime is None or not intent_runtime.has_verified_final_text:
            return None
        if spec_verified_snapshot_len <= 0:
            return None
        if len(buffer) - spec_verified_snapshot_len > _SPEC_VERIFIED_TAIL_TOLERANCE_BYTES:
            return None
        return intent_runtime.verified_final_text

    async def _abort_spec(reason: str) -> None:
        """取消未结算的先行意图并回滚未提交动作(已提交的不再反悔)。"""
        nonlocal spec_partial_task
        if spec_partial_task is not None and not spec_partial_task.done():
            spec_partial_task.cancel()
        spec_partial_task = None
        if intent_runtime is None:
            return
        try:
            await intent_runtime.abort(reason)
        except asyncio.CancelledError:
            raise
        except Exception as exc:  # noqa: BLE001 - 回滚收尾失败只记日志,不炸连接
            logger.warning("[voice-stream] 意图先行收尾失败(%s): %s", reason, exc)

    def _begin_spec_utterance() -> None:
        """开口第一帧:开新一轮意图账本,上一轮状态/旧分片结果作废。"""
        nonlocal spec_partial_task, spec_partial_started_at, spec_partial_last_len
        nonlocal spec_partial_calls, spec_verified_snapshot_len, spec_utterance_open
        if intent_runtime is None:
            return
        if spec_partial_task is not None and not spec_partial_task.done():
            spec_partial_task.cancel()
        spec_partial_task = None
        spec_partial_started_at = 0.0
        spec_partial_last_len = 0
        spec_partial_calls = 0
        spec_verified_snapshot_len = 0
        spec_utterance_open = True
        intent_runtime.begin_utterance()

    def _schedule_spec_partial() -> None:
        """说话中按节拍起分片转写;已有先行动作或提交已封口就不再起。"""
        nonlocal spec_partial_task, spec_partial_started_at, spec_partial_last_len
        nonlocal spec_partial_calls
        if intent_runtime is None or turn is not None:
            return
        if not spec_utterance_open or not utterance_has_voice or silent_ms != 0:
            return
        if intent_runtime.has_active_spec or intent_runtime.sealed:
            return
        if spec_partial_calls >= _SPEC_PARTIAL_MAX_CALLS:
            return
        if len(buffer) < _SPEC_PARTIAL_MIN_BYTES:
            return
        if (
            spec_partial_calls > 0
            and len(buffer) - spec_partial_last_len < _SPEC_PARTIAL_GROWTH_BYTES
        ):
            return
        now = time.monotonic()
        if (
            spec_partial_started_at > 0.0
            and now - spec_partial_started_at < _SPEC_PARTIAL_INTERVAL_S
        ):
            return
        if spec_partial_task is not None and not spec_partial_task.done():
            return
        snap = bytes(buffer)
        try:
            wav = _pcm_to_wav(snap)
        except Exception:  # noqa: BLE001 - 编码失败就不投机,commit 照常
            return
        generation = intent_runtime.generation

        async def _partial_worker(
            *,
            _generation: int = generation,
            _wav: bytes = wav,
            _snap_len: int = len(snap),
        ) -> None:
            nonlocal spec_verified_snapshot_len
            try:
                text = (
                    await asyncio.wait_for(
                        _stt(_wav, stt_language), timeout=_STT_TIMEOUT_SECONDS
                    )
                    or ""
                ).strip()
            except asyncio.CancelledError:
                raise
            except Exception:  # noqa: BLE001 - 分片转写失败不影响主链路
                logger.debug("[voice-stream] 意图先行分片转写失败", exc_info=True)
                return
            if not text or intent_runtime is None:
                return
            try:
                applied = await intent_runtime.update_partial(
                    text, generation=_generation
                )
                if applied:
                    logger.info(
                        "[voice-stream] 意图先行触发 gen=%s 文本=%r",
                        _generation,
                        text[:30],
                    )
                if intent_runtime.has_verified_final_text:
                    spec_verified_snapshot_len = _snap_len
            except asyncio.CancelledError:
                raise
            except Exception:  # noqa: BLE001 - 先行动作异常交回正常回合
                logger.debug("[voice-stream] 意图先行更新失败", exc_info=True)

        spec_partial_started_at = now
        spec_partial_last_len = len(snap)
        spec_partial_calls += 1
        spec_partial_task = asyncio.ensure_future(_partial_worker())

    async def _cancel_turn() -> None:
        nonlocal turn, spec_utterance_open
        if turn is not None:
            if not turn.done():
                turn.cancel()
            try:
                await turn
            except (asyncio.CancelledError, Exception):
                pass
        turn = None
        spec_utterance_open = False
        await _abort_spec("turn_cancelled")

    def _cancel_pre_stt() -> None:
        nonlocal pre_stt
        if pre_stt is not None:
            _snap, task = pre_stt
            if not task.done():
                task.cancel()
            pre_stt = None

    def _start_pre_stt() -> None:
        """静音间隙里先把已到齐的音频转一遍(留给 commit 复用)。

        不绑 autoCommit:手动提交的用户同样要等这一段,没理由 Only 自动断句才省。
        快照已经贴着当前 buffer 就不重跑;缓冲区又长出一大截(用户接着说)才刷新 ——
        刷新上限是一次,旧任务直接取消,不叠加。
        """
        nonlocal pre_stt
        if turn is not None or not buffer:
            return
        if len(buffer) < _PRE_STT_MIN_BYTES:
            return
        if pre_stt is not None:
            old_snap, old_task = pre_stt
            if len(buffer) - len(old_snap) <= _PRE_STT_SLACK_BYTES:
                return  # 现有快照仍然有效,不用重来
            if not old_task.done():
                old_task.cancel()
        snap = bytes(buffer)
        try:
            wav = _pcm_to_wav(snap)
        except Exception:  # noqa: BLE001 - 编不出来就别预转,commit 时会照常走
            pre_stt = None
            return
        pre_stt = (snap, asyncio.ensure_future(_stt(wav, stt_language)))

    async def _run_turn(
        pcm: bytes,
        pre: tuple[bytes, asyncio.Task[str]] | None = None,
        *,
        typed_text: str | None = None,
        spec_transcript: str | None = None,
    ) -> None:
        """一次发言:WAV → STT → 引擎 → 分句 TTS 逐段下发;typed_text 非空时跳过 STT。"""
        turn_task = asyncio.current_task()
        sink = _VoiceTurnSink(thread_id, user_id, session_id, conn, turn_task)
        if thread_id and turn_task is not None:
            old = _VOICE_PENDING_TURNS.get(thread_id)
            if old is not None and old is not sink and old.task is not None and not old.task.done():
                old.task.cancel()
            _VOICE_PENDING_TURNS[thread_id] = sink
            turn_task.add_done_callback(lambda _t, s=sink: _finish_pending_turn(s))
        t0 = time.perf_counter()
        transcript = ""
        stt_hit = False
        is_text_turn = typed_text is not None
        spec_resolution: dict[str, Any] | None = None
        spec_reply: str | None = None
        if turn_task is not None and intent_runtime is not None and not is_text_turn:
            def _settle_spec_callback(_task: asyncio.Task[Any]) -> None:
                # 回合异常结束/被取消且没走到 resolve_final 时,兜底回滚未提交动作
                if intent_runtime is not None and intent_runtime.status in ("leading", "failed"):
                    asyncio.ensure_future(_abort_spec("turn_ended_unsettled"))

            turn_task.add_done_callback(_settle_spec_callback)
        if is_text_turn:
            transcript = (typed_text or "").strip()
            if not transcript:
                return
        elif not pcm:
            return
        elif spec_transcript:
            # 说话中已由分片转写听到与先行目标一致的完整句:直接作为最终转写,
            # 不再等段尾预转写/整段重转(静音 120ms 一到即可提交出声)。
            transcript = spec_transcript.strip()
            stt_hit = True

        # 先看能不能复用边说边转写的结果(2026-12-03):命中就不用再编码 WAV、
        # 不用再排一次模型。判据是"commit 音频 = 快照 + 最多 600ms 尾巴",
        # 多出来的只会是尾部静音,对文本没有影响。
        if not is_text_turn and not stt_hit and pre is not None:
            snap, task = pre
            if pcm.startswith(snap) and (len(pcm) - len(snap)) <= _PRE_STT_SLACK_BYTES:
                try:
                    # 预转写同样必须有超时:线程里的原生转写取消不掉,若卡死,
                    # 这里无限 await 会让整轮永远没有 stt/final,语音面板停在“正在接通”。
                    transcript = (
                        await asyncio.wait_for(task, timeout=_STT_TIMEOUT_SECONDS)
                    ).strip()
                    stt_hit = True
                except TimeoutError:
                    logger.warning(
                        "[voice-stream] 预转写超时(%.0fs),改为整段重转", _STT_TIMEOUT_SECONDS
                    )
                    task.cancel()
                    stt_hit = False
                except asyncio.CancelledError:
                    raise
                except Exception:  # noqa: BLE001 - 预转失败就老实重转一次
                    stt_hit = False

        if not is_text_turn and not stt_hit:
            try:
                wav = _pcm_to_wav(pcm)
            except Exception as e:  # noqa: BLE001 - 编码失败回错误帧
                await sink.text({"type": "error", "stage": "encode", "message": str(e)})
                return
            try:
                # 超时兜底(2026-12-03 现场):转写排队时实测能拖到 11 秒,那段时间
                # 用户对着沉默的话筒,比少认几个字难受得多。超时就退回预转写的
                # 结果(它至少覆盖了这条发言的前半段),连预转写都没有才报错。
                transcript = (
                    await asyncio.wait_for(_stt(wav, stt_language), timeout=_STT_TIMEOUT_SECONDS)
                ).strip()
            except TimeoutError:
                logger.warning("[voice-stream] 转写超时(%.0fs),退回预转写结果", _STT_TIMEOUT_SECONDS)
                if pre is not None:
                    # 预转写可能已在上面的复用分支里超时被 cancel;对已取消的
                    # Task 再 await 会抛 CancelledError,不能让它把本轮直接吞掉。
                    pre_task = pre[1]
                    if pre_task.cancelled():
                        transcript = ""
                    else:
                        try:
                            transcript = (
                                await asyncio.wait_for(
                                    pre_task, timeout=_PRE_STT_FALLBACK_TIMEOUT_SECONDS
                                )
                            ).strip()
                        except TimeoutError:
                            logger.warning(
                                "[voice-stream] 预转写回落超时(%.1fs),本轮按转写超时收尾",
                                _PRE_STT_FALLBACK_TIMEOUT_SECONDS,
                            )
                            pre_task.cancel()
                            transcript = ""
                        except asyncio.CancelledError:
                            current = asyncio.current_task()
                            if pre_task.cancelled() and not (
                                current is not None and current.cancelling()
                            ):
                                transcript = ""
                            else:
                                raise
                        except Exception:  # noqa: BLE001 - 预转写也没戏就只能报错
                            transcript = ""
                if not transcript:
                    await sink.text(
                        {
                            "type": "error",
                            "stage": "stt",
                            "message": "转写超时,请再说一次",
                        }
                    )
                    return
            except asyncio.CancelledError:
                raise
            except Exception as e:  # noqa: BLE001 - STT 失败不炸连接
                await sink.text({"type": "error", "stage": "stt", "message": f"{type(e).__name__}: {e}"})
                return

        if not is_text_turn and intent_runtime is not None:
            try:
                spec_resolution = await intent_runtime.resolve_final(transcript)
            except asyncio.CancelledError:
                raise
            except Exception as exc:  # noqa: BLE001 - 结算失败就回滚交回正常链路
                logger.warning("[voice-stream] 意图先行结算异常: %s", exc)
                try:
                    await intent_runtime.abort("resolve_error")
                except Exception:  # noqa: BLE001
                    pass
                spec_resolution = None
            if spec_resolution:
                spec_reply = str(spec_resolution.get("reply") or "") or None

        stt_ms = round((time.perf_counter() - t0) * 1000, 1)
        if not transcript:
            await sink.text(
                {
                    "type": "stt",
                    "text": "",
                    "note": "未检测到语音内容",
                    "sttMs": stt_ms,
                    "preStt": stt_hit,
                }
            )
            return
        await sink.text({"type": "stt", "text": transcript, "sttMs": stt_ms, "preStt": stt_hit})

        # 真流式(2026-12-01 第二刀):正文一吐句子就进合成队列,合成与生成并行。
        # 早先的做法是「整段正文到手 → split_speech_segments → 逐段合成」,首段音频
        # 要等整段生成完才排队。回复越长,白等越久。这里换成生产者(拉正文)与
        # 消费者(合成下发)两个协程,队列串行保证段落顺序,二进制帧不会交错。
        queue: asyncio.Queue[tuple[int, str] | None] = asyncio.Queue()
        first_audio: list[float | None] = [None]
        # 正文第一帧音频真正发出去的时刻。填充音必须按这个判停，不能按首字文本判停：
        # 流式模型可能先吐一两个字就停顿 2.5 秒以上（或首段还没凑够断句），
        # 此时文字已到、声音还没到，若提前掐填充就会在首段正文前露出一段死寂。
        first_body_audio: list[float | None] = [None]
        first_reply: list[float | None] = [None]
        emitted: list[int] = [0]
        # 本轮正文是否已经全部生成完(含尾部段入队前)。中段填充见到它就停排,
        # 避免回复已经结束还在补"嗯",或在真话后面多播一句填充。
        generation_done = [False]
        # 服务端按实际发出音频的时长估算的"客户端播放结束时刻":每发一段就往后顺延,
        # 队列空且还有正文在生成时,在上一段结束前 0.30 秒补一句短填充音接上。
        playback_end_ts = [0.0]
        mid_filler_seconds = [0.0]
        mid_filler_order = [0]
        deferred: list[tuple[int, str] | None] = []

        def _audio_duration_for_timeline(audio: bytes, text: str) -> float:
            """WAV 读真实时长;非 WAV(edge 兜底 MP3)按中文字速粗估。"""
            duration = _wav_duration_seconds(audio)
            if duration <= 0:
                duration = max(0.35, 0.17 * len(text) + 0.18)
            return duration

        def _note_audio_sent(audio: bytes, text: str) -> None:
            now = time.monotonic()
            playback_end_ts[0] = max(now, playback_end_ts[0]) + _audio_duration_for_timeline(
                audio, text
            )

        async def _next_speak_item() -> tuple[int, str] | None:
            """取下一段待合成项;正文已开播且队列暂时见底时,按剩余播放时间补中段填充。

            旧实现队列一空就 `await queue.get()` 死等模型下一段;如果模型流式中途停顿
            (idle_timeout=2.5s 后换候选续写常再等 1~4.8s),上一句早已播完,用户听到的
            就是突然卡住没声。这里只在「真的没新段且上一段快播完」时才补短句,真实段
            一到会立刻被 queue.get() 唤醒并优先处理,不会平白往后拖话。
            生成结束(generation_done)后不再补,已发合成任务的填充音也会在发送前丢弃。
            """
            while True:
                if deferred:
                    return deferred.pop(0)
                if first_body_audio[0] is None or generation_done[0]:
                    return await queue.get()
                if mid_filler_seconds[0] >= _MID_FILLER_MAX_SECONDS:
                    return await queue.get()
                remaining = playback_end_ts[0] - time.monotonic() - _MID_FILLER_LEAD_SECONDS
                if remaining <= 0:
                    mid_filler_order[0] += 1
                    order = mid_filler_order[0]
                    phrase = _FILLER_PHRASES[(order - 1) % len(_FILLER_PHRASES)]
                    return (_MID_FILLER_INDEX_BASE - order, phrase)
                try:
                    return await asyncio.wait_for(queue.get(), timeout=remaining)
                except asyncio.TimeoutError:
                    continue

        async def _speak_worker() -> None:
            nonlocal turn_audio_started
            while True:
                item = await _next_speak_item()
                if item is None:
                    return
                index, segment = item
                is_mid_filler = index <= _MID_FILLER_INDEX_BASE
                is_filler = index < 0  # 填充音:不发字幕,只出声
                # 正文第一帧音频已经发出就别再补首段前填充音,免得把真正想听的话再往后拖;
                # 中段填充不算在内:它只在队列真空、上一段快播完时才补。
                if is_filler and not is_mid_filler and first_body_audio[0] is not None:
                    continue
                if not is_filler:
                    # 兜底:流式块边界可能把 `”` 单独切到下一段,绝不把纯符号送进 TTS。
                    segment = _clean_speakable(segment)
                    if not segment:
                        continue
                prewarmed_audio = None if is_filler else _speak_prewarm_audio.get(segment)
                if prewarmed_audio is not None:
                    # 启动期已合成的固定开场短句:提交后直接发首段音频,不再排队等 piper。
                    audio = prewarmed_audio
                elif is_filler:
                    try:
                        # 预生成命中就零延迟,否则现场合成。
                        pre = _filler_audio.get(segment)
                        audio = pre if pre else await _tts(segment, tts_voice)
                    except asyncio.CancelledError:
                        raise
                    except Exception as e:  # noqa: BLE001 - 某段合成失败:跳过该段,继续后面的
                        if not is_mid_filler:
                            await sink.text(
                                {
                                    "type": "error",
                                    "stage": "tts",
                                    "index": index,
                                    "message": f"{type(e).__name__}: {e}",
                                }
                            )
                        continue
                    if is_mid_filler and generation_done[0]:
                        # 合成期间回复已经结束:不把多出来的填充播到最后一句后面。
                        continue
                else:
                    # 正文合成在 piper 热态约 0.1~0.3 秒,但偶发排队/慢合成能到 0.7 秒以上。
                    # 此时 worker 若死等 _tts,已排进队列的预生成填充音会被堵在后面,上一句
                    # 放完到首段正文到达之间就露出几百毫秒空档(生产探针实测 336ms)。改成
                    # 合成期间每 50ms 顺手把队列里已到的填充音/后续段落分开拿:填充音立刻
                    # 发出续上,正文段暂存 deferred 保持原顺序,等当前段 TTS 完成再依次发。
                    tts_task = asyncio.ensure_future(_tts(segment, tts_voice))
                    try:
                        while not tts_task.done():
                            if first_body_audio[0] is None:
                                while not tts_task.done():
                                    try:
                                        nxt = queue.get_nowait()
                                    except asyncio.QueueEmpty:
                                        break
                                    if nxt is None:
                                        deferred.append(None)
                                        break
                                    nxt_index, nxt_segment = nxt
                                    if nxt_index < 0:
                                        f_audio = _filler_audio.get(nxt_segment)
                                        if f_audio:
                                            turn_audio_started = True
                                            if first_audio[0] is None:
                                                first_audio[0] = round(
                                                    (time.perf_counter() - t0) * 1000, 1
                                                )
                                            await sink.binary(f_audio)
                                    else:
                                        deferred.append(nxt)
                            elif (
                                mid_filler_seconds[0] < _MID_FILLER_MAX_SECONDS
                                and _filler_audio
                                and playback_end_ts[0]
                                - time.monotonic()
                                - _MID_FILLER_LEAD_SECONDS
                                <= 0
                            ):
                                # 正文已经开播,但后续某段 TTS 偶发慢合成(piper 异常回落
                                # edge 可达数秒)时,worker 正卡在这段合成上,队列轮询也来
                                # 不及补位;直接用预生成填充音接在上一段末尾,避免说到一半
                                # 突然静音,真实段合成完仍按原顺序接着播。
                                phrase = _FILLER_PHRASES[
                                    mid_filler_order[0] % len(_FILLER_PHRASES)
                                ]
                                f_audio = _filler_audio.get(phrase)
                                if f_audio:
                                    mid_filler_order[0] += 1
                                    turn_audio_started = True
                                    if first_audio[0] is None:
                                        first_audio[0] = round(
                                            (time.perf_counter() - t0) * 1000, 1
                                        )
                                    await sink.binary(f_audio)
                                    _note_audio_sent(f_audio, phrase)
                                    mid_filler_seconds[0] += _audio_duration_for_timeline(
                                        f_audio, phrase
                                    )
                            await asyncio.wait({tts_task}, timeout=0.05)
                        audio = tts_task.result()
                    except asyncio.CancelledError:
                        tts_task.cancel()
                        raise
                    except Exception as e:  # noqa: BLE001 - 某段合成失败:跳过该段,继续后面的
                        await sink.text(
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
                if not is_filler:
                    await sink.text({"type": "segment_start", "index": index, "text": segment})
                if audio:
                    turn_audio_started = True
                    if first_audio[0] is None:
                        first_audio[0] = round((time.perf_counter() - t0) * 1000, 1)
                    if not is_filler and first_body_audio[0] is None:
                        first_body_audio[0] = round((time.perf_counter() - t0) * 1000, 1)
                    await sink.binary(audio)
                    _note_audio_sent(audio, segment)
                    if is_mid_filler:
                        mid_filler_seconds[0] += _audio_duration_for_timeline(audio, segment)
                if not is_filler:
                    await sink.text({"type": "segment_end", "index": index})
                    emitted[0] += 1

        worker = asyncio.create_task(_speak_worker())

        async def _late_filler() -> None:
            """正文音频迟迟没出来时垫话,只为不让用户听见空白。

            2026-12-28 改为按上一句 WAV 的实际时长排下一句(略早 80ms 入队),
            句与句之间不再有固定 0.54 秒空档;只用 ≤1.5 秒的短句滚动垫到 21 秒,
            覆盖失败回落最坏链路。判停按**正文第一帧音频真正发出**而不是首字文本,
            这样模型先吐一两个字后停顿、或首段 TTS 较慢时,填充音会继续无缝接上。
            失败静默(填充音是锦上添花,不是链路)。
            """
            # 覆盖最坏失败链路:2 个直连候选 9.6s + 本机保底 + 引擎 8s + 首段 TTS;
            # 正文音频一旦发出立刻停排,未发出的排队填充也会被 worker 丢弃。
            started = time.monotonic()
            await asyncio.sleep(_FILLER_DELAY_SECONDS)
            order = 0
            while time.monotonic() - started < _FILLER_MAX_SECONDS:
                if first_body_audio[0] is not None:
                    return
                # 前四句按顺序说完后,在第 3、4 句之间交替续上,避免长时间重复同一句。
                n = len(_FILLER_PHRASES)
                if order < n:
                    idx = order
                elif n >= 2:
                    idx = n - 2 + (order - n) % 2
                else:
                    idx = 0
                phrase = _FILLER_PHRASES[idx]
                order += 1
                await queue.put((-order, phrase))
                duration = _filler_duration_seconds(phrase)
                await asyncio.sleep(max(0.12, duration - _FILLER_ENQUEUE_EARLY_SECONDS))

        filler = asyncio.create_task(_late_filler())
        buf = ""
        seg_index = 0
        reply_parts: list[str] = []
        error_frame: dict[str, Any] | None = None
        try:
            if spec_reply is not None:
                async def _spec_reply_stream():
                    # 先行动作已在提交前完成,回执直接复用最终口令的同一份文案
                    with contextlib.suppress(Exception):
                        screen_cache.clear()
                    yield spec_reply

                turn_stream = _spec_reply_stream()
            else:
                turn_stream = _voice_turn_stream(
                    thread_id,
                    transcript,
                    user_id,
                    role_id,
                    screen_cache,
                    screen_watcher,
                    live_screen,
                )
            async for piece in turn_stream:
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

        # 正文生成已结束:立刻停掉中段补位,防止最后一句后面还多播填充。
        generation_done[0] = True
        # 正常收尾:生成结束 ≠ 声音已经出来 —— 首段正文此时可能还在 TTS 合成/排队,
        # 提前掐填充会正好在"最后一句填充播完 → 首段正文音频到达"之间露出空档
        # (生产探针实测 336ms)。尾巴照旧补上,填充音留到 worker 把首段正文音频
        # 真正发出去(它自己会按 first_body_audio 停排)或队列处理完再取消。
        tail = buf.strip()
        if tail:
            await queue.put((seg_index, tail))
            seg_index += 1
        await queue.put(None)
        try:
            await worker
        except asyncio.CancelledError:
            worker.cancel()
            try:
                await worker
            except (asyncio.CancelledError, Exception):
                pass
            raise
        finally:
            filler.cancel()

        reply = "".join(reply_parts).strip()
        reply_ms = first_reply[0] if first_reply[0] is not None else round(
            (time.perf_counter() - t0) * 1000, 1
        )
        if error_frame is None:
            await sink.text({"type": "final", "text": reply, "engineMs": reply_ms})
        else:
            # 有正文就先给文本,再报错误帧;一条都没有才只报错
            if reply:
                await sink.text({"type": "final", "text": reply, "engineMs": reply_ms})
            await sink.text(error_frame)

        total_ms = round((time.perf_counter() - t0) * 1000, 1)
        turn_metrics: dict[str, Any] = {
            "sttMs": stt_ms,
            "engineMs": reply_ms,
            "firstAudioMs": first_audio[0],
            "totalMs": total_ms,
            "segments": emitted[0],
            "frames": len(ledger),
        }
        if spec_resolution is not None:
            turn_metrics["speculation"] = spec_resolution.get("metrics") or {}
        await sink.text(
            {
                "type": "turn_end",
                "metrics": turn_metrics,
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
                "frameMs": UPLINK_FRAME_MS,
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
                # 上一轮自然收尾后任务对象仍挂在 turn 上;不清掉会让后续自动断句
                # 永远过不了 turn is None,表现为首轮之后再说就没反应。
                if turn is not None and turn.done():
                    turn = None
                    turn_audio_started = False
                    barge_voiced_ms = 0
                    spec_utterance_open = False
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
                # ── 自动断句:有声帧累计清零静音;静音超过段尾阈值自动 commit
                frame_ms = _pcm_frame_ms(pcm)
                level = _rms(pcm)
                if level >= VOICED_RMS_THRESHOLD:
                    had_silence = silent_ms > 0
                    silent_ms = 0
                    utterance_has_voice = True
                    if intent_runtime is not None and turn is None:
                        if not spec_utterance_open:
                            _begin_spec_utterance()
                        if had_silence:
                            # 停顿后又继续说话:之前听到的完整句候选已过期
                            intent_runtime.clear_verified_final_text()
                            spec_verified_snapshot_len = 0
                        intent_runtime.note_voiced()
                    # 用户又开口了:上一段静音期的预转写快照已经过期(少了新说出的
                    # 内容),立刻作废,避免下一次提交复用旧快照把新说的字吞掉。
                    if pre_stt is not None:
                        _cancel_pre_stt()
                    # 思考阶段(本轮还没发出任何音频)用户改口:连续 300ms 人声就取消
                    # 旧回复并保留已缓冲的新发言,后面按正常静音断句开新回合。
                    if turn is not None and not turn.done() and not turn_audio_started:
                        barge_voiced_ms += frame_ms
                        if barge_voiced_ms >= MIN_VOICED_MS:
                            await _cancel_turn()
                            await conn.text({"type": "interrupted", "reason": "barge_in"})
                            _cancel_pre_stt()
                            turn_audio_started = False
                            barge_voiced_ms = 0
                            silent_ms = 0
                    else:
                        barge_voiced_ms = 0
                else:
                    barge_voiced_ms = 0
                    silent_ms += frame_ms
                    # 静音间隙里先把转写跑起来:自动断句判定到 600ms(桌控快通道 200ms),
                    # 静音累计到 100ms(20ms 帧第 5 帧)就开工,省的正是用户盯着屏幕干等的那段。
                    # 手动提交(autoCommit=False)同样受益 —— 停顿就是停顿。
                    # 已有可逆动作先行的这一轮静音第一帧就起预转写:提前 80ms 给 200ms
                    # 桌控快提交留足余量,STT 稍慢时不用再被拖到下一帧。
                    pre_stt_silence_ms = _PRE_STT_SILENCE_MS
                    if (
                        intent_runtime is not None
                        and intent_runtime.has_active_spec
                    ):
                        pre_stt_silence_ms = min(_PRE_STT_SILENCE_MS, max(1, frame_ms))
                    if (
                        utterance_has_voice
                        and buffer
                        and silent_ms >= pre_stt_silence_ms
                        and turn is None
                        and _verified_spec_candidate() is None
                    ):
                        _start_pre_stt()
                if (
                    auto_commit
                    and utterance_has_voice
                    and buffer
                    and turn is None
                    and (
                        silent_ms >= _AUTO_COMMIT_SILENCE_MS
                        or (
                            silent_ms >= _FAST_DESKTOP_COMMIT_SILENCE_MS
                            and _pre_stt_fast_desktop_ready(pre_stt)
                        )
                        or (
                            silent_ms >= _SPEC_FAST_COMMIT_SILENCE_MS
                            and (
                                _pre_stt_spec_matched_ready(pre_stt, intent_runtime)
                                or _verified_spec_candidate() is not None
                            )
                        )
                    )
                ):
                    spec_transcript = _verified_spec_candidate()
                    pcm_all = bytes(buffer)
                    buffer.clear()
                    silent_ms = 0
                    utterance_has_voice = False
                    if intent_runtime is not None:
                        intent_runtime.seal_for_commit()
                    spec_utterance_open = False
                    grabbed = pre_stt
                    pre_stt = None
                    if spec_transcript is not None and grabbed is not None:
                        # 已有完整句候选:段尾预转写用不上,取消未完成任务省 CPU/推理锁
                        _residual_snap, residual_task = grabbed
                        if not residual_task.done():
                            residual_task.cancel()
                        grabbed = None
                    if len(pcm_all) <= _MAX_UTTERANCE_BYTES:
                        turn_audio_started = False
                        barge_voiced_ms = 0
                        turn = asyncio.ensure_future(
                            _run_turn(pcm_all, grabbed, spec_transcript=spec_transcript)
                        )
                    else:
                        await _abort_spec("utterance_too_long")
                    continue

                if turn is not None and not turn.done():
                    # 正在回复时用户又说话:音频照收,客户端打断/思考阶段服务端打断
                    pass
                buffer.extend(pcm)
                if not utterance_has_voice and len(buffer) > _PREROLL_BYTES:
                    # 纯静音/底噪不进整段 buffer,只留 300ms 预卷等真正开口
                    del buffer[: len(buffer) - _PREROLL_BYTES]
                if len(buffer) > _MAX_UTTERANCE_BYTES:
                    del buffer[: len(buffer) - _MAX_UTTERANCE_BYTES]
                _schedule_spec_partial()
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
                _bind_watch_continuity(payload_obj.get("continuityId"))
                tts_voice = str(payload_obj.get("ttsVoice") or _VOICE_WHITELIST_FALLBACK)
                stt_language = payload_obj.get("sttLanguage") or None
                auto_commit = bool(payload_obj.get("autoCommit", True))
                if payload_obj.get("speculativeDesktop") is True:
                    # 意图先行运行时 V0:客户端显式开启才启用(旧客户端默认关闭)
                    from ..services.voice_intent_runtime import VoiceIntentRuntime

                    intent_runtime = VoiceIntentRuntime(user_id)
                wanted = payload_obj.get("threadId")
                if wanted:
                    thread_id = str(wanted)
                else:
                    try:
                        ok, created = await _bounded_call(
                            _new_thread(user_id, role_id),
                            _NEW_THREAD_TIMEOUT_SECONDS,
                            label=f"建语音线程({_NEW_THREAD_TIMEOUT_SECONDS:.1f}s)",
                        )
                    except Exception as e:  # noqa: BLE001 - 建线程失败直接收尾
                        await conn.text({"type": "error", "stage": "thread", "message": f"{type(e).__name__}: {e}"})
                        break
                    if ok and created:
                        thread_id = str(created)
                    else:
                        # 引擎冷启动建线程可能卡几十秒;超时先用本地线程 id 直连,
                        # 不再让首连接整段无帧,后续直连候选与引擎回落照常工作。
                        thread_id = f"thr_local_{uuid.uuid4().hex[:16]}"
                        logger.warning(
                            "[voice-stream] 建语音线程超时(%.1fs),改用本地直连线程 %s",
                            _NEW_THREAD_TIMEOUT_SECONDS,
                            thread_id,
                        )
                if "customInstructions" in payload_obj:
                    cleaned = _normalize_custom_instructions(payload_obj.get("customInstructions"))
                    if cleaned:
                        _VOICE_CUSTOM_INSTRUCTIONS[thread_id] = (session_id, cleaned)
                    else:
                        _VOICE_CUSTOM_INSTRUCTIONS.pop(thread_id, None)
                if "modelSpeed" in payload_obj:
                    speed = _normalize_model_speed(payload_obj.get("modelSpeed"))
                    if speed == "fastest":
                        _VOICE_MODEL_SPEED[thread_id] = (session_id, speed)
                    else:
                        _VOICE_MODEL_SPEED.pop(thread_id, None)
                await conn.text({"type": "started", "threadId": thread_id})
                # 断线重连带回同一线程且上一轮还在生成/已生成完:接管它,先补发
                # 断线期间缓冲的文本与音频,再继续收后续事件;新会话(无该线程)不会进这里。
                _prune_pending_turns()
                pending = _VOICE_PENDING_TURNS.get(thread_id)
                if pending is not None and pending.user_id == user_id:
                    attached = await pending.attach_and_flush(conn)
                    if attached:
                        if pending.done or (pending.task is not None and pending.task.done()):
                            _VOICE_PENDING_TURNS.pop(thread_id, None)
                            await _cancel_turn()
                            turn = None
                        else:
                            turn = pending.task
                            turn_audio_started = pending.audio_started
                continue

            if kind == "commit":
                # 自动断句模式下,客户端(如音频文件自测)常在服务端已经自动提交后
                # 再补一条 commit;此时 buffer 只剩尾部静音,若照旧取消当前回合并
                # 拿静音去转写,会平白多出一轮“把静音识别成文字”的假回合。
                if auto_commit and not utterance_has_voice:
                    continue
                if turn is not None and not turn.done():
                    await _cancel_turn()
                    await conn.text({"type": "interrupted", "reason": "commit"})
                spec_transcript = _verified_spec_candidate()
                pcm_all = bytes(buffer)
                buffer.clear()
                silent_ms = 0
                utterance_has_voice = False
                turn_audio_started = False
                barge_voiced_ms = 0
                if intent_runtime is not None:
                    intent_runtime.seal_for_commit()
                spec_utterance_open = False
                grabbed = pre_stt
                pre_stt = None
                if spec_transcript is not None and grabbed is not None:
                    residual_task = grabbed[1]
                    if not residual_task.done():
                        residual_task.cancel()
                    grabbed = None
                if pcm_all:
                    turn = asyncio.ensure_future(
                        _run_turn(pcm_all, grabbed, spec_transcript=spec_transcript)
                    )
                else:
                    await _abort_spec("empty_commit")
                continue

            if kind == "text":
                if not thread_id:
                    await conn.text({"type": "error", "stage": "text", "message": "会话尚未开始"})
                    continue
                raw_text = payload_obj.get("text")
                typed = raw_text.strip() if isinstance(raw_text, str) else ""
                if not typed:
                    await conn.text({"type": "error", "stage": "text", "message": "文字不能为空"})
                    continue
                if len(typed) > _MAX_TEXT_TURN_CHARS:
                    await conn.text(
                        {
                            "type": "error",
                            "stage": "text",
                            "message": f"文字不能超过 {_MAX_TEXT_TURN_CHARS} 字",
                        }
                    )
                    continue
                if turn is not None and not turn.done():
                    await _cancel_turn()
                    await conn.text({"type": "interrupted", "reason": "text"})
                _cancel_pre_stt()
                if intent_runtime is not None:
                    intent_runtime.seal_for_commit()
                await _abort_spec("text_turn")
                spec_utterance_open = False
                buffer.clear()
                silent_ms = 0
                utterance_has_voice = False
                turn_audio_started = False
                barge_voiced_ms = 0
                turn = asyncio.ensure_future(_run_turn(b"", None, typed_text=typed))
                continue

            if kind == "watch_start":
                # 断线重连后客户端恢复此前已开启的持续看屏;幂等,不产生额外对话回复。
                requested_continuity = (
                    voice_desktop_actions.normalize_screen_continuity_id(
                        payload_obj.get("continuityId")
                    )
                )
                if watch_superseded or (
                    requested_continuity
                    and requested_continuity in watch_revoked_ids
                ):
                    await conn.text(
                        {
                            "type": "screen_watch",
                            "enabled": False,
                            "focusWindow": "",
                            "reason": "superseded",
                        }
                    )
                    continue
                _bind_watch_continuity(payload_obj.get("continuityId"))
                if not _watch_owner_valid():
                    watch_revoked.set()
                    await conn.text(
                        {
                            "type": "screen_watch",
                            "enabled": False,
                            "focusWindow": "",
                            "reason": "superseded",
                        }
                    )
                    continue
                standalone = payload_obj.get("standalone") is True
                if not screen_watcher.enabled:
                    if standalone:
                        # 第106批:独立看屏侧车不依赖主进程桌面桥,直接进入只收帧态。
                        screen_watcher.enable_standalone()
                    else:
                        await voice_desktop_actions.run_desktop_watch(
                            "start", watcher=screen_watcher
                        )
                if screen_watcher.enabled:
                    if watch_continuity_id:
                        # 同一续接令牌的短时摘要一次性交给新连接;不同令牌/无令牌不共享。
                        voice_desktop_actions.restore_live_screen_continuity(
                            user_id, watch_continuity_id, live_screen, owner_id=session_id
                        )
                    if standalone:
                        await background_action.stop()
                        await conn.text(
                            {
                                "type": "screen_watch",
                                "enabled": True,
                                "focusWindow": screen_watcher.focus_window,
                                "reason": "standalone",
                            }
                        )
                    else:
                        action_enabled = payload_obj.get("backgroundActionEnabled") is True
                        action_goal = (
                            voice_desktop_actions.normalize_background_action_goal(
                                payload_obj.get("backgroundActionGoal")
                            )
                        )
                        if action_enabled and action_goal:
                            await background_action.configure(True, action_goal)
                        else:
                            await background_action.stop()
                else:
                    await background_action.stop()
                    voice_desktop_actions.forget_live_screen_continuity(
                        user_id, watch_continuity_id, owner_id=session_id
                    )
                    await conn.text(
                        {
                            "type": "screen_watch",
                            "enabled": False,
                            "focusWindow": "",
                            "reason": "unavailable",
                            "message": "现在读不到你的屏幕，请确认桌面端在线且已开启电脑控制。",
                        }
                    )
                continue

            if kind == "screen_frame":
                # 连续看屏帧:只在会话已显式开启持续看屏时接收,后台做视觉摘要供下一轮上下文
                if not _watch_owner_valid():
                    watch_revoked.set()
                    await conn.text(
                        {
                            "type": "error",
                            "stage": "screen_frame",
                            "message": "看屏会话已由新连接接管，旧连接画面不再接收",
                        }
                    )
                    continue
                if not screen_watcher.enabled:
                    await conn.text(
                        {
                            "type": "error",
                            "stage": "screen_frame",
                            "message": "先用语音说“开始看屏”再上传画面",
                        }
                    )
                    continue
                accepted = await live_screen.submit(
                    payload_obj.get("image"),
                    payload_obj.get("displayIndex"),
                    payload_obj.get("displayCount"),
                    payload_obj.get("keyframe"),
                )
                if not accepted:
                    await conn.text(
                        {
                            "type": "error",
                            "stage": "screen_frame",
                            "message": "画面格式不支持或超过大小上限",
                        }
                    )
                continue

            if kind == "ping":
                # 连接心跳:代理/运营商静默黑洞时浏览器可能迟迟不回调 onclose,
                # 客户端靠 ping/pong 在有限时间内判死连接并自动重连;不占回合、不动状态。
                await conn.text({"type": "pong"})
                continue

            if kind == "interrupt":
                await _cancel_turn()
                _cancel_pre_stt()
                buffer.clear()
                silent_ms = 0
                utterance_has_voice = False
                turn_audio_started = False
                barge_voiced_ms = 0
                await conn.text({"type": "interrupted", "reason": "interrupt"})
                continue

            if kind == "close":
                graceful_close = True
                audit_session["state"] = STATE_CLOSED
                keep_continuity = payload_obj.get("keepScreenContinuity") is True
                if (
                    keep_continuity
                    and watch_continuity_id
                    and voice_desktop_actions.remember_live_screen_continuity(
                        user_id, watch_continuity_id, live_screen, owner_id=session_id
                    )
                ):
                    # 停语音但显式后台看屏仍开启:先暂存给同令牌紧接重建的 watch-only 连接;
                    # 停表回调不得清掉这份暂存,未带保留标记的普通关闭仍立即丢弃。
                    preserve_screen_continuity = True
                else:
                    voice_desktop_actions.forget_live_screen_continuity(
                        user_id, watch_continuity_id, owner_id=session_id
                    )
                await background_action.stop()
                await screen_watcher.stop()
                await live_screen.close()
                await _cancel_turn()
                _cancel_pre_stt()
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
        _ACTIVE_SCREEN_WATCHES.pop(session_id, None)
        if revocation_task is not None and not revocation_task.done():
            revocation_task.cancel()
            try:
                await revocation_task
            except (asyncio.CancelledError, Exception):
                pass
        # 非正常关闭(断网/心跳判死/进程异常断开)且带续接令牌:先暂存文字摘要再停表,
        # 让同一令牌的新连接在短 TTL 内续接;显式 close(未要求保留)/隐私/停止看屏走上面的清除路径。
        if (
            not graceful_close
            and watch_continuity_id
            and voice_desktop_actions.remember_live_screen_continuity(
                user_id, watch_continuity_id, live_screen, owner_id=session_id
            )
        ):
            preserve_screen_continuity = True
        await background_action.stop()
        await screen_watcher.stop()
        await live_screen.close()
        detached_pending = False
        if thread_id and not graceful_close and turn is not None and not turn.done():
            pending = _VOICE_PENDING_TURNS.get(thread_id)
            if pending is not None and pending.task is turn:
                pending.detach(conn)
                detached_pending = True
        if not detached_pending:
            await _cancel_turn()
            await _abort_spec("connection_closed")
        elif spec_partial_task is not None and not spec_partial_task.done():
            # 断线重连载走的回合由原 _run_turn 继续结算先行意图,这里只停本地分片任务
            spec_partial_task.cancel()
        _cancel_pre_stt()
        if thread_id and not detached_pending:
            entry = _VOICE_CUSTOM_INSTRUCTIONS.get(thread_id)
            if entry and entry[0] == session_id:
                _VOICE_CUSTOM_INSTRUCTIONS.pop(thread_id, None)
            speed_entry = _VOICE_MODEL_SPEED.get(thread_id)
            if speed_entry and speed_entry[0] == session_id:
                _VOICE_MODEL_SPEED.pop(thread_id, None)
        logger.info(
            "[voice-stream] 会话结束 sid=%s frames=%s ledger=%s 时长=%.1fs",
            session_id,
            seq_next,
            len(ledger),
            time.time() - opened,
        )
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
