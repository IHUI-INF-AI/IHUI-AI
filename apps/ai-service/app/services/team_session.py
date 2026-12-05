# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""常驻智能体团队（Team Session）。

与 ``agent_teams.TeamOrchestrator`` 的分工：
  · ``agent_teams`` 负责“一次 fan-out / 多轮 / 递归”的**执行**；
  · 本模块负责“团队”这个**长期实体**：谁在队里、主 Bot 是谁、每个成员的独立工作区、
    团队收件箱、任务轮次台账。执行仍走 agent_teams，不复制第二套调度。

对标 Qoder QBot 的产品形态（2026-12-03）：
  · 主 Bot 邀请成员（handoff 消息进成员收件箱，同时镜像到消息总线）；
  · 成员可被点名发消息、读收件箱，团队不会随一次请求结束而消失；
  · 每个成员默认分到独立工作区（``agent_workspace``），产物按轮次落盘；
  · 团队任务板沿用 ``agent_teams.team_task_board``，本模块只做团队维度的关联。

持久化：``data/agent_teams_session.json``，TTL 默认 90 天；缺失/损坏按空表，
读失败不覆盖。所有正文有长度上限，避免一条消息撑爆存档。
"""

from __future__ import annotations

import asyncio
import logging
import threading
import time
import uuid
from dataclasses import asdict, dataclass, field
from pathlib import Path
from typing import Any, Protocol

from ..core.background_tasks import spawn
from .agent_comm import AgentMessage, AgentMessageBus, agent_message_bus
from .agent_workspace import AgentWorkspaceRegistry, get_workspace_registry
from .sandbox_lifecycle import SandboxLifecycleError
from .ttl_json_store import (
    json_archive_blocks_replace,
    load_ttl_records,
    write_json_atomic,
)

logger = logging.getLogger(__name__)

TEAM_RETENTION_DAYS = 90
MAX_TEAMS = 100
MAX_MEMBERS = 24
MAX_MESSAGES = 200
MAX_ROUNDS_KEPT = 20
MAX_NAME_CHARS = 80
MAX_OBJECTIVE_CHARS = 4000
MAX_MESSAGE_CHARS = 2000
MAX_SUMMARY_CHARS = 4000

_DATA_DIR = Path(__file__).resolve().parents[2] / "data"
_TEAMS_FILE = _DATA_DIR / "agent_teams_session.json"


class TeamRunRunner(Protocol):
    """团队一轮执行器契约（测试注入替身，生产走 team_orchestrator）。"""

    async def __call__(
        self, *, objective: str, tasks: list[dict[str, str]], strategy: str
    ) -> dict[str, Any]: ...


def _now_iso() -> str:
    return time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime())


def _text(value: Any, limit: int) -> str:
    if not isinstance(value, str):
        return ""
    return value.strip()[:limit]


def _new_id(prefix: str) -> str:
    return f"{prefix}-{uuid.uuid4().hex[:12]}"


@dataclass
class TeamMember:
    agent: str
    role: str = "成员"
    workspace_id: str = ""
    status: str = "active"
    joined_at: str = ""

    def to_dict(self) -> dict[str, Any]:
        return asdict(self)

    @classmethod
    def from_dict(cls, raw: Any) -> TeamMember | None:
        if not isinstance(raw, dict) or not raw.get("agent"):
            return None
        return cls(
            agent=str(raw.get("agent", "")),
            role=str(raw.get("role", "成员")),
            workspace_id=str(raw.get("workspace_id", "") or ""),
            status=str(raw.get("status", "active")),
            joined_at=str(raw.get("joined_at", "")),
        )


@dataclass
class TeamMessage:
    id: str
    sender: str
    recipient: str
    content: str
    type: str = "notification"
    at: str = ""
    read_by: list[str] = field(default_factory=list)

    def to_dict(self) -> dict[str, Any]:
        return asdict(self)


@dataclass
class TeamSession:
    team_id: str
    name: str
    objective: str
    lead: str
    members: list[TeamMember]
    messages: list[TeamMessage]
    rounds: list[dict[str, Any]]
    status: str = "active"
    created_at: str = ""
    updated_at: str = ""

    def to_dict(self) -> dict[str, Any]:
        return {
            "team_id": self.team_id,
            "name": self.name,
            "objective": self.objective,
            "lead": self.lead,
            "members": [member.to_dict() for member in self.members],
            "messages": [message.to_dict() for message in self.messages],
            "rounds": list(self.rounds),
            "status": self.status,
            "created_at": self.created_at,
            "updated_at": self.updated_at,
        }

    def public(self) -> dict[str, Any]:
        """对外视图：消息正文保留，但只给最近 50 条，避免一页拉全量。"""
        data = self.to_dict()
        data["messages"] = data["messages"][-50:]
        data["member_count"] = len(self.members)
        return data


def _valid_record(value: Any) -> bool:
    if not isinstance(value, dict):
        return False
    return bool(value.get("team_id")) and bool(value.get("name")) and isinstance(
        value.get("members"), list
    )


class TeamSessionStore:
    """团队实体登记 + 收件箱 + 轮次台账。"""

    def __init__(
        self,
        file_path: str | Path | None = None,
        *,
        workspace_registry: AgentWorkspaceRegistry | None = None,
        bus: AgentMessageBus | None = None,
        runner: TeamRunRunner | None = None,
        agent_exists: Any | None = None,
        retention_days: int = TEAM_RETENTION_DAYS,
    ) -> None:
        self._file = Path(file_path) if file_path is not None else _TEAMS_FILE
        self._workspaces = workspace_registry
        self._bus = bus
        self._runner = runner
        self._agent_exists = agent_exists
        self._retention_days = retention_days
        self._teams: dict[str, TeamSession] = {}
        self._loaded = False
        self._lock = threading.RLock()

    # ------------------------------------------------------------------
    # 依赖（延迟解析，避免导入即建沙箱）
    # ------------------------------------------------------------------

    def _workspace_registry(self) -> AgentWorkspaceRegistry:
        if self._workspaces is None:
            self._workspaces = get_workspace_registry()
        return self._workspaces

    def _message_bus(self) -> AgentMessageBus:
        return self._bus or agent_message_bus

    def _agent_ok(self, name: str) -> bool:
        if self._agent_exists is not None:
            return bool(self._agent_exists(name))
        from .agent_orchestrator import agent_orchestrator

        return agent_orchestrator.registry.get(name) is not None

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
                max_items=MAX_TEAMS,
                validate=_valid_record,
            )
        except Exception as exc:  # noqa: BLE001 - 读不到不能当空表覆盖
            logger.warning("[team_session] 读不到团队存档，暂不覆盖: %s", exc)
            return
        else:
            if dropped:
                logger.info("[team_session] 加载清理过期/坏记录 %d 条", dropped)
            if isinstance(raw, dict):
                for key, value in raw.items():
                    if not isinstance(value, dict):
                        continue
                    members = [
                        member
                        for member in (
                            TeamMember.from_dict(item) for item in value.get("members", [])
                        )
                        if member is not None
                    ]
                    messages = [
                        TeamMessage(
                            id=str(item.get("id", "")),
                            sender=str(item.get("sender", "")),
                            recipient=str(item.get("recipient", "")),
                            content=str(item.get("content", "")),
                            type=str(item.get("type", "notification")),
                            at=str(item.get("at", "")),
                            read_by=[
                                str(name) for name in item.get("read_by", []) if isinstance(name, str)
                            ],
                        )
                        for item in value.get("messages", [])
                        if isinstance(item, dict) and item.get("id")
                    ]
                    rounds = [item for item in value.get("rounds", []) if isinstance(item, dict)]
                    team = TeamSession(
                        team_id=str(value.get("team_id", "")),
                        name=str(value.get("name", "")),
                        objective=str(value.get("objective", "")),
                        lead=str(value.get("lead", "")),
                        members=members,
                        messages=messages[-MAX_MESSAGES:],
                        rounds=rounds[-MAX_ROUNDS_KEPT:],
                        status=str(value.get("status", "active")),
                        created_at=str(value.get("created_at", "")),
                        updated_at=str(value.get("updated_at", "")),
                    )
                    if team.team_id:
                        self._teams[str(key)] = team
            self._loaded = True

    def _persist(self) -> None:
        if not self._loaded or json_archive_blocks_replace(self._file, expect="object"):
            logger.warning("[team_session] 团队存档读不到，不能覆盖成新记录")
            return
        data = {key: team.to_dict() for key, team in self._teams.items()}
        write_json_atomic(self._file, data, indent=2)

    def _trim(self) -> None:
        if len(self._teams) <= MAX_TEAMS:
            return
        ordered = sorted(self._teams.values(), key=lambda item: item.updated_at)
        for team in ordered[: len(self._teams) - MAX_TEAMS]:
            self._teams.pop(team.team_id, None)

    # ------------------------------------------------------------------
    # 内部
    # ------------------------------------------------------------------

    def _require(self, team_id: str) -> TeamSession:
        team = self._teams.get(team_id)
        if team is None:
            raise SandboxLifecycleError("not_found", f"团队不存在: {team_id}", 404)
        return team

    def _member(self, team: TeamSession, agent: str) -> TeamMember | None:
        for member in team.members:
            if member.agent == agent:
                return member
        return None

    def _touch(self, team: TeamSession) -> None:
        team.updated_at = _now_iso()

    def _send_bus(self, sender: str, recipient: str, content: str, type_: str) -> None:
        """把团队消息镜像到既有消息总线（尽力，不阻塞存档）。

        团队存档才是事实源；总线镜像只负责“唤醒还在线的 Agent”。没有运行中的事件
        循环（如 CLI 同步调用）就跳过，不强行造一个。
        """
        try:
            asyncio.get_running_loop()
        except RuntimeError:
            return
        bus = self._message_bus()
        try:
            if recipient == "*":
                targets = [member.agent for member in self._teams_members_for_bus(sender)]
                if not targets:
                    return
                for agent in targets:
                    bus.register(agent)
                message = AgentMessage(
                    id=_new_id("msg"),
                    fromAgent=sender,
                    toAgent="*",
                    type="broadcast",
                    content=content[:MAX_MESSAGE_CHARS],
                )
            else:
                bus.register(recipient)
                message = AgentMessage(
                    id=_new_id("msg"),
                    fromAgent=sender,
                    toAgent=recipient,
                    type=type_,  # type: ignore[arg-type]
                    content=content[:MAX_MESSAGE_CHARS],
                )
            spawn(bus.send(message), name="team-session-bus-mirror")
        except Exception:  # noqa: BLE001 - 镜像失败不影响存档
            logger.warning("[team_session] 消息镜像总线失败 sender=%s", sender, exc_info=True)

    def _teams_members_for_bus(self, sender: str) -> list[Any]:
        """广播镜像只发给同一个团队里的成员；sender 不属于任何团队则不猜。"""
        for team in self._teams.values():
            if any(member.agent == sender for member in team.members):
                return [member for member in team.members if member.agent != sender]
        return []

    # ------------------------------------------------------------------
    # 建队 / 邀请
    # ------------------------------------------------------------------

    def create(
        self,
        *,
        name: str,
        objective: str,
        lead: str,
        members: list[dict[str, str]] | None = None,
    ) -> dict[str, Any]:
        name_text = _text(name, MAX_NAME_CHARS)
        objective_text = _text(objective, MAX_OBJECTIVE_CHARS)
        lead_text = _text(lead, 60)
        if not name_text or not objective_text or not lead_text:
            raise SandboxLifecycleError("bad_request", "团队名称、目标、主 Bot 都不能为空", 400)
        if not self._agent_ok(lead_text):
            raise SandboxLifecycleError("bad_request", f"主 Bot 不存在: {lead_text}", 400)
        with self._lock:
            self._ensure_loaded()
            if len(self._teams) >= MAX_TEAMS:
                raise SandboxLifecycleError(
                    "team_limit", f"团队已达上限 {MAX_TEAMS}，请先归档", 409
                )
            raw_members = members or [{"agent": lead_text, "role": "负责人"}]
            dedup: dict[str, str] = {}
            for item in raw_members:
                if not isinstance(item, dict):
                    continue
                agent = _text(item.get("agent", ""), 60)
                if not agent or not self._agent_ok(agent):
                    raise SandboxLifecycleError("bad_request", f"成员不存在: {agent}", 400)
                dedup.setdefault(agent, _text(item.get("role", ""), 40) or "成员")
            if lead_text not in dedup:
                dedup[lead_text] = "负责人"
            if len(dedup) > MAX_MEMBERS:
                raise SandboxLifecycleError(
                    "bad_request", f"团队成员不得超过 {MAX_MEMBERS} 人", 400
                )
            team_id = _new_id("team")
            now = _now_iso()
            members_objs: list[TeamMember] = []
            workspaces = self._workspace_registry()
            for agent, role in dedup.items():
                workspace_id = ""
                try:
                    workspace_id = str(
                        workspaces.ensure(
                            f"team:{team_id}:{agent}",
                            label=f"{name_text}-{agent}",
                        )["workspace_id"]
                    )
                except Exception:  # noqa: BLE001 - 工作区坏了不挡建队
                    logger.warning(
                        "[team_session] 成员工作区创建失败 team=%s agent=%s",
                        team_id,
                        agent,
                        exc_info=True,
                    )
                members_objs.append(
                    TeamMember(
                        agent=agent,
                        role=role,
                        workspace_id=workspace_id,
                        status="active",
                        joined_at=now,
                    )
                )
            team = TeamSession(
                team_id=team_id,
                name=name_text,
                objective=objective_text,
                lead=lead_text,
                members=members_objs,
                messages=[],
                rounds=[],
                status="active",
                created_at=now,
                updated_at=now,
            )
            welcome = TeamMessage(
                id=_new_id("msg"),
                sender="system",
                recipient="*",
                content=f"团队「{name_text}」已创建，主 Bot 是 {lead_text}。",
                type="notification",
                at=now,
            )
            team.messages.append(welcome)
            self._teams[team_id] = team
            self._trim()
            self._persist()
            logger.info("[team_session] 建队 %s 成员=%d", team_id, len(members_objs))
            return team.public()

    def invite(self, team_id: str, *, agent: str, role: str = "成员") -> dict[str, Any]:
        agent_text = _text(agent, 60)
        role_text = _text(role, 40) or "成员"
        if not agent_text:
            raise SandboxLifecycleError("bad_request", "成员不能为空", 400)
        if not self._agent_ok(agent_text):
            raise SandboxLifecycleError("bad_request", f"成员不存在: {agent_text}", 400)
        with self._lock:
            self._ensure_loaded()
            team = self._require(team_id)
            if team.status != "active":
                raise SandboxLifecycleError("invalid_state", "已归档团队不能加人", 409)
            existing = self._member(team, agent_text)
            if existing is not None:
                return {"team_id": team_id, "added": False, "member": existing.to_dict()}
            if len(team.members) >= MAX_MEMBERS:
                raise SandboxLifecycleError("bad_request", "团队人数已满", 409)
            workspace_id = ""
            try:
                workspace_id = str(
                    self._workspace_registry().ensure(
                        f"team:{team_id}:{agent_text}",
                        label=f"{team.name}-{agent_text}",
                    )["workspace_id"]
                )
            except Exception:  # noqa: BLE001
                logger.warning("[team_session] 新成员工作区创建失败 agent=%s", agent_text)
            now = _now_iso()
            member = TeamMember(
                agent=agent_text,
                role=role_text,
                workspace_id=workspace_id,
                status="active",
                joined_at=now,
            )
            team.members.append(member)
            team.messages.append(
                TeamMessage(
                    id=_new_id("msg"),
                    sender=team.lead,
                    recipient=agent_text,
                    content=f"邀请你加入团队「{team.name}」，角色：{role_text}。",
                    type="handoff",
                    at=now,
                )
            )
            team.messages = team.messages[-MAX_MESSAGES:]
            self._touch(team)
            self._persist()
            self._send_bus(team.lead, agent_text, f"邀请加入团队「{team.name}」", "handoff")
            return {"team_id": team_id, "added": True, "member": member.to_dict()}

    # ------------------------------------------------------------------
    # 消息 / 收件箱
    # ------------------------------------------------------------------

    def send(
        self,
        team_id: str,
        *,
        sender: str,
        recipient: str,
        content: str,
        message_type: str = "notification",
    ) -> dict[str, Any]:
        sender_text = _text(sender, 60)
        recipient_text = _text(recipient, 60)
        body = _text(content, MAX_MESSAGE_CHARS)
        if message_type not in {"notification", "request", "handoff"}:
            raise SandboxLifecycleError("bad_request", f"不支持的消息类型: {message_type}", 400)
        if not sender_text or not recipient_text or not body:
            raise SandboxLifecycleError("bad_request", "发件人、收件人、正文都不能为空", 400)
        with self._lock:
            self._ensure_loaded()
            team = self._require(team_id)
            if sender_text != "system" and self._member(team, sender_text) is None:
                raise SandboxLifecycleError("bad_request", f"发件人不在团队: {sender_text}", 400)
            if recipient_text != "*" and self._member(team, recipient_text) is None:
                raise SandboxLifecycleError(
                    "bad_request", f"收件人不在团队: {recipient_text}", 400
                )
            now = _now_iso()
            message = TeamMessage(
                id=_new_id("msg"),
                sender=sender_text,
                recipient=recipient_text,
                content=body,
                type=message_type,
                at=now,
            )
            team.messages.append(message)
            team.messages = team.messages[-MAX_MESSAGES:]
            self._touch(team)
            self._persist()
            self._send_bus(sender_text, recipient_text, body, message_type)
            return {"team_id": team_id, "message": message.to_dict()}

    def inbox(
        self,
        team_id: str,
        *,
        agent: str,
        unread_only: bool = False,
        mark_read: bool = False,
    ) -> dict[str, Any]:
        agent_text = _text(agent, 60)
        with self._lock:
            self._ensure_loaded()
            team = self._require(team_id)
            if self._member(team, agent_text) is None:
                raise SandboxLifecycleError("bad_request", f"成员不在团队: {agent_text}", 400)
            items = [
                message
                for message in team.messages
                if message.recipient in {agent_text, "*"}
                and agent_text not in message.read_by
            ]
            if unread_only:
                items = [
                    message
                    for message in items
                    if agent_text not in message.read_by
                ]
            if mark_read:
                for message in items:
                    if agent_text not in message.read_by:
                        message.read_by.append(agent_text)
                self._touch(team)
                self._persist()
            return {
                "team_id": team_id,
                "agent": agent_text,
                "messages": [message.to_dict() for message in items],
                "count": len(items),
            }

    # ------------------------------------------------------------------
    # 一轮执行
    # ------------------------------------------------------------------

    async def run_round(
        self,
        team_id: str,
        *,
        tasks: list[dict[str, str]],
        strategy: str = "merge",
    ) -> dict[str, Any]:
        with self._lock:
            self._ensure_loaded()
            team = self._require(team_id)
            if team.status != "active":
                raise SandboxLifecycleError("invalid_state", "已归档团队不能开工", 409)
            if not tasks:
                raise SandboxLifecycleError("bad_request", "至少要有一个任务", 400)
            for task in tasks:
                agent = _text(task.get("agent", ""), 60)
                if self._member(team, agent) is None:
                    raise SandboxLifecycleError("bad_request", f"任务派给了非成员: {agent}", 400)
                if not _text(task.get("input", ""), 8000):
                    raise SandboxLifecycleError("bad_request", "任务 input 不能为空", 400)
            objective = team.objective
            lead = team.lead
            members = list(team.members)

        if self._runner is not None:
            result = await self._runner(objective=objective, tasks=tasks, strategy=strategy)
        else:
            from .agent_teams import team_orchestrator as orchestrator

            round_result = await orchestrator.run_round(
                objective=objective,
                tasks=tasks,
                strategy=strategy,  # type: ignore[arg-type]
            )
            result = round_result.to_dict()

        with self._lock:
            team = self._require(team_id)
            index = len(team.rounds) + 1
            team.rounds.append(
                {
                    "round_index": index,
                    "at": _now_iso(),
                    "task_count": len(tasks),
                    "succeeded": int(result.get("succeeded", 0) or 0),
                    "failed": int(result.get("failed", 0) or 0),
                    "partial": bool(result.get("partial", False)),
                    "summary": str(result.get("summary_context", ""))[:MAX_SUMMARY_CHARS],
                }
            )
            team.rounds = team.rounds[-MAX_ROUNDS_KEPT:]
            self._touch(team)
            self._persist()
            workspaces = self._workspace_registry()
            for contributor in result.get("contributors", []):
                if not isinstance(contributor, dict):
                    continue
                name = str(contributor.get("name", ""))
                member = self._member(team, name)
                if member is None or not member.workspace_id:
                    continue
                output = str(contributor.get("output", "") or "")
                if not output:
                    continue
                try:
                    workspaces.write_artifact(
                        member.workspace_id,
                        f"rounds/round-{index}/{name}.md",
                        output,
                    )
                except Exception:  # noqa: BLE001 - 产物落盘失败不挡本轮结果
                    logger.warning(
                        "[team_session] 轮次产物落盘失败 team=%s agent=%s",
                        team_id,
                        name,
                        exc_info=True,
                    )
            return {
                "team_id": team_id,
                "round_index": index,
                "lead": lead,
                "member_count": len(members),
                "result": result,
            }

    # ------------------------------------------------------------------
    # 读 / 归档 / 统计
    # ------------------------------------------------------------------

    def get(self, team_id: str) -> dict[str, Any]:
        with self._lock:
            self._ensure_loaded()
            return self._require(team_id).public()

    def list(self, *, include_archived: bool = False) -> list[dict[str, Any]]:
        with self._lock:
            self._ensure_loaded()
            items = [
                team
                for team in self._teams.values()
                if include_archived or team.status == "active"
            ]
            items.sort(key=lambda item: item.created_at, reverse=True)
            return [
                {
                    "team_id": team.team_id,
                    "name": team.name,
                    "objective": team.objective,
                    "lead": team.lead,
                    "member_count": len(team.members),
                    "status": team.status,
                    "created_at": team.created_at,
                    "updated_at": team.updated_at,
                }
                for team in items
            ]

    def archive(self, team_id: str) -> dict[str, Any]:
        with self._lock:
            self._ensure_loaded()
            team = self._require(team_id)
            team.status = "archived"
            self._touch(team)
            self._persist()
            return {"team_id": team_id, "status": team.status}

    def stats(self) -> dict[str, Any]:
        with self._lock:
            self._ensure_loaded()
            active = sum(1 for team in self._teams.values() if team.status == "active")
            members = sum(len(team.members) for team in self._teams.values())
            with_workspace = sum(
                1
                for team in self._teams.values()
                for member in team.members
                if member.workspace_id
            )
            return {
                "teams": len(self._teams),
                "active": active,
                "members": members,
                "members_with_workspace": with_workspace,
                "total_rounds": sum(len(team.rounds) for team in self._teams.values()),
            }


_SINGLETON: TeamSessionStore | None = None


def set_team_store(store: TeamSessionStore | None) -> None:
    global _SINGLETON
    _SINGLETON = store


def get_team_store() -> TeamSessionStore:
    global _SINGLETON
    if _SINGLETON is None:
        _SINGLETON = TeamSessionStore()
    return _SINGLETON
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
