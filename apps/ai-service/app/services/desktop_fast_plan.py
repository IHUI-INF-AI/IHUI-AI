# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
"""桌面操作独立快判模型 + 流式规划(2026-12-24 立)。

只复用总管已有的快档腿(`MASTER_FAST_MODEL` / `resolve_master_model("fast")`)与
`llm_gateway.astream`,不新建第二套模型通道。模型逐行输出 JSON 动作,本模块边收边解析、
每凑齐一行就交给调用方过现有安全门;拿不准是桌面操作、或出现危险/非法动作时直接停,
绝不把自然语言当动作执行。
"""

from __future__ import annotations

import json
import logging
from collections.abc import AsyncIterator, Callable
from typing import Any

from app.services.master_model_tier import current_tier_models, resolve_master_model

logger = logging.getLogger(__name__)

MAX_GOAL_CHARS = 500
MAX_OBSERVATION_CHARS = 1500
MAX_PLAN_STEPS = 8
# 停止/恢复会话属于人在现场的会话控制,不允许快判模型顺手代劳。
_BLOCKED_PLAN_ACTIONS = frozenset({"session_resume", "session_stop"})

FAST_PLAN_SYSTEM_PROMPT = """你是 IHUI 桌面操作的快判与流式规划模型。只输出 JSON 行,不要解释、Markdown 或代码围栏。
先判断用户这句话是不是明确、可用最多 8 步桌面键鼠/窗口操作完成的任务。
不是(闲聊、问答、写文案、网页内容、需要先看清屏幕后复杂判断)就只输出一行: {"desktop":false,"reason":"简短原因"}
是就直接输出动作行,每行一个对象,例如:
{"action":"launch_app","name":"记事本"}
{"action":"keyboard_type","text":"你好"}
可用动作: launch_app{name}; activate_window{window}; click_index{index,double}; click_label{label}; hover_label{label}; hover_index{index}; mouse_click{x,y,button,count}; mouse_drag{x,y,toX,toY,button,durationMs}; drag_label{fromLabel,toLabel,toX,toY,button,durationMs}; mouse_move{x,y,absolute}(absolute=false 时 x/y 是相对当前位置的像素位移,正右正下、负左负上); keyboard_type{text}; mouse_scroll{deltaX,deltaY}; keyboard_press{key}; keyboard_hotkey{keys}; active_window{}; minimize_window{}; maximize_window{}; restore_window{}; topmost_window{enabled}; move_window{x,y,dx,dy,dw,dh,center,monitor,displayIndex,anchor,width,height}(anchor 可选 left/right/top/bottom/top-left/top-right/bottom-left/bottom-right,center=true 在当前屏居中); close_window{}; show_desktop{}; clipboard_get{}; clipboard_set{content}; overlay_annotate{kind,x,y,width,height,toX,toY,points,label,persist?}; overlay_clear{}; screenshot_screen{displayIndex?}(不填跟随前台窗口所在屏幕,找不到看主屏).
规则: 不要编造屏幕坐标或控件序号,拿不准坐标/序号就用 launch_app/activate_window/click_label 等确定动作或输出 desktop:false; 不输出删除、清空、付款、转账、密码、验证码、发送、提交、关机等危险动作,这些交回主模型与本机确认; 最多 8 步。"""

# 增量调度复用同一套动作白名单/安全规则,只把“一次列完整计划”改成“每步按最新观察只给下一步”。
INCREMENTAL_PLAN_SYSTEM_PROMPT = (
    FAST_PLAN_SYSTEM_PROMPT.replace("快判与流式规划模型", "快判与增量调度模型")
    .replace(
        "是就直接输出动作行,每行一个对象,例如:",
        "是就只输出下一步的一个动作 JSON 对象,不要一次列出完整计划,例如:",
    )
    + "\n增量模式: 每次只规划下一步;已执行步骤和最新观察摘要会附在用户消息里,必须按最新画面决定下一步,不要重复已经成功的动作;"
    "如果最新画面显示目标已经完成,只输出一行: {\"done\":true}; 如果这不是桌面操作,按上面的约定输出 {\"desktop\":false,\"reason\":\"简短原因\"}。"
)


