# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""下属智能体的动手工具面（单聊用）。

与总管 `tool_pack` 的关系是「同一张表做减法」，不另抄一份工具清单：

- 整包不给：`ops`（改注册表/派单/编排/工作流，属总管治理权）、
  `business`（资金、人事、教务台账，不可逆且需审批）、
  `data`（`db_query` 裸 SQL 直连库，绕过所有业务校验）。
- 包内剔除：会在用户离开这段对话之后继续动作的那几种 —— 定时任务、自动化、
  跨会话/团队消息、`skill`（它会激活一整片 allowed-tools 授权域）。
- 角色不提升：沿用真实用户的 role，高危工具仍由底座权限矩阵拒绝。

这样「单聊能干活」与「下属不能给自己扩权」同时成立：能读写文件、跑命令、
查资料、出内容，碰不到治理面与不可逆资金动作。
"""

from __future__ import annotations

import json
from typing import Any, Final

from .tool_pack import PACKS, _coerce_call_arguments, _normalize_tool_alias

TOOL_NAME: Final = "subagent_tools"

DESCRIPTION = (
    "你的动手工具包。action=list 看你能用哪些能力；action=schema 查某个工具参数；"
    "action=call 执行。pack 含 code(读写/命令/git/测试)、search(搜索/抓取/截图)、"
    "content(内容/报告/图表)、document(文档解析/表格)、media(图片/视频/音乐/语音)、"
    "office(工作簿/公式)、browser(浏览器)、computer(桌面)、publish(发布草稿)、"
    "productivity(待办/协作)。改智能体注册表、派单编排、资金人事台账、定时与"
    "跨会话消息不在这里，那些回总管。"
)

# 整包不给的：治理面、不可逆台账、裸数据库。
DENIED_PACKS: Final = ("ops", "business", "data")

# 包内剔除的：离开这次对话后还会继续动作的，以及会打开新授权域的。
DENIED_TOOLS: Final = frozenset(
    {
        "schedule_task",
        "list_scheduled_tasks",
        "cancel_scheduled_task",
        "schedule_wakeup",
        "create_automation",
        "configure_automation_task",
        "send_team_message",
        "send_to_session",
        "team_task",
        "read_team_inbox",
        "proactive_suggestion",
        "ask_user_question",
        "request_business_form",
        "skill",
        "db_query",
        # 总管专属（2026-12-06）：子智能体不碰注册表/工作台上架/角色管理。
        "workspace_agents",
        "subagent_roles",
    }
)

ALLOWED_PACKS: Final = tuple(name for name in PACKS if name not in DENIED_PACKS)

ALLOWED_TOOLS: Final = frozenset(
    tool for pack in ALLOWED_PACKS for tool in PACKS[pack] if tool not in DENIED_TOOLS
)

# 给模型看的拒绝话术：说清"不归你"，而不是"没有这个工具"（后者会让它反复试）。
_DENY_HINT = "这个能力不归单个智能体：改注册表、派单编排、资金人事、定时与跨会话消息请回总管那说。"

INPUT_SCHEMA: dict[str, Any] = {
    "type": "object",
    "required": ["action"],
    "additionalProperties": False,
    "properties": {
        "action": {
            "type": "string",
            "enum": ["list", "schema", "call"],
            "description": "list 看可用能力；schema 查参数；call 执行",
        },
        "pack": {"type": "string", "description": "工具包名，可省略（由 tool 自动归属）"},
        "tool": {"type": "string", "description": "要执行/查参数的工具名"},
        "arguments": {"type": "object", "description": "传给目标工具的参数对象"},
    },
}


def _deny(message: str, *, code: str) -> dict[str, Any]:
    return {
        "ok": False,
        "tool": TOOL_NAME,
        "error": {"code": code, "message": message, "hint": _DENY_HINT},
    }


class SubagentToolPack:
    """下属智能体工具包入口。"""

    async def handle(
        self,
        arguments: dict[str, Any],
        *,
        user_id: str,
        user_role: int = 0,
        session_id: str | None = None,
    ) -> dict[str, Any]:
        action = str(arguments.get("action") or "").strip()
        tool = _normalize_tool_alias(str(arguments.get("tool") or "").strip())

        if action == "list":
            return {
                "ok": True,
                "packs": {
                    name: {"count": len([t for t in PACKS[name] if t not in DENIED_TOOLS])}
                    for name in ALLOWED_PACKS
                },
                "note": "想看某个包里的工具名：action=schema, pack=<包名>",
            }

        if action == "schema":
            pack = str(arguments.get("pack") or "").strip()
            if tool:
                if tool not in ALLOWED_TOOLS:
                    return _deny(f"「{tool}」不在你的能力范围里。", code="SUBAGENT_TOOL_DENIED")
                imported = _tool_schema(tool)
                if imported is None:
                    return {
                        "ok": False,
                        "tool": TOOL_NAME,
                        "error": {
                            "code": "SUBAGENT_TOOL_NOT_FOUND",
                            "message": f"没有找到工具 {tool}",
                        },
                    }
                return {"ok": True, "tool": imported}
            if pack:
                if pack in DENIED_PACKS or pack not in PACKS:
                    return _deny(
                        f"工具包「{pack}」不在你的能力范围里。", code="SUBAGENT_PACK_DENIED"
                    )
                return {
                    "ok": True,
                    "pack": pack,
                    "tools": [t for t in PACKS[pack] if t not in DENIED_TOOLS],
                }
            return {
                "ok": True,
                "packs": {
                    name: len([t for t in PACKS[name] if t not in DENIED_TOOLS])
                    for name in ALLOWED_PACKS
                },
            }

        if action != "call":
            return {
                "ok": False,
                "tool": TOOL_NAME,
                "error": {
                    "code": "SUBAGENT_ACTION_INVALID",
                    "message": "action 只支持 list / schema / call",
                },
            }

        if not tool:
            return {
                "ok": False,
                "tool": TOOL_NAME,
                "error": {"code": "SUBAGENT_TOOL_REQUIRED", "message": "call 需要 tool"},
            }
        if tool not in ALLOWED_TOOLS:
            return _deny(f"「{tool}」不在你的能力范围里。", code="SUBAGENT_TOOL_DENIED")
        if not user_id:
            return {
                "ok": False,
                "tool": TOOL_NAME,
                "error": {"code": "IDENTITY_REQUIRED", "message": "缺少认证主体，拒绝执行"},
            }

        raw_args = arguments.get("arguments")
        if isinstance(raw_args, str):
            try:
                raw_args = json.loads(raw_args) if raw_args.strip() else {}
            except ValueError:
                return {
                    "ok": False,
                    "tool": TOOL_NAME,
                    "error": {
                        "code": "SUBAGENT_ARGUMENTS_INVALID",
                        "message": "arguments 字符串不是合法 JSON 对象",
                    },
                }
        if not isinstance(raw_args, dict):
            return {
                "ok": False,
                "tool": TOOL_NAME,
                "error": {
                    "code": "SUBAGENT_ARGUMENTS_REQUIRED",
                    "message": "call 需要 arguments 对象",
                },
            }

        raw_args = _coerce_call_arguments(_tool_schema(tool), raw_args)

        # 延迟导入：mcp_server 在模块末尾反向导入本模块，模块级 import 会成环。
        from app.services.mcp_server import mcp_server

        try:
            return await mcp_server.call_tool(
                tool,
                raw_args,
                user_id=user_id,
                session_id=session_id,
                user_role=int(user_role or 0),
            )
        except Exception as exc:  # noqa: BLE001 - 工具入口必须回结构化错误
            return {
                "ok": False,
                "tool": tool,
                "error": {"code": "SUBAGENT_CALL_FAILED", "message": str(exc)[:500]},
            }


def _tool_schema(name: str) -> dict[str, Any] | None:
    from app.services.mcp_server import _EXTERNAL_TOOL_NAMES, _TOOLS

    if name in _EXTERNAL_TOOL_NAMES:
        return None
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


subagent_tool_pack = SubagentToolPack()
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
