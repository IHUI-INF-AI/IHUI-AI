# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
from app.services import desktop_fast_plan as dfp
from app.services import local_computer as lc
from app.services import mcp_server as ms


def test_local_screenshot_follows_foreground_monitor_and_falls_back_primary():
    monitors = [
        {"left": -1920, "top": 0, "width": 4480, "height": 1440},
        {"left": -1920, "top": 0, "width": 1920, "height": 1080},
        {"left": 0, "top": 0, "width": 2560, "height": 1440},
    ]
    assert lc._select_local_monitor(monitors, None, (-1000, 200, 800, 600)) == (0, "foreground")
    assert lc._select_local_monitor(monitors, None, (400, 200, 800, 600)) == (1, "foreground")
    assert lc._select_local_monitor(monitors, None, None) == (0, "primary")
    assert lc._select_local_monitor(monitors, None, (5000, 5000, 800, 600)) == (0, "primary")
    assert lc._select_local_monitor(monitors, 1, (-1000, 200, 800, 600)) == (1, "explicit")
    assert lc._select_local_monitor(monitors, 9, None) == (None, "explicit")
    assert lc._select_local_monitor(monitors, -1, None) == (None, "explicit")
    assert lc._select_local_monitor(monitors[:1], None, None) == (None, "primary")
    rect = lc._foreground_window_rect()
    assert rect is None or len(rect) == 4


def test_screenshot_and_observe_schema_describe_following_foreground_monitor():
    tools = {tool.name: tool for tool in ms._TOOLS}
    shot = tools["computer_screenshot_screen"].input_schema["properties"]["displayIndex"]
    assert "default" not in shot
    assert "前台窗口" in shot["description"]
    observe = tools["desktop_observe"].input_schema["properties"]["displayIndex"]
    assert "前台窗口" in observe["description"]
    act = tools["desktop_act"].input_schema["properties"]["displayIndex"]
    assert "screenshot_screen" in act["description"]
    assert "前台窗口" in act["description"]
    step = tools["desktop_act"].input_schema["properties"]["steps"]["items"]["properties"]["displayIndex"]
    assert "screenshot_screen" in step["description"]
    assert "前台窗口" in step["description"]


def test_fast_plan_prompt_mentions_foreground_follow_and_optional_display_index():
    assert "screenshot_screen{displayIndex?}" in dfp.FAST_PLAN_SYSTEM_PROMPT
    assert "跟随前台窗口所在屏幕" in dfp.FAST_PLAN_SYSTEM_PROMPT


def test_fast_plan_prompt_mentions_overlay_actions():
    assert "overlay_annotate{kind,x,y" in dfp.FAST_PLAN_SYSTEM_PROMPT
    assert "overlay_clear{}" in dfp.FAST_PLAN_SYSTEM_PROMPT


def test_fast_plan_prompt_mentions_move_window_anchors():
    assert "anchor 可选 left/right/top/bottom/top-left/top-right/bottom-left/bottom-right" in (
        dfp.FAST_PLAN_SYSTEM_PROMPT
    )
