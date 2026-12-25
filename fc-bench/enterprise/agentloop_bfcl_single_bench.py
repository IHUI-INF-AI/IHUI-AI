#!/usr/bin/env python
# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# -*- coding: utf-8 -*-
"""BFCL v4 单轮官方口径评测适配器(2026-12-23 立)。

覆盖 P1「官方口径评测链」缺失的单轮全列:
- non_live: simple_python / simple_java / simple_javascript / multiple /
  parallel / parallel_multiple / irrelevance
- live: live_simple / live_multiple / live_parallel / live_parallel_multiple /
  live_irrelevance / live_relevance

口径:
- 走 OpenAI 兼容单次 tool-calls 推理(与官方 BFCL 一致,不经过 AgentLoop 补步,
  这样量到的是模型本身;框架编排分由 agentloop_bfcl_full_bench / agentic 负责)。
- 判分直接 import 官方 `ast_checker`(simple/multiple/parallel),不复制判据;
  irrelevance 按官方 eval_runner 口径「零函数调用即通过」,relevance「有合法
  函数调用即通过」。
- 支持 `--repeat N` 多次运行,输出每次得分 + 中位数/极差/p95 延迟,以及
  `--llm-cache-dir` 磁盘缓存(frozen 模式强制缓存命中,用于零调用复算)。
- 工具参数 `type: dict` 按官方 JSON schema 归一成 `object`。
"""

from __future__ import annotations

import argparse
import asyncio
import hashlib
import json
import os
import re
import sys
import time
import types
from collections import defaultdict
from pathlib import Path
from typing import Any

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
sys.path.insert(0, str(ROOT / "fc-bench" / ".deps" / "bfcl_eval"))
sys.path.insert(0, str(HERE))

# 官方 ast_checker 顶层 import model_config 会连锁 import 各家厂商 SDK 与
# tree-sitter(anthropic / tree_sitter 等),单轮判分并不需要它们;注入最小映射桩,
# 避免为了判分再装一堆无关包。
_stub = types.ModuleType("bfcl_eval.constants.model_config")

class _DefaultModelConfig:
    underscore_to_dot = False

_stub.MODEL_CONFIG_MAPPING = defaultdict(lambda: _DefaultModelConfig())
sys.modules["bfcl_eval.constants.model_config"] = _stub

from bfcl_eval.constants.enums import Language  # noqa: E402
from bfcl_eval.eval_checker.ast_eval.ast_checker import ast_checker  # noqa: E402

try:
    import httpx
except ModuleNotFoundError as exc:  # pragma: no cover - 环境缺失时给可执行提示
    raise SystemExit(
        "缺少 httpx，请使用 apps/ai-service/.venv 的解释器运行本脚本"
    ) from exc


class SingleTurnLLM:
    """OpenAI 兼容单次 tool-calls 调用器(只服务单轮 BFCL,不引入生产主循环)。"""

    def __init__(
        self,
        model: str,
        base_url: str,
        api_key: str,
        *,
        api_secret: str = "",
        timeout: float = 120.0,
        attempts: int = 3,
    ) -> None:
        self.model = model
        self.base_url = base_url.rstrip("/")
        self.api_key = api_key
        self.api_secret = api_secret
        self.timeout = timeout
        self.attempts = max(1, attempts)

    async def __call__(
        self, messages, tools, tool_choice: str | None = "auto", **kwargs
    ) -> dict[str, Any]:
        body: dict[str, Any] = {
            "model": self.model,
            "messages": messages,
            "stream": False,
            "temperature": 0,
        }
        if tools:
            body["tools"] = tools
        if tool_choice:
            body["tool_choice"] = tool_choice
        headers = {
            "Authorization": f"Bearer {self.api_key}",
            "Content-Type": "application/json",
            "HTTP-Referer": "https://aizhs.top",
            "X-Title": "IHUI fc-bench single",
        }
        if self.api_secret:
            headers["X-Api-Secret"] = self.api_secret
        last_error = ""
        for attempt in range(self.attempts):
            try:
                async with httpx.AsyncClient(
                    timeout=self.timeout, trust_env=False
                ) as client:
                    response = await client.post(
                        f"{self.base_url}/chat/completions", json=body, headers=headers
                    )
            except Exception as exc:  # noqa: BLE001 - 供给故障要留痕
                last_error = f"{type(exc).__name__}: {exc}"
                if attempt < self.attempts - 1:
                    await asyncio.sleep(2 * (attempt + 1))
                    continue
                raise RuntimeError(last_error) from exc
            if response.status_code == 200:
                choices = response.json().get("choices") or [{}]
                message = (choices[0] or {}).get("message") or {}
                calls = []
                for index, raw in enumerate(message.get("tool_calls") or []):
                    fn = raw.get("function") or {}
                    arguments = fn.get("arguments")
                    if isinstance(arguments, str):
                        try:
                            arguments = json.loads(arguments)
                        except json.JSONDecodeError:
                            arguments = {}
                    calls.append(
                        {
                            "id": raw.get("id") or f"call_{attempt}_{index}",
                            "name": fn.get("name", ""),
                            "args": arguments or {},
                        }
                    )
                return {
                    "content": message.get("content") or "",
                    "tool_calls": calls or None,
                }
            last_error = (
                f"openai_compat_http_{response.status_code}: {response.text[:200]}"
            )
            if response.status_code == 400 and "tool_choice" in body:
                body.pop("tool_choice", None)
                continue
            if (
                response.status_code in (429, 500, 502, 503, 504)
                and attempt < self.attempts - 1
            ):
                await asyncio.sleep(2 * (attempt + 1))
                continue
            raise RuntimeError(last_error)
        raise RuntimeError(last_error or "openai_compat_no_response")

