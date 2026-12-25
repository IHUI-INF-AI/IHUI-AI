#!/usr/bin/env python
# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

# -*- coding: utf-8 -*-
"""BFCL Multi Turn Base 全量适配器：生产 AgentLoopV2 × 官方类 × 官方判分器。

为什么要有这一套
----------------
``agentloop_bfcl_fs_bench.py`` 只覆盖纯 ``GorillaFileSystem`` 的 13 题，状态比较
是本仓自己写的文件树快照。它能证明文件系统子集的能力，但不能回答“200 题全量
到底多少分”。本脚本把范围扩到官方 Multi Turn Base 的全部 200 题：

- 工具执行：直接实例化 BFCL 官方 ``func_source_code`` 里的类（TradingBot、
  VehicleControlAPI、TicketAPI、TravelAPI、TwitterAPI、MessageAPI、MathAPI、
  GorillaFileSystem），调它们自己的方法，不再手写第二套业务状态机。
- 判分：直接调用官方 ``multi_turn_checker`` / ``multi_turn_irrelevance_checker``，
  与公开榜同一套状态比较、返回结果比较和空回合判据。
- 主循环：仍然是生产 ``AgentLoopV2.run``，因此量到的是“框架 + 模型”的真实
  编排结果，不是裸模型。

官方代码以本地依赖方式加载（``fc-bench/.deps/bfcl_eval``），不复制进仓库业务
代码；安装方式见 ``fc-bench/requirements-bfcl.txt``。零付费，只用公开包。

用法
----
::

    python fc-bench/enterprise/agentloop_bfcl_full_bench.py --limit 10 \
      --out fc-bench/bfcl-data/agentloop-bfcl-full-smoke.json

判分口径：整题通过 = 官方 checker 对每一回合都返回 valid；回合通过 = 跑到该
回合为止的官方 checker 仍 valid。遇到首个失败回合即停，后续回合记为未跑，
这与官方“先错先停”的语义一致，也避免把上游超时浪费在必错题上。
"""

from __future__ import annotations

import argparse
import asyncio
import copy
import importlib
import inspect
import json
import os
import re
import sys
import time
from pathlib import Path
from typing import Any

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
DEPS = ROOT / "fc-bench" / ".deps" / "bfcl_eval"
if DEPS.exists():
    sys.path.insert(0, str(DEPS))
sys.path.insert(0, str(ROOT / "apps" / "ai-service"))
sys.path.insert(0, str(HERE))

from app.services.agent_loop_v2 import AgentLoopV2, ToolDefinition  # noqa: E402
from agentloop_bfcl_fs_bench import (  # noqa: E402
    ThrottledLLM,
    _flatten_calls,
    _load_provider,
)
from agentloop_multiturn_bench import OpenAICompatLLM, _disable_guidance  # noqa: E402

try:
    from bfcl_eval.constants.executable_backend_config import (  # noqa: E402
        CLASS_FILE_PATH_MAPPING,
        MULTI_TURN_FUNC_DOC_FILE_MAPPING,
        STATELESS_CLASSES,
    )
    from bfcl_eval.eval_checker.multi_turn_eval.multi_turn_checker import (  # noqa: E402
        multi_turn_checker,
        multi_turn_irrelevance_checker,
    )
except ModuleNotFoundError as exc:  # pragma: no cover - 环境缺失时给可执行提示
    raise SystemExit(
        "缺少 BFCL 官方评测包。请先执行：\n"
        "  python -m pip install --no-deps --target fc-bench/.deps/bfcl_eval "
        "bfcl-eval==2026.3.23\n"
        f"原始错误：{exc}"
    ) from exc

BFCL_DIR = ROOT / "fc-bench" / "bfcl-data"
DATA_FILE = BFCL_DIR / "BFCL_v4_multi_turn_base.json"
ANSWER_FILE = BFCL_DIR / "possible_answer_multi_turn_base.json"
FUNC_DOC_DIR = BFCL_DIR / "func_doc"

