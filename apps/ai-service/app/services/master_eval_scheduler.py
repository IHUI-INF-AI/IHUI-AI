# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""总管 100 条评测定期自动回归调度器（2026-12-30 立）。

设计对齐 skill_evolution_scheduler / dream_scheduler / ab_test_scheduler：
1. 单例 `master_eval_scheduler`，由 main.py lifespan 启动 / 关闭；启动失败不阻塞主服务。
2. 环境变量：
   - MASTER_EVAL_CRON_ENABLED:              开关，默认 false（与其它会消耗模型额度的调度器一致）
   - MASTER_EVAL_CRON_INTERVAL_HOURS:       间隔小时，默认 168（每周一次）
   - MASTER_EVAL_CRON_START_DELAY_SECONDS:  启动延迟，默认 600（等 LLM warm up）
   - MASTER_EVAL_RUN_TIMEOUT_SECONDS:       单次套件超时，默认 7200
   - MASTER_EVAL_TOKEN_FILE:                评测短期令牌文件，默认 <repo>/tmp_e2e_stub/token.txt
   - MASTER_EVAL_ENDPOINT:                  默认 http://127.0.0.1:8803/api/v1/ai/master/chat
   - MASTER_EVAL_SUITE:                     可选，覆盖用例文件
3. 每次到点：用当前解释器起子进程跑 benchmarks/tool-use/run_master_delivery_suite.py（真服务端到端，
   报告由套件自己写 benchmarks/tool-use/reports/）。令牌缺失或套件脚本缺失只在状态里记 skipped，不编造结果。
