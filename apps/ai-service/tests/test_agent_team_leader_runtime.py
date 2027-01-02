# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE).

"""AT6-P4-01：领导层自动闭环运行时单测（内存假 API，不碰真库）。"""

from __future__ import annotations

import asyncio
from typing import Any

from app.scripts.agent_team_leader_runtime import (
    FINAL_PREFIX,
    LeadershipLoop,
    parse_task_id,
    report_text,
    start_root_task,
    summarize_reports,
    task_text,
)


def test_text_protocol_roundtrip() -> None:
    text = task_text("t-1", "完成任务")
    assert parse_task_id(text) == "t-1"
    assert text.startswith("【层级任务 #t-1】")
    report = report_text("t-1", "grp", 2, 2, "ok")
    assert parse_task_id(report) == "t-1"
    summary = summarize_reports({"b": "二", "a": "一"})
    assert summary == "a=一；b=二"


class _FakeApi:
    user_id = "human-1"

    def __init__(self) -> None:
        self.entries: list[dict[str, Any]] = []
        self.seq = 0
        self.list_calls: list[dict[str, Any]] = []

    async def ops(self, _client: Any, payload: dict[str, Any]) -> dict[str, Any]:
        action = payload["action"]
        if action == "send_message":
            self.seq += 1
            entry = {
                "id": f"e{self.seq}",
                "kind": "message",
                "teamId": payload.get("teamId"),
                "fromMemberKind": payload.get("fromMemberKind", "human"),
                "fromMemberId": payload.get("fromMemberId", self.user_id),
                "toMemberKind": payload.get("toMemberKind", "human"),
                "toMemberId": payload.get("toMemberId", self.user_id),
                "text": payload.get("text", ""),
                "read": False,
            }
            self.entries.append(entry)
            return {"entry": entry}
        if action == "send_message_batch":
            sent = []
            for item in payload.get("items") or []:
                self.seq += 1
                entry = {
                    "id": f"e{self.seq}",
                    "kind": "message",
                    "teamId": payload.get("teamId"),
                    "fromMemberKind": payload.get("fromMemberKind", "agent"),
                    "fromMemberId": payload.get("fromMemberId", ""),
                    "toMemberKind": item.get("toMemberKind", "agent"),
                    "toMemberId": item.get("toMemberId", ""),
                    "text": item.get("text", ""),
                    "read": False,
                }
                self.entries.append(entry)
                sent.append(entry)
            return {"total": len(sent), "inserted": len(sent), "entries": sent}
        if action == "list_inbox":
            self.list_calls.append(dict(payload))
            items = [
                dict(entry)
                for entry in self.entries
                if entry["teamId"] == payload.get("teamId")
                and (
                    payload.get("toMemberId") is None
                    or (
                        entry["toMemberKind"] == payload.get("toMemberKind")
                        and entry["toMemberId"] == payload.get("toMemberId")
                    )
                )
            ]
            return {"entries": items, "nextCursor": None}
        if action == "mark_inbox_read":
            for entry in self.entries:
                if entry["id"] == payload.get("entryId") and entry["teamId"] == payload.get(
                    "teamId"
                ):
                    entry["read"] = True
                    return {"entry": dict(entry)}
            raise RuntimeError("entry not found")
        raise RuntimeError(f"unknown action {action}")


def _small_plan() -> tuple[dict[str, Any], dict[str, str]]:
    plan = {
        "runId": "t",
        "seatCount": 2,
        "deptCount": 1,
        "groupCount": 1,
        "leaderCount": 3,
        "masterId": "master",
        "hq": {"name": "hq", "leaderId": "master"},
        "departments": [{"index": 0, "name": "d", "leaderId": "dept0", "groupIndexes": [0]}],
        "groups": [
            {
                "index": 0,
                "deptIndex": 0,
                "name": "g",
                "leaderId": "grp0",
                "seatStart": 0,
                "seatCount": 2,
            }
        ],
    }
    return plan, {"hq": "hq", "dept:0": "d0", "group:0": "g0"}


def test_closed_loop_runs_through_real_inbox_protocol() -> None:
    api = _FakeApi()
    plan, team_ids = _small_plan()

    async def scenario() -> None:
        loop = LeadershipLoop(api, None, plan, team_ids)  # type: ignore[arg-type]
        await start_root_task(
            api, None, team_ids["hq"], "master", "t1", "请完成闭环"  # type: ignore[arg-type]
        )
        result = await loop.wait_final("t1", timeout=2.0)
        assert result["ok"] is True
        assert result["leaderNodes"] == 3
        assert result["seatNodes"] == 2
        assert result["finalText"].startswith(f"{FINAL_PREFIX}t1】")
        assert loop.seat_completed == {"leadtree-t-seat-00000", "leadtree-t-seat-00001"}
        assert loop.aggregations == 3
        assert loop.replies_routed == 4  # 2 seats -> group, group -> dept, dept -> master
        master_task = loop.pending["master"]["t1"]
        assert master_task.reported and len(master_task.replies) == 1
        assert all(entry["read"] for entry in api.entries if entry["toMemberKind"] == "agent")

        # 再 tick 不应重复派发/重复汇总
        before = len(api.entries)
        await loop.tick()
        assert len(api.entries) == before

    asyncio.run(scenario())


def test_seat_inbox_polled_once_per_group_not_per_seat() -> None:
    """6 万席位规模：一组 60 席只读 1 次团队流水，不再逐席轮询。"""
    api = _FakeApi()
    plan = {
        "runId": "big",
        "seatCount": 60,
        "deptCount": 1,
        "groupCount": 1,
        "leaderCount": 3,
        "masterId": "master",
        "hq": {"name": "hq", "leaderId": "master"},
        "departments": [{"index": 0, "name": "d", "leaderId": "dept0", "groupIndexes": [0]}],
        "groups": [
            {
                "index": 0,
                "deptIndex": 0,
                "name": "g",
                "leaderId": "grp0",
                "seatStart": 0,
                "seatCount": 60,
            }
        ],
    }
    team_ids = {"hq": "hq", "dept:0": "d0", "group:0": "g0"}

    async def scenario() -> None:
        loop = LeadershipLoop(api, None, plan, team_ids, concurrency=8)  # type: ignore[arg-type]
        await start_root_task(api, None, "hq", "master", "b1", "60 席批量")  # type: ignore[arg-type]
        result = await loop.wait_final("b1", timeout=3.0)
        assert result["ok"] is True
        assert result["seatNodes"] == 60
        assert len(loop.seat_completed) == 60
        group_reads = [c for c in api.list_calls if c["teamId"] == "g0"]
        seat_reads = [
            c
            for c in group_reads
            if str(c.get("toMemberId") or "").startswith("leadtree-big-seat-")
        ]
        assert seat_reads == [], "不得按席位逐个轮询"
        team_wide_reads = [c for c in group_reads if "toMemberId" not in c]
        assert team_wide_reads, "应至少读取一次小组团队流水"
        assert all(c.get("toMemberKind") is None for c in team_wide_reads)

    asyncio.run(scenario())


def test_unknown_message_ignored() -> None:
    assert parse_task_id("普通消息") is None
