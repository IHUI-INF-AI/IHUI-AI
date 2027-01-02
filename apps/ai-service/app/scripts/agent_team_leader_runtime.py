# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE).

"""AT6-P4-01：Agent Team 领导层自动闭环运行时（收件箱消费 → 逐级派发 → 回收 → 汇总上报）。

这是一个真实的「领导 agent 行为循环」：每个领导只读取自己团队的收件箱，把任务派给直接
下级（总部→部门领导→小组领导→席位），席位处理后向小组领导回报，小组向部门汇总，
部门向总管汇总，总管最后向人类交办人写最终汇总。所有消息都走真实团队收件箱 API，
不直连写库；领导/席位身份使用 ``verify_agent_team_leadership`` 建出的拓扑。

当前执行器是确定性的（适合大规模、可复现验收）；真正接模型时只需把 ``planned_body`` 或
席位产出替换为单智能体 chat 调用，拓扑与消息协议不变。

6 万席位性能：席位收件箱按「小组团队」整表读取（list_inbox 省略 toMemberId 返回全团队
流水），60 席一组只发 1 次分页读，避免每轮逐席 6 万次 HTTP 轮询。
"""

from __future__ import annotations

import asyncio
import json
import re
import time
from dataclasses import dataclass, field
from typing import Any

import httpx

from app.scripts.verify_agent_team_leadership import (
    LeadershipApi,
    seat_agent_id,
)

TASK_PREFIX = "【层级任务 #"
REPORT_PREFIX = "【层级汇报 #"
FINAL_PREFIX = "【最终汇总 #"
MAX_MESSAGE_CHARS = 3950
_TOKEN_RE = re.compile(r"【(?:层级任务|层级汇报|最终汇总) #([A-Za-z0-9_-]+)】")


def _clamp_text(text: str) -> str:
    if len(text) <= MAX_MESSAGE_CHARS:
        return text
    return text[: MAX_MESSAGE_CHARS - 1] + "…"


def task_text(task_id: str, body: str) -> str:
    return _clamp_text(f"{TASK_PREFIX}{task_id}】{body}")


def report_text(task_id: str, scope: str, done: int, total: int, summary: str) -> str:
    return _clamp_text(f"{REPORT_PREFIX}{task_id}】{scope}：完成 {done}/{total}；{summary}")


def final_text(task_id: str, done: int, total: int, summary: str) -> str:
    return _clamp_text(f"{FINAL_PREFIX}{task_id}】全树完成 {done}/{total}；{summary}")


def parse_task_id(text: str) -> str | None:
    match = _TOKEN_RE.search(text or "")
    return match.group(1) if match else None


