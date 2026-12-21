# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

"""本机代理失联时模型网关必须自动改直连（健康问答真实模型通道回归锁）。"""

import os
import socket

from app.core import llm_gateway
from app.core.llm_gateway import _openrouter_proxy_context, sanitize_dead_proxy_env


def _closed_loopback_port() -> int:
    s = socket.socket(socket.AF_INET, socket.SOCK_STREAM)
    s.bind(("127.0.0.1", 0))
    port = s.getsockname()[1]
    s.close()
    return port


def test_sanitize_dead_proxy_env_clears_unreachable_loopback(monkeypatch):
    port = _closed_loopback_port()
    dead = f"http://127.0.0.1:{port}"
    monkeypatch.setenv("HTTP_PROXY", dead)
    monkeypatch.setenv("HTTPS_PROXY", dead)
    assert sanitize_dead_proxy_env() is True
    assert "HTTP_PROXY" not in os.environ
    assert "HTTPS_PROXY" not in os.environ


def test_sanitize_dead_proxy_env_keeps_reachable_loopback(monkeypatch):
    listener = socket.socket(socket.AF_INET, socket.SOCK_STREAM)
    listener.bind(("127.0.0.1", 0))
    listener.listen(1)
    alive = f"http://127.0.0.1:{listener.getsockname()[1]}"
    monkeypatch.setenv("HTTP_PROXY", alive)
    try:
        assert sanitize_dead_proxy_env() is False
        assert os.environ.get("HTTP_PROXY") == alive
    finally:
        listener.close()


def test_sanitize_dead_proxy_env_leaves_remote_proxy_untouched(monkeypatch):
    remote = "http://proxy.example.com:8080"
    monkeypatch.setenv("HTTP_PROXY", remote)
    assert sanitize_dead_proxy_env() is False
    assert os.environ.get("HTTP_PROXY") == remote


async def test_openrouter_proxy_context_skips_unreachable_loopback(monkeypatch):
    from app.core.config import settings

    port = _closed_loopback_port()
    monkeypatch.setattr(settings, "openrouter_proxy_url", f"http://127.0.0.1:{port}")
    monkeypatch.delenv("HTTPS_PROXY", raising=False)
    monkeypatch.delenv("HTTP_PROXY", raising=False)
    async with _openrouter_proxy_context("openrouter/nemotron-3.5-lightning:free"):
        assert "HTTPS_PROXY" not in os.environ
        assert "HTTP_PROXY" not in os.environ