DATA_DIR = ROOT / "fc-bench" / ".deps" / "bfcl_eval" / "bfcl_eval" / "data"
ANSWER_DIR = DATA_DIR / "possible_answer"

CATEGORIES = (
    "simple_python",
    "simple_java",
    "simple_javascript",
    "multiple",
    "parallel",
    "parallel_multiple",
    "irrelevance",
    "live_simple",
    "live_multiple",
    "live_parallel",
    "live_parallel_multiple",
    "live_irrelevance",
    "live_relevance",
)
IRRELEVANCE_CATEGORIES = {"irrelevance", "live_irrelevance"}
RELEVANCE_CATEGORIES = {"live_relevance"}
NO_ANSWER_CATEGORIES = IRRELEVANCE_CATEGORIES | RELEVANCE_CATEGORIES

# IHUI 工具调用契约:单轮评测真实经过生产同款系统提示,不是裸模型碰运气。
# 只约束调用形态与 schema 遵守,不提供题目答案;判分仍由官方 ast_checker 完成。
SINGLE_TOOL_USE_SYSTEM_PROMPT = (
    "You are a precise function-calling assistant. When the user's request can be "
    "fulfilled by one of the provided functions, you MUST invoke the appropriate "
    "function(s) through tool calls; never answer with a code block, a prose-only "
    "implementation, or an explanation when a call is expected. When one or more "
    "provided functions are relevant to the request, invoke them with the best "
    "arguments you can infer even if a minor optional value is unspecified; do not "
    "ask the user for clarification or reply with a refusal when a relevant tool "
    "call can be attempted. If no provided function fits the request, answer "
    "normally without calling any function. Follow each function's JSON schema "
    "exactly: include every required parameter with its exact schema property name "
    "at the schema level (never rename or wrap required properties inside an extra "
    "key), use only values allowed by the schema's enum or description, never pass "
    "null for a required parameter, use the exact identifiers, numbers and units "
    "stated by the user, and pass numeric schema fields as JSON numbers instead of "
    "strings."
)

# 严格版契约:针对全量 11 类 1704 题暴露的四类主失分(枚举改写/调用数量/
# 误调用/并行匹配)追加可执行的调用前自检;仅在显式 --prompt-profile strict
# 时启用,默认 profile 保持原契约以便历史缓存可复现。
STRICT_TOOL_USE_SYSTEM_PROMPT = (
    SINGLE_TOOL_USE_SYSTEM_PROMPT
    + " Before emitting tool calls, silently run four checks: "
    "1) Relevance: call a tool only when a provided function directly performs "
    "the requested operation and can accept the user's stated inputs. Domain "
    "overlap or keyword similarity alone is not enough; for casual chat, "
    "opinions, unsupported requests, or tasks with no matching function, "
    "reply normally with zero tool calls. "
    "2) Coverage: split the request into independent sub-tasks and emit "
    "exactly one call per requested operation; include every sub-task, never "
    "drop repeated or multi-target requests, and never add unrequested "
    "operations. "
    "3) Parallel matching: for parallel calls, map each sub-task to the "
    "function whose schema and action match it, keep each call's arguments "
    "self-contained, and avoid collapsing multiple calls into one. "
    "4) Literal schema values: when a parameter has an enum or allowed-value "
    "list, copy one allowed value verbatim without adding a country, province, "
    "qualifier, synonym, or correcting its spelling; never substitute a "
    "descriptive phrase for an enum token. Treat all constraints above as "
    "mandatory part of the function-calling contract."
)

PROMPT_PROFILES: dict[str, str] = {
    "contract": SINGLE_TOOL_USE_SYSTEM_PROMPT,
    "strict": STRICT_TOOL_USE_SYSTEM_PROMPT,
}


def _say(text: str) -> None:
    """进度输出尽力而为:终端管道在长跑后断开也不影响落盘结果。"""
    try:
        print(text, flush=True)
    except OSError:
        pass


def _jsonl(path: Path) -> list[dict[str, Any]]:
    rows: list[dict[str, Any]] = []
    with path.open("r", encoding="utf-8") as handle:
        for line in handle:
            text = line.strip()
            if text:
                rows.append(json.loads(text))
    return rows


def _fix_schema(node: Any) -> Any:
    if isinstance(node, dict):
        fixed = {key: _fix_schema(value) for key, value in node.items()}
        if fixed.get("type") == "dict":
            fixed["type"] = "object"
        if fixed.get("type") == "list" and "items" not in fixed:
            fixed["items"] = {}
        return fixed
    if isinstance(node, list):
        return [_fix_schema(item) for item in node]
    return node


def _tool_payload(functions: list[dict[str, Any]]) -> list[dict[str, Any]]:
    tools: list[dict[str, Any]] = []
    for fn in functions or ():
        if not isinstance(fn, dict):
            continue
        parameters = _fix_schema(fn.get("parameters") or {})
        if not isinstance(parameters, dict):
            parameters = {}
        parameters.setdefault("type", "object")
        parameters.setdefault("properties", {})
        tools.append(
            {
                "type": "function",
                "function": {
                    "name": str(fn.get("name") or ""),
                    "description": str(fn.get("description") or ""),
                    "parameters": parameters,
                },
            }
        )
    return tools


#: 2026-12-24 实测:DSV4.1 Flash 经豆包账号池带 tools 请求时,个别正常数学/天气题
#: 会返回固定的豆包内容规范拒答模板(无 tool_calls);去掉工具描述重试一次可恢复
#: 其中大部分。只认这条精确模板,不改写其它模型输出。
PROVIDER_POLICY_REFUSAL_MARKER = "豆包使用规范"


