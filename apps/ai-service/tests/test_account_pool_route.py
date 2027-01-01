# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""admin 账号池反代：官方厂商形态改写到本机 /v1，不依赖用户 API Key。"""

from __future__ import annotations

import re
from pathlib import Path

import pytest

import app.core.account_pool_route as route
from app.core.internal_ticket import InternalServiceCredentialError


@pytest.fixture(autouse=True)
def _reset_pool_health():
    """每个用例前后都把健康快照清空:它是模块级状态,不许在用例之间串味。"""
    route.set_pool_health_snapshot(None)
    yield
    route.set_pool_health_snapshot(None)


def test_bare_official_name_targets_gateway(monkeypatch):
    monkeypatch.delenv("IHUI_API_KEY", raising=False)
    monkeypatch.delenv("ACCOUNT_POOL_GATEWAY_BASE", raising=False)
    resolved = route.account_pool_resolution("glm-5.4")
    assert resolved is not None
    key, base, litellm_model = resolved
    assert key == route.ACCOUNT_POOL_SERVICE_BEARER
    assert base.endswith("/v1")
    assert litellm_model == "openai/glm-5.4"


def test_gateway_base_auto_uses_shared_resolver(monkeypatch):
    import app.core.account_pool_gateway as gateway

    monkeypatch.setenv("ACCOUNT_POOL_GATEWAY_BASE", "auto")
    monkeypatch.setenv("ACCOUNT_POOL_RELAY_API_KEY", "relay-key-for-test")
    seen: list[dict] = []

    def fake_resolve(**kwargs):
        seen.append(kwargs)
        return "http://127.0.0.1:8805/v1"

    monkeypatch.setattr(gateway, "resolve_account_pool_gateway", fake_resolve)
    assert route.account_pool_gateway_base() == "http://127.0.0.1:8805/v1"
    assert seen and seen[0]["relay_key"] == "relay-key-for-test"
    assert route.is_account_pool_base("http://127.0.0.1:8802/v1") is True
    assert route.is_account_pool_base("http://127.0.0.1:9999/v1") is False


def test_vendor_prefix_targets_gateway(monkeypatch):
    monkeypatch.delenv("IHUI_API_KEY", raising=False)
    monkeypatch.setenv("ACCOUNT_POOL_GATEWAY_BASE", "http://127.0.0.1:8802/v1")
    resolved = route.account_pool_resolution("deepseek/deepseek-v4-flash")
    assert resolved is not None
    assert resolved[2] == "openai/deepseek/deepseek-v4-flash"


def test_pool_prefix_is_not_rewritten():
    # 2026-12-16 更正:workbuddy/ 不是池内句柄,是网关 8802 上的一个 provider
    # 前缀(relay-account-format.ts 的 RELAY_PROVIDERS 里有 workbuddy;号池表
    # ai_relay_account_pool 里也有 workbuddy 的号)。原先把 workbuddy/ 当
    # "已在池里" 放行 ⇒ 掉到 _resolve_provider 读 .env 里不存在的
    # workbuddy_relay 配置 ⇒ MODEL_NOT_CONFIGURED,号明明在却用不上。
    assert route.gateway_model_of("workbuddy/deepseek-v4-flash") == "workbuddy/deepseek-v4-flash"
    # 2026-12-17:raccoon/ 也是 8802 网关上的 admin 账号池渠道句柄，不落 .env
    assert route.gateway_model_of("raccoon/sn-glm-5-3-flash") == "raccoon/sn-glm-5-3-flash"
    # 2026-12-17:admin 号池其他渠道句柄同样交给 8802 网关，不落 .env
    for name in ("doubao/seed-lite-7b", "cursor/composer-2.5", "loomy/spark-x2.6", "zcode/glm-5.3-flash"):
        assert route.gateway_model_of(name) == name
    assert route.gateway_model_of("ihui/glm-5.3") is None
    assert route.account_pool_resolution("ihui/glm-5.3") is None


