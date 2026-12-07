#!/usr/bin/env python3
# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""模型选择器评测：BM25 缩到 5 个候选，模型只做候选内选择。"""

from __future__ import annotations

import argparse
import json
import re
import sys
import time
from pathlib import Path
from typing import Any

import requests
from dotenv import dotenv_values

ROOT = Path(__file__).resolve().parent
sys.path.insert(0, str(ROOT))
import tool_retrieval as tr  # noqa: E402
import embedding_retrieval_eval as er  # noqa: E402
import hybrid_retrieval_eval as hr  # noqa: E402

CASES = ROOT / "cases"
REPORTS = ROOT / "reports"
DATA = ROOT / "data"
ENV = Path("C:/IHUI-AI/apps/ai-service/.env")


def provider_config(provider: str) -> dict[str, Any]:
    values = dotenv_values(ENV)
    providers = json.loads(values.get("LLM_PROVIDERS", "{}"))
    if provider not in providers:
        raise SystemExit(f"provider 不存在: {provider}")
    config = providers[provider]
    if not config.get("api_key"):
        raise SystemExit(f"provider 没有 api_key: {provider}")
    return config


def chat(config: dict[str, Any], model: str, prompt: str, max_tokens: int = 1024) -> tuple[str, dict[str, Any]]:
    url = config["api_base"].rstrip("/") + "/chat/completions"
    payload = {
        "model": model,
        "messages": [
            {"role": "system", "content": "你是工具选择器。只输出 JSON，不要解释。"},
            {"role": "user", "content": prompt},
        ],
        "temperature": 0,
        "max_tokens": max_tokens,
    }
    for attempt in range(5):
        response = requests.post(
            url,
            headers={"Authorization": f"Bearer {config['api_key']}", "Content-Type": "application/json"},
            json=payload,
            timeout=30,
        )
        if response.status_code == 429 or response.status_code >= 500:
            # 免费池限流是常态：先看 Retry-After，没有就指数退避。退避不够会把
            # "被限流"记成"模型选错"，读数是假的（2026-12-06 实测 44/200 条撞这一型）。
            retry_after = (response.headers.get("Retry-After") or "").strip()
            wait = float(retry_after) if retry_after.replace(".", "", 1).isdigit() else 3 * 2**attempt
            time.sleep(min(wait, 30))
            continue
        response.raise_for_status()
        break
    else:
        response.raise_for_status()
    data = response.json()
    message = data["choices"][0]["message"]
    content = message.get("content") or message.get("reasoning_content") or ""
    return content, data.get("usage", {})


def parse_tool(content: str, allowed: list[str]) -> str | None:
    text = content.strip()
    text = re.sub(r"^```(?:json)?\s*|\s*```$", "", text, flags=re.S)
    try:
        obj = json.loads(text)
    except json.JSONDecodeError:
        match = re.search(r'"tool"\s*:\s*"([^"]+)"', text)
        return match.group(1) if match and match.group(1) in allowed else None
    name = obj.get("tool") if isinstance(obj, dict) else None
    return name if name in allowed else None


def candidate_block(tools: dict[str, Any], names: list[str]) -> str:
    lines = []
    for index, name in enumerate(names, 1):
        description = (getattr(tools[name], "description", "") or "").strip().replace("\n", " ")
        lines.append(f"{index}. {name}: {description[:220]}")
    return "\n".join(lines)


_RULES = (
    "\n选择规则：\n"
    "- 先判断用户要做的事：查询/列表 → list_* 或 *_status；新建/提交 → create_* 或 *_ops；"
    "发送/提醒 → send_*；计算 → *_calc；打开/关闭 → *_open / *_close；"
    "配置自动化 → configure_*；一次性定时 → schedule_*。\n"
    "- 同族工具按“读 vs 写”“单条 vs 批量”“我的 vs 全员”区分，不要只凭同族名词相似就选。\n"
    "- 只能从候选里选；候选里没有能完成请求的工具时输出 {\"tool\":null}。\n"
)

_SHOTS = (
    "\n示例：\n"
    "用户请求：看看还有哪些家长没交费 → {\"tool\":\"edu_list_arrears\"}\n"
    "用户请求：给没交费的家长统一发提醒 → {\"tool\":\"edu_send_fee_reminder_batch\"}\n"
    "用户请求：查一下我这个月工资条 → {\"tool\":\"hr_my_payroll\"}\n"
    "用户请求：算一下这个月要交多少个税 → {\"tool\":\"hr_payroll_calc\"}\n"
)


