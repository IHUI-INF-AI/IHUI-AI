# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""总管智能体 · `agent_registry` 工具（P3-04）。

十一个注册表动作，全部走 API 内部 `/ops`，不直连数据库；删除只创建审批，
不代替用户确认。返回统一信封 `{ok, action, data|error, meta}`，永不抛裸异常。
"""

from __future__ import annotations

import json
import os
import re
import time
import uuid
from typing import Any

import httpx

from ...core.internal_ticket import (
    InternalServiceCredentialError,
    internal_service_headers,
)

TOOL_NAME = "agent_registry"

ACTION_VALUES = [
    "list",
    "inspect",
    "create",
    "update",
    "clone",
    "disable",
    "enable",
    "rollback",
    "precheck_delete",
    "delete",
    "restore",
]

INPUT_SCHEMA: dict[str, Any] = {
    "type": "object",
    "required": ["action"],
    "additionalProperties": False,
    "properties": {
        "action": {"type": "string", "enum": ACTION_VALUES},
        "id": {"type": "string", "format": "uuid"},
        "name": {"type": "string", "pattern": "^[a-z0-9][a-z0-9_-]{0,31}$"},
        "displayName": {"type": "string", "maxLength": 100},
        "description": {"type": "string", "maxLength": 2000},
        "scope": {"type": "string", "enum": ["personal", "team"]},
        "teamId": {"type": "string", "format": "uuid"},
        "role": {"type": "string", "maxLength": 32},
        "systemPrompt": {"type": "string", "maxLength": 8000},
        "model": {"type": "string", "maxLength": 100},
        "temperature": {"type": "number", "minimum": 0, "maximum": 2},
        "maxTokens": {"type": "integer", "minimum": 1, "maximum": 200000},
        "tools": {"type": "array", "items": {"type": "string"}, "maxItems": 32},
        "skills": {"type": "array", "items": {"type": "string"}, "maxItems": 16},
        "permissions": {"type": "object"},
        "memoryPolicy": {"type": "object"},
        "budget": {"type": "object"},
        "concurrencyLimit": {"type": "integer", "minimum": 1, "maximum": 8},
        "isDispatchable": {"type": "boolean"},
        "metadata": {"type": "object"},
        "ifVersion": {"type": "integer", "minimum": 1},
        "targetVersion": {"type": "integer", "minimum": 1},
        "precheckToken": {"type": "string", "maxLength": 128},
        "reason": {"type": "string", "maxLength": 500},
        "includeVersions": {"type": "boolean", "default": False},
        "query": {"type": "string", "maxLength": 80},
        "status": {"type": "string", "enum": ["active", "disabled", "deleted"]},
        "mine": {"type": "boolean", "default": False},
        "limit": {"type": "integer", "minimum": 1, "maximum": 100, "default": 20},
        "cursor": {"type": "string", "maxLength": 256},
    },
}

DESCRIPTION = (
    "管理智能体定义：list/inspect/create/update/clone/disable/enable/rollback/"
    "precheck_delete/delete/restore。list 默认列出全部可见定义（个人、团队、系统内置），"
    "用户说能力词也能命中；只有用户原话明确说「只要我创建的」时才按回执里的 scope=personal 过滤回答，"
    "不要用 mine=true 把系统内置样例藏掉。回执带近 7 天与累计战绩 stats"
    "（runs7d/runsTotal/successRate/lastRunAt/lastRunStatus）。"
    "delete 只发起审批，不立即删除；不确定工具名先 inspect 内置样例。"
)

_ALLOWED_ARGS = frozenset(INPUT_SCHEMA["properties"].keys())

# list 摘要字段：description 必须留（总管的回答要能说清「这个智能体是干什么的」），
# 但只带前 200 字 —— 列表一次最多 100 条，全文会把上下文吃掉。
_LIST_SUMMARY_KEYS = (
    "id",
    "name",
    "displayName",
    "scope",
    "status",
    "role",
    "isBuiltin",
    "isDispatchable",
    "version",
    "updatedAt",
    "stats",
)
_LIST_DESCRIPTION_MAX = 200


def _list_summary(item: dict[str, Any]) -> dict[str, Any]:
    out = {key: item.get(key) for key in _LIST_SUMMARY_KEYS if key in item}
    description = str(item.get("description") or "").strip()
    if description:
        out["description"] = description[:_LIST_DESCRIPTION_MAX]
    return out

# 注册表的 name 是机器标识（^[a-z0-9][a-z0-9_-]{0,31}$），displayName 才是给人看的中文名。
# 2026-12-12 实测：用户说「帮我建一个打卡小助手」，模型把中文直接塞进 name、又漏了
# scope / systemPrompt，注册表回 VALIDATION_FAILED，总管只能转述「操作失败,请稍后重试」——
# 用户的原话是「新增」，功能等于没有。这里在工具层把这一步补全，不再把模型的小失误当用户错误。
_NAME_RE = re.compile(r"^[a-z0-9][a-z0-9_-]{0,31}$")

# 模型给数字/布尔/数组传字符串是 function call 的高频形态（实测 2026-12-12：
# temperature="0.7"、maxTokens="4000"、isDispatchable="true"、tools="web_search" 四型
# 全被注册表的严格 schema 判成 VALIDATION_FAILED，总管只能回「操作失败,请稍后重试」）。
# 纠偏放在工具层：能无歧义还原的就还原，还原不了就丢掉这一项，让必填校验自己去给可整改的错。
_DROP = object()
_NUMBER_KEYS = frozenset(
    ("temperature", "maxTokens", "limit", "concurrencyLimit", "ifVersion", "targetVersion")
)
_BOOL_KEYS = frozenset(("isDispatchable", "mine", "includeVersions"))
_ARRAY_KEYS = frozenset(("tools", "skills"))
_OBJECT_KEYS = frozenset(("permissions", "memoryPolicy", "budget", "metadata"))
_TRUE_WORDS = frozenset(("true", "1", "yes", "on"))
_FALSE_WORDS = frozenset(("false", "0", "no", "off"))

# create 用不到的字段（update/list 的版本号与游标）。模型实测会把 ifVersion 一并带上，
# 注册表严格的 positive() 直接判「参数 ifVersion 不合法」，整条创建被打回。
_CREATE_IGNORED_KEYS = frozenset(
    (
        "ifVersion",
        "targetVersion",
        "precheckToken",
        "runId",
        "definitionId",
        "runStatus",
        "afterSeq",
        "days",
        "sessionId",
        "offset",
        "cursor",
        "includeVersions",
        "query",
        "status",
        "mine",
        "limit",
    )
)


def _coerce_value(key: str, value: Any) -> Any:
    if key in _NUMBER_KEYS and isinstance(value, str):
        text = value.strip()
        if re.fullmatch(r"[+-]?\d+", text):
            return int(text)
        try:
            return float(text)
        except ValueError:
            return _DROP
    if key in _BOOL_KEYS and isinstance(value, str):
        text = value.strip().lower()
        if text in _TRUE_WORDS:
            return True
        if text in _FALSE_WORDS:
            return False
        return _DROP
    if key in _ARRAY_KEYS:
        if isinstance(value, str):
            return [value] if value.strip() else []
        if isinstance(value, list):
            return [item for item in value if isinstance(item, (str, int, float))]
    if key in _OBJECT_KEYS and isinstance(value, str):
        try:
            parsed = json.loads(value)
        except ValueError:
            return _DROP
        return parsed if isinstance(parsed, dict) else _DROP
    return value


def _slugify_agent_name(text: str) -> str:
    """英文/数字转 slug；纯中文等非 ASCII 名字退化成稳定可读的 agent-<8位>。"""
    ascii_part = re.sub(r"[^a-z0-9]+", "-", text.lower()).strip("-")
    if ascii_part:
        return (ascii_part[:32].rstrip("-") or "agent")
    return f"agent-{uuid.uuid4().hex[:8]}"


def _normalize_list(payload: dict[str, Any]) -> dict[str, Any]:
    """list 不把 `mine` 当硬过滤。

    2026-12-12 真实对话：用户问「现在有哪些智能体？」，模型自行传了
    `{action:list, mine:true}`，注册表只回 1 个个人定义，11 个系统内置
    （前端开发专家、架构师、总管本人等）全被藏掉，总管回答「只有 1 个」。
    系统内置是所有人共享的可用编制，不能因为模型猜了一个 mine 就消失；
    这里统一摘掉 mine，让回执带上全部可见定义，回答层再按 scope 区分归属。
    """
    if payload.get("action") != "list":
        return payload
    out = dict(payload)
    out.pop("mine", None)
    return out


def _normalize_create(payload: dict[str, Any]) -> dict[str, Any]:
    """create 的必填四项（scope/name/displayName/systemPrompt）就地补齐。

    边界：只在缺省或明显不合法时补；模型给了合法值一律不动。
    中文名挪进 displayName，name 重新生成 —— 这是唯一能让「说一句话就建好」成立的做法。
    """
    if payload.get("action") != "create":
        return payload
    out = {key: value for key, value in payload.items() if key not in _CREATE_IGNORED_KEYS}
    display = str(out.get("displayName") or "").strip()
    name = str(out.get("name") or "").strip()
    if name and not _NAME_RE.match(name):
        if not display:
            display = name[:100]
        name = ""
    if not name:
        name = _slugify_agent_name(display) if display else f"agent-{uuid.uuid4().hex[:8]}"
    if not display:
        display = name
    out["name"] = name[:32]
    out["displayName"] = display[:100]
    out.setdefault("scope", "personal")
    if not str(out.get("systemPrompt") or "").strip():
        desc = str(out.get("description") or "").strip()
        out["systemPrompt"] = f"你是{display}。" + (
            desc if desc else "按用户的要求完成分内工作：先给结论，再给必要的过程；不确定时先问一句。"
        )
    # 用户建智能体就是为了派活；建完落在「不可被派发」等于建了个摆设。
    out.setdefault("isDispatchable", True)
    # 个人智能体不需要 teamId；模型偶发会塞一个编造的 teamId（实测报
    # 「参数 teamId 不合法」把整条 create 打回）。scope 不是 team 时直接裁掉，
    # 属于 create 用不到的字段，不改变用户明确选择的 team 分支。
    if out.get("scope") != "team":
        out.pop("teamId", None)
    return out


def _api_base_url() -> str:
    override = os.environ.get("API_INTERNAL_BASE_URL", "").strip()
    if override:
        return override.rstrip("/")
    from ...core.config import settings

    return str(getattr(settings, "api_service_url", "http://localhost:8802")).rstrip("/")


def _legacy_secret() -> str:
    return (
        os.environ.get("AI_CALLBACK_SECRET", "").strip()
        or os.environ.get("INTERNAL_SERVICE_TOKEN", "").strip()
    )


class MasterToolError(Exception):
    def __init__(
        self,
        code: str,
        message: str,
        *,
        retryable: bool = False,
        details: dict[str, Any] | None = None,
        suggestion: str | None = None,
    ) -> None:
        super().__init__(message)
        self.code = code
        self.message = message
        self.retryable = retryable
        self.details = details or {}
        self.suggestion = suggestion


class AgentRegistryTool:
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
        payload = {"action": action}
        for key, value in arguments.items():
            if key in _ALLOWED_ARGS and key != "action" and value is not None:
                coerced = _coerce_value(key, value)
                if coerced is not _DROP:
                    payload[key] = coerced
        return payload

    async def handle(self, arguments: dict[str, Any], *, user_id: str) -> dict[str, Any]:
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
            payload = _normalize_create(_normalize_list(self._build_payload(arguments)))
            result = await self._post_ops(payload, user_id=user_id)
        except MasterToolError as error:
            return envelope(error=error)
        except (httpx.HTTPError, InternalServiceCredentialError, ValueError) as error:
            return envelope(
                error=MasterToolError(
                    "STORAGE_UNAVAILABLE",
                    f"注册表服务不可用: {error}",
                    retryable=True,
                )
            )

        if payload["action"] in {"delete"} and isinstance(result, dict):
            if str(result.get("status") or "") == "pending":
                return envelope(
                    error=MasterToolError(
                        "APPROVAL_REQUIRED",
                        "已生成删除审批，请在右侧卡片确认；不要重复发起",
                        details={
                            "approvalId": result.get("id"),
                            "impactHash": result.get("impactHash"),
                            "expiresAt": result.get("expiresAt"),
                        },
                        suggestion="等待用户点击确认；不要重复调用 delete",
                    )
                )
        if payload["action"] == "list" and isinstance(result, dict):
            raw_items = result.get("items")
            if not isinstance(raw_items, list):
                raw_items = result.get("list")
            items = raw_items if isinstance(raw_items, list) else []
            return envelope(
                data={
                    "total": result.get("total", len(items)),
                    "count": len(items),
                    "items": [_list_summary(item) for item in items if isinstance(item, dict)],
                    "nextCursor": result.get("nextCursor"),
                }
            )
        return envelope(data=result)

    async def _post_ops(self, payload: dict[str, Any], *, user_id: str) -> Any:
        headers = internal_service_headers(
            user_id,
            "agent-registry",
            legacy_token=_legacy_secret(),
        )
        async with httpx.AsyncClient(timeout=15.0, transport=self._transport) as client:
            response = await client.post(
                f"{self._base_url}/api/internal/agent-registry/ops",
                headers=headers,
                json=payload,
            )
        try:
            body = response.json()
        except ValueError as error:
            raise MasterToolError(
                "STORAGE_UNAVAILABLE",
                f"注册表响应不是 JSON (HTTP {response.status_code})",
                retryable=response.status_code >= 500,
            ) from error

        if response.status_code >= 400 or body.get("code") != 0:
            code = str(body.get("errorCode") or "AGENT_API_ERROR")
            raise MasterToolError(
                code,
                str(body.get("message") or f"注册表请求失败 HTTP {response.status_code}"),
                retryable=response.status_code >= 500,
                details={"httpStatus": response.status_code},
            )
        data = body.get("data")
        if not isinstance(data, dict) or "result" not in data:
            raise MasterToolError("STORAGE_UNAVAILABLE", "注册表响应缺少 data.result")
        return data["result"]


agent_registry_tool = AgentRegistryTool()
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
