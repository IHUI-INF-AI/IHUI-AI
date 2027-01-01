# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""总管 · `master_undo` 工具（对话级撤回，2026-12-27）。

用户说「撤回刚才那步」「撤销你刚才的修改」时，总管不用靠记忆猜，读服务端台账
（`services/master_undo.py` 存在会话命名空间里的记录）找最近一条可撤回改动，
调对应工具做逆操作。action=list 看最近可撤回的改动；action=undo 撤最近一条
（可带 changeId 指定）。
"""

from __future__ import annotations

import time
import uuid
from typing import Any

from .. import master_undo

TOOL_NAME = "master_undo"

ACTION_VALUES = ["list", "undo"]

INPUT_SCHEMA: dict[str, Any] = {
    "type": "object",
    "required": ["action"],
    "additionalProperties": False,
    "properties": {
        "action": {
            "type": "string",
            "enum": ACTION_VALUES,
            "description": "list 看本对话最近可撤回的改动；undo 撤回最近一条（可带 changeId 指定）",
        },
        "changeId": {
            "type": "string",
            "maxLength": 64,
            "description": "要撤回的改动编号（list 回执里的 changeId；不填就撤最近一条）",
        },
        "limit": {
            "type": "integer",
            "minimum": 1,
            "maximum": 20,
            "description": "list 最多返回几条（默认 10）",
        },
    },
}

DESCRIPTION = (
    "总管对话级撤回：用户说「撤回刚才那步」「撤销你刚才的修改」「把刚才建的定时任务撤掉」时用。"
    "action=list 看本对话最近可撤回的改动（摘要、时间、changeId）；"
    "action=undo 撤回最近一条未撤回的改动，可带 changeId 指定某一条；连说两次撤回就撤两条。"
    "能自动撤回的：改智能体配置（回滚回改前版本）、启用/停用智能体（互为逆操作）、回滚智能体、"
    "新建/克隆/恢复智能体（软删进回收站）、新建/修改/取消定时任务（按改前或取消前快照恢复）、"
    "协作团队建队与加减成员。"
    "撤不了的如实说并给 manual 里的手动入口（label + href），让用户点一下直达对应页面处理："
    "删除智能体（走审批）、解散团队、工作台智能体、自定义角色等，不要假装撤了。"
    "回执用中文人话讲「已撤回：改了什么」，不要把 changeId 念给用户。"
)


class MasterUndoTool:
    name = TOOL_NAME
    description = DESCRIPTION
    input_schema = INPUT_SCHEMA

    async def handle(
        self,
        arguments: dict[str, Any],
        *,
        user_id: str,
        session_id: str | None = None,
    ) -> dict[str, Any]:
        request_id = f"req_{uuid.uuid4().hex[:12]}"
        started = time.monotonic()
        action = str(arguments.get("action") or "").strip()

        def envelope(data: Any = None, error: dict[str, Any] | None = None) -> dict[str, Any]:
            body: dict[str, Any] = {
                "tool": TOOL_NAME,
                "action": action,
                "meta": {
                    "requestId": request_id,
                    "durationMs": round((time.monotonic() - started) * 1000, 2),
                },
            }
            if error is not None:
                body["ok"] = False
                body["error"] = error
            else:
                body["ok"] = True
                body["data"] = data
            return body

        if action not in ACTION_VALUES:
            return envelope(
                error={
                    "code": "UNDO_ACTION_INVALID",
                    "message": f"未知 action: {action!r}",
                    "suggestion": f"可用 action: {', '.join(ACTION_VALUES)}",
                }
            )
        if not session_id:
            return envelope(
                error={
                    "code": "SESSION_REQUIRED",
                    "message": "撤回要在发起改动的那个对话里说才作数",
                }
            )

        if action == "list":
            raw_limit = arguments.get("limit")
            limit = (
                raw_limit if isinstance(raw_limit, int) and not isinstance(raw_limit, bool) else 10
            )
            items = await master_undo.list_changes(
                user_id, session_id, limit=max(1, min(limit, 20))
            )
            return envelope(data={"count": len(items), "items": items})

        change_id = str(arguments.get("changeId") or "").strip() or None
        outcome = await master_undo.apply_undo(user_id, session_id, change_id=change_id)
        if not outcome.get("ok"):
            return envelope(
                error={
                    "code": str(outcome.get("code") or "UNDO_FAILED"),
                    "message": str(outcome.get("message") or "撤回失败"),
                    **(
                        {"suggestion": outcome["error"]["suggestion"]}
                        if isinstance(outcome.get("error"), dict)
                        and outcome["error"].get("suggestion")
                        else {}
                    ),
                    **(
                        {"manual": outcome["manual"]}
                        if isinstance(outcome.get("manual"), dict)
                        else {}
                    ),
                },
                data={"change": outcome.get("change")},
            )
        return envelope(
            data={
                "change": outcome.get("change"),
                "resultText": outcome.get("message") or "",
            }
        )


master_undo_tool = MasterUndoTool()