4. 退出码口径沿用套件：0 全部通过 / 1 有真实失败 / 2 未判定（环境、额度、传输）。
5. 状态只保留最近一次运行摘要，供 status() 查询，不落额外文件。
"""

from __future__ import annotations

import asyncio
import contextlib
import logging
import os
import sys
from datetime import UTC, datetime
from pathlib import Path
from typing import Any

logger = logging.getLogger(__name__)

_DEFAULT_INTERVAL_HOURS = 168
_DEFAULT_START_DELAY_SECONDS = 600
_DEFAULT_RUN_TIMEOUT_SECONDS = 7200
_DEFAULT_ENDPOINT = "http://127.0.0.1:8803/api/v1/ai/master/chat"


def _safe_int(value: str | None, default: int, *, allow_zero: bool = False) -> int:
    if not value:
        return default
    try:
        parsed = int(str(value).strip())
    except (TypeError, ValueError):
        return default
    if parsed < 0 or (parsed == 0 and not allow_zero):
        return default
    return parsed


def build_master_eval_command(
    suite_script: Path,
    token_file: Path,
    endpoint: str,
    suite_file: Path | None = None,
) -> list[str]:
    """拼出评测套件的子进程命令（只做参数拼装，纯函数，便于单测）。"""
    cmd = [
        sys.executable,
        str(suite_script),
        "--token-file",
        str(token_file),
        "--endpoint",
        endpoint,
    ]
    if suite_file is not None:
        cmd.extend(["--suite", str(suite_file)])
    return cmd


class MasterEvalScheduler:
    """总管评测定期自动回归（单例，asyncio background task）。"""

    def __init__(self, repo_root: Path | None = None) -> None:
        self._task: asyncio.Task[None] | None = None
        self._lock = asyncio.Lock()
        self._repo_root = (repo_root or Path(__file__).resolve().parents[4]).resolve()
        self._state: dict[str, Any] = {
            "running": False,
            "attempts": 0,
            "lastStatus": None,
            "lastExitCode": None,
            "lastReason": None,
            "lastStartedAt": None,
            "lastFinishedAt": None,
        }
        self._load_config()

    def _load_config(self) -> None:
        """从环境变量初始化配置（start 时重新读取，便于运行时调整）。"""
        self.enabled = os.environ.get("MASTER_EVAL_CRON_ENABLED", "false").lower() in {
            "true",
            "1",
            "yes",
            "on",
        }
        self.interval_seconds = (
            _safe_int(
                os.environ.get("MASTER_EVAL_CRON_INTERVAL_HOURS"), _DEFAULT_INTERVAL_HOURS
            )
            * 3600
        )
        self.start_delay_seconds = _safe_int(
            os.environ.get("MASTER_EVAL_CRON_START_DELAY_SECONDS"),
            _DEFAULT_START_DELAY_SECONDS,
            allow_zero=True,
        )
        self.run_timeout_seconds = _safe_int(
            os.environ.get("MASTER_EVAL_RUN_TIMEOUT_SECONDS"), _DEFAULT_RUN_TIMEOUT_SECONDS
        )
        token_env = os.environ.get("MASTER_EVAL_TOKEN_FILE")
        self.token_file = (
            Path(token_env)
            if token_env
            else self._repo_root / "tmp_e2e_stub" / "token.txt"
        )
        self.endpoint = os.environ.get("MASTER_EVAL_ENDPOINT") or _DEFAULT_ENDPOINT
        suite_env = os.environ.get("MASTER_EVAL_SUITE")
        self.suite_file = Path(suite_env) if suite_env else None
        self.suite_script = (
            self._repo_root / "benchmarks" / "tool-use" / "run_master_delivery_suite.py"
        )
        self.mint_script = (
            self._repo_root / "benchmarks" / "tool-use" / "mint_e2e_token.mjs"
        )
        self.node_bin = os.environ.get("MASTER_EVAL_NODE_BIN") or "node"
        self.mint_timeout_seconds = 60

    # ===== 启停 =====

    async def start(self) -> None:
        async with self._lock:
            if self._task is not None:
                return
            self._load_config()
            self._task = asyncio.create_task(self._loop())
            logger.info(
                "[master_eval_scheduler] loop started, enabled=%s, interval=%ds, start_delay=%ds",
                self.enabled,
                self.interval_seconds,
                self.start_delay_seconds,
            )

    async def stop(self) -> None:
        async with self._lock:
            task, self._task = self._task, None
        if task is None:
            return
        task.cancel()
        with contextlib.suppress(asyncio.CancelledError):
            await task
        logger.info("[master_eval_scheduler] stopped")

    # ===== 状态 =====

    def status(self) -> dict[str, Any]:
        return {
            **self._state,
            "enabled": self.enabled,
            "intervalSeconds": self.interval_seconds,
        }

    # ===== 核心 =====

    async def _loop(self) -> None:
        try:
            if self.start_delay_seconds > 0:
                await asyncio.sleep(self.start_delay_seconds)
            while True:
                if self.enabled:
                    try:
                        await self.run_once()
                    except asyncio.CancelledError:
                        raise
                    except Exception as exc:  # noqa: BLE001 - 定时任务失败只记日志
                        logger.warning("[master_eval_scheduler] run failed: %s", exc)
                    await asyncio.sleep(self.interval_seconds)
                else:
                    # 关着的时候每 60 秒看一眼开关，运行时打开无需重启进程。
                    await asyncio.sleep(60)
        except asyncio.CancelledError:
            return

    async def _mint_token(self) -> bool:
        """评测前现签一枚 2 小时令牌：旧令牌过期会让整轮回归变成未判定。

        签发失败（如生产机没有 node / apps/api/.env）不抛错，退回读现有令牌文件。
        """
        if not self.mint_script.exists():
            return False
        try:
            proc = await asyncio.create_subprocess_exec(
                self.node_bin,
                str(self.mint_script),
                "--ttl-sec",
                "7200",
                cwd=str(self._repo_root),
                stdout=asyncio.subprocess.PIPE,
                stderr=asyncio.subprocess.STDOUT,
            )
            await asyncio.wait_for(proc.communicate(), timeout=self.mint_timeout_seconds)
            return proc.returncode == 0
        except Exception as exc:  # noqa: BLE001 - 签发失败退回旧令牌/未判定
            logger.warning("[master_eval_scheduler] mint token failed: %s", exc)
            return False

    async def run_once(self) -> dict[str, Any]:
        """跑一轮评测套件（或按缺令牌/缺套件记 skipped）；返回本次结果摘要。"""
        if self._state["running"]:
            return {"status": "skipped", "reason": "already-running"}
        started = datetime.now(UTC).isoformat()
        self._state.update(
            running=True,
            attempts=int(self._state.get("attempts") or 0) + 1,
            lastStatus="running",
            lastReason=None,
            lastStartedAt=started,
        )
        try:
            await self._mint_token()
            try:
                token_text = self.token_file.read_text(encoding="utf-8", errors="ignore").strip()
            except OSError:
                token_text = ""
            if not token_text:
                self._state.update(lastStatus="skipped", lastReason="missing-token")
                return {"status": "skipped", "reason": "missing-token"}
            if not self.suite_script.exists():
                self._state.update(lastStatus="skipped", lastReason="missing-suite")
                return {"status": "skipped", "reason": "missing-suite"}

            cmd = build_master_eval_command(
                self.suite_script, self.token_file, self.endpoint, self.suite_file
            )
            proc = await asyncio.create_subprocess_exec(
                *cmd,
                cwd=str(self._repo_root),
                stdout=asyncio.subprocess.PIPE,
                stderr=asyncio.subprocess.STDOUT,
            )
            try:
                await asyncio.wait_for(proc.communicate(), timeout=self.run_timeout_seconds)
            except TimeoutError:
                with contextlib.suppress(ProcessLookupError):
                    proc.kill()
                with contextlib.suppress(Exception):
                    await proc.wait()
                self._state.update(lastStatus="timeout", lastExitCode=None, lastReason="timeout")
                return {"status": "timeout", "reason": "timeout"}

            code = proc.returncode
            status = "passed" if code == 0 else "failed" if code == 1 else "undetermined"
            self._state.update(lastStatus=status, lastExitCode=code, lastReason=None)
            return {"status": status, "exitCode": code}
        except Exception as exc:  # noqa: BLE001 - 调度异常不外抛
            self._state.update(lastStatus="error", lastReason=str(exc))
            return {"status": "error", "reason": str(exc)}
        finally:
            self._state.update(
                running=False,
                lastFinishedAt=datetime.now(UTC).isoformat(),
            )


master_eval_scheduler = MasterEvalScheduler()