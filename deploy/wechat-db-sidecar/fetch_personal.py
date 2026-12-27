# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""本机个人微信只读导出器（2026-12-21 立）。

用途：给「总管私人秘书」提供每日个人微信转账统计 + 群聊高价值精选的数据源。
- 只读：通过 `wechatauto.WeChatDB` 读取本机已登录微信的本地消息库（需要本机微信保持登录，
  不需要打开聊天窗口，不发送消息、不点界面、不触碰支付动作、不改微信目录）。
- 分两种模式：
  - `--kind daily`：一次扫描同时产出转账统计和群聊候选消息（调度器每日用这个）；
  - `--kind transfers` / `--kind groups`：单独调试/验收。
- 输出 JSON 到 stdout（UTF-8），日志只写 stderr；异常时输出 `{ok:false,reason}`。

运行解释器：`C:\\IHUI-AI\\data\\wechat-bridge\\venv\\Scripts\\python.exe`（已装 wechatauto）。
"""
from __future__ import annotations

import argparse
import html
import json
import os
import re
import sys
import time
from collections import defaultdict
from datetime import datetime, timedelta, timezone
from decimal import Decimal, InvalidOperation
from typing import Any

CN_TZ = timezone(timedelta(hours=8))
_CDATA_RE = re.compile(r"<!\[CDATA\[(.*?)\]\]>", re.S)
_TAG_RE = re.compile(r"<([a-zA-Z_][\w:-]*)(?:\s[^>]*)?>(.*?)</\1>", re.S)
_AMOUNT_RE = re.compile(r"(\d+(?:,\d{3})*(?:\.\d+)?)")


def _xml_text(xml: str, tag: str) -> str:
    match = re.search(rf"<{tag}>(.*?)</{tag}>", xml, re.S)
    if not match:
        return ""
    raw = match.group(1).strip()
    cdata = _CDATA_RE.search(raw)
    return (cdata.group(1) if cdata else raw).strip()


def _clip(text: Any, limit: int) -> str:
    value = " ".join(str(text or "").split())
    if len(value) > limit:
        return value[: limit - 1] + "…"
    return value


def parse_amount(raw: Any) -> str | None:
    """从 `￥2,000.00元` / `200.00元` 中取金额，保留两位小数字符串。"""
    match = _AMOUNT_RE.search(str(raw or "").replace("，", ","))
    if not match:
        return None
    try:
        value = Decimal(match.group(1).replace(",", ""))
    except InvalidOperation:
        return None
    return f"{value:.2f}"


def parse_transfer_message(content: str) -> dict[str, Any] | None:
    """解析微信转账 appmsg（<type>2000</type> + wcpayinfo）；不是转账返回 None。"""
    if not content or "<type>2000</type>" not in content or "wcpayinfo" not in content:
        return None
    paysubtype = _xml_text(content, "paysubtype")
    if paysubtype not in ("1", "3"):
        return None
    transfer_id = _xml_text(content, "transferid") or _xml_text(content, "paymsgid")
    if not transfer_id:
        return None
    feedesc = _xml_text(content, "feedesc")
    amount = parse_amount(feedesc) or parse_amount(_xml_text(content, "des"))
    if not amount:
        return None
    result: dict[str, Any] = {
        "subtype": int(paysubtype),
        "transferId": transfer_id,
        "amount": amount,
        "payer": _xml_text(content, "payer_username"),
        "receiver": _xml_text(content, "receiver_username"),
        "memo": _clip(_xml_text(content, "pay_memo"), 80),
    }
    for key, tag in (("beginAt", "begintransfertime"), ("invalidAt", "invalidtime")):
        raw = _xml_text(content, tag)
        if raw.isdigit():
            result[key] = int(raw)
    return result


def _sender_prefix_strip(content: str, sender: str) -> str:
    text = content
    for prefix in (f"{sender}:\n", f"{sender}:"):
        if prefix and text.startswith(prefix):
            return text[len(prefix) :].strip()
    return text.strip()


def _extract_group_candidate(
    message: dict[str, Any],
    *,
    nick_map: dict[str, str],
    self_wxid: str,
) -> dict[str, Any] | None:
    """把一条群消息归一成候选（文本/链接/文件卡片）；媒体、系统、转账与自己的消息跳过。"""
    sender = str(message.get("sender_username") or "").strip()
    if not sender or sender == self_wxid:
        return None
    kind_raw = str(message.get("type") or "")
    content = str(message.get("content") or "")
    created = int(message.get("create_time") or 0)
    if created <= 0 or not content:
        return None
    sender_name = nick_map.get(sender) or sender
    if kind_raw == "文本":
        text = _sender_prefix_strip(content, sender)
        if not text:
            return None
        return {
            "kind": "text",
            "sender": sender_name,
            "text": _clip(text, 600),
            "url": "",
            "time": created,
        }
    if kind_raw not in ("文件/链接/卡片", "链接", "小程序", "视频号", "文件"):
        return None
    app_type = _xml_text(content, "type")
    title = _clip(html.unescape(_xml_text(content, "title")), 160)
    desc = _clip(html.unescape(_xml_text(content, "des")), 160)
    if not title or "微信转账" in title or "微信红包" in title or title in ("收到转账",):
        return None
    if app_type in ("2000", "2001"):
        return None
    url = html.unescape(_xml_text(content, "url"))
    if not url.lower().startswith(("http://", "https://")):
        url = ""
    text = title if not desc or desc in title else f"{title} — {desc}"
    return {
        "kind": "link" if url else "card",
        "sender": sender_name,
        "text": _clip(text, 600),
        "url": url[:500],
        "time": created,
        "appType": app_type,
    }


def _iter_chat_messages(
    db: Any,
    username: str,
    *,
    start: int,
    end_scan: int,
    page_size: int = 200,
    max_messages: int = 1600,
):
    """按时间倒序分页读取某会话 [start, end_scan] 内的消息；遇到更早的消息即停。"""
    try:
        newest = db.get_messages(username, limit=1)
    except Exception:
        return
    if not newest or int(newest[0].get("create_time") or 0) < start:
        return
    offset = 0
    while offset < max_messages:
        try:
            batch = db.get_messages(username, limit=page_size, offset=offset)
        except Exception:
            return
        if not batch:
            return
        reached_old = False
        for msg in batch:
            ts = int(msg.get("create_time") or 0)
            if ts < start:
                reached_old = True
                break
            if ts <= end_scan:
                yield msg
        if reached_old or len(batch) < page_size:
            return
        offset += page_size


def collect_daily(
    db: Any,
    *,
    start: int,
    end: int,
    now: int,
    include_transfers: bool = True,
    include_groups: bool = True,
) -> dict[str, Any]:
    """扫描本机个人微信，产出转账与群聊候选。start/end/now 为 Unix 秒。"""
    self_wxid = str(getattr(db, "wxid", "") or "")
    chats = db.list_message_chats() or []
    chat_by_user = {str(c.get("username") or ""): c for c in chats}
    nick_map = db.nickname_map()
    # 非群聊多往后看 2 天，只用于读取「当天发起转账」的收款确认；真正统计哪一天按发起时间过滤。
    end_transfer_scan = min(now, end + 2 * 86400) if include_transfers else end
    transfer_events: list[dict[str, Any]] = []
    groups_out: list[dict[str, Any]] = []
    scanned_chats = 0
    active_chats = 0
    active_groups = 0
    total_group_messages = 0

    for chat in chats:
        username = str(chat.get("username") or "")
        if not username:
            continue
        is_group = username.endswith("@chatroom")
        if is_group and not include_groups:
            continue
        if not is_group and not include_transfers:
            continue
        scanned_chats += 1
        scan_end = end_transfer_scan if (include_transfers and not is_group) else end
        total_in_window = 0
        senders: set[str] = set()
        candidates: list[dict[str, Any]] = []
        for msg in _iter_chat_messages(db, username, start=start, end_scan=scan_end):
            ts = int(msg.get("create_time") or 0)
            in_today = start <= ts < end
            if in_today:
                total_in_window += 1
                sender = str(msg.get("sender_username") or "")
                if sender and sender != self_wxid:
                    senders.add(sender)
            if include_transfers and not is_group and 2 <= ts <= scan_end:
                raw_content = str(msg.get("content") or "")
                if "<type>2000</type>" in raw_content:
                    parsed = parse_transfer_message(raw_content)
                    if parsed:
                        parsed["time"] = ts
                        parsed["sender"] = str(msg.get("sender_username") or "")
                        parsed["chatId"] = username
                        parsed["counterparty"] = _clip(
                            chat.get("name") or nick_map.get(username) or username, 60
                        )
                        transfer_events.append(parsed)
            if include_groups and is_group and in_today:
                candidate = _extract_group_candidate(msg, nick_map=nick_map, self_wxid=self_wxid)
                if candidate:
                    candidates.append(candidate)
        if total_in_window > 0:
            active_chats += 1
        if is_group:
            if total_in_window > 0:
                active_groups += 1
                total_group_messages += total_in_window
            if include_groups and (total_in_window > 0 or candidates):
                group_name = _clip(chat.get("name") or nick_map.get(username) or username, 80)
                groups_out.append(
                    {
                        "id": username,
                        "name": group_name,
                        "total": total_in_window,
                        "senders": len(senders),
                        "candidates": candidates[:500],
                    }
                )

    transfers = _summarize_transfers(
        transfer_events, self_wxid=self_wxid, now=now, day_start=start, day_end=end
    )
    groups_out.sort(key=lambda g: (-int(g["total"]), g["name"]))
    chat_groups = sum(1 for c in chats if str(c.get("username") or "").endswith("@chatroom"))
    try:
        all_groups = len(db.get_groups() or []) or chat_groups
    except Exception:
        all_groups = chat_groups
    return {
        "ok": True,
        "self": self_wxid,
        "window": {"start": start, "end": end},
        "transfers": transfers,
        "groups": {
            "totalGroups": all_groups,
            "coveredGroups": chat_groups,
            "activeGroups": active_groups,
            "activeChats": active_chats,
            "totalMessages": total_group_messages,
            "items": groups_out,
        },
        "stats": {"scannedChats": scanned_chats, "candidateGroups": len(groups_out)},
    }


def _summarize_transfers(
    events: list[dict[str, Any]],
    *,
    self_wxid: str,
    now: int,
    day_start: int | None = None,
    day_end: int | None = None,
) -> dict[str, Any]:
    """按 transferid 聚合：subtype 1 是发起转账，subtype 3 是收款确认。

    `day_start/day_end` 按「发起转账的时间」限定统计日；收款确认可以在之后发生
    （最多 24 小时有效期内），不能把之后几天新发起的转账也算进这一天。
    """
    grouped: dict[str, list[dict[str, Any]]] = defaultdict(list)
    for event in events:
        grouped[event["transferId"]].append(event)

    inbound: list[dict[str, Any]] = []
    outbound: list[dict[str, Any]] = []
    for transfer_id, items in grouped.items():
        items.sort(key=lambda e: int(e.get("time") or 0))
        initiators = [e for e in items if e.get("subtype") == 1]
        confirms = [e for e in items if e.get("subtype") == 3]
        if not initiators:
            continue
        base = initiators[0]
        base_time = int(base.get("time") or 0)
        if day_start is not None and base_time < day_start:
            continue
        if day_end is not None and base_time >= day_end:
            continue
        direction = "outbound" if base.get("sender") == self_wxid else "inbound"
        confirm_time = max((int(e.get("time") or 0) for e in confirms), default=0)
        invalid_at = int(base.get("invalidAt") or 0)
        if confirm_time:
            status = "accepted"
        elif invalid_at and invalid_at < now:
            status = "expired"
        else:
            status = "pending"
        item = {
            "transferId": transfer_id,
            "direction": direction,
            "amount": base.get("amount") or "0.00",
            "counterparty": base.get("counterparty") or "",
            "memo": base.get("memo") or "",
            "time": int(base.get("time") or 0),
            "status": status,
            "acceptedAt": confirm_time or None,
        }
        (inbound if direction == "inbound" else outbound).append(item)

    def totals(rows: list[dict[str, Any]]) -> dict[str, Any]:
        accepted = [r for r in rows if r["status"] == "accepted"]
        pending = [r for r in rows if r["status"] == "pending"]
        expired = [r for r in rows if r["status"] == "expired"]
        total = sum((Decimal(r["amount"]) for r in rows), Decimal("0"))
        accepted_total = sum((Decimal(r["amount"]) for r in accepted), Decimal("0"))
        pending_total = sum((Decimal(r["amount"]) for r in pending), Decimal("0"))
        return {
            "count": len(rows),
            "total": f"{total:.2f}",
            "acceptedCount": len(accepted),
            "acceptedTotal": f"{accepted_total:.2f}",
            "pendingCount": len(pending),
            "pendingTotal": f"{pending_total:.2f}",
            "expiredCount": len(expired),
        }

    inbound.sort(key=lambda r: r["time"])
    outbound.sort(key=lambda r: r["time"])
    return {
        "inbound": inbound,
        "outbound": outbound,
        "inboundTotals": totals(inbound),
        "outboundTotals": totals(outbound),
    }


def _day_window(date_str: str | None) -> tuple[int, int, str]:
    if date_str:
        day = datetime.strptime(date_str, "%Y-%m-%d").replace(tzinfo=CN_TZ)
    else:
        day = datetime.now(CN_TZ).replace(hour=0, minute=0, second=0, microsecond=0)
    start = int(day.timestamp())
    end = int((day + timedelta(days=1)).timestamp())
    return start, end, day.strftime("%Y-%m-%d")


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description="个人微信只读导出（转账统计 + 群聊候选）")
    parser.add_argument("--kind", choices=("daily", "transfers", "groups"), default="daily")
    parser.add_argument("--date", default="", help="东八区日期 YYYY-MM-DD，默认今天")
    parser.add_argument("--start", type=int, default=0, help="自定义起始 Unix 秒（可选）")
    parser.add_argument("--end", type=int, default=0, help="自定义结束 Unix 秒（可选）")
    args = parser.parse_args(argv)

    start, end, label = _day_window(args.date or None)
    if args.start:
        start = int(args.start)
    if args.end:
        end = int(args.end)
    now = int(time.time())

    try:
        from wechatauto import WeChatDB  # 延迟导入：模块导入不依赖 venv
    except Exception as exc:  # noqa: BLE001
        print(json.dumps({"ok": False, "reason": f"wechatauto 不可用: {exc}"}, ensure_ascii=False))
        return 2

    try:
        db = WeChatDB()
        result = collect_daily(
            db,
            start=start,
            end=end,
            now=now,
            include_transfers=args.kind in ("daily", "transfers"),
            include_groups=args.kind in ("daily", "groups"),
        )
        result["date"] = label
        result["generatedAt"] = now
        print(json.dumps(result, ensure_ascii=False))
        return 0
    except Exception as exc:  # noqa: BLE001 -- 失败必须显式返回，不伪造空报告
        print(json.dumps({"ok": False, "reason": f"{type(exc).__name__}: {exc}"}, ensure_ascii=False))
        return 1


if __name__ == "__main__":
    sys.exit(main())
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
