"""模型目录可用性白名单回归测试(2027-01-01)。

生产实测:swiftapi 的 23 个模型首次探测就 401 Invalid token,却因为状态停在
pending 被 /llm/models 与 /api/chat/models 原样返回给选择器。这里钉住:
① 无论探测台账是否为空,都只放行 healthy(pending/down/unknown 全部隐藏);
② pending 状态和 auth 归因会随状态文件落盘并在重启后恢复(observe_catalog 不清硬失败);
③ 账户级鉴权错误单次保留健康结论,连续达到阈值后降级,复测成功自动恢复;
④ 目录管线对模态模型同样服从 provider 可用性过滤。
"""

from __future__ import annotations

import asyncio
import json
import time

from app.services import model_health as mh
from app.services.model_health import ModelHealthService, ModelProbeState, ProbeOutcome


def _service() -> ModelHealthService:
    svc = ModelHealthService()
    svc._save_states = lambda: None  # type: ignore[method-assign]
    return svc


def test_filter_available_only_keeps_healthy_when_states_exist() -> None:
    svc = _service()
    now = time.time()
    svc._states = {
        "ok/healthy": ModelProbeState(status="healthy", checked_at=now),
        "bad/pending-auth": ModelProbeState(status="pending", checked_at=now, reason="auth"),
        "bad/down": ModelProbeState(status="down", checked_at=now, reason="quota"),
    }
    models = [
        {"id": "ok/healthy"},
        {"id": "bad/pending-auth"},
        {"id": "bad/down"},
        {"id": "new/unknown"},
    ]
    assert [m["id"] for m in svc.filter_available(models)] == ["ok/healthy"]


def test_filter_available_returns_empty_when_no_states_loaded() -> None:
    """台账为空(全新安装/状态文件丢失)时也不能宽松放行未经探测的模型。"""
    svc = _service()
    models = [{"id": "a"}, {"id": "b"}]
    assert svc.filter_available(models) == []


def test_pending_state_and_auth_reason_roundtrip(monkeypatch, tmp_path) -> None:
    state_file = tmp_path / "model_health_state.json"
    monkeypatch.setattr(mh, "_STATE_FILE", state_file)
    now = time.time()
    # 2 小时前的 401:超出普通 1 小时 TTL,但在硬失败 6 小时内,必须能被恢复。
    state_file.write_text(
        json.dumps(
            {
                "models": {
                    "swiftapi/dead": {
                        "status": "pending",
                        "checked_at": now - 2 * 3600,
                        "reason": "auth",
                        "error": "HTTP 401: Invalid token",
                    },
                    "swiftapi/stale": {
                        "status": "pending",
                        "checked_at": now - 2 * 3600,
                        "reason": "",
                    },
                }
            }
        ),
        encoding="utf-8",
    )
    svc = ModelHealthService()
    svc._load_states()
    assert "swiftapi/dead" in svc._states
    assert svc._states["swiftapi/dead"].status == "pending"
    assert svc._states["swiftapi/dead"].reason == "auth"
    assert "swiftapi/stale" not in svc._states
    # 首个 /llm/models 请求会调 observe_catalog;2 小时前的 auth 结论属硬失败
    # 6 小时档,不能被普通 1 小时 TTL 清掉。
    svc.observe_catalog([{"id": "swiftapi/dead", "provider": "swiftapi"}])
    assert "swiftapi/dead" in svc._states
    assert svc._states["swiftapi/dead"].reason == "auth"


def test_save_states_uses_hard_failure_ttl(monkeypatch, tmp_path) -> None:
    state_file = tmp_path / "model_health_state.json"
    monkeypatch.setattr(mh, "_STATE_FILE", state_file)
    now = time.time()
    svc = ModelHealthService()
    svc._states = {
        "swiftapi/dead": ModelProbeState(
            status="pending", checked_at=now - 2 * 3600, reason="auth", error="401"
        ),
        "other/stale": ModelProbeState(status="pending", checked_at=now - 2 * 3600),
    }
    svc._save_states()
    saved = json.loads(state_file.read_text(encoding="utf-8"))
    assert "swiftapi/dead" in saved["models"]
    assert "other/stale" not in saved["models"]