class DesktopPlanError(Exception):
    """模型流无法解析成安全动作计划;调用方应停止并如实回报。"""

    def __init__(self, code: str, message: str) -> None:
        super().__init__(message)
        self.code = code
        self.message = message


class NotDesktopGoal(DesktopPlanError):
    def __init__(self, reason: str) -> None:
        super().__init__("NOT_DESKTOP_GOAL", reason or "快判模型认为这不是一句可直接执行的桌面操作")


class DesktopGoalDone(Exception):
    """增量调度中模型确认目标已经完成;只允许增量模式解析。"""

    def __init__(self, reason: str = "") -> None:
        super().__init__(reason)
        self.reason = reason


StreamFn = Callable[[list[dict[str, Any]], str], AsyncIterator[dict[str, Any]]]


def fast_plan_model() -> str:
    """独立快判模型 = 现有总管快档腿,不另起模型配置。

    在总管/子智能体上下文里执行时沿用用户为快档单独指定的模型；
    没有上下文时回落到部署默认快档腿。
    """
    return resolve_master_model("fast", tier_models=current_tier_models())


def build_fast_plan_messages(
    goal: str,
    observation: str = "",
    *,
    incremental: bool = False,
    history: list[dict[str, Any]] | None = None,
) -> list[dict[str, Any]]:
    user = f"用户目标: {goal.strip()}"
    if incremental:
        if observation.strip():
            user += f"\n最新观察摘要: {observation.strip()[:MAX_OBSERVATION_CHARS]}"
        lines: list[str] = []
        for fallback_index, item in enumerate((history or [])[-MAX_PLAN_STEPS:], 1):
            if not isinstance(item, dict):
                continue
            action = str(item.get("action") or "").strip()[:60]
            if not action:
                continue
            ok = "成功" if item.get("ok") else "失败"
            lines.append(f"{item.get('index') or fallback_index}. {action} {ok}")
        if lines:
            user += "\n已执行步骤:\n" + "\n".join(lines)[-MAX_OBSERVATION_CHARS:]
        user += '\n请只输出下一步动作 JSON,或 {"done":true}。'
        return [
            {"role": "system", "content": INCREMENTAL_PLAN_SYSTEM_PROMPT},
            {"role": "user", "content": user},
        ]
    if observation.strip():
        user += f"\n当前观察摘要: {observation.strip()[:MAX_OBSERVATION_CHARS]}"
    return [
        {"role": "system", "content": FAST_PLAN_SYSTEM_PROMPT},
        {"role": "user", "content": user},
    ]


async def _default_stream(messages: list[dict[str, Any]], model: str) -> AsyncIterator[dict[str, Any]]:
    from app.core.llm_gateway import llm_gateway

    async for event in llm_gateway.astream(
        messages,
        model=model,
        temperature=0,
        max_tokens=700,
    ):
        yield event


def _allowed_actions() -> frozenset[str]:
    # 懒加载单一动作清单来源,避免本模块与 mcp_server 循环导入。
    from app.services.mcp_server import _DESKTOP_ACT_ALLOWED_ACTIONS

    return frozenset(_DESKTOP_ACT_ALLOWED_ACTIONS)


