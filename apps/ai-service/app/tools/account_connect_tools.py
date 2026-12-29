# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

"""账号接入 Agent 工具。

经既有 `/api/publish/scan-login/start` 启动一个平台扫码登录任务，返回任务 id、
状态与二维码地址（站内相对路径）。工具不接收账号密码、不接收 Cookie/Token，
最终登录必须由用户在「账号池」页扫码完成；后续状态用 check_account_health 或
账号列表工具查看。不写任何凭据到工具参数或日志。
"""
from __future__ import annotations

import re
from typing import Any

from .api_ops_common import api_request

_TOOL = "start_account_connect"
_PLATFORM_RE = re.compile(r"^[a-z0-9][a-z0-9_-]{0,39}$")


async def start_account_connect(arguments: dict[str, Any]) -> dict[str, Any]:
    """启动扫码登录任务；返回 taskId、platform、status 与二维码站内路径。"""
    if not isinstance(arguments, dict):
        return {"tool": _TOOL, "ok": False, "errorCode": "INVALID_ARGS", "message": "arguments 必须为 dict"}
    user_id = str(arguments.get("__user_id") or "").strip()
    if not user_id:
        return {"tool": _TOOL, "ok": False, "errorCode": "MISSING_USER", "message": "缺少当前用户身份"}
    platform = str(arguments.get("platform") or "").strip().lower()
    if not _PLATFORM_RE.match(platform):
        return {"tool": _TOOL, "ok": False, "errorCode": "INVALID_PLATFORM", "message": "platform 必须为平台标识（如 douyin / xiaohongshu / bilibili）"}
    reuse = arguments.get("reuseSession", True)
    reuse_session = reuse if isinstance(reuse, bool) else True

    result = await api_request(
        "POST",
        "/api/publish/scan-login/start",
        tool=_TOOL,
        user_id=user_id,
        body={"platform": platform, "reuse_session": reuse_session},
        timeout=30.0,
    )
    if not result.get("ok"):
        return {
            "tool": _TOOL,
            "ok": False,
            "errorCode": str(result.get("errorCode") or "CONNECT_FAILED"),
            "message": str(result.get("message") or "启动扫码登录任务失败"),
        }
    task_id = str(result.get("task_id") or result.get("taskId") or "")
    if not task_id:
        return {"tool": _TOOL, "ok": False, "errorCode": "NO_TASK_ID", "message": "平台未返回扫码任务 id"}
    return {
        "tool": _TOOL,
        "ok": True,
        "taskId": task_id,
        "platform": str(result.get("platform") or platform),
        "status": str(result.get("status") or "pending"),
        "qrUrl": f"/api/publish/scan-login/{task_id}/qr",
        "nextAction": "请用户在「账号池」页面打开该扫码任务并扫码确认；工具无法代替人工扫码，也不会索取密码或验证码。",
    }