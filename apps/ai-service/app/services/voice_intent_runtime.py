"""意图先行运行时 V0:把“听完整句再动手”改成可回滚的先行执行。

设计要点:
  - 只接可逆动作(相对鼠标位移、滚轮滚动),点击/打开/删除等不可逆动作永远走原链路;
  - 说话过程中用分片转写喂给解析器,够早识别出可逆意图就立即通过既有 desktop_act
    先行执行(临时数量可后补,差额按反向相对动作补齐);
  - 最终转写到达时:一致则提交(不再二次执行),不一致或变成普通聊天则按反向动作回滚,
    再把这一轮交回原语音回合链路正常处理;
  - 每次动作都按实际成功位移记账,回滚按累计位移反向抵消,所有步骤进事件日志可审计。
"""

from __future__ import annotations

import asyncio
import logging
import time
from dataclasses import dataclass
from typing import Any, Awaitable, Callable

from . import voice_desktop_actions

logger = logging.getLogger(__name__)

DesktopActCallable = Callable[[dict[str, Any]], Awaitable[dict[str, Any]]]


@dataclass(frozen=True)
class IntentSpec:
    """一条可逆桌面意图的规范化参数(只描述可反向抵消的相对动作)。"""

    kind: str
    dx: int
    dy: int
    direction: str = ""
    explicit: bool = False
    notches: int = 0

    @classmethod
    def from_parsed(cls, parsed: dict[str, Any]) -> IntentSpec:
        return cls(
            kind=str(parsed.get("kind") or ""),
            dx=int(parsed.get("dx") or 0),
            dy=int(parsed.get("dy") or 0),
            direction=str(parsed.get("direction") or ""),
            explicit=bool(parsed.get("explicit")),
            notches=int(parsed.get("notches") or 0),
        )

    def action_payload(self, dx: int, dy: int) -> dict[str, Any]:
        if dx == 0 and dy == 0:
            return {}
        if self.kind == "mouse_move":
            return {"action": "mouse_move", "x": int(dx), "y": int(dy), "absolute": False}
        if self.kind == "mouse_scroll":
            return {"action": "mouse_scroll", "deltaX": int(dx), "deltaY": int(dy)}
        return {}


