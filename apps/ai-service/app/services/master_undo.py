# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""总管对话级撤回台账（B 层，2026-12-27）。

用户说一句「撤回刚才那步」，总管不用靠模型记忆上下文，而是靠服务端台账 + 逆操作：
- 记录点：`agent_registry` 的 update / enable / disable / rollback（含 batch 内逐项）、
  delete 审批发起（审批通过后定义进入 deleted，可用 restore 恢复）与
  `master_schedule.create` 成功后，把「可逆操作」追加进会话命名空间
  `{session_id}::undo`（role=`undo_record`，走同一 `memory_store`，与对话消息物理隔离，
  不会进 `master_chat_history` 的 role=user/assistant 回放）。
- 执行：`apply_undo` 找最近一条未撤回的条目，调对应工具 handler 做逆操作；
  成功标 `undone=True`（追加同 id 的新记录覆盖），失败如实回报不假装成功。
- 白名单：update→rollback 回改前版本；enable↔disable；rollback→rollback 回改前版本；
  delete→restore（审批删除后从回收站恢复，30 天保留期内有效）；
  create/clone/restore→discard（撤回新建/克隆/恢复的智能体）；
  master_schedule.create→cancel、update→恢复修改前快照、cancel→按快照重建；
  agent_teams.create→dissolve、add_member↔remove_member。
