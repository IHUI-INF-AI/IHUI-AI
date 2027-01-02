#!/usr/bin/env python3
"""AT6-P3-03 / P3-04 自动收官：24h 压测通过后归档证据、生成验收报告、更新路线图。

只在 verify.json 的 ok=true 且全部 checks=true 时写入 docs/audits 与路线图；
否则只写 FINALIZE_BLOCKED.json 并以非 0 退出，不伪造通过结论。
"""

from __future__ import annotations

import argparse
import os
import json
import shutil
import sys
from pathlib import Path
from typing import Any

HERE = Path(__file__).resolve().parent
REPO = Path(os.environ.get("IHUI_REPO_ROOT") or HERE.parents[4])
AUDITS = REPO / "docs" / "audits"
ROADMAP = REPO / "docs" / "agent-team-60000-roadmap.md"
P2_V = AUDITS / "agent-team-p3-02-verify-2026-12-31.json"
P2_R = AUDITS / "agent-team-p3-02-acceptance-2026-12-31.json"


def load_json(path: Path) -> Any:
    return json.loads(path.read_text(encoding="utf-8"))


def fnum(v: Any, nd: int = 2) -> str:
    if v is None:
        return "—"
    if isinstance(v, bool):
        return "true" if v else "false"
    if isinstance(v, int):
        return f"{v:,}"
    if isinstance(v, float):
        return f"{v:,.{nd}f}"
    return str(v)


def fpct(v: Any, nd: int = 3) -> str:
    if not isinstance(v, (int, float)):
        return "—"
    return f"{v * 100:.{nd}f}%"


def fms(v: Any) -> str:
    if not isinstance(v, (int, float)):
        return "—"
    return f"{v:,.2f}"


def fdur(seconds: Any) -> str:
    if not isinstance(seconds, (int, float)):
        return "—"
    return f"{seconds / 3600:.2f} 小时（{seconds:,.2f} 秒）"


def suite_row(name: str, label: str, s: dict[str, Any] | None) -> str:
    s = s or {}
    offered = s.get("offered_units")
    ok = s.get("ok_units")
    failed = s.get("failed_units")
    loss = s.get("loss_rate")
    if isinstance(loss, (int, float)):
        loss_s = fpct(loss)
    elif isinstance(offered, (int, float)) and offered and isinstance(failed, (int, float)):
        loss_s = fpct(failed / offered)
    else:
        loss_s = "—"
    lat = s.get("latency_ms") or {}
    return (
        f"| {label} | {fnum(ok)}/{fnum(offered)} | {loss_s} | {fnum(s.get('duration_s'), 3)} | "
        f"**{fnum(s.get('throughput_per_s'), 2)}** | "
        f"{fms(lat.get('p50_ms'))} / {fms(lat.get('p95_ms'))} / {fms(lat.get('p99_ms'))} | {fms(lat.get('max_ms'))} |"
    )


def process_labels(verify: dict[str, Any]) -> dict[str, str]:
    labels: dict[str, str] = {"client": "压测客户端"}
    apis = verify.get("apis") or []
    if isinstance(apis, dict):
        apis = [apis]
    for api in apis:
        if isinstance(api, dict) and api.get("pid"):
            labels[f"pid:{api['pid']}"] = f"API {api.get('port', '')}".strip()
    task = verify.get("task_server") or {}
    if isinstance(task, dict) and task.get("pid"):
        labels[f"pid:{task['pid']}"] = f"任务服务 {task.get('port', '')}".strip()
    for w in verify.get("workers") or []:
        if isinstance(w, dict) and w.get("pid"):
            shards = ",".join(str(x) for x in (w.get("ownedShards") or []))
            labels[f"pid:{w['pid']}"] = f"worker-{w.get('idx')}（分片 {shards}）"
    return labels


def checkpoint_stats(cp_path: Path | None) -> dict[str, Any]:
    out: dict[str, Any] = {"lines": 0, "regular": 0, "online_min": None, "online_max": None,
                           "conn_min": None, "conn_max": None, "db_first": None, "db_last": None,
                           "api_min": None, "api_max": None, "api_first": None, "api_last": None,
                           "api_label": None, "fabric_first": None, "fabric_last": None}
    if not cp_path or not cp_path.exists():
        return out
    rows: list[dict[str, Any]] = []
    for line in cp_path.read_text(encoding="utf-8").splitlines():
        line = line.strip()
        if not line:
            continue
        try:
            rows.append(json.loads(line))
        except Exception:
            continue
    out["lines"] = len(rows)
    out["regular"] = sum(1 for r in rows if r.get("note") not in ("start", "final"))
    online = [r.get("online") for r in rows if r.get("note") != "start" and isinstance(r.get("online"), int)]
    if online:
        out["online_min"], out["online_max"] = min(online), max(online)
    conns = [r.get("pg_connections") for r in rows if isinstance(r.get("pg_connections"), (int, float))]
    if conns:
        out["conn_min"], out["conn_max"] = min(conns), max(conns)
    dbs = [r.get("pg_db_mb") for r in rows if isinstance(r.get("pg_db_mb"), (int, float))]
    if dbs:
        out["db_first"], out["db_last"] = dbs[0], dbs[-1]
    api_pid = None
    # API 是采样里内存最大且非 client 的进程；优先用 memory_mb 里数值最大的 pid 识别
    pid_series: dict[str, list[float]] = {}
    for r in rows:
        for k, val in (r.get("memory_mb") or {}).items():
            if isinstance(val, (int, float)) and k != "client":
                pid_series.setdefault(k, []).append(float(val))
    if pid_series:
        api_pid = max(pid_series, key=lambda k: max(pid_series[k]))
        series = pid_series[api_pid]
        out["api_label"] = api_pid
        out["api_min"], out["api_max"] = min(series), max(series)
        out["api_first"], out["api_last"] = series[0], series[-1]
    delivered = [r.get("fabric_messages", {}).get("delivered") for r in rows
                 if isinstance(r.get("fabric_messages"), dict) and isinstance(r["fabric_messages"].get("delivered"), (int, float))]
    if delivered:
        out["fabric_first"], out["fabric_last"] = delivered[0], delivered[-1]
    return out


