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
from dataclasses import dataclass
from typing import Any

WRITE_TOOLS = frozenset({"write_file", "create_file", "file_write", "save_file"})
EDIT_TOOLS = frozenset({"edit_file", "file_edit", "apply_patch", "str_replace"})
RUN_TOOLS = frozenset({"run_command", "execute_command", "shell", "bash", "exec_command"})
SEARCH_TOOLS = frozenset(
    {"read_file", "list_dir", "list_files", "grep", "glob", "search_codebase"}
)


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

    if name in WRITE_TOOLS:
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

    if name in EDIT_TOOLS:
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

    if name in RUN_TOOLS:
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

    if name in SEARCH_TOOLS:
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
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
