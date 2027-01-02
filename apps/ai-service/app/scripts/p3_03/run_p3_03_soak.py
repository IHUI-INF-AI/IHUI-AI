# -*- coding: utf-8 -*-
"""AT6-P3-03 六万席位 24 小时稳定性 / 泄漏验收（soak）：
6 万席位（1 总部→60 部门→1,000 小组）+ 稳态心跳 2,000 次/秒（2% 余量流式发送）
+ 低速率持续异步消息（10 条/秒）+ 低速率持续任务创建/认领（1 对/秒）
连续跑满 --soak-duration 秒（24 小时 = 86400），每 60 秒写一份检查点（内存/PG 连接/DB 大小/
磁盘余量/在线席位/消息队列），结束后做真库对账、收件箱全量核对、泄漏判定与清理。

单 API（8899）+ 4 独立 worker（8 分片）+ 任务板最小服务（8898），临时端口不触碰常驻开发服务
8801/8802/8803；所有临时进程、团队、成员、消息、任务、席位、Redis 键在 finally 清理；对照库只读。
"""
from __future__ import annotations

import argparse
import json
import os
import re
import shutil
import socket
import subprocess
import sys
import time
from pathlib import Path
from typing import Any

import httpx
import psycopg
import redis

USER_ID = "b07874d2-8329-48c6-bd43-c7d34706c04a"
HERE = Path(__file__).resolve().parent
AI_DIR = HERE.parents[2]
API_DIR = HERE.parents[3] / "api"
WORKDIR = Path(os.environ.get("IHUI_P3_03_WORKDIR") or (HERE / "p3-03-final"))
WORKDIR.mkdir(parents=True, exist_ok=True)
VENV_PY = AI_DIR / ".venv" / "Scripts" / "python.exe"
if not VENV_PY.exists():
    VENV_PY = AI_DIR / ".venv" / "bin" / "python"
WORKER_SCRIPT = HERE / "worker_runner.ts"
BASE_PORT = 8899
TASK_PORT = 8898


def load_env() -> dict[str, str]:
    env: dict[str, str] = {}
    for line in (API_DIR / ".env").read_text(encoding="utf-8").splitlines():
        m = re.match(r"^([A-Z0-9_]+)=(.*)$", line)
        if m:
            env[m.group(1)] = m.group(2).strip().strip('"').strip("'")
    return env


API_ENV = load_env()
DSN = API_ENV["DATABASE_URL"]
REDIS_URL = API_ENV["REDIS_URL"]
NODE = (
    r"C:\Program Files\nodejs\node.exe"
    if Path(r"C:\Program Files\nodejs\node.exe").exists()
    else (shutil.which("node") or "node")
)


def port_open(port: int) -> bool:
    with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as s:
        s.settimeout(0.5)
        return s.connect_ex(("127.0.0.1", port)) == 0


def spawn(cmd: list[str], cwd: Path, env: dict[str, str], log_path: Path):
    fh = open(log_path, "w", encoding="utf-8")
    creationflags = 0x08000000 if os.name == "nt" else 0
    proc = subprocess.Popen(
        cmd, cwd=str(cwd), env=env, stdout=fh, stderr=subprocess.STDOUT, creationflags=creationflags
    )
    return proc, fh


def stop_proc(proc, fh) -> None:
    if proc is None:
        return
    try:
        if proc.poll() is None:
            proc.terminate()
            try:
                proc.wait(timeout=10)
            except Exception:  # noqa: BLE001
                proc.kill()
                try:
                    proc.wait(timeout=5)
                except Exception:  # noqa: BLE001
                    pass
    except Exception:  # noqa: BLE001
        pass
    try:
        fh.close()
    except Exception:  # noqa: BLE001
        pass


def base_env(prefix: str, shards: int, role: str, port: int | None = None) -> dict[str, str]:
    env = os.environ.copy()
    env.update(API_ENV)
    env.update(
        {
            "ENABLE_WORKER": "false",
            "IHUI_HTTP_CONN_PER_IP": "400",
            "DB_POOL_MAX": "5" if role == "api" else "4",
            # 每个 apps/api 实例有两套 PG 连接：主查询池 DB_POOL_MAX + 请求上下文租约池
            # （rls-context 默认 32/实例）。不收紧租约池，2 API × (5+32) + 8 worker×4
            # + 任务板 8 + 常驻服务 ≈147 > PG max_connections=100，会触发连接耗尽。
            "CONTEXT_LEASE_POOL_MAX": "12",
            "AGENT_MESSAGE_STREAM_PREFIX": prefix,
            "AGENT_MESSAGE_STREAM_SHARDS": str(shards),
        }
    )
    if port is not None:
        env["PORT"] = str(port)
    env.pop("AGENT_MESSAGE_FABRIC_WORKER", None)
    return env