def test_every_relay_provider_prefix_routes_to_account_pool():
    """apps/api 的全部账号池渠道句柄都必须被判成账号池模型。

    单一真相源 = packages/types/src/relay-providers.ts 的 ``RELAY_PROVIDERS``
    （apps/api/src/services/relay-account-format.ts 原样转出）。
    2026-12-20 实测:``trae/Doubao-Seed-2.1-Pro`` 漏在表外,ai-service 回落时
    掉进默认 openai 路由并挂满 API 侧 60s 超时,评测客户端 4 次重试叠成 300s
    TimeoutError。以后新增平台只改 RELAY_PROVIDERS 而漏这里,本用例直接点名。
    """
    repo_root = Path(__file__).resolve().parents[3]
    source = repo_root / "packages/types/src/relay-providers.ts"
    assert source.is_file(), f"账号池渠道单一真相源不存在: {source}"
    match = re.search(
        r"export const RELAY_PROVIDERS = \[(.*?)\] as const",
        source.read_text(encoding="utf-8"),
        flags=re.S,
    )
    assert match, "packages/types/src/relay-providers.ts 未找到 RELAY_PROVIDERS 数组"
    providers = re.findall(r"['\"]([a-z0-9_-]+)['\"]", match.group(1))
    assert len(providers) >= 10, f"RELAY_PROVIDERS 解析异常: {providers}"
    for provider in providers:
        model = f"{provider}/probe-model"
        assert route.gateway_model_of(model) == model, f"账号池渠道前缀漏登记: {model}"
        assert route.account_pool_resolution(model) is not None, f"{model} 未改写到账号池网关"


def test_retired_and_local_prefixes_stay():
    assert route.gateway_model_of("stepfun/step-3.7-flash") is None
    assert route.gateway_model_of("ollama/llama3") is None
    assert route.gateway_model_of("auto") is None
    assert route.gateway_model_of("") is None


def test_pool_models_outside_vendor_prefix_table_still_route():
    """号池里真实存在、但不在厂商前缀表里的模型也必须走账号池。

    2026-12-15 实测:spark-x2.6 在网关 200/tool_ok,ai-service 却报
    `MODEL_NOT_CONFIGURED` —— 根因就是这张判定表只认十来族前缀。用户看到的是
    "能力缺失",真因是"路由判定漏族"。下面每个名字都是网关 /v1/models 里真有的。
    """
    for name in (
        "spark-x2.6",
        "space-bunny",
        "muse-spark-open",
        "hy4flash",
        "hy4std",
        "minimax-m4",
        "MiniMax-M3.1-Flash",
        "gemma-4-31b-it",
        "openpangu-2.1-pro",
        "openai-fast",
        "poolside/laguna-xs-2.1",
        "thinkingmachines/inkling-2-small",
    ):
        assert route.gateway_model_of(name) == name, f"{name} 没被判成池模型"


def test_self_hosted_endpoint_is_never_rewritten():
    """agnes 是自有免费端点,不在池里;改写它等于把能跑的活改坏。"""
    assert route.gateway_model_of("agnes/agnes-3.0-flash") is None


def test_call_marks_pool_only_and_raises_timeout(monkeypatch):
    monkeypatch.setenv("ACCOUNT_POOL_GATEWAY_BASE", "http://127.0.0.1:8802/v1")

    def fake_headers(user_id, scope, **_kwargs):
        assert user_id == "service:ai-service"
        assert scope == route.ACCOUNT_POOL_CHAT_SCOPE
        return {"x-internal-service-ticket": "signed-ticket"}

    monkeypatch.setattr(
        "app.core.internal_ticket.require_internal_service_headers",
        fake_headers,
    )
    kwargs: dict = {"timeout": 30, "extra_headers": {"X-Trace": "1"}, "num_retries": 2}
    route.apply_account_pool_call(kwargs, "http://127.0.0.1:8802/v1/")
    assert kwargs["extra_headers"][route.ACCOUNT_POOL_ONLY_HEADER] == "1"
    assert kwargs["extra_headers"][route.CALLER_AGENT_HEADER] == route.AI_SERVICE_CALLER_AGENT
    assert kwargs["extra_headers"]["x-internal-service-ticket"] == "signed-ticket"
    assert kwargs["extra_headers"]["X-Trace"] == "1"
    assert kwargs["timeout"] == route.ACCOUNT_POOL_TIMEOUT_S
    assert kwargs["num_retries"] == 0


def test_missing_ticket_refuses_the_call(monkeypatch):
    monkeypatch.setenv("ACCOUNT_POOL_GATEWAY_BASE", "http://127.0.0.1:8802/v1")

    def boom(*_args, **_kwargs):
        raise InternalServiceCredentialError("签不出票")

    monkeypatch.setattr(
        "app.core.internal_ticket.require_internal_service_headers",
        boom,
    )
    with pytest.raises(InternalServiceCredentialError):
        route.apply_account_pool_call({}, "http://127.0.0.1:8802/v1")


