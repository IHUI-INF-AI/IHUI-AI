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
WindowObserverCallable = Callable[[], Awaitable[Any]]
_WINDOW_PLACE_CODES = {
    "left": 1,
    "right": 2,
    "top": 3,
    "bottom": 4,
    "top-left": 5,
    "top-right": 6,
    "bottom-left": 7,
    "bottom-right": 8,
}


def _extract_window_bounds(payload: Any) -> tuple[int, int, int, int] | None:
    """从 active_window 回执或自定义观察结果里递归找 [x,y,width,height] 物理像素。"""
    if isinstance(payload, dict):
        raw = payload.get("bounds")
        if isinstance(raw, (list, tuple)) and len(raw) == 4:
            try:
                x, y, width, height = (int(round(float(v))) for v in raw)
            except (TypeError, ValueError):
                x = y = width = height = 0
            if width >= 100 and height >= 100 and width <= 10000 and height <= 10000:
                return x, y, width, height
        for value in payload.values():
            found = _extract_window_bounds(value)
            if found is not None:
                return found
        return None
    if isinstance(payload, (list, tuple)) and len(payload) == 4 and not isinstance(payload[0], (dict, list)):
        try:
            x, y, width, height = (int(round(float(v))) for v in payload)
        except (TypeError, ValueError):
            return None
        if width >= 100 and height >= 100 and width <= 10000 and height <= 10000:
            return x, y, width, height
    return None


def _extract_window_maximized(payload: Any) -> bool | None:
    """从 active_window 回执里找窗口是否最大化;找不到返回 None(旧端不支持)。"""
    if isinstance(payload, dict):
        for key in ("maximized", "isMaximized"):
            value = payload.get(key)
            if isinstance(value, bool):
                return value
        state = payload.get("windowState")
        if isinstance(state, str) and state.lower() in ("maximized", "normal", "restored"):
            return state.lower() == "maximized"
        for value in payload.values():
            found = _extract_window_maximized(value)
            if found is not None:
                return found
    elif isinstance(payload, (list, tuple)):
        for item in payload:
            found = _extract_window_maximized(item)
            if found is not None:
                return found
    return None


def _extract_window_topmost(payload: Any) -> bool | None:
    """从 active_window 回执里找窗口是否始终置顶;找不到返回 None(旧端不支持)。"""
    if isinstance(payload, dict):
        for key in ("topmost", "isTopmost", "alwaysOnTop"):
            value = payload.get(key)
            if isinstance(value, bool):
                return value
        for value in payload.values():
            found = _extract_window_topmost(value)
            if found is not None:
                return found
    elif isinstance(payload, (list, tuple)):
        for item in payload:
            found = _extract_window_topmost(item)
            if found is not None:
                return found
    return None


