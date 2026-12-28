# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""额度恢复后按优先级自动续跑剩余 live 评测(P0 复测 / P1-5 / P1-6 / Agentic)。

背景(2026-12-17):
- 零付费 WorkBuddy 号池 3 个启用账号当日 100 额度已全部用尽(remaining=0),
  白天无法拿到 036/020/030 复测、幻觉 32 条、办公隐藏 21 条、Agentic 真实分;
- 每日 00:05 签到会重新发放免费额度,但人工守着等不现实;
- 本脚本由 `golden_watch.py` 在后台按退避间隔调用:额度一恢复就把剩余阶段
  跑完并落文件;供给仍中断时写日志返回 3(未判定),绝不编造分数。

产物(全部落文件,pythonw 下 stdout 不可见):
- 日志   <repo>/.tmp/pending-live-<YYYYMMDD>.log
- 状态   <repo>/fc-bench/bfcl-data/.pending-live-state.json
- 结果   <repo>/fc-bench/bfcl-data/fc-shadow-p0fix-retest.json 等(见 _stage_specs)
"""

from __future__ import annotations

import datetime as dt
import json
import os
import subprocess
import sys
from dataclasses import dataclass
from pathlib import Path
from typing import Any, Callable

HERE = Path(__file__).resolve().parent
if str(HERE) not in sys.path:
    sys.path.insert(0, str(HERE))

import nightly_golden_run as nightly  # noqa: E402

DATA = nightly.DATA
TMP = nightly.TMP
REPO = nightly.REPO
AI_SERVICE = nightly.AI_SERVICE
PYTHON = nightly.PYTHON
RUNNER = nightly.RUNNER
MODEL = nightly.MODEL
AGENTIC_RUNNER = REPO / "fc-bench" / "enterprise" / "agentloop_bfcl_agentic_bench.py"
BUCKET_STATS = AI_SERVICE / "scripts" / "golden_bucket_stats.py"
CASES_DIR = AI_SERVICE / "tests" / "golden"
HALLUCINATION_CASES = CASES_DIR / "hallucination_golden.jsonl"
OFFICE_HIDDEN_CASES = CASES_DIR / "chinese_office_hidden_golden.jsonl"
AI_SERVICE_ENV_FILE = AI_SERVICE / ".env"
STATE_PATH = DATA / ".pending-live-state.json"
ATTEMPT_EPOCH_PATH = TMP / ".pending-live-last-attempt"
RETRY_GAP_SECONDS = 3 * 3600
STAGE_TIMEOUT_SECONDS = 4 * 3600
_NO_WINDOW = nightly._NO_WINDOW


@dataclass(frozen=True)
class StageSpec:
    """一个可独立判完成的 live 评测阶段。"""

    stage_id: str
    title: str
    out_name: str
    min_graded: int
    build_cmd: Callable[[Path, Path], list[str]]
    needs_agent_token: bool = True
    post_process: str = ""


def _now() -> dt.datetime:
    return dt.datetime.now(dt.timezone.utc)


def _iso(now: dt.datetime) -> str:
    return now.isoformat(timespec="seconds")


def _load_state() -> dict[str, Any]:
    try:
        data = json.loads(STATE_PATH.read_text(encoding="utf-8"))
        if isinstance(data, dict):
            data.setdefault("completed", {})
            return data
    except (OSError, json.JSONDecodeError):
        pass
    return {"completed": {}}


def _save_state(state: dict[str, Any]) -> None:
    STATE_PATH.parent.mkdir(parents=True, exist_ok=True)
    tmp = STATE_PATH.with_suffix(".json.tmp")
    tmp.write_text(json.dumps(state, ensure_ascii=False, indent=2), encoding="utf-8")
    tmp.replace(STATE_PATH)


def all_stages_completed() -> bool:
    completed = _load_state().get("completed") or {}
    return all(spec.stage_id in completed for spec in _stage_specs())


def _last_attempt_at() -> dt.datetime | None:
    try:
        raw = ATTEMPT_EPOCH_PATH.read_text(encoding="utf-8").strip()
        return dt.datetime.fromisoformat(raw)
    except (OSError, ValueError):
        return None


def _mark_attempt(now: dt.datetime | None = None) -> None:
    now = now or _now()
    ATTEMPT_EPOCH_PATH.parent.mkdir(parents=True, exist_ok=True)
    ATTEMPT_EPOCH_PATH.write_text(_iso(now), encoding="utf-8")


def should_attempt(
    now: dt.datetime | None = None,
    gap_seconds: int = RETRY_GAP_SECONDS,
    last_attempt: dt.datetime | None = None,
) -> bool:
    """所有阶段完成前,距上次尝试至少 gap 秒才再试(避免每 30 分钟空打号池)。"""
    now = now or _now()
    if last_attempt is None:
        last_attempt = _last_attempt_at()
    if last_attempt is None:
        return True
    if now.tzinfo is None:
        now = now.replace(tzinfo=dt.timezone.utc)
    if last_attempt.tzinfo is None:
        last_attempt = last_attempt.replace(tzinfo=dt.timezone.utc)
    return (now - last_attempt).total_seconds() >= max(0, int(gap_seconds))


def _golden_cmd(
    out: Path,
    progress_log: Path,
    *,
    cases_file: Path | None = None,
    case_ids: str = "",
) -> list[str]:
    cmd = [
        str(PYTHON),
        str(RUNNER),
        "--via-agent",
        "--agent-url",
        nightly.AGENT_URL,
        "--model",
        MODEL,
        "--agent-timeout",
        "600",
        "--max-rounds",
        "10",
        "--abort-on-supply",
        "3",
        "--log",
        str(progress_log),
        "--out",
        str(out),
    ]
    if cases_file is not None:
        cmd.extend(["--cases-file", str(cases_file)])
    if case_ids:
        cmd.extend(["--case-ids", case_ids])
    return cmd


def _agentic_cmd(
    out: Path,
    progress_log: Path,
    *,
    suite: str,
    variant: str = "base",
    memory_backend: str = "kv",
    result_dir: Path | None = None,
) -> list[str]:
    # 仅 workbuddy/ 前缀走 workbuddy 标记；doubao/trae/qoder 等 admin 号池句柄
    # 走产品同源通路(--provider product)，不能硬编码 workbuddy 把元数据也写错。
    provider = "workbuddy" if MODEL.startswith("workbuddy/") else "product"
    cmd = [
        str(PYTHON),
        str(AGENTIC_RUNNER),
        "--suite",
        suite,
        "--model",
        MODEL,
        "--provider",
        provider,
        "--abort-on-supply",
        "3",
        "--out",
        str(out),
    ]
    if suite == "web_search":
        cmd.extend(["--variant", variant])
    if suite == "memory":
        cmd.extend(["--memory-backend", memory_backend])
        if result_dir is not None:
            cmd.extend(["--result-dir", str(result_dir)])
    return cmd


def _stage_specs(stamp: str = "") -> list[StageSpec]:
    """按优先级排列:小批复测 → P1-5 → P1-6 → Agentic web → Agentic memory。"""
    del stamp  # 输出固定文件名,便于跨天重试与报告引用

    def golden(out_name: str, min_graded: int, **kwargs: Any) -> StageSpec:
        def build(out: Path, progress_log: Path) -> list[str]:
            return _golden_cmd(out, progress_log, **kwargs)

        return StageSpec(
            stage_id=out_name,
            title=out_name,
            out_name=out_name,
            min_graded=min_graded,
            build_cmd=build,
        )

    def agentic(
        stage_id: str,
        *,
        suite: str,
        min_graded: int,
        variant: str = "base",
        memory_backend: str = "kv",
    ) -> StageSpec:
        def build(out: Path, progress_log: Path) -> list[str]:
            result_dir = DATA / "agentic-memory-snapshots" / memory_backend
            return _agentic_cmd(
                out,
                progress_log,
                suite=suite,
                variant=variant,
                memory_backend=memory_backend,
                result_dir=result_dir,
            )

        return StageSpec(
            stage_id=stage_id,
            title=stage_id,
            out_name=stage_id,
            min_graded=min_graded,
            build_cmd=build,
            needs_agent_token=False,
        )

    return [
        golden(
            "fc-shadow-p0fix-retest.json",
            3,
            case_ids="fc-golden-036,fc-golden-020,fc-golden-030",
        ),
        golden("fc-hallucination-live.json", 32, cases_file=HALLUCINATION_CASES),
        StageSpec(
            stage_id="fc-office-hidden-live.json",
            title="fc-office-hidden-live.json",
            out_name="fc-office-hidden-live.json",
            min_graded=21,
            build_cmd=lambda out, progress_log: _golden_cmd(
                out, progress_log, cases_file=OFFICE_HIDDEN_CASES
            ),
            post_process="office_buckets",
        ),
        agentic("agentic-web-base-live.json", suite="web_search", variant="base", min_graded=100),
        agentic(
            "agentic-web-no_snippet-live.json",
            suite="web_search",
            variant="no_snippet",
            min_graded=100,
        ),
        agentic(
            "agentic-memory-kv-live.json",
            suite="memory",
            memory_backend="kv",
            min_graded=155,
        ),
        agentic(
            "agentic-memory-vector-live.json",
            suite="memory",
            memory_backend="vector",
            min_graded=155,
        ),
        agentic(
            "agentic-memory-rec_sum-live.json",
            suite="memory",
            memory_backend="rec_sum",
            min_graded=155,
        ),
    ]


def _log(path: Path, text: str) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    with path.open("a", encoding="utf-8") as fh:
        fh.write(f"[{dt.datetime.now().strftime('%H:%M:%S')}] {text}\n")


def _report_undetermined(rep: dict[str, Any], min_graded: int) -> str:
    """golden 报告的未判定原因:供给中断/可判数不足/存在供给失败用例。"""
    if rep.get("aborted_due_to_supply"):
        return "供给中断导致跑批中止(aborted_due_to_supply)"
    try:
        graded = int(rep.get("graded") or 0)
    except (TypeError, ValueError):
        graded = 0
    if graded < min_graded:
        return f"可判用例不足 graded={graded} < {min_graded}"
    # 供给失败混在 graded 里会被误算成产品失败;用 runner 的单一判据再筛一遍。
    try:
        from run_function_call_golden import _is_supply_failure

        bad = [
            str(r.get("id"))
            for r in (rep.get("results") or [])
            if isinstance(r, dict) and _is_supply_failure(r)
        ]
        if bad:
            return f"用例供给失败未熔断({','.join(bad[:3])})"
    except Exception:  # noqa: BLE001 - 脚本导入失败不改变主判据
        pass
    return ""


def _agentic_undetermined(payload: Any, min_graded: int) -> str:
    """Agentic 输出的未判定原因:供给中断/执行不全/存在供给失败用例。"""
    if not isinstance(payload, dict):
        return "输出不是 JSON 对象"
    if payload.get("aborted_due_to_supply"):
        return "供给中断导致跑批中止(aborted_due_to_supply)"
    executed = int(payload.get("executed") or payload.get("done") or 0)
    total = int(payload.get("total_cases") or 0)
    if executed < min_graded or (total and total < min_graded):
        return f"执行用例不足 executed={executed} total={total} < {min_graded}"
    for item in payload.get("results") or []:
        if not isinstance(item, dict):
            continue
        if item.get("supply_error"):
            return f"用例 {item.get('id')} 供给失败未熔断"
        if item.get("error"):
            detail = str(item.get("error"))[:120]
            return f"用例 {item.get('id')} 执行失败未熔断: {detail}"
    return ""


def _run_subprocess(
    cmd: list[str],
    env: dict[str, str],
    log_path: Path,
    timeout: int,
) -> tuple[int, bool]:
    _log(log_path, "run: " + " ".join(cmd))
    try:
        proc = subprocess.run(
            cmd,
            cwd=str(REPO),
            capture_output=True,
            text=True,
            encoding="utf-8",
            errors="replace",
            env=env,
            timeout=timeout,
            creationflags=_NO_WINDOW,
        )
    except subprocess.TimeoutExpired:
        _log(log_path, f"UNDETERMINED: 子进程超过 {timeout}s 已终止")
        return 124, True
    except (OSError, subprocess.SubprocessError) as exc:
        _log(log_path, f"UNDETERMINED: 子进程启动失败 {type(exc).__name__}: {exc}")
        return 125, False
    for line in (proc.stdout or "").splitlines()[-10:]:
        _log(log_path, "  " + line)
    if proc.stderr:
        _log(log_path, "  stderr-tail: " + proc.stderr[-300:])
    _log(log_path, f"exit={proc.returncode}")
    return proc.returncode, False


def _run_office_buckets(log_path: Path) -> str:
    out = DATA / "fc-office-hidden-buckets.json"
    cmd = [
        str(PYTHON),
        str(BUCKET_STATS),
        "--results",
        str(DATA / "fc-office-hidden-live.json"),
        "--cases",
        str(OFFICE_HIDDEN_CASES),
        "--json-out",
        str(out),
    ]
    code, _ = _run_subprocess(cmd, dict(os.environ), log_path, 300)
    if code != 0 or not out.exists():
        return f"分桶统计失败 exit={code}"
    return ""


def _default_eval_gateway_base(env: dict[str, str]) -> str:
    """自动探测当前健康可用的账号池网关（8805 首选、失败自动兜底）。"""
    if str(AI_SERVICE) not in sys.path:
        sys.path.insert(0, str(AI_SERVICE))
    from app.core.account_pool_gateway import resolve_account_pool_gateway

    return resolve_account_pool_gateway(
        env=env,
        relay_key=env.get("ACCOUNT_POOL_RELAY_API_KEY", ""),
    )


def _eval_env(base_env: dict[str, str]) -> dict[str, str]:
    """评测子进程环境:Agentic CLI 直连 admin 号池网关必须显式给基址与 relay 票。

    2026-12-17 实测:ai-service .env 的 API_SERVICE_URL=8805 会让 CLI 打错网关;
    `raccoon/...`、`doubao/...` 等 admin 号池渠道句柄要经 8802/8815 的 /v1 账号
    池反代。可用 IHUI_EVAL_ACCOUNT_POOL_BASE 指向专用评测网关(如 8815)。

    2026-12-20:守护进程启动时进程环境里没有 ai-service/.env 的键,旧实现只复制
    os.environ,导致 Agentic 子进程缺 ACCOUNT_POOL_RELAY_API_KEY/LLM_PROVIDERS,
    全部用例静默失败成空回复。这里先加载 .env,再让调用方显式环境覆盖。
    2026-12-20 晚:不再默认写死 8802;未显式指定或设为 ``auto`` 时自动探测健康网关,
    首选长期在线的 8805,探测失败才自动兜底 8802,避免开发会话重启 8802 把评测打断。
    """
    env = dict(base_env)
    try:
        from dotenv import dotenv_values

        file_env = {
            str(k): str(v)
            for k, v in dotenv_values(AI_SERVICE_ENV_FILE).items()
            if v is not None
        }
        for k, v in env.items():
            file_env[k] = v
        env = file_env
    except Exception:  # noqa: BLE001 - 缺 dotenv 时退回原环境
        pass
    raw_base = (
        env.get("IHUI_EVAL_ACCOUNT_POOL_BASE")
        or env.get("ACCOUNT_POOL_GATEWAY_BASE")
        or ""
    ).strip()
    if raw_base and raw_base.lower() != "auto":
        base = raw_base
    else:
        base = _default_eval_gateway_base(env) or "http://127.0.0.1:8805/v1"
    base = base.strip().rstrip("/")
    if not base.endswith("/v1"):
        base += "/v1"
    env["ACCOUNT_POOL_GATEWAY_BASE"] = base
    env["ACCOUNT_POOL_TRANSPORT"] = "relay"
    return env


def _assert_eval_instance(log_path: Path) -> bool:
    if not RUNNER.exists() or not AGENTIC_RUNNER.exists():
        _log(log_path, "UNDETERMINED: runner 不存在")
        return False
    return nightly._ensure_eval_instance(log_path)


def main(argv: list[str] | None = None) -> int:
    del argv
    stamp = dt.datetime.now().strftime("%Y%m%d")
    log_path = TMP / f"pending-live-{stamp}.log"
    state = _load_state()
    completed: dict[str, Any] = state.setdefault("completed", {})
    specs = _stage_specs(stamp)
    if all(s.stage_id in completed for s in specs):
        _log(log_path, "所有 pending live 阶段均已完成,跳过")
        return 0

    _mark_attempt()
    state["last_attempt_at"] = _iso(_now())
    _save_state(state)
    _log(log_path, f"start model={MODEL} url={nightly.AGENT_URL}")

    if not _assert_eval_instance(log_path):
        return 3

    token = ""
    for spec in specs:
        if spec.stage_id in completed:
            continue
        out_path = DATA / spec.out_name
        progress_log = TMP / f"pending-live-{spec.stage_id}-progress.log"
        env = _eval_env(os.environ)
        if spec.needs_agent_token:
            token = nightly._mint_token(log_path)
            if not token:
                _log(log_path, f"UNDETERMINED: 阶段 {spec.stage_id} 令牌签发失败")
                return 3
            env["IHUI_AGENT_TOKEN"] = token
        _log(log_path, f"stage {spec.stage_id} 开始")
        cmd = spec.build_cmd(out_path, progress_log)
        code, timed_out = _run_subprocess(cmd, env, log_path, STAGE_TIMEOUT_SECONDS)
        if timed_out:
            return 3
        if not out_path.exists():
            _log(log_path, f"UNDETERMINED: 阶段 {spec.stage_id} 未产出 {out_path}")
            return 3
        try:
            payload = json.loads(out_path.read_text(encoding="utf-8"))
        except (OSError, json.JSONDecodeError) as exc:
            _log(log_path, f"UNDETERMINED: 阶段 {spec.stage_id} 报告读不了: {exc}")
            return 3

        if spec.post_process == "office_buckets":
            undetermined = _report_undetermined(payload, spec.min_graded)
        elif spec.needs_agent_token:
            undetermined = _report_undetermined(payload, spec.min_graded)
        else:
            undetermined = _agentic_undetermined(payload, spec.min_graded)
        if undetermined:
            _log(log_path, f"UNDETERMINED: 阶段 {spec.stage_id} {undetermined},保持未完成留待下轮")
            return 3
        if spec.post_process == "office_buckets":
            err = _run_office_buckets(log_path)
            if err:
                _log(log_path, f"WARN: {spec.stage_id} 结果已完成,但 {err}(可离线重算)")

        completed[spec.stage_id] = {
            "at": _iso(_now()),
            "file": str(out_path),
            "passed": payload.get("passed"),
            "graded": payload.get("graded", payload.get("executed")),
            "total": payload.get("total", payload.get("total_cases")),
        }
        state["completed"] = completed
        _save_state(state)
        _log(
            log_path,
            f"stage {spec.stage_id} 完成 passed={payload.get('passed')} "
            f"graded={payload.get('graded', payload.get('executed'))} exit={code}",
        )

    _log(log_path, "all pending live stages completed")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
