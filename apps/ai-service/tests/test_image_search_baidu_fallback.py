# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""图片检索的国内兜底后端（2026-12-06）。

立因：本机直连 duckduckgo.com 实测 `ConnectTimeout`（无出网代理，境外站点不可达），
`image_search` 在这台机器上永远返回 0 条 —— `task-media-image-search` 三次调用全空。
百度图片 acjson 同一台机器实测 200 / 约 50KB、纯 JSON、无 API key，故加为兜底后端。

钉住三件事：
1. 百度 payload 能正确投影成与 DDG 同形的结果（含末项空对象跳过）；
2. 结果结构与主后端一致（title/imageUrl/thumbnailUrl/sourceUrl/trust）；
3. 注入 client 的路径**不降级**（测试在验某一条路径时，换后端会把"验失败"变成"验成功"）。
"""

from __future__ import annotations

import asyncio
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from app.services import image_search as mod  # noqa: E402

_BAIDU_PAYLOAD = {
    "queryEnc": "%B3%A4%B4%BA",
    "data": [
        {
            "thumbURL": "https://img0.baidu.com/it/u=1,1&fm=253",
            "middleURL": "https://img0.baidu.com/it/u=2,2&fm=253",
            "hoverURL": "https://img0.baidu.com/it/u=3,3&fm=253",
            "fromURL": "https://baike.baidu.com/item/南湖公园",
            "fromPageTitleEnc": "<strong>南湖公园</strong>秋景实拍",
            "width": 800,
            "height": 600,
        },
        {
            "thumbURL": "https://img1.baidu.com/it/u=4,4&fm=253",
            "middleURL": "http://img1.baidu.com/it/u=5,5&fm=253",
            "fromURL": "https://example.com/gallery",
            "fromPageTitleEnc": "不知名来源",
            "width": 0,
            "height": 0,
        },
        {},  # 百度末项常见空对象
    ],
}


def test_parse_baidu_payload_shape():
    rows = mod._parse_baidu_payload(_BAIDU_PAYLOAD, 10)
    assert len(rows) == 2, "空对象必须跳过"
    first = rows[0]
    assert first["imageUrl"].startswith("https://img0.baidu.com/")
    assert first["thumbnailUrl"].startswith("https://img0.baidu.com/")
    assert first["sourceUrl"] == "https://baike.baidu.com/item/南湖公园"
    assert first["title"] == "南湖公园秋景实拍", "高亮标签必须清掉"
    assert first["width"] == 800 and first["height"] == 600
    assert first["source"] == "baidu"
    assert set(first["trust"]) == {"tier", "score", "reasons"}
    # http 明文必须降档(assess_trust 既有语义)
    assert rows[1]["trust"]["tier"] == "unknown"


def test_parse_baidu_respects_max_results():
    rows = mod._parse_baidu_payload(_BAIDU_PAYLOAD, 1)
    assert len(rows) == 1


def test_baidu_backend_via_injected_client():
    class _Reply:
        status_code = 200

        def raise_for_status(self):
            return None

        def json(self):
            return _BAIDU_PAYLOAD

    class _Client:
        def __init__(self):
            self.urls = []

        async def get(self, url, **_kwargs):
            self.urls.append(url)
            return _Reply()

        async def aclose(self):
            pass

    client = _Client()
    out = asyncio.run(mod._search_baidu("南湖公园", 2, client=client))
    assert out["ok"] is True
    assert out["backend"] == "baidu"
    assert out["total"] == 2
    assert client.urls == [mod.BAIDU_ACJSON_URL]


def test_injected_client_path_does_not_fall_back():
    """注入 client 时只验它那一条路径,不得偷偷换成百度。"""
    import httpx

    class _Timeout:
        async def get(self, *_args, **_kwargs):
            raise httpx.ConnectTimeout("")

        async def aclose(self):
            pass

    out = asyncio.run(mod.search_images("x", 1, client=_Timeout()))
    assert out["ok"] is False
    assert out["errorCode"] == "IMAGE_SEARCH_UNREACHABLE"
    assert "backend" not in out
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
