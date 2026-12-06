# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 商用须遵守 LICENSE（源码开放；生产使用与对外服务需商业授权）。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""计划器工具策略(单一真相源)。

`run_tool_plan` 的只读白名单、别名归一和“写步骤是否已获用户批准”的上下文
都收在这里。路由层只负责装配,执行内核只负责问策略,避免两处各抄一份判据
(AGENTS §0.6)。写计划不是“模型自己说可以就可以”:宿主在 `_execute_single`
里对含写步骤的计划发起一次审批,批准后只在本轮工具执行的上下文里置位,
模型无法从 parameters 里伪造这个位。
"""

from __future__ import annotations

from collections.abc import Iterator
from contextlib import contextmanager
from contextvars import ContextVar
from typing import Any

# 模型常把 Unix 习惯名写进计划步骤;只做只读、无损的别名归一,且必须目标在
# 当前会话可见面内才替换。bash/sh 等不映射,避免把高危意图洗成安全工具。
PLAN_TOOL_ALIASES: dict[str, str] = {
    "ls": "list_files",
    "dir": "list_files",
    "list_dir": "list_files",
    "list_directory": "list_files",
    "cat": "read_file",
    "read": "read_file",
    "type": "read_file",
    "head": "read_file",
    "grep": "file_search",
    "find": "file_search",
    # 2026-12-06:OpenAI/Claude 生态的惯用名 `web_search` 与本仓注册名 `search_web`
    # 词序相反,模型写前者是常态;而 `web_search` 已被 `_MODEL_HIDDEN_TOOL_ALIASES`
    # 从模型清单面隐藏(两枚同义件只留一枚),于是计划器按"不在会话可见面"整份拒掉:
    # `TOOL_NOT_VISIBLE: step[0] 工具不在当前会话可见面: web_search`。
    # 收口到真名后计划可执行(dispatch 层两枚都可达,收口只改名字不改能力)。
    "web_search": "search_web",
}

# run_tool_plan 的“只读”承诺必须在执行前真的守住:此前只挡了高危名单,
# 财务/人事动作型工具不在高危名单里,模型仍可经计划器一次改多笔账。
# 这里用保守白名单,新增只读工具必须显式登记;写工具、生成工具、外发工具
# 一律不进来,要写必须由宿主审批后走本模块的写计划分支。
PLAN_READ_ONLY_PREFIXES: tuple[str, ...] = (
    "list_",
    "read_",
    "get_",
    "query_",
    "search_",
    "hr_my_",
    "edu_my_",
    # 2026-12-06:教育读面的一族前缀。此前只有 edu_list_arrears / edu_payment_summary
    # 两枚进了下面的精确表,edu_list_students 等 6 枚不匹配任何前缀 ⇒ 被当成"非只读",
    # 于是一份纯读计划也触发整份计划审批,评测里表现为 Approval timeout(60s 无人点)。
    # 写面 6 枚是 edu_send_* / edu_create_* / edu_approve_* / edu_reject_*,均不以
    # edu_list_ 开头,放这个前缀不会把写工具误判成只读。
    "edu_list_",
)
PLAN_READ_ONLY_EXACT: frozenset[str] = frozenset(
    {
        "file_search",
        "session_search",
        "web_search",
        "image_search",
        "vision_analyze",
        "browser_navigate",
        "browser_screenshot",
        "browser_extract_dom",
        "browser_get_attribute",
        "browser_console_messages",
        "browser_network_requests",
        "browser_list_tabs",
        "browser_get_page_info",
        "browser_wait_for_element",
        "parse_document",
        "document_tables",
        "sheet_formula_eval",
        "sheet_formula_validate",
        "knowledge_lookup",
        "context_recall",
        "inspect_codebase",
        "bg_task_status",
        "workflow_instance_status",
        "todo_read",
        "social_insurance_calc",
        # 2026-12-06:与 social_insurance_calc 同族的纯计算工具,当时只登记了前者。
        # 后果是「个税专项附加 + 社保」这类纯算数计划被判含非只读步骤 ⇒ 整份计划进审批
        # ⇒ 60 秒无人点 ⇒ Approval timeout(评测 task-fin-tax-social 就卡在这)。
        # 它只读 employees/period 入参、输出明细到 tmp/artifacts,不改任何业务状态,
        # 与 generate_chart(同在 READONLY_TOOLS)同档。
        "special_deduction_calc",
        "edu_list_arrears",
        "edu_payment_summary",
    }
)

# 只在宿主完成一次针对整份计划的审批后置位;默认 False 是 fail-closed。
_PLAN_WRITE_APPROVED: ContextVar[bool] = ContextVar(
    "ihui_plan_write_approved", default=False
)


def is_read_only(name: str) -> bool:
    """工具是否在计划器的只读白名单内。未知工具按不可读处理。"""
    return name in PLAN_READ_ONLY_EXACT or name.startswith(PLAN_READ_ONLY_PREFIXES)


def canonical_plan_tool_name(name: str, scope: set[str]) -> str:
    """把模型常见的只读工具写法收口成真实工具名。

    只处理两类:精确别名(ls→list_files)和「元工具:...:只读工具」拼接名。
    拼接名只接受只读前缀,避免把 `tool_search:delete_*` 洗成可执行写操作。
    """
    if name in scope:
        return name
    alias = PLAN_TOOL_ALIASES.get(name.lower())
    if alias and alias in scope:
        return alias
    if ":" in name:
        tail = name.rsplit(":", 1)[-1].strip()
        if tail in scope and tail.startswith(
            (
                "list_",
                "read_",
                "get_",
                "query_",
                "search_",
                "file_search",
                "session_search",
                "hr_my_",
                "edu_my_",
                "social_insurance_calc",
            )
        ):
            return tail
    return name


def plan_steps(args: dict[str, Any]) -> list[dict[str, Any]]:
    """取出计划步骤;形状不对返回空表(执行器会自己报 INVALID_PLAN)。"""
    raw = args.get("steps")
    return [step for step in raw if isinstance(step, dict)] if isinstance(raw, list) else []


def plan_has_write_steps(args: dict[str, Any], scope: set[str] | None = None) -> bool:
    """计划里是否含“非只读”步骤。

    这是宿主审批的触发判据:模型可以在计划里混入 `finance_ledger_ops` 这类
    业务写工具,任何一枚不走只读白名单就必须先让用户看见整份计划并批准。
    别名归一时若拿不到 scope,按原始名判;未知名字保守按写处理。
    """
    for step in plan_steps(args):
        name = str(step.get("tool") or "").strip()
        if scope is not None:
            name = canonical_plan_tool_name(name, scope)
        if not is_read_only(name):
            return True
    return False


def plan_requires_user_approval(
    args: dict[str, Any],
    scope: set[str],
    *,
    approval_enabled: bool,
    permission_mode: str,
    policy: str | None,
) -> bool:
    """宿主是否应就这份计划发起一次人工审批。

    只在“含写步骤 + 审批可用 + 未显式 bypass/never/deny”时返回 True。
    返回 False 不代表写计划会执行:执行器仍会因为没有批准位而 fail-closed。
    """
    if not plan_has_write_steps(args, scope):
        return False
    if not approval_enabled:
        return False
    if permission_mode == "bypassPermissions":
        return False
    return policy not in {"never", "deny"}


def plan_write_approved() -> bool:
    """本轮工具执行是否已拿到整份计划的用户批准。"""
    return _PLAN_WRITE_APPROVED.get()


@contextmanager
def plan_write_approval() -> Iterator[None]:
    """只在已批准的 `run_tool_plan` 执行窗口内置位,退出即复位。"""
    token = _PLAN_WRITE_APPROVED.set(True)
    try:
        yield
    finally:
        _PLAN_WRITE_APPROVED.reset(token)
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
