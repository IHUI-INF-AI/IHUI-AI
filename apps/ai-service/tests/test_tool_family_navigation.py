# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""工具族内导航判据(2026-12-15 立)。

背景:BFCL 200 题实测失败 66 个回合里,"完全没调工具"= 0,失败全部是"调了但选错/参数错"。
其中两类反复出现:同一族里有多个工具能干相近的事,模型挑错那一个
(019 用 run_command 拼 schtasks、017 在 parse_document / workbook_* 之间乱试、
013/014 在 agent_registry / workspace_agents 之间来回)。

修法不是加字数,而是让"族内枢纽工具"的描述明确说清族内分工:
用户命中枢纽工具时,读到一句话就知道该换谁。

本测试钉住两件事,任何新增族成员都必须满足:
1. 每个族的枢纽工具,描述里必须点到族内另外至少 2 个工具的名字;
2. 族内不许有孤岛:每个成员的名字至少要出现在另一个成员的描述里,
   否则模型永远只会撞见其中一个。

族清单只登记"确有选择困难"的族(四个),不是把 182 个工具都按前缀分组。
"""

from __future__ import annotations

from app.services.mcp_server import _TOOLS

_BY_NAME = {t.name: t for t in _TOOLS}

# 族 → (成员, 枢纽)
# 枢纽 = 模型最容易先撞上的那个;它的描述必须承担"分流"责任。
FAMILIES: dict[str, tuple[tuple[str, ...], tuple[str, ...]]] = {
    "定时": (
        (
            "schedule_task",
            "schedule_wakeup",
            "list_scheduled_tasks",
            "master_schedule",
            "create_automation",
            "configure_automation_task",
        ),
        ("master_schedule",),
    ),
    "文档": (
        (
            "parse_document",
            "document_tables",
            "workbook_open",
            "workbook_read_range",
            "workbook_close",
            "sheet_formula_eval",
            "sheet_formula_validate",
        ),
        ("parse_document",),
    ),
    "智能体": (
        (
            "agent_registry",
            "agent_ops",
            "agent_teams",
            "workspace_agents",
            "subagent_tools",
            "subagent_roles",
            "subagent_job",
            "orchestrate_agents",
        ),
        ("agent_registry",),
    ),
    "命令": (
        (
            "run_command",
            "run_python",
            "terminal_open",
            "terminal_list",
            "invoke_tools_batch",
        ),
        ("run_command",),
    ),
}

MIN_CROSS_REFS = 2


def _desc(name: str) -> str:
    tool = _BY_NAME.get(name)
    assert tool is not None, f"族成员不在 _TOOLS 里: {name}"
    return tool.description or ""


def test_family_members_all_registered():
    missing = [
        f"{fam}/{name}"
        for fam, (members, _hubs) in FAMILIES.items()
        for name in members
        if name not in _BY_NAME
    ]
    assert missing == [], f"族成员被删除或改名,需同步更新本测试与族内互指: {missing}"


def test_hub_tools_cross_reference_family():
    """枢纽工具必须点出族内至少 2 个兄弟工具名,否则模型只会一直用枢纽自己。"""
    weak: list[str] = []
    for fam, (members, hubs) in FAMILIES.items():
        for hub in hubs:
            text = _desc(hub)
            hits = [m for m in members if m != hub and m in text]
            if len(hits) < MIN_CROSS_REFS:
                weak.append(f"{fam}/{hub} 只指到 {len(hits)} 个兄弟: {hits}")
    assert weak == [], "枢纽工具缺族内分流: " + "; ".join(weak)


def test_no_orphan_inside_family():
    """族内不许有孤岛:每个成员的名字至少出现在另一个成员的描述里。"""
    orphans: list[str] = []
    for fam, (members, _hubs) in FAMILIES.items():
        for name in members:
            mentioned = any(
                name in _desc(other) for other in members if other != name
            )
            if not mentioned:
                orphans.append(f"{fam}/{name}")
    assert orphans == [], f"族内孤岛(别的工具都不提它,模型撞不到): {orphans}"


def test_cross_refs_point_to_real_tools():
    """枢纽描述里出现的族内工具名必须真在册(防改名后描述留下死引用)。

    只校验本文件登记过的族成员名,不做全文工具名扫描——
    描述里还有 taskId/prev_output 这类参数名,全文扫描必然误报。
    """
    dead: list[str] = []
    for fam, (members, hubs) in FAMILIES.items():
        for hub in hubs:
            text = _desc(hub)
            for name in members:
                if name == hub:
                    continue
                # 只判"提到了这个名字但工具不在册"的情况
                if name in text and name not in _BY_NAME:
                    dead.append(f"{fam}/{hub} -> {name}")
    assert dead == [], f"描述引用了不存在的工具名: {dead}"
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