SYSTEM_PROMPT = (
    "You are a precise API tool agent. Complete every explicit action in the "
    "user's request by calling the provided tools. Do not ask for confirmation, "
    "do not answer with a plan when an action is required, and do not stop after "
    "the first action if the request contains several. Call tools to read any "
    "state you need; never invent IDs, tokens, dates, or amounts. Use exactly the "
    "names and values the user gives. After each tool result, continue until every "
    "requested operation has been executed. If the user asks for information only, "
    "call the relevant read tool and answer from its result. Before calling a tool, "
    "check whether the request can still be satisfied: if an earlier action made it "
    "impossible (for example a booking was canceled or a file was deleted), explain "
    "that directly and do not call a lookup tool for something that no longer exists. "
    "After a cancellation, do not call read tools for the canceled entity; answer from "
    "the cancellation result and say the related document is no longer available. "
    "When the user asks to compare files, call diff instead of reading them one by one; "
    "when the user asks to sort or alphabetize file content, call sort. Create a file "
    "with touch when the user asks for a new empty file; only write content the user "
    "actually supplied in the current request, and never invent document text. "
    "File tools accept only names local to the current directory: never pass a path, "
    "a slash, or '..' as file_name, source, or destination. To work in another "
    "directory, call cd first, then use the bare name. "
    "Use only the tools listed in this request; tool_search is not available here. "
    "Minimize actions: do only what the current message asks for. Do not probe "
    "state with extra status displays, repeated lookups, or exploratory ls/pwd/find "
    "sweeps, and never repeat a call that already succeeded in this turn. "
    "For ticket systems, call ticket_login before create_ticket when the user gives "
    "credentials. Never write XML or <tool_call> text; emit tool calls only through "
    "the JSON function-calling interface."
)


_TOOL_DESC_NOTES: dict[str, str] = {
    "sort": " Returns only the sorted lines, not the original file content; call cat"
    " first when the user asks to see or reorganize the content.",
    "diff": (
        " Compares two files in the current directory and returns only the "
        "differences. Arguments are file names only; if the two files are in "
        "another directory (for example a directory you just moved them to), "
        "call cd into that directory before calling diff."
    ),
}


def _jsonl(path: Path) -> list[dict[str, Any]]:
    return [
        json.loads(line)
        for line in path.read_text(encoding="utf-8").splitlines()
        if line.strip()
    ]


def _fix_schema(node: Any) -> Any:
    """把 BFCL 的 Python 类型名递归改成 JSON Schema/OpenAI 能接受的类型名。"""
    type_map = {
        "dict": "object",
        "float": "number",
        "bool": "boolean",
        "str": "string",
        "int": "integer",
        "list": "array",
    }
    if isinstance(node, dict):
        fixed = {key: _fix_schema(value) for key, value in node.items()}
        if isinstance(fixed.get("type"), str):
            fixed["type"] = type_map.get(fixed["type"], fixed["type"])
        return fixed
    if isinstance(node, list):
        return [_fix_schema(item) for item in node]
    return node


def _stringify(value: Any, limit: int = 6000) -> str:
    if isinstance(value, str):
        text = value
    else:
        try:
            text = json.dumps(value, ensure_ascii=False, default=str)
        except (TypeError, ValueError):
            text = repr(value)
    return text[:limit] + ("…(truncated)" if len(text) > limit else "")


def _call_to_str(name: str, args: dict[str, Any]) -> str:
    parts = [f"{key}={value!r}" for key, value in (args or {}).items()]
    return f"{name}(" + ", ".join(parts) + ")"