def summarize_reports(reports: dict[str, str], max_chars: int = 3000) -> str:
    """把下级汇报压成一段不超长摘要（按 child id 排序，保证可复现）。

    团队收件箱消息正文上限 4000 字：60 个席位 / 60 个部门逐个回传时必须按预算均分，
    并先去掉每条汇报的公共前缀，保证「child id + 完成 n/m」优先留在摘要里。
    """
    if not reports:
        return "无下级汇报"
    items: list[tuple[str, str]] = []
    for child_id in sorted(reports):
        body = " ".join(str(reports[child_id]).split())
        body = re.sub(r"^【层级汇报 #[^】]+】", "", body)
        if body.startswith(child_id):
            body = body[len(child_id) :].lstrip("：: ")
        items.append((child_id, body))
    separators = max(0, len(items) - 1) * 2  # "；" 两字符
    per_item = max(24, (max(400, int(max_chars)) - separators) // len(items))
    parts: list[str] = []
    for child_id, body in items:
        compact = f"{child_id}={body}" if body else child_id
        if len(compact) > per_item:
            compact = compact[: per_item - 1] + "…"
        parts.append(compact)
    return "；".join(parts)[: max(400, int(max_chars))]


@dataclass
class PendingTask:
    task_id: str
    parent_entry_id: str | None
    body: str
    children: list[str]
    replies: dict[str, str] = field(default_factory=dict)
    reported: bool = False


@dataclass
class LeaderNode:
    """一个领导节点：自己的团队、上级团队与上级领导、直接下级。"""

    leader_id: str
    team_id: str
    parent_team_id: str | None
    parent_leader_id: str | None
    children: list[str]
    child_team_id: str


class LeadershipLoop:
    """驱动一个拓扑里的所有领导与席位节点，直到根任务完成或超时。"""

    def __init__(
        self,
        api: LeadershipApi,
        client: httpx.AsyncClient,
        plan: dict[str, Any],
        team_ids: dict[str, str],
        *,
        concurrency: int = 1,
        batch_dispatch_min: int = 16,
    ) -> None:
        self.api = api
        self.client = client
        self.plan = plan
        self.team_ids = team_ids
        self.concurrency = max(1, int(concurrency))
        self.batch_dispatch_min = max(2, int(batch_dispatch_min))
        self.nodes: dict[str, LeaderNode] = {}
        self.seat_nodes: dict[str, tuple[str, str]] = {}  # seat_id -> (team_id, leader_id)
        self.seat_teams: dict[str, set[str]] = {}  # team_id -> 该小组全部席位
        self.pending: dict[str, dict[str, PendingTask]] = {}
        self.read_seen: set[str] = set()
        self.master_id = str(plan["masterId"])
        self.hq_id = team_ids["hq"]
        self.final: dict[str, str] = {}
        self.seat_completed: set[str] = set()
        self.seat_tasks = 0
        self.replies_routed = 0
        self.aggregations = 0

        dept_leaders = [d["leaderId"] for d in plan["departments"]]
        self.nodes[self.master_id] = LeaderNode(
            leader_id=self.master_id,
            team_id=self.hq_id,
            parent_team_id=None,
            parent_leader_id=None,
            children=dept_leaders,
            child_team_id=self.hq_id,
        )
        self.pending[self.master_id] = {}
        for dept in plan["departments"]:
            dept_id = team_ids[f"dept:{dept['index']}"]
            group_leaders = [plan["groups"][gi]["leaderId"] for gi in dept["groupIndexes"]]
            self.nodes[dept["leaderId"]] = LeaderNode(
                leader_id=dept["leaderId"],
                team_id=dept_id,
                parent_team_id=self.hq_id,
                parent_leader_id=self.master_id,
                children=group_leaders,
                child_team_id=dept_id,
            )
            self.pending[dept["leaderId"]] = {}
        for group in plan["groups"]:
            group_id = team_ids[f"group:{group['index']}"]
            dept_id = team_ids[f"dept:{group['deptIndex']}"]
            dept = plan["departments"][group["deptIndex"]]
            seats = [
                seat_agent_id(plan["runId"], group["seatStart"] + off)
                for off in range(group["seatCount"])
            ]
            self.nodes[group["leaderId"]] = LeaderNode(
                leader_id=group["leaderId"],
                team_id=group_id,
                parent_team_id=dept_id,
                parent_leader_id=dept["leaderId"],
                children=seats,
                child_team_id=group_id,
            )
            self.pending[group["leaderId"]] = {}
            self.seat_teams[group_id] = set(seats)
            for seat in seats:
                self.seat_nodes[seat] = (group_id, group["leaderId"])

    async def _list_unread(self, team_id: str, member_id: str) -> list[dict[str, Any]]:
        entries: list[dict[str, Any]] = []
        cursor: str | None = None
        while True:
            payload: dict[str, Any] = {
                "action": "list_inbox",
                "teamId": team_id,
                "toMemberKind": "agent",
                "toMemberId": member_id,
                "limit": 200,
            }
            if cursor:
                payload["cursor"] = cursor
            result = await self.api.ops(self.client, payload)
            for entry in result.get("entries") or []:
                if not entry.get("read"):
                    entries.append(entry)
            cursor = result.get("nextCursor")
            if not cursor:
                return entries

    async def _list_unread_team(self, team_id: str) -> list[dict[str, Any]]:
        """整团队读未读流水：小组 60 席共用一次分页读，避免 6 万席位逐人轮询。"""
        entries: list[dict[str, Any]] = []
        cursor: str | None = None
        while True:
            payload: dict[str, Any] = {
                "action": "list_inbox",
                "teamId": team_id,
                "limit": 200,
            }
            if cursor:
                payload["cursor"] = cursor
            result = await self.api.ops(self.client, payload)
            for entry in result.get("entries") or []:
                if not entry.get("read"):
                    entries.append(entry)
            cursor = result.get("nextCursor")
            if not cursor:
                return entries

    async def _mark_read(self, team_id: str, entry_id: str) -> None:
        try:
            await self.api.ops(
                self.client,
                {"action": "mark_inbox_read", "teamId": team_id, "entryId": entry_id},
            )
        except RuntimeError:
            # 标记已读失败不影响业务消息已送达；下一轮会按 read=false 重读，靠 pending 去重。
            pass

    async def _send(
        self,
        team_id: str,
        sender_id: str,
        to_id: str,
        text: str,
        idempotency_key: str,
    ) -> None:
        await self.api.ops(
            self.client,
            {
                "action": "send_message",
                "teamId": team_id,
                "fromMemberKind": "agent",
                "fromMemberId": sender_id,
                "toMemberKind": "agent",
                "toMemberId": to_id,
                "text": text,
                "idempotencyKey": idempotency_key,
            },
        )

    async def _dispatch(self, node: LeaderNode, entry: dict[str, Any], task_id: str, body: str) -> None:
        pending = PendingTask(
            task_id=task_id,
            parent_entry_id=str(entry.get("id") or ""),
            body=body,
            children=list(node.children),
        )
        self.pending[node.leader_id][task_id] = pending
        outgoing = [
            (
                child,
                task_text(task_id, body),
                f"lr:{task_id}:{node.leader_id}:{child}:task",
            )
            for child in node.children
        ]
        if len(outgoing) >= self.batch_dispatch_min:
            # 大批量派发走既有批量投递入口：60 个席位一次请求，避免 6 万席位时
            # 每个小组 60 次串行 HTTP 把派发腿拖成瓶颈。
            await self.api.ops(
                self.client,
                {
                    "action": "send_message_batch",
                    "teamId": node.child_team_id,
                    "fromMemberKind": "agent",
                    "fromMemberId": node.leader_id,
                    "items": [
                        {
                            "toMemberKind": "agent",
                            "toMemberId": child,
                            "text": text,
                            "idempotencyKey": key,
                        }
                        for child, text, key in outgoing
                    ],
                },
            )
            return
        for child, text, key in outgoing:
            await self._send(node.child_team_id, node.leader_id, child, text, key)

    async def _complete(self, node: LeaderNode, pending: PendingTask) -> None:
        if pending.reported:
            return
        pending.reported = True
        self.aggregations += 1
        done = len(pending.replies)
        total = len(pending.children)
        summary = summarize_reports(pending.replies)
        if node.parent_leader_id and node.parent_team_id:
            await self._send(
                node.parent_team_id,
                node.leader_id,
                node.parent_leader_id,
                report_text(pending.task_id, node.leader_id, done, total, summary),
                f"lr:{pending.task_id}:{node.leader_id}:report",
            )
            return
        # 根节点（总管）：写给人类交办人
        text = final_text(pending.task_id, done, total, summary)
        result = await self.api.ops(
            self.client,
            {
                "action": "send_message",
                "teamId": self.hq_id,
                "fromMemberKind": "agent",
                "fromMemberId": self.master_id,
                "toMemberKind": "human",
                "toMemberId": self.api.user_id,
                "text": text,
                "idempotencyKey": f"lr:{pending.task_id}:master:final",
            },
        )
        self.final[pending.task_id] = str((result.get("entry") or {}).get("id") or "") or text
        # 也保留完整正文，方便调用方读
        self.final[f"{pending.task_id}:text"] = text

    async def _process_leader(self, node: LeaderNode) -> None:
        # 领导同时是自己团队与上级团队的成员：上级派来的任务落在上级团队收件箱，
        # 下级回报落在自己团队收件箱，两边都要消费。
        team_ids = [node.team_id]
        if node.parent_team_id:
            team_ids.append(node.parent_team_id)
        for team_id in team_ids:
            entries = await self._list_unread(team_id, node.leader_id)
            for entry in entries:
                if entry.get("id") in self.read_seen:
                    continue
                self.read_seen.add(str(entry.get("id") or ""))
                text = str(entry.get("text") or "")
                task_id = parse_task_id(text)
                if task_id and text.startswith(TASK_PREFIX):
                    body = text[len(f"{TASK_PREFIX}{task_id}】") :]
                    if task_id not in self.pending[node.leader_id]:
                        await self._dispatch(node, entry, task_id, body)
                    await self._mark_read(team_id, str(entry.get("id")))
                    continue
                if task_id and text.startswith(REPORT_PREFIX):
                    pending = self.pending[node.leader_id].get(task_id)
                    sender = str(entry.get("fromMemberId") or "")
                    if pending is not None and sender in pending.children:
                        pending.replies[sender] = text
                        self.replies_routed += 1
                        await self._mark_read(team_id, str(entry.get("id")))
                        if len(pending.replies) >= len(pending.children):
                            await self._complete(node, pending)
                    continue

    async def _process_seat_team(self, team_id: str, seat_ids: set[str]) -> None:
        """一次团队流水读取出该组所有席位任务，再逐席回报。

        真实内部 ops 的 list_inbox 省略 toMemberId 时返回全团队流水；60 个席位
        原先每轮 60 次分页读，现在整组 1 次，6 万席位压测的轮询请求量下降约 60 倍。
        """
        entries = await self._list_unread_team(team_id)
        for entry in entries:
            if entry.get("toMemberKind") != "agent":
                continue
            seat_id = str(entry.get("toMemberId") or "")
            if seat_id not in seat_ids:
                continue
            entry_id = str(entry.get("id") or "")
            if entry_id in self.read_seen:
                continue
            text = str(entry.get("text") or "")
            task_id = parse_task_id(text)
            if not (task_id and text.startswith(TASK_PREFIX)):
                continue
            leader_id = self.seat_nodes[seat_id][1]
            self.read_seen.add(entry_id)
            body = text[len(f"{TASK_PREFIX}{task_id}】") :]
            reply = f"已完成：{body[:80]}"
            await self._send(
                team_id,
                seat_id,
                leader_id,
                report_text(task_id, seat_id, 1, 1, reply),
                f"lr:{task_id}:{seat_id}:report",
            )
            self.seat_completed.add(seat_id)
            self.seat_tasks += 1
            await self._mark_read(team_id, entry_id)

    async def _run_limited(self, factories: list[Any]) -> None:
        if self.concurrency <= 1 or len(factories) <= 1:
            for factory in factories:
                await factory()
            return
        semaphore = asyncio.Semaphore(self.concurrency)

        async def run_one(factory: Any) -> None:
            async with semaphore:
                await factory()

        await asyncio.gather(*(run_one(factory) for factory in factories))

    async def tick(self) -> None:
        # 先处理领导（派发会立刻写入下级收件箱），再处理席位（立刻回报），最后再处理领导收回报。
        leaders = list(self.nodes.values())
        await self._run_limited(
            [lambda node=node: self._process_leader(node) for node in leaders]
        )
        await self._run_limited(
            [
                lambda team_id=team_id, seat_ids=seat_ids: self._process_seat_team(
                    team_id, seat_ids
                )
                for team_id, seat_ids in self.seat_teams.items()
            ]
        )
        await self._run_limited(
            [lambda node=node: self._process_leader(node) for node in leaders]
        )

    async def wait_final(self, task_id: str, timeout: float = 30.0) -> dict[str, Any]:
        deadline = time.monotonic() + timeout
        while time.monotonic() < deadline:
            await self.tick()
            if task_id in self.final:
                break
            await asyncio.sleep(0.05)
        return {
            "ok": task_id in self.final,
            "taskId": task_id,
            "finalText": self.final.get(f"{task_id}:text", ""),
            "finalEntryId": self.final.get(task_id, ""),
            "leaderNodes": len(self.nodes),
            "seatNodes": len(self.seat_nodes),
        }


async def start_root_task(
    api: LeadershipApi,
    client: httpx.AsyncClient,
    hq_team_id: str,
    master_id: str,
    task_id: str,
    body: str,
) -> dict[str, Any]:
    """人类交办人把任务投到总管收件箱（真实内部 ops send_message）。"""
    return await api.ops(
        client,
        {
            "action": "send_message",
            "teamId": hq_team_id,
            "toMemberKind": "agent",
            "toMemberId": master_id,
            "text": task_text(task_id, body),
            "idempotencyKey": f"lr:{task_id}:human:init",
        },
    )


def run_summary(result: dict[str, Any]) -> str:
    return json.dumps(result, ensure_ascii=False)
