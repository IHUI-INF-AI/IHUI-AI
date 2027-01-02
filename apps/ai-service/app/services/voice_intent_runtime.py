"""意图先行运行时 V0.1:把“听完整句再动手”改成可回滚的先行执行。

覆盖三类可精确反向抵消的可逆动作:
  - 相对鼠标位移(mouse_move absolute=false);
  - 滚轮滚动(mouse_scroll);
  - 当前窗口相对平移/缩放(move_window dx/dy/dw/dh)。

设计要点:
  - 点击、拖拽、打开、关闭、删除、窗口最小化/最大化/贴边/跨屏等不可逆或不可精确
    抵消的动作永远走原链路;
  - 说话过程中用分片转写喂给解析器,够早识别出可逆意图就立即通过既有 desktop_act
    先行执行(临时数量可后补,差额按反向相对量补齐);
  - 最终转写到达时:一致则提交(不再二次执行),不一致或变成普通聊天则按反向动作
    回滚,再把这一轮交回原语音回合链路正常处理;
  - 每次动作都按实际成功位移记账(四个轴 dx/dy/dw/dh),回滚按累计位移反向抵消,
    所有步骤进事件日志可审计。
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
    dx: int = 0
    dy: int = 0
    dw: int = 0
    dh: int = 0
    direction: str = ""
    explicit: bool = False
    notches: int = 0

    @classmethod
    def from_parsed(cls, parsed: dict[str, Any]) -> IntentSpec:
        return cls(
            kind=str(parsed.get("kind") or ""),
            dx=int(parsed.get("dx") or 0),
            dy=int(parsed.get("dy") or 0),
            dw=int(parsed.get("dw") or 0),
            dh=int(parsed.get("dh") or 0),
            direction=str(parsed.get("direction") or ""),
            explicit=bool(parsed.get("explicit")),
            notches=int(parsed.get("notches") or 0),
        )

    def axes(self) -> tuple[str, ...]:
        if self.kind == "window_move":
            return ("dx", "dy", "dw", "dh")
        return ("dx", "dy")

    def values(self) -> dict[str, int]:
        return {"dx": self.dx, "dy": self.dy, "dw": self.dw, "dh": self.dh}

    def action_payload(self, delta: dict[str, int]) -> dict[str, Any]:
        dx = int(delta.get("dx") or 0)
        dy = int(delta.get("dy") or 0)
        if self.kind == "mouse_move":
            if dx == 0 and dy == 0:
                return {}
            return {"action": "mouse_move", "x": dx, "y": dy, "absolute": False}
        if self.kind == "mouse_scroll":
            if dx == 0 and dy == 0:
                return {}
            return {"action": "mouse_scroll", "deltaX": dx, "deltaY": dy}
        if self.kind == "window_move":
            payload: dict[str, Any] = {"action": "move_window"}
            for key in ("dx", "dy", "dw", "dh"):
                value = int(delta.get(key) or 0)
                if value:
                    payload[key] = value
            return payload if len(payload) > 1 else {}
        return {}


class VoiceIntentRuntime:
    """单条语音连接的意图先行运行时(状态机 + 四轴账本 + 回滚)。"""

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
        self.applied: dict[str, int] = {}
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
        self.applied = {}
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
        self, spec: IntentSpec, delta: dict[str, int]
    ) -> tuple[bool, str]:
        payload = spec.action_payload(delta)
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

    @staticmethod
    def _event_motion(delta: dict[str, int]) -> dict[str, int]:
        motion: dict[str, int] = {
            "dx": int(delta.get("dx") or 0),
            "dy": int(delta.get("dy") or 0),
        }
        for key in ("dw", "dh"):
            value = int(delta.get(key) or 0)
            if value:
                motion[key] = value
        return motion

    async def _rollback_locked(self, reason: str) -> bool:
        if self.spec is None or not any(self.applied.values()):
            if self.spec is not None:
                self.applied = {axis: 0 for axis in self.spec.axes()}
            return True
        spec = self.spec
        rollback = {axis: -value for axis, value in self.applied.items() if value}
        ok, error = await self._apply_delta(spec, rollback)
        now = self._clock()
        if ok:
            self.events.append(
                {
                    "phase": "rollback",
                    "kind": spec.kind,
                    **self._event_motion(rollback),
                    "at": now,
                    "reason": reason,
                }
            )
            self.applied = {axis: 0 for axis in self.applied}
            return True
        self.events.append(
            {
                "phase": "rollback_failed",
                "kind": spec.kind,
                **self._event_motion(rollback),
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
                if self.spec is not None and any(self.applied.values()):
                    if not await self._rollback_locked("kind_changed"):
                        self.status = "failed"
                        return False
                self.applied = {axis: 0 for axis in target.axes()}
            else:
                for axis in target.axes():
                    self.applied.setdefault(axis, 0)
            self.spec = target
            target_values = target.values()
            delta = {
                axis: target_values[axis] - self.applied.get(axis, 0)
                for axis in target.axes()
            }
            if not any(delta.values()):
                self.status = "leading"
                return True
            ok, error = await self._apply_delta(target, delta)
            if not ok:
                self.status = "failed"
                self.last_error = error
                return False
            for axis, value in delta.items():
                self.applied[axis] = self.applied.get(axis, 0) + value
            now = self._clock()
            if self.first_effect_at is None:
                self.first_effect_at = now
            self.status = "leading"
            self.events.append(
                {
                    "phase": "speculative",
                    "kind": target.kind,
                    **self._event_motion(delta),
                    "at": now,
                    "totalDx": self.applied.get("dx", 0),
                    "totalDy": self.applied.get("dy", 0),
                    "totalDw": self.applied.get("dw", 0),
                    "totalDh": self.applied.get("dh", 0),
                }
            )
            logger.debug(
                "[voice-intent] 先行执行 %s delta=%s -> 累计(%s)",
                target.kind,
                self._event_motion(delta),
                dict(self.applied),
            )
            return True

    def snapshot(self) -> dict[str, Any]:
        lead_ms: float | None = None
        if self.first_effect_at is not None and self.last_voiced_at is not None:
            lead_ms = round((self.last_voiced_at - self.first_effect_at) * 1000.0, 1)
        return {
            "status": self.status,
            "kind": self.spec.kind if self.spec is not None else None,
            "appliedDx": self.applied.get("dx", 0),
            "appliedDy": self.applied.get("dy", 0),
            "appliedDw": self.applied.get("dw", 0),
            "appliedDh": self.applied.get("dh", 0),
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
            final_parsed = (
                None
                if self.status == "failed"
                else voice_desktop_actions.reversible_desktop_intent(text, allow_partial=False)
            )
            matched = False
            target: IntentSpec | None = None
            if final_parsed is not None:
                target = IntentSpec.from_parsed(final_parsed)
                matched = target.kind == self.spec.kind and target.values() == self.spec.values()
            if matched and target is not None:
                target_values = target.values()
                delta = {
                    axis: target_values[axis] - self.applied.get(axis, 0)
                    for axis in target.axes()
                }
                if any(delta.values()):
                    ok, error = await self._apply_delta(target, delta)
                    if not ok:
                        self.last_error = error
                        rollback_ok = await self._rollback_locked("reconcile_failed")
                        self.status = "rolled_back" if rollback_ok else "rollback_failed"
                        return {"reply": None, "metrics": self.snapshot()}
                    for axis, value in delta.items():
                        self.applied[axis] = self.applied.get(axis, 0) + value
                    self.events.append(
                        {
                            "phase": "reconcile",
                            "kind": target.kind,
                            **self._event_motion(delta),
                            "at": self._clock(),
                            "totalDx": self.applied.get("dx", 0),
                            "totalDy": self.applied.get("dy", 0),
                            "totalDw": self.applied.get("dw", 0),
                            "totalDh": self.applied.get("dh", 0),
                        }
                    )
                self.status = "committed"
                self.events.append(
                    {
                        "phase": "commit",
                        "kind": target.kind,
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
