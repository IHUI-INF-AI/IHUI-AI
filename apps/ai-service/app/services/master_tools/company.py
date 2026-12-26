# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""总管智能体 · `company_ops` 工具（2026-12-26）。

一人公司总管统一入口：把十个部门的完整能力目录、财务/人事/流程待办真实进度、
今天先办与下一步落点，以及流程待办的列出/认领/结清，收进同一枚直连工具。
所有读写都走现有 API（不直连数据库），底层复用公司运营接口与 workflow-todos；
本工具不新造第二套部门数据或财务/人事逻辑。
"""

from __future__ import annotations

from typing import Any

from ...tools.api_ops_common import dispatch, fail

TOOL_NAME = "company_ops"

ACTION_VALUES = ["overview", "catalog", "todos_list", "todo_claim", "todo_resolve"]

INPUT_SCHEMA: dict[str, Any] = {
    "type": "object",
    "required": ["action"],
    "additionalProperties": False,
    "properties": {
        "action": {
            "type": "string",
            "enum": ACTION_VALUES,
            "description": "动作名：overview / catalog / todos_list / todo_claim / todo_resolve",
        },
        "query": {
            "type": "string",
            "maxLength": 200,
            "description": "catalog 搜索关键词，空格分隔多个词（按部门、能力、页面名、路径与执行通道全文匹配）",
        },
        "department": {
            "type": "string",
            "maxLength": 40,
            "description": "catalog 部门筛选：部门 id（如 finance/hr）、中文名（如 财务部）或代号（如 FIN）",
        },
        "limit": {"type": "integer", "minimum": 1, "maximum": 100, "default": 20},
        "offset": {"type": "integer", "minimum": 0, "default": 0},
        "todoId": {
            "type": "string",
            "maxLength": 64,
            "description": "todo_claim / todo_resolve 必填：要认领或结清的流程待办 id",
        },
        "assign": {
            "type": "boolean",
            "default": True,
            "description": "todo_claim 是否认领到自己；false 表示取消认领",
        },
        "status": {
            "type": "string",
            "enum": ["open", "resolved", "ignored", "all"],
            "description": "todos_list 的待办状态筛选（默认 open）；todo_resolve 只能传 resolved 或 ignored",
        },
        "severity": {
            "type": "string",
            "enum": ["blocker", "warn", "info"],
            "description": "todos_list 严重度筛选",
        },
        "sourceType": {
            "type": "string",
            "maxLength": 80,
            "description": "todos_list 来源类型筛选（如考勤/薪资流程的来源标识）",
        },
        "note": {
            "type": "string",
            "maxLength": 2000,
            "description": "todo_resolve 必填：处理说明，写清怎么处理或为什么忽略，不能留空",
        },
    },
}

DESCRIPTION = (
    "一人公司总管统一入口：统筹公司十大部门能力与当前真实运营进度。优先用它回答"
    "「公司现在怎么样 / 今天先办什么 / 十个部门都有什么能力 / AI 能接管哪些工作 / 流程待办有哪些」："
    "overview 返回十个部门完整目录概览（含每部门可调工具包与常用工具）、客户/账套/账期/下一步/截止日与进度、"
    "人事提醒、流程待办摘要、今天先办优先级与下一步落点（只读，先调它掌握全貌）；"
    "catalog 按关键词或部门检索完整能力目录（部门、章节、能力、页面、路径与执行通道），用于定位该去哪办；"
    "todos_list 列出流程待办（可按状态/严重度/来源筛选）；"
    "todo_claim 认领或取消认领一条待办（todoId 必填，默认认领到自己）；"
    "todo_resolve 结清或忽略一条待办（todoId + status=resolved|ignored + note 必填，必须用户明确确认后才能调用）。"
    "本工具只做盘点与流程待办管理，不替代具体专业动作：看清目录里的执行通道后，再按部门用 "
    "tool_pack（如 business 里的财务/人事/教务动作、ops 的派活与产物）或 agent_ops.dispatch 办理；"
    "涉及提交申报、扣款、对外发送或不可逆动作前必须先征得用户确认。"
)

_ALLOWED_ARGS = frozenset(INPUT_SCHEMA["properties"].keys()) - {"action"}

_ROUTES: dict[str, tuple[str, str]] = {
    "overview": ("GET", "/api/company/ops/overview"),
    "catalog": ("GET", "/api/company/ops/catalog"),
    "todos_list": ("GET", "/api/workflow-todos"),
    "todo_claim": ("POST", "/api/workflow-todos/:id/claim"),
    "todo_resolve": ("POST", "/api/workflow-todos/:id/resolve"),
}

_HINT = (
    "公司实时进度读取失败时先如实说明哪一项不可用（不要当成没有客户或没有待办）；"
    "部门能力走 catalog，具体办理按目录里的执行通道用 tool_pack 或 agent_ops。"
)


def _clean_text(value: Any) -> str:
    return value.strip() if isinstance(value, str) else ""


def _build_payload(action: str, arguments: dict[str, Any]) -> dict[str, Any]:
    """按动作白名单挑参数，跳过模型回填的空值/占位值。"""
    allowed: dict[str, frozenset[str]] = {
        "overview": frozenset(),
        "catalog": frozenset({"query", "department", "limit", "offset"}),
        "todos_list": frozenset({"status", "sourceType", "severity", "limit", "offset"}),
        "todo_claim": frozenset({"todoId", "assign"}),
        "todo_resolve": frozenset({"todoId", "status", "note"}),
    }
    keys = allowed.get(action, frozenset())
    payload: dict[str, Any] = {}
    for key in _ALLOWED_ARGS & keys:
        value = arguments.get(key)
        if value is None:
            continue
        if isinstance(value, str):
            value = value.strip()
            if not value:
                continue
        payload[key] = value
    if action in {"catalog", "todos_list"}:
        if "limit" not in payload:
            payload["limit"] = 20
        if "offset" not in payload:
            payload["offset"] = 0
    return payload


def validate_arguments(action: str, payload: dict[str, Any]) -> dict[str, Any] | None:
    """返回校验失败回执；通过则返回 None。"""
    if action not in _ROUTES:
        return fail(TOOL_NAME, "UNKNOWN_ACTION", f"未知动作，可用：{', '.join(ACTION_VALUES)}")
    if action in {"todo_claim", "todo_resolve"}:
        todo_id = _clean_text(payload.get("todoId"))
        if not todo_id:
            return fail(TOOL_NAME, "MISSING_TODO_ID", "需要指明要处理的流程待办")
    if action == "todo_claim" and "assign" not in payload:
        payload["assign"] = True
    if action == "todo_resolve":
        status = _clean_text(payload.get("status"))
        if status not in {"resolved", "ignored"}:
            return fail(TOOL_NAME, "INVALID_RESOLVE_STATUS", "结清状态只能是 resolved 或 ignored")
        if not _clean_text(payload.get("note")):
            return fail(TOOL_NAME, "MISSING_RESOLVE_NOTE", "结清或忽略待办必须填写处理说明")
    return None


class CompanyOpsTool:
    async def handle(self, arguments: dict[str, Any], *, user_id: str) -> dict[str, Any]:
        action = _clean_text(arguments.get("action"))
        payload = _build_payload(action, arguments)
        invalid = validate_arguments(action, payload)
        if invalid is not None:
            return invalid
        if action in {"todo_claim", "todo_resolve"}:
            payload["id"] = _clean_text(payload.pop("todoId", ""))
        return await dispatch(
            TOOL_NAME,
            {"action": action, "payload": payload, "__user_id": user_id},
            _ROUTES,
            hint=_HINT,
        )


company_ops_tool = CompanyOpsTool()
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
