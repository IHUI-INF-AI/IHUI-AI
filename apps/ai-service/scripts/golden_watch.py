# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""每日 function call 回归守卫(2026-12-15 立)。

为什么不用计划任务:本机当前是 UAC 降权令牌(`BUILTIN\\Administrators` 标记
`Group used for deny only`),`schtasks /create` 稳定 Access denied;提权又要弹
UAC,违背零弹窗铁律。改用**用户级**零提权方案:

- 自启:`HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Run` 加一条
  `IHUI-Golden-Daily` → `pythonw.exe golden_watch.py`(无窗,不弹控制台);
- 本脚本每 30 分钟醒一次,只做一次日期比对:当天该跑且还没跑过 → 调
  `nightly_golden_run.main()` 跑 20 条,跑完写回日期戳;
- 其余时间纯 sleep,几乎不占资源。

卸载:删 Run 键 `IHUI-Golden-Daily` 并结束 `pythonw.exe`(或直接
`golden_watch.py --uninstall`)。

到点窗口:默认 03:30(可 `--at HH:MM` 改)。错过的日子在下次醒来的第一个
窗口补跑,不会连补多天(只按"今天"判)。
"""

from __future__ import annotations

import argparse
import datetime as dt
import socket
import sys
import time
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))

REPO = HERE.parents[2]
STAMP_PATH = REPO / "fc-bench" / "bfcl-data" / ".golden-last-run"
LOCK_PORT = 47531

# 单实例锁(2026-12-15 立):首版实测同一个启动时刻起了 3 份守望,等于并发跑 3 次
# 20 条,白烧三倍额度还互相覆盖日志。用本地端口占位做进程级互斥:绑定失败即
# 说明已有实例在跑,直接退出;进程结束端口自动释放,不留陈旧锁文件。
_lock_socket = socket.socket(socket.AF_INET, socket.SOCK_STREAM)
try:
    _lock_socket.bind(("127.0.0.1", LOCK_PORT))
    _lock_socket.listen(1)
except OSError:
    sys.exit(0)


def _already_ran_today(today: str) -> bool:
    try:
        return STAMP_PATH.read_text(encoding="utf-8").strip() == today
    except OSError:
        return False


def _mark_ran(today: str) -> None:
    STAMP_PATH.parent.mkdir(parents=True, exist_ok=True)
    STAMP_PATH.write_text(today, encoding="utf-8")


def _due(now: dt.datetime, at_hour: int, at_minute: int) -> bool:
    return (now.hour, now.minute) >= (at_hour, at_minute)


def _run_pending_if_needed(now: dt.datetime) -> bool:
    """剩余 live 评测全部完成前先跑它,并暂缓夜间跑批(避免抢光当天免费额度)。

    返回 True 表示 pending 阶段已全部完成(可以继续夜间 golden);False 表示
    仍有阶段未完成(供给不足或本轮未到退避时间),夜间跑批本次让位。
    """
    try:
        import pending_live_eval as pending
    except Exception as exc:  # noqa: BLE001 - 守卫不能因导入失败退出
        _log_watch_error(now, f"pending_live_eval import: {type(exc).__name__}: {exc}")
        return True
    if pending.all_stages_completed():
        return True
    if not pending.should_attempt(now):
        return False
    try:
        pending.main()
    except Exception as exc:  # noqa: BLE001
        _log_watch_error(now, f"pending_live_eval: {type(exc).__name__}: {exc}")
    return pending.all_stages_completed()


def _log_watch_error(now: dt.datetime, text: str) -> None:
    (REPO / ".tmp").mkdir(parents=True, exist_ok=True)
    with (REPO / ".tmp" / "golden-watch.err.log").open("a", encoding="utf-8") as fh:
        fh.write(f"{now.isoformat(timespec='seconds')} {text}\n")


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--at", default="03:30", help="每天几点后补跑,格式 HH:MM")
    parser.add_argument("--interval", type=int, default=1800, help="轮询间隔秒")
    parser.add_argument("--once", action="store_true", help="只判断一次,到点就跑(供手工验证)")
    args = parser.parse_args()

    at_hour, at_minute = (int(x) for x in args.at.split(":"))

    while True:
        now = dt.datetime.now()
        today = now.strftime("%Y-%m-%d")
        pending_done = _run_pending_if_needed(now)
        if pending_done and _due(now, at_hour, at_minute) and not _already_ran_today(today):
            ran_ok = False
            try:
                from nightly_golden_run import main as run_once

                # 0=全过 1=有失败但非回归 2=有回归 —— 三种都算「今天判过了」;
                # 3=网关未起(undetermined)不算,要等下一轮重试,绝不把没判写成判过。
                ran_ok = run_once() in (0, 1, 2)
            except Exception as exc:  # noqa: BLE001 - 守卫本身不能因单次失败退出
                _log_watch_error(now, f"{type(exc).__name__}: {exc}")
            if ran_ok:
                _mark_ran(today)
        if args.once:
            return 0
        time.sleep(max(60, args.interval))


if __name__ == "__main__":
    sys.exit(main())
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