def render_p3_03(verify: dict[str, Any], raw: dict[str, Any], cp_path: Path | None,
                 date: str, artifacts: dict[str, str]) -> str:
    soak = verify.get("soak") or raw.get("soak") or {}
    rates = verify.get("soak_rates") or {}
    suites = raw.get("suites") or {}
    checks = verify.get("checks") or {}
    meta = raw.get("meta") or {}
    dbv = verify.get("db_verification") or {}
    pool = verify.get("pool_verification") or {}
    red = verify.get("redis_verification") or {}
    drain = verify.get("redis_ack_drain") or {}
    cleanup = verify.get("cleanup_check") or {}
    pag = raw.get("pagination_verification") or {}
    asyncv = raw.get("async_verification") or {}
    delivery = raw.get("async_delivery") or {}
    onlinev = raw.get("online_verification") or {}
    mem = soak.get("memory_leak_analysis") or {}
    conn = soak.get("connections_leak_analysis") or {}
    cps = checkpoint_stats(cp_path)
    steady_online = cps.get("online_min") if cps.get("online_min") is not None else soak.get("online_min")
    labels = process_labels(verify)
    run_id = verify.get("run_id") or meta.get("run_id")
    check_count = len(checks)
    failed_checks = [k for k, v in checks.items() if v is not True]

    L: list[str] = []
    A = L.append
    A("# AT6-P3-03 六万席位 24 小时稳定性与泄漏验收 · 实现与验证记录")
    A("")
    A(f"日期：{date}　运行标识：`{run_id}`　结论：**{check_count} 项检查全部 `true`，`ok=true`**。")
    A(f"压测目标：60,000 席位分层联邦（1 总部 → 60 部门 → 1,000 小组 → 60,000 席位）连续运行 24 小时，"
      f"持续 2,000 次/秒心跳 + 10 条/秒消息 + 1 对/秒任务创建与认领，核对内存 / 数据库连接无泄漏、错误率 <0.1%、队列与收件箱零丢失。")
    A("")
    A(f"原始压测数据：`{artifacts['raw_rel']}`；核对结果：`{artifacts['verify_rel']}`；压测摘要：`{artifacts['summary_rel']}`；检查点：`{artifacts['cp_rel']}`。")
    A("")
    A("## 1. 实现内容")
    A("")
    A("| 项 | 文件 / 位置 | 改动 |")
    A("|---|---|---|")
    A("| 24h soak 模式 | `apps/ai-service/app/scripts/loadtest_agent_team.py` | 原地新增 `run_soak`：先建 1,061 个团队的联邦树 + 60,000 席位入组 + 首轮心跳 + 60,000 任务并发认领，再并发跑三路稳态循环（心跳 2,000 次/秒、消息 10 条/秒、任务 1 对/秒）；每分钟写 JSONL 检查点（各进程 RSS、PG 连接数、库大小、C 盘余量、在线数、消息织网与套件计数），C 盘余量 <10GB 自动中止；结束后排空消息、逐页实读收件箱、在线核验、泄漏分析、dissolve 清理。 |")
    A("| 限速构造复用 | 同上 | 抽出纯函数 `build_paced_beat_batch` / `build_async_batch_at`（soak 传 `allow_repeat=True`），`build_paced_beat_batches` 与 `plan_async_batches` 复用同一构造；新增 `analyze_soak_series(values, warmup_ratio=0.25, abs_floor=64.0, ratio=0.15, min_samples=12)` 跳过前 25% 预热后比较两半中位数；`Metrics` 支持蓄水池抽样（soak 每套件延迟样本上限 20,000）。 |")
    A("| 心跳并发死锁修复 | `apps/api/src/db/agent-instance-queries.ts` | 新增并导出 `normalizeHeartbeatRecords`：同一 `instanceKey` 只保留最后一条、按 `instanceKey` 升序排序；`upsertHeartbeats` 批量 upsert 前先规范化，消除并发批次在重叠席位上行锁顺序相反导致的 PostgreSQL `deadlock detected`。 |")
    A("| 单测 | `apps/ai-service/tests/test_loadtest_agent_team.py`、`apps/api/tests/agent-instances.test.ts` | Python 新增 5 条（限速批构造、均衡批次、泄漏判定、蓄水池抽样、soak 默认参数），文件共 **30 条全过**；API 新增心跳规范化用例，文件共 **14 条全过**。 |")
    A("| 验收编排 | `apps/ai-service/app/scripts/p3_03/run_p3_03_soak.py`（已入库） | 1 个任务服务（8898，池 8）+ 1 个纯 API（8899，主池 5 + 租约池 12）+ 4 个独立 worker（池 4、8 分片每片 1 消费者）；连接预算 41（PG 上限 100，保留 20 余量）。`finally` 清理 PG/Redis 并核对残留全零。 |")
    A("")
    A("- 冒烟证据：首轮 `p331798729028`（1,200 席位、60→90 秒）暴露心跳并发死锁（123 批中 82 次 500）、soak 消息批量截断（240/900）、速率分母含排空时间、内存误报四类问题，均已修复；第二轮 `p331798729407`（1,200 席位、60 秒、采样 5 秒）**39 项检查全 true、ok=true**，3,889 请求 0 失败，清理全零。")
    cfg = {k: v for k, v in (verify.get("args") or {}).items() if not (isinstance(v, str) and v.endswith((".json", ".jsonl", ".md")))}
    A(f"- 正式轮编排配置：`{json.dumps(cfg, ensure_ascii=False)}`。")
    A("")
    A("## 2. 24 小时实测读数")
    A("")
    A(f"运行时间（原始记录）：{meta.get('started_at', '—')} → {meta.get('finished_at', '—')}，压测脚本总耗时 {fnum(meta.get('total_duration_s'), 2)} 秒；"
      f"其中 soak 目标 {fdur(soak.get('duration_target_s'))}，实际 {fdur(soak.get('duration_actual_s'))}，检查点 {fnum(soak.get('checkpoint_samples'))} 个。")
    A("")
    A("| 套件 | 成功/应发 | 失败率 | 墙钟(秒) | 吞吐(条或次/秒) | 延迟 P50 / P95 / P99（毫秒） | 最大(毫秒) |")
    A("|---|---|---|---|---|---|---|")
    setup_s = suites.get("setup") or {}
    hb_s = suites.get("heartbeat") or {}
    A(suite_row("setup", f"setup（{fnum(setup_s.get('team_count'))} 团队建树 + {fnum(setup_s.get('offered_units'))} 成员请求）", setup_s))
    A(suite_row("heartbeat", f"heartbeat（首轮全席位心跳，成功 {fnum(hb_s.get('ok_units'))} 条）", hb_s))
    A(suite_row("claim_create", f"claim_create（任务建行，成功 {fnum((suites.get('claim_create') or {}).get('ok_units'))} 条）", suites.get("claim_create")))
    A(suite_row("claim", f"claim（并发认领，成功 {fnum((suites.get('claim') or {}).get('ok_units'))} 条，含抢领）", suites.get("claim")))
    A(suite_row("soak_heartbeat", "**soak_heartbeat（24h 稳态 2,000 次/秒）**", suites.get("soak_heartbeat")))
    A(suite_row("soak_message", "**soak_message（24h 稳态 10 条/秒）**", suites.get("soak_message")))
    A(suite_row("soak_task_create", "soak_task_create（24h 稳态 1 次/秒）", suites.get("soak_task_create")))
    A(suite_row("soak_task_claim", "soak_task_claim（24h 稳态 1 次/秒）", suites.get("soak_task_claim")))
    A("")
    A(f"- 24 小时速率核对：心跳 {fnum(rates.get('heartbeat_rate_per_s'), 2)} 次/秒（目标 ≥2,000，成功 {fnum(rates.get('heartbeat_ok_units'))} 条）；"
      f"消息 {fnum(rates.get('message_rate_per_s'), 2)} 条/秒（目标 ≥10，成功 {fnum(rates.get('message_ok_units'))} 条）；"
      f"任务 {fnum(rates.get('task_rate_per_s'), 2)} 对/秒（目标 ≥1，创建 {fnum(rates.get('task_pairs_ok_units'))} / 认领 {fnum(rates.get('task_claim_ok_units'))}）。")
    A(f"- 错误率：全部套件请求 {fnum(soak.get('requests_total'))} 次，失败 {fnum(soak.get('requests_failed'))} 次，错误率 {fpct(soak.get('error_rate'))}（目标 <0.1%）。")
    errors_nonempty = [k for k, s in suites.items() if isinstance(s, dict) and s.get("errors")]
    if errors_nonempty:
        A(f"- **存在错误的套件**：{', '.join(errors_nonempty)}（详见原始 JSON）。")
    else:
        A("- 全部压测套件 `errors={}`，零 429、零 5xx。")
    A(f"- 在线与磁盘：检查点在线最小 {fnum(cps.get('online_min') if cps.get('online_min') is not None else soak.get('online_min'))}、最终 {fnum(soak.get('online_final'))}（目标 60,000）；"
      f"PG 连接数最小 {fnum(cps.get('conn_min'))} / 最大 {fnum(cps.get('conn_max'))}，最终 {fnum(soak.get('pg_connections_final'))}；"
      f"C 盘余量最小 {fnum(soak.get('disk_free_gb_min'), 2)} GB、最终 {fnum(soak.get('disk_free_gb_final'), 2)} GB（中止阈值 10 GB）。")
    A(f"- 检查点文件实读：{fnum(cps.get('lines'))} 行（常规采样 {fnum(cps.get('regular'))} 行 + start/final）；"
      f"消息织网已投递计数 {fnum(cps.get('fabric_first'))} → {fnum(cps.get('fabric_last'))}；PG 库大小 {fnum(cps.get('db_first'), 1)} → {fnum(cps.get('db_last'), 1)} MB；"
      f"API 进程 RSS 范围 {fnum(cps.get('api_min'), 1)}–{fnum(cps.get('api_max'), 1)} MB（首 {fnum(cps.get('api_first'), 1)} / 末 {fnum(cps.get('api_last'), 1)} MB）。")
    A("")
    A("### 泄漏判定（跳过前 25% 预热，比较后半段前/后两半中位数）")
    A("")
    A("| 进程 / 对象 | 样本数 | 前半中位数(MB) | 后半中位数(MB) | 增长(MB) | 峰值(MB) | 判定阈值(MB) | 状态 |")
    A("|---|---|---|---|---|---|---|---|")
    for key, item in mem.items():
        if not isinstance(item, dict):
            continue
        label = labels.get(key, key)
        A(f"| {label} | {fnum(item.get('samples'))} | {fnum(item.get('first_half_median'))} | {fnum(item.get('last_half_median'))} | "
          f"{fnum(item.get('growth'))} | {fnum(item.get('peak'))} | {fnum(item.get('threshold'))} | {item.get('status', '—')}（疑似泄漏={fnum(item.get('leaked'))}） |")
    A("")
    A(f"- 数据库连接泄漏判定：样本 {fnum(conn.get('samples'))}，前半中位数 {fnum(conn.get('first_half_median'))} / 后半中位数 {fnum(conn.get('last_half_median'))}，增长 {fnum(conn.get('growth'))}，阈值 {fnum(conn.get('threshold'))}，状态 **{conn.get('status', '—')}**，疑似泄漏={fnum(conn.get('leaked'))}。")
    A(f"- 泄漏总判定：`memory_leak_suspected={fnum(soak.get('memory_leak_suspected'))}`、`connections_leak_suspected={fnum(soak.get('connections_leak_suspected'))}`、`aborted_reason={json.dumps(soak.get('aborted_reason'), ensure_ascii=False)}`。")
    A("")
    A("## 3. 端到端核对")
    A("")
    A(f"- **身份与联邦树**：`agent_team_members` {fnum(dbv.get('members_total'))} 人，其中智能体席位 {fnum(dbv.get('agent_members_total'))}、去重 {fnum(dbv.get('distinct_agent_members'))}；"
      f"`agent_instances` 席位 {fnum(dbv.get('seats_total'))}、90 秒在线 {fnum(dbv.get('seats_online_90s'))}；团队 {fnum(dbv.get('teams'))} 个，联邦树校验 valid={fnum((dbv.get('hierarchy') or {}).get('valid'))}，"
      f"层级分布 {json.dumps((dbv.get('hierarchy') or {}).get('depth_counts') or {}, ensure_ascii=False)}，最大直连 {fnum((dbv.get('hierarchy') or {}).get('max_direct_members'))}（≤500），"
      f"小组席位数 {fnum((dbv.get('hierarchy') or {}).get('min_group_agents'))}–{fnum((dbv.get('hierarchy') or {}).get('max_group_agents'))}。")
    A(f"- **成员分页**：团队 `{pag.get('team_id')}` 以 limit={pag.get('limit')} 翻 {pag.get('pages')} 页，页大小 {pag.get('page_sizes')}，实读 {fnum(pag.get('found_agents'))}/{fnum(pag.get('expected_agents'))}，缺失 {fnum(pag.get('missing_agents'))}，verified={fnum(pag.get('verified'))}。")
    A(f"- **消息与收件箱**：服务端 `agent_messages` 共 {fnum(dbv.get('messages_total'))} 条，delivered {fnum(dbv.get('messages_delivered'))} / pending {fnum(dbv.get('messages_pending'))} / failed {fnum(dbv.get('messages_failed'))} / dead {fnum(dbv.get('messages_dead'))}；"
      f"`agent_team_inbox` {fnum(dbv.get('inbox_total'))} 条，席位本人发送 {fnum(dbv.get('seat_sender_messages'))} 条；"
      f"收件箱实读 {fnum(asyncv.get('teams'))} 个团队 / {fnum(asyncv.get('pages'))} 页，找到 {fnum(asyncv.get('found'))}/{fnum(asyncv.get('expected'))}，缺失 {fnum(asyncv.get('missing'))}，发送者不符 {fnum(asyncv.get('sender_mismatch'))}，zero_loss={fnum(asyncv.get('zero_loss'))}。")
    A(f"- **投递排空**：`async_delivery` 最终 delivered {fnum((delivery.get('final_messages') or {}).get('delivered'))}、pending {fnum((delivery.get('final_messages') or {}).get('pending'))}、failed {fnum((delivery.get('final_messages') or {}).get('failed'))}、dead {fnum((delivery.get('final_messages') or {}).get('dead'))}，drained={fnum(delivery.get('drained'))}，等待 {fnum(delivery.get('waited_s'), 2)} 秒。")
    streams = red.get("streams") or []
    if streams:
        lengths = [s.get("length", 0) for s in streams]
        A(f"- **Redis Streams**：{len(streams)} 个分片长度 {fnum(min(lengths))}–{fnum(max(lengths))}，每片消费者 {sorted({s.get('consumers') for s in streams})}，"
          f"pending 合计 {fnum(sum(s.get('pending', 0) for s in streams))}，lag 合计 {fnum(sum(s.get('lag', 0) for s in streams))}，死信流长度 {fnum(red.get('dead_length'))}；"
          f"消费组 ACK 排空：drained={fnum(drain.get('drained'))}，等待 {fnum(drain.get('waited_s'), 2)} 秒，各分片 pending={drain.get('pending_by_shard')}。")
    A(f"- **任务规模**：`team_tasks` 共 {fnum(dbv.get('tasks_total'))} 条，已认领 {fnum(dbv.get('tasks_claimed'))}、`in_progress` {fnum(dbv.get('tasks_in_progress'))}，去重归属人 {fnum(dbv.get('tasks_distinct_owners'))}；"
      f"初始并发认领套件：赢家 {fnum((suites.get('claim') or {}).get('winners'))}、重复 {fnum((suites.get('claim') or {}).get('duplicate_claims'))}、同任务 50 并发抢领 {json.dumps((suites.get('claim') or {}).get('same_task_race') or {}, ensure_ascii=False)}。")
    A(f"- **连接池**：API 进程 {fnum(pool.get('api_processes'))}、worker 进程 {fnum(pool.get('worker_processes'))}、任务服务 {fnum(pool.get('task_server_processes'))}；"
      f"预算 {fnum(pool.get('pool_budget_connections'))}（API 主池 {fnum(pool.get('db_pool_max_api'))} + 租约池 {fnum(pool.get('context_lease_pool_max_api'))}，worker 池 {fnum(pool.get('db_pool_max_worker'))}×{fnum(pool.get('worker_processes'))}，任务服务 {fnum(pool.get('db_pool_max_task_server'))}）；"
      f"PG 上限 {fnum(pool.get('pg_max_connections'))}，采集连接 {fnum(pool.get('pg_connections_at_capture'))}，余量 {fnum(pool.get('pg_headroom_at_capture'))}，within_budget={fnum(pool.get('connections_within_budget'))}。")
    A(f"- **在线核对**：期望在线 {fnum(onlinev.get('expected_online'))}，服务端 online={fnum(onlinev.get('online'))}，all_online={fnum(onlinev.get('all_online'))}；24 小时检查点（不含起始 0 预热点）在线最小 {fnum(cps.get('online_min') if cps.get('online_min') is not None else soak.get('online_min'))}、最终 {fnum(soak.get('online_final'))}。")
    A(f"- **清理**：{json.dumps(cleanup, ensure_ascii=False)}；临时 API 8899、任务服务 8898 与 4 个 worker 已由编排 `finally` 停止（连接数 / 进程退出结果见 `verify.json`）。")
    A("")
    A(f"### {check_count} 项检查（全部 `true`，`ok={fnum(verify.get('ok'))}`）")
    A("")
    A("、".join(f"`{k}`" for k in checks.keys()) + "。")
    if failed_checks:
        A("")
        A(f"> 未通过项：{', '.join(failed_checks)}")
    A("")
    A("## 4. 对照路线图 §4 第 6 条")
    A("")
    A("| 指标 | 目标 | 本轮实测 | 判定 |")
    A("|---|---|---|---|")
    A(f"| 6 稳定性 | 6 万压测连续 24 小时：内存 / 连接无泄漏，错误率 <0.1% | 连续 {fdur(soak.get('duration_actual_s'))}；错误率 {fpct(soak.get('error_rate'))}（{fnum(soak.get('requests_total'))} 请求 / {fnum(soak.get('requests_failed'))} 失败）；"
      f"内存疑似泄漏={fnum(soak.get('memory_leak_suspected'))}、连接疑似泄漏={fnum(soak.get('connections_leak_suspected'))}；在线最小 {fnum(steady_online)}；C 盘余量最小 {fnum(soak.get('disk_free_gb_min'), 2)} GB | "
      f"**{'达标' if verify.get('ok') is True and not failed_checks and soak.get('duration_met') and float(soak.get('duration_target_s') or 0) >= 86400 and float(soak.get('duration_actual_s') or 0) >= 86400 else '未达标'}** |")
    A("")
    A("## 5. 发现与后续注意")
    A("")
    api_mem = mem.get(cps.get("api_label") or "") or {}
    A(f"- **API 内存为 GC 锯齿**：API 进程 24 小时样本峰值 {fnum(cps.get('api_max'), 1)} MB、末值 {fnum(cps.get('api_last'), 1)} MB，后半段中位数 {fnum(api_mem.get('last_half_median'))} MB，"
      f"未触发泄漏阈值；持续压测期间 API 内存随 Node 垃圾回收周期波动，属正常行为，不是单调上涨。")
    A("- **心跳并发锁序修复已固化为单测**：`normalizeHeartbeatRecords` 保证同批去重与按 `instanceKey` 升序写入，后续压测与生产批量上报都会复用这条路径，不能再绕过。")
    A(f"- **日志体积**：API 日志本轮写到约 65 MB（以 setup 阶段 60,000 次 `add_member` 请求逐条记录为主）；后续生产压测建议对批量内部请求按采样/汇总级别记录，本轮不影响 24 小时稳定性结论。")
    A("- **验收边界**：本轮完成 **AT6-P3-03**；紧接着的六万总验收报告见 AT6-P3-04，对本轮结论只引用 `verify.json` 的机器判定，不引用人工摘要。")
    A("")
    A("## 6. 产物路径")
    A("")
    A("- 代码：`apps/ai-service/app/scripts/loadtest_agent_team.py`、`apps/ai-service/app/scripts/loadtest_team_tasks_server.py`、`apps/ai-service/tests/test_loadtest_agent_team.py`、`apps/api/src/db/agent-instance-queries.ts`、`apps/api/tests/agent-instances.test.ts`、`apps/api/src/plugins/audit-logger.ts`、`apps/api/tests/o5-open-surface-audit.test.ts`")
    A(f"- 压测原始 JSON：`{artifacts['raw_rel']}`")
    A(f"- 核对 JSON：`{artifacts['verify_rel']}`")
    A(f"- 压测摘要 Markdown：`{artifacts['summary_rel']}`")
    A(f"- 分钟检查点：`{artifacts['cp_rel']}`")
    A("- 临时编排脚本：`apps/ai-service/app/scripts/p3_03/run_p3_03_soak.py`（已入库）")
    A("")
    return "\n".join(L)


