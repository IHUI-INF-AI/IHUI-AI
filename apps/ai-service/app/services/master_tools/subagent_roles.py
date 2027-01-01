# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""总管智能体 · `subagent_roles` 工具（2026-12-06）。

子智能体「自定义角色」的对话面入口：list / create / update / delete。
与界面 `/api/subagents/roles/custom` 走同一份服务端存储与归属判定，不另造语义。

边界如实：角色自 2026-12-07 起落 Postgres（`subagent_custom_roles`），
多实例共享、重启不丢；删除是两段式预检 + 确认，删除后不可恢复。
工具描述与答复都要按这条事实说话，不得再说成"进程内 Map / 重启即失"。

全部走 API 内部 `/ops`（scope = subagent-roles），不直连数据库，永不抛裸异常。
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

TOOL_NAME = "subagent_roles"

ACTION_VALUES = ["list", "create", "update", "delete"]

INPUT_SCHEMA: dict[str, Any] = {
    "type": "object",
    "required": ["action"],
    "additionalProperties": False,
    "properties": {
        "action": {"type": "string", "enum": ACTION_VALUES, "description": '动作名:list/create/update/delete'},
        "id": {"type": "string", "maxLength": 64, "description": "角色 id（update/delete 必填）"},
        "role": {"type": "string", "maxLength": 64, "description": "角色技术名（create 必填，小写字母/数字/-/_，同账号唯一）"},
        "displayName": {"type": "string", "maxLength": 128, "description": "角色中文名（create/update 用）"},
        "systemPrompt": {"type": "string", "maxLength": 8000, "description": "角色工作说明（create/update 用，≤8000 字）"},
        "skills": {"type": "array", "items": {"type": "string"}, "maxItems": 50, "description": "技能名数组（可选，最多 50 个）"},
        "recommendedTasks": {"type": "array", "items": {"type": "string"}, "maxItems": 50, "description": "推荐任务数组（可选，最多 50 个）"},
        "confirm": {"type": "boolean", "description": "删除确认：delete 第一次不传只回预检摘要，用户明确同意后传 true 再调"},
    },
}

DESCRIPTION = (
    "管理你的子智能体「自定义角色」（给 dispatch 里的下属用的角色卡）："
    "list 列出当前账号创建的角色；"
    "create 新建（role 是技术名，只能小写字母/数字/-/_，同一账号内唯一；"
    "displayName 是中文名；systemPrompt 是这个角色怎么干活的说明；"
    "skills 与 recommendedTasks 可留空）；"
    "update 改动已有角色（要带 id，字段按需给全）；"
    "delete 删除（两段式：第一次不带 confirm 只回预检摘要，"
    "必须把摘要给用户看并得到明确同意后，才可带 confirm=true 再调一次）。"
    "重要边界：角色落 Postgres（subagent_custom_roles），多实例共享、重启不丢，"
    "可以按长期资产承诺；删除两段式、删后不可恢复。"
)

_ALLOWED_ARGS = frozenset(INPUT_SCHEMA["properties"].keys())


class SubagentRolesTool:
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
                "AGENT_ACTION_INVALID",
                f"未知 action: {action!r}",
                suggestion=f"可用 action: {', '.join(ACTION_VALUES)}",
            )
        payload = build_action_payload(
            arguments,
            action=action,
            allowed_keys=_ALLOWED_ARGS,
            list_keys=frozenset(("query", "limit")),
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
            result = await self._post_ops(payload, user_id=user_id)
        except MasterToolError as error:
            return envelope(error=error)
        except (httpx.HTTPError, InternalServiceCredentialError, ValueError) as error:
            return envelope(
                error=MasterToolError(
                    "STORAGE_UNAVAILABLE",
                    f"角色服务不可用: {error}",
                    retryable=True,
                )
            )

        action = str(payload.get("action") or "")
        mutated = action in {"create", "update", "delete"} and not (
            isinstance(result, dict) and result.get("confirmRequired") is True
        )
        if mutated and session_id:
            body = result if isinstance(result, dict) else {}
            name = str(
                body.get("displayName")
                or body.get("role")
                or payload.get("displayName")
                or payload.get("role")
                or body.get("id")
                or payload.get("id")
                or "子智能体角色"
            )
            verb = {"create": "新建", "update": "修改", "delete": "删除"}.get(action, "改动")
            await master_undo.record_manual_action(
                user_id=user_id,
                session_id=session_id,
                tool="subagent_roles",
                action=action,
                target_id=str(body.get("id") or payload.get("id") or ""),
                target_name=name,
                summary=f"{verb}了子智能体角色「{name}」",
                manual_label="去子智能体角色手动处理",
                manual_href="/subagents",
            )
        if payload["action"] == "list" and isinstance(result, dict):
            items = result.get("items")
            items = items if isinstance(items, list) else []
            return envelope(
                data={
                    "total": result.get("total", len(items)),
                    "count": len(items),
                    "items": [
                        {
                            key: item.get(key)
                            for key in (
                                "id",
                                "role",
                                "displayName",
                                "skills",
                                "recommendedTasks",
                                "updatedAt",
                            )
                            if isinstance(item, dict) and key in item
                        }
                        for item in items
                        if isinstance(item, dict)
                    ],
                    # 2026-12-07 起角色落 Postgres（subagent_custom_roles），不再是进程内 Map
                    "persistence": "database",
                }
            )
        return envelope(data=result)

    async def _post_ops(self, payload: dict[str, Any], *, user_id: str) -> Any:
        headers = internal_service_headers(
            user_id,
            "subagent-roles",
            legacy_token=_legacy_secret(),
        )
        async with httpx.AsyncClient(timeout=15.0, transport=self._transport) as client:
            response = await client.post(
                f"{self._base_url}/api/internal/subagent-roles/ops",
                headers=headers,
                json=payload,
            )
        try:
            body = response.json()
        except ValueError as error:
            raise MasterToolError(
                "STORAGE_UNAVAILABLE",
                f"角色服务响应不是 JSON (HTTP {response.status_code})",
                retryable=response.status_code >= 500,
            ) from error

        if response.status_code >= 400 or body.get("code") != 0:
            code = str(body.get("errorCode") or "AGENT_API_ERROR")
            raise MasterToolError(
                code,
                str(body.get("message") or f"角色服务请求失败 HTTP {response.status_code}"),
                retryable=response.status_code >= 500,
                details={"httpStatus": response.status_code},
            )
        data = body.get("data")
        if not isinstance(data, dict) or "result" not in data:
            raise MasterToolError("STORAGE_UNAVAILABLE", "角色服务响应缺少 data.result")
        return data["result"]


subagent_roles_tool = SubagentRolesTool()
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
