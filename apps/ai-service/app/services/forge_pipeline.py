# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""Forge 研发流水线：从目标到合并的一条可配置交付链。

背景（2026-12-03）：对标 Qoder Forge 的“计划→设计→编码→测试→审查→合并”。
本仓的零件是齐的（计划审批、DAG、测试、PR 审查、独立验收、checkpoint），但一直
没有一条**可配置、可打回、可计量**的固定流水线。本模块只做“串起来 + 闸门 + 台账”：

  · 阶段由 ``StageSpec`` 声明：角色、指令、闸门、打回目标；模板可扩展。
  · 每个阶段调用既有 ``AgentOrchestrator.invoke``，不新建第二套执行器。
  · 审查/测试闸门只认显式结论（``结论: approve|revise`` / ``结论: pass|fail``）；
    没有显式结论按**未通过**处理（fail-closed，和 goal_completion_gate 同口径）。
  · 打回后回到 ``rework_to`` 阶段重做，最多 ``max_rounds`` 轮；超限转 blocked。
  · 每次阶段产出写进该角色的独立工作区（``agent_workspace``），可追溯。
  · 运行记录带 TTL 落盘；``metrics`` 给出端到端交付率、平均轮次、阶段失败分布。

边界：这是“研发流程编排”，不是自动写代码的魔法。真正的代码修改仍由各角色 Agent
用既有工具完成；本模块负责顺序、闸门、打回、证据与指标。
"""

from __future__ import annotations

import logging
import re
import threading
import time
import uuid
from dataclasses import asdict, dataclass, field
from pathlib import Path
from typing import Any, Protocol

from .agent_workspace import AgentWorkspaceRegistry, get_workspace_registry
from .sandbox_lifecycle import SandboxLifecycleError
from .team_session import TeamSessionStore, get_team_store
from .ttl_json_store import (
    json_archive_blocks_replace,
    load_ttl_records,
    write_json_atomic,
)

logger = logging.getLogger(__name__)

RUN_RETENTION_DAYS = 30
MAX_RUNS = 200
MAX_ROUNDS = 6
MAX_OBJECTIVE_CHARS = 8000
MAX_TITLE_CHARS = 80
MAX_OUTPUT_CHARS = 12_000
MAX_CONTEXT_CHARS = 9_000
MAX_EVENTS = 80

_DATA_DIR = Path(__file__).resolve().parents[2] / "data"
_RUNS_FILE = _DATA_DIR / "forge_runs.json"


def _now_iso() -> str:
    return time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime())


def _text(value: Any, limit: int) -> str:
    if not isinstance(value, str):
        return ""
    return value.strip()[:limit]


def _new_run_id() -> str:
    return f"forge-{uuid.uuid4().hex[:12]}"


# ---------------------------------------------------------------------------
# 阶段模板
# ---------------------------------------------------------------------------


@dataclass(frozen=True)
class StageSpec:
    """一个阶段的静态声明。"""

    key: str
    name: str
    agent: str
    instruction: str
    gate: str = "none"  # none / review / test
    rework_to: str = ""

    def to_dict(self) -> dict[str, Any]:
        return asdict(self)


DEFAULT_STAGES: tuple[StageSpec, ...] = (
    StageSpec(
        key="plan",
        name="计划",
        agent="architect",
        instruction="把目标拆成可执行的步骤，写清验收标准、风险与不做的事。",
    ),
    StageSpec(
        key="design",
        name="设计",
        agent="architect",
        instruction="给出文件级设计：改哪些文件、接口如何变、数据如何迁移、如何回滚。",
    ),
    StageSpec(
        key="implement",
        name="实现",
        agent="coder",
        instruction="按设计与验收标准实现改动；只做该做的，不顺手重构无关代码。",
    ),
    StageSpec(
        key="test",
        name="测试",
        agent="test-engineer",
        instruction="运行与本次改动相关的测试，覆盖正常路径与至少一个失败路径；给出证据。",
        gate="test",
        rework_to="implement",
    ),
    StageSpec(
        key="review",
        name="审查",
        agent="reviewer",
        instruction="按审查清单检查正确性、边界、安全、可维护性与测试证据；该打回就打回。",
        gate="review",
        rework_to="implement",
    ),
    StageSpec(
        key="merge",
        name="合并",
        agent="devops",
        instruction="给出合并/发布结论：变更摘要、验证证据、回滚按钮、遗留风险。",
    ),
)

STAGE_TEMPLATES: dict[str, tuple[StageSpec, ...]] = {
    "standard": DEFAULT_STAGES,
    "quick": (
        DEFAULT_STAGES[2],
        DEFAULT_STAGES[3],
        DEFAULT_STAGES[4],
    ),
}


def template_specs(name: str) -> tuple[StageSpec, ...]:
    """取模板；未知模板显式拒绝，不静默回落。"""
    specs = STAGE_TEMPLATES.get(name)
    if specs is None:
        raise SandboxLifecycleError(
            "bad_request",
            f"未知流水线模板: {name}（可用：{', '.join(sorted(STAGE_TEMPLATES))}）",
            400,
        )
    return specs


# ---------------------------------------------------------------------------
# 闸门
# ---------------------------------------------------------------------------

_VERDICT_PREFIX = r"(?:结论|VERDICT)"
_REVIEW_APPROVE = re.compile(
    rf"{_VERDICT_PREFIX}\s*[:：]\s*(approve|approved|通过|批准|同意)", re.IGNORECASE
)
_REVIEW_REVISE = re.compile(
    rf"{_VERDICT_PREFIX}\s*[:：]\s*(revise|reject|打回|返工|驳回|重做)", re.IGNORECASE
)
_TEST_PASS = re.compile(
    rf"{_VERDICT_PREFIX}\s*[:：]\s*(pass|passed|通过|全通过)", re.IGNORECASE
)
_TEST_FAIL = re.compile(
    rf"{_VERDICT_PREFIX}\s*[:：]\s*(fail|failed|失败|不通过)", re.IGNORECASE
)
_DONE = re.compile(rf"{_VERDICT_PREFIX}\s*[:：]\s*(done|完成|已交付)", re.IGNORECASE)


@dataclass
class GateVerdict:
    ok: bool
    verdict: str
    reason: str


def _last_match(text: str, ok_re: re.Pattern[str], bad_re: re.Pattern[str]) -> GateVerdict:
    """取最后一次显式结论；同时命中时以位置更靠后的为准。没有命中即未通过。"""
    ok_pos = -1
    bad_pos = -1
    for match in ok_re.finditer(text):
        ok_pos = match.start()
    for match in bad_re.finditer(text):
        bad_pos = match.start()
    if ok_pos < 0 and bad_pos < 0:
        return GateVerdict(False, "missing", "没有找到显式结论，按未通过处理")
    if ok_pos >= bad_pos:
        return GateVerdict(True, "approve", "显式通过")
    return GateVerdict(False, "revise", "显式打回")


def evaluate_gate(kind: str, text: str) -> GateVerdict:
    """阶段闸门判定（纯函数，便于确定性单测）。"""
    if kind == "review":
        return _last_match(text, _REVIEW_APPROVE, _REVIEW_REVISE)
    if kind == "test":
        return _last_match(text, _TEST_PASS, _TEST_FAIL)
    if kind == "none":
        return GateVerdict(True, "done", "无闸门")
    return GateVerdict(False, "unknown_gate", f"未知闸门类型: {kind}")


# ---------------------------------------------------------------------------
# 数据模型
# ---------------------------------------------------------------------------


@dataclass
class StageState:
    key: str
    name: str
    agent: str
    gate: str
    rework_to: str
    instruction: str = ""
    status: str = "pending"  # pending / running / done / failed / rework
    output: str = ""
    verdict: str = ""
    round: int = 1
    started_at: str = ""
    ended_at: str = ""
    duration_ms: float = 0.0

    def to_dict(self) -> dict[str, Any]:
        return asdict(self)

    @classmethod
    def from_spec(cls, spec: StageSpec) -> StageState:
        return cls(
            key=spec.key,
            name=spec.name,
            agent=spec.agent,
            gate=spec.gate,
            rework_to=spec.rework_to,
            instruction=spec.instruction,
        )


@dataclass
class ForgeRun:
    run_id: str
    title: str
    objective: str
    template: str
    status: str = "pending"  # pending/running/completed/blocked/failed/interrupted/cancelled
    current_stage: str = ""
    round: int = 1
    max_rounds: int = 3
    stages: list[StageState] = field(default_factory=list)
    events: list[dict[str, Any]] = field(default_factory=list)
    workspaces: dict[str, str] = field(default_factory=dict)
    team_id: str = ""
    error: str = ""
    created_at: str = ""
    updated_at: str = ""
    completed_at: str = ""
    total_duration_ms: float = 0.0

    def to_dict(self) -> dict[str, Any]:
        data = asdict(self)
        data["progress"] = self.progress()
        return data

    def progress(self) -> dict[str, Any]:
        total = len(self.stages)
        done = sum(1 for stage in self.stages if stage.status == "done")
        return {
            "total": total,
            "done": done,
            "percent": round((done / total * 100) if total else 0.0, 1),
        }

    @classmethod
    def from_dict(cls, raw: dict[str, Any]) -> ForgeRun:
        stages = [
            StageState(
                key=str(item.get("key", "")),
                name=str(item.get("name", "")),
                agent=str(item.get("agent", "")),
                gate=str(item.get("gate", "none")),
                rework_to=str(item.get("rework_to", "") or ""),
                instruction=str(item.get("instruction", "")),
                status=str(item.get("status", "pending")),
                output=str(item.get("output", "")),
                verdict=str(item.get("verdict", "")),
                round=int(item.get("round", 1) or 1),
                started_at=str(item.get("started_at", "")),
                ended_at=str(item.get("ended_at", "")),
                duration_ms=float(item.get("duration_ms", 0.0) or 0.0),
            )
            for item in raw.get("stages", [])
            if isinstance(item, dict) and item.get("key")
        ]
        return cls(
            run_id=str(raw.get("run_id", "")),
            title=str(raw.get("title", "")),
            objective=str(raw.get("objective", "")),
            template=str(raw.get("template", "standard")),
            status=str(raw.get("status", "pending")),
            current_stage=str(raw.get("current_stage", "")),
            round=int(raw.get("round", 1) or 1),
            max_rounds=int(raw.get("max_rounds", 3) or 3),
            stages=stages,
            events=[item for item in raw.get("events", []) if isinstance(item, dict)][
                -MAX_EVENTS:
            ],
            workspaces={
                str(key): str(value)
                for key, value in raw.get("workspaces", {}).items()
                if isinstance(key, str) and isinstance(value, str)
            }
            if isinstance(raw.get("workspaces"), dict)
            else {},
            team_id=str(raw.get("team_id", "") or ""),
            error=str(raw.get("error", "")),
            created_at=str(raw.get("created_at", "")),
            updated_at=str(raw.get("updated_at", "")),
            completed_at=str(raw.get("completed_at", "")),
            total_duration_ms=float(raw.get("total_duration_ms", 0.0) or 0.0),
        )


def _valid_record(value: Any) -> bool:
    if not isinstance(value, dict):
        return False
    return bool(value.get("run_id")) and isinstance(value.get("stages"), list)


class StageRunRunner(Protocol):
    async def __call__(self, agent: str, prompt: str, session_id: str) -> Any: ...


# ---------------------------------------------------------------------------
# 流水线
# ---------------------------------------------------------------------------


class ForgePipeline:
    """流水线台账 + 串行执行 + 打回重做。"""

    def __init__(
        self,
        *,
        file_path: str | Path | None = None,
        workspace_registry: AgentWorkspaceRegistry | None = None,
        team_store: TeamSessionStore | None = None,
        runner: StageRunRunner | None = None,
        retention_days: int = RUN_RETENTION_DAYS,
    ) -> None:
        self._file = Path(file_path) if file_path is not None else _RUNS_FILE
        self._workspaces = workspace_registry
        self._teams = team_store
        self._runner = runner
        self._retention_days = retention_days
        self._runs: dict[str, ForgeRun] = {}
        self._loaded = False
        self._lock = threading.RLock()
        self._busy: set[str] = set()
        self._cancel: set[str] = set()

    # ------------------------------------------------------------------
    # 依赖
    # ------------------------------------------------------------------

    def _workspace_registry(self) -> AgentWorkspaceRegistry:
        if self._workspaces is None:
            self._workspaces = get_workspace_registry()
        return self._workspaces

    def _team_store(self) -> TeamSessionStore:
        if self._teams is None:
            self._teams = get_team_store()
        return self._teams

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
                max_items=MAX_RUNS,
                validate=_valid_record,
            )
        except Exception as exc:  # noqa: BLE001 - 读不到不能当空表覆盖
            logger.warning("[forge] 读不到运行台账，暂不覆盖: %s", exc)
            return
        else:
            if dropped:
                logger.info("[forge] 加载清理过期/坏记录 %d 条", dropped)
            if isinstance(raw, dict):
                for key, value in raw.items():
                    if not isinstance(value, dict):
                        continue
                    run = ForgeRun.from_dict(value)
                    if not run.run_id:
                        continue
                    if run.status == "running":
                        # 进程重启后不能假装还在跑；标中断，允许显式 resume。
                        run.status = "interrupted"
                    self._runs[str(key)] = run
            self._loaded = True

    def _persist(self) -> None:
        if not self._loaded or json_archive_blocks_replace(self._file, expect="object"):
            logger.warning("[forge] 运行台账读不到，不能覆盖成新记录")
            return
        write_json_atomic(
            self._file,
            {key: run.to_dict() for key, run in self._runs.items()},
            indent=2,
        )

    def _trim(self) -> None:
        if len(self._runs) <= MAX_RUNS:
            return
        ordered = sorted(self._runs.values(), key=lambda item: item.created_at)
        for run in ordered[: len(self._runs) - MAX_RUNS]:
            self._runs.pop(run.run_id, None)

    # ------------------------------------------------------------------
    # 内部
    # ------------------------------------------------------------------

    def _require(self, run_id: str) -> ForgeRun:
        run = self._runs.get(run_id)
        if run is None:
            raise SandboxLifecycleError("not_found", f"流水线运行不存在: {run_id}", 404)
        return run

    def _stage(self, run: ForgeRun, key: str) -> StageState:
        for stage in run.stages:
            if stage.key == key:
                return stage
        raise SandboxLifecycleError("not_found", f"阶段不存在: {key}", 404)

    def _event(self, run: ForgeRun, type_: str, **payload: Any) -> None:
        event = {"type": type_, "at": _now_iso(), "round": run.round, **payload}
        run.events.append(event)
        run.events = run.events[-MAX_EVENTS:]

    def _context(self, run: ForgeRun) -> str:
        """把已完成阶段的产出压成后续阶段可读的上下文（每段限长、总限长）。"""
        chunks: list[str] = []
        for stage in run.stages:
            if stage.status != "done" or not stage.output:
                continue
            chunks.append(f"### {stage.name}（{stage.agent}）\n{stage.output[:3000]}")
        text = "\n\n".join(chunks)
        return text[-MAX_CONTEXT_CHARS:]

    def _prompt(self, run: ForgeRun, stage: StageState) -> str:
        contract = {
            "review": "最后一行必须是 `结论: approve` 或 `结论: revise`；revise 时要列出打回原因。",
            "test": "最后一行必须是 `结论: pass` 或 `结论: fail`；失败时要给出失败证据。",
            "none": "最后一行写 `结论: done`。",
        }.get(stage.gate, "最后一行写 `结论: done`。")
        return (
            f"你是「{stage.agent}」，负责研发流水线的「{stage.name}」阶段"
            f"（第 {run.round} 轮）。\n\n"
            f"项目目标：\n{run.objective}\n\n"
            f"前序阶段产出：\n{self._context(run) or '（无）'}\n\n"
            f"本阶段要求：\n{stage.instruction}\n\n"
            f"输出契约：{contract}"
        )

    async def _run_stage(self, agent: str, prompt: str, session_id: str) -> dict[str, Any]:
        if self._runner is not None:
            raw = await self._runner(agent, prompt, session_id)
        else:
            from .agent_orchestrator import agent_orchestrator

            step = await agent_orchestrator.invoke(agent, prompt, session_id=session_id)
            raw = {
                "output": step.output,
                "status": step.status,
                "error": step.error or "",
                "duration_ms": step.duration_ms,
            }
        if not isinstance(raw, dict):
            return {"output": str(raw), "status": "completed", "error": "", "duration_ms": 0.0}
        return {
            "output": str(raw.get("output", "") or ""),
            "status": str(raw.get("status", "completed") or "completed"),
            "error": str(raw.get("error", "") or ""),
            "duration_ms": float(raw.get("duration_ms", 0.0) or 0.0),
        }

    def _write_artifact(self, run: ForgeRun, stage: StageState) -> None:
        workspace_id = run.workspaces.get(stage.agent, "")
        if not workspace_id or not stage.output:
            return
        try:
            self._workspace_registry().write_artifact(
                workspace_id,
                f"stages/{stage.key}-r{stage.round}.md",
                stage.output,
            )
        except Exception:  # noqa: BLE001 - 产物落盘失败不挡阶段
            logger.warning(
                "[forge] 阶段产物落盘失败 run=%s stage=%s",
                run.run_id,
                stage.key,
                exc_info=True,
            )

    def _reset_from(self, run: ForgeRun, target_key: str) -> None:
        """打回：把目标阶段及其后的阶段全部重置，保留历史事件。"""
        start = next(
            (index for index, stage in enumerate(run.stages) if stage.key == target_key), None
        )
        if start is None:
            raise SandboxLifecycleError("bad_request", f"打回目标阶段不存在: {target_key}", 400)
        for stage in run.stages[start:]:
            stage.status = "pending"
            stage.output = ""
            stage.verdict = ""
            stage.started_at = ""
            stage.ended_at = ""
            stage.duration_ms = 0.0

    # ------------------------------------------------------------------
    # 建运行
    # ------------------------------------------------------------------

    def create_run(
        self,
        *,
        objective: str,
        title: str = "",
        template: str = "standard",
        max_rounds: int = 3,
        team_id: str = "",
        use_team: bool = True,
    ) -> dict[str, Any]:
        objective_text = _text(objective, MAX_OBJECTIVE_CHARS)
        if not objective_text:
            raise SandboxLifecycleError("bad_request", "目标不能为空", 400)
        specs = template_specs(template)
        rounds = int(max_rounds)
        if rounds < 1 or rounds > MAX_ROUNDS:
            raise SandboxLifecycleError(
                "bad_request", f"max_rounds 必须在 1~{MAX_ROUNDS} 之间", 400
            )
        with self._lock:
            self._ensure_loaded()
            if len(self._runs) >= MAX_RUNS:
                raise SandboxLifecycleError(
                    "run_limit", f"运行记录已达上限 {MAX_RUNS}，请先归档", 409
                )
            run_id = _new_run_id()
            title_text = _text(title, MAX_TITLE_CHARS) or objective_text[:36]
            now = _now_iso()
            run = ForgeRun(
                run_id=run_id,
                title=title_text,
                objective=objective_text,
                template=template,
                status="pending",
                current_stage=specs[0].key,
                round=1,
                max_rounds=rounds,
                stages=[StageState.from_spec(spec) for spec in specs],
                created_at=now,
                updated_at=now,
            )
            self._runs[run_id] = run
            # 先把团队/工作区备好，再落盘；失败不阻断建运行（工作区可后补）。
            self._ensure_team_and_workspaces(run, team_id=team_id, use_team=use_team)
            self._event(run, "created", title=title_text, template=template)
            self._trim()
            self._persist()
            logger.info("[forge] 新建运行 %s 模板=%s 阶段=%d", run_id, template, len(specs))
            return run.to_dict()

    def _ensure_team_and_workspaces(
        self, run: ForgeRun, *, team_id: str, use_team: bool
    ) -> None:
        """优先复用传入团队；否则建一支持久团队（主 Bot = 首阶段角色）。"""
        if team_id:
            try:
                team = self._team_store().get(team_id)
                run.team_id = team_id
                for member in team.get("members", []):
                    if isinstance(member, dict) and member.get("agent"):
                        workspace_id = str(member.get("workspace_id", "") or "")
                        if workspace_id:
                            run.workspaces[str(member["agent"])] = workspace_id
            except Exception:  # noqa: BLE001 - 团队不可用则退化为独立工作区
                logger.warning("[forge] 指定团队不可用: %s", team_id, exc_info=True)
                run.team_id = ""
        if use_team and not run.team_id:
            roles: dict[str, str] = {}
            for stage in run.stages:
                roles.setdefault(stage.agent, stage.name)
            try:
                team = self._team_store().create(
                    name=f"研发流水线·{run.title}"[:MAX_TITLE_CHARS],
                    objective=run.objective,
                    lead=run.stages[0].agent,
                    members=[
                        {"agent": agent, "role": role}
                        for agent, role in roles.items()
                    ],
                )
                run.team_id = str(team.get("team_id", "") or "")
                for member in team.get("members", []):
                    if isinstance(member, dict) and member.get("agent"):
                        workspace_id = str(member.get("workspace_id", "") or "")
                        if workspace_id:
                            run.workspaces[str(member["agent"])] = workspace_id
            except Exception:  # noqa: BLE001 - 建队失败不挡运行
                logger.warning("[forge] 自动建队失败，退化为独立工作区", exc_info=True)
        if not run.workspaces:
            registry = self._workspace_registry()
            for stage in run.stages:
                if stage.agent in run.workspaces:
                    continue
                try:
                    workspace = registry.ensure(
                        f"forge:{run.run_id}:{stage.agent}",
                        label=f"{run.title}-{stage.agent}",
                    )
                    run.workspaces[stage.agent] = str(workspace["workspace_id"])
                except Exception:  # noqa: BLE001
                    logger.warning(
                        "[forge] 独立工作区创建失败 agent=%s", stage.agent, exc_info=True
                    )

    # ------------------------------------------------------------------
    # 执行
    # ------------------------------------------------------------------

    async def execute(self, run_id: str, *, resume: bool = True) -> dict[str, Any]:
        with self._lock:
            self._ensure_loaded()
            run = self._require(run_id)
            if run_id in self._busy:
                raise SandboxLifecycleError("run_busy", "该运行正在执行", 409)
            if run.status in {"completed", "cancelled", "blocked"}:
                return run.to_dict()
            if run.status in {"failed", "interrupted"} and not resume:
                raise SandboxLifecycleError("invalid_state", "该运行已中断，需显式 resume", 409)
            run.status = "running"
            run.error = ""
            run.updated_at = _now_iso()
            self._busy.add(run_id)
            self._cancel.discard(run_id)
            stage = self._stage(run, run.current_stage)
            if stage.status in {"running", "failed"}:
                stage.status = "pending"
            self._event(run, "started")
            self._persist()

        try:
            while True:
                with self._lock:
                    run = self._require(run_id)
                    if run_id in self._cancel:
                        run.status = "cancelled"
                        run.updated_at = _now_iso()
                        self._event(run, "cancelled")
                        self._persist()
                        return run.to_dict()
                    if run.status != "running":
                        return run.to_dict()
                    stage = self._stage(run, run.current_stage)
                    stage.status = "running"
                    stage.round = run.round
                    stage.started_at = _now_iso()
                    run.updated_at = stage.started_at
                    self._persist()
                    prompt = self._prompt(run, stage)
                    stage_key = stage.key
                    agent = stage.agent
                    session_id = f"forge:{run_id}"
                    started = time.monotonic()

                result = await self._run_stage(agent, prompt, session_id)
                duration = round((time.monotonic() - started) * 1000, 2)

                with self._lock:
                    run = self._require(run_id)
                    if run.status != "running":
                        return run.to_dict()
                    stage = self._stage(run, stage_key)
                    stage.ended_at = _now_iso()
                    stage.duration_ms = duration
                    run.total_duration_ms = round(run.total_duration_ms + duration, 2)
                    if result["status"] not in {"completed", "success"}:
                        stage.status = "failed"
                        stage.output = str(result["output"])[:MAX_OUTPUT_CHARS]
                        run.status = "failed"
                        run.error = str(result["error"] or "阶段执行失败")
                        self._event(
                            run,
                            "stage_failed",
                            stage=stage.key,
                            error=run.error[:300],
                        )
                        self._persist()
                        return run.to_dict()
                    stage.output = str(result["output"])[:MAX_OUTPUT_CHARS]
                    gate = evaluate_gate(stage.gate, stage.output)
                    stage.verdict = gate.verdict
                    if gate.ok:
                        stage.status = "done"
                        self._write_artifact(run, stage)
                        self._event(
                            run,
                            "stage_done",
                            stage=stage.key,
                            verdict=gate.verdict,
                            duration_ms=duration,
                        )
                        index = next(
                            i for i, item in enumerate(run.stages) if item.key == stage_key
                        )
                        if index + 1 >= len(run.stages):
                            run.status = "completed"
                            run.current_stage = ""
                            run.completed_at = _now_iso()
                            run.updated_at = run.completed_at
                            self._event(run, "completed", rounds=run.round)
                            self._persist()
                            logger.info("[forge] 运行完成 %s 轮次=%d", run_id, run.round)
                            return run.to_dict()
                        run.current_stage = run.stages[index + 1].key
                        run.updated_at = _now_iso()
                        self._persist()
                        continue

                    # 闸门未通过：能打回且还有轮次就重做，否则 blocked。
                    stage.status = "rework"
                    self._write_artifact(run, stage)
                    self._event(
                        run,
                        "gate_rejected",
                        stage=stage.key,
                        verdict=gate.verdict,
                        reason=gate.reason,
                    )
                    if stage.rework_to and run.round < run.max_rounds:
                        run.round += 1
                        self._reset_from(run, stage.rework_to)
                        run.current_stage = stage.rework_to
                        run.updated_at = _now_iso()
                        self._event(
                            run,
                            "rework",
                            from_stage=stage.key,
                            to_stage=stage.rework_to,
                            round=run.round,
                        )
                        self._persist()
                        logger.info(
                            "[forge] 打回 %s -> %s（第 %d 轮）",
                            stage.key,
                            stage.rework_to,
                            run.round,
                        )
                        continue
                    stage.status = "rework"
                    run.status = "blocked"
                    run.error = (
                        f"阶段「{stage.name}」未通过（{gate.verdict}），"
                        f"已达最大轮次 {run.max_rounds}"
                    )
                    run.updated_at = _now_iso()
                    self._event(run, "blocked", stage=stage.key, reason=run.error[:300])
                    self._persist()
                    logger.warning("[forge] 运行阻塞 %s: %s", run_id, run.error)
                    return run.to_dict()
        except Exception as exc:  # noqa: BLE001 - 任何异常都要落成可读状态
            with self._lock:
                failed_run = self._runs.get(run_id)
                if failed_run is not None:
                    failed_run.status = "failed"
                    failed_run.error = str(exc)[:500]
                    failed_run.updated_at = _now_iso()
                    self._event(failed_run, "exception", error=failed_run.error)
                    self._persist()
            logger.exception("[forge] 运行异常 %s", run_id)
            raise
        finally:
            with self._lock:
                self._busy.discard(run_id)

    def cancel(self, run_id: str) -> dict[str, Any]:
        with self._lock:
            self._ensure_loaded()
            run = self._require(run_id)
            if run.status in {"completed", "cancelled"}:
                return run.to_dict()
            self._cancel.add(run_id)
            run.status = "cancelled"
            run.updated_at = _now_iso()
            self._event(run, "cancelled")
            self._persist()
            return run.to_dict()

    # ------------------------------------------------------------------
    # 读 / 指标
    # ------------------------------------------------------------------

    def get(self, run_id: str) -> dict[str, Any]:
        with self._lock:
            self._ensure_loaded()
            return self._require(run_id).to_dict()

    def list(self, *, status: str | None = None, limit: int = 30) -> list[dict[str, Any]]:
        with self._lock:
            self._ensure_loaded()
            items = [
                run for run in self._runs.values() if status is None or run.status == status
            ]
            items.sort(key=lambda item: item.created_at, reverse=True)
            count = max(1, min(int(limit), 100))
            return [
                {
                    "run_id": run.run_id,
                    "title": run.title,
                    "template": run.template,
                    "status": run.status,
                    "current_stage": run.current_stage,
                    "round": run.round,
                    "progress": run.progress(),
                    "team_id": run.team_id,
                    "created_at": run.created_at,
                    "updated_at": run.updated_at,
                }
                for run in items[:count]
            ]

    def metrics(self) -> dict[str, Any]:
        """端到端交付率 + 平均轮次 + 阶段失败分布。"""
        with self._lock:
            self._ensure_loaded()
            total = len(self._runs)
            by_status: dict[str, int] = {}
            stage_failures: dict[str, int] = {}
            completed_rounds: list[int] = []
            durations: list[float] = []
            rework_count = 0
            for run in self._runs.values():
                by_status[run.status] = by_status.get(run.status, 0) + 1
                if run.status == "completed":
                    completed_rounds.append(run.round)
                    durations.append(run.total_duration_ms)
                for event in run.events:
                    if event.get("type") == "gate_rejected":
                        key = str(event.get("stage", ""))
                        stage_failures[key] = stage_failures.get(key, 0) + 1
                    elif event.get("type") == "rework":
                        rework_count += 1
            finished = sum(
                by_status.get(status, 0)
                for status in ("completed", "blocked", "failed", "cancelled")
            )
            completed = by_status.get("completed", 0)
            delivery_rate = round(completed / finished, 4) if finished else 0.0
            avg_rounds = (
                round(sum(completed_rounds) / len(completed_rounds), 2)
                if completed_rounds
                else 0.0
            )
            avg_duration = (
                round(sum(durations) / len(durations), 2) if durations else 0.0
            )
            return {
                "total": total,
                "by_status": by_status,
                "finished": finished,
                "completed": completed,
                "delivery_rate": delivery_rate,
                "avg_rounds": avg_rounds,
                "avg_duration_ms": avg_duration,
                "stage_failures": stage_failures,
                "rework_count": rework_count,
                "definition": "交付率 = 完成 / (完成 + 阻塞 + 失败 + 取消)",
            }

    def templates(self) -> dict[str, Any]:
        return {
            name: [spec.to_dict() for spec in specs]
            for name, specs in STAGE_TEMPLATES.items()
        }


_SINGLETON: ForgePipeline | None = None


def set_forge_pipeline(pipeline: ForgePipeline | None) -> None:
    global _SINGLETON
    _SINGLETON = pipeline


def get_forge_pipeline() -> ForgePipeline:
    global _SINGLETON
    if _SINGLETON is None:
        _SINGLETON = ForgePipeline()
    return _SINGLETON
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