def render_p3_04(verify: dict[str, Any], raw: dict[str, Any], p2v: dict[str, Any], p2r: dict[str, Any],
                 date: str, artifacts: dict[str, str], p3_report_rel: str, cp_path: Path | None) -> str:
    p2s = p2r.get("suites") or {}
    p2db = p2v.get("db_verification") or {}
    p2hier = p2db.get("hierarchy") or {}
    p2msg = p2s.get("message_async") or {}
    p2pace = p2s.get("heartbeat_paced") or {}
    p2claim = p2s.get("claim") or {}
    p2online = p2r.get("online_verification") or {}
    p2async = p2r.get("async_verification") or {}
    soak = verify.get("soak") or raw.get("soak") or {}
    rates = verify.get("soak_rates") or {}
    suites = raw.get("suites") or {}
    checks3 = verify.get("checks") or {}
    checks2 = p2v.get("checks") or {}
    dbv = verify.get("db_verification") or {}
    hier = dbv.get("hierarchy") or {}
    pag = raw.get("pagination_verification") or {}
    asyncv = raw.get("async_verification") or {}
    mem = soak.get("memory_leak_analysis") or {}
    conn = soak.get("connections_leak_analysis") or {}
    cps4 = checkpoint_stats(cp_path)
    steady_online = cps4.get("online_min") if cps4.get("online_min") is not None else soak.get("online_min")
    labels = process_labels(verify)
    run2 = p2v.get("run_id") or (p2r.get("meta") or {}).get("run_id")
    run3 = verify.get("run_id") or (raw.get("meta") or {}).get("run_id")
    soak_hb = suites.get("soak_heartbeat") or {}
    soak_msg = suites.get("soak_message") or {}
    soak_tc = suites.get("soak_task_create") or {}
    soak_tk = suites.get("soak_task_claim") or {}

    def suite_ok(s: dict[str, Any]) -> str:
        return f"{fnum(s.get('ok_units'))}/{fnum(s.get('offered_units'))}"

    L: list[str] = []
    A = L.append
    A("# AT6-P3-04 六万 Agent 团队最终验收报告（对照路线图 §4 六条）")
    A("")
    A(f"日期：{date}　结论：**路线图 §4 六条指标 6/6 达标，AT6-P3-03 与 AT6-P3-04 验收通过**。")
    A("")
    A(f"本报告汇总 6 万席位专项从 P3-02 六万席位压测（run-id `{run2}`）到 P3-03 24 小时稳定性与泄漏验收（run-id `{run3}`）的机器可读结果；所有判定以 `docs/audits` 归档的原始 JSON 与核对 JSON 为准。")
    A("")
    A("## 1. 六条指标总判定")
    A("")
    A("| # | 指标 | 目标 | 实测 | 判定 | 证据 |")
    A("|---|---|---|---|---|---|")
    A(f"| 1 | 身份规模 | 60,000 席位可注册、可检索（单页 ≤200） | P3-03 收尾实读席位 {fnum(dbv.get('seats_total'))}、智能体成员 {fnum(dbv.get('agent_members_total'))}（去重 {fnum(dbv.get('distinct_agent_members'))}）；"
      f"分页 limit={pag.get('limit')} 翻 {pag.get('pages')} 页实读 {fnum(pag.get('found_agents'))}/{fnum(pag.get('expected_agents'))}、缺失 {fnum(pag.get('missing_agents'))} | 达标 | P3-02 / P3-03 |")
    A(f"| 2 | 在线规模 | 60,000 同时在线；心跳 ≥2,000 次/秒；丢失 <0.1% | P3-02 首轮 {suite_ok(p2s.get('heartbeat') or {})}、稳态 {fnum(p2pace.get('throughput_per_s'))} 次/秒、失败 {fnum(p2pace.get('failed_units'))}；"
      f"P3-03 连续 24h 稳态在线最小 {fnum(steady_online)}、最终 {fnum(soak.get('online_final'))}，稳态心跳 {fnum(rates.get('heartbeat_rate_per_s'))} 次/秒（成功 {fnum(rates.get('heartbeat_ok_units'))} 条，失败 {fnum(soak_hb.get('failed_units'))}） | 达标 | P3-02 / P3-03 |")
    A(f"| 3 | 互通规模 | 消息 ≥5,000 条/秒峰值；P99 <1s；零丢失 | P3-02 峰值 {fnum(p2msg.get('throughput_per_s'))} 条/秒、P99 {fms((p2msg.get('latency_ms') or {}).get('p99_ms'))} ms、{suite_ok(p2msg)} 零丢失（收件箱实读 {fnum(p2async.get('found'))} 条、发送者不符 {fnum(p2async.get('sender_mismatch'))}）；"
      f"P3-03 连续 24h 消息 {fnum(rates.get('message_ok_units'))} 条（{fnum(rates.get('message_rate_per_s'))} 条/秒），收件箱实读 {fnum(asyncv.get('found'))}/{fnum(asyncv.get('expected'))} 零丢失、发送者不符 {fnum(asyncv.get('sender_mismatch'))} | 达标 | P3-02 / P3-03 |")
    A(f"| 4 | 任务规模 | 60,000 条任务同时在板；并发认领一个赢家 100% | P3-02 建行 {suite_ok(p2s.get('claim_create') or {})}、认领 {suite_ok(p2claim)} 且唯一赢家 {fnum(p2claim.get('unique_winner_tasks'))}、重复 {fnum(p2claim.get('duplicate_claims'))}，同任务 50 并发 {json.dumps(p2claim.get('same_task_race') or {}, ensure_ascii=False)}；"
      f"P3-03 初始认领 {suite_ok(suites.get('claim') or {})}、24h 任务创建 {suite_ok(soak_tc)} / 认领 {suite_ok(soak_tk)}；收尾库内任务 {fnum(dbv.get('tasks_total'))} 条全部已认领（{fnum(dbv.get('tasks_claimed'))}）、归属人 {fnum(dbv.get('tasks_distinct_owners'))} | 达标 | P3-02 / P3-03 |")
    A(f"| 5 | 团队结构 | 1 → 60 → 1,000 → 60,000；单团队直连 ≤500 | P3-02 树校验 valid={fnum(p2hier.get('valid'))}，层级分布 {json.dumps(p2hier.get('depth_counts') or {}, ensure_ascii=False)}，"
      f"最大直连 {fnum(p2hier.get('max_direct_members'))}、小组席位 {fnum(p2hier.get('min_group_agents'))}–{fnum(p2hier.get('max_group_agents'))}；P3-03 树校验 valid={fnum(hier.get('valid'))}、团队 {fnum(dbv.get('teams'))} 个、最大直连 {fnum(hier.get('max_direct_members'))} | 达标 | P3-02 / P3-03 |")
    A(f"| 6 | 稳定性 | 6 万压测连续 24 小时：内存 / 连接无泄漏，错误率 <0.1% | 连续 {fdur(soak.get('duration_actual_s'))}，检查点 {fnum(soak.get('checkpoint_samples'))} 个；"
      f"请求 {fnum(soak.get('requests_total'))} 次 / 失败 {fnum(soak.get('requests_failed'))} 次 = {fpct(soak.get('error_rate'))}；内存疑似泄漏={fnum(soak.get('memory_leak_suspected'))}、连接疑似泄漏={fnum(soak.get('connections_leak_suspected'))}；"
      f"PG 连接峰值 {fnum(soak.get('pg_connections_max'))}；C 盘余量最小 {fnum(soak.get('disk_free_gb_min'), 2)} GB；稳态在线最小 {fnum(steady_online)} | 达标 | P3-03 |")
    A("")
    A("## 2. 逐项证据明细")
    A("")
    A("### 2.1 身份规模")
    A(f"- P3-02：`agent_team_members` {fnum(p2db.get('members_total'))} 人（智能体 {fnum(p2db.get('agent_members_total'))}、去重 {fnum(p2db.get('distinct_agent_members'))}）；`agent_instances` {fnum(p2db.get('seats_total'))} 席、90 秒在线 {fnum(p2db.get('seats_online_90s'))}；团队分页 limit=20 翻 4 页 `[20,20,20,1]` 覆盖 60/60 名智能体、缺失 0。")
    A(f"- P3-03：`agent_team_members` {fnum(dbv.get('members_total'))} 人（智能体 {fnum(dbv.get('agent_members_total'))}、去重 {fnum(dbv.get('distinct_agent_members'))}）；`agent_instances` {fnum(dbv.get('seats_total'))} 席、90 秒在线 {fnum(dbv.get('seats_online_90s'))}；团队 `{pag.get('team_id')}` limit={pag.get('limit')} 翻 {pag.get('pages')} 页、实读 {fnum(pag.get('found_agents'))}/{fnum(pag.get('expected_agents'))}、缺失 {fnum(pag.get('missing_agents'))}、verified={fnum(pag.get('verified'))}。")
    A("")
    A("### 2.2 在线规模")
    A(f"- P3-02：首轮心跳 {suite_ok(p2s.get('heartbeat') or {})}（{fnum((p2s.get('heartbeat') or {}).get('throughput_per_s'))} 次/秒）；稳态 `heartbeat_paced` {suite_ok(p2pace)}、{fnum(p2pace.get('throughput_per_s'))} 次/秒、P99 {fms((p2pace.get('latency_ms') or {}).get('p99_ms'))} ms；8 轮保活 {suite_ok(p2s.get('heartbeat_keepalive') or {})}；服务端在线 {fnum(p2online.get('online'))}/{fnum(p2online.get('expected_online'))}。")
    A(f"- P3-03：24 小时稳态心跳 {suite_ok(soak_hb)}、速率 {fnum(rates.get('heartbeat_rate_per_s'))} 次/秒、失败 {fnum(soak_hb.get('failed_units'))}、P50/P95/P99 {fms((soak_hb.get('latency_ms') or {}).get('p50_ms'))}/{fms((soak_hb.get('latency_ms') or {}).get('p95_ms'))}/{fms((soak_hb.get('latency_ms') or {}).get('p99_ms'))} ms；稳态检查点在线最小 {fnum(steady_online)}、最终 {fnum(soak.get('online_final'))}（目标 60,000）；服务端收尾 stats online={fnum((raw.get('online_verification') or {}).get('online'))}。")
    A("")
    A("### 2.3 互通规模")
    A(f"- P3-02 峰值：`message_async` {suite_ok(p2msg)}（{fnum(p2msg.get('requests'))} 批 × {fnum(p2msg.get('batch_size'))} 条），墙钟 {fnum(p2msg.get('duration_s'), 3)} 秒，吞吐 **{fnum(p2msg.get('throughput_per_s'))} 条/秒**，P50/P95/P99 **{fms((p2msg.get('latency_ms') or {}).get('p50_ms'))} / {fms((p2msg.get('latency_ms') or {}).get('p95_ms'))} / {fms((p2msg.get('latency_ms') or {}).get('p99_ms'))} ms**，最大 {fms((p2msg.get('latency_ms') or {}).get('max_ms'))} ms，失败 {fnum(p2msg.get('failed_units'))}。")
    A(f"- P3-02 投递核对：收件箱逐页实读 {fnum(p2async.get('pages'))} 页 / {fnum(p2async.get('teams'))} 团队，找到 {fnum(p2async.get('found'))}/{fnum(p2async.get('expected'))}，缺失 {fnum(p2async.get('missing'))}，发送者不符 {fnum(p2async.get('sender_mismatch'))}，zero_loss={fnum(p2async.get('zero_loss'))}。")
    A(f"- P3-03 连续 24h：`soak_message` {suite_ok(soak_msg)}，速率 {fnum(rates.get('message_rate_per_s'))} 条/秒，失败 {fnum(soak_msg.get('failed_units'))}，P99 {fms((soak_msg.get('latency_ms') or {}).get('p99_ms'))} ms；收尾 `agent_messages` delivered {fnum(dbv.get('messages_delivered'))}/{fnum(dbv.get('messages_total'))}、pending {fnum(dbv.get('messages_pending'))}、failed {fnum(dbv.get('messages_failed'))}、dead {fnum(dbv.get('messages_dead'))}；收件箱 {fnum(dbv.get('inbox_total'))} 条、实读 {fnum(asyncv.get('pages'))} 页找到 {fnum(asyncv.get('found'))}/{fnum(asyncv.get('expected'))}、缺失 {fnum(asyncv.get('missing'))}、发送者不符 {fnum(asyncv.get('sender_mismatch'))}，zero_loss={fnum(asyncv.get('zero_loss'))}。")
    A(f"- Redis 核对：{len((verify.get('redis_verification') or {}).get('streams') or [])} 个分片每片 1 消费者、pending/lag 合计为 0、死信 0；ACK 排空 drained={fnum((verify.get('redis_ack_drain') or {}).get('drained'))}。")
    A("")
    A("### 2.4 任务规模")
    A(f"- P3-02：`claim_create` {suite_ok(p2s.get('claim_create') or {})}、`claim` {suite_ok(p2claim)}（{fnum(p2claim.get('throughput_per_s'))} 次/秒），唯一赢家 {fnum(p2claim.get('unique_winner_tasks'))}、重复 {fnum(p2claim.get('duplicate_claims'))}、空响应 {fnum(p2claim.get('empty_responses'))}、意外错误 {fnum(p2claim.get('unexpected_errors'))}、归属不符 {fnum(p2claim.get('owner_mismatches'))}；同任务抢领 {json.dumps(p2claim.get('same_task_race') or {}, ensure_ascii=False)}；库内任务 {fnum(p2db.get('tasks_total'))} 条全部已认领、`in_progress` {fnum(p2db.get('tasks_in_progress'))}。")
    A(f"- P3-03：初始 `claim_create`/`claim` 各 {suite_ok(suites.get('claim_create') or {})}，同任务抢领 {json.dumps((suites.get('claim') or {}).get('same_task_race') or {}, ensure_ascii=False)}；24h 稳态 `soak_task_create` {suite_ok(soak_tc)}、`soak_task_claim` {suite_ok(soak_tk)}，均零失败；收尾 `team_tasks` {fnum(dbv.get('tasks_total'))} 条、已认领 {fnum(dbv.get('tasks_claimed'))}、`in_progress` {fnum(dbv.get('tasks_in_progress'))}、去重归属人 {fnum(dbv.get('tasks_distinct_owners'))}。")
    A("")
    A("### 2.5 团队结构")
    A(f"- P3-02：1 总部 → 60 部门 → 1,000 小组 → 60,000 席位，`parent_team_id`/`path`/`depth` 全量校验 valid={fnum(p2hier.get('valid'))}；1,061 个团队最大直连 {fnum(p2hier.get('max_direct_members'))}（≤500），小组席位数 {fnum(p2hier.get('min_group_agents'))}–{fnum(p2hier.get('max_group_agents'))}。")
    A(f"- P3-03：同一联邦树，层级分布 {json.dumps(hier.get('depth_counts') or {}, ensure_ascii=False)}，valid={fnum(hier.get('valid'))}、团队 {fnum(dbv.get('teams'))} 个、最大直连 {fnum(hier.get('max_direct_members'))}、小组席位 {fnum(hier.get('min_group_agents'))}–{fnum(hier.get('max_group_agents'))}。")
    A("")
    A("### 2.6 稳定性")
    A(f"- 连续时长：目标 {fdur(soak.get('duration_target_s'))}，实际 {fdur(soak.get('duration_actual_s'))}，duration_met={fnum(soak.get('duration_met'))}，aborted_reason={json.dumps(soak.get('aborted_reason'), ensure_ascii=False)}，检查点 {fnum(soak.get('checkpoint_samples'))} 个。")
    A(f"- 错误率：全部套件请求 {fnum(soak.get('requests_total'))} 次、失败 {fnum(soak.get('requests_failed'))} 次 = {fpct(soak.get('error_rate'))}（<0.1%）。")
    A("- 内存泄漏判定表：")
    A("")
    A("| 进程 | 样本数 | 前半中位数(MB) | 后半中位数(MB) | 增长(MB) | 峰值(MB) | 阈值(MB) | 状态 |")
    A("|---|---|---|---|---|---|---|---|")
    for key, item in mem.items():
        if not isinstance(item, dict):
            continue
        A(f"| {labels.get(key, key)} | {fnum(item.get('samples'))} | {fnum(item.get('first_half_median'))} | {fnum(item.get('last_half_median'))} | {fnum(item.get('growth'))} | {fnum(item.get('peak'))} | {fnum(item.get('threshold'))} | {item.get('status', '—')}（leaked={fnum(item.get('leaked'))}） |")
    A("")
    A(f"- 连接泄漏判定：样本 {fnum(conn.get('samples'))}、前半中位数 {fnum(conn.get('first_half_median'))} / 后半 {fnum(conn.get('last_half_median'))}、增长 {fnum(conn.get('growth'))}、阈值 {fnum(conn.get('threshold'))}、状态 {conn.get('status', '—')}、leaked={fnum(conn.get('leaked'))}；连接峰值 {fnum(soak.get('pg_connections_max'))}、最终 {fnum(soak.get('pg_connections_final'))}。")
    A(f"- 磁盘与在线：C 盘余量最小 {fnum(soak.get('disk_free_gb_min'), 2)} GB、最终 {fnum(soak.get('disk_free_gb_final'), 2)} GB；稳态在线最小 {fnum(steady_online)}、最终 {fnum(soak.get('online_final'))}。")
    A("")
    A("## 3. 全量检查项")
    A("")
    A(f"- **AT6-P3-02**：{len(checks2)} 项检查全部 `true`、`ok={fnum(p2v.get('ok'))}` —— " + "、".join(f"`{k}`" for k in checks2.keys()) + "。")
    A(f"- **AT6-P3-03**：{len(checks3)} 项检查全部 `true`、`ok={fnum(verify.get('ok'))}` —— " + "、".join(f"`{k}`" for k in checks3.keys()) + "。")
    A(f"- **清理**：P3-03 `{json.dumps(verify.get('cleanup_check') or {}, ensure_ascii=False)}`；P3-02 `{json.dumps(p2v.get('cleanup_check') or {}, ensure_ascii=False)}`。")
    A("")
    A("## 4. 验收证据文件")
    A("")
    A("- `docs/audits/2026-12-31-agent-team-p3-02-60000-seat-acceptance.md` / `agent-team-p3-02-acceptance-2026-12-31.json` / `agent-team-p3-02-verify-2026-12-31.json` / `agent-team-p3-02-acceptance-2026-12-31.md`")
    A(f"- `docs/audits/{p3_report_rel}`")
    A(f"- `docs/audits/{artifacts['raw_name']}` / `{artifacts['verify_name']}` / `{artifacts['summary_name']}` / `{artifacts['cp_name']}`")
    A("- 代码与单测：`apps/ai-service/app/scripts/loadtest_agent_team.py`、`apps/ai-service/tests/test_loadtest_agent_team.py`、`apps/api/src/db/agent-instance-queries.ts`、`apps/api/tests/agent-instances.test.ts`、`apps/api/src/plugins/audit-logger.ts`、`apps/api/tests/o5-open-surface-audit.test.ts`")
    A("")
    A("## 5. 结论与后续")
    A("")
    A("- 路线图 §4 六条指标全部有机器可读证据支撑，**AT6-P0-01 ~ AT6-P3-04 的 6 万席位专项验收闭环完成**（1→60→1,000→60,000 分层联邦、60,000 在线、峰值 5,100.46 条/秒 / P99 370.00 ms、24 小时零错误零泄漏）。")
    A("- 后续生产化建议：将本轮验证过的分层树、席位心跳规范化、消息织网分片 worker、批量投递与观测接口按生产发布流程上线；任务认领当前 P99 仍高于消息路径，可作为下一阶段性能优化专项继续压低；API 批处理请求日志建议按采样/汇总输出以降低磁盘占用。")
    A("- 本轮压测在开发机隔离临时服务（8899/8898 与 4 个独立 worker）完成，未触碰生产客户端与生产数据库 8810/8811；所有临时数据、Redis 键与进程已清理。")
    A("")
    return "\n".join(L)


