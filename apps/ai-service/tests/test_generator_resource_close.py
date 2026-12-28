# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""借来的异步生成器必须"谁借谁关"(aclose)—— 正反成对用例。

覆盖三处已定位站点 + 唯一关停出口 `app/services/async_gen_close.py`:
  ① site1 `app/core/llm_gateway.py` 原生适配器分支(error→fallback 那句 `yield …; return`
     就是把 provider 生成器弃在 `async with client.stream(...)` 半读态的一型)—— 行为级
  ② site2 `app/routers/llm.py` SSE 流(客户端断开 `break` 那一型)—— 该流嵌在整条路由
     上下文里(计量帧 / 落库 / steer 收口),无法脱离真实 req/request 单跑;故按**接线形状**
     三条对账(句柄先置 None ⇒ finally 不会 UnboundLocalError / break 之前就关 / finally
     兜住抛错与 GeneratorExit),另加一条反向对照(旧的内联写法不得回来)。同一形状的**行为**
     由 site1、site3 与出口自身的用例证成。
  ③ site3 `app/services/publish/ai_assistant._astream`(带 `except Exception` 吞错的那一型)
     —— 行为级,并专测"关停自身失败不得吃掉原 warning"
  ④ site4 `app/routers/agent_runtime.py` SSE 流(2026-10-19,G-77 cell① 第一处内联借入
     改造:`async for event in graph.astream(...)` 旧内联写法 ⇒ 句柄化 + break 前关停
     + finally shield 兜底,与 site2 同形)—— 形状对账(该流嵌在会话/Redis 上下文里,
     无法脱离真实 req 单跑,行为由出口与 site1/site3 的用例证成)

