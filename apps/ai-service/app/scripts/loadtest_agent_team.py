# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

"""6 万席位专项 AT6-P0-02：Agent Team 席位压测脚手架（模拟席位四件套）。

四件套（全部打真实接口，不绕服务层写库）:
1. 心跳 — ``POST {api}/api/internal/agent-instances/ops`` action=heartbeat（单批 ≤1000 条），
   末尾再打一次 stats 读服务端在线读数；
2. 点对点 — ``POST {api}/api/internal/agent-teams/ops`` action=send_message，按设定速率给席位发消息；
3. 广播 — 同上，给全部席位各发一条；
4. 认领 — ``POST {orch}/api/orchestration/teams/{team_id}/tasks[/claim-next|/{id}/claim]``，
   先建 N 条任务，再由 N 个席位并发 claim-next，最后抢同一条任务验证「一个赢家」。

口径（逐条对齐 docs/agent-team-60000-roadmap.md §4）:
- 吞吐 = 成功 2xx 并信封 code==0 的「条数」÷ 套件墙钟秒数（心跳按席位数、消息按条数）；
- 延迟 = 客户端发起请求到读完响应的端到端毫秒，报 p50/p95/p99/max；
- 丢失 = 服务端 list_inbox 实读到的消息条数 与 客户端 2xx 条数 对账（零丢失才为 0）；
- 内存 = psutil 采样本进程（客户端）与可选 --watch-pid（服务端进程）的常驻内存峰值。

注意：内部票一次性使用（jti 重放保护），本脚手架每个请求现签一张新票；发送者限流
（团队+发送者 3000 条/分钟）与收件人未读上限（100 条）是真实门禁，超出会如实计为 429。

用法（在 ``apps/ai-service`` 目录下）::

    .venv\\Scripts\\python.exe -m app.scripts.loadtest_agent_team ^
        --api-url http://127.0.0.1:8899 --orchestration-url http://127.0.0.1:8898 ^
        --user-id <真实用户UUID> --seats 1000 ^
        --json-out ../../docs/audits/2026-12-31-agent-team-1000-seat-baseline.json
"""

from __future__ import annotations

import argparse
import asyncio
import json
import math
import os
import random
import shutil
import statistics
import time
import uuid
from collections import Counter
from collections.abc import Sequence
from contextlib import suppress
from dataclasses import dataclass, field
from datetime import UTC, datetime
from pathlib import Path
from typing import Any

import httpx
import psutil

from app.core.internal_ticket import require_internal_service_headers

GROUP_SIZE = 50
# AT6-P3-03 24 小时稳定性跑测的判定阈值
SOAK_MAX_ERROR_RATE = 0.001  # 错误率 = 失败请求 ÷ 总请求，目标 <0.1%
SOAK_MIN_FREE_DISK_GB = 10.0  # 本机磁盘安全线，低于即主动中止并如实记失败
SOAK_MEMORY_LEAK_ABS_MB = 64.0  # 服务/客户端内存后段窗口增长超过 max(64MB, 峰值×15%) 判疑似泄漏
SOAK_MEMORY_LEAK_RATIO = 0.15
SOAK_CONNECTION_LEAK_DELTA = 3.0  # PG 连接数后段窗口中位数比前段增长 >3 条判疑似泄漏
HEARTBEAT_SCOPE = "agent-instances"
TEAM_SCOPE = "agent-teams"
INTERNAL_PATHS = {
    TEAM_SCOPE: "/api/internal/agent-teams/ops",
    HEARTBEAT_SCOPE: "/api/internal/agent-instances/ops",
}


# ---------------------------------------------------------------------------
# 纯函数（不联网，单测直接覆盖）
# ---------------------------------------------------------------------------


@dataclass(frozen=True)
class Seat:
    """一个模拟席位的身份三件套。"""

    index: int
    agent_id: str
    instance_key: str
    parent_key: str
    owner: str


def build_seats(count: int, run_id: str, group_size: int = GROUP_SIZE) -> list[Seat]:
    """生成 count 个席位：每 group_size 席挂同一父节点（模拟总部→小组→席位）。"""
    if count <= 0:
        raise ValueError("seats 必须为正整数")
    seats: list[Seat] = []
    for i in range(count):
        group = i // group_size
        seats.append(
            Seat(
                index=i,
                agent_id=f"loadtest-seat-{run_id}-{i:05d}",
                instance_key=f"loadtest:{run_id}:seat:{i:05d}",
                parent_key=f"loadtest:{run_id}:group:{group:02d}",
                owner=f"seat-{run_id}-{i:05d}",
            )
        )
    return seats


def build_beat_batches(
    seats: Sequence[Seat],
    team_id: str | Sequence[str] | None,
    seq: int,
    batch_size: int = 250,
) -> list[list[dict[str, Any]]]:
    """把全部席位拼成 ≤batch_size 的心跳批次（服务端硬上限 1000）。

    ``team_id`` 可以是单个团队 id（P1 单团队口径），也可以是与 ``seats`` 等长的
    逐席位团队 id 列表（P2 多团队/团队树口径：每个席位的心跳挂在自己的团队上）。
    """
    size = max(1, min(int(batch_size), 1000))
    beats: list[dict[str, Any]] = []
    per_seat_teams = None if isinstance(team_id, str) or team_id is None else list(team_id)
    for pos, seat in enumerate(seats):
        beat: dict[str, Any] = {
            "instanceKey": seat.instance_key,
            "agentId": seat.agent_id,
            "parentKey": seat.parent_key,
            "tier": "seat",
            "status": "online",
            "capabilities": ["chat", "claim", "team"],
            "heartbeatSeq": seq,
        }
        if per_seat_teams is not None:
            if pos < len(per_seat_teams) and per_seat_teams[pos]:
                beat["teamId"] = per_seat_teams[pos]
        elif team_id:
            beat["teamId"] = str(team_id)
        beats.append(beat)
    return [beats[i : i + size] for i in range(0, len(beats), size)]


def build_paced_beat_batch(
    seats: Sequence[Seat],
    team_id: str | Sequence[str] | None,
    start_ord: int,
    count: int,
    start_seq: int = 1,
) -> list[dict[str, Any]]:
    """构造稳态心跳的单个批次：席位循环取、heartbeatSeq 逐条递增。

    ``build_paced_beat_batches``（短压测一次性预生成）与 AT6-P3-03 的 24 小时
    长时间流式心跳共用这一处构造逻辑，避免两套心跳字段漂移。
    """
    if not seats or count <= 0:
        return []
    per_seat_teams = None if isinstance(team_id, str) or team_id is None else list(team_id)
    n = len(seats)
    batch: list[dict[str, Any]] = []
    for j in range(int(count)):
        ord_no = int(start_ord) + j
        pos = ord_no % n
        seat = seats[pos]
        beat: dict[str, Any] = {
            "instanceKey": seat.instance_key,
            "agentId": seat.agent_id,
            "parentKey": seat.parent_key,
            "tier": "seat",
            "status": "online",
            "capabilities": ["chat", "claim", "team"],
            "heartbeatSeq": int(start_seq) + ord_no,
        }
        if per_seat_teams is not None:
            if pos < len(per_seat_teams) and per_seat_teams[pos]:
                beat["teamId"] = per_seat_teams[pos]
        elif team_id:
            beat["teamId"] = str(team_id)
        batch.append(beat)
    return batch


def build_paced_beat_batches(
    seats: Sequence[Seat],
    team_id: str | Sequence[str] | None,
    total_beats: int,
    batch_size: int = 250,
    start_seq: int = 1,
) -> list[list[dict[str, Any]]]:
    """按固定心跳总量循环轮询全部席位，拼成 ≤batch_size 的批次（P3-02 稳态心跳压测）。

    与 ``build_beat_batches``（每个席位一轮一批）不同：这里 total_beats 可以大于席位数，
    按席位顺序循环取，heartbeatSeq 逐条递增，用于验证「每秒 2,000 次心跳」的稳态写入。
    """
    if not seats or total_beats <= 0:
        return []
    size = max(1, min(int(batch_size), 1000))
    batches: list[list[dict[str, Any]]] = []
    produced = 0
    while produced < total_beats:
        take = min(size, total_beats - produced)
        batches.append(build_paced_beat_batch(seats, team_id, produced, take, start_seq))
        produced += take
    return batches


# 单团队直连成员硬上限 500，其中 1 个名额被建队的人类 owner 占用，纯席位容量 = 499。
TEAM_DIRECT_MEMBER_LIMIT = 500
TEAM_SEAT_CAPACITY = 499


def required_team_count(seat_count: int) -> int:
    """承载 N 个席位至少需要几个团队（每团队 1 个人类 owner + ≤499 席位）。"""
    return max(1, math.ceil(max(0, int(seat_count)) / TEAM_SEAT_CAPACITY))