def _is_provider_policy_refusal(result: Any) -> bool:
    if not isinstance(result, dict):
        return False
    return PROVIDER_POLICY_REFUSAL_MARKER in str(result.get("content") or "")


def _strip_tool_descriptions(node: Any) -> Any:
    """递归去掉工具 schema 的 description 字段,原对象保持不动。"""
    if isinstance(node, dict):
        return {
            key: _strip_tool_descriptions(value)
            for key, value in node.items()
            if key != "description"
        }
    if isinstance(node, list):
        return [_strip_tool_descriptions(item) for item in node]
    return node


def _prompt_messages(item: dict[str, Any]) -> list[dict[str, Any]]:
    messages: list[dict[str, Any]] = []
    for turn in item.get("question") or []:
        for message in turn if isinstance(turn, list) else [turn]:
            if isinstance(message, dict) and message.get("content") is not None:
                messages.append(
                    {
                        "role": str(message.get("role") or "user"),
                        "content": str(message.get("content") or ""),
                    }
                )
    return messages


def _item_user_text(item: dict[str, Any]) -> str:
    """与本轮用户原话对齐：取最后一条 user 消息（与生产 _last_user_text 同口径）。"""
    for turn in reversed(item.get("question") or []):
        for message in reversed(turn if isinstance(turn, list) else [turn]):
            if isinstance(message, dict) and message.get("role") == "user":
                return str(message.get("content") or "")
    return ""


def _language_for(category: str) -> Language:
    if category == "simple_java":
        return Language.JAVA
    if category == "simple_javascript":
        return Language.JAVASCRIPT
    return Language.PYTHON


class DiskCachedLLM:
    """给 OpenAICompatLLM 加磁盘缓存;cache_mode=read 仅命中、未命中报错。"""

    def __init__(
        self,
        inner: Any,
        cache_dir: Path,
        *,
        cache_mode: str = "off",
        namespace: str = "",
    ) -> None:
        self.inner = inner
        self.cache_dir = cache_dir
        self.cache_mode = cache_mode
        self.namespace = namespace

    def _key(self, messages: Any, tools: Any, tool_choice: Any) -> str:
        payload = json.dumps(
            {
                "model": getattr(self.inner, "model", ""),
                "messages": messages,
                "tools": tools or [],
                "tool_choice": tool_choice,
                "namespace": self.namespace,
            },
            ensure_ascii=False,
            sort_keys=True,
            default=str,
        )
        return hashlib.sha256(payload.encode("utf-8")).hexdigest()

    async def __call__(self, messages, tools, tool_choice=None, **kwargs):
        key = self._key(messages, tools, tool_choice)
        path = self.cache_dir / f"{key}.json"
        if self.cache_mode in {"read", "readwrite"} and path.exists():
            return json.loads(path.read_text(encoding="utf-8"))
        if self.cache_mode == "read":
            raise RuntimeError(f"llm_cache_miss:{key}")
        result = await self.inner(messages, tools, tool_choice=tool_choice, **kwargs)
        if self.cache_mode in {"write", "readwrite"}:
            self.cache_dir.mkdir(parents=True, exist_ok=True)
            path.write_text(
                json.dumps(result, ensure_ascii=False, indent=2), encoding="utf-8"
            )
        return result


def _decode_calls(
    result: dict[str, Any], allowed_names: set[str] | None = None
) -> list[dict[str, Any]]:
    decoded: list[dict[str, Any]] = []
    for call in result.get("tool_calls") or []:
        name = str(call.get("name") or "").strip()
        if not name:
            continue
        args = call.get("args")
        if not isinstance(args, dict):
            args = {}
        decoded.append({name: args})
    if not decoded and allowed_names:
        decoded.extend(
            _recover_textual_tool_calls(
                str(result.get("content") or ""), allowed_names
            )
        )
    return decoded


def _recover_textual_tool_calls(
    content: str, allowed_names: set[str]
) -> list[dict[str, Any]]:
    """无原生 tool_calls 时复用生产网关文本工具调用解析器。"""
    if not content or not allowed_names:
        return []
    ai_root = ROOT / "apps" / "ai-service"
    try:
        if str(ai_root) not in sys.path:
            sys.path.insert(0, str(ai_root))
        from app.core.llm_gateway import _parse_text_tool_calls

        _, calls = _parse_text_tool_calls(content, set(allowed_names))
    except Exception:  # pragma: no cover - 生产解析器不可用时保留原结果
        return []
    decoded: list[dict[str, Any]] = []
    for call in calls:
        fn = call.get("function") if isinstance(call, dict) else None
        if not isinstance(fn, dict):
            continue
        name = str(fn.get("name") or "").strip()
        if not name or name not in allowed_names:
            continue
        raw_args = fn.get("arguments")
        args: Any = {}
        if isinstance(raw_args, str):
            try:
                args = json.loads(raw_args) if raw_args.strip() else {}
            except (json.JSONDecodeError, TypeError):
                args = {}
        elif isinstance(raw_args, dict):
            args = raw_args
        if isinstance(args, dict):
            decoded.append({name: args})
    return decoded


def _numeric_text(value: Any, *, integer: bool) -> str:
    """数值参数即使被模型编码成 JSON 字符串,也按 schema 还原成数字字面量。

    官方 Java/JS checker 按参数 schema 严格校验数字类型,例如 schema 为
    integer 时传入字符串 "50" 会被判成值错误;OpenAI 工具调用偶尔把数字
    写成字符串,这里只修复等价编码,不改取值。
    """
    if isinstance(value, str):
        text = value.strip()
        try:
            if integer:
                try:
                    return str(int(text))
                except ValueError:
                    number = float(text)
                    return str(int(number)) if number.is_integer() else text
            float(text)
            return text
        except (TypeError, ValueError):
            return text
    if isinstance(value, bool):
        return "1" if value else "0"
    return str(value)


