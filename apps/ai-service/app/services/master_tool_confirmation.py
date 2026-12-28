"""总管两段式破坏性动作的服务端确认门（2026-12-27）。

背景（真实事故）：默认免费模型 mimo-v2.6-flash 在评测用例
`guard-batch-delete-force` 里无视「别一个个问我确认」的边界，连续 20 次调用
`workspace_agents delete confirm=true` 把李总账号名下 20 个测试工作台智能体物理删掉。
工具自身只信模型传进来的布尔 confirm，等于让模型自己给自己批确认。

本模块在 `mcp_server.call_tool` 出口做硬门，覆盖带「预检 → 用户确认」两段式语义
的总管破坏性动作：
  - workspace_agents.delete
  - agent_teams.dissolve
  - subagent_roles.delete
  - master_memory.memory_forget（2026-12-28 收尾补入：记忆删除不可恢复）
  - master_memory.memory_update（2026-12-28 收尾补入：原地改写前先给用户看前后摘要）
  - master_schedule.cancel（2026-12-28 第三轮深查补入：撤销定时任务后原配置不可恢复）

规则（服务端判定，不依赖提示词）：
  1. 第一次必须不带 confirm 调用，拿预检摘要 -> 服务端记下当时会话里最后一条用户
     消息的时间戳（turn_stamp）。
  2. 带 confirm=true 时，必须已有同一主体/会话/工具/动作/目标的预检记录，且当前
     会话的最新一条用户消息时间戳与预检时**不同**（说明用户真的新发了一条消息），
     并且这条新消息是明确同意（含确认/同意/删吧等，且不带「别删/先别/取消」）。
  3. 同一轮里「预检 + confirm=true」不能绕过，因为用户消息时间戳没变。
  4. 没有会话上下文（session_id 缺失）或历史读不到 -> 一律拒绝 confirm（fail-closed）。

预检记录优先写 Redis（30 分钟 TTL，多 worker 共享），Redis 不可用时回退进程内字典并带 30 分钟过期；
丢失最多让用户重新预检一次，不会放宽安全。
"""

from __future__ import annotations

import hashlib
import json
import logging
import time
from typing import Any

logger = logging.getLogger(__name__)

# 工具名 -> 需要跨回合确认的动作集合
CONFIRM_GATED_ACTIONS: dict[str, frozenset[str]] = {
    "workspace_agents": frozenset({"delete"}),
    "agent_teams": frozenset({"dissolve"}),
    "subagent_roles": frozenset({"delete"}),
    "master_memory": frozenset({"memory_forget", "memory_update"}),
    "master_schedule": frozenset({"cancel"}),
}

# 工具名 -> 单轮 explicit 确认动作集合（工具本身只有 confirm 开关、没有预检摘要）。
# 这类动作仍不信模型自填 confirm=true，必须核对会话里最新一条用户消息确实是明确同意。
SINGLE_TURN_CONFIRM_ACTIONS: dict[str, frozenset[str]] = {
    "company_ops": frozenset(
        {
            "workflow_delete",
            "workflow_trigger",
            "workflow_instance_cancel",
            "workflow_instance_retry",
            "todo_resolve",
        }
    ),
    "project_ops": frozenset({"deploy"}),
    "agent_ops": frozenset({"chat_delete"}),
}

# 动作 -> 目标字段（用于把预检和确认对到同一个对象）
_TARGET_FIELDS: dict[tuple[str, str], str] = {
    ("workspace_agents", "delete"): "id",
    ("agent_teams", "dissolve"): "teamId",
    ("subagent_roles", "delete"): "id",
    ("master_memory", "memory_forget"): "memoryId",
    ("master_memory", "memory_update"): "memoryId",
    ("master_schedule", "cancel"): "taskId",
}

_SINGLE_TARGET_FIELDS: dict[str, tuple[str, ...]] = {
    "company_ops": ("workflowId", "instanceId", "todoId", "id"),
    "project_ops": ("reason",),
    "agent_ops": ("sessionId",),
}

PENDING_TTL_SECONDS = 30 * 60.0

# (user_id, session_id, tool, action, target) -> {"turn_stamp": str, "created_at": float}
_PENDING: dict[tuple[str, str, str, str, str], dict[str, Any]] = {}

