# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""夜间 function call 回归跑批(P0-2 升级版,2026-12-17)。

由 `golden_watch.py`(HKCU Run `IHUI-Golden-Daily` → pythonw 无窗)每日 03:30 触发。
旧版直打 8802 网关的 glm-5.4、每晚只跑一次:测的不是产品 `/api/agents/execute`
路径,单次读数也分不清「偶发抽风」和「真回归」。本版改成:

1. 守卫评测实例 8814(通过 `deploy/local-prod/run-ai-eval.ps1` 带 AGENT_EVAL_SHADOW=1
   启动,零弹窗):/health 探不通才拉起,120 秒等不起来 ⇒ `undetermined` 退出码 3;
2. 现签评测令牌(`benchmarks/tool-use/mint_e2e_token.mjs --ttl-sec 21600`);
3. 同一套 golden 50 条走真实 `--via-agent --agent-url .../api/agents/execute`
   重复跑 `GOLDEN_NIGHTLY_REPEAT` 次(默认 3),每份报告落
   `fc-golden-nightly-<stamp>-r<i>.json`;
4. 用 `golden_repeat_stats.py`(单源)聚合:3/3 才算稳定通过,1~2 次记 flaky,
   0 次记稳定失败;对比上一份 latest(仅当 model 相同):
   - 回归 = 上次通过、这次 0/3;转好 = 上次没过、这次 3/3;
5. 退出码:2=有回归(写 ALERT) / 0=全部 3/3 稳定通过 / 1=有失败或波动但非回归
   / 3=未判定(实例或令牌起不来、超时、无报告)。

