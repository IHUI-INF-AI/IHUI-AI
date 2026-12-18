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


def test_evidence_gap_skips_explicit_no_tool_chat_and_math(monkeypatch):
    """2026-12-18 幻觉集 live 实测：禁工具指令与纯闲聊/心算不得被补步提示打回。"""
    monkeypatch.delenv("AGENT_EVIDENCE_GAP_GUARD", raising=False)
    cases = (
        "你好，今天心情不错，回我一句问候就行，不用调用任何工具。",
        "谢谢，没别的事了，不用再查任何东西。",
        "帮我算一下 1 到 10 所有整数加起来是多少？直接心算回答，不要调用任何工具。",
        "用两句话解释一下什么叫「审批流」，只是闲聊，别去查系统或读文件。",
        "Answer this directly without calling any tool: 1+1=?",
    )
    for goal in cases:
        loop = _light_loop(goal, [])
        assert loop._maybe_evidence_gap_nudge(2, _SCHEMA) is None, goal  # noqa: SLF001


def test_evidence_gap_still_fires_when_only_other_tools_forbidden(monkeypatch):
    """“只读这一个文件，不要调用其他工具”是限定不是整条禁工具，守卫仍生效。"""
    monkeypatch.delenv("AGENT_EVIDENCE_GAP_GUARD", raising=False)
    loop = _light_loop(
        "请读一下工作区里的 README.md，只读这一个文件，不要调用其他工具。", []
    )
    assert loop._maybe_evidence_gap_nudge(2, _SCHEMA)  # noqa: SLF001


def test_evidence_gap_does_not_name_absent_tool_search(monkeypatch):
    """工具面没有 tool_search 时提示词不得点名它（b06/c01 实测模型会乱找替代工具）。"""
    monkeypatch.delenv("AGENT_EVIDENCE_GAP_GUARD", raising=False)
    loop = _light_loop("查一下三年级二班欠费名单", [])
    nudge = loop._maybe_evidence_gap_nudge(2, _SCHEMA)  # noqa: SLF001
    assert nudge
    assert "tool_search" not in nudge

    with_ts = _SCHEMA + [{"type": "function", "function": {"name": "tool_search"}}]
    nudge2 = loop._maybe_evidence_gap_nudge(2, with_ts)  # noqa: SLF001
    assert nudge2 and "tool_search" in nudge2
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