def verify_hierarchy(
    rows: list[tuple[Any, ...]],
    team_ids: list[str],
    layout: dict[str, Any],
    member_counts: dict[str, tuple[int, int]],
) -> dict[str, Any]:
    """校验 1 总部→60 部门→1000 小组 的 parent/depth/path 与直连成员上限。"""
    dept_n = int(layout.get("deptCount") or 0)
    group_n = int(layout.get("groupCount") or 0)
    hq_id = team_ids[0] if team_ids else ""
    dept_ids = set(team_ids[1 : 1 + dept_n])
    group_ids = set(team_ids[1 + dept_n : 1 + dept_n + group_n])
    by_id = {str(r[0]): r for r in rows}
    errors: list[str] = []
    depth_counts = {0: 0, 1: 0, 2: 0}
    for row in rows:
        depth = int(row[2] or 0)
        depth_counts[depth] = depth_counts.get(depth, 0) + 1
    if len(rows) != 1 + dept_n + group_n:
        errors.append(f"team_total {len(rows)} != {1 + dept_n + group_n}")
    if depth_counts != {0: 1, 1: dept_n, 2: group_n}:
        errors.append(f"depth_counts={depth_counts}")

    hq = by_id.get(hq_id)
    hq_depth = int(hq[2]) if hq and hq[2] is not None else -1
    if not hq or hq[1] is not None or hq_depth != 0 or str(hq[3]) != f"/{hq_id}":
        errors.append("hq_bad")
    for did in dept_ids:
        row = by_id.get(did)
        if not row:
            errors.append(f"missing_dept:{did}")
            break
        row_depth = int(row[2]) if row[2] is not None else -1
        if str(row[1]) != hq_id or row_depth != 1 or str(row[3]) != f"/{hq_id}/{did}":
            errors.append(f"dept_bad:{did}")
            break
        total, agents = member_counts.get(did, (0, 0))
        if agents != 0 or total > 500:
            errors.append(f"dept_members_bad:{did}:{total}/{agents}")
            break
    for gid in group_ids:
        row = by_id.get(gid)
        if not row:
            errors.append(f"missing_group:{gid}")
            break
        parent = str(row[1]) if row[1] is not None else ""
        row_depth = int(row[2]) if row[2] is not None else -1
        if parent not in dept_ids or row_depth != 2 or str(row[3]) != f"/{hq_id}/{parent}/{gid}":
            errors.append(f"group_tree_bad:{gid}")
            break
        total, agents = member_counts.get(gid, (0, 0))
        if agents != 60 or total > 500:
            errors.append(f"group_members_bad:{gid}:{total}/{agents}")
            break
    # 每个小组 ≤500 直连（除小组外其它团队也不得超 500）
    for tid, (total, _agents) in member_counts.items():
        if total > 500:
            errors.append(f"direct_member_cap_exceeded:{tid}:{total}")
            break
    return {
        "valid": not errors,
        "errors": errors[:5],
        "depth_counts": depth_counts,
        "hq": hq_id,
        "departments": len(dept_ids),
        "groups": len(group_ids),
        "member_teams": len(member_counts),
        "max_direct_members": max((t for t, _ in member_counts.values()), default=0),
        "min_group_agents": min(
            (member_counts.get(g, (0, 0))[1] for g in group_ids), default=0
        ),
        "max_group_agents": max(
            (member_counts.get(g, (0, 0))[1] for g in group_ids), default=0
        ),
    }


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--seats", type=int, default=60000)
    ap.add_argument("--soak-duration", type=float, default=86400.0)
    ap.add_argument("--hb-paced-rate", type=float, default=2000.0)
    ap.add_argument("--hb-batch-size", type=int, default=1000)
    ap.add_argument("--soak-msg-rate", type=float, default=10.0)
    ap.add_argument("--soak-msg-batch-size", type=int, default=250)
    ap.add_argument("--soak-task-rate", type=float, default=1.0)
    ap.add_argument("--soak-sample-interval", type=float, default=60.0)
    ap.add_argument("--workers", type=int, default=4)
    ap.add_argument("--shards", type=int, default=8)
    ap.add_argument("--worker-batch", type=int, default=500)
    ap.add_argument("--worker-block-ms", type=int, default=200)
    ap.add_argument("--min-heartbeat-rate", type=float, default=2000.0)
    ap.add_argument("--setup-concurrency", type=int, default=24)
    ap.add_argument("--hb-concurrency", type=int, default=8)
    ap.add_argument("--tasks", type=int, default=60000)
    ap.add_argument("--claim-setup-concurrency", type=int, default=64)
    ap.add_argument("--claim-concurrency", type=int, default=200)
    ap.add_argument("--race-attempts", type=int, default=50)
    ap.add_argument("--api-count", type=int, default=1)
    ap.add_argument("--startup-timeout", type=float, default=2400.0)
    ap.add_argument("--async-drain-timeout", type=float, default=900.0)
    ap.add_argument("--redis-drain-timeout", type=float, default=300.0)
    ap.add_argument("--no-verify-inbox", action="store_true")
    ap.add_argument("--raw-out", type=Path, default=WORKDIR / "raw.json")
    ap.add_argument("--verify-out", type=Path, default=WORKDIR / "verify.json")
    ap.add_argument("--checkpoint-out", type=Path, default=WORKDIR / "checkpoints.jsonl")
    ap.add_argument("--md-out", type=Path, default=WORKDIR / "summary.md")
    args = ap.parse_args()

    if args.api_count < 1:
        raise SystemExit("至少需要 1 个 API 进程")
    if args.shards < args.workers:
        raise SystemExit("--shards 不能小于 --workers（一进程至少一槽位）")
    if args.soak_duration <= 0:
        raise SystemExit("--soak-duration 必须大于 0")

    stamp = str(int(time.time()))
    run_id = f"p33{stamp}"
    prefix = f"ihui:p3-03-soak-{stamp}"
    orch_log = WORKDIR / f"p3-03-orchestrator-{stamp}.log"
    orch_pid_path = WORKDIR / f"p3-03-orchestrator-{stamp}.pid"
    orch_pid_path.write_text(str(os.getpid()), encoding="ascii")

    def log(msg: str) -> None:
        line = f"[{time.strftime('%Y-%m-%d %H:%M:%S')}] {msg}"
        with open(orch_log, "a", encoding="utf-8") as f:
            f.write(line + "\n")
        if sys.stdout is not None:
            print(line, flush=True)

    raw_out: Path = args.raw_out if args.raw_out.is_absolute() else args.raw_out.resolve()
    verify_out: Path = args.verify_out if args.verify_out.is_absolute() else args.verify_out.resolve()
    checkpoint_out: Path = (
        (args.checkpoint_out if args.checkpoint_out.is_absolute() else args.checkpoint_out.resolve())
        if args.checkpoint_out
        else raw_out.with_suffix(".checkpoints.jsonl")
    )
    api_specs = [
        {
            "idx": i,
            "port": BASE_PORT + i,
            "base": f"http://127.0.0.1:{BASE_PORT + i}",
            "log": WORKDIR / f"api-p33-{stamp}-{i}.log",
        }
        for i in range(args.api_count)
    ]
    api_urls = ",".join(spec["base"] for spec in api_specs)
    summary: dict = {
        "stamp": stamp,
        "run_id": run_id,
        "stream_prefix": prefix,
        "orchestrator_log": str(orch_log),
        "args": vars(args)
        | {
            "raw_out": str(raw_out),
            "verify_out": str(verify_out),
            "checkpoint_out": str(checkpoint_out),
            "md_out": str(args.md_out or ""),
        },
        "checks": {},
        "phases": {},
    }
    log(f"AT6-P3-03 soak 启动 run_id={run_id} duration={args.soak_duration}s seats={args.seats}")
    api_procs: list[dict] = []
    workers: list[dict] = []
    task_proc = None
    task_fh = None
    r = redis.Redis.from_url(REDIS_URL, decode_responses=True)
    loadtest_log = WORKDIR / f"loadtest-p33-{stamp}.log"
    team_ids: list[str] = []
    task_server_log = WORKDIR / f"task-server-p33-{stamp}.log"
    summary["phases"]["preflight"] = {
        "at": time.time(),
        "ports_free": not any(port_open(p) for p in [TASK_PORT, *[s["port"] for s in api_specs]]),
    }

    try:
        occupied = [p for p in [TASK_PORT, *[s["port"] for s in api_specs]] if port_open(p)]
        if occupied:
            raise RuntimeError(f"端口 {occupied} 已被占用，先确认是否残留临时服务再重试")

        # 1) 启动任务板最小服务（PG 后端，校验 /health backend=postgres）
        ts_env = os.environ.copy()
        ts_env.update(API_ENV)
        task_proc, task_fh = spawn(
            [
                str(VENV_PY),
                "-m",
                "app.scripts.loadtest_team_tasks_server",
                "--port",
                str(TASK_PORT),
                "--dsn",
                DSN,
            ],
            AI_DIR,
            ts_env,
            task_server_log,
        )
        ts_deadline = time.time() + 180.0
        ts_health: dict[str, Any] | None = None
        while time.time() < ts_deadline:
            if task_proc.poll() is not None:
                raise AssertionError(
                    f"任务板服务提前退出: {task_server_log.read_text(encoding='utf-8', errors='ignore')[-2000:]}"
                )
            try:
                resp = httpx.get(f"http://127.0.0.1:{TASK_PORT}/health", timeout=2.0)
                if resp.status_code == 200:
                    ts_health = resp.json()
                    if ts_health.get("backend") == "postgres":
                        break
            except Exception:  # noqa: BLE001
                pass
            time.sleep(1.0)
        else:
            raise AssertionError("timeout waiting task server health backend=postgres")
        summary["task_server"] = {
            "port": TASK_PORT,
            "pid": task_proc.pid,
            "log": str(task_server_log),
            "health": ts_health,
        }

        # 2) 依次启动纯 API 并逐个等待健康。tsx 首次链接数千模块在 Windows 上极慢，
        #    两个 API 同时冷启动会互相抢磁盘 I/O 双双超时；串行冷启动虽总耗时相近但每一步有确定性上限。
        api_cmd = [NODE, "--max-old-space-size=4096", "--import", "tsx", "src/index.ts"]
        for spec in api_specs:
            log(f"starting API {spec['port']}")
            proc, fh = spawn(
                api_cmd,
                API_DIR,
                base_env(prefix, args.shards, "api", spec["port"]),
                spec["log"],
            )
            api_procs.append({"spec": spec, "proc": proc, "fh": fh})
            api_deadline = time.time() + args.startup_timeout
            while time.time() < api_deadline:
                if proc.poll() is not None:
                    raise AssertionError(
                        f"API {spec['port']} 提前退出: {spec['log'].read_text(encoding='utf-8', errors='ignore')[-2000:]}"
                    )
                try:
                    resp = httpx.get(spec["base"] + "/health", timeout=2.0)
                    if resp.status_code == 200:
                        break
                except Exception:  # noqa: BLE001
                    pass
                time.sleep(1.0)
            else:
                raise AssertionError(f"timeout waiting API {spec['port']} healthy")
            log(f"API {spec['port']} healthy")
        summary["phases"]["api_ready_at"] = time.time()
        summary["apis"] = [
            {
                "idx": a["spec"]["idx"],
                "port": a["spec"]["port"],
                "base": a["spec"]["base"],
                "pid": a["proc"].pid,
                "log": str(a["spec"]["log"]),
            }
            for a in api_procs
        ]

        # 3) 并行启动独立 worker 进程（一进程一槽位，多分片按 shard % poolSize 分配）
        def start_one_worker(idx: int) -> dict:
            log_path = WORKDIR / f"worker-p33-{stamp}-{idx}.log"
            env = base_env(prefix, args.shards, "worker")
            env.update(
                {
                    "AGENT_MESSAGE_WORKER_POOL_SIZE": str(args.workers),
                    "AGENT_MESSAGE_WORKER_POOL_INDEX": str(idx),
                    "AGENT_MESSAGE_WORKER_BATCH_SIZE": str(args.worker_batch),
                    "AGENT_MESSAGE_WORKER_BLOCK_MS": str(args.worker_block_ms),
                    "AGENT_MESSAGE_WORKER_CLAIM_IDLE_MS": "3000",
                    "AGENT_MESSAGE_WORKER_CLAIM_EVERY_MS": "2000",
                    "AGENT_MESSAGE_WORKER_REQUEUE_EVERY_MS": "10000",
                }
            )
            proc, fh = spawn([NODE, "--import", "tsx", str(WORKER_SCRIPT)], API_DIR, env, log_path)
            return {"idx": idx, "proc": proc, "fh": fh, "log": log_path}

        workers = [start_one_worker(i) for i in range(args.workers)]

        def all_ready():
            for a in api_procs:
                if a["proc"].poll() is not None:
                    raise AssertionError(
                        f"API {a['spec']['port']} 提前退出: {a['spec']['log'].read_text(encoding='utf-8', errors='ignore')[-2000:]}"
                    )
                try:
                    resp = httpx.get(a["spec"]["base"] + "/health", timeout=2.0)
                    if resp.status_code != 200:
                        return None
                except Exception:  # noqa: BLE001
                    return None
            for w in workers:
                if w["proc"].poll() is not None:
                    raise AssertionError(
                        f"worker {w['idx']} 提前退出: {w['log'].read_text(encoding='utf-8', errors='ignore')[-2000:]}"
                    )
                if "WORKER_READY" not in w["log"].read_text(encoding="utf-8", errors="ignore"):
                    return None
            return True

        deadline = time.time() + args.startup_timeout
        while time.time() < deadline:
            if all_ready():
                break
            time.sleep(1.0)
        else:
            raise AssertionError(f"timeout waiting for {args.api_count} APIs healthy + workers ready")
        summary["startup_ready_at"] = time.time()
        summary["phases"]["startup_ready_at"] = time.time()
        for a in api_procs:
            a["spec"]["healthy"] = True
        log(f"任务板/API/{args.workers} worker 全部就绪，准备启动 24h soak")

        worker_meta = []
        for w in workers:
            text = w["log"].read_text(encoding="utf-8", errors="ignore")
            m = re.search(
                r"WORKER_READY (\S+) shards=(\d+) owned=([\d,]+) pool=(\d+)/(\d+)", text
            )
            worker_meta.append(
                {
                    "idx": w["idx"],
                    "pid": w["proc"].pid,
                    "log": str(w["log"]),
                    "consumerName": m.group(1) if m else None,
                    "ownedShards": [int(x) for x in m.group(3).split(",")] if m else None,
                    "pool": m.group(4) + "/" + m.group(5) if m else None,
                }
            )
        summary["workers"] = worker_meta

        # 4) 六万席位 24 小时稳定性压测（P3-03 soak 模式）
        cmd = [
            str(VENV_PY),
            "-m",
            "app.scripts.loadtest_agent_team",
            "--api-url",
            api_specs[0]["base"],
            "--api-urls",
            api_urls,
            "--orchestration-url",
            f"http://127.0.0.1:{TASK_PORT}",
            "--user-id",
            USER_ID,
            "--seats",
            str(args.seats),
            "--run-id",
            run_id,
            "--team-layout",
            "federated",
            "--setup-concurrency",
            str(args.setup_concurrency),
            "--hb-rounds",
            "1",
            "--hb-batch-size",
            str(args.hb_batch_size),
            "--hb-concurrency",
            str(args.hb_concurrency),
            "--hb-interval",
            "0",
            "--hb-paced-rate",
            str(args.hb_paced_rate),
            "--hb-paced-duration",
            "60",
            "--p2p-rate",
            "0",
            "--p2p-duration",
            "0",
            "--sender-mode",
            "seat",
            "--tasks",
            str(args.tasks),
            "--claim-setup-concurrency",
            str(args.claim_setup_concurrency),
            "--claim-concurrency",
            str(args.claim_concurrency),
            "--race-attempts",
            str(args.race_attempts),
            "--message-mode",
            "async",
            "--msg-rate",
            "0",
            "--msg-duration",
            "0",
            "--msg-batch-size",
            "250",
            "--msg-concurrency",
            "4",
            "--soak-duration",
            str(args.soak_duration),
            "--soak-msg-rate",
            str(args.soak_msg_rate),
            "--soak-msg-batch-size",
            str(args.soak_msg_batch_size),
            "--soak-task-rate",
            str(args.soak_task_rate),
            "--soak-sample-interval",
            str(args.soak_sample_interval),
            "--soak-checkpoint-out",
            str(checkpoint_out),
            "--max-latency-samples",
            "20000",
            "--async-drain-timeout",
            str(args.async_drain_timeout),
            "--timeout",
            "60",
            "--progress-interval",
            "60",
            "--json-out",
            str(raw_out),
        ]
        if args.md_out:
            cmd.extend(["--md-out", str(args.md_out)])
        if args.no_verify_inbox:
            cmd.append("--no-verify-inbox")
        for a in api_procs:
            cmd.extend(["--watch-pid", str(a["proc"].pid)])
        for w in workers:
            cmd.extend(["--watch-pid", str(w["proc"].pid)])
        if task_proc is not None:
            cmd.extend(["--watch-pid", str(task_proc.pid)])
        env_lt = os.environ.copy()
        env_lt.update(API_ENV)
        lt_started = time.time()
        summary["phases"]["loadtest_started_at"] = lt_started
        log(f"启动 loadtest soak 子进程（目标 {args.soak_duration}s，含建团/心跳/认领/排空）")
        with open(loadtest_log, "w", encoding="utf-8") as lt_fh:
            lt = subprocess.run(
                cmd,
                cwd=str(AI_DIR),
                env=env_lt,
                stdout=lt_fh,
                stderr=subprocess.STDOUT,
                timeout=args.soak_duration + 18000.0 + 3600.0,
                creationflags=0x08000000 if os.name == "nt" else 0,
            )
        lt_elapsed = round(time.time() - lt_started, 2)
        summary["phases"]["loadtest_finished_at"] = time.time()
        summary["phases"]["loadtest_elapsed_s"] = lt_elapsed
        log(f"loadtest 子进程结束 returncode={lt.returncode} 耗时 {lt_elapsed}s")
        summary["loadtest"] = {
            "returncode": lt.returncode,
            "elapsed_s": lt_elapsed,
            "log": str(loadtest_log),
            "raw_json": str(raw_out),
        }
        if lt.returncode != 0:
            raise AssertionError(
                f"压测脚手架退出码 {lt.returncode}: {loadtest_log.read_text(encoding='utf-8', errors='ignore')[-3000:]}"
            )
        raw = json.loads(raw_out.read_text(encoding="utf-8"))
        meta = raw.get("meta", {})
        team_ids = list(meta.get("team_ids") or [])
        layout = meta.get("federated_layout") or {}
        summary["loadtest_meta"] = {
            "run_id": meta.get("run_id"),
            "team_id": meta.get("team_id"),
            "team_count": len(team_ids),
            "team_layout": meta.get("team_layout"),
            "federated_layout": layout,
            "config": meta.get("config"),
            "total_duration_s": meta.get("total_duration_s"),
        }
        summary["loadtest_api_urls"] = meta.get("api_urls")
        summary["pagination_verification"] = raw.get("pagination_verification")

        # 5) 真库独立对账（此时 API / worker 均存活；席位在线窗口读数必须趁热取）
        with psycopg.connect(DSN, autocommit=True) as conn:
            with conn.cursor() as cur:
                if team_ids:
                    cur.execute(
                        "SELECT count(*)::int, count(*) FILTER (WHERE status='delivered')::int, "
                        "count(*) FILTER (WHERE status='pending')::int, "
                        "count(*) FILTER (WHERE status='failed')::int, "
                        "count(*) FILTER (WHERE status='dead')::int "
                        "FROM agent_messages WHERE team_id = ANY(%s)",
                        (team_ids,),
                    )
                    msg_counts = cur.fetchone()
                    cur.execute(
                        "SELECT count(*)::int FROM agent_team_inbox WHERE team_id = ANY(%s)",
                        (team_ids,),
                    )
                    inbox_count = cur.fetchone()[0]
                    cur.execute(
                        "SELECT count(*)::int, count(*) FILTER (WHERE member_kind='agent')::int, "
                        "count(DISTINCT member_id) FILTER (WHERE member_kind='agent')::int "
                        "FROM agent_team_members WHERE team_id = ANY(%s)",
                        (team_ids,),
                    )
                    member_row = cur.fetchone()
                    cur.execute(
                        "SELECT count(*)::int FROM agent_messages WHERE team_id = ANY(%s) "
                        "AND from_member_kind = 'agent' AND from_member_id LIKE %s",
                        (team_ids, f"loadtest-seat-{run_id}-%"),
                    )
                    seat_sender_count = cur.fetchone()[0]
                    cur.execute(
                        "SELECT id::text, parent_team_id::text, depth, path, name "
                        "FROM agent_teams WHERE id = ANY(%s)",
                        (team_ids,),
                    )
                    team_rows = list(cur.fetchall())
                    cur.execute(
                        "SELECT team_id::text, count(*)::int, "
                        "count(*) FILTER (WHERE member_kind='agent')::int "
                        "FROM agent_team_members WHERE team_id = ANY(%s) GROUP BY team_id",
                        (team_ids,),
                    )
                    member_counts = {
                        str(row[0]): (int(row[1]), int(row[2])) for row in cur.fetchall()
                    }
                    cur.execute(
                        "SELECT count(*)::int, count(*) FILTER (WHERE owner <> '')::int, "
                        "count(*) FILTER (WHERE status='in_progress')::int, "
                        "count(DISTINCT owner) FILTER (WHERE owner <> '')::int "
                        "FROM team_tasks WHERE team_id = ANY(%s)",
                        (team_ids,),
                    )
                    task_row = cur.fetchone()
                else:
                    msg_counts = (0, 0, 0, 0, 0)
                    inbox_count = member_row = (0, 0, 0)
                    seat_sender_count = 0
                    team_rows = []
                    member_counts = {}
                    task_row = (0, 0, 0, 0)

                cur.execute(
                    "SELECT count(*)::int, "
                    "count(*) FILTER (WHERE status='online' AND last_heartbeat_at >= now() - interval '90 seconds')::int "
                    "FROM agent_instances WHERE instance_key LIKE %s",
                    (f"loadtest:{run_id}:%",),
                )
                seat_total, seat_online = cur.fetchone()
                cur.execute("SELECT current_setting('max_connections')::int")
                pg_max_connections = cur.fetchone()[0]
                cur.execute(
                    "SELECT count(*)::int FROM pg_stat_activity WHERE datname = current_database()"
                )
                pg_connections_now = cur.fetchone()[0]

        hierarchy = verify_hierarchy(team_rows, team_ids, layout, member_counts)
        summary["db_verification"] = {
            "teams": len(team_ids),
            "messages_total": msg_counts[0],
            "messages_delivered": msg_counts[1],
            "messages_pending": msg_counts[2],
            "messages_failed": msg_counts[3],
            "messages_dead": msg_counts[4],
            "inbox_total": inbox_count,
            "members_total": member_row[0],
            "agent_members_total": member_row[1],
            "distinct_agent_members": member_row[2],
            "seat_sender_messages": seat_sender_count,
            "seats_total": seat_total,
            "seats_online_90s": seat_online,
            "tasks_total": task_row[0],
            "tasks_claimed": task_row[1],
            "tasks_in_progress": task_row[2],
            "tasks_distinct_owners": task_row[3],
            "hierarchy": hierarchy,
        }
        # 双 API × (主查询 5 + 请求上下文租约 12) + 8 worker × 4 + 任务板服务 8 = 74 连接预算
        api_pool_main = 5
        api_lease_pool = 12
        worker_pool = 4
        task_pool = 8
        pool_budget = args.api_count * (api_pool_main + api_lease_pool) + args.workers * worker_pool + task_pool
        summary["pool_verification"] = {
            "api_processes": args.api_count,
            "worker_processes": args.workers,
            "task_server_processes": 1,
            "db_pool_max_api": api_pool_main,
            "context_lease_pool_max_api": api_lease_pool,
            "db_pool_max_worker": worker_pool,
            "db_pool_max_task_server": task_pool,
            "pool_budget_connections": pool_budget,
            "pg_max_connections": pg_max_connections,
            "pg_reserved_for_other_services": 20,
            "pg_connections_at_capture": pg_connections_now,
            "pg_headroom_at_capture": pg_max_connections - pg_connections_now,
            "connections_within_budget": pool_budget <= pg_max_connections - 20
            and pg_connections_now <= pg_max_connections - 5,
        }

        # 6) 真 Redis 独立读数：等 worker 把 ACK 写回再判定
        stream_keys = [f"{prefix}:s{i}" for i in range(args.shards)]

        def pending_snapshot() -> list[tuple[int, Any]]:
            out: list[tuple[int, Any]] = []
            for key in stream_keys:
                p: int = 0
                lag_v: Any = 0
                try:
                    for g in r.xinfo_groups(key):
                        if str(g.get("name")) == f"{prefix}:workers":
                            p = int(g.get("pending") or 0)
                            raw_lag = g.get("lag")
                            lag_v = (
                                int(raw_lag)
                                if raw_lag is not None and str(raw_lag).isdigit()
                                else (0 if raw_lag is None else raw_lag)
                            )
                except Exception:  # noqa: BLE001
                    pass
                out.append((p, lag_v))
            return out

        ack_started = time.time()
        ack_deadline = ack_started + args.redis_drain_timeout
        last_pending = pending_snapshot()
        while time.time() < ack_deadline and any(
            p != 0 or lag not in (0, "0") for p, lag in last_pending
        ):
            time.sleep(0.5)
            last_pending = pending_snapshot()
        summary["redis_ack_drain"] = {
            "waited_s": round(time.time() - ack_started, 2),
            "timeout_s": args.redis_drain_timeout,
            "drained": all(p == 0 and lag in (0, "0") for p, lag in last_pending),
            "pending_by_shard": [p for p, _ in last_pending],
        }
        redis_stats = []
        for key in stream_keys:
            length = int(r.xlen(key) or 0)
            pending = consumers = 0
            lag = None
            try:
                groups = r.xinfo_groups(key)
                for g in groups:
                    if str(g.get("name")) == f"{prefix}:workers":
                        pending = int(g.get("pending") or 0)
                        consumers = int(g.get("consumers") or 0)
                        lag = g.get("lag")
            except Exception:  # noqa: BLE001
                pass
            redis_stats.append(
                {
                    "key": key,
                    "length": length,
                    "pending": pending,
                    "consumers": consumers,
                    "lag": int(lag) if lag is not None and str(lag).isdigit() else lag,
                }
            )
        lengths = [s["length"] for s in redis_stats]
        summary["redis_verification"] = {
            "streams": redis_stats,
            "dead_length": int(r.xlen(f"{prefix}:dead") or 0),
            "max_shard_length": max(lengths) if lengths else 0,
            "min_shard_length": min(lengths) if lengths else 0,
        }

        # 7) 验收判定（对应路线图 §4 第 6 条：连续 24 小时稳定性、内存/连接无泄漏、错误率 <0.1%）
        suites = raw.get("suites", {})
        soak_info = raw.get("soak") or {}
        summary["soak"] = soak_info
        soak_hb = suites.get("soak_heartbeat", {})
        soak_msg = suites.get("soak_message", {})
        soak_tc = suites.get("soak_task_create", {})
        soak_tcl = suites.get("soak_task_claim", {})
        online = (raw.get("online_verification") or {}).get("all_online")
        async_ver = raw.get("async_verification")
        async_delivery = raw.get("async_delivery")
        claim_suite = suites.get("claim", {})
        claim_create = suites.get("claim_create", {})
        race = (claim_suite.get("same_task_race") or {}) if isinstance(claim_suite, dict) else {}
        pagination = raw.get("pagination_verification") or {}
        initial_expected_tasks = args.tasks + (1 if args.race_attempts > 0 else 0)
        soak_tc_ok = int(soak_tc.get("ok_units") or 0)
        soak_tcl_ok = int(soak_tcl.get("ok_units") or 0)
        soak_msg_ok = int(soak_msg.get("ok_units") or 0)
        soak_hb_ok = int(soak_hb.get("ok_units") or 0)
        duration_actual = max(float(soak_info.get("duration_actual_s") or 0.0), 0.001)
        duration_denom = max(float(soak_info.get("duration_target_s") or 0.0), 0.001)
        conn_analysis = soak_info.get("connections_leak_analysis") or {}
        owned_flat = sorted(s for w in worker_meta for s in (w.get("ownedShards") or []))
        hb_rate_actual = round(soak_hb_ok / duration_denom, 2)
        msg_rate_actual = round(soak_msg_ok / duration_denom, 3)
        task_rate_actual = round(soak_tc_ok / duration_denom, 3)
        checks = {
            "setup_zero_loss": suites.get("setup", {}).get("failed_units") == 0,
            "hierarchy_tree_valid": bool(hierarchy.get("valid")),
            "seats_registered_60000": summary["db_verification"]["agent_members_total"] >= args.seats
            and summary["db_verification"]["distinct_agent_members"] >= args.seats,
            "member_pagination_verified": bool(pagination.get("verified")),
            "heartbeat_zero_loss": suites.get("heartbeat", {}).get("failed_units") == 0
            and suites.get("heartbeat", {}).get("ok_units")
            == suites.get("heartbeat", {}).get("offered_units"),
            "soak_duration_met": bool(soak_info.get("duration_met")),
            "soak_no_abort": soak_info.get("aborted_reason") is None,
            "soak_heartbeat_zero_loss": soak_hb.get("failed_units") == 0
            and soak_hb.get("ok_units") == soak_hb.get("offered_units")
            and soak_hb_ok > 0,
            "soak_heartbeat_rate_met": hb_rate_actual >= args.min_heartbeat_rate,
            "soak_message_zero_loss": soak_msg.get("failed_units") == 0
            and soak_msg.get("ok_units") == soak_msg.get("offered_units")
            and soak_msg_ok > 0,
            "soak_message_rate_met": msg_rate_actual >= args.soak_msg_rate * 0.99,
            "soak_task_zero_loss": soak_tc.get("failed_units") == 0
            and soak_tcl.get("failed_units") == 0
            and soak_tcl_ok == soak_tc_ok
            and soak_tc_ok > 0,
            "soak_task_rate_met": task_rate_actual >= args.soak_task_rate * 0.99,
            "soak_error_rate_under_0_1pct": bool(soak_info.get("error_rate_under_0_1pct")),
            "memory_no_leak": soak_info.get("memory_leak_suspected") is False,
            "connections_no_leak": conn_analysis.get("status") == "ok"
            and soak_info.get("connections_leak_suspected") is False,
            "disk_headroom_ok": bool(soak_info.get("disk_headroom_ok")),
            "checkpoint_series_present": checkpoint_out.exists()
            and int(soak_info.get("checkpoint_samples") or 0) >= 2,
            "online_target_met": bool(online),
            "db_seats_online_90s": summary["db_verification"]["seats_online_90s"] >= args.seats,
            "async_drained": bool(async_delivery and async_delivery.get("drained"))
            and int((async_delivery or {}).get("delivered_delta") or 0) >= soak_msg_ok,
            "zero_loss_inbox": True
            if args.no_verify_inbox
            else bool(async_ver and async_ver.get("zero_loss")),
            "db_all_delivered": summary["db_verification"]["messages_pending"] == 0
            and summary["db_verification"]["messages_failed"] == 0
            and summary["db_verification"]["messages_dead"] == 0,
            "db_inbox_equals_delivered": summary["db_verification"]["inbox_total"]
            == summary["db_verification"]["messages_delivered"],
            "db_seat_sender_messages_ok": summary["db_verification"]["seat_sender_messages"]
            == summary["db_verification"]["messages_total"]
            and summary["db_verification"]["messages_total"] >= soak_msg_ok,
            "claim_create_zero_loss": claim_create.get("failed_units") == 0
            and claim_create.get("ok_units") == args.tasks,
            "claim_unique_winners": claim_suite.get("winners") == args.seats
            and claim_suite.get("unique_winner_tasks") == args.seats
            and claim_suite.get("duplicate_claims") == 0
            and claim_suite.get("zero_conflict") is True
            and claim_suite.get("unexpected_errors") == 0
            and claim_suite.get("empty_responses") == 0
            and claim_suite.get("owner_mismatches") == 0,
            "claim_race_one_winner": race.get("one_winner") is True and race.get("winners") == 1,
            "tasks_soak_claimed_in_db": summary["db_verification"]["tasks_total"]
            == initial_expected_tasks + soak_tc_ok
            and summary["db_verification"]["tasks_claimed"]
            == summary["db_verification"]["tasks_total"]
            and summary["db_verification"]["tasks_in_progress"]
            == summary["db_verification"]["tasks_total"]
            and summary["db_verification"]["tasks_distinct_owners"] >= args.seats,
            "redis_no_pending": all(
                s["pending"] == 0 and (s["lag"] in (0, "0", None)) for s in redis_stats
            ),
            "redis_ack_drained_eventually": bool(summary["redis_ack_drain"]["drained"]),
            "redis_dead_zero": summary["redis_verification"]["dead_length"] == 0,
            "redis_wakeup_retained": sum(lengths) >= soak_msg_ok,
            "multi_api_healthy": len(api_procs) == args.api_count
            and all(a["proc"].poll() is None for a in api_procs)
            and len(summary.get("loadtest_api_urls") or []) == args.api_count,
            "task_server_healthy": task_proc.poll() is None
            and (summary.get("task_server", {}).get("health") or {}).get("backend") == "postgres",
            "workers_cover_all_shards": len(worker_meta) == args.workers
            and owned_flat == list(range(args.shards)),
            "redis_single_consumer_per_shard": all(s["consumers"] == 1 for s in redis_stats),
            "pg_connections_under_budget": summary["pool_verification"]["connections_within_budget"],
        }
        summary["soak_rates"] = {
            "duration_actual_s": duration_actual,
            "heartbeat_ok_units": soak_hb_ok,
            "heartbeat_rate_per_s": hb_rate_actual,
            "message_ok_units": soak_msg_ok,
            "message_rate_per_s": msg_rate_actual,
            "task_pairs_ok_units": soak_tc_ok,
            "task_claim_ok_units": soak_tcl_ok,
            "task_rate_per_s": task_rate_actual,
            "soak_error_rate": soak_info.get("error_rate"),
        }
        summary["checks"] = checks
        summary["ok"] = all(checks.values())
        summary["raw_summary"] = {
            "setup": suites.get("setup"),
            "heartbeat": suites.get("heartbeat"),
            "claim_create": claim_create,
            "claim": claim_suite,
            "soak_heartbeat": soak_hb,
            "soak_message": soak_msg,
            "soak_task_create": soak_tc,
            "soak_task_claim": soak_tcl,
            "online_verification": raw.get("online_verification"),
            "async_delivery": async_delivery,
            "async_verification": async_ver,
            "pagination_verification": pagination,
            "memory": raw.get("memory"),
            "soak": soak_info,
        }
    except Exception as exc:  # noqa: BLE001
        summary["ok"] = False
        summary["error"] = repr(exc)
    finally:
        for w in workers:
            stop_proc(w.get("proc"), w.get("fh"))
        for a in api_procs:
            stop_proc(a.get("proc"), a.get("fh"))
        stop_proc(task_proc, task_fh)
        if not team_ids:
            try:
                with psycopg.connect(DSN, autocommit=True) as conn:
                    with conn.cursor() as cur:
                        cur.execute(
                            "SELECT id::text FROM agent_teams WHERE name LIKE %s",
                            (f"loadtest-{run_id}%",),
                        )
                        team_ids = [row[0] for row in cur.fetchall()]
            except Exception as exc:  # noqa: BLE001
                summary["cleanupTeamLookupError"] = repr(exc)
        cleanup_errors: list[str] = []
        try:
            with psycopg.connect(DSN, autocommit=True) as conn:
                with conn.cursor() as cur:
                    if team_ids:
                        cur.execute("SELECT to_regclass('public.team_tasks') IS NOT NULL")
                        has_tasks = bool(cur.fetchone()[0])
                        if has_tasks:
                            try:
                                cur.execute(
                                    "DELETE FROM team_tasks WHERE team_id = ANY(%s)", (team_ids,)
                                )
                            except Exception as exc:  # noqa: BLE001
                                cleanup_errors.append(f"team_tasks:{exc!r}")
                        cur.execute("DELETE FROM agent_messages WHERE team_id = ANY(%s)", (team_ids,))
                        cur.execute(
                            "DELETE FROM agent_team_inbox WHERE team_id = ANY(%s)", (team_ids,)
                        )
                        cur.execute(
                            "DELETE FROM agent_team_members WHERE team_id = ANY(%s)", (team_ids,)
                        )
                        cur.execute("DELETE FROM agent_teams WHERE id = ANY(%s)", (team_ids,))
                    cur.execute(
                        "DELETE FROM agent_instances WHERE instance_key LIKE %s",
                        (f"loadtest:{run_id}:%",),
                    )
            summary["cleanup_db"] = "done"
        except Exception as exc:  # noqa: BLE001
            cleanup_errors.append(f"db:{exc!r}")
            summary["cleanup_db_error"] = repr(exc)
        if cleanup_errors:
            summary["cleanup_errors"] = cleanup_errors
        try:
            keys = list(r.scan_iter(match=f"{prefix}:*"))
            if keys:
                r.delete(*keys)
            summary["cleanup_redis"] = {"deleted": len(keys)}
        except Exception as exc:  # noqa: BLE001
            summary["cleanup_redis_error"] = repr(exc)
        try:
            r.close()
        except Exception:  # noqa: BLE001
            pass
        try:
            with psycopg.connect(DSN, autocommit=True) as conn:
                with conn.cursor() as cur:
                    cur.execute(
                        "SELECT count(*)::int FROM agent_teams WHERE name LIKE %s",
                        (f"loadtest-{run_id}%",),
                    )
                    left_teams = cur.fetchone()[0]
                    cur.execute(
                        "SELECT count(*)::int FROM agent_team_members WHERE member_id LIKE %s",
                        (f"loadtest-seat-{run_id}-%",),
                    )
                    left_members = cur.fetchone()[0]
                    cur.execute(
                        "SELECT count(*)::int FROM agent_instances WHERE instance_key LIKE %s",
                        (f"loadtest:{run_id}:%",),
                    )
                    left_seats = cur.fetchone()[0]
                    cur.execute("SELECT to_regclass('public.team_tasks') IS NOT NULL")
                    has_tasks = bool(cur.fetchone()[0])
                    if has_tasks and team_ids:
                        cur.execute(
                            "SELECT count(*)::int FROM team_tasks WHERE team_id = ANY(%s)",
                            (team_ids,),
                        )
                        left_tasks = cur.fetchone()[0]
                    else:
                        left_tasks = 0
            rc = redis.Redis.from_url(REDIS_URL, decode_responses=True)
            try:
                redis_left = len(list(rc.scan_iter(match=f"{prefix}:*")))
            finally:
                rc.close()
            summary["cleanup_check"] = {
                "teams_left": left_teams,
                "members_left": left_members,
                "seats_left": left_seats,
                "tasks_left": left_tasks,
                "redis_keys_left": redis_left,
            }
            cleanup_ok = (
                left_teams == 0
                and left_members == 0
                and left_seats == 0
                and left_tasks == 0
                and redis_left == 0
            )
            summary["checks"]["cleanup_all_zero"] = cleanup_ok
            if summary.get("checks"):
                summary["checks"]["cleanup_all_zero"] = cleanup_ok
                summary["ok"] = bool(summary.get("ok")) and cleanup_ok
        except Exception as exc:  # noqa: BLE001
            summary["cleanup_check_error"] = repr(exc)
        summary["raw_exists"] = raw_out.exists()
        verify_out.parent.mkdir(parents=True, exist_ok=True)
        verify_out.write_text(json.dumps(summary, ensure_ascii=False, indent=2), encoding="utf-8")
        (WORKDIR / "p3-03-verify-last.json").write_text(
            json.dumps(summary, ensure_ascii=False, indent=2), encoding="utf-8"
        )
        log(f"验收汇总已写入 {verify_out} ok={summary.get('ok')}")

    if sys.stdout is not None:
        print(
            json.dumps(
                {
                    k: summary.get(k)
                    for k in (
                        "ok",
                        "run_id",
                        "error",
                        "checks",
                        "loadtest",
                        "db_verification",
                        "pool_verification",
                        "redis_ack_drain",
                        "cleanup_db",
                        "cleanup_check",
                    )
                },
                ensure_ascii=False,
                indent=2,
            ),
            flush=True,
        )
    return 0 if summary.get("ok") else 1


if __name__ == "__main__":
    sys.exit(main())