def prompt_for(query: str, tools: dict[str, Any], names: list[str], variant: str = "current") -> str:
    base = (
        f"用户请求：{query}\n\n"
        f"候选工具：\n{candidate_block(tools, names)}\n"
    )
    if variant == "rules":
        return base + _RULES + "\n只选一个最能完成用户请求的工具，输出 {\"tool\":\"工具名\"}。"
    if variant == "rules-shot":
        return (
            base
            + _RULES
            + _SHOTS
            + "\n只选一个最能完成用户请求的工具，输出 {\"tool\":\"工具名\"}。"
        )
    return base + "\n只选一个最能完成用户请求的工具，输出 {\"tool\":\"工具名\"}。"


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--provider", default="nvidia")
    parser.add_argument("--model", default="moonshotai/kimi-k3.1-pro")
    parser.add_argument("--cases", default="heldout")
    parser.add_argument("--limit", type=int, default=0)
    parser.add_argument("--topk", type=int, default=5)
    parser.add_argument("--sleep", type=float, default=1.5)
    parser.add_argument("--max-tokens", type=int, default=1024)
    parser.add_argument(
        "--retrieval",
        choices=("production", "bm25", "hybrid"),
        default="production",
        help="production=生产检索器（默认）；bm25/hybrid 是历史对照，自带复制品，勿用于基线",
    )
    parser.add_argument("--alpha", type=float, default=0.4)
    parser.add_argument("--embed-provider", default="nvidia")
    parser.add_argument("--embed-model", default="nvidia/nemotron-3.5-embed-1b")
    parser.add_argument(
        "--prompt-variant",
        choices=("current", "rules", "rules-shot"),
        default="current",
        help="选择提示词变体：current=旧版；rules=动作/对象判定规则；rules-shot=规则+业务示例",
    )
    args = parser.parse_args()

    tools = tr.load_tools_map()
    index = tr.build_production_index() if args.retrieval == "production" else None
    synonyms = json.loads((DATA / "query-synonyms.json").read_text(encoding="utf-8"))
    case_path = CASES / f"{args.cases}.jsonl"
    cases = tr.load_cases(case_path)
    if args.limit:
        cases = cases[: args.limit]
    config = provider_config(args.provider)

    bm25 = None
    doc_vectors = None
    query_vectors = None
    if args.retrieval in ("bm25", "hybrid"):
        from score_multitool import build_bm25  # 历史对照专用，生产路径不依赖

        bm25 = build_bm25(tools)
    if args.retrieval == "hybrid":
        aliases = json.loads((DATA / "tool-aliases.json").read_text(encoding="utf-8"))
        embed_config = provider_config(args.embed_provider)
        doc_vectors = er.embed(embed_config, args.embed_model, [er.tool_text(name, tools[name], aliases) for name in tools], input_type="passage")
        query_vectors = er.embed(embed_config, args.embed_model, [case["user"] for case in cases], input_type="query")

    rows = []
    usage_total = {"prompt_tokens": 0, "completion_tokens": 0, "total_tokens": 0}
    for index_no, case in enumerate(cases):
        if args.retrieval == "production":
            ranking = [hit.name for hit in index.search(case["user"], limit=args.topk)]
        elif args.retrieval == "hybrid":
            ranking = hr.rank_case(case, tools, bm25, doc_vectors, query_vectors[index_no], args.alpha, synonyms)[: args.topk]
        else:
            ranking = [name for name, _ in bm25.rank(case["user"])[: args.topk]]
        names = ranking
        expected = set(case["expected_tools"]) | set(case.get("alternatives") or [])
        started = time.time()
        try:
            content, usage = chat(
                config,
                args.model,
                prompt_for(case["user"], tools, names, args.prompt_variant),
                max_tokens=args.max_tokens,
            )
            chosen = parse_tool(content, names)
        except Exception as error:  # noqa: BLE001
            content, usage, chosen = f"ERROR: {error}", {}, None
        for key in usage_total:
            usage_total[key] += int(usage.get(key, 0) or 0)
        rows.append(
            {
                "id": case["id"],
                "expected": sorted(expected),
                "candidates": names,
                "chosen": chosen,
                "correct": chosen in expected,
                "latency_s": round(time.time() - started, 2),
                "raw": content[:300],
            }
        )
        if args.sleep:
            time.sleep(args.sleep)
        print(f"PROGRESS {len(rows)}/{len(cases)} {case['id']} chosen={chosen}", flush=True)

    total = len(rows)
    correct = sum(1 for row in rows if row["correct"])
    invalid = sum(1 for row in rows if not row["chosen"])
    valid = total - invalid
    retrieval_hit_rows = [row for row in rows if set(row["expected"]) & set(row["candidates"])]
    retrieval_hit_correct = sum(1 for row in retrieval_hit_rows if row["correct"])
    report = {
        "provider": args.provider,
        "model": args.model,
        "cases": args.cases,
        "retrieval": args.retrieval,
        "alpha": args.alpha,
        "total": total,
        "correct": correct,
        "top1": round(correct / total, 4) if total else 0,
        "valid": valid,
        "top1_valid": round(correct / valid, 4) if valid else 0,
        "invalid": invalid,
        "retrieval_hit": len(retrieval_hit_rows),
        "top1_on_retrieval_hit": round(retrieval_hit_correct / len(retrieval_hit_rows), 4) if retrieval_hit_rows else 0,
        "usage": usage_total,
        "misses": [row for row in rows if not row["correct"]],
        "rows": rows,
    }
    REPORTS.mkdir(exist_ok=True)
    # 模型名里的 `/` 和 `:` 在 Windows 上都是非法文件名字符（`qwen3.5:4b` 曾因此
    # 写完报告时静默失败），统一折成 `_`。
    safe_model = args.model.replace("/", "_").replace(":", "_")
    # variant/topk 必须进文件名：否则 A/B 会互相覆盖，读数当场丢一半。
    variant_suffix = "" if args.prompt_variant == "current" else f"-{args.prompt_variant}"
    topk_suffix = "" if args.topk == 5 else f"-top{args.topk}"
    stem = f"model-selector-{args.retrieval}-{args.cases}-{safe_model}{topk_suffix}{variant_suffix}"
    (REPORTS / f"{stem}.json").write_text(json.dumps(report, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(json.dumps({key: report[key] for key in ("provider", "model", "cases", "total", "correct", "top1", "invalid", "usage")}, ensure_ascii=False, indent=2))
    for row in report["misses"]:
        print(f"MISS {row['id']} expected={row['expected']} chosen={row['chosen']} candidates={row['candidates']}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