def assign_seat_teams(seats: Sequence[Seat], team_ids: Sequence[str]) -> list[str]:
    """把席位按连续分块均衡分到各团队（每团队直连 ≤500，团队数由调用方保证足够）。"""
    if not seats:
        return []
    if not team_ids:
        raise ValueError("team_ids 不能为空")
    per_team = max(1, math.ceil(len(seats) / len(team_ids)))
    out: list[str] = []
    for pos, _seat in enumerate(seats):
        out.append(team_ids[min(pos // per_team, len(team_ids) - 1)])
    return out


FEDERATED_DEPT_COUNT = 60
FEDERATED_GROUP_SIZE = 60
# 稳态限速压测的 2% 发送余量：墙钟计时点多出几毫秒、末批请求回报多等几百毫秒时，
# 实测速率仍能稳稳 ≥ 目标值（上一轮 120,000 次 / 60.002 秒 = 1,999.92 次/秒，仅差
# 0.08 被判未达标；2% 余量下末批最多可容忍约 1.2~1.3 秒尾延迟）。
PACED_RATE_HEADROOM = 0.02


def keepalive_batch_spacing(batch_count: int, interval_s: float) -> float:
    """把一轮全席位保活批次均匀摊到 ``interval_s`` 秒内：返回相邻批次的发送间隔（秒）。

    AT6-P3-02 第五轮修复：此前每 --hb-interval 秒一次性并发打 240 批（六万席，
    每批 250 条）形成「惊群写风暴」，与消息发布/投递的写路径争抢 PostgreSQL，
    造成发布请求 P99 秒级毛刺（第四轮实测 P99 3,011ms）。把同一轮六万席心跳
    按 interval/批次数 均摊发送，既保持 90 秒在线窗口内的保活覆盖，又消除尖峰。
    """
    if batch_count <= 0 or interval_s <= 0:
        return 0.0
    return float(interval_s) / int(batch_count)


def plan_federated_layout(
    seat_count: int,
    dept_count: int = FEDERATED_DEPT_COUNT,
    group_size: int = FEDERATED_GROUP_SIZE,
) -> dict[str, Any]:
    """规划「1 总部 → 部门 → 小组 → 席位」分层团队树（AT6-P3-02 六万席位口径）。

    6 万席位口径：60 个部门、1,000 个小组（每组 60 席），小组按轮转分到 60 个部门
    （40 个部门各 17 组、20 个部门各 16 组）；每个小组的直连成员只有 1 个人类 owner
    + 60 个席位 = 61 ≤ 500，不需要再挂子团队以外的成员。返回纯结构，不碰网络。
    """
    total = max(0, int(seat_count))
    size = max(1, int(group_size))
    group_total = math.ceil(total / size) if total > 0 else 0
    dept_total = min(max(1, int(dept_count)), group_total) if group_total > 0 else 0
    departments: list[dict[str, Any]] = [
        {"index": i, "groups": []} for i in range(dept_total)
    ]
    groups: list[dict[str, Any]] = []
    for gi in range(group_total):
        start = gi * size
        take = min(size, total - start)
        spec = {
            "index": gi,
            "deptIndex": gi % dept_total if dept_total else 0,
            "seatStart": start,
            "seatCount": take,
        }
        groups.append(spec)
        if dept_total:
            departments[spec["deptIndex"]]["groups"].append(spec)
    return {
        "seatCount": total,
        "groupSize": size,
        "groupCount": group_total,
        "deptCount": dept_total,
        "departments": departments,
        "groups": groups,
    }


def assign_federated_seat_teams(
    seat_count: int, layout: dict[str, Any], group_team_ids: Sequence[str]
) -> list[str]:
    """按 ``plan_federated_layout`` 的小组席位区间，把每个席位映射到所属小组团队 id。"""
    out = [""] * max(0, int(seat_count))
    groups = layout.get("groups") or []
    if len(group_team_ids) < len(groups):
        raise ValueError("小组团队 id 数量少于规划的小组数量")
    for spec in groups:
        team_id = str(group_team_ids[int(spec["index"])])
        start = int(spec["seatStart"])
        end = start + int(spec["seatCount"])
        for pos in range(start, min(end, len(out))):
            out[pos] = team_id
    return out


def build_async_batch_at(
    members: Sequence[Seat],
    team_id: str,
    run_id: str,
    team_round_no: int,
    global_index: int,
    batch_size: int = 500,
    max_items: int | None = None,
    allow_repeat: bool = False,
) -> dict[str, Any]:
    """构造某个团队的单批异步消息（同一批只属于一个团队，成员循环投递）。

    ``plan_async_batches``（短压测一次性规划）与 AT6-P3-03 24 小时稳态消息流
    共用这一处生成逻辑，消息正文前缀与幂等键口径保持单一来源。
    ``allow_repeat=False`` 时单批不超过团队席位数（P3-02 非均衡分支原口径）；
    soak 需要按少量团队持续小流量投递，传 ``allow_repeat=True`` 允许同一成员在
    同一批里收多条，批大小只受服务端 500 条上限约束。
    """
    size = max(1, min(int(batch_size), 500))
    take = min(size, len(members) if not allow_repeat else size)
    if max_items is not None:
        take = min(take, int(max_items))
    sender = members[team_round_no % len(members)]
    start = (team_round_no * size) % len(members)
    items: list[dict[str, str]] = []
    for j in range(take):
        recipient = members[(start + j) % len(members)]
        seq = global_index + j
        items.append(
            {
                "toMemberKind": "agent",
                "toMemberId": recipient.agent_id,
                "text": f"async {run_id} #{seq}",
                "idempotencyKey": f"async:{run_id}:{seq:06d}",
            }
        )
    return {
        "teamId": team_id,
        "sender": sender,
        "items": items,
        "offset": global_index,
    }


def analyze_soak_series(
    values: Sequence[float],
    *,
    warmup_ratio: float = 0.25,
    abs_floor: float = SOAK_MEMORY_LEAK_ABS_MB,
    ratio: float = SOAK_MEMORY_LEAK_RATIO,
    min_samples: int = 12,
) -> dict[str, Any]:
    """AT6-P3-03 泄漏判据：跳过前 25% 预热后，比较后半段前/后两半窗口中位数。

    - 样本不足 ``min_samples`` 记 insufficient（不记绿）；
    - 增长阈值 = max(abs_floor, 峰值 × ratio)，超过判疑似泄漏；
    - 连接数用 abs_floor=3、ratio=0 同一函数判定，避免另写一套判据。
    """
    nums = [float(x) for x in values]
    if len(nums) < max(2, int(min_samples)):
        return {"samples": len(nums), "status": "insufficient", "leaked": False}
    skip = int(len(nums) * max(0.0, min(0.9, warmup_ratio)))
    tail = nums[skip:]
    mid = len(tail) // 2
    if mid <= 0:
        return {"samples": len(nums), "status": "insufficient", "leaked": False}
    first = float(statistics.median(tail[:mid]))
    last = float(statistics.median(tail[mid:]))
    peak = max(nums)
    growth = last - first
    threshold = max(float(abs_floor), abs(peak) * float(ratio))
    return {
        "samples": len(nums),
        "status": "ok",
        "first_half_median": round(first, 2),
        "last_half_median": round(last, 2),
        "growth": round(growth, 2),
        "peak": round(peak, 2),
        "threshold": round(threshold, 2),
        "leaked": growth > threshold,
    }


def plan_async_batches(
    seats_by_team: Sequence[Sequence[Seat]],
    team_ids: Sequence[str],
    run_id: str,
    total_messages: int,
    batch_size: int = 500,
) -> list[dict[str, Any]]:
    """规划 ``send_message_batch_async`` 批次：每批只属于一个团队，发送者/收件人在同队。

    返回顺序即发车顺序；每批字段：teamId、sender、items（toMemberKind/toMemberId/text/
    idempotencyKey）、offset（全局消息序号起点）。
    """
    size = max(1, min(int(batch_size), 500))
    teams = [i for i, members in enumerate(seats_by_team) if members]
    if not teams:
        raise ValueError("没有可发送的席位")
    plan: list[dict[str, Any]] = []
    remaining = max(0, int(total_messages))
    batch_index = 0
    global_index = 0
    # AT6-P3-02：当总量能被「现有团队数 × 单批上限」一次装下时，按团队均摊成「一队一批」，
    # 同一批内按成员循环投递（API 单批上限 500 条、同一批只允许属于同一团队；60 人小组
    # 不必被拆成 60 条/批的数千个小请求）。此时吞吐由 300 条级大批量承载，不改变逐条消息语义。
    if remaining <= len(teams) * size:
        per_team = (remaining + len(teams) - 1) // len(teams)
        for team_pos in teams:
            if remaining <= 0:
                break
            members = seats_by_team[team_pos]
            take = min(per_team, remaining)
            sender = members[0]
            items: list[dict[str, str]] = []
            for j in range(take):
                recipient = members[j % len(members)]
                seq = global_index + j
                items.append(
                    {
                        "toMemberKind": "agent",
                        "toMemberId": recipient.agent_id,
                        "text": f"async {run_id} #{seq}",
                        "idempotencyKey": f"async:{run_id}:{seq:06d}",
                    }
                )
            plan.append(
                {
                    "teamId": team_ids[team_pos],
                    "sender": sender,
                    "items": items,
                    "offset": global_index,
                }
            )
            global_index += take
            remaining -= take
        return plan
    while remaining > 0:
        team_pos = teams[batch_index % len(teams)]
        members = seats_by_team[team_pos]
        round_no = batch_index // len(teams)
        desc = build_async_batch_at(
            members,
            team_ids[team_pos],
            run_id,
            round_no,
            global_index,
            size,
            max_items=remaining,
        )
        plan.append(desc)
        take = len(desc["items"])
        global_index += take
        remaining -= take
        batch_index += 1
    return plan


def format_async_verification_prefix(run_id: str) -> str:
    """异步消息正文前缀（收件箱实读对账用）。"""
    return f"async {run_id} #"


def resolve_api_urls(api_urls: str, fallback: str) -> list[str]:
    """多 API 进程/多机水平扩展压测的地址列表（--api-urls 逗号分隔；空则回落到 --api-url）。"""
    parsed: list[str] = []
    for raw in (api_urls or "").split(","):
        url = raw.strip().rstrip("/")
        if url and url not in parsed:
            parsed.append(url)
    fallback_url = (fallback or "").strip().rstrip("/")
    if not parsed and fallback_url:
        parsed.append(fallback_url)
    return parsed


def sender_fields(seat: Seat, sender_mode: str) -> dict[str, str]:
    """发送者身份字段（AT6-P1-06）：seat=以该席位自己的 agent 身份发；human=不带（当前登录人）。"""
    if sender_mode == "seat":
        return {"fromMemberKind": "agent", "fromMemberId": seat.agent_id}
    return {}


def build_broadcast_batch_items(seats: Sequence[Seat], run_id: str) -> list[dict[str, Any]]:
    """整批广播的逐条消息项（AT6-P1-07 send_message_batch 的 items 字段）。"""
    return [
        {
            "toMemberKind": "agent",
            "toMemberId": seat.agent_id,
            "text": f"broadcast {run_id}",
            "idempotencyKey": f"bcast:{run_id}:{seat.index:05d}",
        }
        for seat in seats
    ]


def build_broadcast_batches(
    seats: Sequence[Seat], run_id: str, batch_size: int = 500
) -> list[list[dict[str, Any]]]:
    """把全部席位切成 ≤batch_size 的广播批次（服务端硬上限 500）。"""
    size = max(1, min(int(batch_size), 500))
    items = build_broadcast_batch_items(seats, run_id)
    return [items[i : i + size] for i in range(0, len(items), size)]


def percentile(values: Sequence[float], q: float) -> float:
    """线性插值分位数（q ∈ [0,1]）；空样本返回 0.0。"""
    if not values:
        return 0.0
    ordered = sorted(float(v) for v in values)
    if len(ordered) == 1:
        return ordered[0]
    rank = (len(ordered) - 1) * min(max(q, 0.0), 1.0)
    lo, hi = math.floor(rank), math.ceil(rank)
    if lo == hi:
        return ordered[int(rank)]
    return ordered[lo] + (ordered[hi] - ordered[lo]) * (rank - lo)


def summarize_latency(values: Sequence[float]) -> dict[str, float | int]:
    """成功率样本 → 延迟摘要（毫秒，保留两位小数）。"""
    if not values:
        return {
            "count": 0,
            "avg_ms": 0.0,
            "p50_ms": 0.0,
            "p95_ms": 0.0,
            "p99_ms": 0.0,
            "max_ms": 0.0,
        }
    return {
        "count": len(values),
        "avg_ms": round(sum(values) / len(values), 2),
        "p50_ms": round(percentile(values, 0.50), 2),
        "p95_ms": round(percentile(values, 0.95), 2),
        "p99_ms": round(percentile(values, 0.99), 2),
        "max_ms": round(max(values), 2),
    }


def error_label(status_code: int, body: Any) -> str:
    """错误归类键：优先业务错误码，其次 HTTP 状态码。"""
    if isinstance(body, dict):
        code = body.get("errorCode") or body.get("code")
        if code is not None:
            return f"{status_code}:{code}"
    return f"http_{status_code}"


def utc_now_iso() -> str:
    return datetime.now(UTC).isoformat(timespec="seconds")


@dataclass
class _SuiteState:
    offered_units: int = 0
    ok_units: int = 0
    failed_units: int = 0
    requests: int = 0
    ok_requests: int = 0
    latencies_ms: list[float] = field(default_factory=list)
    latency_seen: int = 0
    errors: Counter[str] = field(default_factory=Counter)
    started_at: float | None = None
    finished_at: float | None = None
    extras: dict[str, Any] = field(default_factory=dict)


class Metrics:
    """按套件累计「条数吞吐 + 成功请求延迟 + 错误分类」。

    ``latency_sample_cap`` 为 0 时保留全部成功请求延迟（短压测精确口径）；
    长时间 soak 传 >0 时启用蓄水池抽样，内存不随请求数增长、分位数仍无偏。
    """

    def __init__(self, latency_sample_cap: int = 0) -> None:
        self._suites: dict[str, _SuiteState] = {}
        self._latency_sample_cap = max(0, int(latency_sample_cap))
        self._rng = random.Random(20261231)

    def begin(self, suite: str) -> None:
        state = self._suites.setdefault(suite, _SuiteState())
        state.started_at = time.perf_counter()

    def finish(self, suite: str) -> None:
        state = self._suites.setdefault(suite, _SuiteState())
        state.finished_at = time.perf_counter()

    def record(
        self,
        suite: str,
        *,
        ok: bool,
        latency_ms: float,
        offered_units: int = 1,
        ok_units: int | None = None,
        error: str | None = None,
    ) -> None:
        state = self._suites.setdefault(suite, _SuiteState())
        state.requests += 1
        state.offered_units += offered_units
        if ok:
            state.ok_requests += 1
            state.ok_units += offered_units if ok_units is None else ok_units
            state.latency_seen += 1
            if self._latency_sample_cap <= 0 or len(state.latencies_ms) < self._latency_sample_cap:
                state.latencies_ms.append(latency_ms)
            else:
                # 蓄水池抽样：第 k 个样本以 cap/k 概率进入样本集
                slot = self._rng.randrange(state.latency_seen)
                if slot < self._latency_sample_cap:
                    state.latencies_ms[slot] = latency_ms
        else:
            state.failed_units += offered_units
            state.errors[error or "unknown"] += 1

    def extras(self, suite: str, **values: Any) -> None:
        self._suites.setdefault(suite, _SuiteState()).extras.update(values)

    def summaries(self) -> dict[str, Any]:
        out: dict[str, Any] = {}
        for name, state in self._suites.items():
            duration = 0.0
            if state.started_at is not None and state.finished_at is not None:
                duration = max(state.finished_at - state.started_at, 0.0)
            out[name] = {
                "offered_units": state.offered_units,
                "ok_units": state.ok_units,
                "failed_units": state.failed_units,
                "loss_rate": (
                    round(state.failed_units / state.offered_units, 6)
                    if state.offered_units
                    else 0.0
                ),
                "requests": state.requests,
                "ok_requests": state.ok_requests,
                "duration_s": round(duration, 3),
                "throughput_per_s": round(state.ok_units / duration, 2) if duration > 0 else 0.0,
                "request_throughput_per_s": (
                    round(state.requests / duration, 2) if duration > 0 else 0.0
                ),
                "latency_ms": summarize_latency(state.latencies_ms),
                "errors": dict(state.errors),
                **state.extras,
            }
        return out


# ---------------------------------------------------------------------------
# 内存采样
# ---------------------------------------------------------------------------


class MemorySampler:
    """定时采样客户端自身 + 可选服务端进程的常驻内存（RSS，MB）。"""

    def __init__(self, watch_pids: Sequence[int] = (), interval_s: float = 0.5) -> None:
        self.interval_s = interval_s
        self.procs: dict[str, psutil.Process] = {}
        self.missing: dict[str, str] = {}
        targets: dict[str, int] = {"client": os.getpid()}
        for pid in watch_pids:
            targets[f"pid:{pid}"] = int(pid)
        for name, pid in targets.items():
            try:
                self.procs[name] = psutil.Process(pid)
            except (psutil.NoSuchProcess, psutil.AccessDenied) as exc:  # pragma: no cover
                self.missing[name] = str(exc)
        self.samples: dict[str, list[float]] = {name: [] for name in self.procs}
        self._task: asyncio.Task[None] | None = None

    def sample_once(self) -> None:
        for name, proc in self.procs.items():
            try:
                self.samples[name].append(round(proc.memory_info().rss / (1024 * 1024), 1))
            except (psutil.NoSuchProcess, psutil.AccessDenied):  # pragma: no cover
                continue

    async def _loop(self) -> None:
        while True:
            self.sample_once()
            await asyncio.sleep(self.interval_s)

    def start(self) -> None:
        self.sample_once()
        self._task = asyncio.create_task(self._loop())

    async def stop(self) -> None:
        if self._task is not None:
            self._task.cancel()
            try:
                await self._task
            except asyncio.CancelledError:
                pass
            self._task = None
        self.sample_once()

    def summary(self) -> dict[str, Any]:
        out: dict[str, Any] = {}
        for name, values in self.samples.items():
            if not values:
                out[name] = {"samples": 0, "note": "无有效采样"}
                continue
            out[name] = {
                "samples": len(values),
                "start_mb": values[0],
                "end_mb": values[-1],
                "peak_mb": max(values),
                "delta_mb": round(values[-1] - values[0], 1),
            }
        if self.missing:
            out["_missing"] = self.missing
        return out


# ---------------------------------------------------------------------------
# 压测执行器
# ---------------------------------------------------------------------------


def parse_args(argv: Sequence[str] | None = None) -> argparse.Namespace:
    parser = argparse.ArgumentParser(description="AT6-P0-02 Agent Team 席位压测脚手架")
    parser.add_argument("--api-url", default="http://127.0.0.1:8802", help="apps/api 地址")
    parser.add_argument(
        "--api-urls",
        default="",
        help="多个 apps/api 地址（逗号分隔，内部 ops 请求轮询分发，用于 P3 多进程/多机水平扩展压测）；空则用 --api-url",
    )
    parser.add_argument(
        "--orchestration-url", default="http://127.0.0.1:8803", help="ai-service 地址"
    )
    parser.add_argument("--user-id", required=True, help="真实用户 UUID（内部票主体、团队创建者）")
    parser.add_argument("--team-id", default=None, help="复用已有团队（省略则新建 loadtest 团队）")
    parser.add_argument("--seats", type=int, default=1000)
    parser.add_argument("--run-id", default=None, help="本轮标识（默认随机 8 位十六进制）")
    parser.add_argument("--setup-concurrency", type=int, default=16)
    parser.add_argument("--hb-rounds", type=int, default=3, help="每席位上报几轮心跳")
    parser.add_argument("--hb-batch-size", type=int, default=250, help="单批心跳条数（≤1000）")
    parser.add_argument("--hb-concurrency", type=int, default=4)
    parser.add_argument("--p2p-rate", type=float, default=20.0, help="点对点每秒条数")
    parser.add_argument("--p2p-duration", type=float, default=15.0, help="点对点持续秒数")
    parser.add_argument("--p2p-concurrency", type=int, default=64)
    parser.add_argument(
        "--sender-mode",
        choices=("human", "seat"),
        default="human",
        help="点对点/广播的发送者：human=当前登录人（旧口径）；seat=每个席位以自己 agent 身份发（AT6-P1-06）",
    )
    parser.add_argument(
        "--broadcast-mode",
        choices=("single", "batch"),
        default="single",
        help="广播走单条 send_message 还是批量 send_message_batch（AT6-P1-07）",
    )
    parser.add_argument(
        "--broadcast-batch-size", type=int, default=500, help="批量广播每批条数（≤500）"
    )
    parser.add_argument("--broadcast-concurrency", type=int, default=32)
    parser.add_argument(
        "--hb-interval",
        type=float,
        default=0.0,
        help="压测期间每多少秒给全部席位补一轮心跳（0=关；10 分钟压测建议 30，在线窗口 90 秒）",
    )
    parser.add_argument(
        "--hb-paced-rate",
        type=float,
        default=0.0,
        help="稳态心跳压测每秒条数（0=关；P3-02 六万席位口径用 2000）",
    )
    parser.add_argument(
        "--hb-paced-duration",
        type=float,
        default=0.0,
        help="稳态心跳压测持续秒数（0=关）",
    )
    parser.add_argument(
        "--progress-interval", type=float, default=30.0, help="进度日志间隔秒数（0=不打）"
    )
    parser.add_argument("--tasks", type=int, default=1000, help="认领套件建多少条任务（0=跳过）")
    parser.add_argument("--claim-setup-concurrency", type=int, default=32)
    parser.add_argument("--claim-concurrency", type=int, default=200)
    parser.add_argument("--race-attempts", type=int, default=50, help="同任务抢领并发数")
    parser.add_argument("--timeout", type=float, default=30.0)
    parser.add_argument(
        "--watch-pid", type=int, action="append", default=[], help="服务端进程号，可重复"
    )
    parser.add_argument(
        "--team-count",
        type=int,
        default=0,
        help="团队数量（0=按每团队≤500 自动计算；P2 万级压测用多团队满足单团队直连上限）",
    )
    parser.add_argument(
        "--team-layout",
        choices=("flat", "federated"),
        default="flat",
        help="团队布局：flat=平铺多团队；federated=1 总部→60 部门→1000 小组→席位（AT6-P3-02）",
    )
    parser.add_argument(
        "--message-mode",
        choices=("legacy", "async", "both"),
        default="legacy",
        help="消息套件：legacy=同步 p2p/广播（P1 口径）；async=异步消息传输 send_message_batch_async；both=两套都跑",
    )
    parser.add_argument("--msg-rate", type=float, default=0.0, help="异步消息每秒条数")
    parser.add_argument("--msg-duration", type=float, default=0.0, help="异步消息持续秒数")
    parser.add_argument("--msg-batch-size", type=int, default=500, help="异步批量每批条数（≤500）")
    parser.add_argument("--msg-concurrency", type=int, default=16, help="异步发布并发上限")
    parser.add_argument(
        "--async-drain-timeout", type=float, default=180.0, help="等待异步消息全部投递完成的最长秒数"
    )
    parser.add_argument(
        "--soak-duration",
        type=float,
        default=0.0,
        help="AT6-P3-03 稳定性跑测持续秒数（>0 启用 soak 模式；24 小时=86400）",
    )
    parser.add_argument(
        "--soak-msg-rate", type=float, default=10.0, help="soak 稳态消息条/秒（事件驱动发布）"
    )
    parser.add_argument(
        "--soak-msg-batch-size", type=int, default=250, help="soak 稳态消息单批条数（≤500）"
    )
    parser.add_argument(
        "--soak-task-rate", type=float, default=1.0, help="soak 稳态任务创建+认领对数/秒"
    )
    parser.add_argument(
        "--soak-sample-interval", type=float, default=60.0, help="soak 检查点采样间隔秒数"
    )
    parser.add_argument(
        "--soak-checkpoint-out", default=None, help="soak 检查点 JSONL 输出路径（默认放 json-out 同目录）"
    )
    parser.add_argument(
        "--max-latency-samples",
        type=int,
        default=20000,
        help="soak 模式每个套件最多保留的成功请求延迟样本数（蓄水池抽样，防客户端内存随 24h 请求数上涨）",
    )
    parser.add_argument("--no-verify-inbox", action="store_true", help="跳过 list_inbox 对账")
    parser.add_argument("--dissolve-on-exit", action="store_true", help="结束时解散 loadtest 团队")
    parser.add_argument("--json-out", default=None)
    parser.add_argument("--md-out", default=None)
    return parser.parse_args(argv)


class LoadTestRunner:
    def __init__(self, args: argparse.Namespace) -> None:
        self.args = args
        self.run_id = args.run_id or uuid.uuid4().hex[:8]
        self.seats = build_seats(args.seats, self.run_id)
        self.api_urls = resolve_api_urls(getattr(args, "api_urls", ""), args.api_url)
        self.api_url = self.api_urls[0]
        self._ops_cursor = 0
        self.orch_url = args.orchestration_url.rstrip("/")
        self.team_id: str | None = args.team_id
        self.team_layout: str = getattr(args, "team_layout", "flat") or "flat"
        self.federated_layout: dict[str, Any] | None = None
        self.team_ids: list[str] = []
        self.seat_team_ids: list[str] = []
        self.metrics = Metrics(
            latency_sample_cap=(
                max(1000, int(getattr(args, "max_latency_samples", 20000)))
                if float(getattr(args, "soak_duration", 0.0) or 0.0) > 0
                else 0
            )
        )
        self.inbox_verification: dict[str, Any] | None = None
        self.async_verification: dict[str, Any] | None = None
        self.async_delivery: dict[str, Any] | None = None
        self.online_verification: dict[str, Any] | None = None
        self.pagination_verification: dict[str, Any] | None = None
        self.keepalive_rounds = 0
        self.started_at = utc_now_iso()
        self._t0 = time.perf_counter()
        self.client = httpx.AsyncClient(
            timeout=httpx.Timeout(args.timeout),
            limits=httpx.Limits(
                max_connections=max(256, args.claim_concurrency + 32),
                # 连接池里的空闲连接最多留 3 秒，早于压测任务板服务 75 秒 keep-alive 上限，
                # 避免复用服务端已关闭的旧连接触发偶发 ReadError（曾造成 1 条任务创建丢失）。
                keepalive_expiry=3.0,
            ),
        )

    # ---- 基础请求 ----

    async def _post(
        self, url: str, body: dict[str, Any], headers: dict[str, str] | None = None
    ) -> tuple[int, Any, float]:
        t0 = time.perf_counter()
        try:
            resp = await self.client.post(url, json=body, headers=headers)
            elapsed = (time.perf_counter() - t0) * 1000
            try:
                parsed: Any = resp.json()
            except ValueError:
                parsed = None
            return resp.status_code, parsed, elapsed
        except httpx.HTTPError as exc:
            return (
                0,
                {"errorCode": type(exc).__name__, "message": str(exc)[:120]},
                (time.perf_counter() - t0) * 1000,
            )

    async def _ops(self, scope: str, body: dict[str, Any]) -> tuple[int, Any, float]:
        # 内部票一次性使用：每个请求现签新票（jti 随机），不能复用 headers。
        headers = require_internal_service_headers(self.args.user_id, scope)
        headers["content-type"] = "application/json"
        # 多 API 实例轮询分发（单实例时等价于原行为）
        base = self.api_urls[self._ops_cursor % len(self.api_urls)]
        self._ops_cursor += 1
        return await self._post(base + INTERNAL_PATHS[scope], body, headers)

    async def _orch(self, path: str, body: dict[str, Any]) -> tuple[int, Any, float]:
        return await self._post(self.orch_url + path, body)

    @staticmethod
    def _ok(status: int, body: Any) -> bool:
        return status == 200 and isinstance(body, dict) and body.get("code") == 0

    # ---- 0. 建队与拉席位 ----

    async def _setup_federated_teams(self) -> None:
        """AT6-P3-02：建 1 总部 → 60 部门 → 1,000 小组，并把 60,000 席位挂到各小组。"""
        if self.team_id:
            raise ValueError("--team-layout federated 不能与 --team-id 同时使用")
        layout = plan_federated_layout(len(self.seats))
        self.federated_layout = {
            k: layout[k]
            for k in ("seatCount", "groupSize", "groupCount", "deptCount")
            if k in layout
        }
        sem_t = asyncio.Semaphore(max(1, min(32, self.args.setup_concurrency)))

        async def create(name: str, parent_team_id: str | None = None) -> str:
            async with sem_t:
                payload: dict[str, Any] = {"action": "create", "name": name}
                if parent_team_id:
                    payload["parentTeamId"] = parent_team_id
                status, body, latency = await self._ops(TEAM_SCOPE, payload)
                ok = self._ok(status, body)
                self.metrics.record(
                    "setup",
                    ok=ok,
                    latency_ms=latency,
                    offered_units=1,
                    ok_units=1 if ok else 0,
                    error=error_label(status, body),
                )
                if not ok:
                    raise RuntimeError(f"建队失败 {name}: http={status} body={body}")
                return str(body["data"]["result"]["team"]["id"])

        hq_id = await create(f"loadtest-{self.run_id}-hq")
        dept_ids = list(
            await asyncio.gather(
                *(
                    create(f"loadtest-{self.run_id}-d-{i:02d}", hq_id)
                    for i in range(int(layout["deptCount"]))
                )
            )
        )
        group_specs = layout["groups"]
        group_ids = list(
            await asyncio.gather(
                *(
                    create(
                        f"loadtest-{self.run_id}-g-{int(g['index']):04d}",
                        dept_ids[int(g["deptIndex"])],
                    )
                    for g in group_specs
                )
            )
        )
        self.team_ids = [hq_id, *dept_ids, *group_ids]
        self.team_id = hq_id
        self.seat_team_ids = assign_federated_seat_teams(len(self.seats), layout, group_ids)
        self.metrics.extras(
            "setup",
            team_layout="federated",
            hierarchy={
                "hq": 1,
                "departments": len(dept_ids),
                "groups": len(group_ids),
                "seats": len(self.seats),
            },
        )

    async def setup_teams(self) -> None:
        self.metrics.begin("setup")
        federated = self.team_layout == "federated"
        if federated:
            await self._setup_federated_teams()
        elif self.team_id:
            self.team_ids = [self.team_id]
        else:
            team_count = self.args.team_count or required_team_count(len(self.seats))
            if team_count * TEAM_SEAT_CAPACITY < len(self.seats):
                raise ValueError(
                    f"team_count={team_count} 不足：单团队直连成员上限 {TEAM_DIRECT_MEMBER_LIMIT}（含 1 个人类 owner），"
                    f"每团队最多 {TEAM_SEAT_CAPACITY} 个席位，承载不了 {len(self.seats)} 席位"
                )
            sem_t = asyncio.Semaphore(max(1, min(8, self.args.setup_concurrency)))

            async def create_team(i: int) -> str:
                async with sem_t:
                    status, body, latency = await self._ops(
                        TEAM_SCOPE,
                        {"action": "create", "name": f"loadtest-{self.run_id}-{i:02d}"},
                    )
                    ok = self._ok(status, body)
                    self.metrics.record(
                        "setup",
                        ok=ok,
                        latency_ms=latency,
                        offered_units=1,
                        ok_units=1 if ok else 0,
                        error=error_label(status, body),
                    )
                    if not ok:
                        raise RuntimeError(f"建队失败 #{i}: http={status} body={body}")
                    return str(body["data"]["result"]["team"]["id"])

            self.team_ids = list(await asyncio.gather(*(create_team(i) for i in range(team_count))))
        if not federated:
            self.team_id = self.team_ids[0]
            self.seat_team_ids = assign_seat_teams(self.seats, self.team_ids)
        sem = asyncio.Semaphore(max(1, self.args.setup_concurrency))
        failures: list[str] = []

        async def add_one(seat: Seat) -> None:
            seat_team_id = self.seat_team_ids[seat.index]
            async with sem:
                status, body, latency = await self._ops(
                    TEAM_SCOPE,
                    {
                        "action": "add_member",
                        "teamId": seat_team_id,
                        "memberKind": "agent",
                        "memberId": seat.agent_id,
                        "role": "member",
                    },
                )
                # 复用已有团队时重复拉人按幂等放过（409 MEMBER_ALREADY_IN_TEAM）。
                already = (
                    status == 409
                    and isinstance(body, dict)
                    and body.get("errorCode") == "MEMBER_ALREADY_IN_TEAM"
                )
                ok = self._ok(status, body) or already
                self.metrics.record(
                    "setup", ok=ok, latency_ms=latency, error=error_label(status, body)
                )
                if not ok and len(failures) < 5:
                    failures.append(
                        f"{seat.agent_id}@{seat_team_id}: http={status} body={body}"
                    )

        await asyncio.gather(*(add_one(seat) for seat in self.seats))
        self.metrics.finish("setup")
        if failures:
            raise RuntimeError("拉席位成员失败: " + " | ".join(failures))
        self.metrics.extras(
            "setup",
            team_id=self.team_id,
            team_ids=self.team_ids,
            team_count=len(self.team_ids),
            team_layout=self.team_layout,
        )

    async def verify_member_pagination(self) -> None:
        """实读成员分页：取第一个席位所在团队，limit≤200 翻完所有页并核对席位无遗漏。"""
        if not self.seats or not self.seat_team_ids:
            return
        team_id = self.seat_team_ids[0]
        expected_agents = {
            seat.agent_id
            for seat in self.seats
            if self.seat_team_ids[seat.index] == team_id
        }
        found_agents: set[str] = set()
        pages: list[int] = []
        cursor: str | None = None
        error: str | None = None
        max_pages = max(20, len(expected_agents) // 20 + 10)
        for _ in range(max_pages):
            payload: dict[str, Any] = {"action": "get", "teamId": team_id, "limit": 20}
            if cursor:
                payload["cursor"] = cursor
            status, resp, _ = await self._ops(TEAM_SCOPE, payload)
            if not self._ok(status, resp):
                error = f"http={status} body={str(resp)[:160]}"
                break
            result = resp["data"]["result"]
            members = result.get("members") or []
            pages.append(len(members))
            for member in members:
                if member.get("memberKind") == "agent":
                    found_agents.add(str(member.get("memberId") or ""))
            cursor = result.get("membersNextCursor")
            if not cursor:
                break
        max_page = max(pages) if pages else 0
        self.pagination_verification = {
            "team_id": team_id,
            "limit": 20,
            "pages": len(pages),
            "page_sizes": pages,
            "max_page_size": max_page,
            "expected_agents": len(expected_agents),
            "found_agents": len(found_agents),
            "missing_agents": len(expected_agents - found_agents),
            "error": error,
            "verified": error is None
            and max_page <= 200
            and found_agents == expected_agents,
        }

    # ---- 1. 心跳 ----

    async def _beat_round(self, seq: int, suite: str) -> None:
        batches = build_beat_batches(
            self.seats, self.seat_team_ids or self.team_id, seq, self.args.hb_batch_size
        )
        sem = asyncio.Semaphore(max(1, self.args.hb_concurrency))

        async def send(batch: list[dict[str, Any]]) -> None:
            async with sem:
                status, body, latency = await self._ops(
                    HEARTBEAT_SCOPE, {"action": "heartbeat", "beats": batch}
                )
                ok = self._ok(status, body)
                self.metrics.record(
                    suite,
                    ok=ok,
                    latency_ms=latency,
                    offered_units=len(batch),
                    ok_units=len(batch) if ok else 0,
                    error=error_label(status, body),
                )

        await asyncio.gather(*(send(batch) for batch in batches))

    async def _read_online_stats(self) -> tuple[bool, dict[str, Any] | None]:
        status, body, _ = await self._ops(HEARTBEAT_SCOPE, {"action": "stats"})
        ok = self._ok(status, body) and isinstance(body, dict)
        stats = body.get("data", {}).get("result") if ok else None
        return ok, stats if isinstance(stats, dict) else None

    async def run_heartbeat(self) -> None:
        # 先读一次 stats 作为基线：共享库上可能已有其他席位，增量才能证明本轮 1,000 席在线。
        pre_ok, before = await self._read_online_stats()
        self.metrics.begin("heartbeat")
        for seq in range(1, self.args.hb_rounds + 1):
            await self._beat_round(seq, "heartbeat")
        stats_ok, stats = await self._read_online_stats()
        online_delta = None
        if isinstance(stats, dict) and isinstance(before, dict):
            online_delta = int(stats.get("online", 0)) - int(before.get("online", 0))
        self.metrics.finish("heartbeat")
        self.metrics.extras(
            "heartbeat",
            rounds=self.args.hb_rounds,
            batch_size=self.args.hb_batch_size,
            server_stats_before=before if pre_ok else None,
            server_stats=stats,
            server_stats_ok=stats_ok,
            online_delta=online_delta,
        )

    async def _heartbeat_keepalive_loop(self) -> None:
        """长压测期间按 --hb-interval 持续给全部席位补心跳，保证 90 秒在线窗口内始终在线。

        AT6-P3-02 第五轮：一轮六万席心跳改为在 interval 内**匀速摊开**发送（每批间隔
        interval/批次数），并发上限压到 ≤4，避免 240 批瞬间并发压垮 PostgreSQL
        写路径；原有语义（每轮覆盖全部席位、keepalive_rounds 计数）保持不变。
        """
        interval = max(0.05, float(self.args.hb_interval))
        seq = self.args.hb_rounds
        loop = asyncio.get_running_loop()
        sem = asyncio.Semaphore(max(1, min(4, int(self.args.hb_concurrency))))
        pending: set[asyncio.Task[None]] = set()

        async def send(batch: list[dict[str, Any]]) -> None:
            async with sem:
                status, body, latency = await self._ops(
                    HEARTBEAT_SCOPE, {"action": "heartbeat", "beats": batch}
                )
                ok = self._ok(status, body)
                self.metrics.record(
                    "heartbeat_keepalive",
                    ok=ok,
                    latency_ms=latency,
                    offered_units=len(batch),
                    ok_units=len(batch) if ok else 0,
                    error=error_label(status, body),
                )

        try:
            next_round_start = loop.time() + interval
            while True:
                delay = next_round_start - loop.time()
                if delay > 0:
                    await asyncio.sleep(delay)
                seq += 1
                batches = build_beat_batches(
                    self.seats, self.seat_team_ids or self.team_id, seq, self.args.hb_batch_size
                )
                if not batches:
                    next_round_start = loop.time() + interval
                    continue
                round_start = next_round_start
                spacing = keepalive_batch_spacing(len(batches), interval)
                for index, batch in enumerate(batches):
                    due = round_start + index * spacing
                    wait_s = due - loop.time()
                    if wait_s > 0:
                        await asyncio.sleep(wait_s)
                    task = asyncio.create_task(send(batch))
                    pending.add(task)
                    task.add_done_callback(pending.discard)
                    while len(pending) >= 8:
                        await asyncio.wait(pending, return_when=asyncio.FIRST_COMPLETED)
                if pending:
                    await asyncio.gather(*pending)
                    pending.clear()
                self.keepalive_rounds += 1
                next_round_start = round_start + interval
                # 本轮若因服务端变慢拖过 interval，下一轮立刻接上但不再追补历史欠账，
                # 避免「越慢越补、越补越猛」的恶性循环。
                if next_round_start < loop.time():
                    next_round_start = loop.time()
        finally:
            for task in pending:
                task.cancel()
            if pending:
                await asyncio.gather(*pending, return_exceptions=True)

    async def run_heartbeat_paced(self) -> None:
        """AT6-P3-02 稳态心跳：按 --hb-paced-rate 匀速循环上报，验证 2,000 次/秒持续写入。"""
        target_rate = float(getattr(self.args, "hb_paced_rate", 0.0) or 0.0)
        duration = float(getattr(self.args, "hb_paced_duration", 0.0) or 0.0)
        if target_rate <= 0 or duration <= 0:
            return
        rate = target_rate * (1.0 + PACED_RATE_HEADROOM)
        total = int(round(rate * duration))
        if total <= 0:
            return
        batches = build_paced_beat_batches(
            self.seats,
            self.seat_team_ids or self.team_id,
            total,
            self.args.hb_batch_size,
            start_seq=10_000_001,
        )
        self.metrics.begin("heartbeat_paced")
        sem = asyncio.Semaphore(max(1, self.args.hb_concurrency))
        loop = asyncio.get_running_loop()
        start = loop.time()

        async def send(batch: list[dict[str, Any]]) -> None:
            async with sem:
                status, body, latency = await self._ops(
                    HEARTBEAT_SCOPE, {"action": "heartbeat", "beats": batch}
                )
                ok = self._ok(status, body)
                self.metrics.record(
                    "heartbeat_paced",
                    ok=ok,
                    latency_ms=latency,
                    offered_units=len(batch),
                    ok_units=len(batch) if ok else 0,
                    error=error_label(status, body),
                )

        pending: set[asyncio.Task[None]] = set()
        sent = 0
        max_pending = max(64, self.args.hb_concurrency * 4)
        for batch in batches:
            delay = start + sent / rate - loop.time()
            if delay > 0:
                await asyncio.sleep(delay)
            task = asyncio.create_task(send(batch))
            pending.add(task)
            task.add_done_callback(pending.discard)
            sent += len(batch)
            while len(pending) >= max_pending:
                await asyncio.wait(pending, return_when=asyncio.FIRST_COMPLETED)
        if pending:
            await asyncio.gather(*pending)
        tail = start + duration - loop.time()
        if tail > 0:
            await asyncio.sleep(tail)
        self.metrics.finish("heartbeat_paced")
        self.metrics.extras(
            "heartbeat_paced",
            target_rate_per_s=target_rate,
            pacing_rate_per_s=rate,
            target_duration_s=duration,
            planned_beats=total,
            batch_size=self.args.hb_batch_size,
        )

    # ---- 2. 点对点 ----

    async def run_p2p(self) -> None:
        total = int(round(self.args.p2p_rate * self.args.p2p_duration))
        if total <= 0:
            return
        self.metrics.begin("p2p")
        sem = asyncio.Semaphore(max(1, self.args.p2p_concurrency))
        loop = asyncio.get_running_loop()
        start = loop.time()
        rate = self.args.p2p_rate
        seat_count = len(self.seats)
        sender_mode = self.args.sender_mode

        async def send_one(i: int) -> None:
            # sender-mode=seat：第 i 条由第 i%N 席发给下一席（席位级身份 + 席位独立限流桶）
            sender = self.seats[i % seat_count]
            recipient = self.seats[(i + 1) % seat_count]
            payload: dict[str, Any] = {
                "action": "send_message",
                "teamId": self.team_id,
                "toMemberKind": "agent",
                "toMemberId": recipient.agent_id,
                "text": f"p2p {self.run_id} #{i}",
                "idempotencyKey": f"p2p:{self.run_id}:{i:05d}",
                **sender_fields(sender, sender_mode),
            }
            async with sem:
                status, body, latency = await self._ops(TEAM_SCOPE, payload)
                ok = self._ok(status, body)
                self.metrics.record(
                    "p2p", ok=ok, latency_ms=latency, error=error_label(status, body)
                )

        done_count = 0

        def bump_done(_task: asyncio.Task[None]) -> None:
            nonlocal done_count
            done_count += 1

        async def progress_loop() -> None:
            while True:
                await asyncio.sleep(max(1.0, self.args.progress_interval))
                print(
                    f"[loadtest] p2p 已发车 {done_count}/{total} 条 ({utc_now_iso()})",
                    flush=True,
                )

        pending: set[asyncio.Task[None]] = set()
        # 在途任务上限：防止服务端变慢时 6 万条任务同时堆在内存里
        max_pending = max(256, self.args.p2p_concurrency * 4)
        progress_task: asyncio.Task[None] | None = None
        if self.args.progress_interval > 0:
            progress_task = asyncio.create_task(progress_loop())
        try:
            for i in range(total):
                delay = start + i / rate - loop.time()
                if delay > 0:
                    await asyncio.sleep(delay)
                task = asyncio.create_task(send_one(i))
                pending.add(task)
                task.add_done_callback(pending.discard)
                task.add_done_callback(bump_done)
                while len(pending) >= max_pending:
                    await asyncio.wait(pending, return_when=asyncio.FIRST_COMPLETED)
            if pending:
                await asyncio.gather(*pending)
        finally:
            if progress_task is not None:
                progress_task.cancel()
                with suppress(asyncio.CancelledError):
                    await progress_task
        self.metrics.finish("p2p")
        self.metrics.extras(
            "p2p",
            offered_messages=total,
            rate_per_s=rate,
            duration_target_s=self.args.p2p_duration,
            sender_mode=sender_mode,
        )

    # ---- 3. 广播 ----

    async def run_broadcast(self) -> None:
        self.metrics.begin("broadcast")
        seats_by_team: dict[str, list[Seat]] = {team_id: [] for team_id in self.team_ids}
        for seat in self.seats:
            seats_by_team[self.seat_team_ids[seat.index]].append(seat)

        if self.args.broadcast_mode == "batch":
            descriptors: list[tuple[str, list[Seat], list[dict[str, Any]]]] = []
            for team_id, team_seats in seats_by_team.items():
                if not team_seats:
                    continue
                for batch in build_broadcast_batches(
                    team_seats, self.run_id, self.args.broadcast_batch_size
                ):
                    descriptors.append((team_id, team_seats, batch))
            sem = asyncio.Semaphore(max(1, self.args.broadcast_concurrency))

            async def send_batch(
                batch_index: int,
                team_id: str,
                team_seats: list[Seat],
                items: list[dict[str, Any]],
            ) -> None:
                sender = team_seats[batch_index % len(team_seats)]
                payload: dict[str, Any] = {
                    "action": "send_message_batch",
                    "teamId": team_id,
                    "items": items,
                    **sender_fields(sender, self.args.sender_mode),
                }
                async with sem:
                    status, body, latency = await self._ops(TEAM_SCOPE, payload)
                    ok = self._ok(status, body) and isinstance(body, dict)
                    ok_units = 0
                    if ok:
                        result = body.get("data", {}).get("result")
                        if isinstance(result, dict):
                            ok_units = int(result.get("inserted", 0)) + int(
                                result.get("duplicated", 0)
                            )
                            ok = ok_units == len(items) and int(result.get("total", -1)) == len(
                                items
                            )
                    self.metrics.record(
                        "broadcast",
                        ok=ok,
                        latency_ms=latency,
                        offered_units=len(items),
                        ok_units=ok_units if ok else 0,
                        error=error_label(status, body),
                    )

            await asyncio.gather(
                *(
                    send_batch(i, team_id, team_seats, batch)
                    for i, (team_id, team_seats, batch) in enumerate(descriptors)
                )
            )
            self.metrics.finish("broadcast")
            self.metrics.extras(
                "broadcast",
                recipients=len(self.seats),
                mode="batch",
                batches=len(descriptors),
                batch_size=self.args.broadcast_batch_size,
                sender_mode=self.args.sender_mode,
            )
            return

        sem = asyncio.Semaphore(max(1, self.args.broadcast_concurrency))

        async def send(seat: Seat) -> None:
            team_id = self.seat_team_ids[seat.index]
            team_seats = seats_by_team[team_id]
            pos = team_seats.index(seat)
            # 单条广播的席位发送者取同队下一席，避免每个席位自己发给自己
            sender = team_seats[(pos + 1) % len(team_seats)]
            payload = {
                "action": "send_message",
                "teamId": team_id,
                "toMemberKind": "agent",
                "toMemberId": seat.agent_id,
                "text": f"broadcast {self.run_id}",
                "idempotencyKey": f"bcast:{self.run_id}:{seat.index:05d}",
                **sender_fields(sender, self.args.sender_mode),
            }
            async with sem:
                status, body, latency = await self._ops(TEAM_SCOPE, payload)
                ok = self._ok(status, body)
                self.metrics.record(
                    "broadcast", ok=ok, latency_ms=latency, error=error_label(status, body)
                )

        await asyncio.gather(*(send(seat) for seat in self.seats))
        self.metrics.finish("broadcast")
        self.metrics.extras(
            "broadcast",
            recipients=len(self.seats),
            mode="single",
            sender_mode=self.args.sender_mode,
        )

    # ---- 收件箱实读对账（零丢失） ----

    async def verify_inbox(self) -> None:
        p2p_total = int(round(self.args.p2p_rate * self.args.p2p_duration))
        expected_p2p = max(p2p_total, 0)
        expected_broadcast = len(self.seats)
        expected_total = expected_p2p + expected_broadcast
        # 席位发送者身份实读（AT6-P1-06）：seat 模式下每条点对点/广播都必须记在席位自己名下
        seat_prefix = f"loadtest-seat-{self.run_id}-"
        expect_seat_sender = self.args.sender_mode == "seat"
        agent_sender_entries = sender_mismatch = 0
        found_p2p = found_broadcast = pages = 0
        p2p_prefix = f"p2p {self.run_id} "
        broadcast_text = f"broadcast {self.run_id}"
        error: str | None = None
        max_pages = max(100, expected_total // 200 + 30)
        for team_id in self.team_ids:
            if error is not None:
                break
            cursor: str | None = None
            team_pages = 0
            while team_pages < max_pages:
                body: dict[str, Any] = {"action": "list_inbox", "teamId": team_id, "limit": 200}
                if cursor:
                    body["cursor"] = cursor
                status, resp, _ = await self._ops(TEAM_SCOPE, body)
                if not self._ok(status, resp):
                    error = f"team={team_id} http={status} body={str(resp)[:160]}"
                    break
                result = resp["data"]["result"]
                for entry in result.get("entries") or []:
                    text = str(entry.get("text") or "")
                    matched = False
                    if text.startswith(p2p_prefix):
                        found_p2p += 1
                        matched = True
                    elif text == broadcast_text:
                        found_broadcast += 1
                        matched = True
                    if not matched:
                        continue
                    from_kind = entry.get("fromMemberKind")
                    from_id = str(entry.get("fromMemberId") or "")
                    if from_kind == "agent" and from_id.startswith(seat_prefix):
                        agent_sender_entries += 1
                    if expect_seat_sender:
                        if not (from_kind == "agent" and from_id.startswith(seat_prefix)):
                            sender_mismatch += 1
                    elif from_kind != "human" or from_id != self.args.user_id:
                        sender_mismatch += 1
                pages += 1
                team_pages += 1
                if pages % 50 == 0:
                    print(
                        f"[loadtest] 收件箱对账 第 {pages} 页（已见 p2p {found_p2p}/{expected_p2p}，"
                        f"广播 {found_broadcast}/{expected_broadcast}）",
                        flush=True,
                    )
                cursor = result.get("nextCursor")
                if not cursor:
                    break
        sender_ok = sender_mismatch == 0 and (
            agent_sender_entries == expected_total if expect_seat_sender else True
        )
        self.inbox_verification = {
            "pages": pages,
            "teams": len(self.team_ids),
            "expected_p2p": expected_p2p,
            "found_p2p": found_p2p,
            "missing_p2p": expected_p2p - found_p2p,
            "expected_broadcast": expected_broadcast,
            "found_broadcast": found_broadcast,
            "missing_broadcast": expected_broadcast - found_broadcast,
            "expected_sender_mode": self.args.sender_mode,
            "agent_sender_entries": agent_sender_entries,
            "sender_mismatch": sender_mismatch,
            "sender_ok": sender_ok,
            "zero_loss": error is None
            and found_p2p == expected_p2p
            and found_broadcast == expected_broadcast
            and sender_ok,
            "error": error,
        }

    # ---- 3b. 异步消息传输（AT6-P2 验收口径：send_message_batch_async → 流 → worker 投递） ----

    async def _read_fabric_stats(self) -> tuple[bool, dict[str, Any] | None]:
        status, body, _ = await self._ops(TEAM_SCOPE, {"action": "message_fabric_stats"})
        ok = self._ok(status, body) and isinstance(body, dict)
        result = body.get("data", {}).get("result") if ok else None
        return ok, result if isinstance(result, dict) else None

    async def _send_async_batch(
        self, desc: dict[str, Any], suite: str, sem: asyncio.Semaphore
    ) -> None:
        """发送并记账单批异步消息（短压测 message_async 与 soak_message 共用）。"""
        items = desc["items"]
        payload: dict[str, Any] = {
            "action": "send_message_batch_async",
            "teamId": desc["teamId"],
            "items": items,
            **sender_fields(desc["sender"], self.args.sender_mode),
        }
        async with sem:
            status, body, latency = await self._ops(TEAM_SCOPE, payload)
            ok = self._ok(status, body) and isinstance(body, dict)
            ok_units = 0
            if ok:
                result = body.get("data", {}).get("result")
                if isinstance(result, dict):
                    ok_units = int(result.get("inserted", 0)) + int(
                        result.get("duplicated", 0)
                    )
                    ok = ok_units == len(items) and int(result.get("total", -1)) == len(items)
            self.metrics.record(
                suite,
                ok=ok,
                latency_ms=latency,
                offered_units=len(items),
                ok_units=ok_units if ok else 0,
                error=error_label(status, body),
            )

    async def run_async_publish(self) -> int:
        """按 --msg-rate 匀速发车 send_message_batch_async，返回 2xx 受理成功的消息条数。"""
        target_rate = max(0.001, self.args.msg_rate)
        rate = target_rate * (1.0 + PACED_RATE_HEADROOM)
        total = int(round(rate * self.args.msg_duration))
        if total <= 0:
            return 0
        seats_by_team: list[list[Seat]] = []
        team_ids_present: list[str] = []
        groups: dict[str, list[Seat]] = {team_id: [] for team_id in self.team_ids}
        for seat in self.seats:
            groups[self.seat_team_ids[seat.index]].append(seat)
        for team_id in self.team_ids:
            if groups[team_id]:
                team_ids_present.append(team_id)
                seats_by_team.append(groups[team_id])
        plan = plan_async_batches(
            seats_by_team, team_ids_present, self.run_id, total, self.args.msg_batch_size
        )
        self.metrics.begin("message_async")
        sem = asyncio.Semaphore(max(1, self.args.msg_concurrency))
        loop = asyncio.get_running_loop()
        start = loop.time()
        offered_total = sum(len(desc["items"]) for desc in plan)

        async def send_batch(desc: dict[str, Any]) -> None:
            await self._send_async_batch(desc, "message_async", sem)

        pending: set[asyncio.Task[None]] = set()
        sent = 0
        done_count = 0

        def bump_done(_task: asyncio.Task[None]) -> None:
            nonlocal done_count
            done_count += 1

        async def progress_loop() -> None:
            while True:
                await asyncio.sleep(max(1.0, self.args.progress_interval))
                print(
                    f"[loadtest] message_async 已发车 {done_count}/{len(plan)} 批 ({utc_now_iso()})",
                    flush=True,
                )

        max_pending = max(64, self.args.msg_concurrency * 4)
        progress_task: asyncio.Task[None] | None = None
        if self.args.progress_interval > 0:
            progress_task = asyncio.create_task(progress_loop())
        try:
            for desc in plan:
                delay = start + sent / rate - loop.time()
                if delay > 0:
                    await asyncio.sleep(delay)
                task = asyncio.create_task(send_batch(desc))
                pending.add(task)
                task.add_done_callback(pending.discard)
                task.add_done_callback(bump_done)
                sent += len(desc["items"])
                while len(pending) >= max_pending:
                    await asyncio.wait(pending, return_when=asyncio.FIRST_COMPLETED)
            if pending:
                await asyncio.gather(*pending)
            # 目标窗口尾部的静默时间也计入套件墙钟，避免「首批 t=0 立即发」把吞吐率虚高
            tail = start + self.args.msg_duration - loop.time()
            if tail > 0:
                await asyncio.sleep(tail)
        finally:
            if progress_task is not None:
                progress_task.cancel()
                with suppress(asyncio.CancelledError):
                    await progress_task
        self.metrics.finish("message_async")
        self.metrics.extras(
            "message_async",
            offered_messages=offered_total,
            rate_per_s=target_rate,
            pacing_rate_per_s=rate,
            duration_target_s=self.args.msg_duration,
            batch_size=self.args.msg_batch_size,
            sender_mode=self.args.sender_mode,
            teams=len(team_ids_present),
        )
        return int(self.metrics.summaries().get("message_async", {}).get("ok_units", 0))

    async def wait_async_delivery(
        self, before: dict[str, Any] | None, expected_delivered: int
    ) -> None:
        """轮询 message_fabric_stats，直到本轮消息全部进入 delivered 且无新增积压。"""
        baseline = (before or {}).get("messages") if isinstance(before, dict) else None
        base_pending = int((baseline or {}).get("pending", 0))
        base_failed = int((baseline or {}).get("failed", 0))
        base_dead = int((baseline or {}).get("dead", 0))
        base_delivered = int((baseline or {}).get("delivered", 0))
        deadline = time.perf_counter() + max(1.0, self.args.async_drain_timeout)
        last: dict[str, Any] | None = None
        drained = False
        started = time.perf_counter()
        while True:
            ok, stats = await self._read_fabric_stats()
            if ok and stats:
                last = stats
                msgs = stats.get("messages") or {}
                if (
                    int(msgs.get("delivered", 0)) - base_delivered >= expected_delivered
                    and int(msgs.get("pending", 0)) <= base_pending
                    and int(msgs.get("failed", 0)) <= base_failed
                    and int(msgs.get("dead", 0)) <= base_dead
                ):
                    drained = True
                    break
            if time.perf_counter() >= deadline:
                break
            await asyncio.sleep(1.0)
        waited = round(time.perf_counter() - started, 2)
        self.async_delivery = {
            "baseline_messages": baseline,
            "expected_delivered": expected_delivered,
            "final_messages": (last or {}).get("messages"),
            "delivered_delta": (
                int(((last or {}).get("messages") or {}).get("delivered", 0)) - base_delivered
            ),
            "pending_delta": (
                int(((last or {}).get("messages") or {}).get("pending", 0)) - base_pending
            ),
            "failed_delta": (
                int(((last or {}).get("messages") or {}).get("failed", 0)) - base_failed
            ),
            "dead_delta": int(((last or {}).get("messages") or {}).get("dead", 0)) - base_dead,
            "drained": drained,
            "waited_s": waited,
            "drain_timeout_s": self.args.async_drain_timeout,
            "streams": (last or {}).get("streams"),
        }

    async def verify_async_inbox(self, expected: int) -> None:
        """异步消息收件箱实读对账：按团队游标翻页，核对条数、正文与席位发送者身份。"""
        prefix = format_async_verification_prefix(self.run_id)
        seat_prefix = f"loadtest-seat-{self.run_id}-"
        expect_seat_sender = self.args.sender_mode == "seat"
        found = sender_mismatch = pages = 0
        error: str | None = None
        max_pages = max(100, expected // 200 + 60)
        for team_id in self.team_ids:
            if error is not None:
                break
            cursor: str | None = None
            team_pages = 0
            while team_pages < max_pages:
                body: dict[str, Any] = {"action": "list_inbox", "teamId": team_id, "limit": 200}
                if cursor:
                    body["cursor"] = cursor
                status, resp, _ = await self._ops(TEAM_SCOPE, body)
                if not self._ok(status, resp):
                    error = f"team={team_id} http={status} body={str(resp)[:160]}"
                    break
                result = resp["data"]["result"]
                for entry in result.get("entries") or []:
                    text = str(entry.get("text") or "")
                    if not text.startswith(prefix):
                        continue
                    found += 1
                    from_kind = entry.get("fromMemberKind")
                    from_id = str(entry.get("fromMemberId") or "")
                    if expect_seat_sender:
                        if not (from_kind == "agent" and from_id.startswith(seat_prefix)):
                            sender_mismatch += 1
                    elif from_kind != "human" or from_id != self.args.user_id:
                        sender_mismatch += 1
                pages += 1
                team_pages += 1
                if pages % 100 == 0:
                    print(
                        f"[loadtest] 异步收件箱对账 第 {pages} 页（已见 {found}/{expected}）",
                        flush=True,
                    )
                cursor = result.get("nextCursor")
                if not cursor:
                    break
        self.async_verification = {
            "pages": pages,
            "teams": len(self.team_ids),
            "expected": expected,
            "found": found,
            "missing": expected - found,
            "expected_sender_mode": self.args.sender_mode,
            "sender_mismatch": sender_mismatch,
            "zero_loss": error is None and found == expected and sender_mismatch == 0,
            "error": error,
        }

    # ---- 4. 认领 ----

    async def run_claim(self) -> None:
        if self.args.tasks <= 0:
            return
        base = f"/api/orchestration/teams/{self.team_id}/tasks"
        # 4.1 建任务
        self.metrics.begin("claim_create")
        sem_c = asyncio.Semaphore(max(1, self.args.claim_setup_concurrency))
        task_ids: list[str] = []

        async def create_one(i: int) -> None:
            async with sem_c:
                status, body, latency = await self._orch(
                    base,
                    {"title": f"loadtest {self.run_id} #{i:05d}", "owner": "", "status": "todo"},
                )
                ok = self._ok(status, body)
                self.metrics.record(
                    "claim_create", ok=ok, latency_ms=latency, error=error_label(status, body)
                )
                if ok:
                    task_ids.append(body["data"]["id"])

        await asyncio.gather(*(create_one(i) for i in range(self.args.tasks)))
        self.metrics.finish("claim_create")
        if len(task_ids) != self.args.tasks:
            self.metrics.extras("claim_create", created=len(task_ids), expected=self.args.tasks)

        # 4.2 并发 claim-next：每个席位领一次
        self.metrics.begin("claim")
        sem = asyncio.Semaphore(max(1, self.args.claim_concurrency))
        winners: list[tuple[str, str]] = []  # (task_id, owner)
        empty_responses = 0
        unexpected_errors = 0

        async def claim_next(seat: Seat) -> None:
            nonlocal empty_responses, unexpected_errors
            async with sem:
                status, body, latency = await self._orch(
                    base + "/claim-next", {"owner": seat.owner}
                )
                if self._ok(status, body):
                    task = body["data"]
                    winners.append((str(task["id"]), str(task["owner"])))
                    self.metrics.record("claim", ok=True, latency_ms=latency)
                elif status == 200 and isinstance(body, dict) and body.get("code") == 404:
                    empty_responses += 1
                    self.metrics.record("claim", ok=False, latency_ms=latency, error="404:empty")
                else:
                    unexpected_errors += 1
                    self.metrics.record(
                        "claim", ok=False, latency_ms=latency, error=error_label(status, body)
                    )

        await asyncio.gather(*(claim_next(seat) for seat in self.seats))
        winner_ids = [task_id for task_id, _ in winners]
        valid_owners = {seat.owner for seat in self.seats}
        self.metrics.finish("claim")
        self.metrics.extras(
            "claim",
            winners=len(winners),
            unique_winner_tasks=len(set(winner_ids)),
            duplicate_claims=len(winner_ids) - len(set(winner_ids)),
            empty_responses=empty_responses,
            unexpected_errors=unexpected_errors,
            owner_mismatches=sum(1 for _, owner in winners if owner not in valid_owners),
            zero_conflict=len(winner_ids) == len(set(winner_ids)),
        )

        # 4.3 同一条任务抢领：只允许一个赢家
        if self.args.race_attempts > 0 and task_ids:
            race_status, race_body, _ = await self._orch(
                base, {"title": f"race {self.run_id}", "owner": "", "status": "todo"}
            )
            if self._ok(race_status, race_body):
                race_id = race_body["data"]["id"]
                sem_r = asyncio.Semaphore(max(1, self.args.claim_concurrency))
                race_winners: list[str] = []
                race_codes: Counter[int] = Counter()

                async def race_one(i: int) -> None:
                    async with sem_r:
                        attempt = i % len(self.seats)
                        status, body, _ = await self._orch(
                            f"{base}/{race_id}/claim", {"owner": self.seats[attempt].owner}
                        )
                        code = body.get("code") if isinstance(body, dict) else None
                        race_codes[int(code) if isinstance(code, int) else status] += 1
                        if self._ok(status, body):
                            race_winners.append(self.seats[attempt].owner)

                await asyncio.gather(*(race_one(i) for i in range(self.args.race_attempts)))
                self.metrics.extras(
                    "claim",
                    same_task_race={
                        "attempts": self.args.race_attempts,
                        "winners": len(race_winners),
                        "codes": dict(race_codes),
                        "one_winner": len(race_winners) == 1,
                    },
                )
            else:
                self.metrics.extras(
                    "claim", same_task_race={"error": error_label(race_status, race_body)}
                )

    # ---- 3c. AT6-P3-03 24 小时稳定性 / 泄漏跑测 ----

    def _soak_suite_snapshot(self) -> dict[str, Any]:
        out: dict[str, Any] = {}
        for name, state in self.metrics._suites.items():
            if not name.startswith("soak_"):
                continue
            out[name] = {
                "requests": state.requests,
                "ok_requests": state.ok_requests,
                "offered_units": state.offered_units,
                "ok_units": state.ok_units,
                "failed_units": state.failed_units,
                "errors": dict(state.errors),
            }
        return out

    async def _write_soak_checkpoint(
        self,
        fh: Any,
        sampler: MemorySampler,
        db_conn: Any,
        sample_idx: int,
        soak_started: float,
        duration: float,
        note: str = "",
    ) -> dict[str, Any]:
        loop = asyncio.get_running_loop()
        elapsed = round(loop.time() - soak_started, 2)
        memory_mb = {
            name: (values[-1] if values else None) for name, values in sampler.samples.items()
        }
        pg_connections = None
        pg_db_mb = None
        pg_error = None
        if db_conn is not None:
            try:
                with db_conn.cursor() as cur:
                    cur.execute(
                        "SELECT count(*) FROM pg_stat_activity WHERE datname = current_database()"
                    )
                    pg_connections = int(cur.fetchone()[0])
                    cur.execute("SELECT pg_database_size(current_database())")
                    pg_db_mb = round(int(cur.fetchone()[0]) / (1024 * 1024), 1)
            except Exception as exc:  # noqa: BLE001 - 检查点采样失败不能拖垮 24h 主循环
                pg_error = str(exc)[:160]
        free_gb = round(
            shutil.disk_usage(str(Path.home().anchor or "/")).free / (1024**3), 2
        )
        stats_ok, stats = await self._read_online_stats()
        online = int(stats.get("online", 0)) if stats_ok and isinstance(stats, dict) else None
        fab_ok, fab = await self._read_fabric_stats()
        fab_msgs = (fab or {}).get("messages") if isinstance(fab, dict) else None
        if not isinstance(fab_msgs, dict):
            fab_msgs = None
        line: dict[str, Any] = {
            "ts": utc_now_iso(),
            "sample": sample_idx,
            "elapsed_s": elapsed,
            "progress": round(elapsed / duration, 4) if duration > 0 else 0.0,
            "note": note,
            "memory_mb": memory_mb,
            "pg_connections": pg_connections,
            "pg_db_mb": pg_db_mb,
            "pg_error": pg_error,
            "disk_free_gb": free_gb,
            "online_stats_ok": stats_ok,
            "online": online,
            "fabric_ok": fab_ok,
            "fabric_messages": fab_msgs,
            "suites": self._soak_suite_snapshot(),
        }
        fh.write(json.dumps(line, ensure_ascii=False) + "\n")
        fh.flush()
        return line

    async def _soak_heartbeat_loop(self, duration: float) -> None:
        """24h 稳态心跳：按 2,000 次/秒目标（带 2% 发包余量）分段取批、有界并发。"""
        target_rate = float(self.args.hb_paced_rate)
        if target_rate <= 0 or duration <= 0 or not self.seats:
            return
        rate = target_rate * (1.0 + PACED_RATE_HEADROOM)
        batch_size = max(1, min(int(self.args.hb_batch_size), 1000))
        total_beats = int(round(rate * duration))
        total_batches = int(math.ceil(total_beats / batch_size))
        spacing = batch_size / rate
        loop = asyncio.get_running_loop()
        start = loop.time()
        deadline = start + duration
        sem = asyncio.Semaphore(max(1, min(int(self.args.hb_concurrency), 8)))
        max_pending = 8
        pending: set[asyncio.Task[None]] = set()
        self.metrics.begin("soak_heartbeat")
        sent_beats = 0
        try:
            for idx in range(total_batches):
                due = start + idx * spacing
                delay = due - loop.time()
                if delay > 0:
                    await asyncio.sleep(delay)
                if loop.time() >= deadline:
                    break
                take = min(batch_size, total_beats - sent_beats)
                if take <= 0:
                    break
                batch = build_paced_beat_batch(
                    self.seats, self.team_id, idx * batch_size, take, 30_000_001
                )
                # 与 API 侧规范化同序（instanceKey 升序），并发重叠批次不产生行锁死锁
                batch.sort(key=lambda b: str(b.get("instanceKey") or ""))
                sent_beats += take

                async def send(batch_ref: list[dict[str, Any]] = batch) -> None:
                    payload = {"action": "heartbeat", "beats": batch_ref}
                    async with sem:
                        status, body, latency = await self._ops(HEARTBEAT_SCOPE, payload)
                        ok = self._ok(status, body)
                        self.metrics.record(
                            "soak_heartbeat",
                            ok=ok,
                            latency_ms=latency,
                            offered_units=len(batch_ref),
                            ok_units=len(batch_ref) if ok else 0,
                            error=error_label(status, body),
                        )

                task = asyncio.create_task(send())
                pending.add(task)
                task.add_done_callback(pending.discard)
                while len(pending) >= max_pending:
                    await asyncio.wait(pending, return_when=asyncio.FIRST_COMPLETED)
            if pending:
                await asyncio.gather(*pending)
        finally:
            for task in list(pending):
                task.cancel()
            if pending:
                await asyncio.gather(*pending, return_exceptions=True)
            self.metrics.finish("soak_heartbeat")
            self.metrics.extras(
                "soak_heartbeat",
                target_rate_per_s=target_rate,
                pacing_rate_per_s=round(rate, 2),
                batch_size=batch_size,
                planned_beats=total_beats,
                planned_batches=total_batches,
                sender_mode=self.args.sender_mode,
                duration_target_s=duration,
            )

    async def _soak_message_loop(self, duration: float) -> None:
        """24h 稳态异步消息：低速率事件驱动发布，避免 24 小时存储写爆。"""
        target_rate = float(self.args.soak_msg_rate)
        if target_rate <= 0 or duration <= 0:
            return
        total = int(round(target_rate * duration))
        if total <= 0:
            return
        batch_size = max(1, min(int(self.args.soak_msg_batch_size), 500))
        batches_total = int(math.ceil(total / batch_size))
        spacing = batch_size / target_rate
        groups: dict[str, list[Seat]] = {team_id: [] for team_id in self.team_ids}
        for seat in self.seats:
            groups[self.seat_team_ids[seat.index]].append(seat)
        teams = [(tid, groups[tid]) for tid in self.team_ids if groups[tid]]
        if not teams:
            return
        loop = asyncio.get_running_loop()
        start = loop.time()
        deadline = start + duration
        sem = asyncio.Semaphore(max(1, min(int(self.args.msg_concurrency), 4)))
        pending: set[asyncio.Task[None]] = set()
        self.metrics.begin("soak_message")
        emitted = 0
        seq_base = 0
        try:
            for idx in range(batches_total):
                due = start + idx * spacing
                delay = due - loop.time()
                if delay > 0:
                    await asyncio.sleep(delay)
                if loop.time() >= deadline:
                    break
                take = min(batch_size, total - emitted)
                if take <= 0:
                    break
                team_id, members = teams[idx % len(teams)]
                desc = build_async_batch_at(
                    members,
                    team_id,
                    self.run_id,
                    idx // len(teams),
                    seq_base,
                    batch_size,
                    max_items=take,
                    allow_repeat=True,
                )
                emitted += len(desc["items"])
                seq_base += len(desc["items"])
                task = asyncio.create_task(self._send_async_batch(desc, "soak_message", sem))
                pending.add(task)
                task.add_done_callback(pending.discard)
                while len(pending) >= 16:
                    await asyncio.wait(pending, return_when=asyncio.FIRST_COMPLETED)
            if pending:
                await asyncio.gather(*pending)
        finally:
            for task in list(pending):
                task.cancel()
            if pending:
                await asyncio.gather(*pending, return_exceptions=True)
            self.metrics.finish("soak_message")
            self.metrics.extras(
                "soak_message",
                target_rate_per_s=target_rate,
                batch_size=batch_size,
                planned_messages=total,
                planned_batches=batches_total,
                sender_mode=self.args.sender_mode,
                duration_target_s=duration,
            )

    async def _soak_task_loop(self, duration: float) -> None:
        """24h 稳态任务流：低速创建团队任务并按任务 id 认领，验证队列读写持续可用。"""
        rate = float(self.args.soak_task_rate)
        if rate <= 0 or duration <= 0 or not self.seats or not self.team_ids:
            return
        total_pairs = int(round(rate * duration))
        if total_pairs <= 0:
            return
        spacing = 1.0 / rate
        base = f"/api/orchestration/teams/{self.team_ids[0]}/tasks"
        loop = asyncio.get_running_loop()
        start = loop.time()
        deadline = start + duration
        sem = asyncio.Semaphore(8)
        pending: set[asyncio.Task[None]] = set()
        self.metrics.begin("soak_task_create")
        self.metrics.begin("soak_task_claim")
        sent_pairs = 0
        try:
            for idx in range(total_pairs):
                due = start + idx * spacing
                delay = due - loop.time()
                if delay > 0:
                    await asyncio.sleep(delay)
                if loop.time() >= deadline:
                    break
                sent_pairs += 1

                async def one_pair(pair_idx: int = idx) -> None:
                    seat = self.seats[pair_idx % len(self.seats)]
                    async with sem:
                        status, body, latency = await self._orch(
                            base,
                            {"title": f"soak {self.run_id} #{pair_idx:06d}", "owner": "", "status": "todo"},
                        )
                        ok = self._ok(status, body)
                        self.metrics.record(
                            "soak_task_create",
                            ok=ok,
                            latency_ms=latency,
                            error=error_label(status, body),
                        )
                        if not ok:
                            return
                        try:
                            task_id = str(body["data"]["id"])
                        except (KeyError, TypeError):
                            return
                        status2, body2, latency2 = await self._orch(
                            f"{base}/{task_id}/claim", {"owner": seat.owner}
                        )
                        ok2 = self._ok(status2, body2)
                        self.metrics.record(
                            "soak_task_claim",
                            ok=ok2,
                            latency_ms=latency2,
                            error=error_label(status2, body2),
                        )

                task = asyncio.create_task(one_pair())
                pending.add(task)
                task.add_done_callback(pending.discard)
                while len(pending) >= 16:
                    await asyncio.wait(pending, return_when=asyncio.FIRST_COMPLETED)
            if pending:
                await asyncio.gather(*pending)
        finally:
            for task in list(pending):
                task.cancel()
            if pending:
                await asyncio.gather(*pending, return_exceptions=True)
            self.metrics.finish("soak_task_create")
            self.metrics.finish("soak_task_claim")
            self.metrics.extras(
                "soak_task_create",
                target_rate_per_s=rate,
                planned_pairs=total_pairs,
                duration_target_s=duration,
            )
            self.metrics.extras(
                "soak_task_claim",
                target_rate_per_s=rate,
                planned_pairs=total_pairs,
                duration_target_s=duration,
            )

    async def run_soak(self) -> dict[str, Any]:
        """AT6-P3-03：6 万席 + 稳态心跳/消息/任务连续跑满 --soak-duration 秒。"""
        duration = float(self.args.soak_duration)
        sampler = MemorySampler(self.args.watch_pid, interval_s=2.0)
        sampler.start()
        soak_loops: list[asyncio.Task[None]] = []
        aborted_reason: str | None = None
        soak_elapsed = 0.0
        db_conn = None
        checkpoints: list[dict[str, Any]] = []
        pg_conn_series: list[float] = []
        soak_leak: dict[str, Any] = {}
        if self.args.soak_checkpoint_out:
            checkpoint_path = Path(self.args.soak_checkpoint_out)
        elif self.args.json_out:
            checkpoint_path = Path(self.args.json_out).with_suffix(".checkpoints.jsonl")
        else:
            checkpoint_path = Path(f"soak-{self.run_id}.checkpoints.jsonl")
        checkpoint_path.parent.mkdir(parents=True, exist_ok=True)
        cp_fh = checkpoint_path.open("w", encoding="utf-8")
        try:
            try:
                import psycopg

                dsn = os.environ.get("DATABASE_URL")
                if dsn:
                    db_conn = psycopg.connect(dsn, autocommit=True, connect_timeout=5)
            except Exception:  # noqa: BLE001 - 无 DB 连接也能跑，连接数检查如实记未判定
                db_conn = None
            await self.setup_teams()
            await self.verify_member_pagination()
            await self.run_heartbeat()
            if self.args.tasks > 0:
                await self.run_claim()
            before_stats: dict[str, Any] | None = None
            if self.args.soak_msg_rate > 0:
                _stats_ok, before_stats = await self._read_fabric_stats()
            loop = asyncio.get_running_loop()
            soak_started = loop.time()
            sample_idx = 0
            first_line = await self._write_soak_checkpoint(
                cp_fh, sampler, db_conn, sample_idx, soak_started, duration, note="start"
            )
            checkpoints.append(first_line)
            if first_line.get("pg_connections") is not None:
                pg_conn_series.append(float(first_line["pg_connections"]))
            soak_loops.append(asyncio.create_task(self._soak_heartbeat_loop(duration)))
            if self.args.soak_msg_rate > 0:
                soak_loops.append(asyncio.create_task(self._soak_message_loop(duration)))
            if self.args.soak_task_rate > 0:
                soak_loops.append(asyncio.create_task(self._soak_task_loop(duration)))
            deadline = soak_started + duration
            sample_interval = max(5.0, float(self.args.soak_sample_interval))
            while True:
                remaining = deadline - loop.time()
                if remaining <= 0:
                    break
                await asyncio.sleep(min(sample_interval, remaining))
                sample_idx += 1
                free_gb = shutil.disk_usage(
                    str(Path.home().anchor or "/")
                ).free / (1024**3)
                if free_gb < SOAK_MIN_FREE_DISK_GB:
                    aborted_reason = (
                        f"disk_free_below_{SOAK_MIN_FREE_DISK_GB}GB:{round(free_gb, 2)}"
                    )
                    break
                line = await self._write_soak_checkpoint(
                    cp_fh, sampler, db_conn, sample_idx, soak_started, duration
                )
                checkpoints.append(line)
                if line.get("pg_connections") is not None:
                    pg_conn_series.append(float(line["pg_connections"]))
            if aborted_reason:
                for task in soak_loops:
                    task.cancel()
                await asyncio.gather(*soak_loops, return_exceptions=True)
            else:
                await asyncio.gather(*soak_loops)
            soak_elapsed = round(loop.time() - soak_started, 2)
            final_line = await self._write_soak_checkpoint(
                cp_fh,
                sampler,
                db_conn,
                sample_idx + 1,
                soak_started,
                duration,
                note="final",
            )
            checkpoints.append(final_line)
            if final_line.get("pg_connections") is not None:
                pg_conn_series.append(float(final_line["pg_connections"]))
            expected_ok = 0
            if self.args.soak_msg_rate > 0:
                expected_ok = int(
                    self.metrics.summaries().get("soak_message", {}).get("ok_units", 0)
                )
                if expected_ok > 0:
                    await self.wait_async_delivery(before_stats, expected_ok)
                if self.async_delivery is not None:
                    self.async_delivery["publish_ok_units"] = expected_ok
                if expected_ok > 0 and not self.args.no_verify_inbox:
                    await self.verify_async_inbox(expected_ok)
            stats_ok, stats = await self._read_online_stats()
            online = int(stats.get("online", 0)) if isinstance(stats, dict) else None
            self.online_verification = {
                "expected_online": len(self.seats),
                "server_stats_ok": stats_ok,
                "server_stats": stats,
                "online": online,
                "keepalive_rounds": 0,
                "keepalive_interval_s": self.args.hb_interval,
                "all_online": online is not None and online >= len(self.seats),
            }
            summaries = self.metrics.summaries()
            total_req = sum(int(s.get("requests", 0)) for s in summaries.values())
            ok_req = sum(int(s.get("ok_requests", 0)) for s in summaries.values())
            failed_req = total_req - ok_req
            error_rate = round(failed_req / total_req, 6) if total_req > 0 else 1.0
            mem_analysis: dict[str, Any] = {}
            for name, values in sampler.samples.items():
                if values:
                    mem_analysis[name] = analyze_soak_series(values, min_samples=30)
            conn_analysis = analyze_soak_series(
                pg_conn_series,
                warmup_ratio=0.25,
                abs_floor=SOAK_CONNECTION_LEAK_DELTA,
                ratio=0.0,
                min_samples=12,
            )
            if not pg_conn_series:
                conn_analysis = {
                    "samples": 0,
                    "status": "insufficient",
                    "leaked": False,
                    "note": "未取得 pg_stat_activity 采样（DATABASE_URL 不可用）",
                }
            online_series = [
                int(c["online"]) for c in checkpoints if isinstance(c.get("online"), int)
            ]
            disk_series = [
                float(c["disk_free_gb"])
                for c in checkpoints
                if isinstance(c.get("disk_free_gb"), (int, float))
            ]
            soak_leak = {
                "duration_target_s": duration,
                "duration_actual_s": soak_elapsed,
                "checkpoint_samples": len(checkpoints),
                "checkpoint_path": str(checkpoint_path),
                "aborted_reason": aborted_reason,
                "duration_met": aborted_reason is None and soak_elapsed >= duration,
                "error_rate": error_rate,
                "requests_total": total_req,
                "requests_failed": failed_req,
                "error_rate_under_0_1pct": total_req > 0 and error_rate < SOAK_MAX_ERROR_RATE,
                "memory_leak_analysis": mem_analysis,
                "memory_leak_suspected": any(bool(v.get("leaked")) for v in mem_analysis.values()),
                "connections_leak_analysis": conn_analysis,
                "connections_leak_suspected": bool(conn_analysis.get("leaked")),
                "pg_connections_max": max(pg_conn_series) if pg_conn_series else None,
                "pg_connections_final": pg_conn_series[-1] if pg_conn_series else None,
                "online_min": min(online_series) if online_series else None,
                "online_final": online_series[-1] if online_series else None,
                "disk_free_gb_min": min(disk_series) if disk_series else None,
                "disk_free_gb_final": disk_series[-1] if disk_series else None,
                "disk_headroom_ok": bool(disk_series)
                and min(disk_series) >= SOAK_MIN_FREE_DISK_GB
                and aborted_reason is None,
            }
            if self.args.dissolve_on_exit:
                await self.dissolve()
        finally:
            for task in soak_loops:
                if not task.done():
                    task.cancel()
            if soak_loops:
                await asyncio.gather(*soak_loops, return_exceptions=True)
            cp_fh.close()
            if db_conn is not None:
                with suppress(Exception):
                    db_conn.close()
            await self.client.aclose()
            await sampler.stop()
        config = {
            "seats": self.args.seats,
            "hb_rounds": self.args.hb_rounds,
            "hb_batch_size": self.args.hb_batch_size,
            "sender_mode": self.args.sender_mode,
            "hb_interval": self.args.hb_interval,
            "tasks": self.args.tasks,
            "claim_concurrency": self.args.claim_concurrency,
            "race_attempts": self.args.race_attempts,
            "team_count": len(self.team_ids),
            "team_layout": self.team_layout,
            "federated_layout": self.federated_layout,
            "hb_paced_rate": getattr(self.args, "hb_paced_rate", 0.0),
            "hb_paced_duration": getattr(self.args, "hb_paced_duration", 0.0),
            "soak_duration": duration,
            "soak_hb_rate": self.args.hb_paced_rate,
            "soak_msg_rate": self.args.soak_msg_rate,
            "soak_msg_batch_size": self.args.soak_msg_batch_size,
            "soak_task_rate": self.args.soak_task_rate,
            "soak_sample_interval": self.args.soak_sample_interval,
        }
        return {
            "meta": {
                "tool": "at6-p0-02-loadtest-agent-team",
                "mode": "soak",
                "run_id": self.run_id,
                "started_at": self.started_at,
                "finished_at": utc_now_iso(),
                "total_duration_s": round(time.perf_counter() - self._t0, 2),
                "api_url": self.api_url,
                "api_urls": self.api_urls,
                "orchestration_url": self.orch_url,
                "team_id": self.team_id,
                "team_ids": self.team_ids,
                "team_layout": self.team_layout,
                "federated_layout": self.federated_layout,
                "seats": self.args.seats,
                "config": config,
            },
            "suites": self.metrics.summaries(),
            "inbox_verification": self.inbox_verification,
            "async_delivery": self.async_delivery,
            "async_verification": self.async_verification,
            "online_verification": self.online_verification,
            "pagination_verification": self.pagination_verification,
            "memory": sampler.summary(),
            "soak": soak_leak,
        }

    # ---- 收尾 ----

    async def dissolve(self) -> None:
        team_ids = list(self.team_ids) or ([self.team_id] if self.team_id else [])
        if not team_ids:
            return
        dissolved = 0
        for team_id in team_ids:
            status, body, _ = await self._ops(
                TEAM_SCOPE, {"action": "dissolve", "teamId": team_id, "confirm": True}
            )
            if self._ok(status, body):
                dissolved += 1
        self.metrics.extras(
            "setup",
            dissolved=dissolved == len(team_ids),
            dissolved_teams=dissolved,
            dissolve_total=len(team_ids),
        )

    async def run(self) -> dict[str, Any]:
        if float(getattr(self.args, "soak_duration", 0.0) or 0.0) > 0:
            return await self.run_soak()
        sampler = MemorySampler(self.args.watch_pid)
        sampler.start()
        keepalive_task: asyncio.Task[None] | None = None
        try:
            await self.setup_teams()
            await self.verify_member_pagination()
            await self.run_heartbeat()
            if self.args.hb_interval > 0:
                self.metrics.begin("heartbeat_keepalive")
                keepalive_task = asyncio.create_task(self._heartbeat_keepalive_loop())
            try:
                await self.run_heartbeat_paced()
                if self.args.message_mode in ("legacy", "both"):
                    await self.run_p2p()
                    await self.run_broadcast()
                    if not self.args.no_verify_inbox:
                        await self.verify_inbox()
                if (
                    self.args.message_mode in ("async", "both")
                    and self.args.msg_rate > 0
                    and self.args.msg_duration > 0
                ):
                    _stats_ok, before_stats = await self._read_fabric_stats()
                    expected_ok = await self.run_async_publish()
                    if expected_ok > 0:
                        await self.wait_async_delivery(before_stats, expected_ok)
                    if self.async_delivery is not None:
                        self.async_delivery["publish_ok_units"] = expected_ok
                    if expected_ok > 0 and not self.args.no_verify_inbox:
                        await self.verify_async_inbox(expected_ok)
                if self.args.tasks > 0:
                    await self.run_claim()
            finally:
                if keepalive_task is not None:
                    keepalive_task.cancel()
                    with suppress(asyncio.CancelledError):
                        await keepalive_task
                    self.metrics.finish("heartbeat_keepalive")
                    self.metrics.extras(
                        "heartbeat_keepalive",
                        rounds=self.keepalive_rounds,
                        interval_s=self.args.hb_interval,
                    )
            stats_ok, stats = await self._read_online_stats()
            online = int(stats.get("online", 0)) if isinstance(stats, dict) else None
            self.online_verification = {
                "expected_online": len(self.seats),
                "server_stats_ok": stats_ok,
                "server_stats": stats,
                "online": online,
                "keepalive_rounds": self.keepalive_rounds,
                "keepalive_interval_s": self.args.hb_interval,
                "all_online": online is not None and online >= len(self.seats),
            }
            if self.args.dissolve_on_exit:
                await self.dissolve()
        finally:
            if keepalive_task is not None and not keepalive_task.done():
                keepalive_task.cancel()
                with suppress(asyncio.CancelledError):
                    await keepalive_task
            await self.client.aclose()
            await sampler.stop()
        config = {
            "seats": self.args.seats,
            "hb_rounds": self.args.hb_rounds,
            "hb_batch_size": self.args.hb_batch_size,
            "p2p_rate": self.args.p2p_rate,
            "p2p_duration": self.args.p2p_duration,
            "sender_mode": self.args.sender_mode,
            "broadcast_mode": self.args.broadcast_mode,
            "broadcast_batch_size": self.args.broadcast_batch_size,
            "broadcast_concurrency": self.args.broadcast_concurrency,
            "hb_interval": self.args.hb_interval,
            "tasks": self.args.tasks,
            "claim_concurrency": self.args.claim_concurrency,
            "race_attempts": self.args.race_attempts,
            "team_count": len(self.team_ids),
            "team_layout": self.team_layout,
            "federated_layout": self.federated_layout,
            "hb_paced_rate": getattr(self.args, "hb_paced_rate", 0.0),
            "hb_paced_duration": getattr(self.args, "hb_paced_duration", 0.0),
            "message_mode": self.args.message_mode,
            "msg_rate": self.args.msg_rate,
            "msg_duration": self.args.msg_duration,
            "msg_batch_size": self.args.msg_batch_size,
            "msg_concurrency": self.args.msg_concurrency,
        }
        return {
            "meta": {
                "tool": "at6-p0-02-loadtest-agent-team",
                "run_id": self.run_id,
                "started_at": self.started_at,
                "finished_at": utc_now_iso(),
                "total_duration_s": round(time.perf_counter() - self._t0, 2),
                "api_url": self.api_url,
                "api_urls": self.api_urls,
                "orchestration_url": self.orch_url,
                "team_id": self.team_id,
                "team_ids": self.team_ids,
                "team_layout": self.team_layout,
                "federated_layout": self.federated_layout,
                "seats": self.args.seats,
                "config": config,
            },
            "suites": self.metrics.summaries(),
            "inbox_verification": self.inbox_verification,
            "async_delivery": self.async_delivery,
            "async_verification": self.async_verification,
            "online_verification": self.online_verification,
            "pagination_verification": self.pagination_verification,
            "memory": sampler.summary(),
        }


def render_markdown(report: dict[str, Any]) -> str:
    """把报告 dict 渲染成可粘贴进验收文档的 Markdown 摘要。"""
    meta = report.get("meta", {})
    suites = report.get("suites", {})
    config = meta.get("config") or {}
    team_ids = meta.get("team_ids") or []
    team_note = (
        f"{len(team_ids)} 个团队（首个 `{meta.get('team_id')}`）"
        if len(team_ids) > 1
        else f"`{meta.get('team_id')}`"
    )
    lines = [
        "# Agent Team 席位压测基线报告",
        "",
        f"- 运行标识：`{meta.get('run_id')}`",
        f"- 时间：{meta.get('started_at')} → {meta.get('finished_at')}（{meta.get('total_duration_s')} 秒）",
        f"- 席位规模：{meta.get('seats')}；团队：{team_note}",
        f"- 发送者模式：{config.get('sender_mode', 'human')}；广播模式：{config.get('broadcast_mode', 'single')}"
        f"（每批 {config.get('broadcast_batch_size', 500)} 条）；心跳续期间隔：{config.get('hb_interval', 0)} 秒",
        "",
        "| 套件 | 成功/应发 | 失败率 | 墙钟(秒) | 吞吐(单位/秒) | 延迟 p50 / p95 / p99 (ms) | 错误 |",
        "| --- | --- | --- | --- | --- | --- | --- |",
    ]
    for name, suite in suites.items():
        lat = suite.get("latency_ms", {})
        lines.append(
            "| {name} | {ok}/{offered} | {loss:.2%} | {dur} | {tp} | {p50} / {p95} / {p99} | {err} |".format(
                name=name,
                ok=suite.get("ok_units", 0),
                offered=suite.get("offered_units", 0),
                loss=float(suite.get("loss_rate", 0.0)),
                dur=suite.get("duration_s", 0),
                tp=suite.get("throughput_per_s", 0),
                p50=lat.get("p50_ms", 0),
                p95=lat.get("p95_ms", 0),
                p99=lat.get("p99_ms", 0),
                err=json.dumps(suite.get("errors", {}), ensure_ascii=False),
            )
        )
    verify = report.get("inbox_verification") or {}
    if verify:
        lines += [
            "",
            f"- 收件箱对账：点对点 {verify.get('found_p2p')}/{verify.get('expected_p2p')}，"
            f"广播 {verify.get('found_broadcast')}/{verify.get('expected_broadcast')}，"
            f"席位身份条目 {verify.get('agent_sender_entries', 0)}，"
            f"发送者不符 {verify.get('sender_mismatch', 0)}，"
            f"零丢失={verify.get('zero_loss')}",
        ]
    online = report.get("online_verification") or {}
    if online:
        stats = online.get("server_stats") or {}
        lines += [
            f"- 在线核验：服务端在线 {online.get('online')} / 期望 ≥{online.get('expected_online')}，"
            f"续期轮数 {online.get('keepalive_rounds', 0)}，全员在线={online.get('all_online')}"
            f"（服务端读数 total={stats.get('total')} online={stats.get('online')}）",
        ]
    mem = report.get("memory") or {}
    if mem:
        lines += ["", "## 内存（常驻内存峰值）", ""]
        for name, item in mem.items():
            if isinstance(item, dict) and "peak_mb" in item:
                lines.append(
                    f"- {name}：起 {item.get('start_mb')} MB → 止 {item.get('end_mb')} MB，峰值 {item.get('peak_mb')} MB"
                )
    soak = report.get("soak") or {}
    if soak:
        conn = soak.get("connections_leak_analysis") or {}
        lines += [
            "",
            "## 稳定性跑测（soak）",
            "",
            f"- 目标 {soak.get('duration_target_s')} 秒，实测 {soak.get('duration_actual_s')} 秒，"
            f"跑满={soak.get('duration_met')}，检查点 {soak.get('checkpoint_samples')} 份，"
            f"中止原因={soak.get('aborted_reason')}",
            f"- 错误率：失败 {soak.get('requests_failed')} / 总请求 {soak.get('requests_total')} = "
            f"{float(soak.get('error_rate', 0.0)):.4%}（达标 <0.1%：{soak.get('error_rate_under_0_1pct')}）",
            f"- 疑似内存泄漏={soak.get('memory_leak_suspected')}；PG 连接前/后中位数 "
            f"{conn.get('first_half_median')} → {conn.get('last_half_median')}（增长 {conn.get('growth')}，"
            f"阈值 {conn.get('threshold')}，疑似泄漏={soak.get('connections_leak_suspected')}）",
            f"- 在线最低 {soak.get('online_min')}、末值 {soak.get('online_final')}；"
            f"磁盘剩余最低 {soak.get('disk_free_gb_min')} GB（安全线 ≥10 GB，达标={soak.get('disk_headroom_ok')}）",
        ]
    return "\n".join(lines) + "\n"


def main(argv: Sequence[str] | None = None) -> int:
    args = parse_args(argv)
    runner = LoadTestRunner(args)
    try:
        report = asyncio.run(runner.run())
    except Exception as exc:  # noqa: BLE001 - CLI 顶层兜底要给出可读原因
        print(f"[loadtest] 失败: {exc}", flush=True)
        return 1
    if args.json_out:
        out = Path(args.json_out)
        out.parent.mkdir(parents=True, exist_ok=True)
        out.write_text(json.dumps(report, ensure_ascii=False, indent=2), encoding="utf-8")
    if args.md_out:
        md = Path(args.md_out)
        md.parent.mkdir(parents=True, exist_ok=True)
        md.write_text(render_markdown(report), encoding="utf-8")
    print(render_markdown(report), flush=True)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
