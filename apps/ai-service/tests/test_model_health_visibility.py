"""模型目录可用性白名单回归测试(2027-01-01)。

生产实测:swiftapi 的 23 个模型首次探测就 401 Invalid token,却因为状态停在
pending 被 /llm/models 与 /api/chat/models 原样返回给选择器。这里钉住:
① 有探测台账时只放行 healthy, pending/down/unknown 全部隐藏;
② pending 状态和 auth 归因会随状态文件落盘并在重启后恢复;
③ 账户级鉴权错误刷新原因但不抹掉已实测健康的好模型。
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


def test_filter_available_keeps_legacy_behavior_when_no_states_loaded() -> None:
    svc = _service()
    models = [{"id": "a"}, {"id": "b"}]
    assert svc.filter_available(models) == models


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


def test_account_level_auth_marks_reason_but_keeps_proven_healthy(monkeypatch) -> None:
    svc = _service()
    now = time.time()
    svc._catalog = {"workbuddy/good": "workbuddy", "swiftapi/dead": "swiftapi"}
    svc._states = {
        "workbuddy/good": ModelProbeState(status="healthy", checked_at=now),
        "swiftapi/dead": ModelProbeState(status="pending", checked_at=now),
    }

    async def _probe(mid: str, provider_hint: str) -> ProbeOutcome:
        return ProbeOutcome(
            ok=False,
            http_status=401,
            error="HTTP 401: Invalid token",
            account_level=True,
        )

    async def _no_context() -> None:
        return None

    monkeypatch.setattr(svc, "_probe_model", _probe)
    monkeypatch.setattr(svc, "_run_context_probes", _no_context)
    asyncio.run(svc._refresh_all())
    assert svc._states["workbuddy/good"].status == "healthy"
    assert svc._states["workbuddy/good"].reason == ""
    assert svc._states["swiftapi/dead"].status == "pending"
    assert svc._states["swiftapi/dead"].reason == "auth"
    assert svc._states["swiftapi/dead"].error.startswith("HTTP 401")


def test_non_chat_models_not_marked_down_by_chat_probe(monkeypatch) -> None:
    """非聊天协议模型不能被 /chat/completions 的报错误判成 down。

    生产实测:Cloudflare flux-1-schnell 报 "Additional or unevaluated properties
    '/messages'"、whisper-large-v3-turbo 报 "required properties at '/' are 'audio'";
    二者都真实可用,却因聊天探针请求形态不对被 down 隐藏。Gemini TTS 走聊天接口时
    还会被额外发一次无用工具探针,把免费额度打光后反而被判 quota down。模型级跳过,
    不再发聊天请求或工具请求。
    """
    svc = _service()
    # 故意不传 category:启动自举 build_model_catalog() 的条目就是未 annotate 形态,
    # 必须由 observe_catalog 复用 model_catalog.classify_model 补齐分类。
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
            {
                "id": "gemini/gemini-3.8-flash-tts",
                "provider": "gemini",
            },
            {
                "id": "loomy/seedance-2-0",
                "provider": "loomy",
            },
            {
                "id": "openai/gpt-chat",
                "provider": "openai",
            },
        ]
    )
    called: list[str] = []

    def fake_build_target(mid: str, hint: str):
        called.append(mid)
        return None

    async def _no_context() -> None:
        return None

    async def _no_persist(*args, **kwargs) -> None:
        return None

    monkeypatch.setattr(mh, "_build_probe_target", fake_build_target)
    monkeypatch.setattr(svc, "_run_context_probes", _no_context)
    monkeypatch.setattr(svc, "_persist_probe_status", _no_persist)
    asyncio.run(svc._refresh_all())

    assert called == ["openai/gpt-chat"], "只允许对话分类走聊天补全探活"
    non_chat_ids = [
        "@cf/black-forest-labs/flux-1-schnell",
        "@cf/openai/whisper-large-v3-turbo",
        "gemini/gemini-3.8-flash-tts",
        "loomy/seedance-2-0",
    ]
    for mid in non_chat_ids:
        state = svc._states[mid]
        assert state.status == "healthy", mid
        assert state.error == "", mid
    assert svc._categories["gemini/gemini-3.8-flash-tts"] == "tts"
    assert svc._categories["loomy/seedance-2-0"] == "video"
    visible = {
        str(m["id"])
        for m in svc.filter_available([{"id": mid} for mid in non_chat_ids])
    }
    assert visible == set(non_chat_ids)


def test_status_counts_only_current_catalog_states() -> None:
    """刷新状态里的 healthy/down 只统计当前候选目录,不混入已下架/隐藏模型的旧状态。"""
    svc = _service()
    svc._catalog = {"a": "p1", "b": "p2"}
    svc._states = {
        "a": ModelProbeState(status="healthy"),
        "b": ModelProbeState(status="down", reason="quota"),
        "hidden-old": ModelProbeState(status="down", reason="quota"),
        "stale-old": ModelProbeState(status="healthy"),
    }
    svc._last_done = 5  # 上一轮探测 5 个,目录后来缩减到 2 个
    st = svc.get_status()
    assert st["total"] == 2
    assert st["done"] == 2, "完成数不能超过当前候选总数(done<=total)"
    assert st["healthy"] == 1
    assert st["down"] == 1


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


def test_prepare_runtime_catalog_keeps_modality_entries(monkeypatch) -> None:
    """启动自举与 /llm/models 必须共用同一条目录管线:模态条目不能被 availability 摘掉。

    生产实测自举少了 restore_modality_entries,探测目录只有 144 个模型,TTS 等
    30 个模态条目落在外面,遗留的 429 状态等不到复测恢复。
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
    ids = {m["id"] for m in out}
    assert "gemini/gemini-3.8-flash-tts" in ids
    assert "loomy/seedance-2-0" in ids
    assert "openai/gpt-chat" in ids
