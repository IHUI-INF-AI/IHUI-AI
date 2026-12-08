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
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
