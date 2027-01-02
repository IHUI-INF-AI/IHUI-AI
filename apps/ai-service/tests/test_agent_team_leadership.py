# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

"""AT6-P4-01 预研：领导层拓扑规划纯函数单测（不联网）。"""

from __future__ import annotations

from app.scripts.loadtest_agent_team import plan_federated_layout
from app.scripts.verify_agent_team_leadership import (
    _membership_plan,
    plan_leadership_hierarchy,
    seat_agent_id,
)


def test_leadership_plan_covers_every_department_and_group() -> None:
    layout = plan_federated_layout(8, dept_count=2, group_size=2)
    plan = plan_leadership_hierarchy(layout, "t1")

    assert plan["deptCount"] == 2
    assert plan["groupCount"] == 4
    assert plan["leaderCount"] == 1 + 2 + 4
    assert plan["masterId"] == "leadtree-t1-master"
    assert [d["index"] for d in plan["departments"]] == [0, 1]
    assert all(d["leaderId"].startswith("leadtree-t1-dept-lead-") for d in plan["departments"])
    assert all(d["groupIndexes"] for d in plan["departments"])
    assert [g["index"] for g in plan["groups"]] == [0, 1, 2, 3]
    assert all(g["leaderId"].startswith("leadtree-t1-group-lead-") for g in plan["groups"])
    # 每组 2 席：第 0 组覆盖 0..1，第 1 组 2..3...
    assert [g["seatStart"] for g in plan["groups"]] == [0, 2, 4, 6]
    assert all(g["seatCount"] == 2 for g in plan["groups"])


def test_leadership_plan_60k_shape() -> None:
    layout = plan_federated_layout(60_000, dept_count=60, group_size=60)
    plan = plan_leadership_hierarchy(layout, "t60k")
    assert plan["deptCount"] == 60
    assert plan["groupCount"] == 1000
    assert plan["leaderCount"] == 1061
    # 每个部门都有 16/17 个小组，且都有领导
    sizes = sorted(len(d["groupIndexes"]) for d in plan["departments"])
    assert sizes.count(16) == 20 and sizes.count(17) == 40
    assert len({d["leaderId"] for d in plan["departments"]}) == 60
    assert len({g["leaderId"] for g in plan["groups"]}) == 1000


def test_membership_plan_has_leader_at_every_level_and_reporting_paths() -> None:
    layout = plan_federated_layout(8, dept_count=2, group_size=2)
    plan = plan_leadership_hierarchy(layout, "t1")
    team_ids = {"hq": "H"}
    for d in plan["departments"]:
        team_ids[f"dept:{d['index']}"] = f"D{d['index']}"
    for g in plan["groups"]:
        team_ids[f"group:{g['index']}"] = f"G{g['index']}"

    memberships = _membership_plan(plan, team_ids)
    by_team: dict[str, list[tuple[str, str]]] = {}
    for team_id, agent_id, role in memberships:
        by_team.setdefault(team_id, []).append((agent_id, role))

    # 总部：总管 lead + 2 个部门领导 member
    assert ("leadtree-t1-master", "lead") in by_team["H"]
    dept_leads = {d["leaderId"] for d in plan["departments"]}
    assert dept_leads <= {a for a, r in by_team["H"] if r == "member"}

    # 每个部门：本部门领导 lead + 本部门各组领导 member
    for d in plan["departments"]:
        rows = by_team[f"D{d['index']}"]
        assert (d["leaderId"], "lead") in rows
        expected_group_leaders = {plan["groups"][gi]["leaderId"] for gi in d["groupIndexes"]}
        assert expected_group_leaders <= {a for a, r in rows if r == "member"}

    # 每个小组：小组领导 lead + 本组全部席位 member
    for g in plan["groups"]:
        rows = by_team[f"G{g['index']}"]
        assert (g["leaderId"], "lead") in rows
        seats = {
            seat_agent_id("t1", g["seatStart"] + off) for off in range(g["seatCount"])
        }
        assert seats <= {a for a, _ in rows}

    # 逐级汇报必需的“同队交集”：组领导在部门队、部门领导在总部队
    for d in plan["departments"]:
        for gi in d["groupIndexes"]:
            assert plan["groups"][gi]["leaderId"] in {a for a, _ in by_team[f"D{d['index']}"]}
    assert dept_leads <= {a for a, _ in by_team["H"]}


def test_every_team_stays_under_direct_member_limit_500() -> None:
    layout = plan_federated_layout(60_000, dept_count=60, group_size=60)
    plan = plan_leadership_hierarchy(layout, "t60k")
    team_ids = {"hq": "H"}
    for d in plan["departments"]:
        team_ids[f"dept:{d['index']}"] = f"D{d['index']}"
    for g in plan["groups"]:
        team_ids[f"group:{g['index']}"] = f"G{g['index']}"
    counts: dict[str, int] = {}
    for team_id, _agent, _role in _membership_plan(plan, team_ids):
        counts[team_id] = counts.get(team_id, 0) + 1
    # 加上创建者人类 owner 每个团队 1 个 lead
    max_direct = max(counts.values()) + 1
    assert max_direct <= 500
    assert counts["H"] + 1 <= 62
    assert max(v for k, v in counts.items() if k.startswith("D")) + 1 <= 19
    assert max(v for k, v in counts.items() if k.startswith("G")) + 1 <= 62