class VoiceIntentRuntime:
    """单条语音连接的意图先行运行时(状态机 + 累计位移账本 + 回滚)。"""

    def __init__(
        self,
        user_id: str,
        *,
        act: DesktopActCallable | None = None,
        clock: Callable[[], float] = time.monotonic,
    ) -> None:
        self.user_id = user_id
        self._act = act
        self._clock = clock
        self._lock = asyncio.Lock()
        self.generation = 0
        self.status = "idle"
        self.spec: IntentSpec | None = None
        self.applied_dx = 0
        self.applied_dy = 0
        self.first_effect_at: float | None = None
        self.last_voiced_at: float | None = None
        self.sealed = False
        self.last_error: str | None = None
        self.events: list[dict[str, Any]] = []

    async def _call_desktop_act(self, payload: dict[str, Any]) -> dict[str, Any]:
        if self._act is not None:
            result = await self._act(payload)
            return result if isinstance(result, dict) else {}
        from . import mcp_server
        from .agent_security_prefs import security_principal_scope

        with security_principal_scope(self.user_id):
            result = await mcp_server._tool_desktop_act(payload)
        return result if isinstance(result, dict) else {}

    def begin_utterance(self) -> int:
        """新一轮发言开始:清空上一轮账本并推进代号,旧分片结果按代号自动作废。"""
        self.generation += 1
        self.status = "idle"
        self.spec = None
        self.applied_dx = 0
        self.applied_dy = 0
        self.first_effect_at = None
        self.last_voiced_at = None
        self.sealed = False
        self.last_error = None
        self.events = []
        return self.generation

    def note_voiced(self, at: float | None = None) -> None:
        self.last_voiced_at = at if at is not None else self._clock()

    def seal_for_commit(self) -> None:
        """提交已触发:不再接受新的分片意图,等最终转写统一结算。"""
        self.sealed = True

    @property
    def has_active_spec(self) -> bool:
        return self.spec is not None and self.status == "leading"

    @property
    def is_settled(self) -> bool:
        return self.status in ("idle", "committed", "rolled_back", "rollback_failed")

    async def _apply_delta(
        self, spec: IntentSpec, dx: int, dy: int
    ) -> tuple[bool, str]:
        payload = spec.action_payload(dx, dy)
        if not payload:
            return True, ""
        try:
            result = await self._call_desktop_act(payload)
        except asyncio.CancelledError:
            raise
        except Exception as exc:  # noqa: BLE001 - 投机失败要落账并交回正常链路
            logger.warning("[voice-intent] 先行动作异常: %s", exc)
            return False, f"{type(exc).__name__}: {exc}"
        if result.get("ok"):
            return True, ""
        error = str(result.get("errorCode") or result.get("error") or "desktop_action_failed")
        return False, error

    async def _rollback_locked(self, reason: str) -> bool:
        if self.spec is None or (self.applied_dx == 0 and self.applied_dy == 0):
            return True
        spec = self.spec
        rollback_dx, rollback_dy = -self.applied_dx, -self.applied_dy
        ok, error = await self._apply_delta(spec, rollback_dx, rollback_dy)
        now = self._clock()
        if ok:
            self.events.append(
                {
                    "phase": "rollback",
                    "kind": spec.kind,
                    "dx": rollback_dx,
                    "dy": rollback_dy,
                    "at": now,
                    "reason": reason,
                }
            )
            self.applied_dx = 0
            self.applied_dy = 0
            return True
        self.events.append(
            {
                "phase": "rollback_failed",
                "kind": spec.kind,
                "dx": rollback_dx,
                "dy": rollback_dy,
                "at": now,
                "reason": reason,
                "error": error,
            }
        )
        self.last_error = error
        logger.warning("[voice-intent] 回滚失败(%s): %s", reason, error)
        return False

    async def update_partial(self, text: str, *, generation: int | None = None) -> bool:
        """吃进一片说话中的转写:识别出可逆意图就先执行到位(可多次差额补齐)。"""
        async with self._lock:
            if generation is not None and generation != self.generation:
                return False
            if self.sealed or self.status not in ("idle", "leading"):
                return False
            parsed = voice_desktop_actions.reversible_desktop_intent(text, allow_partial=True)
            if not parsed:
                return False
            target = IntentSpec.from_parsed(parsed)
            if not target.kind:
                return False
            if self.spec is None or self.spec.kind != target.kind:
                if self.spec is not None and (self.applied_dx or self.applied_dy):
                    if not await self._rollback_locked("kind_changed"):
                        self.status = "failed"
                        return False
                self.applied_dx = 0
                self.applied_dy = 0
            self.spec = target
            delta_dx = target.dx - self.applied_dx
            delta_dy = target.dy - self.applied_dy
            if delta_dx == 0 and delta_dy == 0:
                self.status = "leading"
                return True
            ok, error = await self._apply_delta(target, delta_dx, delta_dy)
            if not ok:
                self.status = "failed"
                self.last_error = error
                return False
            self.applied_dx += delta_dx
            self.applied_dy += delta_dy
            now = self._clock()
            if self.first_effect_at is None:
                self.first_effect_at = now
            self.status = "leading"
            self.events.append(
                {
                    "phase": "speculative",
                    "kind": target.kind,
                    "dx": delta_dx,
                    "dy": delta_dy,
                    "at": now,
                    "totalDx": self.applied_dx,
                    "totalDy": self.applied_dy,
                }
            )
            logger.debug(
                "[voice-intent] 先行执行 %s dx=%s dy=%s -> 累计(%s,%s)",
                target.kind,
                delta_dx,
                delta_dy,
                self.applied_dx,
                self.applied_dy,
            )
            return True

    def snapshot(self) -> dict[str, Any]:
        lead_ms: float | None = None
        if self.first_effect_at is not None and self.last_voiced_at is not None:
            lead_ms = round((self.last_voiced_at - self.first_effect_at) * 1000.0, 1)
        return {
            "status": self.status,
            "kind": self.spec.kind if self.spec is not None else None,
            "appliedDx": self.applied_dx,
            "appliedDy": self.applied_dy,
            "firstEffectAt": self.first_effect_at,
            "lastVoicedAt": self.last_voiced_at,
            "leadMs": lead_ms,
            "eventCount": len(self.events),
            "events": list(self.events),
        }

    async def resolve_final(self, text: str) -> dict[str, Any] | None:
        """拿最终转写结算:一致提交并复用回执,否则反向回滚后交回原链路。"""
        async with self._lock:
            if self.spec is None:
                if self.status in ("failed", "rollback_failed"):
                    self.status = "idle"
                return None
            settled_snapshot = None
            final_parsed = (
                None
                if self.status == "failed"
                else voice_desktop_actions.reversible_desktop_intent(text, allow_partial=False)
            )
            matched = False
            if final_parsed is not None:
                target = IntentSpec.from_parsed(final_parsed)
                matched = (
                    target.kind == self.spec.kind
                    and target.dx == self.spec.dx
                    and target.dy == self.spec.dy
                )
            if matched and final_parsed is not None:
                delta_dx = self.spec.dx - self.applied_dx
                delta_dy = self.spec.dy - self.applied_dy
                if delta_dx or delta_dy:
                    ok, error = await self._apply_delta(self.spec, delta_dx, delta_dy)
                    if not ok:
                        self.last_error = error
                        rollback_ok = await self._rollback_locked("reconcile_failed")
                        self.status = "rolled_back" if rollback_ok else "rollback_failed"
                        return {"reply": None, "metrics": self.snapshot()}
                    self.applied_dx += delta_dx
                    self.applied_dy += delta_dy
                    self.events.append(
                        {
                            "phase": "reconcile",
                            "kind": self.spec.kind,
                            "dx": delta_dx,
                            "dy": delta_dy,
                            "at": self._clock(),
                            "totalDx": self.applied_dx,
                            "totalDy": self.applied_dy,
                        }
                    )
                self.status = "committed"
                self.events.append(
                    {
                        "phase": "commit",
                        "kind": self.spec.kind,
                        "dx": 0,
                        "dy": 0,
                        "at": self._clock(),
                    }
                )
                return {"reply": str(final_parsed.get("reply") or ""), "metrics": self.snapshot()}
            ok = await self._rollback_locked(
                "final_mismatch" if final_parsed is not None else "final_not_reversible"
            )
            self.status = "rolled_back" if ok else "rollback_failed"
            self.events.append(
                {
                    "phase": "discard",
                    "kind": self.spec.kind if self.spec else "",
                    "dx": 0,
                    "dy": 0,
                    "at": self._clock(),
                    "reason": "final_mismatch" if final_parsed is not None else "final_not_reversible",
                }
            )
            return {"reply": None, "metrics": self.snapshot()}

    async def abort(self, reason: str = "aborted") -> bool:
        """取消/断线/切文字时收尾:未提交的先行动作全部回滚,已提交的不再反悔。"""
        async with self._lock:
            if self.status == "committed":
                return False
            if self.spec is None:
                self.status = "idle"
                return False
            ok = await self._rollback_locked(reason)
            self.status = "rolled_back" if ok else "rollback_failed"
            return ok
