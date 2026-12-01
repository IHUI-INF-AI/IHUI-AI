# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""agent 任务 worker 的常驻进程入口(2026-12-01 立)。

为什么单独一个进程:
API 进程会被发版、会被重启、会因为一条请求把事件循环卡住;把"干活"和"接客"
放在同一个进程里,就等于把交付能力绑在接客进程的存活上。本入口让 worker
独立常驻,API 挂了它照样把队列里的活干完。

零弹窗约定(仓库硬约束):
由 `deploy/local-prod/run-agent-task-worker.ps1` 用 pythonw.exe 启动;pythonw 下
stdout/stderr 是 None,所以这里**只挂文件日志**,一个 StreamHandler 都不加,
否则第一条日志就会因为 `None.write` 把进程打死。

停止方式:
Ctrl+C / 任务管理器结束 / Stop-Process 都会走优雅收尾:收到信号后不再领新任务,
当前任务跑完(或租约到期由别人接手),然后把连接池关掉退出。
"""

from __future__ import annotations

import asyncio
import logging
import os
import signal
import sys
from pathlib import Path

# Windows 上的事件循环选择,是这一层最关键的一行:
# 主进程(app/main.py)强制 Proactor 是为了 Playwright 能起 Chromium;
# 但**异步 psycopg 只接受 SelectorEventLoop**,Proactor 下第一条连接就抛
# InterfaceError("Psycopg cannot use the 'ProactorEventLoop'")。
# worker 不跑 Playwright,只需要数据库,所以这里选 Selector——这是实测结论,
# 2026-12-01 生产库端到端冒烟(建表→入队→领取→执行→收尾)即跑在这个循环下。
# 代价:Selector 不支持 asyncio 子进程,需要 subprocess 的任务类型由 worker 侧
# 显式拒绝(见 agent_task_worker 的 SUBCPROCESS_TASK_TYPES),绝不假装支持。
if sys.platform == "win32":
    asyncio.set_event_loop_policy(asyncio.WindowsSelectorEventLoopPolicy())

ROOT = Path(__file__).resolve().parents[1]
if str(ROOT) not in sys.path:  # 直接 `python scripts/run_agent_task_worker.py` 也能跑
    sys.path.insert(0, str(ROOT))

# 独立进程不会经过 app/main.py,也就没人替我们读 apps/ai-service/.env:
# 缺这一步,worker 启动第一条就抛"未配置 DATABASE_URL"(2026-12-01 实测踩中,
# 日志里只有 TaskStoreUnavailable,看起来像配置丢了,实际是没加载)。
# 显式加载且不覆盖已有环境变量:交给启动器的注入仍然优先。
try:
    from dotenv import load_dotenv

    load_dotenv(ROOT / ".env", override=False)
except Exception:  # noqa: BLE001 - 没装 python-dotenv 时退化为纯环境变量,不影响启动
    pass

from app.services.agent_task_store import agent_task_store  # noqa: E402
from app.services.agent_task_worker import build_worker_from_env  # noqa: E402

LOG_DIR_ENV = "AGENT_TASK_LOG_DIR"


def _log_path() -> Path:
    base = os.environ.get(LOG_DIR_ENV)
    if base:
        directory = Path(base)
    else:
        directory = ROOT / "logs"
    directory.mkdir(parents=True, exist_ok=True)
    return directory / "agent-task-worker.log"


def _configure_logging() -> None:
    handler = logging.FileHandler(_log_path(), encoding="utf-8")
    handler.setFormatter(
        logging.Formatter("%(asctime)s %(levelname)s %(name)s: %(message)s")
    )
    root = logging.getLogger()
    root.setLevel(logging.INFO)
    root.addHandler(handler)
    # pythonw 下没有控制台:显式声明"没有流处理器",避免任何库擅自加默认 stderr


def _install_stop_signals(stop: asyncio.Event) -> None:
    """把进程信号翻译成 stop 事件;Windows 不支持 add_signal_handler,走 signal.signal。"""
    loop = asyncio.get_running_loop()

    def _handler(*_: object) -> None:
        loop.call_soon_threadsafe(stop.set)

    for name in ("SIGINT", "SIGTERM", "SIGBREAK"):
        sig = getattr(signal, name, None)
        if sig is None:
            continue
        try:
            signal.signal(sig, _handler)
        except (ValueError, OSError):
            # 非主线程/平台不支持时跳过,不能因为装不上信号就起不来
            continue


async def serve() -> int:
    """跑一个 worker 到收到停止信号为止。返回进程退出码。"""
    stop = asyncio.Event()
    _install_stop_signals(stop)
    store = agent_task_store
    try:
        # 建表幂等;旧表缺列由 store 里的 ALTER 补,部署可重复执行
        await store.ensure_tables()
        worker = build_worker_from_env()
        logging.getLogger(__name__).info(
            "[worker-main] 启动 worker_id=%s pid=%s", worker.worker_id, os.getpid()
        )
        await worker.run_forever(stop)
        logging.getLogger(__name__).info("[worker-main] 已停止 stats=%s", worker.stats)
        return 0
    except Exception:  # noqa: BLE001 - 进程入口必须留下退出码,不能静默消失
        logging.getLogger(__name__).exception("[worker-main] 异常退出")
        return 1
    finally:
        await store.close()


def main() -> int:
    _configure_logging()
    try:
        return asyncio.run(serve())
    except KeyboardInterrupt:
        return 0


if __name__ == "__main__":
    try:
        raise SystemExit(main())
    except SystemExit:
        raise
    except BaseException:
        # 最外层兜底:连 import 阶段崩掉也要在磁盘上留下证据。
        # 独立进程没有控制台,stderr 可能是 None,没有这一步就只剩"进程没了"。
        import traceback

        try:
            crash = ROOT / "logs" / "agent-task-worker.crash.log"
            crash.parent.mkdir(parents=True, exist_ok=True)
            crash.write_text(traceback.format_exc(), encoding="utf-8")
        except Exception:  # noqa: BLE001 - 兜底本身不能再炸
            pass
        raise
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