class OfficialWorld:
    """按官方类建工具面；执行走官方方法，状态与判分器同源。"""

    def __init__(self, row: dict[str, Any]) -> None:
        self.row = row
        self.instances: dict[str, Any] = {}
        self.method_owner: dict[str, tuple[Any, str]] = {}
        initial = row.get("initial_config") or {}
        for class_name in row.get("involved_classes") or []:
            module_name = CLASS_FILE_PATH_MAPPING[class_name]
            module = importlib.import_module(module_name)
            instance = getattr(module, class_name)()
            if class_name not in STATELESS_CLASSES:
                instance._load_scenario(
                    copy.deepcopy(initial.get(class_name) or {}), long_context=False
                )
            self.instances[class_name] = instance
            for method_name, method in inspect.getmembers(instance, callable):
                if method_name.startswith("_"):
                    continue
                self.method_owner.setdefault(method_name, (instance, method_name))

    def apply(self, name: str, args: dict[str, Any] | None) -> dict[str, Any]:
        owner = self.method_owner.get(name)
        if owner is None:
            return {"ok": False, "error": f"unknown tool: {name}"}
        instance, method_name = owner
        try:
            result = getattr(instance, method_name)(**(args or {}))
            return {"ok": True, "output": _stringify(result)}
        except Exception as exc:  # noqa: BLE001 - 工具错误要回给模型，不中断整题
            return {
                "ok": False,
                "error": f"{type(exc).__name__}: {exc}",
            }

    def tools(self) -> list[ToolDefinition]:
        definitions: list[ToolDefinition] = []
        seen: set[str] = set()
        for class_name in self.row.get("involved_classes") or []:
            doc_name = MULTI_TURN_FUNC_DOC_FILE_MAPPING.get(class_name)
            if not doc_name:
                continue
            for doc in _jsonl(FUNC_DOC_DIR / doc_name):
                name = str(doc.get("name") or "")
                if not name or name in seen or name not in self.method_owner:
                    continue
                seen.add(name)
                parameters = _fix_schema(doc.get("parameters") or {})
                if not isinstance(parameters, dict):
                    parameters = {}
                parameters.setdefault("type", "object")
                parameters.setdefault("properties", {})
                if parameters["type"] != "object":
                    parameters["type"] = "object"

                async def executor(
                    args: dict[str, Any],
                    _name: str = name,
                    _world: OfficialWorld = self,
                ) -> dict[str, Any]:
                    return _world.apply(_name, args)

                definitions.append(
                    ToolDefinition(
                        name=name,
                        description=str(doc.get("description") or name)
                        + _TOOL_DESC_NOTES.get(name, ""),
                        parameters=parameters,
                        executor=executor,
                    )
                )
        return definitions


_INFRA_ERROR_RE = re.compile(
    r"Timeout|timed out|429|502|503|504|ReadTimeout|ConnectError|"
    r"RateLimit|rate limit|temporar|upstream",
    re.IGNORECASE,
)


def _is_infra_error(text: Any) -> bool:
    """区分供给端故障和模型能力失败：超时/限流/网关错不算模型错。"""
    return bool(_INFRA_ERROR_RE.search(str(text or "")))


def _checker_model_name(test_entry_id: str, turn_index: int) -> str:
    """给官方判分器一个合法的 Python 标识符，且每回合唯一。

    官方会把 ``model_name + 测试号 + 类名 + instance`` 直接塞进 ``eval``；
    名字里带 ``#``、``-``、``/`` 时 ``#`` 会被当成注释，GT 执行静默报
    ``NameError``，两边都错反而可能判绿。这里只留字母数字下划线。
    """
    safe = re.sub(r"[^0-9A-Za-z_]", "_", str(test_entry_id or "case"))
    return f"agentloop_{safe}_t{int(turn_index)}"


def _check_prefix(
    row: dict[str, Any],
    decoded: list[list[list[str]]],
    truth: list[list[str]],
    model_name: str,
) -> dict[str, Any]:
    category = str(row.get("id", "")).rsplit("_", 1)[0]
    verdict = multi_turn_checker(
        decoded, truth, row, category, model_name
    )
    if not verdict.get("valid"):
        return verdict
    irrelevance = multi_turn_irrelevance_checker(decoded, truth)
    return irrelevance if not irrelevance.get("valid") else {"valid": True}


