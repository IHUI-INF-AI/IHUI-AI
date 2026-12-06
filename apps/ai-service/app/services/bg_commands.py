# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""后台命令 + 增量输出（2026-12-07，补 cc-monitor 那一格）。

对标 Claude Code 的 ``Bash(run_in_background=true)`` + ``BashOutput(bash_id)``：跑一条
长命令，立刻拿到句柄，之后按偏移量逐段读输出，不用阻塞当前回合。

与 ``run_in_background`` 的区别
------------------------------
``run_in_background`` 提交的是**预定义任务类型**（走 ``task_executors`` 的 spec 表），
跑的是内置作业；本模块跑的是**任意白名单命令**，命令面与 ``sandbox.py`` 同源。

与 ``run_command`` 的区别
------------------------
``run_command`` 同步等结果，长命令会把回合卡死。本模块起来就返回，输出落盘按需取。

安全
----
命令校验复用 ``sandbox.py`` 三道闸：灾难性模式（``_DESTRUCTIVE_PATTERNS``）、
危险模式（``_DANGEROUS_PATTERNS``）、首 token 白名单（``_ALLOWED_PREFIXES``）。
工作目录必须落在服务端工作区根内。不新开执行通道。
"""

from __future__ import annotations

import asyncio
import os
import re
import time
import uuid
from dataclasses import dataclass, field
from pathlib import Path
from typing import Any

from app.services.sandbox import (
    _ALLOWED_PREFIXES,
    _DANGEROUS_PATTERNS,
    _DESTRUCTIVE_PATTERNS,
    _workspace_roots,
)

MAX_TIMEOUT_S = 3600
DEFAULT_TIMEOUT_S = 600
MAX_READ_BYTES = 32000
MAX_RECORDS = 64


@dataclass
class BgCommand:
    bg_id: str
    command: str
    workdir: str
    log_path: Path
    started_at: float
    timeout: int
    proc: asyncio.subprocess.Process | None = None
    exit_code: int | None = None
    killed: bool = False
    watcher: asyncio.Task[Any] | None = field(default=None, repr=False)


_RECORDS: dict[str, BgCommand] = {}
_LOCK = asyncio.Lock()


def log_root() -> Path:
    root = Path(_workspace_roots()[0]) / ".ihui-agent" / "tmp" / "bg-commands"
    root.mkdir(parents=True, exist_ok=True)
    return root


def validate_command(command: str) -> str | None:
    """返回拒绝原因；None 表示放行。判据与 sandbox.py 逐条同源。"""
    if not command.strip():
        return "命令不能为空"
    for pattern, label in _DESTRUCTIVE_PATTERNS:
        if re.search(pattern, command):
            return f"危险命令被拦截: {label}"
    for pattern in _DANGEROUS_PATTERNS:
        if re.search(pattern, command):
            return f"命令命中禁止模式: {pattern}"
    tokens = command.split()
    first = tokens[0] if tokens else ""
    name = first.rsplit("/", 1)[-1].rsplit("\\", 1)[-1].lower()
    if name not in _ALLOWED_PREFIXES:
        allowed = ", ".join(sorted(_ALLOWED_PREFIXES))
        return f"命令 '{name}' 不在白名单内（可用: {allowed}）"
    return None


def resolve_workdir(raw: Any) -> tuple[str, str | None]:
    """返回 (绝对路径, 拒绝原因)。只接受工作区根内目录。"""
    roots = [os.path.abspath(item) for item in _workspace_roots()]
    if not isinstance(raw, str) or not raw.strip():
        return roots[0], None
    candidate = os.path.abspath(raw.strip())
    for root in roots:
        try:
            Path(candidate).relative_to(root)
        except ValueError:
            continue
        if os.path.isdir(candidate):
            return candidate, None
        return candidate, f"目录不存在: {candidate}"
    return roots[0], "工作目录必须落在服务端工作区根内"


def _prune() -> None:
    if len(_RECORDS) <= MAX_RECORDS:
        return
    finished = [(r.started_at, k) for k, r in _RECORDS.items() if r.exit_code is not None]
    for _, key in sorted(finished)[: max(0, len(_RECORDS) - MAX_RECORDS)]:
        _RECORDS.pop(key, None)


async def _watch(record: BgCommand) -> None:
    """等进程结束，记 exit_code；超时则杀掉。"""
    assert record.proc is not None
    try:
        record.exit_code = await asyncio.wait_for(record.proc.wait(), timeout=record.timeout)
    except asyncio.TimeoutError:
        record.killed = True
        try:
            record.proc.kill()
        except ProcessLookupError:
            pass
        try:
            record.exit_code = await asyncio.wait_for(record.proc.wait(), timeout=10)
        except (asyncio.TimeoutError, ProcessLookupError):
            record.exit_code = -9


async def start(arguments: dict[str, Any] | None) -> dict[str, Any]:
    payload = arguments if isinstance(arguments, dict) else {}
    command = str(payload.get("command") or "").strip()
    reason = validate_command(command)
    if reason:
        return {"ok": False, "error": "bad_request", "message": reason}
    workdir, wd_reason = resolve_workdir(payload.get("workdir"))
    if wd_reason:
        return {"ok": False, "error": "bad_request", "message": wd_reason}
    try:
        timeout = int(payload.get("timeout") or DEFAULT_TIMEOUT_S)
    except (TypeError, ValueError):
        timeout = DEFAULT_TIMEOUT_S
    timeout = max(1, min(timeout, MAX_TIMEOUT_S))

    async with _LOCK:
        _prune()
        bg_id = f"bgc-{uuid.uuid4().hex[:12]}"
        log_path = log_root() / f"{bg_id}.log"
        record = BgCommand(
            bg_id=bg_id,
            command=command,
            workdir=workdir,
            log_path=log_path,
            started_at=time.time(),
            timeout=timeout,
        )
        try:
            handle = open(log_path, "wb")
        except OSError as exc:
            return {"ok": False, "error": "log_failed", "message": str(exc)}
        try:
            proc = await asyncio.create_subprocess_shell(
                command,
                cwd=workdir,
                stdout=handle,
                stderr=asyncio.subprocess.STDOUT,
                env=_child_env(),
            )
        except OSError as exc:
            handle.close()
            return {"ok": False, "error": "spawn_failed", "message": str(exc)}
        finally:
            handle.close()
        record.proc = proc
        record.watcher = asyncio.create_task(_watch(record))
        _RECORDS[bg_id] = record

    return {
        "ok": True,
        "bg_id": bg_id,
        "pid": record.proc.pid if record.proc else None,
        "command": command,
        "workdir": workdir,
        "timeout": timeout,
        "hint": f"用 bg_command_output 读输出，传 bg_id={bg_id}，offset 从 0 开始",
    }


def _child_env() -> dict[str, str]:
    """子进程环境：只走 sandbox 的白名单派生；派生不出来就只给最小 PATH。

    绝不回落整套 ``os.environ`` —— 那等于把 ``scrub_env`` 撕掉的凭据又塞回去。
    """
    try:
        from app.services.sandbox import _strict_child_env

        env = _strict_child_env(None)
        if env:
            return env
    except Exception:
        pass
    minimal = {"PATH": os.environ.get("PATH", "")}
    if not minimal["PATH"]:
        minimal.pop("PATH")
    return minimal


async def read_output(arguments: dict[str, Any] | None) -> dict[str, Any]:
    payload = arguments if isinstance(arguments, dict) else {}
    bg_id = str(payload.get("bg_id") or "").strip()
    if not bg_id:
        return {"ok": False, "error": "bad_request", "message": "bg_id 不能为空"}
    record = _RECORDS.get(bg_id)
    if record is None:
        return {"ok": False, "error": "not_found", "message": f"没有 {bg_id} 这条后台命令（服务重启会丢内存记录）"}
    try:
        offset = int(payload.get("offset") or 0)
    except (TypeError, ValueError):
        offset = 0
    offset = max(0, offset)
    try:
        size = record.log_path.stat().st_size
    except OSError:
        size = 0
    chunk = b""
    if offset < size:
        with open(record.log_path, "rb") as handle:
            handle.seek(offset)
            chunk = handle.read(min(MAX_READ_BYTES, size - offset))
    running = record.exit_code is None
    return {
        "ok": True,
        "bg_id": bg_id,
        "command": record.command,
        "running": running,
        "exit_code": record.exit_code,
        "killed": record.killed,
        "elapsed_ms": int((time.time() - record.started_at) * 1000),
        "content": chunk.decode("utf-8", errors="replace"),
        "offset": offset,
        "next_offset": offset + len(chunk),
        "total_bytes": size,
        "has_more": offset + len(chunk) < size,
    }


async def list_all(user_hint: Any = None) -> dict[str, Any]:
    rows = []
    for record in sorted(_RECORDS.values(), key=lambda item: item.started_at, reverse=True):
        rows.append(
            {
                "bg_id": record.bg_id,
                "command": record.command,
                "running": record.exit_code is None,
                "exit_code": record.exit_code,
                "elapsed_ms": int((time.time() - record.started_at) * 1000),
            }
        )
    return {"ok": True, "total": len(rows), "items": rows}


async def kill(arguments: dict[str, Any] | None) -> dict[str, Any]:
    payload = arguments if isinstance(arguments, dict) else {}
    bg_id = str(payload.get("bg_id") or "").strip()
    record = _RECORDS.get(bg_id)
    if record is None:
        return {"ok": False, "error": "not_found", "message": f"没有 {bg_id} 这条后台命令"}
    if record.exit_code is None and record.proc is not None:
        record.killed = True
        try:
            record.proc.kill()
        except ProcessLookupError:
            pass
        try:
            record.exit_code = await asyncio.wait_for(record.proc.wait(), timeout=10)
        except (asyncio.TimeoutError, ProcessLookupError):
            record.exit_code = -9
    return {"ok": True, "bg_id": bg_id, "exit_code": record.exit_code, "killed": record.killed}
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
