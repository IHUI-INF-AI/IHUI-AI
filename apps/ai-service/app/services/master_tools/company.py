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
from .. import master_undo

TOOL_NAME = "company_ops"

ACTION_VALUES = [
    "overview",
    "catalog",
    "todos_list",
    "todo_claim",
    "todo_resolve",
    "workflows_list",
    "workflow_get",
    "workflow_create",
    "workflow_update",
    "workflow_delete",
    "workflow_trigger",
    "workflow_instances",
    "workflow_instance_get",
    "workflow_instance_tasks",
    "workflow_instance_logs",
    "workflow_instance_cancel",
    "workflow_instance_retry",
]

_WORKFLOW_STATUS_VALUES = ["pending", "running", "completed", "failed", "cancelled", "timeout"]
_TRIGGER_TYPE_VALUES = ["manual", "schedule", "event", "webhook"]

INPUT_SCHEMA: dict[str, Any] = {
    "type": "object",
    "required": ["action"],
    "additionalProperties": False,
    "properties": {
        "action": {
            "type": "string",
            "enum": ACTION_VALUES,
            "description": "动作名：概览/能力检索/待办管理/自定义自动化工作流与运行实例管理（完整枚举见 description）",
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
        "page": {"type": "integer", "minimum": 1, "default": 1},
        "pageSize": {"type": "integer", "minimum": 1, "maximum": 100, "default": 20},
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
            "enum": ["open", "resolved", "ignored", "all", *_WORKFLOW_STATUS_VALUES],
            "description": "todos_list 状态筛选（默认 open）；todo_resolve 只能 resolved/ignored；workflow_instances 可用 pending/running/completed/failed/cancelled/timeout",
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
        "workflowId": {
            "type": "string",
            "maxLength": 64,
            "description": "自定义自动化工作流 id：workflow_get/workflow_update/workflow_delete/workflow_trigger 必填；workflow_instances 可选作筛选（先用 workflows_list 查）",
        },
        "workflowName": {
            "type": "string",
            "maxLength": 128,
            "description": "workflow_create 必填：工作流名称；workflow_update 可选改名",
        },
        "description": {
            "type": "string",
            "maxLength": 2000,
            "description": "workflow_create/workflow_update 可选：工作流说明",
        },
        "triggerType": {
            "type": "string",
            "enum": _TRIGGER_TYPE_VALUES,
            "description": "workflow_create/workflow_update：触发方式（manual/schedule/event/webhook）",
        },
        "triggerConfig": {
            "type": "object",
            "additionalProperties": True,
            "description": "workflow_create/workflow_update：触发配置。定时(schedule)支持四种写法：固定间隔 {\"intervalMinutes\":15}（最小 1 分钟）、五段 cron {\"cron\":\"0 9 * * 1-5\"}、每日/每周定点 {\"hour\":9,\"minute\":0,\"dayOfWeek\":1}（周日 0/7，可省略 dayOfWeek）、单次 {\"at\":\"2026-12-31T09:00:00+08:00\"}；可附带 context 对象作为每次触发的固定上下文、timeout（毫秒）作为实例超时上限（超时由后台自动收口）",
        },
        "steps": {
            "type": "array",
            "minItems": 1,
            "maxItems": 100,
            "items": {"type": "object", "additionalProperties": True},
            "description": "workflow_create 必填、workflow_update 可选：步骤数组（至少一个步骤对象）",
        },
        "isActive": {
            "type": "boolean",
            "description": "workflow_update：启用（true）或停用（false）该自定义自动化",
        },
        "projectId": {
            "type": "string",
            "maxLength": 64,
            "description": "workflow_trigger 可选：关联项目 id",
        },
        "context": {
            "type": "object",
            "additionalProperties": True,
            "description": "workflow_trigger 可选：传给本次运行实例的上下文对象",
        },
        "instanceId": {
            "type": "string",
            "maxLength": 64,
            "description": "运行实例 id：workflow_instance_get/tasks/logs/cancel/retry 必填（先用 workflow_instances 查）",
        },
        "confirm": {
            "type": "boolean",
            "description": "workflow_trigger/workflow_delete/workflow_instance_cancel/workflow_instance_retry 必须用户明确确认后传 true；仅在工具层校验，不发给后端",
        },
    },
}

DESCRIPTION = (
    "一人公司总管统一入口：统筹公司十大部门能力、当前真实运营进度与自定义自动化。"
    "优先用它回答「公司现在怎么样 / 今天先办什么 / 十个部门都有什么能力 / AI 能接管哪些工作 / "
    "流程待办有哪些 / 我有哪些自定义自动化、跑得怎么样」："
    "overview 返回十个部门完整目录概览（含每部门可调工具包与常用工具）、公共资源入口（智能体市场/广场/插件市场/全部功能/设置）、客户/账套/账期/下一步/截止日与进度、"
    "人事提醒、流程待办摘要、本人自定义自动化数量/启停/最近运行实例、今天先办优先级与下一步落点（只读，先调它掌握全貌）；"
    "catalog 按关键词或部门检索完整能力目录（部门、章节、能力、页面、路径与执行通道），用于定位该去哪办；"
    "todos_list 列出流程待办（可按状态/严重度/来源筛选）；"
    "todo_claim 认领或取消认领一条待办（todoId 必填，默认认领到自己）；"
    "todo_resolve 结清或忽略一条待办（todoId + status=resolved|ignored + note 必填，必须用户明确确认后传 confirm=true 才能调用）；"
    "自定义自动化全套管理走这里（对接用户在 /workflows 页面看到的工作流）："
    "workflows_list 分页列出本人工作流；workflow_get 看工作流详情（含步骤）；"
    "workflow_create 创建工作流（workflowName + steps 必填，可选 description/triggerType/triggerConfig）；"
    "workflow_update 更新工作流（workflowId 必填，可改 workflowName/description/triggerType/triggerConfig/steps/isActive）；"
    "workflow_delete 删除工作流；workflow_trigger 手动触发一次工作流（可带 projectId/context）；"
    "workflow_instances 列出运行实例（可按 workflowId/status 筛选）；workflow_instance_get 看实例详情与任务；"
    "workflow_instance_tasks 看实例任务；workflow_instance_logs 看实例日志（分页）；"
    "workflow_instance_cancel 取消运行中实例；workflow_instance_retry 重试失败实例。"
    "workflow_delete/workflow_trigger/workflow_instance_cancel/workflow_instance_retry 必须用户明确确认后传 confirm=true 才能调用；"
    "todo_resolve 结清或忽略待办同样必须用户明确确认后传 confirm=true 才能调用；"
    "涉及提交申报、扣款、对外发送或不可逆动作前必须先征得用户确认。"
    "本工具只做盘点、流程待办与自定义自动化管理，不替代具体专业动作：看清目录里的执行通道后，再按部门用 "
    "tool_pack（如 business 里的财务/人事/教务动作、ops 的派活与产物）或 agent_ops.dispatch 办理。"
)

_ALLOWED_ARGS = frozenset(INPUT_SCHEMA["properties"].keys()) - {"action"}

_ROUTES: dict[str, tuple[str, str]] = {
    "overview": ("GET", "/api/company/ops/overview"),
    "catalog": ("GET", "/api/company/ops/catalog"),
    "todos_list": ("GET", "/api/workflow-todos"),
    "todo_claim": ("POST", "/api/workflow-todos/:id/claim"),
    "todo_resolve": ("POST", "/api/workflow-todos/:id/resolve"),
    "workflows_list": ("GET", "/api/workflows"),
    "workflow_get": ("GET", "/api/workflows/:id"),
    "workflow_create": ("POST", "/api/workflows"),
    "workflow_update": ("PATCH", "/api/workflows/:id"),
    "workflow_delete": ("DELETE", "/api/workflows/:id"),
    "workflow_trigger": ("POST", "/api/workflows/:id/trigger"),
    "workflow_instances": ("GET", "/api/workflows/instances"),
    "workflow_instance_get": ("GET", "/api/workflows/instances/:id"),
    "workflow_instance_tasks": ("GET", "/api/workflows/instances/:id/tasks"),
    "workflow_instance_logs": ("GET", "/api/workflows/instances/:id/logs"),
    "workflow_instance_cancel": ("POST", "/api/workflows/instances/:id/cancel"),
    "workflow_instance_retry": ("POST", "/api/workflows/instances/:id/retry"),
}

_CONFIRM_REQUIRED_ACTIONS = frozenset(
    {"workflow_trigger", "workflow_delete", "workflow_instance_cancel", "workflow_instance_retry", "todo_resolve"}
)

_HINT = (
    "公司实时进度读取失败时先如实说明哪一项不可用（不要当成没有客户或没有待办）；"
    "部门能力走 catalog，具体办理按目录里的执行通道用 tool_pack 或 agent_ops；"
    "自定义自动化先 workflows_list/overview 查清工作流，再对具体 workflowId/instanceId 操作；"
    "回执向用户说明时讲中文名称与状态，不念十六进制 id；触发/取消/重试/删除工作流与结清/忽略待办前必须用户明确确认。"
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
        "todo_resolve": frozenset({"todoId", "status", "note", "confirm"}),
        "workflows_list": frozenset({"page", "pageSize"}),
        "workflow_get": frozenset({"workflowId"}),
        "workflow_create": frozenset(
            {"workflowName", "description", "triggerType", "triggerConfig", "steps"}
        ),
        "workflow_update": frozenset(
            {
                "workflowId",
                "workflowName",
                "description",
                "triggerType",
                "triggerConfig",
                "steps",
                "isActive",
            }
        ),
        "workflow_delete": frozenset({"workflowId", "confirm"}),
        "workflow_trigger": frozenset({"workflowId", "projectId", "context", "confirm"}),
        "workflow_instances": frozenset({"workflowId", "status", "page", "pageSize"}),
        "workflow_instance_get": frozenset({"instanceId"}),
        "workflow_instance_tasks": frozenset({"instanceId"}),
        "workflow_instance_logs": frozenset({"instanceId", "page", "pageSize"}),
        "workflow_instance_cancel": frozenset({"instanceId", "confirm"}),
        "workflow_instance_retry": frozenset({"instanceId", "confirm"}),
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
    if action in {"workflows_list", "workflow_instances", "workflow_instance_logs"}:
        if "page" not in payload:
            payload["page"] = 1
        if "pageSize" not in payload:
            payload["pageSize"] = 20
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
    if action == "todos_list":
        status = _clean_text(payload.get("status"))
        if status and status not in {"open", "resolved", "ignored", "all"}:
            return fail(TOOL_NAME, "INVALID_TODO_STATUS", "待办状态只能是 open / resolved / ignored / all")
    if action == "todo_resolve":
        status = _clean_text(payload.get("status"))
        if status not in {"resolved", "ignored"}:
            return fail(TOOL_NAME, "INVALID_RESOLVE_STATUS", "结清状态只能是 resolved 或 ignored")
        if not _clean_text(payload.get("note")):
            return fail(TOOL_NAME, "MISSING_RESOLVE_NOTE", "结清或忽略待办必须填写处理说明")

    if action in {"workflow_get", "workflow_update", "workflow_delete", "workflow_trigger"}:
        if not _clean_text(payload.get("workflowId")):
            return fail(TOOL_NAME, "MISSING_WORKFLOW_ID", "需要指明要处理的自定义自动化工作流")
    if action in {
        "workflow_instance_get",
        "workflow_instance_tasks",
        "workflow_instance_logs",
        "workflow_instance_cancel",
        "workflow_instance_retry",
    }:
        if not _clean_text(payload.get("instanceId")):
            return fail(TOOL_NAME, "MISSING_INSTANCE_ID", "需要指明要处理的运行实例")
    if action == "workflow_instances":
        status = _clean_text(payload.get("status"))
        if status and status not in _WORKFLOW_STATUS_VALUES:
            return fail(
                TOOL_NAME,
                "INVALID_INSTANCE_STATUS",
                f"实例状态只能是 {' / '.join(_WORKFLOW_STATUS_VALUES)}",
            )
    if action in {"workflow_create", "workflow_update"}:
        if action == "workflow_create" and not _clean_text(payload.get("workflowName")):
            return fail(TOOL_NAME, "MISSING_WORKFLOW_NAME", "创建自定义自动化必须填写工作流名称")
        if action == "workflow_update" and not any(
            key in payload
            for key in ("workflowName", "description", "triggerType", "triggerConfig", "steps", "isActive")
        ):
            return fail(TOOL_NAME, "MISSING_WORKFLOW_FIELDS", "更新工作流至少要改一项内容或启停状态")
        trigger_type = _clean_text(payload.get("triggerType"))
        if trigger_type and trigger_type not in _TRIGGER_TYPE_VALUES:
            return fail(
                TOOL_NAME,
                "INVALID_TRIGGER_TYPE",
                f"触发方式只能是 {' / '.join(_TRIGGER_TYPE_VALUES)}",
            )
        if "triggerConfig" in payload and not isinstance(payload.get("triggerConfig"), dict):
            return fail(TOOL_NAME, "INVALID_TRIGGER_CONFIG", "触发配置必须是对象")
        if "steps" in payload:
            steps = payload.get("steps")
            if not isinstance(steps, list) or not steps:
                return fail(TOOL_NAME, "INVALID_WORKFLOW_STEPS", "步骤必须是非空数组，至少包含一个步骤")
            if len(steps) > 100:
                return fail(TOOL_NAME, "TOO_MANY_WORKFLOW_STEPS", "步骤最多 100 个")
    if action in _CONFIRM_REQUIRED_ACTIONS and payload.get("confirm") is not True:
        return fail(
            TOOL_NAME,
            "CONFIRM_REQUIRED",
            "该动作会触发运行、取消/重试实例、删除工作流或结清/忽略待办，必须用户明确确认后传 confirm=true 才能执行",
        )
    return None


class CompanyOpsTool:
    async def handle(
        self,
        arguments: dict[str, Any],
        *,
        user_id: str,
        session_id: str | None = None,
    ) -> dict[str, Any]:
        action = _clean_text(arguments.get("action"))
        payload = _build_payload(action, arguments)
        invalid = validate_arguments(action, payload)
        if invalid is not None:
            return invalid
        if action in {"todo_claim", "todo_resolve"}:
            payload["id"] = _clean_text(payload.pop("todoId", ""))
        elif action in {"workflow_get", "workflow_update", "workflow_delete", "workflow_trigger"}:
            payload["id"] = _clean_text(payload.pop("workflowId", ""))
        elif action in {
            "workflow_instance_get",
            "workflow_instance_tasks",
            "workflow_instance_logs",
            "workflow_instance_cancel",
            "workflow_instance_retry",
        }:
            payload["id"] = _clean_text(payload.pop("instanceId", ""))
        if action == "workflow_create":
            payload["name"] = _clean_text(payload.pop("workflowName", ""))
        elif action == "workflow_update" and "workflowName" in payload:
            payload["name"] = _clean_text(payload.pop("workflowName", ""))
        if action in _CONFIRM_REQUIRED_ACTIONS:
            payload.pop("confirm", None)
        result = await dispatch(
            TOOL_NAME,
            {"action": action, "payload": payload, "__user_id": user_id},
            _ROUTES,
            hint=_HINT,
        )
        await _record_company_manual_undo(
            user_id=user_id,
            session_id=session_id,
            action=action,
            payload=payload,
            result=result,
        )
        return result


_COMPANY_MANUAL_ACTIONS: dict[str, tuple[str, str, str]] = {
    "todo_claim": ("认领了流程待办", "去一人公司待办手动处理", "/company"),
    "todo_resolve": ("处理了流程待办", "去一人公司待办手动处理", "/company"),
    "workflow_create": ("新建了自动化流程", "去工作流自动化手动处理", "/workflows"),
    "workflow_update": ("修改了自动化流程", "去工作流自动化手动处理", "/workflows"),
    "workflow_delete": ("删除了自动化流程", "去工作流自动化手动处理", "/workflows"),
    "workflow_trigger": ("触发了自动化流程", "去工作流自动化手动处理", "/workflows"),
    "workflow_instance_cancel": ("取消了自动化流程实例", "去工作流自动化手动处理", "/workflows"),
    "workflow_instance_retry": ("重试了自动化流程实例", "去工作流自动化手动处理", "/workflows"),
}


async def _record_company_manual_undo(
    *,
    user_id: str,
    session_id: str | None,
    action: str,
    payload: dict[str, Any],
    result: Any,
) -> None:
    """一人公司待办与自定义自动化暂不能自动撤回：成功改动后记手动直达入口。"""
    mapping = _COMPANY_MANUAL_ACTIONS.get(action)
    if not mapping or not session_id or not isinstance(result, dict) or not result.get("ok"):
        return
    verb, label, href = mapping
    body = result.get("data") if isinstance(result.get("data"), dict) else result
    name = str(
        body.get("title")
        or body.get("name")
        or payload.get("title")
        or payload.get("name")
        or body.get("workflowName")
        or payload.get("workflowName")
        or body.get("id")
        or payload.get("id")
        or "这一项"
    )
    target_id = str(body.get("id") or payload.get("id") or "")
    await master_undo.record_manual_action(
        user_id=user_id,
        session_id=session_id,
        tool=TOOL_NAME,
        action=action,
        target_id=target_id,
        target_name=name,
        summary=f"{verb}「{name}」",
        manual_label=label,
        manual_href=href,
    )


company_ops_tool = CompanyOpsTool()
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
