# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""总管统一工具包：用一个入口接入全量项目工具，不把全部 schema 全塞进提示词。

背景：豆包网页文本协议在多工具 schema 下会拒绝调用；总管直接挂全部工具不可行。
本工具按 pack 暴露高频能力，并用 search/all 兜底全量目录；任何已注册本地工具都能
通过本入口被发现和调用，实际执行仍走 mcp_server.call_tool，因此权限矩阵、身份注入、
审批和审计与普通工具完全同源。
"""

from __future__ import annotations

import json
from typing import Any

from ..tool_display_names import TOOL_LABEL_TO_CODE

DESCRIPTION = (
    "总管统一工具包：统一发现、调用、管理本项目全部已注册工具能力（本地工具与后端接口桥、AI服务接口桥、"
    "连接器、飞书/办公技能、页面与界面桥等外部桥接工具），新增工具自动可被总管调用，不需要用户记工具名。"
    "action=list 查看工具包；action=search 按关键词（空格分隔，匹配工具名/说明/所属包）检索全部工具；"
    "action=schema 查看某个工具的参数（传 pack=all 可列出全部工具名）；"
    "action=call 执行工具：pack 可省略，工具属于某个包会自动路由，未归入具名包的已注册工具自动走全量目录；arguments 是参数对象。"
    "pack 包含 code(读写/命令/git/测试/沙箱 Python/后台命令/长驻终端)、"
    "search(AIHOT/搜索/抓取/截图/知识库/抖音账号)、content(内容/报告/图表)、"
    "document(文档解析/表格)、media(图片/视频/音乐/语音/视觉/批量图片/视频剪辑/字幕)、"
    "office(工作簿/公式)、canvas(无限画布全权限:项目/节点/连线/排版/生图生视频)、"
    "browser(浏览器自动化/桌面端内置浏览器)、computer(桌面观察/操作/标注/会话控制)、"
    "productivity(待办/日程/协作/业务表单)、publish(发布草稿与账号)、"
    "business(财务/HR/教务/助教)、data(数据库/表格/图表)、"
    "ops(编排/工作流/产物/批量调用工具)，以及 all(全量目录)。"
    "全站后端业务接口用 api_endpoints_search 搜索、api_endpoint_call 调用；"
    "AI 服务自身接口用 ais_endpoints_search 搜索、ais_endpoint_call 调用；"
    "用户已授权连接器用 connector_capabilities / connector_call_read / connector_write_capabilities / connector_call_write；"
    "这些外部桥接工具同样用 action=search 搜关键词发现，并可省略 pack 直接 call。高危工具仍走 admin 角色矩阵，"
    "普通用户会被底座拒绝。"
)

PACKS: dict[str, tuple[str, ...]] = {
    "code": (
        "read_file",
        "write_file",
        "file_edit",
        "apply_patch_set",
        "list_files",
        "file_search",
        "search_codebase",
        "index_codebase",
        "investigate_codebase",
        "analyze_code",
        "render_repo_tree",
        "run_command",
        "run_command_background",
        "bg_command_output",
        "run_python",
        "terminal",
        "terminal_open",
        "terminal_send",
        "terminal_read",
        "terminal_signal",
        "terminal_close",
        "terminal_list",
        "sandbox_session",
        "run_in_background",
        "bg_task_status",
        "git_operations",
        "generate_test",
        "notebook_edit",
        "get_diagnostics",
        "init_agents_md",
        "resolve_conflict",
        "review_pr",
        "read_project_rule",
        "list_project_rules",
        "list_symbol_definitions",
        "find_import_edges",
        "auto_rebuild_codebase",
    ),
    "search": (
        "aihot_search",
        "search_web",
        "web_search",
        "fetch_url",
        "fetch_readable",
        "extract_web",
        "crawl_site",
        "screenshot_url",
        "map_site",
        "knowledge_lookup",
        "search_knowledge",
        "extract_knowledge_cards",
        "export_knowledge",
        "read_douyin_account",
    ),
    "content": (
        "generate_content",
        "rewrite_content",
        "generate_titles",
        "generate_script",
        "translate_content",
        "generate_lesson_plan",
        "generate_report",
        "generate_chart",
        "summarize_artifacts",
        "parse_document",
    ),
    "document": (
        "parse_document",
        "document_tables",
        "extract_document_assets",
        "extract_web",
        "summarize_artifacts",
        "generate_report",
    ),
    "media": (
        "image_search",
        "image_generation",
        "image_edit",
        "edit_image_basic",
        "image_batch",
        "read_image",
        "vision_analyze",
        "video_generation",
        "video_edit",
        "subtitle_add",
        "music_generation",
        "voice_tts",
        "audio_transcription",
    ),
    "office": (
        "workbook_open",
        "workbook_read_range",
        "workbook_write_cells",
        "workbook_close",
        "sheet_formula_eval",
        "sheet_formula_validate",
        "document_tables",
        "generate_chart",
    ),
    "browser": (
        "browser_navigate",
        "browser_click_element",
        "desktop_browser",
        "browser_type_text",
        "browser_hover",
        "browser_scroll",
        "browser_select_option",
        "browser_new_tab",
        "browser_switch_tab",
        "browser_close_tab",
        "browser_screenshot",
        "browser_extract_dom",
        "browser_get_attribute",
        "browser_console_messages",
        "browser_network_requests",
        "browser_wait_for_element",
        "browser_selfcheck",
        "browser_selfcheck_screenshot",
    ),
    "computer": (
        "computer_active_window",
        "computer_clipboard_get",
        "computer_clipboard_set",
        "computer_keyboard_hotkey",
        "computer_keyboard_press",
        "computer_keyboard_type",
        "computer_mouse_click",
        "computer_mouse_move",
        "computer_mouse_scroll",
        "computer_screenshot_screen",
        "desktop_observe",
        "desktop_act",
        "overlay_annotate",
        "session_status",
        "session_resume",
        "session_stop",
    ),
    "productivity": (
        "todo_read",
        "todo_write",
        "ask_user_question",
        "request_business_form",
        "advisor_consult",
        "proactive_suggestion",
        "schedule_task",
        "list_scheduled_tasks",
        "cancel_scheduled_task",
        "schedule_wakeup",
        "create_automation",
        "configure_automation_task",
        "read_team_inbox",
        "send_team_message",
        "send_to_session",
        "team_task",
        "session_search",
        "context_recall",
        "skill",
    ),
    "publish": (
        "create_publish_draft",
        "update_publish_draft",
        "prepare_publish_draft",
        "list_publish_accounts",
        "check_account_health",
        "renew_account_session",
        "start_account_connect",
        "list_publish_tasks",
        "get_publish_acceptance",
        "get_publish_stats",
        "get_publish_task",
        "review_publish_task",
        "precheck_content",
        "publish_preflight",
    ),
    "business": (
        "ai_bookkeeping",
        "ai_payroll_handoff",
        "ai_reimbursement",
        "ai_tax_filing",
        "finance_ledger_ops",
        "finance_tax_ops",
        "social_insurance_calc",
        "special_deduction_calc",
        "hr_gap_ops",
        "hr_insurance_readiness",
        "hr_lifecycle_ops",
        "hr_import_ops",
        "hr_settle_ops",
        "hr_my_attendance",
        "hr_my_leaves",
        "hr_my_payroll",
        "hr_my_payroll_periods",
        "hr_org_ops",
        "hr_payout_ops",
        "hr_payroll_calc",
        "edu_approve_refund",
        "edu_create_payment_record",
        "edu_create_refund",
        "edu_list_arrears",
        "edu_list_fee_reminders",
        "edu_list_payment_records",
        "edu_list_refunds",
        "edu_list_students",
        "edu_list_tuition_fees",
        "edu_my_bills",
        "edu_payment_summary",
        "edu_reject_refund",
        "edu_send_fee_reminder",
        "edu_send_fee_reminder_batch",
        "ai_tutor",
        "generate_lesson_plan",
        "generate_learning_report",
        "get_parent_progress",
    ),
    "data": (
        "db_query",
        "workbook_open",
        "workbook_read_range",
        "workbook_write_cells",
        "workbook_close",
        "sheet_formula_eval",
        "sheet_formula_validate",
        "document_tables",
        "generate_chart",
    ),
    "ops": (
        "agent_registry",
        "agent_teams",
        "agent_ops",
        "create_artifact",
        "present_files",
        "run_workflow",
        "workflow_instance_status",
        "workflow_trigger",
        "workflow_resume",
        "orchestrate_agents",
        "subagent_job",
        "team_task",
        "invoke_tools_batch",
    ),
    "canvas": ("canvas_ops",),
}

# 需要管理员角色的包：代码会改盘/执行命令，浏览器和桌面会操作本机，
# 业务/发布/数据会动真实台账或外部账号。普通角色一律在入口先被拒绝。
PACK_MIN_ROLE: dict[str, int] = {
    "code": 1,
    "browser": 1,
    "computer": 1,
    "productivity": 1,
    "publish": 1,
    "business": 1,
    "data": 1,
    "ops": 1,
    "all": 1,
}

# 不是工具包内容、但属于总管直接工具的项，避免 all 里出现递归入口。
_ALL_EXCLUDED = {
    "tool_pack",
    "get_tool_schema",
    "read_tool_output",
    # 总管专属直连工具 / 下属专属入口：不进 all 目录，避免递归入口与角色串用。
    "workspace_agents",
    "subagent_roles",
    "master_memory",
    "master_schedule",
    "company_ops",
    "project_ops",
    "master_undo",
    "subagent_tools",
}

_TOOL_TO_PACK = {tool: pack for pack, tools in PACKS.items() for tool in tools}

# 外部接口桥稳定入口：长尾端点说明普遍含「本服务自身接口/业务接口」，
# 按「AI服务接口」「后端接口」检索会同时命中数百个长尾，必须让稳定入口
# （先搜后调的 *endpoints_search / *endpoint_call）排在长尾之前，总管才找得到。
# 数值刻意低于完全同名匹配(1000)与包内常用工具(100)，高于长尾描述命中(20)。
_ENTRY_BRIDGE_PRIORITY = {
    "api_endpoints_search": 320,
    "api_endpoint_call": 310,
    "ais_endpoints_search": 320,
    "ais_endpoint_call": 310,
}

# 模型常见的简写/漏前缀叫法：只在显式 call 时归一，避免“screenshot”这种
# 裸名字直接撞 TOOL_PACK_TOOL_NOT_ALLOWED，把已经成功的浏览器动作带成失败。
def _normalize_tool_alias(tool: str) -> str:
    """别名归一 —— 唯一一份 `_TOOL_ALIASES` 在 mcp_server(守门 J11:模块级定义恰好 1 处)。

    本包只调用不抄表:两份表会让 A 内核(llm tool loop)与 call_tool 两个入口对同一个
    别名给出不同结论,「未知工具」随机出现。延迟导入:mcp_server 在模块末尾才
    `_install_master_tools()` 反向导入本包,模块级 import 会成环;函数内 import
    走 sys.modules 缓存,无额外开销。独立运行本包(不经 mcp_server)时原样返回。
    """
    try:
        from ..mcp_server import _TOOL_ALIASES
    except Exception:
        return tool
    return _TOOL_ALIASES.get(tool, tool)


def _term_matches(term: str, haystack: str) -> bool:
    """关键词匹配：完整子串优先；中文多字词允许按二字词过半命中。

    总管常用自然中文搜能力（如「后端接口」），工具说明常写「后端业务接口」；
    只认连续子串会让用户/模型以为没有这项能力。两个字以上的中文词拆成连续二字词，
    命中一半以上即视为该词命中；英文与单字仍按完整子串。
    """
    if term in haystack:
        return True
    if len(term) < 2:
        return False
    bigrams = [
        term[index : index + 2]
        for index in range(len(term) - 1)
        if all("\u4e00" <= char <= "\u9fff" for char in term[index : index + 2])
    ]
    if not bigrams:
        return False
    hits = sum(1 for bigram in bigrams if bigram in haystack)
    return hits >= max(1, (len(bigrams) + 1) // 2)


INPUT_SCHEMA: dict[str, Any] = {
    "type": "object",
    "required": ["action"],
    "additionalProperties": False,
    "properties": {
        "action": {
            "type": "string",
            "enum": ["list", "search", "schema", "call"],
            "description": "list 查看包；search 按关键词检索全部工具；schema 查参数；call 执行工具",
        },
        "pack": {
            "type": "string",
            "enum": [*PACKS, "all"],
            "description": "工具包名；call 时可省略，由 tool 自动归属；all 为全量工具目录",
        },
        "query": {
            "type": "string",
            "maxLength": 100,
            "description": "search 必填：关键词，空格分隔多个词，匹配工具名、说明与所属工具包",
        },
        "limit": {
            "type": "integer",
            "minimum": 1,
            "maximum": 100,
            "default": 30,
            "description": "search 返回条数上限，默认 30",
        },
        "tool": {
            "type": "string",
            "description": "要执行/查参数的工具名，例如 run_command、generate_content",
        },
        "arguments": {
            "type": "object",
            "description": "传给目标工具的 JSON 参数对象",
        },
    },
}


def _coerce_call_arguments(
    schema_info: dict[str, Any] | None, raw_args: dict[str, Any]
) -> dict[str, Any]:
    """按目标工具 schema 对工具包内层入参做无损类型还原（总管与下属共用）。

    总管/下属经工具包转发时，模型常把目标工具的数字、布尔、JSON 数组或对象写成
    字符串；原本只有 AgentLoop 直调工具会在外层纠偏，内层 arguments 绕过了这一步。
    这里复用唯一纠偏器 `coerce_tool_arguments`，解析不了的值原样交给下游校验。
    """
    if not isinstance(schema_info, dict):
        return raw_args
    from app.services.tool_schema import coerce_tool_arguments

    coerced = coerce_tool_arguments(schema_info.get("input_schema"), raw_args)
    return coerced if isinstance(coerced, dict) else raw_args


class MasterToolPackTool:
    """总管工具包入口。"""

    async def handle(
        self,
        arguments: dict[str, Any],
        *,
        user_id: str,
        user_role: int = 0,
        session_id: str | None = None,
        master_session_id: str | None = None,
    ) -> dict[str, Any]:
        action = str(arguments.get("action") or "").strip()
        pack = str(arguments.get("pack") or "").strip()
        tool = str(arguments.get("tool") or "").strip()
        tool = _normalize_tool_alias(tool)
        if tool not in _TOOL_TO_PACK:
            tool = TOOL_LABEL_TO_CODE.get(tool, tool)

        if action == "list":
            packs = {
                name: {"count": len(tools), "tools": list(tools)}
                for name, tools in PACKS.items()
            }
            packs["all"] = {
                "count": len(self._all_tool_names()),
                "tools": [],
                "note": "全量目录（含本地工具与已注册的后端接口/AI服务/连接器/界面等外部桥接工具）；用 action=search 按关键词查找，或 action=schema, pack=all 查看全部工具名",
            }
            return {"ok": True, "packs": packs}

        if action == "search":
            query = str(arguments.get("query") or "").strip()
            if not query:
                return {
                    "ok": False,
                    "error": {
                        "code": "TOOL_PACK_QUERY_REQUIRED",
                        "message": "search 需要 query 关键词",
                    },
                }
            terms = [term.lower() for term in query.split() if term.strip()]
            limit_raw = arguments.get("limit", 30)
            try:
                limit = max(1, min(100, int(limit_raw)))
            except (TypeError, ValueError):
                limit = 30
            matches: list[tuple[int, dict[str, Any]]] = []
            for name in self._all_tool_names():
                schema = self._tool_schema(name) or {}
                description = str(schema.get("description") or "")
                pack_names = sorted(
                    pack_name for pack_name, tools in PACKS.items() if name in tools
                )
                haystack = f"{name} {description} {' '.join(pack_names)}".lower()
                if not all(_term_matches(term, haystack) for term in terms):
                    continue
                # 常用/具名包工具优先，外部桥接长尾靠关键词仍能命中但不淹没常用工具。
                lowered_name = name.lower()
                lowered_desc = description.lower()
                score = 0
                if any(term == lowered_name for term in terms):
                    score += 1000
                elif all(term in lowered_name for term in terms):
                    score += 400
                elif any(term in lowered_name for term in terms):
                    score += 150
                if name in _TOOL_TO_PACK:
                    score += 100
                if name in _ENTRY_BRIDGE_PRIORITY:
                    score += _ENTRY_BRIDGE_PRIORITY[name]
                if any(_term_matches(term, lowered_desc) for term in terms):
                    score += 20
                matches.append(
                    (
                        score,
                        {
                            "tool": name,
                            "packs": pack_names,
                            "description": description[:200],
                        },
                    )
                )
            matches.sort(key=lambda entry: (-entry[0], entry[1]["tool"]))
            return {
                "ok": True,
                "query": query,
                "total": len(matches),
                "tools": [item for _score, item in matches[:limit]],
                "truncated": len(matches) > limit,
            }

        if action == "schema":
            if not tool:
                if pack == "all":
                    return {"ok": True, "pack": "all", "tools": list(self._all_tool_names())}
                if pack not in PACKS:
                    return {
                        "ok": False,
                        "error": {
                            "code": "TOOL_PACK_PACK_REQUIRED",
                            "message": "schema 需要 tool，或指定有效 pack 查看整包工具名",
                        },
                    }
                return {
                    "ok": True,
                    "pack": pack,
                    "tools": list(PACKS[pack]),
                }
            imported = self._tool_schema(tool)
            if imported is None:
                return {
                    "ok": False,
                    "error": {
                        "code": "TOOL_PACK_TOOL_NOT_FOUND",
                        "message": f"没有找到工具 {tool}",
                    },
                }
            return {"ok": True, "tool": imported}

        if action != "call":
            return {
                "ok": False,
                "error": {
                    "code": "TOOL_PACK_ACTION_INVALID",
                    "message": "action 只支持 list / search / schema / call",
                },
            }

        if not tool:
            return {
                "ok": False,
                "error": {
                    "code": "TOOL_PACK_TOOL_REQUIRED",
                    "message": "call 需要 tool",
                },
            }
        inferred_pack = _TOOL_TO_PACK.get(tool)
        if pack and pack not in PACKS and pack != "all":
            return {
                "ok": False,
                "error": {
                    "code": "TOOL_PACK_PACK_INVALID",
                    "message": f"未知 pack：{pack}",
                },
            }
        if pack == "all":
            if tool not in self._all_tool_names():
                return {
                    "ok": False,
                    "error": {
                        "code": "TOOL_PACK_TOOL_NOT_ALLOWED",
                        "message": f"工具 {tool} 不在全量工具目录内",
                    },
                }
        elif inferred_pack is None:
            # 全量兜底：已注册工具（含启动后注册的外部桥接工具）即使没归入具名包，
            # 也必须能被总管调用，不再要求模型猜 pack=all；仅总管直连/内部递归入口除外。
            if tool not in self._all_tool_names():
                return {
                    "ok": False,
                    "error": {
                        "code": "TOOL_PACK_TOOL_NOT_ALLOWED",
                        "message": f"工具 {tool} 不在全量工具目录内",
                    },
                }
            pack = "all"
        else:
            if pack and tool not in PACKS[pack]:
                return {
                    "ok": False,
                    "error": {
                        "code": "TOOL_PACK_TOOL_MISMATCH",
                        "message": f"工具 {tool} 不属于 pack={pack}",
                        "details": {"actualPack": inferred_pack},
                    },
                }
        if not user_id:
            return {
                "ok": False,
                "error": {
                    "code": "TOOL_PACK_USER_REQUIRED",
                    "message": "缺少认证主体，拒绝执行工具包",
                },
            }
        role = int(user_role or 0)
        required_role = PACK_MIN_ROLE.get(pack or inferred_pack or "all", 0)
        if role < required_role:
            return {
                "ok": False,
                "error": {
                    "code": "TOOL_PACK_ADMIN_REQUIRED",
                    "message": f"工具包 {pack or inferred_pack} 需要 admin 角色(role >= {required_role})，当前 role={role}",
                },
            }

        raw_args = arguments.get("arguments")
        if isinstance(raw_args, str):
            try:
                raw_args = json.loads(raw_args) if raw_args.strip() else {}
            except ValueError:
                return {
                    "ok": False,
                    "error": {
                        "code": "TOOL_PACK_ARGUMENTS_INVALID",
                        "message": "arguments 字符串不是合法 JSON 对象",
                    },
                }
        if not isinstance(raw_args, dict):
            return {
                "ok": False,
                "error": {
                    "code": "TOOL_PACK_ARGUMENTS_REQUIRED",
                    "message": "call 需要 arguments 对象",
                },
            }

        raw_args = _coerce_call_arguments(self._tool_schema(tool), raw_args)

        # 延迟导入：mcp_server 在模块级导入本工具，反向导入会成环。
        from app.services.mcp_server import mcp_server

        try:
            return await mcp_server.call_tool(
                tool,
                raw_args,
                user_id=user_id,
                session_id=session_id,
                user_role=int(user_role or 0),
            )
        except Exception as exc:  # noqa: BLE001 - 工具包入口必须回结构化错误
            return {
                "ok": False,
                "tool": tool,
                "error": {
                    "code": "TOOL_PACK_CALL_FAILED",
                    "message": str(exc)[:500],
                },
            }

    @staticmethod
    def _all_tool_names() -> tuple[str, ...]:
        from app.services.mcp_server import _TOOLS

        excluded = set(_ALL_EXCLUDED)
        return tuple(
            sorted(tool.name for tool in _TOOLS if tool.name not in excluded)
        )

    @staticmethod
    def _tool_schema(name: str) -> dict[str, Any] | None:
        from app.services.mcp_server import _TOOLS

        for tool in _TOOLS:
            if getattr(tool, "name", "") != name:
                continue
            return {
                "name": name,
                "description": str(getattr(tool, "description", "") or ""),
                "input_schema": getattr(tool, "input_schema", None)
                or {"type": "object", "properties": {}},
            }
        return None


master_tool_pack = MasterToolPackTool()
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
