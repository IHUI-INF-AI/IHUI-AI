"""evidence_gap 任务型判据子集上的零调用补步对照。

复用生产 AgentLoopV2._maybe_evidence_gap_nudge 生成真实的补步提示,再按主循环
下一轮 tool_choice=required 的口径重问模型一次,与零调用计划复核结果比较:
- 42 条零调用失分题中命中任务型判据的 17 条,补步后能修好几条;
- 40 条正常零调用回答中命中判据的 8 条,补步后会误加几条。
"""

import asyncio
import json
import re
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
sys.path.insert(0, str(HERE))
sys.path.insert(0, str(ROOT / "apps" / "ai-service"))

import agentloop_bfcl_single_bench as B  # noqa: E402
from app.services.agent_loop_v2 import AgentLoopV2  # noqa: E402


def _nudge_for(goal: str, tools: list[dict]) -> str | None:
    loop = AgentLoopV2.__new__(AgentLoopV2)
    loop._evidence_gap_nudges = 0
    loop._run_goal = goal
    loop._executed_tool_signatures = []
    loop.max_iterations = 10
    return loop._maybe_evidence_gap_nudge(0, tools)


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
        ROOT / "fc-bench/bfcl-data/.llm-cache-evidence-gap-zero-20261223",
        cache_mode="readwrite",
    )

    plan = json.loads(
        (ROOT / "fc-bench/bfcl-data/plan-review-nocall-20261223.json").read_text(
            encoding="utf-8"
        )
    )
    selected = [r for r in plan["results"] if r.get("evidence_gap_task_like")]
    merged = json.loads(
        (ROOT / "fc-bench/bfcl-data/single-all13-full-20261223.json").read_text(
            encoding="utf-8"
        )
    )
    rows_by_id = {r["id"]: r for r in merged["runs"][0]["results"]}
    plan_by_id = {r["id"]: r for r in plan["results"]}

    items: dict[str, dict | None] = {}
    answers: dict[str, dict | None] = {}
    for cat in {r["category"] for r in plan["results"]}:
        for row in B._jsonl(B.DATA_DIR / f"BFCL_v4_{cat}.json"):
            items[str(row["id"])] = row
        ans_path = B.ANSWER_DIR / f"BFCL_v4_{cat}.json"
        if ans_path.exists():
            for row in B._jsonl(ans_path):
                answers[str(row["id"])] = row

    sem = asyncio.Semaphore(3)

    async def one(row: dict) -> dict:
        item = items[str(row["id"])]
        category = row["category"]
        tools = B._tool_payload(item.get("function") or [])
        goal = " ".join(
            m["content"] for m in B._prompt_messages(item) if m.get("role") == "user"
        )
        nudge = _nudge_for(goal, tools)
        base_row = rows_by_id[row["id"]]
        messages = list(B._prompt_messages(item))
        if not messages or messages[0].get("role") != "system":
            messages = [
                {"role": "system", "content": B.PROMPT_PROFILES["contract"]},
                *messages,
            ]
        messages.append({"role": "assistant", "content": base_row.get("finalText") or ""})
        messages.append({"role": "user", "content": nudge or ""})
        error = ""
        calls: list[dict] = []
        async with sem:
            try:
                result = await cached(messages, tools, tool_choice="required")
                calls = B._decode_calls(result)
            except Exception as exc:
                error = f"{type(exc).__name__}: {exc}"
        valid = False
        if not error:
            verdict = B.score_case(
                category,
                item,
                answers.get(str(row["id"])),
                B._coerce_calls_for_scoring(item, calls),
                model_name="evidence-gap-nudge",
            )
            valid = bool(verdict.get("valid"))
            error = str(verdict.get("error_type") or "")
        return {
            "id": row["id"],
            "category": category,
            "split": row["split"],
            "goal_excerpt": goal[:160],
            "nudge_injected": nudge is not None,
            "base_valid": row["base_valid"],
            "plan_after_valid": row["after_valid"],
            "nudge_after_valid": valid,
            "nudge_calls": calls,
            "error": error,
        }

    results = await asyncio.gather(*[one(r) for r in selected])
    stat = {}
    for split in ("zero_failed", "zero_pass"):
        rows = [r for r in results if r["split"] == split]
        injected = [r for r in rows if r["nudge_injected"]]
        stat[split] = {
            "selected": len(rows),
            "nudge_injected": len(injected),
            "plan_after_valid": sum(1 for r in rows if r["plan_after_valid"]),
            "nudge_after_valid": sum(1 for r in rows if r["nudge_after_valid"]),
            "both_valid": sum(
                1
                for r in rows
                if r["plan_after_valid"] and r["nudge_after_valid"]
            ),
            "plan_only_valid": sum(
                1
                for r in rows
                if r["plan_after_valid"] and not r["nudge_after_valid"]
            ),
            "nudge_only_valid": sum(
                1
                for r in rows
                if not r["plan_after_valid"] and r["nudge_after_valid"]
            ),
            "either_valid": sum(
                1
                for r in rows
                if r["plan_after_valid"] or r["nudge_after_valid"]
            ),
        }
        print(split, stat[split], flush=True)
    layered = {}
    for split in ("zero_failed", "zero_pass"):
        rows = [r for r in results if r["split"] == split]
        # 生产层次：先走现有 evidence_gap 补步；补步后仍零调用才轮到空提案计划复核。
        zero_after_nudge = [r for r in rows if not r["nudge_calls"]]
        layered[split] = {
            "nudge_valid": sum(1 for r in rows if r["nudge_after_valid"]),
            "zero_call_review_triggered": len(zero_after_nudge),
            "zero_call_review_valid": sum(
                1 for r in zero_after_nudge if r["plan_after_valid"]
            ),
            "layered_valid": sum(
                1
                for r in rows
                if r["nudge_after_valid"]
                or (not r["nudge_calls"] and r["plan_after_valid"])
            ),
        }
        print(split, layered[split], flush=True)
    out = {
        "model": model,
        "source": "plan-review-nocall-20261223.json evidence_gap_task_like subset",
        "stat": stat,
        "layered_stat": layered,
        "results": results,
    }
    (ROOT / "fc-bench/bfcl-data/evidence-gap-zero-20261223.json").write_text(
        json.dumps(out, ensure_ascii=False, indent=2), encoding="utf-8"
    )


if __name__ == "__main__":
    try:
        asyncio.run(main())
    except BaseException:
        import traceback

        (ROOT / ".tmp_evidence_gap_zero.err").write_text(
            traceback.format_exc(), encoding="utf-8"
        )
        raise