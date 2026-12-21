# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""每日资讯摘要推送（总管微信秘书）单测（2026-12-20 立）。

覆盖：
- format_daily_news_digest：标题/序号/摘要截断/查看全部链接；
- push_daily_news_digest：按绑定键去重取用户、推一次（Redis 去重）、无绑定用户不算已推。
"""

from __future__ import annotations

from typing import Any

import pytest

from app.services import master_notify, news_scheduler


class FakeRedis:
    def __init__(self, keys: list[str]) -> None:
        self.store: dict[str, str] = {key: "1" for key in keys}

    async def scan(self, cursor: int, match: str, count: int) -> tuple[int, list[str]]:
        prefix = match.rstrip("*")
        return 0, [key for key in self.store if key.startswith(prefix)]

    async def set(self, key: str, value: str, nx: bool = False, ex: int | None = None) -> Any:
        if nx and key in self.store:
            return None
        self.store[key] = value
        return True

    async def delete(self, key: str) -> int:
        return 1 if self.store.pop(key, None) is not None else 0


def test_select_daily_digest_images_resolves_relative_and_own_domain(monkeypatch) -> None:
    monkeypatch.setattr(news_scheduler.settings, "api_service_url", "http://127.0.0.1:8802")
    items = [
        {"title": "A", "coverImage": "/uploads/news-covers/a.jpg"},
        {"title": "A2", "coverImage": "https://www.aizhs.top/uploads/news-covers/a.jpg"},
        {"title": "B", "cover_image": "https://cdn.example.com/b.webp"},
        {"title": "bad", "coverImage": "javascript:alert(1)"},
        {"title": "C", "coverImage": "//cdn.example.com/c.png"},
        {"title": "D", "coverImage": "https://cdn.example.com/d.png"},
    ]
    images = news_scheduler.select_daily_digest_images(items)
    assert images == [
        "http://127.0.0.1:8802/uploads/news-covers/a.jpg",
        "https://cdn.example.com/b.webp",
        "https://cdn.example.com/c.png",
    ]


def test_format_daily_news_digest_has_header_items_and_link() -> None:
    digest = news_scheduler.format_daily_news_digest(
        "2026-12-20",
        [
            {"title": "模型 A 发布", "summary": "第一行\n第二行"},
            {"title": "  ", "summary": "x" * 100},
        ],
    )
    lines = digest.split("\n")
    assert lines[0] == "【每日 AI 资讯 · 2026-12-20】"
    assert lines[1] == "1. 模型 A 发布"
    assert lines[2] == "   第一行 第二行"
    assert lines[3] == "2. （无标题）"
    assert lines[4].startswith("   ") and lines[4].endswith("…")
    assert len(lines[4].strip()) == 80
    assert lines[-1] == "查看全部：https://www.aizhs.top/news"


@pytest.mark.asyncio
async def test_push_daily_news_digest_pushes_once_per_user(monkeypatch) -> None:
    redis = FakeRedis(
        [
            "im:master:bind:user-1:wechat_hub:acc-1:wxid_boss",
            "im:master:bind:user-1:feishu:oc_123",
            "im:master:bind:user-2:wechat_hub:acc-2:wxid_other",
            "im:master:bind:broken",
        ]
    )
    pushed: list[dict[str, Any]] = []

    async def fake_items(now: Any) -> list[dict[str, Any]]:
        return [
            {
                "title": "模型 A 发布",
                "summary": "摘要",
                "coverImage": "/uploads/news-covers/a.jpg",
            },
            {
                "title": "模型 B 发布",
                "summary": "摘要",
                "coverImage": "https://cdn.example.com/b.png",
            },
        ]

    async def fake_notify(**kwargs: Any) -> dict[str, Any]:
        pushed.append(kwargs)
        return {"ok": True, "imPushOk": 1}

    monkeypatch.setattr(master_notify, "_redis_client", lambda: redis)
    monkeypatch.setattr(master_notify, "notify_master", fake_notify)
    monkeypatch.setattr(news_scheduler, "_load_daily_digest_items", fake_items)

    first = await news_scheduler.push_daily_news_digest("2026-12-20")
    assert first["pushed"] == 2
    assert first["users"] == 2
    assert [call["user_id"] for call in pushed] == ["user-1", "user-2"]
    assert pushed[0]["source"] == "news_digest"
    assert "【每日 AI 资讯 · 2026-12-20】" in pushed[0]["text"]
    assert len(pushed[0]["images"]) == 2
    assert pushed[0]["images"][0].endswith("/uploads/news-covers/a.jpg")
    assert pushed[0]["images"][1] == "https://cdn.example.com/b.png"
    assert "news:digest:sent:2026-12-20" in redis.store

    second = await news_scheduler.push_daily_news_digest("2026-12-20")
    assert second["skipped"] == "already_sent"
    assert len(pushed) == 2


@pytest.mark.asyncio
async def test_push_daily_news_digest_without_bindings_does_not_mark_sent(monkeypatch) -> None:
    redis = FakeRedis([])
    monkeypatch.setattr(master_notify, "_redis_client", lambda: redis)
    monkeypatch.setattr(news_scheduler, "_load_daily_digest_items", lambda now: None)

    result = await news_scheduler.push_daily_news_digest("2026-12-20")
    assert result["skipped"] == "no_bound_users"
    assert "news:digest:sent:2026-12-20" not in redis.store
