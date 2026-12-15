# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""夜间 function call 回归跑批(2026-12-15 立)。

由计划任务 `IHUI-Golden-Nightly` 每日 03:30 用 pythonw 静默启动(零弹窗铁律):
  pythonw.exe nightly_golden_run.py

流程:
1. 探活 8802 网关,最多等 180 秒(每 15 秒一次);起不来 ⇒ 记 `undetermined` 退出码 3,
   绝不把「没判」写成「判过」(铁律 3);
2. 跑 20 条 golden(与最新一份 nightly 报告比对);
3. 有回归 ⇒ 写 ALERT 文件 + 退出码 2;无回归全过 ⇒ 退出码 0;有失败但非回归 ⇒ 退出码 1。

产物(全部落文件,pythonw 下 stdout 不可见):
- 日志   C:\\IHUI-AI\\.tmp\\golden-nightly-<YYYYMMDD>.log
- 报告   C:\\IHUI-AI\\fc-bench\\bfcl-data\\fc-golden-nightly-<YYYYMMDD>.json
- 基线   C:\\IHUI-AI\\fc-bench\\bfcl-data\\fc-golden-nightly-latest.json(每夜覆盖)
- 告警   C:\\IHUI-AI\\.tmp\\golden-nightly-ALERT.txt(只在有回归时写/覆盖)
"""

from __future__ import annotations

import datetime as dt
import json
import os
import subprocess
import sys
import time
import urllib.error
import urllib.request
from pathlib import Path

REPO = Path(__file__).resolve().parents[3]  # apps/ai-service/scripts → 仓库根
AI_SERVICE = REPO / "apps" / "ai-service"
PYTHON = AI_SERVICE / ".venv" / "Scripts" / "python.exe"
RUNNER = AI_SERVICE / "scripts" / "run_function_call_golden.py"
DATA = REPO / "fc-bench" / "bfcl-data"
TMP = REPO / ".tmp"
GATEWAY = os.environ.get("GOLDEN_GATEWAY", "http://127.0.0.1:8802/v1").rstrip("/")
KEY_ENV = "IHUI_KEY"
KEY_VALUE = "ihui_f0ab016d09fa379a44777912.sk_ed1d62b8e50e4a5db8fa1e3737d506fb"
# 健康检查从 GATEWAY 反推,不另写死一个端口(2026-12-15):本机网关是
# `netsh portproxy 8802 -> 8805`,8805 上的进程提权启动、卡死后连
# `taskkill /F` 都报 Access denied,只能绕开另起端口。夜跑若能通过
# GOLDEN_GATEWAY 改指向健康端口,就不必等管理员处理僵尸进程。
HEALTH_URL = GATEWAY[: -len("/v1")] + "/health" if GATEWAY.endswith("/v1") else GATEWAY + "/health"
# 候选网关(2026-12-15):8802 是 `netsh portproxy` 的对外口,后端在 8805;
# 后端若被提权僵尸进程占住,另起的健康实例会落在别的端口。逐个探,取第一个
# /v1/models 真能返回的。
_CANDIDATE_GATEWAYS: tuple[str, ...] = (
    GATEWAY,
    "http://127.0.0.1:8807/v1",
    "http://127.0.0.1:8805/v1",
)

WAIT_SECONDS = 180
POLL_SECONDS = 15
# 单轮跑批总时长上界。50 条 × 约 20-60 秒/条 = 17-50 分钟,留 3 小时余量;
# 超时按「未判定」处理(退出码 3),守卫不写日期戳,当天不会再被单实例锁挡住重跑。
RUN_TIMEOUT_SECONDS = 3 * 60 * 60


def _log(path: Path, text: str) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    with path.open("a", encoding="utf-8") as fh:
        fh.write(f"[{dt.datetime.now().strftime('%H:%M:%S')}] {text}\n")


def _gateway_ok(base: str) -> bool:
    """探活必须真读一次 /v1/models(2026-12-15 实测)。

    只看 /health 会漏判:网关进程事件循环卡死时 `/health` 仍返 200,只有真正读
    一次模型列表才知道它还能不能干活(本机 8805 上那个提权 node 就是这个状态,
    连 `taskkill /F` 都杀不掉)。/v1/models 需要 Authorization,所以带 key。
    """
    base = (base or "").rstrip("/")
    if not base:
        return False
    health = base[: -len("/v1")] + "/health" if base.endswith("/v1") else base + "/health"
    try:
        with urllib.request.urlopen(health, timeout=5) as resp:
            if resp.status != 200:
                return False
    except (urllib.error.URLError, ConnectionError, OSError):
        return False
    req = urllib.request.Request(
        base + "/models", headers={"Authorization": f"Bearer {KEY_VALUE}"}
    )
    try:
        with urllib.request.urlopen(req, timeout=10) as resp:
            return resp.status == 200
    except (urllib.error.URLError, ConnectionError, OSError):
        return False


def _pick_gateway() -> str:
    """环境变量优先,然后逐端口试;全都探不通才回落默认(由 main 记未判定)。"""
    seen: list[str] = []
    for cand in _CANDIDATE_GATEWAYS:
        cand = (cand or "").rstrip("/")
        if not cand or cand in seen:
            continue
        seen.append(cand)
        if _gateway_ok(cand):
            return cand
    return ""


def main() -> int:
    stamp = dt.datetime.now().strftime("%Y%m%d")
    log_path = TMP / f"golden-nightly-{stamp}.log"
    report_path = DATA / f"fc-golden-nightly-{stamp}.json"
    latest_path = DATA / "fc-golden-nightly-latest.json"
    alert_path = TMP / "golden-nightly-ALERT.txt"

    _log(log_path, "start")
    if not RUNNER.exists():
        _log(log_path, f"ABORT: runner 不存在 {RUNNER}")
        return 3

    waited = 0
    while waited < WAIT_SECONDS and not _gateway_ok(GATEWAY):
        time.sleep(POLL_SECONDS)
        waited += POLL_SECONDS
    # 默认端口探不通时换候选端口再试一次(8802 是 portproxy,后端可能被僵尸进程占住,
    # 此时另起的健康实例在 8807 之类)。换成功就在日志里点名,便于事后追。
    picked = GATEWAY if _gateway_ok(GATEWAY) else _pick_gateway()
    if not picked:
        _log(
            log_path,
            f"UNDETERMINED: 网关 {GATEWAY} 等 {WAIT_SECONDS}s 未起(候选 "
            f"{', '.join(x for x in _CANDIDATE_GATEWAYS if x)} 均不可用),本夜未判定",
        )
        return 3
    if picked != GATEWAY:
        _log(log_path, f"gateway 切换: {GATEWAY} 不可用 ⇒ 改用 {picked}")

    env = dict(os.environ)
    env[KEY_ENV] = KEY_VALUE
    cmd = [
        str(PYTHON),
        str(RUNNER),
        "--model", "glm-5.4",
        "--base-url", GATEWAY,
        "--api-key-env", KEY_ENV,
        "--min-interval-ms", "1500",
        "--max-rounds", "5",
        "--gateway-wait", "15",
        "--gateway-attempts", "8",
        # 进度落盘:venv 的 python.exe 会被 uv shim 转成 pythonw,stdout 全丢,
        # 只靠父进程 subprocess 的 capture 会一个字都拿不到。
        "--log", str(TMP / f"golden-nightly-{stamp}-progress.log"),
        "--out", str(report_path),
    ]
    if latest_path.exists():
        cmd.extend(["--baseline", str(latest_path)])
    _log(log_path, "run: " + " ".join(cmd))
    # 无超时 = 一种更隐蔽的静默失败(2026-12-15):网关假死时 runner 会一直挂着,
    # 单实例锁(端口 47531)永远不释放,第二天第三天都不会重跑,而日志里看不出
    # 任何异常。回归集从 20 条扩到 50 条后单轮耗时也涨了一倍多,更该有上界。
    try:
        proc = subprocess.run(
            cmd,
            capture_output=True,
            text=True,
            encoding="utf-8",
            env=env,
            timeout=RUN_TIMEOUT_SECONDS,
        )
    except subprocess.TimeoutExpired:
        _log(
            log_path,
            f"UNDETERMINED: 跑批超过 {RUN_TIMEOUT_SECONDS}s 未结束,已终止(本夜不写戳,等于没跑过)",
        )
        return 3
    for line in (proc.stdout or "").splitlines()[-40:]:
        _log(log_path, "  " + line)
    if proc.stderr:
        _log(log_path, "stderr-tail: " + (proc.stderr or "")[-800:])
    _log(log_path, f"runner exit={proc.returncode}")

    if report_path.exists():
        try:
            latest_path.write_text(report_path.read_text(encoding="utf-8"), encoding="utf-8")
        except OSError as exc:
            _log(log_path, f"基线覆盖失败(不影响本次读数): {exc}")

    if proc.returncode == 2:
        try:
            rep = json.loads(report_path.read_text(encoding="utf-8"))
            reg = rep.get("regressions") or []
        except (OSError, json.JSONDecodeError):
            reg = []
        alert_path.parent.mkdir(parents=True, exist_ok=True)
        alert_path.write_text(
            f"{dt.datetime.now().isoformat(timespec='seconds')} 回归 {len(reg)} 条: {reg}\n"
            f"报告: {report_path}\n日志: {log_path}\n",
            encoding="utf-8",
        )
        _log(log_path, f"ALERT 已写: {alert_path}")
    elif proc.returncode == 0 and alert_path.exists():
        alert_path.unlink()
        _log(log_path, "全过且无回归,历史告警已清")

    _log(log_path, "done")
    return proc.returncode


if __name__ == "__main__":
    sys.exit(main())
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
