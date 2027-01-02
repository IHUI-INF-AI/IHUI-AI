# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE).

"""Agent Team 领导层验证（AT6-P4-01 预研）：每部门 / 每组都有领导 agent。

结构（每个团队都保留创建者人类 owner 为 lead，再增设 1 个 agent 领导）：

- 总部团队：总管领导 agent（lead）+ 60 个部门领导 agent（成员，部门间协作议事厅）；
- 部门团队：部门领导 agent（lead）+ 本部门各组领导 agent（成员）；
- 小组团队：小组领导 agent（lead）+ 本组席位 agent（成员）。

汇报链：席位 → 小组领导（小组团队）→ 部门领导（部门团队）→ 总管领导（总部团队）。
跨部门协作：部门领导都在总部团队，可在总部团队内直接互发消息 / 研讨。
统一调度：总管在总部团队下发任务给部门领导；部门领导在部门团队沿子树广播到小组与席位。

脚本只走真实内部 ops（与总管 `agent_teams` 工具同一条 API 路径），不直连写库。
默认用小规模（2 部门 × 2 小组 × 2 席位 = 8 席）做端到端验证，也可按 6 万口径建全量。
"""

from __future__ import annotations

import argparse
import asyncio
import json
import sys
import time
import uuid
from pathlib import Path
from typing import Any

import httpx

from app.core.internal_ticket import require_internal_service_headers
from app.scripts.loadtest_agent_team import plan_federated_layout

TEAM_SCOPE = "agent-teams"
TEAM_OPS_PATH = "/api/internal/agent-teams/ops"


def _team_names(run_id: str) -> dict[str, str]:
    return {
        "hq": f"leadtree-{run_id}-hq",
        "dept": f"leadtree-{run_id}-dept-{{i:02d}}",
        "group": f"leadtree-{run_id}-group-{{gi:04d}}",
        "seat_prefix": f"leadtree-{run_id}-seat-",
    }


def plan_leadership_hierarchy(layout: dict[str, Any], run_id: str) -> dict[str, Any]:
    """按团队树布局规划每级领导 agent（纯函数，不碰网络）。

    返回 ``departments[].groupIndexes`` 指到 ``groups[]`` 下标；每个 group 带
    ``seatStart/seatCount``，席位 id 由 ``seat_agent_id(run_id, seat_index)`` 生成。
    """
    dept_count = int(layout.get("deptCount") or 0)
    groups = layout.get("groups") or []
    names = _team_names(run_id)
    master_id = f"leadtree-{run_id}-master"
    departments: list[dict[str, Any]] = []
    for i in range(dept_count):
        departments.append(
            {
                "index": i,
                "name": names["dept"].format(i=i),
                "leaderId": f"leadtree-{run_id}-dept-lead-{i:02d}",
                "groupIndexes": [],
            }
        )
    planned_groups: list[dict[str, Any]] = []
    for gi, spec in enumerate(groups):
        dept_index = int(spec["deptIndex"])
        group = {
            "index": int(spec["index"]),
            "deptIndex": dept_index,
            "name": names["group"].format(gi=int(spec["index"])),
            "leaderId": f"leadtree-{run_id}-group-lead-{int(spec['index']):04d}",
            "seatStart": int(spec["seatStart"]),
            "seatCount": int(spec["seatCount"]),
        }
        planned_groups.append(group)
        if 0 <= dept_index < len(departments):
            departments[dept_index]["groupIndexes"].append(gi)
    return {
        "runId": run_id,
        "seatCount": int(layout.get("seatCount") or 0),
        "deptCount": dept_count,
        "groupCount": len(planned_groups),
        "leaderCount": 1 + dept_count + len(planned_groups),
        "masterId": master_id,
        "hq": {"name": names["hq"], "leaderId": master_id},
        "departments": departments,
        "groups": planned_groups,
    }


def seat_agent_id(run_id: str, seat_index: int) -> str:
    return f"leadtree-{run_id}-seat-{seat_index:05d}"


def _membership_plan(
    plan: dict[str, Any], team_ids: dict[str, str]
) -> list[tuple[str, str, str]]:
    """返回 (teamId, agentId, role) 列表：为总部/部门/小组各建领导与成员关系。"""
    out: list[tuple[str, str, str]] = []
    hq_id = team_ids["hq"]
    out.append((hq_id, plan["masterId"], "lead"))
    for dept in plan["departments"]:
        dept_id = team_ids[f"dept:{dept['index']}"]
        out.append((dept_id, dept["leaderId"], "lead"))
        out.append((hq_id, dept["leaderId"], "member"))
    for group in plan["groups"]:
        group_id = team_ids[f"group:{group['index']}"]
        dept_id = team_ids[f"dept:{group['deptIndex']}"]
        out.append((group_id, group["leaderId"], "lead"))
        out.append((dept_id, group["leaderId"], "member"))
        for offset in range(group["seatCount"]):
            out.append(
                (
                    group_id,
                    seat_agent_id(plan["runId"], group["seatStart"] + offset),
                    "member",
                )
            )
    return out