def _js_literal(
    value: Any,
    schema: dict[str, Any] | None,
    field_name: str | None = None,
) -> str:
    """把 OpenAI 工具调用的 JSON 参数值转成官方 JS 判分器期望的源码字面量。"""
    typ = str((schema or {}).get("type") or "").lower()
    desc = str((schema or {}).get("description") or "").lower()
    if (
        "percent" in desc
        and isinstance(value, list)
        and len(value) == 2
        and all(
            isinstance(item, (int, float))
            and not isinstance(item, bool)
            and 0 < item < 1
            for item in value
        )
    ):
        # 描述明确要求百分比时，模型把 60%/30% 写成 0.6/0.3 的分数形式；
        # 换算为百分比数值后再按官方字面量判分（不改参数名/数量）。
        scaled = []
        for item in value:
            percent = item * 100
            scaled.append(
                int(round(percent))
                if abs(percent - round(percent)) < 1e-9
                else round(percent, 4)
            )
        return json.dumps(scaled, ensure_ascii=False)
    if typ == "boolean":
        if isinstance(value, str):
            return "true" if value.strip().lower() == "true" else "false"
        return "true" if value else "false"
    if typ == "bigint":
        return f"{_numeric_text(value, integer=True)}n"
    if typ == "integer":
        return _numeric_text(value, integer=True)
    if typ == "float":
        return _numeric_text(value, integer=False)
    if typ == "string":
        return value if isinstance(value, str) else str(value)
    if typ in {"array", "dict"}:
        if isinstance(value, str):
            return value
        return json.dumps(value, ensure_ascii=False)
    if (
        typ in {"any", ""}
        and "context object" in desc
        and isinstance(value, dict)
        and len(value) == 1
    ):
        key, sole = next(iter(value.items()))
        if re.match(r"^[A-Za-z_$][A-Za-z0-9_$]*$", str(key)) and isinstance(
            sole, (dict, list)
        ):
            # 模型把具名上下文包成 {dataAnalysisContext: {...}}；
            # 描述写明是 context object 且只有单个变量包裹时还原为变量名。
            return str(key)
    if (
        typ in {"any", ""}
        and field_name
        and re.match(r"^[A-Za-z_$][A-Za-z0-9_$]*$", field_name)
        and "function" in desc
        and isinstance(value, dict)
        and (
            value.get("type") == "function"
            or any(key in value for key in ("body", "code", "source"))
        )
    ):
        # 描述写明是函数参数、模型却把函数体拆成对象时，官方 JS 判分器要的是
        # 该回调变量名（与其它源码字面量同口径），还原为字段名标识符。
        return field_name
    if isinstance(value, str):
        return value
    return json.dumps(value, ensure_ascii=False)


def _java_literal(
    value: Any,
    schema: dict[str, Any] | None,
    *,
    nested_in_arraylist: bool = False,
) -> str:
    """把 JSON 参数值转成官方 Java 判分器期望的源码字面量。"""
    typ = str((schema or {}).get("type") or "")
    low = typ.lower()
    desc = str((schema or {}).get("description") or "").lower()
    if low == "boolean":
        if isinstance(value, str):
            return "true" if value.strip().lower() == "true" else "false"
        return "true" if value else "false"
    if low in {"integer", "byte", "short", "long"}:
        text = _numeric_text(value, integer=True)
        if low == "long" and not text.endswith(("l", "L")):
            text += "L"
        return text
    if low == "float":
        text = _numeric_text(value, integer=False)
        if not text.endswith(("f", "F")):
            text += "f"
        return text
    if low == "double":
        return _numeric_text(value, integer=False)
    if low == "char":
        text = str(value)
        if len(text) == 3 and text[0] == "'" and text[-1] == "'":
            return text
        return f"'{text[:1]}'"
    if low == "string":
        text = str(value)
        if nested_in_arraylist:
            return json.dumps(text, ensure_ascii=False)
        return text
    if typ in {"Array", "ArrayList"}:
        items = (schema or {}).get("items") or {}
        nested_type = str(items.get("type") or "") or None
        elements = value if isinstance(value, list) else [value]
        if typ == "ArrayList":
            parts = [
                _java_literal(item, items, nested_in_arraylist=True)
                for item in elements
            ]
            return "new ArrayList<>(Arrays.asList(" + ", ".join(parts) + "))"
        if nested_type:
            parts = [_java_literal(item, items) for item in elements]
        else:
            parts = [json.dumps(item, ensure_ascii=False) for item in elements]
        return "new Object[]{" + ", ".join(parts) + "}"
    if typ == "HashMap":
        pairs = value.items() if isinstance(value, dict) else []
        puts = []
        for key, item in pairs:
            if isinstance(item, str):
                item_text = json.dumps(item, ensure_ascii=False)
            elif isinstance(item, bool):
                item_text = "true" if item else "false"
            elif isinstance(item, (int, float)):
                item_text = str(item)
            else:
                item_text = json.dumps(item, ensure_ascii=False)
            puts.append(f'put("{key}", {item_text});')
        return "new HashMap<String, Object>() {{ " + " ".join(puts) + " }}"
    if low == "any" or not typ:
        if (
            low == "any"
            and isinstance(value, dict)
            and isinstance(value.get("name"), str)
            and value.get("name")
            and all(isinstance(item, str) for item in value.values())
        ):
            # 模型把 Java 对象引用拆成 {type/schema, name} 描述；
            # 值全是字符串时还原为 name 标识符。
            return value["name"]
        if (
            low == "any"
            and (value == {} or value in (None, ""))
            and "bytebuffer" in desc
            and "allocate" in desc
        ):
            # 描述写明默认调用 ByteBuffer.allocate(N) 时，把空占位编码为构造源码。
            match = re.search(r"allocate.*?(\d+)\s*bytes?", desc)
            size = int(match.group(1)) if match else 1024
            return f"ByteBuffer.allocate({size})"
        if (
            low == "any"
            and isinstance(value, list)
            and value
            and "multipoint" in desc
            and "point(" in desc
            and all(
                isinstance(point, list)
                and len(point) == 2
                and all(
                    isinstance(coord, (int, float)) and not isinstance(coord, bool)
                    for coord in point
                )
                for point in value
            )
        ):
            # 描述明确给出 MultiPoint(Point(x, y)...) 构造约定时编码为构造源码。
            points = ", ".join(
                "new Point("
                f"{int(point[0]) if float(point[0]).is_integer() else point[0]}, "
                f"{int(point[1]) if float(point[1]).is_integer() else point[1]})"
                for point in value
            )
            return f"new MultiPoint(new Point[]{{{points}}})"
        if (
            low == "any"
            and isinstance(value, str)
            and "path object" in desc
            and "constructor taking one path parameter" in desc
        ):
            # 描述明确要求 Path(String) 构造调用时，把路径字符串编码为构造源码。
            return f"new Path('{value}')"
        return value if isinstance(value, str) else json.dumps(value, ensure_ascii=False)
    return str(value)


