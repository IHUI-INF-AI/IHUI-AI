# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""号池工具调用桥端到端(2026-12-11)。

这里不 mock litellm，而是起一个真实的 HTTP 服务，**严格复刻号池 /v1 网关的
schema 行为**（apps/api/src/routes/v1-ai-core.ts）：

- 只放行 system / user / assistant 三种 role；
- 出现 `tools` / `tool_choice` → 400；
- 出现 `assistant.tool_calls` → 400；
- 出现 `role=tool` → 400；
- 模型侧不给原生 tool_calls，把调用写进正文（`[[TOOL_CALL]]...[[/TOOL_CALL]]`）。

链路：LLMGateway.complete / astream → litellm → 本地 HTTP → 严格 schema 网关
→ 正文解析 → 标准 tool_calls。网关一旦收到不该收的字段就 400，桥接层漏接
任何一环都会在这里红。
"""
from __future__ import annotations

import json
import threading
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from typing import Any

import pytest

TOOLS = [
    {
        "type": "function",
        "function": {
            "name": "read_file",
            "description": "读取文件内容",
            "parameters": {
                "type": "object",
                "properties": {"path": {"type": "string"}},
                "required": ["path"],
            },
        },
    }
]


class _PoolHandler(BaseHTTPRequestHandler):
    server_version = "PoolGatewayMock/1.0"

    def log_message(self, *args: Any) -> None:  # 静默，不污染测试输出
        return

    def do_POST(self) -> None:  # noqa: N802 - http.server 约定
        length = int(self.headers.get("Content-Length") or 0)
        raw = self.rfile.read(length) if length else b"{}"
        try:
            body = json.loads(raw)
        except ValueError:
            self._err(400, "bad json")
            return

        # —— 严格复刻号池 schema ——
        if body.get("tools") or body.get("tool_choice"):
            self._err(400, "tools/tool_choice not allowed")
            return
        for message in body.get("messages") or []:
            if not isinstance(message, dict):
                continue
            role = message.get("role")
            if role not in ("system", "user", "assistant"):
                self._err(400, f"role {role!r} not allowed")
                return
            if role == "assistant" and message.get("tool_calls"):
                self._err(400, "assistant.tool_calls not allowed")
                return

        self.server.captured.append(  # type: ignore[attr-defined]
            {"messages": body.get("messages") or [], "stream": bool(body.get("stream"))}
        )
        text = self.server.reply_text  # type: ignore[attr-defined]
        model = body.get("model") or "pool-mock"

        if body.get("stream"):
            self._stream(text, model)
            return

        self._json(
            200,
            {
                "id": "chatcmpl-pool-mock",
                "object": "chat.completion",
                "created": 0,
                "model": model,
                "choices": [
                    {
                        "index": 0,
                        "message": {"role": "assistant", "content": text},
                        "finish_reason": "stop",
                    }
                ],
                "usage": {"prompt_tokens": 12, "completion_tokens": 8, "total_tokens": 20},
            },
        )

    def _stream(self, text: str, model: str) -> None:
        self.send_response(200)
        self.send_header("Content-Type", "text/event-stream")
        self.send_header("Cache-Control", "no-cache")
        self.end_headers()

        def frame(payload: dict[str, Any]) -> None:
            self.wfile.write(b"data: " + json.dumps(payload).encode() + b"\n\n")
            self.wfile.flush()

        for i in range(0, len(text), 6):
            frame(
                {
                    "id": "chatcmpl-pool-mock",
                    "object": "chat.completion.chunk",
                    "created": 0,
                    "model": model,
                    "choices": [
                        {
                            "index": 0,
                            "delta": {"content": text[i : i + 6]},
                            "finish_reason": None,
                        }
                    ],
                }
            )
        frame(
            {
                "id": "chatcmpl-pool-mock",
                "object": "chat.completion.chunk",
                "created": 0,
                "model": model,
                "choices": [{"index": 0, "delta": {}, "finish_reason": "stop"}],
                "usage": {
                    "prompt_tokens": 12,
                    "completion_tokens": 8,
                    "total_tokens": 20,
                },
            }
        )
        self.wfile.write(b"data: [DONE]\n\n")
        self.wfile.flush()

    def _json(self, status: int, payload: dict[str, Any]) -> None:
        data = json.dumps(payload).encode()
        self.send_response(status)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(data)))
        self.end_headers()
        self.wfile.write(data)

    def _err(self, status: int, message: str) -> None:
        rejected = getattr(self.server, "rejected", None)
        if rejected is not None:
            rejected.append({"status": status, "message": message})
        self._json(
            status,
            {"error": {"message": message, "type": "invalid_request_error"}},
        )


@pytest.fixture()
def pool_gateway():
    server = ThreadingHTTPServer(("127.0.0.1", 0), _PoolHandler)
    server.captured = []  # type: ignore[attr-defined]
    server.rejected = []  # type: ignore[attr-defined]
    server.reply_text = ""  # type: ignore[attr-defined]
    thread = threading.Thread(target=server.serve_forever, daemon=True)
    thread.start()
    try:
        yield server
    finally:
        server.shutdown()
        server.server_close()


def _patch_gateway(monkeypatch, gateway, port: int) -> None:
    async def fake_resolve(model: str, owner_uuid=None, **_kw):
        bare = model.split("/", 1)[1] if "/" in model else model
        return ("test-key", f"http://127.0.0.1:{port}/v1", f"openai/{bare}", None, None)

    monkeypatch.setattr(gateway, "_resolve", fake_resolve)
    monkeypatch.setattr(type(gateway), "_is_stub_mode", staticmethod(lambda: False))


@pytest.mark.asyncio
async def test_complete_bridge_end_to_end(pool_gateway, monkeypatch):
    """非流式：tools 被渲染进 system、被网关收下，正文调用被还原成 tool_calls。"""
    from app.core.llm_gateway import LLMGateway

    port = pool_gateway.server_address[1]
    pool_gateway.reply_text = (
        "我来读一下。\n"
        "[[TOOL_CALL]]"
        '{"name": "read_file", "arguments": {"path": "README.md"}}'
        "[[/TOOL_CALL]]"
    )
    gateway = LLMGateway()
    _patch_gateway(monkeypatch, gateway, port)

    # 桥解析成功必须回写实证 supported(把历史 tool_call_empirical=false 翻正)
    from app.core import llm_gateway as lg

    recorded: list[dict] = []

    async def _fake_record(**kwargs):
        recorded.append(kwargs)

    async def _fake_provider(model):
        return "ihui_relay"

    monkeypatch.setattr(lg, "record_tool_capability_verdict", _fake_record)
    monkeypatch.setattr(lg, "_resolve_provider_code", _fake_provider)

    result = await gateway.complete(
        [{"role": "user", "content": "读一下 README 的第一行"}],
        model="ihui_relay/raccoon/sn-qwen4-max",
        tools=TOOLS,
    )

    assert any(
        r.get("verdict") == "supported" and "sn-qwen4-max" in str(r.get("model_id"))
        for r in recorded
    ), f"桥成功未回写实证: {recorded}"

    # 网关确实收到了注入后的 system（含工具清单）
    assert pool_gateway.captured, "网关没收到请求"
    first = pool_gateway.captured[0]["messages"]
    assert first[0]["role"] == "system"
    assert "read_file" in str(first[0]["content"])

    # 响应侧：正文里的调用被还原
    assert result.get("tool_calls"), result
    call = result["tool_calls"][0]
    assert call["function"]["name"] == "read_file"
    assert json.loads(call["function"]["arguments"]) == {"path": "README.md"}
    assert result.get("text_tool_bridge") is True
    assert "TOOL_CALL" not in (result.get("content") or "")


@pytest.mark.asyncio
async def test_multi_turn_tool_result_feeds_back(pool_gateway, monkeypatch):
    """多轮：tool 结果回灌时被改写成 user 文本，网关不 400，且能产出最终答复。"""
    from app.core.llm_gateway import LLMGateway

    port = pool_gateway.server_address[1]
    pool_gateway.reply_text = (
        "[[TOOL_CALL]]"
        '{"name": "read_file", "arguments": {"path": "README.md"}}'
        "[[/TOOL_CALL]]"
    )
    gateway = LLMGateway()
    _patch_gateway(monkeypatch, gateway, port)

    first = await gateway.complete(
        [{"role": "user", "content": "读一下 README 的第一行"}],
        model="ihui_relay/raccoon/sn-qwen4-max",
        tools=TOOLS,
    )
    assert first.get("tool_calls")

    # 第二轮：把 assistant.tool_calls + tool 结果按内部结构回灌
    pool_gateway.reply_text = "README 第一行是项目标题。"
    second = await gateway.complete(
        [
            {"role": "user", "content": "读一下 README 的第一行"},
            {
                "role": "assistant",
                "content": "",
                "tool_calls": first["tool_calls"],
            },
            {
                "role": "tool",
                "tool_call_id": first["tool_calls"][0]["id"],
                "name": "read_file",
                "content": "# IHUI AI",
            },
        ],
        model="ihui_relay/raccoon/sn-qwen4-max",
        tools=TOOLS,
    )

    # 网关第二轮没有 400（否则这里会是异常/降级结果）
    assert len(pool_gateway.captured) >= 2
    second_messages = pool_gateway.captured[-1]["messages"]
    assert all(m.get("role") in ("system", "user", "assistant") for m in second_messages)
    assert any("[工具结果" in str(m.get("content") or "") for m in second_messages)

    assert second.get("content") == "README 第一行是项目标题。"
    assert not second.get("tool_calls")


@pytest.mark.asyncio
async def test_astream_bridge_end_to_end(pool_gateway, monkeypatch):
    """流式：正文先进缓冲，流尾还原 tool_calls，且客户端不看到协议标记。"""
    from app.core.llm_gateway import LLMGateway

    port = pool_gateway.server_address[1]
    pool_gateway.reply_text = (
        "[[TOOL_CALL]]"
        '{"name": "read_file", "arguments": {"path": "README.md"}}'
        "[[/TOOL_CALL]]"
    )
    gateway = LLMGateway()
    _patch_gateway(monkeypatch, gateway, port)

    events = []
    async for event in gateway.astream(
        [{"role": "user", "content": "读一下 README 的第一行"}],
        model="ihui_relay/raccoon/sn-qwen4-max",
        tools=TOOLS,
    ):
        events.append(event)

    tool_events = [e for e in events if e.get("type") == "tool_calls"]
    assert tool_events, f"没产出 tool_calls 事件: {[e.get('type') for e in events]}"
    call = tool_events[0]["tool_calls"][0]
    assert call["function"]["name"] == "read_file"
    assert json.loads(call["function"]["arguments"]) == {"path": "README.md"}

    chunks = "".join(
        e.get("content") or "" for e in events if e.get("type") == "chunk"
    )
    assert "TOOL_CALL" not in chunks, f"协议标记漏给客户端: {chunks!r}"


@pytest.mark.asyncio
async def test_without_bridge_pool_gateway_rejects_tools(pool_gateway, monkeypatch):
    """反向对照：把桥拆掉后，同一请求必须被号池网关打回 400。

    这条用来证明上面三条绿不是"碰巧"——桥真的是必需的。
    同时还原 capability（supports_tools=True），模拟修复前的真实状态：
    tools 直发上游 → 严格 schema 拒绝。
    """
    from app.core import llm_gateway as lg
    from app.core import provider_caps as pc

    port = pool_gateway.server_address[1]
    pool_gateway.reply_text = "不该走到这里"
    gateway = lg.LLMGateway()
    _patch_gateway(monkeypatch, gateway, port)

    monkeypatch.setattr(lg, "_TEXT_TOOL_PROTOCOL_MODEL_PREFIXES", ())
    monkeypatch.setitem(
        pc.PROVIDER_CAPS, "ihui_relay", pc.ProviderCap(supports_tools=True)
    )

    # complete() 内部会把上游 400 收口成降级结果，不保证向上抛异常——
    # 真正要钉住的是"号池网关当场拒绝"，所以以网关侧记录为准。
    result = None
    try:
        result = await gateway.complete(
            [{"role": "user", "content": "读文件"}],
            model="ihui_relay/raccoon/sn-qwen4-max",
            tools=TOOLS,
        )
    except Exception:
        result = None

    assert pool_gateway.rejected, "网关没拒绝——说明 tools 被桥摘掉了，反向对照失效"
    assert any(r["status"] == 400 for r in pool_gateway.rejected)
    assert any("tools" in r["message"] for r in pool_gateway.rejected)
    if result is not None:
        assert not result.get("tool_calls")


@pytest.mark.asyncio
async def test_tool_choice_none_bypasses_bridge(pool_gateway, monkeypatch):
    """tool_choice='none'：不注入工具说明、也不带 tools，模型按普通对话回答。"""
    from app.core.llm_gateway import LLMGateway

    port = pool_gateway.server_address[1]
    pool_gateway.reply_text = "不需要工具，直接回答。"
    gateway = LLMGateway()
    _patch_gateway(monkeypatch, gateway, port)

    result = await gateway.complete(
        [{"role": "user", "content": "你好"}],
        model="ihui_relay/raccoon/sn-qwen4-max",
        tools=TOOLS,
        tool_choice="none",
    )

    assert result.get("content") == "不需要工具，直接回答。"
    assert not result.get("tool_calls")
    assert pool_gateway.captured
    sent = json.dumps(pool_gateway.captured[-1]["messages"], ensure_ascii=False)
    assert "read_file" not in sent, "tool_choice=none 不应注入工具说明"


@pytest.mark.asyncio
async def test_unknown_tool_name_is_not_restored(pool_gateway, monkeypatch):
    """越界工具名：解析层按 allowed_names 拒绝还原，正文保持原样（不冒充成功）。"""
    from app.core.llm_gateway import LLMGateway

    port = pool_gateway.server_address[1]
    pool_gateway.reply_text = (
        "[[TOOL_CALL]]"
        '{"name": "rm_rf", "arguments": {"path": "/"}}'
        "[[/TOOL_CALL]]"
    )
    gateway = LLMGateway()
    _patch_gateway(monkeypatch, gateway, port)

    result = await gateway.complete(
        [{"role": "user", "content": "删掉根目录"}],
        model="ihui_relay/raccoon/sn-qwen4-max",
        tools=TOOLS,
    )

    assert not result.get("tool_calls"), "未登记工具不应被还原成调用"
    assert "rm_rf" in (result.get("content") or ""), "原样保留，便于审计定位"
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
