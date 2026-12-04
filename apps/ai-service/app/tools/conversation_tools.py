# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""会话管理工具(2026-12-03 立,2026-12-04 扩 delete_all)。

为什么要有这一枚
----------------
用户在主对话里说"关闭对话 / 结束对话 / 删除对话 / 清空所有对话"时,此前只有两条路:
模型嘴上答应(什么都没删),或用户自己点列表里的删除。本工具把这句话接成一次真实写操作:
模型调用 → ai-service 内部票 → apps/api `POST /conversations/:id/agent-delete`
(或 `POST /conversations/agent-delete-all`)→ 库侧删除(消息由外键 cascade 一并删)。

纪律
----
· 归属只认服务端注入的 `__user_id`,不读模型自报;会话 id 缺省取 `__session_id`
  (承载层写入,模型覆盖不了),不允许模型自己编一个 id 去删别人的对话。
· `delete_all` 的保留会话只认 `__session_id`,payload 由本层整体重建 —— 模型改不了要保留哪条。
· 只在用户**明确要求删除/结束**时调用;描述里把"犹豫/询问"排除掉,避免误删。
· 结果只报库侧答复 `deleted` 真/假/条数,不把"请求发出去"说成"已经删掉"。
"""

from __future__ import annotations

from typing import Any

from .api_ops_common import dispatch, fail

CONVERSATION_MANAGE_DESCRIPTION = (
    "会话管理:删除当前对话,或清空本人名下全部历史对话(均不可撤销)。"
    "action=delete:删除当前这一条对话;action=delete_all:清空本人所有历史对话。"
    "action=delete_all 始终保留当前正在进行的这一条(避免删掉正在写的消息),"
    "返回 deleted=实际删除条数、keptConversationId=保留的会话;要连它一起删,"
    "本轮只报「已清空 N 条、当前这条保留」,由用户下一轮单独说「删除当前对话」再删,禁止同一轮连着调 delete。"
    "只在用户明确要求删除/清空时调用:用户只是询问能否删除、或在犹豫时不要调用。"
    "结果只认后端答复:delete 看 deleted=true,delete_all 看 deleted 条数,不把\"请求发出去\"说成\"已经删掉\"。"
    "只作用于当前用户自己的对话,他人对话或不存在返回 404。"
)

# action → (method, path)。路径参数名必须与 payload 键同名,由 dispatch 统一替换。
CONVERSATION_MANAGE_ROUTES: dict[str, tuple[str, str]] = {
    "delete": ("POST", "/api/chat/conversations/:conversationId/agent-delete"),
    "delete_all": ("POST", "/api/chat/conversations/agent-delete-all"),
}


async def conversation_manage(arguments: Any) -> dict[str, Any]:
    """入口:补默认会话 id 后交给 api_ops_common 统一分发。"""
    args: dict[str, Any] = dict(arguments or {})
    action = str(args.get("action") or "").strip()
    payload = args.get("payload")
    if not isinstance(payload, dict):
        payload = {}
    else:
        payload = dict(payload)

    # 会话 id 缺省取服务端注入的 __session_id;模型自报的 id 只有在 payload 显式给出时才用
    current_sid = str(args.get("__session_id") or "").strip()
    if action == "delete_all":
        # 全删必须保留正在进行的这条:keepConversationId 只认承载层注入的会话号,
        # 模型自报的 payload 一律丢弃(防"让它保留一条"被改写成保留别人的 id 或空值)。
        if not current_sid:
            return fail(
                "conversation_manage",
                "MISSING_SESSION",
                "缺少当前会话标识,已拒绝清空全部对话(避免把正在进行的会话一起删掉)",
            )
        payload = {"keepConversationId": current_sid}
    elif not str(payload.get("conversationId") or "").strip() and current_sid:
        payload["conversationId"] = current_sid

    args["payload"] = payload
    return await dispatch(
        "conversation_manage",
        args,
        CONVERSATION_MANAGE_ROUTES,
        hint="删除当前对话用 action=delete;清空本人全部历史用 action=delete_all(保留当前会话)。",
    )
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