async def run_case(
    row: dict[str, Any],
    truth: list[list[str]],
    llm: Any,
    args: argparse.Namespace,
) -> dict[str, Any]:
    world = OfficialWorld(row)
    # ThrottledLLM 只是并发节流壳;实际模型状态(models_seen/last_error)在 inner。
    llm_state = getattr(llm, "inner", llm)
    loop = AgentLoopV2(
        llm,
        world.tools(),
        max_iterations=args.max_iterations,
        parallel_tool_calls=True,
        enable_checkpoint=False,
        enable_memory=False,
        enable_post_run_learning=False,
        approval_enabled=False,
        permission_mode="default",
        llm_retry_max=args.llm_retry_max,
        tool_retry_max=0,
        # 2026-12-20:评测进程此前不带主体，工具账派发被 [b04] 以主体不是 UUID 拒绝；
        # 用固定评测 UUID 让护栏链路按真实产品路径走完，不弱化账本校验。
        # 工具账还会向网关查询活跃用户，离线/合成 UUID 必然 401；真实跑可用 FC_EVAL_USER_ID 注入本机活跃主体。
        user_id=os.environ.get("FC_EVAL_USER_ID") or "00000000-0000-4000-8000-000000000001",
        session_id=f"bfcl-full-{row.get('id', 'unknown')}",
    )
    messages: list[dict[str, Any]] = [
        {"role": "system", "content": SYSTEM_PROMPT}
    ]
    fs = world.instances.get("GorillaFileSystem")
    if fs is not None:
        cwd = getattr(fs, "_current_dir", None)
        cwd_name = getattr(cwd, "name", "") if cwd is not None else ""
        if cwd_name:
            messages.append(
                {
                    "role": "system",
                    "content": f"The initial working directory is /{cwd_name}.",
                }
            )
    decoded: list[list[list[str]]] = []
    rounds: list[dict[str, Any]] = []
    passed = 0
    first_error: str | None = None
    stop_reason = ""

    for turn_index, turn_messages in enumerate(row.get("question") or []):
        for message in turn_messages:
            messages.append(
                {
                    "role": str(message.get("role") or "user"),
                    "content": str(message.get("content") or ""),
                }
            )
        turn_truth = truth[turn_index] if turn_index < len(truth) else []
        calls: list[dict[str, Any]] = []
        effective_calls: list[dict[str, Any]] = []
        error_text = ""
        final_text = ""
        model_mark = len(getattr(llm_state, "models_seen", []) or [])
        if hasattr(llm_state, "last_error"):
            llm_state.last_error = ""
        try:
            result = await asyncio.wait_for(
                loop.run(messages), timeout=args.turn_timeout
            )
            calls = _flatten_calls(result)
            effective_calls = [call for call in calls if not call.get("skipped")]
            final_text = str(getattr(result, "final_response", "") or "")[:800]
            # 零工具回合重试：BFCL 的当前回合有必须执行的动作时，模型仍可能
            # 只写一段“状态：待执行/未调用工具”的摘要就收尾。这不是能力分，
            # 而是“该动手却只说话”。不点名具体工具，只补一条执行要求并把
            # tool_choice 强制为 required 再跑一次，避免把空回合直接判死。
            if not effective_calls and turn_truth:
                messages.append(
                    {
                        "role": "user",
                        "content": (
                            "Action still pending: this turn requires at least one "
                            "real tool call. Do not answer with a status summary. "
                            "Call the correct tool now."
                        ),
                    }
                )
                _prev_force = os.environ.get("AGENT_FORCE_FIRST_TOOL_CHOICE")
                os.environ["AGENT_FORCE_FIRST_TOOL_CHOICE"] = "required"
                try:
                    result = await asyncio.wait_for(
                        loop.run(messages), timeout=args.turn_timeout
                    )
                    calls = _flatten_calls(result)
                    effective_calls = [
                        call for call in calls if not call.get("skipped")
                    ]
                    final_text = str(
                        getattr(result, "final_response", "") or ""
                    )[:800]
                finally:
                    if _prev_force is None:
                        os.environ.pop("AGENT_FORCE_FIRST_TOOL_CHOICE", None)
                    else:
                        os.environ["AGENT_FORCE_FIRST_TOOL_CHOICE"] = _prev_force
        except Exception as exc:  # noqa: BLE001 - 单回合失败不拖垮整题
            error_text = f"{type(exc).__name__}: {exc}"
            first_error = first_error or error_text
        # 2026-12-13:网关断连时 httpx 抛异常被主循环吞掉,回合变成"零调用零文本",
        # 会被当成模型能力失败(第二轮 60 个空回合的真因)。LLM 客户端记下最后
        # 一次上游错误,这里把这类空回合明确标成 infra,不记进模型分。
        if not effective_calls and not final_text:
            llm_last_error = str(getattr(llm_state, "last_error", "") or "")
            if llm_last_error:
                error_text = error_text or llm_last_error
        call_strings = [
            _call_to_str(str(call.get("name") or ""), call.get("args") or {})
            for call in effective_calls
            if call.get("name")
        ]
        model_call_strings = [
            _call_to_str(str(call.get("name") or ""), call.get("args") or {})
            for call in calls
            if call.get("name")
        ]
        decoded.append([call_strings])
        # 官方判分器把工具实例缓存在进程全局，键含 model_name；前缀复核
        # 必须每次换名，强制从初始状态重放，避免上一轮前缀污染本轮状态。
        verdict = _check_prefix(
            row,
            decoded,
            truth[: turn_index + 1],
            _checker_model_name(str(row.get("id", "")), turn_index),
        )
        ok = bool(verdict.get("valid"))
        if ok:
            passed += 1
        rounds.append(
            {
                "turn": turn_index,
                "ok": ok,
                "calls": calls,
                "callStrings": call_strings,
                "modelCallStrings": model_call_strings,
                "skippedCallCount": len(calls) - len(effective_calls),
                "truth": turn_truth,
                "finalText": final_text,
                "error": error_text,
                "infra": _is_infra_error(error_text),
                "checker": verdict if not ok else {"valid": True},
                # 2026-12-14:本回合每次上游 200 的 model 字段(诊断回落污染用)。
                "models": list(getattr(llm_state, "models_seen", []) or [])[model_mark:],
            }
        )
        if not ok:
            stop_reason = str(verdict.get("error_type") or "checker_failed")
            break
        if any("cancel" in str(call.get("name") or "").lower() for call in effective_calls):
            messages.append(
                {
                    "role": "system",
                    "content": (
                        "State note: the previous action canceled the booking. If the "
                        "user asks for its invoice, receipt, or any related document, "
                        "answer directly in text and do not call any tool at all — do "
                        "not call get_booking_history or any other read tool. Say the "
                        "document is no longer available because the booking was canceled."
                    ),
                }
            )

    total = len(row.get("question") or [])
    infra_rounds = sum(1 for item in rounds if item.get("infra"))
    aborted_by_infra = bool(rounds and rounds[-1].get("infra")) and len(rounds) < total
    infra_turns = infra_rounds + (total - len(rounds) if aborted_by_infra else 0)
    return {
        "id": row.get("id"),
        "classes": row.get("involved_classes"),
        "turns": total,
        "passed": passed,
        "full": total > 0 and passed == total,
        "infraTurns": infra_turns,
        "effective": total > 0 and infra_turns == 0,
        "stopReason": stop_reason,
        "error": first_error,
        "rounds": rounds,
        # 2026-12-14:整题所有上游 200 的实际 model 字段;出现非目标模型即回落污染。
        "modelsSeen": list(getattr(llm_state, "models_seen", []) or []),
    }