def test_account_level_auth_marks_reason_keeps_once_then_degrades_and_recovers(
    monkeypatch,
) -> None:
    svc = _service()
    now = time.time()
    svc._catalog = {"workbuddy/good": "workbuddy", "swiftapi/dead": "swiftapi"}
    svc._states = {
        "workbuddy/good": ModelProbeState(status="healthy", checked_at=now),
        "swiftapi/dead": ModelProbeState(status="pending", checked_at=now),
    }
    mode = {"ok": False}

    async def _probe(mid: str, provider_hint: str) -> ProbeOutcome:
        if mode["ok"]:
            return ProbeOutcome(ok=True, stream_ok=True)
        return ProbeOutcome(
            ok=False,
            http_status=401,
            error="HTTP 401: Invalid token",
            account_level=True,
        )

    async def _no_context() -> None:
        return None

    async def _no_persist(*args, **kwargs) -> None:
        return None

    monkeypatch.setattr(svc, "_probe_model", _probe)
    monkeypatch.setattr(svc, "_run_context_probes", _no_context)
    monkeypatch.setattr(svc, "_persist_probe_status", _no_persist)

    asyncio.run(svc._refresh_all())
    assert svc._states["workbuddy/good"].status == "healthy"
    assert svc._states["workbuddy/good"].reason == ""
    assert svc._states["workbuddy/good"].consecutive_failures == 1
    assert svc._states["swiftapi/dead"].status == "pending"
    assert svc._states["swiftapi/dead"].reason == "auth"
    assert svc._states["swiftapi/dead"].error.startswith("HTTP 401")

    # 连续第二次账户级 401:key 确实失效,不再永久保留 healthy,隐藏等待复测。
    asyncio.run(svc._refresh_all())
    assert svc._states["workbuddy/good"].status == "down"
    assert svc._states["workbuddy/good"].reason == "auth"

    # 上游恢复后下一轮复测成功自动恢复 healthy 并清空归因/失败计数。
    mode["ok"] = True
    asyncio.run(svc._refresh_all())
    assert svc._states["workbuddy/good"].status == "healthy"
    assert svc._states["workbuddy/good"].reason == ""
    assert svc._states["workbuddy/good"].consecutive_failures == 0


def _fake_non_chat_target(mid: str, hint: str):
    """给非对话协议探活测试造目标,基础地址对齐各厂商真实协议形态。"""
    code = mh._infer_provider_code(mid) or hint or ""
    bases = {
        "gemini": "https://generativelanguage.googleapis.com/v1beta/openai/chat/completions",
        "qwen": "https://dashscope.aliyuncs.com/compatible-mode/v1/chat/completions",
        "cloudflare_workers_ai": "https://api.cloudflare.com/client/v4/accounts/x/ai/v1/chat/completions",
        "swiftapi_image": "https://api.x6m6x.com/v1/chat/completions",
    }
    chat_url = bases.get(code, f"https://api.{code or 'unknown'}.example/v1/chat/completions")
    return mh._ProbeTarget(
        code=code,
        chat_url=chat_url,
        headers={"Authorization": "Bearer test-key", "Content-Type": "application/json"},
        proxy=None,
        upstream_model=mh._strip_upstream_prefix(mid, code),
    )


