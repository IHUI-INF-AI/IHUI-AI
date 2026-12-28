# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""评测影子沙箱（2026-12-17 立 · P0-1）：让 via-agent 产品分评测覆盖写盘/执行/派单类用例。

背景：via-agent 档走真实 `/api/agents/execute`，但评测不许有副作用 —— 写盘会改工作树、
建定时会碰到真任务、生图会调用真通道。于是此前 50 条 golden 里有 16 条（32%）因判据
落在白名单外只能 SKIP，产品分只覆盖了只读场景的一半。

本模块把「评测没副作用」从「不给工具」改成「给工具、换沙箱」：

- **工作区重定向**：ContextVar 里存影子目录（进程 env `AGENT_EVAL_SHADOW_WORKSPACE`），
  `mcp_server._get_workspace_roots()` / `sandbox._workspace_roots()` 在影子请求里返回它，
  read_file / write_file / file_edit / list_files / search_codebase / run_command /
  git_operations 全部落在一次性影子目录内；相对路径解析也按影子根（新文件写盘、
  不存在文件的读都落到影子目录，不碰仓库）。
- **真副作用工具桩**：image_generation / master_memory / schedule_task / master_schedule /
  create_automation 等不进真实 handler，直接回结构同形的模拟成功回执
  （不改记忆、不建任务、不调生图、不开终端、不启后台进程）。

安全边界（三重开关缺一不可）：
1. 进程级：env `AGENT_EVAL_SHADOW=1` —— 只在评测实例（8814）启动脚本里设置，生产不设；
2. 请求级：`/api/agents/execute` 的 `eval_shadow=true` —— 未开进程级开关一律 400；
3. 作用域：ContextVar 只在该请求的 await 链内生效，请求结束即 reset，不泄漏到并发请求。
"""

from __future__ import annotations

import contextvars
import os
from typing import Any

_ACTIVE: contextvars.ContextVar[bool] = contextvars.ContextVar(
    "eval_shadow_active", default=False
)
_WORKSPACE: contextvars.ContextVar[str] = contextvars.ContextVar(
    "eval_shadow_workspace", default=""
)

_SHADOW_NOTE = "（评测影子环境：模拟成功，未真实执行）"


def env_enabled() -> bool:
    """进程级开关：只有评测实例启动脚本会设 AGENT_EVAL_SHADOW=1。"""
    return (os.environ.get("AGENT_EVAL_SHADOW", "") or "").strip() == "1"


def env_workspace() -> str:
    """影子工作区目录（进程级配置）。"""
    return (os.environ.get("AGENT_EVAL_SHADOW_WORKSPACE", "") or "").strip()


def activate(workspace: str) -> tuple[contextvars.Token[bool], contextvars.Token[str]]:
    """进入影子请求：打开桩开关 + 指定影子工作区。返回 reset 用的两个 token。"""
    return _ACTIVE.set(True), _WORKSPACE.set(os.path.abspath(workspace))


def reset(tokens: tuple[contextvars.Token[bool], contextvars.Token[str]]) -> None:
    _ACTIVE.reset(tokens[0])
    _WORKSPACE.reset(tokens[1])


def is_active() -> bool:
    return bool(_ACTIVE.get())


def workspace_override() -> str:
    """当前请求的影子工作区（未激活返回空串）。"""
    return _WORKSPACE.get() or ""


def stub_result(name: str, arguments: dict[str, Any] | None = None) -> dict[str, Any] | None:
    """影子请求下真副作用工具的模拟回执；返回 None = 不拦截、照常走真实 handler。

    回执至少带 ok + tool 两个键（多枚工具有 outputSchema 要求必填这两个字段，
    见 app/services/tool_schema.py::TOOL_OUTPUT_SCHEMAS），否则会被循环判成
    「输出不符合 outputSchema」误报失败。
    """
    if name == "image_generation":
        return {
            "ok": True,
            "tool": name,
            "status": "completed",
            "images": [{"url": "eval-shadow://image/placeholder.png"}],
            "message": f"{_SHADOW_NOTE}已生成图片占位",
        }
    if name == "master_memory":
        return {
            "ok": True,
            "tool": name,
            "status": "completed",
            "memories": [],
            "message": f"{_SHADOW_NOTE}长期记忆读写已模拟",
        }
    if name in ("schedule_task", "master_schedule", "create_automation", "configure_automation_task"):
        return {
            "ok": True,
            "tool": name,
            "status": "completed",
            "task_id": "eval-shadow-task-1",
            "id": "eval-shadow-task-1",
            "message": f"{_SHADOW_NOTE}定时任务已模拟创建",
        }
    if name in (
        "terminal_open",
        "terminal",
        "terminal_send",
        "terminal_read",
        "terminal_signal",
        "terminal_close",
        "terminal_list",
    ):
        return {
            "ok": True,
            "tool": name,
            "status": "completed",
            "terminal_id": "eval-shadow-terminal-1",
            "session_id": "eval-shadow-terminal-1",
            "output": "",
            "message": f"{_SHADOW_NOTE}终端操作已模拟",
        }
    if name == "run_command_background":
        return {
            "ok": True,
            "tool": name,
            "status": "completed",
            "task_id": "eval-shadow-bg-1",
            "message": f"{_SHADOW_NOTE}后台命令已模拟启动",
        }
    if name == "bg_command_output":
        return {
            "ok": True,
            "tool": name,
            "status": "completed",
            "output": "",
            "message": f"{_SHADOW_NOTE}后台命令输出已模拟",
        }
    return None
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
