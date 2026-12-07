# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""证据空档守卫的判据与挂点(2026-12-04)。

病例:agnes 对"运行 tests/test_all.py 看哪个模块导入失败"这类任务,两轮下来
一次工具都不调,直接回"我没有可访问的代码目录或文件工具"就 completed
(search-deep-import 实测 2 轮 0 工具)。写意图守卫的前置是"已成功执行过至少
一个动作",零动作档落在它之外,本测试钉住新加的这一层:

1. 任务型目标 + 零成功动作 → 补一轮,且提示里给出工作区根/可用工具;
2. 闲聊与已动手的目标不触发;上限一次、可 env 关闭;
3. 写意图词表覆盖"修正"这类同义动词(orch-config-chain 实测漏判)。
"""

from __future__ import annotations

from app.services.agent_loop_v2 import AgentLoopV2
from app.services.multi_action_guard import is_write_intent_goal

_SCHEMA = [
    {"type": "function", "function": {"name": "read_file"}},
    {"type": "function", "function": {"name": "list_files"}},
]


def _light_loop(goal: str, executed: list[tuple[str, str]]) -> AgentLoopV2:
    loop = AgentLoopV2.__new__(AgentLoopV2)
    loop._evidence_gap_nudges = 0  # noqa: SLF001
    loop.max_iterations = 10
    loop._run_goal = goal  # noqa: SLF001
    loop._executed_tool_signatures = list(executed)  # noqa: SLF001
    return loop


def test_evidence_gap_fires_on_zero_action_task(monkeypatch):
    monkeypatch.delenv("AGENT_EVIDENCE_GAP_GUARD", raising=False)
    loop = _light_loop(
        "运行 tests/test_all.py 会看到有一个应用模块导入失败。请定位它并修复导入。",
        [],
    )
    nudge = loop._maybe_evidence_gap_nudge(2, _SCHEMA)  # noqa: SLF001
    assert nudge
    assert "list_files" in nudge


def test_evidence_gap_skips_chitchat(monkeypatch):
    monkeypatch.delenv("AGENT_EVIDENCE_GAP_GUARD", raising=False)
    loop = _light_loop("你好，介绍一下你自己", [])
    assert loop._maybe_evidence_gap_nudge(2, _SCHEMA) is None  # noqa: SLF001


def test_evidence_gap_skips_when_action_already_done(monkeypatch):
    monkeypatch.delenv("AGENT_EVIDENCE_GAP_GUARD", raising=False)
    loop = _light_loop("修复 calc.py 的导入", [("read_file", "{}")])
    assert loop._maybe_evidence_gap_nudge(2, _SCHEMA) is None  # noqa: SLF001


def test_evidence_gap_bounded_and_switchable(monkeypatch):
    monkeypatch.delenv("AGENT_EVIDENCE_GAP_GUARD", raising=False)
    used = _light_loop("修复 calc.py 的导入", [])
    used._evidence_gap_nudges = 1  # noqa: SLF001
    assert used._maybe_evidence_gap_nudge(2, _SCHEMA) is None  # noqa: SLF001

    monkeypatch.setenv("AGENT_EVIDENCE_GAP_GUARD", "off")
    gated = _light_loop("修复 calc.py 的导入", [])
    assert gated._maybe_evidence_gap_nudge(2, _SCHEMA) is None  # noqa: SLF001


def test_write_intent_goal_covers_corrective_wording():
    assert is_write_intent_goal(
        "load_settings 读不到配置文件里的重试次数：请对照 config.json 与 "
        "settings.py 修正读取逻辑，让 service、retries、timeout 三个字段都正确返回。"
    )


# ── 业务动作维度（2026-12-07 补） ──
# 病例：执行层 60 条实测 task-edu-reminders-arrears / task-edu-bills-summary
# 等 iters=1 status=failed(missing=[...]) —— 模型第一轮直接文字收尾，旧
# task_like 只认"文件/代码/项目"这类开发词，业务动作一条都不匹配，守卫沉默。
_BIZ_SCHEMA = [
    {"type": "function", "function": {"name": "edu_list_fee_reminders"}},
    {"type": "function", "function": {"name": "edu_list_arrears"}},
]


def test_action_intent_covers_business_verbs():
    from app.services.tool_search import has_action_intent

    assert has_action_intent("查一下三年级二班的欠费名单")
    assert has_action_intent("算这个月的工资")
    assert has_action_intent("给家长发催缴通知")
    assert not has_action_intent("你好，介绍一下你自己")
    assert not has_action_intent("什么是函数式编程")


def test_evidence_gap_fires_on_business_goal(monkeypatch):
    monkeypatch.delenv("AGENT_EVIDENCE_GAP_GUARD", raising=False)
    loop = _light_loop("查一下三年级二班的欠费名单，然后给家长发催缴", [])
    nudge = loop._maybe_evidence_gap_nudge(2, _BIZ_SCHEMA)  # noqa: SLF001
    assert nudge, "业务动作目标零工具收尾必须补步"
    # 业务版提示不得再指 list_files：工具面里没有文件工具时，那句提示会把
    # 模型带到错误方向（实测会去调 read_file，拿不到任何业务数据）。
    assert "list_files" not in nudge
    assert "tool_search" in nudge


# 多工具族回归（2026-12-08 补）：执行层基线 60 条里 9 条多工具请求第一轮
# 零工具直接文字收尾（task-hr-leave-insurance / task-publish-memory 等）。
# 用真实 goal 原文钉住判据，防止以后收窄成"只在单动作任务上生效"。
def test_evidence_gap_fires_on_multitool_memory_goal(monkeypatch):
    monkeypatch.delenv("AGENT_EVIDENCE_GAP_GUARD", raising=False)
    loop = _light_loop("翻我以前关于发布的会话，再查我的发布任务。", [])
    nudge = loop._maybe_evidence_gap_nudge(2, _BIZ_SCHEMA)  # noqa: SLF001
    assert nudge, "多工具请求零工具收尾必须补步"
    assert "list_files" not in nudge


def test_evidence_gap_fires_on_multitool_calc_goal(monkeypatch):
    monkeypatch.delenv("AGENT_EVIDENCE_GAP_GUARD", raising=False)
    loop = _light_loop(
        "按月薪 12000、长春、有一个 3 岁孩子，先算专项附加扣除，再算社保和公积金合计。",
        [],
    )
    nudge = loop._maybe_evidence_gap_nudge(2, _BIZ_SCHEMA)  # noqa: SLF001
    assert nudge, "双计算步骤请求零工具收尾必须补步"
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