def test_non_chat_models_use_protocol_probe_not_chat_probe(monkeypatch) -> None:
    """非对话模型走各自的零计费协议探活,且绝不发送 /chat/completions。

    回执全部取自 2027-01-02 生产实测:
    - Cloudflare flux-1-schnell 空 body → 400 Bad input / required properties；
    - Gemini TTS 原生模型元数据 GET → 200 name=models/...；
    - 通义向量缺 input → 400 input.texts should not be null；
    - 通义重排缺 input → 400 Field required: input；
    - SwiftAPI 只读 /models → 200 data 列表(这里密钥有效)。
    """
    svc = _service()
    svc.observe_catalog(
        [
            {
                "id": "@cf/black-forest-labs/flux-1-schnell",
                "provider": "cloudflare_workers_ai",
            },
            {
                "id": "@cf/openai/whisper-large-v3-turbo",
                "provider": "cloudflare_workers_ai",
            },
            {"id": "gemini/gemini-3.8-flash-tts", "provider": "gemini"},
            {"id": "qwen3.7-text-embedding", "provider": "qwen"},
            {"id": "qwen3.7-text-rerank", "provider": "qwen"},
            {"id": "swiftapi_image/gpt-image-2.5", "provider": "swiftapi_image"},
            {"id": "pollinations/sana", "provider": "pollinations"},
            {"id": "loomy/seedance-2-0", "provider": "loomy"},
        ]
    )
    sent: list[tuple[str, str, str, dict | None]] = []

    async def fake_send(target, method, url, body=None, extra_headers=None):
        sent.append((target.code, method, url, body))
        assert "/chat/completions" not in url, "非对话模型禁止走聊天补全探活"
        if target.code == "cloudflare_workers_ai":
            return (
                400,
                '{"errors":[{"message":"AiError: Bad input: Error: required properties '
                "at '/' are 'prompt' (c112cb8b)\"}],\"success\":false}",
            )
        if target.code == "gemini":
            assert method == "GET" and url.endswith("/models/gemini-3.8-flash-tts")
            assert extra_headers and extra_headers.get("x-goog-api-key") == "test-key"
            return 200, '{"name":"models/gemini-3.8-flash-tts","displayName":"Gemini 3.8 Flash TTS"}'
        if target.code == "qwen":
            assert method == "POST" and body == {"model": target.upstream_model}
            if target.upstream_model == "qwen3.7-text-rerank":
                return 400, '{"code":"InvalidParameter","message":"Field required: input"}'
            return (
                400,
                '{"error":{"message":"input.texts should not be null",'
                '"type":"InvalidParameter","code":"InvalidParameter"}}',
            )
        if target.code == "swiftapi_image":
            assert method == "GET" and url.endswith("/v1/models")
            return 200, '{"data":[{"id":"gpt-image-2.5"}]}'
        if target.code == "pollinations":
            assert method == "GET" and url == "https://image.pollinations.ai/models"
            return 200, '["sana"]'
        if target.code == "loomy":
            assert method == "GET" and url.endswith("/v1/models")
            return 200, '{"data":[{"id":"seedance-2-0"}]}'
        raise AssertionError(f"未预期的探针请求: {target.code} {method} {url} {body}")

    async def fail_chat_probe(*args, **kwargs):
        raise AssertionError("非对话模型不得调用聊天补全探针")

    monkeypatch.setattr(mh, "_build_probe_target", _fake_non_chat_target)
    monkeypatch.setattr(mh, "_send_modality_request", fake_send)
    monkeypatch.setattr(mh, "_stream_chat", fail_chat_probe)

    ids = [
        "@cf/black-forest-labs/flux-1-schnell",
        "@cf/openai/whisper-large-v3-turbo",
        "gemini/gemini-3.8-flash-tts",
        "qwen3.7-text-embedding",
        "qwen3.7-text-rerank",
        "swiftapi_image/gpt-image-2.5",
        "pollinations/sana",
        "loomy/seedance-2-0",
    ]
    for mid in ids:
        outcome = asyncio.run(svc._probe_model(mid, svc._catalog[mid]))
        assert outcome.ok is True, (mid, outcome)
        assert outcome.error == "", mid
    assert len(sent) == len(ids)
    assert svc._categories["gemini/gemini-3.8-flash-tts"] == "tts"
    assert svc._categories["pollinations/sana"] == "image"
    assert svc._categories["loomy/seedance-2-0"] == "video"


