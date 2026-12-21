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

    assert config.sync_jwt_from_api_env(target, env_file) is True
    assert target.jwt_secret == "api-shared-secret-value"
    assert target.jwt_issuer == "ihui-ai"


def test_sync_jwt_from_api_env_keeps_existing_when_missing(tmp_path: Path) -> None:
    target = Settings(_env_file=None, jwt_secret="existing", jwt_issuer="custom")

    assert config.sync_jwt_from_api_env(target, tmp_path / "missing.env") is False
    assert target.jwt_secret == "existing"
    assert target.jwt_issuer == "custom"

    empty_file = _write_api_env(tmp_path, "JWT_SECRET=\n")
    assert config.sync_jwt_from_api_env(target, empty_file) is False
    assert target.jwt_secret == "existing"


def test_sync_runtime_updates_settings_and_process_env(monkeypatch, tmp_path: Path) -> None:
    env_file = _write_api_env(tmp_path, "JWT_SECRET=api-runtime-secret\n")
    monkeypatch.setattr(config, "API_ENV_FILE", env_file)
    monkeypatch.setattr(settings, "jwt_secret", "stale")
    monkeypatch.setattr(settings, "jwt_issuer", "stale-issuer")
    monkeypatch.setenv("JWT_SECRET", "stale-env")
    monkeypatch.setenv("JWT_ISSUER", "stale-env-issuer")

    config._sync_runtime_jwt_from_api_env()

    assert settings.jwt_secret == "api-runtime-secret"
    assert settings.jwt_issuer == "ihui-ai"
    assert os.environ["JWT_SECRET"] == "api-runtime-secret"
    assert os.environ["JWT_ISSUER"] == "ihui-ai"