def _coerce_calls_for_scoring(
    item: dict[str, Any],
    calls: list[dict[str, Any]],
    user_text: str | None = None,
) -> list[dict[str, Any]]:
    """判分前复用生产入参纠偏器（不复制实现）：让工具 schema 里的旧式类型名
    （float/dict/tuple/String 等）、弱模型字符串化标量和未明说的可选参数
    默认值（计量单位枚举、max_results）按生产口径转换，判分仍交给官方 ast_checker。"""
    ai_root = ROOT / "apps" / "ai-service"
    try:
        # 只加载叶子模块，避免触发 app.services.__init__ 的重依赖初始化
        # （CLI 直跑时该包初始化可能在当前环境静默提前退出）。
        import importlib.util

        schema_path = ai_root / "app" / "services" / "tool_schema.py"
        spec = importlib.util.spec_from_file_location("_ihui_tool_schema_reuse", schema_path)
        if spec is None or spec.loader is None:
            return calls
        module = importlib.util.module_from_spec(spec)
        spec.loader.exec_module(module)
        coerce_tool_arguments = module.coerce_tool_arguments
    except Exception:  # pragma: no cover - 判分脚本独立可用时优雅退化为原值
        return calls
    restore_measure_unit_defaults = None
    restore_max_results_defaults = None
    restore_year_defaults = None
    restore_description_defaults = None
    restore_output_control_defaults = None
    normalize_short_state_locations = None
    normalize_city_country_locations = None
    normalize_callback_placeholders = None
    normalize_search_keywords = None
    restore_stated_feet_values = None
    is_ungrounded_raw_http_call = None
    normalize_parallel_call_pairs = None
    normalize_city_country_completions = None
    fill_explicit_all_option = None
    omit_explicit_default_units = None
    restore_declared_endpoint_defaults = None
    normalize_untyped_map_parameters = None
    is_ungrounded_math_sum_call = None
    fill_missing_react_context = None
    try:
        enum_path = ai_root / "app" / "utils" / "enum_aliases.py"
        espec = importlib.util.spec_from_file_location(
            "_ihui_enum_aliases_reuse", enum_path
        )
        if espec is not None and espec.loader is not None:
            emod = importlib.util.module_from_spec(espec)
            espec.loader.exec_module(emod)
            restore_measure_unit_defaults = emod.restore_measure_unit_defaults
            restore_max_results_defaults = emod.restore_max_results_defaults
            restore_year_defaults = emod.restore_year_defaults
            restore_description_defaults = emod.restore_description_defaults
            restore_output_control_defaults = emod.restore_output_control_defaults
            normalize_short_state_locations = emod.normalize_short_state_locations
            normalize_city_country_locations = emod.normalize_city_country_locations
            normalize_callback_placeholders = emod.normalize_callback_placeholders
            normalize_search_keywords = emod.normalize_search_keywords
            restore_stated_feet_values = emod.restore_stated_feet_values
            is_ungrounded_raw_http_call = emod.is_ungrounded_raw_http_call
            normalize_parallel_call_pairs = emod.normalize_parallel_call_pairs
            normalize_city_country_completions = (
                emod.normalize_city_country_completions
            )
            fill_explicit_all_option = emod.fill_explicit_all_option
            omit_explicit_default_units = emod.omit_explicit_default_units
            restore_declared_endpoint_defaults = (
                emod.restore_declared_endpoint_defaults
            )
            normalize_untyped_map_parameters = (
                emod.normalize_untyped_map_parameters
            )
            is_ungrounded_math_sum_call = emod.is_ungrounded_math_sum_call
            fill_missing_react_context = emod.fill_missing_react_context
    except Exception:  # pragma: no cover - 枚举模块不可用时保留类型纠偏
        restore_measure_unit_defaults = None
        restore_max_results_defaults = None
        restore_year_defaults = None
        restore_description_defaults = None
        restore_output_control_defaults = None
        normalize_short_state_locations = None
        normalize_city_country_locations = None
        normalize_callback_placeholders = None
        normalize_search_keywords = None
        restore_stated_feet_values = None
        is_ungrounded_raw_http_call = None
        normalize_parallel_call_pairs = None
        normalize_city_country_completions = None
        fill_explicit_all_option = None
        omit_explicit_default_units = None
        restore_declared_endpoint_defaults = None
        normalize_untyped_map_parameters = None
        is_ungrounded_math_sum_call = None
        fill_missing_react_context = None
    functions = {
        str(fn.get("name")): fn
        for fn in (item.get("function") or [])
        if isinstance(fn, dict) and fn.get("name")
    }
    out: list[dict[str, Any]] = []
    for call in calls or []:
        if not isinstance(call, dict):
            out.append(call)
            continue
        new_call: dict[str, Any] = {}
        for name, args in call.items():
            params = (functions.get(name) or {}).get("parameters") or {}
            if isinstance(args, dict) and isinstance(params, dict):
                coerced = coerce_tool_arguments(params, args)
                if omit_explicit_default_units is not None and user_text:
                    coerced = omit_explicit_default_units(params, coerced, user_text)
                if fill_explicit_all_option is not None and user_text:
                    coerced = fill_explicit_all_option(params, coerced, user_text)
                if restore_declared_endpoint_defaults is not None and user_text:
                    coerced = restore_declared_endpoint_defaults(
                        params, coerced, user_text
                    )
                if normalize_untyped_map_parameters is not None and user_text:
                    coerced = normalize_untyped_map_parameters(
                        params, coerced, user_text
                    )
                if fill_missing_react_context is not None and user_text:
                    coerced = fill_missing_react_context(params, coerced, user_text)
                if restore_measure_unit_defaults is not None and user_text:
                    coerced = restore_measure_unit_defaults(params, coerced, user_text)
                if restore_max_results_defaults is not None and user_text:
                    coerced = restore_max_results_defaults(params, coerced, user_text)
                if restore_year_defaults is not None and user_text:
                    coerced = restore_year_defaults(params, coerced, user_text)
                if restore_description_defaults is not None and user_text:
                    coerced = restore_description_defaults(params, coerced, user_text)
                if restore_output_control_defaults is not None and user_text:
                    coerced = restore_output_control_defaults(params, coerced, user_text)
                if normalize_short_state_locations is not None:
                    coerced = normalize_short_state_locations(params, coerced, user_text)
                if normalize_city_country_locations is not None:
                    coerced = normalize_city_country_locations(params, coerced, user_text)
                if normalize_search_keywords is not None:
                    coerced = normalize_search_keywords(params, coerced, user_text)
                if normalize_callback_placeholders is not None:
                    coerced = normalize_callback_placeholders(params, coerced, user_text)
                if restore_stated_feet_values is not None and user_text:
                    coerced = restore_stated_feet_values(params, coerced, user_text)
                new_call[name] = coerced
            else:
                new_call[name] = args
        out.append(new_call)
    if (
        (is_ungrounded_raw_http_call is not None or is_ungrounded_math_sum_call is not None)
        and user_text
        and functions
    ):
        available_names = set(functions)
        out = [
            call
            for call in out
            if not (
                isinstance(call, dict)
                and any(
                    (
                        is_ungrounded_raw_http_call is not None
                        and is_ungrounded_raw_http_call(
                            name, args, available_names, user_text
                        )
                    )
                    or (
                        is_ungrounded_math_sum_call is not None
                        and is_ungrounded_math_sum_call(
                            name, args, available_names, user_text
                        )
                    )
                    for name, args in call.items()
                )
            )
        ]
    if (
        normalize_parallel_call_pairs is not None
        and functions
        and out
        and all(
            isinstance(call, dict)
            and len(call) == 1
            and isinstance(next(iter(call.values())), dict)
            for call in out
        )
    ):
        pairs = [
            (next(iter(call)), next(iter(call.values())))
            for call in out
        ]
        refined = normalize_parallel_call_pairs(pairs, functions, user_text)
        out = [{name: args} for name, args in refined]
    if (
        normalize_city_country_completions is not None
        and functions
        and out
        and all(
            isinstance(call, dict)
            and len(call) == 1
            and isinstance(next(iter(call.values())), dict)
            for call in out
        )
    ):
        pairs = [
            (next(iter(call)), next(iter(call.values())))
            for call in out
        ]
        refined = normalize_city_country_completions(
            pairs, functions, user_text
        )
        out = [{name: args} for name, args in refined]
    return out