def test_default_transport_is_pool(monkeypatch):
    """默认(未设/设成乱值)必须是 pool:这条通道的行为一个字都不许变。"""
    monkeypatch.delenv(route.ACCOUNT_POOL_TRANSPORT_ENV, raising=False)
    monkeypatch.delenv(route.ACCOUNT_POOL_RELAY_KEY_ENV, raising=False)
    assert route.account_pool_transport() == route.TRANSPORT_POOL
    for junk in ("", "  ", "Pool", "pool-ish", "auto", "1"):
        monkeypatch.setenv(route.ACCOUNT_POOL_TRANSPORT_ENV, junk)
        assert route.account_pool_transport() == route.TRANSPORT_POOL, junk


def test_relay_transport_uses_server_key_and_skips_pool_only(monkeypatch):
    """relay 通道:用服务端 key、不打只走账号池的头、不签一次性票。

    2026-12-15 实测背景:运营号池健康号为零时,pool 通道让产品所有 agent 任务
    都报"账号池上游不可用"。relay 走网关普通选号(本人池∪运营池∪他人共享),
    spark-x2.6 这类不在运营池里的模型才用得上。
    """
    monkeypatch.setenv("ACCOUNT_POOL_GATEWAY_BASE", "http://127.0.0.1:8802/v1")
    monkeypatch.setenv(route.ACCOUNT_POOL_TRANSPORT_ENV, route.TRANSPORT_RELAY)
    monkeypatch.setenv(route.ACCOUNT_POOL_RELAY_KEY_ENV, "ihui_relay_key_for_test")

    key, base, litellm_model = route.account_pool_resolution("spark-x2.6")
    assert key == "ihui_relay_key_for_test"
    assert base == "http://127.0.0.1:8802/v1"
    # 仍带 openai/ 前缀 + 显式 api_base ⇒ 只打本机 8802,不会落到官方端点
    assert litellm_model == "openai/spark-x2.6"

    def boom(*_args, **_kwargs):
        raise AssertionError("relay 通道不许签内部票")

    monkeypatch.setattr(
        "app.core.internal_ticket.require_internal_service_headers",
        boom,
    )
    kwargs: dict = {
        "api_key": "ihui_relay_key_for_test",  # 通道由 bearer 判,不给就等于没走 relay
        "timeout": 30,
        "extra_headers": {"X-Trace": "1"},
        "num_retries": 2,
    }
    route.apply_account_pool_call(kwargs, "http://127.0.0.1:8802/v1/")
    # relay 必须保留真实 key 鉴权（网关靠用户身份把本人账号纳入选号），不能打
    # 只走运营池的票闸；改用独立头禁止失败后回打 ai-service（2026-12-21 回环修复）。
    assert route.ACCOUNT_POOL_ONLY_HEADER not in kwargs["extra_headers"]
    assert kwargs["extra_headers"] == {
        "X-Trace": "1",
        route.NO_AI_FALLBACK_HEADER: "1",
        route.CALLER_AGENT_HEADER: route.AI_SERVICE_CALLER_AGENT,
    }
    # 超时照样要抬起来:少了这一步 relay 等于没通(2026-12-16 实测每条都超时)
    assert kwargs["timeout"] == route.ACCOUNT_POOL_RELAY_TIMEOUT_S
    # 重试必须关掉:litellm 盲试会把 120s×3 叠成 362s,慢请求重试三次还是慢请求
    assert kwargs["num_retries"] == 0


def test_relay_timeout_floor_does_not_shrink_caller_timeout(monkeypatch):
    """调用方自己要了更长的超时,不许被我们改小。"""
    monkeypatch.setenv("ACCOUNT_POOL_GATEWAY_BASE", "http://127.0.0.1:8802/v1")
    monkeypatch.setenv(route.ACCOUNT_POOL_TRANSPORT_ENV, route.TRANSPORT_RELAY)
    monkeypatch.setenv(route.ACCOUNT_POOL_RELAY_KEY_ENV, "ihui_relay_key_for_test")
    kwargs = {"api_key": "ihui_relay_key_for_test", "timeout": 600}
    route.apply_account_pool_call(kwargs, "http://127.0.0.1:8802/v1")
    assert kwargs["timeout"] == 600
    # 没传 timeout 的调用点也必须被塞上下限(否则 litellm 用库默认,慢账号照样超),
    # 这里锁的正是"绝不能漏掉任何一条调用链"
    bare: dict = {"api_key": "ihui_relay_key_for_test"}
    route.apply_account_pool_call(bare, "http://127.0.0.1:8802/v1")
    assert bare["timeout"] == route.ACCOUNT_POOL_RELAY_TIMEOUT_S


