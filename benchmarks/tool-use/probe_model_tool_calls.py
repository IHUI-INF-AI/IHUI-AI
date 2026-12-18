# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""模型原生工具调用探针（2026-12-11 立）。

和 `probe_tools_direct.py` 的分工:
- 那个量"工具执行面能不能跑"（POST /mcp/tools/call，不经过模型）；
- 本脚本量"模型会不会按 OpenAI tools 协议返回 tool_calls"（直连 provider，
  不经过 ai-service、不经过 AgentLoop）。

为什么单列:2026-12-11 企业多轮集 0/11 的根因不是模型不会调工具,而是评测/探测
客户端的 httpx/requests 默认读了本机残留代理(127.0.0.1:7897 已停),所有上游
连接被拒,结果被误记成 `no_tool_call`。本脚本强制 `trust_env=False`,并把
"原生 tool_calls / 文本 JSON / 不调 / 网络错"分开记,不让基础设施故障冒充
模型能力。

用法:
    python probe_model_tool_calls.py --provider nvidia \
        --model nvidia/nemotron-3-ultra-550b-a55b
    python probe_model_tool_calls.py --provider nvidia --model a --model b --out report.json

判定:
- native: message.tool_calls 非空且 name 命中探针工具；
- text: content 里能解析出 {"name":..., "arguments":...} 或 tool_call 代码块；
- none: 200 但既没工具调用也没可解析文本；
- error: 网络/HTTP/JSON 失败。
退出码 0 = 至少一个 native/text；2 = 全部 none/error（显式未判定，不冒绿）。
"""

from __future__ import annotations

import argparse
import json
import re
import sys
import time
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

import requests
from dotenv import dotenv_values

ROOT = Path(__file__).resolve().parent
REPORTS = ROOT / "reports"
ENV = Path("C:/IHUI-AI/apps/ai-service/.env")

PROBE_TOOLS: list[dict[str, Any]] = [
    {
        "type": "function",
        "function": {
            "name": "get_weather",
            "description": "查询指定城市的当前天气。",
            "parameters": {
                "type": "object",
                "properties": {
                    "city": {"type": "string", "description": "城市名，例如 长春"},
                },
                "required": ["city"],
                "additionalProperties": False,
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "create_ticket",
            "description": "创建一张运维工单。",
            "parameters": {
                "type": "object",
                "properties": {
                    "title": {"type": "string", "description": "工单标题"},
                    "priority": {
                        "type": "string",
                        "enum": ["low", "normal", "high"],
                        "description": "优先级",
                    },
                },
                "required": ["title"],
                "additionalProperties": False,
            },
        },
    },
]

PROMPT = "先查一下长春现在的天气；如果下雨，就创建一张标题为“检查漏水”的高优先级工单。必须调用工具，不要直接回答。"

_TEXT_CALL_RE = re.compile(
    r"\{[^{}]*\"name\"\s*:\s*\"(get_weather|create_ticket)\"[^{}]*\}",
    re.DOTALL,
)


def provider_config(provider: str) -> dict[str, Any]:
    values = dotenv_values(ENV)
    providers = json.loads(values.get("LLM_PROVIDERS", "{}"))
    config = providers.get(provider)
    if not isinstance(config, dict):
        raise SystemExit(f"provider 不存在: {provider}")
    if not str(config.get("api_key") or "").strip():
        raise SystemExit(f"provider 没有 api_key: {provider}")
    return config


def _parse_text_calls(content: str) -> list[dict[str, Any]]:
    calls: list[dict[str, Any]] = []
    for match in _TEXT_CALL_RE.finditer(content or ""):
        raw = match.group(0)
        try:
            data = json.loads(raw)
        except json.JSONDecodeError:
            continue
        name = str(data.get("name") or "").strip()
        args = data.get("arguments")
        if isinstance(args, str):
            try:
                args = json.loads(args)
            except json.JSONDecodeError:
                args = {}
        if name in {"get_weather", "create_ticket"}:
            calls.append({"name": name, "args": args if isinstance(args, dict) else {}})
    return calls


def probe_one(
    *,
    provider: str,
    model: str,
    config: dict[str, Any],
    timeout: float = 90.0,
) -> dict[str, Any]:
    url = str(config.get("api_base") or "").rstrip("/") + "/chat/completions"
    payload = {
        "model": model,
        "messages": [
            {"role": "system", "content": "你是工具调用助手；必须按 tools 协议调用工具。"},
            {"role": "user", "content": PROMPT},
        ],
        "tools": PROBE_TOOLS,
        "tool_choice": "auto",
        "temperature": 0,
        "max_tokens": 400,
        "stream": False,
    }
    started = time.time()
    session = requests.Session()
    # 本机注册表残留代理已停；不绕过会让所有上游 ConnectError，把网络故障
    # 误记成"模型不调工具"（2026-12-11 实测 11/11 回合）。
    session.trust_env = False
    try:
        response = session.post(
            url,
            headers={
                "Authorization": f"Bearer {config['api_key']}",
                "Content-Type": "application/json",
            },
            json=payload,
            timeout=timeout,
        )
    except Exception as exc:  # noqa: BLE001 - 探针要记录故障而不是抛栈
        return {
            "provider": provider,
            "model": model,
            "status": "error",
            "error": f"{type(exc).__name__}: {exc}"[:300],
            "elapsed_s": round(time.time() - started, 2),
        }
    elapsed = round(time.time() - started, 2)
    if response.status_code != 200:
        return {
            "provider": provider,
            "model": model,
            "status": "error",
            "http_status": response.status_code,
            "error": response.text[:300],
            "elapsed_s": elapsed,
        }
    try:
        data = response.json()
    except json.JSONDecodeError:
        return {
            "provider": provider,
            "model": model,
            "status": "error",
            "http_status": response.status_code,
            "error": f"非 JSON 响应: {response.text[:200]}",
            "elapsed_s": elapsed,
        }
    message = ((data.get("choices") or [{}])[0] or {}).get("message") or {}
    native_calls = []
    for raw in message.get("tool_calls") or []:
        fn = raw.get("function") or {}
        name = str(fn.get("name") or "").strip()
        args = fn.get("arguments")
        if isinstance(args, str):
            try:
                args = json.loads(args)
            except json.JSONDecodeError:
                args = {}
        if name:
            native_calls.append({"name": name, "args": args if isinstance(args, dict) else {}})
    content = str(message.get("content") or "")
    text_calls = _parse_text_calls(content) if not native_calls else []
    status = "native" if native_calls else ("text" if text_calls else "none")
    return {
        "provider": provider,
        "model": model,
        "status": status,
        "native_calls": native_calls,
        "text_calls": text_calls,
        "content_prefix": content[:200],
        "usage": data.get("usage") or {},
        "elapsed_s": elapsed,
    }


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--provider", required=True, help="LLM_PROVIDERS 里的渠道名")
    parser.add_argument("--model", action="append", default=[], help="可重复；缺省用 provider.models[0]")
    parser.add_argument("--timeout", type=float, default=90.0)
    parser.add_argument("--out", default="", help="报告路径；缺省写 reports/model-tool-calls-<时间>.json")
    args = parser.parse_args()

    config = provider_config(args.provider)
    models = [str(item).strip() for item in args.model if str(item).strip()]
    if not models:
        models = [str(config["models"][0])] if config.get("models") else []
    if not models:
        print("没有可探测的模型：请传 --model", file=sys.stderr)
        return 2

    results = [
        probe_one(
            provider=args.provider,
            model=model,
            config=config,
            timeout=args.timeout,
        )
        for model in models
    ]
    usable = [item for item in results if item.get("status") in {"native", "text"}]
    payload = {
        "probe": "model-tool-calls",
        "generated_at": datetime.now(timezone.utc).isoformat(),
        "provider": args.provider,
        "tool_names": [tool["function"]["name"] for tool in PROBE_TOOLS],
        "results": results,
        "summary": {
            "total": len(results),
            "native": sum(1 for item in results if item.get("status") == "native"),
            "text": sum(1 for item in results if item.get("status") == "text"),
            "none": sum(1 for item in results if item.get("status") == "none"),
            "error": sum(1 for item in results if item.get("status") == "error"),
        },
    }
    out_path = Path(args.out) if args.out else REPORTS / (
        f"model-tool-calls-{datetime.now().strftime('%Y%m%d-%H%M%S')}.json"
    )
    out_path.parent.mkdir(parents=True, exist_ok=True)
    out_path.write_text(json.dumps(payload, ensure_ascii=False, indent=2), encoding="utf-8")

    for item in results:
        calls = item.get("native_calls") or item.get("text_calls") or []
        names = ",".join(call.get("name", "") for call in calls)
        print(
            f"[{item.get('status')}] {item.get('model')} "
            f"calls={names or '-'} elapsed={item.get('elapsed_s')}s"
        )
    print(f"written: {out_path}")
    return 0 if usable else 2


if __name__ == "__main__":
    raise SystemExit(main())
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