class LeadershipApi:
    """薄封装：每个请求现签一次性内部票，统一处理 HTTP 与信封错误。"""

    def __init__(self, api_url: str, user_id: str, *, transport: httpx.AsyncBaseTransport | None = None):
        self.api_url = api_url.rstrip("/")
        self.user_id = user_id
        self._transport = transport
        self.request_count = 0

    async def ops(self, client: httpx.AsyncClient, payload: dict[str, Any]) -> dict[str, Any]:
        headers = require_internal_service_headers(self.user_id, TEAM_SCOPE)
        headers["content-type"] = "application/json"
        self.request_count += 1
        response = await client.post(
            self.api_url + TEAM_OPS_PATH, headers=headers, json=payload, timeout=30.0
        )
        body: Any
        try:
            body = response.json()
        except ValueError as error:
            raise RuntimeError(
                f"HTTP {response.status_code} 响应不是 JSON: {response.text[:200]}"
            ) from error
        if response.status_code != 200 or not isinstance(body, dict) or body.get("code") != 0:
            raise RuntimeError(
                f"{payload.get('action')} 失败 http={response.status_code}: "
                f"{json.dumps(body, ensure_ascii=False)[:500]}"
            )
        data = body.get("data") or {}
        result = data.get("result")
        return result if isinstance(result, dict) else {}


async def bootstrap_hierarchy(
    api: LeadershipApi,
    client: httpx.AsyncClient,
    plan: dict[str, Any],
    *,
    concurrency: int = 16,
) -> dict[str, str]:
    """建 1 总部 → 部门 → 小组团队并挂领导 agent 与席位，返回 team_id 映射。

    同一层级的建队/拉人走有界并发（默认 16），六万席位全量树不必 6 万次串行 HTTP。
    """
    team_ids: dict[str, str] = {}
    sem = asyncio.Semaphore(max(1, int(concurrency)))

    async def create(key: str, name: str, parent_team_id: str | None) -> None:
        async with sem:
            payload: dict[str, Any] = {"action": "create", "name": name}
            if parent_team_id:
                payload["parentTeamId"] = parent_team_id
            result = await api.ops(client, payload)
            team_ids[key] = str(result["team"]["id"])

    async def add_one(team_id: str, agent_id: str, role: str) -> None:
        async with sem:
            await api.ops(
                client,
                {
                    "action": "add_member",
                    "teamId": team_id,
                    "memberKind": "agent",
                    "memberId": agent_id,
                    "role": role,
                },
            )

    await create("hq", plan["hq"]["name"], None)
    await asyncio.gather(
        *(
            create(f"dept:{dept['index']}", dept["name"], team_ids["hq"])
            for dept in plan["departments"]
        )
    )
    await asyncio.gather(
        *(
            create(
                f"group:{group['index']}",
                group["name"],
                team_ids[f"dept:{group['deptIndex']}"],
            )
            for group in plan["groups"]
        )
    )
    await asyncio.gather(
        *(
            add_one(team_id, agent_id, role)
            for team_id, agent_id, role in _membership_plan(plan, team_ids)
        )
    )
    return team_ids


async def _inbox_has(
    api: LeadershipApi,
    client: httpx.AsyncClient,
    team_id: str,
    to_member_id: str,
    needle: str,
    *,
    timeout: float = 5.0,
) -> bool:
    deadline = time.monotonic() + timeout
    while True:
        result = await api.ops(
            client,
            {
                "action": "list_inbox",
                "teamId": team_id,
                "toMemberKind": "agent",
                "toMemberId": to_member_id,
                "limit": 200,
            },
        )
        entries = result.get("entries") or []
        if any(needle in json.dumps(entry, ensure_ascii=False) for entry in entries):
            return True
        if time.monotonic() >= deadline:
            return False
        await asyncio.sleep(0.2)


async def _list_team_agents(
    api: LeadershipApi, client: httpx.AsyncClient, team_id: str
) -> list[dict[str, Any]]:
    """实读一个团队的全部成员（翻完游标页），只返回 agent。"""
    agents: list[dict[str, Any]] = []
    cursor: str | None = None
    while True:
        payload: dict[str, Any] = {"action": "get", "teamId": team_id, "limit": 200}
        if cursor:
            payload["cursor"] = cursor
        result = await api.ops(client, payload)
        for member in result.get("members") or []:
            if member.get("memberKind") == "agent":
                agents.append(member)
        cursor = result.get("membersNextCursor")
        if not cursor:
            return agents


