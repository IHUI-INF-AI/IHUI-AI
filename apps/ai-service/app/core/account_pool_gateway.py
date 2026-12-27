# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""账号池网关自动发现与故障切换。

为什么需要它
------------
账号池网关不是某个固定端口，而是本机正在健康运行的 ``@ihui/api`` 实例的
``/v1`` 账号池反代端点。本机历史上同时存在生产 API(8805)、开发 API(8802)
与 8802→8805 的端口转发；并发会话重启开发 API 时，写死在 8802 的评测进程会
瞬间断连，被误记成模型失败。人工在 8802/8805 之间来回改 ``--base-url`` 既不
可靠也不可复现。

本模块是唯一口径：
1. 首选本机长期运行的生产 API ``http://127.0.0.1:8805/v1``；
2. 它探测失败时自动按候选顺序兜底（默认下一个是 8802）；
3. 每个候选同时验证 ``/api/health``（必须是 ``@ihui/api``）与带 relay key 的
   ``/v1/models``（证明确实是可用账号池反代），不只测端口存活；
4. 选中结果短时缓存，连接瞬断后可 ``force=True`` 重新探测并自动切换。

候选可用 ``ACCOUNT_POOL_GATEWAY_CANDIDATES``（逗号分隔）覆盖；显式
``ACCOUNT_POOL_GATEWAY_BASE`` 作为第一优先候选，设为 ``auto`` 时等同自动。
"""

from __future__ import annotations

import argparse
import logging
import os
import sys
import time
from pathlib import Path
from typing import Any, Callable, Mapping

import httpx

logger = logging.getLogger(__name__)

ACCOUNT_POOL_GATEWAY_BASE_ENV = "ACCOUNT_POOL_GATEWAY_BASE"
ACCOUNT_POOL_GATEWAY_CANDIDATES_ENV = "ACCOUNT_POOL_GATEWAY_CANDIDATES"
ACCOUNT_POOL_RELAY_KEY_ENV = "ACCOUNT_POOL_RELAY_API_KEY"
# 兼容旧评测配置：IHUI_EVAL_ACCOUNT_POOL_BASE 仍可作为第一优先候选。
IHUI_EVAL_ACCOUNT_POOL_BASE_ENV = "IHUI_EVAL_ACCOUNT_POOL_BASE"
# 2026-12-20：首选长期在线的生产 API（8805），避免把评测绑到会被开发会话重启的 8802。
DEFAULT_GATEWAY_CANDIDATES: tuple[str, ...] = (
    "http://127.0.0.1:8805/v1",
    "http://127.0.0.1:8802/v1",
)
# 成功结果缓存。连接断了会由调用方 force=True 重新探测，不靠长缓存掩盖故障。
_GATEWAY_CACHE_TTL_S = 15.0
_CACHE: dict[str, Any] = {"key": None, "base": "", "expires_at": 0.0}
ProbeFn = Callable[[str, str, float], bool]


def normalize_gateway_base(raw: str | None) -> str:
    """规整成以 ``/v1`` 结尾的 base；空值/``auto`` 返回空串。"""
    base = (raw or "").strip().rstrip("/")
    if not base or base.lower() == "auto":
        return ""
    if not base.endswith("/v1"):
        base += "/v1"
    return base


def _split_candidates(raw: str | None) -> list[str]:
    out: list[str] = []
    for part in (raw or "").replace("\n", ",").split(","):
        base = normalize_gateway_base(part)
        if base and base not in out:
            out.append(base)
    return out


def gateway_candidates(env: Mapping[str, str] | None = None) -> list[str]:
    """按优先级返回候选网关列表（去重、规整）。"""
    source: Mapping[str, str] = os.environ if env is None else env
    out: list[str] = []

    def add(base: str) -> None:
        if base and base not in out:
            out.append(base)

    # 显式指定（非 auto）永远是第一优先；IHUI_EVAL_ACCOUNT_POOL_BASE 为兼容旧配置。
    add(normalize_gateway_base(source.get(ACCOUNT_POOL_GATEWAY_BASE_ENV)))
    add(normalize_gateway_base(source.get(IHUI_EVAL_ACCOUNT_POOL_BASE_ENV)))
    env_candidates = _split_candidates(source.get(ACCOUNT_POOL_GATEWAY_CANDIDATES_ENV))
    for base in env_candidates or list(DEFAULT_GATEWAY_CANDIDATES):
        add(base)
    return out


def probe_account_pool_gateway(
    base: str,
    relay_key: str = "",
    timeout: float = 1.5,
) -> bool:
    """探测一个候选：必须同时是 @ihui/api 且（有 key 时）/v1/models 鉴权可用。"""
    base_url = normalize_gateway_base(base)
    if not base_url:
        return False
    root = base_url[: -len("/v1")]
    try:
        with httpx.Client(timeout=timeout, trust_env=False, follow_redirects=False) as client:
            health = client.get(f"{root}/api/health")
            if health.status_code != 200:
                return False
            try:
                health_json = health.json()
            except Exception:  # noqa: BLE001 - 非 JSON 直接判不可用
                return False
            if not isinstance(health_json, dict):
                return False
            if health_json.get("status") != "ok" or health_json.get("service") != "@ihui/api":
                return False
            if relay_key:
                models = client.get(
                    f"{base_url}/models",
                    headers={"Authorization": f"Bearer {relay_key}"},
                )
                if models.status_code != 200:
                    return False
                try:
                    models_json = models.json()
                except Exception:  # noqa: BLE001
                    return False
                if not isinstance(models_json, dict) or not isinstance(
                    models_json.get("data"), list
                ):
                    return False
            return True
    except Exception:  # noqa: BLE001 - 连接失败/超时的候选直接跳过
        return False


def reset_gateway_cache() -> None:
    """测试与显式重探用；生产路径通常不需要调用。"""
    _CACHE.update({"key": None, "base": "", "expires_at": 0.0})


def resolve_account_pool_gateway(
    *,
    env: Mapping[str, str] | None = None,
    relay_key: str | None = None,
    timeout: float = 1.5,
    use_cache: bool = True,
    force: bool = False,
    probe: ProbeFn | None = None,
) -> str:
    """返回当前健康可用的网关 base；全部候选不可用时返回空串（不猜）。"""
    source: Mapping[str, str] = os.environ if env is None else env
    candidates = gateway_candidates(source)
    if not candidates:
        return ""
    key = (relay_key if relay_key is not None else source.get(ACCOUNT_POOL_RELAY_KEY_ENV, "")).strip()
    cache_key = (tuple(candidates), bool(key))
    now = time.monotonic()
    if (
        not force
        and use_cache
        and _CACHE["key"] == cache_key
        and _CACHE["base"]
        and now < float(_CACHE["expires_at"])
    ):
        return str(_CACHE["base"])

    probe_fn = probe or probe_account_pool_gateway
    for index, base in enumerate(candidates):
        if probe_fn(base, key, timeout):
            if index > 0:
                logger.warning(
                    "[account_pool_gateway] 首选 %s 不可用，已自动切换到 %s",
                    candidates[0],
                    base,
                )
            if _CACHE["base"] != base:
                logger.warning("[account_pool_gateway] 选定账号池网关 %s", base)
            _CACHE.update(
                {"key": cache_key, "base": base, "expires_at": now + _GATEWAY_CACHE_TTL_S}
            )
            return base
    _CACHE.update({"key": None, "base": "", "expires_at": 0.0})
    logger.warning(
        "[account_pool_gateway] 全部候选网关均不可用: %s",
        ", ".join(candidates),
    )
    return ""


def load_env_with_file(env_file: str | Path | None = None) -> dict[str, str]:
    """读 .env 作为默认值，再用当前进程环境覆盖（显式环境优先）。"""
    merged: dict[str, str] = {}
    if env_file:
        path = Path(env_file)
        if path.exists():
            try:
                from dotenv import dotenv_values

                merged = {
                    str(k): str(v)
                    for k, v in dotenv_values(path).items()
                    if v is not None
                }
            except Exception:  # noqa: BLE001 - 缺 dotenv 时只用进程环境
                merged = {}
    merged.update({str(k): str(v) for k, v in os.environ.items()})
    return merged


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description="解析当前健康可用的账号池网关 base")
    parser.add_argument("--env-file", default="", help="补充默认值的 .env 路径")
    parser.add_argument("--timeout", type=float, default=1.5)
    parser.add_argument("--force", action="store_true")
    args = parser.parse_args(argv)
    env = load_env_with_file(args.env_file or None)
    base = resolve_account_pool_gateway(
        env=env,
        relay_key=env.get(ACCOUNT_POOL_RELAY_KEY_ENV, ""),
        timeout=args.timeout,
        force=True if args.force else False,
        use_cache=False,
    )
    if not base:
        print("账号池网关不可用：所有候选均探测失败", file=sys.stderr)
        return 3
    print(base)
    return 0


if __name__ == "__main__":  # pragma: no cover - 供启动脚本调用
    raise SystemExit(main())
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
