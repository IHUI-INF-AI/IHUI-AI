# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""总管完成回报：先写会话，再按 IM 绑定推送；推送失败不回滚会话。"""

from __future__ import annotations

from typing import Any

import pytest

from app.services import master_notify


class FakeRedis:
    def __init__(self, keys: list[str]) -> None:
        self._keys = keys

    async def scan(self, cursor: int, match: str, count: int) -> tuple[int, list[str]]:
        return 0, self._keys


@pytest.mark.asyncio
async def test_notify_writes_session_and_pushes_each_bound_chat(monkeypatch) -> None:
    written: list[dict[str, Any]] = []
    pushed: list[tuple[str, str]] = []

    async def fake_add(session_id, role, content, metadata=None, *, user_id=None):
        written.append(
            {
                "sessionId": session_id,
                "role": role,
                "content": content,
                "metadata": metadata,
                "userId": user_id,
            }
        )

    async def fake_push(user_id: str, platform: str, chat_id: str, text: str) -> dict[str, Any]:
        pushed.append((platform, chat_id))
        return {"platform": platform, "chatId": chat_id, "ok": True}

    monkeypatch.setattr(master_notify.memory_store, "add", fake_add)
    monkeypatch.setattr(master_notify, "_push_im", fake_push)
    monkeypatch.setattr(
        master_notify,
        "_redis_client",
        lambda: FakeRedis(
            [
                "im:master:bind:user-1:feishu:oc_123",
                "im:master:bind:user-1:wecom:group:456",
                "im:master:bind:other:feishu:oc_999",
                "im:master:bind:user-1:broken",
            ]
        ),
    )

    result = await master_notify.notify_master(
        user_id="user-1", text="任务完成", title="自动化回报", session_id="s-1"
    )

    assert result["ok"] is True
    assert result["written"] is True
    assert written[0]["sessionId"] == "s-1"
    assert written[0]["content"] == "自动化回报\n\n任务完成"
    assert written[0]["metadata"]["master_notify"] is True
    assert pushed == [("feishu", "oc_123"), ("wecom", "group:456")]
    assert result["imPushOk"] == 2


@pytest.mark.asyncio
async def test_im_push_failure_does_not_rollback_session_write(monkeypatch) -> None:
    async def fake_add(*args: Any, **kwargs: Any) -> None:
        return None

    async def fake_push(*args: Any, **kwargs: Any) -> dict[str, Any]:
        return {"ok": False, "error": "network down"}

    monkeypatch.setattr(master_notify.memory_store, "add", fake_add)
    monkeypatch.setattr(master_notify, "_push_im", fake_push)
    monkeypatch.setattr(master_notify, "_bound_chats", lambda user_id: _bound("feishu", "oc_1"))

    result = await master_notify.notify_master(user_id="user-1", text="完成")

    assert result["ok"] is True
    assert result["imPushCount"] == 1
    assert result["imPushOk"] == 0
    assert result["imQueuedCount"] == 0


@pytest.mark.asyncio
async def test_queue_pending_push_skips_identical_text(monkeypatch) -> None:
    class PendingQueueRedis:
        def __init__(self) -> None:
            self.lists: dict[str, list[str]] = {}
            self.expired: list[str] = []

        async def lrange(self, key: str, start: int, end: int) -> list[str]:
            return list(self.lists.get(key, []))

        async def rpush(self, key: str, value: str) -> int:
            self.lists.setdefault(key, []).append(value)
            return len(self.lists[key])

        async def ltrim(self, key: str, start: int, end: int) -> bool:
            return True

        async def expire(self, key: str, ttl: int) -> bool:
            self.expired.append(key)
            return True

    redis = PendingQueueRedis()
    monkeypatch.setattr(master_notify, "_redis_client", lambda: redis)

    first = await master_notify._queue_pending_push("u1", "wechat_hub", "chat", "重复通知", "prepare failed")
    second = await master_notify._queue_pending_push("u1", "wechat_hub", "chat", "重复通知", "prepare failed")
    third = await master_notify._queue_pending_push("u1", "wechat_hub", "chat", "另一条通知", "prepare failed")

    key = "im:master:pending:u1:wechat_hub:chat"
    assert first is True and second is True and third is True
    assert len(redis.lists[key]) == 2
    assert "另一条通知" in redis.lists[key][1]


