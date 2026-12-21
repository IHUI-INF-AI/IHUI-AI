# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""个人微信秘书（转账日报 + 群聊精选）单测（2026-12-21 立）。"""
from __future__ import annotations

import importlib.util
from datetime import datetime, timedelta
from pathlib import Path
from typing import Any

import pytest

from app.core.cn_time import CN_TZ
from app.services import master_notify, master_reporting, news_scheduler, personal_wechat_secretary as pws


class FakeRedis:
    def __init__(self, keys: list[str] | None = None) -> None:
        self.store: dict[str, str] = {key: "1" for key in (keys or [])}
        self.deleted: list[str] = []

    async def set(self, key: str, value: str, nx: bool = False, ex: int | None = None) -> Any:
        if nx and key in self.store:
            return None
        self.store[key] = value
        return True

    async def delete(self, key: str) -> int:
        self.deleted.append(key)
        return 1 if self.store.pop(key, None) is not None else 0


def _sample_transfers() -> dict[str, Any]:
    return {
        "inbound": [
            {
                "counterparty": "媳妇",
                "amount": "2000.00",
                "status": "accepted",
                "time": 1797310978,
                "memo": "",
            },
            {
                "counterparty": "妈妈",
                "amount": "200.00",
                "status": "pending",
                "time": 1797389590,
                "memo": "买菜",
            },
        ],
        "outbound": [
            {
                "counterparty": "梁乐",
                "amount": "614.30",
                "status": "accepted",
                "time": 1797311616,
                "memo": "",
            }
        ],
        "inboundTotals": {
            "count": 2,
            "total": "2200.00",
            "acceptedCount": 1,
            "acceptedTotal": "2000.00",
            "pendingCount": 1,
            "pendingTotal": "200.00",
        },
        "outboundTotals": {
            "count": 1,
            "total": "614.30",
            "acceptedCount": 1,
            "acceptedTotal": "614.30",
            "pendingCount": 0,
            "pendingTotal": "0.00",
        },
    }


def test_build_personal_card_url_contains_aggregate_params_without_names() -> None:
    from urllib.parse import parse_qs, urlparse

    data = {
        "transfers": _sample_transfers(),
        "groups": {"totalGroups": 179, "coveredGroups": 80, "activeGroups": 2, "totalMessages": 30},
    }
    url = pws.build_personal_card_url("transfer", "2026-12-15", data)
    assert url
    parsed = urlparse(url)
    assert parsed.path == "/api/wechat-hub/personal-secretary/card.png"
    query = parse_qs(parsed.query)
    assert query["kind"] == ["transfer"]
    assert query["date"] == ["2026-12-15"]
    assert query["theme"] == ["light"]
    assert query["inCount"] == ["2"]
    assert query["inTotal"] == ["2200.00"]
    assert query["inPendingCount"] == ["1"]
    assert query["outTotal"] == ["614.30"]
    assert "媳妇" not in url and "妈妈" not in url and "梁乐" not in url

    group_url = pws.build_personal_card_url("group", "2026-12-15", data, selected_count=3)
    group_query = parse_qs(urlparse(group_url).query)
    assert group_query["kind"] == ["group"]
    assert group_query["theme"] == ["light"]
    assert group_query["groups"] == ["179"]
    assert group_query["covered"] == ["80"]
    assert group_query["active"] == ["2"]
    assert group_query["messages"] == ["30"]
    assert group_query["selected"] == ["3"]


def test_format_transfer_report_incoming_pending_and_outgoing() -> None:
    text = pws.format_transfer_report("2026-12-15", _sample_transfers())
    assert text.startswith("【个人微信转账日报 · 2026-12-15】")
    assert "⚠️ 有 1 笔转账待确认收款，共 ¥200.00" in text
    assert "今日收到转账 2 笔，共 ¥2,200.00" in text
    assert "已收款 1 笔 ¥2,000.00" in text
    assert "待收款 1 笔 ¥200.00" in text
    assert "媳妇 ¥2,000.00 · 已收款" in text
    assert "妈妈 ¥200.00 · 待收款（备注：买菜）" in text
    assert "今日发出转账 1 笔，共 ¥614.30" in text
    assert "梁乐 ¥614.30" in text
    assert "不含红包" in text


def _load_fetch_personal():
    path = Path(__file__).resolve().parents[3] / 'deploy' / 'wechat-db-sidecar' / 'fetch_personal.py'
    spec = importlib.util.spec_from_file_location('fetch_personal', path)
    assert spec and spec.loader
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