def test_non_chat_protocol_probe_detects_auth_and_missing_models(monkeypatch) -> None:
    """真实失败必须被协议探活识别:SwiftAPI 401 密钥无效连续两次降级,模型不存在一次判死。"""
    svc = _service()
    svc.observe_catalog(
        [
            {"id": "swiftapi_image/gpt-image-2.5", "provider": "swiftapi_image"},
            {"id": "qwen3.7-text-embedding", "provider": "qwen"},
            {"id": "@cf/black-forest-labs/flux-1-schnell", "provider": "cloudflare_workers_ai"},
            {"id": "gemini/gemini-3.8-flash-tts", "provider": "gemini"},
        ]
    )

    async def fake_send(target, method, url, body=None, extra_headers=None):
        if target.code == "swiftapi_image":
            return (
                401,
                '{"code":"INVALID_API_KEY","message":"密钥无效，请检查密钥是否完整、是否已被删除。"}',
            )
        if target.code == "qwen":
            return (
                404,
                '{"error":{"message":"The model `qwen3.7-text-embedding` does not exist",'
                '"code":"model_not_found"}}',
            )
        if target.code == "cloudflare_workers_ai":
            return 400, '{"success":false,"errors":[{"code":7000,"message":"No route for that URI"}]}'
        return 404, '{"error":{"code":404,"message":"Model is not found: models/x"}}'

    async def _no_context() -> None:
        return None

    async def _no_persist(*args, **kwargs) -> None:
        return None

    monkeypatch.setattr(mh, "_build_probe_target", _fake_non_chat_target)
    monkeypatch.setattr(mh, "_send_modality_request", fake_send)
    monkeypatch.setattr(svc, "_run_context_probes", _no_context)
    monkeypatch.setattr(svc, "_persist_probe_status", _no_persist)

    # 模型不存在/无路由:一次即模型级判死。
    for mid, provider in (
        ("qwen3.7-text-embedding", "qwen"),
        ("@cf/black-forest-labs/flux-1-schnell", "cloudflare_workers_ai"),
        ("gemini/gemini-3.8-flash-tts", "gemini"),
    ):
        outcome = asyncio.run(svc._probe_model(mid, provider))
        assert outcome.ok is False, mid
        assert outcome.model_level is True, (mid, outcome)

    # SwiftAPI 401(密钥无效)是账户级:首次保留已有健康,连续第二次才降级隐藏。
    swift = "swiftapi_image/gpt-image-2.5"
    svc._states[swift] = ModelProbeState(status="healthy", checked_at=time.time())
    asyncio.run(svc._refresh_all())
    account = asyncio.run(svc._probe_model(swift, "swiftapi_image"))
    assert account.ok is False and account.account_level is True
    assert svc._states[swift].status == "healthy"
    assert svc._states[swift].consecutive_failures >= 1
    # 复测一次(仍 401)后必须降级为 down 并归因 auth。
    svc._states.pop("swiftapi_image/gpt-image-2.5", None)
    svc._states[swift] = ModelProbeState(status="healthy", consecutive_failures=1)
    asyncio.run(svc._refresh_all())
    assert svc._states[swift].status == "down"
    assert svc._states[swift].reason == "auth"


def test_qwen_non_embedding_model_skips_embedding_probe(monkeypatch) -> None:
    """通义语音/图像等非向量模型不能走 /embeddings 缺参校验冒充健康。"""
    svc = _service()
    svc.observe_catalog(
        [{"id": "qwen3.7-omni-tts", "provider": "qwen", "category": "tts"}]
    )
    sent: list[tuple[str, str, dict | None]] = []

    async def fake_send(target, method, url, body=None, extra_headers=None):
        sent.append((method, url, body))
        assert "/chat/completions" not in url
        assert not url.endswith("/embeddings")
        assert method == "GET" and url.endswith("/compatible-mode/v1/models")
        return 200, '{"data":[{"id":"qwen3.7-omni-tts"}]}'

    monkeypatch.setattr(mh, "_build_probe_target", _fake_non_chat_target)
    monkeypatch.setattr(mh, "_send_modality_request", fake_send)

    outcome = asyncio.run(svc._probe_model("qwen3.7-omni-tts", "qwen"))
    assert outcome.ok is True, outcome
    assert len(sent) == 1


