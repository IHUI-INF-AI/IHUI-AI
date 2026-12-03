# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import base64
from types import SimpleNamespace

import pytest
import httpx

from app.core import config as config_module
from app.services import mcp_server as ms

_PNG_1X1 = (
    "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8"
    "/x8AAwMCAO+/p9sAAAAASUVORK5CYII="
)


class _FakeResponse:
    status_code = 200
    text = ""

    def json(self):
        return {
            "data": [
                {"url": "https://cdn.example.com/edited.png", "b64_json": _PNG_1X1}
            ]
        }


class _FakeClient:
    calls: list[dict] = []

    def __init__(self, *args, **kwargs):
        pass

    async def __aenter__(self):
        return self

    async def __aexit__(self, *args):
        return None

    async def post(self, url, json=None, headers=None):
        self.__class__.calls.append({"url": url, "json": json, "headers": headers})
        return _FakeResponse()


@pytest.mark.asyncio
async def test_image_edit_uses_official_base_and_saves_local_input(
    monkeypatch, tmp_path
):
    monkeypatch.setenv("MCP_WORKSPACE_ROOTS", str(tmp_path))
    monkeypatch.setenv("AGNES_API_BASE", "https://apihub.agnes-ai.com/v1")
    monkeypatch.setenv("AGNES_API_KEY", "test-key")
    monkeypatch.setattr(
        type(config_module.settings),
        "get_provider_config",
        lambda self, name: SimpleNamespace(api_key="test-key"),
    )
    monkeypatch.setattr(httpx, "AsyncClient", _FakeClient)
    _FakeClient.calls = []

    src = tmp_path / "input.png"
    src.write_bytes(base64.b64decode(_PNG_1X1))
    dst = tmp_path / "edited.png"

    out = await ms._tool_image_edit(
        {
            "image": str(src),
            "prompt": "把背景改成白色，保留主体",
            "size": "1K",
            "aspect_ratio": "1:1",
            "save_path": str(dst),
        }
    )

    assert out["ok"] is True, out
    assert out["saved_path"] == str(dst)
    assert dst.exists() and dst.stat().st_size > 0
    call = _FakeClient.calls[0]
    assert call["url"] == "https://api.agnes-ai.cn/v1/images/generations"
    assert call["headers"]["Authorization"] == "Bearer test-key"
    assert call["json"]["extra_body"]["response_format"] == "url"
    assert call["json"]["extra_body"]["image"][0].startswith("data:image/png;base64,")
    assert call["json"]["ratio"] == "1:1"


@pytest.mark.asyncio
async def test_image_edit_rejects_private_url_before_upstream(monkeypatch):
    monkeypatch.setenv("AGNES_API_KEY", "test-key")
    monkeypatch.setattr(
        type(config_module.settings),
        "get_provider_config",
        lambda self, name: SimpleNamespace(api_key="test-key"),
    )
    monkeypatch.setattr(httpx, "AsyncClient", _FakeClient)
    _FakeClient.calls = []

    out = await ms._tool_image_edit(
        {"image": "http://127.0.0.1/a.png", "prompt": "改成蓝色"}
    )
    assert out["ok"] is False
    assert out["errorCode"] == "IMAGE_URL_NOT_ALLOWED"
    assert _FakeClient.calls == []


def test_agnes_image_credentials_prefers_env_on_official(monkeypatch):
    monkeypatch.delenv("AGNES_IMAGE_API_BASE", raising=False)
    monkeypatch.delenv("AGNES_IMAGE_API_KEY", raising=False)
    monkeypatch.setenv("AGNES_API_KEY", "official-key")
    monkeypatch.setattr(
        type(config_module.settings),
        "get_provider_config",
        lambda self, name: SimpleNamespace(api_key="gateway-key"),
    )
    base, key = ms._agnes_image_credentials()
    assert base == "https://api.agnes-ai.cn/v1"
    assert key == "official-key"


def test_agnes_image_credentials_uses_config_on_custom_gateway(monkeypatch):
    monkeypatch.setenv("AGNES_IMAGE_API_BASE", "https://apihub.agnes-ai.com/v1")
    monkeypatch.delenv("AGNES_IMAGE_API_KEY", raising=False)
    monkeypatch.setenv("AGNES_API_KEY", "official-key")
    monkeypatch.setattr(
        type(config_module.settings),
        "get_provider_config",
        lambda self, name: SimpleNamespace(api_key="gateway-key"),
    )
    base, key = ms._agnes_image_credentials()
    assert base == "https://apihub.agnes-ai.com/v1"
    assert key == "gateway-key"
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