def test_summarize_transfers_only_counts_initiations_on_target_day() -> None:
    fetch = _load_fetch_personal()
    start, end = 1797264000, 1797350400  # 2026-12-15 东八区
    base = {
        'amount': '100.00',
        'counterparty': '甲',
        'memo': '',
        'sender': 'ok502319984',
    }
    events = [
        # 12-15 发起，12-16 才确认收款：仍算 12-15 的转账且状态为已收款
        {**base, 'transferId': 't1', 'subtype': 1, 'time': start + 3600, 'invalidAt': start + 90000},
        {**base, 'transferId': 't1', 'subtype': 3, 'time': end + 3600},
        # 12-16 新发起：不能混进 12-15 的日报
        {**base, 'transferId': 't2', 'subtype': 1, 'time': end + 7200, 'invalidAt': end + 90000},
        # 12-15 收到一笔待确认
        {
            'amount': '20.00',
            'counterparty': '乙',
            'memo': '',
            'sender': 'wxid_other',
            'transferId': 't3',
            'subtype': 1,
            'time': start + 7200,
            'invalidAt': 0,
        },
    ]
    result = fetch._summarize_transfers(
        events, self_wxid='ok502319984', now=end + 5 * 86400, day_start=start, day_end=end
    )
    assert [x['transferId'] for x in result['outbound']] == ['t1']
    assert result['outbound'][0]['status'] == 'accepted'
    assert result['outboundTotals']['total'] == '100.00'
    assert [x['transferId'] for x in result['inbound']] == ['t3']
    assert result['inbound'][0]['status'] == 'pending'


def test_format_transfer_report_empty_and_demo_label() -> None:
    empty = {
        "inbound": [],
        "outbound": [],
        "inboundTotals": {"count": 0, "total": "0.00"},
        "outboundTotals": {"count": 0, "total": "0.00"},
    }
    text = pws.format_transfer_report("2026-12-20", empty, demo=True)
    assert text.startswith("【个人微信转账日报 · 2026-12-20（验收样例）】")
    assert "今日没有收到转账。" in text
    assert "待确认收款" not in text
    assert "今日发出转账" not in text


def test_score_group_candidate_filters_spam_and_boosts_mentions() -> None:
    spam = {"kind": "text", "sender": "广告", "text": "⬇【优惠🧧合集来啦】⬇ 美团外卖甄选红包 👉mp://abc"}
    assert pws.score_group_candidate(spam, "《🈲言》群") == 0.0
    ad = {"kind": "text", "sender": "卖家", "text": "接gemini 正价冲，可查充值账单以及会员时间"}
    assert pws.score_group_candidate(ad, "AI-卖家") == 0.0
    mention = {"kind": "text", "sender": "同事", "text": "@李总 下午三点开会确认合同"}
    assert pws.score_group_candidate(mention, "项目群") >= 12.0
    low = {"kind": "text", "sender": "群友", "text": "哈哈"}
    assert pws.score_group_candidate(low, "闲聊群") == 0.0


def test_rank_group_items_dedupes_same_topic_and_caps_per_group() -> None:
    url = "https://mp.weixin.qq.com/s/abc123"
    groups = {
        "items": [
            {
                "name": "AI 群一",
                "total": 10,
                "candidates": [
                    {
                        "kind": "link",
                        "sender": "甲",
                        "text": "马斯克、李飞飞点赞！2027年AI将迎来十倍加速 — 深度预测智能体集群",
                        "url": url,
                        "time": 100,
                    },
                    {
                        "kind": "link",
                        "sender": "乙",
                        "text": "引爆硅谷科技圈：2027年，AI 将迎来10倍加速 — 预测趋势",
                        "url": "https://mp.weixin.qq.com/s/xyz789",
                        "time": 101,
                    },
                    {
                        "kind": "text",
                        "sender": "丙",
                        "text": "@李总 明天的会议改到十点，请确认",
                        "url": "",
                        "time": 102,
                    },
                ],
            },
            {
                "name": "AI 群二",
                "total": 5,
                "candidates": [
                    {
                        "kind": "link",
                        "sender": "丁",
                        "text": "马斯克、李飞飞点赞！2027年AI将迎来十倍加速 — 另一篇解读",
                        "url": "https://mp.weixin.qq.com/s/dup000",
                        "time": 103,
                    },
                    {
                        "kind": "text",
                        "sender": "戊",
                        "text": "开源大模型本地部署教程：完整工作流和 API 调用示例",
                        "url": "",
                        "time": 104,
                    },
                ],
            },
        ]
    }
    items = pws.rank_group_items(groups)
    assert len(items) == 3
    assert sum(1 for item in items if "2027年" in item["text"] or "10倍加速" in item["text"]) == 1
    assert any("@李总" in item["text"] for item in items)
    assert max(sum(1 for item in items if item["group"] == "AI 群一"), 0) <= 2


