import asyncio
import json
import re
import sys
import types
from pathlib import Path

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
sys.path.insert(0, str(HERE))

import agentloop_bfcl_single_bench as B

# 只挂载 app / app.services 包壳，避免执行 services/__init__.py 的
# 重依赖初始化；叶子模块 tool_relevance_gate 仍加载生产源码，不复制实现。
_AI_ROOT = ROOT / "apps" / "ai-service"
_app_pkg = types.ModuleType("app")
_app_pkg.__path__ = [str(_AI_ROOT / "app")]
sys.modules.setdefault("app", _app_pkg)
_svc_pkg = types.ModuleType("app.services")
_svc_pkg.__path__ = [str(_AI_ROOT / "app" / "services")]
sys.modules.setdefault("app.services", _svc_pkg)

from app.services import tool_relevance_gate as GATE  # noqa: E402


class _JudgeReply:
    def __init__(self, content: str, model: str) -> None:
        self.content = content
        self.model = model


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


async def main() -> None:
    key = ""
    for line in (ROOT / "apps/ai-service/.env").read_text(encoding="utf-8").splitlines():
        m = re.match(r"^\s*ACCOUNT_POOL_RELAY_API_KEY\s*=(.*)$", line)
        if m:
            key = m.group(1).strip().strip('"').strip("'")
            break
    model_name = "doubao/person-glm-5-4"
    llm = B.SingleTurnLLM(model_name, "http://127.0.0.1:8805/v1", key, timeout=120.0)
    cache = ROOT / "fc-bench/bfcl-data/.llm-cache-plan-review-prod-20261223"
    cached = B.DiskCachedLLM(llm, cache, cache_mode="readwrite")

    merged = json.loads(
        (ROOT / "fc-bench/bfcl-data/single-all13-full-20261223.json").read_text(
            encoding="utf-8"
        )
    )
    all_rows = {r["id"]: r for r in merged["runs"][0]["results"]}
    failed_ids = [
        r["id"]
        for r in json.loads(
            (ROOT / "fc-bench/bfcl-data/single-strict-directed-recovery-20261223.json").read_text(
                encoding="utf-8"
            )
        )["results"]
    ]
    valid_ids = [
        r["id"]
        for r in json.loads(
            (ROOT / "fc-bench/bfcl-data/single-strict-valid-sample-20261223.json").read_text(
                encoding="utf-8"
            )
        )["results"]
    ]

    items: dict[str, dict[str, dict]] = {}
    def get_case(row: dict):
        cat = row["category"]
        if cat not in items:
            items[cat] = {
                str(x["id"]): x
                for x in B._jsonl(B.DATA_DIR / f"BFCL_v4_{cat}.json")
            }
            ap = B.ANSWER_DIR / f"BFCL_v4_{cat}.json"
            items[cat + "__ans"] = {
                str(x["id"]): x for x in B._jsonl(ap)
            } if ap.exists() else {}
        return items[cat][row["id"]], items[cat + "__ans"].get(row["id"])

    sem = asyncio.Semaphore(3)

    async def review_one(row: dict, split: str) -> dict:
        item, answer = get_case(row)
        proposed = row.get("calls") or []
        base_valid = bool(row.get("valid"))

        async def judge(messages):
            res = await cached(messages, [], tool_choice=None)
            return _JudgeReply(str(res.get("content") or ""), model_name)

        async with sem:
            try:
                result = await GATE.review_tool_plan(
                    _user_text(item),
                    _tool_defs(item),
                    proposed,
                    judge=judge,
                    enabled=True,
                    timeout_s=120.0,
                )
            except Exception as exc:  # noqa: BLE001
                result = None
                err = repr(exc)
            else:
                err = ""
        revised = [dict(x) for x in result.calls] if (result and result.calls is not None) else None
        revised_valid = None
        if revised is not None and result is not None and result.decision == "REVISE":
            try:
                verdict = B.score_case(
                    row["category"],
                    item,
                    answer,
                    B._coerce_calls_for_scoring(item, revised),
                    model_name="plan-review-prod",
                )
                revised_valid = bool(verdict.get("valid"))
            except Exception:
                revised_valid = False
        if result is None or result.decision in {"ERROR", "SKIPPED"}:
            after_valid = base_valid
        elif result.decision == "KEEP":
            after_valid = base_valid
        else:
            after_valid = bool(revised_valid)
        return {
            "category": row["category"],
            "id": row["id"],
            "split": split,
            "base_valid": base_valid,
            "decision": result.decision if result else "ERROR",
            "revised_calls": revised,
            "revised_valid": revised_valid,
            "after_valid": after_valid,
            "reason": result.reason if result else err,
        }

    tasks = [(all_rows[i], "failed") for i in failed_ids] + [
        (all_rows[i], "valid_sample") for i in valid_ids
    ]
    results = await asyncio.gather(*[review_one(r, s) for r, s in tasks])
    stat = {}
    for split in ("failed", "valid_sample"):
        rows = [r for r in results if r["split"] == split]
        fixed = [
            r for r in rows
            if not r["base_valid"] and r["decision"] == "REVISE" and r["after_valid"]
        ]
        lost = [
            r for r in rows
            if r["base_valid"] and not r["after_valid"]
        ]
        stat[split] = {
            "tested": len(rows),
            "KEEP": sum(1 for r in rows if r["decision"] == "KEEP"),
            "REVISE": sum(1 for r in rows if r["decision"] == "REVISE"),
            "REVISE_EMPTY": sum(
                1 for r in rows if r["decision"] == "REVISE" and not r["revised_calls"]
            ),
            "ERROR": sum(1 for r in rows if r["decision"] == "ERROR"),
            "fixed": len(fixed),
            "lost": len(lost),
            "fixed_ids": [r["id"] for r in fixed],
            "lost_ids": [r["id"] for r in lost],
            "base_valid": sum(1 for r in rows if r["base_valid"]),
            "after_valid": sum(1 for r in rows if r["after_valid"]),
        }
    out = {
        "bench": "bfcl-v4-plan-review-prod-20261223",
        "model": model_name,
        "prompt": GATE.PLAN_REVIEW_SYSTEM_PROMPT,
        "maxTools": GATE.plan_review_max_tools(),
        "stat": stat,
        "results": results,
    }
    out_path = ROOT / "fc-bench/bfcl-data/plan-review-prod-20261223.json"
    out_path.write_text(json.dumps(out, ensure_ascii=False, indent=2), encoding="utf-8")
    print(json.dumps({k: {kk: vv for kk, vv in v.items() if kk not in {"fixed_ids", "lost_ids"}} for k, v in stat.items()}, ensure_ascii=False), flush=True)


if __name__ == "__main__":
    asyncio.run(main())