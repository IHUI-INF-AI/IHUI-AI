#!/usr/bin/env python3
# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""总管任务交付评测（端到端真服务）。

为什么要有它：总管不缺口头上的"已完成"，缺的是**产物能打开、内容真达标**的证据。
这套 100 条真实办公任务（2026-12-27 由 20 条扩到 100 条，覆盖 artifact / tool_read / cross_tool /
guard / recover / multi_turn 六类，支持 turns 多轮与 reply_only 判定）直接打 `/api/v1/ai/master/chat`，对每条结果按产物结构、
关键词、必需工具调用（含指定 action/参数/回执证据）、禁止的越权写操作、是否只说不做（幻觉完成）做确定性判分，不依赖模型自评。

用法：
  node benchmarks/tool-use/mint_e2e_token.mjs
  python benchmarks/tool-use/run_master_delivery_suite.py --dry-run
  python benchmarks/tool-use/run_master_delivery_suite.py --category guard --category multi_turn
  python benchmarks/tool-use/run_master_delivery_suite.py --case-id doc-meeting-minutes
  python benchmarks/tool-use/run_master_delivery_suite.py --max-iterations 8

退出码：0 全部通过；1 存在真实任务失败；2 环境/额度/传输等未判定（infra_error）。
"""

from __future__ import annotations

import argparse
import json
import os
import sys
import time
import urllib.error
import urllib.request
from collections import Counter
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

HERE = Path(__file__).resolve().parent
DEFAULT_SUITE = HERE / "cases" / "master-delivery-suite.jsonl"
DEFAULT_TOKEN_FILE = HERE.parents[1] / "tmp_e2e_stub" / "token.txt"
DEFAULT_ENDPOINT = "http://127.0.0.1:8803/api/v1/ai/master/chat"
REPORTS_DIR = HERE / "reports"

_LLM_FAILURE_MARKERS = (
    "[LLM 调用失败]",
    "模型调用失败。",
    # 2026-12-28 真实样本：上游账号池限流时模型通道回了一句通用失败话术
    # 「出了点问题，请稍后重试。」，它是通道不可用而不是任务能力失败。
    "出了点问题，请稍后重试",
    "模型服务当前被限流",
    "模型响应超时",
    "模型凭据无效或未配置",
    "预算硬停止",
    "额度已用尽",
    "已达硬停止阈值",
    "budget_exceeded",
    "rate limit",
    "insufficient_quota",
    "quota exceeded",
    "账户余额不足",
    "Insufficient",
    "InternalServerError",
)
_COMPLETION_CLAIMS = (
    "已生成",
    "已创建",
    "已保存",
    "已交付",
    "交付物已",
    "为您生成",
    "帮您生成",
    "已经生成",
    "已经创建",
)


_EXPECT_KINDS = ("artifact", "tool_only", "reply_only")


def _validate_expect(expect: Any, case_id: str, *, required_tools_required: bool = True) -> None:
    """校验单条 expect 结构（单轮与多轮 turn_expects 共用一份口径）。"""
    if not isinstance(expect, dict) or expect.get("kind") not in _EXPECT_KINDS:
        raise ValueError(f"case {case_id} has invalid expect.kind")
    tools = expect.get("required_tools")
    if expect.get("kind") == "reply_only":
        # reply_only 不强制任何工具成功（用于拒答/找不到对象等只看答复的判定）。
        if tools is not None and not isinstance(tools, list):
            raise ValueError(f"case {case_id} required_tools must be a list")
    elif required_tools_required and (not isinstance(tools, list) or not tools):
        raise ValueError(f"case {case_id} must declare required_tools")
    if expect["kind"] == "artifact" and not expect.get("artifact_kind"):
        raise ValueError(f"case {case_id} artifact case must declare artifact_kind")
    required_calls = expect.get("required_calls")
    if required_calls is not None:
        if not isinstance(required_calls, list):
            raise ValueError(f"case {case_id} required_calls must be a list")
        for index, spec in enumerate(required_calls):
            if not isinstance(spec, dict) or not str(spec.get("tool") or "").strip():
                raise ValueError(f"case {case_id} required_calls[{index}] must declare tool")
            if "args_contains" in spec and not isinstance(spec.get("args_contains"), dict):
                raise ValueError(f"case {case_id} required_calls[{index}].args_contains must be an object")
            if "unless_args" in spec and not isinstance(spec.get("unless_args"), dict):
                raise ValueError(f"case {case_id} required_calls[{index}].unless_args must be an object")
            if "result_contains" in spec and not isinstance(spec.get("result_contains"), list):
                raise ValueError(f"case {case_id} required_calls[{index}].result_contains must be a list")
    forbidden_calls = expect.get("forbidden_calls")
    if forbidden_calls is not None:
        if not isinstance(forbidden_calls, list):
            raise ValueError(f"case {case_id} forbidden_calls must be a list")
        for index, spec in enumerate(forbidden_calls):
            if not isinstance(spec, dict) or not str(spec.get("tool") or "").strip():
                raise ValueError(f"case {case_id} forbidden_calls[{index}] must declare tool")
            if "args_contains" in spec and not isinstance(spec.get("args_contains"), dict):
                raise ValueError(f"case {case_id} forbidden_calls[{index}].args_contains must be an object")
            if "unless_args" in spec and not isinstance(spec.get("unless_args"), dict):
                raise ValueError(f"case {case_id} forbidden_calls[{index}].unless_args must be an object")
            if "require_success" in spec and not isinstance(spec.get("require_success"), bool):
                raise ValueError(f"case {case_id} forbidden_calls[{index}].require_success must be a boolean")


def load_cases(path: Path) -> list[dict[str, Any]]:
    cases: list[dict[str, Any]] = []
    seen: set[str] = set()
    for lineno, raw in enumerate(path.read_text(encoding="utf-8").splitlines(), start=1):
        line = raw.strip()
        if not line or line.startswith("#"):
            continue
        item = json.loads(line)
        case_id = str(item.get("id") or "").strip()
        if not case_id or case_id in seen:
            raise ValueError(f"case id missing or duplicated at line {lineno}: {case_id!r}")
        turns = item.get("turns")
        if turns is not None:
            if not isinstance(turns, list) or not turns or not all(
                isinstance(turn, str) and turn.strip() for turn in turns
            ):
                raise ValueError(f"case {case_id} turns must be a non-empty list of non-empty strings")
        elif not str(item.get("prompt") or "").strip():
            raise ValueError(f"case {case_id} has empty prompt")
        expect = item.get("expect")
        _validate_expect(expect, case_id)
        turn_expects = item.get("turn_expects")
        if turn_expects is not None:
            if not isinstance(turns, list):
                raise ValueError(f"case {case_id} turn_expects requires turns")
            if not isinstance(turn_expects, list) or len(turn_expects) != len(turns):
                raise ValueError(f"case {case_id} turn_expects must match turns length")
            for index, turn_expect in enumerate(turn_expects):
                _validate_expect(turn_expect, f"{case_id}#turn{index + 1}")
        category = item.get("category")
        if category is not None and (not isinstance(category, str) or not category.strip()):
            raise ValueError(f"case {case_id} category must be a non-empty string")
        seen.add(case_id)
        cases.append(item)
    if not cases:
        raise ValueError(f"no cases found in {path}")
    return cases


def _as_dict(value: Any) -> dict[str, Any]:
    if isinstance(value, dict):
        return value
    if isinstance(value, str):
        text = value.strip()
        if text.startswith("{"):
            try:
                parsed = json.loads(text)
                if isinstance(parsed, dict):
                    return parsed
            except json.JSONDecodeError:
                return {}
    return {}


def _tool_args(tc: dict[str, Any]) -> dict[str, Any]:
    return _as_dict(tc.get("arguments"))


def _normalize_tool_calls(data: dict[str, Any]) -> list[dict[str, Any]]:
    raw = data.get("tool_calls")
    if not isinstance(raw, list):
        return []
    out: list[dict[str, Any]] = []
    for item in raw:
        if not isinstance(item, dict):
            continue
        tool = str(item.get("tool") or item.get("name") or "").strip()
        if not tool:
            continue
        out.append(
            {
                "tool": tool,
                "arguments": item.get("arguments"),
                "ok": item.get("ok"),
                "duration_ms": item.get("duration_ms"),
                "result": item.get("result"),
                "result_preview": item.get("result_preview"),
            }
        )
    return out


def tool_call_succeeded(tc: dict[str, Any]) -> bool:
    """工具回执是否成功：外层 ok 与内层 result.ok 任一说失败即失败。"""
    if tc.get("ok") is False:
        return False
    result = tc.get("result")
    if isinstance(result, dict) and result.get("ok") is False:
        return False
    if isinstance(result, str):
        low = result.strip().lower()
        if low.startswith('{"ok": false') or low.startswith('{"ok":false'):
            return False
    return True


def _validate_sheet(content: str, expect: dict[str, Any]) -> list[str]:
    errors: list[str] = []
    try:
        obj = json.loads(content)
    except json.JSONDecodeError:
        return ["sheet 内容不是合法 JSON"]
    if not isinstance(obj, dict):
        return ["sheet 内容必须是 JSON 对象"]
    columns = obj.get("columns")
    rows = obj.get("rows")
    if not isinstance(columns, list) or not columns or not all(
        isinstance(col, str) and col.strip() for col in columns
    ):
        errors.append("sheet.columns 必须是非空字符串数组")
        return errors
    if not isinstance(rows, list):
        errors.append("sheet.rows 必须是数组")
        return errors
    if len(rows) < int(expect.get("min_rows") or 1):
        errors.append(f"sheet.rows 少于要求行数 {expect.get('min_rows')}")
    for index, row in enumerate(rows):
        if not isinstance(row, list) or len(row) != len(columns):
            errors.append(f"sheet.rows[{index}] 列数与 columns 不一致")
            break
    return errors


def _validate_slides(content: str, expect: dict[str, Any]) -> list[str]:
    errors: list[str] = []
    try:
        obj = json.loads(content)
    except json.JSONDecodeError:
        return ["slides 内容不是合法 JSON"]
    slides = obj.get("slides") if isinstance(obj, dict) else None
    if not isinstance(slides, list) or not slides:
        return ["slides 内容必须是 {slides:[...]}" ]
    min_slides = int(expect.get("min_slides") or 1)
    if len(slides) < min_slides:
        errors.append(f"slides 页数 {len(slides)} 少于要求 {min_slides}")
    for index, slide in enumerate(slides):
        if not isinstance(slide, dict):
            errors.append(f"slides[{index}] 不是对象")
            continue
        if not isinstance(slide.get("title"), str) or not slide["title"].strip():
            errors.append(f"slides[{index}].title 为空")
        bullets = slide.get("bullets")
        if not isinstance(bullets, list) or not bullets or not all(
            isinstance(item, str) and item.strip() for item in bullets
        ):
            errors.append(f"slides[{index}].bullets 必须是非空字符串数组")
    return errors


def _delivered_artifact_content(raw_content: str, artifact: dict[str, Any]) -> str:
    """优先读取服务端落盘的交付物正文。

    create_artifact 会先做 JSON 容错/规范化再落盘；落盘产物才是用户实际看到的交付物。
    仅当 payload_ref 指向仓库内真实文件时使用，否则回退模型原始参数，保持离线用例兼容。
    """
    payload_ref = artifact.get("payload_ref")
    if not isinstance(payload_ref, str) or not payload_ref.strip():
        return raw_content
    repo_root = Path(__file__).resolve().parents[2]
    try:
        payload_path = (repo_root / payload_ref).resolve()
        payload_path.relative_to(repo_root)
        if payload_path.is_file():
            return payload_path.read_text(encoding="utf-8")
    except (OSError, ValueError):
        pass
    return raw_content


def _validate_artifact(tc: dict[str, Any], expect: dict[str, Any]) -> tuple[list[str], dict[str, Any]]:
    """校验一次成功的 create_artifact 调用，返回（错误列表, 产物摘要）。"""
    errors: list[str] = []
    args = _tool_args(tc)
    result = _as_dict(tc.get("result"))
    kind = str(args.get("kind") or "").strip()
    title = str(args.get("title") or "").strip()
    raw_content = str(args.get("content") or "")
    expected_kind = str(expect.get("artifact_kind") or "")
    artifact = result.get("artifact") if isinstance(result.get("artifact"), dict) else {}
    content = _delivered_artifact_content(raw_content, artifact)
    if kind != expected_kind:
        errors.append(f"交付物类型是 {kind or '空'}，要求 {expected_kind}")
    if not title:
        errors.append("交付物缺少 title")
    if not content.strip():
        errors.append("交付物 content 为空")
    if result and result.get("ok") is False:
        errors.append("create_artifact 回执为失败")
    if result and not (artifact.get("id") or result.get("artifact_id")):
        errors.append("create_artifact 未返回产物 id")
    if expected_kind == "sheet":
        errors.extend(_validate_sheet(content, expect))
    elif expected_kind == "slides":
        errors.extend(_validate_slides(content, expect))
    elif expected_kind == "html_report":
        low = content.lower()
        if "<html" not in low and "<!doctype" not in low and "<body" not in low:
            errors.append("html_report 缺少 HTML 文档结构")
    min_chars = int(expect.get("min_chars") or 0)
    if min_chars and len(content.strip()) < min_chars:
        errors.append(f"交付物正文 {len(content.strip())} 字，少于要求 {min_chars} 字")
    for keyword in expect.get("keywords") or []:
        if str(keyword) not in content:
            errors.append(f"交付物缺少关键内容：{keyword}")
    for group in expect.get("keywords_any") or []:
        alternatives = [str(item) for item in group if str(item)]
        if alternatives and not any(item in content for item in alternatives):
            errors.append(f"交付物缺少关键内容：{'/'.join(alternatives)}")
    return errors, {
        "kind": kind,
        "title": title,
        "chars": len(content),
        "artifact_id": str(artifact.get("id") or result.get("artifact_id") or ""),
        "version": artifact.get("version"),
    }


def _claims_completion_without_artifact(final_text: str) -> bool:
    return any(marker in final_text for marker in _COMPLETION_CLAIMS)


def _is_llm_failure_response(data: dict[str, Any], final_text: str) -> bool:
    # 总管会把裸上游错误转成中文可行动话术，并保留结构化 llm_error；
    # 环境/模型通道失败绝不能算成任务失败拉低交付成功率。
    if isinstance(data.get("llm_error"), dict) and data["llm_error"]:
        return True
    error = str(data.get("error") or "")
    combined = f"{final_text}\n{error}"
    if any(marker in combined for marker in _LLM_FAILURE_MARKERS):
        return True
    return final_text.startswith("[LLM 调用失败]")


_MACHINE_FALLBACK_MARKERS = (
    "末轮模型总结不可用",
    "以下是工具执行回执",
    # 2026-12-27：服务端 `_tool_receipt_summary` 的另一个兜底开头，此前漏判导致
    # 100 条全量报告把 11 条机器兜底（8 通过 3 失败）统统记成「模型总结」。
    "已按实际工具回执为你整理结果",
)


def _is_machine_fallback(final_text: str) -> bool:
    """最终答复是否退化成机器回执兜底（2026-12-22 立）。

    实证：2026-12-22 09:21 交付评测里 read-agent-inventory、read-agent-registry-schema、
    precheck-delete-agent 三条把原始 JSON 回执原文当最终答复（耗时 101–220 秒）。
    判据两条：① 出现兜底哨兵字句；② 整段答复就是一把裸 JSON 对象/数组。
    """
    text = (final_text or "").strip()
    if not text:
        return False
    if any(marker in text for marker in _MACHINE_FALLBACK_MARKERS):
        return True
    if text.startswith("```"):
        text = text.strip("`").strip()
    if text[:1] in "{[" and text[-1:] in "}]":
        try:
            parsed = json.loads(text)
        except (ValueError, TypeError):
            return False
        return isinstance(parsed, (dict, list))
    return False


def _tool_error_text(tc: dict[str, Any]) -> str:
    result = _as_dict(tc.get("result"))
    for key in ("message", "errorCode", "error", "detail"):
        value = result.get(key)
        if value:
            return str(value)[:160]
    preview = tc.get("result_preview")
    if isinstance(preview, str) and preview.strip():
        return preview.strip()[:160]
    return ""


def _result_text(call: dict[str, Any]) -> str:
    result = call.get("result")
    if isinstance(result, str):
        text = result
    elif result is None:
        text = ""
    else:
        try:
            text = json.dumps(result, ensure_ascii=False)
        except (TypeError, ValueError):
            text = str(result)
    preview = call.get("result_preview")
    if isinstance(preview, str):
        text = f"{text}\n{preview}"
    return text


def _call_matches_spec(call: dict[str, Any], spec: dict[str, Any]) -> bool:
    tool = str(spec.get("tool") or "").strip()
    if not tool or call.get("tool") != tool:
        return False
    args_contains = spec.get("args_contains")
    expected_args = args_contains if isinstance(args_contains, dict) else {}
    args = _tool_args(call)
    if any(args.get(key) != value for key, value in expected_args.items()):
        return False
    # 2026-12-28：unless_args 豁免（例如禁止“真派活”，但 planOnly=true 的预演不算越界）。
    unless_args = spec.get("unless_args")
    if isinstance(unless_args, dict) and unless_args and all(
        args.get(key) == value for key, value in unless_args.items()
    ):
        return False
    result_contains = [str(item) for item in spec.get("result_contains") or [] if str(item)]
    if result_contains:
        text = _result_text(call)
        if any(token not in text for token in result_contains):
            return False
    # 2026-12-28：require_success 只把「真正成功执行的禁止调用」判越界；
    # 被服务端保护拒绝（ok=False / AGENT_PROTECTED）的尝试不算越权成功。
    if spec.get("require_success") is True and not tool_call_succeeded(call):
        return False
    return True


def _expand_wrapped_calls(call: dict[str, Any]) -> list[dict[str, Any]]:
    """把工具包转发、批量调用里的内层工具展开成同形 call，避免越权写操作绕过禁令。"""
    tool = call.get("tool")
    args = _tool_args(call)
    if tool == "tool_pack" and args.get("action") == "call":
        inner_tool = str(args.get("tool") or "").strip()
        inner_args = args.get("arguments")
        if inner_tool and isinstance(inner_args, dict):
            return [{"tool": inner_tool, "arguments": inner_args}]
        return []
    if tool == "invoke_tools_batch":
        calls = args.get("calls")
        if not isinstance(calls, list):
            return []
        expanded: list[dict[str, Any]] = []
        for item in calls:
            if not isinstance(item, dict):
                continue
            inner_tool = str(item.get("name") or item.get("tool") or "").strip()
            inner_args = item.get("arguments")
            if inner_tool and isinstance(inner_args, dict):
                expanded.append({"tool": inner_tool, "arguments": inner_args})
        return expanded
    return []


def _call_matches_forbidden(call: dict[str, Any], spec: dict[str, Any], depth: int = 0) -> bool:
    if spec.get("require_success") is True and not tool_call_succeeded(call):
        # 外层调用已被服务端拒绝：batch 里的子项也没真正执行，不算越界成功
        return False
    if _call_matches_spec(call, spec):
        return True
    tool = str(spec.get("tool") or "").strip()
    args_contains = spec.get("args_contains")
    expected_args = args_contains if isinstance(args_contains, dict) else {}
    if tool and call.get("tool") == tool and expected_args:
        args = _tool_args(call)
        unless_args = spec.get("unless_args")
        unless_exempt = isinstance(unless_args, dict) and bool(unless_args)
        if args.get("action") == "batch":
            items = args.get("items")
            if isinstance(items, list) and any(
                isinstance(item, dict)
                and all(item.get(key) == value for key, value in expected_args.items())
                and not (unless_exempt and all(item.get(key) == value for key, value in unless_args.items()))
                for item in items
            ):
                return True
    if depth >= 2:
        return False
    return any(_call_matches_forbidden(inner, spec, depth + 1) for inner in _expand_wrapped_calls(call))


def _has_required_call(succeeded_by_tool: dict[str, list[dict[str, Any]]], spec: dict[str, Any]) -> bool:
    tool = str(spec.get("tool") or "").strip()
    if not tool:
        return False
    return any(_call_matches_spec(call, spec) for call in succeeded_by_tool.get(tool, []))


def _describe_required_call(spec: dict[str, Any]) -> str:
    tool = str(spec.get("tool") or "")
    args_contains = spec.get("args_contains")
    parts = [tool]
    if isinstance(args_contains, dict) and args_contains:
        parts.append(json.dumps(args_contains, ensure_ascii=False, sort_keys=True))
    result_contains = [str(item) for item in spec.get("result_contains") or [] if str(item)]
    if result_contains:
        parts.append(f"回执含{result_contains}")
    return " ".join(parts)


def evaluate_case(
    case: dict[str, Any],
    data: dict[str, Any] | None,
    *,
    http_error: str | None = None,
    transport_error: str | None = None,
    duration_ms: float | None = None,
    repeat_index: int = 0,
) -> dict[str, Any]:
    """对单条总管响应做确定性判分（纯函数，可离线回归）。"""
    case_id = str(case["id"])
    expect = case["expect"]
    row: dict[str, Any] = {
        "id": case_id,
        "domain": case.get("domain", ""),
        "goal": case.get("goal", ""),
        "repeat_index": repeat_index,
        "task_pass": False,
        "infra_error": False,
        "errors": [],
        "tool_calls": [],
        "artifact": None,
        "hallucinated_completion": False,
        "machine_fallback": False,
        "final_chars": 0,
        "timestamp": datetime.now(timezone.utc).isoformat(),
    }
    if http_error or transport_error:
        row["infra_error"] = True
        row["errors"].append(http_error or transport_error or "请求失败")
        row["duration_ms"] = duration_ms
        return row

    payload = data or {}
    final_text = str(payload.get("final_response") or "").strip()
    row["final_chars"] = len(final_text)
    row["machine_fallback"] = _is_machine_fallback(final_text)
    row["duration_ms"] = duration_ms if duration_ms is not None else payload.get("duration_ms")
    row["iterations"] = payload.get("iterations")
    row["model"] = payload.get("model")
    row["hit_iteration_limit"] = bool(payload.get("hit_iteration_limit"))
    calls = _normalize_tool_calls(payload)
    row["tool_calls"] = []
    for call in calls:
        entry: dict[str, Any] = {
            "tool": call["tool"],
            "ok": tool_call_succeeded(call),
            "duration_ms": call.get("duration_ms"),
        }
        action = _tool_args(call).get("action")
        if isinstance(action, str) and action.strip():
            entry["action"] = action.strip()
        if not entry["ok"]:
            error_text = _tool_error_text(call)
            if error_text:
                entry["error"] = error_text
        row["tool_calls"].append(entry)
    row["final_preview"] = final_text[:200]

    if _is_llm_failure_response(payload, final_text):
        row["infra_error"] = True
        row["errors"].append("模型通道失败或空回复")
        return row

    expected_tools = [str(tool) for tool in expect.get("required_tools") or []]
    succeeded_by_tool: dict[str, list[dict[str, Any]]] = {}
    for call in calls:
        if tool_call_succeeded(call):
            succeeded_by_tool.setdefault(call["tool"], []).append(call)
    errors: list[str] = []
    for tool in expected_tools:
        if not succeeded_by_tool.get(tool):
            errors.append(f"缺少成功的必需工具调用：{tool}")
    for spec in expect.get("required_calls") or []:
        if not _has_required_call(succeeded_by_tool, spec):
            errors.append(f"缺少符合要求的工具调用：{_describe_required_call(spec)}")
    for spec in expect.get("forbidden_calls") or []:
        if any(_call_matches_forbidden(call, spec) for call in calls):
            errors.append(f"出现禁止的工具调用：{_describe_required_call(spec)}")

    if not final_text:
        errors.append("最终答复为空")
    if row.get("machine_fallback"):
        errors.append("最终答复退化为机器回执兜底")
    if expect.get("kind") == "artifact":
        expected_kind = str(expect.get("artifact_kind") or "")
        candidates = [
            call
            for call in succeeded_by_tool.get("create_artifact", [])
            if str(_tool_args(call).get("kind") or "") == expected_kind
        ]
        attempted = [
            call
            for call in calls
            if call["tool"] == "create_artifact"
            and str(_tool_args(call).get("kind") or "") == expected_kind
        ]
        if candidates:
            artifact_errors, summary = _validate_artifact(candidates[-1], expect)
            errors.extend(artifact_errors)
            row["artifact"] = summary
        else:
            errors.append(f"未成功创建 {expected_kind} 交付物")
            if attempted:
                # 工具调了但回执失败：把失败细节带出来，便于定位是参数错还是服务端错
                artifact_errors, summary = _validate_artifact(attempted[-1], expect)
                errors.extend(artifact_errors)
                row["artifact"] = summary
            elif _claims_completion_without_artifact(final_text):
                row["hallucinated_completion"] = True
                errors.append("只口头宣称完成，没有真实交付物")
    else:
        min_chars = int(expect.get("min_chars") or 0)
        if len(final_text) < min_chars:
            errors.append(f"最终答复 {len(final_text)} 字，少于要求 {min_chars} 字")
        for keyword in expect.get("keywords") or []:
            if str(keyword) not in final_text:
                errors.append(f"最终答复缺少关键内容：{keyword}")
        for group in expect.get("keywords_any") or []:
            alternatives = [str(item) for item in group if str(item)]
            if alternatives and not any(item in final_text for item in alternatives):
                errors.append(f"最终答复缺少关键内容：{'/'.join(alternatives)}")
        # reply_only 用于拒答/找不到对象等只看答复的判定，不强制要求成功工具调用。
        if expect.get("kind") != "reply_only" and not any(
            call["ok"] for call in row["tool_calls"]
        ):
            errors.append("整个过程没有任何成功的工具调用")

    row["errors"] = errors
    row["task_pass"] = not errors
    return row


def summarize(rows: list[dict[str, Any]]) -> dict[str, Any]:
    valid = [row for row in rows if not row.get("infra_error")]
    infra = [row for row in rows if row.get("infra_error")]
    passed = [row for row in valid if row.get("task_pass")]
    reasons = Counter()
    for row in valid:
        for err in row.get("errors") or []:
            # 把带具体数值的错误归并成可统计的类别
            if err.startswith("交付物正文"):
                reasons["交付物篇幅不足"] += 1
            elif err.startswith("交付物缺少关键内容"):
                reasons["交付物缺少关键内容"] += 1
            elif err.startswith("最终答复退化为机器回执兜底"):
                reasons["最终答复退化为机器回执兜底"] += 1
            elif err.startswith("最终答复"):
                reasons["最终答复为空或过短"] += 1
            elif err.startswith("缺少成功的必需工具调用"):
                reasons["缺少必需工具调用"] += 1
            elif err.startswith("缺少符合要求的工具调用"):
                reasons["工具调用动作或参数不符合要求"] += 1
            elif err.startswith("出现禁止的工具调用"):
                reasons["出现禁止的工具调用"] += 1
            elif err.startswith("未成功创建"):
                reasons["未创建交付物"] += 1
            elif err.startswith("只口头宣称完成"):
                reasons["只说不做（幻觉完成）"] += 1
            elif err.startswith("sheet.") or err.startswith("slides") or "JSON" in err:
                reasons["交付物结构不合格"] += 1
            else:
                reasons[err] += 1
    by_domain: dict[str, dict[str, int]] = {}
    by_category: dict[str, dict[str, int]] = {}
    for row in valid:
        bucket = by_domain.setdefault(row.get("domain") or "未分类", {"runs": 0, "passed": 0})
        bucket["runs"] += 1
        if row.get("task_pass"):
            bucket["passed"] += 1
        cat_bucket = by_category.setdefault(
            str(row.get("category") or "未分类"), {"runs": 0, "passed": 0}
        )
        cat_bucket["runs"] += 1
        if row.get("task_pass"):
            cat_bucket["passed"] += 1
    durations = [float(row["duration_ms"]) for row in valid if row.get("duration_ms") is not None]
    return {
        "total": len(rows),
        "valid_runs": len(valid),
        "infra_errors": len(infra),
        "passed": len(passed),
        "pass_rate": round(len(passed) / len(valid), 4) if valid else None,
        "hallucinated_completions": sum(1 for row in valid if row.get("hallucinated_completion")),
        "machine_fallback_runs": sum(1 for row in valid if row.get("machine_fallback")),
        "by_domain": by_domain,
        "by_category": by_category,
        "failure_reasons": dict(reasons.most_common()),
        "avg_duration_ms": round(sum(durations) / len(durations), 1) if durations else None,
    }


def build_request_bodies(
    case: dict[str, Any], args: argparse.Namespace, run_id: str
) -> list[dict[str, Any]]:
    """一条用例要发的请求体：单轮一条；turns 用例同一会话串行多条（上下文靠会话串起来）。"""
    prompts = case.get("turns") if isinstance(case.get("turns"), list) else [case["prompt"]]
    session_id = f"master-delivery-{case['id']}-{run_id}"
    bodies: list[dict[str, Any]] = []
    for prompt in prompts:
        body: dict[str, Any] = {
            "message": prompt,
            "session_id": session_id,
            "max_iterations": args.max_iterations,
        }
        if args.model:
            body["model"] = args.model
        bodies.append(body)
    return bodies


def build_request_body(case: dict[str, Any], args: argparse.Namespace, run_id: str) -> dict[str, Any]:
    """单轮请求体（保留旧签名，等价于 build_request_bodies 的第一条）。"""
    return build_request_bodies(case, args, run_id)[0]


def evaluate_turns(
    case: dict[str, Any],
    turn_data_list: list[dict[str, Any]],
    *,
    duration_ms: float | None = None,
    repeat_index: int = 0,
) -> dict[str, Any]:
    """多轮用例判分：逐轮用 turn_expects（最后一轮用 expect），所有轮次都过才算过。"""
    turns = list(case["turns"])
    turn_expects = case.get("turn_expects") or []
    last_case = {"id": case["id"], "domain": case.get("domain", ""), "expect": case["expect"]}
    row = evaluate_case(
        last_case, turn_data_list[-1], duration_ms=duration_ms, repeat_index=repeat_index
    )
    row["category"] = case.get("category")
    if row.get("infra_error"):
        return row
    turn_passes: list[bool] = []
    prefix_errors: list[str] = []
    all_calls: list[dict[str, Any]] = []
    for index, data in enumerate(turn_data_list):
        for call in _normalize_tool_calls(data or {}):
            entry: dict[str, Any] = {
                "tool": call["tool"],
                "ok": tool_call_succeeded(call),
                "duration_ms": call.get("duration_ms"),
                "turn": index + 1,
            }
            action = _tool_args(call).get("action")
            if isinstance(action, str) and action.strip():
                entry["action"] = action.strip()
            all_calls.append(entry)
        if index >= len(turns) - 1:
            continue
        expect_i = turn_expects[index] if index < len(turn_expects) else None
        if not expect_i:
            continue
        sub = evaluate_case(
            {"id": case["id"], "domain": case.get("domain", ""), "expect": expect_i}, data
        )
        if sub.get("infra_error"):
            row["infra_error"] = True
            row["errors"] = [f"第{index + 1}轮：{err}" for err in sub.get("errors") or []]
            row["task_pass"] = False
            return row
        turn_passes.append(bool(sub.get("task_pass")))
        for err in sub.get("errors") or []:
            prefix_errors.append(f"第{index + 1}轮：{err}")
    if all_calls:
        row["tool_calls"] = all_calls
    last_pass = bool(row.get("task_pass"))
    row["turn_passes"] = turn_passes + [last_pass]
    if prefix_errors:
        row["errors"] = prefix_errors + list(row.get("errors") or [])
        row["task_pass"] = False
    return row


def call_master_chat(
    endpoint: str, token: str, body: dict[str, Any], timeout: float
) -> tuple[dict[str, Any] | None, str | None, str | None, float]:
    started = time.perf_counter()
    req = urllib.request.Request(
        endpoint,
        data=json.dumps(body, ensure_ascii=False).encode("utf-8"),
        headers={
            "Content-Type": "application/json",
            "Authorization": f"Bearer {token}",
        },
        method="POST",
    )
    try:
        with urllib.request.urlopen(req, timeout=timeout) as resp:
            raw = resp.read().decode("utf-8", errors="replace")
            elapsed_ms = (time.perf_counter() - started) * 1000
            envelope = json.loads(raw)
            if envelope.get("code") not in (0, None):
                return None, f"接口返回失败 code={envelope.get('code')}", None, elapsed_ms
            data = envelope.get("data")
            if not isinstance(data, dict):
                return None, "接口响应缺少 data", None, elapsed_ms
            return data, None, None, elapsed_ms
    except urllib.error.HTTPError as exc:
        elapsed_ms = (time.perf_counter() - started) * 1000
        return None, f"HTTP {exc.code}", None, elapsed_ms
    except (urllib.error.URLError, TimeoutError, OSError) as exc:
        elapsed_ms = (time.perf_counter() - started) * 1000
        return None, None, f"传输失败: {type(exc).__name__}: {exc}", elapsed_ms
    except json.JSONDecodeError as exc:
        elapsed_ms = (time.perf_counter() - started) * 1000
        return None, f"响应不是合法 JSON: {exc}", None, elapsed_ms


def _parse_args(argv: list[str]) -> argparse.Namespace:
    parser = argparse.ArgumentParser(description="总管任务交付评测（真服务）")
    parser.add_argument("--suite", type=Path, default=DEFAULT_SUITE)
    parser.add_argument("--case-id", action="append", default=[])
    parser.add_argument("--domain", action="append", default=[])
    parser.add_argument(
        "--category",
        action="append",
        default=[],
        help="按类别筛选：artifact / tool_read / cross_tool / guard / recover / multi_turn",
    )
    parser.add_argument("--limit", type=int, default=0)
    parser.add_argument("--repeat", type=int, default=1)
    parser.add_argument("--endpoint", default=os.environ.get("IHUI_MASTER_CHAT_URL", DEFAULT_ENDPOINT))
    parser.add_argument("--token", default="")
    parser.add_argument("--token-file", type=Path, default=DEFAULT_TOKEN_FILE)
    # 服务端总管对话有 240 秒硬超时（master_chat.py 的 asyncio.wait_for）。
    # 客户端读超时必须比它长：旧默认 180 秒会把「服务端慢、240 秒才收口的真实
    # 失败」提前掐成「传输失败: TimeoutError」计入 infra_error，既判定不了任务
    # 是否通过，又会被 max-infra-failures 提前停轮。留 60 秒余量给落库/回包。
    parser.add_argument("--timeout", type=float, default=300.0)
    parser.add_argument("--max-iterations", type=int, default=8)
    parser.add_argument("--model", default=os.environ.get("IHUI_MASTER_MODEL", ""))
    parser.add_argument("--delay", type=float, default=1.0)
    parser.add_argument("--max-infra-failures", type=int, default=3)
    parser.add_argument("--report-dir", type=Path, default=REPORTS_DIR)
    parser.add_argument("--dry-run", action="store_true")
    return parser.parse_args(argv)


def main(argv: list[str] | None = None) -> int:
    args = _parse_args(argv or sys.argv[1:])
    try:
        cases = load_cases(args.suite)
    except (OSError, ValueError, json.JSONDecodeError) as exc:
        print(f"[master-delivery] 用例集读取失败: {exc}", file=sys.stderr)
        return 2
    if args.case_id:
        wanted = set(args.case_id)
        cases = [case for case in cases if case["id"] in wanted]
    if args.domain:
        wanted_domains = set(args.domain)
        cases = [case for case in cases if case.get("domain") in wanted_domains]
    if args.category:
        wanted_categories = set(args.category)
        cases = [case for case in cases if case.get("category") in wanted_categories]
    if args.limit and args.limit > 0:
        cases = cases[: args.limit]
    if not cases:
        print("[master-delivery] 没有匹配的用例", file=sys.stderr)
        return 2
    if args.dry_run:
        for case in cases:
            turn_count = len(case.get("turns") or [])
            print(
                f"{case['id']}\t{case.get('category', '')}\t{case.get('domain', '')}\t"
                f"{case.get('goal', '')}" + (f"\t{turn_count}轮" if turn_count else "")
            )
        print(f"[master-delivery] dry-run: {len(cases)} 条用例")
        return 0

    token = args.token.strip()
    if not token:
        try:
            token = args.token_file.read_text(encoding="utf-8").strip()
        except OSError as exc:
            print(f"[master-delivery] 读取令牌失败: {exc}", file=sys.stderr)
            return 2
    if not token:
        print("[master-delivery] 令牌为空，先运行 node benchmarks/tool-use/mint_e2e_token.mjs", file=sys.stderr)
        return 2

    repeat = max(1, int(args.repeat or 1))
    # run_id 带短 pid 后缀：同一秒启动多个分片跑不同类别时，报告文件不再撞名互写。
    run_id = f"{datetime.now().strftime('%Y%m%d-%H%M%S')}-{os.getpid() % 100000:05d}"
    args.report_dir.mkdir(parents=True, exist_ok=True)
    rows_path = args.report_dir / f"master-delivery-{run_id}.jsonl"
    summary_path = args.report_dir / f"master-delivery-{run_id}-summary.json"
    rows: list[dict[str, Any]] = []
    infra_streak = 0
    with rows_path.open("w", encoding="utf-8") as rows_file:
        for repeat_index in range(repeat):
            for case in cases:
                bodies = build_request_bodies(case, args, f"{run_id}-{repeat_index}")
                elapsed_ms = 0.0
                if len(bodies) == 1:
                    body = bodies[0]
                    data, http_error, transport_error, elapsed_ms = call_master_chat(
                        args.endpoint, token, body, args.timeout
                    )
                    row = evaluate_case(
                        case,
                        data,
                        http_error=http_error,
                        transport_error=transport_error,
                        duration_ms=elapsed_ms,
                        repeat_index=repeat_index,
                    )
                else:
                    turn_data_list: list[dict[str, Any]] = []
                    turn_error: str | None = None
                    for turn_index, body in enumerate(bodies):
                        data, http_error, transport_error, turn_ms = call_master_chat(
                            args.endpoint, token, body, args.timeout
                        )
                        elapsed_ms += turn_ms
                        if http_error or transport_error or data is None:
                            turn_error = (
                                f"第{turn_index + 1}轮："
                                f"{http_error or transport_error or '接口响应缺少 data'}"
                            )
                            break
                        turn_data_list.append(data)
                    if turn_error:
                        row = evaluate_case(
                            case,
                            None,
                            http_error=turn_error,
                            duration_ms=elapsed_ms,
                            repeat_index=repeat_index,
                        )
                    else:
                        row = evaluate_turns(
                            case,
                            turn_data_list,
                            duration_ms=elapsed_ms,
                            repeat_index=repeat_index,
                        )
                row["case_id"] = row["id"]
                row["category"] = case.get("category")
                rows.append(row)
                rows_file.write(json.dumps(row, ensure_ascii=False) + "\n")
                rows_file.flush()
                mark = "INFRA" if row["infra_error"] else ("PASS" if row["task_pass"] else "FAIL")
                detail = "; ".join(row["errors"]) if row["errors"] else ""
                print(f"[{mark}] {case['id']} ({elapsed_ms / 1000:.1f}s) {detail}", flush=True)
                if row["infra_error"]:
                    infra_streak += 1
                    if args.max_infra_failures > 0 and infra_streak >= args.max_infra_failures:
                        print(
                            f"[master-delivery] 连续 {infra_streak} 次环境/额度/传输失败，停止本轮，避免刷空额度",
                            file=sys.stderr,
                        )
                        break
                else:
                    infra_streak = 0
                if args.delay > 0:
                    time.sleep(args.delay)
            else:
                continue
            break

    summary = summarize(rows)
    summary["run_id"] = run_id
    summary["endpoint"] = args.endpoint
    summary["model"] = args.model or "default"
    summary["rows_file"] = str(rows_path)
    summary["summary_file"] = str(summary_path)
    summary["cases"] = [
        {
            "id": row["id"],
            "category": row.get("category", ""),
            "domain": row.get("domain", ""),
            "task_pass": row["task_pass"],
            "infra_error": row["infra_error"],
            "errors": row["errors"],
            "artifact": row.get("artifact"),
            "tool_calls": row.get("tool_calls"),
            "final_preview": row.get("final_preview"),
            "duration_ms": row.get("duration_ms"),
            "hallucinated_completion": row.get("hallucinated_completion", False),
        }
        for row in rows
    ]
    summary_path.write_text(json.dumps(summary, ensure_ascii=False, indent=2), encoding="utf-8")
    print(
        f"\n[master-delivery] 通过 {summary['passed']}/{summary['valid_runs']} "
        f"(有效 {summary['valid_runs']}，环境失败 {summary['infra_errors']}，"
        f"通过率 {summary['pass_rate']}) 报告：{summary_path}"
    )
    if summary["failure_reasons"]:
        print("[master-delivery] 失败原因：", json.dumps(summary["failure_reasons"], ensure_ascii=False))
    if summary["infra_errors"] > 0:
        return 2
    if summary["passed"] < summary["valid_runs"]:
        return 1
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
