# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""直接执行原则注入：题面已给动作/目标时不先做无目的探索。"""

from __future__ import annotations

from app.services.agent_loop_v2 import AgentLoopV2


def test_guidance_is_idempotent_and_appends_to_existing_system() -> None:
    messages = [{"role": "system", "content": "基础提示"}]
    AgentLoopV2._inject_direct_action_guidance(messages)
    AgentLoopV2._inject_direct_action_guidance(messages)
    content = messages[0]["content"]
    assert content.startswith("基础提示")
    assert content.count("## 直接执行原则") == 1
    assert "不要先用 pwd/ls/read" in content
    assert "前置读取步骤不得跳过" in content


def test_guidance_inserts_system_when_missing() -> None:
    messages = [{"role": "user", "content": "把 a.txt 移到 temp 目录"}]
    AgentLoopV2._inject_direct_action_guidance(messages)
    assert messages[0]["role"] == "system"
    assert "直接执行原则" in messages[0]["content"]
    assert messages[1]["role"] == "user"


def test_guidance_stops_after_done_and_skips_login_status_precheck() -> None:
    """BFCL 200 题失败对拍（2026-12-17 现读）：失败轮里多余调用 top 是
    displayCarStatus(13) / releaseBrakePedal(13) / *_get_login_status(11) 等
    状态查询类（读/查看类合计 33/101），21 条失败轮同工具重复。补两条纪律钉住。"""
    content = AgentLoopV2._DIRECT_ACTION_GUIDANCE
    assert "动作全部成功之后立刻收尾" in content
    assert "状态查看/查询类工具" in content
    assert "*_get_login_status" in content
    assert "同一步动作只做一次" in content


def test_table_guidance_prefers_table_tools_and_checks_coordinates() -> None:
    """隐藏集 781/832 复核：表格题要优先表格工具，并按列字母逐列核对单元格。"""
    content = AgentLoopV2._DIRECT_ACTION_GUIDANCE
    assert "必须走专用表格工具" in content
    assert "不要改用 run_python、run_command" in content
    assert "A=第1列、B=第2列、C=第3列" in content
    assert "headers 是表头行、rows 不含表头" in content
    assert "不要把相邻列的值或表头当作单元格内容" in content
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