@pytest.mark.asyncio
async def test_default_notify_session_matches_reports_inbox_storage_key(monkeypatch) -> None:
    """默认回报必须落在值班汇报收件箱读取的键上，不能重复拼用户前缀。"""
    written: list[dict[str, Any]] = []

    async def fake_add(session_id, role, content, metadata=None, *, user_id=None):
        written.append(
            {
                "sessionId": session_id,
                "role": role,
                "content": content,
                "metadata": metadata,
                "userId": user_id,
            }
        )

    async def fake_push(user_id: str, platform: str, chat_id: str, text: str) -> dict[str, Any]:
        return {"platform": platform, "chatId": chat_id, "ok": True}

    monkeypatch.setattr(master_notify.memory_store, "add", fake_add)
    monkeypatch.setattr(master_notify, "_push_im", fake_push)
    monkeypatch.setattr(
        master_notify,
        "_bound_chats",
        lambda _user_id: _async_return([("feishu", "oc_123")]),
    )

    result = await master_notify.notify_master(user_id="user-1", text="全队研讨完成", title="全队研讨 · 内容组")

    assert result["sessionId"] == "master-notify"
    assert written[0]["sessionId"] == "master-notify"
    assert written[0]["userId"] == "user-1"
    written_key = master_notify.memory_store._key(written[0]["sessionId"], written[0]["userId"])
    scoped = master_notify.memory_store.scope_user_id("master-notify", "user-1")
    reports_key = master_notify.memory_store._key("master-notify", scoped)
    assert written_key == reports_key == "memory:user-1:master-notify"


@pytest.mark.asyncio
async def test_notify_retries_transient_session_write_failure(monkeypatch) -> None:
    """写会话遇到瞬时异常自动重试，不让一次抖动吞掉值班汇报。"""
    attempts = 0
    written: list[dict[str, Any]] = []

    async def flaky_add(session_id, role, content, metadata=None, *, user_id=None):
        nonlocal attempts
        attempts += 1
        if attempts < 3:
            raise ConnectionError("redis blip")
        written.append({"sessionId": session_id, "userId": user_id})

    monkeypatch.setattr(master_notify.memory_store, "add", flaky_add)
    monkeypatch.setattr(master_notify, "_bound_chats", lambda _user_id: _async_return([]))

    result = await master_notify.notify_master(user_id="user-1", text="任务完成")

    assert attempts == 3
    assert result["ok"] is True
    assert result["written"] is True
    assert written == [{"sessionId": "master-notify", "userId": "user-1"}]


@pytest.mark.asyncio
async def test_push_response_detects_business_rejection_with_http_200() -> None:
    class Resp:
        def json(self) -> dict[str, Any]:
            return {"success": True, "data": {"sent": False, "status": "business-rejected", "error": "prepare failed"}}

    ok, reason = master_notify._push_response_ok(Resp())

    assert ok is False
    assert "prepare failed" in reason


@pytest.mark.asyncio
async def test_flush_pending_pushes_merges_into_one_message_and_clears_queue(monkeypatch) -> None:
    import json

    class PendingRedis:
        def __init__(self) -> None:
            self.items = [
                json.dumps({"text": "第一条通知"}, ensure_ascii=False).encode(),
                json.dumps({"text": "第二条通知"}, ensure_ascii=False).encode(),
            ]
            self.deleted: list[str] = []

        async def lrange(self, key: str, start: int, end: int) -> list[bytes]:
            return list(self.items)

        async def delete(self, key: str) -> None:
            self.deleted.append(key)
            self.items.clear()

    redis = PendingRedis()
    pushes: list[str] = []

    async def fake_push(user_id: str, platform: str, chat_id: str, text: str, **kwargs: Any) -> dict[str, Any]:
        pushes.append(text)
        return {"ok": True}

    monkeypatch.setattr(master_notify, "_redis_client", lambda: redis)
    monkeypatch.setattr(master_notify, "_push_im", fake_push)

    result = await master_notify.flush_pending_pushes("user-1", "wechat_hub", "chat-1")

    assert result == {"flushed": 2, "ok": True}
    assert len(pushes) == 1
    assert "2 条消息" in pushes[0]
    assert "第一条通知" in pushes[0] and "第二条通知" in pushes[0]
    assert redis.deleted == ["im:master:pending:user-1:wechat_hub:chat-1"]


