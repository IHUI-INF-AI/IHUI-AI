# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""每个智能体独立工作区（零成本“云电脑”近似）。

背景（2026-12-03）：对标 Qoder QBot 的“每个 Bot 一台独立云电脑”。本仓已有
``sandbox_lifecycle``（文件系统级暂停/恢复/快照/克隆/回滚），但没有“按角色/按团队
分配并登记工作区”的上层。本模块只做登记与生命周期编排，**不复制**沙箱实现：

  · 一个 owner（``agent:<name>`` / ``team:<id>`` / ``forge:<run>:<agent>``）对应一个
    独立沙箱工作区；同一 owner 重复 ensure 返回同一个，不重复建。
  · 产物写入工作区（``write_artifact``），每个 Bot 的交付物可独立追溯。
  · 快照/克隆用于“打回重做”前后的对照与分支，回滚仍走 sandbox_lifecycle。
  · 登记落盘带 TTL（默认 30 天），缺失/损坏按空表并允许下次重建。

边界：这是**本机隔离 + 文件系统快照**，不是 KVM MicroVM，也不是远程云桌面；
不承诺内存快照与内核级隔离。对外只暴露 workspace_id，不暴露宿主机路径。
"""

from __future__ import annotations

import logging
import threading
import time
import uuid
from collections.abc import Mapping
from dataclasses import asdict, dataclass, field
from pathlib import Path
from typing import Any

from .sandbox_lifecycle import (
    SandboxLifecycleError,
    SandboxLifecycleStore,
    get_store,
)
from .ttl_json_store import (
    json_archive_blocks_replace,
    load_ttl_records,
    write_json_atomic,
)

logger = logging.getLogger(__name__)

# 登记表保留天数：工作区本身不按 TTL 删除，只有“登记记录”过期；沙箱由 sandbox
# 的 idle reap 管。过期后 owner 再次 ensure 会新建，旧沙箱仍可按 id 访问到被清理。
WORKSPACE_RETENTION_DAYS = 30
# 登记上限，防止误用把 data 目录撑爆
MAX_WORKSPACES = 200
# 单次克隆上限（与 sandbox_lifecycle 的 8 对齐）
MAX_CLONES = 8
# owner 文本上限
MAX_OWNER_CHARS = 120
MAX_LABEL_CHARS = 80
MAX_ARTIFACT_BYTES = 200_000

_DATA_DIR = Path(__file__).resolve().parents[2] / "data"
_WORKSPACES_FILE = _DATA_DIR / "agent_workspaces.json"


def _now_iso() -> str:
    """UTC ISO8601（秒级）。"""
    return time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime())


def _new_workspace_id() -> str:
    return f"ws-{uuid.uuid4().hex[:12]}"


def _text(value: Any, limit: int) -> str:
    if not isinstance(value, str):
        return ""
    return value.strip()[:limit]


def _valid_record(value: Any) -> bool:
    if not isinstance(value, Mapping):
        return False
    return bool(value.get("workspace_id")) and bool(value.get("sandbox_id"))


@dataclass
class WorkspaceRecord:
    """一条工作区登记。``sandbox_id`` 是内部句柄，不进对外响应。"""

    workspace_id: str
    owner: str
    label: str
    sandbox_id: str
    state: str = "running"
    created_at: str = ""
    updated_at: str = ""
    parent_workspace_id: str = ""
    artifacts: list[str] = field(default_factory=list)

    def to_dict(self) -> dict[str, Any]:
        return asdict(self)

    @classmethod
    def from_dict(cls, raw: Mapping[str, Any]) -> WorkspaceRecord:
        return cls(
            workspace_id=str(raw.get("workspace_id", "")),
            owner=str(raw.get("owner", "")),
            label=str(raw.get("label", "")),
            sandbox_id=str(raw.get("sandbox_id", "")),
            state=str(raw.get("state", "running")),
            created_at=str(raw.get("created_at", "")),
            updated_at=str(raw.get("updated_at", "")),
            parent_workspace_id=str(raw.get("parent_workspace_id", "") or ""),
            artifacts=[str(item) for item in raw.get("artifacts", []) if isinstance(item, str)][
                :50
            ],
        )


class AgentWorkspaceRegistry:
    """工作区登记 + 生命周期编排。测试注入 tmp 沙箱与 tmp 存档，不碰生产。"""

    def __init__(
        self,
        sandbox_store: SandboxLifecycleStore | None = None,
        file_path: str | Path | None = None,
        retention_days: int = WORKSPACE_RETENTION_DAYS,
    ) -> None:
        self._sandbox = sandbox_store or get_store()
        self._file = Path(file_path) if file_path is not None else _WORKSPACES_FILE
        self._retention_days = retention_days
        self._records: dict[str, WorkspaceRecord] = {}
        self._loaded = False
        self._lock = threading.RLock()

    # ------------------------------------------------------------------
    # 存档
    # ------------------------------------------------------------------

    def _ensure_loaded(self) -> None:
        if self._loaded:
            return
        try:
            raw, dropped = load_ttl_records(
                self._file,
                retention_days=self._retention_days,
                shape="mapping",
                max_items=MAX_WORKSPACES,
                validate=_valid_record,
            )
        except Exception as exc:  # noqa: BLE001 - 读不到不能当空表覆盖
            logger.warning("[agent_workspace] 读不到登记表，暂不覆盖: %s", exc)
            return
        else:
            if dropped:
                logger.info("[agent_workspace] 加载清理过期/坏记录 %d 条", dropped)
            if isinstance(raw, Mapping):
                for key, value in raw.items():
                    if not isinstance(value, Mapping):
                        continue
                    record = WorkspaceRecord.from_dict(value)
                    if record.workspace_id and record.sandbox_id:
                        self._records[str(key)] = record
            self._loaded = True

    def _persist(self) -> None:
        if not self._loaded or json_archive_blocks_replace(self._file, expect="object"):
            logger.warning("[agent_workspace] 登记表读不到，不能覆盖成新记录")
            return
        data = {key: record.to_dict() for key, record in self._records.items()}
        write_json_atomic(self._file, data, indent=2)

    def _trim(self) -> None:
        """超出上限时丢最旧（按 updated_at 字符串排序，ISO 同格式可直接比）。"""
        if len(self._records) <= MAX_WORKSPACES:
            return
        ordered = sorted(self._records.values(), key=lambda item: item.updated_at)
        for record in ordered[: len(self._records) - MAX_WORKSPACES]:
            self._records.pop(record.workspace_id, None)

    # ------------------------------------------------------------------
    # 内部
    # ------------------------------------------------------------------

    @staticmethod
    def _public(record: WorkspaceRecord) -> dict[str, Any]:
        """对外视图：隐藏 sandbox_id（内部句柄）与宿主机路径。"""
        data = record.to_dict()
        data.pop("sandbox_id", None)
        return data

    def _find_owner(self, owner: str) -> WorkspaceRecord | None:
        for record in self._records.values():
            if record.owner == owner and record.state != "lost":
                return record
        return None

    def _require(self, workspace_id: str) -> WorkspaceRecord:
        record = self._records.get(workspace_id)
        if record is None:
            raise SandboxLifecycleError("not_found", f"工作区不存在: {workspace_id}", 404)
        return record

    def _refresh_state(self, record: WorkspaceRecord) -> None:
        try:
            info = self._sandbox.get(record.sandbox_id)
        except SandboxLifecycleError:
            record.state = "lost"
            return
        record.state = info.state

    # ------------------------------------------------------------------
    # 读 / 建
    # ------------------------------------------------------------------

    def ensure(
        self,
        owner: str,
        *,
        label: str = "",
        files: dict[str, str] | None = None,
        resume: bool = True,
    ) -> dict[str, Any]:
        """取 owner 的工作区；没有就建一个独立沙箱。幂等。"""
        owner_text = _text(owner, MAX_OWNER_CHARS)
        if not owner_text:
            raise SandboxLifecycleError("bad_request", "owner 不能为空", 400)
        with self._lock:
            self._ensure_loaded()
            existing = self._find_owner(owner_text)
            if existing is not None:
                self._refresh_state(existing)
                if resume and existing.state == "paused":
                    self._sandbox.resume(existing.sandbox_id)
                    existing.state = "running"
                    existing.updated_at = _now_iso()
                    self._persist()
                return self._public(existing)
            if len(self._records) >= MAX_WORKSPACES:
                raise SandboxLifecycleError(
                    "workspace_limit",
                    f"工作区已达上限 {MAX_WORKSPACES}，请先归档不用的工作区",
                    409,
                )
            sandbox = self._sandbox.create(
                timeout_s=-1,
                files=files or {"README.md": "# 智能体工作区\n\n本目录只属于当前智能体。\n"},
                parent_id="",
            )
            now = _now_iso()
            record = WorkspaceRecord(
                workspace_id=_new_workspace_id(),
                owner=owner_text,
                label=_text(label, MAX_LABEL_CHARS) or owner_text,
                sandbox_id=sandbox.sandbox_id,
                state=sandbox.state,
                created_at=now,
                updated_at=now,
            )
            self._records[record.workspace_id] = record
            self._trim()
            self._persist()
            logger.info(
                "[agent_workspace] 新建工作区 owner=%s ws=%s", owner_text, record.workspace_id
            )
            return self._public(record)

    def get(self, workspace_id: str) -> dict[str, Any]:
        with self._lock:
            self._ensure_loaded()
            record = self._require(workspace_id)
            self._refresh_state(record)
            return self._public(record)

    def list_workspaces(self, owner: str | None = None) -> list[dict[str, Any]]:
        with self._lock:
            self._ensure_loaded()
            items = [
                record
                for record in self._records.values()
                if owner is None or record.owner == owner
            ]
            items.sort(key=lambda item: item.created_at, reverse=True)
            return [self._public(item) for item in items]

    # ------------------------------------------------------------------
    # 生命周期
    # ------------------------------------------------------------------

    def pause(self, workspace_id: str) -> dict[str, Any]:
        with self._lock:
            self._ensure_loaded()
            record = self._require(workspace_id)
            info = self._sandbox.pause(record.sandbox_id)
            record.state = info.state
            record.updated_at = _now_iso()
            self._persist()
            return self._public(record)

    def resume(self, workspace_id: str) -> dict[str, Any]:
        with self._lock:
            self._ensure_loaded()
            record = self._require(workspace_id)
            info = self._sandbox.resume(record.sandbox_id)
            record.state = info.state
            record.updated_at = _now_iso()
            self._persist()
            return self._public(record)

    def snapshot(self, workspace_id: str) -> dict[str, Any]:
        with self._lock:
            self._ensure_loaded()
            record = self._require(workspace_id)
            snap = self._sandbox.snapshot(record.sandbox_id)
            record.updated_at = _now_iso()
            self._persist()
            return {
                "workspace_id": record.workspace_id,
                "snapshot_id": snap.snapshot_id,
                "kind": snap.kind,
            }

    def restore(self, workspace_id: str, snapshot_id: str) -> dict[str, Any]:
        """把工作区原地回滚到某个文件系统快照（沙箱 id 不变）。"""
        with self._lock:
            self._ensure_loaded()
            record = self._require(workspace_id)
            info = self._sandbox.rollback(record.sandbox_id, snapshot_id)
            record.state = info.state
            record.updated_at = _now_iso()
            self._persist()
            return self._public(record)

    def clone(self, workspace_id: str, *, n: int = 1) -> list[dict[str, Any]]:
        """克隆工作区为 n 个独立分支（父子登记，产物互不影响）。"""
        with self._lock:
            self._ensure_loaded()
            record = self._require(workspace_id)
            count = int(n)
            if count < 1 or count > MAX_CLONES:
                raise SandboxLifecycleError(
                    "bad_request", f"克隆数量必须在 1~{MAX_CLONES} 之间", 400
                )
            clones = self._sandbox.clone(record.sandbox_id, count)
            created: list[dict[str, Any]] = []
            now = _now_iso()
            for info in clones:
                child = WorkspaceRecord(
                    workspace_id=_new_workspace_id(),
                    owner=f"{record.owner}:clone:{uuid.uuid4().hex[:6]}",
                    label=f"{record.label} 副本",
                    sandbox_id=info.sandbox_id,
                    state=info.state,
                    created_at=now,
                    updated_at=now,
                    parent_workspace_id=record.workspace_id,
                )
                self._records[child.workspace_id] = child
                created.append(self._public(child))
            self._trim()
            self._persist()
            return created

    def delete(self, workspace_id: str) -> dict[str, Any]:
        with self._lock:
            self._ensure_loaded()
            record = self._require(workspace_id)
            try:
                self._sandbox.kill(record.sandbox_id)
            except SandboxLifecycleError as exc:
                # 已经不存在的沙箱按“删除完成”处理；其它错误照样抛。
                if exc.code != "not_found":
                    raise
            self._records.pop(workspace_id, None)
            self._persist()
            return {"workspace_id": workspace_id, "deleted": True}

    # ------------------------------------------------------------------
    # 产物
    # ------------------------------------------------------------------

    def write_artifact(self, workspace_id: str, rel_path: str, content: str) -> dict[str, Any]:
        """把阶段产出写进该 Bot 自己的工作区（路径逃逸由 sandbox 拒绝）。"""
        if len(content.encode("utf-8")) > MAX_ARTIFACT_BYTES:
            raise SandboxLifecycleError(
                "artifact_too_large", f"单个产物不得超过 {MAX_ARTIFACT_BYTES} 字节", 413
            )
        with self._lock:
            self._ensure_loaded()
            record = self._require(workspace_id)
            self._sandbox.write_file(record.sandbox_id, rel_path, content)
            if rel_path not in record.artifacts:
                record.artifacts.append(rel_path)
                record.artifacts = record.artifacts[-50:]
            record.updated_at = _now_iso()
            self._persist()
            return {
                "workspace_id": workspace_id,
                "path": rel_path,
                "bytes": len(content.encode("utf-8")),
            }

    def read_artifact(self, workspace_id: str, rel_path: str) -> dict[str, Any]:
        with self._lock:
            self._ensure_loaded()
            record = self._require(workspace_id)
            text = self._sandbox.read_file(record.sandbox_id, rel_path)
            return {"workspace_id": workspace_id, "path": rel_path, "content": text}

    # ------------------------------------------------------------------
    # 统计
    # ------------------------------------------------------------------

    def stats(self) -> dict[str, Any]:
        with self._lock:
            self._ensure_loaded()
            by_state: dict[str, int] = {}
            for record in self._records.values():
                by_state[record.state] = by_state.get(record.state, 0) + 1
            return {
                "total": len(self._records),
                "by_state": by_state,
                "limit": MAX_WORKSPACES,
                "snapshot_kind": "filesystem",
                "isolation": "local-sandbox",
            }


def set_workspace_registry(registry: AgentWorkspaceRegistry | None) -> None:
    """测试替换进程内单例；None 清掉。"""
    global _SINGLETON
    _SINGLETON = registry


def get_workspace_registry() -> AgentWorkspaceRegistry:
    global _SINGLETON
    if _SINGLETON is None:
        _SINGLETON = AgentWorkspaceRegistry()
    return _SINGLETON


_SINGLETON: AgentWorkspaceRegistry | None = None
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