def test_status_counts_only_current_catalog_states() -> None:
    """刷新状态里的 healthy/down/pending/unknown 只统计当前候选目录,不混入隐藏旧状态。"""
    svc = _service()
    svc._catalog = {"a": "p1", "b": "p2", "c": "p3", "d": "p4"}
    svc._states = {
        "a": ModelProbeState(status="healthy"),
        "b": ModelProbeState(status="down", reason="quota"),
        "d": ModelProbeState(status="pending", reason="auth"),
        "hidden-old": ModelProbeState(status="down", reason="quota"),
        "stale-old": ModelProbeState(status="healthy"),
    }
    svc._last_done = 5  # 上一轮探测 5 个,目录后来缩减到 4 个
    st = svc.get_status()
    assert st["total"] == 4
    assert st["done"] == 4, "完成数不能超过当前候选总数(done<=total)"
    assert st["healthy"] == 1
    assert st["down"] == 1
    assert st["pending"] == 1
    assert st["unknown"] == 1


def test_non_chat_models_skip_context_probe_and_stale_caps(monkeypatch) -> None:
    """媒体模型标 healthy 后不能进入 16k 长上下文聊天针测,历史 context_ok=False 也不透出。"""
    monkeypatch.setenv("MODEL_HEALTH_CONTEXT_PROBES_PER_CYCLE", "10")
    monkeypatch.setenv("MODEL_HEALTH_CONTEXT_PROBE_TOKENS", "500")
    svc = _service()
    svc.observe_catalog(
        [
            {"id": "@cf/black-forest-labs/flux-1-schnell", "provider": "cloudflare_workers_ai"},
            {"id": "gemini/gemini-3.8-flash-tts", "provider": "gemini"},
            {"id": "openai/gpt-chat", "provider": "openai"},
        ]
    )
    svc._states = {
        "@cf/black-forest-labs/flux-1-schnell": ModelProbeState(
            status="healthy", context_ok=False, context_tokens=16000
        ),
        "gemini/gemini-3.8-flash-tts": ModelProbeState(status="healthy", context_ok=False),
        "openai/gpt-chat": ModelProbeState(status="healthy"),
    }
    calls: list[str] = []

    async def fake_probe(target, tokens):
        calls.append(target.upstream_model)
        return True, ""

    monkeypatch.setattr(
        mh,
        "_build_probe_target",
        lambda mid, hint: mh._ProbeTarget("alpha", "http://x", {}, None, mid),
    )
    monkeypatch.setattr(svc, "_probe_context", fake_probe)
    asyncio.run(svc._run_context_probes())

    assert calls == ["openai/gpt-chat"], "只有对话类模型参与长上下文针测"
    caps = svc.get_caps_verified("@cf/black-forest-labs/flux-1-schnell")
    assert caps["context"]["ok"] is None
    assert caps["stream"] is None and caps["tools"] is None


def test_prepare_runtime_catalog_respects_provider_availability_for_modalities(
    monkeypatch,
) -> None:
    """启动自举与 /llm/models 共用同一条目录管线;provider 不可用时模态条目也必须隐藏。

    2027-01-01 起移除模态条目无条件补回:非对话模型已跳过聊天探针,统一服从
    provider 级可用性过滤,避免 401/网络错误的平台模型被复活。
    """
    from app.services import model_catalog_policy as policy
    from app.services.model_availability import model_availability

    models = [
        {"id": "gemini/gemini-3.8-flash-tts", "provider": "gemini"},
        {"id": "openai/gpt-chat", "provider": "openai"},
        {"id": "loomy/seedance-2-0", "provider": "loomy"},
    ]
    monkeypatch.setattr(
        model_availability,
        "get_available_models",
        lambda items: [m for m in items if m.get("provider") == "openai"],
    )
    out = policy.prepare_runtime_catalog(models)
    assert [m["id"] for m in out] == ["openai/gpt-chat"]


def test_merge_modality_headers_gemini_drops_bearer() -> None:
    """Gemini 原生元数据只带 x-goog-api-key,不能同时带 Bearer(生产实测会 401)。"""
    merged = mh._merge_modality_headers(
        {"Authorization": "Bearer test-key", "Content-Type": "application/json"},
        {"x-goog-api-key": "test-key"},
    )
    assert "Authorization" not in merged
    assert merged["x-goog-api-key"] == "test-key"
    plain = mh._merge_modality_headers(
        {"Authorization": "Bearer test-key", "Content-Type": "application/json"},
        None,
    )
    assert plain["Authorization"] == "Bearer test-key"