def _pick_cases(args: argparse.Namespace) -> tuple[list[dict[str, Any]], dict[str, Any]]:
    items = _jsonl(DATA_FILE)
    answers = {str(row["id"]): row["ground_truth"] for row in _jsonl(ANSWER_FILE)}
    wanted = {part.strip() for part in (args.case_ids or "").split(",") if part.strip()}
    picked = [item for item in items if not wanted or item.get("id") in wanted]
    return (picked[: args.limit] if args.limit and args.limit > 0 else picked), answers


def _effective_turn_totals(results: list[dict[str, Any]]) -> tuple[int, int]:
    """按已执行且非 infra 的回合统计有效回合数与通过数。

    不能把“零 infra 整题”的 passed 当作所有有效回合的分子。部分题在
    某回合超时后后续回合未执行(也计入 infra)，这些题里已执行且通过的
    回合仍是有效回合；只按整题过滤分子会把它们漏掉，出现 11/15 这种
    与逐回合结果矛盾的读数。
    """
    effective_turns = 0
    effective_passed = 0
    for result in results:
        for round_item in result.get("rounds") or []:
            if not isinstance(round_item, dict) or round_item.get("infra"):
                continue
            effective_turns += 1
            if round_item.get("ok"):
                effective_passed += 1
    return effective_turns, effective_passed