def _extract_cursor_position(payload: Any) -> tuple[int, int] | None:
    """从 active_window 回执里找可选的光标物理坐标(cursorX/cursorY 或 cursor=[x,y])。"""
    if isinstance(payload, dict):
        raw_x = payload.get("cursorX")
        raw_y = payload.get("cursorY")
        if (
            isinstance(raw_x, (int, float))
            and isinstance(raw_y, (int, float))
            and not isinstance(raw_x, bool)
            and not isinstance(raw_y, bool)
        ):
            return int(round(float(raw_x))), int(round(float(raw_y)))
        cursor = payload.get("cursor")
        if (
            isinstance(cursor, (list, tuple))
            and len(cursor) == 2
            and all(isinstance(v, (int, float)) and not isinstance(v, bool) for v in cursor)
        ):
            return int(round(float(cursor[0]))), int(round(float(cursor[1])))
        for value in payload.values():
            found = _extract_cursor_position(value)
            if found is not None:
                return found
    elif isinstance(payload, (list, tuple)):
        for item in payload:
            found = _extract_cursor_position(item)
            if found is not None:
                return found
    return None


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
    maximized: bool = False
    topmost: bool = False
    anchor: str = ""
    center: bool = False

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
            maximized=bool(parsed.get("maximized")),
            topmost=bool(parsed.get("topmost")),
            anchor=str(parsed.get("anchor") or ""),
            center=bool(parsed.get("center")),
        )

    def axes(self) -> tuple[str, ...]:
        if self.kind in ("window_maximize", "window_topmost"):
            return ("state",)
        if self.kind == "window_place":
            return ("place",)
        if self.kind == "window_move":
            return ("dx", "dy", "dw", "dh")
        return ("dx", "dy")

    def values(self) -> dict[str, int]:
        if self.kind == "window_maximize":
            return {"state": 1 if self.maximized else 0}
        if self.kind == "window_topmost":
            return {"state": 1 if self.topmost else 0}
        if self.kind == "window_place":
            return {"place": 9 if self.center else _WINDOW_PLACE_CODES.get(self.anchor, 0)}
        return {"dx": self.dx, "dy": self.dy, "dw": self.dw, "dh": self.dh}

    def action_payload(self, delta: dict[str, int]) -> dict[str, Any]:
        if self.kind == "window_maximize":
            state = int(delta.get("state") or 0)
            if state > 0:
                return {"action": "maximize_window"}
            if state < 0:
                return {"action": "restore_window"}
            return {}
        if self.kind == "window_topmost":
            state = int(delta.get("state") or 0)
            if state > 0:
                return {"action": "topmost_window", "enabled": True}
            if state < 0:
                return {"action": "topmost_window", "enabled": False}
            return {}
        if self.kind == "window_place":
            if not int(delta.get("place") or 0):
                return {}
            if self.center:
                return {"action": "move_window", "center": True}
            if self.anchor:
                return {"action": "move_window", "anchor": self.anchor}
            return {}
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
        observe_window: WindowObserverCallable | None = None,
        clock: Callable[[], float] = time.monotonic,
    ) -> None:
        self.user_id = user_id
        self._act = act
        self._observe_window = observe_window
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
        self.verified_final_text: str | None = None
        self._origin_probed = False
        self._window_origin_bounds: tuple[int, int, int, int] | None = None
        self._window_origin_maximized: bool | None = None
        self._window_origin_topmost: bool | None = None
        self._cursor_origin: tuple[int, int] | None = None
        self._cursor_unsupported = False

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
        self.verified_final_text = None
        self._origin_probed = False
        self._window_origin_bounds = None
        self._window_origin_maximized = None
        self._window_origin_topmost = None
        self._cursor_origin = None
        return self.generation

    def note_voiced(self, at: float | None = None) -> None:
        self.last_voiced_at = at if at is not None else self._clock()

    def clear_verified_final_text(self) -> None:
        """用户停顿后又继续说话:之前听到的“完整句”已过期,不能拿旧句直接提交。"""
        self.verified_final_text = None

    def seal_for_commit(self) -> None:
        """提交已触发:不再接受新的分片意图,等最终转写统一结算。"""
        self.sealed = True

    @property
    def has_active_spec(self) -> bool:
        return self.spec is not None and self.status == "leading"

    @property
    def has_verified_final_text(self) -> bool:
        """说话过程中已经听到一条完整且与当前先行目标一致的可逆口令。"""
        return self.has_active_spec and bool(self.verified_final_text)

    @property
    def is_settled(self) -> bool:
        return self.status in ("idle", "committed", "rolled_back", "rollback_failed")

    def matches_final_text(self, text: str) -> bool:
        """快速判断最终转写是否与本轮先行目标完全一致(供提前提交判据使用)。"""
        if not self.has_active_spec or self.spec is None:
            return False
        parsed = voice_desktop_actions.reversible_desktop_intent(text, allow_partial=False)
        if not parsed:
            return False
        target = IntentSpec.from_parsed(parsed)
        return target.kind == self.spec.kind and target.values() == self.spec.values()

    async def _invoke_desktop(self, payload: dict[str, Any]) -> tuple[bool, str]:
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

    async def _apply_delta(
        self, spec: IntentSpec, delta: dict[str, int]
    ) -> tuple[bool, str]:
        payload = spec.action_payload(delta)
        if not payload:
            return True, ""
        return await self._invoke_desktop(payload)

    async def _capture_desktop_origin(self, *, need_cursor: bool = False) -> None:
        """先行前观察一次桌面原始状态:窗口绝对边界/最大化标记与可选光标坐标。

        观察失败不影响先行;没有原始边界时光标/窗口回滚仍按反向相对量兜底。
        旧版桌面端不返回 cursorX/cursorY 时,本连接后续纯鼠标口令不再白跑观察。
        """
        if self._origin_probed:
            return
        if need_cursor and self._cursor_unsupported and self._window_origin_bounds is None:
            return
        raw: Any = None
        if self._observe_window is not None:
            try:
                raw = await self._observe_window()
            except asyncio.CancelledError:
                raise
            except Exception:  # noqa: BLE001 - 观察失败走相对回滚兜底
                raw = None
            if isinstance(raw, (list, tuple)) and len(raw) == 4:
                raw = {"bounds": raw}
        elif self._act is None:
            try:
                raw = await self._call_desktop_act({"action": "active_window"})
            except asyncio.CancelledError:
                raise
            except Exception:  # noqa: BLE001 - 观察失败走相对回滚兜底
                raw = {}
        else:
            return
        self._origin_probed = True
        if not isinstance(raw, dict):
            if self._act is None and self._observe_window is None:
                self._cursor_unsupported = True
            return
        bounds = _extract_window_bounds(raw)
        if bounds is not None:
            self._window_origin_bounds = bounds
        self._window_origin_maximized = _extract_window_maximized(raw)
        self._window_origin_topmost = _extract_window_topmost(raw)
        cursor = _extract_cursor_position(raw)
        if cursor is not None:
            self._cursor_origin = cursor
            self._cursor_unsupported = False
        elif self._act is None and self._observe_window is None:
            self._cursor_unsupported = True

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
        if "state" in delta:
            motion["state"] = int(delta.get("state") or 0)
        if "place" in delta:
            motion["place"] = int(delta.get("place") or 0)
        return motion

    async def _rollback_locked(self, reason: str) -> bool:
        if self.spec is None:
            return True
        spec = self.spec
        now = self._clock()
        if spec.kind in ("window_maximize", "window_topmost"):
            if spec.kind == "window_maximize":
                supported = (
                    self._window_origin_maximized is not None
                    and self._window_origin_bounds is not None
                )
                origin_state = 1 if self._window_origin_maximized else 0
                on_payload: dict[str, Any] = {"action": "maximize_window"}
                off_payload: dict[str, Any] = {"action": "restore_window"}
            else:
                supported = (
                    self._window_origin_topmost is not None
                    and self._window_origin_bounds is not None
                )
                origin_state = 1 if self._window_origin_topmost else 0
                on_payload = {"action": "topmost_window", "enabled": True}
                off_payload = {"action": "topmost_window", "enabled": False}
            if not supported:
                self.applied = {axis: 0 for axis in spec.axes()}
                return True
            current_state = 1 if self.applied.get("state") else 0
            if current_state == origin_state:
                self.applied = {axis: 0 for axis in spec.axes()}
                return True
            payload = on_payload if origin_state > current_state else off_payload
            ok = False
            error = ""
            for attempt in range(2):
                ok, error = await self._invoke_desktop(payload)
                if ok:
                    break
                if attempt == 0:
                    await asyncio.sleep(0)
            if ok:
                self.events.append(
                    {
                        "phase": "rollback",
                        "kind": spec.kind,
                        "dx": 0,
                        "dy": 0,
                        "state": origin_state,
                        "at": self._clock(),
                        "reason": reason,
                    }
                )
                self.applied = {axis: 0 for axis in spec.axes()}
                return True
            self.events.append(
                {
                    "phase": "rollback_failed",
                    "kind": spec.kind,
                    "dx": 0,
                    "dy": 0,
                    "state": origin_state,
                    "at": self._clock(),
                    "reason": reason,
                    "error": error,
                }
            )
            self.last_error = error
            logger.warning("[voice-intent] 回滚失败(%s): %s", reason, error)
            return False
        if not any(self.applied.values()):
            self.applied = {axis: 0 for axis in spec.axes()}
            return True
        rollback = {axis: -value for axis, value in self.applied.items() if value}
        now = self._clock()
        if spec.kind == "mouse_move" and self._cursor_origin is not None:
            x0, y0 = self._cursor_origin
            ok_abs, err_abs = await self._invoke_desktop(
                {"action": "mouse_move", "x": x0, "y": y0, "absolute": True}
            )
            if ok_abs:
                self.events.append(
                    {
                        "phase": "rollback",
                        "kind": spec.kind,
                        "dx": 0,
                        "dy": 0,
                        "absolute": {"x": x0, "y": y0},
                        "at": now,
                        "reason": reason,
                    }
                )
                self.applied = {axis: 0 for axis in self.applied}
                self._cursor_origin = None
                return True
            logger.debug("[voice-intent] 绝对鼠标位置还原失败,回落相对反向: %s", err_abs)
        if spec.kind in ("window_move", "window_place") and self._window_origin_bounds is not None:
            x0, y0, w0, h0 = self._window_origin_bounds
            abs_payload = {"action": "move_window", "x": x0, "y": y0, "width": w0, "height": h0}
            ok_abs = False
            err_abs = ""
            attempts = 2 if spec.kind == "window_place" else 1
            for attempt in range(attempts):
                ok_abs, err_abs = await self._invoke_desktop(abs_payload)
                if ok_abs:
                    break
                if attempt + 1 < attempts:
                    await asyncio.sleep(0)
            if ok_abs:
                self.events.append(
                    {
                        "phase": "rollback",
                        "kind": spec.kind,
                        "dx": 0,
                        "dy": 0,
                        "absolute": {"x": x0, "y": y0, "width": w0, "height": h0},
                        "at": self._clock(),
                        "reason": reason,
                    }
                )
                self.applied = {axis: 0 for axis in self.applied}
                self._window_origin_bounds = None
                return True
            if spec.kind == "window_place":
                # 贴边/居中动作本身不能通过相对反向抵消;绝对还原失败直接记失败
                self.events.append(
                    {
                        "phase": "rollback_failed",
                        "kind": spec.kind,
                        "dx": 0,
                        "dy": 0,
                        "absolute": {"x": x0, "y": y0, "width": w0, "height": h0},
                        "at": self._clock(),
                        "reason": reason,
                        "error": err_abs,
                    }
                )
                self.last_error = err_abs
                logger.warning("[voice-intent] 窗口位置回滚失败(%s): %s", reason, err_abs)
                return False
            logger.debug("[voice-intent] 绝对窗口还原失败,回落相对反向: %s", err_abs)
        if spec.kind == "window_place":
            error = "window_origin_bounds_missing"
            self.events.append(
                {
                    "phase": "rollback_failed",
                    "kind": spec.kind,
                    "dx": 0,
                    "dy": 0,
                    "at": self._clock(),
                    "reason": reason,
                    "error": error,
                }
            )
            self.last_error = error
            logger.warning("[voice-intent] 窗口位置回滚缺少原始边界(%s)", reason)
            return False
        ok = False
        error = ""
        # 回滚是安全收尾:瞬时失败/桥接抖动最多立即重试一次,仍失败才落 rollback_failed
        for attempt in range(2):
            ok, error = await self._apply_delta(spec, rollback)
            if ok:
                break
            if attempt == 0:
                await asyncio.sleep(0)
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
            if spec.kind == "window_move":
                self._window_origin_bounds = None
            elif spec.kind == "mouse_move":
                self._cursor_origin = None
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
            baseline_state: int | None = None
            if target.kind in ("window_maximize", "window_topmost", "window_place", "window_move"):
                await self._capture_desktop_origin()
                if target.kind == "window_maximize":
                    if self._window_origin_bounds is None or self._window_origin_maximized is None:
                        # 旧桌面端没有最大化状态、或窗口最小化/无有效边界时不做先行
                        return False
                    baseline_state = 1 if self._window_origin_maximized else 0
                elif target.kind == "window_topmost":
                    if self._window_origin_bounds is None or self._window_origin_topmost is None:
                        # 旧桌面端没有置顶状态、或窗口最小化/无有效边界时不做先行
                        return False
                    baseline_state = 1 if self._window_origin_topmost else 0
                elif target.kind == "window_place":
                    # 贴边/贴角/居中会改变窗口位置;必须是明确非最大化且拿到原始边界,
                    # 回滚才能用绝对 move_window 精确还原。
                    if self._window_origin_bounds is None or self._window_origin_maximized is not False:
                        return False
                elif self._window_origin_maximized:
                    # 最大化窗口的先行动作会先被还原成普通窗口再移动,绝对回滚无法恢复
                    # 最大化状态;这种窗口不发投机动作,交回最终一致后的原链路处理。
                    return False
            previous_values = (
                self.spec.values()
                if self.spec is not None and self.spec.kind == target.kind
                else None
            )
            if previous_values is not None and previous_values != target.values():
                # 目标被修正(如 80→50):旧的完整句候选不再对应当前目标,作废重等
                self.verified_final_text = None
            if self.spec is None or self.spec.kind != target.kind:
                self.verified_final_text = None
                if self.spec is not None and any(self.applied.values()):
                    if not await self._rollback_locked("kind_changed"):
                        self.status = "failed"
                        return False
                self.applied = {axis: 0 for axis in target.axes()}
                if target.kind in ("window_maximize", "window_topmost") and baseline_state is not None:
                    self.applied["state"] = baseline_state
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
                if not parsed.get("provisional"):
                    self.verified_final_text = str(text).strip()
                return True
            if target.kind == "mouse_move":
                await self._capture_desktop_origin(need_cursor=True)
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
            if not parsed.get("provisional"):
                self.verified_final_text = str(text).strip()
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
            "verifiedFinal": bool(self.verified_final_text)
            and self.status in ("leading", "committed"),
            "eventCount": len(self.events),
            "events": list(self.events),
        }

    async def resolve_final(self, text: str) -> dict[str, Any] | None:
        """拿最终转写结算:一致提交并复用回执,否则反向回滚后交回原链路。"""
        async with self._lock:
            if self.status in ("rolled_back", "rollback_failed"):
                # 已被 abort/断线收尾回滚过的轮次不再在这里重新执行,交回原链路
                return None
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
