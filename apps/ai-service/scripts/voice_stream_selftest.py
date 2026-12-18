# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""实时语音链路自测:在服务端进程内直跑一遍「转写 → 引擎 → 分句合成」。

跑的是什么:edge-tts 合成一句问话当"用户说的话" → faster-whisper 转写 →
AgentEngine 一轮 thread.prompt → 回复按 voice_barge_in 的规则切句 → 逐句 edge-tts
合成,记录第一段音频字节花落的时间。

不是什么:不测网关、不测浏览器/手机采集、不测公网往返。这三段的数字只能在有登录态
的真机上量 —— 本脚本只交付"模型 + 编排"这半程的真实耗时,不拿它冒充端到端。

为什么还要它跑:此前首响只有服务端埋点字段,没有一次真实模型跑出来的数字。分句合成
相对整段合成的收益也只有说法没有数;这条脚本把两个数都打出来。

用法:
    apps/ai-service/.venv/Scripts/python.exe scripts/voice_stream_selftest.py
"""

from __future__ import annotations

import asyncio
import sys
import time
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from app.core.voice_barge_in import split_speech_segments  # noqa: E402
from app.routers import engine_voice as ev  # noqa: E402
from app.routers import voice_stream as vs  # noqa: E402

VOICE = "zh-CN-XiaoxiaoNeural"
QUESTION = "用一句话告诉我,晚上适合做什么运动"
SELFTEST_USER = "selftest-local"
SELFTEST_ROLE = 0


async def _engine_call(method: str, params: dict) -> dict:
    resp = await ev._engine_call(
        {"jsonrpc": "2.0", "id": 1, "method": method, "params": params},
        SELFTEST_USER,
        SELFTEST_ROLE,
    )
    if resp is None:
        raise RuntimeError(f"{method} 无响应(引擎未初始化?)")
    if "error" in resp:
        raise RuntimeError(f"{method} 失败: {resp['error']}")
    return resp["result"]


def _ms(t: float) -> int:
    return int(round(t * 1000))


async def _fake_stream(text: str, chunk: int = 4):
    """没连上模型时,用固定文案模拟增量(每块 4 字 + 20ms 间隔),只为量切句合成时序。"""
    for i in range(0, len(text), chunk):
        yield text[i : i + chunk]
        await asyncio.sleep(0.02)


async def main() -> int:
    print("[selftest] 1/5 合成「用户问话」(edge-tts 真实合成)")
    t = time.perf_counter()
    question_mp3 = await vs._tts(QUESTION, VOICE)
    synth_q_ms = _ms(time.perf_counter() - t)
    print(f"        问话 {len(question_mp3)} 字节,用时 {synth_q_ms} 毫秒")

    print("[selftest] 2/5 转写(faster-whisper 真实模型)")
    if "--skip-stt" in sys.argv:
        # 本机 huggingface 缓存为空、镜像又连不上时,STT 这一段在物理上跑不了。
        # 不假装转写过:跳过就用问句原文顶替,报告里把 sttMs 记成 -1。
        transcript = QUESTION
        stt_ms = -1
        print("        跳过 STT(模型未缓存),用问句原文顶替,sttMs 记为 -1")
    else:
        t = time.perf_counter()
        transcript = await ev._transcribe_audio(question_mp3, "question.wav", "zh")
        stt_ms = _ms(time.perf_counter() - t)
        print(f"        转写={transcript!r},用时 {stt_ms} 毫秒")
    if not transcript.strip():
        print("[selftest] 转写为空,链路不成立")
        return 2

    print("[selftest] 3/5 新建引擎线程")
    # lightMode 必须与产品路径(voice_stream._new_thread)一致:否则自测量到的是
    # "通用 prompt + 8 轮迭代"的十几秒,不是实时语音真实档位。
    thread = await _engine_call("thread.start", {"lightMode": True})
    thread_id = str(thread["threadId"])
    print(f"        threadId={thread_id}")

    print("[selftest] 4/5 一轮回复(产品同路径 voice_stream._direct_prompt)")
    prompt = ev._voice_wrap_delegation(transcript, first_turn=True)
    if "--skip-engine" in sys.argv:
        # LLM 号池全 429 时引擎回空。合成时序不需要 LLM 参与,用固定文案照测,
        # 把 engineMs 记成 -1,不把"没调通模型"混进首响数字里。
        reply = (
            "晚上适合做轻度有氧,比如快走二十分钟。"
            "如果想安静一点,做一组拉伸也很好。"
            "关键是别在睡前两小时内做剧烈运动,不然容易睡不着。"
        )
        engine_ms = -1
        print("        跳过模型(号池 429),用固定文案测合成时序,engineMs 记为 -1")
    else:
        t = time.perf_counter()
        # 走产品函数本身:直连优先、失败自动回落引擎 —— 量到的就是线上真实首响。
        reply = await vs._direct_prompt(
            thread_id, prompt, SELFTEST_USER, SELFTEST_ROLE,
        )
        engine_ms = _ms(time.perf_counter() - t)
        print(f"        回复 {len(reply)} 字,用时 {engine_ms} 毫秒")
        print(f"        回复正文={reply!r}")
    if not reply.strip():
        print("[selftest] 回复为空,链路不成立")
        return 3

    print("[selftest] 5/5 真流式首响(产品同路径: _direct_stream 边出边切 + 合成)")
    # 这一项量的是「第一段音频多久能出」,不是「整段回复多久拿到」。
    # 产品里合成在独立 worker 协程里与生成并行,这里顺序 await 是保守口径(只慢不快)。
    stream_prompt = ev._voice_wrap_delegation(transcript, first_turn=True)
    t0 = time.perf_counter()
    stream_first_ms: int | None = None
    stream_segments = 0
    stream_buf = ""
    if "--skip-engine" in sys.argv:
        pieces = _fake_stream(reply)
    else:
        pieces = vs._direct_stream(thread_id, stream_prompt, SELFTEST_USER, SELFTEST_ROLE)
    async for piece in pieces:
        stream_buf += piece
        ready, stream_buf = vs._cut_speakable(stream_buf, first=stream_segments == 0)
        for seg in ready:
            await vs._tts(seg, VOICE)
            stream_segments += 1
            if stream_first_ms is None:
                stream_first_ms = _ms(time.perf_counter() - t0)
    tail = stream_buf.strip()
    if tail:
        await vs._tts(tail, VOICE)
        stream_segments += 1
        if stream_first_ms is None:
            stream_first_ms = _ms(time.perf_counter() - t0)
    print(f"        首段音频 {stream_first_ms} ms,共 {stream_segments} 段")

    segments = split_speech_segments(reply)
    print(f"[selftest] 6/6 分句合成:切成 {len(segments)} 段")
    t = time.perf_counter()
    first_ms: int | None = None
    total_bytes = 0
    for index, seg in enumerate(segments):
        audio = await vs._tts(seg, VOICE)
        total_bytes += len(audio)
        if first_ms is None:
            first_ms = _ms(time.perf_counter() - t)
        print(f"        第 {index + 1} 段 {len(seg)} 字 → {len(audio)} 字节(累计 {_ms(time.perf_counter() - t)} 毫秒)")
    seg_total_ms = _ms(time.perf_counter() - t)

    print("[selftest] 对照:整段一次性合成(旧回合式口径)")
    t = time.perf_counter()
    whole = await vs._tts(reply, VOICE)
    whole_ms = _ms(time.perf_counter() - t)
    print(f"        整段 {len(whole)} 字节,用时 {whole_ms} 毫秒")

    print("")
    print("=== 本机实测(不含网络与采集) ===")
    print(f"  转写 STT          : {stt_ms} ms")
    print(f"  引擎回复(整段)   : {engine_ms} ms")
    print(f"  真流式首段音频    : {stream_first_ms} ms   ← 现在线上的首响口径")
    print(f"  首段音频(整段后切): {first_ms} ms   ← 旧口径,仅对照")
    print(f"  全部分句合成      : {seg_total_ms} ms / {len(segments)} 段 / {total_bytes} 字节")
    print(f"  整段一次性合成    : {whole_ms} ms / {len(whole)} 字节")
    if stream_first_ms is not None and engine_ms > 0 and first_ms is not None:
        saved = engine_ms + first_ms - stream_first_ms
        print(f"  真流式相对「整段+分句」提前: {saved} ms")
    print("")
    print("口径:以上是服务端本机数字;端到端首响 = 采集 + 上行 + 上面的首响 + 下行 + 播放。")

    ok = (
        bool(transcript.strip())
        and bool(reply.strip())
        and len(segments) >= 1
        and first_ms is not None
        and first_ms > 0
        and stream_first_ms is not None
        and stream_first_ms > 0
    )
    return 0 if ok else 1


if __name__ == "__main__":
    raise SystemExit(asyncio.run(main()))
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