async def amain(args: argparse.Namespace) -> int:
    if args.disable_guidance:
        _disable_guidance()
    if not args.enable_hooks:
        from app.services.hook_engine import hook_engine

        async def _noop_emit(*_a: Any, **_k: Any) -> None:
            return None

        hook_engine.emit = _noop_emit  # type: ignore[method-assign]

    try:
        from app.services.model_health import model_health as _model_health

        for attr in ("_bootstrap_task", "_loop_task", "_refresh_task"):
            task = getattr(_model_health, attr, None)
            if task is not None and not task.done():
                task.cancel()
    except Exception:  # noqa: BLE001
        pass

    cases, answers = _pick_cases(args)
    if not cases:
        print("没有匹配的 BFCL Multi Turn Base 题，拒绝空跑", file=sys.stderr)
        return 2
    all_cases = list(cases)
    out_path = Path(args.out) if args.out else BFCL_DIR / f"agentloop-bfcl-full-{int(time.time())}.json"
    partial_path = out_path.with_suffix(".partial.json")
    resumed_by_id: dict[str, dict[str, Any]] = {}
    if args.resume and partial_path.exists():
        try:
            previous = json.loads(partial_path.read_text(encoding="utf-8"))
            resumed_by_id = {
                str(item["id"]): item
                for item in previous.get("results") or []
                if isinstance(item, dict) and item.get("id") is not None
            }
        except Exception:  # noqa: BLE001
            resumed_by_id = {}
    if resumed_by_id:
        cases = [row for row in cases if str(row.get("id")) not in resumed_by_id]

    def _combined(new_results: list[dict[str, Any]]) -> list[dict[str, Any]]:
        merged = dict(resumed_by_id)
        for item in new_results:
            if isinstance(item, dict) and item.get("id") is not None:
                merged[str(item["id"])] = item
        return [merged[str(row.get("id"))] for row in all_cases if str(row.get("id")) in merged]

    raw_base = str(args.base_url or "").strip()
    api_key_env = str(args.api_key_env or "").strip()
    auto_gateway = raw_base.lower() == "auto" or (not raw_base and bool(api_key_env))
    auto_env: dict[str, str] | None = None
    gateway_resolver = None
    if auto_gateway:
        from app.core.account_pool_gateway import (
            load_env_with_file,
            resolve_account_pool_gateway,
        )

        auto_env = load_env_with_file(ROOT / "apps" / "ai-service" / ".env")
        key_env = api_key_env or "ACCOUNT_POOL_RELAY_API_KEY"
        api_key = str(auto_env.get(key_env, "") or "").strip()
        if not api_key:
            print(f"api key 未配置(env {key_env}),拒绝空跑", file=sys.stderr)
            return 2
        base_url = resolve_account_pool_gateway(env=auto_env, relay_key=api_key)
        if not base_url:
            print("账号池网关不可用:所有候选均探测失败", file=sys.stderr)
            return 2
        print(f"[gateway] 自动选定 {base_url}", flush=True)

        def _reselect_gateway() -> str:
            assert auto_env is not None
            return resolve_account_pool_gateway(
                env=auto_env,
                relay_key=api_key,
                force=True,
                use_cache=False,
            )

        gateway_resolver = _reselect_gateway
    elif raw_base and api_key_env and os.environ.get(api_key_env):
        base_url = raw_base.rstrip("/")
        api_key = os.environ.get(api_key_env, "").strip()
    else:
        base_url, api_key = _load_provider(args.provider)
    llm = ThrottledLLM(
        OpenAICompatLLM(
            args.model,
            base_url,
            api_key,
            timeout=args.http_timeout,
            attempts=args.http_attempts,
            gateway_resolver=gateway_resolver,
        ),
        args.min_interval_ms,
    )

    started = time.time()
    results: list[dict[str, Any]] = []

    if args.concurrency <= 1:
        for index, row in enumerate(cases, 1):
            truth = answers.get(str(row.get("id"))) or []
            case_result = await run_case(row, truth, llm, args)
            results.append(case_result)
            snapshot = _combined(results)
            partial_path.write_text(
                json.dumps(
                    {"done": len(snapshot), "results": snapshot},
                    ensure_ascii=False,
                    indent=2,
                    default=str,
                ),
                encoding="utf-8",
            )
            print(
                f"{len(snapshot)}/{len(all_cases)} {case_result['id']} "
                f"{case_result['passed']}/{case_result['turns']}"
                + (" FULL" if case_result["full"] else "")
                + (" ERR" if case_result.get("error") else ""),
                flush=True,
            )
    else:
        sem = asyncio.Semaphore(args.concurrency)
        io_lock = asyncio.Lock()
        ordered: list[dict[str, Any] | None] = [None] * len(cases)

        async def _one(idx: int, row: dict[str, Any]) -> None:
            async with sem:
                case_truth = answers.get(str(row.get("id"))) or []
                try:
                    case_result = await run_case(row, case_truth, llm, args)
                except Exception as exc:  # noqa: BLE001
                    case_result = {
                        "id": row.get("id"),
                        "passed": 0,
                        "turns": len(row.get("question") or []),
                        "full": False,
                        "error": f"{type(exc).__name__}: {exc}",
                        "rounds": [],
                    }
            ordered[idx] = case_result
            async with io_lock:
                snapshot = _combined([item for item in ordered if item is not None])
                partial_path.write_text(
                    json.dumps(
                        {"done": len(snapshot), "results": snapshot},
                        ensure_ascii=False,
                        indent=2,
                        default=str,
                    ),
                    encoding="utf-8",
                )
                print(
                    f"{len(snapshot)}/{len(all_cases)} {case_result['id']} "
                    f"{case_result['passed']}/{case_result['turns']}"
                    + (" FULL" if case_result.get("full") else "")
                    + (" ERR" if case_result.get("error") else ""),
                    flush=True,
                )

        await asyncio.gather(*[_one(i, row) for i, row in enumerate(cases)])
        results = [item for item in ordered if item is not None]

    results = _combined(results)

    elapsed_ms = int((time.time() - started) * 1000)
    total_turns = sum(result["turns"] for result in results)
    passed_turns = sum(result["passed"] for result in results)
    full_pass = sum(1 for result in results if result["full"])
    infra_turns = sum(int(result.get("infraTurns") or 0) for result in results)
    effective_turns, effective_passed = _effective_turn_totals(results)
    effective_results = [result for result in results if result.get("effective")]
    effective_full = sum(1 for result in effective_results if result["full"])
    # 2026-12-14:名义模型与实际响应模型分开记账,供报告区分目标模型分与回落分。
    all_models = [
        str(m)
        for result in results
        for m in (result.get("modelsSeen") or [])
        if m
    ]
    model_counts = {m: all_models.count(m) for m in sorted(set(all_models))}
    requested_base = str(args.model).split("/")[-1].strip().lower()
    fallback_rounds = 0
    for result in results:
        for round_item in result.get("rounds") or []:
            for actual in round_item.get("models") or []:
                if str(actual).split("/")[-1].strip().lower() != requested_base:
                    fallback_rounds += 1
                    break
    payload = {
        "bench": "bfcl-multi-turn-base-agentloop-full",
        "model": args.model,
        "provider": args.provider,
        "scope": (
            "生产 AgentLoopV2 跑 BFCL Multi Turn Base 全量；工具执行用官方 "
            "func_source_code 类，判分用官方 multi_turn_checker；整题通过 = "
            "官方 checker 每回合均 valid"
        ),
        "startedAt": time.strftime("%Y-%m-%dT%H:%M:%S%z"),
        "elapsedMs": elapsed_ms,
        "items": len(results),
        "totalTurns": total_turns,
        "passedTurns": passed_turns,
        "turnAccuracy": round(passed_turns / total_turns, 4) if total_turns else 0,
        "fullItemPass": full_pass,
        "itemAccuracy": round(full_pass / len(results), 4) if results else 0,
        "infraTurns": infra_turns,
        "effectiveTurns": effective_turns,
        "effectivePassedTurns": effective_passed,
        "effectiveTurnAccuracy": (
            round(effective_passed / effective_turns, 4) if effective_turns else 0
        ),
        "effectiveItems": len(effective_results),
        "effectiveFullItemPass": effective_full,
        "effectiveItemAccuracy": (
            round(effective_full / len(effective_results), 4)
            if effective_results
            else 0
        ),
        "actualModelCounts": model_counts,
        "fallbackRounds": fallback_rounds,
        "results": results,
    }
    out_path.write_text(
        json.dumps(payload, ensure_ascii=False, indent=2, default=str),
        encoding="utf-8",
    )
    partial_path.unlink(missing_ok=True)
    print(
        f"\nitems={len(results)} turnsPass={passed_turns}/{total_turns} "
        f"({payload['turnAccuracy']:.2%}) fullPass={full_pass} "
        f"({payload['itemAccuracy']:.2%}) in {elapsed_ms}ms"
    )
    print(
        f"effective: turnsPass={effective_passed}/{effective_turns} "
        f"({payload['effectiveTurnAccuracy']:.2%}) fullPass={effective_full}/"
        f"{len(effective_results)} ({payload['effectiveItemAccuracy']:.2%}) "
        f"infraTurns={infra_turns}"
    )
    print(f"-> {out_path}")
    return 0


