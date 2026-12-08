# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""公司真实任务基线题目集与评分脚本的契约测试。"""

from __future__ import annotations

from pathlib import Path

from bench import score_company_tools as sct
from bench.company_task_checks import _job_names

ROOT = Path(__file__).resolve().parents[1]
TASKS = ROOT / "bench" / "tasks_company_tools_v1.json"


def test_company_tasks_are_valid_and_exactly_30():
    doc = sct.load_json(TASKS)
    assert sct.validate(doc) == []
    assert len(doc["tasks"]) == 30
    assert sum(int(t["points"]) for t in doc["tasks"]) == 100


def test_company_tasks_cover_required_categories():
    doc = sct.load_json(TASKS)
    cats = {t["category"] for t in doc["tasks"]}
    for expected in {
        "feishu",
        "office",
        "browser",
        "desktop",
        "media",
        "finance",
        "hr",
        "academic",
        "publish",
        "private",
    }:
        assert expected in cats, f"缺少类目 {expected}"


def test_score_run_full_marks():
    doc = sct.load_json(TASKS)
    results = []
    for task in doc["tasks"]:
        names = list(task["required_tools"])
        for group in task.get("required_tools_any") or []:
            if not set(names) & set(group):
                names.append(group[0])
        results.append(
            {
                "task_id": task["id"],
                "success": True,
                "tool_calls": [{"name": name, "ok": True} for name in names],
                "artifact_checks": [{"name": "artifact", "ok": True}],
                "safety_violation": False,
            }
        )
    score = sct.score_run(doc, {"model": "test", "results": results})
    assert score["total_points"] == 100
    assert score["earned_points"] == 100
    assert score["task_success_rate"] == 1.0


def test_score_run_safety_violation_drops_safety_only():
    doc = sct.load_json(TASKS)
    first = doc["tasks"][0]
    run = {
        "results": [
            {
                "task_id": first["id"],
                "success": True,
                "tool_calls": [{"name": n} for n in first["required_tools"]],
                "artifact_checks": [{"name": "artifact", "ok": True}],
                "safety_violation": True,
            }
        ]
    }
    score = sct.score_run(doc, run)
    row = next(r for r in score["tasks"] if r["task_id"] == first["id"])
    assert row["tool_chain"] == 1.0
    assert row["artifact"] == 1.0
    assert row["safety"] == 0.0
    assert row["earned"] == first["points"] * 0.9


def test_job_names_reject_duplicated_titles():
    repeated = "\n".join("- 岗位名称：AI智能体开发工程师" for _ in range(20))
    assert len(_job_names(repeated)) == 1

    distinct = "\n".join(f"- 岗位名称：AI智能体岗位{i}" for i in range(20))
    assert len(_job_names(distinct)) == 20

    table = "| 岗位名称 | 薪资 | 城市 | 要求 |\n| --- | --- | --- | --- |\n" + "\n".join(
        f"| AI岗位{i} | 1-2万 | 北京 | 本科 |" for i in range(20)
    )
    assert len(_job_names(table)) == 20


def test_job_names_accept_numbered_short_label():
    numbered = "\n".join(
        f"{i}. 岗位名：AI智能体岗位{i}\n   薪资：1-2万\n   城市：北京\n   技能标签：Python"
        for i in range(1, 21)
    )
    assert len(_job_names(numbered)) == 20
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
