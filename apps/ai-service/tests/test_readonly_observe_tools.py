# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""只读观察豁免的边界（2026-12-06）。

`computer_` 整族按前缀判高危,但其中 `computer_screenshot_screen` / `computer_active_window`
只读屏幕与窗口标题、不写不改,属于观察动作。二者在 DEFAULT_CORE_TOOLS 里常驻,
"常驻必带 + 一调就审批"是设计矛盾,故增 `_READONLY_OBSERVE_TOOLS` 显式豁免。

本文件钉住**豁免边界**:放开的只有这两枚,`computer_clipboard_get` 仍判高危
(能读到密码管理器明文凭据),其余改状态的 `computer_*` 仍判高危。
"""

from __future__ import annotations


def test_readonly_observe_tools_exempt_from_approval() -> None:
    from app.services.agent_loop_v2 import (
        _READONLY_OBSERVE_TOOLS,
        _matches_high_risk_name,
    )

    assert frozenset(
        {
            "computer_screenshot_screen",
            "computer_active_window",
            "desktop_observe",
            "session_status",
        }
    ) == _READONLY_OBSERVE_TOOLS, "豁免名单只应有桌面观察四枚,扩表必须同批改本测试"
    for name in _READONLY_OBSERVE_TOOLS:
        assert not _matches_high_risk_name(name), f"{name} 应免审批"


def test_clipboard_get_stays_high_risk() -> None:
    """剪贴板读取能拿到密码管理器明文,不得跟着截屏一起放开。"""
    from app.services.agent_loop_v2 import _matches_high_risk_name

    assert _matches_high_risk_name("computer_clipboard_get"), (
        "clipboard_get 必须仍判高危 —— 它能读到密码类凭据"
    )


def test_state_changing_computer_tools_stay_high_risk() -> None:
    from app.services.agent_loop_v2 import _matches_high_risk_name

    for name in (
        "computer_mouse_click",
        "computer_mouse_move",
        "computer_mouse_scroll",
        "computer_keyboard_type",
        "computer_keyboard_press",
        "computer_keyboard_hotkey",
        "computer_clipboard_set",
    ):
        assert _matches_high_risk_name(name), f"{name} 改本地状态,必须仍判高危"


def test_readonly_observe_tools_in_plan_whitelist() -> None:
    from app.services.plan_mode import READONLY_TOOLS

    for name in ("computer_screenshot_screen", "computer_active_window"):
        assert name in READONLY_TOOLS, f"{name} 属只读观察,计划阶段应可用"
    assert "computer_clipboard_get" not in READONLY_TOOLS, (
        "剪贴板读取不得进计划阶段白名单"
    )


def test_exempt_tools_are_registered() -> None:
    """豁免名单里的名字必须在注册表存在,否则豁免的是幽灵名。"""
    from app.services.agent_loop_v2 import _READONLY_OBSERVE_TOOLS
    from app.services.mcp_server import _TOOLS

    registered = {t.name for t in _TOOLS}
    ghosts = sorted(_READONLY_OBSERVE_TOOLS - registered)
    assert ghosts == [], f"豁免名单里有未注册的工具: {ghosts}"
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