def _parse_plan_line(line: str, step_index: int, *, allow_done: bool = False) -> dict[str, Any] | None:
    text = line.strip()
    if not text or text.startswith("```"):
        return None
    try:
        obj = json.loads(text)
    except json.JSONDecodeError as exc:
        raise DesktopPlanError("PLAN_FORMAT_INVALID", f"快判模型第 {step_index} 行不是合法 JSON 动作: {text[:120]}") from exc
    if not isinstance(obj, dict):
        raise DesktopPlanError("PLAN_FORMAT_INVALID", f"快判模型第 {step_index} 行必须是 JSON 对象")
    if obj.get("done") is True:
        if not allow_done or "action" in obj:
            raise DesktopPlanError("PLAN_FORMAT_INVALID", f"快判模型第 {step_index} 行不能用 done 代替动作")
        raise DesktopGoalDone(str(obj.get("reason") or "").strip()[:160])
    if obj.get("desktop") is False:
        reason = str(obj.get("reason") or "").strip()[:160]
        raise NotDesktopGoal(reason)
    if "action" not in obj:
        if obj.get("desktop") is True:
            return None
        raise DesktopPlanError("PLAN_FORMAT_INVALID", f"快判模型第 {step_index} 行缺少 action")
    action = str(obj.get("action") or "").strip()
    if action in _BLOCKED_PLAN_ACTIONS:
        raise DesktopPlanError("PLAN_ACTION_BLOCKED", f"快判模型不能自行执行会话控制动作: {action}")
    if action not in _allowed_actions():
        raise DesktopPlanError("PLAN_ACTION_UNSUPPORTED", f"快判模型输出了不支持的桌面动作: {action or '(空)'}")
    if "steps" in obj:
        raise DesktopPlanError("PLAN_FORMAT_INVALID", "快判模型单行动作不支持嵌套 steps")
    return obj


async def stream_desktop_plan(
    goal: str,
    *,
    observation: str = "",
    model: str | None = None,
    stream_fn: StreamFn | None = None,
    incremental: bool = False,
    history: list[dict[str, Any]] | None = None,
    single_step: bool = False,
) -> AsyncIterator[dict[str, Any]]:
    """让快判模型流式输出动作,凑齐一行就产出一条事件。

    事件:
      {"type": "start", "model": model}
      {"type": "step", "index": n, "step": {...}}
      {"type": "done", "reason": ...}(仅增量模式,模型确认目标已完成)
    """
    clean_goal = (goal or "").strip()
    if not clean_goal:
        raise DesktopPlanError("PARAM_INVALID", "goal 不能为空")
    if len(clean_goal) > MAX_GOAL_CHARS:
        raise DesktopPlanError("PARAM_INVALID", f"goal 最多 {MAX_GOAL_CHARS} 字")
    used_model = (model or "").strip() or fast_plan_model()
    messages = build_fast_plan_messages(
        clean_goal,
        observation or "",
        incremental=incremental,
        history=history if incremental else None,
    )
    stream = (stream_fn or _default_stream)(messages, used_model)
    yield {"type": "start", "model": used_model}
    buffer = ""
    step_count = 0
    try:
        async for event in stream:
            kind = str(event.get("type") or "")
            if kind == "error":
                raise DesktopPlanError("PLAN_MODEL_ERROR", str(event.get("message") or "快判模型调用失败")[:200])
            if kind != "chunk":
                continue
            buffer += str(event.get("content") or "")
            while "\n" in buffer:
                line, buffer = buffer.split("\n", 1)
                if not line.strip() or line.strip().startswith("```"):
                    continue
                try:
                    step = _parse_plan_line(line, step_count + 1, allow_done=incremental)
                except DesktopGoalDone as done:
                    yield {"type": "done", "reason": done.reason}
                    return
                if step is None:
                    continue
                step_count += 1
                if step_count > MAX_PLAN_STEPS:
                    raise DesktopPlanError("PLAN_TOO_MANY_STEPS", f"快判模型超过最多 {MAX_PLAN_STEPS} 步")
                yield {"type": "step", "index": step_count, "step": step}
                if single_step:
                    return
        if buffer.strip() and not buffer.strip().startswith("```"):
            try:
                step = _parse_plan_line(buffer, step_count + 1, allow_done=incremental)
            except DesktopGoalDone as done:
                yield {"type": "done", "reason": done.reason}
                return
            if step is not None:
                step_count += 1
                if step_count > MAX_PLAN_STEPS:
                    raise DesktopPlanError("PLAN_TOO_MANY_STEPS", f"快判模型超过最多 {MAX_PLAN_STEPS} 步")
                yield {"type": "step", "index": step_count, "step": step}
        if step_count == 0:
            raise DesktopPlanError("PLAN_EMPTY", "快判模型没有给出任何桌面动作")
    finally:
        closer = getattr(stream, "aclose", None)
        if callable(closer):
            try:
                await closer()
            except Exception:
                pass


