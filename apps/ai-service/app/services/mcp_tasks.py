# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""MCP Tasks 扩展的持久任务存储 + MRTR 请求状态(2026-12-03 立)。

为什么单独一层:
- Tasks 是 2026-07-28 的扩展(``io.modelcontextprotocol/tasks``),不是核心协议;
  它要求 ``tools/call`` 可以返回 ``resultType: "task"``,由客户端轮询 ``tasks/get``。
- 任务句柄必须“先落库、后返回”:CreateTaskResult 返回时 ``tasks/get`` 必须已经能查到,
  否则客户端第一轮轮询就会 404。SQLite(WAL)足够单机 ai-service 用,且不依赖 PG。
- MRTR 的 ``requestState`` 是服务端签名的 opaque blob:客户端会原样回传,必须校验
  主体、工具、参数摘要和过期时间,不能把客户端可控状态当授权依据。
"""

from __future__ import annotations

import base64
import hashlib
import hmac
import json
import os
import secrets
import sqlite3
import threading
import time
import uuid
from contextlib import suppress
from datetime import UTC, datetime
from pathlib import Path
from typing import Any

TERMINAL_TASK_STATUSES: frozenset[str] = frozenset({"completed", "failed", "cancelled"})
TASK_EXTENSION = "io.modelcontextprotocol/tasks"
CLIENT_CAPABILITIES_KEY = "io.modelcontextprotocol/clientCapabilities"
SUBSCRIPTION_ID_KEY = "io.modelcontextprotocol/subscriptionId"
DEFAULT_TTL_MS = 3_600_000
DEFAULT_POLL_INTERVAL_MS = 2_000
DEFAULT_TASK_TOOLS: tuple[str, ...] = (
    # ask_user_question 作为任务时不能阻塞 worker:先落 input_required,
    # 客户端用 tasks/update 带回答案,由任务层收口(见 mcp_official._run_tool_task)。
    "ask_user_question",
    "image_generation",
    "image_edit",
    "video_generation",
    "music_generation",
    "audio_transcription",
    "generate_report",
    "generate_chart",
    "orchestrate_agents",
    "index_codebase",
    "auto_rebuild_codebase",
    "run_workflow",
)


def _now() -> str:
    return datetime.now(UTC).isoformat().replace("+00:00", "Z")


def _default_db_path() -> Path:
    raw = os.environ.get("IHUI_MCP_TASK_DB", "").strip()
    if raw:
        return Path(raw).expanduser()
    return Path.home() / ".ihui" / "mcp-tasks.sqlite3"


class MCPTaskStore:
    """SQLite 任务存储;每次操作短连接,避免跨线程/跨事件循环共享连接。"""

    def __init__(self, path: str | Path | None = None) -> None:
        self.path = Path(path).expanduser() if path is not None else _default_db_path()
        self.path.parent.mkdir(parents=True, exist_ok=True)
        self._lock = threading.Lock()
        self._ensure()

    def _connect(self) -> sqlite3.Connection:
        conn = sqlite3.connect(str(self.path), timeout=10.0)
        conn.row_factory = sqlite3.Row
        conn.execute("PRAGMA journal_mode=WAL")
        conn.execute("PRAGMA busy_timeout=5000")
        return conn

    def _ensure(self) -> None:
        ddl = (
            "CREATE TABLE IF NOT EXISTS mcp_tasks ("
            "task_id TEXT PRIMARY KEY, "
            "owner TEXT NOT NULL, "
            "tool TEXT NOT NULL, "
            "arguments TEXT NOT NULL, "
            "status TEXT NOT NULL, "
            "status_message TEXT, "
            "created_at TEXT NOT NULL, "
            "updated_at TEXT NOT NULL, "
            "ttl_ms INTEGER NOT NULL, "
            "poll_interval_ms INTEGER NOT NULL, "
            "result TEXT, "
            "error TEXT, "
            "input_requests TEXT, "
            "cancel_requested INTEGER NOT NULL DEFAULT 0"
            ")"
        )
        with self._lock, self._connect() as conn:
            conn.execute(ddl)
            conn.execute(
                "CREATE INDEX IF NOT EXISTS mcp_tasks_owner_idx ON mcp_tasks(owner, created_at DESC)"
            )

    def create(
        self,
        *,
        owner: str,
        tool: str,
        arguments: dict[str, Any],
        ttl_ms: int = DEFAULT_TTL_MS,
        poll_interval_ms: int = DEFAULT_POLL_INTERVAL_MS,
    ) -> dict[str, Any]:
        task_id = uuid.uuid4().hex
        now = _now()
        payload = json.dumps(arguments, ensure_ascii=False, default=str)
        with self._lock, self._connect() as conn:
            conn.execute(
                "INSERT INTO mcp_tasks(task_id, owner, tool, arguments, status, created_at, "
                "updated_at, ttl_ms, poll_interval_ms) VALUES (?,?,?,?,?,?,?,?,?)",
                (task_id, owner, tool, payload, "working", now, now, int(ttl_ms), int(poll_interval_ms)),
            )
        record = self.get(task_id, owner=owner)
        if record is None:  # pragma: no cover - 插入后立刻读不到说明存储坏了
            raise RuntimeError("任务落库后读不到")
        return record

    def get(self, task_id: str, *, owner: str | None = None) -> dict[str, Any] | None:
        with self._lock, self._connect() as conn:
            row = conn.execute("SELECT * FROM mcp_tasks WHERE task_id = ?", (task_id,)).fetchone()
        if row is None:
            return None
        if owner is not None and str(row["owner"]) != str(owner):
            return None
        return _row_to_wire(row)

    def tool_of(self, task_id: str, *, owner: str | None = None) -> str | None:
        """内部判据:工具名不进 DetailedTask 公开线,但 tasks/update 需要按工具分派。"""
        with self._lock, self._connect() as conn:
            row = conn.execute(
                "SELECT tool, owner FROM mcp_tasks WHERE task_id = ?", (task_id,)
            ).fetchone()
        if row is None:
            return None
        if owner is not None and str(row["owner"]) != str(owner):
            return None
        return str(row["tool"])

    def complete(self, task_id: str, result: dict[str, Any]) -> bool:
        with self._lock, self._connect() as conn:
            cur = conn.execute(
                "UPDATE mcp_tasks SET status='completed', result=?, updated_at=?, "
                "status_message=NULL WHERE task_id=? AND status IN ('working','input_required')",
                (json.dumps(result, ensure_ascii=False, default=str), _now(), task_id),
            )
            return cur.rowcount > 0

    def fail(self, task_id: str, error: dict[str, Any], *, message: str | None = None) -> bool:
        with self._lock, self._connect() as conn:
            cur = conn.execute(
                "UPDATE mcp_tasks SET status='failed', error=?, status_message=?, updated_at=? "
                "WHERE task_id=? AND status IN ('working','input_required')",
                (
                    json.dumps(error, ensure_ascii=False, default=str),
                    (message or str(error.get("message") or ""))[:300] or None,
                    _now(),
                    task_id,
                ),
            )
            return cur.rowcount > 0

    def mark_input_required(
        self, task_id: str, input_requests: dict[str, Any], *, message: str | None = None
    ) -> bool:
        with self._lock, self._connect() as conn:
            cur = conn.execute(
                "UPDATE mcp_tasks SET status='input_required', input_requests=?, "
                "status_message=?, updated_at=? WHERE task_id=? AND status='working'",
                (
                    json.dumps(input_requests, ensure_ascii=False, default=str),
                    message,
                    _now(),
                    task_id,
                ),
            )
            return cur.rowcount > 0

    def cancel(self, task_id: str, *, owner: str) -> dict[str, Any] | None:
        with self._lock, self._connect() as conn:
            row = conn.execute(
                "SELECT * FROM mcp_tasks WHERE task_id=? AND owner=?", (task_id, owner)
            ).fetchone()
            if row is None:
                return None
            if str(row["status"]) not in TERMINAL_TASK_STATUSES:
                conn.execute(
                    "UPDATE mcp_tasks SET status='cancelled', cancel_requested=1, "
                    "status_message='client requested cancellation', updated_at=? WHERE task_id=?",
                    (_now(), task_id),
                )
        return self.get(task_id, owner=owner)

    def recover_expired(self, *, limit: int = 100) -> int:
        """把 worker 已失联且超过 TTL 的 working 任务标 failed(不删,便于排障)。"""
        now_ms = int(time.time() * 1000)
        recovered = 0
        with self._lock, self._connect() as conn:
            rows = conn.execute(
                "SELECT task_id, created_at, ttl_ms FROM mcp_tasks "
                "WHERE status IN ('working','input_required') LIMIT ?",
                (limit,),
            ).fetchall()
            for row in rows:
                try:
                    created_ms = int(
                        datetime.fromisoformat(str(row["created_at"]).replace("Z", "+00:00")).timestamp()
                        * 1000
                    )
                except ValueError:
                    continue
                if now_ms - created_ms <= int(row["ttl_ms"]):
                    continue
                cur = conn.execute(
                    "UPDATE mcp_tasks SET status='failed', "
                    "error=?, status_message='worker lost before completion', updated_at=? "
                    "WHERE task_id=? AND status IN ('working','input_required')",
                    (
                        json.dumps(
                            {"code": -32603, "message": "task worker lost before completion"},
                            ensure_ascii=False,
                        ),
                        _now(),
                        str(row["task_id"]),
                    ),
                )
                recovered += int(cur.rowcount > 0)
        return recovered


def _row_to_wire(row: sqlite3.Row) -> dict[str, Any]:
    status = str(row["status"])
    out: dict[str, Any] = {
        "taskId": str(row["task_id"]),
        "status": status,
        "createdAt": str(row["created_at"]),
        "lastUpdatedAt": str(row["updated_at"]),
        "ttlMs": int(row["ttl_ms"]),
        "pollIntervalMs": int(row["poll_interval_ms"]),
    }
    if row["status_message"]:
        out["statusMessage"] = str(row["status_message"])
    if status == "completed" and row["result"]:
        out["result"] = _loads(row["result"])
    if status == "failed" and row["error"]:
        out["error"] = _loads(row["error"])
    if status == "input_required" and row["input_requests"]:
        out["inputRequests"] = _loads(row["input_requests"])
    return out


def _loads(raw: Any) -> Any:
    try:
        return json.loads(str(raw))
    except (TypeError, ValueError):
        return raw


_store: MCPTaskStore | None = None
_store_lock = threading.Lock()


def get_task_store() -> MCPTaskStore:
    global _store
    if _store is None:
        with _store_lock:
            if _store is None:
                _store = MCPTaskStore()
    return _store


def reset_task_store_for_tests(path: str | Path | None = None) -> MCPTaskStore:
    global _store
    with _store_lock:
        _store = MCPTaskStore(path) if path is not None else None
    return get_task_store()


# ---------------------------------------------------------------------------
# 客户端能力 / 任务工具判据
# ---------------------------------------------------------------------------


def client_capabilities(params: dict[str, Any]) -> dict[str, Any]:
    meta = params.get("_meta")
    if not isinstance(meta, dict):
        return {}
    caps = meta.get(CLIENT_CAPABILITIES_KEY)
    return caps if isinstance(caps, dict) else {}


def supports_extension(params: dict[str, Any], extension: str) -> bool:
    extensions = client_capabilities(params).get("extensions")
    return isinstance(extensions, dict) and extension in extensions


def supports_elicitation(params: dict[str, Any]) -> bool:
    return "elicitation" in client_capabilities(params)


def task_augmentable_tools() -> set[str]:
    raw = os.environ.get("IHUI_MCP_TASK_TOOLS", "").strip()
    if raw:
        return {name.strip() for name in raw.split(",") if name.strip()}
    return set(DEFAULT_TASK_TOOLS)


# ---------------------------------------------------------------------------
# MRTR requestState:服务端签名的 opaque 串(客户端原样回传,不可解析出授权)
# ---------------------------------------------------------------------------


def _mrtr_secret() -> bytes:
    env = os.environ.get("IHUI_MCP_MRTR_SECRET", "").strip()
    if env:
        return env.encode("utf-8")
    try:
        from app.core.config import settings

        jwt_secret = str(getattr(settings, "jwt_secret", "") or "").strip()
        if jwt_secret:
            return jwt_secret.encode("utf-8")
    except Exception:  # noqa: BLE001 - 配置层不可用时回落到本机 key 文件
        pass
    key_path = Path(
        os.environ.get("IHUI_MCP_MRTR_KEY_FILE", str(Path.home() / ".ihui" / "mcp-mrtr.key"))
    ).expanduser()
    key_path.parent.mkdir(parents=True, exist_ok=True)
    if key_path.exists():
        return key_path.read_bytes().strip()
    secret = secrets.token_bytes(32)
    key_path.write_bytes(secret)
    with suppress(OSError):
        key_path.chmod(0o600)
    return secret


def _b64(raw: bytes) -> str:
    return base64.urlsafe_b64encode(raw).decode("ascii").rstrip("=")


def _unb64(raw: str) -> bytes:
    pad = "=" * (-len(raw) % 4)
    return base64.urlsafe_b64decode(raw + pad)


def _args_digest(arguments: dict[str, Any]) -> str:
    canonical = json.dumps(arguments, ensure_ascii=False, sort_keys=True, default=str)
    return hashlib.sha256(canonical.encode("utf-8")).hexdigest()


def make_request_state(
    *,
    principal_sub: str,
    tool: str,
    arguments: dict[str, Any],
    ttl_seconds: int = 300,
) -> str:
    payload = {
        "sub": str(principal_sub),
        "tool": str(tool),
        "args": _args_digest(arguments),
        "exp": int(time.time()) + max(1, int(ttl_seconds)),
    }
    body = _b64(json.dumps(payload, ensure_ascii=False, sort_keys=True).encode("utf-8"))
    sig = _b64(hmac.new(_mrtr_secret(), body.encode("ascii"), hashlib.sha256).digest())
    return f"{body}.{sig}"


def verify_request_state(
    token: str,
    *,
    principal_sub: str,
    tool: str,
    arguments: dict[str, Any],
) -> bool:
    if not isinstance(token, str) or token.count(".") != 1:
        return False
    body, sig = token.split(".", 1)
    expected = _b64(hmac.new(_mrtr_secret(), body.encode("ascii"), hashlib.sha256).digest())
    if not hmac.compare_digest(sig, expected):
        return False
    try:
        payload = json.loads(_unb64(body).decode("utf-8"))
    except (ValueError, UnicodeDecodeError):
        return False
    if not isinstance(payload, dict):
        return False
    if int(payload.get("exp") or 0) < int(time.time()):
        return False
    return (
        str(payload.get("sub")) == str(principal_sub)
        and str(payload.get("tool")) == str(tool)
        and str(payload.get("args")) == _args_digest(arguments)
    )
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