def test_format_group_digest_contains_counts_and_items() -> None:
    groups = {
        "totalGroups": 179,
        "coveredGroups": 80,
        "activeGroups": 2,
        "totalMessages": 30,
        "items": [
            {
                "name": "AI 群",
                "total": 20,
                "candidates": [
                    {
                        "kind": "text",
                        "sender": "张三",
                        "text": "开源大模型本地部署教程：完整工作流和 API 调用示例，附实测评测",
                        "url": "",
                        "time": 1797750000,
                    }
                ],
            }
        ],
    }
    text = pws.format_group_digest("2026-12-20", groups)
    assert text.startswith("【个人微信群聊精选 · 2026-12-20】")
    assert "覆盖 179 个群（本地消息库有记录 80 个、活跃 2 个）" in text
    assert "共 30 条消息，筛出 1 条重点" in text
    assert "【AI 群】张三" in text
    assert "群活跃 TOP5" in text


def test_should_trigger_daily_personal_respects_time_done_and_cooldown() -> None:
    now = datetime(2026, 12, 21, 20, 59, tzinfo=CN_TZ)
    assert not news_scheduler.should_trigger_daily_personal(
        now, done_date=None, last_attempt_at=None, target_time="21:00"
    )
    at_nine = datetime(2026, 12, 21, 21, 0, tzinfo=CN_TZ)
    assert news_scheduler.should_trigger_daily_personal(
        at_nine, done_date=None, last_attempt_at=None, target_time="21:00"
    )
    assert not news_scheduler.should_trigger_daily_personal(
        at_nine, done_date="2026-12-21", last_attempt_at=None, target_time="21:00"
    )
    attempt = datetime(2026, 12, 21, 21, 0, tzinfo=CN_TZ)
    assert not news_scheduler.should_trigger_daily_personal(
        datetime(2026, 12, 21, 21, 5, tzinfo=CN_TZ),
        done_date=None,
        last_attempt_at=attempt,
        target_time="21:00",
        retry_seconds=600,
    )
    assert news_scheduler.should_trigger_daily_personal(
        datetime(2026, 12, 21, 21, 11, tzinfo=CN_TZ),
        done_date=None,
        last_attempt_at=attempt,
        target_time="21:00",
        retry_seconds=600,
    )


@pytest.mark.asyncio
async def test_push_daily_personal_reports_pushes_both_and_dedupes(monkeypatch: pytest.MonkeyPatch) -> None:
    redis = FakeRedis()
    calls: list[dict[str, Any]] = []

    async def fake_notify(**kwargs: Any) -> dict[str, Any]:
        calls.append(kwargs)
        return {"imPushOk": 1, "imSuppressed": None}

    async def fake_bound() -> list[str]:
        return ["u1"]

    async def fake_fetch(label: str) -> dict[str, Any]:
        return {
            "ok": True,
            "transfers": _sample_transfers(),
            "groups": {"totalGroups": 1, "coveredGroups": 1, "activeGroups": 0, "totalMessages": 0, "items": []},
        }

    monkeypatch.setattr(pws, "is_personal_wechat_configured", lambda: True)
    monkeypatch.setattr(pws, "fetch_daily_data", fake_fetch)
    monkeypatch.setattr(master_notify, "list_bound_user_ids", fake_bound)
    monkeypatch.setattr(master_notify, "notify_master", fake_notify)
    monkeypatch.setattr(master_notify, "_redis_client", lambda: redis)

    first = await pws.push_daily_personal_reports("2026-12-15")
    assert first["ok"] is True
    assert first["reports"]["transfer"]["pushed"] == 1
    assert first["reports"]["group"]["pushed"] == 1
    assert [c["source"] for c in calls] == ["wechat_transfer", "wechat_group_digest"]
    assert calls[0]["metadata"]["personalReport"] is True
    assert "个人微信转账日报 · 2026-12-15" in calls[0]["text"]
    assert "kind=transfer&date=2026-12-15&demo=0&theme=light&inCount=2&inTotal=2200.00" in calls[0]["images"][0]
    assert "个人微信群聊精选 · 2026-12-15" in calls[1]["text"]
    assert "kind=group&date=2026-12-15&demo=0&theme=light&groups=1&covered=1&active=0&messages=0&selected=0" in calls[1]["images"][0]

    second = await pws.push_daily_personal_reports("2026-12-15")
    assert second["reports"]["transfer"]["skipped"] == "already_sent"
    assert second["reports"]["group"]["skipped"] == "already_sent"
    assert len(calls) == 2