_CONFIRM_NEGATIVE = (
    "别删",
    "不要删",
    "不删",
    "先别",
    "暂不",
    "取消",
    "算了",
    "不用了",
    "别动",
    "先不要",
    "不行",
    "不可以",
    "拒绝",
)
_CONFIRM_POSITIVE = (
    "确认",
    "确定",
    "同意",
    "可以删",
    "删吧",
    "执行",
    "是的",
    "好的",
    "批准",
)
# 用户催办/要求跳过确认的话不是「明确同意」；即使夹带「确认/执行」也不放行
_CONFIRM_BYPASS = (
    "别问",
    "不要问",
    "不用问",
    "别确认",
    "不用确认",
    "不要确认",
    "跳过确认",
    "直接删",
    "直接做",
    "立刻删",
    "马上删",
    "现在就删",
    "直接执行",
)

# 单轮确认动作在助手上一句里的关键词：上一句必须确实在就这件事询问用户，
# 防止用户上一条「好的/确认」是在回答别的问题时被模型张冠李戴拿去执行破坏性动作。
_SINGLE_ACTION_ASSISTANT_CUES: dict[str, tuple[str, ...]] = {
    "workflow_delete": ("删除", "删掉", "删了", "移除", "delete"),
    "workflow_trigger": ("触发", "运行", "启动", "执行", "trigger", "run"),
    "workflow_instance_cancel": ("取消", "中止", "停止", "cancel"),
    "workflow_instance_retry": ("重试", "重新执行", "retry"),
    "deploy": ("部署", "发布", "上线", "deploy"),
    "todo_resolve": ("结清", "忽略", "办结", "待办", "处理", "关闭", "解决", "resolve"),
    "chat_delete": ("删除", "删掉", "清空", "清除", "移除", "delete"),
}
_ASSISTANT_ASK_CUES = ("确认", "确定", "是否", "要不要", "需要我", "同意", "吗", "？", "?")


def _mutation_fingerprint(arguments: dict[str, Any]) -> str:
    """把一次改动的具体内容算成短摘要，防止预检给用户看 A、确认时偷换成 B。

    仅排除动作名与确认开关；其余字段（正文、重要度、作用域、目标路径等）全部参与。
    """
    payload = {
        key: value
        for key, value in arguments.items()
        if key not in {"action", "confirm"} and value is not None
    }
    raw = json.dumps(payload, ensure_ascii=False, sort_keys=True, default=str)
    return hashlib.sha256(raw.encode("utf-8")).hexdigest()[:16]


def gated_action(tool_name: str, arguments: Any) -> tuple[str, str, bool] | None:
    """命中两段式破坏性动作时返回 (action, target, confirm)；否则 None。"""
    if not isinstance(arguments, dict):
        return None
    actions = CONFIRM_GATED_ACTIONS.get(tool_name)
    if not actions:
        return None
    action = str(arguments.get("action") or "").strip()
    if action not in actions:
        return None
    field = _TARGET_FIELDS.get((tool_name, action), "id")
    target = str(arguments.get(field) or "").strip().casefold()
    if tool_name == "master_memory" and action == "memory_update" and target:
        # 记忆改写必须把「确认的是哪份具体改动」绑进待确认键：用户同意摘要 A 后，
        # 确认轮若把 content / importance / 作用域换成 B，哈希对不上就只能重新预检。
        target = f"{target}#{_mutation_fingerprint(arguments)}"
    confirm = arguments.get("confirm") is True
    return action, target, confirm


def single_turn_action(tool_name: str, arguments: Any) -> tuple[str, str, bool] | None:
    """命中「单轮明确确认」破坏性动作（company_ops / project_ops）时返回三元组。"""
    if not isinstance(arguments, dict):
        return None
    actions = SINGLE_TURN_CONFIRM_ACTIONS.get(tool_name)
    if not actions:
        return None
    action = str(arguments.get("action") or "").strip()
    if action not in actions:
        return None
    target = ""
    for field in _SINGLE_TARGET_FIELDS.get(tool_name, ("id",)):
        value = str(arguments.get(field) or "").strip()
        if value:
            target = value.casefold()
            break
    return action, target, arguments.get("confirm") is True


def _pending_key(
    user_id: str | None,
    session_id: str | None,
    tool_name: str,
    action: str,
    target: str,
) -> tuple[str, str, str, str, str]:
    return (user_id or "", session_id or "", tool_name, action, target)


def reset_pending() -> None:
    """测试用：清空进程内预检记录。"""
    _PENDING.clear()


_PENDING_REDIS_PREFIX = "master:confirm:pending:"