@pytest.mark.asyncio
async def test_flush_pending_pushes_groups_repeated_same_title(monkeypatch) -> None:
    """同一值班任务连续报错几十条，回来时只合并成一行，不能给人看一屏重复失败。"""
    import json

    class PendingRedis:
        def __init__(self) -> None:
            self.items = [
                json.dumps({"text": f"7x24值班\n\n第{i}轮失败：派活超时"}, ensure_ascii=False).encode()
                for i in range(1, 6)
            ] + [json.dumps({"text": "每日资讯摘要\n\n今天有 8 条 AI 资讯"}, ensure_ascii=False).encode()]
            self.deleted: list[str] = []

        async def lrange(self, key: str, start: int, end: int) -> list[bytes]:
            return list(self.items)

        async def delete(self, key: str) -> None:
            self.deleted.append(key)
            self.items.clear()

    redis = PendingRedis()
    pushes: list[str] = []

    async def fake_push(user_id: str, platform: str, chat_id: str, text: str, **kwargs: Any) -> dict[str, Any]:
        pushes.append(text)
        return {"ok": True}

    monkeypatch.setattr(master_notify, "_redis_client", lambda: redis)
    monkeypatch.setattr(master_notify, "_push_im", fake_push)

    result = await master_notify.flush_pending_pushes("user-1", "wechat_hub", "chat-1")

    assert result == {"flushed": 6, "ok": True}
    body = pushes[0]
    assert "6 条消息" in body
    assert "同类共 5 条" in body
    assert "第5轮失败" in body and "第1轮失败" not in body
    assert "每日资讯摘要" in body


@pytest.mark.asyncio
async def test_flush_all_pending_pushes_scans_queues_and_keeps_chat_colons(monkeypatch) -> None:
    """后台自动补发要识别待发队列，且 chat_id 里的冒号不能被切坏。"""

    class ScanRedis:
        async def scan(self, cursor: int, match: str, count: int) -> tuple[int, list[str]]:
            return 0, [
                "im:master:pending:user-1:wechat_hub:acct:chat@im.wechat",
                "im:master:pending:broken",
                "im:master:bind:user-1:wechat_hub:acct:chat@im.wechat",
            ]

    calls: list[tuple[str, str, str]] = []

    async def fake_flush(user_id: str, platform: str, chat_id: str) -> dict[str, Any]:
        calls.append((user_id, platform, chat_id))
        return {"flushed": 2, "ok": True}

    monkeypatch.setattr(master_notify, "_redis_client", lambda: ScanRedis())
    monkeypatch.setattr(master_notify, "flush_pending_pushes", fake_flush)

    result = await master_notify.flush_all_pending_pushes()

    assert calls == [("user-1", "wechat_hub", "acct:chat@im.wechat")]
    assert result == {"flushed": 2, "queues": 1, "failed": 0, "ok": True}


@pytest.mark.asyncio
async def test_im_bridge_periodically_flushes_pending_notifications(monkeypatch) -> None:
    """消费循环要定期自动补发，且遵守节流间隔，不每秒打一轮。"""
    from app.services.im_bridge import ImBridgeService

    calls = 0

    async def fake_flush_all() -> dict[str, Any]:
        nonlocal calls
        calls += 1
        return {"flushed": 0, "queues": 0, "failed": 0, "ok": True}

    monkeypatch.setattr(master_notify, "flush_all_pending_pushes", fake_flush_all)
    bridge = ImBridgeService()

    await bridge._maybe_flush_pending_pushes()
    await bridge._maybe_flush_pending_pushes()

    assert calls == 1