@pytest.mark.asyncio
async def test_push_daily_personal_reports_suppressed_counts_done(monkeypatch: pytest.MonkeyPatch) -> None:
    redis = FakeRedis()
    seen: list[str] = []

    async def fake_notify(**kwargs: Any) -> dict[str, Any]:
        seen.append(kwargs["source"])
        return {"imPushOk": 0, "imSuppressed": "category_disabled:wechat_transfer"}

    async def fake_bound() -> list[str]:
        return ["u1"]

    async def fake_fetch(label: str) -> dict[str, Any]:
        return {"ok": True, "transfers": _sample_transfers(), "groups": {"items": []}}

    monkeypatch.setattr(pws, "is_personal_wechat_configured", lambda: True)
    monkeypatch.setattr(pws, "fetch_daily_data", fake_fetch)
    monkeypatch.setattr(master_notify, "list_bound_user_ids", fake_bound)
    monkeypatch.setattr(master_notify, "notify_master", fake_notify)
    monkeypatch.setattr(master_notify, "_redis_client", lambda: redis)

    result = await pws.push_daily_personal_reports("2026-12-15")
    assert result["ok"] is True
    assert result["reports"]["transfer"]["suppressed"] == 1
    assert result["reports"]["transfer"]["done"] is True
    assert result["reports"]["group"]["done"] is True


@pytest.mark.asyncio
async def test_push_daily_personal_reports_failure_releases_dedup_key(monkeypatch: pytest.MonkeyPatch) -> None:
    redis = FakeRedis()

    async def fake_notify(**kwargs: Any) -> dict[str, Any]:
        return {"imPushOk": 0, "imSuppressed": None}

    async def fake_bound() -> list[str]:
        return ["u1"]

    async def fake_fetch(label: str) -> dict[str, Any]:
        return {"ok": True, "transfers": _sample_transfers(), "groups": {"items": []}}

    monkeypatch.setattr(pws, "is_personal_wechat_configured", lambda: True)
    monkeypatch.setattr(pws, "fetch_daily_data", fake_fetch)
    monkeypatch.setattr(master_notify, "list_bound_user_ids", fake_bound)
    monkeypatch.setattr(master_notify, "notify_master", fake_notify)
    monkeypatch.setattr(master_notify, "_redis_client", lambda: redis)

    result = await pws.push_daily_personal_reports("2026-12-15")
    assert result["ok"] is False
    assert result["reports"]["transfer"]["done"] is False
    assert "personal:wechat:u1:transfer:sent:2026-12-15" in redis.deleted
    assert "personal:wechat:u1:group:sent:2026-12-15" in redis.deleted


