# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""总管智能体 · `workspace_agents` 工具（2026-12-06；2026-12-11 补 update）。

工作台智能体（agents 表：带提示词/模型/市场的真实智能体）的对话面入口：
list 列出当前账号创建的智能体（含是否已接进派单面），
create 新建一个草稿（可带提示词与模型名，建完自动接进派单面），
update 改本体的名称/描述/提示词/模型（已接派单面的会同步定义，回执里 definition 标同步结果），
link 把已有的工作台智能体补接进派单面（建对应 agent_definitions，幂等），
delete 删除自己的智能体（两段式：先预检拿摘要并请用户二次确认，带 confirm=true 才真删；
结算记录在的一律拒删）。
上架仍不开放 —— 涉及市场可见性与定价，回工作台页面确认。
全部走 API 内部 `/ops`（scope = workspace-agents），不直连数据库，永不抛裸异常。
"""

from __future__ import annotations

import time
import uuid
from typing import Any

import httpx

from ...core.internal_ticket import (
    InternalServiceCredentialError,
    internal_service_headers,
)
from ...core.tool_argument_hygiene import coerce_schema_value
from .. import master_undo
from .registry import MasterToolError, _api_base_url, _legacy_secret, build_action_payload

TOOL_NAME = "workspace_agents"

ACTION_VALUES = ["list", "create", "update", "link", "delete"]

INPUT_SCHEMA: dict[str, Any] = {
    "type": "object",
    "required": ["action"],
    "additionalProperties": False,
    "properties": {
        "action": {"type": "string", "enum": ACTION_VALUES, "description": '动作名:list/create/update/link/delete'},
        "limit": {"type": "integer", "minimum": 1, "maximum": 100, "default": 20},
        "page": {"type": "integer", "minimum": 1, "default": 1},
        "keyword": {"type": "string", "maxLength": 80, "description": "list 时的名称/描述搜索关键词（可选）"},
        "status": {"type": "string", "maxLength": 20, "description": "list 时按状态过滤（如 active/disabled）"},
        "id": {"type": "string", "format": "uuid", "description": "工作台智能体 id（update/link/delete 必填；填名称时会自动解析）"},
        "name": {"type": "string", "minLength": 1, "maxLength": 100, "description": "智能体名称（create 必填，≤100 字）"},
        "description": {"type": "string", "maxLength": 2000, "description": "智能体简介（create/update 用）"},
        "agentPrompt": {"type": "string", "maxLength": 8000, "description": "智能体提示词（create/update 用，≤8000 字）"},
        "agentModel": {"type": "string", "maxLength": 100, "description": "使用的模型名（create/update 用）"},
        "confirm": {"type": "boolean", "description": "删除确认：delete 第一次不传只回预检摘要，用户明确同意后传 true 再调"},
    },
}

DESCRIPTION = (
    "管理自己的工作台智能体（带提示词与模型的真实智能体，市场里可见的那批）："
    "list 列出当前账号创建的（每条带 dispatchable 标记、对应定义名 definitionName 与派单定义 id definitionId；"
    "要用 agent_registry.inspect 看详情时传 definitionId，不要传本工具的条目 id），"
    "create 新建一个草稿（可带 agentPrompt 提示词与 agentModel 模型名，建完自动接进派单面），"
    "update 改本体字段（id 必填，也可填智能体名称自动解析；可改 name/description/agentPrompt/agentModel 中任意几项；"
    "已接派单面的会同步改对应定义，回执 definition.ok=false 表示本体已改、派单面没同步上，要如实转述），"
    "link 把已有智能体补接进派单面（建对应 agent_definitions，幂等，可重复调用），"
    "delete 删除自己的智能体（两段式：第一次不带 confirm 只回预检摘要，"
    "必须把摘要给用户看并得到明确同意后，才可带 confirm=true 再调一次；"
    "有结算记录的一律拒删，把原因转述给用户）。"
    "接进派单面后 agent_ops.dispatch 就能按 definitionName 给它派活。"
    "上架不开放，涉及市场可见性与定价，需回工作台页面确认。"
)

_ALLOWED_ARGS = frozenset(INPUT_SCHEMA["properties"].keys())


class WorkspaceAgentsTool:
    name = TOOL_NAME
    description = DESCRIPTION
    input_schema = INPUT_SCHEMA

    def __init__(
        self,
        *,
        base_url: str | None = None,
        transport: httpx.AsyncBaseTransport | None = None,
    ) -> None:
        self._base_url = (base_url or _api_base_url()).rstrip("/")
        self._transport = transport

    def _build_payload(self, arguments: dict[str, Any]) -> dict[str, Any]:
        action = str(arguments.get("action") or "").strip()
        if action not in ACTION_VALUES:
            raise MasterToolError(
                "WORKSPACE_AGENTS_ACTION_INVALID",
                f"未知 action: {action!r}",
                suggestion=f"可用 action: {', '.join(ACTION_VALUES)}",
            )
        if action == "create" and not str(arguments.get("name") or "").strip():
            raise MasterToolError(
                "WORKSPACE_AGENTS_NAME_REQUIRED",
                "create 必须提供 name",
                suggestion="先问用户新智能体叫什么；已有名字再调用",
            )
        if action == "link" and not str(arguments.get("id") or "").strip():
            raise MasterToolError(
                "WORKSPACE_AGENTS_ID_REQUIRED",
                "link 必须提供 id",
                suggestion="先用 list 拿到工作台智能体的 id 再 link",
            )
        if action == "update" and not str(arguments.get("id") or "").strip():
            raise MasterToolError(
                "WORKSPACE_AGENTS_ID_REQUIRED",
                "update 必须提供 id",
                suggestion="先用 list 拿到工作台智能体的 id，再带要改的字段调用",
            )
        if action == "delete" and not str(arguments.get("id") or "").strip():
            raise MasterToolError(
                "WORKSPACE_AGENTS_ID_REQUIRED",
                "delete 必须提供 id",
                suggestion="先用 list 拿到要删的智能体 id；第一次不带 confirm 拿预检摘要",
            )
        payload = build_action_payload(
            arguments,
            action=action,
            allowed_keys=_ALLOWED_ARGS,
            list_keys=frozenset(("limit", "page", "keyword", "status")),
            coerce=lambda key, value: coerce_schema_value(
                value, INPUT_SCHEMA["properties"].get(key)
            ),
        )
        return payload

    async def handle(
        self,
        arguments: dict[str, Any],
        *,
        user_id: str,
        session_id: str | None = None,
    ) -> dict[str, Any]:
        request_id = f"req_{uuid.uuid4().hex[:12]}"
        started = time.monotonic()

        def envelope(data: Any = None, error: MasterToolError | None = None) -> dict[str, Any]:
            body: dict[str, Any] = {
                "action": str(arguments.get("action") or ""),
                "meta": {
                    "requestId": request_id,
                    "durationMs": round((time.monotonic() - started) * 1000, 2),
                },
            }
            if error is not None:
                body["ok"] = False
                body["error"] = {
                    "code": error.code,
                    "message": error.message,
                    "retryable": error.retryable,
                    "details": error.details,
                    **({"suggestion": error.suggestion} if error.suggestion else {}),
                }
            else:
                body["ok"] = True
                body["data"] = data
            return body

        try:
            payload = self._build_payload(arguments)
            payload = await self._resolve_named_id(payload, user_id=user_id)
            result = await self._post_ops(payload, user_id=user_id)
        except MasterToolError as error:
            return envelope(error=error)
        except (httpx.HTTPError, InternalServiceCredentialError, ValueError) as error:
            return envelope(
                error=MasterToolError(
                    "STORAGE_UNAVAILABLE",
                    f"工作台智能体服务不可用: {error}",
                    retryable=True,
                )
            )

        action = str(payload.get("action") or "")
        mutated = action in {"create", "update", "link", "delete"} and not (
            isinstance(result, dict) and result.get("confirmRequired") is True
        )
        if mutated and session_id:
            body = result if isinstance(result, dict) else {}
            name = str(
                body.get("name")
                or body.get("displayName")
                or payload.get("name")
                or payload.get("displayName")
                or body.get("id")
                or payload.get("id")
                or "工作台智能体"
            )
            verb = {"create": "新建", "update": "修改", "link": "调整关联", "delete": "删除"}.get(
                action, "改动"
            )
            await master_undo.record_manual_action(
                user_id=user_id,
                session_id=session_id,
                tool="workspace_agents",
                action=action,
                target_id=str(body.get("id") or payload.get("id") or ""),
                target_name=name,
                summary=f"{verb}了工作台智能体「{name}」",
                manual_label="去工作台智能体手动处理",
                manual_href="/agent-workbench",
            )
        if payload["action"] == "list" and isinstance(result, dict):
            raw_items = result.get("items")
            items = raw_items if isinstance(raw_items, list) else []
            return envelope(
                data={
                    "total": result.get("total", len(items)),
                    "count": len(items),
                    # 2026-12-28：模型只看列表就凭名称/描述写「智能体说明书」并漏掉
                    # agent_registry.inspect；把下一步写进回执，避免拿概览冒充完整配置。
                    "note": (
                        "本列表只含工作台草稿概览，不含工具、模型、提示词等定义级配置；"
                        "要查看完整配置、写智能体说明书或体检，请用 definitionId 调 "
                        "agent_registry.inspect（或先 agent_registry.list 拿 inspectName）。"
                    ),
                    "items": [
                        {
                            key: item.get(key)
                            for key in (
                                "id",
                                "name",
                                "description",
                                "status",
                                "updatedAt",
                                "dispatchable",
                                "definitionName",
                                "definitionId",
                            )
                            if isinstance(item, dict) and key in item
                        }
                        for item in items
                        if isinstance(item, dict)
                    ],
                }
            )
        return envelope(data=result)

    async def _resolve_named_id(
        self, payload: dict[str, Any], *, user_id: str
    ) -> dict[str, Any]:
        """模型把智能体名字填进 id 时，先按名字查出唯一匹配的真实 id。"""
        action = str(payload.get("action") or "")
        raw_id = str(payload.get("id") or "").strip()
        if action not in {"update", "link", "delete"} or not raw_id:
            return payload
        try:
            uuid.UUID(raw_id)
            return payload
        except ValueError:
            pass
        listed = await self._post_ops(
            {"action": "list", "keyword": raw_id[:80], "limit": 50, "page": 1},
            user_id=user_id,
        )
        raw_items = listed.get("items") if isinstance(listed, dict) else None
        items = [item for item in raw_items if isinstance(item, dict)] if isinstance(raw_items, list) else []
        exact = [item for item in items if str(item.get("name") or "").strip() == raw_id]
        candidates = exact or (items if len(items) == 1 else [])
        if not candidates:
            names = [str(item.get("name") or "").strip() for item in items if item.get("name")]
            if names:
                raise MasterToolError(
                    "WORKSPACE_AGENTS_ID_AMBIGUOUS",
                    f"没找到完全同名的工作台智能体「{raw_id}」，相近的有: {'、'.join(names[:5])}",
                    suggestion="先用 list 查清要操作的那一个，再把它的 id 传进来",
                )
            raise MasterToolError(
                "WORKSPACE_AGENTS_AGENT_NOT_FOUND",
                f"没找到工作台智能体: {raw_id}",
                suggestion="先用 list 确认智能体名称和 id",
            )
        resolved_id = str(candidates[0].get("id") or "").strip()
        if not resolved_id:
            return payload
        return {**payload, "id": resolved_id}

    async def _post_ops(self, payload: dict[str, Any], *, user_id: str) -> Any:
        headers = internal_service_headers(
            user_id,
            "workspace-agents",
            legacy_token=_legacy_secret(),
        )
        async with httpx.AsyncClient(timeout=15.0, transport=self._transport) as client:
            response = await client.post(
                f"{self._base_url}/api/internal/workspace-agents/ops",
                headers=headers,
                json=payload,
            )
        try:
            body = response.json()
        except ValueError as error:
            raise MasterToolError(
                "STORAGE_UNAVAILABLE",
                f"工作台智能体响应不是 JSON (HTTP {response.status_code})",
                retryable=response.status_code >= 500,
            ) from error

        if response.status_code >= 400 or body.get("code") != 0:
            code = str(body.get("errorCode") or "WORKSPACE_AGENTS_API_ERROR")
            raise MasterToolError(
                code,
                str(body.get("message") or f"工作台智能体请求失败 HTTP {response.status_code}"),
                retryable=response.status_code >= 500,
                details={"httpStatus": response.status_code},
            )
        data = body.get("data")
        if not isinstance(data, dict) or "result" not in data:
            raise MasterToolError("STORAGE_UNAVAILABLE", "工作台智能体响应缺少 data.result")
        return data["result"]


workspace_agents_tool = WorkspaceAgentsTool()
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
