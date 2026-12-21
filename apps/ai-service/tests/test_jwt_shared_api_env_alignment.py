# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""生产 JWT 配置与主 API .env 对齐回归锁（2026-12-21）。

生产曾出现主 API 接受令牌而 ai-service 对所有令牌回 401 的配置漂移：
NSSM 服务环境残留旧 JWT_SECRET/JWT_ISSUER 时，pydantic 读取 .env 不会覆盖已存在的
进程环境变量。修复口径：主 API 的 apps/api/.env 是共享 JWT_SECRET 唯一真相源，
ai-service 进程启动时以它为准覆盖 settings 与 os.environ，文件或键缺失时保持原状。
"""

from __future__ import annotations

import os
from pathlib import Path

from app.core import config
from app.core.config import Settings, settings


def _write_api_env(tmp_path: Path, text: str) -> Path:
    path = tmp_path / "api.env"
    path.write_text(text, encoding="utf-8")
    return path


def test_sync_jwt_from_api_env_overrides_stale_values(tmp_path: Path) -> None:
    env_file = _write_api_env(tmp_path, "JWT_SECRET=api-shared-secret-value\n")
    target = Settings(_env_file=None, jwt_secret="stale", jwt_issuer="stale-issuer")

    assert config.sync_jwt_from_api_env(target, env_file, tmp_path / "missing.prod.env") is True
    assert target.jwt_secret == "api-shared-secret-value"
    assert target.jwt_issuer == "ihui-ai"


def test_sync_jwt_from_api_env_honors_production_local_override(tmp_path: Path) -> None:
    """主 API 生产启动器用 .env.production.local 覆盖 .env，JWT 必须按同序取后者。"""
    base = _write_api_env(tmp_path, "JWT_SECRET=base-secret\n")
    prod_local = tmp_path / ".env.production.local"
    prod_local.write_text("JWT_SECRET=prod-local-secret\n", encoding="utf-8")
    target = Settings(_env_file=None, jwt_secret="stale", jwt_issuer="stale-issuer")

    assert config.sync_jwt_from_api_env(target, base, prod_local) is True
    assert target.jwt_secret == "prod-local-secret"
    assert target.jwt_issuer == "ihui-ai"


def test_sync_jwt_from_api_env_keeps_existing_when_missing(tmp_path: Path) -> None:
    target = Settings(_env_file=None, jwt_secret="existing", jwt_issuer="custom")
    missing_prod = tmp_path / "missing.prod.env"

    assert config.sync_jwt_from_api_env(target, tmp_path / "missing.env", missing_prod) is False
    assert target.jwt_secret == "existing"
    assert target.jwt_issuer == "custom"

    empty_file = _write_api_env(tmp_path, "JWT_SECRET=\n")
    assert config.sync_jwt_from_api_env(target, empty_file, missing_prod) is False
    assert target.jwt_secret == "existing"


def test_sync_runtime_updates_settings_and_process_env(monkeypatch, tmp_path: Path) -> None:
    env_file = _write_api_env(tmp_path, "JWT_SECRET=api-runtime-secret\n")
    prod_local = tmp_path / ".env.production.local"
    prod_local.write_text("JWT_SECRET=api-prod-override-secret\n", encoding="utf-8")
    monkeypatch.setattr(config, "API_ENV_FILE", env_file)
    monkeypatch.setattr(config, "API_PROD_ENV_FILE", prod_local)
    monkeypatch.setattr(settings, "jwt_secret", "stale")
    monkeypatch.setattr(settings, "jwt_issuer", "stale-issuer")
    monkeypatch.setenv("JWT_SECRET", "stale-env")
    monkeypatch.setenv("JWT_ISSUER", "stale-env-issuer")

    config._sync_runtime_jwt_from_api_env()

    assert settings.jwt_secret == "api-prod-override-secret"
    assert settings.jwt_issuer == "ihui-ai"
    assert os.environ["JWT_SECRET"] == "api-prod-override-secret"
    assert os.environ["JWT_ISSUER"] == "ihui-ai"


def test_collect_jwt_secret_candidates_reads_nssm_and_dedupes(monkeypatch) -> None:
    def fake_service_env(name: str) -> dict[str, str]:
        if name == "IHUI-API-BLUE":
            return {"JWT_SECRET": "blue-nssm-secret"}
        return {}

    monkeypatch.setattr(config, "_read_windows_service_env", fake_service_env)
    monkeypatch.setattr(config, "_read_env_values", lambda _path: {"JWT_SECRET": "file-secret"})
    monkeypatch.setattr(settings, "jwt_secret", "file-secret")
    monkeypatch.setenv("JWT_SECRET", "file-secret")

    candidates = config.collect_jwt_secret_candidates()
    secrets = [secret for _source, secret in candidates]

    assert secrets[0] == "blue-nssm-secret"
    assert "file-secret" in secrets
    assert len(secrets) == len(set(secrets))


def test_parse_windows_service_env_handles_malformed_single_line_block() -> None:
    malformed = "PORT=8842 JWT_SECRET=prod-secret-AbCd0123456789 JWT_ISSUER=ihui-ai"
    parsed = config._parse_windows_service_env(malformed)
    assert parsed["JWT_SECRET"] == "prod-secret-AbCd0123456789"
    assert parsed["PORT"] == "8842"
    assert parsed["JWT_ISSUER"] == "ihui-ai"

    multiline = ["PORT=8843", "JWT_SECRET=green-secret-xyz", "NODE_ENV=production"]
    parsed_multi = config._parse_windows_service_env(multiline)
    assert parsed_multi["JWT_SECRET"] == "green-secret-xyz"
    assert parsed_multi["PORT"] == "8843"


def test_resolve_jwt_secret_against_api_locks_verified_candidate(monkeypatch) -> None:
    import jwt as pyjwt

    right_secret = "api-runtime-accepted-secret-0123456789"
    stale_secret = "stale-secret-0123456789-abcdefghij"
    candidates = [("nssm:IHUI-API-BLUE", stale_secret), ("api-env", right_secret)]
    monkeypatch.setattr(config, "collect_jwt_secret_candidates", lambda: candidates)
    monkeypatch.setattr(settings, "jwt_secret", stale_secret)
    monkeypatch.setenv("JWT_SECRET", stale_secret)

    class FakeResponse:
        def __init__(self, status_code: int, text: str) -> None:
            self.status_code = status_code
            self.text = text

    class FakeClient:
        def __init__(self, **_kwargs) -> None:
            pass

        def __enter__(self) -> FakeClient:
            return self

        def __exit__(self, *_exc) -> None:
            pass

        def get(self, _url: str, headers: dict[str, str]) -> FakeResponse:
            token = headers["Authorization"].removeprefix("Bearer ")
            try:
                pyjwt.decode(
                    token,
                    right_secret,
                    algorithms=["HS256"],
                    issuer="ihui-ai",
                    audience="ihui-ai-users",
                )
            except Exception:
                return FakeResponse(401, '{"message":"登录已过期,请重新登录"}')
            # 与真实主 API 对 system-worker 探针的应答一致：签名通过但主体不是 UUID
            return FakeResponse(401, '{"message":"提交的信息有误,请检查后重试"}')

    monkeypatch.setattr("httpx.Client", FakeClient)

    source = config.resolve_jwt_secret_against_api("http://127.0.0.1:8802")

    assert source == "api-env"
    assert settings.jwt_secret == right_secret
    assert os.environ["JWT_SECRET"] == right_secret
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
