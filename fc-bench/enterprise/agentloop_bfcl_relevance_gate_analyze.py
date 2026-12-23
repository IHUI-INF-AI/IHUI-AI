import collections
import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "apps" / "ai-service"))
from app.services.tool_relevance_gate import lexical_coverage  # noqa: E402

IRRELEVANCE = {"irrelevance", "live_irrelevance"}
conf_path = ROOT / "fc-bench/bfcl-data/relevance-gate-confirm-20261223.json"
merged_path = ROOT / "fc-bench/bfcl-data/single-all13-full-20261223.json"
data = json.loads(conf_path.read_text(encoding="utf-8"))
merged = json.loads(merged_path.read_text(encoding="utf-8"))
base_rows = {r["id"]: r for r in merged["runs"][0]["results"]}


def jsonl(path: Path):
    return [json.loads(line) for line in path.read_text(encoding="utf-8").splitlines() if line.strip()]


items = {}
for cat in {r["category"] for r in data["results"]}:
    for row in jsonl(ROOT / f"fc-bench/.deps/bfcl_eval/bfcl_eval/data/BFCL_v4_{cat}.json"):
        items[row["id"]] = row


def user_text(item):
    parts = []
    for turn in item.get("question") or []:
        for message in turn if isinstance(turn, list) else [turn]:
            if isinstance(message, dict) and message.get("role") == "user" and message.get("content"):
                parts.append(str(message["content"]))
    return " ".join(parts)


rows = []
for result in data["results"]:
    item = items[result["id"]]
    base = base_rows[result["id"]]
    rows.append(
        {
            **result,
            "base_valid": bool(base.get("valid")),
            "coverage": round(lexical_coverage(user_text(item), item.get("function") or []), 4),
        }
    )

by_category = collections.defaultdict(list)
for row in rows:
    by_category[row["category"]].append(row)

category_stat = {}
for category, group in sorted(by_category.items()):
    category_stat[category] = {
        "tested": len(group),
        "NO_CALL": sum(1 for r in group if r["decision"] == "NO_CALL"),
        "valid_base": sum(1 for r in group if r["base_valid"]),
        "valid_lost": sum(
            1 for r in group if r["base_valid"] and r["decision"] == "NO_CALL"
        ),
        "zero_coverage": sum(1 for r in group if r["coverage"] == 0),
    }

trigger_table = []
for threshold in [0.0, 0.1, 0.2, 0.25, 0.3, 0.4, 0.5, 0.6, 1.01]:
    triggered = [r for r in rows if r["coverage"] <= threshold]
    fixed = sum(
        1
        for r in triggered
        if r["category"] in IRRELEVANCE and r["decision"] == "NO_CALL"
    )
    lost = sum(
        1
        for r in triggered
        if r["category"] not in IRRELEVANCE
        and r["base_valid"]
        and r["decision"] == "NO_CALL"
    )
    trigger_table.append(
        {
            "threshold": threshold,
            "triggered": len(triggered),
            "fixed": fixed,
            "lost": lost,
            "net": fixed - lost,
            "triggerRate": round(len(triggered) / len(rows), 4),
        }
    )

fixed_all = sum(
    1 for r in rows if r["category"] in IRRELEVANCE and r["decision"] == "NO_CALL"
)
lost_all = sum(
    1
    for r in rows
    if r["category"] not in IRRELEVANCE
    and r["base_valid"]
    and r["decision"] == "NO_CALL"
)
new_valid = merged["valid"] + fixed_all - lost_all
data.update(
    {
        "bench": "bfcl-v4-single-turn-relevance-gate-confirm",
        "categoryStat": category_stat,
        "fullGate": {
            "fix": fixed_all,
            "loss": lost_all,
            "net": fixed_all - lost_all,
            "newValid": new_valid,
            "total": merged["total"],
            "newAccuracy": round(new_valid / merged["total"], 4),
        },
        "triggerTable": trigger_table,
        "results": rows,
    }
)
conf_path.write_text(json.dumps(data, ensure_ascii=False, indent=2), encoding="utf-8")
print(json.dumps({"categoryStat": category_stat, "fullGate": data["fullGate"], "triggerTable": trigger_table}, ensure_ascii=False))