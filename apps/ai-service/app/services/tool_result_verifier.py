# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""工具结果事后校验：把「工具说成功」与「事情真发生」分开。

背景（2026-12-05）：主循环此前只在工具抛错时纠偏。工具返回 ``ok: true`` 但
``changed: false``、``run_command`` 退出码非 0、检索命中 0 条却当成"查过了"，
模型会拿着假成功继续往下走，最后交一个打不开的结果。本模块在工具结果回填
上下文**之前**做一次确定性断言，把可疑/失败连同重试建议写回结果本身。

三条纪律：
- **只判有证据的**：回包不是结构化形状、字段缺失 ⇒ ``pass``，不凭空判红；
- **不覆盖原错误**：工具已经报错就保留原文，只追加校验结论；
- **纯函数**：不读环境、不碰文件系统、不发网络，便于逐规则钉测试。
"""

from __future__ import annotations

import json
import re
from dataclasses import dataclass
from typing import Any

WRITE_TOOLS = frozenset({"write_file", "create_file", "file_write", "save_file"})
EDIT_TOOLS = frozenset({"edit_file", "file_edit", "apply_patch", "str_replace"})
RUN_TOOLS = frozenset({"run_command", "execute_command", "shell", "bash", "exec_command"})
SEARCH_TOOLS = frozenset(
    {"read_file", "list_dir", "list_files", "grep", "glob", "search_codebase"}
)

# 副作用动作族（2026-12-05 补）：真点击、真输入、真建单、真发布。
# 本仓 mcp_server 侧共 165 个工具名，上面四个家族只覆盖其中 6 个；
# 这里显式列出「会改变外部世界」的那批，其余工具仍走通用形状检查。
MUTATE_TOOLS = frozenset(
    {
        # 产物 / 发布 / 自动化
        "create_artifact",
        "create_publish_draft",
        "apply_patch_set",
        "create_automation",
        "configure_automation_task",
        # 财务写操作（建单、退款、审批）
        "edu_create_payment_record",
        "edu_create_refund",
        "edu_approve_refund",
        "ai_reimbursement",
        "ai_payroll_handoff",
        "ai_tax_filing",
        # 浏览器交互
        "browser_click_element",
        "browser_type_text",
        "browser_select_option",
        "browser_switch_tab",
        "browser_close_tab",
        # 桌面交互
        "computer_mouse_click",
        "computer_keyboard_type",
        "computer_keyboard_hotkey",
        "computer_clipboard_set",
    }
)

# 回执里能证明「动作真的发生」的字段；缺全部即视为无证据，只提示复核。
RECEIPT_KEYS = (
    "id",
    "artifact_id",
    "task_id",
    "refund_id",
    "payment_id",
    "record_id",
    "order_id",
    "url",
    "path",
    "status",
    "success",
    "ok",
    "created",
    "changed",
    "count",
    "affected",
    "bytes",
    "screenshot",
)

_CAMEL_RE = re.compile(r"(?<!^)(?=[A-Z])")


def normalize_tool_name(name: str) -> str:
    """去掉 ``mcp__<server>__`` 前缀、驼峰转下划线，便于家族匹配。

    例：``mcp__fs__write_file`` / ``WriteFile`` 都归一到 ``write_file``。
    """
    text = str(name or "").strip()
    if text.startswith("mcp__"):
        parts = text.split("__")
        if len(parts) >= 3:
            text = "__".join(parts[2:])
    text = _CAMEL_RE.sub("_", text).replace("-", "_").replace(" ", "_")
    return text.lower()


def _name_candidates(name: str) -> list[str]:
    """一个工具名可能的多形态：工具段、server_工具段、整串。"""
    text = str(name or "").strip()
    out: list[str] = []
    if text.startswith("mcp__"):
        parts = text.split("__")
        if len(parts) >= 3:
            out.append("_".join(parts[2:]))
            out.append("_".join(parts[1:]))
    out.append(_CAMEL_RE.sub("_", text).replace("-", "_").replace(" ", "_").lower())
    return out


def family_of(name: str) -> str:
    """把工具名映射到 write / edit / run / search / mutate / unknown 六个家族。

    mcp 前缀形态两种都可能带语义（``mcp__fs__write_file`` 的工具段是
    ``write_file``，``mcp__browser__click_element`` 的 server 段才是
    ``browser_`` 前缀），所以按候选集逐个比对，任一命中即归族。
    """
    families = (
        (WRITE_TOOLS, "write"),
        (EDIT_TOOLS, "edit"),
        (RUN_TOOLS, "run"),
        (SEARCH_TOOLS, "search"),
        (MUTATE_TOOLS, "mutate"),
    )
    for key in _name_candidates(name):
        for members, family in families:
            if key in members:
                return family
    return "unknown"


@dataclass(frozen=True)
class VerifyVerdict:
    """一条工具结果的校验结论。pass 以外的都要带可执行的下一步。"""

    verdict: str  # pass / suspect / fail
    reason: str = ""
    hint: str = ""

    @property
    def ok(self) -> bool:
        return self.verdict == "pass"

    def to_dict(self) -> dict[str, str]:
        return {"verdict": self.verdict, "reason": self.reason, "hint": self.hint}


def _as_dict(result: Any) -> dict[str, Any] | None:
    """只认 dict 或 JSON object 字符串；JSON array 不当作字段表。"""
    if isinstance(result, dict):
        return result
    if isinstance(result, str):
        text = result.strip()
        if text.startswith("{"):
            try:
                parsed = json.loads(text)
            except (ValueError, TypeError):
                return None
            return parsed if isinstance(parsed, dict) else None
    return None


def _exit_code(payload: dict[str, Any]) -> int | None:
    for key in ("exit_code", "exitCode", "code"):
        value = payload.get(key)
        if isinstance(value, bool):
            continue
        if isinstance(value, int):
            return value
        if isinstance(value, str) and value.strip().lstrip("-").isdigit():
            return int(value.strip())
    return None


def _tail(text: Any, limit: int = 160) -> str:
    value = str(text or "").strip().replace("\n", " ")
    return value[-limit:] if len(value) > limit else value


def _looks_like_broken_json(result: Any) -> bool:
    if not isinstance(result, str):
        return False
    text = result.strip()
    if not text or text[0] not in "{[":
        return False
    try:
        json.loads(text)
    except (ValueError, TypeError):
        return True
    return False


def verify_tool_result(
    name: str,
    args: dict[str, Any] | None,
    result: Any,
    error: str | None = None,
) -> VerifyVerdict:
    """对单条工具结果做确定性断言。规则按工具族分派，未知工具只查通用形状。"""
    if error:
        return VerifyVerdict(
            verdict="fail",
            reason=f"工具返回错误: {_tail(error)}",
            hint="先读错误原文，修正参数或换一条路径再试；不要假设这次已经成功。",
        )

    payload = _as_dict(result)
    dry_run = bool((args or {}).get("dryRun"))
    family = family_of(name)

    if family == "write":
        if payload is None:
            return VerifyVerdict("pass")
        if payload.get("ok") is False:
            return VerifyVerdict(
                verdict="fail",
                reason=f"write 回包 ok=false: {_tail(payload.get('error') or payload.get('message'))}",
                hint="确认目标路径可写、父目录存在；失败时不要继续引用该文件。",
            )
        if payload.get("changed") is False and not dry_run:
            return VerifyVerdict(
                verdict="suspect",
                reason="write 声称成功但 changed=false",
                hint="回读目标文件确认内容真的落盘；若内容相同，说明这次写入没有产生变更。",
            )
        before, after = payload.get("bytesBefore"), payload.get("bytesAfter")
        if isinstance(before, int) and isinstance(after, int) and before == after and not payload.get("created"):
            return VerifyVerdict(
                verdict="suspect",
                reason=f"write 前后字节数相同({before})",
                hint="回读文件确认不是空写；需要变更时检查写入内容是否与原文逐字相同。",
            )
        return VerifyVerdict("pass")

    if family == "edit":
        if payload is None:
            return VerifyVerdict("pass")
        if payload.get("ok") is False:
            return VerifyVerdict(
                verdict="fail",
                reason=f"edit 回包 ok=false: {_tail(payload.get('error') or payload.get('message'))}",
                hint="按错误码处理：NO_MATCH 先读文件定位原文，NOT_UNIQUE 补上下文或声明 replaceAll。",
            )
        occurrences = payload.get("occurrences")
        if isinstance(occurrences, int) and occurrences == 0:
            return VerifyVerdict(
                verdict="fail",
                reason="edit 命中 0 处",
                hint="先 read_file 确认原文（含行尾/BOM），再按唯一匹配重试。",
            )
        if payload.get("changed") is False and not (dry_run or payload.get("dryRun")):
            return VerifyVerdict(
                verdict="suspect",
                reason="edit 声称成功但 changed=false",
                hint="回读文件确认修改已落盘；未变更时不要继续引用新内容。",
            )
        return VerifyVerdict("pass")

    if family == "run":
        code = _exit_code(payload) if payload is not None else None
        if code is not None and code != 0:
            return VerifyVerdict(
                verdict="fail",
                reason=f"命令退出码 {code}: {_tail((payload or {}).get('stderr') or (payload or {}).get('output'))}",
                hint="非零退出不等于完成；先读 stderr，修正命令或环境后重跑，再判断结果。",
            )
        if payload is not None and payload.get("ok") is False:
            return VerifyVerdict(
                verdict="fail",
                reason=f"命令回包 ok=false: {_tail(payload.get('error') or payload.get('message'))}",
                hint="先修失败原因再重跑；不要把失败命令的输出当成产物。",
            )
        return VerifyVerdict("pass")

    if family == "search":
        if result is None or result == "" or result == [] or result == {}:
            return VerifyVerdict(
                verdict="suspect",
                reason="检索/读取回包为空",
                hint="确认路径或模式是否正确；需要时先 list_dir/glob 定位，再重试读取。",
            )
        if payload is not None:
            total = payload.get("total")
            if isinstance(total, int) and total == 0:
                return VerifyVerdict(
                    verdict="suspect",
                    reason="检索命中 0 条",
                    hint="换更短的关键词、放宽 glob，或先列目录确认目标存在。",
                )
            if payload.get("truncated") is True:
                return VerifyVerdict(
                    verdict="suspect",
                    reason="结果被截断",
                    hint="按 hint 收窄路径/模式或提高 limit，确认没有漏看关键条目。",
                )
        return VerifyVerdict("pass")

    if family == "mutate":
        # 动作类工具：真点击/真输入/真建单/真发布。只判有证据的两种情况。
        if payload is None:
            text = str(result or "").strip()
            if not text:
                return VerifyVerdict(
                    verdict="suspect",
                    reason="动作类工具没有回执，无法确认是否真的生效",
                    hint="回读现场（截图 / 列表 / 详情）或换一个只读工具核对状态，再决定下一步。",
                )
            return VerifyVerdict("pass")
        status = str(payload.get("status") or "").strip().lower()
        if payload.get("ok") is False or payload.get("success") is False or status in {
            "failed",
            "error",
            "rejected",
            "denied",
        }:
            return VerifyVerdict(
                verdict="fail",
                reason=f"动作回包失败: {_tail(payload.get('error') or payload.get('message') or status)}",
                hint="按错误原文处理；失败的动作不要当成已完成，也不要继续引用它的产物。",
            )
        if not any(key in payload for key in RECEIPT_KEYS):
            return VerifyVerdict(
                verdict="suspect",
                reason="动作回包缺少可核对字段（id / status / url 等）",
                hint="回读现场确认动作真的生效（截图 / 列表 / 详情），再往下走。",
            )
        return VerifyVerdict("pass")

    if _looks_like_broken_json(result):
        return VerifyVerdict(
            verdict="suspect",
            reason="回包以 JSON 开头但无法解析",
            hint="不要按 JSON 结构解读这份回包；先确认工具是否被截断或报错。",
        )
    return VerifyVerdict("pass")


def apply_verdict(tool_result: Any, verdict: VerifyVerdict) -> Any:
    """把非 pass 结论写回结果对象（原地），保留原错误与原文。"""
    if verdict.ok:
        return tool_result
    marker = f"[VERIFY:{verdict.verdict}] {verdict.reason} 下一步: {verdict.hint}"
    current = getattr(tool_result, "result", None)
    if isinstance(current, dict):
        merged = dict(current)
        merged["_verify"] = verdict.to_dict()
        tool_result.result = merged
    elif current is None:
        tool_result.result = marker
    else:
        tool_result.result = f"{current}\n{marker}"
    return tool_result


def verify_tool_results(calls: list[Any], results: list[Any]) -> list[Any]:
    """按 tool_call_id 配对（缺 id 时按顺序），逐条校验并原地写回。"""
    args_by_id = {
        getattr(call, "id", ""): getattr(call, "args", {}) or {} for call in calls
    }
    for index, item in enumerate(results):
        call_id = getattr(item, "tool_call_id", "")
        args = args_by_id.get(call_id)
        if args is None and index < len(calls):
            args = getattr(calls[index], "args", {}) or {}
        verdict = verify_tool_result(
            str(getattr(item, "name", "")),
            args,
            getattr(item, "result", None),
            getattr(item, "error", None),
        )
        apply_verdict(item, verdict)
    return results


def unresolved_verdicts(
    events: list[tuple[int, str, str, str, str]],
) -> tuple[tuple[str, str, str, str], ...]:
    """从按时间排序的 (seq, tool, verdict, reason, hint) 事件里找未解决项。

    同一工具后来拿到 pass，之前的 fail/suspect 就算已修复；只留最后一次之后
    仍没有 pass 的。同一工具多次失败只留最后一条，避免一条失败刷屏。
    """
    latest: dict[str, tuple[int, str, str, str]] = {}
    passed_after: dict[str, int] = {}
    for seq, tool, verdict, reason, hint in events:
        if verdict == "pass":
            passed_after[tool] = max(passed_after.get(tool, -1), seq)
            continue
        latest[tool] = (seq, verdict, reason, hint)
    unresolved: list[tuple[str, str, str, str]] = []
    for tool, (seq, verdict, reason, hint) in latest.items():
        if passed_after.get(tool, -1) > seq:
            continue
        unresolved.append((tool, verdict, reason, hint))
    return tuple(unresolved)

# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