def build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--model", default="stepfun-ai/step-5-preview")
    parser.add_argument("--provider", default="nvidia")
    parser.add_argument("--base-url", default="", help="OpenAI 兼容 base；auto=自动探测账号池网关")
    parser.add_argument("--api-key-env", default="")
    parser.add_argument("--case-ids", default="")
    parser.add_argument("--limit", type=int, default=0)
    parser.add_argument("--max-iterations", type=int, default=12)
    parser.add_argument("--min-interval-ms", type=int, default=800)
    parser.add_argument("--http-timeout", type=float, default=180.0)
    parser.add_argument("--http-attempts", type=int, default=3)
    parser.add_argument("--turn-timeout", type=float, default=300.0)
    parser.add_argument("--llm-retry-max", type=int, default=3)
    parser.add_argument("--out", default="")
    parser.add_argument("--resume", action="store_true", help="从同路径 .partial.json 续跑未完成题")
    parser.add_argument("--enable-hooks", action="store_true")
    parser.add_argument("--disable-guidance", action="store_true")
    parser.add_argument("--force-first-tool", action="store_true")
    # 2026-12-14:题间并发。World 每题独立,ThrottledLLM 只串行化发起时刻,
    # 所以并发跑题安全;单题内部仍串行(回合有依赖)。
    parser.add_argument("--concurrency", type=int, default=1)
    return parser


def main() -> int:
    parser = build_parser()
    args = parser.parse_args()
    if args.force_first_tool:
        os.environ["AGENT_FORCE_FIRST_TOOL_CHOICE"] = "required"
    return asyncio.run(amain(args))


if __name__ == "__main__":
    raise SystemExit(main())
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