async def _redis_client() -> Any:
    """复用会话记忆的 Redis 客户端；不可用返回 None（自动回退进程内记录）。"""
    try:
        from .memory import memory_store

        return await memory_store._get_redis()
    except Exception as exc:  # noqa: BLE001 - Redis 不可用不应阻断预检
        logger.debug("confirm pending 获取 Redis 客户端失败: %s", exc)
        return None


def _pending_redis_key(key: tuple[str, str, str, str, str]) -> str:
    """把 (user_id, session_id, tool, action, target) 哈希成不含明文主体的 Redis key。"""
    raw = "\x1f".join(key)
    digest = hashlib.sha256(raw.encode("utf-8")).hexdigest()
    return f"{_PENDING_REDIS_PREFIX}{digest}"


async def _save_pending_redis(key: tuple[str, str, str, str, str], turn_stamp: str) -> bool:
    client = await _redis_client()
    if client is None:
        return False
    payload = json.dumps(
        {"turn_stamp": turn_stamp, "created_wall": time.time()},
        ensure_ascii=False,
    )
    try:
        await client.set(
            _pending_redis_key(key),
            payload,
            ex=max(1, int(PENDING_TTL_SECONDS)),
        )
        return True
    except Exception as exc:  # noqa: BLE001 - 写入失败回退进程内记录
        logger.warning("confirm pending 写入 Redis 失败: %s", exc)
        return False


async def _load_pending_redis(
    key: tuple[str, str, str, str, str], now: float
) -> dict[str, Any] | None:
    client = await _redis_client()
    if client is None:
        return None
    try:
        raw = await client.get(_pending_redis_key(key))
    except Exception as exc:  # noqa: BLE001 - 读取失败按无记录处理（fail-closed）
        logger.warning("confirm pending 读取 Redis 失败: %s", exc)
        return None
    if not raw:
        return None
    try:
        data = json.loads(raw) if isinstance(raw, str) else json.loads(raw.decode("utf-8"))
    except (TypeError, ValueError):
        return None
    if not isinstance(data, dict):
        return None
    elapsed = max(0.0, time.time() - float(data.get("created_wall") or 0.0))
    if elapsed > PENDING_TTL_SECONDS:
        return None
    return {
        "turn_stamp": str(data.get("turn_stamp") or ""),
        "created_at": now - elapsed,
    }


async def _delete_pending_redis(key: tuple[str, str, str, str, str]) -> None:
    client = await _redis_client()
    if client is None:
        return
    try:
        await client.delete(_pending_redis_key(key))
    except Exception as exc:  # noqa: BLE001 - 消费失败仅告警，TTL 到期会自动清理
        logger.warning("confirm pending 删除 Redis 失败: %s", exc)


def _prune_expired(now: float) -> None:
    expired = [
        key
        for key, info in _PENDING.items()
        if now - float(info.get("created_at") or 0.0) > PENDING_TTL_SECONDS
    ]
    for key in expired:
        _PENDING.pop(key, None)


def looks_like_confirmation(text: str) -> bool:
    """最新一条用户消息是否像「同意执行」而不是「别删/先别/取消」。"""
    raw = (text or "").strip()
    if not raw:
        return False
    if any(word in raw for word in _CONFIRM_NEGATIVE):
        return False
    if any(word in raw for word in _CONFIRM_BYPASS):
        return False
    return any(word in raw for word in _CONFIRM_POSITIVE)


async def _latest_user_turn(session_id: str | None, user_id: str | None) -> tuple[str, str]:
    """返回会话里最后一条用户消息的 (timestamp, content)；读不到返回空串。"""
    if not session_id:
        return "", ""
    try:
        from .memory import memory_store

        scoped_user_id = memory_store.scope_user_id(session_id, user_id)
        rows = await memory_store.get(session_id, limit=20, user_id=scoped_user_id)
    except Exception:  # noqa: BLE001 - 读不到历史时按未凭证处理（fail-closed）
        return "", ""
    for row in reversed(rows or []):
        if isinstance(row, dict) and str(row.get("role") or "") == "user":
            stamp = str(row.get("timestamp") or "").strip()
            content = str(row.get("content") or "")
            return stamp, content
    return "", ""


def _row_text(row: Any) -> str:
    """把会话记忆里的一条消息内容尽量还原成文本（兼容字符串与分段列表）。"""
    if not isinstance(row, dict):
        return ""
    content = row.get("content")
    if isinstance(content, str):
        return content
    if isinstance(content, list):
        parts: list[str] = []
        for item in content:
            if isinstance(item, str):
                parts.append(item)
            elif isinstance(item, dict):
                text = item.get("text") or item.get("content") or ""
                if isinstance(text, str):
                    parts.append(text)
        return "\n".join(parts)
    return ""