async def run_verification(
    api: LeadershipApi,
    client: httpx.AsyncClient,
    plan: dict[str, Any],
    team_ids: dict[str, str],
) -> dict[str, Any]:
    """验证领导层结构、逐级汇报、跨部门互通、统一调度与树下发。"""
    checks: dict[str, bool] = {}
    evidence: dict[str, Any] = {}
    run_id = plan["runId"]
    hq_id = team_ids["hq"]
    dept0 = plan["departments"][0]
    dept0_id = team_ids[f"dept:{dept0['index']}"]
    group0_index = dept0["groupIndexes"][0]
    group0 = plan["groups"][group0_index]
    group0_id = team_ids[f"group:{group0['index']}"]
    seat0 = seat_agent_id(run_id, group0["seatStart"])
    master = plan["masterId"]

    # 1) 结构：每个团队恰好一个 agent 领导（role=lead），成员挂接正确
    hq_agents = await _list_team_agents(api, client, hq_id)
    dept0_agents = await _list_team_agents(api, client, dept0_id)
    group0_agents = await _list_team_agents(api, client, group0_id)
    lead_ids = lambda members: sorted(  # noqa: E731
        str(m["memberId"]) for m in members if m.get("role") == "lead"
    )
    checks["hq_has_master_lead"] = lead_ids(hq_agents) == [master]
    checks["hq_has_all_dept_leaders"] = all(
        any(m["memberId"] == d["leaderId"] and m.get("role") == "member" for m in hq_agents)
        for d in plan["departments"]
    )
    checks["dept_has_own_lead"] = lead_ids(dept0_agents) == [dept0["leaderId"]]
    checks["dept_has_group_leaders"] = all(
        any(
            m["memberId"] == plan["groups"][gi]["leaderId"] and m.get("role") == "member"
            for m in dept0_agents
        )
        for gi in dept0["groupIndexes"]
    )
    checks["group_has_own_lead"] = lead_ids(group0_agents) == [group0["leaderId"]]
    checks["group_has_all_seats"] = all(
        any(m["memberId"] == seat_agent_id(run_id, group0["seatStart"] + off) for m in group0_agents)
        for off in range(group0["seatCount"])
    )
    evidence["hq_agents"] = len(hq_agents)
    evidence["dept0_agents"] = len(dept0_agents)
    evidence["group0_agents"] = len(group0_agents)

    # 2) 逐级汇报：席位 → 小组领导 → 部门领导 → 总管领导
    await api.ops(
        client,
        {
            "action": "send_message",
            "teamId": group0_id,
            "fromMemberKind": "agent",
            "fromMemberId": seat0,
            "toMemberKind": "agent",
            "toMemberId": group0["leaderId"],
            "text": f"seat-report:{run_id}",
            "idempotencyKey": f"lead:{run_id}:seat2group",
        },
    )
    checks["seat_reports_to_group_lead"] = await _inbox_has(
        api, client, group0_id, group0["leaderId"], f"seat-report:{run_id}"
    )
    await api.ops(
        client,
        {
            "action": "send_message",
            "teamId": dept0_id,
            "fromMemberKind": "agent",
            "fromMemberId": group0["leaderId"],
            "toMemberKind": "agent",
            "toMemberId": dept0["leaderId"],
            "text": f"group-report:{run_id}",
            "idempotencyKey": f"lead:{run_id}:group2dept",
        },
    )
    checks["group_lead_reports_to_dept_lead"] = await _inbox_has(
        api, client, dept0_id, dept0["leaderId"], f"group-report:{run_id}"
    )
    await api.ops(
        client,
        {
            "action": "send_message",
            "teamId": hq_id,
            "fromMemberKind": "agent",
            "fromMemberId": dept0["leaderId"],
            "toMemberKind": "agent",
            "toMemberId": master,
            "text": f"dept-report:{run_id}",
            "idempotencyKey": f"lead:{run_id}:dept2master",
        },
    )
    checks["dept_lead_reports_to_master"] = await _inbox_has(
        api, client, hq_id, master, f"dept-report:{run_id}"
    )

    # 3) 跨部门互通：部门领导 A ↔ 部门领导 B（同在总部团队）
    if len(plan["departments"]) >= 2:
        dept1 = plan["departments"][1]
        await api.ops(
            client,
            {
                "action": "send_message",
                "teamId": hq_id,
                "fromMemberKind": "agent",
                "fromMemberId": dept0["leaderId"],
                "toMemberKind": "agent",
                "toMemberId": dept1["leaderId"],
                "text": f"cross-dept:{run_id}",
                "idempotencyKey": f"lead:{run_id}:dept2dept",
            },
        )
        checks["dept_leaders_cross_talk"] = await _inbox_has(
            api, client, hq_id, dept1["leaderId"], f"cross-dept:{run_id}"
        )

    # 4) 统一调度：总管在总部团队下发 → 部门领导沿本部门子树广播 → 小组领导/席位收到
    await api.ops(
        client,
        {
            "action": "send_message",
            "teamId": hq_id,
            "fromMemberKind": "agent",
            "fromMemberId": master,
            "toMemberKind": "agent",
            "toMemberId": dept0["leaderId"],
            "text": f"task-dept:{run_id}",
            "idempotencyKey": f"lead:{run_id}:master2dept",
        },
    )
    checks["master_dispatches_to_dept_lead"] = await _inbox_has(
        api, client, hq_id, dept0["leaderId"], f"task-dept:{run_id}"
    )
    broadcast = await api.ops(
        client,
        {
            "action": "broadcast_tree",
            "teamId": dept0_id,
            "fromMemberKind": "agent",
            "fromMemberId": dept0["leaderId"],
            "text": f"task-group:{run_id}",
            "idempotencyKey": f"lead:{run_id}:dept-broadcast",
        },
    )
    evidence["dept_broadcast"] = broadcast
    checks["dept_lead_broadcasts_subtree"] = int(broadcast.get("inserted") or 0) > 0
    checks["group_lead_receives_dept_task"] = await _inbox_has(
        api, client, dept0_id, group0["leaderId"], f"task-group:{run_id}"
    )
    checks["seat_receives_dept_task"] = await _inbox_has(
        api, client, group0_id, seat0, f"task-group:{run_id}"
    )

    # 5) 总管全树广播（覆盖所有部门/小组/席位，发送者为总管领导本人）
    master_broadcast = await api.ops(
        client,
        {
            "action": "broadcast_tree",
            "teamId": hq_id,
            "fromMemberKind": "agent",
            "fromMemberId": master,
            "text": f"all-hands:{run_id}",
            "idempotencyKey": f"lead:{run_id}:master-broadcast",
        },
    )
    evidence["master_broadcast"] = master_broadcast
    expected_agent_recipients = plan["leaderCount"] - 1 + plan["seatCount"]
    checks["master_broadcast_covers_all_agents"] = (
        int(master_broadcast.get("inserted") or 0) >= expected_agent_recipients
    )
    checks["dept_lead_receives_master_broadcast"] = await _inbox_has(
        api, client, hq_id, dept0["leaderId"], f"all-hands:{run_id}"
    )
    checks["seat_receives_master_broadcast"] = await _inbox_has(
        api, client, group0_id, seat0, f"all-hands:{run_id}"
    )

    return {
        "ok": all(checks.values()),
        "checks": checks,
        "passed": sum(1 for v in checks.values() if v),
        "total": len(checks),
        "evidence": evidence,
    }