async def next_desktop_step(
    goal: str,
    *,
    observation: str = "",
    history: list[dict[str, Any]] | None = None,
    model: str | None = None,
    stream_fn: StreamFn | None = None,
) -> dict[str, Any] | None:
    """增量调度:按最新观察只决定下一步动作;模型确认目标已完成时返回 None。"""
    plan = stream_desktop_plan(
        goal,
        observation=observation,
        model=model,
        stream_fn=stream_fn,
        incremental=True,
        history=history,
        single_step=True,
    )
    try:
        async for event in plan:
            if event.get("type") == "done":
                return None
            if event.get("type") == "step":
                step = event.get("step")
                return step if isinstance(step, dict) else None
        return None
    finally:
        await plan.aclose()


# ===== 第八十批:后台看屏守候调度(只读条件判断 + 有界安全动作白名单) =====
BACKGROUND_GOAL_MAX_CHARS = 200
BACKGROUND_SAFE_ACTIONS = frozenset(
    {
        "activate_window",
        "active_window",
        "screenshot_screen",
        "click_index",
        "click_label",
        "hover_label",
        "hover_index",
        "mouse_click",
        "mouse_move",
        "mouse_scroll",
        "keyboard_press",
        "minimize_window",
        "maximize_window",
        "restore_window",
        "topmost_window",
        "move_window",
    }
)
# 键盘只放行导航/确认类按键;禁止输入文字、设置剪贴板与危险快捷键。
BACKGROUND_SAFE_KEYS = frozenset(
    {
        "enter",
        "return",
        "escape",
        "esc",
        "tab",
        "space",
        "up",
        "down",
        "left",
        "right",
        "pageup",
        "pagedown",
        "home",
        "end",
    }
)
BACKGROUND_PLAN_SYSTEM_PROMPT = """你是 IHUI 后台看屏守候调度模型。只输出一行 JSON 对象,不要解释、Markdown 或代码围栏。
先判断最新观察摘要是否明确满足用户设定的触发条件;不满足时只输出: {"wait":true,"reason":"简短原因"}
满足时才输出一个桌面动作 JSON,例如: {"action":"click_label","label":"确定"}
如果画面已经显示目标完成,只输出: {"done":true,"reason":"简短原因"}
可用动作仅限: activate_window{window}; active_window{}; screenshot_screen{}; click_index{index,double}; click_label{label}; hover_label{label}; hover_index{index}; mouse_click{x,y,button,count}; mouse_move{x,y,absolute}; mouse_scroll{deltaX,deltaY}; keyboard_press{key}(仅 Enter/Esc/Tab/方向/翻页/Home/End); minimize_window{}; maximize_window{}; restore_window{}; topmost_window{enabled}; move_window{...}.
禁止输出 launch_app、keyboard_type、clipboard_set、close_window、show_desktop、mouse_drag、drag_label 以及删除、清空、付款、转账、密码、验证码、发送、提交、关机等危险动作;这些必须由用户在场时另行处理。不要编造坐标或控件序号,拿不准就输出 wait。每次只输出下一步一个动作。"""


def validate_background_step(step: dict[str, Any]) -> tuple[bool, str]:
    """校验后台守候调度允许执行的最小安全动作集;返回 (是否允许, 原因)。"""
    if not isinstance(step, dict):
        return False, "后台动作必须是 JSON 对象"
    if "steps" in step or "goal" in step:
        return False, "后台守候只允许单步动作,不允许嵌套步骤或目标"
    action = str(step.get("action") or "").strip()
    if action not in BACKGROUND_SAFE_ACTIONS:
        return False, f"后台守候不允许该动作: {action or '(空)'}"
    if action not in _allowed_actions():
        return False, f"后台守候动作不在现有桌面动作白名单内: {action}"
    if action == "keyboard_press":
        key = str(step.get("key") or "").strip().lower()
        if key not in BACKGROUND_SAFE_KEYS:
            return False, f"后台守候不允许按该键: {key or '(空)'}"
    return True, ""