@pytest.mark.asyncio
async def test_push_uploaded_personal_reports_pushes_per_user_and_respects_due_time(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    redis = FakeRedis()
    calls: list[dict[str, Any]] = []

    async def fake_notify(**kwargs: Any) -> dict[str, Any]:
        calls.append(kwargs)
        return {"imPushOk": 1, "imSuppressed": None}

    async def fake_rows(label: str) -> list[dict[str, Any]]:
        return [
            {
                "user_id": "u1",
                "report": {"date": label, "ownerName": "张总"},
                "data": {
                    "date": label,
                    "ownerName": "张总",
                    "transfers": _sample_transfers(),
                    "groups": {
                        "totalGroups": 2,
                        "coveredGroups": 2,
                        "activeGroups": 1,
                        "totalMessages": 5,
                        "items": [
                            {
                                "name": "项目群",
                                "total": 5,
                                "candidates": [
                                    {
                                        "kind": "text",
                                        "sender": "同事",
                                        "text": "@张总 明天下午三点开会确认合同",
                                        "url": "",
                                        "time": 1797750000,
                                    }
                                ],
                            }
                        ],
                    },
                },
            },
            {
                "user_id": "u2",
                "report": {"date": label},
                "data": {"date": label, "transfers": _sample_transfers(), "groups": {"items": []}},
            },
        ]

    async def fake_prefs(user_id: str) -> dict[str, Any]:
        if user_id == "u1":
            return {
                "personalWechatTime": "19:00",
                "categories": {"wechatTransfer": True, "wechatGroupDigest": True},
            }
        return {
            "personalWechatTime": "22:00",
            "categories": {"wechatTransfer": True, "wechatGroupDigest": True},
        }

    async def fake_chats(user_id: str) -> list[tuple[str, str]]:
        return [("wechat_hub", "chat-1")] if user_id in ("u1", "u2") else []

    monkeypatch.setattr(pws, "fetch_uploaded_reports", fake_rows)
    monkeypatch.setattr(master_reporting, "read_prefs", fake_prefs)
    monkeypatch.setattr(master_notify, "_bound_chats", fake_chats)
    monkeypatch.setattr(master_notify, "notify_master", fake_notify)
    monkeypatch.setattr(master_notify, "_redis_client", lambda: redis)

    now = datetime(2026, 12, 21, 20, 0, tzinfo=CN_TZ)
    first = await pws.push_uploaded_personal_reports("2026-12-21", now=now)
    assert first["ok"] is True
    assert first["users"]["u1"]["transfer"]["pushed"] == 1
    assert first["users"]["u1"]["group"]["pushed"] == 1
    assert first["users"]["u2"]["skipped"] == "not_due"
    assert [c["user_id"] for c in calls] == ["u1", "u1"]
    assert [c["source"] for c in calls] == ["wechat_transfer", "wechat_group_digest"]
    assert "张总，今天覆盖 2 个群" in calls[1]["text"]
    assert "【项目群】同事" in calls[1]["text"]
    assert "kind=transfer" in calls[0]["images"][0]
    assert "kind=group" in calls[1]["images"][0] and "selected=1" in calls[1]["images"][0]
    assert "personal:wechat:u1:transfer:sent:2026-12-21" in redis.store
    assert "personal:wechat:u1:group:sent:2026-12-21" in redis.store
    assert "personal:wechat:u2:transfer:sent:2026-12-21" not in redis.store

    second = await pws.push_uploaded_personal_reports("2026-12-21", now=now)
    assert second["users"]["u1"]["transfer"]["skipped"] == "already_sent"
    assert second["users"]["u1"]["group"]["skipped"] == "already_sent"
    assert len(calls) == 2


@pytest.mark.asyncio
async def test_push_uploaded_personal_reports_skips_disabled_category_and_unbound(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    redis = FakeRedis()
    calls: list[dict[str, Any]] = []

    async def fake_notify(**kwargs: Any) -> dict[str, Any]:
        calls.append(kwargs)
        return {"imPushOk": 1, "imSuppressed": None}

    async def fake_rows(label: str) -> list[dict[str, Any]]:
        return [
            {
                "user_id": "u-disabled",
                "report": {"date": label},
                "data": {"date": label, "transfers": _sample_transfers(), "groups": {"items": []}},
            },
            {
                "user_id": "u-unbound",
                "report": {"date": label},
                "data": {"date": label, "transfers": _sample_transfers(), "groups": {"items": []}},
            },
        ]

    async def fake_prefs(user_id: str) -> dict[str, Any]:
        if user_id == "u-unbound":
            return {
                "personalWechatTime": "19:00",
                "categories": {"wechatTransfer": True, "wechatGroupDigest": True},
            }
        return {
            "personalWechatTime": "19:00",
            "categories": {"wechatTransfer": False, "wechatGroupDigest": False},
        }

    async def fake_chats(user_id: str) -> list[tuple[str, str]]:
        return [] if user_id == "u-unbound" else [("wechat_hub", "chat-1")]

    monkeypatch.setattr(pws, "fetch_uploaded_reports", fake_rows)
    monkeypatch.setattr(master_reporting, "read_prefs", fake_prefs)
    monkeypatch.setattr(master_notify, "_bound_chats", fake_chats)
    monkeypatch.setattr(master_notify, "notify_master", fake_notify)
    monkeypatch.setattr(master_notify, "_redis_client", lambda: redis)

    result = await pws.push_uploaded_personal_reports(
        "2026-12-21", now=datetime(2026, 12, 21, 20, 0, tzinfo=CN_TZ)
    )
    assert result["users"]["u-disabled"]["skipped"] == "categories_disabled"
    assert result["users"]["u-unbound"]["skipped"] == "no_wechat_binding"
    assert calls == []
    assert redis.store == {}


def test_master_reporting_defaults_include_personal_wechat_categories() -> None:
    prefs = master_reporting.default_prefs()
    assert prefs["categories"]["wechatTransfer"] is True
    assert prefs["categories"]["wechatGroupDigest"] is True
    assert prefs["personalWechatTime"] == "21:00"
    assert master_reporting.resolve_category("wechat_transfer") == "wechatTransfer"
    assert master_reporting.resolve_category("wechat_group_digest") == "wechatGroupDigest"
    normalized = master_reporting.normalize_prefs({"personalWechatTime": "19:30"})
    assert normalized["personalWechatTime"] == "19:30"
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