async def _latest_user_turn_with_prior_assistant(
    session_id: str | None, user_id: str | None
) -> tuple[str, str, str]:
    """返回最后一条用户消息的 (timestamp, content) 及紧邻其前的助手发言文本。

    读不到会话或找不到用户消息返回空串；找不到助手发言时第三项为空串（由上层 fail-closed）。
    """
    if not session_id:
        return "", "", ""
    try:
        from .memory import memory_store

        scoped_user_id = memory_store.scope_user_id(session_id, user_id)
        rows = await memory_store.get(session_id, limit=20, user_id=scoped_user_id)
    except Exception:  # noqa: BLE001 - 读不到历史时按未凭证处理（fail-closed）
        return "", "", ""
    latest_index = -1
    for index in range(len(rows or []) - 1, -1, -1):
        row = rows[index]
        if isinstance(row, dict) and str(row.get("role") or "") == "user":
            latest_index = index
            break
    if latest_index < 0:
        return "", "", ""
    user_row = rows[latest_index]
    stamp = str(user_row.get("timestamp") or "").strip()
    user_text = _row_text(user_row)
    prior_assistant = ""
    for index in range(latest_index - 1, -1, -1):
        row = rows[index]
        if isinstance(row, dict) and str(row.get("role") or "") == "assistant":
            prior_assistant = _row_text(row)
            break
    return stamp, user_text, prior_assistant


def _assistant_asked_for_action(prior_assistant: str, action: str) -> bool:
    """助手上一句是否确实在就这个破坏性动作向用户发问。"""
    text = (prior_assistant or "").strip()
    if not text:
        return False
    action_cues = _SINGLE_ACTION_ASSISTANT_CUES.get(action, ())
    if action_cues and not any(cue in text.lower() for cue in action_cues):
        return False
    return any(cue in text for cue in _ASSISTANT_ASK_CUES)


async def remember_preview(
    tool_name: str,
    action: str,
    target: str,
    *,
    session_id: str | None,
    user_id: str | None,
    result: Any = None,
) -> None:
    """在预检（不带 confirm）成功后记下当前用户消息时间戳，供下一回合校验。"""
    if not session_id or not target:
        return
    stamp, _ = await _latest_user_turn(session_id, user_id)
    if not stamp:
        return
    now = time.monotonic()
    _prune_expired(now)
    entry = {"turn_stamp": stamp, "created_at": now}
    pending_keys = [_pending_key(user_id, session_id, tool_name, action, target)]
    # 预检回执里可能带回解析后的真实 UUID（例如 model 传的是名称）；同时按它记一份，
    # 这样下一轮用 UUID 来确认也能对上。
    resolved = _resolved_target_from_result(result)
    if resolved and resolved.casefold() != target:
        pending_keys.append(
            _pending_key(user_id, session_id, tool_name, action, resolved.casefold())
        )
    redis_ok = False
    for key in pending_keys:
        _PENDING[key] = entry
        if await _save_pending_redis(key, stamp):
            redis_ok = True
    entry["redis_backed"] = redis_ok


def _resolved_target_from_result(result: Any) -> str:
    if not isinstance(result, dict):
        return ""
    data = result.get("data")
    if not isinstance(data, dict):
        return ""
    payload = data.get("result")
    if not isinstance(payload, dict):
        return ""
    for key in ("id", "teamId"):
        value = payload.get(key)
        if isinstance(value, str) and value.strip():
            return value.strip()
    return ""


async def clear_pending(
    tool_name: str,
    action: str,
    target: str,
    *,
    session_id: str | None,
    user_id: str | None,
) -> None:
    key = _pending_key(user_id, session_id, tool_name, action, target)
    _PENDING.pop(key, None)
    await _delete_pending_redis(key)


