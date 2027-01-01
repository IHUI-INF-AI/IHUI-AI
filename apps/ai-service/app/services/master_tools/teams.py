# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""总管智能体 · `agent_teams` 工具（2026-12-08）。

协作团队（agent-teams）的对话面入口：团队本身（list / create / get /
add_member / remove_member / dissolve）+ 收件箱与产物转交（list_inbox /
send_message / discuss / mark_inbox_read / handoff）。与界面 `/api/agent-teams` 共用
同一份 `agentTeamService` 与归属判定，不另造语义。

边界如实：
- 这是「协作团队」——成员一起收发件箱、转交产物；和 `agent_ops` 的
  single/parallel/team 任务编排是两套东西，不混称。
- 成员增删与界面共用同一套接口；agent 成员传注册表 `agent_definitions.id`。
- handoff 需要 sha256：调用方给了就用；没给就按 artifactPath 本地算一次，
  算不出（文件不存在/不可读）直接报 ARTIFACT_NOT_FOUND，不编一个假摘要。
  产物路径必须落在 API 侧允许的转交根内，越界会被 403 挡回，如转述。
- 解散两段式：第一次不带 confirm 只回预检摘要，必须把摘要给用户看并得到
  明确同意后，才可带 confirm=true 再调一次。

全部走 API 内部 `/ops`（scope = agent-teams），不直连数据库，永不抛裸异常。
"""

from __future__ import annotations

import hashlib
import time
import uuid
from typing import Any

import httpx

from ...core.internal_ticket import (
    InternalServiceCredentialError,
    internal_service_headers,
)
from ...core.tool_argument_hygiene import coerce_schema_value
from ...core.tool_argument_hygiene import is_blank_tool_value as _is_blank_tool_value
from .. import master_undo
from .registry import MasterToolError, _api_base_url, _legacy_secret

TOOL_NAME = "agent_teams"

ACTION_VALUES = [
    "list",
    "create",
    "get",
    "team_tree",
    "broadcast_tree",
    "observability",
    "add_member",
    "remove_member",
    "dissolve",
    "list_inbox",
    "send_message",
    "discuss",
    "mark_inbox_read",
    "handoff",
]

INPUT_SCHEMA: dict[str, Any] = {
    "type": "object",
    "required": ["action"],
    "additionalProperties": False,
    "properties": {
        "action": {
            "type": "string",
            "enum": ACTION_VALUES,
            "description": "动作名:list/create/get/team_tree/broadcast_tree/observability/add_member/remove_member/dissolve/list_inbox/send_message/discuss/mark_inbox_read/handoff",
        },
        "teamId": {
            "type": "string",
            "maxLength": 64,
            "description": "团队 id（get/team_tree/broadcast_tree/add_member/remove_member/dissolve/list_inbox/send_message/discuss/mark_inbox_read/handoff 必填）",
        },
        "name": {"type": "string", "maxLength": 128, "description": "团队中文名（create 必填）"},
        "parentTeamId": {
            "type": "string",
            "maxLength": 64,
            "description": "上级团队 id（create 可选；给了就建成该团队的子团队，调用者须是上级团队 lead）",
        },
        "memberKind": {
            "type": "string",
            "description": "成员类型:agent 智能体、human 真人",
            "enum": ["agent", "human"],
        },
        "memberId": {
            "type": "string",
            "maxLength": 128,
            "description": "成员 id（agent 传智能体注册表 id，human 传用户 id）",
        },
        "role": {
            "type": "string",
            "description": "团队角色:lead 负责人、member 普通成员",
            "enum": ["lead", "member"],
        },
        "toMemberKind": {
            "type": "string",
            "description": "接收方类型:agent 智能体、human 真人",
            "enum": ["agent", "human"],
        },
        "toMemberId": {
            "type": "string",
            "maxLength": 128,
            "description": "接收方 id（agent 传智能体 id，human 传用户 id）",
        },
        "fromMemberKind": {
            "type": "string",
            "description": "发起方类型:agent 智能体、human 真人",
            "enum": ["agent", "human"],
        },
        "fromMemberId": {
            "type": "string",
            "maxLength": 128,
            "description": "发起方 id（handoff 可选，默认当前成员）",
        },
        "text": {
            "type": "string",
            "maxLength": 4000,
            "description": "消息/任务/广播正文（send_message、discuss、broadcast_tree 必填，≤4000 字）",
        },
        "entryId": {
            "type": "string",
            "maxLength": 64,
            "description": "收件箱条目 id（mark_inbox_read 必填）",
        },
        "artifactPath": {
            "type": "string",
            "maxLength": 1024,
            "description": "要转交的产物路径（handoff 必填）",
        },
        "sha256": {
            "type": "string",
            "maxLength": 64,
            "description": "产物摘要（可选，不传自动按路径计算）",
        },
        "idempotencyKey": {
            "type": "string",
            "maxLength": 128,
            "description": "幂等键（同一任务重复提交返回原结果，防重复启动）",
        },
        # send_message 后是否让收件智能体立刻执行（2026-12-08）。缺省只投递。
        "dispatch": {
            "type": "boolean",
            "description": "send_message 后是否让收件智能体立刻真实执行（默认 false 仅投递）",
        },
        # discuss 全队研讨轮数，缺省 2：第 1 轮各自产出，第 2 轮带着全队摘要接力。
        "rounds": {
            "type": "integer",
            "minimum": 1,
            "maximum": 2,
            "description": "discuss 轮数，缺省 2（1-2）",
        },
        "includeDissolved": {
            "type": "boolean",
            "description": "list 时是否包含已解散团队（默认 false）",
        },
        "limit": {
            "type": "integer",
            "minimum": 1,
            "maximum": 200,
            "description": "返回条数上限 1-200（默认 50）；单页最多 200 条，翻页用 nextCursor",
        },
        "cursor": {
            "type": "string",
            "maxLength": 512,
            "description": "翻页游标：传上一页结果里的 nextCursor 取下一页（get / list_inbox 支持）",
        },
        "windowSec": {
            "type": "integer",
            "minimum": 1,
            "maximum": 3600,
            "description": "观测窗口秒数 1-3600（observability 可选，默认 60）：吞吐与延迟按该窗口统计",
        },
        "confirm": {
            "type": "boolean",
            "description": "解散确认：dissolve 第一次不传只回预检摘要，用户明确同意后传 true 再调",
        },
    },
}

DESCRIPTION = (
    "管理你的「协作团队」（agent-teams）。团队本身：list 列出我所在的团队"
    "（默认只列进行中，includeDissolved=true 可回看已解散；同一账号可以同时有多个进行中团队，"
    "一个智能体也可以同时属于多个团队）；create 新建"
    "（name 是中文名；可选 parentTeamId 建成某个团队的子团队，调用者须是上级团队 lead）；get 看某个团队的"
    "成员与负责人；team_tree 看团队树（本团队的上级/层级/物化路径 + 直接子团队及各子团队在队人数）；"
    "broadcast_tree 沿团队树把一条消息（text）广播给整棵子树所有在队成员的收件箱"
    "（仅本团队 lead 可发；同一成员只投最浅层团队；可选 idempotencyKey 防重复；"
    "任一收件人未读已满会整体 429，不静默漏投）；"
    "observability 看整站协作运行快照（无需 teamId；可选 windowSec 1-3600 默认 60 秒）："
    "在线席位/总席位、消息吞吐与 P50/P95/P99 延迟、积压（消息表 pending/failed 与流待确认/滞后）、"
    "死信、流分片与消费者数；用户问「现在多少席位在线、消息有没有积压/死信、跑得顺不顺」时先调它，"
    "按回执数字如实回答，不编造；"
    "add_member 拉成员（agent 的 memberId 传智能体注册表里的 id，"
    "human 传用户 id；role 默认 member）；remove_member 移出成员（memberKind + "
    "memberId）；dissolve 解散（两段式：第一次不带 confirm 只回预检摘要，"
    "必须把摘要给用户看并得到明确同意后，才可带 confirm=true 再调一次）。"
    "get 查不到团队时会直接返回「没找到协作团队」的业务错误：照回执如实说找不到并提示用 list 核对，"
    "不要改称工具未注册/未授权/不可用，也不要改用 exec/run_mcp 重试同一个查询。"
    "团队通讯：list_inbox 看流水（给 toMemberKind + toMemberId 只看某人收件箱）；"
    "send_message 发一条（text 是正文，收件人必须是团队成员；dispatch=true 时收件智能体"
    "会立刻真实执行这条正文，并把它的回复写回你的收件箱——这是「派活」，不是只发消息）；"
    "discuss 召集全队智能体做自动研讨（text 是任务，teamId 必填；队内至少 2 个智能体才启动；"
    "默认 2 轮：第 1 轮各自独立产出，服务端汇总后第 2 轮带着全队摘要接力补位与交接；"
    "调用立即返回 pending，各成员回复会逐条写回你的收件箱，全部跑完后还会自动写回一条系统汇总"
    "（最终结论摘要，几轮几人几条回复），并同步写一条总管值班汇报（绑定 IM 会推送）；"
    "过一会儿用 list_inbox 查看结果；"
    "同一任务可带 idempotencyKey 防重复启动；可选 rounds 1-2）；"
    "mark_inbox_read "
    "把一条标成已读；handoff 把产物转交给成员（artifactPath + toMemberKind + "
    "toMemberId；sha256 不传则本地按路径自动算，产物必须在 API 允许的转交根内）。"
    "注意：这是成员协作/收件箱/产物转交的团队，不是 agent_ops 的任务编排团队。"
)

_ALLOWED_ARGS = frozenset(INPUT_SCHEMA["properties"].keys())

# 动作 → 真正有意义的字段。schema 是并集，这里逐个动作收窄：
# 不相关字段在发 HTTP 之前就丢掉，避免 create 顺手带上 text / confirm 这类噪声。
_ACTION_FIELDS: dict[str, frozenset[str]] = {
    "list": frozenset({"action", "includeDissolved", "limit"}),
    "create": frozenset({"action", "name", "parentTeamId"}),
    "get": frozenset({"action", "teamId", "limit", "cursor"}),
    "team_tree": frozenset({"action", "teamId"}),
    "broadcast_tree": frozenset(
        {"action", "teamId", "text", "idempotencyKey", "fromMemberKind", "fromMemberId"}
    ),
    "observability": frozenset({"action", "windowSec"}),
    "add_member": frozenset({"action", "teamId", "memberKind", "memberId", "role"}),
    "remove_member": frozenset({"action", "teamId", "memberKind", "memberId"}),
    "dissolve": frozenset({"action", "teamId", "confirm"}),
    "list_inbox": frozenset({"action", "teamId", "toMemberKind", "toMemberId", "limit", "cursor"}),
    "send_message": frozenset(
        {"action", "teamId", "toMemberKind", "toMemberId", "text", "idempotencyKey", "dispatch"}
    ),
    "discuss": frozenset({"action", "teamId", "text", "rounds", "idempotencyKey"}),
    "mark_inbox_read": frozenset({"action", "teamId", "entryId"}),
    "handoff": frozenset(
        {
            "action",
            "teamId",
            "toMemberKind",
            "toMemberId",
            "fromMemberKind",
            "fromMemberId",
            "artifactPath",
            "sha256",
            "idempotencyKey",
        }
    ),
}


def _sha256_of_file(path: str) -> str | None:
    """本地算 sha256；读不到返回 None（由调用方翻译成 ARTIFACT_NOT_FOUND）。"""
    try:
        digest = hashlib.sha256()
        with open(path, "rb") as handle:
            for chunk in iter(lambda: handle.read(65536), b""):
                digest.update(chunk)
        return digest.hexdigest()
    except OSError:
        return None


def _translate_missing_team_error(
    action: str, raw_team_id: str, error: MasterToolError
) -> MasterToolError:
    """把「teamId 不合法」翻译成人话「没找到协作团队」。

    2026-12-27 真实评测：用户问 team-not-exist-0001 的团队详情，API 对非 UUID
    返回 VALIDATION_FAILED「参数 teamId 不合法」，模型只转述参数不合法，没有
    按用户意图说「找不到这个团队」。查询详情(get)时，任何 400/404/校验失败都
    统一折算成 TEAM_NOT_FOUND，让模型直接说找不到并提示先 list 核对。
    """
    if action != "get" or not raw_team_id.strip():
        return error
    details = error.details if isinstance(error.details, dict) else {}
    http_status = str(details.get("httpStatus") or "")
    if (
        error.code in {"TEAM_NOT_FOUND", "AGENT_TEAM_NOT_FOUND"}
        or (
            error.code == "VALIDATION_FAILED"
            and ("teamId" in (error.message or "") or http_status in {"400", "404"})
        )
        or http_status == "404"
    ):
        return MasterToolError(
            "TEAM_NOT_FOUND",
            f"没找到协作团队：{raw_team_id}（不存在，或 id 格式不正确）",
            retryable=False,
            details={"httpStatus": details.get("httpStatus", 404), "teamId": raw_team_id},
            suggestion="用 agent_teams 的 list 查看你所在的团队，确认团队 id 是否写对",
        )
    return error


class AgentTeamsTool:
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
        payload: dict[str, Any] = {"action": action}
        allowed = _ACTION_FIELDS[action]
        for key, value in arguments.items():
            # 与 registry/ops/schedule 同一判据(core.tool_argument_hygiene):
            # 模型 strict 面填的 "None"/空串/全零 UUID 一律当「没给」。
            if key in _ALLOWED_ARGS and key in allowed and not _is_blank_tool_value(value):
                payload[key] = coerce_schema_value(value, INPUT_SCHEMA["properties"].get(key))

        if action == "handoff":
            artifact_path = str(payload.get("artifactPath") or "").strip()
            if not artifact_path:
                raise MasterToolError(
                    "AGENT_ACTION_INVALID",
                    "handoff 缺少 artifactPath",
                    suggestion="传要转交的产物文件路径（必须在 API 允许的转交根内）",
                )
            declared = str(payload.get("sha256") or "").strip()
            if declared:
                # 给了摘要就按声明传，API 会重算并比对；不一致会回 409。
                payload["sha256"] = declared.lower()
            else:
                actual = _sha256_of_file(artifact_path)
                if actual is None:
                    raise MasterToolError(
                        "ARTIFACT_NOT_FOUND",
                        f"读不到要转交的产物: {artifact_path}",
                        suggestion="确认路径存在且可读；只有允许根内的文件才能转交",
                    )
                payload["sha256"] = actual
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
            translated = _translate_missing_team_error(
                str(arguments.get("action") or ""),
                str(arguments.get("teamId") or ""),
                error,
            )
            return envelope(error=translated)
        except (httpx.HTTPError, InternalServiceCredentialError, ValueError) as error:
            return envelope(
                error=MasterToolError(
                    "STORAGE_UNAVAILABLE",
                    f"协作团队服务不可用: {error}",
                    retryable=True,
                )
            )

        await master_undo.record_team_change(
            user_id=user_id,
            session_id=session_id,
            payload=payload,
            result=result,
        )
        if payload["action"] == "list" and isinstance(result, dict):
            items = result.get("items")
            items = items if isinstance(items, list) else []
            return envelope(
                data={
                    "total": result.get("total", len(items)),
                    "count": len(items),
                    "items": [item for item in items if isinstance(item, dict)],
                }
            )
        if payload["action"] == "list_inbox" and isinstance(result, dict):
            entries = result.get("entries")
            entries = entries if isinstance(entries, list) else []
            data: dict[str, Any] = {
                "total": result.get("total", len(entries)),
                "count": len(entries),
                "entries": [entry for entry in entries if isinstance(entry, dict)],
            }
            # AT6-P1-01：收件箱改游标分页，把下一页游标原样交给模型，方便继续翻页
            if result.get("nextCursor"):
                data["nextCursor"] = result["nextCursor"]
            return envelope(data=data)
        return envelope(data=result)

    async def _post_ops(self, payload: dict[str, Any], *, user_id: str) -> Any:
        headers = internal_service_headers(
            user_id,
            "agent-teams",
            legacy_token=_legacy_secret(),
        )
        async with httpx.AsyncClient(timeout=15.0, transport=self._transport) as client:
            response = await client.post(
                f"{self._base_url}/api/internal/agent-teams/ops",
                headers=headers,
                json=payload,
            )
        try:
            body = response.json()
        except ValueError as error:
            raise MasterToolError(
                "STORAGE_UNAVAILABLE",
                f"协作团队服务响应不是 JSON (HTTP {response.status_code})",
                retryable=response.status_code >= 500,
            ) from error

        if response.status_code >= 400 or body.get("code") != 0:
            code = str(body.get("errorCode") or "AGENT_API_ERROR")
            raise MasterToolError(
                code,
                str(body.get("message") or f"协作团队服务请求失败 HTTP {response.status_code}"),
                retryable=response.status_code >= 500,
                details={"httpStatus": response.status_code},
            )
        data = body.get("data")
        if not isinstance(data, dict) or "result" not in data:
            raise MasterToolError("STORAGE_UNAVAILABLE", "协作团队服务响应缺少 data.result")
        return data["result"]


agent_teams_tool = AgentTeamsTool()
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