def test_relay_transport_without_key_refuses(monkeypatch):
    """切 relay 却没给 key:必须当场抛错,绝不悄悄落到官方厂商 key。"""
    monkeypatch.setenv("ACCOUNT_POOL_GATEWAY_BASE", "http://127.0.0.1:8802/v1")
    monkeypatch.setenv(route.ACCOUNT_POOL_TRANSPORT_ENV, route.TRANSPORT_RELAY)
    monkeypatch.delenv(route.ACCOUNT_POOL_RELAY_KEY_ENV, raising=False)
    with pytest.raises(ValueError, match=route.ACCOUNT_POOL_RELAY_KEY_ENV):
        route.account_pool_resolution("spark-x2.6")


def test_relay_transport_leaves_non_pool_models_alone(monkeypatch):
    """relay 只改"怎么走 8802",不改"哪些模型该走 8802"。"""
    monkeypatch.setenv(route.ACCOUNT_POOL_TRANSPORT_ENV, route.TRANSPORT_RELAY)
    monkeypatch.setenv(route.ACCOUNT_POOL_RELAY_KEY_ENV, "k")
    assert route.account_pool_resolution("agnes/agnes-3.0-flash") is None
    # workbuddy/ 走 8802(2026-12-16 更正);不属"该被流放的模型"
    assert route.account_pool_resolution("workbuddy/deepseek-v4-flash") is not None
    assert route.account_pool_resolution("") is None


def _clear_transport_env(monkeypatch):
    monkeypatch.delenv(route.ACCOUNT_POOL_TRANSPORT_ENV, raising=False)
    monkeypatch.delenv(route.ACCOUNT_POOL_RELAY_KEY_ENV, raising=False)


def test_auto_transport_prefers_pool_when_pool_has_keys(monkeypatch):
    """池里有可用号就用 pool,哪怕配了 relay key —— 服务端 key 额度要省着用。"""
    _clear_transport_env(monkeypatch)
    monkeypatch.setenv(route.ACCOUNT_POOL_RELAY_KEY_ENV, "k")
    route.set_pool_health_snapshot({"zhipu": 1})
    assert route.account_pool_transport() == route.TRANSPORT_POOL


def test_auto_transport_switches_to_relay_when_pool_is_empty(monkeypatch):
    """池空了必须自动切 relay —— 这是"产品在池枯竭时还能用"的唯一出路。"""
    _clear_transport_env(monkeypatch)
    monkeypatch.setenv(route.ACCOUNT_POOL_RELAY_KEY_ENV, "k")
    route.set_pool_health_snapshot({})
    assert route.account_pool_transport() == route.TRANSPORT_RELAY


def test_auto_transport_stays_pool_when_relay_key_missing(monkeypatch):
    """池空但没配 relay key:回落 pool,让上层报原来的供给错误。

    否则会把每一条请求都变成"配置缺失",错误信息反而更不可读。
    """
    _clear_transport_env(monkeypatch)
    route.set_pool_health_snapshot({})
    assert route.account_pool_transport() == route.TRANSPORT_POOL


def test_auto_transport_is_conservative_before_first_probe(monkeypatch):
    """快照还没测出来(None)时用 pool:改造前的行为一个字都不变。"""
    _clear_transport_env(monkeypatch)
    monkeypatch.setenv(route.ACCOUNT_POOL_RELAY_KEY_ENV, "k")
    route.set_pool_health_snapshot(None)
    assert route.account_pool_transport() == route.TRANSPORT_POOL


def test_explicit_transport_beats_health_snapshot(monkeypatch):
    """运维显式指定的档位优先于自愈,便于紧急止血与复现。"""
    monkeypatch.setenv(route.ACCOUNT_POOL_RELAY_KEY_ENV, "k")
    route.set_pool_health_snapshot({"zhipu": 1})
    monkeypatch.setenv(route.ACCOUNT_POOL_TRANSPORT_ENV, route.TRANSPORT_RELAY)
    assert route.account_pool_transport() == route.TRANSPORT_RELAY
    route.set_pool_health_snapshot({})
    monkeypatch.setenv(route.ACCOUNT_POOL_TRANSPORT_ENV, route.TRANSPORT_POOL)
    assert route.account_pool_transport() == route.TRANSPORT_POOL


def test_pool_health_snapshot_roundtrip(monkeypatch):
    """快照的写入与读取必须同一个入口(第二份真相必然漂移)。"""
    route.set_pool_health_snapshot({"zhipu": 2, "deepseek": 1})
    assert route.pool_health_snapshot() is True
    assert route.pool_capacity_of("zhipu") == 2
    assert route.pool_capacity_of("ZHIPU") == 2  # 大小写不敏感
    assert route.pool_capacity_of("spark") == 0
    route.set_pool_health_snapshot({})
    assert route.pool_health_snapshot() is False
    assert route.pool_capacity_of("zhipu") == 0
    route.set_pool_health_snapshot(None)
    assert route.pool_health_snapshot() is None
    assert route.pool_capacity_of("zhipu") == 0