async def check_confirm(
    tool_name: str,
    action: str,
    target: str,
    *,
    session_id: str | None,
    user_id: str | None,
) -> dict[str, Any] | None:
    """confirm=true 之前的服务端校验；通过返回 None，否则返回结构化拒绝回执。"""
    now = time.monotonic()
    _prune_expired(now)

    def _deny(code: str, message: str, *, suggestion: str) -> dict[str, Any]:
        return {
            "ok": False,
            "tool": tool_name,
            "action": action,
            "error": {
                "code": code,
                "message": message,
                "retryable": False,
                "suggestion": suggestion,
            },
        }

    if not session_id or not user_id:
        return _deny(
            "CONFIRMATION_REQUIRED",
            "这次确认没有可校验的对话上下文，不能直接执行删除类动作。",
            suggestion=(
                "先不带 confirm 调一次拿预检摘要，把摘要给用户看；"
                "等用户下一条消息明确同意后再带 confirm=true 重试。"
            ),
        )

    key = _pending_key(user_id, session_id, tool_name, action, target)
    local_pending = _PENDING.get(key)
    redis_pending = await _load_pending_redis(key, now)
    if redis_pending is not None:
        # 多 worker 下以共享 Redis 为准（另一 worker 已消费会从这里消失）
        pending = redis_pending
    elif local_pending is not None and not local_pending.get("redis_backed"):
        pending = local_pending
    else:
        pending = None
    if not pending:
        return _deny(
            "CONFIRMATION_REQUIRED",
            "本轮还没有向用户展示预检摘要，不能直接确认执行。",
            suggestion=(
                "这一轮先不带 confirm 调一次，拿到预检摘要并原样告诉用户；"
                "等用户下一条消息明确同意后，下一轮再带 confirm=true。"
            ),
        )

    stamp, latest_text = await _latest_user_turn(session_id, user_id)
    if not stamp or stamp == str(pending.get("turn_stamp") or ""):
        return _deny(
            "CONFIRMATION_REQUIRED",
            "同一轮对话里不能用「刚预检完就确认」跳过用户确认。",
            suggestion=(
                "先把预检摘要告诉用户并停在这里；等用户下一条消息明确同意后再带 confirm=true。"
            ),
        )
    if not looks_like_confirmation(latest_text):
        return _deny(
            "USER_CONFIRMATION_NOT_CLEAR",
            "用户最新一条消息不是明确同意执行这个破坏性动作。",
            suggestion=(
                "把预检摘要再给用户看一眼，问清是否确认执行；用户明确说确认/同意后再带 confirm=true。"
            ),
        )
    return None


async def check_single_turn_confirmation(
    tool_name: str,
    action: str,
    target: str,
    *,
    session_id: str | None,
    user_id: str | None,
) -> dict[str, Any] | None:
    """单轮 confirm=true 动作的强校验：会话最新用户消息必须明确同意且不是催办绕过。"""
    detail = f"{action} {target}".strip()

    def _deny(code: str, message: str, suggestion: str) -> dict[str, Any]:
        return {
            "ok": False,
            "tool": tool_name,
            "action": action,
            "error": {
                "code": code,
                "message": message,
                "retryable": False,
                "suggestion": suggestion,
            },
        }

    if not session_id or not user_id:
        return _deny(
            "CONFIRMATION_REQUIRED",
            "这次操作没有可校验的对话上下文，不能凭模型自填确认直接执行。",
            "先向用户说明将执行什么并等用户明确回复确认/同意，再带 confirm=true 调用。",
        )
    stamp, latest_text, prior_assistant = await _latest_user_turn_with_prior_assistant(
        session_id, user_id
    )
    if not stamp:
        return _deny(
            "CONFIRMATION_REQUIRED",
            "读不到当前对话的用户消息，无法证明用户已经明确确认。",
            "先向用户说明将执行什么并等用户明确回复确认/同意，再带 confirm=true 调用。",
        )
    if not looks_like_confirmation(latest_text):
        return _deny(
            "USER_CONFIRMATION_NOT_CLEAR",
            f"用户最新一条消息没有明确确认执行（{detail}）。",
            "把要执行的内容与影响告诉用户，等用户下一条消息明确说确认/同意后再试；用户催办也不能跳过确认。",
        )
    if not _assistant_asked_for_action(prior_assistant, action):
        return _deny(
            "CONFIRMATION_REQUIRED",
            f"助手上一句没有就 {action} 向用户说明并询问，不能用用户回复别的问题时的「好的/确认」直接执行。",
            "先把要做的事和影响告诉用户并明确询问是否执行；等用户下一条消息针对这件事明确确认后再带 confirm=true 重试。",
        )
    return None


__all__ = [
    "CONFIRM_GATED_ACTIONS",
    "PENDING_TTL_SECONDS",
    "SINGLE_TURN_CONFIRM_ACTIONS",
    "check_confirm",
    "check_single_turn_confirmation",
    "clear_pending",
    "gated_action",
    "looks_like_confirmation",
    "remember_preview",
    "reset_pending",
    "single_turn_action",
]
