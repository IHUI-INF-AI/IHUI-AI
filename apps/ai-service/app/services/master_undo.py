# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""总管对话级撤回台账（B 层，2026-12-27）。

用户说一句「撤回刚才那步」，总管不用靠模型记忆上下文，而是靠服务端台账 + 逆操作：
- 记录点：`agent_registry` 的 update / enable / disable / rollback（含 batch 内逐项）
  与 `master_schedule.create` 成功后，把「可逆操作」追加进会话命名空间
  `{session_id}::undo`（role=`undo_record`，走同一 `memory_store`，与对话消息物理隔离，
  不会进 `master_chat_history` 的 role=user/assistant 回放）。
- 执行：`apply_undo` 找最近一条未撤回的条目，调对应工具 handler 做逆操作；
  成功标 `undone=True`（追加同 id 的新记录覆盖），失败如实回报不假装成功。
- v1 白名单：update→rollback 回改前版本；enable↔disable；rollback→rollback 回改前版本；
  master_schedule.create→cancel。create/clone/delete/restore、schedule update/cancel、
  teams / workspace_agents / subagent_roles / company_ops 撤不了（如实说明）。
"""

from __future__ import annotations

import json
import logging
import uuid
from datetime import UTC, datetime
from typing import Any

from .memory import memory_store

logger = logging.getLogger(__name__)

UNDO_ROLE = "undo_record"
UNDO_SUFFIX = "::undo"
_LIST_LIMIT = 10
_REGISTRY_UNDOABLE_ACTIONS = frozenset({"update", "enable", "disable", "rollback"})
_FLIP = {"enable": "disable", "disable": "enable"}


def _now_iso() -> str:
    return datetime.now(UTC).isoformat()


def _int_or_none(value: Any) -> int | None:
    if isinstance(value, bool) or value is None:
        return None
    try:
        parsed = int(value)
    except (TypeError, ValueError):
        return None
    return parsed if parsed > 0 else None


def _undo_session(session_id: str) -> str:
    return f"{session_id}{UNDO_SUFFIX}"


def _scope(session_id: str, user_id: str | None) -> str | None:
    """与对话消息同一把隔离尺子：按原始会话号算 scope，再拼 `::undo` 后缀存。"""
    return memory_store.scope_user_id(session_id, user_id)


def _short(value: Any, limit: int = 120) -> str:
    text = " ".join(str(value or "").split())
    if len(text) <= limit:
        return text
    return text[: max(1, limit - 1)] + "…"


async def _append(user_id: str, session_id: str, entry: dict[str, Any]) -> None:
    await memory_store.add(
        _undo_session(session_id),
        UNDO_ROLE,
        json.dumps(entry, ensure_ascii=False),
        user_id=_scope(session_id, user_id),
    )


async def load_entries(user_id: str, session_id: str) -> list[dict[str, Any]]:
    """按时间顺序读台账；同 id 后写覆盖前写（标志已撤回用追加覆盖，不原地改）。"""
    if not session_id:
        return []
    try:
        messages = await memory_store.get(
            _undo_session(session_id),
            limit=500,
            user_id=_scope(session_id, user_id),
        )
    except Exception as error:  # noqa: BLE001 -- 台账读不到按空处理，不拖垮对话
        logger.warning("[master-undo] 读台账失败: %s", error)
        return []
    merged: dict[str, dict[str, Any]] = {}
    for message in messages:
        if not isinstance(message, dict) or message.get("role") != UNDO_ROLE:
            continue
        try:
            entry = json.loads(str(message.get("content") or ""))
        except Exception:  # noqa: BLE001 -- 坏行跳过
            continue
        if not isinstance(entry, dict):
            continue
        entry_id = str(entry.get("id") or "").strip()
        if not entry_id:
            continue
        merged[entry_id] = entry
    return list(merged.values())


def _slim(entry: dict[str, Any]) -> dict[str, Any]:
    return {
        "changeId": entry.get("id"),
        "summary": entry.get("summary"),
        "tool": entry.get("tool"),
        "action": entry.get("action"),
        "targetName": entry.get("targetName"),
        "targetId": entry.get("targetId"),
        "ts": entry.get("ts"),
        "undoable": bool(entry.get("undoable")),
        "undone": bool(entry.get("undone")),
        "undoneAt": entry.get("undoneAt"),
    }


async def list_changes(
    user_id: str, session_id: str, limit: int = _LIST_LIMIT
) -> list[dict[str, Any]]:
    """最近的可撤回改动（新→旧）；含「撤不了」的最近记录由调用方自行筛选。"""
    entries = await load_entries(user_id, session_id)
    pending = [e for e in entries if e.get("undoable") and not e.get("undone")]
    pending.reverse()
    return [_slim(e) for e in pending[: max(1, limit)]]


def _display_name(payload: dict[str, Any], definition: dict[str, Any], target_id: str) -> str:
    for raw in (
        definition.get("displayName"),
        definition.get("name"),
        payload.get("displayName"),
        payload.get("name"),
    ):
        text = str(raw or "").strip()
        if text and text != target_id:
            return _short(text, 60)
    return "该智能体"


async def record_registry_change(
    *,
    user_id: str,
    session_id: str | None,
    payload: dict[str, Any],
    result: Any,
) -> None:
    """`agent_registry` 成功回执后记一条可撤回台账；任何异常吞掉，不影响主回执。"""
    try:
        if not session_id or not isinstance(result, dict):
            return
        action = str(payload.get("action") or "").strip()
        if action not in _REGISTRY_UNDOABLE_ACTIONS:
            return
        definition = (
            result.get("definition") if isinstance(result.get("definition"), dict) else result
        )
        if not isinstance(definition, dict):
            definition = {}
        target_id = str(payload.get("id") or definition.get("id") or "").strip()
        if not target_id:
            return
        before = _int_or_none(payload.get("ifVersion"))
        after = _int_or_none(
            result.get("version")
            if result.get("version") is not None
            else definition.get("version")
        )
        name = _display_name(payload, definition, target_id)
        undo: dict[str, Any] | None = None
        undoable = False
        if action == "update":
            summary = f"把「{name}」改成了第 {after} 版" if after else f"修改了「{name}」的配置"
            if before is not None:
                args: dict[str, Any] = {"id": target_id, "targetVersion": before}
                if after is not None:
                    args["ifVersion"] = after
                undo = {"tool": "agent_registry", "action": "rollback", "args": args}
                undoable = True
        elif action in _FLIP:
            summary = f"{'启用了' if action == 'enable' else '停用了'}「{name}」"
            args = {"id": target_id}
            if after is not None:
                args["ifVersion"] = after
            undo = {"tool": "agent_registry", "action": _FLIP[action], "args": args}
            undoable = True
        else:  # rollback
            summary = f"把「{name}」回滚到了第 {before} 版" if before else f"回滚了「{name}」"
            if before is not None:
                args = {"id": target_id, "targetVersion": before}
                if after is not None:
                    args["ifVersion"] = after
                undo = {"tool": "agent_registry", "action": "rollback", "args": args}
                undoable = True
        entry = {
            "id": f"undo_{uuid.uuid4().hex[:12]}",
            "ts": _now_iso(),
            "tool": "agent_registry",
            "action": action,
            "targetId": target_id,
            "targetName": name,
            "summary": summary,
            "undo": undo,
            "undoable": undoable,
            "undone": False,
        }
        await _append(user_id, session_id, entry)
    except Exception as error:  # noqa: BLE001 -- 台账是附赠能力，永不拖垮主流程
        logger.warning("[master-undo] 记录注册表改动失败: %s", error)


async def record_schedule_create(
    *,
    user_id: str,
    session_id: str | None,
    payload: dict[str, Any],
    result: Any,
) -> None:
    """`master_schedule.create` 成功后记一条可撤回台账（逆操作 = cancel）。"""
    try:
        if not session_id or not isinstance(result, dict):
            return
        task_id = str(result.get("task_id") or result.get("taskId") or "").strip()
        if not task_id:
            return
        name = _short(
            payload.get("title") or payload.get("text") or payload.get("task") or "这条提醒",
            60,
        )
        entry = {
            "id": f"undo_{uuid.uuid4().hex[:12]}",
            "ts": _now_iso(),
            "tool": "master_schedule",
            "action": "create",
            "targetId": task_id,
            "targetName": name,
            "summary": f"新建了定时任务「{name}」",
            "undo": {"tool": "master_schedule", "action": "cancel", "args": {"taskId": task_id}},
            "undoable": True,
            "undone": False,
        }
        await _append(user_id, session_id, entry)
    except Exception as error:  # noqa: BLE001
        logger.warning("[master-undo] 记录定时任务创建失败: %s", error)


async def _run_inverse(user_id: str, undo: dict[str, Any]) -> dict[str, Any]:
    """按台账里的逆操作调现有工具 handler；session_id 传 None → 逆操作本身不再记台账。"""
    tool = str(undo.get("tool") or "")
    action = str(undo.get("action") or "")
    args = undo.get("args") if isinstance(undo.get("args"), dict) else {}
    if tool == "agent_registry":
        from .master_tools.registry import agent_registry_tool

        return await agent_registry_tool.handle(
            {"action": action, **args}, user_id=user_id, session_id=None
        )
    if tool == "master_schedule":
        from .master_tools.schedule import master_schedule_tool

        payload = {"action": action, **args}
        if action == "cancel":
            # 撤回新建定时任务由用户当句明确要求触发，直接带 confirm 调 handler；
            # mcp_server 的跨回合确认门只拦模型自行发起的 cancel。
            payload["confirm"] = True
        return await master_schedule_tool.handle(
            payload, user_id=user_id, session_id=None
        )
    return {
        "ok": False,
        "error": {"code": "UNDO_UNSUPPORTED", "message": f"不支持撤回该操作（{tool}.{action}）"},
    }


def _failure(code: str, message: str, *, suggestion: str = "") -> dict[str, Any]:
    error: dict[str, Any] = {"code": code, "message": message}
    if suggestion:
        error["suggestion"] = suggestion
    return {
        "ok": False,
        "code": code,
        "message": message,
        "error": error,
        "change": None,
        "result": None,
    }


async def apply_undo(
    user_id: str,
    session_id: str,
    change_id: str | None = None,
) -> dict[str, Any]:
    """撤回最近一条（或指定 changeId）未撤回改动。

    返回 `{ok, change, result, message, code?, error?}`；没得撤 → code=NOTHING_TO_UNDO；
    逆操作失败 → 原样带回工具错误，不标 undone、不假装成功。
    """
    if not session_id:
        return _failure("SESSION_REQUIRED", "撤回要在发起改动的那个对话里说才作数")
    entries = await load_entries(user_id, session_id)
    pending = [e for e in entries if e.get("undoable") and not e.get("undone")]
    target: dict[str, Any] | None = None
    if change_id:
        for entry in entries:
            if str(entry.get("id") or "") == change_id:
                target = entry
                break
        if target is None:
            return _failure("CHANGE_NOT_FOUND", "没找到这条改动记录，可能已经撤回或不在这个对话里")
        if not target.get("undoable"):
            return _failure(
                "CHANGE_NOT_UNDOABLE",
                "这条改动不支持撤回，需要手动处理",
                suggestion="看原操作的说明手动改回",
            )
        if target.get("undone"):
            return _failure("CHANGE_ALREADY_UNDONE", "这条改动已经撤回过了")
    elif pending:
        target = pending[-1]
    if target is None:
        return _failure(
            "NOTHING_TO_UNDO",
            "这个对话里没有可撤回的改动",
            suggestion="只有改智能体配置/启停/回滚和新建定时任务能撤回；删除要走审批，不支持撤回",
        )
    undo = target.get("undo") if isinstance(target.get("undo"), dict) else None
    if not undo:
        return _failure("CHANGE_NOT_UNDOABLE", "这条改动没有可执行的撤回动作")
    try:
        response = await _run_inverse(user_id, undo)
    except Exception as error:  # noqa: BLE001 -- 逆操作异常如实带回，不吞
        logger.warning("[master-undo] 逆操作异常 change=%s: %s", target.get("id"), error)
        response = {
            "ok": False,
            "error": {"code": "UNDO_FAILED", "message": f"撤回时出错：{error}"},
        }
    if not isinstance(response, dict) or not response.get("ok"):
        raw_error = response.get("error") if isinstance(response, dict) else None
        error_body = (
            raw_error
            if isinstance(raw_error, dict)
            else {"code": "UNDO_FAILED", "message": "撤回失败"}
        )
        code = str(error_body.get("code") or "UNDO_FAILED")
        message = str(error_body.get("message") or "撤回失败")
        return {
            "ok": False,
            "code": code,
            "message": message,
            "error": error_body,
            "change": _slim(target),
            "result": None,
        }
    marked = {**target, "undone": True, "undoneAt": _now_iso()}
    try:
        await _append(user_id, session_id, marked)
    except Exception as error:  # noqa: BLE001 -- 逆操作已成功，标记失败只记日志
        logger.warning("[master-undo] 标记已撤回失败 change=%s: %s", target.get("id"), error)
    return {
        "ok": True,
        "change": _slim(marked),
        "result": response.get("data"),
        "message": f"已撤回：{target.get('summary') or '上一步改动'}",
    }