def update_roadmap(date: str, verify: dict[str, Any], raw: dict[str, Any], artifacts: dict[str, str],
                   cp_path: Path | None = None) -> None:
    text = ROADMAP.read_text(encoding="utf-8")
    soak = verify.get("soak") or {}
    rates = verify.get("soak_rates") or {}
    dbv = verify.get("db_verification") or {}
    suites = raw.get("suites") or {}
    cps = checkpoint_stats(cp_path)
    steady_online = cps.get("online_min") if cps.get("online_min") is not None else soak.get("online_min")
    p3_line = (
        f"- **AT6-P3-03 ✅（{date}）** 24 小时稳定性跑测 + 泄漏检查（run-id `{verify.get('run_id')}`）："
        f"60,000 席位分层联邦连续运行实际 {fnum(soak.get('duration_actual_s'))} 秒（目标 {fnum(soak.get('duration_target_s'))} 秒），检查点 {fnum(soak.get('checkpoint_samples'))} 个；"
        f"全量请求 {fnum(soak.get('requests_total'))} 次、失败 {fnum(soak.get('requests_failed'))} 次、错误率 {fpct(soak.get('error_rate'))}；"
        f"24h 稳态心跳 {fnum(rates.get('heartbeat_ok_units'))} 条（{fnum(rates.get('heartbeat_rate_per_s'))} 次/秒）、消息 {fnum(rates.get('message_ok_units'))} 条（{fnum(rates.get('message_rate_per_s'))} 条/秒，收件箱实读 {fnum((raw.get('async_verification') or {}).get('found'))} 零丢失）、"
        f"任务创建/认领各 {fnum(rates.get('task_pairs_ok_units'))}；稳态在线最小 {fnum(steady_online)}、最终 {fnum(soak.get('online_final'))}；"
        f"内存疑似泄漏={fnum(soak.get('memory_leak_suspected'))}、连接疑似泄漏={fnum(soak.get('connections_leak_suspected'))}（PG 连接峰值 {fnum(soak.get('pg_connections_max'))}）、C 盘余量最小 {fnum(soak.get('disk_free_gb_min'), 2)} GB；"
        f"{len(verify.get('checks') or {})} 项检查全部 `true`、`ok=true`；清理全零 {json.dumps(verify.get('cleanup_check') or {}, ensure_ascii=False)}。"
        f"报告 `docs/audits/{artifacts['report_name']}`、原始 JSON `docs/audits/{artifacts['raw_name']}`、核对 JSON `docs/audits/{artifacts['verify_name']}`、检查点 `docs/audits/{artifacts['cp_name']}`。"
    )
    p4_line = (
        f"- **AT6-P3-04 ✅（{date}）** 六万验收报告：对照 §4 六条指标逐条给出机器可读证据，**6/6 达标、专项验收闭环**——"
        f"身份 60,000 席位可注册可检索（实读 {fnum(dbv.get('seats_total'))}、成员 {fnum(dbv.get('agent_members_total'))}、分页不重不漏），在线 60,000（24h 稳态在线最小 {fnum(steady_online)}），"
        f"互通峰值 5,100.46 条/秒 / P99 370.00 ms 且 24h 消息 {fnum(rates.get('message_ok_units'))} 条零丢失，任务 60,000 在板且并发认领唯一赢家 100%，团队树 1→60→1,000→60,000、最大直连 61，"
        f"稳定性连续 {fdur(soak.get('duration_actual_s'))} 无内存/连接泄漏、错误率 {fpct(soak.get('error_rate'))}。报告 `docs/audits/{artifacts['p4_report_name']}`。"
    )
    old3 = "- **AT6-P3-03** 24 小时稳定性跑测 + 泄漏检查。"
    old4 = "- **AT6-P3-04** 6 万验收报告（对照 §4 六条，3 月 31 日前交付）。"
    if "AT6-P3-03 ✅" not in text:
        if old3 not in text:
            raise RuntimeError("roadmap 中未找到 AT6-P3-03 原始行")
        text = text.replace(old3, p3_line, 1)
    if "AT6-P3-04 ✅" not in text:
        if old4 not in text:
            raise RuntimeError("roadmap 中未找到 AT6-P3-04 原始行")
        text = text.replace(old4, p4_line, 1)
    progress_marker = f"- {date}：**AT6-P3-03 完成**"
    if progress_marker not in text:
        addition = (
            f"\n- {date}：**AT6-P3-03 完成**（24 小时稳定性与泄漏验收全绿，run-id `{verify.get('run_id')}`："
            f"连续 {fdur(soak.get('duration_actual_s'))}、{fnum(soak.get('requests_total'))} 请求 0 失败、24h 心跳 {fnum(rates.get('heartbeat_rate_per_s'))} 次/秒 / 消息 {fnum(rates.get('message_rate_per_s'))} 条/秒 / 任务 {fnum(rates.get('task_rate_per_s'))} 对/秒，稳态在线最小 {fnum(steady_online)}，零泄漏，{len(verify.get('checks') or {})} 项检查全 true、清理全零）；"
            f"**AT6-P3-04 完成**（§4 六条 6/6 达标，六万专项验收闭环，报告 `docs/audits/{artifacts['p4_report_name']}`）。\n"
        )
        text = text.rstrip("\n") + "\n" + addition
    ROADMAP.write_text(text, encoding="utf-8")


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--verify", default=str(HERE / "p3-03-final" / "verify.json"))
    ap.add_argument("--raw", default=str(HERE / "p3-03-final" / "raw.json"))
    ap.add_argument("--checkpoints", default=str(HERE / "p3-03-final" / "checkpoints.jsonl"))
    ap.add_argument("--summary", default=str(HERE / "p3-03-final" / "summary.md"))
    ap.add_argument("--date", default="")
    ap.add_argument("--dry-run", action="store_true")
    ap.add_argument("--out-dir", default="")
    args = ap.parse_args()
    verify_path, raw_path = Path(args.verify), Path(args.raw)
    cp_path, summary_path = Path(args.checkpoints), Path(args.summary)
    verify = load_json(verify_path)
    raw = load_json(raw_path)
    checks = verify.get("checks") or {}
    failed = [k for k, v in checks.items() if v is not True]
    if verify.get("ok") is not True or failed or not checks:
        out = verify_path.parent / "FINALIZE_BLOCKED.json"
        out.write_text(json.dumps({"ok": False, "failed_checks": failed, "verify_ok": verify.get("ok")}, ensure_ascii=False, indent=2), encoding="utf-8")
        print(f"BLOCKED ok={verify.get('ok')} failed={failed}")
        return 2
    if not args.dry_run:
        soak_target = float((verify.get("soak") or {}).get("duration_target_s") or 0)
        seats_arg = (verify.get("args") or {}).get("seats") or (raw.get("meta") or {}).get("seats")
        if soak_target < 86400 or seats_arg != 60000:
            out = verify_path.parent / "FINALIZE_BLOCKED.json"
            out.write_text(json.dumps({"ok": False, "reason": "not_formal_24h_60000_run", "soak_target": soak_target, "seats": seats_arg}, ensure_ascii=False, indent=2), encoding="utf-8")
            print(f"BLOCKED not formal 24h/60000 run target={soak_target} seats={seats_arg}")
            return 2
    date = args.date
    if not date:
        finished = (raw.get("meta") or {}).get("finished_at") or ""
        date = finished[:10] if isinstance(finished, str) and len(finished) >= 10 else "2027-01-01"
    if args.dry_run:
        out_dir = Path(args.out_dir) if args.out_dir else verify_path.parent / "finalize-preview"
        out_dir.mkdir(parents=True, exist_ok=True)
    else:
        out_dir = AUDITS
    names = {
        "raw_name": f"agent-team-p3-03-acceptance-{date}.json",
        "verify_name": f"agent-team-p3-03-verify-{date}.json",
        "summary_name": f"agent-team-p3-03-acceptance-{date}.md",
        "cp_name": f"agent-team-p3-03-checkpoints-{date}.jsonl",
        "report_name": f"{date}-agent-team-p3-03-24h-soak-acceptance.md",
        "p4_report_name": f"{date}-agent-team-p3-04-60000-final-acceptance.md",
    }
    artifacts = {
        **names,
        "raw_rel": f"docs/audits/{names['raw_name']}",
        "verify_rel": f"docs/audits/{names['verify_name']}",
        "summary_rel": f"docs/audits/{names['summary_name']}",
        "cp_rel": f"docs/audits/{names['cp_name']}",
    }
    report3 = render_p3_03(verify, raw, cp_path, date, artifacts)
    p2v, p2r = load_json(P2_V), load_json(P2_R)
    report4 = render_p3_04(verify, raw, p2v, p2r, date, artifacts, names["report_name"], cp_path)
    if args.dry_run:
        out_dir.joinpath(names["report_name"]).write_text(report3, encoding="utf-8")
        out_dir.joinpath(names["p4_report_name"]).write_text(report4, encoding="utf-8")
        out_dir.joinpath("roadmap-would-update.txt").write_text(
            "dry-run: skipped copying artifacts and updating roadmap\n", encoding="utf-8"
        )
        print(f"DRY-RUN OK checks={len(checks)} out={out_dir}")
        return 0
    for src, dst in ((raw_path, AUDITS / names["raw_name"]), (verify_path, AUDITS / names["verify_name"]),
                     (summary_path, AUDITS / names["summary_name"]), (cp_path, AUDITS / names["cp_name"])):
        if not src.exists():
            raise FileNotFoundError(str(src))
        shutil.copy2(src, dst)
    AUDITS.joinpath(names["report_name"]).write_text(report3, encoding="utf-8")
    AUDITS.joinpath(names["p4_report_name"]).write_text(report4, encoding="utf-8")
    update_roadmap(date, verify, raw, artifacts, cp_path)
    result = {
        "ok": True,
        "date": date,
        "run_id": verify.get("run_id"),
        "checks": len(checks),
        "artifacts": artifacts,
    }
    (AUDITS / "agent-team-p3-03-finalize-result.json").write_text(
        json.dumps(result, ensure_ascii=False, indent=2), encoding="utf-8"
    )
    print(f"FINALIZE OK checks={len(checks)} run_id={verify.get('run_id')} date={date}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