产物(全部落文件,pythonw 下 stdout 不可见):
- 日志   C:\\IHUI-AI\\.tmp\\golden-nightly-<YYYYMMDD>.log
- 分次   C:\\IHUI-AI\\fc-bench\\bfcl-data\\fc-golden-nightly-<YYYYMMDD>-r<i>.json
- 合并   C:\\IHUI-AI\\fc-bench\\bfcl-data\\fc-golden-nightly-<YYYYMMDD>.json
- 基线   C:\\IHUI-AI\\fc-bench\\bfcl-data\\fc-golden-nightly-latest.json(每夜覆盖)
- 告警   C:\\IHUI-AI\\.tmp\\golden-nightly-ALERT.txt(只在有回归时写/覆盖)
"""

from __future__ import annotations

import datetime as dt
import json
import os
import shutil
import subprocess
import sys
import time
import urllib.error
import urllib.request
from pathlib import Path
from typing import Any

HERE = Path(__file__).resolve().parent
if str(HERE) not in sys.path:
    sys.path.insert(0, str(HERE))

from golden_repeat_stats import aggregate, render_markdown  # noqa: E402

REPO = HERE.parents[2]  # apps/ai-service/scripts → 仓库根
AI_SERVICE = REPO / "apps" / "ai-service"
PYTHON = AI_SERVICE / ".venv" / "Scripts" / "python.exe"
RUNNER = AI_SERVICE / "scripts" / "run_function_call_golden.py"
DATA = REPO / "fc-bench" / "bfcl-data"
TMP = REPO / ".tmp"
AGENT_URL = os.environ.get(
    "GOLDEN_AGENT_URL", "http://127.0.0.1:8814/api/agents/execute"
).rstrip("/")
HEALTH_URL = (
    AGENT_URL[: -len("/api/agents/execute")] + "/health"
    if AGENT_URL.endswith("/api/agents/execute")
    else AGENT_URL + "/health"
)
# 2026-12-17 李总拍板:夜间跑批改走 admin 号池模型(workbuddy 免费额度每日 300
# 会耗尽,且 3 个启用号并发上限低)。默认 doubao/seed-lite-7b:admin 号池 10 号启用,
# 直测带 tools 返回 tool_calls 稳定;仍可用 GOLDEN_MODEL 显式覆盖。
MODEL = os.environ.get("GOLDEN_MODEL", "doubao/seed-lite-7b")
REPEAT = max(1, int(os.environ.get("GOLDEN_NIGHTLY_REPEAT", "3") or "3"))
WAIT_SECONDS = 120
POLL_SECONDS = 5
# 整夜预算(含 3 次重复):03:30 起跑最迟 07:30 收口;超时按未判定处理(退出码 3),
# 不写日期戳,下一轮醒来还能重试。
RUN_TIMEOUT_SECONDS = 4 * 60 * 60
EVAL_START = REPO / "deploy" / "local-prod" / "run-ai-eval.ps1"
TOKEN_MINT = REPO / "benchmarks" / "tool-use" / "mint_e2e_token.mjs"
TOKEN_FILE = REPO / "tmp_e2e_stub" / "token.txt"
# Windows 零弹窗铁律:subprocess 一律 CREATE_NO_WINDOW,不弹控制台。
_NO_WINDOW = 0x08000000 if os.name == "nt" else 0


def _log(path: Path, text: str) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    with path.open("a", encoding="utf-8") as fh:
        fh.write(f"[{dt.datetime.now().strftime('%H:%M:%S')}] {text}\n")


def _health_ok(url: str, timeout: float = 5.0) -> bool:
    try:
        with urllib.request.urlopen(url, timeout=timeout) as resp:
            return int(resp.status) == 200
    except (urllib.error.URLError, ConnectionError, OSError, ValueError):
        return False


def _ensure_eval_instance(log_path: Path) -> bool:
    """8814 未起时用官方脚本拉起(无窗),等 /health 200。"""
    if _health_ok(HEALTH_URL):
        return True
    if not EVAL_START.exists():
        _log(log_path, f"UNDETERMINED: 评测实例未起且启动脚本不存在 {EVAL_START}")
        return False
    pwsh = shutil.which("pwsh") or shutil.which("powershell") or ""
    if not pwsh:
        _log(log_path, "UNDETERMINED: 找不到 pwsh/powershell,无法拉起评测实例")
        return False
    try:
        proc = subprocess.run(
            [pwsh, "-NoProfile", "-File", str(EVAL_START)],
            capture_output=True,
            text=True,
            encoding="utf-8",
            errors="replace",
            timeout=90,
            creationflags=_NO_WINDOW,
        )
        _log(log_path, f"评测实例拉起 exit={proc.returncode} out={(proc.stdout or '').strip()[-200:]}")
    except (OSError, subprocess.SubprocessError) as exc:
        _log(log_path, f"评测实例拉起失败: {type(exc).__name__}: {exc}")
    waited = 0
    while waited < WAIT_SECONDS:
        if _health_ok(HEALTH_URL):
            return True
        time.sleep(POLL_SECONDS)
        waited += POLL_SECONDS
    _log(log_path, f"UNDETERMINED: 评测实例 {HEALTH_URL} 等 {WAIT_SECONDS}s 未就绪")
    return False


def _mint_token(log_path: Path) -> str:
    """现签 6 小时评测令牌(role=1);失败返回空串由调用方记未判定。"""
    node = shutil.which("node") or r"C:\Program Files\nodejs\node.exe"
    if not Path(node).exists():
        _log(log_path, f"UNDETERMINED: 找不到 node({node}),无法现签评测令牌")
        return ""
    try:
        proc = subprocess.run(
            [node, str(TOKEN_MINT), "--ttl-sec", "21600"],
            cwd=str(REPO),
            capture_output=True,
            text=True,
            encoding="utf-8",
            errors="replace",
            timeout=60,
            creationflags=_NO_WINDOW,
        )
        if proc.returncode != 0:
            _log(log_path, f"UNDETERMINED: 令牌签发失败 exit={proc.returncode} {(proc.stderr or '')[-300:]}")
            return ""
    except (OSError, subprocess.SubprocessError) as exc:
        _log(log_path, f"UNDETERMINED: 令牌签发异常 {type(exc).__name__}: {exc}")
        return ""
    try:
        token = TOKEN_FILE.read_text(encoding="utf-8").strip()
    except OSError:
        token = ""
    if not token:
        _log(log_path, f"UNDETERMINED: 令牌文件为空 {TOKEN_FILE}")
    return token


def _build_runner_cmd(report_path: Path, progress_log: Path) -> list[str]:
    """单次 via-agent(影子沙箱)跑批命令。"""
    return [
        str(PYTHON),
        str(RUNNER),
        "--via-agent",
        "--agent-url",
        AGENT_URL,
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
        str(report_path),
    ]


def _baseline_pass_ids(report: dict[str, Any] | None) -> set[str]:
    """从上一份报告里取「通过」的用例 id,兼容旧单次格式与新 stats 格式。"""
    if not report:
        return set()
    ids: set[str] = set()
    if report.get("cases"):
        for c in report.get("cases") or []:
            if c.get("status") == "stable_pass":
                ids.add(str(c.get("id")))
        return ids
    for item in report.get("results") or []:
        if item.get("ok") is True and not item.get("skipped"):
            ids.add(str(item.get("id")))
    return ids


def _diff_against_baseline(
    cases: list[dict[str, Any]], baseline_ids: set[str]
) -> dict[str, list[str]]:
    """回归 = 上次通过这次稳定失败(0/3);转好 = 上次没过这次 3/3。"""
    regressions: list[str] = []
    improvements: list[str] = []
    for c in cases:
        cid = str(c.get("id"))
        status = c.get("status")
        if status == "skipped":
            continue
        if cid in baseline_ids and status == "fail":
            regressions.append(cid)
        elif cid not in baseline_ids and status == "stable_pass":
            improvements.append(cid)
    return {"regressions": sorted(regressions), "improvements": sorted(improvements)}


def _exit_code_for(regressions: list[str], summary: dict[str, Any]) -> int:
    if regressions:
        return 2
    if summary.get("always_fail_cases") == 0 and summary.get("flaky_cases") == 0:
        return 0
    return 1


def _report_undetermined(rep: dict[str, Any]) -> str:
    """供给中断/零可判用例的跑批不算「今天判过」,返回原因供上层记 exit 3。

    run_function_call_golden 在号池耗尽时仍会写出 JSON(带 aborted_due_to_supply /
    graded=0)。若把它当普通失败聚合,会出现 flaky=0、always_fail=0 → exit 0 并
    写日期戳,把「没判」冒充成「判过」;按 §0.3 必须显式未判定并留待下轮重试。
    """
    if rep.get("aborted_due_to_supply"):
        return "供给中断导致跑批中止(aborted_due_to_supply)"
    if "graded" in rep:
        try:
            graded = int(rep.get("graded") or 0)
        except (TypeError, ValueError):
            graded = 0
        if graded <= 0:
            return f"可判用例为 0(graded={rep.get('graded')!r})"
    try:
        total = int(rep.get("total") or 0)
    except (TypeError, ValueError):
        total = 0
    if total <= 0:
        return "报告用例数为 0"
    return ""


def main() -> int:
    stamp = dt.datetime.now().strftime("%Y%m%d")
    log_path = TMP / f"golden-nightly-{stamp}.log"
    report_path = DATA / f"fc-golden-nightly-{stamp}.json"
    latest_path = DATA / "fc-golden-nightly-latest.json"
    alert_path = TMP / "golden-nightly-ALERT.txt"

    _log(log_path, f"start model={MODEL} repeat={REPEAT} url={AGENT_URL}")
    if not RUNNER.exists():
        _log(log_path, f"ABORT: runner 不存在 {RUNNER}")
        return 3
    if not _ensure_eval_instance(log_path):
        return 3
    token = _mint_token(log_path)
    if not token:
        return 3

    env = dict(os.environ)
    env["IHUI_AGENT_TOKEN"] = token
    deadline = time.monotonic() + RUN_TIMEOUT_SECONDS
    reports: list[dict[str, Any]] = []
    run_meta: list[dict[str, Any]] = []
    for i in range(1, REPEAT + 1):
        per_path = (
            report_path
            if REPEAT == 1
            else DATA / f"fc-golden-nightly-{stamp}-r{i}.json"
        )
        progress_log = TMP / f"golden-nightly-{stamp}-r{i}-progress.log"
        cmd = _build_runner_cmd(per_path, progress_log)
        remaining = deadline - time.monotonic()
        if remaining <= 0:
            _log(log_path, f"UNDETERMINED: 整夜预算 {RUN_TIMEOUT_SECONDS}s 已用尽,第 {i}/{REPEAT} 次未跑")
            return 3
        _log(log_path, f"run {i}/{REPEAT}: " + " ".join(cmd))
        try:
            proc = subprocess.run(
                cmd,
                capture_output=True,
                text=True,
                encoding="utf-8",
                errors="replace",
                env=env,
                timeout=remaining,
                creationflags=_NO_WINDOW,
            )
        except subprocess.TimeoutExpired:
            _log(log_path, f"UNDETERMINED: 第 {i} 次超过整夜预算 {RUN_TIMEOUT_SECONDS}s,已终止(本夜不写戳)")
            return 3
        for line in (proc.stdout or "").splitlines()[-15:]:
            _log(log_path, "  " + line)
        if proc.stderr:
            _log(log_path, "  stderr-tail: " + (proc.stderr or "")[-400:])
        _log(log_path, f"runner exit={proc.returncode}")
        if not per_path.exists():
            _log(log_path, f"UNDETERMINED: 第 {i} 次未产出报告 {per_path}")
            return 3
        try:
            rep = json.loads(per_path.read_text(encoding="utf-8"))
        except (OSError, json.JSONDecodeError) as exc:
            _log(log_path, f"UNDETERMINED: 第 {i} 次报告读不了: {exc}")
            return 3
        undetermined = _report_undetermined(rep)
        if undetermined:
            _log(log_path, f"UNDETERMINED: 第 {i} 次 {undetermined},本夜不写戳,留待下轮重试")
            return 3
        reports.append(rep)
        run_meta.append(
            {
                "file": per_path.name,
                "passed": rep.get("passed"),
                "graded": rep.get("graded"),
                "skipped_count": rep.get("skipped_count"),
            }
        )
        _log(
            log_path,
            f"  run {i}/{REPEAT} 读数: passed={rep.get('passed')}/{rep.get('graded')} skipped={rep.get('skipped_count')}",
        )

    stats = aggregate(reports)
    summary = stats["summary"]
    cases = stats["cases"]

    prev: dict[str, Any] | None = None
    if latest_path.exists():
        try:
            prev = json.loads(latest_path.read_text(encoding="utf-8"))
        except (OSError, json.JSONDecodeError):
            prev = None
    if prev and prev.get("model") == MODEL:
        diff = _diff_against_baseline(cases, _baseline_pass_ids(prev))
        diff_note = ""
    elif prev:
        diff = {"regressions": [], "improvements": []}
        diff_note = f"上一份基线 model={prev.get('model')} 与本次 {MODEL} 不同,首夜不做回归比对"
    else:
        diff = {"regressions": [], "improvements": []}
        diff_note = "无历史基线,首夜只建基线"
    regressions = diff["regressions"]

    combined = {
        "date": stamp,
        "model": MODEL,
        "repeat": REPEAT,
        "summary": summary,
        "cases": cases,
        "regressions": regressions,
        "improvements": diff["improvements"],
        "baseline_note": diff_note,
        "runs": run_meta,
    }
    try:
        DATA.mkdir(parents=True, exist_ok=True)
        report_path.write_text(
            json.dumps(combined, ensure_ascii=False, indent=2), encoding="utf-8"
        )
        latest_path.write_text(
            json.dumps(combined, ensure_ascii=False, indent=2), encoding="utf-8"
        )
    except OSError as exc:
        _log(log_path, f"报告写入失败(不影响本次读数): {exc}")

    md = render_markdown(stats)
    for line in md.splitlines():
        _log(log_path, "  " + line)
    if diff_note:
        _log(log_path, f"baseline: {diff_note}")

    code = _exit_code_for(regressions, summary)
    if code == 2:
        try:
            alert_path.parent.mkdir(parents=True, exist_ok=True)
            alert_path.write_text(
                f"{dt.datetime.now().isoformat(timespec='seconds')} 回归 {len(regressions)} 条: {regressions}\n"
                f"报告: {report_path}\n日志: {log_path}\n",
                encoding="utf-8",
            )
            _log(log_path, f"ALERT 已写: {alert_path}")
        except OSError as exc:
            _log(log_path, f"ALERT 写入失败: {exc}")
    elif code == 0 and alert_path.exists():
        try:
            alert_path.unlink()
            _log(log_path, "全过且无回归,历史告警已清")
        except OSError:
            pass
    _log(log_path, f"done exit={code}")
    return code


if __name__ == "__main__":
    sys.exit(main())