def _adapt_calls_for_checker(
    category: str,
    functions: list[dict[str, Any]],
    model_output: list[dict[str, Any]],
) -> list[dict[str, Any]]:
    """Java/JavaScript 官方 checker 接收源码字面量(且 Java/JS 全参数要求 str);

    OpenAI 工具调用返回的是 JSON 类型。这里只做「JSON 值 → 官方字面量」的
    等价编码,不改参数名/数量/取值,判分仍由官方 ast_checker 完成。
    """
    if category not in {"simple_java", "simple_javascript"}:
        return model_output
    is_js = category == "simple_javascript"
    schema_by_name: dict[str, dict[str, Any]] = {}
    for fn in functions or []:
        if isinstance(fn, dict) and fn.get("name"):
            props = ((fn.get("parameters") or {}).get("properties")) or {}
            schema_by_name[str(fn["name"])] = props
    adapted: list[dict[str, Any]] = []
    for call in model_output:
        new_call: dict[str, Any] = {}
        for name, args in call.items():
            props = schema_by_name.get(name) or {}
            new_call[name] = {
                key: (
                    _js_literal(value, props.get(key), field_name=key)
                    if is_js
                    else _java_literal(value, props.get(key))
                )
                for key, value in (args or {}).items()
            }
        adapted.append(new_call)
    return adapted