- 做不到自动撤回的改动记成 undoable=False 并带 manual（label/href），由撤回条「去手动处理」
  一键直达对应页面；团队解散、工作台智能体、子智能体角色都走这条兜底，不谎称可撤。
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
_REGISTRY_UNDOABLE_ACTIONS = frozenset(
    {"create", "clone", "restore", "update", "enable", "disable", "rollback", "delete"}
)
_TEAM_RECORDED_ACTIONS = frozenset({"create", "add_member", "remove_member", "dissolve"})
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
    slim: dict[str, Any] = {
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
    manual = entry.get("manual")
    if isinstance(manual, dict):
        slim["manual"] = {
            "label": manual.get("label"),
            "href": manual.get("href"),
        }
    return slim


async def list_changes(
    user_id: str, session_id: str, limit: int = _LIST_LIMIT
) -> list[dict[str, Any]]:
    """最近的可撤回改动（新→旧）；含「撤不了」的最近记录由调用方自行筛选。"""
    entries = await load_entries(user_id, session_id)
    pending = [e for e in entries if e.get("undoable") and not e.get("undone")]
    pending.reverse()
    return [_slim(e) for e in pending[: max(1, limit)]]


async def latest_manual_change(user_id: str, session_id: str) -> dict[str, Any] | None:
    """最近一次动作本身不能自动撤回时，返回带 manual 的条目给撤回条做「去手动处理」。

    只看最新一次动作：如果最新动作可撤回或已经撤回，就不亮旧的「手动处理」条，
    避免用户刚撤完上一手却看到一条早就过期的提示。
    """
    entries = await load_entries(user_id, session_id)
    if not entries:
        return None
    latest = entries[-1]
    if latest.get("undoable") or latest.get("undone"):
        return None
    manual = latest.get("manual")
    if not isinstance(manual, dict) or not str(manual.get("href") or "").strip():
        return None
    return _slim(latest)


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
        if action in {"create", "clone", "restore"}:
            verb = {"create": "新建了", "clone": "克隆新建了", "restore": "恢复了"}[action]
            summary = f"{verb}「{name}」"
            args = {"id": target_id}
            if after is not None:
                args["ifVersion"] = after
            # 撤回新建/克隆/恢复：只软删这一次刚建/刚恢复的定义，仍进 30 天回收站可恢复；
            # 若期间已被使用或改过版本，服务端拒绝并如实报错，绝不硬删。
            undo = {"tool": "agent_registry", "action": "discard", "args": args}
            undoable = True
        elif action == "delete":
            # 删除先走审批；审批通过后定义变 deleted，逆操作 restore 在 30 天保留期内有效。
            summary = f"删除了「{name}」"
            undo = {"tool": "agent_registry", "action": "restore", "args": {"id": target_id}}
            undoable = True
        elif action == "update":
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


def _schedule_snapshot(task: dict[str, Any]) -> dict[str, Any] | None:
    """把调度器里的原始定时任务压成可回放快照（触发配置 + 回调 + 启停）。"""
    trigger_type = str(task.get("trigger_type") or "").strip()
    trigger_config = task.get("trigger_config")
    callback = task.get("callback")
    if not trigger_type or not isinstance(trigger_config, dict) or not isinstance(callback, dict):
        return None
    return {
        "triggerType": trigger_type,
        "triggerConfig": trigger_config,
        "callback": callback,
        "enabled": bool(task.get("enabled", True)),
        "conversationId": task.get("conversation_id") or task.get("conversationId"),
    }


def _schedule_name(task: dict[str, Any]) -> str:
    callback = task.get("callback") if isinstance(task.get("callback"), dict) else {}
    args = callback.get("args") if isinstance(callback.get("args"), dict) else {}
    return _short(
        callback.get("title")
        or callback.get("text")
        or args.get("title")
        or args.get("task")
        or args.get("note")
        or "这条定时任务",
        60,
    )


async def record_schedule_update(
    *,
    user_id: str,
    session_id: str | None,
    payload: dict[str, Any],
    before: Any,
    result: Any,
) -> None:
    """`master_schedule.update` 成功后记撤回台账：逆操作 = 把修改前快照原样写回。"""
    try:
        if not session_id or not isinstance(before, dict):
            return
        task_id = str(before.get("task_id") or before.get("taskId") or payload.get("taskId") or "").strip()
        snapshot = _schedule_snapshot(before)
        if not task_id or snapshot is None:
            return
        name = _schedule_name(before)
        entry = {
            "id": f"undo_{uuid.uuid4().hex[:12]}",
            "ts": _now_iso(),
            "tool": "master_schedule",
            "action": "update",
            "targetId": task_id,
            "targetName": name,
            "summary": f"修改了定时任务「{name}」",
            "undo": {
                "tool": "master_schedule",
                "action": "restore_snapshot",
                "args": {"taskId": task_id, "snapshot": snapshot},
            },
            "undoable": True,
            "undone": False,
        }
        await _append(user_id, session_id, entry)
    except Exception as error:  # noqa: BLE001
        logger.warning("[master-undo] 记录定时任务修改失败: %s", error)


async def record_schedule_cancel(
    *,
    user_id: str,
    session_id: str | None,
    payload: dict[str, Any],
    before: Any,
) -> None:
    """`master_schedule.cancel` 真撤销后记台账：逆操作 = 按原快照重建一条定时任务。"""
    try:
        if not session_id or not isinstance(before, dict):
            return
        task_id = str(before.get("task_id") or before.get("taskId") or payload.get("taskId") or "").strip()
        snapshot = _schedule_snapshot(before)
        if not task_id or snapshot is None:
            return
        name = _schedule_name(before)
        entry = {
            "id": f"undo_{uuid.uuid4().hex[:12]}",
            "ts": _now_iso(),
            "tool": "master_schedule",
            "action": "cancel",
            "targetId": task_id,
            "targetName": name,
            "summary": f"撤销了定时任务「{name}」",
            "undo": {
                "tool": "master_schedule",
                "action": "recreate_snapshot",
                "args": {"snapshot": snapshot},
            },
            "undoable": True,
            "undone": False,
        }
        await _append(user_id, session_id, entry)
    except Exception as error:  # noqa: BLE001
        logger.warning("[master-undo] 记录定时任务取消失败: %s", error)


async def record_team_change(
    *,
    user_id: str,
    session_id: str | None,
    payload: dict[str, Any],
    result: Any,
) -> None:
    """`agent_teams` 结构变更台账：建队/加减成员可撤，解散只能给手动入口。"""
    try:
        if not session_id or not isinstance(result, dict):
            return
        action = str(payload.get("action") or "").strip()
        if action not in _TEAM_RECORDED_ACTIONS:
            return
        team_id = str(payload.get("teamId") or "").strip()
        team = result.get("team") if isinstance(result.get("team"), dict) else {}
        if team_id and result.get("teamId"):
            team_id = str(result.get("teamId") or team_id)
        entry: dict[str, Any]
        if action == "create":
            team_id = str(team.get("id") or team_id).strip()
            if not team_id:
                return
            name = _short(team.get("name") or payload.get("name") or "新团队", 60)
            entry = {
                "id": f"undo_{uuid.uuid4().hex[:12]}",
                "ts": _now_iso(),
                "tool": "agent_teams",
                "action": "create",
                "targetId": team_id,
                "targetName": name,
                "summary": f"新建了团队「{name}」",
                "undo": {
                    "tool": "agent_teams",
                    "action": "dissolve",
                    "args": {"teamId": team_id, "confirm": True},
                },
                "undoable": True,
                "undone": False,
            }
        elif action == "add_member":
            if not team_id:
                return
            member_kind = str(payload.get("memberKind") or result.get("memberKind") or "").strip()
            member_id = str(payload.get("memberId") or result.get("memberId") or "").strip()
            if not member_kind or not member_id:
                return
            entry = {
                "id": f"undo_{uuid.uuid4().hex[:12]}",
                "ts": _now_iso(),
                "tool": "agent_teams",
                "action": "add_member",
                "targetId": team_id,
                "targetName": team_id,
                "summary": f"把成员「{_short(member_id, 32)}」加进了协作团队",
                "undo": {
                    "tool": "agent_teams",
                    "action": "remove_member",
                    "args": {
                        "teamId": team_id,
                        "memberKind": member_kind,
                        "memberId": member_id,
                    },
                },
                "undoable": True,
                "undone": False,
            }
        elif action == "remove_member":
            if not team_id:
                return
            member_kind = str(payload.get("memberKind") or result.get("memberKind") or "").strip()
            member_id = str(payload.get("memberId") or result.get("memberId") or "").strip()
            role = str(result.get("role") or payload.get("role") or "member").strip() or "member"
            if not member_kind or not member_id:
                return
            entry = {
                "id": f"undo_{uuid.uuid4().hex[:12]}",
                "ts": _now_iso(),
                "tool": "agent_teams",
                "action": "remove_member",
                "targetId": team_id,
                "targetName": team_id,
                "summary": f"把成员「{_short(member_id, 32)}」移出了协作团队",
                "undo": {
                    "tool": "agent_teams",
                    "action": "add_member",
                    "args": {
                        "teamId": team_id,
                        "memberKind": member_kind,
                        "memberId": member_id,
                        "role": role,
                    },
                },
                "undoable": True,
                "undone": False,
            }
        else:  # dissolve
            if result.get("confirmRequired") is True or result.get("dissolved") is not True:
                return
            team_id = str(team.get("id") or team_id).strip()
            name = _short(team.get("name") or team_id or "这个团队", 60)
            entry = {
                "id": f"undo_{uuid.uuid4().hex[:12]}",
                "ts": _now_iso(),
                "tool": "agent_teams",
                "action": "dissolve",
                "targetId": team_id or None,
                "targetName": name,
                "summary": f"解散了团队「{name}」",
                "undo": None,
                "undoable": False,
                "undone": False,
                "manual": {
                    "label": "去协作团队手动重建",
                    "href": "/master?view=collab",
                },
            }
        await _append(user_id, session_id, entry)
    except Exception as error:  # noqa: BLE001
        logger.warning("[master-undo] 记录团队改动失败: %s", error)


async def record_manual_action(
    *,
    user_id: str,
    session_id: str | None,
    tool: str,
    action: str,
    target_id: str = "",
    target_name: str = "",
    summary: str,
    manual_label: str,
    manual_href: str,
) -> None:
    """不能自动撤回的改动：记一条带 manual 入口的提示，供撤回条一键直达手动处理。"""
    try:
        if not session_id:
            return
        entry = {
            "id": f"undo_{uuid.uuid4().hex[:12]}",
            "ts": _now_iso(),
            "tool": tool,
            "action": action,
            "targetId": target_id or None,
            "targetName": target_name or None,
            "summary": summary,
            "undo": None,
            "undoable": False,
            "undone": False,
            "manual": {"label": manual_label, "href": manual_href},
        }
        await _append(user_id, session_id, entry)
    except Exception as error:  # noqa: BLE001
        logger.warning("[master-undo] 记录手动兜底改动失败: %s", error)


async def _run_inverse(user_id: str, undo: dict[str, Any]) -> dict[str, Any]:
    """按台账里的逆操作调现有工具 handler；session_id 传 None → 逆操作本身不再记台账。"""
    tool = str(undo.get("tool") or "")
    action = str(undo.get("action") or "")
    args = undo.get("args") if isinstance(undo.get("args"), dict) else {}
    if tool == "agent_registry":
        from .master_tools.registry import agent_registry_tool

        if action == "discard":
            return await agent_registry_tool.discard_definition(
                user_id=user_id,
                definition_id=str(args.get("id") or ""),
                if_version=_int_or_none(args.get("ifVersion")),
            )
        return await agent_registry_tool.handle(
            {"action": action, **args}, user_id=user_id, session_id=None
        )
    if tool == "master_schedule":
        from .master_tools.schedule import master_schedule_tool

        if action == "restore_snapshot":
            return await master_schedule_tool.restore_task_snapshot(
                task_id=str(args.get("taskId") or ""),
                user_id=user_id,
                snapshot=args.get("snapshot"),
            )
        if action == "recreate_snapshot":
            return await master_schedule_tool.recreate_task_from_snapshot(
                user_id=user_id,
                snapshot=args.get("snapshot"),
            )
        payload = {"action": action, **args}
        if action == "cancel":
            # 撤回新建定时任务由用户当句明确要求触发，直接带 confirm 调 handler；
            # mcp_server 的跨回合确认门只拦模型自行发起的 cancel。
            payload["confirm"] = True
        return await master_schedule_tool.handle(
            payload, user_id=user_id, session_id=None
        )
    if tool == "agent_teams":
        from .master_tools.teams import agent_teams_tool

        payload = {"action": action, **args}
        if action == "dissolve":
            payload["confirm"] = True
        return await agent_teams_tool.handle(payload, user_id=user_id)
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
            manual = target.get("manual") if isinstance(target.get("manual"), dict) else None
            result = _failure(
                "CHANGE_NOT_UNDOABLE",
                "这条改动不能自动撤回，需要手动处理",
                suggestion=(
                    f"请点「{manual.get('label') or '去手动处理'}」到对应页面手动改回"
                    if manual
                    else "看原操作的说明手动改回"
                ),
            )
            result["change"] = _slim(target)
            if manual:
                result["manual"] = manual
                result["error"]["manual"] = manual
            return result
        if target.get("undone"):
            return _failure("CHANGE_ALREADY_UNDONE", "这条改动已经撤回过了")
    elif pending:
        target = pending[-1]
    if target is None:
        manual_entry = await latest_manual_change(user_id, session_id)
        manual = (
            manual_entry.get("manual")
            if isinstance(manual_entry, dict) and isinstance(manual_entry.get("manual"), dict)
            else None
        )
        result = _failure(
            "NOTHING_TO_UNDO",
            "这个对话里没有可撤回的改动",
            suggestion=(
                f"这一步不能自动撤回，请点「{manual.get('label') or '去手动处理'}」到对应页面处理"
                if manual
                else "只有改智能体配置/启停/回滚、删除审批恢复、新建/克隆/恢复智能体、新建/修改/撤销定时任务和协作团队结构调整能撤回；其他操作不支持自动撤回"
            ),
        )
        if manual_entry and manual:
            result["change"] = manual_entry
            result["manual"] = manual
            result["error"]["manual"] = manual
        return result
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
