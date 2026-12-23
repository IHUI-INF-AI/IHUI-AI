"""零调用场景下的计划复核对照实验。

生产 review_tool_plan 在 proposed calls 为空时直接 SKIPPED(no_calls),主循环
也不会对零调用响应发起计划复核。本脚本直接复用生产提示词、
build_plan_review_messages 与 parse_plan_review_response,只把 proposed 设为空,
测量「开放零调用复核」能补回多少漏调用题,以及会误加多少正常无工具回答。
"""

import asyncio
import importlib.util
import json
import re
import sys
import types
from pathlib import Path

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
sys.path.insert(0, str(HERE))

import agentloop_bfcl_single_bench as B

# 只挂载 app / app.services 包壳,避免执行 services/__init__.py 的重依赖初始化。
_AI_ROOT = ROOT / "apps" / "ai-service"
_app_pkg = types.ModuleType("app")
_app_pkg.__path__ = [str(_AI_ROOT / "app")]
sys.modules.setdefault("app", _app_pkg)
_svc_pkg = types.ModuleType("app.services")
_svc_pkg.__path__ = [str(_AI_ROOT / "app" / "services")]
sys.modules.setdefault("app.services", _svc_pkg)

from app.services import tool_relevance_gate as GATE  # noqa: E402


def _user_text(item: dict) -> str:
    return " ".join(
        m["content"]
        for m in B._prompt_messages(item)
        if m.get("role") == "user"
    )[:4000]


def _tool_defs(item: dict) -> list[dict]:
    out = []
    for fn in item.get("function") or []:
        if isinstance(fn, dict) and fn.get("name"):
            out.append(
                {
                    "name": fn.get("name"),
                    "description": fn.get("description", ""),
                    "parameters": fn.get("parameters", {}),
                }
            )
    return out


def _load_leaf_module(name: str):
    path = _AI_ROOT / "app" / "services" / f"{name}.py"
    spec = importlib.util.spec_from_file_location(name, path)
    mod = importlib.util.module_from_spec(spec)
    sys.modules[name] = mod
    spec.loader.exec_module(mod)
    return mod


_DEV_LIKE_RE = re.compile(
    r"文件|代码|项目|模块|脚本|测试|目录|仓库|配置|函数|接口|"
    r"\.py\b|\.ts\b|\.tsx\b|\.js\b|\.json\b|\.md\b"
)


def _is_evidence_gap_task_like(
    goal: str, tool_search_mod, multi_action_mod
) -> bool:
    """复用主循环 _maybe_evidence_gap_nudge 的任务型主体判据。"""
    return bool(
        _DEV_LIKE_RE.search(goal)
        or multi_action_mod.is_write_intent_goal(goal)
        or multi_action_mod.is_multi_action_goal(goal)
        or tool_search_mod.has_action_intent(goal)
    )


