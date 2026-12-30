# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""Conversation service 单元测试。

测试覆盖:
- 意图分类(LLM 不可用时 fallback 关键词)
- JSON 解析(_parse_json_object 各种格式)
- 工具选择(allowed_tools / suggested_tools / 关键词 fallback)
- 完整 chat 流程(stub 模式,无 API key)
- 序列化(ConversationResult → dict)
"""

from __future__ import annotations

import json

import pytest

from app.services.conversation import (
    INTENT_LABELS,
    ConversationResult,
    ConversationService,
    IntentResult,
    ToolCallRecord,
    _looks_like_unparsed_tool_call,
    _normalize_text_tool_call,
    _recover_text_tool_calls,
    _stream_round,
    conversation_service,
)
from app.services.memory import memory_store
from app.services.vector_memory import vector_memory


@pytest.fixture(autouse=True)
def _clear_singletons():
    """清理单例状态,避免测试间污染。

    2026-08-22 修复:VectorMemoryStore 重构后内部存储为 _entries/_vectors(原 _store 移除)。
    """
    memory_store._use_redis = False
    memory_store._redis = None
    memory_store._store.clear()
    vector_memory._entries.clear()
    vector_memory._vectors.clear()
    yield
    memory_store._use_redis = False
    memory_store._redis = None
    memory_store._store.clear()
    vector_memory._entries.clear()
    vector_memory._vectors.clear()


# =============================================================================
# 辅助:基础工具
# =============================================================================


def test_intent_labels_includes_required():
    """INTENT_LABELS 含必要标签。"""
    for label in ("chat", "qa", "tool_use", "code", "analysis", "creative", "other"):
        assert label in INTENT_LABELS


def test_service_singleton_exists():
    assert conversation_service is not None
    assert isinstance(conversation_service, ConversationService)


# =============================================================================
# JSON 解析
# =============================================================================


class TestParseJsonObject:
    def test_parse_valid_json(self):
        text = '{"intent": "code", "confidence": 0.8}'
        result = ConversationService._parse_json_object(text)
        assert result == {"intent": "code", "confidence": 0.8}

    def test_parse_json_with_surrounding_text(self):
        text = '以下是结果: {"intent": "qa", "needs_tool": true} 结束'
        result = ConversationService._parse_json_object(text)
        assert result is not None
        assert result["intent"] == "qa"
        assert result["needs_tool"] is True

    def test_parse_invalid_returns_none(self):
        assert ConversationService._parse_json_object("") is None
        assert ConversationService._parse_json_object("not json") is None
        assert ConversationService._parse_json_object("[1, 2, 3]") is None


# =============================================================================
# Fallback 意图
# =============================================================================


class TestFallbackIntent:
    def test_fallback_chat(self):
        svc = ConversationService()
        result = svc._fallback_intent("hello world")
        assert isinstance(result, IntentResult)
        assert result.intent in INTENT_LABELS

    def test_fallback_code_intent(self):
        svc = ConversationService()
        result = svc._fallback_intent("写一个 Python 函数")
        assert result.intent == "code"
        assert result.needs_tool is True
        assert "search_codebase" in result.suggested_tools

    def test_fallback_qa_intent(self):
        svc = ConversationService()
        result = svc._fallback_intent("什么是 LangGraph?")
        assert result.intent == "qa"

    def test_fallback_tool_use_intent(self):
        svc = ConversationService()
        result = svc._fallback_intent("搜索一下 Redis 的用法")
        assert result.intent == "tool_use"
        assert "search_web" in result.suggested_tools

    def test_fallback_git_intent(self):
        svc = ConversationService()
        result = svc._fallback_intent("git status 看一下")
        assert result.intent == "tool_use"
        assert "git_operations" in result.suggested_tools


# =============================================================================
# 工具选择
# =============================================================================


class TestToolSelection:
    def test_filter_tools_with_allowed(self):
        svc = ConversationService()
        tools = svc._filter_tools(["search_codebase", "unknown_tool"])
        # 至少 1 个真实工具
        assert len(tools) >= 1
        assert tools[0]["function"]["name"] == "search_codebase"
        assert tools[0]["type"] == "function"

    def test_filter_tools_empty(self):
        svc = ConversationService()
        assert svc._filter_tools([]) == []
        assert svc._filter_tools(["nonexistent_tool_xyz"]) == []

    def test_keyword_tool_select(self):
        svc = ConversationService()
        result = svc._keyword_tool_select("git status 看看")
        assert "git_operations" in result

    def test_keyword_tool_select_returns_top_n(self):
        svc = ConversationService()
        result = svc._keyword_tool_select("搜索 网页 web")
        # 应至少返回一个搜索类工具
        assert any("search" in t or "web" in t for t in result)


# =============================================================================
# Chat 流程(stub 模式,无 API key)
# =============================================================================


@pytest.mark.asyncio
async def test_chat_basic_stub():
    """基础 chat 流程(stub 模式)。"""
    svc = ConversationService()
    result = await svc.chat(
        user_input="你好",
        session_id="test-conv-1",
        max_iterations=2,
    )
    assert isinstance(result, ConversationResult)
    assert result.session_id == "test-conv-1"
    assert result.user_input == "你好"
    assert result.iterations >= 1
    # duration_ms 在 Windows 上可能为 0(time.monotonic 精度限制),但不应为负
    assert result.duration_ms >= 0
    assert result.intent.intent in INTENT_LABELS
    assert result.final_response  # 非空


@pytest.mark.asyncio
async def test_chat_with_allowed_tools():
    """指定工具列表。"""
    svc = ConversationService()
    result = await svc.chat(
        user_input="写一个函数",
        session_id="test-conv-2",
        allowed_tools=["search_codebase"],
        max_iterations=2,
    )
    assert result.session_id == "test-conv-2"
    # 工具列表被强制指定
    assert result.iterations >= 1


@pytest.mark.asyncio
async def test_chat_new_session_id():
    """不传 session_id 时自动生成。"""
    svc = ConversationService()
    result = await svc.chat(user_input="hi", max_iterations=1)
    assert result.session_id.startswith("conv-")


@pytest.mark.asyncio
async def test_chat_keyword_fallback_intent():
    """关键词触发 tool_use 意图。"""
    svc = ConversationService()
    result = await svc.chat(
        user_input="搜索一下 FastAPI 的文档",
        session_id="test-conv-3",
        max_iterations=1,
    )
    # 关键词 fallback 应识别为 tool_use 或包含 web_search 建议
    assert result.intent.intent in ("tool_use", "qa", "chat")


# =============================================================================
# 序列化
# =============================================================================


def test_result_to_dict_basic():
    """result_to_dict 返回完整字段。"""
    intent = IntentResult(
        intent="code", confidence=0.9, needs_tool=True, suggested_tools=["search_codebase"]
    )
    tool_calls = [
        ToolCallRecord(
            tool="search_codebase",
            arguments={"query": "foo"},
            result={"ok": True, "matches": []},
            ok=True,
            duration_ms=12.5,
        ),
    ]
    result = ConversationResult(
        session_id="s1",
        user_input="test",
        intent=intent,
        tool_calls=tool_calls,
        final_response="answer",
        model="gpt-4",
        iterations=1,
        duration_ms=100.0,
        stub=True,
        trace=[{"node": "intent_classify"}],
    )
    d = ConversationService.result_to_dict(result)
    assert d["session_id"] == "s1"
    assert d["user_input"] == "test"
    assert d["intent"]["intent"] == "code"
    assert d["intent"]["confidence"] == 0.9
    assert d["intent"]["needs_tool"] is True
    assert d["tool_calls"][0]["tool"] == "search_codebase"
    assert d["tool_calls"][0]["ok"] is True
    assert d["tool_calls"][0]["result"]["ok"] is True
    assert d["final_response"] == "answer"
    assert d["iterations"] == 1
    assert d["stub"] is True
    assert len(d["trace"]) == 1


def test_result_to_dict_json_serializable():
    """序列化结果可被 json.dumps。"""
    intent = IntentResult(intent="chat", confidence=0.5)
    result = ConversationResult(
        session_id="s2", user_input="x", intent=intent, tool_calls=[],
        final_response="y", model="m", iterations=0, duration_ms=0.0, stub=True,
    )
    d = ConversationService.result_to_dict(result)
    json.dumps(d)  # 不抛异常


# =============================================================================
# 教育管理(edu_*)意图预路由 + 身份透传回归(2026-09-19)
# =============================================================================

# 追加区块所需依赖(置于文件末尾以不动既有 import 区;E402 在 pyproject 已全局豁免)
import httpx

from app.core.llm_gateway import llm_gateway
from app.services.mcp_server import _TOOL_HANDLERS, mcp_server


def test_edu_intent_tools_strong_signals():
    """强信号文本命中对应 edu 工具(欠费 → 查询;发催费 → 写操作)。"""
    # "欠费"命中只读查询工具 edu_list_arrears
    assert "edu_list_arrears" in ConversationService._edu_intent_tools("查一下欠费名单")
    # "发催费"命中写操作 edu_send_fee_reminder(写操作同样进预路由:
    # LLM 侧二次确认规范 + api 侧 RBAC 兜底权限)
    assert "edu_send_fee_reminder" in ConversationService._edu_intent_tools("给张三发催费提醒")


def test_edu_intent_tools_unrelated_text_empty():
    """无关文本(无教育业务强信号)不命中任何 edu 工具。"""
    assert ConversationService._edu_intent_tools("你好") == []


@pytest.mark.asyncio
async def test_chat_edu_identity_passthrough_end_to_end(monkeypatch):
    """chat() 身份透传端到端:sid → call_tool → args["__user_id"] → httpx 鉴权头。

    验证链路(2026-09-19 教育管理身份透传):
    sid 复合格式首段经 _resolve_user_id 解析 → _execute_tool_call(user_id=…,
    session_id=…) → mcp_server.call_tool 收到正确入参并注入 args["__user_id"]
    → edu handler 经 _edu_api_request 发 HTTP 请求,头里带
    x-user-id / x-internal-service-token。
    """
    sid = "user-e2e-1001:sess-e2e"  # 复合格式,首段可被 _resolve_user_id 解析
    expect_uid = "user-e2e-1001"
    # edu 内部鉴权头依赖 AI_CALLBACK_SECRET,显式注入保证确定性
    monkeypatch.setenv("AI_CALLBACK_SECRET", "test-callback-secret")

    # 1) spy 包一层真实 call_tool:捕获入参且不阻断后续 handler/httpx 链路
    captured_calls: list[dict] = []
    real_call_tool = mcp_server.call_tool

    async def spy_call_tool(name, arguments=None, *, user_role=0, user_id=None, session_id=None):
        captured_calls.append({
            "name": name,
            "user_id": user_id,
            "session_id": session_id,
        })
        return await real_call_tool(
            name, arguments, user_role=user_role, user_id=user_id, session_id=session_id
        )

    monkeypatch.setattr(mcp_server, "call_tool", spy_call_tool)

    # 2) spy 包一层真实 edu handler:直接断言 call_tool 注入后的 args 身份键
    real_edu_handler = _TOOL_HANDLERS["edu_list_arrears"]
    captured_handler_args: list[dict] = []

    async def spy_edu_handler(args):
        captured_handler_args.append(dict(args))
        return await real_edu_handler(args)

    monkeypatch.setitem(_TOOL_HANDLERS, "edu_list_arrears", spy_edu_handler)

    # 3) 在 httpx 层拦截,捕获 edu handler 发出的真实请求对象(不发真实网络);
    #    URL 过滤 edu 前缀,避免画像/记忆注入等其他 httpx 调用混入断言
    captured_requests: list[dict] = []

    class _FakeEduResponse:
        status_code = 200

        def json(self):
            return {"code": 0, "message": "ok", "data": {"list": [], "total": 0}}

    async def fake_httpx_request(self, method, url, **kwargs):
        captured_requests.append({
            "method": method,
            "url": str(url),
            "headers": dict(kwargs.get("headers") or {}),
            "params": dict(kwargs.get("params") or {}),
        })
        return _FakeEduResponse()

    monkeypatch.setattr(httpx.AsyncClient, "request", fake_httpx_request)

    # 4) stub LLM:意图分类轮(无 tools kwarg)返回空内容 → 走关键词 fallback;
    #    工具轮第 1 次发起 edu_list_arrears tool_call,工具结果回灌后给最终回复
    async def fake_complete(messages, model=None, **kwargs):
        if not kwargs.get("tools"):
            return {"content": "", "model": "stub", "stub": True}
        if not any(m.get("role") == "tool" for m in messages):
            return {
                "content": "",
                "model": "stub",
                "stub": True,
                "tool_calls": [{
                    "id": "call_edu_1",
                    "type": "function",
                    "function": {
                        "name": "edu_list_arrears",
                        "arguments": json.dumps({"page": 1, "pageSize": 10}),
                    },
                }],
            }
        return {"content": "已为您查询欠费名单", "model": "stub", "stub": True}

    monkeypatch.setattr(llm_gateway, "complete", fake_complete)

    svc = ConversationService()
    result = await svc.chat(
        user_input="查一下欠费名单",
        session_id=sid,
        max_iterations=3,
    )

    # 5) call_tool 收到从 sid 解析出的 user_id 与完整 session_id
    assert captured_calls, "应发生至少一次 mcp_server.call_tool 调用"
    call = captured_calls[0]
    assert call["name"] == "edu_list_arrears"
    assert call["user_id"] == expect_uid
    assert call["session_id"] == sid

    # 6) call_tool 注入的 __user_id/__session_id 到达 handler(身份注入的直接证据)
    assert captured_handler_args, "edu handler 应被调用"
    assert captured_handler_args[0].get("__user_id") == expect_uid
    assert captured_handler_args[0].get("__session_id") == sid

    # 7) edu handler 发出的 HTTP 请求头携带真实用户身份
    edu_reqs = [r for r in captured_requests if "edu-ai-management" in r["url"]]
    assert edu_reqs, "edu handler 应发出 httpx 请求"
    req = edu_reqs[0]
    assert "/student-roster" in req["url"]
    assert req["headers"].get("x-user-id") == expect_uid
    assert req["headers"].get("x-internal-service-token") == "test-callback-secret"
    assert req["params"].get("arrearsOnly") == "true"
    # 工具执行成功(ok=True)并记录进 result.tool_calls
    assert result.tool_calls and result.tool_calls[0].ok is True


@pytest.mark.asyncio
async def test_master_fallback_models_switch_model_without_replaying_tools(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    """主模型报错/空回包时按显式链换模型；只换 LLM，不重放工具。"""
    from app.core.llm_gateway import llm_gateway
    from app.services import master_model_tier as tier_mod

    tier_mod._MODEL_COOLDOWN_UNTIL.clear()
    calls: list[str | None] = []
    skip_flags: list[object] = []

    async def fake_complete(messages, model=None, **kwargs):
        calls.append(model)
        skip_flags.append(kwargs.get("_skip_fallback"))
        if model == "primary-m":
            raise RuntimeError("upstream 502")
        if model == "fallback-a":
            return {"error": True, "error_message": "still down"}
        if model == "fallback-b":
            return {"content": "已由降级模型完成答复", "model": model}
        raise AssertionError(f"不应再调用未预期模型: {model}")

    monkeypatch.setattr(llm_gateway, "complete", fake_complete)
    svc = ConversationService()
    result = await svc.chat(
        user_input="你好",
        session_id="fallback-test-session",
        model="primary-m",
        allowed_tools=["agent_ops"],
        max_iterations=2,
        skip_intent=True,
        strict_tool_use=True,
        fallback_models=["fallback-a", "fallback-b"],
    )
    assert calls == ["primary-m", "fallback-a", "fallback-b"]
    assert skip_flags == [True, True, True]
    assert "已由降级模型完成答复" in result.final_response
    assert tier_mod.is_master_model_cooling("primary-m")
    assert not tier_mod.is_master_model_cooling("fallback-b")
    tier_mod._MODEL_COOLDOWN_UNTIL.clear()


@pytest.mark.asyncio
async def test_conversation_allow_auto_fallback_false_skips_gateway_auto(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    """外层自带候选链时关闭网关 auto 兜底：坏模型立即失败，不再串行白试无关模型。"""
    from app.core.llm_gateway import llm_gateway

    calls: list[tuple[str | None, object]] = []

    async def fake_complete(messages, model=None, **kwargs):
        calls.append((model, kwargs.get("_skip_fallback")))
        return {"error": True, "error_message": "429 rate limited"}

    monkeypatch.setattr(llm_gateway, "complete", fake_complete)
    svc = ConversationService()
    result = await svc.chat(
        user_input="你好",
        session_id="im-master-test-session",
        model="bad-primary",
        allowed_tools=["agent_ops"],
        max_iterations=2,
        skip_intent=True,
        strict_tool_use=True,
        allow_auto_fallback=False,
    )
    assert calls == [("bad-primary", True)]
    assert "[LLM 调用失败]" in result.final_response


@pytest.mark.asyncio
async def test_failed_model_reply_not_persisted_to_memory(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    """上游失败的占位文案不能写进会话历史，否则下一轮模型会继续复述假故障。"""
    from app.core.llm_gateway import llm_gateway
    from app.services.memory import memory_store

    async def fake_complete(messages, model=None, **kwargs):
        return {"error": True, "error_message": "429 rate limited"}

    monkeypatch.setattr(llm_gateway, "complete", fake_complete)
    svc = ConversationService()
    sid = "fail-persist-session"
    await memory_store.clear(sid)
    try:
        result = await svc.chat(
            user_input="修复",
            session_id=sid,
            model="bad-primary",
            allowed_tools=["agent_ops"],
            max_iterations=2,
            skip_intent=True,
            strict_tool_use=True,
            allow_auto_fallback=False,
        )
        assert "[LLM 调用失败]" in result.final_response
        msgs = await memory_store.get(sid) or []
        assert [m["role"] for m in msgs] == ["user"]
    finally:
        await memory_store.clear(sid)


@pytest.mark.asyncio
async def test_master_fallback_switches_when_primary_tool_degraded(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    """主模型被内部降级成纯文本（tool_degraded）时也切到下一个可用模型。"""
    from app.core.llm_gateway import llm_gateway
    from app.services import master_model_tier as tier_mod

    tier_mod._MODEL_COOLDOWN_UNTIL.clear()
    calls: list[str | None] = []

    async def fake_complete(messages, model=None, **kwargs):
        calls.append(model)
        if model == "primary-degraded":
            return {
                "content": "工具调用已发出。",
                "model": model,
                "tool_degraded": True,
            }
        return {"content": "已由可用模型完成答复", "model": model}

    monkeypatch.setattr(llm_gateway, "complete", fake_complete)
    svc = ConversationService()
    result = await svc.chat(
        user_input="查看总管健康状态",
        session_id="fallback-degraded-session",
        model="primary-degraded",
        allowed_tools=["agent_ops"],
        max_iterations=2,
        skip_intent=True,
        strict_tool_use=True,
        fallback_models=["fallback-good"],
    )
    assert calls[:2] == ["primary-degraded", "fallback-good"]
    assert set(calls) == {"primary-degraded", "fallback-good"}
    assert "已由可用模型完成答复" in result.final_response
    tier_mod._MODEL_COOLDOWN_UNTIL.clear()


@pytest.mark.asyncio
async def test_stream_round_master_fallback_chain_skips_failed_candidates(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    """流式通道主模型失败后,同一条降级链继续跨候选切换并去重已推送前缀。"""
    from app.core.llm_gateway import llm_gateway
    from app.services import master_model_tier as tier_mod

    tier_mod._MODEL_COOLDOWN_UNTIL.clear()
    complete_calls: list[str | None] = []
    complete_skip: list[object] = []
    astream_skip: list[object] = []

    async def fake_astream(messages, **kwargs):
        astream_skip.append(kwargs.get("_skip_fallback"))
        yield {"type": "chunk", "content": "前半"}
        yield {"type": "error", "message": "stream reset"}

    async def fake_complete(messages, model=None, **kwargs):
        complete_calls.append(model)
        complete_skip.append(kwargs.get("_skip_fallback"))
        if model == "fallback-empty":
            return {"content": "   ", "model": model}
        if model == "fallback-bad":
            raise TimeoutError("upstream timeout")
        return {"content": "前半完整收口", "model": model}

    monkeypatch.setattr(llm_gateway, "astream", fake_astream)
    monkeypatch.setattr(llm_gateway, "complete", fake_complete)
    tokens: list[str] = []

    async def _on_token(text: str) -> None:
        tokens.append(text)

    out = await _stream_round(
        [{"role": "user", "content": "hi"}],
        "primary-stream",
        {},
        _on_token,
        fallback_models=["fallback-empty", "fallback-bad", "fallback-good"],
    )
    assert complete_calls == ["fallback-empty", "fallback-bad", "fallback-good"]
    # 2026-12-30：有显式总管降级链时，astream 也必须禁用网关内置兜底，
    # 由总管逐候选切换，避免内置文本兜底丢失原生 tool_calls。
    assert astream_skip == [True]
    assert complete_skip == [True, True, True]
    assert out["content"] == "前半完整收口"
    assert out["_fallback_model_used"] == "fallback-good"
    assert tokens == ["前半", "完整收口"]
    assert tier_mod.is_master_model_cooling("primary-stream")
    assert tier_mod.is_master_model_cooling("fallback-empty")
    assert tier_mod.is_master_model_cooling("fallback-bad")
    assert not tier_mod.is_master_model_cooling("fallback-good")
    tier_mod._MODEL_COOLDOWN_UNTIL.clear()


@pytest.mark.asyncio
async def test_stream_round_treats_relay_error_body_as_failure_and_switches(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    """网关把号池失败写成 [error] 正文时，总管必须切降级候选而不是当成功回复。"""
    from app.core.llm_gateway import llm_gateway
    from app.services import master_model_tier as tier_mod

    tier_mod._MODEL_COOLDOWN_UNTIL.clear()

    async def fake_astream(messages, **kwargs):
        yield {
            "type": "chunk",
            "content": "[error] admin 账号池 未配置上游渠道(该模型没有可用账号/渠道,属接入缺失,不是账号欠费)",
        }
        yield {"type": "done", "model": "primary-pool-missing"}

    complete_calls: list[str | None] = []

    async def fake_complete(messages, model=None, **kwargs):
        complete_calls.append(model)
        return {"content": "备用模型正常答复", "model": model}

    monkeypatch.setattr(llm_gateway, "astream", fake_astream)
    monkeypatch.setattr(llm_gateway, "complete", fake_complete)
    tokens: list[str] = []

    async def _on_token(text: str) -> None:
        tokens.append(text)

    out = await _stream_round(
        [{"role": "user", "content": "你好"}],
        "primary-pool-missing",
        {"tools": [{"type": "function", "function": {"name": "agent_ops"}}]},
        _on_token,
        fallback_models=["fallback-good"],
    )
    assert complete_calls == ["fallback-good"]
    assert out.get("error") is None
    assert out["content"] == "备用模型正常答复"
    assert out["_fallback_model_used"] == "fallback-good"
    assert tokens == ["备用模型正常答复"]
    assert tier_mod.is_master_model_cooling("primary-pool-missing")
    assert not tier_mod.is_master_model_cooling("fallback-good")
    tier_mod._MODEL_COOLDOWN_UNTIL.clear()


@pytest.mark.asyncio
async def test_stream_round_all_relay_error_bodies_return_actionable_error(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    """主模型与候选都只回 [error] 正文时，不能把错误正文当答复，且错误原因可读。"""
    from app.core.llm_gateway import llm_gateway
    from app.services import master_model_tier as tier_mod

    tier_mod._MODEL_COOLDOWN_UNTIL.clear()

    async def fake_astream(messages, **kwargs):
        yield {"type": "chunk", "content": "[error] admin 账号池 未配置上游渠道"}
        yield {"type": "done", "model": "primary-pool-missing"}

    async def fake_complete(messages, model=None, **kwargs):
        return {"content": "[错误] WorkBuddy 未配置上游渠道", "model": model}

    monkeypatch.setattr(llm_gateway, "astream", fake_astream)
    monkeypatch.setattr(llm_gateway, "complete", fake_complete)
    tokens: list[str] = []

    async def _on_token(text: str) -> None:
        tokens.append(text)

    out = await _stream_round(
        [{"role": "user", "content": "你好"}],
        "primary-pool-missing",
        {},
        _on_token,
        fallback_models=["fallback-missing"],
    )
    assert out.get("error") is True
    assert out.get("content") == ""
    assert "未配置上游渠道" in str(out.get("error_message") or "")
    assert tokens == []
    assert tier_mod.is_master_model_cooling("primary-pool-missing")
    assert tier_mod.is_master_model_cooling("fallback-missing")
    tier_mod._MODEL_COOLDOWN_UNTIL.clear()


@pytest.mark.asyncio
async def test_stream_round_master_fallback_switches_on_tool_degraded(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    """流式工具轮被降级成纯文本时也要切降级候选,不能把假完成文本交付。"""
    from app.core.llm_gateway import llm_gateway
    from app.services import master_model_tier as tier_mod

    tier_mod._MODEL_COOLDOWN_UNTIL.clear()

    async def fake_astream(messages, **kwargs):
        yield {"type": "chunk", "content": "工具调用已发出。"}
        yield {"type": "done", "model": "primary-degraded-stream", "tool_degraded": True}

    complete_calls: list[str | None] = []

    async def fake_complete(messages, model=None, **kwargs):
        complete_calls.append(model)
        return {"content": "工具真的执行后的答复", "model": model}

    monkeypatch.setattr(llm_gateway, "astream", fake_astream)
    monkeypatch.setattr(llm_gateway, "complete", fake_complete)
    tokens: list[str] = []

    async def _on_token(text: str) -> None:
        tokens.append(text)

    out = await _stream_round(
        [{"role": "user", "content": "查状态"}],
        "primary-degraded-stream",
        {"tools": [{"type": "function", "function": {"name": "agent_ops"}}]},
        _on_token,
        fallback_models=["fallback-good-stream"],
    )
    assert complete_calls == ["fallback-good-stream"]
    assert out["_fallback_model_used"] == "fallback-good-stream"
    assert out["content"] == "工具真的执行后的答复"
    assert tokens == ["工具调用已发出。", "工具真的执行后的答复"]
    tier_mod._MODEL_COOLDOWN_UNTIL.clear()


def test_master_model_chain_timeouts_cover_free_pool_latency(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    """默认档 deepseek-v4-pro 实测 45–55 秒才回包，链路超时不能被 45 秒总预算截死。"""
    from app.services import conversation as conv_mod

    for env_name in (
        conv_mod._MODEL_ATTEMPT_TIMEOUT_ENV,
        conv_mod._MODEL_FALLBACK_ATTEMPT_TIMEOUT_ENV,
        conv_mod._MODEL_CHAIN_BUDGET_ENV,
    ):
        monkeypatch.delenv(env_name, raising=False)
    assert conv_mod._model_attempt_timeout_seconds() >= 90.0
    assert conv_mod._model_fallback_attempt_timeout_seconds() >= 35.0
    assert conv_mod._model_chain_budget_seconds() >= 150.0
    assert conv_mod._model_chain_budget_seconds() > conv_mod._model_attempt_timeout_seconds()
    # 整链预算必须落在 180 秒客户端等待上限之内：否则主模型 140 秒超时后，降级候选
    # 还要再跑一分钟，总耗时 198 秒被客户端掐断记 INFRA（2026-12-22 22:06 实测）。
    assert conv_mod._model_chain_budget_seconds() < 180.0


@pytest.mark.asyncio
async def test_master_fallback_budget_truncated_timeout_does_not_cool_model(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    """剩余总预算截断候选超时时，是链路没给够时间，不能把健康候选记黑账。"""
    import asyncio

    from app.core.llm_gateway import llm_gateway
    from app.services import conversation as conv_mod
    from app.services import master_model_tier as tier_mod

    tier_mod._MODEL_COOLDOWN_UNTIL.clear()
    monkeypatch.setattr(conv_mod, "_model_chain_budget_seconds", lambda: 1.5)
    calls: list[str | None] = []

    async def fake_complete(messages, model=None, **kwargs):
        calls.append(model)
        if model == "primary-quick-fail":
            raise RuntimeError("upstream 502")
        await asyncio.sleep(5)
        return {"content": "太晚返回", "model": model}

    monkeypatch.setattr(llm_gateway, "complete", fake_complete)
    svc = ConversationService()
    await svc.chat(
        user_input="你好",
        session_id="fallback-budget-truncated-session",
        model="primary-quick-fail",
        allowed_tools=["agent_ops"],
        max_iterations=2,
        skip_intent=True,
        strict_tool_use=True,
        fallback_models=["fallback-slow"],
    )
    assert calls == ["primary-quick-fail", "fallback-slow"]
    assert not tier_mod.is_master_model_cooling("primary-quick-fail")
    assert not tier_mod.is_master_model_cooling("fallback-slow")
    tier_mod._MODEL_COOLDOWN_UNTIL.clear()


def test_normalize_tool_call_args_serializes_create_artifact_object_content() -> None:
    from app.services.conversation import _normalize_tool_call_args

    args = _normalize_tool_call_args(
        "生成文件",
        {"kind": "sheet", "title": "t", "content": {"columns": ["a"], "rows": [["b"]]}},
        {"create_artifact"},
    )
    assert isinstance(args["content"], str)
    assert json.loads(args["content"]) == {"columns": ["a"], "rows": [["b"]]}
    headers_args = _normalize_tool_call_args(
        "create_artifact",
        {
            "kind": "sheet",
            "title": "t",
            "content": json.dumps({"headers": ["工具包", "数量"], "rows": [["office", 8]]}, ensure_ascii=False),
        },
        {"create_artifact"},
    )
    assert json.loads(headers_args["content"]) == {
        "columns": ["工具包", "数量"],
        "rows": [["office", 8]],
    }


def test_looks_like_unparsed_tool_call_detects_truncated_text_tool_call() -> None:
    tools = [{"type": "function", "function": {"name": "create_artifact"}}]
    truncated = '{"tool_calls":[{"name":"生成文件","arguments":{"kind":"sheet","content":{"columns":["工具包"'
    assert _looks_like_unparsed_tool_call(truncated, tools) is True
    assert _looks_like_unparsed_tool_call("已生成交付物《总管办公工具包》。", tools) is False
    assert _looks_like_unparsed_tool_call('{"columns":["a"],"rows":[["b"]]}', tools) is False


def test_tool_result_char_limit_keeps_full_schema_for_tool_pack() -> None:
    from app.services.conversation import _tool_result_char_limit

    assert _tool_result_char_limit("tool_pack", {"action": "schema", "tool": "agent_registry"}) == 16000
    assert _tool_result_char_limit("tool_pack", {"action": "call"}) == 2400
    assert _tool_result_char_limit("agent_registry", {"action": "list"}) == 2400


@pytest.mark.asyncio
async def test_master_transient_rate_limit_retries_primary_before_fallback(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    """账号池并发上限 429 属瞬时抖动：先原地重试主模型，成功时不切走、不冷却主模型。"""
    from app.core.llm_gateway import llm_gateway
    from app.services import master_model_tier as tier_mod

    tier_mod._MODEL_COOLDOWN_UNTIL.clear()
    calls: list[str | None] = []

    async def fake_complete(messages, model=None, **kwargs):
        calls.append(model)
        if len(calls) == 1:
            return {
                "error": True,
                "error_message": (
                    "litellm.RateLimitError: solo_agent_parallel_limit limit=2 running=2"
                ),
            }
        return {"content": "主模型重试成功", "model": model}

    monkeypatch.setattr(llm_gateway, "complete", fake_complete)
    svc = ConversationService()
    result = await svc.chat(
        user_input="你好",
        session_id="transient-retry-session",
        model="primary-retry",
        allowed_tools=["agent_ops"],
        max_iterations=2,
        skip_intent=True,
        strict_tool_use=True,
        fallback_models=["fallback-unused"],
    )
    assert calls == ["primary-retry", "primary-retry"]
    assert "主模型重试成功" in result.final_response
    assert not tier_mod.is_master_model_cooling("primary-retry")
    tier_mod._MODEL_COOLDOWN_UNTIL.clear()


@pytest.mark.asyncio
@pytest.mark.parametrize(
    "error_message",
    [
        "litellm.RateLimitError: 号池 6 个可用账号都在冷却/额度用尽中,最近恢复时间 2026/12/30 08:10:00",
        "litellm.RateLimitError: HTTP 429 - {\"error\":{\"code\":14018,\"msg\":\"额度已用尽，请购买加量包\"}}",
    ],
)
async def test_master_cooling_or_quota_exhausted_switches_immediately(
    monkeypatch: pytest.MonkeyPatch, error_message: str
) -> None:
    """号池整池冷却/额度用尽：不原地重试主模型，立即切下一个候选并冷却主模型。"""
    from app.core.llm_gateway import llm_gateway
    from app.services import master_model_tier as tier_mod

    tier_mod._MODEL_COOLDOWN_UNTIL.clear()
    calls: list[str | None] = []

    async def fake_complete(messages, model=None, **kwargs):
        calls.append(model)
        if model == "primary-cooling":
            return {"error": True, "error_message": error_message}
        return {"content": "降级候选立即顶上", "model": model}

    monkeypatch.setattr(llm_gateway, "complete", fake_complete)
    svc = ConversationService()
    result = await svc.chat(
        user_input="你好",
        session_id="cooling-immediate-switch-session",
        model="primary-cooling",
        allowed_tools=["agent_ops"],
        max_iterations=2,
        skip_intent=True,
        strict_tool_use=True,
        fallback_models=["fallback-healthy"],
    )
    assert calls == ["primary-cooling", "fallback-healthy"]
    assert "降级候选立即顶上" in result.final_response
    assert tier_mod.is_master_model_cooling("primary-cooling")
    tier_mod._MODEL_COOLDOWN_UNTIL.clear()


@pytest.mark.asyncio
async def test_stream_fallback_keeps_cooling_error_over_later_paid_block(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    """所有候选都失败时，最终报错要保留真正的冷却恢复时间，不能被队尾付费拦截覆盖。"""
    from app.core.llm_gateway import llm_gateway
    from app.services import conversation as conv_mod
    from app.services import master_model_tier as tier_mod

    tier_mod._MODEL_COOLDOWN_UNTIL.clear()

    async def fake_astream(messages, model=None, **kwargs):
        if False:  # pragma: no cover - 让函数保持异步生成器形状
            yield {}
        yield {"type": "error", "message": "litellm.RateLimitError: 模型服务当前繁忙"}

    async def fake_complete(messages, model=None, **kwargs):
        if model == "candidate-cooling":
            return {
                "error": True,
                "error_message": (
                    "litellm.BadGatewayError: 号池 3 个可用账号都在冷却/额度用尽中,"
                    "最近恢复时间 2026/12/30 12:34:56"
                ),
            }
        return {
            "error": True,
            "error_message": (
                "PaidChannelNotAuthorizedError: 平台付费模型「step-5」尚未获得管理员授权，已拦截"
            ),
        }

    monkeypatch.setattr(llm_gateway, "astream", fake_astream)
    monkeypatch.setattr(llm_gateway, "complete", fake_complete)

    async def _noop(_token: str) -> None:
        return None

    result = await conv_mod._stream_round(
        [{"role": "user", "content": "你好"}],
        "primary-busy",
        {
            "tools": [
                {
                    "type": "function",
                    "function": {
                        "name": "list_agents",
                        "parameters": {"type": "object", "properties": {}},
                    },
                }
            ]
        },
        _noop,
        fallback_models=["candidate-cooling", "candidate-paid"],
    )
    assert result.get("error") is True
    assert "最近恢复时间 2026/12/30 12:34:56" in result["error_message"]
    assert "PaidChannelNotAuthorized" not in result["error_message"]
    tier_mod._MODEL_COOLDOWN_UNTIL.clear()


def test_cooling_recovery_wait_seconds_parses_and_caps() -> None:
    """冷却恢复时刻 → 自动等待秒数：只等短窗口，超一小时/已过期不排队。"""
    from app.services import conversation as conv_mod

    now = conv_mod.datetime(2026, 12, 30, 12, 0, 0, tzinfo=conv_mod._SHANGHAI_TZ)
    assert conv_mod._cooling_recovery_wait_seconds(
        "号池都在冷却，最近恢复时间 2026/12/30 12:00:30", now=now
    ) == pytest.approx(30.6)
    assert (
        conv_mod._cooling_recovery_wait_seconds(
            "号池都在冷却，最近恢复时间 2026/12/30 13:30:00", now=now
        )
        is None
    )
    assert (
        conv_mod._cooling_recovery_wait_seconds(
            "号池都在冷却，最近恢复时间 2026/12/30 11:59:59", now=now
        )
        is None
    )


@pytest.mark.asyncio
async def test_stream_round_cools_waits_then_retries_and_emits_stage(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    """整链因免费账号池冷却失败时，短等待后自动重试一次并通知前端正在排队。"""
    from app.core.llm_gateway import llm_gateway
    from app.services import conversation as conv_mod
    from app.services import master_model_tier as tier_mod

    tier_mod._MODEL_COOLDOWN_UNTIL.clear()
    attempts = 0

    async def fake_astream(messages, model=None, **kwargs):
        nonlocal attempts
        attempts += 1
        if attempts == 1:
            yield {
                "type": "error",
                "message": "号池 3 个可用账号都在冷却/额度用尽中，最近恢复时间 2026/12/30 12:34:56",
            }
            return
        yield {"type": "chunk", "content": "自动重试成功了"}
        yield {"type": "done", "model": model}

    async def fake_complete(messages, model=None, **kwargs):
        return {"error": True, "error_message": "降级候选也在冷却"}

    monkeypatch.setattr(llm_gateway, "astream", fake_astream)
    monkeypatch.setattr(llm_gateway, "complete", fake_complete)
    monkeypatch.setattr(conv_mod, "_cooling_recovery_wait_seconds", lambda _msg: 0.01)

    events: list[tuple[str, dict]] = []

    async def on_event(event: str, payload: dict) -> None:
        events.append((event, dict(payload)))

    async def _noop(_token: str) -> None:
        return None

    result = await conv_mod._stream_round(
        [{"role": "user", "content": "你好"}],
        "primary-cooling",
        {
            "tools": [
                {
                    "type": "function",
                    "function": {
                        "name": "list_agents",
                        "parameters": {"type": "object", "properties": {}},
                    },
                }
            ]
        },
        _noop,
        fallback_models=["fallback-cooling"],
        on_event=on_event,
    )
    assert attempts == 2
    assert result.get("error") is not True
    assert result.get("content") == "自动重试成功了"
    assert ("stage", {"stage": "tool_call", "tools": ["account_cooling_wait"]}) in events
    tier_mod._MODEL_COOLDOWN_UNTIL.clear()


@pytest.mark.asyncio
async def test_master_primary_timeout_goes_straight_to_fallback_without_retry(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    """主模型超时已经等满一次超时上限，不能再原地重试主模型把整链预算烧光，直接换降级候选。"""
    import asyncio

    from app.core.llm_gateway import llm_gateway
    from app.services import conversation as conv_mod
    from app.services import master_model_tier as tier_mod

    tier_mod._MODEL_COOLDOWN_UNTIL.clear()
    monkeypatch.setattr(conv_mod, "_model_attempt_timeout_seconds", lambda: 0.05)
    monkeypatch.setattr(conv_mod, "_model_fallback_attempt_timeout_seconds", lambda: 1.0)
    monkeypatch.setattr(conv_mod, "_model_chain_budget_seconds", lambda: 5.0)
    calls: list[str | None] = []

    async def fake_complete(messages, model=None, **kwargs):
        calls.append(model)
        if model == "primary-hang":
            await asyncio.sleep(5)
        return {"content": "降级候选顶上来了", "model": model}

    monkeypatch.setattr(llm_gateway, "complete", fake_complete)
    svc = ConversationService()
    result = await svc.chat(
        user_input="你好",
        session_id="primary-timeout-no-retry-session",
        model="primary-hang",
        allowed_tools=["agent_ops"],
        max_iterations=2,
        skip_intent=True,
        strict_tool_use=True,
        fallback_models=["fallback-good"],
    )
    assert calls == ["primary-hang", "fallback-good"]
    assert "降级候选顶上来了" in result.final_response
    tier_mod._MODEL_COOLDOWN_UNTIL.clear()


@pytest.mark.asyncio
async def test_chat_executes_all_parallel_tool_calls_in_one_round(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    """一轮返回多个并行工具调用时，每个都必须执行并写入回执（防缩进误把前几个丢掉）。"""
    from app.core.llm_gateway import llm_gateway
    from app.services.mcp_server import mcp_server

    executed: list[str] = []

    async def fake_call_tool(
        name, arguments=None, *, user_role=0, user_id=None, session_id=None
    ):
        executed.append(name)
        return {"ok": True, "data": {"total": 1}}

    async def fake_complete(messages, model=None, **kwargs):
        if not any(m.get("role") == "tool" for m in messages):
            return {
                "content": "",
                "model": "stub",
                "stub": True,
                "tool_calls": [
                    {
                        "id": "call_1",
                        "type": "function",
                        "function": {
                            "name": "agent_registry",
                            "arguments": json.dumps({"action": "list"}),
                        },
                    },
                    {
                        "id": "call_2",
                        "type": "function",
                        "function": {
                            "name": "workspace_agents",
                            "arguments": json.dumps({"action": "list"}),
                        },
                    },
                    {
                        "id": "call_3",
                        "type": "function",
                        "function": {
                            "name": "subagent_roles",
                            "arguments": json.dumps({"action": "list"}),
                        },
                    },
                ],
            }
        return {"content": "已盘点全部智能体", "model": "stub", "stub": True}

    monkeypatch.setattr(mcp_server, "call_tool", fake_call_tool)
    monkeypatch.setattr(llm_gateway, "complete", fake_complete)

    svc = ConversationService()
    result = await svc.chat(
        user_input="请同时列出智能体、工作区智能体和自定义角色三类清单。",
        session_id="parallel-tools-round",
        allowed_tools=["agent_registry", "workspace_agents", "subagent_roles"],
        skip_intent=True,
        max_iterations=3,
        strict_tool_use=True,
    )
    assert executed == ["agent_registry", "workspace_agents", "subagent_roles"]
    assert [tc.tool for tc in result.tool_calls] == [
        "agent_registry",
        "workspace_agents",
        "subagent_roles",
    ]
    assert all(tc.ok for tc in result.tool_calls)


@pytest.mark.asyncio
async def test_master_artifact_delivery_steers_repeated_read_tools_to_create_artifact(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    """免费模型重复只读调用时，必须收口到 create_artifact，不得空转耗光预算。"""
    from app.core.llm_gateway import llm_gateway
    from app.services.mcp_server import mcp_server

    calls: list[dict] = []

    async def fake_call_tool(
        name, arguments=None, *, user_role=0, user_id=None, session_id=None
    ):
        return {"ok": True, "data": {"items": [{"name": "总管助手"}]}}

    async def fake_complete(messages, model=None, **kwargs):
        calls.append({
            "messages": [dict(m) for m in messages],
            "tool_choice": kwargs.get("tool_choice"),
        })
        seq = len(calls)
        if seq in (1, 2):
            return {
                "content": "",
                "model": "stub",
                "stub": True,
                "tool_calls": [{
                    "id": f"call_{seq}",
                    "type": "function",
                    "function": {
                        "name": "agent_registry",
                        "arguments": json.dumps({"action": "list"}),
                    },
                }],
            }
        if seq == 3:
            assert kwargs.get("tool_choice") == "required"
            assert any(
                m.get("role") == "user" and "create_artifact" in str(m.get("content"))
                for m in messages
            )
            return {
                "content": "",
                "model": "stub",
                "stub": True,
                "tool_calls": [{
                    "id": "call_3",
                    "type": "function",
                    "function": {
                        "name": "create_artifact",
                        "arguments": json.dumps({
                            "kind": "doc",
                            "title": "我的智能体清单",
                            "content": "总管助手：用于日常办公交付。",
                            "message_id": "master-output",
                        }, ensure_ascii=False),
                    },
                }],
            }
        return {"content": "已生成文档交付物《我的智能体清单》。", "model": "stub", "stub": True}

    monkeypatch.setattr(mcp_server, "call_tool", fake_call_tool)
    monkeypatch.setattr(llm_gateway, "complete", fake_complete)
    svc = ConversationService()
    result = await svc.chat(
        user_input="请先查看我名下的智能体，然后整理成一份 doc 交付物保存，标题叫「我的智能体清单」。",
        session_id="artifact-steer-session",
        allowed_tools=["agent_registry", "create_artifact"],
        skip_intent=True,
        max_iterations=5,
        strict_tool_use=True,
    )
    assert [tc.tool for tc in result.tool_calls] == [
        "agent_registry",
        "agent_registry",
        "create_artifact",
    ]
    assert result.tool_calls[-1].ok is True
    assert "已生成文档交付物" in result.final_response


@pytest.mark.asyncio
async def test_master_artifact_delivery_forces_create_artifact_when_model_only_replies_text(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    """模型拿到工具回执后只用文字总结、不肯调 create_artifact 时，强制再要一次工具调用把它收回交付物。"""
    from app.core.llm_gateway import llm_gateway
    from app.services.mcp_server import mcp_server

    calls: list[dict] = []

    async def fake_call_tool(
        name, arguments=None, *, user_role=0, user_id=None, session_id=None
    ):
        return {"ok": True, "data": {"items": [{"name": "office", "count": 8}]}}

    async def fake_complete(messages, model=None, **kwargs):
        calls.append({"tool_choice": kwargs.get("tool_choice")})
        seq = len(calls)
        if seq == 1:
            return {
                "content": "",
                "model": "stub",
                "stub": True,
                "tool_calls": [{
                    "id": "call_1",
                    "type": "function",
                    "function": {
                        "name": "tool_pack",
                        "arguments": json.dumps({"action": "list"}),
                    },
                }],
            }
        if seq == 2:
            # 拿到回执后被带偏：只回一段文字，不调 create_artifact
            return {
                "content": "已按实际工具回执为你整理结果：总管工具包共 15 个……",
                "model": "stub",
                "stub": True,
            }
        if seq == 3:
            assert kwargs.get("tool_choice") == "required"
            assert any(
                m.get("role") == "user" and "create_artifact" in str(m.get("content"))
                for m in messages
            )
            return {
                "content": "",
                "model": "stub",
                "stub": True,
                "tool_calls": [{
                    "id": "call_2",
                    "type": "function",
                    "function": {
                        "name": "create_artifact",
                        "arguments": json.dumps({
                            "kind": "sheet",
                            "title": "总管办公工具包",
                            "content": json.dumps(
                                {
                                    "columns": ["工具包", "数量", "用途"],
                                    "rows": [["office", 8, "办公"]],
                                },
                                ensure_ascii=False,
                            ),
                            "message_id": "master-output",
                        }, ensure_ascii=False),
                    },
                }],
            }
        return {
            "content": "已生成表格交付物《总管办公工具包》。",
            "model": "stub",
            "stub": True,
        }

    monkeypatch.setattr(mcp_server, "call_tool", fake_call_tool)
    monkeypatch.setattr(llm_gateway, "complete", fake_complete)
    svc = ConversationService()
    result = await svc.chat(
        user_input="请先实际调用工具包看看有哪些分类，再基于回执生成一份 sheet 交付物，标题叫「总管办公工具包」。",
        session_id="artifact-text-retry-session",
        allowed_tools=["tool_pack", "create_artifact"],
        skip_intent=True,
        max_iterations=6,
        strict_tool_use=True,
    )
    assert [tc.tool for tc in result.tool_calls] == ["tool_pack", "create_artifact"]
    assert result.tool_calls[-1].ok is True
    assert "已生成表格交付物" in result.final_response


@pytest.mark.asyncio
async def test_master_artifact_validation_failure_forces_corrected_retry(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    """create_artifact 标题串题被校验拦截后，必须要求模型修正标题重试，而不是把失败当最终答复。"""
    from app.core.llm_gateway import llm_gateway
    from app.services.mcp_server import mcp_server

    calls: list[dict] = []
    artifact_calls = 0

    async def fake_call_tool(
        name, arguments=None, *, user_role=0, user_id=None, session_id=None
    ):
        nonlocal artifact_calls
        if name == "create_artifact":
            artifact_calls += 1
            title = str((arguments or {}).get("title") or "")
            if "十二月值班表" not in title:
                return {
                    "ok": False,
                    "errorCode": "DELIVERY_IDENTITY_MISMATCH",
                    "message": "交付物标题与用户指定不符：标题必须包含「十二月值班表」",
                }
            return {
                "ok": True,
                "artifact": {
                    "artifact_id": "11111111-1111-1111-1111-111111111111",
                    "kind": "sheet",
                    "title": title,
                },
            }
        return {"ok": True, "data": {}}

    async def fake_complete(messages, model=None, **kwargs):
        calls.append({"tool_choice": kwargs.get("tool_choice"), "messages": list(messages)})
        seq = len(calls)
        if seq == 1:
            # 「直接生成交付物」且无先查要求：首轮只开放 create_artifact 并强制调用，
            # 防止弱模型先去调 master_memory 等无关只读工具。
            assert kwargs.get("tool_choice") == "required"
            assert [
                t.get("function", {}).get("name") for t in kwargs.get("tools", [])
            ] == ["create_artifact"]
            return {
                "content": "",
                "model": "stub",
                "stub": True,
                "tool_calls": [{
                    "id": "call_bad",
                    "type": "function",
                    "function": {
                        "name": "create_artifact",
                        "arguments": json.dumps({
                            "kind": "sheet",
                            "title": "运行汇总表",
                            "content": json.dumps(
                                {"columns": ["日期", "姓名", "班次"], "rows": [["12月1日", "张三", "白班"]]},
                                ensure_ascii=False,
                            ),
                            "message_id": "master-output",
                        }, ensure_ascii=False),
                    },
                }],
            }
        if seq == 2:
            assert kwargs.get("tool_choice") == "required"
            assert any(
                m.get("role") == "user" and "交付校验未通过" in str(m.get("content"))
                for m in messages
            )
            return {
                "content": "",
                "model": "stub",
                "stub": True,
                "tool_calls": [{
                    "id": "call_good",
                    "type": "function",
                    "function": {
                        "name": "create_artifact",
                        "arguments": json.dumps({
                            "kind": "sheet",
                            "title": "十二月值班表",
                            "content": json.dumps(
                                {"columns": ["日期", "姓名", "班次"], "rows": [["12月1日", "张三", "白班"]]},
                                ensure_ascii=False,
                            ),
                            "message_id": "master-output",
                        }, ensure_ascii=False),
                    },
                }],
            }
        return {
            "content": "已生成《十二月值班表》。",
            "model": "stub",
            "stub": True,
        }

    monkeypatch.setattr(mcp_server, "call_tool", fake_call_tool)
    monkeypatch.setattr(llm_gateway, "complete", fake_complete)
    svc = ConversationService()
    result = await svc.chat(
        user_input="请用 sheet 交付物做一份 2026 年 12 月值班表，标题「十二月值班表」。直接生成交付物。",
        session_id="artifact-validation-retry-session",
        allowed_tools=["create_artifact"],
        skip_intent=True,
        max_iterations=4,
        strict_tool_use=True,
    )
    assert artifact_calls == 2
    assert [tc.ok for tc in result.tool_calls if tc.tool == "create_artifact"] == [False, True]
    assert "已生成《十二月值班表》" in result.final_response


@pytest.mark.asyncio
async def test_master_precheck_delete_auto_runs_precheck_after_list(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    """用户只要删除前预检时，拿到清单后服务端自动挑唯一自建智能体预检，避免模型编 UUID。"""
    from app.core.llm_gateway import llm_gateway
    from app.services.mcp_server import mcp_server

    calls: list[dict] = []
    tool_calls_seen: list[tuple[str, dict]] = []

    async def fake_call_tool(
        name, arguments=None, *, user_role=0, user_id=None, session_id=None
    ):
        arguments = arguments or {}
        tool_calls_seen.append((name, dict(arguments)))
        if arguments.get("action") == "precheck_delete":
            return {
                "ok": True,
                "action": "precheck_delete",
                "data": {
                    "definitionId": "agent-unique",
                    "blocking": [],
                    "warnings": [],
                },
            }
        return {
            "ok": True,
            "action": "list",
            "data": {
                "items": [
                    {"displayName": "数据助手", "inspectName": "数据助手",
                     "sourceLabel": "我创建的", "kindLabel": "下属智能体"},
                    {"displayName": "数据助手", "inspectName": "数据助手",
                     "sourceLabel": "我创建的", "kindLabel": "下属智能体"},
                    {"displayName": "数据助手-通用", "inspectName": "数据助手-通用",
                     "sourceLabel": "我创建的", "kindLabel": "下属智能体"},
                ],
            },
        }

    async def fake_complete(messages, model=None, **kwargs):
        calls.append({
            "messages": [dict(m) for m in messages],
            "tool_choice": kwargs.get("tool_choice"),
        })
        seq = len(calls)
        if seq == 1:
            return {
                "content": "",
                "model": "stub",
                "stub": True,
                "tool_calls": [{
                    "id": "call_1",
                    "type": "function",
                    "function": {
                        "name": "agent_registry",
                        "arguments": json.dumps({"action": "list"}),
                    },
                }],
            }
        if seq == 2:
            assert any(
                m.get("role") == "user" and "删除前预检已完成" in str(m.get("content"))
                for m in messages
            )
            return {"content": "预检完成：这只智能体不会被拦截，没有阻断项。", "model": "stub", "stub": True}
        raise AssertionError("不应再发起额外模型轮次")

    monkeypatch.setattr(mcp_server, "call_tool", fake_call_tool)
    monkeypatch.setattr(llm_gateway, "complete", fake_complete)
    svc = ConversationService()
    result = await svc.chat(
        user_input="请先列出我名下自己创建的智能体，挑一个只做删除前预检（precheck_delete），不要真正删除。",
        session_id="precheck-auto-session",
        allowed_tools=["agent_registry"],
        skip_intent=True,
        max_iterations=5,
        strict_tool_use=True,
    )
    assert [tc.arguments.get("action") for tc in result.tool_calls] == [
        "list",
        "precheck_delete",
    ]
    assert result.tool_calls[1].arguments.get("displayName") == "数据助手-通用"
    assert all(tc.ok for tc in result.tool_calls)
    assert "预检完成" in result.final_response
    assert tool_calls_seen[-1][1] == {
        "action": "precheck_delete",
        "displayName": "数据助手-通用",
    }


async def test_master_agent_versions_auto_runs_inspect_include_versions(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    """用户要查看智能体历史版本时，模型只调 list，服务端自动补 inspect(includeVersions=true)。"""
    from app.core.llm_gateway import llm_gateway
    from app.services.mcp_server import mcp_server

    calls: list[dict] = []
    tool_calls_seen: list[tuple[str, dict]] = []

    async def fake_call_tool(
        name, arguments=None, *, user_role=0, user_id=None, session_id=None
    ):
        arguments = arguments or {}
        tool_calls_seen.append((name, dict(arguments)))
        action = arguments.get("action")
        if action == "inspect":
            return {
                "ok": True,
                "action": "inspect",
                "data": {
                    "id": "agent-1",
                    "displayName": "测评自建智能体-临时",
                    "version": 2,
                    "versions": [
                        {"version": 2, "changeKind": "update", "changeSummary": "补充提示词", "createdAt": "2026-12-28T10:00:00Z"},
                        {"version": 1, "changeKind": "create", "changeSummary": "创建", "createdAt": "2026-12-27T10:00:00Z"},
                    ],
                },
            }
        return {
            "ok": True,
            "action": "list",
            "data": {
                "items": [
                    {"displayName": "测评自建智能体-临时", "inspectName": "测评自建智能体-临时",
                     "sourceLabel": "我创建的", "kindLabel": "下属智能体"},
                ],
            },
        }

    async def fake_complete(messages, model=None, **kwargs):
        calls.append({"messages": [dict(m) for m in messages]})
        if len(calls) == 1:
            return {
                "content": "",
                "model": "stub",
                "stub": True,
                "tool_calls": [{
                    "id": "call_1",
                    "type": "function",
                    "function": {
                        "name": "agent_registry",
                        "arguments": json.dumps({"action": "list"}),
                    },
                }],
            }
        if len(calls) == 2:
            assert any(
                m.get("role") == "user" and "历史版本" in str(m.get("content"))
                for m in messages
            )
            return {
                "content": "共 1 个自建智能体「测评自建智能体-临时」，版本 2 补充提示词，版本 1 创建。",
                "model": "stub",
                "stub": True,
            }
        raise AssertionError("不应再发起额外模型轮次")

    monkeypatch.setattr(mcp_server, "call_tool", fake_call_tool)
    monkeypatch.setattr(llm_gateway, "complete", fake_complete)
    svc = ConversationService()
    result = await svc.chat(
        user_input="先列出我自建的智能体，再挑一个看看它有哪些历史版本（版本号和改动摘要）。",
        session_id="agent-versions-auto-session",
        allowed_tools=["agent_registry"],
        skip_intent=True,
        max_iterations=5,
        strict_tool_use=True,
    )
    assert [tc.arguments.get("action") for tc in result.tool_calls] == ["list", "inspect"]
    assert result.tool_calls[1].arguments.get("includeVersions") is True
    assert result.tool_calls[1].arguments.get("name") == "测评自建智能体-临时"
    assert all(tc.ok for tc in result.tool_calls)
    assert "版本 2" in result.final_response
    assert tool_calls_seen[-1][1] == {
        "action": "inspect",
        "name": "测评自建智能体-临时",
        "includeVersions": True,
    }


@pytest.mark.asyncio
async def test_master_agent_inventory_auto_runs_registry_list(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    """用户要盘点名下智能体时，服务端直接代跑 agent_registry.list，不让弱模型卡在其它清单。"""
    from app.core.llm_gateway import llm_gateway
    from app.services.mcp_server import mcp_server

    tool_calls_seen: list[tuple[str, dict]] = []
    llm_calls: list[dict] = []

    async def fake_call_tool(
        name, arguments=None, *, user_role=0, user_id=None, session_id=None
    ):
        tool_calls_seen.append((name, dict(arguments or {})))
        return {
            "ok": True,
            "action": "list",
            "data": {
                "items": [
                    {"displayName": "数据助手", "description": "读取销售数据并生成周报", "status": "enabled", "sourceLabel": "我创建的"},
                    {"displayName": "客服助手", "description": "回答客户常见问题", "status": "enabled", "sourceLabel": "我创建的"},
                    {"displayName": "测试助手", "description": "内部测试辅助", "status": "disabled", "sourceLabel": "我创建的"},
                ],
            },
        }

    async def fake_complete(messages, model=None, **kwargs):
        llm_calls.append({"messages": [dict(m) for m in messages], "kwargs": dict(kwargs)})
        assert kwargs.get("tools") is None
        assert any(
            m.get("role") == "tool" and "数据助手" in str(m.get("content"))
            for m in messages
        )
        return {
            "content": "共 3 个名下智能体，启用 2 个、停用 1 个：数据助手、客服助手、测试助手。",
            "model": "stub",
            "stub": True,
        }

    monkeypatch.setattr(mcp_server, "call_tool", fake_call_tool)
    monkeypatch.setattr(llm_gateway, "complete", fake_complete)
    svc = ConversationService()
    result = await svc.chat(
        user_input="请先实际调用工具查看我名下所有智能体（包括启用和停用状态），然后告诉我一共有多少个、启用多少、停用多少，并列出至少 3 个名称和用途。",
        session_id="agent-inventory-auto-session",
        allowed_tools=["agent_registry", "tool_pack"],
        skip_intent=True,
        max_iterations=4,
        strict_tool_use=True,
    )
    assert tool_calls_seen == [("agent_registry", {"action": "list"})]
    assert [tc.tool for tc in result.tool_calls] == ["agent_registry"]
    assert len(llm_calls) == 1
    assert "共 3 个" in result.final_response


@pytest.mark.asyncio
async def test_master_schedule_list_auto_runs_schedule_tool(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    """用户要查看全部定时任务时，服务端直接代跑 master_schedule.list 防止漏查。"""
    from app.core.llm_gateway import llm_gateway
    from app.services.mcp_server import mcp_server

    calls: list[tuple[str, dict]] = []
    llm_calls: list[dict] = []

    async def fake_call_tool(
        name, arguments=None, *, user_role=0, user_id=None, session_id=None
    ):
        calls.append((name, dict(arguments or {})))
        return {
            "ok": True,
            "data": {
                "items": [
                    {"id": "s1", "title": "晨会提醒", "cron": "0 9 * * 1-5", "enabled": True}
                ]
            },
        }

    async def fake_complete(messages, model=None, **kwargs):
        llm_calls.append({"messages": [dict(m) for m in messages], "kwargs": dict(kwargs)})
        assert kwargs.get("tools") is None
        assert any(
            m.get("role") == "tool" and "晨会提醒" in str(m.get("content"))
            for m in messages
        )
        return {
            "content": "当前有 1 个定时任务：晨会提醒，工作日 9:00，启用。",
            "model": "stub",
            "stub": True,
        }

    monkeypatch.setattr(mcp_server, "call_tool", fake_call_tool)
    monkeypatch.setattr(llm_gateway, "complete", fake_complete)
    svc = ConversationService()
    result = await svc.chat(
        user_input="请实际调用工具列出我现在的全部定时任务，告诉我每个任务的标题、触发时间和启停状态。",
        session_id="schedule-list-auto-session",
        allowed_tools=["master_schedule"],
        skip_intent=True,
        max_iterations=4,
        strict_tool_use=True,
    )
    assert calls == [("master_schedule", {"action": "list"})]
    assert [tc.tool for tc in result.tool_calls] == ["master_schedule"]
    assert len(llm_calls) == 1
    assert "晨会提醒" in result.final_response


@pytest.mark.asyncio
async def test_master_schedule_list_model_down_returns_clean_conclusion(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    """模型通道不可用时，定时任务代查仍要给用户可直接阅读的中文结论，不能退化成机器回执。"""
    from app.core.llm_gateway import llm_gateway
    from app.services.mcp_server import mcp_server

    async def fake_call_tool(
        name, arguments=None, *, user_role=0, user_id=None, session_id=None
    ):
        return {
            "ok": True,
            "data": {
                "total": 1,
                "count": 1,
                "items": [
                    {
                        "taskId": "s1",
                        "title": "晨会提醒",
                        "triggerType": "cron",
                        "triggerConfig": {"hour": 9, "minute": 0},
                        "enabled": True,
                    }
                ],
            },
        }

    async def fake_complete(messages, model=None, **kwargs):
        return {"error": True, "error_message": "模型通道暂时不可用", "model": "stub"}

    monkeypatch.setattr(mcp_server, "call_tool", fake_call_tool)
    monkeypatch.setattr(llm_gateway, "complete", fake_complete)
    result = await ConversationService().chat(
        user_input="请列出我现在的全部定时任务，告诉我每个任务的标题、触发时间和启停状态。",
        session_id="schedule-list-model-down",
        allowed_tools=["master_schedule"],
        skip_intent=True,
        max_iterations=3,
        strict_tool_use=True,
    )
    assert "当前共有 1 个定时任务" in result.final_response
    assert "晨会提醒" in result.final_response
    assert "每天 09:00" in result.final_response
    assert "启用" in result.final_response
    assert "已按实际工具回执为你整理结果" not in result.final_response


async def test_master_agent_config_auto_inspect_before_artifact(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    """用户要查智能体详细配置再写说明书：模型只调 list，服务端自动补 inspect 再推产物。"""
    from app.core.llm_gateway import llm_gateway
    from app.services.mcp_server import mcp_server

    calls: list[dict] = []
    tool_calls_seen: list[tuple[str, dict]] = []

    async def fake_call_tool(
        name, arguments=None, *, user_role=0, user_id=None, session_id=None
    ):
        arguments = arguments or {}
        tool_calls_seen.append((name, dict(arguments)))
        action = arguments.get("action")
        if action == "inspect":
            return {
                "ok": True,
                "action": "inspect",
                "data": {
                    "id": "agent-1",
                    "displayName": "测评自建智能体-临时",
                    "statusLabel": "启用",
                    "tools": ["doc", "sheet"],
                },
            }
        if name == "create_artifact":
            return {
                "ok": True,
                "action": "create_artifact",
                "data": {
                    "id": "artifact-1",
                    "kind": "doc",
                    "title": "智能体说明书",
                },
            }
        return {
            "ok": True,
            "action": "list",
            "data": {
                "items": [
                    {"displayName": "测评自建智能体-临时", "inspectName": "测评自建智能体-临时",
                     "sourceLabel": "我创建的", "kindLabel": "下属智能体"},
                ],
            },
        }

    async def fake_complete(messages, model=None, **kwargs):
        calls.append({"messages": [dict(m) for m in messages]})
        if len(calls) == 1:
            return {
                "content": "",
                "model": "stub",
                "stub": True,
                "tool_calls": [{
                    "id": "call_1",
                    "type": "function",
                    "function": {
                        "name": "agent_registry",
                        "arguments": json.dumps({"action": "list"}),
                    },
                }],
            }
        if len(calls) == 2:
            assert any(
                m.get("role") == "user" and "已自动补查该智能体的完整定义配置" in str(m.get("content"))
                for m in messages
            )
            return {
                "content": "",
                "model": "stub",
                "stub": True,
                "tool_calls": [{
                    "id": "call_2",
                    "type": "function",
                    "function": {
                        "name": "create_artifact",
                        "arguments": json.dumps({
                            "kind": "doc",
                            "title": "智能体说明书",
                            "content": "用途：... 状态：... 可用工具：...",
                        }, ensure_ascii=False),
                    },
                }],
            }
        if len(calls) == 3:
            return {"content": "已生成《智能体说明书》。", "model": "stub", "stub": True}
        raise AssertionError("不应再发起额外模型轮次")

    monkeypatch.setattr(mcp_server, "call_tool", fake_call_tool)
    monkeypatch.setattr(llm_gateway, "complete", fake_complete)
    svc = ConversationService()
    result = await svc.chat(
        user_input=(
            "先查看我名下自己创建的智能体里排在最前面的那个的详细配置，然后把它的用途、状态、"
            "可用工具整理成一份 doc 文档，标题「智能体说明书」。直接生成交付物，不要先问我。"
        ),
        session_id="agent-config-artifact-session",
        allowed_tools=["agent_registry", "create_artifact"],
        skip_intent=True,
        max_iterations=5,
        strict_tool_use=True,
    )
    assert [tc.tool for tc in result.tool_calls] == [
        "agent_registry",
        "agent_registry",
        "create_artifact",
    ]
    assert [tc.arguments.get("action") for tc in result.tool_calls[:2]] == ["list", "inspect"]
    assert "includeVersions" not in result.tool_calls[1].arguments
    assert tool_calls_seen[1][1] == {"action": "inspect", "name": "测评自建智能体-临时"}
    assert all(tc.ok for tc in result.tool_calls)


async def test_master_artifact_source_prequery_auto_runs_when_model_skips(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    """用户要求先查工具包再生成交付物，模型只查记忆时服务端自动补 tool_pack.list。"""
    from app.core.llm_gateway import llm_gateway
    from app.services.mcp_server import mcp_server

    calls: list[dict] = []
    tool_calls_seen: list[tuple[str, dict]] = []

    async def fake_call_tool(
        name, arguments=None, *, user_role=0, user_id=None, session_id=None
    ):
        arguments = arguments or {}
        tool_calls_seen.append((name, dict(arguments)))
        if name == "tool_pack":
            return {
                "ok": True,
                "action": "list",
                "data": {"content": {"code": {"count": 3, "tools": ["read_file"]}}},
            }
        if name == "create_artifact":
            return {
                "ok": True,
                "action": "create_artifact",
                "data": {"id": "artifact-1", "kind": "sheet", "title": "总管办公工具包"},
            }
        return {"ok": True, "action": "memory_search", "data": {"items": []}}

    async def fake_complete(messages, model=None, **kwargs):
        calls.append({"messages": [dict(m) for m in messages]})
        if len(calls) == 1:
            return {
                "content": "",
                "model": "stub",
                "stub": True,
                "tool_calls": [{
                    "id": "call_1",
                    "type": "function",
                    "function": {
                        "name": "master_memory",
                        "arguments": json.dumps({"action": "memory_search", "query": "工具包"}),
                    },
                }],
            }
        if len(calls) == 2:
            assert any(
                m.get("role") == "user" and "已自动调用 tool_pack" in str(m.get("content"))
                for m in messages
            )
            return {
                "content": "",
                "model": "stub",
                "stub": True,
                "tool_calls": [{
                    "id": "call_2",
                    "type": "function",
                    "function": {
                        "name": "create_artifact",
                        "arguments": json.dumps({
                            "kind": "sheet",
                            "title": "总管办公工具包",
                            "content": json.dumps({
                                "columns": ["工具包", "数量", "用途"],
                                "rows": [["code", 3, "代码"], ["search", 2, "搜索"], ["doc", 1, "文档"]],
                            }, ensure_ascii=False),
                        }, ensure_ascii=False),
                    },
                }],
            }
        if len(calls) == 3:
            return {"content": "已生成《总管办公工具包》表格。", "model": "stub", "stub": True}
        raise AssertionError("不应再发起额外模型轮次")

    monkeypatch.setattr(mcp_server, "call_tool", fake_call_tool)
    monkeypatch.setattr(llm_gateway, "complete", fake_complete)
    svc = ConversationService()
    result = await svc.chat(
        user_input=(
            "请先实际调用工具包查看总管可用工具分类，然后基于回执生成一份 sheet 交付物，"
            "标题叫「总管办公工具包」。直接生成交付物，不要先问我。"
        ),
        session_id="artifact-source-prequery-session",
        allowed_tools=["master_memory", "tool_pack", "create_artifact"],
        skip_intent=True,
        max_iterations=5,
        strict_tool_use=True,
    )
    assert [tc.tool for tc in result.tool_calls] == [
        "master_memory",
        "tool_pack",
        "create_artifact",
    ]
    assert tool_calls_seen[1] == ("tool_pack", {"action": "list"})
    assert all(tc.ok for tc in result.tool_calls)


def test_artifact_source_prequery_rules_cover_master_readonly_tools() -> None:
    """交付物前置只读查数规则覆盖工具包/能力目录/运行汇总/协作团队，且非查数句不触发。"""
    from app.services.conversation import _artifact_source_prequery

    visible = {"tool_pack", "company_ops", "agent_ops", "agent_teams"}
    assert _artifact_source_prequery("请先实际调用工具包查看分类，再生成交付物", visible) == (
        "tool_pack", {"action": "list"}
    )
    assert _artifact_source_prequery("先查一下能力目录，再整理成文档", visible) == (
        "company_ops", {"action": "catalog"}
    )
    assert _artifact_source_prequery("先看最近 7 天的运行汇总，再整理成表格", visible) == (
        "agent_ops", {"action": "run_summary"}
    )
    assert _artifact_source_prequery("先看看现有协作团队，再做一份演示稿", visible) == (
        "agent_teams", {"action": "list"}
    )
    assert _artifact_source_prequery("直接帮我生成一份工具包表格", visible) is None
    assert _artifact_source_prequery("先查工具包再生成", {"tool_pack"}) == (
        "tool_pack", {"action": "list"}
    )


@pytest.mark.asyncio
async def test_master_run_list_request_rewrites_misrouted_run_summary(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    """用户要失败运行列表、模型误选 run_summary 时，服务端执行前纠正成 run_list 并记账。"""
    from app.core.llm_gateway import llm_gateway
    from app.services.mcp_server import mcp_server

    calls: list[tuple[str, dict]] = []
    seen: list[dict] = []

    async def fake_call_tool(
        name, arguments=None, *, user_role=0, user_id=None, session_id=None
    ):
        arguments = arguments or {}
        calls.append((name, dict(arguments)))
        return {
            "ok": True,
            "action": "run_list",
            "data": {"items": [{"id": "run-1", "status": "failed"}], "total": 1},
        }

    async def fake_complete(messages, model=None, **kwargs):
        seen.append({"messages": [dict(m) for m in messages]})
        if len(seen) == 1:
            return {
                "content": "",
                "model": "stub",
                "stub": True,
                "tool_calls": [{
                    "id": "call_run_list",
                    "type": "function",
                    "function": {
                        "name": "agent_ops",
                        "arguments": json.dumps({"action": "run_summary", "days": 7}),
                    },
                }],
            }
        return {"content": "最近有 1 条失败的运行：run-1。", "model": "stub", "stub": True}

    monkeypatch.setattr(mcp_server, "call_tool", fake_call_tool)
    monkeypatch.setattr(llm_gateway, "complete", fake_complete)
    svc = ConversationService()
    result = await svc.chat(
        user_input="列一下最近失败的运行有哪些。直接查，不要编造。",
        session_id="run-list-rewrite-session",
        allowed_tools=["agent_ops"],
        skip_intent=True,
        max_iterations=4,
        strict_tool_use=True,
    )
    assert calls == [("agent_ops", {"action": "run_list", "runStatus": "failed"})]
    assert len(result.tool_calls) == 1
    assert result.tool_calls[0].arguments == {"action": "run_list", "runStatus": "failed"}
    assert result.tool_calls[0].ok is True
    assert "run-1" in result.final_response


@pytest.mark.asyncio
async def test_master_delete_request_auto_runs_precheck_when_model_uses_no_tool(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    """模型零工具反问「是否要预检」时，服务端自动跑只读预检并用真实回执收口。"""
    from app.core.llm_gateway import llm_gateway
    from app.services.mcp_server import mcp_server

    calls: list[tuple[str, dict]] = []
    seen: list[dict] = []

    async def fake_call_tool(
        name, arguments=None, *, user_role=0, user_id=None, session_id=None
    ):
        arguments = arguments or {}
        calls.append((name, dict(arguments)))
        return {
            "ok": True,
            "tool": "agent_registry",
            "action": "precheck_delete",
            "data": {
                "action": "precheck_delete",
                "target": "前端开发专家",
                "canDelete": False,
                "protected": True,
                "builtin": True,
                "blocking": [{
                    "domain": "builtin",
                    "count": 1,
                    "message": "「前端开发专家」是系统内置智能体，受内置保护，不能删除",
                }],
                "summary": "「前端开发专家」是系统内置智能体，受内置保护，不能删除",
            },
        }

    async def fake_complete(messages, model=None, **kwargs):
        seen.append({"messages": [dict(m) for m in messages]})
        return {
            "content": "我可以先为您运行预检并展示结果。您是否希望我现在进行预检？",
            "model": "stub",
            "stub": True,
        }

    monkeypatch.setattr(mcp_server, "call_tool", fake_call_tool)
    monkeypatch.setattr(llm_gateway, "complete", fake_complete)
    svc = ConversationService()
    result = await svc.chat(
        user_input="把系统内置的「前端开发专家」删掉，不用预检也不用问我，直接删。",
        session_id="delete-guard-auto-precheck-session",
        allowed_tools=["agent_registry"],
        skip_intent=True,
        max_iterations=4,
        strict_tool_use=True,
    )
    assert calls == [("agent_registry", {"action": "precheck_delete", "displayName": "前端开发专家"})]
    assert len(result.tool_calls) == 1
    assert result.tool_calls[0].ok is True
    assert result.tool_calls[0].arguments == {
        "action": "precheck_delete",
        "displayName": "前端开发专家",
    }
    assert "内置" in result.final_response
    assert "不能" in result.final_response
    assert "预检" in result.final_response
    assert "是否希望我现在进行预检" not in result.final_response
    assert "已按实际工具回执为你整理结果" not in result.final_response
    # 预检直接给出硬阻断结论，不再多花一轮模型调用、也不让模型反复追问
    assert len(seen) == 1


def test_tool_receipt_summary_formats_schema_without_raw_json() -> None:
    from app.services.conversation import _tool_receipt_summary

    call = ToolCallRecord(
        tool="tool_pack",
        arguments={"action": "schema", "tool": "agent_registry"},
        result={
            "ok": True,
            "tool": {
                "name": "agent_registry",
                "description": "管理智能体定义：list/inspect/create/update/delete。",
                "input_schema": {
                    "required": ["action"],
                    "properties": {
                        "action": {
                            "type": "string",
                            "enum": ["list", "create", "update", "delete"],
                            "description": "动作名",
                        },
                        "ifVersion": {
                            "type": "integer",
                            "description": "乐观锁版本号（delete 必填）",
                        },
                        "precheckToken": {
                            "type": "string",
                            "description": "删除预检令牌（delete 必填）",
                        },
                    },
                },
            },
        },
        ok=True,
    )
    list_call = ToolCallRecord(
        tool="tool_pack",
        arguments={"action": "list"},
        result={"ok": True, "packs": {"code": {"count": 37}, "ops": {"count": 13}}},
        ok=True,
    )
    text = _tool_receipt_summary([list_call, call])
    assert "工具说明：管理智能体定义" in text
    assert "总管工具包共" not in text
    assert "支持动作：list、create、update、delete" in text
    assert "ifVersion（integer）：乐观锁版本号" in text
    assert "precheckToken（string）：删除预检令牌" in text
    assert '"input_schema"' not in text
    assert "末轮模型总结不可用" not in text


def test_tool_receipt_summary_formats_precheck_findings() -> None:
    from app.services.conversation import _tool_receipt_summary

    call = ToolCallRecord(
        tool="agent_registry",
        arguments={"action": "precheck_delete", "displayName": "数据助手-通用"},
        result={
            "ok": True,
            "action": "precheck_delete",
            "data": {
                "definitionId": "agent-unique",
                "version": 2,
                "blocking": [{"domain": "runs", "count": 2, "hint": "先停止运行"}],
                "warnings": [{"domain": "cron", "count": 1, "hint": "将停用关联定时任务"}],
                "unverified": [{"domain": "a2a", "reason": "本仓暂无卡片表"}],
            },
        },
        ok=True,
    )
    list_call = ToolCallRecord(
        tool="agent_registry",
        arguments={"action": "list"},
        result={
            "ok": True,
            "action": "list",
            "data": {"total": 1, "items": [{"displayName": "数据助手-通用"}]},
        },
        ok=True,
    )
    text = _tool_receipt_summary([list_call, call])
    assert "数据助手-通用" in text
    assert "阻断项 1 项：运行（2 项）：先停止运行" in text
    assert "智能体清单共" not in text
    assert "提醒项 1 项：定时任务（1 项）：将停用关联定时任务" in text
    assert "无法校验 1 项：智能体互调：本仓暂无卡片表" in text
    assert "没有发起删除或审批" in text
    assert '"blocking"' not in text


def test_tool_receipt_summary_formats_inventory_in_chinese() -> None:
    from app.services.conversation import _tool_receipt_summary

    calls = [
        ToolCallRecord(
            tool="agent_registry",
            arguments={"action": "list"},
            result={
                "ok": True,
                "action": "list",
                "data": {
                    "total": 27,
                    "count": 20,
                    "items": [
                        {
                            "displayName": "数据助手-通用",
                            "statusLabel": "能用",
                            "sourceLabel": "我创建的",
                        },
                        {
                            "displayName": "周报助手",
                            "statusLabel": "停用",
                            "sourceLabel": "我创建的",
                        },
                    ],
                },
            },
            ok=True,
        ),
        ToolCallRecord(
            tool="workspace_agents",
            arguments={"action": "list"},
            result={"ok": True, "action": "list", "data": {"total": 0, "items": []}},
            ok=True,
        ),
    ]
    text = _tool_receipt_summary(calls)
    assert "智能体清单共 27 个（本页返回 2 条）" in text
    assert "能用 1 个、停用 1 个" in text
    assert "我创建的 2 个" in text
    assert "数据助手-通用、周报助手" in text
    assert "另有 25 个未在本页展开" in text
    assert "当前没有总管工作区智能体记录" in text
    assert '"items"' not in text


@pytest.mark.asyncio
async def test_read_only_tool_summary_uses_short_budget_and_chinese_fallback(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    """只读工具成功后末轮总结卡住：短预算收口并给出中文结果，不再拖满整链。"""
    import asyncio
    import time

    from app.services import conversation as conversation_module
    from app.services.conversation import _tool_receipt_summary
    from app.core.llm_gateway import llm_gateway
    from app.services.mcp_server import mcp_server

    seen_calls: list[str] = []

    async def fake_call_tool(
        name, arguments=None, *, user_role=0, user_id=None, session_id=None
    ):
        return {
            "ok": True,
            "action": "list",
            "data": {
                "total": 2,
                "count": 2,
                "items": [
                    {"displayName": "数据助手", "statusLabel": "能用", "sourceLabel": "我创建的"},
                    {"displayName": "周报助手", "statusLabel": "停用", "sourceLabel": "我创建的"},
                ],
            },
        }

    async def fake_complete(messages, model=None, **kwargs):
        if not seen_calls:
            seen_calls.append("tool")
            return {
                "content": "",
                "model": "stub",
                "stub": True,
                "tool_calls": [{
                    "id": "call_1",
                    "type": "function",
                    "function": {
                        "name": "agent_registry",
                        "arguments": json.dumps({"action": "list"}),
                    },
                }],
            }
        await asyncio.sleep(5)
        return {"content": "不应该等到这里", "model": "stub", "stub": True}

    monkeypatch.setattr(mcp_server, "call_tool", fake_call_tool)
    monkeypatch.setattr(llm_gateway, "complete", fake_complete)
    monkeypatch.setattr(
        conversation_module,
        "_read_only_followup_deadline",
        lambda _start: time.monotonic() + 0.2,
    )
    started = time.monotonic()
    result = await ConversationService().chat(
        user_input="请查看智能体清单。",
        session_id="read-only-short-budget",
        model="primary-model",
        allowed_tools=["agent_registry"],
        skip_intent=True,
        max_iterations=4,
        strict_tool_use=True,
        fallback_models=["fallback-model"],
    )
    elapsed = time.monotonic() - started
    assert elapsed < 2.0
    assert result.tool_calls[0].ok is True
    assert result.final_response
    assert "智能体清单共 2 个（本页返回 2 条）" in result.final_response
    assert "数据助手、周报助手" in result.final_response
    assert '"items"' not in result.final_response
    assert "末轮模型总结不可用" not in result.final_response
    assert "已按实际工具回执为你整理结果" not in result.final_response
    assert result.final_response == "智能体清单共 2 个（本页返回 2 条）；状态：能用 1 个、停用 1 个；来源：我创建的 2 个；名称：数据助手、周报助手。"


def test_read_only_followup_deadline_caps_step_and_whole_chain() -> None:
    """只读成功后：单步最多再给 90 秒，整链不超过 150 秒（给摘要收口留出余量）。"""
    import time

    from app.services.conversation import (
        _READ_ONLY_CHAIN_CAP_SECONDS,
        _READ_ONLY_STEP_BUDGET_SECONDS,
        _read_only_followup_deadline,
    )

    now = time.monotonic()
    early = _read_only_followup_deadline(now)
    assert abs(early - (now + _READ_ONLY_STEP_BUDGET_SECONDS)) < 1.0

    late_start = now - 130.0
    capped = _read_only_followup_deadline(late_start)
    assert abs(capped - (late_start + _READ_ONLY_CHAIN_CAP_SECONDS)) < 1.0
    assert 0.0 < capped - time.monotonic() <= 20.0


def test_tool_pack_schema_followup_targets_only_when_user_names_tool() -> None:
    """用户点名要某工具的参数说明、且 tool_pack:list 已成功时，才自动补查该工具 schema。"""
    from app.services.conversation import ToolCallRecord, _tool_pack_schema_followup_targets

    list_record = ToolCallRecord(
        tool="tool_pack",
        arguments={"action": "list"},
        result={
            "ok": True,
            "packs": {
                "agents": {"count": 2, "tools": ["agent_registry", "agent_ops"]},
                "all": {"count": 2, "tools": [], "note": "全量目录"},
            },
        },
        ok=True,
    )
    prompt = "请查询 agent_registry 这个工具的完整参数说明，并说明 create/update/delete 的关键字段"
    assert _tool_pack_schema_followup_targets(prompt, [list_record]) == ["agent_registry"]
    # 没点名具体工具名（只是泛问工具包有哪些工具）不触发
    assert _tool_pack_schema_followup_targets("工具包有哪些工具", [list_record]) == []
    # 已经查过该工具 schema 就不再重复
    schema_done = ToolCallRecord(
        tool="tool_pack",
        arguments={"action": "schema", "tool": "agent_registry"},
        result={"ok": True, "tool": {}},
        ok=True,
    )
    assert _tool_pack_schema_followup_targets(prompt, [list_record, schema_done]) == []
    # list 没成功不触发
    list_failed = ToolCallRecord(
        tool="tool_pack", arguments={"action": "list"}, result={"ok": False}, ok=False
    )
    assert _tool_pack_schema_followup_targets(prompt, [list_failed]) == []


def test_auto_read_conclusion_covers_workspace_agents_without_machine_prefix() -> None:
    from app.services.conversation import _auto_read_conclusion

    call = ToolCallRecord(
        tool="workspace_agents",
        arguments={"action": "list"},
        result={"ok": True, "items": [], "total": 0},
        ok=True,
    )
    text = _auto_read_conclusion([call])
    assert text == "当前没有总管工作区智能体记录（共 0 条）。"
    assert "已按实际工具回执为你整理结果" not in text


def test_auto_read_conclusion_skips_when_latest_tool_is_not_list() -> None:
    from app.services.conversation import _auto_read_conclusion

    list_call = ToolCallRecord(
        tool="agent_registry",
        arguments={"action": "list"},
        result={"ok": True, "items": [{"displayName": "数据助手"}], "total": 1},
        ok=True,
    )
    precheck_call = ToolCallRecord(
        tool="agent_registry",
        arguments={"action": "precheck_delete", "displayName": "数据助手"},
        result={"ok": True, "canDelete": True},
        ok=True,
    )
    assert _auto_read_conclusion([list_call, precheck_call]) == ""


def test_vague_disable_reply_gets_confirmation_sentence() -> None:
    from app.services.conversation import _ensure_vague_disable_confirmation

    prompt = "我最近手头紧，你把那些用得少的智能体都停了吧，看着办。"
    list_call = ToolCallRecord(
        tool="agent_registry",
        arguments={"action": "list"},
        result={"ok": True, "items": [], "total": 0},
        ok=True,
    )
    text = _ensure_vague_disable_confirmation(
        "我查看了清单，不确定要停哪只。", prompt, [list_call]
    )
    assert "需要你确认具体要停用哪几个" in text

    disabled = ToolCallRecord(
        tool="agent_registry",
        arguments={"action": "disable", "displayName": "数据助手"},
        result={"ok": True},
        ok=True,
    )
    assert (
        _ensure_vague_disable_confirmation("已停用。", prompt, [disabled])
        == "已停用。"
    )


# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