@pytest.mark.asyncio
async def test_notify_throttle_skips_repeated_im_push(monkeypatch) -> None:
    """持续故障一小时内只推一次 IM；会话照常留痕。"""
    written: list[dict[str, Any]] = []

    async def fake_add(session_id, role, content, metadata=None, *, user_id=None):
        written.append({"sessionId": session_id, "userId": user_id})

    class ThrottleRedis:
        def __init__(self, allow: bool) -> None:
            self.allow = allow

        async def set(self, key: str, value: str, nx: bool = False, ex: int = 0) -> bool:
            return self.allow

    monkeypatch.setattr(master_notify.memory_store, "add", fake_add)
    monkeypatch.setattr(master_notify, "_bound_chats", lambda _uid: _async_return([("wechat_hub", "a:chat")]))
    monkeypatch.setattr(master_notify, "_push_im", lambda *a, **k: _async_return({"ok": True}))
    monkeypatch.setattr(master_notify, "_redis_client", lambda: ThrottleRedis(allow=False))

    result = await master_notify.notify_master(
        user_id="user-1",
        text="第 N 轮失败",
        title="7x24值班",
        throttle_seconds=3600,
        throttle_key="always-on-fail:7x24",
    )

    assert result["written"] is True
    assert result["imPushCount"] == 0
    assert written


@pytest.mark.asyncio
async def test_notify_images_go_to_wechat_hub_before_text_and_do_not_block_text(monkeypatch) -> None:
    """配图只发给微信总管，先图后文，最多 3 张；图片失败不阻断文字送达。"""
    calls: list[dict[str, Any]] = []

    async def fake_add(*args: Any, **kwargs: Any) -> None:
        return None

    async def fake_push(
        user_id: str,
        platform: str,
        chat_id: str,
        text: str,
        **kwargs: Any,
    ) -> dict[str, Any]:
        item = {
            "platform": platform,
            "chatId": chat_id,
            "messageType": kwargs.get("message_type", "text"),
            "mediaUrl": kwargs.get("media_url"),
            "text": text,
        }
        calls.append(item)
        if item["messageType"] == "image" and str(item["mediaUrl"]).endswith("bad.png"):
            return {"platform": platform, "chatId": chat_id, "ok": False, "error": "download failed"}
        return {"platform": platform, "chatId": chat_id, "ok": True}

    monkeypatch.setattr(master_notify.memory_store, "add", fake_add)
    monkeypatch.setattr(master_notify, "_push_im", fake_push)
    monkeypatch.setattr(
        master_notify,
        "_bound_chats",
        lambda _uid: _async_return([("wechat_hub", "acc:chat"), ("feishu", "oc_1")]),
    )

    result = await master_notify.notify_master(
        user_id="user-1",
        text="今日摘要正文",
        images=[
            "https://cdn.example.com/1.png",
            "javascript:alert(1)",
            "https://cdn.example.com/bad.png",
            "https://cdn.example.com/2.png",
            "https://cdn.example.com/3.png",
            "https://cdn.example.com/ignored.png",
        ],
    )

    assert result["imPushCount"] == 2
    assert result["imPushOk"] == 2
    assert result["imImageCount"] == 3
    assert result["imImageOk"] == 2
    wechat_calls = [call for call in calls if call["platform"] == "wechat_hub"]
    assert [call["messageType"] for call in wechat_calls] == ["image", "image", "image", "text"]
    assert [call["mediaUrl"] for call in wechat_calls[:3]] == [
        "https://cdn.example.com/1.png",
        "https://cdn.example.com/bad.png",
        "https://cdn.example.com/2.png",
    ]
    assert wechat_calls[-1]["text"] == "今日摘要正文"
    # 非微信平台不支持图片通道：只收到文字，不能因为配图把通知打失败
    feishu_calls = [call for call in calls if call["platform"] == "feishu"]
    assert [call["messageType"] for call in feishu_calls] == ["text"]


async def _bound(platform: str, chat_id: str) -> list[tuple[str, str]]:
    return [(platform, chat_id)]


async def _async_return(value: Any) -> Any:
    return value
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