async def main() -> None:
    key = ""
    for line in (ROOT / "apps/ai-service/.env").read_text(encoding="utf-8").splitlines():
        m = re.match(r"^\s*ACCOUNT_POOL_RELAY_API_KEY\s*=(.*)$", line)
        if m:
            key = m.group(1).strip().strip('"').strip("'")
            break
    model = "doubao/person-glm-5-4"
    llm = B.SingleTurnLLM(model, "http://127.0.0.1:8805/v1", key, timeout=120.0)
    cached = B.DiskCachedLLM(
        llm,
        ROOT / "fc-bench/bfcl-data/.llm-cache-plan-review-nocall-20261223",
        cache_mode="readwrite",
    )
    tool_search_mod = _load_leaf_module("tool_search")
    multi_action_mod = _load_leaf_module("multi_action_guard")

    merged = json.loads(
        (ROOT / "fc-bench/bfcl-data/single-all13-full-20261223.json").read_text(
            encoding="utf-8"
        )
    )
    all_rows = merged["runs"][0]["results"]
    by_id = {r["id"]: r for r in all_rows}
    failed_ids = [
        r["id"]
        for r in json.loads(
            (ROOT / "fc-bench/bfcl-data/single-strict-directed-recovery-20261223.json").read_text(
                encoding="utf-8"
            )
        )["results"]
    ]
    zero_failed = [by_id[i] for i in failed_ids if not (by_id[i].get("calls") or [])]
    zero_passes = [
        r
        for r in all_rows
        if r["category"] in ("irrelevance", "live_irrelevance")
        and r["valid"]
        and not (r.get("calls") or [])
    ]
    # 两类各取 20 条正常零调用样本:前 20 条 irrelevance + 中段 20 条 live_irrelevance。
    zero_passes_sample = zero_passes[:20] + zero_passes[419:439]

    items: dict[str, dict] = {}

    def case(row: dict):
        cat = row["category"]
        if cat not in items:
            items[cat] = {
                str(x["id"]): x
                for x in B._jsonl(B.DATA_DIR / f"BFCL_v4_{cat}.json")
            }
            answer_path = B.ANSWER_DIR / f"BFCL_v4_{cat}.json"
            items[cat + "__ans"] = (
                {str(x["id"]): x for x in B._jsonl(answer_path)}
                if answer_path.exists()
                else {}
            )
        return items[cat][row["id"]], items[cat + "__ans"].get(row["id"])

    sem = asyncio.Semaphore(3)

    async def one(row: dict, split: str) -> dict:
        item, answer = case(row)
        goal_text = _user_text(item)
        msgs = GATE.build_plan_review_messages(goal_text, _tool_defs(item), [])
        async with sem:
            try:
                res = await cached(msgs, [], tool_choice=None)
                content = str(res.get("content") or "")
            except Exception:
                content = ""
        allowed = {t["name"] for t in _tool_defs(item)}
        decision, calls, reason = GATE.parse_plan_review_response(content, allowed)
        revised_valid = None
        if decision == "REVISE" and calls is not None:
            if calls:
                try:
                    revised_valid = bool(
                        B.score_case(
                            row["category"],
                            item,
                            answer,
                            B._coerce_calls_for_scoring(item, calls),
                            model_name="plan-review-nocall",
                        )["valid"]
                    )
                except Exception:
                    revised_valid = False
            else:
                revised_valid = bool(
                    row["category"] in ("irrelevance", "live_irrelevance")
                )
        after_valid = (
            bool(revised_valid) if decision == "REVISE" else bool(row["valid"])
        )
        return {
            "id": row["id"],
            "category": row["category"],
            "split": split,
            "base_valid": bool(row["valid"]),
            "decision": decision,
            "n_calls": len(calls) if calls is not None else None,
            "after_valid": after_valid,
            "revised_valid": revised_valid,
            "reason": reason,
            "evidence_gap_task_like": _is_evidence_gap_task_like(
                goal_text, tool_search_mod, multi_action_mod
            ),
            "raw": content[:200],
        }

    tasks = [(r, "zero_failed") for r in zero_failed] + [
        (r, "zero_pass") for r in zero_passes_sample
    ]
    results = await asyncio.gather(*[one(r, s) for r, s in tasks])
    stat = {}
    for split in ("zero_failed", "zero_pass"):
        rows = [r for r in results if r["split"] == split]
        stat[split] = {
            "tested": len(rows),
            "KEEP": sum(1 for r in rows if r["decision"] == "KEEP"),
            "REVISE_NONEMPTY": sum(
                1
                for r in rows
                if r["decision"] == "REVISE" and (r["n_calls"] or 0) > 0
            ),
            "REVISE_EMPTY": sum(
                1
                for r in rows
                if r["decision"] == "REVISE" and r["n_calls"] == 0
            ),
            "ERROR": sum(1 for r in rows if r["decision"] == "ERROR"),
            "fixed": sum(
                1 for r in rows if not r["base_valid"] and r["after_valid"]
            ),
            "lost": sum(1 for r in rows if r["base_valid"] and not r["after_valid"]),
        }
        print(split, stat[split], flush=True)
    triggered_failed = [
        r
        for r in results
        if r["split"] == "zero_failed" and r["evidence_gap_task_like"]
    ]
    triggered_pass = [
        r
        for r in results
        if r["split"] == "zero_pass" and r["evidence_gap_task_like"]
    ]
    stat["evidence_gap_subset"] = {
        "zero_failed_triggered": len(triggered_failed),
        "zero_failed_fixed": sum(1 for r in triggered_failed if r["after_valid"]),
        "zero_pass_triggered": len(triggered_pass),
        "zero_pass_lost": sum(
            1 for r in triggered_pass if r["base_valid"] and not r["after_valid"]
        ),
    }
    print("evidence_gap_subset", stat["evidence_gap_subset"], flush=True)
    out = {
        "model": model,
        "prompt": GATE.PLAN_REVIEW_SYSTEM_PROMPT,
        "stat": stat,
        "results": results,
    }
    (ROOT / "fc-bench/bfcl-data/plan-review-nocall-20261223.json").write_text(
        json.dumps(out, ensure_ascii=False, indent=2), encoding="utf-8"
    )


if __name__ == "__main__":
    asyncio.run(main())