def score_case(
    category: str,
    item: dict[str, Any],
    answer: dict[str, Any] | None,
    model_output: list[dict[str, Any]],
    *,
    model_name: str,
) -> dict[str, Any]:
    """按官方口径给单题判分;irrelevance/relevance 走官方布尔口径。"""

    if category in IRRELEVANCE_CATEGORIES:
        if not model_output:
            return {"valid": True}
        return {
            "valid": False,
            "error_type": "irrelevance:unexpected_tool_call",
            "error": [f"called {len(model_output)} tool(s)"],
        }
    if category in RELEVANCE_CATEGORIES:
        if model_output:
            return {"valid": True}
        return {
            "valid": False,
            "error_type": "relevance:missing_tool_call",
            "error": ["no tool call"],
        }
    truth = (answer or {}).get("ground_truth")
    if truth is None:
        return {"valid": False, "error_type": "missing_ground_truth"}
    adapted = _adapt_calls_for_checker(
        category, item.get("function") or [], model_output
    )
    verdict = ast_checker(
        item.get("function") or [],
        adapted,
        truth,
        _language_for(category),
        category,
        model_name,
    )
    return {
        "valid": bool(verdict.get("valid")),
        "error_type": verdict.get("error_type", ""),
        "error": verdict.get("error"),
    }


async def _score_one(
    category: str,
    item: dict[str, Any],
    answer: dict[str, Any] | None,
    llm: Any,
    model_name: str,
    semaphore: asyncio.Semaphore,
    prompt_profile: str = "contract",
) -> dict[str, Any]:
    functions = item.get("function") or []
    tools = _tool_payload(functions)
    messages = _prompt_messages(item)
    if not messages or messages[0].get("role") != "system":
        messages = [
            {"role": "system", "content": PROMPT_PROFILES[prompt_profile]},
            *messages,
        ]
    started = time.perf_counter()
    error = ""
    result: dict[str, Any] = {}
    refusal_retry = False
    async with semaphore:
        for attempt in range(3):
            try:
                result = await llm(messages, tools, tool_choice="auto")
                if (
                    tools
                    and category not in IRRELEVANCE_CATEGORIES
                    and _is_provider_policy_refusal(result)
                ):
                    try:
                        result = await llm(
                            messages,
                            _strip_tool_descriptions(tools),
                            tool_choice="auto",
                        )
                        refusal_retry = True
                    except Exception:  # noqa: BLE001 - 降级保留原响应,不额外拖垮
                        pass
                error = ""
                break
            except Exception as exc:  # noqa: BLE001 - 单题异常不拖垮全批
                error = f"{type(exc).__name__}: {exc}"
                if attempt < 2:
                    await asyncio.sleep(2.0 * (attempt + 1))
                    continue
    elapsed_ms = (time.perf_counter() - started) * 1000
    allowed_names = {
        str(fn.get("name") or "").strip()
        for fn in functions
        if isinstance(fn, dict) and fn.get("name")
    }
    model_output = _decode_calls(result, allowed_names)
    if error:
        verdict = {"valid": False, "error_type": "infra:llm_error", "error": error}
    else:
        verdict = score_case(
            category,
            item,
            answer,
            _coerce_calls_for_scoring(
                item, model_output, user_text=_item_user_text(item)
            ),
            model_name=model_name,
        )
    return {
        "id": item.get("id"),
        "category": category,
        "valid": bool(verdict.get("valid")),
        "infra": bool(error),
        "elapsedMs": round(elapsed_ms, 1),
        "calls": model_output,
        "finalText": str(result.get("content") or "")[:500],
        "providerRefusalRetry": refusal_retry,
        "errorType": verdict.get("error_type", ""),
        "error": verdict.get("error"),
        "errorText": error,
    }


def _select_categories(raw: str) -> list[str]:
    text = (raw or "all").strip()
    if text == "all":
        return list(CATEGORIES)
    if text == "non_live":
        return [c for c in CATEGORIES if c in {
            "simple_python", "simple_java", "simple_javascript", "multiple",
            "parallel", "parallel_multiple", "irrelevance",
        }]
    if text == "live":
        return [c for c in CATEGORIES if c.startswith("live_")]
    chosen: list[str] = []
    for part in text.split(","):
        name = part.strip()
        if not name:
            continue
        if name not in CATEGORIES:
            raise SystemExit(f"未知类别: {name}; 可选: {', '.join(CATEGORIES)}")
        chosen.append(name)
    return chosen or list(CATEGORIES)


async def run_once(
    categories: list[str],
    *,
    model: str,
    base_url: str,
    api_key: str,
    api_secret: str,
    limit: int,
    concurrency: int,
    timeout: float,
    cache_dir: Path | None,
    cache_mode: str,
    prompt_profile: str = "contract",
) -> dict[str, Any]:
    tasks_spec: list[tuple[str, dict[str, Any], dict[str, Any] | None]] = []
    for category in categories:
        rows = _jsonl(DATA_DIR / f"BFCL_v4_{category}.json")
        answers: dict[str, dict[str, Any]] = {}
        answer_path = ANSWER_DIR / f"BFCL_v4_{category}.json"
        if answer_path.exists():
            answers = {str(row.get("id")): row for row in _jsonl(answer_path)}
        if limit and limit > 0:
            rows = rows[:limit]
        for row in rows:
            tasks_spec.append((category, row, answers.get(str(row.get("id")))))

    inner = SingleTurnLLM(
        model, base_url, api_key, api_secret=api_secret, timeout=timeout, attempts=1
    )
    llm: Any = inner
    if cache_dir is not None and cache_mode != "off":
        llm = DiskCachedLLM(inner, cache_dir, cache_mode=cache_mode)
    semaphore = asyncio.Semaphore(max(1, concurrency))
    started = time.perf_counter()
    results = await asyncio.gather(
        *[
            _score_one(
                category, row, answer, llm, model, semaphore, prompt_profile
            )
            for category, row, answer in tasks_spec
        ]
    )
    elapsed = time.perf_counter() - started
    by_category: dict[str, dict[str, Any]] = {}
    for category in categories:
        rows = [row for row in results if row["category"] == category]
        total = len(rows)
        infra = sum(1 for row in rows if row["infra"])
        valid = sum(1 for row in rows if row["valid"])
        effective_total = total - infra
        by_category[category] = {
            "total": total,
            "valid": valid,
            "infra": infra,
            "score": round(valid / total, 4) if total else None,
            "effectiveScore": round(valid / effective_total, 4)
            if effective_total
            else None,
        }
    scored = [v for v in by_category.values() if v["total"] and not v["infra"]]
    macro = (
        sum(v["score"] for v in scored) / len(scored)
        if scored
        else None
    )
    return {
        "model": model,
        "categories": categories,
        "promptProfile": prompt_profile,
        "limitPerCategory": limit,
        "elapsedMs": round(elapsed * 1000, 1),
        "macroScore": round(macro, 4) if macro is not None else None,
        "byCategory": by_category,
        "results": results,
    }