票面三条判据逐一有正反例:
  A 消费一半就被弃 ⇒ 底层生成器 `aclose()` 恰被调用 1 次
  B 正常耗尽 ⇒ 产出序列与改动前逐字一致、aclose 至多 1 次、不因关停路径重复抛错
  C 底层抛错走 fallback ⇒ 前一个生成器被关停 **且** fallback 分支照常产出
  D 生成器体内**持事务**(上游 migration-runner.ts 记的"begin immediate 仍开着,
    业务拿着身在事务里的连接继续读写"那一型)⇒ 半途弃置经出口关停后事务恰回滚
    一次、不得被洗成提交;正常走完 ⇒ 提交恰一次,再按规矩关一次不得二次回滚/提交

测试隔离(AGENTS §5 铁律):全程 fake 异步迭代器;llm_gateway 的 compaction / provider /
fallback 三个上游出口与 ai_assistant 里的 `llm_gateway.astream` 一律 monkeypatch 成替身
⇒ 用例体内不存在"连生产 PostgreSQL(8810)/ Redis(8811)或打网络"的那条路。
"""

from __future__ import annotations

from pathlib import Path
from typing import Any

from app.core import llm_gateway as llm_gateway_module
from app.core.llm_gateway import llm_gateway
from app.services import async_gen_close as async_gen_close_module
from app.services.async_gen_close import aclose_async_gen
from app.services.publish import ai_assistant as ai_assistant_module
from app.services.publish.ai_assistant import AiWritingService

# 被审源文件(site2 的接线形状对账要读它)
_ROUTER_LLM_PY = Path(__file__).resolve().parents[1] / "app" / "routers" / "llm.py"


class FakeStream:
    """"借来的异步生成器"替身:记录 aclose 次数与体内 finally 是否跑过。

    刻意做成**代理**而不是直接给 async generator:真实站点手里拿到的就是
    provider 的生成器对象,代理能在不改变 `async for` 语义的前提下把
    `aclose()` 的调用次数与"是否真的走到关停"这两件事量出来。
    """

    def __init__(self, events: list[Any], *, aclose_raises: bool = False) -> None:
        self._events = events
        self._aclose_raises = aclose_raises
        self.aclose_count = 0
        self.body_finalized = False
        self._gen = self._drive()

    async def _drive(self):
        try:
            for evt in self._events:
                if isinstance(evt, BaseException):
                    raise evt
                yield evt
        finally:
            # 模拟 provider 侧 `async with client.stream(...)` 的退出路径
            self.body_finalized = True

    def __aiter__(self):
        return self._gen.__aiter__()

    async def aclose(self) -> None:
        self.aclose_count += 1
        if self._aclose_raises:
            raise RuntimeError("aclose 自身失败(模拟关停路径抖动)")
        await self._gen.aclose()


def _collect_warnings(monkeypatch, module) -> list[str]:
    """把某模块 logger.warning 换成只收序列的替身(caplog 依赖 handler/propagate,
    这里要证的是"那条原 warning 有没有被关停异常顶掉",直接拦调用点更确定)。"""
    seen: list[str] = []

    def _warn(msg: Any, *args: Any, **_kw: Any) -> None:
        seen.append(str(msg) % args if args else str(msg))

    monkeypatch.setattr(module.logger, "warning", _warn)
    return seen


# ----------------------------------------------------------------------------
# 出口自身:幂等 / 永不抛错 / 非生成器报名
# ----------------------------------------------------------------------------


async def test_outlet_closes_started_gen_and_runs_its_finally_once():
    # 真实敞口的形状:生成器已经启动、停在半读态时被弃 —— 这时关它才走体内 finally
    stream = FakeStream(
        [{"type": "chunk", "content": "a"}, {"type": "chunk", "content": "b"}]
    )
    it = stream.__aiter__()
    assert (await it.__anext__())["content"] == "a"
    assert stream.body_finalized is False  # 尚未关停
    assert await aclose_async_gen(stream, label="t") is True
    assert stream.aclose_count == 1
    assert stream.body_finalized is True


async def test_outlet_on_never_started_gen_closes_without_running_body():
    # 配对负向:一次都没启动的生成器,aclose 合法但体内 finally 不会跑(根本没有 body)。
    # 这条不是仓库缺陷,是把"关停"与"body 已终结"两件事分开的判据 —— 别把它们混成一个计数。
    stream = FakeStream([{"type": "chunk", "content": "a"}])
    assert await aclose_async_gen(stream, label="t") is True
    assert stream.aclose_count == 1
    assert stream.body_finalized is False


async def test_outlet_on_finished_gen_is_noop_and_never_raises():
    # 判据 B 的下半:已耗尽的生成器再走一次关停 —— 合法 no-op,不抛错、不"二次回滚"
    stream = FakeStream([{"type": "chunk", "content": "a"}])
    async for _ in stream:
        pass
    assert await aclose_async_gen(stream, label="t") is True  # 不抛
    assert stream.body_finalized is True


async def test_outlet_swallows_close_failure_and_reports_none_or_non_gen():
    boom = FakeStream([], aclose_raises=True)
    assert await aclose_async_gen(boom, label="t") is False  # 吞错并报名,不向上抛
    assert await aclose_async_gen(None, label="t") is False
    assert await aclose_async_gen([1, 2, 3], label="t") is False  # 无可关停对象


# ----------------------------------------------------------------------------
# site3:publish/ai_assistant._astream(真实代码路径)
# ----------------------------------------------------------------------------


def _patch_gateway_astream(monkeypatch, stream: FakeStream) -> None:
    monkeypatch.setattr(llm_gateway, "astream", lambda *a, **k: stream)


async def test_site3_half_consumed_then_closed_closes_underlying_once(monkeypatch):
    stream = FakeStream(
        [{"type": "chunk", "content": "x"}, {"type": "chunk", "content": "y"}]
    )
    _patch_gateway_astream(monkeypatch, stream)
    agen = AiWritingService()._astream("prompt")

    out: list[str] = []
    async for chunk in agen:
        out.append(chunk)
        break
    assert out == ["x"]
    # 负向对照:此刻外层 _astream 自身还悬着,本票新增的 finally 尚未跑 ⇒ 底层未关
    assert stream.aclose_count == 0

    await agen.aclose()  # 消费方按规矩归还生成器(等价于 shutdown_asyncgens 迟早要做的事)
    # 判据 A:本票新增的 finally 在这一刻把借来的生成器关掉,恰 1 次
    assert stream.aclose_count == 1
    assert stream.body_finalized is True


async def test_site3_normal_exhaustion_output_unchanged(monkeypatch):
    stream = FakeStream(
        [
            {"type": "chunk", "content": "x"},
            {"type": "done", "content": "忽略"},
            {"type": "chunk", "content": "y"},
        ]
    )
    _patch_gateway_astream(monkeypatch, stream)
    out = [c async for c in AiWritingService()._astream("prompt")]
    # 判据 B:产出序列与改动前逐字一致(非 chunk 事件照旧被过滤掉)
    assert out == ["x", "y"]
    assert stream.aclose_count <= 1  # 关停路径不重复触发
    assert stream.body_finalized is True


async def test_site3_underlying_error_keeps_original_warning(monkeypatch):
    seen = _collect_warnings(monkeypatch, ai_assistant_module)
    stream = FakeStream([{"type": "chunk", "content": "x"}, RuntimeError("上游断了")])
    _patch_gateway_astream(monkeypatch, stream)
    out = [c async for c in AiWritingService()._astream("prompt")]
    assert out == ["x"]  # 失败静默结束(改动前后同形)
    assert any("astream failed" in m and "上游断了" in m for m in seen)
    assert stream.aclose_count == 1  # finally 仍把借来的生成器关了


async def test_site3_aclose_failure_does_not_mask_original_warning(monkeypatch):
    seen = _collect_warnings(monkeypatch, ai_assistant_module)
    seen_close = _collect_warnings(monkeypatch, async_gen_close_module)
    stream = FakeStream([RuntimeError("原始故障")], aclose_raises=True)
    _patch_gateway_astream(monkeypatch, stream)
    out = [c async for c in AiWritingService()._astream("prompt")]  # 不得抛到调用方
    assert out == []
    # 原 warning 必须仍在(没有被关停异常顶掉),关停失败另记一条
    assert any("astream failed" in m and "原始故障" in m for m in seen)
    assert any("aclose 失败" in m for m in seen_close)


# ----------------------------------------------------------------------------
# site1:llm_gateway 原生适配器分支(真实代码路径)
# ----------------------------------------------------------------------------


class _FakeProvider:
    def __init__(self, stream: FakeStream) -> None:
        self._stream = stream

    def astream(self, messages, model, tools=None, **kwargs):  # noqa: ARG002
        return self._stream


def _wire_native_branch(monkeypatch, stream: FakeStream):
    """把 astream 走到"原生适配器分支"所需的三个上游出口全换成替身。"""
    provider = _FakeProvider(stream)

    async def fake_compaction(msgs, model, *, has_tools=False):  # noqa: ARG001
        return msgs, None

    async def fake_get_provider(model, owner_uuid=None):  # noqa: ARG001 - 真站点是 await 它
        return provider

    async def fake_fallback(msgs, model, reason, *, tools=None, **kwargs):  # noqa: ARG001
        yield {"type": "chunk", "content": "FB"}
        yield {"type": "done", "model": model, "usage": {}, "stub": True}

    monkeypatch.setattr(llm_gateway, "_apply_token_compaction", fake_compaction)
    monkeypatch.setattr(llm_gateway, "_is_stub_mode", lambda: False)
    monkeypatch.setattr(llm_gateway, "_get_provider", fake_get_provider)
    monkeypatch.setattr(llm_gateway, "_astream_fallback_events", fake_fallback)
    monkeypatch.setattr(
        llm_gateway_module, "_model_to_provider_code", lambda model: "fake", raising=True
    )
    return provider


def _native_agen():
    return llm_gateway.astream(
        [{"role": "user", "content": "hi"}],
        model="fake/model",
        tools=[{"type": "function", "function": {"name": "x"}}],
    )


async def test_site1_error_then_fallback_closes_previous_gen_once(monkeypatch):
    # 判据 C:底层抛错走 fallback ⇒ 前一个生成器被关停,且 fallback 分支照常产出
    stream = FakeStream([{"type": "error", "message": "上游 5xx"}])
    _wire_native_branch(monkeypatch, stream)
    out = [evt async for evt in _native_agen()]
    # 2026-12-05 起流首帧固定是 usage_estimate(实时 token 计量),按业务帧判序。
    frames = [e for e in out if e.get("type") != "usage_estimate"]
    assert [e.get("type") for e in frames] == ["chunk", "done"]
    assert frames[0]["content"] == "FB"
    assert stream.aclose_count == 1
    assert stream.body_finalized is True


async def test_site1_half_consumed_then_closed_closes_underlying_once(monkeypatch):
    stream = FakeStream(
        [{"type": "chunk", "content": "a"}, {"type": "chunk", "content": "b"}]
    )
    _wire_native_branch(monkeypatch, stream)
    agen = _native_agen()
    out: list[dict[str, Any]] = []
    async for evt in agen:
        if evt.get("type") == "usage_estimate":
            continue  # 计量帧不参与"半消费"语义
        out.append(evt)
        break
    assert out == [{"type": "chunk", "content": "a"}]
    assert stream.aclose_count == 0  # 负向对照:外层尚未归还时不指望关到底层
    await agen.aclose()
    assert stream.aclose_count == 1  # 判据 A:finally 在 GeneratorExit 作用域里照常跑
    assert stream.body_finalized is True


async def test_site1_normal_exhaustion_output_unchanged(monkeypatch):
    # 判据 B:同输入下内容帧序列与改动前逐字一致(两条 chunk,无多余内容帧、无异常);
    # 原生分支在正常耗尽后固定追加一条 done 收尾帧(带 model/usage/stub),它是 2026-11
    # 起就有的既有行为,不是本票引入的多余事件 ⇒ 判 chunk 序列 + 末帧形状。
    stream = FakeStream(
        [{"type": "chunk", "content": "a"}, {"type": "chunk", "content": "b"}]
    )
    _wire_native_branch(monkeypatch, stream)
    out = [evt async for evt in _native_agen()]
    chunks = [evt for evt in out if evt.get("type") == "chunk"]
    assert chunks == [{"type": "chunk", "content": "a"}, {"type": "chunk", "content": "b"}]
    assert [evt.get("type") for evt in out if evt.get("type") != "usage_estimate"] == [
        "chunk",
        "chunk",
        "done",
    ]
    assert out[-1]["model"] == "fake/model"
    assert stream.aclose_count <= 1
    assert stream.body_finalized is True


# ----------------------------------------------------------------------------
# site2:routers/llm.py 的接线形状对账(见模块 docstring ②)
# ----------------------------------------------------------------------------


def test_site2_disconnect_path_closes_before_break_and_finally_backstops():
    src = _ROUTER_LLM_PY.read_text(encoding="utf-8")

    # ① 句柄在 try 之前就置 None ⇒ finally 不会 UnboundLocalError(llm_gateway 记过同型)
    assert "_native_fc_stream: AsyncIterator[dict[str, Any]] | None = None" in src

    # ② break 之前就关:控制流必须出现在该 if 分支内、break 之前。
    #    锚点演进(2026-11):循环对象从借来的裸 `_native_fc_stream` 换成了心跳包装
    #    `_native_fc_events`(AIS-004 首包前 15s ping 帧),关停对象也随之换 —— 判的是
    #    "断开分支在 break 前调了 aclose_async_gen",不是锁死变量名。
    loop_at = src.index("async for event in _native_fc_events:")
    tail = src[loop_at:]
    brk_at = tail.index("\n                    break\n")
    segment = tail[:brk_at]
    assert "await aclose_async_gen(" in segment, "客户端断开路径未在 break 之前关停生成器"

    # ③ 兜底:本流所在 try 的 finally 里也有一次关停(抛错 / GeneratorExit 两条被弃路径),
    #    且**不得是裸 await** —— 这段 finally 会在"任务被取消"的作用域里执行,它后面还挂着
    #    MCP 取消闭环 / 委托 session / 表单待决 / 引导队列四项清理;裸 await 一旦在取消点抛出
    #    CancelledError,那四项就整批被跳过(与本文件既有的"取消仅 fire 不 await"同一条理由)。
    #    判的是这条不变量,不锁具体书写形状:换写法(例如挪到 finally 末尾)仍应通过。
    #    锚点口径(2026-10-19 修,单文件档当场抓到的一处 staleness):原锚点要求
    #    「# 借来的异步生成器兜底关停」注释紧贴 finally 首行,而他席往 finally 头部插入
    #    interrupted 回调块后该文本锁误红 —— 接线本身完好(break 前一次 + finally 里一次),
    #    是锚点锁了形状。改为语义锚点:**流循环之后第一个 8 空格 finally:** 即包住该流的
    #    try 的 finally(循环体内任何嵌套 finally 缩进必深于 8 空格,同级 sibling try 若插在
    #    循环与它之间也会先被命中 —— 两种情形都仍在该流的 try 辖域内,不变量判定不受影响)。
    fin_at = src.index("        finally:\n", loop_at)
    seg = src[fin_at : fin_at + 4200]
    assert "aclose_async_gen(" in seg, "finally 里已没有兜底关停 ⇒ 抛错/GeneratorExit 路径回到等 GC"
    # 关停必须被 shield 接管:shield 出现在该次关停调用之前(同一 finally 窗口内)
    close_at = seg.index("aclose_async_gen(")
    shield_at = seg.find("asyncio.shield(")
    assert (
        shield_at != -1 and shield_at < close_at
    ), "兜底关停必须被 shield 接管(或被挪到 finally 末尾)"
    assert (
        "\n            await aclose_async_gen(\n                _native_fc_stream" not in seg
    ), "兜底关停退回**裸 await** ⇒ 取消作用域内会跳过其后四项清理(见上方注释)"


def test_site2_inline_borrow_form_is_gone():
    """反向对照:旧的内联写法(生成器只活在 async for 表达式里、没有句柄可归还)不得回来。"""
    src = _ROUTER_LLM_PY.read_text(encoding="utf-8")
    assert (
        "async for event in llm_gateway.astream(\n"
        "                messages, model=req.model, owner_uuid=owner_uuid, **_native_fc_kwargs\n"
        "            ):"
    ) not in src


def test_shielded_close_in_finally_still_runs_later_cleanups():
    """行为级证成 site2 采用的形状(不是文本锁)。

    被审形态:`finally` 里先关停借来的生成器、其后还挂着若干项清理,而整段是在
    **任务被取消**的作用域内执行的。裸 await 会在取消点点燃 CancelledError ⇒ 后面的清理
    整批被跳过;shield + 只吞"本行的等待"⇒ 清理照跑、取消仍向外传播。
    两种写法各跑一次:被 shield 那一版必须做完清理,裸 await 那一版必须**做不到**
    (反向对照 —— 防止有人把 shield 当装饰删掉,也防止测试环境变化让这条无声失效)。
    """
    import asyncio

    async def _slow_closer(state: dict[str, bool]) -> None:
        try:
            await asyncio.sleep(0.05)
        except asyncio.CancelledError:
            state["close_cancelled"] = True
            raise
        state["closed"] = True

    async def _stream(*, shielded: bool, state: dict[str, bool]):
        try:
            await asyncio.Event().wait()  # 一直等,由外部取消
            yield None
        finally:
            if shielded:
                # 与 site2 同形:shield 让关停任务脱离本次取消,except 只吞"这一行的等待"
                try:
                    await asyncio.shield(_slow_closer(state))
                except BaseException:
                    state["close_wait_swallowed"] = True
            else:
                # 裸 await:什么都不吞 —— 这正是被建模的危险写法(取消从 finally 里再点燃)
                await _slow_closer(state)
            # 站点里对应"MCP 取消闭环 / 委托 session / 表单待决 / 引导队列"四项清理
            state["cleanups_ran"] = True

    async def _consume(*, shielded: bool, state: dict[str, bool]) -> None:
        agen = _stream(shielded=shielded, state=state)
        async for _ in agen:  # 体内一直等,由外部取消 ⇒ finally 在取消作用域内执行
            pass

    async def _run(*, shielded: bool) -> dict[str, bool]:
        """模型 anyio 的**持续投递**语义(而不是裸 asyncio 的"只投一次")。

        站点跑在 uvicorn + anyio 上:取消作用域内**每一处** await 都会再点燃 CancelledError,
        所以 finally 中途的 await 可能把其后的清理整批打断。用循环反复 `task.cancel()` 复刻
        这一点 —— 也正是本用例与 site2 那个 shield+吞本行等待 的形状要解决的问题。
        """
        state: dict[str, bool] = {}
        task = asyncio.ensure_future(_consume(shielded=shielded, state=state))
        await asyncio.sleep(0.01)
        stop = False

        async def _deliver() -> None:
            while not stop:
                task.cancel()
                await asyncio.sleep(0)

        delivery = asyncio.ensure_future(_deliver())
        try:
            await task
        except asyncio.CancelledError:
            pass
        await asyncio.sleep(0.1)  # 让被 shield 保护的关停任务跑完
        stop = True
        await delivery
        return state

    shielded = asyncio.run(_run(shielded=True))
    assert shielded.get("cleanups_ran") is True, "shield 版里其后的清理被跳过 ⇒ 形状不成立"
    assert shielded.get("closed") is True, "shield 版里关停本身没跑完 ⇒ 兜底失效"

    bare = asyncio.run(_run(shielded=False))
    assert bare.get("cleanups_ran") is not True, (
        "裸 await 版**竟然**做完了清理 ⇒ 本用例的反向对照失效(取消没有在取消点点燃,"
        "是测试环境变了,不构成「可以把 shield 删掉」的依据)"
    )


# ----------------------------------------------------------------------------
# 票面判据 D:生成器体内持事务 —— 半途弃置 ⇒ 回滚;正常走完 ⇒ 不二次回滚
# (FakeStream 只模拟 `async with client.stream(...)` 退出,事务这一维此前没有
#  对应用例;单文件档补上后,票面「正反成对」才算齐。)
# ----------------------------------------------------------------------------


class FakeTxConn:
    """"身在事务里的连接"替身:量 rollback/commit 次数与是否仍处在事务中。"""

    def __init__(self) -> None:
        self.in_transaction = False
        self.rollback_count = 0
        self.commit_count = 0

    def begin(self) -> None:
        self.in_transaction = True

    def commit(self) -> None:
        self.commit_count += 1
        self.in_transaction = False

    def rollback(self) -> None:
        self.rollback_count += 1
        self.in_transaction = False


class FakeTxStream:
    """"持事务的异步生成器"替身:启动即 begin;耗尽走 commit;被弃(finalized
    时事务还开着)走 rollback —— 与"半迁移连接"那一型同形。"""

    def __init__(self, events: list[Any], conn: FakeTxConn) -> None:
        self._events = events
        self._conn = conn
        self.aclose_count = 0
        self._gen = self._drive()

    async def _drive(self):
        self._conn.begin()
        try:
            for evt in self._events:
                if isinstance(evt, BaseException):
                    raise evt
                yield evt
            self._conn.commit()
        finally:
            if self._conn.in_transaction:
                self._conn.rollback()

    def __aiter__(self):
        return self._gen.__aiter__()

    async def aclose(self) -> None:
        self.aclose_count += 1
        await self._gen.aclose()


async def test_tx_stream_abandoned_midway_rolls_back_via_outlet():
    """票面正例:消费一半即被弃(生成器内含事务)⇒ 经关停出口断言连接已回滚。

    负向对照夹在中间:关停之前 in_transaction 仍为 True、rollback 数为 0 ——
    那正是"业务拿着身在事务里的连接继续读写"的脏读窗口;出口一跑,体内 finally
    才落地,事务恰回滚一次,且**不得**被洗成提交。
    """
    conn = FakeTxConn()
    stream = FakeTxStream([{"type": "chunk"}, {"type": "chunk"}], conn)
    it = stream.__aiter__()
    await it.__anext__()
    assert conn.in_transaction is True
    assert conn.rollback_count == 0
    assert conn.commit_count == 0

    assert await aclose_async_gen(stream, label="tx") is True
    assert conn.rollback_count == 1
    assert conn.commit_count == 0  # 半途弃置不得洗成"成功提交"
    assert conn.in_transaction is False


async def test_tx_stream_exhausted_no_double_rollback():
    """票面反例:正常走完 ⇒ 提交恰一次;消费方再按规矩关一次 ⇒ 不得二次回滚/提交。

    "防把成功当失败":exhausted 后 aclose 是合法 no-op(出口语义第 1 条),体内
    finally 不会二次跑;若实现把"关停"写成无条件 rollback,这条立刻红。
    """
    conn = FakeTxConn()
    stream = FakeTxStream([{"type": "chunk"}, {"type": "done"}], conn)
    async for _ in stream:
        pass
    assert conn.commit_count == 1
    assert conn.rollback_count == 0
    assert conn.in_transaction is False

    assert await aclose_async_gen(stream, label="tx") is True  # 不抛
    assert conn.rollback_count == 0  # 不得二次回滚
    assert conn.commit_count == 1  # 不得二次提交


async def test_site3_tx_stream_abandoned_midway_rolls_back(monkeypatch):
    """真实接线路径(site3)的事务维度:外层 _astream 被归还 ⇒ 其 finally 经出口
    关停底层 ⇒ 底层 finally 回滚事务。上面两条证出口契约,这一条证接线真的通。"""
    conn = FakeTxConn()
    stream = FakeTxStream(
        [{"type": "chunk", "content": "x"}, {"type": "chunk", "content": "y"}], conn
    )
    _patch_gateway_astream(monkeypatch, stream)
    agen = AiWritingService()._astream("prompt")

    async for _ in agen:
        break
    assert conn.in_transaction is True  # 外层尚未归还 ⇒ 半迁移连接窗口
    assert conn.rollback_count == 0

    await agen.aclose()  # 消费方归还:site3 finally → aclose_async_gen → 底层 aclose
    assert conn.rollback_count == 1
    assert conn.in_transaction is False


# ----------------------------------------------------------------------------
# site4:routers/agent_runtime.py 的 SSE 流(G-77 cell① 第一处内联借入改造,2026-10-19)
# ----------------------------------------------------------------------------

_ROUTER_AGENT_RUNTIME_PY = (
    Path(__file__).resolve().parents[1] / "app" / "routers" / "agent_runtime.py"
)


def test_site4_inline_borrow_form_is_gone():
    """反向对照:`graph.astream` 不得再只活在 async for 表达式里(旧内联写法)。

    这一型正是票面记的缺陷原形:"消费方提前 break/抛错时 generator 自身的 finally
    不会自动跑 ⇒ begin immediate 仍开着"—— 没有句柄就无从归还。
    """
    src = _ROUTER_AGENT_RUNTIME_PY.read_text(encoding="utf-8")
    assert "async for event in graph.astream(initial_state):" not in src


def test_site4_disconnect_path_closes_before_break_and_finally_backstops():
    src = _ROUTER_AGENT_RUNTIME_PY.read_text(encoding="utf-8")

    # ① 句柄先置 None ⇒ 内层 finally 不会 UnboundLocalError(与 site2 同一条理由)
    assert "_graph_stream: AsyncIterator[Any] | None = None" in src

    # ② break 之前就关:控制流必须出现在该 if 分支内、break 之前
    #    (循环体比 site2 多嵌一层内层 try ⇒ break 在 24 空格)。
    #    锚点必须落在**断开分支**上:AIS-086(8adaf979c3,2026-11-08)在循环体最前面
    #    插了"session 已 cancelled ⇒ break"这一格,其 break 同样是 24 空格却不是
    #    本条要判的分支(它走内层 finally 兜底),按"循环后第一个 24 空格 break"
    #    取会错位到取消分支,把真实现判红。
    loop_at = src.index("async for event in _graph_stream:")
    disc_at = src.index("if await request.is_disconnected():", loop_at)
    brk_at = src.index("\n                        break\n", disc_at)
    segment = src[disc_at:brk_at]
    assert "await aclose_async_gen(" in segment, "客户端断开路径未在 break 之前关停生成器"

    # ③ 兜底:内层 try 的 finally 里也有一次关停(抛错 / CancelledError / GeneratorExit
    #    三条被弃路径),且必须被 shield 接管、不得裸 await —— 与 site2 同一条不变量:
    #    这段 finally 在取消作用域里执行,裸 await 会点燃 CancelledError 把外层 except
    #    的 session failed 收尾整批跳过。锚点取"流循环之后第一个 12 空格 finally:"
    #    (循环体内嵌套 finally 缩进必更深;async-for 是内层 try 的末句,同级 sibling
    #    不可能插在它与 finally 之间)。
    fin_at = src.index("            finally:\n", loop_at)
    seg = src[fin_at : fin_at + 3200]
    assert "aclose_async_gen(" in seg, "finally 里已没有兜底关停 ⇒ 被弃路径回到等 GC"
    close_at = seg.index("aclose_async_gen(")
    shield_at = seg.find("asyncio.shield(")
    assert (
        shield_at != -1 and shield_at < close_at
    ), "兜底关停必须被 shield 接管(或被挪到 finally 末尾)"
    assert (
        "\n            await aclose_async_gen(" not in seg
    ), "兜底关停退回**裸 await** ⇒ 取消作用域内会跳过后收尾(见上方注释)"
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
