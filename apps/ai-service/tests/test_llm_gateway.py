# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""llm_gateway.py 单元测试:LLMGateway stub 模式 + 真实模式降级。

测试覆盖:
- _is_stub_mode 判断(无 API key 时为 True)
- complete stub 模式(返回模拟响应 + 最后用户消息)
- complete 真实模式(monkeypatch litellm.acompletion 模拟成功 + 异常降级)
- stub 模式下 usage 字段为 0
- 多条消息时取最后一条 user 消息
- 模型名称透传
- kwargs 透传
- 全局 llm_gateway 实例
"""

from __future__ import annotations

import pytest

from app.core.llm_gateway import LLMGateway, llm_gateway


def _use_env_provider_resolution(monkeypatch: pytest.MonkeyPatch) -> None:
    """让旧 .env/litellm 单测绕过账号池改写，专注验证 fallback 路由本身。"""

    async def _env_resolve(self, model, owner_uuid=None):
        return (*self._resolve_provider(model), None, None)

    monkeypatch.setattr(LLMGateway, "_resolve", _env_resolve)


def test_zero_cost_model_detection_covers_keyless_providers():
    """pollinations 等无需 key 的零成本 provider 必须被识别。

    否则 complete()/astream() 的前置 key 校验会把"正常无 key"当成"未配置"，
    目录里展示的模型真实调用必然 422(2026-11-23 生产实测)。
    """
    from app.core.llm_gateway import _is_zero_cost_model

    assert _is_zero_cost_model("pollinations/openai-fast") is True
    assert _is_zero_cost_model("openrouter/baidu/ernie-5.5-flash-preview:free") is False
    assert _is_zero_cost_model("unknown/vendor-model") is False


def test_pollinations_uses_registry_default_base_when_env_config_missing(monkeypatch):
    """免费厂商未写进 LLM_PROVIDERS 时,api_base 必须回落到登记默认地址。

    2026-11-23 生产实测:api_base=None ⇒ LiteLLM 打 api.openai.com ⇒ 5xx/超时 109s。
    """
    from app.core.llm_gateway import LLMGateway

    _, base, litellm_model = LLMGateway._resolve_provider("pollinations/openai-fast")
    assert base == "https://text.pollinations.ai/openai"
    assert litellm_model == "openai/openai-fast"


@pytest.fixture(autouse=True)
def _isolate_auto_model_routing(monkeypatch):
    """隔离跨厂商 auto 路由(2026-08-12 立)。

    complete()/astream() 在 model 缺省时走 _resolve_auto_model(2026-08-06 引入),
    依赖 default_models.json + model_availability,单元测试环境会解析到
    opencode/big-pickle 等无 key provider → 提前 MODEL_NOT_CONFIGURED,
    导致 mock litellm 永不生效。本 fixture 把 auto 路由固定为 settings.litellm_model,
    让测试聚焦 litellm 调用行为本身(auto 路由属集成逻辑,由集成测试覆盖)。

    D208(2026-10-01)补:默认链首选已从 step-router-v1 换成 gemini-3.8-flash,
    而本文件 real-mode 用例的 llm_providers 只配 stepfun key → 把 litellm_model
    一并钉在 stepfun/step-3.7-flash,测试与仓库默认/本地 .env 的默认链选择解耦。
    """
    from app.core.config import settings

    monkeypatch.setattr(settings, "litellm_model", "stepfun/step-3.7-flash")

    async def _fake_auto_model(has_tools: bool = False, messages=None) -> str:
        return settings.litellm_model

    monkeypatch.setattr(
        "app.core.llm_gateway._resolve_auto_model", _fake_auto_model
    )


# =============================================================================
# _is_stub_mode
# =============================================================================


def test_is_stub_mode_true_when_no_api_key(monkeypatch):
    """无 openai_api_key 和 anthropic_api_key 时为 stub 模式。"""
    from app.core.config import settings
    monkeypatch.setattr(settings, "llm_providers", json.dumps({"openai": {"api_key": ""}, "anthropic": {"api_key": ""}}))
    gw = LLMGateway()
    assert gw._is_stub_mode() is True


def test_is_stub_mode_false_when_openai_key_set(monkeypatch):
    """设置 openai_api_key 后非 stub 模式。"""
    from app.core.config import settings
    monkeypatch.setattr(settings, "llm_providers", json.dumps({"stepfun": {"api_key": "sk-test"}}))
    gw = LLMGateway()
    assert gw._is_stub_mode() is False


def test_is_stub_mode_false_when_anthropic_key_set(monkeypatch):
    """设置 anthropic_api_key 后非 stub 模式。"""
    from app.core.config import settings
    monkeypatch.setattr(settings, "llm_providers", json.dumps({"openai": {"api_key": ""}, "anthropic": {"api_key": "sk-ant-test"}}))
    gw = LLMGateway()
    assert gw._is_stub_mode() is False


# =============================================================================
# complete - stub 模式
# =============================================================================


async def test_complete_stub_returns_mock_response(monkeypatch):
    """stub 模式返回模拟响应。"""
    from app.core.config import settings
    monkeypatch.setattr(settings, "llm_providers", json.dumps({"openai": {"api_key": ""}, "anthropic": {"api_key": ""}}))

    gw = LLMGateway()
    result = await gw.complete([{"role": "user", "content": "你好"}])

    assert result["stub"] is True
    assert "[stub]" in result["content"]
    assert "你好" in result["content"]
    assert result["model"] == settings.litellm_model
    assert result["usage"]["prompt_tokens"] == 0
    assert result["usage"]["completion_tokens"] == 0
    assert result["usage"]["total_tokens"] == 0


async def test_complete_stub_extracts_last_user_message(monkeypatch):
    """stub 模式提取最后一条 user 消息。"""
    from app.core.config import settings
    monkeypatch.setattr(settings, "llm_providers", json.dumps({"openai": {"api_key": ""}, "anthropic": {"api_key": ""}}))

    gw = LLMGateway()
    messages = [
        {"role": "user", "content": "第一条消息"},
        {"role": "assistant", "content": "回复"},
        {"role": "user", "content": "第二条消息"},
    ]
    result = await gw.complete(messages)

    assert "第二条消息" in result["content"]
    assert "第一条消息" not in result["content"]


async def test_complete_stub_truncates_long_message(monkeypatch):
    """stub 模式截断超长用户消息(200 字符)。"""
    from app.core.config import settings
    monkeypatch.setattr(settings, "llm_providers", json.dumps({"openai": {"api_key": ""}, "anthropic": {"api_key": ""}}))

    gw = LLMGateway()
    long_msg = "x" * 500
    result = await gw.complete([{"role": "user", "content": long_msg}])

    # 原始消息 500 字符,截断后应 <= 200 + 前缀
    assert "x" * 200 in result["content"]
    assert "x" * 500 not in result["content"]


async def test_complete_stub_no_user_message(monkeypatch):
    """stub 模式无 user 消息时 content 为空。"""
    from app.core.config import settings
    monkeypatch.setattr(settings, "llm_providers", json.dumps({"openai": {"api_key": ""}, "anthropic": {"api_key": ""}}))

    gw = LLMGateway()
    messages = [{"role": "system", "content": "系统消息"}]
    result = await gw.complete(messages)

    assert result["stub"] is True
    # 无 user 消息,last_user 为空
    assert "最后一条用户消息: " in result["content"]


async def test_complete_stub_uses_default_model(monkeypatch):
    """stub 模式使用默认模型 litellm_model。"""
    from app.core.config import settings
    monkeypatch.setattr(settings, "llm_providers", json.dumps({"openai": {"api_key": ""}, "anthropic": {"api_key": ""}}))

    gw = LLMGateway()
    result = await gw.complete([{"role": "user", "content": "test"}])
    assert result["model"] == settings.litellm_model


async def test_complete_stub_with_explicit_model(monkeypatch):
    """stub 模式透传显式 model 参数。"""
    from app.core.config import settings
    monkeypatch.setattr(settings, "llm_providers", json.dumps({"openai": {"api_key": ""}, "anthropic": {"api_key": ""}}))

    gw = LLMGateway()
    result = await gw.complete(
        [{"role": "user", "content": "test"}],
        model="gpt-4",
    )
    assert result["model"] == "gpt-4"


# =============================================================================
# complete - 真实模式(mock litellm)
# =============================================================================


async def test_complete_real_mode_success(monkeypatch):
    """真实模式:litellm.acompletion 成功时返回响应。"""
    from app.core.config import settings
    monkeypatch.setattr(settings, "llm_providers", json.dumps({"stepfun": {"api_key": "sk-test"}}))

    gw = LLMGateway()

    # 模拟 litellm.acompletion 返回值
    class FakeUsage:
        def model_dump(self):
            return {"prompt_tokens": 10, "completion_tokens": 5, "total_tokens": 15}

    class FakeMessage:
        content = "真实回复"

    class FakeChoice:
        message = FakeMessage()

    class FakeResponse:
        usage = FakeUsage()
        choices = [FakeChoice()]
        model = "gpt-4o-mini"

    # 动态注入 litellm 模块
    import sys
    from types import ModuleType

    fake_litellm = ModuleType("litellm")

    async def fake_acompletion(**kwargs):
        return FakeResponse()

    fake_litellm.acompletion = fake_acompletion
    monkeypatch.setitem(sys.modules, "litellm", fake_litellm)

    result = await gw.complete([{"role": "user", "content": "test"}])

    assert result["stub"] is False
    assert result["content"] == "真实回复"
    assert result["model"] == "gpt-4o-mini"
    assert result["usage"]["prompt_tokens"] == 10
    assert result["usage"]["completion_tokens"] == 5
    assert result["usage"]["total_tokens"] == 15


async def test_complete_real_mode_no_usage(monkeypatch):
    """真实模式:litellm 返回 usage=None 时不报错。"""
    from app.core.config import settings
    monkeypatch.setattr(settings, "llm_providers", json.dumps({"stepfun": {"api_key": "sk-test"}}))

    gw = LLMGateway()

    class FakeMessage:
        content = "回复"

    class FakeChoice:
        message = FakeMessage()

    class FakeResponse:
        usage = None
        choices = [FakeChoice()]
        model = "gpt-4"

    import sys
    from types import ModuleType

    fake_litellm = ModuleType("litellm")

    async def fake_acompletion(**kwargs):
        return FakeResponse()

    fake_litellm.acompletion = fake_acompletion
    monkeypatch.setitem(sys.modules, "litellm", fake_litellm)

    result = await gw.complete([{"role": "user", "content": "test"}])
    assert result["stub"] is False
    # P0-①:usage=None 也归一化为全 0 五键(下游消费方无需判空)
    assert result["usage"] == {
        "prompt_tokens": 0,
        "completion_tokens": 0,
        "total_tokens": 0,
        "cached_tokens": 0,
        "cache_creation_tokens": 0,
    }
    assert result["content"] == "回复"


async def test_complete_real_mode_no_model_field(monkeypatch):
    """真实模式:response.model 为 None 时用 used_model。"""
    from app.core.config import settings
    # 2026-12-04 立:claude-* 归 anthropic,必须配 key,否则会被 MODEL_NOT_CONFIGURED
    # 打进出厂默认兜底链,used_model 变成别家模型,这条就测不到"回填 used_model"。
    monkeypatch.setattr(
        settings, "llm_providers", json.dumps({"anthropic": {"api_key": "sk-ant-test"}})
    )

    gw = LLMGateway()
    _use_env_provider_resolution(monkeypatch)

    class FakeUsage:
        def model_dump(self):
            return {}

    class FakeMessage:
        content = "回复"

    class FakeChoice:
        message = FakeMessage()

    class FakeResponse:
        usage = FakeUsage()
        choices = [FakeChoice()]
        model = None

    import sys
    from types import ModuleType

    fake_litellm = ModuleType("litellm")

    async def fake_acompletion(**kwargs):
        return FakeResponse()

    fake_litellm.acompletion = fake_acompletion
    monkeypatch.setitem(sys.modules, "litellm", fake_litellm)

    result = await gw.complete(
        [{"role": "user", "content": "test"}],
        model="claude-3-opus",
    )
    assert result["model"] == "claude-3-opus"


async def test_complete_real_mode_exception_degrades_to_stub(monkeypatch):
    """真实模式:litellm 抛异常时降级为 stub 返回错误。"""
    from app.core.config import settings
    monkeypatch.setattr(settings, "llm_providers", json.dumps({"stepfun": {"api_key": "sk-test"}}))

    gw = LLMGateway()

    import sys
    from types import ModuleType

    fake_litellm = ModuleType("litellm")

    async def fake_acompletion(**kwargs):
        raise RuntimeError("API 连接失败")

    fake_litellm.acompletion = fake_acompletion
    monkeypatch.setitem(sys.modules, "litellm", fake_litellm)

    result = await gw.complete([{"role": "user", "content": "test"}])

    # 异常时返回 error 标记(非 stub 降级)
    assert result["stub"] is False
    assert result["error"] is True
    assert result["content"] == ""
    assert "API 连接失败" in result["error_message"]
    assert result["usage"] == {}


async def test_complete_real_mode_usage_without_model_dump(monkeypatch):
    """真实模式:usage 无 model_dump 方法时用 dict() 转换。"""
    from app.core.config import settings
    monkeypatch.setattr(settings, "llm_providers", json.dumps({"stepfun": {"api_key": "sk-test"}}))

    gw = LLMGateway()

    class FakeUsage:
        """无 model_dump 方法的 usage 对象。"""

        def __iter__(self):
            return iter([("prompt_tokens", 5), ("completion_tokens", 3)])

    class FakeMessage:
        content = "回复"

    class FakeChoice:
        message = FakeMessage()

    class FakeResponse:
        usage = FakeUsage()
        choices = [FakeChoice()]
        model = "gpt-4"

    import sys
    from types import ModuleType

    fake_litellm = ModuleType("litellm")

    async def fake_acompletion(**kwargs):
        return FakeResponse()

    fake_litellm.acompletion = fake_acompletion
    monkeypatch.setitem(sys.modules, "litellm", fake_litellm)

    result = await gw.complete([{"role": "user", "content": "test"}])
    assert result["stub"] is False
    # dict(usage) 转换
    assert result["usage"]["prompt_tokens"] == 5
    assert result["usage"]["completion_tokens"] == 3


async def test_complete_real_mode_passes_kwargs(monkeypatch):
    """真实模式:kwargs 透传给 litellm.acompletion。"""
    from app.core.config import settings
    monkeypatch.setattr(settings, "llm_providers", json.dumps({"stepfun": {"api_key": "sk-test"}}))

    gw = LLMGateway()

    received_kwargs = {}

    class FakeUsage:
        def model_dump(self):
            return {}

    class FakeMessage:
        content = "回复"

    class FakeChoice:
        message = FakeMessage()

    class FakeResponse:
        usage = FakeUsage()
        choices = [FakeChoice()]
        model = "gpt-4"

    import sys
    from types import ModuleType

    fake_litellm = ModuleType("litellm")

    async def fake_acompletion(**kwargs):
        received_kwargs.update(kwargs)
        return FakeResponse()

    fake_litellm.acompletion = fake_acompletion
    monkeypatch.setitem(sys.modules, "litellm", fake_litellm)

    await gw.complete(
        [{"role": "user", "content": "test"}],
        temperature=0.5,
        max_tokens=100,
    )

    assert received_kwargs["temperature"] == 0.5
    assert received_kwargs["max_tokens"] == 100
    assert "messages" in received_kwargs
    assert "model" in received_kwargs


# =============================================================================
# 全局实例
# =============================================================================


def test_global_llm_gateway_instance():
    """全局 llm_gateway 实例存在且为 LLMGateway 类型。"""
    assert llm_gateway is not None
    assert isinstance(llm_gateway, LLMGateway)


def test_llm_gateway_shared_instance():
    """多次引用 llm_gateway 返回同一实例。"""
    from app.core.llm_gateway import llm_gateway as gw1
    from app.core.llm_gateway import llm_gateway as gw2
    assert gw1 is gw2


# =============================================================================
# astream - 流式调用(stub 模式)
# =============================================================================


async def test_astream_stub_yields_chunks(monkeypatch):
    """stub 模式:astream 按 10 字符分块产出 chunk 事件。"""
    from app.core.config import settings
    monkeypatch.setattr(settings, "llm_providers", json.dumps({"openai": {"api_key": ""}, "anthropic": {"api_key": ""}}))
    # 2026-12-05:本机 .env 里有真实 provider key,_is_stub_mode() 读 os.environ 后判"非 stub",
    # 这个用例就会去打真实上游(实测 402)。本用例只测 stub 分支的 10 字符分块,故显式强制。
    monkeypatch.setattr(LLMGateway, "_is_stub_mode", staticmethod(lambda: True))

    gw = LLMGateway()
    events = []
    async for event in gw.astream([{"role": "user", "content": "你好世界"}]):
        events.append(event)

    # 至少有 chunk + done
    types = [e["type"] for e in events]
    assert "chunk" in types
    assert types[-1] == "done"

    # chunk 拼接后应包含 stub 响应内容
    content = "".join(e["content"] for e in events if e["type"] == "chunk")
    assert "[stub]" in content
    assert "你好世界" in content


async def test_astream_stub_done_event_has_model_and_usage(monkeypatch):
    """stub 模式:done 事件包含 model/usage/stub 字段。"""
    from app.core.config import settings
    monkeypatch.setattr(settings, "llm_providers", json.dumps({"openai": {"api_key": ""}, "anthropic": {"api_key": ""}}))

    gw = LLMGateway()
    events = [e async for e in gw.astream([{"role": "user", "content": "test"}])]

    done = events[-1]
    assert done["type"] == "done"
    assert done["stub"] is True
    assert done["model"] == settings.litellm_model
    assert "usage" in done


async def test_astream_stub_short_message_single_chunk(monkeypatch):
    """stub 模式:短消息(<=10 字符)只产出一个 chunk。"""
    from app.core.config import settings
    monkeypatch.setattr(settings, "llm_providers", json.dumps({"openai": {"api_key": ""}, "anthropic": {"api_key": ""}}))

    gw = LLMGateway()
    events = [e async for e in gw.astream([{"role": "user", "content": "hi"}])]
    chunks = [e for e in events if e["type"] == "chunk"]
    # stub 响应内容很长,所以会有多个 chunk;这里验证 chunk 非空
    assert len(chunks) >= 1
    assert all(c["content"] for c in chunks)


# =============================================================================
# astream - 真实模式(mock litellm stream)
# =============================================================================


async def test_astream_real_mode_yields_tokens(monkeypatch):
    """真实模式:astream 逐 token 产出 chunk + done。

    2026-08-22 修正:显式指定 agnes/gpt-4o 走 LiteLLM 路径。旧版不传 model 依赖
    _resolve_auto_model 的全局状态(model_availability 缓存随测试顺序/网络变化,
    有时选中 stepfun/* 走厂商原生适配器路径打真实 httpx,fake_acompletion 失效)。
    """
    from app.core.config import settings
    monkeypatch.setattr(settings, "llm_providers", json.dumps({"agnes": {"api_key": "sk-test-agnes", "api_base": "https://apihub.agnes-ai.com/v1"}}))

    gw = LLMGateway()

    # 模拟流式 chunk
    class FakeDelta:
        def __init__(self, content):
            self.content = content

    class FakeStreamChoice:
        def __init__(self, content):
            self.delta = FakeDelta(content)

    class FakeStreamChunk:
        def __init__(self, content, model=None):
            self.choices = [FakeStreamChoice(content)]
            self.model = model

    import sys
    from types import ModuleType

    fake_litellm = ModuleType("litellm")

    async def fake_acompletion(**kwargs):
        # 返回异步生成器
        async def _gen():
            yield FakeStreamChunk("Hello", model="gpt-4o")
            yield FakeStreamChunk(" world", model="gpt-4o")

        return _gen()

    fake_litellm.acompletion = fake_acompletion
    monkeypatch.setitem(sys.modules, "litellm", fake_litellm)

    events = [e async for e in gw.astream([{"role": "user", "content": "hi"}], model="agnes/gpt-4o")]

    chunks = [e for e in events if e["type"] == "chunk"]
    done = events[-1]

    assert len(chunks) == 2
    assert chunks[0]["content"] == "Hello"
    assert chunks[1]["content"] == " world"
    assert done["type"] == "done"
    assert done["model"] == "gpt-4o"
    assert done["stub"] is False


async def test_astream_real_mode_skip_empty_content(monkeypatch):
    """真实模式:空 content 的 chunk 被跳过。

    2026-08-22 修正:显式指定 agnes/gpt-4o 走 LiteLLM 路径(消除 auto 模型解析的
    全局状态依赖,详见 test_astream_real_mode_yields_tokens docstring)。
    """
    from app.core.config import settings
    monkeypatch.setattr(settings, "llm_providers", json.dumps({"agnes": {"api_key": "sk-test-agnes", "api_base": "https://apihub.agnes-ai.com/v1"}}))

    gw = LLMGateway()

    class FakeDelta:
        def __init__(self, content):
            self.content = content

    class FakeStreamChoice:
        def __init__(self, content):
            self.delta = FakeDelta(content)

    class FakeStreamChunk:
        def __init__(self, content):
            self.choices = [FakeStreamChoice(content)]
            self.model = "gpt-4"

    import sys
    from types import ModuleType

    fake_litellm = ModuleType("litellm")

    async def fake_acompletion(**kwargs):
        async def _gen():
            yield FakeStreamChunk(None)  # 空 content
            yield FakeStreamChunk("real")
            yield FakeStreamChunk("")  # 空 content
            yield FakeStreamChunk(" token")

        return _gen()

    fake_litellm.acompletion = fake_acompletion
    monkeypatch.setitem(sys.modules, "litellm", fake_litellm)

    events = [e async for e in gw.astream([{"role": "user", "content": "hi"}], model="agnes/gpt-4o")]
    chunks = [e for e in events if e["type"] == "chunk"]

    # None 和 "" 被跳过,只有 "real" 和 " token"
    assert len(chunks) == 2
    assert chunks[0]["content"] == "real"
    assert chunks[1]["content"] == " token"


async def test_astream_real_mode_exception_yields_error(monkeypatch):
    """真实模式:litellm 抛异常时 yield error 事件。

    2026-08-22 修正:显式指定 agnes/gpt-4o 走 LiteLLM 路径(消除 auto 模型解析的
    全局状态依赖,详见 test_astream_real_mode_yields_tokens docstring)。
    """
    from app.core.config import settings
    monkeypatch.setattr(settings, "llm_providers", json.dumps({"agnes": {"api_key": "sk-test-agnes", "api_base": "https://apihub.agnes-ai.com/v1"}}))

    gw = LLMGateway()

    import sys
    from types import ModuleType

    fake_litellm = ModuleType("litellm")

    async def fake_acompletion(**kwargs):
        raise RuntimeError("stream failed")

    fake_litellm.acompletion = fake_acompletion
    monkeypatch.setitem(sys.modules, "litellm", fake_litellm)

    events = [e async for e in gw.astream([{"role": "user", "content": "hi"}], model="agnes/gpt-4o")]

    # 2026-12-04 立:服务端会在错误前先发一帧 usage_estimate 计量帧(按 prompt 估算
    # promptTokens),它不属于"回答事件",断言前先剔除。
    events = [e for e in events if e.get("type") != "usage_estimate"]
    assert len(events) == 1
    assert events[0]["type"] == "error"
    assert "stream failed" in events[0]["message"]


async def test_astream_real_mode_no_choices(monkeypatch):
    """真实模式:chunk 无 choices 时不报错,只取 model。

    2026-08-22 修正:显式指定 agnes/gpt-4o 走 LiteLLM 路径(消除 auto 模型解析的
    全局状态依赖,详见 test_astream_real_mode_yields_tokens docstring)。
    """
    from app.core.config import settings
    monkeypatch.setattr(settings, "llm_providers", json.dumps({"agnes": {"api_key": "sk-test-agnes", "api_base": "https://apihub.agnes-ai.com/v1"}}))

    gw = LLMGateway()

    class FakeEmptyChunk:
        choices = []
        model = "gpt-4"

    import sys
    from types import ModuleType

    fake_litellm = ModuleType("litellm")

    async def fake_acompletion(**kwargs):
        async def _gen():
            yield FakeEmptyChunk()

        return _gen()

    fake_litellm.acompletion = fake_acompletion
    monkeypatch.setitem(sys.modules, "litellm", fake_litellm)

    events = [e async for e in gw.astream([{"role": "user", "content": "hi"}], model="agnes/gpt-4o")]

    # 2026-12-04 立:先剔除计量帧 usage_estimate,再判"无 chunk 只 done"。
    events = [e for e in events if e.get("type") != "usage_estimate"]
    # 无 chunk(因为 choices 为空),只有 done
    assert len(events) == 1
    assert events[0]["type"] == "done"
    assert events[0]["model"] == "gpt-4"


async def test_astream_passes_stream_kwarg(monkeypatch):
    """真实模式:astream 透传 stream=True 给 litellm。

    2026-08-22 修正:显式指定 agnes/gpt-4o 走 LiteLLM 路径(消除 auto 模型解析的
    全局状态依赖,详见 test_astream_real_mode_yields_tokens docstring)。
    """
    from app.core.config import settings
    monkeypatch.setattr(settings, "llm_providers", json.dumps({"agnes": {"api_key": "sk-test-agnes", "api_base": "https://apihub.agnes-ai.com/v1"}}))

    gw = LLMGateway()

    received_kwargs = {}

    class FakeStreamChunk:
        choices = []
        model = "gpt-4"

    import sys
    from types import ModuleType

    fake_litellm = ModuleType("litellm")

    async def fake_acompletion(**kwargs):
        received_kwargs.update(kwargs)
        async def _gen():
            yield FakeStreamChunk()
        return _gen()

    fake_litellm.acompletion = fake_acompletion
    monkeypatch.setitem(sys.modules, "litellm", fake_litellm)

    _ = [e async for e in gw.astream([{"role": "user", "content": "hi"}], model="agnes/gpt-4o")]

    assert received_kwargs.get("stream") is True


# =============================================================================
# _resolve_provider — provider 前缀路由(固化 stepfun/agnes/openai 手动验证)
# =============================================================================


def test_resolve_provider_stepfun(monkeypatch):
    """stepfun/* → (stepfun_api_key, stepfun_api_base, openai/<real_model>)。"""
    from app.core.config import settings
    monkeypatch.setattr(settings, "llm_providers", json.dumps({"stepfun": {"api_key": "sk-stepfun-test", "api_base": "https://api.stepfun.com/step_plan/v1"}}))
    gw = LLMGateway()
    api_key, api_base, litellm_model = gw._resolve_provider("stepfun/step-3.7-flash")
    assert api_key == "sk-stepfun-test"
    assert api_base == "https://api.stepfun.com/step_plan/v1"
    assert litellm_model == "openai/step-3.7-flash"


def test_resolve_provider_agnes(monkeypatch):
    """agnes/* → (agnes_api_key, agnes_api_base, openai/<real_model>)。"""
    from app.core.config import settings
    monkeypatch.setattr(settings, "llm_providers", json.dumps({"agnes": {"api_key": "sk-agnes-test", "api_base": "https://apihub.agnes-ai.com/v1"}}))
    gw = LLMGateway()
    api_key, api_base, litellm_model = gw._resolve_provider("agnes/gpt-4o-mini")
    assert api_key == "sk-agnes-test"
    assert api_base == "https://apihub.agnes-ai.com/v1"
    assert litellm_model == "openai/gpt-4o-mini"


def test_resolve_provider_ihui_relay(monkeypatch):
    """ihui/* → ihui_relay 的 key/base，模型 ID 保留 ihui/ 前缀。"""
    from app.core.config import settings
    from app.core.llm_gateway import _model_to_provider_code
    monkeypatch.setattr(
        settings,
        "llm_providers",
        json.dumps(
            {
                "ihui_relay": {
                    "api_key": "sk-ihui-relay-test",
                    "api_base": "https://api.x5m5x.com/v1",
                    "models": ["ihui/glm-5.3"],
                    "default_model": "ihui/glm-5.3",
                }
            }
        ),
    )
    gw = LLMGateway()
    api_key, api_base, litellm_model = gw._resolve_provider("ihui/glm-5.3")
    assert _model_to_provider_code("ihui/glm-5.3") == "ihui_relay"
    assert api_key == "sk-ihui-relay-test"
    assert api_base == "https://api.x5m5x.com/v1"
    assert litellm_model == "openai/ihui/glm-5.3"


def test_resolve_provider_groq(monkeypatch):
    """groq/* → (groq_api_key, None, model) — LiteLLM 原生路由。"""
    from app.core.config import settings
    monkeypatch.setattr(settings, "llm_providers", json.dumps({"groq": {"api_key": "sk-groq-test"}}))
    gw = LLMGateway()
    api_key, api_base, litellm_model = gw._resolve_provider("groq/llama-3.3-70b")
    assert api_key == "sk-groq-test"
    assert api_base is None
    assert litellm_model == "groq/llama-3.3-70b"


def test_resolve_provider_gemini(monkeypatch):
    """gemini/* → (gemini_api_key, None, openai/<real_model>) — Google AI Studio OpenAI 兼容接口。"""
    from app.core.config import settings
    monkeypatch.setattr(settings, "llm_providers", json.dumps({"gemini": {"api_key": "sk-gemini-test"}}))
    gw = LLMGateway()
    api_key, api_base, litellm_model = gw._resolve_provider("gemini/gemini-1.5-flash")
    assert api_key == "sk-gemini-test"
    assert api_base is None
    assert litellm_model == "openai/gemini-1.5-flash"


def test_resolve_provider_openrouter(monkeypatch):
    """openrouter/* → (openrouter_api_key, None, model)。"""
    from app.core.config import settings
    monkeypatch.setattr(settings, "llm_providers", json.dumps({"openrouter": {"api_key": "sk-or-test"}}))
    gw = LLMGateway()
    api_key, api_base, litellm_model = gw._resolve_provider("openrouter/llama-3")
    assert api_key == "sk-or-test"
    assert api_base is None
    assert litellm_model == "openrouter/llama-3"


def test_resolve_provider_anthropic(monkeypatch):
    """anthropic/* → (anthropic_api_key, None, model)。"""
    from app.core.config import settings
    monkeypatch.setattr(settings, "llm_providers", json.dumps({"anthropic": {"api_key": "sk-ant-test"}}))
    gw = LLMGateway()
    api_key, api_base, litellm_model = gw._resolve_provider("anthropic/claude-3-opus")
    assert api_key == "sk-ant-test"
    assert api_base is None
    assert litellm_model == "anthropic/claude-3-opus"


def test_resolve_provider_claude_prefix(monkeypatch):
    """claude-* → (anthropic_api_key, None, model) — claude- 前缀也路由到 anthropic。"""
    from app.core.config import settings
    monkeypatch.setattr(settings, "llm_providers", json.dumps({"anthropic": {"api_key": "sk-ant-test"}}))
    gw = LLMGateway()
    api_key, api_base, litellm_model = gw._resolve_provider("claude-3-5-sonnet")
    assert api_key == "sk-ant-test"
    assert api_base is None
    assert litellm_model == "claude-3-5-sonnet"


def test_resolve_provider_openai_default(monkeypatch):
    """gpt-4(无前缀)→ (openai_api_key, None, model) — 默认 OpenAI 路由。"""
    from app.core.config import settings
    monkeypatch.setattr(settings, "llm_providers", json.dumps({"openai": {"api_key": "sk-openai-test"}}))
    gw = LLMGateway()
    api_key, api_base, litellm_model = gw._resolve_provider("gpt-4o")
    assert api_key == "sk-openai-test"
    assert api_base is None
    assert litellm_model == "gpt-4o"


def test_resolve_provider_openai_key_missing_returns_none(monkeypatch):
    """openai key 缺失时 _resolve_provider 返回 (None, None, model)。"""
    from app.core.config import settings
    monkeypatch.setattr(settings, "llm_providers", json.dumps({"openai": {"api_key": ""}}))
    gw = LLMGateway()
    api_key, api_base, litellm_model = gw._resolve_provider("gpt-4o")
    assert api_key is None
    assert api_base is None
    assert litellm_model == "gpt-4o"


def test_resolve_provider_case_insensitive(monkeypatch):
    """模型名大小写不敏感:STEPFUN/Step-3.7 → openai/Step-3.7。"""
    from app.core.config import settings
    monkeypatch.setattr(settings, "llm_providers", json.dumps({"stepfun": {"api_key": "sk-stepfun-test", "api_base": "https://api.stepfun.com/step_plan/v1"}}))
    gw = LLMGateway()
    api_key, api_base, litellm_model = gw._resolve_provider("STEPFUN/Step-3.7-Flash")
    assert api_key == "sk-stepfun-test"
    assert litellm_model == "openai/Step-3.7-Flash"


# =============================================================================
# complete — API key 缺失错误处理(固化 openai key 缺失手动验证)
# =============================================================================


async def test_complete_real_mode_api_key_missing_returns_error(monkeypatch):
    """真实模式 + API key 缺失:complete() 返回 error:True + 中文错误信息。"""
    from app.core.config import settings
    # 设置 anthropic key 使 _is_stub_mode() 返回 False(非 stub 模式)
    monkeypatch.setattr(settings, "llm_providers", json.dumps({"anthropic": {"api_key": "sk-ant-test"}}))

    gw = LLMGateway()
    _use_env_provider_resolution(monkeypatch)
    # 请求 gpt-4o(默认 openai 路由),但 openai key 为空
    # 2026-12-04 立:出厂默认兜底链默认开启,会让缺 key 的模型被换到 pollinations/agnes
    # 继续跑;本用例只校验"连兜底都没有时"的错误口径,先关掉默认链。
    monkeypatch.setattr(fallback_router, "_default_fallbacks", [])
    monkeypatch.setattr(fallback_router, "_configs", {})
    result = await gw.complete(
        [{"role": "user", "content": "test"}],
        model="gpt-4o",
    )
    assert result["stub"] is False
    assert result["error"] is True
    assert "API key" in result["error_message"] or "未配置" in result["error_message"]
    assert result["content"] == ""


# =============================================================================
# repair_messages — P38 跨端同步(messages 数组结构修复)
# =============================================================================


from app.core.llm_gateway import repair_messages


def test_repair_messages_filters_invalid_roles():
    """Rule 1:过滤非法 role(只保留 system/user/assistant)"""
    msgs = [
        {"role": "system", "content": "sys"},
        {"role": "tool", "content": "tool result"},
        {"role": "function", "content": "fn result"},
        {"role": "user", "content": "hi"},
    ]
    repaired, removed, reasons = repair_messages(msgs)
    assert len(repaired) == 2
    assert removed == 2
    assert any("非法 role" in r for r in reasons)


def test_repair_messages_filters_empty_content():
    """Rule 2:过滤空 content"""
    msgs = [
        {"role": "user", "content": ""},
        {"role": "assistant", "content": "a"},
    ]
    repaired, removed, reasons = repair_messages(msgs)
    # user 被 Rule 2 移除,assistant 被 Rule 4 移除(开头 assistant)
    assert removed >= 1
    assert all(m.get("content", "").strip() for m in repaired)


def test_repair_messages_dedupes_consecutive_same_role():
    """Rule 3:合并连续相同 role"""
    msgs = [
        {"role": "user", "content": "q1"},
        {"role": "user", "content": "q2"},
        {"role": "assistant", "content": "a"},
    ]
    repaired, removed, reasons = repair_messages(msgs)
    assert len(repaired) == 2
    assert repaired[0]["content"] == "q1\n\nq2"


def test_repair_messages_removes_leading_assistant():
    """Rule 4:丢弃开头的 assistant"""
    msgs = [
        {"role": "assistant", "content": "stale"},
        {"role": "user", "content": "q"},
        {"role": "assistant", "content": "a"},
    ]
    repaired, removed, reasons = repair_messages(msgs)
    assert len(repaired) == 2
    assert repaired[0]["role"] == "user"
    assert removed == 1


def test_repair_messages_removes_trailing_user_with_assistant():
    """Rule 5:移除末尾无响应的 user(前面有 assistant)"""
    msgs = [
        {"role": "user", "content": "q"},
        {"role": "assistant", "content": "a"},
        {"role": "user", "content": "interjection"},
    ]
    repaired, removed, reasons = repair_messages(msgs)
    assert len(repaired) == 2
    assert repaired[-1]["role"] == "assistant"
    assert removed == 1


def test_repair_messages_preserves_first_user_without_assistant():
    """Rule 5:首轮 user(无 assistant)保留"""
    msgs = [{"role": "user", "content": "q"}]
    repaired, removed, reasons = repair_messages(msgs)
    assert len(repaired) == 1
    assert removed == 0


def test_repair_messages_keeps_trailing_user_when_requested():
    """Rule 5:LLM 请求链路(keep_trailing_user=True)保留正在发送的末尾 user"""
    msgs = [
        {"role": "user", "content": "q1"},
        {"role": "assistant", "content": "a1"},
        {"role": "user", "content": "当前发送的最新输入"},
    ]
    repaired, removed, reasons = repair_messages(msgs, keep_trailing_user=True)
    assert len(repaired) == 3
    assert repaired[-1]["role"] == "user"
    assert repaired[-1]["content"] == "当前发送的最新输入"
    assert removed == 0


def test_repair_messages_keeps_merged_trailing_user_when_requested():
    """Rule 5+3:上轮残留 user 与当前输入合并后保留(keep_trailing_user=True)"""
    msgs = [
        {"role": "user", "content": "q1"},
        {"role": "assistant", "content": "a1"},
        {"role": "user", "content": "残留"},
        {"role": "user", "content": "当前发送的最新输入"},
    ]
    repaired, removed, reasons = repair_messages(msgs, keep_trailing_user=True)
    assert len(repaired) == 3
    assert repaired[-1]["content"] == "残留\n\n当前发送的最新输入"


def test_repair_messages_complex_mix():
    """复杂混合损坏:多条规则同时触发"""
    msgs = [
        {"role": "assistant", "content": "stale"},
        {"role": "tool", "content": "residue"},
        {"role": "user", "content": "q1"},
        {"role": "user", "content": "q2"},
        {"role": "assistant", "content": "a1"},
        {"role": "assistant", "content": "a2"},
        {"role": "user", "content": "interjection"},
    ]
    repaired, removed, reasons = repair_messages(msgs)
    assert removed >= 3
    assert repaired[0]["role"] == "user"
    assert repaired[0]["content"] == "q1\n\nq2"
    assert repaired[1]["content"] == "a1\n\na2"
    assert len(repaired) == 2


def test_repair_messages_empty_input():
    """空列表返回空"""
    repaired, removed, reasons = repair_messages([])
    assert repaired == []
    assert removed == 0


# =============================================================================
# FallbackRouter — Provider 故障转移路由器单元测试
# =============================================================================

from unittest.mock import AsyncMock, patch

from app.core.llm_gateway import FallbackRouter, fallback_router


@pytest.fixture(autouse=False)
def clean_fallback_router():
    """每个 integration 测试前后清理全局 fallback_router 配置,避免测试间污染。"""
    saved = dict(fallback_router._configs)
    fallback_router._configs.clear()
    yield fallback_router
    fallback_router._configs.clear()
    fallback_router._configs.update(saved)


# --- FallbackRouter 独立单元测试(mock llm_gateway.complete) ---


def test_fallback_router_configure_and_get_config():
    """configure() 存储 config,get_config() 取回。"""
    router = FallbackRouter()
    router.configure("stepfun/step-3.7-flash", {
        "fallbacks": ["agnes/gpt-4o"],
        "triggerOnError": ["timeout", "overloaded"],
    })
    config = router.get_config("stepfun/step-3.7-flash")
    assert config["fallbacks"] == ["agnes/gpt-4o"]
    assert "timeout" in config["triggerOnError"]


def test_fallback_router_get_config_unknown_returns_empty():
    """未配置的 provider 返回空 dict。"""
    router = FallbackRouter()
    assert router.get_config("unknown/model") == {}


async def test_complete_with_fallback_first_succeeds():
    """第一个 fallback 成功 → 返回结果 + _skip_fallback=True 防递归。"""
    router = FallbackRouter()
    router.configure("stepfun/step-3.7-flash", {"fallbacks": ["agnes/gpt-4o"]})

    mock_result = {"content": "fallback ok", "model": "agnes/gpt-4o", "usage": {}, "stub": False}
    with patch("app.core.llm_gateway.llm_gateway.complete", new_callable=AsyncMock, return_value=mock_result) as mock_complete:
        result = await router.complete_with_fallback(
            [{"role": "user", "content": "hi"}], "stepfun/step-3.7-flash"
        )

    assert result["content"] == "fallback ok"
    assert not result.get("error")
    mock_complete.assert_called_once()
    # 防递归:_skip_fallback=True 必须传入
    assert mock_complete.call_args.kwargs["_skip_fallback"] is True
    assert mock_complete.call_args.kwargs["model"] == "agnes/gpt-4o"


async def test_complete_with_fallback_second_succeeds():
    """第一个 fallback 失败(error=True),第二个成功。"""
    router = FallbackRouter()
    router.configure("stepfun/step-3.7-flash", {
        "fallbacks": ["agnes/gpt-4o", "openai/gpt-4o-mini"],
    })

    fail_result = {"content": "", "error": True, "error_message": "agnes down"}
    ok_result = {"content": "openai ok", "model": "gpt-4o-mini", "usage": {}, "stub": False}

    with patch("app.core.llm_gateway.llm_gateway.complete", new_callable=AsyncMock, side_effect=[fail_result, ok_result]) as mock_complete:
        result = await router.complete_with_fallback(
            [{"role": "user", "content": "hi"}], "stepfun/step-3.7-flash"
        )

    assert result["content"] == "openai ok"
    assert mock_complete.call_count == 2


async def test_complete_with_fallback_all_fail():
    """所有 fallback 都失败 → 返回 'all fallbacks failed' 错误。"""
    router = FallbackRouter()
    router.configure("stepfun/step-3.7-flash", {"fallbacks": ["agnes/gpt-4o"]})

    fail_result = {"content": "", "error": True, "error_message": "agnes down"}
    with patch("app.core.llm_gateway.llm_gateway.complete", new_callable=AsyncMock, return_value=fail_result):
        result = await router.complete_with_fallback(
            [{"role": "user", "content": "hi"}], "stepfun/step-3.7-flash"
        )

    assert result["error"]
    assert "all fallbacks failed" in result["error"]


async def test_complete_with_fallback_no_config():
    """primary 无 fallback 配置 → 返回错误(fallbacks 为空)。"""
    router = FallbackRouter()
    # 2026-12-04 立:实例自带出厂默认兜底链,本用例要的是"候选为空"的语义,
    # 先显式清空默认链(生产语义由 test_fallback_defaults_used_when_no_config 守)。
    router.set_default_fallbacks([])
    result = await router.complete_with_fallback(
        [{"role": "user", "content": "hi"}], "unknown/model"
    )
    assert result["error"]
    assert "all fallbacks failed" in result["error"]


async def test_fallback_defaults_used_when_no_config():
    """2026-12-04 立:primary 无专有链时接出厂默认兜底链(号池退役/429 不再整体失败)。"""
    router = FallbackRouter()
    seen: list[str] = []

    async def fake_complete(messages, *, model=None, **kwargs):
        seen.append(model)
        return {"content": "ok", "model": model, "usage": {}, "stub": False}

    with patch("app.core.llm_gateway.llm_gateway.complete", new=fake_complete):
        result = await router.complete_with_fallback(
            [{"role": "user", "content": "hi"}], "retired/model-x"
        )

    assert result.get("error") in (None, False)
    # 第一条命中出厂默认链的首位,且不把 primary 自己当兜底
    assert seen and seen[0] == router._default_fallbacks[0]
    assert "retired/model-x" not in seen


async def test_fallback_dynamic_candidates_when_static_candidates_empty():
    """primary 就是出厂默认兜底时,不能直接判全败 —— 要从可用目录补跨厂商候选。"""
    from unittest.mock import AsyncMock, patch

    from app.core.llm_gateway import FallbackRouter

    router = FallbackRouter()
    router.set_default_fallbacks(["workbuddy/deepseek-v4-flash"])
    seen: list[str] = []

    async def fake_complete(messages, *, model=None, **kwargs):
        seen.append(model)
        return {"content": "ok", "model": model, "usage": {}, "stub": False}

    with patch(
        "app.core.llm_gateway._dynamic_fallback_models",
        new=AsyncMock(return_value=["kimi-k3.1-pro", "agnes/agnes-3.0-flash"]),
    ), patch("app.core.llm_gateway.llm_gateway.complete", new=fake_complete):
        result = await router.complete_with_fallback(
            [{"role": "user", "content": "hi"}], "workbuddy/deepseek-v4-flash"
        )

    assert result.get("error") in (None, False)
    assert result["content"] == "ok"
    assert seen == ["kimi-k3.1-pro"]


async def test_fallback_dynamic_candidates_after_static_failed():
    """静态兜底调用失败后,再补动态候选,而不是把整单失败直接交给用户。"""
    from unittest.mock import AsyncMock, patch

    from app.core.llm_gateway import FallbackRouter

    router = FallbackRouter()
    router.configure("primary/model", {"fallbacks": ["static/model-a"]})
    seen: list[str] = []

    async def fake_complete(messages, *, model=None, **kwargs):
        seen.append(model)
        if model == "static/model-a":
            return {"content": "", "error": "quota exhausted"}
        return {"content": "recovered", "model": model, "usage": {}, "stub": False}

    with patch(
        "app.core.llm_gateway._dynamic_fallback_models",
        new=AsyncMock(return_value=["dynamic/model-b"]),
    ), patch("app.core.llm_gateway.llm_gateway.complete", new=fake_complete):
        result = await router.complete_with_fallback(
            [{"role": "user", "content": "hi"}], "primary/model"
        )

    assert result.get("error") in (None, False)
    assert result["content"] == "recovered"
    assert seen == ["static/model-a", "dynamic/model-b"]


async def test_dynamic_fallback_models_uses_available_catalog_only():
    """动态候选只取目录里当前可用且非本地的模型,并排除 primary 自己。"""
    from unittest.mock import patch

    from app.core.llm_gateway import _dynamic_fallback_models

    allowed = {
        "agnes/agnes-3.0-flash",
        "gemini/gemini-3.8-flash",
        "groq/llama-3.3-70b-versatile",
        "ollama/qwen3:8b",
        "workbuddy/deepseek-v4-flash",
    }
    from app.services.model_availability import model_availability

    with patch.object(
        model_availability,
        "is_model_available",
        side_effect=lambda model_id: model_id in allowed,
    ):
        picked = await _dynamic_fallback_models(
            "workbuddy/deepseek-v4-flash", limit=3
        )

    assert picked
    assert len(picked) <= 3
    assert "workbuddy/deepseek-v4-flash" not in picked
    assert not any(m.startswith("ollama/") for m in picked)
    assert set(picked) <= allowed


async def test_dynamic_fallback_models_skips_small_window_and_tool_incapable():
    """动态候选要按真实请求体量过滤:4K 免费档扛不住长提示词,也不能带 tools 落给不支持工具的模型。"""
    from unittest.mock import patch

    from app.core.llm_gateway import _dynamic_fallback_models
    from app.services.model_availability import model_availability

    allowed = {
        "agnes/agnes-3.0-flash",
        "pollinations/openai-fast",
        "doubao-web/豆包",
    }
    with patch.object(
        model_availability,
        "is_model_available",
        side_effect=lambda model_id: model_id in allowed,
    ):
        short = await _dynamic_fallback_models(
            "workbuddy/deepseek-v4-flash",
            limit=3,
            required_tokens=1000,
            requires_tools=True,
        )
        long = await _dynamic_fallback_models(
            "workbuddy/deepseek-v4-flash",
            limit=3,
            required_tokens=6000,
            requires_tools=True,
        )

    assert "agnes/agnes-3.0-flash" in short
    assert "pollinations/openai-fast" not in short  # 目录标记 dynamic_fallback_disabled
    assert "doubao-web/豆包" not in short  # caps.supports_tools=false
    assert "agnes/agnes-3.0-flash" in long
    assert "pollinations/openai-fast" not in long  # 4096 窗口装不下 6000+512


async def test_fallback_passes_request_budget_to_dynamic_candidates():
    """complete_with_fallback 要把本次消息+工具的估算体量和工具需求交给动态候选筛选。"""
    from unittest.mock import AsyncMock, patch

    from app.core.llm_gateway import FallbackRouter

    router = FallbackRouter()
    router.set_default_fallbacks(["workbuddy/deepseek-v4-flash"])
    dynamic = AsyncMock(return_value=[])
    with patch("app.core.llm_gateway._dynamic_fallback_models", new=dynamic), patch(
        "app.core.llm_gateway.llm_gateway.complete", new=AsyncMock()
    ):
        await router.complete_with_fallback(
            [{"role": "user", "content": "hi"}],
            "workbuddy/deepseek-v4-flash",
            tools=[
                {
                    "type": "function",
                    "function": {
                        "name": "demo",
                        "description": "demo tool",
                        "parameters": {"type": "object", "properties": {}},
                    },
                }
            ],
        )

    assert dynamic.await_count == 1
    kwargs = dynamic.await_args.kwargs
    assert kwargs["requires_tools"] is True
    assert kwargs["required_tokens"] > 0


async def test_complete_with_fallback_exception_continues():
    """fallback provider 抛异常时继续尝试下一个(不中断)。"""
    router = FallbackRouter()
    router.configure("stepfun/step-3.7-flash", {
        "fallbacks": ["agnes/gpt-4o", "openai/gpt-4o-mini"],
    })

    ok_result = {"content": "ok", "model": "gpt-4o-mini", "usage": {}, "stub": False}
    with patch("app.core.llm_gateway.llm_gateway.complete", new_callable=AsyncMock, side_effect=[RuntimeError("conn error"), ok_result]):
        result = await router.complete_with_fallback(
            [{"role": "user", "content": "hi"}], "stepfun/step-3.7-flash"
        )

    assert result["content"] == "ok"


# --- complete() + FallbackRouter 集成测试 ---


async def test_complete_fallback_triggered_on_llm_error(clean_fallback_router, monkeypatch):
    """complete() 主 provider LLM_ERROR → FallbackRouter 接入 → fallback 成功。"""
    from app.core.config import settings
    monkeypatch.setattr(settings, "llm_providers", json.dumps({"stepfun": {"api_key": "sk-test", "api_base": "https://api.stepfun.com/step_plan/v1"}, "agnes": {"api_key": "sk-test-agnes", "api_base": "https://apihub.agnes-ai.com/v1"}}))

    clean_fallback_router.configure("stepfun/step-3.7-flash", {"fallbacks": ["agnes/gpt-4o"]})

    gw = LLMGateway()

    import sys
    from types import ModuleType
    fake_litellm = ModuleType("litellm")

    call_count = 0

    async def fake_acompletion(**kwargs):
        nonlocal call_count
        call_count += 1
        if call_count == 1:
            # primary 失败
            raise RuntimeError("timeout")

        # fallback 成功
        class FakeUsage:
            def model_dump(self):
                return {"prompt_tokens": 5, "completion_tokens": 3, "total_tokens": 8}

        class FakeMessage:
            content = "fallback response"

        class FakeChoice:
            message = FakeMessage()

        class FakeResponse:
            usage = FakeUsage()
            choices = [FakeChoice()]
            model = "gpt-4o"

        return FakeResponse()

    fake_litellm.acompletion = fake_acompletion
    fake_litellm.token_counter = lambda **kw: 10
    monkeypatch.setitem(sys.modules, "litellm", fake_litellm)

    result = await gw.complete(
        [{"role": "user", "content": "test"}],
        model="stepfun/step-3.7-flash",
    )

    assert result["content"] == "fallback response"
    assert result.get("fallback_used") is True
    assert result["fallback_primary"] == "stepfun/step-3.7-flash"
    assert call_count == 2  # primary 失败 + fallback 成功


async def test_complete_skip_fallback_prevents_recursion(clean_fallback_router, monkeypatch):
    """_skip_fallback=True 时即使 LLM_ERROR 也不触发 FallbackRouter(防递归)。"""
    from app.core.config import settings
    monkeypatch.setattr(settings, "llm_providers", json.dumps({"stepfun": {"api_key": "sk-test", "api_base": "https://api.stepfun.com/step_plan/v1"}}))

    # 即使配了 fallback,_skip_fallback=True 也不应触发
    clean_fallback_router.configure("stepfun/step-3.7-flash", {"fallbacks": ["agnes/gpt-4o"]})

    gw = LLMGateway()

    import sys
    from types import ModuleType
    fake_litellm = ModuleType("litellm")

    async def fake_acompletion(**kwargs):
        raise RuntimeError("should not retry")

    fake_litellm.acompletion = fake_acompletion
    monkeypatch.setitem(sys.modules, "litellm", fake_litellm)

    result = await gw.complete(
        [{"role": "user", "content": "test"}],
        model="stepfun/step-3.7-flash",
        _skip_fallback=True,
    )

    # 应返回错误,不触发 fallback
    assert result["error"] is True
    assert result["content"] == ""
    assert "should not retry" in result["error_message"]


async def test_complete_no_fallback_when_configs_empty(monkeypatch):
    """fallback_router._configs 为空时不触发 fallback(无配置)。"""
    from app.core.config import settings
    monkeypatch.setattr(settings, "llm_providers", json.dumps({"stepfun": {"api_key": "sk-test", "api_base": "https://api.stepfun.com/step_plan/v1"}}))

    # 确保全局 fallback_router 无配置
    saved = dict(fallback_router._configs)
    fallback_router._configs.clear()
    try:
        gw = LLMGateway()

        import sys
        from types import ModuleType
        fake_litellm = ModuleType("litellm")

        async def fake_acompletion(**kwargs):
            raise RuntimeError("primary down")

        fake_litellm.acompletion = fake_acompletion
        monkeypatch.setitem(sys.modules, "litellm", fake_litellm)

        result = await gw.complete(
            [{"role": "user", "content": "test"}],
            model="stepfun/step-3.7-flash",
        )

        # 无 fallback 配置 → 直接返回错误
        assert result["error"] is True
        assert "primary down" in result["error_message"]
    finally:
        fallback_router._configs.clear()
        fallback_router._configs.update(saved)


async def test_complete_fallback_all_providers_fail(clean_fallback_router, monkeypatch):
    """primary + 所有 fallback 都失败 → 返回错误(不无限递归)。"""
    from app.core.config import settings
    monkeypatch.setattr(settings, "llm_providers", json.dumps({"stepfun": {"api_key": "sk-test", "api_base": "https://api.stepfun.com/step_plan/v1"}, "agnes": {"api_key": "sk-test-agnes", "api_base": "https://apihub.agnes-ai.com/v1"}}))

    clean_fallback_router.configure("stepfun/step-3.7-flash", {"fallbacks": ["agnes/gpt-4o"]})

    gw = LLMGateway()

    import sys
    from types import ModuleType
    fake_litellm = ModuleType("litellm")

    async def fake_acompletion(**kwargs):
        raise RuntimeError("all down")

    fake_litellm.acompletion = fake_acompletion
    fake_litellm.token_counter = lambda **kw: 10
    monkeypatch.setitem(sys.modules, "litellm", fake_litellm)

    result = await gw.complete(
        [{"role": "user", "content": "test"}],
        model="stepfun/step-3.7-flash",
    )

    # primary 失败 → fallback 也失败 → 返回错误(不递归)
    assert result["error"] is True
    assert result["content"] == ""


# --- astream() + FallbackRouter 集成测试 ---


async def test_astream_fallback_when_no_chunks_sent(clean_fallback_router, monkeypatch):
    """astream 原生适配器路径在发送任何 chunk 前失败 → fallback 触发 → 拆成 chunk 产出。

    2026-08-22 修复:astream 的 stepfun 厂商原生适配器路径此前直接透传 error 事件,
    完全绕过 FallbackRouter(默认模型流式失败零兜底)。生产代码已对齐 LiteLLM
    路径契约。本测试 mock LLMGateway._get_provider 返回受控 FakeNativeProvider
    (astream 立即 yield error 事件,避免真实 httpx 请求);fallback 的
    complete_with_fallback 走 agnes/gpt-4o 的 LiteLLM 路径,由 mock litellm 支撑。
    """
    from unittest.mock import AsyncMock

    from app.core.config import settings
    monkeypatch.setattr(settings, "llm_providers", json.dumps({"stepfun": {"api_key": "sk-test", "api_base": "https://api.stepfun.com/step_plan/v1"}, "agnes": {"api_key": "sk-test-agnes", "api_base": "https://apihub.agnes-ai.com/v1"}}))

    clean_fallback_router.configure("stepfun/step-3.7-flash", {"fallbacks": ["agnes/gpt-4o"]})

    gw = LLMGateway()

    class FakeNativeProvider:
        """受控原生适配器:astream 立即失败(未发任何 chunk)。"""
        def astream(self, messages, model, *, tools=None, **kwargs):
            async def _gen():
                yield {"type": "error", "message": "stream timeout"}
            return _gen()

    monkeypatch.setattr(LLMGateway, "_get_provider", AsyncMock(return_value=FakeNativeProvider()))

    import sys
    from types import ModuleType
    fake_litellm = ModuleType("litellm")

    async def fake_acompletion(**kwargs):
        # fallback complete(非流式,agnes/gpt-4o 走 LiteLLM 路径)调用成功
        class FakeUsage:
            def model_dump(self):
                return {"prompt_tokens": 5, "completion_tokens": 5, "total_tokens": 10}

        class FakeMessage:
            content = "fallback stream content"

        class FakeChoice:
            message = FakeMessage()

        class FakeResponse:
            usage = FakeUsage()
            choices = [FakeChoice()]
            model = "gpt-4o"

        return FakeResponse()

    fake_litellm.acompletion = fake_acompletion
    fake_litellm.token_counter = lambda **kw: 10
    monkeypatch.setitem(sys.modules, "litellm", fake_litellm)

    events = [e async for e in gw.astream(
        [{"role": "user", "content": "hi"}],
        model="stepfun/step-3.7-flash",
    )]

    # 应有 fallback 通知 + chunk 事件 + done 事件(来自 fallback)
    fallback_events = [e for e in events if e["type"] == "fallback"]
    chunk_events = [e for e in events if e["type"] == "chunk"]
    done_events = [e for e in events if e["type"] == "done"]
    assert len(fallback_events) == 1
    assert fallback_events[0]["primary_model"] == "stepfun/step-3.7-flash"
    assert fallback_events[0]["backup_model"] == "gpt-4o"
    assert len(chunk_events) > 0
    assert len(done_events) == 1
    # chunk 拼接应为 fallback content
    full_content = "".join(e["content"] for e in chunk_events)
    assert full_content == "fallback stream content"
    # done 事件标记 fallback_used
    assert done_events[0].get("fallback_used") is True
    assert done_events[0].get("fallback_primary") == "stepfun/step-3.7-flash"


async def test_astream_no_fallback_when_chunks_already_sent(clean_fallback_router, monkeypatch):
    """astream 已发送 chunk 后失败 → 不触发 fallback(已发送 chunk 不可撤回)。

    2026-08-22 修正:改用 agnes/gpt-4o 模型走 LiteLLM 路径(stepfun/* 必走厂商
    原生适配器路径,旧版用 stepfun 模型实际打真实 httpx 401,mock 场景错位)。
    本测试守护 LiteLLM 路径的 partial_done 中断契约。
    """
    from app.core.config import settings
    monkeypatch.setattr(settings, "llm_providers", json.dumps({"stepfun": {"api_key": "sk-test", "api_base": "https://api.stepfun.com/step_plan/v1"}, "agnes": {"api_key": "sk-test-agnes", "api_base": "https://apihub.agnes-ai.com/v1"}}))

    clean_fallback_router.configure("agnes/gpt-4o", {"fallbacks": ["stepfun/step-3.7-flash"]})

    gw = LLMGateway()

    import sys
    from types import ModuleType
    fake_litellm = ModuleType("litellm")

    # 构造一个先 yield 一个 chunk 再抛异常的 async generator
    class FakeDelta:
        def __init__(self, content):
            self.content = content
            self.reasoning_content = None

    class FakeChunk:
        def __init__(self, content):
            self.choices = [type("obj", (object,), {"delta": FakeDelta(content)})()]
            self.usage = None
            self.model = "gpt-4o"

    class FakeStreamThatFails:
        """先 yield 一个 chunk,再抛异常(模拟中途断流)。"""
        def __aiter__(self):
            return self._gen()

        async def _gen(self):
            yield FakeChunk("partial response")
            raise RuntimeError("mid-stream disconnect")

    async def fake_acompletion(**kwargs):
        if kwargs.get("stream"):
            return FakeStreamThatFails()
        # fallback complete(不应被调用)
        class FakeResponse:
            class _U:
                @staticmethod
                def model_dump():
                    return {"prompt_tokens": 1, "completion_tokens": 1, "total_tokens": 2}
            usage = _U()
            choices = [type("obj", (object,), {"message": type("obj", (object,), {"content": "SHOULD NOT BE USED"})()})()]
            model = "step-3.7-flash"
        return FakeResponse()

    fake_litellm.acompletion = fake_acompletion
    fake_litellm.token_counter = lambda **kw: 10
    monkeypatch.setitem(sys.modules, "litellm", fake_litellm)

    events = [e async for e in gw.astream(
        [{"role": "user", "content": "hi"}],
        model="agnes/gpt-4o",
    )]

    # 应有 1 个 chunk(已发送的 partial)+ 1 个 partial_done(流式中断标记,不触发 fallback)
    # 阶段3主体(2026-07-26):生产代码 llm_gateway.py 在流式中断时
    # yield partial_done 事件(避免半截内容 + error 混淆),测试断言对齐此契约
    chunk_events = [e for e in events if e["type"] == "chunk"]
    partial_done_events = [e for e in events if e["type"] == "partial_done"]
    assert len(chunk_events) == 1
    assert chunk_events[0]["content"] == "partial response"
    assert len(partial_done_events) == 1
    assert partial_done_events[0]["reason"] == "stream_interrupted"
    # 不应有 fallback_used 标记的 done 事件
    done_events = [e for e in events if e["type"] == "done"]
    assert len(done_events) == 0


async def test_astream_native_error_after_chunk_no_fallback(clean_fallback_router, monkeypatch):
    """原生适配器路径已发 chunk 后 error → 透传 error,不触发 fallback(2026-08-22 契约)。

    覆盖 _astream_fallback_events 集成点 native_sent_content 分支:原生 provider
    先 yield chunk 再 yield error 时,已发送内容不可撤回,error 直接透传。
    """
    from unittest.mock import AsyncMock

    from app.core.config import settings
    monkeypatch.setattr(settings, "llm_providers", json.dumps({"stepfun": {"api_key": "sk-test", "api_base": "https://api.stepfun.com/step_plan/v1"}, "agnes": {"api_key": "sk-test-agnes", "api_base": "https://apihub.agnes-ai.com/v1"}}))

    clean_fallback_router.configure("stepfun/step-3.7-flash", {"fallbacks": ["agnes/gpt-4o"]})

    gw = LLMGateway()

    class FakeNativeProvider:
        """受控原生适配器:先发 1 个 chunk,再发 error(模拟中途断流)。"""
        def astream(self, messages, model, *, tools=None, **kwargs):
            async def _gen():
                yield {"type": "chunk", "content": "partial native"}
                yield {"type": "error", "message": "mid-stream native disconnect"}
            return _gen()

    monkeypatch.setattr(LLMGateway, "_get_provider", AsyncMock(return_value=FakeNativeProvider()))

    import sys
    from types import ModuleType
    fake_litellm = ModuleType("litellm")

    async def fake_acompletion(**kwargs):
        raise AssertionError("fallback 不应被调用(已发送 chunk 不可撤回)")

    fake_litellm.acompletion = fake_acompletion
    monkeypatch.setitem(sys.modules, "litellm", fake_litellm)

    events = [e async for e in gw.astream(
        [{"role": "user", "content": "hi"}],
        model="stepfun/step-3.7-flash",
    )]

    # chunk 透传 + error 透传;无 fallback 通知 / 无 fallback done
    chunk_events = [e for e in events if e["type"] == "chunk"]
    error_events = [e for e in events if e["type"] == "error"]
    fallback_events = [e for e in events if e["type"] == "fallback"]
    done_events = [e for e in events if e["type"] == "done"]
    assert len(chunk_events) == 1
    assert chunk_events[0]["content"] == "partial native"
    assert len(error_events) == 1
    assert "mid-stream native disconnect" in error_events[0]["message"]
    assert len(fallback_events) == 0
    assert len(done_events) == 0


async def test_astream_native_error_after_chunk_records_error_not_success(
    clean_fallback_router, monkeypatch
):
    """AIS-002:已发 chunk 后上游报 error 仍是失败。

    旧实现把它当"正常耗尽"记 status=ok 并落 success 流水,失败请求被计入
    可用性/健康度与成本口径。修后必须只记 error、不写 success 行。
    """
    from unittest.mock import AsyncMock

    from app.core.config import settings
    monkeypatch.setattr(settings, "llm_providers", json.dumps({"stepfun": {"api_key": "sk-test", "api_base": "https://api.stepfun.com/step_plan/v1"}}))

    clean_fallback_router.configure("stepfun/step-3.7-flash", {"fallbacks": ["agnes/gpt-4o"]})

    gw = LLMGateway()

    class FakeNativeProvider:
        """受控原生适配器:先发 chunk,再报 error(模拟中途断流)。"""
        def astream(self, messages, model, *, tools=None, **kwargs):
            async def _gen():
                yield {"type": "chunk", "content": "partial native"}
                yield {"type": "error", "message": "mid-stream native disconnect"}
            return _gen()

    monkeypatch.setattr(LLMGateway, "_get_provider", AsyncMock(return_value=FakeNativeProvider()))

    import sys
    from types import ModuleType
    fake_litellm = ModuleType("litellm")

    async def fake_acompletion(**kwargs):
        raise AssertionError("已发送 chunk 后 error 不应触发 fallback")

    fake_litellm.acompletion = fake_acompletion
    fake_litellm.token_counter = lambda **kw: 10
    monkeypatch.setitem(sys.modules, "litellm", fake_litellm)

    outcomes: list[dict] = []
    logs: list[dict] = []
    monkeypatch.setattr(
        "app.core.llm_gateway.record_llm_outcome",
        lambda provider, model, **kw: outcomes.append({"provider": provider, "model": model, **kw}),
    )
    monkeypatch.setattr(
        "app.core.llm_gateway._emit_llm_call_log",
        lambda **kw: logs.append(kw),
    )

    events = [e async for e in gw.astream(
        [{"role": "user", "content": "hi"}],
        model="stepfun/step-3.7-flash",
    )]

    assert [e["content"] for e in events if e["type"] == "chunk"] == ["partial native"]
    assert [e for e in events if e["type"] == "error"]
    assert not [e for e in events if e["type"] == "done"]

    assert [o["status"] for o in outcomes] == ["error"], (
        f"失败流被记成 {[o['status'] for o in outcomes]}"
    )
    assert [lg["status"] for lg in logs] == ["error"], (
        f"失败流流水应为单条 error,实得 {[lg['status'] for lg in logs]}"
    )
    assert "mid-stream native disconnect" in str(logs[0].get("error_message", ""))


async def test_complete_native_non_provider_exception_falls_back_to_litellm(
    clean_fallback_router, monkeypatch
):
    """AIS-065:原生适配器抛非 ProviderError(httpx/JSON/取值错误)也必须降级 LiteLLM。

    旧实现只捕 ProviderError,其余异常直接冒到路由层 500,带 tools 的
    function calling 主路径整条失效(且没有任何 fallback 记录)。
    """
    from unittest.mock import AsyncMock

    from app.core.config import settings
    monkeypatch.setattr(settings, "llm_providers", json.dumps({"stepfun": {"api_key": "sk-test", "api_base": "https://api.stepfun.com/step_plan/v1"}}))

    clean_fallback_router.configure("stepfun/step-3.7-flash", {})

    gw = LLMGateway()

    class FakeNativeProvider:
        async def complete(self, messages, model, *, tools=None, **kwargs):
            raise RuntimeError("native adapter boom (not ProviderError)")

    monkeypatch.setattr(LLMGateway, "_get_provider", AsyncMock(return_value=FakeNativeProvider()))

    import sys
    from types import ModuleType
    fake_litellm = ModuleType("litellm")
    calls: list[dict] = []

    async def fake_acompletion(**kwargs):
        calls.append(kwargs)

        class FakeUsage:
            def model_dump(self):
                return {"prompt_tokens": 4, "completion_tokens": 2, "total_tokens": 6}

        class FakeMessage:
            content = "litellm fallback content"

        class FakeChoice:
            message = FakeMessage()

        class FakeResponse:
            usage = FakeUsage()
            choices = [FakeChoice()]
            model = "stepfun/step-3.7-flash"

        return FakeResponse()

    fake_litellm.acompletion = fake_acompletion
    fake_litellm.token_counter = lambda **kw: 10
    monkeypatch.setitem(sys.modules, "litellm", fake_litellm)

    result = await gw.complete(
        [{"role": "user", "content": "用工具查天气"}],
        model="stepfun/step-3.7-flash",
        tools=[{
            "type": "function",
            "function": {
                "name": "get_weather",
                "parameters": {"type": "object", "properties": {}},
            },
        }],
    )

    assert len(calls) >= 1, "原生适配器非 ProviderError 后未降级 LiteLLM(AIS-065)"
    assert result["content"] == "litellm fallback content"


async def test_astream_no_fallback_when_configs_empty(monkeypatch):
    """astream 失败但无 fallback 配置 → 直接 yield error(不尝试 fallback)。

    2026-08-22 修正:改用 agnes/gpt-4o 模型走 LiteLLM 路径(stepfun/* 必走厂商
    原生适配器路径,旧版用 stepfun 模型实际打真实 httpx 401,mock 场景错位)。
    """
    from app.core.config import settings
    monkeypatch.setattr(settings, "llm_providers", json.dumps({"agnes": {"api_key": "sk-test-agnes", "api_base": "https://apihub.agnes-ai.com/v1"}}))

    saved = dict(fallback_router._configs)
    saved_defaults = list(fallback_router._default_fallbacks)
    fallback_router._configs.clear()
    # 2026-12-04 立:出厂默认兜底链默认开启,"无 fallback 配置"要连默认链一起关,
    # 否则会真的去试 pollinations/agnes 并 yield 兜底结果。
    fallback_router._default_fallbacks = []
    try:
        gw = LLMGateway()

        import sys
        from types import ModuleType
        fake_litellm = ModuleType("litellm")

        async def fake_acompletion(**kwargs):
            raise RuntimeError("stream failed")

        fake_litellm.acompletion = fake_acompletion
        monkeypatch.setitem(sys.modules, "litellm", fake_litellm)

        events = [e async for e in gw.astream(
            [{"role": "user", "content": "hi"}],
            model="agnes/gpt-4o",
        )]

        # 鍙簲鏈?error 浜嬩欢
        events = [e for e in events if e.get("type") != "usage_estimate"]
        assert len(events) == 1
        assert events[0]["type"] == "error"
        assert "stream failed" in events[0]["message"]
    finally:
        fallback_router._configs.clear()
        fallback_router._configs.update(saved)
        fallback_router._default_fallbacks = saved_defaults


# ════════════════════════════════════════════════════════════════════════
# structured_completion (G2 字典化闭环)
# ════════════════════════════════════════════════════════════════════════

import json
from typing import Any


def _complete_ok(content: str) -> dict[str, Any]:
    """构造 complete() 成功响应的辅助函数。"""
    return {
        "content": content,
        "model": "gpt-4o-mini",
        "usage": {"prompt_tokens": 10, "completion_tokens": 20, "total_tokens": 30},
        "stub": False,
        "error": False,
    }


def _complete_error(message: str = "LLM down") -> dict[str, Any]:
    """构造 complete() 错误响应的辅助函数。"""
    return {
        "content": "",
        "model": "gpt-4o-mini",
        "usage": {},
        "stub": False,
        "error": True,
        "error_message": message,
    }


SAMPLE_SCHEMA: dict[str, Any] = {
    "type": "object",
    "properties": {
        "name": {"type": "string"},
        "age": {"type": "integer"},
    },
    "required": ["name", "age"],
    "additionalProperties": False,
}


class TestStructuredCompletionSuccess:
    @pytest.mark.asyncio
    async def test_returns_parsed_dict_on_valid_json(self, monkeypatch):
        """有效 JSON + 满足 schema → 返回解析后的 dict。"""
        from app.core.llm_gateway import LLMGateway

        gw = LLMGateway()
        monkeypatch.setattr(
            gw,
            "complete",
            AsyncMock(return_value=_complete_ok(json.dumps({"name": "Alice", "age": 30}))),
        )

        result = await gw.structured_completion(
            [{"role": "user", "content": "hi"}],
            schema=SAMPLE_SCHEMA,
        )

        assert result == {"name": "Alice", "age": 30}
        assert "error" not in result
        # 验证 response_format 透传
        call_kwargs = gw.complete.call_args.kwargs
        assert "response_format" in call_kwargs
        assert call_kwargs["response_format"]["type"] == "json_schema"
        assert call_kwargs["response_format"]["json_schema"]["schema"] == SAMPLE_SCHEMA
        assert call_kwargs["response_format"]["json_schema"]["name"] == "structured_response"
        assert call_kwargs["response_format"]["json_schema"]["strict"] is True

    @pytest.mark.asyncio
    async def test_custom_schema_name(self, monkeypatch):
        """schema_name 参数透传到 response_format。"""
        from app.core.llm_gateway import LLMGateway

        gw = LLMGateway()
        monkeypatch.setattr(
            gw,
            "complete",
            AsyncMock(return_value=_complete_ok(json.dumps({"name": "Bob", "age": 25}))),
        )

        await gw.structured_completion(
            [{"role": "user", "content": "hi"}],
            schema=SAMPLE_SCHEMA,
            schema_name="custom_schema",
        )

        assert gw.complete.call_args.kwargs["response_format"]["json_schema"]["name"] == "custom_schema"

    @pytest.mark.asyncio
    async def test_owner_uuid_passed_through(self, monkeypatch):
        """owner_uuid 参数透传给 complete()。"""
        from app.core.llm_gateway import LLMGateway

        gw = LLMGateway()
        monkeypatch.setattr(
            gw,
            "complete",
            AsyncMock(return_value=_complete_ok(json.dumps({"name": "X", "age": 1}))),
        )

        await gw.structured_completion(
            [{"role": "user", "content": "hi"}],
            schema=SAMPLE_SCHEMA,
            owner_uuid="user-123",
        )

        assert gw.complete.call_args.kwargs["owner_uuid"] == "user-123"

    @pytest.mark.asyncio
    async def test_model_passed_through(self, monkeypatch):
        """model 参数透传给 complete()。"""
        from app.core.llm_gateway import LLMGateway

        gw = LLMGateway()
        monkeypatch.setattr(
            gw,
            "complete",
            AsyncMock(return_value=_complete_ok(json.dumps({"name": "X", "age": 1}))),
        )

        await gw.structured_completion(
            [{"role": "user", "content": "hi"}],
            schema=SAMPLE_SCHEMA,
            model="gpt-4o",
        )

        assert gw.complete.call_args.kwargs["model"] == "gpt-4o"


class TestStructuredCompletionValidation:
    @pytest.mark.asyncio
    async def test_missing_required_field_returns_error(self, monkeypatch):
        """缺 required 字段 → 返回 error dict(无 retry 时直接失败)。"""
        from app.core.llm_gateway import LLMGateway

        gw = LLMGateway()
        monkeypatch.setattr(
            gw,
            "complete",
            AsyncMock(return_value=_complete_ok(json.dumps({"name": "Alice"}))),  # 缺 age
        )

        result = await gw.structured_completion(
            [{"role": "user", "content": "hi"}],
            schema=SAMPLE_SCHEMA,
        )

        assert result.get("error") is True
        assert "missing required fields" in result["error_message"]
        assert "age" in result["error_message"]

    @pytest.mark.asyncio
    async def test_extra_field_with_additional_properties_false(self, monkeypatch):
        """additionalProperties: False 时多出字段 → 返回 error dict。"""
        from app.core.llm_gateway import LLMGateway

        gw = LLMGateway()
        monkeypatch.setattr(
            gw,
            "complete",
            AsyncMock(return_value=_complete_ok(json.dumps(
                {"name": "Alice", "age": 30, "extra_field": "x"}
            ))),
        )

        result = await gw.structured_completion(
            [{"role": "user", "content": "hi"}],
            schema=SAMPLE_SCHEMA,
        )

        assert result.get("error") is True
        assert "unexpected fields" in result["error_message"]

    @pytest.mark.asyncio
    async def test_extra_field_allowed_when_additional_properties_true(self, monkeypatch):
        """additionalProperties 未指定(False 或缺失)时多出字段被允许(本次实现:仅 strict False 校验)。"""
        from app.core.llm_gateway import LLMGateway

        gw = LLMGateway()
        # schema 缺 additionalProperties → 不强制额外字段校验
        schema_no_strict = {
            "type": "object",
            "properties": {"name": {"type": "string"}},
            "required": ["name"],
        }
        monkeypatch.setattr(
            gw,
            "complete",
            AsyncMock(return_value=_complete_ok(json.dumps({"name": "Alice", "extra": "ok"}))),
        )

        result = await gw.structured_completion(
            [{"role": "user", "content": "hi"}],
            schema=schema_no_strict,
        )

        assert result == {"name": "Alice", "extra": "ok"}

    @pytest.mark.asyncio
    async def test_invalid_json_returns_error(self, monkeypatch):
        """LLM 返回非 JSON 文本 → 返回 error dict。"""
        from app.core.llm_gateway import LLMGateway

        gw = LLMGateway()
        monkeypatch.setattr(
            gw,
            "complete",
            AsyncMock(return_value=_complete_ok("not json at all")),
        )

        result = await gw.structured_completion(
            [{"role": "user", "content": "hi"}],
            schema=SAMPLE_SCHEMA,
        )

        assert result.get("error") is True
        assert "JSON 解析失败" in result["error_message"]

    @pytest.mark.asyncio
    async def test_empty_content_returns_error(self, monkeypatch):
        """LLM 返回空 content → 返回 error dict。"""
        from app.core.llm_gateway import LLMGateway

        gw = LLMGateway()
        monkeypatch.setattr(gw, "complete", AsyncMock(return_value=_complete_ok("")))

        result = await gw.structured_completion(
            [{"role": "user", "content": "hi"}],
            schema=SAMPLE_SCHEMA,
        )

        assert result.get("error") is True
        assert "空内容" in result["error_message"]

    @pytest.mark.asyncio
    async def test_top_level_not_object_returns_error(self, monkeypatch):
        """LLM 返回顶层 array/非 dict → 返回 error dict。"""
        from app.core.llm_gateway import LLMGateway

        gw = LLMGateway()
        monkeypatch.setattr(
            gw,
            "complete",
            AsyncMock(return_value=_complete_ok(json.dumps([1, 2, 3]))),
        )

        result = await gw.structured_completion(
            [{"role": "user", "content": "hi"}],
            schema=SAMPLE_SCHEMA,
        )

        assert result.get("error") is True
        assert "顶层非 object" in result["error_message"]


class TestStructuredCompletionError:
    @pytest.mark.asyncio
    async def test_complete_error_returns_error_dict(self, monkeypatch):
        """complete() 返回 error → 直接透传 error dict(max_retries=0 时不重试)。"""
        from app.core.llm_gateway import LLMGateway

        gw = LLMGateway()
        monkeypatch.setattr(
            gw,
            "complete",
            AsyncMock(return_value=_complete_error("upstream down")),
        )

        result = await gw.structured_completion(
            [{"role": "user", "content": "hi"}],
            schema=SAMPLE_SCHEMA,
            max_retries=0,
        )

        assert result.get("error") is True
        assert "upstream down" in result["error_message"]
        # max_retries=0 → 只调用 1 次
        assert gw.complete.call_count == 1

    @pytest.mark.asyncio
    async def test_complete_error_retries_then_fails(self, monkeypatch):
        """complete() 持续返回 error + max_retries=1 → 调 2 次后返回 error dict。"""
        from app.core.llm_gateway import LLMGateway

        gw = LLMGateway()
        monkeypatch.setattr(
            gw,
            "complete",
            AsyncMock(return_value=_complete_error("upstream down")),
        )

        result = await gw.structured_completion(
            [{"role": "user", "content": "hi"}],
            schema=SAMPLE_SCHEMA,
            max_retries=1,
        )

        assert result.get("error") is True
        assert gw.complete.call_count == 2


class TestStructuredCompletionRetry:
    @pytest.mark.asyncio
    async def test_retry_on_invalid_json_then_success(self, monkeypatch):
        """第 1 次返回非 JSON,第 2 次返回有效 JSON → 重试后成功。"""
        from app.core.llm_gateway import LLMGateway

        gw = LLMGateway()
        monkeypatch.setattr(
            gw,
            "complete",
            AsyncMock(side_effect=[
                _complete_ok("not json"),
                _complete_ok(json.dumps({"name": "Alice", "age": 30})),
            ]),
        )

        result = await gw.structured_completion(
            [{"role": "user", "content": "hi"}],
            schema=SAMPLE_SCHEMA,
            max_retries=1,
        )

        assert result == {"name": "Alice", "age": 30}
        assert gw.complete.call_count == 2

    @pytest.mark.asyncio
    async def test_retry_exhausted_returns_error(self, monkeypatch):
        """重试次数用尽仍失败 → 返回 error dict。"""
        from app.core.llm_gateway import LLMGateway

        gw = LLMGateway()
        monkeypatch.setattr(
            gw,
            "complete",
            AsyncMock(side_effect=[
                _complete_ok("not json 1"),
                _complete_ok("not json 2"),
            ]),
        )

        result = await gw.structured_completion(
            [{"role": "user", "content": "hi"}],
            schema=SAMPLE_SCHEMA,
            max_retries=1,
        )

        assert result.get("error") is True
        assert gw.complete.call_count == 2

    @pytest.mark.asyncio
    async def test_no_retry_when_max_retries_zero(self, monkeypatch):
        """max_retries=0 → 只调用 1 次。"""
        from app.core.llm_gateway import LLMGateway

        gw = LLMGateway()
        monkeypatch.setattr(
            gw,
            "complete",
            AsyncMock(return_value=_complete_ok("not json")),
        )

        result = await gw.structured_completion(
            [{"role": "user", "content": "hi"}],
            schema=SAMPLE_SCHEMA,
            max_retries=0,
        )

        assert result.get("error") is True
        assert gw.complete.call_count == 1


# ════════════════════════════════════════════════════════════════════════
# G2 收尾回归测试:验证 4 处 complete() 调用点不应迁移到 structured_completion()
#
# 评估结论(2026-07-26):
#   - L916  (structured_completion 内部)   → 不能迁移(无限递归)
#   - L1011 (astream stub 模式分块)         → 不能迁移(流式文本,非结构化)
#   - L1284/L1304 (MoARouter MoA 聚合)     → 不能迁移(自然语言综合,无 schema)
#   - L1350 (FallbackRouter 故障转移)       → 不能迁移(通用 failover,需保留 complete 返回 shape)
#
# 以下测试以可执行代码形式锁住上述决策,防止未来误迁移。
# ════════════════════════════════════════════════════════════════════════

from app.core.llm_gateway import MoARouter


class TestMoARouterUsesCompleteNotStructured:
    """MoARouter(L1284/L1304)必须走 llm_gateway.complete(),不能迁移到 structured_completion()。

    理由:MoA 是自然语言综合(proposers 出文本方案 → aggregator 综合文本答案),
    无 schema 可强制,且调用方期望返回 {"content": str, ...} shape 与 complete() 一致。
    """

    def test_register_and_list_preset(self):
        """register_preset 存储 preset,list_presets 取回列表。"""
        router = MoARouter()
        preset = {
            "models": [
                {"role": "proposer", "model": "gpt-4o"},
                {"role": "aggregator", "model": "claude-3-opus"},
            ],
        }
        router.register_preset("test-preset", preset)
        presets = router.list_presets()
        assert preset in presets

    async def test_preset_not_found_returns_error(self):
        """未注册的 preset → 返回 error dict(不调用 LLM)。"""
        router = MoARouter()
        result = await router.complete(
            [{"role": "user", "content": "hi"}], "nonexistent-preset"
        )
        assert result["error"]
        assert "preset not found" in result["error"]
        assert result["content"] == ""

    async def test_no_proposer_returns_error(self):
        """preset 无 role=proposer 模型 → 返回 error(不调用 LLM)。"""
        router = MoARouter()
        router.register_preset("empty-preset", {
            "models": [{"role": "aggregator", "model": "gpt-4o"}],
        })
        result = await router.complete(
            [{"role": "user", "content": "hi"}], "empty-preset"
        )
        assert result["error"]
        assert "no proposer" in result["error"]

    async def test_no_aggregator_returns_first_successful_proposal(self):
        """无 aggregator 时返回第一个非异常的 proposer 方案(走 complete 而非 structured_completion)。"""
        router = MoARouter()
        router.register_preset("no-agg", {
            "models": [
                {"role": "proposer", "model": "gpt-4o"},
                {"role": "proposer", "model": "claude-3-opus"},
            ],
        })

        ok_result = {"content": "first ok", "model": "gpt-4o", "usage": {}, "stub": False}
        with patch(
            "app.core.llm_gateway.llm_gateway.complete",
            new_callable=AsyncMock,
            return_value=ok_result,
        ) as mock_complete:
            result = await router.complete(
                [{"role": "user", "content": "hi"}], "no-agg"
            )

        assert result["content"] == "first ok"
        # 2 个 proposer 并行调用 complete
        assert mock_complete.call_count == 2
        # 关键断言:走的是 complete()(被 mock),证明 L1284 用 complete 而非 structured_completion
        # 若迁移到 structured_completion,mock 拦截不到 complete 调用 → call_count == 0 → 测试失败
        assert mock_complete.call_count > 0

    async def test_aggregator_combines_proposals_via_complete(self):
        """有 aggregator 时:proposers 出方案 → aggregator 综合(两次都走 complete)。

        锁住 L1284 + L1304 决策:均使用 llm_gateway.complete() 而非 structured_completion()。
        """
        router = MoARouter()
        router.register_preset("with-agg", {
            "models": [
                {"role": "proposer", "model": "gpt-4o"},
                {"role": "proposer", "model": "claude-3-opus"},
                {"role": "aggregator", "model": "gemini-1.5-pro"},
            ],
        })

        proposal_a = {"content": "答案 A", "model": "gpt-4o", "usage": {}, "stub": False}
        proposal_b = {"content": "答案 B", "model": "claude-3-opus", "usage": {}, "stub": False}
        aggregated = {"content": "综合答案", "model": "gemini-1.5-pro", "usage": {}, "stub": False}

        with patch(
            "app.core.llm_gateway.llm_gateway.complete",
            new_callable=AsyncMock,
            side_effect=[proposal_a, proposal_b, aggregated],
        ) as mock_complete:
            result = await router.complete(
                [{"role": "user", "content": "hi"}], "with-agg"
            )

        assert result["content"] == "综合答案"
        # 2 个 proposer 并行 + 1 个 aggregator = 3 次 complete 调用
        assert mock_complete.call_count == 3
        # 第 3 次(aggregator)的 messages 应包含 proposal 拼接
        third_call_messages = mock_complete.call_args_list[2].args[0]
        assert any("答案 A" in m.get("content", "") for m in third_call_messages)
        assert any("答案 B" in m.get("content", "") for m in third_call_messages)
        # 第 3 次用 aggregator 模型
        assert mock_complete.call_args_list[2].kwargs["model"] == "gemini-1.5-pro"

    async def test_all_proposers_fail_returns_error(self):
        """所有 proposer 都返回 error → 返回 'all proposers failed'。"""
        router = MoARouter()
        router.register_preset("all-fail", {
            "models": [{"role": "proposer", "model": "gpt-4o"}],
        })

        fail_result = {"content": "", "error": True, "error_message": "down"}
        with patch(
            "app.core.llm_gateway.llm_gateway.complete",
            new_callable=AsyncMock,
            return_value=fail_result,
        ):
            result = await router.complete(
                [{"role": "user", "content": "hi"}], "all-fail"
            )

        # 无 aggregator → 取第一个非异常 → 但所有方案都 error → 返回 all proposers failed
        assert result["error"]
        assert "all proposers failed" in result["error"]

    async def test_exception_in_proposer_treated_as_failure(self):
        """proposer 抛异常(return_exceptions=True)→ 当作失败,不中断整体。"""
        router = MoARouter()
        router.register_preset("exc", {
            "models": [
                {"role": "proposer", "model": "gpt-4o"},
                {"role": "proposer", "model": "claude-3-opus"},
            ],
        })

        ok_result = {"content": "survivor", "model": "claude-3-opus", "usage": {}, "stub": False}
        with patch(
            "app.core.llm_gateway.llm_gateway.complete",
            new_callable=AsyncMock,
            side_effect=[RuntimeError("proposer 1 crashed"), ok_result],
        ):
            result = await router.complete(
                [{"role": "user", "content": "hi"}], "exc"
            )

        # 无 aggregator → 跳过异常方案,取第一个非异常方案
        assert result["content"] == "survivor"

    async def test_aggregator_all_proposals_empty_returns_error(self):
        """有 aggregator 但所有 proposer 内容为空 → 返回 'all proposers returned empty'。"""
        router = MoARouter()
        router.register_preset("empty-proposals", {
            "models": [
                {"role": "proposer", "model": "gpt-4o"},
                {"role": "aggregator", "model": "claude-3-opus"},
            ],
        })

        empty_result = {"content": "", "model": "gpt-4o", "usage": {}, "stub": False}
        with patch(
            "app.core.llm_gateway.llm_gateway.complete",
            new_callable=AsyncMock,
            return_value=empty_result,
        ) as mock_complete:
            result = await router.complete(
                [{"role": "user", "content": "hi"}], "empty-proposals"
            )

        assert result["error"]
        assert "all proposers returned empty" in result["error"]
        # 只调用了 proposer 阶段(1 次),未到 aggregator 阶段
        assert mock_complete.call_count == 1


class TestAstreamStubModeUsesCompleteNotStructured:
    """L1011:astream stub 模式分块必须走 self.complete(),不能迁移到 structured_completion()。

    理由:流式输出需要文本 content 切成 10 字符 chunk,structured_completion 返回
    解析后的 dict(无文本 content 概念),迁移会破坏流式语义。
    """

    async def test_astream_stub_uses_complete_not_structured(self, monkeypatch):
        """astream stub 模式调用 complete() 而非 structured_completion(),验证 content 被切成 chunk。"""
        from app.core.config import settings
        monkeypatch.setattr(
            settings,
            "llm_providers",
            json.dumps({"openai": {"api_key": ""}, "anthropic": {"api_key": ""}}),
        )

        gw = LLMGateway()

        # 跟踪 complete 与 structured_completion 的调用
        complete_calls = 0
        structured_calls = 0
        original_complete = gw.complete

        async def spy_complete(*args, **kwargs):
            nonlocal complete_calls
            complete_calls += 1
            return await original_complete(*args, **kwargs)

        async def spy_structured(*args, **kwargs):
            nonlocal structured_calls
            structured_calls += 1
            return {"error": True, "error_message": "should not be called"}

        monkeypatch.setattr(gw, "complete", spy_complete)
        monkeypatch.setattr(gw, "structured_completion", spy_structured)

        events = [e async for e in gw.astream([{"role": "user", "content": "hi"}])]

        # 必须调用 complete(),不能调用 structured_completion()
        assert complete_calls == 1, "astream stub 模式应调用 complete()"
        assert structured_calls == 0, "astream stub 模式不应调用 structured_completion()"
        # 验证 chunk + done
        assert any(e["type"] == "chunk" for e in events)
        assert events[-1]["type"] == "done"


class TestStructuredCompletionInternalUsesComplete:
    """L916:structured_completion 内部必须调用 self.complete() 而非自身(否则无限递归)。

    理由:structured_completion 是 complete() 的薄包装(加 response_format + schema 校验),
    L916 是其内部实现,迁移会导致无限递归。
    """

    @pytest.mark.asyncio
    async def test_structured_completion_calls_complete_with_response_format(self, monkeypatch):
        """structured_completion 内部调 complete() 并透传 response_format,不递归调自身。"""
        from app.core.llm_gateway import LLMGateway

        gw = LLMGateway()
        structured_calls = 0

        original_structured = gw.structured_completion

        async def spy_structured(*args, **kwargs):
            nonlocal structured_calls
            structured_calls += 1
            return await original_structured(*args, **kwargs)

        monkeypatch.setattr(gw, "structured_completion", spy_structured)
        monkeypatch.setattr(
            gw,
            "complete",
            AsyncMock(return_value=_complete_ok(json.dumps({"name": "Alice", "age": 30}))),
        )

        result = await gw.structured_completion(
            [{"role": "user", "content": "hi"}],
            schema=SAMPLE_SCHEMA,
            max_retries=0,
        )

        # 走 complete()(被 mock),structured_completion 外部只调 1 次(无递归)
        assert result == {"name": "Alice", "age": 30}
        assert structured_calls == 1, "structured_completion 不应递归调用自身"
        assert gw.complete.call_count == 1
        # response_format 必须透传(L916 内部行为)
        call_kwargs = gw.complete.call_args.kwargs
        assert call_kwargs["response_format"]["type"] == "json_schema"


# =============================================================================
# P3-3 OpenRouter 403 代理 + failover(2026-07-30 立)
# =============================================================================

import os

from app.core.llm_gateway import (
    _failover_openrouter_to_agnes,
    _is_openrouter_403_error,
    _openrouter_proxy_context,
)

# --- _is_openrouter_403_error ---


def test_is_openrouter_403_error_true_with_403_message():
    """openrouter/ 前缀 + 错误消息含 '403' → True(可 failover)。"""
    err = RuntimeError("OpenRouter returned 403 Forbidden")
    assert _is_openrouter_403_error("openrouter/llama-3.3-70b", err) is True


def test_is_openrouter_403_error_true_with_forbidden_message():
    """openrouter/ 前缀 + 错误消息含 'forbidden' → True。"""
    err = Exception("Access forbidden by WAF")
    assert _is_openrouter_403_error("openrouter/qwen/qwen3-235b", err) is True


def test_is_openrouter_403_error_true_with_access_denied_message():
    """openrouter/ 前缀 + 错误消息含 'access denied' → True。"""
    err = Exception("access denied")
    assert _is_openrouter_403_error("openrouter/gpt-4o", err) is True


def test_is_openrouter_403_error_false_non_openrouter_model():
    """非 openrouter/ 前缀 → False(不触发 failover)。"""
    err = RuntimeError("403 Forbidden")
    assert _is_openrouter_403_error("agnes/gpt-4o", err) is False
    assert _is_openrouter_403_error("stepfun/step-3.7-flash", err) is False


def test_is_openrouter_403_error_false_non_403_error():
    """openrouter/ 前缀但非 403 错误(如 timeout)→ False(不 failover)。"""
    err = RuntimeError("connection timeout")
    assert _is_openrouter_403_error("openrouter/llama-3.3-70b", err) is False


def test_is_openrouter_403_error_case_insensitive_model():
    """模型名大小写不敏感:OPENROUTER/ 也能识别。"""
    err = RuntimeError("403 Forbidden")
    assert _is_openrouter_403_error("OPENROUTER/llama-3.3-70b", err) is True


# --- _failover_openrouter_to_agnes ---


def test_failover_openrouter_to_agnes_converts_prefix():
    """openrouter/<model> → agnes/<model>(同模型换 provider)。"""
    result = _failover_openrouter_to_agnes("openrouter/llama-3.3-70b")
    assert result == "agnes/llama-3.3-70b"


def test_failover_openrouter_to_agnes_nested_model():
    """嵌套模型名 openrouter/deepseek/deepseek-v4 → agnes/deepseek/deepseek-v4。"""
    result = _failover_openrouter_to_agnes("openrouter/deepseek/deepseek-v4")
    assert result == "agnes/deepseek/deepseek-v4"


def test_failover_openrouter_to_agnes_non_openrouter_returns_none():
    """非 openrouter/ 前缀 → None(无法转换)。"""
    assert _failover_openrouter_to_agnes("agnes/gpt-4o") is None
    assert _failover_openrouter_to_agnes("stepfun/step-3.7-flash") is None


# --- _openrouter_proxy_context ---


async def test_openrouter_proxy_context_sets_env_var(monkeypatch):
    """openrouter/ 前缀 + 有 proxy_url → with 块内 HTTPS_PROXY/HTTP_PROXY 被设置。"""
    from app.core.config import settings
    monkeypatch.setattr(settings, "openrouter_proxy_url", "http://proxy.example.com:8080")
    monkeypatch.delenv("HTTPS_PROXY", raising=False)
    monkeypatch.delenv("HTTP_PROXY", raising=False)

    async with _openrouter_proxy_context("openrouter/llama-3.3-70b"):
        assert os.environ.get("HTTPS_PROXY") == "http://proxy.example.com:8080"
        assert os.environ.get("HTTP_PROXY") == "http://proxy.example.com:8080"
    # 退出后恢复(原值为 None → pop 掉)
    assert "HTTPS_PROXY" not in os.environ
    assert "HTTP_PROXY" not in os.environ


async def test_openrouter_proxy_context_restores_original_value(monkeypatch):
    """with 块退出后恢复原 HTTPS_PROXY 值(非 None 时还原)。"""
    from app.core.config import settings
    monkeypatch.setattr(settings, "openrouter_proxy_url", "http://new-proxy:8080")
    monkeypatch.setenv("HTTPS_PROXY", "http://original-proxy:9090")
    monkeypatch.setenv("HTTP_PROXY", "http://original-proxy:9090")

    async with _openrouter_proxy_context("openrouter/llama-3.3-70b"):
        assert os.environ.get("HTTPS_PROXY") == "http://new-proxy:8080"
    # 退出后恢复原值
    assert os.environ.get("HTTPS_PROXY") == "http://original-proxy:9090"
    assert os.environ.get("HTTP_PROXY") == "http://original-proxy:9090"


async def test_openrouter_proxy_context_non_openrouter_model_noop(monkeypatch):
    """非 openrouter/ 前缀 → 不设置代理(noop)。"""
    from app.core.config import settings
    monkeypatch.setattr(settings, "openrouter_proxy_url", "http://proxy:8080")
    monkeypatch.delenv("HTTPS_PROXY", raising=False)

    async with _openrouter_proxy_context("agnes/gpt-4o"):
        assert "HTTPS_PROXY" not in os.environ


async def test_openrouter_proxy_context_empty_proxy_url_noop(monkeypatch):
    """openrouter/ 前缀但 proxy_url 为空 → 不设置代理(走全局或直连)。"""
    from app.core.config import settings
    monkeypatch.setattr(settings, "openrouter_proxy_url", "")
    monkeypatch.delenv("HTTPS_PROXY", raising=False)

    async with _openrouter_proxy_context("openrouter/llama-3.3-70b"):
        assert "HTTPS_PROXY" not in os.environ


# --- complete() + OpenRouter 403 failover 集成测试 ---


async def test_complete_openrouter_403_failover_to_agnes(monkeypatch):
    """complete() openrouter/ 返回 403 → 自动 failover 到 agnes/<model>。"""
    from app.core.config import settings
    monkeypatch.setattr(settings, "llm_providers", json.dumps({
        "openrouter": {"api_key": "sk-or-test"},
        "agnes": {"api_key": "sk-agnes-test", "api_base": "https://apihub.agnes-ai.com/v1"},
    }))
    monkeypatch.setattr(settings, "openrouter_failover_to_agnes", True)

    gw = LLMGateway()
    _use_env_provider_resolution(monkeypatch)

    import sys
    from types import ModuleType
    fake_litellm = ModuleType("litellm")

    call_models: list[str] = []

    async def fake_acompletion(**kwargs):
        call_models.append(kwargs.get("model", ""))
        if kwargs.get("model", "").startswith("openrouter/"):
            raise RuntimeError("OpenRouter returned 403 Forbidden")
        # agnes 调用成功
        class FakeUsage:
            def model_dump(self):
                return {"prompt_tokens": 5, "completion_tokens": 3, "total_tokens": 8}

        class FakeMessage:
            content = "agnes fallback response"

        class FakeChoice:
            message = FakeMessage()

        class FakeResponse:
            usage = FakeUsage()
            choices = [FakeChoice()]
            model = "agnes/llama-3.3-70b"

        return FakeResponse()

    fake_litellm.acompletion = fake_acompletion
    monkeypatch.setitem(sys.modules, "litellm", fake_litellm)

    result = await gw.complete(
        [{"role": "user", "content": "test"}],
        model="openrouter/llama-3.3-70b",
    )

    # 第一次调 openrouter/(403 失败),第二次 failover 到 agnes/(成功)
    # 注意:agnes/llama-3.3-70b 经 _resolve_provider 转换为 openai/llama-3.3-70b
    # (OpenAI 兼容路由,_resolve_provider 对 agnes/ 前缀去前缀 + 加 openai/ 前缀)
    assert len(call_models) == 2
    assert call_models[0] == "openrouter/llama-3.3-70b"
    assert call_models[1] == "openai/llama-3.3-70b"
    # 返回 agnes 的响应
    assert result["content"] == "agnes fallback response"
    assert result["stub"] is False


async def test_complete_openrouter_403_failover_disabled(monkeypatch):
    """openrouter_failover_to_agnes=False → 不 failover,直接返回错误。"""
    from app.core.config import settings
    monkeypatch.setattr(settings, "llm_providers", json.dumps({
        "openrouter": {"api_key": "sk-or-test"},
        "agnes": {"api_key": "sk-agnes-test"},
    }))
    monkeypatch.setattr(settings, "openrouter_failover_to_agnes", False)

    gw = LLMGateway()
    _use_env_provider_resolution(monkeypatch)

    import sys
    from types import ModuleType
    fake_litellm = ModuleType("litellm")

    async def fake_acompletion(**kwargs):
        raise RuntimeError("403 Forbidden")

    fake_litellm.acompletion = fake_acompletion
    monkeypatch.setitem(sys.modules, "litellm", fake_litellm)

    result = await gw.complete(
        [{"role": "user", "content": "test"}],
        model="openrouter/llama-3.3-70b",
    )

    # 不 failover,直接返回错误
    assert result["error"] is True
    assert "403" in result["error_message"]


async def test_complete_openrouter_non_403_error_no_failover(monkeypatch):
    """openrouter/ 返回非 403 错误(如 timeout)→ 不触发 agnes failover。"""
    from app.core.config import settings
    monkeypatch.setattr(settings, "llm_providers", json.dumps({
        "openrouter": {"api_key": "sk-or-test"},
        "agnes": {"api_key": "sk-agnes-test"},
    }))
    monkeypatch.setattr(settings, "openrouter_failover_to_agnes", True)

    gw = LLMGateway()
    _use_env_provider_resolution(monkeypatch)

    import sys
    from types import ModuleType
    fake_litellm = ModuleType("litellm")

    call_count = 0

    async def fake_acompletion(**kwargs):
        nonlocal call_count
        call_count += 1
        raise RuntimeError("connection timeout")

    fake_litellm.acompletion = fake_acompletion
    monkeypatch.setitem(sys.modules, "litellm", fake_litellm)

    # 2026-12-04 立:关掉出厂默认兜底链,否则 pollinations/agnes 兜底也会计数,
    # 就分不清"非 403 没换 agnes"和"兜底链在跑"。
    monkeypatch.setattr(fallback_router, "_default_fallbacks", [])
    monkeypatch.setattr(fallback_router, "_configs", {})

    result = await gw.complete(
        [{"role": "user", "content": "test"}],
        model="openrouter/llama-3.3-70b",
    )

    # 非 403 错误不触发 agnes failover(只调 1 次)
    assert call_count == 1
    assert result["error"] is True


# =============================================================================
# BYOK ai-service 侧链路验证(2026-07-30 立,零成本引流路径 1)
# _resolve_from_db BYOK 解析:用户私有配置(owner_uuid=userId)优先 + AES 解密 + 模型前缀映射
# =============================================================================

import base64

from app.core.config import settings
from app.core.llm_gateway import _resolve_from_db

# 测试用加密密钥(32 字符,满足 AES-256-GCM 要求)
_BYOK_TEST_ENC_KEY = "0123456789abcdef0123456789abcdef"


class _FakeRow:
    """模拟 asyncpg.Record(支持 row["col"] 访问)。"""

    def __init__(self, data: dict[str, Any]) -> None:
        self._data = data

    def __getitem__(self, key: str) -> Any:
        return self._data[key]


class _FakeConn:
    """模拟 asyncpg.Connection.fetchrow。"""

    def __init__(self, row: _FakeRow | None = None) -> None:
        self._row = row

    async def fetchrow(self, query: str, *args: Any) -> _FakeRow | None:
        return self._row


class _FakePoolAcquire:
    """模拟 pool.acquire() async context manager。"""

    def __init__(self, conn: _FakeConn) -> None:
        self._conn = conn

    async def __aenter__(self) -> _FakeConn:
        return self._conn

    async def __aexit__(self, *args: Any) -> bool:
        return False


class _FakePool:
    """模拟 asyncpg.Pool。"""

    def __init__(self, row: _FakeRow | None = None) -> None:
        self._conn = _FakeConn(row)

    def acquire(self) -> _FakePoolAcquire:
        return _FakePoolAcquire(self._conn)


def _encrypt_api_key_for_test(plaintext: str, encryption_key: str) -> str:
    """用 AES-256-GCM 加密(与 apps/api/utils/crypto.ts + _decrypt_api_key 对应)。"""
    from cryptography.hazmat.primitives.ciphers.aead import AESGCM

    key = encryption_key.encode("utf-8")[:32]
    aesgcm = AESGCM(key)
    iv = os.urandom(12)
    ciphertext = aesgcm.encrypt(iv, plaintext.encode("utf-8"), None)
    tag = ciphertext[-16:]
    ct = ciphertext[:-16]
    return json.dumps({
        "iv": base64.b64encode(iv).decode(),
        "ciphertext": base64.b64encode(ct).decode(),
        "tag": base64.b64encode(tag).decode(),
    })


def _patch_db_pool(monkeypatch, row: _FakeRow | None = None) -> _FakePool:
    """Patch _get_pool 返回含指定 row 的 fake pool。"""
    fake_pool = _FakePool(row)

    async def fake_get_pool() -> _FakePool:
        return fake_pool

    monkeypatch.setattr("app.core.llm_gateway._get_pool", fake_get_pool)
    return fake_pool


async def test_byok_user_config_returns_user_api_key(monkeypatch):
    """BYOK:用户私有配置(owner_uuid=userId)的 api_key 被正确返回。"""
    monkeypatch.setattr(settings, "credentials_encryption_key", _BYOK_TEST_ENC_KEY)
    row = _FakeRow({
        "id": 11,
        "api_key_enc": "sk-user-private-key",
        "base_url": "https://api.user-custom.com/v1",
        "api_format": "openai_chat",
    })
    _patch_db_pool(monkeypatch, row)

    result = await _resolve_from_db("stepfun/step-3.7-flash", owner_uuid="user-abc-123")
    assert result is not None
    api_key, api_base, litellm_model, config_id = result
    assert api_key == "sk-user-private-key"
    assert api_base == "https://api.user-custom.com/v1"
    assert litellm_model == "openai/step-3.7-flash"
    assert config_id == 11  # llm_call_logs.config_id 的唯一实证来源


async def test_byok_no_matching_config_returns_none(monkeypatch):
    """BYOK:无匹配配置(DB 返回 None)→ 返回 None。"""
    _patch_db_pool(monkeypatch, row=None)
    result = await _resolve_from_db("groq/llama-3.3-70b", owner_uuid="user-xyz")
    assert result is None


async def test_byok_decrypts_aes256_gcm_encrypted_key(monkeypatch):
    """BYOK:AES-256-GCM 加密的 api_key_enc 能被正确解密使用。"""
    monkeypatch.setattr(settings, "credentials_encryption_key", _BYOK_TEST_ENC_KEY)
    encrypted = _encrypt_api_key_for_test("sk-decrypted-byok-key", _BYOK_TEST_ENC_KEY)
    row = _FakeRow({
        "id": 12,
        "api_key_enc": encrypted,
        "base_url": "https://api.example.com/v1",
        "api_format": "openai_chat",
    })
    _patch_db_pool(monkeypatch, row)

    result = await _resolve_from_db("groq/llama-3.3-70b", owner_uuid="user-123")
    assert result is not None
    api_key, _, _, _ = result
    assert api_key == "sk-decrypted-byok-key"


async def test_byok_plaintext_key_returned_stripped(monkeypatch):
    """BYOK:明文 api_key_enc(非 JSON)直接返回(strip 首尾引号/空白)。"""
    monkeypatch.setattr(settings, "credentials_encryption_key", _BYOK_TEST_ENC_KEY)
    row = _FakeRow({
        "id": 13,
        "api_key_enc": '"sk-plaintext-key"',
        "base_url": None,
        "api_format": "openai_chat",
    })
    _patch_db_pool(monkeypatch, row)

    result = await _resolve_from_db("groq/llama-3.3-70b", owner_uuid="user-123")
    assert result is not None
    api_key, api_base, _, _ = result
    assert api_key == "sk-plaintext-key"
    assert api_base is None  # base_url 为 None/空时返回 None


async def test_byok_stepfun_prefix_maps_to_openai(monkeypatch):
    """BYOK:stepfun/ 前缀模型 → litellm_model = openai/<real_model>(去前缀加 openai/)。"""
    monkeypatch.setattr(settings, "credentials_encryption_key", _BYOK_TEST_ENC_KEY)
    row = _FakeRow({
        "id": 14,
        "api_key_enc": "sk-stepfun-real-001",
        "base_url": "https://api.stepfun.com/v1",
        "api_format": "openai_chat",
    })
    _patch_db_pool(monkeypatch, row)

    result = await _resolve_from_db("stepfun/step-3.7-flash", owner_uuid="user-123")
    assert result is not None
    _, _, litellm_model, _ = result
    assert litellm_model == "openai/step-3.7-flash"


async def test_byok_openrouter_passthrough_no_prefix_change(monkeypatch):
    """BYOK:openrouter/ 前缀 → litellm_model 原样返回(不转 openai/,走 LiteLLM 原生路由)。"""
    monkeypatch.setattr(settings, "credentials_encryption_key", _BYOK_TEST_ENC_KEY)
    row = _FakeRow({
        "id": 15,
        "api_key_enc": "sk-openrouter-real-01",
        "base_url": None,
        "api_format": "openai_chat",
    })
    _patch_db_pool(monkeypatch, row)

    result = await _resolve_from_db("openrouter/llama-3.3-70b", owner_uuid="user-123")
    assert result is not None
    _, _, litellm_model, _ = result
    assert litellm_model == "openrouter/llama-3.3-70b"


async def test_byok_anthropic_protocol_adds_prefix(monkeypatch):
    """BYOK:api_format=anthropic_messages → litellm_model 加 anthropic/ 前缀(无 / 时)。"""
    monkeypatch.setattr(settings, "credentials_encryption_key", _BYOK_TEST_ENC_KEY)
    row = _FakeRow({
        "id": 16,
        "api_key_enc": "sk-anthropic-real-01",
        "base_url": None,
        "api_format": "anthropic_messages",
    })
    _patch_db_pool(monkeypatch, row)

    result = await _resolve_from_db("claude-3-opus", owner_uuid="user-123")
    assert result is not None
    _, _, litellm_model, _ = result
    assert litellm_model == "anthropic/claude-3-opus"


async def test_byok_db_exception_returns_none_graceful(monkeypatch):
    """BYOK:DB 查询异常 → 返回 None(不抛异常,graceful 降级)。"""
    async def failing_get_pool() -> Any:
        raise RuntimeError("DB connection lost")

    monkeypatch.setattr("app.core.llm_gateway._get_pool", failing_get_pool)

    result = await _resolve_from_db("groq/llama-3.3-70b", owner_uuid="user-123")
    assert result is None


async def test_byok_no_owner_uuid_works_global_only(monkeypatch):
    """BYOK:owner_uuid=None 时正常查询全局配置(无用户上下文,走全局 SQL 分支)。"""
    monkeypatch.setattr(settings, "credentials_encryption_key", _BYOK_TEST_ENC_KEY)
    row = _FakeRow({
        "id": 17,
        "api_key_enc": "sk-global-config-01",
        "base_url": "https://api.global.com/v1",
        "api_format": "openai_chat",
    })
    _patch_db_pool(monkeypatch, row)

    result = await _resolve_from_db("groq/llama-3.3-70b", owner_uuid=None)
    assert result is not None
    api_key, api_base, _, _ = result
    assert api_key == "sk-global-config-01"
    assert api_base == "https://api.global.com/v1"


async def test_byok_empty_api_key_enc_returns_none(monkeypatch):
    """BYOK:api_key_enc 为空 → _decrypt_api_key 返回 None → _resolve_from_db 返回 None。"""
    monkeypatch.setattr(settings, "credentials_encryption_key", _BYOK_TEST_ENC_KEY)
    row = _FakeRow({
        "id": 18,
        "api_key_enc": "",
        "base_url": None,
        "api_format": "openai_chat",
    })
    _patch_db_pool(monkeypatch, row)

    result = await _resolve_from_db("groq/llama-3.3-70b", owner_uuid="user-123")
    assert result is None


async def test_byok_agnes_prefix_maps_to_openai(monkeypatch):
    """BYOK:agnes/ 前缀模型 → litellm_model = openai/<real_model>(中转站 OpenAI 兼容)。"""
    monkeypatch.setattr(settings, "credentials_encryption_key", _BYOK_TEST_ENC_KEY)
    row = _FakeRow({
        "id": 19,
        "api_key_enc": "sk-agnes-byok-real1",
        "base_url": "https://apihub.agnes-ai.com/v1",
        "api_format": "openai_chat",
    })
    _patch_db_pool(monkeypatch, row)

    result = await _resolve_from_db("agnes/gpt-4o-mini", owner_uuid="user-456")
    assert result is not None
    api_key, api_base, litellm_model, config_id = result
    assert api_key == "sk-agnes-byok-real1"
    assert api_base == "https://apihub.agnes-ai.com/v1"
    assert litellm_model == "openai/gpt-4o-mini"


async def test_byok_row_without_valid_id_still_resolves_key_but_no_config_id(monkeypatch):
    """配置行 id 取不到(脏行/替身缺列)⇒ key 照用,config_id 落 None(宁缺毋假)。"""
    monkeypatch.setattr(settings, "credentials_encryption_key", _BYOK_TEST_ENC_KEY)
    row = _FakeRow({
        "id": None,
        "api_key_enc": "sk-no-id-real-key1",
        "base_url": None,
        "api_format": "openai_chat",
    })
    _patch_db_pool(monkeypatch, row)

    result = await _resolve_from_db("stepfun/step-3.7-flash", owner_uuid="user-789")
    assert result is not None
    api_key, _, _, config_id = result
    assert api_key == "sk-no-id-real-key1"
    assert config_id is None


async def test_resolve_yields_config_id_only_on_the_byok_leg(monkeypatch):
    """_resolve 五元组:BYOK 腿带配置行 id;号池腿与环境变量腿一律 None。"""
    import app.core.llm_gateway as gw_mod

    gw = LLMGateway()

    async def _db_hit(model, owner_uuid=None, *, owner_only=False):
        return ("sk-byok", "https://byok.example/v1", "openai/step-3", 41)

    monkeypatch.setattr(gw_mod, "_resolve_from_db", _db_hit)
    resolved = await gw._resolve("stepfun/step-3", "user-1")
    assert resolved[3] is None  # 号池腿没命中 ⇒ key_pool_id 为空
    assert resolved[4] == 41

    async def _db_miss(model, owner_uuid=None, *, owner_only=False):
        return None

    monkeypatch.setattr(gw_mod, "_resolve_from_db", _db_miss)
    monkeypatch.setattr(settings, "llm_providers", json.dumps({"stepfun": {"api_key": "sk-env"}}))
    env_resolved = await gw._resolve("stepfun/step-3", "user-1")
    assert env_resolved[0] == "sk-env"
    assert env_resolved[4] is None, "环境变量腿没有配置行,不得凭空造 config_id"


async def test_complete_call_log_row_carries_resolved_config_id(monkeypatch):
    """接线锁(2026-10-23 票面第二格):命中的 ai_model_config.id 必须落到落库字段。

    正向对照同批:配置行没命中(走 .env)⇒ 同一字段必须是 None,
    否则"这次调用用的是哪条 provider 配置"会被读成一条猜出来的数。
    """
    import sys
    from types import ModuleType

    import app.services.llm_call_log_writer as writer_mod

    monkeypatch.setattr(settings, "llm_providers", json.dumps({"stepfun": {"api_key": "sk-env"}}))

    class _Usage:
        def model_dump(self):
            return {"prompt_tokens": 3, "completion_tokens": 4, "total_tokens": 7}

    class _Message:
        content = "ok"

    class _Choice:
        message = _Message()

    class _Response:
        usage = _Usage()
        choices = [_Choice()]
        model = "step-3"

    fake_litellm = ModuleType("litellm")

    async def _acompletion(**_kwargs):
        return _Response()

    fake_litellm.acompletion = _acompletion
    monkeypatch.setitem(sys.modules, "litellm", fake_litellm)

    seen: list[Any] = []
    monkeypatch.setattr(writer_mod, "schedule_llm_call_log", lambda f: seen.append(f))

    import app.core.llm_gateway as gw_mod

    gw = LLMGateway()

    async def _db_hit(model, owner_uuid=None, *, owner_only=False):
        return ("sk-byok", "https://byok.example/v1", "openai/step-3", 88)

    monkeypatch.setattr(gw_mod, "_resolve_from_db", _db_hit)
    result = await gw.complete(
        [{"role": "user", "content": "你好"}],
        model="stepfun/step-3",
        billing_user_id="7b2c3a4d-5e6f-4a1b-9c8d-7e6f5a4b3c2d",
    )
    assert not result.get("error")
    assert [f.config_id for f in seen] == [88]

    seen.clear()

    async def _db_miss(model, owner_uuid=None, *, owner_only=False):
        return None

    monkeypatch.setattr(gw_mod, "_resolve_from_db", _db_miss)
    await gw.complete(
        [{"role": "user", "content": "你好"}],
        model="stepfun/step-3",
        billing_user_id="7b2c3a4d-5e6f-4a1b-9c8d-7e6f5a4b3c2d",
    )
    assert seen, ".env 腿仍应落一行(只是不带 config_id)"
    assert [f.config_id for f in seen] == [None]
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠


def test_resolve_provider_handles_bare_agnes_model_ids(monkeypatch):
    """裸名 agnes 模型必须解析到 agnes 的 key/base,否则"选得到、一调用即 LiteLLM Provider NOT provided"。

    agnes 是 2026-09-21 逐通道实测中少数免充值真能出字的通道,而解析表里此前只有 `agnes/` 前缀。
    """
    from app.core.config import settings

    monkeypatch.setattr(
        settings,
        "llm_providers",
        json.dumps({"agnes": {"api_key": "sk-agnes-test", "api_base": "https://apihub.agnes-ai.com/v1"}}),
    )
    gw = LLMGateway()
    api_key, api_base, litellm_model = gw._resolve_provider("agnes-3.0-flash")
    assert api_key == "sk-agnes-test"
    assert api_base == "https://apihub.agnes-ai.com/v1"
    assert litellm_model == "openai/agnes-3.0-flash"

async def test_complete_relay_error_body_is_error_not_reply(clean_fallback_router, monkeypatch):
    """网关把号池失败写成 [error] 正文时，complete 必须返回 error 而不是正常回复。"""
    from app.core.config import settings

    monkeypatch.setattr(
        settings,
        "llm_providers",
        json.dumps({"agnes": {"api_key": "sk-test-agnes", "api_base": "https://apihub.agnes-ai.com/v1"}}),
    )

    class FakeMessage:
        content = "[error] admin 账号池 未配置上游渠道(该模型没有可用账号/渠道,属接入缺失,不是账号欠费)"

    class FakeChoice:
        message = FakeMessage()
        finish_reason = "stop"

    class FakeResponse:
        usage = None
        choices = [FakeChoice()]
        model = "gpt-4o"

    import sys
    from types import ModuleType

    fake_litellm = ModuleType("litellm")
    fake_litellm.acompletion = lambda **kwargs: _async_value(FakeResponse())
    monkeypatch.setitem(sys.modules, "litellm", fake_litellm)

    result = await LLMGateway().complete(
        [{"role": "user", "content": "hi"}],
        model="agnes/gpt-4o",
        _skip_fallback=True,
    )
    assert result.get("error") is True
    assert result.get("content") in ("", None)
    assert "上游网关返回错误正文" in str(result.get("error_message") or "")
    assert "未配置上游渠道" in str(result.get("error_message") or "")


async def test_astream_relay_error_body_is_not_emitted_as_chunk(
    clean_fallback_router, monkeypatch
):
    """流式网关错误正文（含首块半个前缀）不能吐给前端，要收口成 error 事件。"""
    from app.core.config import settings

    monkeypatch.setattr(
        settings,
        "llm_providers",
        json.dumps({"agnes": {"api_key": "sk-test-agnes", "api_base": "https://apihub.agnes-ai.com/v1"}}),
    )

    class FakeDelta:
        def __init__(self, content):
            self.content = content
            self.reasoning_content = None

    class FakeStreamChoice:
        def __init__(self, content):
            self.delta = FakeDelta(content)

    class FakeStreamChunk:
        def __init__(self, content):
            self.choices = [FakeStreamChoice(content)]
            self.model = "gpt-4o"

    import sys
    from types import ModuleType

    fake_litellm = ModuleType("litellm")

    async def fake_acompletion(**kwargs):
        async def _gen():
            yield FakeStreamChunk("[err")
            yield FakeStreamChunk("or] admin 账号池 未配置上游渠道")
            yield FakeStreamChunk("(该模型没有可用账号/渠道)")

        return _gen()

    fake_litellm.acompletion = fake_acompletion
    fake_litellm.token_counter = lambda **kwargs: 10
    monkeypatch.setitem(sys.modules, "litellm", fake_litellm)

    events = [
        e
        async for e in LLMGateway().astream(
            [{"role": "user", "content": "hi"}], model="agnes/gpt-4o"
        )
    ]
    assert [e for e in events if e["type"] == "chunk"] == []
    error_events = [e for e in events if e["type"] == "error"]
    assert len(error_events) == 1
    assert "上游网关返回错误正文" in error_events[0]["message"]
    assert "未配置上游渠道" in error_events[0]["message"]
    assert [e for e in events if e["type"] == "done"] == []


async def _async_value(value):
    """测试辅助：把同步构造的假响应包成 await 结果。"""
    return value