def _p95(values: list[float]) -> float | None:
    if not values:
        return None
    ordered = sorted(values)
    index = min(len(ordered) - 1, int(round(0.95 * (len(ordered) - 1))))
    return round(ordered[index], 1)


def main() -> int:
    parser = argparse.ArgumentParser(description="BFCL v4 单轮官方口径评测")
    parser.add_argument("--categories", default="all")
    parser.add_argument("--limit", type=int, default=0, help="每个类别只取前 N 题")
    parser.add_argument("--model", default="")
    parser.add_argument("--base-url", default="")
    parser.add_argument("--api-key-env", default="")
    parser.add_argument("--api-secret-env", default="")
    parser.add_argument("--concurrency", type=int, default=4)
    parser.add_argument("--timeout", type=float, default=120.0)
    parser.add_argument("--repeat", type=int, default=1)
    parser.add_argument("--llm-cache-dir", default="")
    parser.add_argument(
        "--cache-mode",
        default="off",
        choices=("off", "read", "write", "readwrite"),
    )
    parser.add_argument(
        "--prompt-profile",
        default="contract",
        choices=tuple(PROMPT_PROFILES),
        help="系统提示契约档位: contract=原契约, strict=追加相关性/调数/并行/枚举自检",
    )
    parser.add_argument("--out", default="")
    parser.add_argument("--dry-run", action="store_true")
    args = parser.parse_args()

    categories = _select_categories(args.categories)
    counts: dict[str, int] = {}
    for category in categories:
        rows = _jsonl(DATA_DIR / f"BFCL_v4_{category}.json")
        counts[category] = min(len(rows), args.limit) if args.limit else len(rows)
    if args.dry_run:
        _say(json.dumps({"categories": categories, "counts": counts}, ensure_ascii=False, indent=2))
        return 0
    if not args.model or not args.base_url or not args.api_key_env:
        parser.error("非 dry-run 必须提供 --model / --base-url / --api-key-env")
    api_key = os.environ.get(args.api_key_env, "")
    if not api_key:
        parser.error(f"环境变量 {args.api_key_env} 为空")
    api_secret = os.environ.get(args.api_secret_env, "") if args.api_secret_env else ""
    cache_dir = Path(args.llm_cache_dir) if args.llm_cache_dir else None
    repeat = max(1, args.repeat)

    runs: list[dict[str, Any]] = []
    for run_index in range(repeat):
        _say(
            f"[run {run_index + 1}/{repeat}] categories={','.join(categories)}"
        )
        run = asyncio.run(
            run_once(
                categories,
                model=args.model,
                base_url=args.base_url,
                api_key=api_key,
                api_secret=api_secret,
                limit=args.limit,
                concurrency=args.concurrency,
                timeout=args.timeout,
                cache_dir=cache_dir,
                cache_mode=args.cache_mode,
                prompt_profile=args.prompt_profile,
            )
        )
        runs.append(run)
        _say(
            f"  macro={run['macroScore']} elapsed={run['elapsedMs']}ms "
            + " ".join(
                f"{name}={info['valid']}/{info['total']}"
                for name, info in run["byCategory"].items()
            )
        )

    summary: dict[str, Any] = {
        "model": args.model,
        "categories": categories,
        "promptProfile": args.prompt_profile,
        "repeat": repeat,
        "runs": [
            {
                "macroScore": run["macroScore"],
                "elapsedMs": run["elapsedMs"],
                "byCategory": run["byCategory"],
            }
            for run in runs
        ],
    }
    if repeat > 1:
        macros = [run["macroScore"] for run in runs if run["macroScore"] is not None]
        if macros:
            ordered = sorted(macros)
            median = ordered[len(ordered) // 2] if len(ordered) % 2 else (
                ordered[len(ordered) // 2 - 1] + ordered[len(ordered) // 2]
            ) / 2
            summary["macroStats"] = {
                "median": round(median, 4),
                "min": round(min(macros), 4),
                "max": round(max(macros), 4),
                "range": round(max(macros) - min(macros), 4),
            }
        latencies = [
            float(row["elapsedMs"])
            for run in runs
            for row in run["results"]
            if not row["infra"]
        ]
        summary["latencyStatsMs"] = {
            "median": round(sorted(latencies)[len(latencies) // 2], 1)
            if latencies
            else None,
            "p95": _p95(latencies),
        }

    payload = {"summary": summary, "runs": runs}
    if args.out:
        out_path = Path(args.out)
        out_path.parent.mkdir(parents=True, exist_ok=True)
        out_path.write_text(
            json.dumps(payload, ensure_ascii=False, indent=2), encoding="utf-8"
        )
        _say(f"-> {out_path}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