def test_provider_level_transport_picks_relay_for_provider_without_keys(monkeypatch):
    """池里只有别人家的号时,这个模型必须走 relay。

    2026-12-16 实测的坑:池里 `enabled 且非 down` 共 9 个号
    (deepseek / pollinations / siliconflow / zhipu 等),一条 spark 都没有 ——
    只看总数会判成"池不空、继续走 pool",然后每条 spark-x2.6 请求照样失败。
    """
    _clear_transport_env(monkeypatch)
    monkeypatch.setenv(route.ACCOUNT_POOL_RELAY_KEY_ENV, "k")
    route.set_pool_health_snapshot({"zhipu": 1, "deepseek": 1, "pollinations": 1})
    assert route.account_pool_transport(provider_code="spark") == route.TRANSPORT_RELAY
    assert route.account_pool_transport(provider_code="zhipu") == route.TRANSPORT_POOL
    # 全局口径仍是"有号" —— 两条判据各管各的,不是一个开关
    assert route.account_pool_transport() == route.TRANSPORT_POOL


def test_resolution_uses_provider_capacity(monkeypatch):
    """端到端:同一个进程里,有的模型走 pool、有的走 relay,各按自己 provider 算。"""
    _clear_transport_env(monkeypatch)
    monkeypatch.setenv("ACCOUNT_POOL_GATEWAY_BASE", "http://127.0.0.1:8802/v1")
    monkeypatch.setenv(route.ACCOUNT_POOL_RELAY_KEY_ENV, "relay-k")
    route.set_pool_health_snapshot({"zhipu": 1})
    spark = route.account_pool_resolution("spark-x2.6", provider_code="spark")
    assert spark is not None and spark[0] == "relay-k"
    glm = route.account_pool_resolution("glm-5.4", provider_code="zhipu")
    assert glm is not None and glm[0] == route.ACCOUNT_POOL_SERVICE_BEARER


def test_forced_account_pool_prefix_bypasses_db_and_forces_pool(monkeypatch):
    """account-pool: 前缀必须跳过 DB 配置并强制走运营池（即使快照未就绪）。"""
    _clear_transport_env(monkeypatch)
    monkeypatch.setenv("ACCOUNT_POOL_GATEWAY_BASE", "http://127.0.0.1:8802/v1")
    monkeypatch.setenv(route.ACCOUNT_POOL_RELAY_KEY_ENV, "relay-k")
    assert route.forced_account_pool_target("account-pool:gemini/gemini-flash-lite-latest") == "gemini/gemini-flash-lite-latest"
    assert route.gateway_model_of("account-pool:gemini/gemini-flash-lite-latest") == "gemini/gemini-flash-lite-latest"
    resolved = route.account_pool_resolution(
        "gemini/gemini-flash-lite-latest", provider_code="gemini", force_pool=True
    )
    assert resolved is not None
    assert resolved[0] == route.ACCOUNT_POOL_SERVICE_BEARER
    assert resolved[2] == "openai/gemini/gemini-flash-lite-latest"


def test_refresh_pool_health_reads_schedulable_ops_accounts(monkeypatch):
    """容量快照必须查账号池且只数真正可调度的运营号。

    2026-12-22 生产实测：旧 SQL 查的是平台 key 池 ai_relay_key_pool，且只过滤
    enabled/health，完全不看 temp_unschedulable、票面过期与运营池归属 ⇒ 快照把
    「有行但全被临时摘除」误报成有容量，自愈通道选错腿。
    """
    captured: list[str] = []

    class _Conn:
        async def fetch(self, sql: str):
            captured.append(sql)
            return [{"provider_code": "workbuddy", "n": 3}]

        async def __aenter__(self):
            return self

        async def __aexit__(self, *exc):
            return False

    class _Pool:
        def acquire(self):
            return _Conn()

    async def _fake_get_pool():
        return _Pool()

    import app.core.db_pool as db_pool

    monkeypatch.setattr(db_pool, "get_shared_pool", _fake_get_pool)
    import asyncio

    snapshot = asyncio.run(route.refresh_pool_health())
    assert snapshot == {"workbuddy": 3}
    assert len(captured) == 1
    sql = captured[0]
    assert "ai_relay_account_pool" in sql
    assert "ai_relay_key_pool" not in sql
    assert "temp_unschedulable = false" in sql
    assert "health_status <> 'down'" in sql
    assert "token_expires_at > now()" in sql
    assert "shared_to_ops = true" in sql
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

