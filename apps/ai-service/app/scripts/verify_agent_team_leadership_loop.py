# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE).

"""AT6-P4-01：验证领导层自动执行闭环（真实 API / 真实收件箱）。

跑法（小规模）::

    python -m app.scripts.verify_agent_team_leadership_loop \\
      --api-url http://127.0.0.1:8899 --user-id <admin-uuid> \\
      --seats 8 --depts 2 --group-size 2 --run-id loop1

验收项：总管收件箱消费 → 派部门 → 部门派小组 → 小组派席位 → 席位回报 →
小组汇总 → 部门汇总 → 总管最终汇总回人类交办人；全过程无未消费的智能体收件箱，
所有领导节点各汇总一次、所有席位各回报一次。
"""

from __future__ import annotations

import argparse
import asyncio
import json
import time
import uuid
from pathlib import Path
from typing import Any

import httpx

from app.scripts.agent_team_leader_runtime import (
    FINAL_PREFIX,
    LeadershipLoop,
    start_root_task,
)
from app.scripts.loadtest_agent_team import plan_federated_layout
from app.scripts.verify_agent_team_leadership import (
    LeadershipApi,
    _list_team_agents,
    bootstrap_hierarchy,
    dissolve_all,
    plan_leadership_hierarchy,
)


async def _unread_agents_by_team(
    api: LeadershipApi, client: httpx.AsyncClient, team_id: str
) -> dict[str, int]:
    """按团队整表翻页统计各智能体未读数：6 万席位不用逐个 6 万次 list_inbox。"""
    counts: dict[str, int] = {}
    cursor: str | None = None
    while True:
        payload: dict[str, Any] = {
            "action": "list_inbox",
            "teamId": team_id,
            "limit": 200,
        }
        if cursor:
            payload["cursor"] = cursor
        result = await api.ops(client, payload)
        for entry in result.get("entries") or []:
            if entry.get("read") or entry.get("toMemberKind") != "agent":
                continue
            member_id = str(entry.get("toMemberId") or "")
            counts[member_id] = counts.get(member_id, 0) + 1
        cursor = result.get("nextCursor")
        if not cursor:
            return counts


async def _find_final_entry(
    api: LeadershipApi,
    client: httpx.AsyncClient,
    hq_team_id: str,
    user_id: str,
    task_id: str,
) -> dict[str, Any] | None:
    cursor: str | None = None
    needle = f"{FINAL_PREFIX}{task_id}】"
    while True:
        payload: dict[str, Any] = {
            "action": "list_inbox",
            "teamId": hq_team_id,
            "toMemberKind": "human",
            "toMemberId": user_id,
            "limit": 200,
        }
        if cursor:
            payload["cursor"] = cursor
        result = await api.ops(client, payload)
        for entry in result.get("entries") or []:
            if needle in str(entry.get("text") or ""):
                return entry
        cursor = result.get("nextCursor")
        if not cursor:
            return None