def build_background_plan_messages(
    goal: str,
    observation: str,
    *,
    history: list[dict[str, Any]] | None = None,
) -> list[dict[str, Any]]:
    clean_goal = (goal or "").strip()
    if not clean_goal:
        raise DesktopPlanError("PARAM_INVALID", "后台守候条件不能为空")
    if len(clean_goal) > BACKGROUND_GOAL_MAX_CHARS:
        raise DesktopPlanError(
            "PARAM_INVALID", f"后台守候条件最多 {BACKGROUND_GOAL_MAX_CHARS} 字"
        )
    user = f"用户设定的触发条件和动作: {clean_goal}"
    if observation.strip():
        user += f"\n最新观察摘要: {observation.strip()[:MAX_OBSERVATION_CHARS]}"
    lines: list[str] = []
    for fallback_index, item in enumerate((history or [])[-MAX_PLAN_STEPS:], 1):
        if not isinstance(item, dict):
            continue
        action = str(item.get("action") or "").strip()[:60]
        if not action:
            continue
        ok = "成功" if item.get("ok") else "失败"
        lines.append(f"{item.get('index') or fallback_index}. {action} {ok}")
    if lines:
        user += "\n已执行步骤:\n" + "\n".join(lines)[-MAX_OBSERVATION_CHARS:]
    user += '\n请只输出一行 JSON: 满足条件时给一个安全动作,不满足给 {"wait":true},已完成给 {"done":true}。'
    return [
        {"role": "system", "content": BACKGROUND_PLAN_SYSTEM_PROMPT},
        {"role": "user", "content": user},
    ]


def parse_background_plan_text(text: str) -> dict[str, Any]:
    """解析后台守候模型的一行 JSON;wait/done/单个安全动作,其余一律拒绝。"""
    candidate = ""
    for raw in (text or "").splitlines():
        line = raw.strip()
        if not line or line.startswith("```"):
            continue
        candidate = line
        break
    if not candidate:
        raise DesktopPlanError("PLAN_FORMAT_INVALID", "后台守候模型没有输出动作或等待结论")
    try:
        obj = json.loads(candidate)
    except json.JSONDecodeError as exc:
        raise DesktopPlanError("PLAN_FORMAT_INVALID", f"后台守候模型输出不是合法 JSON: {candidate[:120]}") from exc
    if not isinstance(obj, dict):
        raise DesktopPlanError("PLAN_FORMAT_INVALID", "后台守候模型输出必须是 JSON 对象")
    if obj.get("wait") is True:
        return {"wait": True, "reason": str(obj.get("reason") or "").strip()[:160]}
    if obj.get("done") is True:
        return {"done": True, "reason": str(obj.get("reason") or "").strip()[:160]}
    if obj.get("desktop") is False:
        return {"wait": True, "reason": str(obj.get("reason") or "").strip()[:160]}
    if "action" not in obj:
        raise DesktopPlanError("PLAN_FORMAT_INVALID", "后台守候模型输出缺少 action")
    allowed, reason = validate_background_step(obj)
    if not allowed:
        raise DesktopPlanError("PLAN_ACTION_UNSUPPORTED", reason)
    return {k: v for k, v in obj.items() if k not in {"wait", "done"}}


async def plan_background_step(
    goal: str,
    observation: str = "",
    *,
    history: list[dict[str, Any]] | None = None,
    model: str | None = None,
    stream_fn: StreamFn | None = None,
) -> dict[str, Any]:
    """后台守候增量判断:复用快档模型,只返回 wait / done / 一个安全动作。"""
    messages = build_background_plan_messages(goal, observation, history=history)
    used_model = (model or "").strip() or fast_plan_model()
    stream = (stream_fn or _default_stream)(messages, used_model)
    buffer = ""
    try:
        async for event in stream:
            kind = str(event.get("type") or "")
            if kind == "error":
                raise DesktopPlanError(
                    "PLAN_MODEL_ERROR",
                    str(event.get("message") or "后台守候模型调用失败")[:200],
                )
            if kind == "chunk":
                buffer += str(event.get("content") or "")
    finally:
        closer = getattr(stream, "aclose", None)
        if callable(closer):
            try:
                await closer()
            except Exception:
                pass
    return parse_background_plan_text(buffer)