async def dissolve_all(api: LeadershipApi, client: httpx.AsyncClient, team_ids: dict[str, str]) -> bool:
    all_ok = True
    for key in list(team_ids):
        try:
            await api.ops(
                client,
                {"action": "dissolve", "teamId": team_ids[key], "confirm": True},
            )
        except RuntimeError:
            all_ok = False
    return all_ok


async def main_async(args: argparse.Namespace) -> dict[str, Any]:
    layout = plan_federated_layout(args.seats, dept_count=args.depts, group_size=args.group_size)
    run_id = args.run_id or uuid.uuid4().hex[:8]
    plan = plan_leadership_hierarchy(layout, run_id)
    api = LeadershipApi(args.api_url, args.user_id)
    async with httpx.AsyncClient() as client:
        started = time.monotonic()
        team_ids = await bootstrap_hierarchy(api, client, plan)
        bootstrapped_s = round(time.monotonic() - started, 2)
        try:
            result = await run_verification(api, client, plan, team_ids)
        finally:
            if args.dissolve:
                dissolved = await dissolve_all(api, client, team_ids)
            else:
                dissolved = None
        result["runId"] = run_id
        result["bootstrapSeconds"] = bootstrapped_s
        result["requests"] = api.request_count
        result["dissolved"] = dissolved
        result["plan"] = {
            "seats": plan["seatCount"],
            "departments": plan["deptCount"],
            "groups": plan["groupCount"],
            "leaders": plan["leaderCount"],
            "masterId": plan["masterId"],
        }
        return result


def build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--api-url", default="http://127.0.0.1:8899")
    parser.add_argument("--user-id", required=True)
    parser.add_argument("--seats", type=int, default=8)
    parser.add_argument("--depts", type=int, default=2)
    parser.add_argument("--group-size", type=int, default=2)
    parser.add_argument("--run-id", default="")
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
    sys.exit(main())