async def main_async(args: argparse.Namespace) -> dict[str, Any]:
    layout = plan_federated_layout(args.seats, dept_count=args.depts, group_size=args.group_size)
    run_id = args.run_id or uuid.uuid4().hex[:8]
    plan = plan_leadership_hierarchy(layout, run_id)
    task_id = f"task-{run_id}"
    api = LeadershipApi(args.api_url, args.user_id)
    async with httpx.AsyncClient() as client:
        started = time.monotonic()
        started = time.monotonic()
        team_ids = await bootstrap_hierarchy(
            api, client, plan, concurrency=args.bootstrap_concurrency
        )
        bootstrapped_s = round(time.monotonic() - started, 2)
        loop = LeadershipLoop(api, client, plan, team_ids, concurrency=args.concurrency)
        checks: dict[str, bool] = {}
        evidence: dict[str, Any] = {}
        try:
            await start_root_task(
                api,
                client,
                team_ids["hq"],
                plan["masterId"],
                task_id,
                f"请全树完成自动闭环演练（{run_id}）",
            )
            wait_started = time.monotonic()
            final = await loop.wait_final(task_id, timeout=args.timeout)
            loop_s = round(time.monotonic() - wait_started, 2)

            # 1) 总管已把最终汇总写进人类交办人收件箱
            final_entry = await _find_final_entry(
                api, client, team_ids["hq"], args.user_id, task_id
            )
            checks["final_received"] = bool(final.get("ok")) and final_entry is not None
            checks["final_from_master"] = bool(
                final_entry and final_entry.get("fromMemberId") == plan["masterId"]
            )
            checks["final_covers_all_departments"] = bool(
                final_entry
                and all(
                    dept["leaderId"] in str(final_entry.get("text") or "")
                    for dept in plan["departments"]
                )
            )

            # 2) 每个领导节点都完成了汇总（总管 1 + 部门 + 小组）
            all_leaders_ok = True
            leader_counts: dict[str, Any] = {}
            for leader_id, tasks in loop.pending.items():
                task = tasks.get(task_id)
                ok = bool(
                    task
                    and task.reported
                    and len(task.replies) == len(task.children)
                    and len(task.children) > 0
                )
                leader_counts[leader_id] = {
                    "reported": bool(task and task.reported),
                    "replies": len(task.replies) if task else 0,
                    "children": len(task.children) if task else 0,
                }
                all_leaders_ok = all_leaders_ok and ok
            checks["all_leaders_aggregated"] = all_leaders_ok
            checks["all_seats_completed"] = (
                len(loop.seat_completed) == plan["seatCount"]
                and loop.seat_tasks == plan["seatCount"]
            )
            checks["reply_routes_complete"] = loop.replies_routed == (
                plan["deptCount"] + plan["groupCount"] + plan["seatCount"]
            )
            checks["aggregation_count_exact"] = loop.aggregations == (
                1 + plan["deptCount"] + plan["groupCount"]
            )

            # 3) 所有智能体收件箱都被真实消费并标记已读（无积压）
            unread_raw: dict[str, int] = {}
            for team_id in team_ids.values():
                counts = await _unread_agents_by_team(api, client, team_id)
                for member_id, count in counts.items():
                    unread_raw[member_id] = unread_raw.get(member_id, 0) + count
            unread = {
                member_id: unread_raw.get(member_id, 0)
                for member_id in [*loop.nodes, *loop.seat_nodes]
            }
            checks["agent_inboxes_consumed"] = all(v == 0 for v in unread.values())
            evidence["unread_total"] = sum(unread.values())

            # 4) 树结构真实可读：总部/部门/小组都挂到对应成员
            hq_agents = await _list_team_agents(api, client, team_ids["hq"])
            checks["hq_roster_ok"] = all(
                any(m["memberId"] == d["leaderId"] for m in hq_agents)
                for d in plan["departments"]
            )

            evidence.update(
                {
                    "runId": run_id,
                    "taskId": task_id,
                    "seatCount": plan["seatCount"],
                    "deptCount": plan["deptCount"],
                    "groupCount": plan["groupCount"],
                    "leaderCount": plan["leaderCount"],
                    "bootstrapSeconds": bootstrapped_s,
                    "loopSeconds": loop_s,
                    "finalEntry": {
                        "id": final_entry.get("id") if final_entry else None,
                        "fromMemberId": final_entry.get("fromMemberId") if final_entry else None,
                        "text": str(final_entry.get("text") or "")[:600] if final_entry else "",
                    },
                    "leaderAggregations": leader_counts,
                    "seatCompleted": len(loop.seat_completed),
                    "repliesRouted": loop.replies_routed,
                    "aggregations": loop.aggregations,
                }
            )
            result = {
                "ok": all(checks.values()),
                "checks": checks,
                "passed": sum(1 for value in checks.values() if value),
                "total": len(checks),
                "evidence": evidence,
            }
        finally:
            if args.dissolve:
                dissolved = await dissolve_all(api, client, team_ids)
            else:
                dissolved = None
        result["requests"] = api.request_count
        result["dissolved"] = dissolved
        return result


def build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--api-url", default="http://127.0.0.1:8899")
    parser.add_argument("--user-id", required=True)
    parser.add_argument("--seats", type=int, default=8)
    parser.add_argument("--depts", type=int, default=2)
    parser.add_argument("--group-size", type=int, default=2)
    parser.add_argument("--run-id", default="")
    parser.add_argument("--timeout", type=float, default=60.0)
    parser.add_argument("--concurrency", type=int, default=16)
    parser.add_argument("--bootstrap-concurrency", type=int, default=32)
    parser.add_argument("--dissolve", action="store_true", default=True)
    parser.add_argument("--keep", dest="dissolve", action="store_false")
    parser.add_argument("--json-out", default="")
    return parser


def main(argv: list[str] | None = None) -> int:
    args = build_parser().parse_args(argv)
    result = asyncio.run(main_async(args))
    text = json.dumps(result, ensure_ascii=False, indent=2)
    if args.json_out:
        Path(args.json_out).write_text(text + "\n", encoding="utf-8")
    print(text)
    return 0 if result.get("ok") else 1


if __name__ == "__main__":
    raise SystemExit(main())
