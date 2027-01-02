# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
"""实时语音看前台窗口 + 桌面指令快判执行(2026-12-25 第十九批)的单元与协议测试。

不触网、不调真模型、不真操作电脑:桌面端点与安全门走既有链路,这里只钉
「什么时候读屏、读到的摘要怎么落地、桌面指令怎么进快判、失败怎么用人话收尾」。
"""

from __future__ import annotations

import asyncio
import base64
import io
import json
import time
from fractions import Fraction

import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient

from app.routers import voice_stream
from app.services import voice_desktop_actions

_USER = "11111111-1111-4111-8111-111111111111"
_USER2 = "33333333-3333-4333-8333-333333333333"


async def _online_desktop_probe(_user_id: str) -> tuple[bool, str]:
    return True, ""


def test_takeover_drain_timeout_env_is_bounded(monkeypatch) -> None:
    env = "VOICE_TAKEOVER_DRAIN_TIMEOUT_S"
    monkeypatch.delenv(env, raising=False)
    assert voice_desktop_actions._takeover_drain_timeout_s() == 12.0
    monkeypatch.setattr(voice_desktop_actions, "_TAKEOVER_DRAIN_TIMEOUT_S", 7.5)
    assert voice_desktop_actions._takeover_drain_timeout_s() == 7.5
    monkeypatch.setenv(env, "20")
    assert voice_desktop_actions._takeover_drain_timeout_s() == 20.0
    monkeypatch.setenv(env, "0.1")
    assert voice_desktop_actions._takeover_drain_timeout_s() == 1.0
    monkeypatch.setenv(env, "999")
    assert voice_desktop_actions._takeover_drain_timeout_s() == 300.0
    for bad in ("", "abc", "nan", "inf"):
        monkeypatch.setenv(env, bad)
        assert voice_desktop_actions._takeover_drain_timeout_s() == 7.5, bad


def test_background_plan_step_uses_user_fast_tier_model(monkeypatch) -> None:
    from types import SimpleNamespace

    import app.services.desktop_fast_plan as desktop_fast_plan
    import app.services.master_persona_prefs as master_persona_prefs

    seen: dict[str, str | None] = {}

    async def _persona(_user_id: str):
        return SimpleNamespace(
            tier_models=lambda: {"auto": None, "fast": "qoder/fast-user", "strong": None}
        )

    async def _plan(goal, observation="", *, history=None, model=None, stream_fn=None):
        seen["model"] = model
        return {"wait": True, "reason": "继续观察"}

    monkeypatch.setattr(master_persona_prefs, "get_master_persona", _persona)
    monkeypatch.setattr(desktop_fast_plan, "plan_background_step", _plan)
    result = asyncio.run(
        voice_desktop_actions._background_plan_step("目标", "画面", [], user_id=_USER)
    )
    assert result == {"wait": True, "reason": "继续观察"}
    assert seen["model"] == "qoder/fast-user"


def test_looks_like_desktop_command_positive_cases() -> None:
    for text in (
        "帮我打开记事本并输入你好",
        "把记事本最小化",
        "点击确定",
        "能帮我打开记事本吗",
        "打开记事本",
        "打开此电脑",
        "启动画图",
        "在输入框里输入 hello",
        "请把窗口最大化",
        "切到浏览器",
        "切到记事本窗口",
        "切回浏览器",
        "输入你好",
        "帮我输入 hello world",
        "type hello",
        "显示桌面",
        "双击那个文件",
        "双击它",
        "右键点击桌面空白处",
        "把那个文件拖到回收站",
        "删除桌面上的旧文件",
        "把文件重命名",
        "全选当前页面文字",
        "刷新一下页面",
        "另存为PDF",
        "按回车",
        "按一下空格",
        "按 Ctrl+C",
        "按F5",
        "按一下键盘上的回车键",
        "往下滚一下",
        "滚到页面底部",
        "翻到下一页",
        "往上翻一页",
        "把窗口置顶",
        "取消置顶",
        "把窗口移到第二块屏",
        "截个图",
        "把鼠标移到右上角",
        "把鼠标放到屏幕中间",
        "把鼠标移到屏幕中间然后点击",
        "鼠标往右上角移50像素",
        "鼠标往屏幕右上角移50像素",
        "鼠标往右上角移一点",
        "鼠标往屏幕右边挪一点",
        "把鼠标回到屏幕中间",
        "移到屏幕中间",
        "移动到屏幕中间",
        "移动至屏幕中间",
        "挪到屏幕中间",
        "请移到屏幕中间",
        "回到屏幕中间",
        "移动到主屏中间",
        "移到屏幕中间然后点击",
        "把鼠标放在屏幕中间",
        "向下滚动 3 格",
        "帮我往下滚一屏",
        "向上滚两下",
        "滚轮往下滚",
        "向左滚动3行",
        "把鼠标滚轮往上滚五格",
        "鼠标向右拖100像素",
        "按住右键把鼠标向右拖 50 像素",
        "向右拖动50像素",
        "鼠标往左上角拖50像素",
        "从屏幕左上角拖到右下角",
        "把鼠标从屏幕中间拖到右上角",
        "用右键从屏幕左边拖到屏幕右边",
        "在副屏从左上角拖到右下角",
        "从屏幕左上角拖到右下角然后点击",
        "中键点击屏幕中间",
        "用中键点击屏幕中间",
        "鼠标中键点击屏幕中间",
        "中键双击屏幕中间",
        "点击屏幕中间两次",
        "连续点击屏幕中间两次",
        "屏幕中间单击两下",
        "屏幕中间三击",
        "右键三击屏幕中间",
        "用左键点击屏幕中间一次",
        "屏幕中间点左键两下",
        "右击屏幕中间两次",
        "点击屏幕中间鼠标左键两次",
        "屏幕中间鼠标中键点两下",
        "往下滚一点",
        "滚下去",
        "点击屏幕中间",
        "双击屏幕中间",
        "右键点击屏幕中间",
        "在屏幕中间点一下",
        "屏幕中间双击",
        "在屏幕左上角右键",
        "帮我在屏幕中间点击一下",
        "能帮我点击屏幕中间吗",
        "在副屏右边双击",
        "鼠标悬停在右上角",
        "剪贴板里有什么",
        "看看剪贴板里有什么",
        "把你好复制到剪贴板",
        "大点声",
        "小方，把音量调小",
        "下一首",
        "静音",
        "播放/暂停",
        "锁屏",
        "打开任务管理器",
        "打开设置",
        "剪贴板历史",
        "清除标注",
        "把屏幕上的报错圈一下",
        "清除屏幕标注",
        "小方，帮我点一下蓝色的立即同步按钮",
        "小方打开记事本",
        "嗯，打开记事本",
        "那个，把窗口最大化",
        "能帮我点保存吗",
        "小方能不能帮我点保存",
        "撤销一下",
        "重做",
        "剪切这段文字",
        "退出全屏",
        "把窗口居中",
        "把窗口靠左",
        "把窗口靠右",
        "把窗口放在屏幕中间",
        "回到桌面",
        "截一下当前屏幕",
        "截全屏",
        "截取屏幕",
        "你能打开记事本吗",
        "你可以打开记事本吗",
        "把窗口还原",
        "重新加载一下页面",
        "小方能打开记事本吗",
        "好的，打开记事本",
        "复制",
        "帮我复制一下",
        "粘贴",
        "保存",
        "重做",
        "全选",
        "剪切",
        "刷新",
        "强制刷新",
        "全屏",
        "放大",
        "缩小",
        "默认大小",
        "后退",
        "前进",
        "新标签页",
        "下一个标签页",
        "切换到第 3 个标签页",
        "最后一个标签页",
        "切换窗口",
        "任务视图",
        "左半屏",
        "回车",
        "按一下空格",
        "按Ctrl加C",
        "快捷键 Shift+Ctrl+S",
        "按Ctrl加号",
        "按Esc",
        "按 F12",
        "回到顶部",
        "上一页",
        "粘贴纯文本",
        "最大化",
        "最大化窗口",
        "把窗口最大化",
        "最小化",
        "把窗口最小化",
        "还原窗口",
        "退出最大化",
        "把窗口置顶",
        "窗口置顶",
        "取消置顶",
        "别把窗口置顶了",
        "显示桌面",
        "窗口居中",
        "把窗口靠左",
        "把窗口贴到屏幕顶部",
        "把窗口放到屏幕左上角",
        "把窗口移到主屏",
        "把窗口移到下一块屏幕",
        "把窗口移到左边屏幕",
        "把窗口移到第3块屏",
        "把窗口向右移100像素",
        "把窗口变宽100像素",
        "把窗口高度增加50像素",
        "把窗口宽度调到1000像素",
        "关闭当前窗口",
    ):
        assert voice_desktop_actions.looks_like_desktop_command(text), text


def test_looks_like_desktop_command_negative_cases() -> None:
    for text in (
        "怎么打开记事本",
        "今天天气怎么样",
        "你好",
        "给我讲个笑话",
        "为什么桌面图标不见了",
        "打开记事本的步骤是什么",
        "这是什么意思？",
        "按回车键是什么意思",
        "下一页是什么意思",
        "剪贴板是什么意思",
        "标注是什么意思",
        "小方是谁",
        "小方块是什么",
        "那个文件是什么意思",
        "你能讲个笑话吗",
        "可以帮我写首诗吗",
        "",
        "啊" * (voice_desktop_actions.MAX_GOAL_CHARS + 1),
    ):
        assert not voice_desktop_actions.looks_like_desktop_command(text), text


def test_extract_click_target_supports_double_and_right_click() -> None:
    extract = voice_desktop_actions._extract_click_target
    assert extract("双击那个文件") == "那个文件"
    assert extract("右键点击桌面空白处") == "桌面空白处"
    assert extract("右键单击立即同步") == "立即同步"
    assert extract("点击保存。") == "保存"
    assert extract("点击蓝色的立即同步按钮吗") == "蓝色的立即同步按钮"
    assert voice_desktop_actions._groundable_click_target_of("右键点击桌面空白处") == "桌面空白处"
    assert (
        voice_desktop_actions._groundable_click_target_of("小方，帮我点一下蓝色的立即同步按钮。")
        == "蓝色的立即同步按钮"
    )
    assert (
        voice_desktop_actions._groundable_click_target_of("能帮我点蓝色的立即同步按钮吗")
        == "蓝色的立即同步按钮"
    )
    assert extract(voice_desktop_actions._strip_polite_prefixes("能帮我点保存吗")) == "保存"


def test_needs_screen_context_positive_and_negative() -> None:
    assert voice_desktop_actions.needs_screen_context("把记事本最小化")
    assert voice_desktop_actions.needs_screen_context("我屏幕上现在是什么窗口")
    assert voice_desktop_actions.needs_screen_context("这个按钮是干什么的")
    assert not voice_desktop_actions.needs_screen_context("你好")
    assert not voice_desktop_actions.needs_screen_context("帮我写一篇关于春天的作文")


def test_contextual_screen_questions_match_without_saying_screen() -> None:
    for text in (
        "帮我看下这是啥",
        "你看看这上面写的啥",
        "帮我看看这是什么东西",
        "你瞅瞅这是啥意思",
        "这里写的什么",
        "这儿显示的啥",
        "帮我看看这是怎么了",
        "你瞅瞅屏幕上出什么问题了",
    ):
        assert voice_desktop_actions._needs_visual_screen_context(text), text
        assert voice_desktop_actions.needs_screen_context(text), text
        assert not voice_desktop_actions.looks_like_desktop_command(text), text
    for text in (
        "帮我看看这个句子什么意思",
        "帮我看看这段代码写的什么",
        "帮我看看这个方案怎么样",
        "帮我看看这个方案怎么了",
        "帮我看看这个单词怎么读",
    ):
        assert not voice_desktop_actions._needs_visual_screen_context(text), text
        assert not voice_desktop_actions.needs_screen_context(text), text


def test_summarize_active_window_lists_controls_and_caps_at_twelve() -> None:
    window = {
        "title": "无标题 - 记事本",
        "appName": "记事本",
        "controls": [
            {"index": 1, "name": "确定", "type": "按钮"},
            {"index": 1, "name": "确定", "type": "按钮"},
            {"index": 2, "name": "取消", "type": "按钮"},
            *[{"index": i, "name": f"按钮{i}", "type": "按钮"} for i in range(3, 20)],
        ],
    }
    summary = voice_desktop_actions.summarize_active_window(window)
    assert "前台窗口：「无标题 - 记事本」（应用：记事本）" in summary
    assert "可见控件（序号对应 click_index）" in summary
    assert "1:按钮「确定」" in summary
    assert summary.count("按钮「确定」") == 1
    assert summary.count("；") + 1 == voice_desktop_actions.MAX_VISIBLE_CONTROLS


def test_summarize_active_window_unwraps_desktop_bridge_nested_window() -> None:
    window = {
        "window": {"title": "无标题 - 记事本", "appName": "记事本"},
        "controls": [{"index": 1, "name": "文件", "type": "菜单"}],
        "controlsCount": 1,
    }
    summary = voice_desktop_actions.summarize_active_window(window)
    assert "前台窗口：「无标题 - 记事本」（应用：记事本）" in summary
    assert "1:菜单「文件」" in summary

    shielded = {
        "window": {"title": "银行密码 - 记事本", "appName": "Chrome"},
        "controlsError": "隐私保护开启：密码输入框已拦截操作",
    }
    assert (
        voice_desktop_actions.summarize_active_window(shielded)
        == "当前窗口受隐私保护，不能读取窗口内容和控件。"
    )


def test_summarize_active_window_privacy_shield_hides_title_and_controls() -> None:
    window = {
        "title": "银行密码 - 记事本",
        "appName": "Chrome",
        "controlsError": "隐私保护开启：密码输入框已拦截操作",
        "controls": [{"index": 1, "name": "显示密码", "type": "按钮"}],
    }
    summary = voice_desktop_actions.summarize_active_window(window)
    assert summary == "当前窗口受隐私保护，不能读取窗口内容和控件。"
    assert "银行密码" not in summary and "Chrome" not in summary and "显示密码" not in summary


def test_summarize_active_window_non_privacy_error_keeps_title() -> None:
    summary = voice_desktop_actions.summarize_active_window(
        {"title": "记事本", "appName": "记事本", "controlsError": "桌面端响应超时"}
    )
    assert "前台窗口：「记事本」（应用：记事本）" in summary
    assert "暂时读不到" in summary and "桌面端响应超时" in summary


def test_speak_desktop_success_is_conversational_and_never_reads_typed_text() -> None:
    result = {
        "ok": True,
        "steps": [
            {"index": 1, "action": "launch_app", "ok": True, "result": {"launched": "记事本"}},
            {"index": 2, "action": "keyboard_type", "ok": True, "result": {"data": {"typed": "我的银行卡密码是123456"}}},
            {"index": 3, "action": "click_label", "ok": True, "result": {"success": True, "data": {"clicked": "保存"}}},
        ],
    }
    speech = voice_desktop_actions.speak_desktop_result(result)
    assert speech == "好了，打开了「记事本」，输入了文字，点了「保存」。"
    assert "123456" not in speech and "银行卡" not in speech


def test_speak_desktop_click_matches_double_click_and_right_click_goal() -> None:
    click_result = {
        "ok": True,
        "steps": [
            {"index": 1, "action": "click_label", "ok": True, "result": {"data": {"clicked": "季度报告.xlsx"}}},
        ],
    }
    assert (
        voice_desktop_actions.speak_desktop_result(click_result, goal="双击那个文件")
        == "好了，双击了「季度报告.xlsx」。"
    )
    assert (
        voice_desktop_actions.speak_desktop_result(click_result, goal="右键点击桌面空白处")
        == "好了，右键点了「季度报告.xlsx」。"
    )
    assert (
        voice_desktop_actions.speak_desktop_result(click_result, goal="点提交订单")
        == "好了，点了「季度报告.xlsx」。"
    )
    mouse_result = {
        "ok": True,
        "steps": [{"index": 1, "action": "mouse_click", "ok": True, "result": {}}],
    }
    assert (
        voice_desktop_actions.speak_desktop_result(mouse_result, goal="双击它")
        == "好了，双击了鼠标。"
    )
    assert (
        voice_desktop_actions.speak_desktop_result(mouse_result, goal="右击一下")
        == "好了，右键点了一下鼠标。"
    )


def test_speak_desktop_result_goal_aligns_only_first_click_in_multi_step_plan() -> None:
    result = {
        "ok": True,
        "steps": [
            {"index": 1, "action": "click_label", "ok": True, "result": {"clicked": "季度报告.xlsx"}},
            {"index": 2, "action": "click_label", "ok": True, "result": {"clicked": "确定"}},
        ],
    }
    speech = voice_desktop_actions.speak_desktop_result(
        result, goal="双击那个文件，然后点确定"
    )
    assert speech == "好了，双击了「季度报告.xlsx」，点了「确定」。"


def test_speak_desktop_success_caps_long_plan() -> None:
    result = {
        "ok": True,
        "steps": [
            {"index": 1, "action": "launch_app", "ok": True, "result": {"launched": "记事本"}},
            {"index": 2, "action": "keyboard_type", "ok": True, "result": {}},
            {"index": 3, "action": "keyboard_hotkey", "ok": True, "result": {}},
            {"index": 4, "action": "screenshot_screen", "ok": True, "result": {}},
            {"index": 5, "action": "mouse_click", "ok": True, "result": {}},
        ],
    }
    speech = voice_desktop_actions.speak_desktop_result(result)
    assert speech == "好了，打开了「记事本」，输入了文字，按了快捷键，等共 5 步。"


def test_desktop_failure_reply_maps_error_codes_to_plain_chinese() -> None:
    assert "确认" in voice_desktop_actions.desktop_failure_reply({"errorCode": "AWAITING_USER"})
    takeover = voice_desktop_actions.desktop_failure_reply({"errorCode": "USER_TAKEOVER"})
    assert "接管" in takeover and "继续" in takeover
    assert "只教" in voice_desktop_actions.desktop_failure_reply({"errorCode": "GUIDE_ONLY"})
    assert "演练" in voice_desktop_actions.desktop_failure_reply({"errorCode": "DRY_RUN"})
    assert "隐私" in voice_desktop_actions.desktop_failure_reply({"errorCode": "PRIVACY_SHIELDED"})
    plan_failed = voice_desktop_actions.desktop_failure_reply({"errorCode": "PLAN_FAILED"})
    assert "没动你的电脑" in plan_failed
    unknown = voice_desktop_actions.desktop_failure_reply({"errorCode": "SOMETHING_NEW"})
    assert unknown == "这一步没做成，我先停手了。"
    assert "SOMETHING_NEW" not in unknown


def test_run_desktop_goal_binds_principal_and_passes_observation(monkeypatch) -> None:
    from app.services import agent_security_prefs, mcp_server

    captured: dict = {}

    async def fake_desktop_act(arguments: dict) -> dict:
        captured["arguments"] = dict(arguments)
        captured["principal"] = agent_security_prefs.current_security_principal()
        return {
            "ok": True,
            "steps": [
                {"index": 1, "action": "launch_app", "ok": True, "result": {"launched": "记事本"}},
            ],
        }

    monkeypatch.setattr(mcp_server, "_tool_desktop_act", fake_desktop_act)
    reply = asyncio.run(
        voice_desktop_actions.run_desktop_goal(
            "打开控制面板", user_id=_USER2, observation="前台窗口：「桌面」"
        )
    )
    assert reply == "好了，打开了「记事本」。"
    assert captured["arguments"] == {
        "goal": "打开控制面板",
        "observation": "前台窗口：「桌面」",
    }
    assert captured["principal"] == _USER2


def test_run_desktop_goal_returns_none_when_not_desktop_goal(monkeypatch) -> None:
    from app.services import mcp_server

    async def fake_desktop_act(_arguments: dict) -> dict:
        return {"ok": False, "errorCode": "NOT_DESKTOP_GOAL", "error": "not a desktop goal"}

    async def boom_probe(_user_id: str) -> tuple[bool, str]:
        raise AssertionError("普通闲聊不应触发桌面端在线探测")

    monkeypatch.setattr(mcp_server, "_tool_desktop_act", fake_desktop_act)
    monkeypatch.setattr(voice_desktop_actions, "_probe_desktop_connection", boom_probe)
    assert asyncio.run(voice_desktop_actions.run_desktop_goal("讲个笑话", user_id="u1")) is None


def test_run_desktop_goal_failure_is_conversational(monkeypatch) -> None:
    from app.services import mcp_server

    async def fake_desktop_act(_arguments: dict) -> dict:
        return {"ok": False, "errorCode": "USER_TAKEOVER", "error": "user took over"}

    monkeypatch.setattr(mcp_server, "_tool_desktop_act", fake_desktop_act)
    monkeypatch.setattr(
        voice_desktop_actions, "_probe_desktop_connection", _online_desktop_probe
    )
    reply = asyncio.run(voice_desktop_actions.run_desktop_goal("打开控制面板", user_id="u1"))
    assert reply == voice_desktop_actions._FAILURE_REPLIES["USER_TAKEOVER"]
    assert "USER_TAKEOVER" not in (reply or "")


def test_run_desktop_goal_propagates_cancelled_error(monkeypatch) -> None:
    from app.services import mcp_server

    async def fake_desktop_act(_arguments: dict) -> dict:
        raise asyncio.CancelledError()

    monkeypatch.setattr(mcp_server, "_tool_desktop_act", fake_desktop_act)
    monkeypatch.setattr(
        voice_desktop_actions, "_probe_desktop_connection", _online_desktop_probe
    )
    with pytest.raises(asyncio.CancelledError):
        asyncio.run(voice_desktop_actions.run_desktop_goal("打开控制面板", user_id="u1"))


def test_run_desktop_goal_offline_probe_skips_planner(monkeypatch) -> None:
    from app.services import mcp_server

    async def offline_probe(_user_id: str) -> tuple[bool, str]:
        return False, ""

    async def boom_desktop_act(_arguments: dict) -> dict:
        raise AssertionError("离线探活已判定不应再调用快判规划模型")

    monkeypatch.setattr(voice_desktop_actions, "_probe_desktop_connection", offline_probe)
    monkeypatch.setattr(mcp_server, "_tool_desktop_act", boom_desktop_act)
    reply = asyncio.run(voice_desktop_actions.run_desktop_goal("打开控制面板", user_id="u1"))
    assert reply == voice_desktop_actions._FAILURE_REPLIES["TARGET_NOT_CONNECTED"]


def test_run_desktop_goal_online_probe_supplies_missing_observation(monkeypatch) -> None:
    from app.services import mcp_server

    captured: dict = {}

    async def online_probe(_user_id: str) -> tuple[bool, str]:
        return True, "前台窗口：「桌面」（应用：资源管理器）"

    async def fake_desktop_act(arguments: dict) -> dict:
        captured.update(arguments)
        return {
            "ok": True,
            "steps": [{"index": 1, "action": "launch_app", "ok": True, "result": {"launched": "记事本"}}],
        }

    monkeypatch.setattr(voice_desktop_actions, "_probe_desktop_connection", online_probe)
    monkeypatch.setattr(mcp_server, "_tool_desktop_act", fake_desktop_act)
    reply = asyncio.run(voice_desktop_actions.run_desktop_goal("打开控制面板", user_id=_USER2))
    assert reply == "好了，打开了「记事本」。"
    assert captured["observation"] == "前台窗口：「桌面」（应用：资源管理器）"


def test_run_desktop_goal_unknown_probe_continues_to_planner(monkeypatch) -> None:
    from app.services import mcp_server

    calls: list[dict] = []

    async def unknown_probe(_user_id: str) -> tuple[None, str]:
        return None, ""

    async def fake_desktop_act(arguments: dict) -> dict:
        calls.append(dict(arguments))
        return {
            "ok": True,
            "steps": [{"index": 1, "action": "launch_app", "ok": True, "result": {"launched": "记事本"}}],
        }

    monkeypatch.setattr(voice_desktop_actions, "_probe_desktop_connection", unknown_probe)
    monkeypatch.setattr(mcp_server, "_tool_desktop_act", fake_desktop_act)
    reply = asyncio.run(voice_desktop_actions.run_desktop_goal("打开控制面板", user_id=_USER))
    assert reply == "好了，打开了「记事本」。"
    assert calls == [{"goal": "打开控制面板"}]


def test_mouse_position_anchor_parses_common_phrases() -> None:
    parse = voice_desktop_actions._mouse_position_anchor
    assert parse("把鼠标移到屏幕中间") == "中间"
    assert parse("帮我把光标挪到主屏左上角") == "左上"
    assert parse("鼠标放到屏幕右下角") == "右下"
    assert parse("把指针移到屏幕右边中间") == "右中"
    assert parse("光标移到屏幕顶部中间") == "上中"
    assert parse("鼠标移到屏幕左边") == "左边"
    assert parse("鼠标移到中间") == "中间"
    assert parse("把窗口移到屏幕中间") is None
    assert parse("把鼠标移到窗口中间") is None
    assert parse("鼠标怎么移到屏幕中间") is None
    assert parse("别把鼠标移到屏幕中间") is None
    assert parse("把鼠标移到按钮上") is None
    assert parse("把鼠标往右下角移") == "右下"
    assert parse("鼠标向屏幕中间挪") == "中间"
    assert parse("鼠标向右移50像素") is None
    assert parse("把鼠标移到屏幕中间然后点击") == "中间"
    assert parse("把鼠标移到屏幕中间双击") == "中间"
    assert parse("把鼠标移到屏幕中间右键") == "中间"
    assert parse("把鼠标移到屏幕中间左键单击一下") == "中间"
    assert parse("把鼠标移到屏幕中间点击确定") is None
    assert parse("把鼠标移到屏幕中间滚动") is None
    assert parse("把鼠标回到屏幕中间") == "中间"
    assert parse("鼠标回中") == "中间"
    assert parse("鼠标居中") == "中间"
    assert parse("鼠标往右上角移50像素") is None
    assert parse("鼠标往屏幕右边挪一点") is None


def test_mouse_position_click_after_anchor_parses_common_phrases() -> None:
    def parse(text: str) -> tuple[str | None, tuple[str, int] | None]:
        anchor = voice_desktop_actions._mouse_position_anchor(text)
        click = voice_desktop_actions._mouse_position_click_after_anchor(text, anchor)
        return anchor, click

    assert parse("把鼠标移到屏幕中间然后点击") == ("中间", ("left", 1))
    assert parse("鼠标移到屏幕左上角点一下") == ("左上", ("left", 1))
    assert parse("把鼠标移到屏幕中间双击") == ("中间", ("left", 2))
    assert parse("把鼠标移到屏幕中间双击一下") == ("中间", ("left", 2))
    assert parse("把鼠标移到屏幕中间右键") == ("中间", ("right", 1))
    assert parse("把鼠标移到屏幕中间右键点击") == ("中间", ("right", 1))
    assert parse("把鼠标移到屏幕中间右击") == ("中间", ("right", 1))
    assert parse("把鼠标移到屏幕中间点一下右键") == ("中间", ("right", 1))
    assert parse("把鼠标移到屏幕中间左键单击一下") == ("中间", ("left", 1))
    assert parse("把鼠标移到屏幕中间右键双击") == ("中间", ("right", 2))
    assert parse("把鼠标移到屏幕中间") == ("中间", None)
    assert parse("把鼠标移到屏幕中间点击确定") == (None, None)
    assert parse("把鼠标移到屏幕中间滚动") == (None, None)


def test_mouse_position_goal_skips_visual_screen_capture(monkeypatch) -> None:
    async def boom_visual(*_args, **_kwargs) -> str:
        raise AssertionError("相对位置鼠标移动不需要截图视觉识别")

    async def boom_window(*_args, **_kwargs) -> str:
        raise AssertionError("确定性鼠标移动不需要先读 UIA 前台窗口摘要")

    monkeypatch.setattr(voice_desktop_actions, "read_screen_visual_context", boom_visual)
    monkeypatch.setattr(voice_desktop_actions, "read_screen_action_visual_context", boom_visual)
    monkeypatch.setattr(voice_desktop_actions, "read_screen_context", boom_window)
    assert voice_desktop_actions._needs_visual_action_observation("把鼠标移到屏幕中间") is False
    assert voice_desktop_actions.needs_screen_context("把鼠标移到屏幕中间") is False
    context = asyncio.run(
        voice_desktop_actions.resolve_screen_context("把鼠标移到屏幕中间", _USER)
    )
    assert context == ""
    assert voice_desktop_actions._needs_visual_action_observation("鼠标向右移动50像素") is False
    assert voice_desktop_actions._needs_visual_action_observation("把鼠标移到屏幕中间然后点击") is False
    assert voice_desktop_actions._needs_visual_action_observation("鼠标往右上角移50像素") is False
    assert voice_desktop_actions.needs_screen_context("鼠标向右移动50像素") is False
    relative_context = asyncio.run(
        voice_desktop_actions.resolve_screen_context("鼠标向右移动50像素", _USER)
    )
    assert relative_context == ""


def test_mouse_relative_move_parses_directions_and_amounts() -> None:
    parse = voice_desktop_actions._mouse_relative_move
    assert parse("鼠标向右移动50像素") == (50, 0, "右", True)
    assert parse("把鼠标往右移一点") == (80, 0, "右", False)
    assert parse("帮我把光标向左移30像素") == (-30, 0, "左", True)
    assert parse("把指针往上挪二十像素") == (0, -20, "上", True)
    assert parse("鼠标向下移动一下") == (0, 80, "下", False)
    assert parse("鼠标往左上移50像素") == (-50, -50, "左上", True)
    assert parse("鼠标向右下移动30") == (30, 30, "右下", True)
    assert parse("鼠标右移100像素") == (100, 0, "右", True)
    assert parse("把鼠标往右边移50像素") == (50, 0, "右", True)
    assert parse("鼠标向右移动五十个像素") == (50, 0, "右", True)
    assert parse("鼠标向下移动50px") == (0, 50, "下", True)
    assert parse("鼠标往右上角移50像素") == (50, -50, "右上", True)
    assert parse("鼠标往屏幕右上角移50像素") == (50, -50, "右上", True)
    assert parse("鼠标往右上角移一点") == (80, -80, "右上", False)
    assert parse("鼠标往屏幕右边挪一点") == (80, 0, "右", False)
    for text in (
        "把鼠标移到右边",
        "把鼠标移到屏幕中间",
        "鼠标移到按钮上",
        "鼠标怎么向右移",
        "别把鼠标向右移",
        "鼠标向右移动50像素然后点击",
        "鼠标向右移动50000像素",
        "鼠标向右移动0像素",
        "把窗口向右移50像素",
        "鼠标往右下角移",
        "鼠标左右移动",
        "鼠标马上移动",
        "鼠标往右看",
        "鼠标向右移动到屏幕右边",
    ):
        assert parse(text) is None, text


def test_run_desktop_goal_mouse_relative_uses_relative_mouse_move(monkeypatch) -> None:
    from app.services import agent_security_prefs, mcp_server

    calls: list[tuple] = []

    async def boom_observe(_arguments: dict) -> dict:
        raise AssertionError("相对位移鼠标移动不需要读取屏幕布局")

    async def fake_desktop_act(arguments: dict) -> dict:
        calls.append(
            ("act", dict(arguments), agent_security_prefs.current_security_principal())
        )
        return {"ok": True}

    async def boom_planner(_arguments: dict) -> dict:
        raise AssertionError("相对位移鼠标移动不应交给快判模型")

    async def boom_probe(_user_id: str) -> tuple[bool, str]:
        raise AssertionError("相对位移鼠标移动不应走桌面探活")

    monkeypatch.setattr(mcp_server, "_tool_desktop_observe", boom_observe)
    monkeypatch.setattr(mcp_server, "_tool_desktop_act", fake_desktop_act)
    monkeypatch.setattr(mcp_server, "_tool_desktop_run_goal", boom_planner)
    monkeypatch.setattr(voice_desktop_actions, "_probe_desktop_connection", boom_probe)
    reply = asyncio.run(
        voice_desktop_actions.run_desktop_goal("鼠标向右移动50像素", user_id=_USER)
    )
    assert reply == "好了，把鼠标往右移了50像素。"
    assert calls == [
        ("act", {"action": "mouse_move", "x": 50, "y": 0, "absolute": False}, _USER)
    ]

    calls.clear()
    reply = asyncio.run(
        voice_desktop_actions.run_desktop_goal("把鼠标向左上方挪一点", user_id=_USER)
    )
    assert reply == "好了，把鼠标往左上挪了一点。"
    assert calls == [
        ("act", {"action": "mouse_move", "x": -80, "y": -80, "absolute": False}, _USER)
    ]


def test_run_desktop_goal_mouse_relative_resumes_after_takeover(monkeypatch) -> None:
    from app.services import mcp_server

    actions: list[dict] = []
    session_calls: list[str] = []

    async def boom_observe(_arguments: dict) -> dict:
        raise AssertionError("相对位移鼠标移动不需要读取屏幕布局")

    async def fake_desktop_act(arguments: dict) -> dict:
        actions.append(dict(arguments))
        if len(actions) == 1:
            return {"ok": False, "errorCode": "USER_TAKEOVER", "error": "user took over"}
        return {"ok": True}

    async def fake_session(action: str, _user_id: str) -> dict:
        session_calls.append(action)
        if action == "session_status":
            return {"ok": True, "result": {"data": {"userTaken": True, "stopped": False}}}
        if action == "session_resume":
            return {"ok": True}
        return {"ok": False}

    monkeypatch.setattr(mcp_server, "_tool_desktop_observe", boom_observe)
    monkeypatch.setattr(mcp_server, "_tool_desktop_act", fake_desktop_act)
    monkeypatch.setattr(voice_desktop_actions, "_call_desktop_session", fake_session)
    reply = asyncio.run(
        voice_desktop_actions.run_desktop_goal("鼠标向下移动五十像素", user_id=_USER)
    )
    assert reply == "好了，把鼠标往下移了50像素。"
    assert session_calls == ["session_status", "session_resume"]
    assert actions == [
        {"action": "mouse_move", "x": 0, "y": 50, "absolute": False},
        {"action": "mouse_move", "x": 0, "y": 50, "absolute": False},
    ]


def test_mouse_relative_commands_are_recognized_as_desktop_commands() -> None:
    for text in (
        "鼠标向右移动50像素",
        "把鼠标向左移50像素",
        "我把鼠标向左移50像素",
        "鼠标往左上挪一点",
        "把鼠标向右边移50像素",
    ):
        assert voice_desktop_actions.looks_like_desktop_command(text) is True, text


def test_fast_plan_prompt_explains_relative_mouse_move() -> None:
    from app.services import desktop_fast_plan

    expected = "mouse_move{x,y,absolute}(absolute=false 时 x/y 是相对当前位置的像素位移"
    assert expected in desktop_fast_plan.FAST_PLAN_SYSTEM_PROMPT
    assert "absolute=false 时 x/y 是相对当前位置的像素位移" in (
        desktop_fast_plan.INCREMENTAL_PLAN_SYSTEM_PROMPT
    )


def _layout_shot(display: dict, displays: list[dict]) -> dict:
    return {
        "ok": True,
        "result": {"data": {"display": display, "displays": displays}},
    }


def test_run_desktop_goal_mouse_position_uses_layout_without_planner(monkeypatch) -> None:
    from app.services import agent_security_prefs, mcp_server

    primary = {
        "index": 0,
        "primary": True,
        "x": 0,
        "y": 0,
        "width": 2560,
        "height": 1440,
        "workX": 0,
        "workY": 0,
        "workWidth": 2560,
        "workHeight": 1344,
    }
    calls: list[tuple] = []

    async def fake_observe(arguments: dict) -> dict:
        calls.append(
            ("observe", dict(arguments), agent_security_prefs.current_security_principal())
        )
        return _layout_shot(primary, [primary])

    async def fake_desktop_act(arguments: dict) -> dict:
        calls.append(("act", dict(arguments)))
        return {"ok": True}

    async def boom_planner(_arguments: dict) -> dict:
        raise AssertionError("相对位置鼠标移动不应交给快判模型猜坐标")

    monkeypatch.setattr(mcp_server, "_tool_desktop_observe", fake_observe)
    monkeypatch.setattr(mcp_server, "_tool_desktop_act", fake_desktop_act)
    monkeypatch.setattr(mcp_server, "_tool_desktop_run_goal", boom_planner)
    reply = asyncio.run(
        voice_desktop_actions.run_desktop_goal("把鼠标移到屏幕中间", user_id=_USER)
    )
    assert reply == "好了，把鼠标移到屏幕中间了。"
    assert calls[0] == ("observe", {"includeWindow": False, "timeout": 8000}, _USER)
    assert calls[1] == (
        "act",
        {"action": "mouse_move", "x": 1280, "y": 672, "absolute": True},
    )


def test_screen_anchor_click_parses_common_phrases() -> None:
    def parse(text: str) -> tuple[str | None, tuple[str, int] | None]:
        anchor = voice_desktop_actions._mouse_position_anchor(text)
        click = voice_desktop_actions._mouse_position_click_after_anchor(text, anchor)
        return anchor, click

    assert parse("点击屏幕中间") == ("中间", ("left", 1))
    assert parse("双击屏幕中间") == ("中间", ("left", 2))
    assert parse("右键点击屏幕中间") == ("中间", ("right", 1))
    assert parse("在屏幕中间点一下") == ("中间", ("left", 1))
    assert parse("屏幕中间双击") == ("中间", ("left", 2))
    assert parse("在屏幕左上角右键") == ("左上", ("right", 1))
    assert parse("帮我在屏幕中间点击一下") == ("中间", ("left", 1))
    assert parse("能帮我点击屏幕中间吗") == ("中间", ("left", 1))
    assert parse("点击主屏中间") == ("中间", ("left", 1))
    assert parse("在副屏右边双击") == ("右边", ("left", 2))
    assert parse("屏幕中间点击右键") == ("中间", ("right", 1))
    assert parse("中键点击屏幕中间") == ("中间", ("middle", 1))
    assert parse("用中键点击屏幕中间") == ("中间", ("middle", 1))
    assert parse("鼠标中键点击屏幕中间") == ("中间", ("middle", 1))
    assert parse("中键双击屏幕中间") == ("中间", ("middle", 2))
    assert parse("点击屏幕中间两次") == ("中间", ("left", 2))
    assert parse("连续点击屏幕中间两次") == ("中间", ("left", 2))
    assert parse("屏幕中间单击两下") == ("中间", ("left", 2))
    assert parse("屏幕中间三击") == ("中间", ("left", 3))
    assert parse("右键三击屏幕中间") == ("中间", ("right", 3))
    assert parse("用左键点击屏幕中间一次") == ("中间", ("left", 1))
    assert parse("屏幕中间点左键两下") == ("中间", ("left", 2))
    assert parse("右击屏幕中间两次") == ("中间", ("right", 2))
    assert parse("右击屏幕中间") == ("中间", ("right", 1))
    assert parse("屏幕中间右击两次") == ("中间", ("right", 2))
    assert parse("点击屏幕中间鼠标左键两次") == ("中间", ("left", 2))
    assert parse("屏幕中间鼠标中键点两下") == ("中间", ("middle", 2))
    assert parse("双击屏幕中间两次") == (None, None)
    assert parse("点击屏幕中间确定") == (None, None)
    assert parse("点击窗口中间") == (None, None)
    assert parse("点击桌面中间") == (None, None)
    assert parse("屏幕中间") == (None, None)


def test_screen_anchor_relocation_without_subject_parses_common_phrases() -> None:
    def parse(text: str) -> tuple[str | None, tuple[str, int] | None]:
        anchor = voice_desktop_actions._mouse_position_anchor(text)
        click = voice_desktop_actions._mouse_position_click_after_anchor(text, anchor)
        return anchor, click

    assert parse("移到屏幕中间") == ("中间", None)
    assert parse("移动到屏幕中间") == ("中间", None)
    assert parse("移动至屏幕中间") == ("中间", None)
    assert parse("挪到屏幕中间") == ("中间", None)
    assert parse("请移到屏幕中间") == ("中间", None)
    assert parse("回到屏幕中间") == ("中间", None)
    assert parse("移动到主屏中间") == ("中间", None)
    assert parse("移到屏幕中间然后点击") == ("中间", ("left", 1))
    assert parse("移到屏幕中间双击") == ("中间", ("left", 2))
    assert parse("移动到副屏右边双击") == ("右边", ("left", 2))
    assert parse("移到屏幕中间点击确定") == (None, None)
    assert parse("移到屏幕上的按钮") == (None, None)
    assert parse("把窗口移到屏幕中间") == (None, None)
    assert parse("把图片放到屏幕中间") == (None, None)
    assert parse("移到中间") == (None, None)
    assert parse("悬停在屏幕中间") == ("中间", None)
    assert parse("停在屏幕中心") == ("中间", None)
    assert parse("鼠标悬停在屏幕右上角") == ("右上", None)
    assert parse("鼠标悬停在右上角") == ("右上", None)
    assert parse("把鼠标停在屏幕中间") == ("中间", None)
    assert parse("鼠标停在屏幕中心") == ("中间", None)
    assert parse("鼠标移过去停在屏幕右边") == ("右边", None)
    assert parse("鼠标移到屏幕中间停一下") == ("中间", None)
    assert parse("鼠标移到屏幕右上角悬停") == ("右上", None)
    assert parse("让鼠标在屏幕中间停一下") == ("中间", None)
    assert parse("把鼠标停在窗口中间") == (None, None)
    assert parse("鼠标悬停在按钮上") == (None, None)


def test_mouse_wheel_goal_parses_directions_and_notches() -> None:
    parse = voice_desktop_actions._mouse_wheel_goal
    assert parse("向下滚动 3 格") == (0, -3, "下", 3)
    assert parse("向下滚动3行") == (0, -3, "下", 3)
    assert parse("帮我往下滚一屏") == (0, -6, "下", 6)
    assert parse("向上滚两下") == (0, 2, "上", 2)
    assert parse("向左滚动3行") == (-3, 0, "左", 3)
    assert parse("向右滚 2 格") == (2, 0, "右", 2)
    assert parse("滚轮往下滚") == (0, -3, "下", 3)
    assert parse("把鼠标滚轮往上滚五格") == (0, 5, "上", 5)
    assert parse("往下滚一点") == (0, -1, "下", 1)
    assert parse("往下滚半屏") == (0, -3, "下", 3)
    assert parse("再往下滚一下") == (0, -1, "下", 1)
    assert parse("页面往下滚动三格") == (0, -3, "下", 3)
    assert parse("滚下去") == (0, -3, "下", 3)
    assert parse("滚上去") == (0, 3, "上", 3)
    assert parse("往下滚") == (0, -3, "下", 3)
    assert parse("滚轮向下") == (0, -3, "下", 3)
    assert parse("往下滚十一下") == (0, -11, "下", 11)
    assert parse("往下滚 50 格") == (0, -20, "下", 20)
    assert parse("滚到页面底部") is None
    assert parse("向下滚动到顶部") is None
    assert parse("打开记事本往下滚") is None
    assert parse("把窗口往下滚") is None
    assert parse("往下滚然后截图") is None
    assert parse("滚轮怎么向下滚") is None
    assert parse("别往下滚") is None
    assert parse("滚一下") is None
    assert parse("点击向下滚动按钮") is None
    assert parse("屏幕中间向下滚") is None


def test_window_move_goal_parses_current_window_actions() -> None:
    parse = voice_desktop_actions._window_move_goal
    assert parse("最大化") == (
        {"action": "maximize_window"},
        "好了，把当前窗口最大化了。",
    )
    assert parse("把窗口最大化一下") == (
        {"action": "maximize_window"},
        "好了，把当前窗口最大化了。",
    )
    assert parse("最大化当前窗口") == (
        {"action": "maximize_window"},
        "好了，把当前窗口最大化了。",
    )
    assert parse("最小化") == (
        {"action": "minimize_window"},
        "好了，把当前窗口最小化了。",
    )
    assert parse("把窗口最小化") == (
        {"action": "minimize_window"},
        "好了，把当前窗口最小化了。",
    )
    assert parse("把窗口缩到最小") == (
        {"action": "minimize_window"},
        "好了，把当前窗口最小化了。",
    )
    assert parse("还原窗口") == (
        {"action": "restore_window"},
        "好了，把窗口还原了。",
    )
    assert parse("退出最大化") == (
        {"action": "restore_window"},
        "好了，把窗口还原了。",
    )
    assert parse("取消最大化") == (
        {"action": "restore_window"},
        "好了，把窗口还原了。",
    )
    assert parse("把窗口置顶") == (
        {"action": "topmost_window", "enabled": True},
        "好了，把当前窗口置顶了。",
    )
    assert parse("窗口固定在最前面") == (
        {"action": "topmost_window", "enabled": True},
        "好了，把当前窗口置顶了。",
    )
    assert parse("取消置顶") == (
        {"action": "topmost_window", "enabled": False},
        "好了，取消置顶了。",
    )
    assert parse("别把窗口置顶了") == (
        {"action": "topmost_window", "enabled": False},
        "好了，取消置顶了。",
    )
    assert parse("显示桌面") == (
        {"action": "show_desktop"},
        "好了，回到桌面了。",
    )
    assert parse("最小化所有窗口") == (
        {"action": "show_desktop"},
        "好了，回到桌面了。",
    )
    assert parse("把窗口居中") == (
        {"action": "move_window", "center": True},
        "好了，把窗口居中了。",
    )
    assert parse("把当前窗口放到屏幕中间") == (
        {"action": "move_window", "center": True},
        "好了，把窗口居中了。",
    )
    assert parse("把窗口靠左") == (
        {"action": "move_window", "anchor": "left"},
        "好了，把窗口靠左了。",
    )
    assert parse("窗口靠右") == (
        {"action": "move_window", "anchor": "right"},
        "好了，把窗口靠右了。",
    )
    assert parse("把窗口贴到屏幕顶部") == (
        {"action": "move_window", "anchor": "top"},
        "好了，把窗口贴到屏幕顶部了。",
    )
    assert parse("把窗口放到屏幕左上角") == (
        {"action": "move_window", "anchor": "top-left"},
        "好了，把窗口贴到屏幕左上角了。",
    )
    assert parse("把窗口贴到屏幕右下角") == (
        {"action": "move_window", "anchor": "bottom-right"},
        "好了，把窗口贴到屏幕右下角了。",
    )
    assert parse("把窗口移到主屏") == (
        {"action": "move_window", "monitor": "primary"},
        "好了，把窗口移到主屏了。",
    )
    assert parse("把窗口移到下一块屏幕") == (
        {"action": "move_window", "monitor": "next"},
        "好了，把窗口移到下一块屏幕了。",
    )
    assert parse("把窗口移到上一块屏") == (
        {"action": "move_window", "monitor": "prev"},
        "好了，把窗口移到上一块屏幕了。",
    )
    assert parse("把窗口移到左边屏幕") == (
        {"action": "move_window", "monitor": "left"},
        "好了，把窗口移到左边的屏幕了。",
    )
    assert parse("把窗口放到右边显示器") == (
        {"action": "move_window", "monitor": "right"},
        "好了，把窗口移到右边的屏幕了。",
    )
    assert parse("把窗口移到第3块屏") == (
        {"action": "move_window", "displayIndex": 2},
        "好了，把窗口移到第3块屏了。",
    )
    assert parse("把窗口移到第二块屏") == (
        {"action": "move_window", "displayIndex": 1},
        "好了，把窗口移到第2块屏了。",
    )
    assert parse("把窗口向右移100像素") == (
        {"action": "move_window", "dx": 100, "dy": 0},
        "好了，把窗口往右移了100像素。",
    )
    assert parse("窗口向左挪50") == (
        {"action": "move_window", "dx": -50, "dy": 0},
        "好了，把窗口往左移了50像素。",
    )
    assert parse("把窗口向右移一点") == (
        {"action": "move_window", "dx": 80, "dy": 0},
        "好了，把窗口往右挪了一点。",
    )
    assert parse("把窗口往右下角移50像素") == (
        {"action": "move_window", "dx": 50, "dy": 50},
        "好了，把窗口往右下移了50像素。",
    )
    assert parse("把窗口变宽100像素") == (
        {"action": "move_window", "dw": 100},
        "好了，把窗口宽度增加了100像素。",
    )
    assert parse("把窗口变宽一点") == (
        {"action": "move_window", "dw": 80},
        "好了，把窗口宽度增加了80像素。",
    )
    assert parse("把窗口宽度减小50") == (
        {"action": "move_window", "dw": -50},
        "好了，把窗口宽度减小了50像素。",
    )
    assert parse("把窗口高度增加50像素") == (
        {"action": "move_window", "dh": 50},
        "好了，把窗口高度增加了50像素。",
    )
    assert parse("把窗口降低高度80像素") == (
        {"action": "move_window", "dh": -80},
        "好了，把窗口高度减小了80像素。",
    )
    assert parse("把窗口宽度调到1000像素") == (
        {"action": "move_window", "width": 1000},
        "好了，把窗口宽度调到1000像素了。",
    )
    assert parse("把窗口高度设为600像素") == (
        {"action": "move_window", "height": 600},
        "好了，把窗口高度调到600像素了。",
    )
    assert parse("关闭当前窗口") == (
        {"action": "close_window"},
        "好了，关掉当前窗口了。",
    )
    assert parse("把窗口关掉") == (
        {"action": "close_window"},
        "好了，关掉当前窗口了。",
    )
    assert parse("把记事本窗口最大化") is None
    assert parse("把浏览器窗口最小化") is None
    assert parse("把窗口最大化到屏幕右边") is None
    assert parse("把窗口移到屏幕左边再最大化") is None
    assert parse("把窗口最大化然后最小化") is None
    assert parse("把窗口移到记事本旁边") is None
    assert parse("把窗口宽度调到50像素") is None
    assert parse("把窗口向右移0像素") is None
    assert parse("把窗口向右移10001像素") is None
    assert parse("最小化是什么意思") is None
    assert parse("怎么把窗口最大化") is None
    assert parse("窗口置顶是什么意思") is None


def test_keyboard_shortcut_goal_parses_aliases_and_combos() -> None:
    parse = voice_desktop_actions._keyboard_shortcut_goal
    assert parse("复制") == (
        {"action": "keyboard_hotkey", "keys": ["Ctrl", "C"]},
        "好了，复制了。",
    )
    assert parse("帮我复制一下") == (
        {"action": "keyboard_hotkey", "keys": ["Ctrl", "C"]},
        "好了，复制了。",
    )
    assert parse("保存") == (
        {"action": "keyboard_hotkey", "keys": ["Ctrl", "S"]},
        "好了，保存了。",
    )
    assert parse("撤销一下") == (
        {"action": "keyboard_hotkey", "keys": ["Ctrl", "Z"]},
        "好了，撤销了。",
    )
    assert parse("剪切") == (
        {"action": "keyboard_hotkey", "keys": ["Ctrl", "X"]},
        "好了，剪切了。",
    )
    assert parse("粘贴纯文本") == (
        {"action": "keyboard_hotkey", "keys": ["Ctrl", "Shift", "V"]},
        "好了，粘贴成纯文本了。",
    )
    assert parse("刷新") == (
        {"action": "keyboard_press", "key": "F5"},
        "好了，刷新了。",
    )
    assert parse("强制刷新") == (
        {"action": "keyboard_hotkey", "keys": ["Ctrl", "Shift", "R"]},
        "好了，强制刷新了。",
    )
    assert parse("全屏") == (
        {"action": "keyboard_press", "key": "F11"},
        "好了，切换全屏了。",
    )
    assert parse("退出全屏") == (
        {"action": "keyboard_press", "key": "F11"},
        "好了，切换全屏了。",
    )
    assert parse("放大") == (
        {"action": "keyboard_hotkey", "keys": ["Ctrl", "="]},
        "好了，放大了。",
    )
    assert parse("默认大小") == (
        {"action": "keyboard_hotkey", "keys": ["Ctrl", "0"]},
        "好了，恢复默认大小了。",
    )
    assert parse("后退") == (
        {"action": "keyboard_hotkey", "keys": ["Alt", "Left"]},
        "好了，后退了。",
    )
    assert parse("新标签页") == (
        {"action": "keyboard_hotkey", "keys": ["Ctrl", "T"]},
        "好了，新建标签页了。",
    )
    assert parse("切换到第 3 个标签页") == (
        {"action": "keyboard_hotkey", "keys": ["Ctrl", "3"]},
        "好了，切到第3个标签页了。",
    )
    assert parse("最后一个标签页") == (
        {"action": "keyboard_hotkey", "keys": ["Ctrl", "9"]},
        "好了，切到最后一个标签页了。",
    )
    assert parse("切换窗口") == (
        {"action": "keyboard_hotkey", "keys": ["Alt", "Tab"]},
        "好了，切换到下一个窗口了。",
    )
    assert parse("任务视图") == (
        {"action": "keyboard_hotkey", "keys": ["Win", "Tab"]},
        "好了，打开任务视图了。",
    )
    assert parse("左半屏") == (
        {"action": "keyboard_hotkey", "keys": ["Win", "Left"]},
        "好了，把窗口放到左半屏了。",
    )
    assert parse("回车") == (
        {"action": "keyboard_press", "key": "Enter"},
        "好了，按了回车。",
    )
    assert parse("按回车") == (
        {"action": "keyboard_press", "key": "Enter"},
        "好了，按了回车。",
    )
    assert parse("按一下空格") == (
        {"action": "keyboard_press", "key": "Space"},
        "好了，按了空格。",
    )
    assert parse("按 空格 键") == (
        {"action": "keyboard_press", "key": "Space"},
        "好了，按了空格。",
    )
    assert parse("按Esc") == (
        {"action": "keyboard_press", "key": "Esc"},
        "好了，按了Esc键。",
    )
    assert parse("回到顶部") == (
        {"action": "keyboard_press", "key": "Home"},
        "好了，回到顶部了。",
    )
    assert parse("上一页") == (
        {"action": "keyboard_press", "key": "PageUp"},
        "好了，向上翻页了。",
    )
    assert parse("按 Ctrl+C") == (
        {"action": "keyboard_hotkey", "keys": ["Ctrl", "C"]},
        "好了，按了快捷键「Ctrl+C」。",
    )
    assert parse("按一下 ctrl+c") == (
        {"action": "keyboard_hotkey", "keys": ["Ctrl", "C"]},
        "好了，按了快捷键「Ctrl+C」。",
    )
    assert parse("Ctrl+C") == (
        {"action": "keyboard_hotkey", "keys": ["Ctrl", "C"]},
        "好了，按了快捷键「Ctrl+C」。",
    )
    assert parse("Control+C") == (
        {"action": "keyboard_hotkey", "keys": ["Ctrl", "C"]},
        "好了，按了快捷键「Ctrl+C」。",
    )
    assert parse("Ctrl C") == (
        {"action": "keyboard_hotkey", "keys": ["Ctrl", "C"]},
        "好了，按了快捷键「Ctrl+C」。",
    )
    assert parse("按Ctrl加C") == (
        {"action": "keyboard_hotkey", "keys": ["Ctrl", "C"]},
        "好了，按了快捷键「Ctrl+C」。",
    )
    assert parse("快捷键 Shift+Ctrl+S") == (
        {"action": "keyboard_hotkey", "keys": ["Ctrl", "Shift", "S"]},
        "好了，按了快捷键「Ctrl+Shift+S」。",
    )
    assert parse("Shift+Ctrl+S") == (
        {"action": "keyboard_hotkey", "keys": ["Ctrl", "Shift", "S"]},
        "好了，按了快捷键「Ctrl+Shift+S」。",
    )
    assert parse("按Ctrl加号") == (
        {"action": "keyboard_hotkey", "keys": ["Ctrl", "+"]},
        "好了，按了快捷键「Ctrl+加号」。",
    )
    assert parse("Ctrl+加号") == (
        {"action": "keyboard_hotkey", "keys": ["Ctrl", "+"]},
        "好了，按了快捷键「Ctrl+加号」。",
    )
    assert parse("按Alt+F4") == (
        {"action": "keyboard_hotkey", "keys": ["Alt", "F4"]},
        "好了，按了快捷键「Alt+F4」。",
    )
    assert parse("按F5") == (
        {"action": "keyboard_press", "key": "F5"},
        "好了，按了F5。",
    )
    assert parse("按 F12") == (
        {"action": "keyboard_press", "key": "F12"},
        "好了，按了F12。",
    )
    assert parse("复制这段文字") == (
        {"action": "keyboard_hotkey", "keys": ["Ctrl", "C"]},
        "好了，复制了。",
    )
    assert parse("请把这个复制一下") is None
    assert parse("按Ctrl") is None
    assert parse("按Ctrl+Foo") is None
    assert parse("按Ctrl+Ctrl+C") is None
    assert parse("按Ctrl+C+V") is None
    assert parse("按一加C") is None
    assert parse("按Ctrl+") is None
    assert parse("Ctrl+Foo") is None
    assert parse("1+1等于几") is None
    assert parse("取消") is None
    assert parse("双击那个文件") is None


def test_keyboard_shortcut_goal_parses_system_shortcut_aliases() -> None:
    parse = voice_desktop_actions._keyboard_shortcut_goal
    assert parse("锁屏") == (
        {"action": "keyboard_hotkey", "keys": ["Win", "L"]},
        "好了，锁屏了。",
    )
    assert parse("打开设置") == (
        {"action": "keyboard_hotkey", "keys": ["Win", "I"]},
        "好了，打开系统设置了。",
    )
    assert parse("帮我打开任务管理器") == (
        {"action": "keyboard_hotkey", "keys": ["Ctrl", "Shift", "Esc"]},
        "好了，打开任务管理器了。",
    )
    assert parse("打开运行窗口") == (
        {"action": "keyboard_hotkey", "keys": ["Win", "R"]},
        "好了，打开运行窗口了。",
    )
    assert parse("剪贴板历史") == (
        {"action": "keyboard_hotkey", "keys": ["Win", "V"]},
        "好了，打开剪贴板历史了。",
    )
    assert parse("打开通知中心") == (
        {"action": "keyboard_hotkey", "keys": ["Win", "N"]},
        "好了，打开通知中心了。",
    )
    assert parse("打开快捷设置") == (
        {"action": "keyboard_hotkey", "keys": ["Win", "A"]},
        "好了，打开快捷设置了。",
    )
    assert parse("新建虚拟桌面") == (
        {"action": "keyboard_hotkey", "keys": ["Win", "Ctrl", "D"]},
        "好了，新建虚拟桌面了。",
    )
    assert parse("切到下一个虚拟桌面") == (
        {"action": "keyboard_hotkey", "keys": ["Win", "Ctrl", "Right"]},
        "好了，切到下一个虚拟桌面了。",
    )
    assert parse("锁屏是什么意思") is None
    assert parse("怎么打开设置") is None
    assert parse("打开任务管理器然后锁屏") is None


def test_annotation_clear_goal_parses_clear_commands() -> None:
    parse = voice_desktop_actions._annotation_clear_goal
    assert parse("清除标注") == (
        {"action": "overlay_clear"},
        "好了，清除屏幕标注了。",
    )
    assert parse("帮我把屏幕上的标注清掉") == (
        {"action": "overlay_clear"},
        "好了，清除屏幕标注了。",
    )
    assert parse("小方，清掉屏幕标注吧") == (
        {"action": "overlay_clear"},
        "好了，清除屏幕标注了。",
    )
    for text in (
        "标注是什么意思",
        "怎么清除标注",
        "不要清除标注",
        "清除标注然后截图",
        "清除文字",
    ):
        assert parse(text) is None, text


def test_run_desktop_goal_system_shortcuts_and_annotation_clear(monkeypatch) -> None:
    from app.services import mcp_server

    actions: list[dict] = []

    async def fake_desktop_act(arguments: dict) -> dict:
        actions.append(dict(arguments))
        return {"ok": True}

    async def boom(*_args, **_kwargs) -> dict:
        raise AssertionError("系统快捷键/清除标注口令不应截屏、OCR 或交给快判模型")

    monkeypatch.setattr(mcp_server, "_tool_desktop_act", fake_desktop_act)
    monkeypatch.setattr(mcp_server, "_tool_desktop_observe", boom)
    monkeypatch.setattr(mcp_server, "_tool_desktop_run_goal", boom)

    reply = asyncio.run(voice_desktop_actions.run_desktop_goal("锁屏", user_id=_USER))
    assert reply == "好了，锁屏了。"
    assert actions[-1] == {"action": "keyboard_hotkey", "keys": ["Win", "L"]}

    reply = asyncio.run(
        voice_desktop_actions.run_desktop_goal("帮我打开任务管理器", user_id=_USER)
    )
    assert reply == "好了，打开任务管理器了。"
    assert actions[-1] == {
        "action": "keyboard_hotkey",
        "keys": ["Ctrl", "Shift", "Esc"],
    }

    reply = asyncio.run(
        voice_desktop_actions.run_desktop_goal("打开设置", user_id=_USER)
    )
    assert reply == "好了，打开系统设置了。"
    assert actions[-1] == {"action": "keyboard_hotkey", "keys": ["Win", "I"]}

    reply = asyncio.run(
        voice_desktop_actions.run_desktop_goal("清除标注", user_id=_USER)
    )
    assert reply == "好了，清除屏幕标注了。"
    assert actions[-1] == {"action": "overlay_clear"}


def test_mouse_relative_drag_parses_directions_buttons_and_amounts() -> None:
    parse = voice_desktop_actions._mouse_relative_drag
    assert parse("鼠标向右拖100像素") == (100, 0, "右", True, "left")
    assert parse("把鼠标向右拖 100 像素") == (100, 0, "右", True, "left")
    assert parse("按住鼠标往左拖动 30 像素") == (-30, 0, "左", True, "left")
    assert parse("鼠标向上拖 25") == (0, -25, "上", True, "left")
    assert parse("向右拖动50像素") == (50, 0, "右", True, "left")
    assert parse("按住右键把鼠标向右拖 50 像素") == (50, 0, "右", True, "right")
    assert parse("用中键向右拖30像素") == (30, 0, "右", True, "middle")
    assert parse("鼠标往左上角拖50像素") == (-50, -50, "左上", True, "left")
    assert parse("鼠标向右拖一点") == (80, 0, "右", False, "left")
    assert parse("鼠标向下拖一下") == (0, 80, "下", False, "left")
    assert parse("鼠标向右拖50像素再松开") == (50, 0, "右", True, "left")
    assert parse("把鼠标往右拖50再松开") == (50, 0, "右", True, "left")
    assert parse("鼠标向右拖50像素，然后松开鼠标") == (50, 0, "右", True, "left")
    assert parse("鼠标向右拖") is None
    assert parse("鼠标向右拖0") is None
    assert parse("鼠标向右拖10001") is None
    assert parse("把窗口向右拖50像素") is None
    assert parse("把文件向右拖50像素") is None
    assert parse("鼠标左右拖50像素") is None
    assert parse("从屏幕左上角拖到右下角") is None


def test_mouse_anchor_drag_parses_screen_anchors_and_buttons() -> None:
    parse = voice_desktop_actions._mouse_anchor_drag
    assert parse("从屏幕左上角拖到右下角") == ("左上", "右下", "left")
    assert parse("把鼠标从屏幕中间拖到右上角") == ("中间", "右上", "left")
    assert parse("按住左键从屏幕中间拖到右下角") == ("中间", "右下", "left")
    assert parse("用右键从屏幕左边拖到屏幕右边") == ("左边", "右边", "right")
    assert parse("在副屏从左上角拖到右下角") == ("左上", "右下", "left")
    assert parse("屏幕左上角拖到屏幕右下角") == ("左上", "右下", "left")
    assert parse("从屏幕中间拖到右侧") == ("中间", "右边", "left")
    assert parse("从屏幕中间拖到屏幕右下角再松开") == ("中间", "右下", "left")
    assert parse("按住左键从屏幕中间拖到右下角然后松开") == ("中间", "右下", "left")
    assert parse("从屏幕左上角拖到左上角") is None
    assert parse("把文件从屏幕左上角拖到右下角") is None
    assert parse("把窗口从屏幕左上角拖到右下角") is None
    assert parse("从屏幕左上角拖到右下角然后点击") is None
    assert parse("从10 20拖到30 40") is None
    assert parse("把屏幕上的图标从左上角拖到右下角") is None


def test_run_desktop_goal_mouse_relative_drag_uses_mouse_drag(monkeypatch) -> None:
    from app.services import mcp_server

    actions: list[dict] = []

    async def fake_desktop_act(arguments: dict) -> dict:
        actions.append(dict(arguments))
        return {"ok": True}

    async def boom(*_args, **_kwargs) -> dict:
        raise AssertionError("相对拖拽口令不应截屏或交给快判模型")

    monkeypatch.setattr(mcp_server, "_tool_desktop_act", fake_desktop_act)
    monkeypatch.setattr(mcp_server, "_tool_desktop_run_goal", boom)
    monkeypatch.setattr(mcp_server, "_tool_desktop_observe", boom)

    reply = asyncio.run(
        voice_desktop_actions.run_desktop_goal(
            "按住右键把鼠标向右拖 50 像素", user_id=_USER
        )
    )
    assert reply == "好了，按住右键把鼠标往右拖了50像素。"
    assert actions[-1] == {
        "action": "mouse_drag",
        "relative": True,
        "dx": 50,
        "dy": 0,
        "button": "right",
    }

    reply = asyncio.run(
        voice_desktop_actions.run_desktop_goal("鼠标向下拖一点", user_id=_USER)
    )
    assert reply == "好了，把鼠标往下拖了一点。"
    assert actions[-1] == {
        "action": "mouse_drag",
        "relative": True,
        "dx": 0,
        "dy": 80,
        "button": "left",
    }


def test_run_desktop_goal_mouse_anchor_drag_uses_mouse_drag_from_layout(monkeypatch) -> None:
    from app.services import mcp_server

    primary = {
        "index": 0,
        "primary": True,
        "x": 0,
        "y": 0,
        "width": 2560,
        "height": 1440,
        "workWidth": 2560,
        "workHeight": 1440,
    }
    actions: list[dict] = []

    async def fake_observe(_arguments: dict) -> dict:
        return _layout_shot(primary, [primary])

    async def fake_desktop_act(arguments: dict) -> dict:
        actions.append(dict(arguments))
        return {"ok": True}

    async def boom_planner(_arguments: dict) -> dict:
        raise AssertionError("屏幕锚点拖拽不应交给快判模型")

    monkeypatch.setattr(mcp_server, "_tool_desktop_observe", fake_observe)
    monkeypatch.setattr(mcp_server, "_tool_desktop_act", fake_desktop_act)
    monkeypatch.setattr(mcp_server, "_tool_desktop_run_goal", boom_planner)

    reply = asyncio.run(
        voice_desktop_actions.run_desktop_goal("从屏幕左上角拖到右下角", user_id=_USER)
    )
    assert reply == "好了，把鼠标从屏幕左上角拖到屏幕右下角了。"
    assert actions[-1] == {
        "action": "mouse_drag",
        "x": 77,
        "y": 43,
        "toX": 2483,
        "toY": 1397,
        "button": "left",
    }

    reply = asyncio.run(
        voice_desktop_actions.run_desktop_goal(
            "用右键从屏幕左边拖到屏幕右边", user_id=_USER
        )
    )
    assert reply == "好了，按住右键把鼠标从屏幕左边拖到屏幕右边了。"
    assert actions[-1] == {
        "action": "mouse_drag",
        "x": 77,
        "y": 720,
        "toX": 2483,
        "toY": 720,
        "button": "right",
    }


def test_run_desktop_goal_mouse_hover_reuses_anchor_move(monkeypatch) -> None:
    from app.services import mcp_server

    primary = {
        "index": 0,
        "primary": True,
        "x": 0,
        "y": 0,
        "width": 2560,
        "height": 1440,
        "workWidth": 2560,
        "workHeight": 1440,
    }
    actions: list[dict] = []

    async def fake_observe(_arguments: dict) -> dict:
        return _layout_shot(primary, [primary])

    async def fake_desktop_act(arguments: dict) -> dict:
        actions.append(dict(arguments))
        return {"ok": True}

    async def boom_planner(_arguments: dict) -> dict:
        raise AssertionError("悬停到屏幕锚点不应交给快判模型")

    monkeypatch.setattr(mcp_server, "_tool_desktop_observe", fake_observe)
    monkeypatch.setattr(mcp_server, "_tool_desktop_act", fake_desktop_act)
    monkeypatch.setattr(mcp_server, "_tool_desktop_run_goal", boom_planner)

    reply = asyncio.run(
        voice_desktop_actions.run_desktop_goal(
            "鼠标悬停在屏幕右上角", user_id=_USER
        )
    )
    assert reply == "好了，把鼠标移到屏幕右上角了。"
    assert actions[-1] == {
        "action": "mouse_move",
        "x": 2483,
        "y": 43,
        "absolute": True,
    }


def test_run_desktop_goal_mouse_middle_and_triple_click_reuses_mouse_click(monkeypatch) -> None:
    from app.services import mcp_server

    primary = {
        "index": 0,
        "primary": True,
        "x": 0,
        "y": 0,
        "width": 2560,
        "height": 1440,
        "workWidth": 2560,
        "workHeight": 1440,
    }
    actions: list[dict] = []

    async def fake_observe(_arguments: dict) -> dict:
        return _layout_shot(primary, [primary])

    async def fake_desktop_act(arguments: dict) -> dict:
        actions.append(dict(arguments))
        return {"ok": True}

    async def boom_planner(_arguments: dict) -> dict:
        raise AssertionError("屏幕锚点中键/多次点击不应交给快判模型")

    monkeypatch.setattr(mcp_server, "_tool_desktop_observe", fake_observe)
    monkeypatch.setattr(mcp_server, "_tool_desktop_act", fake_desktop_act)
    monkeypatch.setattr(mcp_server, "_tool_desktop_run_goal", boom_planner)

    reply = asyncio.run(
        voice_desktop_actions.run_desktop_goal("中键点击屏幕中间", user_id=_USER)
    )
    assert reply == "好了，把鼠标移到屏幕中间并中键点击了。"
    assert actions[-1] == {
        "action": "mouse_click",
        "x": 1280,
        "y": 720,
        "button": "middle",
        "count": 1,
    }

    reply = asyncio.run(
        voice_desktop_actions.run_desktop_goal("右键三击屏幕右边", user_id=_USER)
    )
    assert reply == "好了，把鼠标移到屏幕右边并右键三击了。"
    assert actions[-1] == {
        "action": "mouse_click",
        "x": 2483,
        "y": 720,
        "button": "right",
        "count": 3,
    }

    reply = asyncio.run(
        voice_desktop_actions.run_desktop_goal("连续点击屏幕中间两次", user_id=_USER)
    )
    assert reply == "好了，把鼠标移到屏幕中间并双击了。"
    assert actions[-1] == {
        "action": "mouse_click",
        "x": 1280,
        "y": 720,
        "button": "left",
        "count": 2,
    }

    reply = asyncio.run(
        voice_desktop_actions.run_desktop_goal("屏幕中间三击", user_id=_USER)
    )
    assert reply == "好了，把鼠标移到屏幕中间并三击了。"
    assert actions[-1] == {
        "action": "mouse_click",
        "x": 1280,
        "y": 720,
        "button": "left",
        "count": 3,
    }


def test_run_desktop_goal_mouse_wheel_uses_single_scroll_action(monkeypatch) -> None:
    from app.services import mcp_server

    actions: list[dict] = []

    async def fake_desktop_act(arguments: dict) -> dict:
        actions.append(dict(arguments))
        return {"ok": True}

    async def boom(*_args, **_kwargs) -> dict:
        raise AssertionError("滚轮口令不应截屏或交给快判模型")

    monkeypatch.setattr(mcp_server, "_tool_desktop_act", fake_desktop_act)
    monkeypatch.setattr(mcp_server, "_tool_desktop_run_goal", boom)
    monkeypatch.setattr(mcp_server, "_tool_desktop_observe", boom)

    reply = asyncio.run(
        voice_desktop_actions.run_desktop_goal("向下滚动 3 格", user_id=_USER)
    )
    assert reply == "好了，滚轮往下滚了3格。"
    assert actions[-1] == {"action": "mouse_scroll", "deltaX": 0, "deltaY": -3}

    reply = asyncio.run(
        voice_desktop_actions.run_desktop_goal("往上滚一下", user_id=_USER)
    )
    assert reply == "好了，滚轮往上滚了一下。"
    assert actions[-1] == {"action": "mouse_scroll", "deltaX": 0, "deltaY": 1}


def test_run_desktop_goal_window_actions_reuse_window_ops(monkeypatch) -> None:
    from app.services import mcp_server

    actions: list[dict] = []

    async def fake_desktop_act(arguments: dict) -> dict:
        actions.append(dict(arguments))
        return {"ok": True}

    async def boom(*_args, **_kwargs) -> dict:
        raise AssertionError("纯当前窗口口令不应截屏或交给快判模型")

    monkeypatch.setattr(mcp_server, "_tool_desktop_act", fake_desktop_act)
    monkeypatch.setattr(mcp_server, "_tool_desktop_observe", boom)
    monkeypatch.setattr(mcp_server, "_tool_desktop_run_goal", boom)

    reply = asyncio.run(
        voice_desktop_actions.run_desktop_goal("把窗口最大化", user_id=_USER)
    )
    assert reply == "好了，把当前窗口最大化了。"
    assert actions[-1] == {"action": "maximize_window"}

    reply = asyncio.run(
        voice_desktop_actions.run_desktop_goal("把窗口置顶", user_id=_USER)
    )
    assert reply == "好了，把当前窗口置顶了。"
    assert actions[-1] == {"action": "topmost_window", "enabled": True}

    reply = asyncio.run(
        voice_desktop_actions.run_desktop_goal("把窗口居中", user_id=_USER)
    )
    assert reply == "好了，把窗口居中了。"
    assert actions[-1] == {"action": "move_window", "center": True}

    reply = asyncio.run(
        voice_desktop_actions.run_desktop_goal("把窗口移到第3块屏", user_id=_USER)
    )
    assert reply == "好了，把窗口移到第3块屏了。"
    assert actions[-1] == {"action": "move_window", "displayIndex": 2}

    reply = asyncio.run(
        voice_desktop_actions.run_desktop_goal("把窗口向右移100像素", user_id=_USER)
    )
    assert reply == "好了，把窗口往右移了100像素。"
    assert actions[-1] == {"action": "move_window", "dx": 100, "dy": 0}

    reply = asyncio.run(
        voice_desktop_actions.run_desktop_goal("把窗口变宽100像素", user_id=_USER)
    )
    assert reply == "好了，把窗口宽度增加了100像素。"
    assert actions[-1] == {"action": "move_window", "dw": 100}

    reply = asyncio.run(
        voice_desktop_actions.run_desktop_goal("关闭当前窗口", user_id=_USER)
    )
    assert reply == "好了，关掉当前窗口了。"
    assert actions[-1] == {"action": "close_window"}


def test_app_focus_goal_parses_safe_launch_and_window_switch() -> None:
    parse = voice_desktop_actions._app_focus_goal
    assert parse("打开记事本") == (
        {"action": "launch_app", "name": "记事本"},
        "好了，打开记事本了。",
    )
    assert parse("小方帮我打开记事本吧") == (
        {"action": "launch_app", "name": "记事本"},
        "好了，打开记事本了。",
    )
    assert parse("你能打开记事本吗") == (
        {"action": "launch_app", "name": "记事本"},
        "好了，打开记事本了。",
    )
    assert parse("启动计算器应用") == (
        {"action": "launch_app", "name": "计算器"},
        "好了，打开计算器了。",
    )
    assert parse("运行 notepad") == (
        {"action": "launch_app", "name": "记事本"},
        "好了，打开记事本了。",
    )
    assert parse("open calculator") == (
        {"action": "launch_app", "name": "计算器"},
        "好了，打开计算器了。",
    )
    assert parse("打开此电脑") == (
        {"action": "launch_app", "name": "资源管理器"},
        "好了，打开资源管理器了。",
    )
    assert parse("启动画图") == (
        {"action": "launch_app", "name": "画图"},
        "好了，打开画图了。",
    )
    assert parse("打开浏览器") == (
        {"action": "launch_app", "name": "浏览器"},
        "好了，打开浏览器了。",
    )
    assert parse("切到浏览器") == (
        {"action": "activate_window", "window": "浏览器"},
        "好了，切到浏览器了。",
    )
    assert parse("切换到记事本窗口") == (
        {"action": "activate_window", "window": "记事本"},
        "好了，切到记事本了。",
    )
    assert parse("切回文件资源管理器") == (
        {"action": "activate_window", "window": "文件资源管理器"},
        "好了，切到文件资源管理器了。",
    )
    assert parse("激活微信") == (
        {"action": "activate_window", "window": "微信"},
        "好了，切到微信了。",
    )
    assert parse("switch to notepad") == (
        {"action": "activate_window", "window": "notepad"},
        "好了，切到notepad了。",
    )
    # 复合步骤、疑问句、非白名单应用、危险窗口名和相对切换词都不得被确定性命中。
    for text in (
        "帮我打开记事本并输入你好",
        "打开记事本然后保存",
        "怎么打开记事本",
        "打开设置",
        "打开 C:\\Windows\\System32",
        "启动 powershell 删除文件",
        "切到下一个窗口",
        "切到屏幕上那个窗口",
        "切到第3个标签页",
        "切换到桌面",
        "切到删除窗口",
        "切到浏览器是什么意思",
    ):
        assert parse(text) is None, text


def test_run_desktop_goal_app_focus_reuses_launch_and_activate_ops(monkeypatch) -> None:
    from app.services import mcp_server

    actions: list[dict] = []

    async def fake_desktop_act(arguments: dict) -> dict:
        actions.append(dict(arguments))
        return {"ok": True}

    async def boom(*_args, **_kwargs) -> dict:
        raise AssertionError("应用启动/窗口切换口令不应截屏或交给快判模型")

    monkeypatch.setattr(mcp_server, "_tool_desktop_act", fake_desktop_act)
    monkeypatch.setattr(mcp_server, "_tool_desktop_observe", boom)
    monkeypatch.setattr(mcp_server, "_tool_desktop_run_goal", boom)

    reply = asyncio.run(
        voice_desktop_actions.run_desktop_goal("打开记事本", user_id=_USER)
    )
    assert reply == "好了，打开记事本了。"
    assert actions[-1] == {"action": "launch_app", "name": "记事本"}

    reply = asyncio.run(
        voice_desktop_actions.run_desktop_goal("切到浏览器", user_id=_USER)
    )
    assert reply == "好了，切到浏览器了。"
    assert actions[-1] == {"action": "activate_window", "window": "浏览器"}

    reply = asyncio.run(
        voice_desktop_actions.run_desktop_goal("关闭当前窗口", user_id=_USER)
    )
    assert reply == "好了，关掉当前窗口了。"
    assert actions[-1] == {"action": "close_window"}


def test_typing_goal_parses_focused_input_text_reusing_keyboard_type() -> None:
    parse = voice_desktop_actions._typing_goal
    assert parse("输入你好") == (
        {"action": "keyboard_type", "text": "你好"},
        "好了，输入好了。",
    )
    assert parse("帮我输入 hello world") == (
        {"action": "keyboard_type", "text": "hello world"},
        "好了，输入好了。",
    )
    assert parse("小方，输入一下“你好，世界”吧") == (
        {"action": "keyboard_type", "text": "你好，世界"},
        "好了，输入好了。",
    )
    assert parse("输入 hello。") == (
        {"action": "keyboard_type", "text": "hello"},
        "好了，输入好了。",
    )
    assert parse("输入 2027年1月1日") == (
        {"action": "keyboard_type", "text": "2027年1月1日"},
        "好了，输入好了。",
    )
    assert parse("键入abc123") == (
        {"action": "keyboard_type", "text": "abc123"},
        "好了，输入好了。",
    )
    assert parse("type hello world") == (
        {"action": "keyboard_type", "text": "hello world"},
        "好了，输入好了。",
    )
    # 带界面目标、复合步骤、疑问句和危险/不确定句式都不能误判为直接键入。
    for text in (
        "在输入框里输入 hello",
        "在搜索框输入春天",
        "输入到记事本",
        "输入框里输入你好",
        "输入法切换",
        "输入什么",
        "输入你好吗",
        "输入你好然后按回车",
        "帮我打开记事本并输入你好",
        "输入你好，接着保存",
        "怎么输入你好",
        "type hello 是什么意思",
        "帮我输入并打开文件",
    ):
        assert parse(text) is None, text


def test_run_desktop_goal_typing_reuses_keyboard_type_without_observation(monkeypatch) -> None:
    from app.services import mcp_server

    actions: list[dict] = []

    async def fake_desktop_act(arguments: dict) -> dict:
        actions.append(dict(arguments))
        return {"ok": True}

    async def boom(*_args, **_kwargs) -> dict:
        raise AssertionError("直接键入口令不应截屏、OCR 或交给快判模型")

    monkeypatch.setattr(mcp_server, "_tool_desktop_act", fake_desktop_act)
    monkeypatch.setattr(mcp_server, "_tool_desktop_observe", boom)
    monkeypatch.setattr(mcp_server, "_tool_desktop_run_goal", boom)

    reply = asyncio.run(
        voice_desktop_actions.run_desktop_goal("帮我输入 hello world", user_id=_USER)
    )
    assert reply == "好了，输入好了。"
    assert actions[-1] == {"action": "keyboard_type", "text": "hello world"}

    reply = asyncio.run(
        voice_desktop_actions.run_desktop_goal("输入你好", user_id=_USER)
    )
    assert reply == "好了，输入好了。"
    assert actions[-1] == {"action": "keyboard_type", "text": "你好"}


def test_clipboard_goal_parses_read_and_write_commands() -> None:
    parse = voice_desktop_actions._clipboard_goal
    assert parse("看看剪贴板里有什么") == ({"action": "clipboard_get"}, None)
    assert parse("帮我看看剪贴板里有什么") == ({"action": "clipboard_get"}, None)
    assert parse("剪贴板里是什么") == ({"action": "clipboard_get"}, None)
    assert parse("剪贴板里写了什么") == ({"action": "clipboard_get"}, None)
    assert parse("读一下粘贴板") == ({"action": "clipboard_get"}, None)
    assert parse("剪贴板内容") == ({"action": "clipboard_get"}, None)
    assert parse("把“你好”复制到剪贴板") == (
        {"action": "clipboard_set", "content": "你好"},
        "好了，复制到剪贴板了。",
    )
    assert parse("复制到剪贴板：hello world") == (
        {"action": "clipboard_set", "content": "hello world"},
        "好了，复制到剪贴板了。",
    )
    assert parse("帮我把今天天气不错复制到剪贴板") == (
        {"action": "clipboard_set", "content": "今天天气不错"},
        "好了，复制到剪贴板了。",
    )
    assert parse("把新功能复制到剪贴板") == (
        {"action": "clipboard_set", "content": "新功能"},
        "好了，复制到剪贴板了。",
    )
    assert parse("把这段文字复制到剪贴板：明天见") == (
        {"action": "clipboard_set", "content": "明天见"},
        "好了，复制到剪贴板了。",
    )
    for text in (
        "剪贴板是什么意思",
        "剪贴板是什么",
        "剪贴板怎么用",
        "剪贴板怎么打开",
        "剪贴板里有什么然后粘贴",
        "清空剪贴板",
        "把剪贴板清空",
        "复制到剪贴板",
        "把这段文字复制到剪贴板",
        "把剪贴板里的内容删掉",
        "复制一下",
    ):
        assert parse(text) is None, text


def test_run_desktop_goal_clipboard_read_and_write_reuse_clipboard_ops(monkeypatch) -> None:
    from app.services import mcp_server

    actions: list[dict] = []
    replies: list[dict] = []

    async def fake_desktop_act(arguments: dict) -> dict:
        actions.append(dict(arguments))
        return replies.pop(0)

    async def boom(*_args, **_kwargs) -> dict:
        raise AssertionError("剪贴板口令不应截屏、OCR 或交给快判模型")

    monkeypatch.setattr(mcp_server, "_tool_desktop_act", fake_desktop_act)
    monkeypatch.setattr(mcp_server, "_tool_desktop_observe", boom)
    monkeypatch.setattr(mcp_server, "_tool_desktop_run_goal", boom)

    replies.append({"ok": True, "result": {"data": {"clipboard": "春眠不觉晓"}}})
    reply = asyncio.run(
        voice_desktop_actions.run_desktop_goal("看看剪贴板里有什么", user_id=_USER)
    )
    assert actions[-1] == {"action": "clipboard_get"}
    assert reply == "剪贴板里是：春眠不觉晓"

    replies.append({"ok": True, "result": {"data": {"clipboard": "我的密码是abc123"}}})
    reply = asyncio.run(
        voice_desktop_actions.run_desktop_goal("剪贴板里是什么", user_id=_USER)
    )
    assert actions[-1] == {"action": "clipboard_get"}
    assert "敏感" in reply and "abc123" not in reply

    replies.append({"ok": True, "result": {"data": {"clipboard": ""}}})
    reply = asyncio.run(
        voice_desktop_actions.run_desktop_goal("读一下剪贴板", user_id=_USER)
    )
    assert actions[-1] == {"action": "clipboard_get"}
    assert reply == "剪贴板里现在没有文字。"

    replies.append(
        {
            "ok": False,
            "errorCode": "EXECUTION_FAILED",
            "error": "clipboard content is not available",
        }
    )
    reply = asyncio.run(
        voice_desktop_actions.run_desktop_goal("看看剪贴板", user_id=_USER)
    )
    assert actions[-1] == {"action": "clipboard_get"}
    assert reply == "剪贴板里现在没有文字。"

    replies.append({"ok": True})
    reply = asyncio.run(
        voice_desktop_actions.run_desktop_goal("把“你好”复制到剪贴板", user_id=_USER)
    )
    assert actions[-1] == {"action": "clipboard_set", "content": "你好"}
    assert reply == "好了，复制到剪贴板了。"


def test_media_key_goal_parses_media_and_volume_phrases() -> None:
    parse = voice_desktop_actions._media_key_goal
    assert parse("大点声") == (
        {"action": "keyboard_press", "key": "VolumeUp"},
        "好了，音量加了一格。",
    )
    assert parse("小方，把音量调小吧") == (
        {"action": "keyboard_press", "key": "VolumeDown"},
        "好了，音量减了一格。",
    )
    assert parse("声音小一点") == (
        {"action": "keyboard_press", "key": "VolumeDown"},
        "好了，音量减了一格。",
    )
    assert parse("volume up") == (
        {"action": "keyboard_press", "key": "VolumeUp"},
        "好了，音量加了一格。",
    )
    assert parse("静音") == (
        {"action": "keyboard_press", "key": "VolumeMute"},
        "好了，切换静音了。",
    )
    assert parse("取消静音") == (
        {"action": "keyboard_press", "key": "VolumeMute"},
        "好了，切换静音了。",
    )
    assert parse("暂停播放") == (
        {"action": "keyboard_press", "key": "MediaPlayPause"},
        "好了，按了播放暂停键。",
    )
    assert parse("小方，播放暂停键") == (
        {"action": "keyboard_press", "key": "MediaPlayPause"},
        "好了，按了播放暂停键。",
    )
    assert parse("帮我下一首") == (
        {"action": "keyboard_press", "key": "MediaNextTrack"},
        "好了，切到下一首了。",
    )
    assert parse("切到上一首") == (
        {"action": "keyboard_press", "key": "MediaPrevTrack"},
        "好了，切回上一首了。",
    )
    for text in (
        "暂停",
        "暂停一下",
        "别静音",
        "不要调小音量",
        "音量加到最大",
        "音量调到50",
        "调大音量怎么操作",
        "下一首然后静音",
        "静音是什么意思",
        "播放音乐",
    ):
        assert parse(text) is None, text


def test_run_desktop_goal_media_keys_reuse_keyboard_press(monkeypatch) -> None:
    from app.services import mcp_server

    actions: list[dict] = []

    async def fake_desktop_act(arguments: dict) -> dict:
        actions.append(dict(arguments))
        return {"ok": True}

    async def boom(*_args, **_kwargs) -> dict:
        raise AssertionError("媒体/音量口令不应截屏、OCR 或交给快判模型")

    monkeypatch.setattr(mcp_server, "_tool_desktop_act", fake_desktop_act)
    monkeypatch.setattr(mcp_server, "_tool_desktop_observe", boom)
    monkeypatch.setattr(mcp_server, "_tool_desktop_run_goal", boom)

    reply = asyncio.run(
        voice_desktop_actions.run_desktop_goal("大点声", user_id=_USER)
    )
    assert reply == "好了，音量加了一格。"
    assert actions[-1] == {"action": "keyboard_press", "key": "VolumeUp"}

    reply = asyncio.run(
        voice_desktop_actions.run_desktop_goal("小方，把音量调小", user_id=_USER)
    )
    assert reply == "好了，音量减了一格。"
    assert actions[-1] == {"action": "keyboard_press", "key": "VolumeDown"}

    reply = asyncio.run(
        voice_desktop_actions.run_desktop_goal("下一首", user_id=_USER)
    )
    assert reply == "好了，切到下一首了。"
    assert actions[-1] == {"action": "keyboard_press", "key": "MediaNextTrack"}

    reply = asyncio.run(
        voice_desktop_actions.run_desktop_goal("静音", user_id=_USER)
    )
    assert reply == "好了，切换静音了。"
    assert actions[-1] == {"action": "keyboard_press", "key": "VolumeMute"}

    reply = asyncio.run(
        voice_desktop_actions.run_desktop_goal("暂停播放", user_id=_USER)
    )
    assert reply == "好了，按了播放暂停键。"
    assert actions[-1] == {"action": "keyboard_press", "key": "MediaPlayPause"}


def test_run_desktop_goal_keyboard_shortcut_reuses_keyboard_actions(monkeypatch) -> None:
    from app.services import mcp_server

    actions: list[dict] = []

    async def fake_desktop_act(arguments: dict) -> dict:
        actions.append(dict(arguments))
        return {"ok": True}

    async def boom(*_args, **_kwargs) -> dict:
        raise AssertionError("纯键盘快捷键口令不应截屏或交给快判模型")

    monkeypatch.setattr(mcp_server, "_tool_desktop_act", fake_desktop_act)
    monkeypatch.setattr(mcp_server, "_tool_desktop_observe", boom)
    monkeypatch.setattr(mcp_server, "_tool_desktop_run_goal", boom)

    reply = asyncio.run(
        voice_desktop_actions.run_desktop_goal("帮我复制一下", user_id=_USER)
    )
    assert reply == "好了，复制了。"
    assert actions[-1] == {"action": "keyboard_hotkey", "keys": ["Ctrl", "C"]}

    reply = asyncio.run(
        voice_desktop_actions.run_desktop_goal("按回车", user_id=_USER)
    )
    assert reply == "好了，按了回车。"
    assert actions[-1] == {"action": "keyboard_press", "key": "Enter"}

    reply = asyncio.run(
        voice_desktop_actions.run_desktop_goal("按一下 ctrl+c", user_id=_USER)
    )
    assert reply == "好了，按了快捷键「Ctrl+C」。"
    assert actions[-1] == {"action": "keyboard_hotkey", "keys": ["Ctrl", "C"]}

    reply = asyncio.run(
        voice_desktop_actions.run_desktop_goal("最后一个标签页", user_id=_USER)
    )
    assert reply == "好了，切到最后一个标签页了。"
    assert actions[-1] == {"action": "keyboard_hotkey", "keys": ["Ctrl", "9"]}

    reply = asyncio.run(
        voice_desktop_actions.run_desktop_goal("Ctrl加号", user_id=_USER)
    )
    assert reply == "好了，按了快捷键「Ctrl+加号」。"
    assert actions[-1] == {"action": "keyboard_hotkey", "keys": ["Ctrl", "+"]}


def test_run_desktop_goal_mouse_position_click_uses_single_mouse_click_action(monkeypatch) -> None:
    from app.services import mcp_server

    primary = {
        "index": 0,
        "primary": True,
        "x": 0,
        "y": 0,
        "width": 2560,
        "height": 1440,
        "workWidth": 2560,
        "workHeight": 1440,
    }
    actions: list[dict] = []

    async def fake_observe(_arguments: dict) -> dict:
        return _layout_shot(primary, [primary])

    async def fake_desktop_act(arguments: dict) -> dict:
        actions.append(dict(arguments))
        return {"ok": True}

    async def boom_planner(_arguments: dict) -> dict:
        raise AssertionError("锚点后纯点击动作不应交给快判模型")

    monkeypatch.setattr(mcp_server, "_tool_desktop_observe", fake_observe)
    monkeypatch.setattr(mcp_server, "_tool_desktop_act", fake_desktop_act)
    monkeypatch.setattr(mcp_server, "_tool_desktop_run_goal", boom_planner)

    reply = asyncio.run(
        voice_desktop_actions.run_desktop_goal("把鼠标移到屏幕中间然后点击", user_id=_USER)
    )
    assert reply == "好了，把鼠标移到屏幕中间并点击了。"
    assert actions[-1] == {
        "action": "mouse_click",
        "x": 1280,
        "y": 720,
        "button": "left",
        "count": 1,
    }

    reply = asyncio.run(
        voice_desktop_actions.run_desktop_goal("鼠标移到屏幕左上角右键点击", user_id=_USER)
    )
    assert reply == "好了，把鼠标移到屏幕左上角并右键点击了。"
    assert actions[-1] == {
        "action": "mouse_click",
        "x": 77,
        "y": 43,
        "button": "right",
        "count": 1,
    }

    reply = asyncio.run(
        voice_desktop_actions.run_desktop_goal("把鼠标移到屏幕中间双击", user_id=_USER)
    )
    assert reply == "好了，把鼠标移到屏幕中间并双击了。"
    assert actions[-1] == {
        "action": "mouse_click",
        "x": 1280,
        "y": 720,
        "button": "left",
        "count": 2,
    }

    reply = asyncio.run(
        voice_desktop_actions.run_desktop_goal("右键点击屏幕中间", user_id=_USER)
    )
    assert reply == "好了，把鼠标移到屏幕中间并右键点击了。"
    assert actions[-1] == {
        "action": "mouse_click",
        "x": 1280,
        "y": 720,
        "button": "right",
        "count": 1,
    }

    reply = asyncio.run(
        voice_desktop_actions.run_desktop_goal("移到屏幕中间然后点击", user_id=_USER)
    )
    assert reply == "好了，把鼠标移到屏幕中间并点击了。"
    assert actions[-1] == {
        "action": "mouse_click",
        "x": 1280,
        "y": 720,
        "button": "left",
        "count": 1,
    }


def test_run_desktop_goal_mouse_position_picks_named_or_foreground_display(monkeypatch) -> None:
    from app.services import mcp_server

    primary = {
        "index": 0,
        "primary": True,
        "x": 0,
        "y": 0,
        "width": 2560,
        "height": 1440,
        "workWidth": 2560,
        "workHeight": 1440,
    }
    secondary = {
        "index": 1,
        "primary": False,
        "x": 2560,
        "y": 0,
        "width": 1920,
        "height": 1080,
        "workWidth": 1920,
        "workHeight": 1040,
    }
    actions: list[dict] = []

    async def fake_observe(_arguments: dict) -> dict:
        return _layout_shot(secondary, [primary, secondary])

    async def fake_desktop_act(arguments: dict) -> dict:
        actions.append(dict(arguments))
        return {"ok": True}

    monkeypatch.setattr(mcp_server, "_tool_desktop_observe", fake_observe)
    monkeypatch.setattr(mcp_server, "_tool_desktop_act", fake_desktop_act)

    reply = asyncio.run(
        voice_desktop_actions.run_desktop_goal("把鼠标移到屏幕右边", user_id=_USER)
    )
    assert reply == "好了，把鼠标移到屏幕右边了。"
    assert actions[-1] == {"action": "mouse_move", "x": 4422, "y": 520, "absolute": True}

    reply = asyncio.run(
        voice_desktop_actions.run_desktop_goal("把鼠标移到主屏幕左上角", user_id=_USER)
    )
    assert reply == "好了，把鼠标移到屏幕左上角了。"
    assert actions[-1] == {"action": "mouse_move", "x": 77, "y": 43, "absolute": True}

    reply = asyncio.run(
        voice_desktop_actions.run_desktop_goal("把鼠标移到副屏右下角", user_id=_USER)
    )
    assert reply == "好了，把鼠标移到屏幕右下角了。"
    assert actions[-1] == {"action": "mouse_move", "x": 4422, "y": 1009, "absolute": True}


def test_run_desktop_goal_mouse_position_handles_offline_and_missing_layout(monkeypatch) -> None:
    from app.services import mcp_server

    async def boom_act(_arguments: dict) -> dict:
        raise AssertionError("拿不到屏幕布局或桌面离线时不应下发鼠标动作")

    async def offline_observe(_arguments: dict) -> dict:
        return {"ok": False, "errorCode": "TARGET_NOT_CONNECTED", "error": "桌面端未连接"}

    async def empty_layout_observe(_arguments: dict) -> dict:
        return {"ok": True, "result": {"data": {"displays": []}}}

    monkeypatch.setattr(mcp_server, "_tool_desktop_act", boom_act)
    monkeypatch.setattr(mcp_server, "_tool_desktop_observe", offline_observe)
    reply = asyncio.run(
        voice_desktop_actions.run_desktop_goal("把鼠标移到屏幕中间", user_id=_USER)
    )
    assert reply == voice_desktop_actions._FAILURE_REPLIES["TARGET_NOT_CONNECTED"]

    monkeypatch.setattr(mcp_server, "_tool_desktop_observe", empty_layout_observe)
    reply = asyncio.run(
        voice_desktop_actions.run_desktop_goal("把鼠标移到屏幕中间", user_id=_USER)
    )
    assert "屏幕的尺寸" in (reply or "")


def test_run_desktop_goal_mouse_position_resumes_after_takeover(monkeypatch) -> None:
    from app.services import mcp_server

    primary = {
        "index": 0,
        "primary": True,
        "x": 0,
        "y": 0,
        "width": 2560,
        "height": 1440,
        "workWidth": 2560,
        "workHeight": 1344,
    }
    actions: list[dict] = []
    session_calls: list[str] = []

    async def fake_observe(_arguments: dict) -> dict:
        return _layout_shot(primary, [primary])

    async def fake_desktop_act(arguments: dict) -> dict:
        actions.append(dict(arguments))
        if len(actions) == 1:
            return {"ok": False, "errorCode": "USER_TAKEOVER", "error": "user took over"}
        return {"ok": True}

    async def fake_session(action: str, _user_id: str) -> dict:
        session_calls.append(action)
        if action == "session_status":
            return {"ok": True, "result": {"data": {"userTaken": True, "stopped": False}}}
        if action == "session_resume":
            return {"ok": True}
        return {"ok": False}

    monkeypatch.setattr(mcp_server, "_tool_desktop_observe", fake_observe)
    monkeypatch.setattr(mcp_server, "_tool_desktop_act", fake_desktop_act)
    monkeypatch.setattr(voice_desktop_actions, "_call_desktop_session", fake_session)
    reply = asyncio.run(
        voice_desktop_actions.run_desktop_goal("把鼠标移到屏幕中间", user_id=_USER)
    )
    assert reply == "好了，把鼠标移到屏幕中间了。"
    assert session_calls == ["session_status", "session_resume"]
    assert len(actions) == 2
    assert actions[0] == actions[1] == {
        "action": "mouse_move",
        "x": 1280,
        "y": 672,
        "absolute": True,
    }


def test_run_desktop_goal_mouse_position_resumes_when_observe_blocked_by_takeover(
    monkeypatch,
) -> None:
    from app.services import mcp_server

    primary = {
        "index": 0,
        "primary": True,
        "x": 0,
        "y": 0,
        "width": 2560,
        "height": 1440,
        "workWidth": 2560,
        "workHeight": 1344,
    }
    observe_calls: list[dict] = []
    actions: list[dict] = []
    session_calls: list[str] = []

    async def fake_observe(arguments: dict) -> dict:
        observe_calls.append(dict(arguments))
        if len(observe_calls) == 1:
            return {"ok": False, "errorCode": "USER_TAKEOVER", "error": "user took over"}
        return _layout_shot(primary, [primary])

    async def fake_desktop_act(arguments: dict) -> dict:
        actions.append(dict(arguments))
        return {"ok": True}

    async def fake_session(action: str, _user_id: str) -> dict:
        session_calls.append(action)
        if action == "session_status":
            return {"ok": True, "result": {"data": {"userTaken": True, "stopped": False}}}
        if action == "session_resume":
            return {"ok": True}
        return {"ok": False}

    monkeypatch.setattr(mcp_server, "_tool_desktop_observe", fake_observe)
    monkeypatch.setattr(mcp_server, "_tool_desktop_act", fake_desktop_act)
    monkeypatch.setattr(voice_desktop_actions, "_call_desktop_session", fake_session)
    reply = asyncio.run(
        voice_desktop_actions.run_desktop_goal("把鼠标移到屏幕中间", user_id=_USER)
    )
    assert reply == "好了，把鼠标移到屏幕中间了。"
    assert session_calls == ["session_status", "session_resume"]
    assert len(observe_calls) == 2
    assert actions == [{"action": "mouse_move", "x": 1280, "y": 672, "absolute": True}]


def test_probe_desktop_connection_success_offline_unknown_and_error(monkeypatch) -> None:
    from app.services import agent_security_prefs, mcp_server

    captured: list[tuple] = []

    async def ok_snapshot(*, include_controls=None, timeout=None):
        captured.append(
            (include_controls, timeout, agent_security_prefs.current_security_principal())
        )
        return {"title": "桌面", "appName": "资源管理器"}, ""

    monkeypatch.setattr(mcp_server, "_tool_desktop_active_window_snapshot", ok_snapshot)
    online, summary = asyncio.run(voice_desktop_actions._probe_desktop_connection(_USER2))
    assert online is True
    assert "前台窗口：「桌面」（应用：资源管理器）" in summary
    assert captured == [(False, 1200, _USER2)]

    async def offline_snapshot(**_kwargs):
        return None, "电脑未连接"

    monkeypatch.setattr(
        mcp_server, "_tool_desktop_active_window_snapshot", offline_snapshot
    )
    assert asyncio.run(voice_desktop_actions._probe_desktop_connection(_USER)) == (False, "")

    async def transient_snapshot(**_kwargs):
        return None, "读取前台窗口失败"

    monkeypatch.setattr(
        mcp_server, "_tool_desktop_active_window_snapshot", transient_snapshot
    )
    assert asyncio.run(voice_desktop_actions._probe_desktop_connection(_USER)) == (None, "")

    async def broken_snapshot(**_kwargs):
        raise RuntimeError("network down")

    monkeypatch.setattr(
        mcp_server, "_tool_desktop_active_window_snapshot", broken_snapshot
    )
    assert asyncio.run(voice_desktop_actions._probe_desktop_connection(_USER)) == (None, "")


def test_read_screen_context_reads_window_and_summarizes(monkeypatch) -> None:
    from app.services import agent_security_prefs, mcp_server

    captured: dict = {}

    async def fake_snapshot(*, include_controls=False, include_windows=False, timeout=None):
        captured["include_controls"] = include_controls
        captured["timeout"] = timeout
        captured["principal"] = agent_security_prefs.current_security_principal()
        return {
            "title": "无标题 - 记事本",
            "appName": "记事本",
            "controls": [{"index": 1, "name": "文件", "type": "菜单"}],
        }, ""

    monkeypatch.setattr(mcp_server, "_tool_desktop_active_window_snapshot", fake_snapshot)
    context = asyncio.run(voice_desktop_actions.read_screen_context(_USER2))
    assert captured == {"include_controls": True, "timeout": 2200, "principal": _USER2}
    assert "前台窗口：「无标题 - 记事本」" in context
    assert "1:菜单「文件」" in context


def test_read_screen_context_failure_and_timeout_return_empty(monkeypatch) -> None:
    from app.services import mcp_server

    async def failing(*_args, **_kwargs):
        raise RuntimeError("desktop offline")

    monkeypatch.setattr(mcp_server, "_tool_desktop_active_window_snapshot", failing)
    assert asyncio.run(voice_desktop_actions.read_screen_context(_USER)) == ""

    async def erroring(*_args, **_kwargs):
        return None, "未连接"

    monkeypatch.setattr(mcp_server, "_tool_desktop_active_window_snapshot", erroring)
    assert asyncio.run(voice_desktop_actions.read_screen_context(_USER)) == ""


def test_snapshot_helper_reuses_active_window_contract(monkeypatch) -> None:
    import app.services.mcp_server as mcp_server

    calls: list[tuple[str, str, dict]] = []

    async def fake_agent_control(category: str, action: str, arguments: dict) -> dict:
        calls.append((category, action, dict(arguments)))
        return {
            "ok": True,
            "result": {"data": {"title": "记事本", "controls": [{"index": 1, "name": "确定"}]}},
        }

    monkeypatch.setattr(mcp_server, "_tool_agent_control", fake_agent_control)
    window, error = asyncio.run(
        mcp_server._tool_desktop_active_window_snapshot(
            include_controls=True, include_windows=True, timeout=2200
        )
    )
    assert error == ""
    assert window and window["title"] == "记事本"
    assert calls == [
        (
            "computer",
            "active_window",
            {"timeout": 2200, "includeControls": True, "includeWindows": True},
        )
    ]


def test_prompt_with_screen_context_keeps_custom_instruction_boundary() -> None:
    prompt = voice_stream._prompt_with_instructions(
        "我屏幕上是什么", "回答尽量简短", "前台窗口：「记事本」"
    )
    assert "【用户长期自定义指令】" in prompt
    assert "回答尽量简短" in prompt
    assert "【当前屏幕观察" in prompt and "前台窗口：「记事本」" in prompt
    assert prompt.index("【用户长期自定义指令】") < prompt.index("【当前屏幕观察")
    assert "【用户本轮输入】\n我屏幕上是什么" in prompt
    assert (
        voice_stream._prompt_with_instructions("打开记事本", "")
        == "打开记事本"
    )


def _make_ws_client(monkeypatch, sent_text: str = "你好") -> TestClient:
    app = FastAPI()
    app.include_router(voice_stream.router, prefix="/api")
    monkeypatch.setattr(voice_stream, "verify_access_token", lambda _t: {"userId": _USER, "roleId": 1})

    async def _fake_stt(_wav: bytes, _language):
        return sent_text

    async def _fake_tts(_text: str, _voice: str) -> bytes:
        return b"ID3-fake-mp3"

    async def _fake_thread(_u: str, _r: int) -> str:
        return "th_voice_desk"

    monkeypatch.setattr(voice_stream, "_stt", _fake_stt)
    monkeypatch.setattr(voice_stream, "_tts", _fake_tts)
    monkeypatch.setattr(voice_stream, "_new_thread", _fake_thread)
    return TestClient(app)


def _drive_text_turn(client: TestClient, text: str) -> list[dict]:
    events: list[dict] = []
    with client.websocket_connect("/api/voice/stream?token=t") as ws:
        assert ws.receive_json()["type"] == "ready"
        ws.send_json({"type": "start"})
        assert ws.receive_json() == {"type": "started", "threadId": "th_voice_desk"}
        ws.send_json({"type": "text", "text": text})
        while True:
            msg = ws.receive()
            assert msg.get("type") == "websocket.send", f"连接提前关闭: {msg}"
            if not msg.get("text"):
                continue
            ev = json.loads(msg["text"])
            events.append(ev)
            if ev["type"] == "turn_end":
                break
        ws.send_json({"type": "close"})
        assert ws.receive_json()["type"] == "closed"
    return events


def test_ws_desktop_command_reads_screen_and_runs_desktop_goal(monkeypatch) -> None:
    client = _make_ws_client(monkeypatch)
    direct_calls: list[tuple] = []
    goal_calls: list[dict] = []
    screen_calls: list[str] = []

    async def _fake_direct(*args, **kwargs):
        direct_calls.append((args, kwargs))
        yield "普通聊天不该走这里。"

    async def _fake_screen(user_id: str) -> str:
        screen_calls.append(user_id)
        return "前台窗口：「无标题 - 记事本」（应用：记事本）"

    async def _fake_goal(goal: str, *, user_id: str, observation: str = "") -> str:
        goal_calls.append({"goal": goal, "user_id": user_id, "observation": observation})
        return "好了，打开了「记事本」，输入了文字。"

    monkeypatch.setattr(voice_stream, "_direct_stream", _fake_direct)
    monkeypatch.setattr(voice_desktop_actions, "read_screen_context", _fake_screen)
    monkeypatch.setattr(voice_desktop_actions, "run_desktop_goal", _fake_goal)

    events = _drive_text_turn(client, "帮我打开记事本，然后输入你好")
    stt = [e for e in events if e["type"] == "stt"]
    finals = [e for e in events if e["type"] == "final"]
    assert stt and stt[0]["text"] == "帮我打开记事本，然后输入你好"
    assert [e["text"] for e in finals] == ["好了，打开了「记事本」，输入了文字。"]
    assert events[-1]["type"] == "turn_end"
    assert direct_calls == []
    # 复合口令已由确定性 steps 小计划直接执行，不再多读一次 UIA 前台窗口。
    assert screen_calls == []
    assert len(goal_calls) == 1
    assert goal_calls[0]["goal"] == "帮我打开记事本，然后输入你好"
    assert goal_calls[0]["user_id"] == _USER
    assert goal_calls[0]["observation"] == ""


def test_ws_screen_question_passes_context_to_normal_chat(monkeypatch) -> None:
    client = _make_ws_client(monkeypatch)
    direct_calls: list[dict] = []
    goal_calls: list[dict] = []

    async def _fake_direct(thread_id: str, text: str, user_id: str, role_id: int, screen_context: str = ""):
        direct_calls.append(
            {
                "thread_id": thread_id,
                "text": text,
                "user_id": user_id,
                "role_id": role_id,
                "screen_context": screen_context,
            }
        )
        yield "你当前打开的是记事本。"

    async def _fake_screen(user_id: str) -> str:
        assert user_id == _USER
        return "前台窗口：「无标题 - 记事本」（应用：记事本）"

    async def _fake_goal(*_args, **_kwargs) -> str | None:
        goal_calls.append({"called": True})
        return None

    monkeypatch.setattr(voice_stream, "_direct_stream", _fake_direct)
    monkeypatch.setattr(voice_desktop_actions, "read_screen_context", _fake_screen)
    monkeypatch.setattr(voice_desktop_actions, "run_desktop_goal", _fake_goal)

    events = _drive_text_turn(client, "我屏幕上现在是什么窗口")
    finals = [e for e in events if e["type"] == "final"]
    assert [e["text"] for e in finals] == ["你当前打开的是记事本。"]
    assert events[-1]["type"] == "turn_end"
    assert goal_calls == []
    assert len(direct_calls) == 1
    assert direct_calls[0]["text"] == "我屏幕上现在是什么窗口"
    assert "前台窗口：「无标题 - 记事本」" in direct_calls[0]["screen_context"]


def test_ws_visual_screen_question_passes_visual_summary_to_normal_chat(monkeypatch) -> None:
    client = _make_ws_client(monkeypatch)
    direct_calls: list[dict] = []

    async def _fake_direct(thread_id: str, text: str, user_id: str, role_id: int, screen_context: str = ""):
        direct_calls.append({"text": text, "screen_context": screen_context})
        yield "屏幕上的报错是网络连接失败，建议先检查网线。"

    async def _fake_screen(_user_id: str) -> str:
        return "前台窗口：「系统设置」（应用：设置）"

    async def _fake_visual(text: str, user_id: str) -> str:
        assert text == "屏幕上这个报错什么意思"
        assert user_id == _USER
        return "屏幕弹窗显示“网络连接失败”，下面有“重试”按钮"

    async def _boom_goal(*_args, **_kwargs) -> str | None:
        raise AssertionError("问屏幕内容的问句不应触发桌面动作")

    monkeypatch.setattr(voice_stream, "_direct_stream", _fake_direct)
    monkeypatch.setattr(voice_desktop_actions, "read_screen_context", _fake_screen)
    monkeypatch.setattr(voice_desktop_actions, "read_screen_visual_context", _fake_visual)
    monkeypatch.setattr(voice_desktop_actions, "run_desktop_goal", _boom_goal)

    events = _drive_text_turn(client, "屏幕上这个报错什么意思")
    finals = [e for e in events if e["type"] == "final"]
    assert [e["text"] for e in finals] == ["屏幕上的报错是网络连接失败，建议先检查网线。"]
    assert len(direct_calls) == 1
    assert "前台窗口：「系统设置」（应用：设置）" in direct_calls[0]["screen_context"]
    assert "当前屏幕画面：屏幕弹窗显示“网络连接失败”，下面有“重试”按钮" in direct_calls[0]["screen_context"]


def test_ws_desktop_command_with_visual_reference_passes_action_observation(monkeypatch) -> None:
    client = _make_ws_client(monkeypatch)
    goal_calls: list[dict] = []
    visual_calls: list[tuple[str, str]] = []

    async def _fake_direct(*_args, **_kwargs):
        yield "桌面操作不该走普通聊天。"

    async def _fake_screen(user_id: str) -> str:
        assert user_id == _USER
        return "前台窗口：「系统设置」（应用：设置）"

    async def _fake_action_visual(text: str, user_id: str) -> str:
        visual_calls.append((text, user_id))
        return "弹窗显示“网络连接失败”，右下角有“重试”按钮"

    async def _fake_goal(goal: str, *, user_id: str, observation: str = "") -> str:
        goal_calls.append({"goal": goal, "user_id": user_id, "observation": observation})
        return "好，我先看了一下屏幕上的报错，准备点“重试”。"

    monkeypatch.setattr(voice_stream, "_direct_stream", _fake_direct)
    monkeypatch.setattr(voice_desktop_actions, "read_screen_context", _fake_screen)
    monkeypatch.setattr(
        voice_desktop_actions, "read_screen_action_visual_context", _fake_action_visual
    )
    monkeypatch.setattr(voice_desktop_actions, "run_desktop_goal", _fake_goal)

    events = _drive_text_turn(client, "把屏幕上的报错复制下来")
    finals = [e for e in events if e["type"] == "final"]
    assert [e["text"] for e in finals] == ["好，我先看了一下屏幕上的报错，准备点“重试”。"]
    assert visual_calls == [("把屏幕上的报错复制下来", _USER)]
    assert len(goal_calls) == 1
    assert goal_calls[0]["goal"] == "把屏幕上的报错复制下来"
    assert "前台窗口：「系统设置」" in goal_calls[0]["observation"]
    assert "当前屏幕画面：弹窗显示“网络连接失败”，右下角有“重试”按钮" in goal_calls[0]["observation"]


def test_ws_deictic_click_passes_visual_action_observation(monkeypatch) -> None:
    client = _make_ws_client(monkeypatch)
    goal_calls: list[dict] = []

    async def _fake_direct(*_args, **_kwargs):
        yield "指代点击不该走普通聊天。"

    async def _fake_screen(user_id: str) -> str:
        assert user_id == _USER
        return "前台窗口：「设置」（应用：设置）\n可见控件：未读到可点名控件"

    async def _fake_action_visual(text: str, user_id: str) -> str:
        assert text == "点这个按钮"
        assert user_id == _USER
        return "屏幕中间偏右有蓝色“立即同步”按钮"

    async def _fake_goal(goal: str, *, user_id: str, observation: str = "") -> str:
        goal_calls.append({"goal": goal, "user_id": user_id, "observation": observation})
        return "好了，点了「立即同步」。"

    monkeypatch.setattr(voice_stream, "_direct_stream", _fake_direct)
    monkeypatch.setattr(voice_desktop_actions, "read_screen_context", _fake_screen)
    monkeypatch.setattr(
        voice_desktop_actions, "read_screen_action_visual_context", _fake_action_visual
    )
    monkeypatch.setattr(voice_desktop_actions, "run_desktop_goal", _fake_goal)

    events = _drive_text_turn(client, "点这个按钮")
    finals = [e for e in events if e["type"] == "final"]
    assert [e["text"] for e in finals] == ["好了，点了「立即同步」。"]
    assert len(goal_calls) == 1
    assert goal_calls[0]["goal"] == "点这个按钮"
    assert "前台窗口：「设置」" in goal_calls[0]["observation"]
    assert "当前屏幕画面：屏幕中间偏右有蓝色“立即同步”按钮" in goal_calls[0]["observation"]


def test_ws_named_screen_target_uses_visual_action_observation(monkeypatch) -> None:
    client = _make_ws_client(monkeypatch)
    visual_calls: list[str] = []
    goal_calls: list[dict] = []

    async def _fake_direct(*_args, **_kwargs):
        yield "具名按钮点击不该落到普通聊天。"

    async def _fake_screen(user_id: str) -> str:
        assert user_id == _USER
        return "前台窗口：「同步工具」（应用：浏览器）\n可见控件：未读到可点名控件"

    async def _fake_action_visual(text: str, user_id: str) -> str:
        assert user_id == _USER
        visual_calls.append(text)
        return "页面右下角有蓝色“立即同步”按钮，左边是“取消”"

    async def _fake_goal(goal: str, *, user_id: str, observation: str = "") -> str:
        goal_calls.append({"goal": goal, "user_id": user_id, "observation": observation})
        return "好了，点了「立即同步」。"

    monkeypatch.setattr(voice_stream, "_direct_stream", _fake_direct)
    monkeypatch.setattr(voice_desktop_actions, "read_screen_context", _fake_screen)
    monkeypatch.setattr(
        voice_desktop_actions, "read_screen_action_visual_context", _fake_action_visual
    )
    monkeypatch.setattr(voice_desktop_actions, "run_desktop_goal", _fake_goal)

    events = _drive_text_turn(client, "点立即同步")
    finals = [e for e in events if e["type"] == "final"]
    assert [e["text"] for e in finals] == ["好了，点了「立即同步」。"]
    assert visual_calls == ["点立即同步"]
    assert len(goal_calls) == 1
    assert "当前屏幕画面：页面右下角有蓝色“立即同步”按钮" in goal_calls[0]["observation"]


def test_ws_double_click_target_uses_visual_action_observation(monkeypatch) -> None:
    client = _make_ws_client(monkeypatch)
    goal_calls: list[dict] = []

    async def _fake_direct(*_args, **_kwargs):
        yield "双击不该走普通聊天。"

    async def _fake_screen(user_id: str) -> str:
        assert user_id == _USER
        return "前台窗口：「桌面」（应用：explorer）\n可见控件：未读到可点名控件"

    async def _fake_action_visual(text: str, user_id: str) -> str:
        assert text == "双击那个文件"
        assert user_id == _USER
        return "桌面左侧有“季度报告.xlsx”文件图标"

    async def _fake_goal(goal: str, *, user_id: str, observation: str = "") -> str:
        goal_calls.append({"goal": goal, "user_id": user_id, "observation": observation})
        return "好了，双击了「季度报告.xlsx」。"

    monkeypatch.setattr(voice_stream, "_direct_stream", _fake_direct)
    monkeypatch.setattr(voice_desktop_actions, "read_screen_context", _fake_screen)
    monkeypatch.setattr(
        voice_desktop_actions, "read_screen_action_visual_context", _fake_action_visual
    )
    monkeypatch.setattr(voice_desktop_actions, "run_desktop_goal", _fake_goal)

    events = _drive_text_turn(client, "双击那个文件")
    finals = [e for e in events if e["type"] == "final"]
    assert [e["text"] for e in finals] == ["好了，双击了「季度报告.xlsx」。"]
    assert len(goal_calls) == 1
    assert goal_calls[0]["goal"] == "双击那个文件"
    assert "当前屏幕画面：桌面左侧有“季度报告.xlsx”文件图标" in goal_calls[0]["observation"]


def test_ws_plain_chat_keeps_four_arg_direct_call_and_skips_screen(monkeypatch) -> None:
    client = _make_ws_client(monkeypatch)
    direct_calls: list[str] = []
    screen_called: list[str] = []

    async def _strict_four_arg_direct(thread_id: str, text: str, user_id: str, role_id: int):
        direct_calls.append(text)
        yield "你好，我是小汇。"

    async def _boom_screen(_user_id: str) -> str:
        screen_called.append("called")
        raise AssertionError("闲聊不应读屏")

    async def _boom_goal(*_args, **_kwargs) -> str | None:
        raise AssertionError("闲聊不应触发桌面操作")

    monkeypatch.setattr(voice_stream, "_direct_stream", _strict_four_arg_direct)
    monkeypatch.setattr(voice_desktop_actions, "read_screen_context", _boom_screen)
    monkeypatch.setattr(voice_desktop_actions, "run_desktop_goal", _boom_goal)

    events = _drive_text_turn(client, "你好")
    finals = [e for e in events if e["type"] == "final"]
    assert [e["text"] for e in finals] == ["你好，我是小汇。"]
    assert direct_calls == ["你好"]
    assert screen_called == []


def test_ws_desktop_goal_not_desktop_falls_back_to_chat_with_context(monkeypatch) -> None:
    client = _make_ws_client(monkeypatch)
    direct_calls: list[dict] = []

    async def _fake_direct(thread_id: str, text: str, user_id: str, role_id: int, screen_context: str = ""):
        direct_calls.append({"text": text, "screen_context": screen_context})
        yield "那咱们聊聊别的。"

    async def _fake_screen(_user_id: str) -> str:
        return "前台窗口：「记事本」（应用：记事本）"

    async def _fake_goal(_goal: str, **_kwargs) -> str | None:
        return None

    monkeypatch.setattr(voice_stream, "_direct_stream", _fake_direct)
    monkeypatch.setattr(voice_desktop_actions, "read_screen_context", _fake_screen)
    monkeypatch.setattr(voice_desktop_actions, "run_desktop_goal", _fake_goal)

    events = _drive_text_turn(client, "帮我打开一下这个")
    finals = [e for e in events if e["type"] == "final"]
    assert [e["text"] for e in finals] == ["那咱们聊聊别的。"]
    assert events[-1]["type"] == "turn_end"
    assert len(direct_calls) == 1
    assert direct_calls[0]["text"] == "帮我打开一下这个"
    assert "前台窗口" in direct_calls[0]["screen_context"]


def test_ws_desktop_failure_speaks_plain_reason(monkeypatch) -> None:
    client = _make_ws_client(monkeypatch)

    async def _fake_direct(*_args, **_kwargs):
        yield "不该走这里"

    async def _fake_screen(_user_id: str) -> str:
        return ""

    async def _fake_goal(_goal: str, **_kwargs) -> str | None:
        return "你刚接管了鼠标或键盘，我先停手；弄完说“继续”。"

    monkeypatch.setattr(voice_stream, "_direct_stream", _fake_direct)
    monkeypatch.setattr(voice_desktop_actions, "read_screen_context", _fake_screen)
    monkeypatch.setattr(voice_desktop_actions, "run_desktop_goal", _fake_goal)

    events = _drive_text_turn(client, "点击确定")
    finals = [e for e in events if e["type"] == "final"]
    assert [e["text"] for e in finals] == ["你刚接管了鼠标或键盘，我先停手；弄完说“继续”。"]
    assert events[-1]["type"] == "turn_end"


def test_ws_desktop_command_waits_on_screen_read_failure_without_crashing(monkeypatch) -> None:
    client = _make_ws_client(monkeypatch)
    observed: list[str] = []

    async def _fake_direct(*_args, **_kwargs):
        yield "不该走这里"

    async def _fake_screen(_user_id: str) -> str:
        return ""

    async def _fake_goal(_goal: str, *, user_id: str, observation: str = "") -> str:
        observed.append(observation)
        return "好了，打开了「记事本」。"

    monkeypatch.setattr(voice_stream, "_direct_stream", _fake_direct)
    monkeypatch.setattr(voice_desktop_actions, "read_screen_context", _fake_screen)
    monkeypatch.setattr(voice_desktop_actions, "run_desktop_goal", _fake_goal)

    events = _drive_text_turn(client, "打开记事本")
    finals = [e for e in events if e["type"] == "final"]
    assert [e["text"] for e in finals] == ["好了，打开了「记事本」。"]
    assert observed == [""]
    assert events[-1]["type"] == "turn_end"


def test_contextual_click_commands_recognize_common_and_visible_targets() -> None:
    context = (
        "前台窗口：「无标题 - 记事本」（应用：记事本）\n"
        "可见控件（序号对应 click_index）：1:按钮「确定」；2:按钮「取消」；3:按钮「提交订单」"
    )
    assert voice_desktop_actions.looks_like_desktop_command("点确定")
    assert voice_desktop_actions.looks_like_desktop_command("再点一下取消")
    assert voice_desktop_actions.looks_like_desktop_command("点提交订单", context)
    assert voice_desktop_actions.looks_like_desktop_command("点提交订单")
    assert voice_desktop_actions.needs_screen_context("点提交订单")
    assert voice_desktop_actions._needs_visual_action_observation("点提交订单")
    assert voice_desktop_actions.looks_like_desktop_command("点立即同步")
    assert voice_desktop_actions.looks_like_desktop_command("点击蓝色的立即同步按钮")
    assert voice_desktop_actions._needs_visual_action_observation("点立即同步")
    assert voice_desktop_actions._needs_visual_action_observation("点击蓝色的立即同步按钮")
    assert voice_desktop_actions.looks_like_desktop_command("点开任务管理器")
    assert not voice_desktop_actions._needs_visual_action_observation("点开任务管理器")
    assert not voice_desktop_actions.looks_like_desktop_command("点一份外卖")
    assert not voice_desktop_actions.looks_like_desktop_command("点两杯奶茶")
    assert not voice_desktop_actions._needs_visual_action_observation("点一份外卖")
    assert not voice_desktop_actions.needs_screen_context("点一份外卖")
    assert voice_desktop_actions.looks_like_desktop_command("点它", context)
    assert not voice_desktop_actions.looks_like_desktop_command("点它")
    assert voice_desktop_actions.looks_like_desktop_command("点这个按钮", context)
    assert not voice_desktop_actions.looks_like_desktop_command("点这个按钮")
    assert voice_desktop_actions.needs_screen_context("点这个按钮")
    assert voice_desktop_actions._needs_visual_action_observation("点这个按钮")
    assert voice_desktop_actions.looks_like_desktop_command("选第二个", context)
    assert not voice_desktop_actions.looks_like_desktop_command("选第二个")
    assert not voice_desktop_actions.looks_like_desktop_command(
        "点外卖",
        "前台窗口：「美团外卖」（应用：浏览器）\n可见控件（序号对应 click_index）：1:按钮「买单」",
    )
    assert not voice_desktop_actions.looks_like_desktop_command("点外卖")
    assert voice_desktop_actions.needs_screen_context("点确定")
    assert voice_desktop_actions.needs_screen_context("点它")
    assert not voice_desktop_actions.needs_screen_context("点外卖")


def test_screen_context_cache_ttl_expiry_and_clear() -> None:
    now = [100.0]
    cache = voice_desktop_actions.ScreenContextCache(ttl_s=4.0, clock=lambda: now[0])
    assert cache.get() == ""
    cache.set("前台窗口：「记事本」")
    assert cache.get() == "前台窗口：「记事本」"
    now[0] = 104.0
    assert cache.get() == "前台窗口：「记事本」"
    now[0] = 104.1
    assert cache.get() == ""
    cache.set("新摘要")
    cache.clear()
    assert cache.get() == ""



def test_describe_screen_change_window_switch_and_control_diff() -> None:
    old_window = (
        "前台窗口：「无标题 - 记事本」（应用：记事本）\n"
        "可见控件（序号对应 click_index）：1:按钮「确定」；2:按钮「取消」"
    )
    new_window = "前台窗口：「另存为」（应用：记事本）\n可见控件（序号对应 click_index）：1:按钮「保存」"
    assert voice_desktop_actions.describe_screen_change(old_window, new_window) == (
        "前台窗口从「无标题 - 记事本」（记事本）切到「另存为」（记事本）"
    )
    changed_controls = (
        "前台窗口：「无标题 - 记事本」（应用：记事本）\n"
        "可见控件（序号对应 click_index）：1:按钮「确定」；2:按钮「保存」；3:按钮「更多」"
    )
    note = voice_desktop_actions.describe_screen_change(old_window, changed_controls)
    assert note == "同一窗口里新增控件「保存」「更多」，少了控件「取消」"
    assert voice_desktop_actions.describe_screen_change(old_window, old_window) == ""
    assert voice_desktop_actions.describe_screen_change("", old_window) == ""


def test_screen_context_cache_keeps_recent_change_then_expires() -> None:
    now = [0.0]
    cache = voice_desktop_actions.ScreenContextCache(
        ttl_s=4.0, clock=lambda: now[0], change_ttl_s=12.0
    )
    first = "前台窗口：「记事本」（应用：记事本）\n可见控件：1:按钮「确定」"
    second = "前台窗口：「另存为」（应用：记事本）\n可见控件：1:按钮「保存」"
    cache.set(first)
    assert cache.get_with_change() == first
    assert cache.get_change() == ""
    now[0] = 1.0
    cache.set(second)
    combined = cache.get_with_change()
    assert combined.startswith(second)
    assert "最近变化：前台窗口从「记事本」（记事本）切到「另存为」（记事本）" in combined
    now[0] = 5.0
    cache.set(second)
    assert "最近变化：" in cache.get_with_change()
    now[0] = 14.0
    cache.set(second)
    assert cache.get_with_change() == second
    assert cache.get_change() == ""
    cache.clear()
    assert cache.get_with_change() == "" and cache.get_change() == ""

def test_resolve_screen_context_reuses_cache_and_refreshes_after_clear(monkeypatch) -> None:
    calls: list[str] = []

    async def fake_read(user_id: str) -> str:
        calls.append(user_id)
        return f"屏幕摘要第{len(calls)}次"

    monkeypatch.setattr(voice_desktop_actions, "read_screen_context", fake_read)
    now = [0.0]
    cache = voice_desktop_actions.ScreenContextCache(ttl_s=4.0, clock=lambda: now[0])

    first = asyncio.run(
        voice_desktop_actions.resolve_screen_context("我屏幕上现在是什么窗口", _USER, cache)
    )
    second = asyncio.run(voice_desktop_actions.resolve_screen_context("点确定", _USER, cache))
    assert first == "屏幕摘要第1次"
    assert second == first
    assert calls == [_USER]

    cache.clear()
    third = asyncio.run(voice_desktop_actions.resolve_screen_context("点取消", _USER, cache))
    assert third == "屏幕摘要第2次"
    assert calls == [_USER, _USER]

    now[0] = 20.0
    fourth = asyncio.run(
        voice_desktop_actions.resolve_screen_context("再点一下确定", _USER, cache)
    )
    assert fourth == "屏幕摘要第3次"
    assert calls == [_USER, _USER, _USER]
    assert asyncio.run(voice_desktop_actions.resolve_screen_context("你好", _USER, cache)) == ""
    assert calls == [_USER, _USER, _USER]


def test_resolve_screen_context_empty_read_clears_stale_cache(monkeypatch) -> None:
    async def empty_read(_user_id: str) -> str:
        return ""

    monkeypatch.setattr(voice_desktop_actions, "read_screen_context", empty_read)
    cache = voice_desktop_actions.ScreenContextCache(ttl_s=30.0)
    cache.set("旧窗口摘要")
    assert asyncio.run(voice_desktop_actions.resolve_screen_context("点确定", _USER, cache, force=True)) == ""
    assert cache.get() == ""


def test_visual_screen_question_detection_positive_and_negative() -> None:
    for text in (
        "看看我的屏幕上写了什么",
        "屏幕上这个报错什么意思",
        "这个报错啥意思",
        "帮我看看这个窗口里的提示",
        "看一下我的屏幕",
        "看看屏幕上有什么",
        "这个按钮是干什么的",
        "屏幕中间那个数字是多少",
        "右下角几点",
        "这个按钮怎么用",
    ):
        assert voice_desktop_actions.needs_screen_context(text), text
        assert voice_desktop_actions._needs_visual_screen_context(text), text
    for text in (
        "我屏幕上现在是什么窗口",
        "把记事本最小化",
        "点确定",
        "帮我写一篇关于春天的作文",
        "看看所有屏幕",
        "这个文件怎么用",
    ):
        assert not voice_desktop_actions._needs_visual_screen_context(text), text


def test_requested_display_index_parses_single_explicit_screen_only() -> None:
    assert voice_desktop_actions._requested_display_index("第二块屏幕上写的什么") == 1
    assert voice_desktop_actions._requested_display_index("看看第二块屏幕") == 1
    assert voice_desktop_actions._requested_display_index("第2个显示器显示什么") == 1
    assert voice_desktop_actions._requested_display_index("2号屏上有什么") == 1
    assert voice_desktop_actions._requested_display_index("主屏幕上打开了什么") == 0
    assert voice_desktop_actions._requested_display_index("第一块屏幕写的什么") == 0
    assert voice_desktop_actions._requested_display_index("第五块屏幕上有什么") == 4
    assert voice_desktop_actions._requested_display_index("第16块屏幕显示什么") == 15
    assert voice_desktop_actions._requested_display_index("16号屏上有什么") == 15
    assert voice_desktop_actions._requested_display_index("屏幕上写的什么") is None
    assert voice_desktop_actions._requested_display_index("看看所有屏幕") is None
    assert voice_desktop_actions._requested_display_index("同时看两块屏") is None
    assert (
        voice_desktop_actions._requested_display_index("第二块屏和第3块屏分别显示什么")
        is None
    )
    assert voice_desktop_actions._needs_visual_screen_context("看看第二块屏幕上写的什么")
    assert voice_desktop_actions._needs_visual_screen_context("看看第二块屏幕")
    assert not voice_desktop_actions._wants_all_displays("屏幕上写的什么")
    assert not voice_desktop_actions._wants_all_displays("两个窗口分别显示什么")
    assert not voice_desktop_actions._wants_all_displays("第二块屏幕上写的什么")
    assert voice_desktop_actions._wants_all_displays("两块屏幕上分别显示什么")
    assert voice_desktop_actions._wants_all_displays("两个显示器分别显示什么")
    assert voice_desktop_actions._wants_all_displays("所有屏幕上写了什么")
    assert voice_desktop_actions._wants_all_displays("五块屏幕上分别显示什么")
    assert voice_desktop_actions._wants_all_displays("同时看六个屏幕")
    assert voice_desktop_actions._wants_all_displays("十六块屏都显示什么")
    assert voice_desktop_actions._needs_visual_screen_context("两块屏幕上分别显示什么")
    assert voice_desktop_actions._needs_visual_screen_context("两个显示器分别显示什么")


def test_read_screen_visual_context_uses_local_ocr_when_vision_has_no_image(
    monkeypatch,
) -> None:
    from app.services import mcp_server
    from app.services.sag2_lexical import ocr_text
    from app.services.tool_image_delivery import reset_image_stash

    reset_image_stash()
    cid = _stash_fake_screen_image(_data_url_png(320, 180, (245, 245, 245)))
    calls: list[dict] = []

    async def fake_observe(arguments: dict) -> dict:
        calls.append(dict(arguments))
        return {"ok": True, "image": {"content_id": cid}}

    async def fail_vision(_arguments: dict) -> dict:
        raise AssertionError("本地 OCR 已读出屏幕文字时不应再调用不可用的视觉模型")

    def fake_ocr(_raw: bytes):
        return "计划任务列表；磁盘余量充足", "rapidocr", ""

    monkeypatch.setattr(mcp_server, "_tool_desktop_observe", fake_observe)
    monkeypatch.setattr(mcp_server, "_tool_vision_analyze", fail_vision)
    monkeypatch.setattr(ocr_text, "_ocr_bytes", fake_ocr)
    summary = asyncio.run(
        voice_desktop_actions.read_screen_visual_context("屏幕上写的什么", _USER)
    )
    assert "计划任务列表" in summary
    assert "磁盘余量充足" in summary


def test_read_screen_visual_context_targets_requested_display(monkeypatch) -> None:
    from app.services import mcp_server
    from app.services.tool_image_delivery import reset_image_stash

    reset_image_stash()
    cid = _stash_fake_screen_image("data:image/png;base64,DISPLAY2")
    observe_calls: list[dict] = []

    async def fake_observe(arguments: dict) -> dict:
        observe_calls.append(dict(arguments))
        return {"ok": True, "image": {"content_id": cid}}

    async def fake_vision(_arguments: dict) -> dict:
        return {"ok": True, "analysis": "第二块屏显示着任务管理器"}

    monkeypatch.setattr(mcp_server, "_tool_desktop_observe", fake_observe)
    monkeypatch.setattr(mcp_server, "_tool_vision_analyze", fake_vision)
    summary = asyncio.run(
        voice_desktop_actions.read_screen_visual_context("第二块屏幕上写的什么", _USER)
    )
    assert summary == "第二块屏显示着任务管理器"
    assert observe_calls[0]["displayIndices"] == [1]
    assert observe_calls[0]["includeWindow"] is False

    asyncio.run(voice_desktop_actions.read_screen_visual_context("屏幕上写的什么", _USER))
    assert "displayIndices" not in observe_calls[1]


def test_read_screen_visual_context_uses_mosaic_for_multi_screen_question(monkeypatch) -> None:
    from app.services import mcp_server
    from app.services.tool_image_delivery import reset_image_stash

    reset_image_stash()
    cid0 = _stash_fake_screen_image(_tiny_png_data_url((30, 80, 180)))
    cid1 = _stash_fake_screen_image(_tiny_png_data_url((180, 70, 30)))
    observe_calls: list[dict] = []
    vision_calls: list[dict] = []

    async def fake_observe(arguments: dict) -> dict:
        observe_calls.append(dict(arguments))
        return {
            "ok": True,
            "multiDisplay": True,
            "screens": [
                {"displayIndex": 0, "ok": True, "image": {"content_id": cid0}},
                {"displayIndex": 1, "ok": True, "image": {"content_id": cid1}},
            ],
        }

    async def fake_vision(arguments: dict) -> dict:
        vision_calls.append(dict(arguments))
        return {"ok": True, "analysis": "第1块屏显示浏览器；第2块屏显示表格。"}

    monkeypatch.setattr(mcp_server, "_tool_desktop_observe", fake_observe)
    monkeypatch.setattr(mcp_server, "_tool_vision_analyze", fake_vision)
    summary = asyncio.run(
        voice_desktop_actions.read_screen_visual_context("两块屏幕上分别显示什么", _USER)
    )
    assert summary == "第1块屏显示浏览器；第2块屏显示表格"
    assert observe_calls[0].get("allDisplays") is True
    assert "displayIndices" not in observe_calls[0]
    assert len(vision_calls) == 1
    assert "两块屏幕上分别显示什么" in vision_calls[0]["task"]
    assert "多块 Windows 显示器" in vision_calls[0]["task"]
    assert vision_calls[0]["image_url"].startswith("data:image/png;base64,")


def test_read_screen_visual_context_all_displays_single_monitor_falls_back_to_its_image(
    monkeypatch,
) -> None:
    from app.services import mcp_server
    from app.services.tool_image_delivery import reset_image_stash

    reset_image_stash()
    cid = _stash_fake_screen_image(_tiny_png_data_url((40, 120, 200)))
    observe_calls: list[dict] = []
    vision_calls: list[dict] = []

    async def fake_observe(arguments: dict) -> dict:
        observe_calls.append(dict(arguments))
        return {
            "ok": True,
            "multiDisplay": False,
            "screens": [
                {"displayIndex": 0, "ok": True, "image": {"content_id": cid}},
            ],
        }

    async def fake_vision(arguments: dict) -> dict:
        vision_calls.append(dict(arguments))
        return {"ok": True, "analysis": "当前只有一块屏幕，显示的是浏览器页面。"}

    monkeypatch.setattr(mcp_server, "_tool_desktop_observe", fake_observe)
    monkeypatch.setattr(mcp_server, "_tool_vision_analyze", fake_vision)
    summary = asyncio.run(
        voice_desktop_actions.read_screen_visual_context("所有屏幕上写了什么", _USER)
    )
    assert summary == "当前只有一块屏幕，显示的是浏览器页面"
    assert observe_calls[0].get("allDisplays") is True
    assert len(vision_calls) == 1
    assert vision_calls[0]["image_url"].startswith("data:image/png;base64,")
    assert "多块 Windows 显示器" not in vision_calls[0]["task"]
    assert "所有屏幕上写了什么" in vision_calls[0]["task"]


def test_read_screen_visual_context_uses_targeted_vision_prompt(monkeypatch) -> None:
    from app.services import agent_security_prefs, mcp_server
    from app.services.tool_image_delivery import reset_image_stash

    reset_image_stash()
    cid = _stash_fake_screen_image("data:image/png;base64,VISUAL0")
    observe_calls: list[tuple[dict, str]] = []
    vision_calls: list[tuple[dict, str]] = []

    async def fake_observe(arguments: dict) -> dict:
        observe_calls.append(
            (dict(arguments), agent_security_prefs.current_security_principal())
        )
        return {"ok": True, "image": {"content_id": cid}}

    async def fake_vision(arguments: dict) -> dict:
        vision_calls.append(
            (dict(arguments), agent_security_prefs.current_security_principal())
        )
        return {"ok": True, "analysis": "屏幕上显示报错“网络连接失败”，请检查网线。"}

    monkeypatch.setattr(mcp_server, "_tool_desktop_observe", fake_observe)
    monkeypatch.setattr(mcp_server, "_tool_vision_analyze", fake_vision)
    summary = asyncio.run(
        voice_desktop_actions.read_screen_visual_context("屏幕上这个报错什么意思", _USER2)
    )
    assert summary == "屏幕上显示报错“网络连接失败”，请检查网线"
    assert observe_calls == [
        ({"includeWindow": False, "maxWidth": 1280, "timeout": 4000}, _USER2)
    ]
    assert len(vision_calls) == 1
    arguments, principal = vision_calls[0]
    assert arguments["image_url"] == "data:image/png;base64,VISUAL0"
    assert "Windows 电脑屏幕截图" in arguments["task"]
    assert "屏幕上这个报错什么意思" in arguments["task"]
    assert principal == _USER2


def test_read_screen_visual_context_offline_or_failed_is_empty(monkeypatch) -> None:
    from app.services import mcp_server

    async def offline_observe(_arguments: dict) -> dict:
        return {"ok": False, "errorCode": "TARGET_NOT_CONNECTED"}

    async def boom_vision(_arguments: dict) -> dict:
        raise AssertionError("没拿到截图时不应调用视觉模型")

    monkeypatch.setattr(mcp_server, "_tool_desktop_observe", offline_observe)
    monkeypatch.setattr(mcp_server, "_tool_vision_analyze", boom_vision)
    assert asyncio.run(voice_desktop_actions.read_screen_visual_context("屏幕上报错", _USER)) == ""


def test_resolve_screen_context_visual_question_bypasses_cache_and_merges_summary(monkeypatch) -> None:
    calls: list[tuple] = []

    async def fake_read(user_id: str) -> str:
        calls.append(("read", user_id))
        return "前台窗口：「记事本」（应用：记事本）"

    async def fake_visual(text: str, user_id: str) -> str:
        calls.append(("visual", text, user_id))
        return "记事本里写着明天九点开会"

    monkeypatch.setattr(voice_desktop_actions, "read_screen_context", fake_read)
    monkeypatch.setattr(voice_desktop_actions, "read_screen_visual_context", fake_visual)
    cache = voice_desktop_actions.ScreenContextCache(ttl_s=30.0)
    cache.set("旧窗口摘要")
    result = asyncio.run(
        voice_desktop_actions.resolve_screen_context("屏幕上写的什么", _USER, cache)
    )
    assert result == "前台窗口：「记事本」（应用：记事本）\n当前屏幕画面：记事本里写着明天九点开会"
    assert calls == [("read", _USER), ("visual", "屏幕上写的什么", _USER)]
    # 同一会话里紧跟着的桌面操作可以复用刚合并的屏幕摘要,不再重复读屏
    assert asyncio.run(voice_desktop_actions.resolve_screen_context("点确定", _USER, cache)) == result
    assert len(calls) == 2


def test_resolve_screen_context_visual_failure_reports_unavailable_clears_cache(monkeypatch) -> None:
    async def empty_read(_user_id: str) -> str:
        return ""

    async def no_visual(_text: str, _user_id: str) -> str:
        return ""

    monkeypatch.setattr(voice_desktop_actions, "read_screen_context", empty_read)
    monkeypatch.setattr(voice_desktop_actions, "read_screen_visual_context", no_visual)
    cache = voice_desktop_actions.ScreenContextCache(ttl_s=30.0)
    cache.set("旧窗口摘要")
    result = asyncio.run(
        voice_desktop_actions.resolve_screen_context("屏幕上这个报错什么意思", _USER, cache)
    )
    assert "当前读不到屏幕画面" in result
    assert cache.get() == ""


def test_visual_action_observation_detection_positive_and_negative() -> None:
    for text in (
        "把屏幕上的报错复制下来",
        "点击弹窗里的重试按钮",
        "把屏幕上这个窗口关掉",
        "点一下屏幕上写着重试的按钮",
        "点这个按钮",
        "点一下那个选项",
        "选第二个",
        "点它",
        "点提交订单",
        "点击立即同步",
        "点蓝色的立即同步按钮",
        "双击那个文件",
        "双击它",
        "右键点击桌面空白处",
        "把那个文件拖到回收站",
        "把桌面上的文件拖到回收站",
        "删除桌面上的旧文件",
        "把屏幕上的报错圈一下",
    ):
        assert voice_desktop_actions.needs_screen_context(text), text
        assert voice_desktop_actions._needs_visual_action_observation(text), text
        assert not voice_desktop_actions._needs_visual_screen_context(text), text
    for text in (
        "点确定",
        "把记事本最小化",
        "在搜索框输入春天",
        "屏幕上这个报错什么意思",
        "看看所有屏幕",
        "点外卖",
        "点一份外卖",
        "点两杯奶茶",
        "点开任务管理器",
        "双击打开",
        "删除聊天记录",
        # 应用启动与窗口切换走确定性通道,不截屏 OCR。
        "打开记事本",
        "打开此电脑",
        "启动画图",
        "切到浏览器",
        "切到记事本窗口",
        "切回浏览器",
        # 对当前焦点直接键入文字复用 keyboard_type,不截屏 OCR。
        "输入你好",
        "帮我输入 hello world",
        "type hello",
        # 剪贴板读写口令直接复用 clipboard_get / clipboard_set,不截屏 OCR。
        "看看剪贴板里有什么",
        "把你好复制到剪贴板",
        # 媒体与系统音量口令复用 keyboard_press 媒体键,不截屏 OCR。
        "大点声",
        "小方，把音量调小",
        "下一首",
        "静音",
        "播放/暂停",
        # 常用系统快捷键与清除屏幕标注同样走确定性通道,不截屏 OCR。
        "锁屏",
        "打开任务管理器",
        "打开设置",
        "剪贴板历史",
        "清除标注",
        # 相对位置/相对位移鼠标移动已走确定性通道(读布局或直接相对位移,不截屏 OCR)。
        "把鼠标移到右上角",
        "把鼠标放到屏幕中间",
        "把鼠标移到屏幕中间然后点击",
        "鼠标往右上角移50像素",
        "鼠标往屏幕右上角移50像素",
        "鼠标往右上角移一点",
        "鼠标往屏幕右边挪一点",
        "把鼠标回到屏幕中间",
        "鼠标向右移动50像素",
        "把鼠标往左上挪一点",
        # 无鼠标主语的绝对定位口令走同一锚点通道，不截屏 OCR。
        "移到屏幕中间",
        "移动到屏幕中间",
        "挪到屏幕中间",
        "请移到屏幕中间",
        "回到屏幕中间",
        "移动到主屏中间",
        "移到屏幕中间然后点击",
        "把鼠标放在屏幕中间",
        # 纯滚轮口令直接复用 mouse_scroll，不截屏 OCR。
        "向下滚动 3 格",
        "帮我往下滚一屏",
        "向上滚两下",
        "滚轮往下滚",
        "向左滚动3行",
        "把鼠标滚轮往上滚五格",
        "往下滚一点",
        "滚下去",
        # 相对拖拽和屏幕锚点拖拽直接复用 mouse_drag，不截屏 OCR。
        "鼠标向右拖100像素",
        "把鼠标向右拖 100 像素",
        "按住右键把鼠标向右拖 50 像素",
        "向右拖动50像素",
        "鼠标往左上角拖50像素",
        "鼠标向下拖一点",
        "从屏幕左上角拖到右下角",
        "把鼠标从屏幕中间拖到右上角",
        "按住左键从屏幕中间拖到右下角",
        "用右键从屏幕左边拖到屏幕右边",
        "在副屏从左上角拖到右下角",
        # 无鼠标主语的屏幕锚点点击同样走确定性通道，不再截屏 OCR。
        "点击屏幕中间",
        "双击屏幕中间",
        "右键点击屏幕中间",
        "在屏幕中间点一下",
        "屏幕中间双击",
        "在屏幕左上角右键",
        "帮我在屏幕中间点击一下",
        "能帮我点击屏幕中间吗",
        "在副屏右边双击",
        # 悬停/停靠到屏幕锚点只移动鼠标不点击，同样走确定性通道。
        "鼠标悬停在右上角",
        "鼠标悬停在屏幕右上角",
        "把鼠标停在屏幕中间",
        "鼠标停在屏幕中心",
        "鼠标移过去停在屏幕右边",
        "鼠标移到屏幕中间停一下",
        "鼠标移到屏幕右上角悬停",
        "让鼠标在屏幕中间停一下",
        "悬停在屏幕中间",
        "停在屏幕中心",
        # 中键点击、三击和明确两次点击也走同一锚点通道，不截屏 OCR。
        "中键点击屏幕中间",
        "用中键点击屏幕中间",
        "鼠标中键点击屏幕中间",
        "中键双击屏幕中间",
        "点击屏幕中间两次",
        "连续点击屏幕中间两次",
        "屏幕中间单击两下",
        "屏幕中间三击",
        "右键三击屏幕中间",
        "用左键点击屏幕中间一次",
        "屏幕中间点左键两下",
        "右击屏幕中间两次",
        "点击屏幕中间鼠标左键两次",
        "屏幕中间鼠标中键点两下",
        # 纯键盘快捷键与常用编辑/浏览器别名直接复用 keyboard_press / keyboard_hotkey，不截屏 OCR。
        "复制",
        "帮我复制一下",
        "粘贴",
        "保存",
        "撤销一下",
        "重做",
        "全选",
        "剪切",
        "刷新",
        "强制刷新",
        "全屏",
        "退出全屏",
        "放大",
        "缩小",
        "默认大小",
        "后退",
        "前进",
        "新标签页",
        "下一个标签页",
        "切换到第 3 个标签页",
        "最后一个标签页",
        "切换窗口",
        "任务视图",
        "左半屏",
        "回车",
        "按回车",
        "按一下空格",
        "按Esc",
        "按F5",
        "按 F12",
        "按 Ctrl+C",
        "按一下 ctrl+c",
        "Ctrl+C",
        "Control+C",
        "按Ctrl加C",
        "快捷键 Shift+Ctrl+S",
        "Shift+Ctrl+S",
        "按Ctrl加号",
        "Ctrl加号",
        "回到顶部",
        "上一页",
        "往上翻一页",
        "粘贴纯文本",
        # 纯当前窗口口令直接复用既有窗口动作，不截屏 OCR。
        "最大化",
        "把窗口最大化",
        "最小化",
        "把窗口最小化",
        "退出最大化",
        "把窗口置顶",
        "取消置顶",
        "别把窗口置顶了",
        "显示桌面",
        "窗口居中",
        "把当前窗口放到屏幕中间",
        "把窗口靠左",
        "把窗口贴到屏幕顶部",
        "把窗口放到屏幕左上角",
        "把窗口移到主屏",
        "把窗口移到下一块屏幕",
        "把窗口移到左边屏幕",
        "把窗口移到第3块屏",
        "把窗口向右移100像素",
        "把窗口变宽100像素",
        "把窗口高度增加50像素",
        "把窗口宽度调到1000像素",
        "关闭当前窗口",
    ):
        assert not voice_desktop_actions._needs_visual_action_observation(text), text


def test_read_screen_action_visual_context_uses_action_vision_prompt(monkeypatch) -> None:
    from app.services import agent_security_prefs, mcp_server
    from app.services.tool_image_delivery import reset_image_stash

    reset_image_stash()
    cid = _stash_fake_screen_image("data:image/png;base64,ACTION0")
    vision_calls: list[tuple[dict, str]] = []

    async def fake_observe(_arguments: dict) -> dict:
        return {"ok": True, "image": {"content_id": cid}}

    async def fake_vision(arguments: dict) -> dict:
        vision_calls.append(
            (dict(arguments), agent_security_prefs.current_security_principal())
        )
        return {"ok": True, "analysis": "弹窗显示“网络连接失败”，右下角有“重试”按钮。"}

    monkeypatch.setattr(mcp_server, "_tool_desktop_observe", fake_observe)
    monkeypatch.setattr(mcp_server, "_tool_vision_analyze", fake_vision)
    summary = asyncio.run(
        voice_desktop_actions.read_screen_action_visual_context(
            "把屏幕上的报错复制下来", _USER2
        )
    )
    assert summary == "弹窗显示“网络连接失败”，右下角有“重试”按钮"
    assert len(vision_calls) == 1
    arguments, principal = vision_calls[0]
    assert arguments["image_url"] == "data:image/png;base64,ACTION0"
    assert "Windows 电脑屏幕截图" in arguments["task"]
    assert "把屏幕上的报错复制下来" in arguments["task"]
    assert "供后续桌面操作参考" in arguments["task"]
    assert "不要执行操作" in arguments["task"]
    assert principal == _USER2


def test_resolve_screen_context_action_with_visual_reference_merges_and_caches(monkeypatch) -> None:
    calls: list[tuple] = []

    async def fake_read(user_id: str) -> str:
        calls.append(("read", user_id))
        return "前台窗口：「系统设置」（应用：设置）"

    async def fake_action_visual(text: str, user_id: str) -> str:
        calls.append(("action_visual", text, user_id))
        return "弹窗显示“网络连接失败”，右下角有“重试”按钮"

    monkeypatch.setattr(voice_desktop_actions, "read_screen_context", fake_read)
    monkeypatch.setattr(
        voice_desktop_actions, "read_screen_action_visual_context", fake_action_visual
    )
    cache = voice_desktop_actions.ScreenContextCache(ttl_s=30.0)
    result = asyncio.run(
        voice_desktop_actions.resolve_screen_context("把屏幕上的报错复制下来", _USER, cache)
    )
    assert result == (
        "前台窗口：「系统设置」（应用：设置）\n"
        "当前屏幕画面：弹窗显示“网络连接失败”，右下角有“重试”按钮"
    )
    assert calls == [("read", _USER), ("action_visual", "把屏幕上的报错复制下来", _USER)]
    # 紧跟的普通点击指令可复用上一句刚合并的视觉观察，不再重复截图
    assert asyncio.run(voice_desktop_actions.resolve_screen_context("点确定", _USER, cache)) == result
    assert len(calls) == 2


def test_resolve_screen_context_runs_window_read_and_visual_in_parallel(monkeypatch) -> None:
    async def scenario() -> None:
        started: set[str] = set()
        release = asyncio.Event()

        async def fake_read(_user_id: str) -> str:
            started.add("read")
            await asyncio.wait_for(release.wait(), timeout=0.6)
            return "前台窗口：「系统设置」（应用：设置）"

        async def fake_visual(_text: str, _user_id: str) -> str:
            started.add("visual")
            release.set()
            return "屏幕中间有蓝色“继续同步”按钮"

        monkeypatch.setattr(voice_desktop_actions, "read_screen_context", fake_read)
        monkeypatch.setattr(
            voice_desktop_actions, "read_screen_visual_context", fake_visual
        )
        result = await voice_desktop_actions.resolve_screen_context(
            "屏幕上这个报错什么意思", _USER
        )
        assert started == {"read", "visual"}
        assert result == (
            "前台窗口：「系统设置」（应用：设置）\n"
            "当前屏幕画面：屏幕中间有蓝色“继续同步”按钮"
        )

    asyncio.run(scenario())


def test_resolve_screen_context_isolates_window_and_visual_errors(monkeypatch) -> None:
    async def broken_read(_user_id: str) -> str:
        raise RuntimeError("窗口读取异常")

    async def good_visual(_text: str, _user_id: str) -> str:
        return "截图里显示“同步完成”提示"

    monkeypatch.setattr(voice_desktop_actions, "read_screen_context", broken_read)
    monkeypatch.setattr(voice_desktop_actions, "read_screen_visual_context", good_visual)
    result = asyncio.run(
        voice_desktop_actions.resolve_screen_context("屏幕上这个报错什么意思", _USER)
    )
    assert result == "当前屏幕画面：截图里显示“同步完成”提示"

    async def good_read(_user_id: str) -> str:
        return "前台窗口：「记事本」（应用：记事本）"

    async def broken_action_visual(_text: str, _user_id: str) -> str:
        raise RuntimeError("视觉理解异常")

    monkeypatch.setattr(voice_desktop_actions, "read_screen_context", good_read)
    monkeypatch.setattr(
        voice_desktop_actions, "read_screen_action_visual_context", broken_action_visual
    )
    action_result = asyncio.run(
        voice_desktop_actions.resolve_screen_context("点这个按钮", _USER)
    )
    assert action_result == "前台窗口：「记事本」（应用：记事本）"


def test_resolve_screen_context_named_target_reuses_visible_control(monkeypatch) -> None:
    async def fake_read(_user_id: str) -> str:
        return (
            "前台窗口：「提交订单」（应用：浏览器）\n"
            "可见控件（序号对应 click_index）：1:按钮「提交订单」"
        )

    async def boom_visual(_text: str, _user_id: str) -> str:
        raise AssertionError("结构化控件里已有目标按钮时不应再截图调用视觉模型")

    monkeypatch.setattr(voice_desktop_actions, "read_screen_context", fake_read)
    monkeypatch.setattr(
        voice_desktop_actions, "read_screen_action_visual_context", boom_visual
    )
    result = asyncio.run(
        voice_desktop_actions.resolve_screen_context("点提交订单", _USER)
    )
    assert "按钮「提交订单」" in result
    assert "当前屏幕画面" not in result


def test_resolve_screen_context_named_target_visual_when_controls_missing(monkeypatch) -> None:
    async def fake_read(_user_id: str) -> str:
        return "前台窗口：「同步工具」（应用：浏览器）\n可见控件：未读到可点名控件"

    async def fake_visual(text: str, user_id: str) -> str:
        assert text == "点立即同步"
        assert user_id == _USER
        return "页面右下角有蓝色“立即同步”按钮"

    monkeypatch.setattr(voice_desktop_actions, "read_screen_context", fake_read)
    monkeypatch.setattr(
        voice_desktop_actions, "read_screen_action_visual_context", fake_visual
    )
    result = asyncio.run(
        voice_desktop_actions.resolve_screen_context("点立即同步", _USER)
    )
    assert result == (
        "前台窗口：「同步工具」（应用：浏览器）\n"
        "可见控件：未读到可点名控件\n"
        "当前屏幕画面：页面右下角有蓝色“立即同步”按钮"
    )


def test_resolve_screen_context_colored_named_button_reuses_visible_control(monkeypatch) -> None:
    async def fake_read(_user_id: str) -> str:
        return (
            "前台窗口：「同步工具」（应用：浏览器）\n"
            "可见控件（序号对应 click_index）：1:按钮「立即同步」"
        )

    async def boom_visual(_text: str, _user_id: str) -> str:
        raise AssertionError("带颜色和“按钮”口语修饰时也不该重复截图理解")

    monkeypatch.setattr(voice_desktop_actions, "read_screen_context", fake_read)
    monkeypatch.setattr(
        voice_desktop_actions, "read_screen_action_visual_context", boom_visual
    )
    result = asyncio.run(
        voice_desktop_actions.resolve_screen_context("点蓝色的立即同步按钮", _USER)
    )
    assert "按钮「立即同步」" in result
    assert "当前屏幕画面" not in result


def test_target_in_visible_controls_strips_color_and_role_suffix() -> None:
    context = (
        "前台窗口：「设置」（应用：设置）\n"
        "可见控件（序号对应 click_index）：1:按钮「提交订单」；2:按钮「设置」"
    )
    assert voice_desktop_actions._target_in_visible_controls("提交订单按钮", context)
    assert voice_desktop_actions._target_in_visible_controls("设置按钮", context)
    assert voice_desktop_actions._target_in_visible_controls("蓝色设置按钮", context)
    assert voice_desktop_actions._target_in_visible_controls("那个蓝色设置按钮", context)
    assert voice_desktop_actions._target_in_visible_controls("设置那个按钮", context)
    assert not voice_desktop_actions._target_in_visible_controls("蓝色取消按钮", context)
    assert not voice_desktop_actions._target_in_visible_controls("蓝色按钮", context)


def test_target_in_visible_controls_ignores_window_title_only_match() -> None:
    context = "前台窗口：「立即同步」（应用：浏览器）\n可见控件：未读到可点名控件"
    assert not voice_desktop_actions._target_in_visible_controls("点立即同步按钮", context)


def test_resolve_screen_context_plain_action_skips_action_screenshot(monkeypatch) -> None:
    async def fake_read(_user_id: str) -> str:
        return "前台窗口：「记事本」（应用：记事本）"

    async def boom_action_visual(_text: str, _user_id: str) -> str:
        raise AssertionError("普通桌面操作不应触发截图视觉观察")

    monkeypatch.setattr(voice_desktop_actions, "read_screen_context", fake_read)
    monkeypatch.setattr(
        voice_desktop_actions, "read_screen_action_visual_context", boom_action_visual
    )
    cache = voice_desktop_actions.ScreenContextCache(ttl_s=30.0)
    result = asyncio.run(voice_desktop_actions.resolve_screen_context("点确定", _USER, cache))
    assert result == "前台窗口：「记事本」（应用：记事本）"


def test_resolve_screen_context_action_visual_failure_keeps_structural_context(monkeypatch) -> None:
    async def fake_read(_user_id: str) -> str:
        return "前台窗口：「系统设置」（应用：设置）"

    async def no_action_visual(_text: str, _user_id: str) -> str:
        return ""

    monkeypatch.setattr(voice_desktop_actions, "read_screen_context", fake_read)
    monkeypatch.setattr(
        voice_desktop_actions, "read_screen_action_visual_context", no_action_visual
    )
    cache = voice_desktop_actions.ScreenContextCache(ttl_s=30.0)
    result = asyncio.run(
        voice_desktop_actions.resolve_screen_context("把屏幕上的报错复制下来", _USER, cache)
    )
    assert result == "前台窗口：「系统设置」（应用：设置）"
    assert "当前读不到屏幕画面" not in result
    assert cache.get() == result


def _drive_text_turns(client: TestClient, texts: list[str]) -> list[list[dict]]:
    turns: list[list[dict]] = []
    with client.websocket_connect("/api/voice/stream?token=t") as ws:
        assert ws.receive_json()["type"] == "ready"
        ws.send_json({"type": "start"})
        assert ws.receive_json() == {"type": "started", "threadId": "th_voice_desk"}
        for text in texts:
            events: list[dict] = []
            ws.send_json({"type": "text", "text": text})
            while True:
                msg = ws.receive()
                assert msg.get("type") == "websocket.send", f"连接提前关闭: {msg}"
                if not msg.get("text"):
                    continue
                ev = json.loads(msg["text"])
                events.append(ev)
                if ev["type"] == "turn_end":
                    break
            turns.append(events)
        ws.send_json({"type": "close"})
        assert ws.receive_json()["type"] == "closed"
    return turns


def test_ws_reuses_screen_cache_for_followup_and_refreshes_after_action(monkeypatch) -> None:
    client = _make_ws_client(monkeypatch)
    contexts = [
        "前台窗口：「无标题 - 记事本」（应用：记事本）\n"
        "可见控件（序号对应 click_index）：1:按钮「确定」；2:按钮「取消」",
        "前台窗口：「另存为」（应用：记事本）\n"
        "可见控件（序号对应 click_index）：1:按钮「取消」；2:按钮「保存」",
    ]
    screen_calls: list[str] = []
    goal_calls: list[dict] = []
    direct_calls: list[dict] = []

    async def fake_screen(user_id: str) -> str:
        screen_calls.append(user_id)
        return contexts[min(len(screen_calls) - 1, len(contexts) - 1)]

    async def fake_goal(goal: str, *, user_id: str, observation: str = "") -> str:
        goal_calls.append({"goal": goal, "user_id": user_id, "observation": observation})
        return "好了，点了按钮。"

    async def fake_direct(thread_id: str, text: str, user_id: str, role_id: int, screen_context: str = ""):
        direct_calls.append({"text": text, "screen_context": screen_context})
        yield "现在屏幕上是记事本。"

    monkeypatch.setattr(voice_desktop_actions, "read_screen_context", fake_screen)
    monkeypatch.setattr(voice_desktop_actions, "run_desktop_goal", fake_goal)
    monkeypatch.setattr(voice_stream, "_direct_stream", fake_direct)

    turns = _drive_text_turns(client, ["我屏幕上现在是什么窗口", "点确定", "再点取消"])
    first_final = [e["text"] for e in turns[0] if e["type"] == "final"]
    second_final = [e["text"] for e in turns[1] if e["type"] == "final"]
    third_final = [e["text"] for e in turns[2] if e["type"] == "final"]
    assert first_final == ["现在屏幕上是记事本。"]
    assert second_final == ["好了，点了按钮。"]
    assert third_final == ["好了，点了按钮。"]
    assert all(turn[-1]["type"] == "turn_end" for turn in turns)
    assert screen_calls == [_USER, _USER]
    assert len(direct_calls) == 1
    assert direct_calls[0]["text"] == "我屏幕上现在是什么窗口"
    assert "无标题 - 记事本" in direct_calls[0]["screen_context"]
    assert len(goal_calls) == 2
    assert goal_calls[0]["goal"] == "点确定"
    assert "无标题 - 记事本" in goal_calls[0]["observation"]
    assert "确定" in goal_calls[0]["observation"]
    assert goal_calls[1]["goal"] == "再点取消"
    assert "另存为" in goal_calls[1]["observation"]
    assert "取消" in goal_calls[1]["observation"]


def test_desktop_control_command_only_matches_short_stop_or_resume() -> None:
    for text in (
        "停",
        "停下",
        "帮我停一下",
        "停止！",
        "急停",
        "别动了",
        "别做了",
        "不要做了",
        "停止执行",
        "暂停",
        "stop",
        "PAUSE",
        "小方，先停一下",
        "小方先停一下",
        "小方，别做了",
        "小方别做了",
        "停住",
        "先停一下吧",
    ):
        assert voice_desktop_actions.desktop_control_command(text) == "stop", text
    for text in (
        "继续",
        "恢复",
        "帮我继续",
        "继续操作",
        "恢复桌面操控",
        "resume",
        "CONTINUE",
        "好的，继续",
        "可以继续",
        "小方，好的，继续",
        "好了继续",
        "接着做",
        "继续做",
        "继续吧",
        "继续啊",
    ):
        assert voice_desktop_actions.desktop_control_command(text) == "resume", text
    for text in ("点停止", "停止播放", "继续写文章", "把窗口关掉", "你好", "停下来听我说", ""):
        assert voice_desktop_actions.desktop_control_command(text) is None, text


def test_run_desktop_control_stop_active_then_resume_uses_existing_session_tools(monkeypatch) -> None:
    calls: list[str] = []
    state = {"active": True, "stopped": False, "userTaken": False}

    async def fake_session(action: str, _user_id: str) -> dict:
        calls.append(action)
        if action == "session_status":
            return {"ok": True, "result": {"success": True, "data": dict(state)}}
        if action == "session_stop":
            state.update(active=False, stopped=True)
            return {"ok": True, "result": {"success": True, "data": {"ok": True}}}
        if action == "session_resume":
            state.update(stopped=False)
            return {"ok": True, "result": {"success": True, "data": {"ok": True}}}
        return {"ok": False}

    monkeypatch.setattr(voice_desktop_actions, "_call_desktop_session", fake_session)
    stopped = asyncio.run(voice_desktop_actions.run_desktop_control("stop", user_id=_USER))
    assert stopped == "好了，已经停手了；弄完说“继续”。"
    assert calls == ["session_status", "session_stop"]
    resumed = asyncio.run(voice_desktop_actions.run_desktop_control("resume", user_id=_USER))
    assert resumed == "好了，继续操作电脑。"
    assert calls == ["session_status", "session_stop", "session_status", "session_resume"]


def test_run_desktop_control_inactive_stop_and_non_stopped_resume(monkeypatch) -> None:
    calls: list[str] = []
    state = {"active": False, "stopped": False, "userTaken": False}
    resume_result = {"ok": False, "errorCode": "USER_DECLINED"}

    async def fake_session(action: str, _user_id: str) -> dict:
        calls.append(action)
        if action == "session_status":
            return {"ok": True, "result": {"success": True, "data": dict(state)}}
        if action == "session_resume":
            return resume_result
        return {"ok": True, "result": {"success": True, "data": {"ok": True}}}

    monkeypatch.setattr(voice_desktop_actions, "_call_desktop_session", fake_session)
    assert (
        asyncio.run(voice_desktop_actions.run_desktop_control("stop", user_id=_USER))
        == "现在没有在操作电脑，不用停。"
    )
    assert calls == ["session_status"]
    assert asyncio.run(voice_desktop_actions.run_desktop_control("resume", user_id=_USER)) is None
    assert calls == ["session_status", "session_status"]
    state["stopped"] = True
    declined = asyncio.run(voice_desktop_actions.run_desktop_control("resume", user_id=_USER))
    assert declined == voice_desktop_actions._FAILURE_REPLIES["USER_DECLINED"]
    assert calls == ["session_status", "session_status", "session_status", "session_resume"]


def test_run_desktop_control_status_failure_speaks_plain_reason(monkeypatch) -> None:
    async def fake_session(action: str, _user_id: str) -> dict:
        assert action == "session_status"
        return {"ok": False, "errorCode": "TARGET_NOT_CONNECTED"}

    monkeypatch.setattr(voice_desktop_actions, "_call_desktop_session", fake_session)
    reply = asyncio.run(voice_desktop_actions.run_desktop_control("stop", user_id=_USER))
    assert reply == voice_desktop_actions._FAILURE_REPLIES["TARGET_NOT_CONNECTED"]


def test_voice_turn_cancel_during_desktop_goal_stops_desktop_and_clears_cache(monkeypatch) -> None:
    events: dict[str, object] = {}

    async def fake_screen(_user_id: str) -> str:
        return "前台窗口：「无标题 - 记事本」（应用：记事本）"

    async def fake_goal(_goal: str, *, user_id: str, observation: str = "") -> str:
        events["goal_user"] = user_id
        events["goal_observation"] = observation
        started = events.get("started")
        if isinstance(started, asyncio.Event):
            started.set()
        await asyncio.Event().wait()
        return "不会走到这里"

    async def fake_stop(user_id: str) -> bool:
        stopped = events.setdefault("stopped", [])
        if isinstance(stopped, list):
            stopped.append(user_id)
        return True

    monkeypatch.setattr(voice_desktop_actions, "read_screen_context", fake_screen)
    monkeypatch.setattr(voice_desktop_actions, "run_desktop_goal", fake_goal)
    monkeypatch.setattr(voice_desktop_actions, "stop_desktop_session_after_interrupt", fake_stop)
    cache = voice_desktop_actions.ScreenContextCache(ttl_s=30.0)

    async def scenario() -> None:
        started = asyncio.Event()
        events["started"] = started

        async def consume() -> None:
            async for _piece in voice_stream._voice_turn_stream(
                "th_cancel", "点确定", _USER, 0, cache
            ):
                pass

        task = asyncio.create_task(consume())
        await asyncio.wait_for(started.wait(), timeout=1.0)
        assert "无标题 - 记事本" in cache.get()
        task.cancel()
        with pytest.raises(asyncio.CancelledError):
            await task

    asyncio.run(scenario())
    assert events["goal_user"] == _USER
    assert "无标题 - 记事本" in str(events["goal_observation"])
    assert events["stopped"] == [_USER]
    assert cache.get() == ""


def test_has_executed_desktop_steps_counts_only_successful_steps() -> None:
    failed_entry_only = {
        "ok": False,
        "errorCode": "USER_TAKEOVER",
        "completedSteps": 0,
        "partial": False,
        "steps": [{"index": 1, "action": "click_label", "ok": False, "errorCode": "USER_TAKEOVER"}],
    }
    assert voice_desktop_actions._has_executed_desktop_steps(failed_entry_only) is False
    one_done = {
        "ok": False,
        "errorCode": "USER_TAKEOVER",
        "completedSteps": 1,
        "partial": True,
        "steps": [
            {"index": 1, "action": "click_label", "ok": True},
            {"index": 2, "action": "keyboard_type", "ok": False},
        ],
    }
    assert voice_desktop_actions._has_executed_desktop_steps(one_done) is True
    assert voice_desktop_actions._has_executed_desktop_steps(
        {"ok": False, "result": {"data": {"steps": [{"ok": True}]}}}
    ) is True


def test_run_desktop_goal_takeover_with_failed_step_entry_retries_after_resume(monkeypatch) -> None:
    from app.services import mcp_server

    session_calls: list[str] = []
    desktop_calls: list[dict] = []

    async def fake_session(action: str, _user_id: str) -> dict:
        session_calls.append(action)
        if action == "session_status":
            return {
                "ok": True,
                "result": {"success": True, "data": {"stopped": True, "userTaken": False}},
            }
        if action == "session_resume":
            return {"ok": True, "result": {"success": True, "data": {"ok": True}}}
        return {"ok": False}

    async def fake_goal(payload: dict) -> dict:
        desktop_calls.append(dict(payload))
        if len(desktop_calls) == 1:
            return {
                "ok": False,
                "errorCode": "USER_TAKEOVER",
                "completedSteps": 0,
                "partial": False,
                "steps": [{"index": 1, "action": "click_label", "ok": False, "errorCode": "USER_TAKEOVER"}],
            }
        return {
            "ok": True,
            "steps": [
                {
                    "index": 1,
                    "action": "click_label",
                    "ok": True,
                    "result": {"data": {"clicked": "确定"}},
                }
            ],
        }

    monkeypatch.setattr(voice_desktop_actions, "_call_desktop_session", fake_session)
    monkeypatch.setattr(mcp_server, "_tool_desktop_act", fake_goal)

    reply = asyncio.run(
        voice_desktop_actions.run_desktop_goal("点确定", user_id=_USER, observation="前台窗口：记事本")
    )
    assert reply == "好了，点了「确定」。"
    assert len(desktop_calls) == 2
    assert session_calls == ["session_status", "session_resume"]


def test_voice_turn_interrupt_before_first_desktop_step_skips_stop(monkeypatch) -> None:
    from app.services import desktop_fast_plan as fast_plan

    entered = asyncio.Event()
    stopped: list[str] = []

    async def fake_screen(_user_id: str) -> str:
        return "前台窗口：「无标题 - 记事本」（应用：记事本）"

    async def slow_plan(goal: str, observation: str = ""):
        entered.set()
        await asyncio.Event().wait()
        yield {"type": "step", "step": {"action": "active_window"}}

    async def fake_stop(user_id: str) -> bool:
        stopped.append(user_id)
        return True

    monkeypatch.setattr(voice_desktop_actions, "read_screen_context", fake_screen)
    monkeypatch.setattr(fast_plan, "stream_desktop_plan", slow_plan)
    monkeypatch.setattr(voice_desktop_actions, "stop_desktop_session_after_interrupt", fake_stop)
    cache = voice_desktop_actions.ScreenContextCache(ttl_s=30.0)

    async def scenario() -> None:
        async def consume() -> None:
            async for _piece in voice_stream._voice_turn_stream("th_skip", "点确定", _USER, 0, cache):
                pass

        task = asyncio.create_task(consume())
        await asyncio.wait_for(entered.wait(), timeout=1.0)
        assert "无标题 - 记事本" in cache.get()
        task.cancel()
        with pytest.raises(asyncio.CancelledError):
            await task

    asyncio.run(scenario())
    assert stopped == []
    assert cache.get() == ""


def test_voice_turn_interrupt_between_desktop_steps_skips_stop(monkeypatch) -> None:
    from app.services import desktop_fast_plan as fast_plan
    from app.services import mcp_server

    step_done = asyncio.Event()
    stopped: list[str] = []
    action_calls: list[str] = []
    real_act = mcp_server._tool_desktop_act

    async def fake_screen(_user_id: str) -> str:
        return "前台窗口：「无标题 - 记事本」（应用：记事本）"

    async def one_step_then_wait(goal: str, observation: str = ""):
        yield {"type": "start", "model": "test"}
        yield {"type": "step", "step": {"action": "active_window", "delayMs": 0}}
        step_done.set()
        await asyncio.Event().wait()

    async def fake_act(arguments: dict):
        if "goal" in arguments:
            return await real_act(arguments)
        action_calls.append(str(arguments.get("action") or ""))
        return {"ok": True, "result": {"data": {"ok": True}}}

    async def fake_stop(user_id: str) -> bool:
        stopped.append(user_id)
        return True

    monkeypatch.setattr(voice_desktop_actions, "read_screen_context", fake_screen)
    monkeypatch.setattr(fast_plan, "stream_desktop_plan", one_step_then_wait)
    monkeypatch.setattr(mcp_server, "_tool_desktop_act", fake_act)
    monkeypatch.setattr(voice_desktop_actions, "stop_desktop_session_after_interrupt", fake_stop)
    cache = voice_desktop_actions.ScreenContextCache(ttl_s=30.0)

    async def scenario() -> None:
        async def consume() -> None:
            async for _piece in voice_stream._voice_turn_stream("th_between", "点确定", _USER, 0, cache):
                pass

        task = asyncio.create_task(consume())
        await asyncio.wait_for(step_done.wait(), timeout=1.0)
        task.cancel()
        with pytest.raises(asyncio.CancelledError):
            await task

    asyncio.run(scenario())
    assert action_calls == ["active_window"]
    assert stopped == []
    assert cache.get() == ""


def test_voice_turn_interrupt_during_short_action_drains_without_stop(monkeypatch) -> None:
    from app.services import desktop_fast_plan as fast_plan
    from app.services import mcp_server

    action_started = asyncio.Event()
    release_action = asyncio.Event()
    action_calls: list[str] = []
    stopped: list[str] = []
    real_act = mcp_server._tool_desktop_act

    async def fake_screen(_user_id: str) -> str:
        return "前台窗口：「无标题 - 记事本」（应用：记事本）"

    async def two_step_plan(goal: str, observation: str = ""):
        yield {"type": "start", "model": "test"}
        yield {"type": "step", "step": {"action": "active_window", "delayMs": 0}}
        yield {"type": "step", "step": {"action": "active_window", "delayMs": 0}}

    async def fake_act(arguments: dict):
        if "goal" in arguments:
            return await real_act(arguments)
        action_calls.append(str(arguments.get("action") or ""))
        action_started.set()
        await release_action.wait()
        return {"ok": True, "result": {"data": {"ok": True}}}

    async def fake_stop(user_id: str) -> bool:
        stopped.append(user_id)
        return True

    monkeypatch.setattr(voice_desktop_actions, "read_screen_context", fake_screen)
    monkeypatch.setattr(fast_plan, "stream_desktop_plan", two_step_plan)
    monkeypatch.setattr(mcp_server, "_tool_desktop_act", fake_act)
    monkeypatch.setattr(voice_desktop_actions, "stop_desktop_session_after_interrupt", fake_stop)
    cache = voice_desktop_actions.ScreenContextCache(ttl_s=30.0)

    async def scenario() -> None:
        async def consume() -> None:
            async for _piece in voice_stream._voice_turn_stream("th_inflight", "点确定", _USER, 0, cache):
                pass

        task = asyncio.create_task(consume())
        await asyncio.wait_for(action_started.wait(), timeout=1.0)
        task.cancel()
        await asyncio.sleep(0.02)
        release_action.set()
        with pytest.raises(asyncio.CancelledError):
            await task

    asyncio.run(scenario())
    assert action_calls == ["active_window"]
    assert stopped == []
    assert cache.get() == ""


def test_voice_turn_interrupt_when_inflight_action_hangs_times_out_and_stops(monkeypatch) -> None:
    from app.services import desktop_fast_plan as fast_plan
    from app.services import mcp_server

    action_started = asyncio.Event()
    action_calls: list[str] = []
    stopped: list[str] = []
    real_act = mcp_server._tool_desktop_act

    async def fake_screen(_user_id: str) -> str:
        return "前台窗口：「无标题 - 记事本」（应用：记事本）"

    async def one_step_plan(goal: str, observation: str = ""):
        yield {"type": "start", "model": "test"}
        yield {"type": "step", "step": {"action": "active_window", "delayMs": 0}}
        await asyncio.Event().wait()

    async def fake_act(arguments: dict):
        if "goal" in arguments:
            return await real_act(arguments)
        action_calls.append(str(arguments.get("action") or ""))
        action_started.set()
        await asyncio.Event().wait()
        return {"ok": True}

    async def fake_stop(user_id: str) -> bool:
        stopped.append(user_id)
        return True

    monkeypatch.setattr(voice_desktop_actions, "_TAKEOVER_DRAIN_TIMEOUT_S", 0.05)
    monkeypatch.setattr(voice_desktop_actions, "read_screen_context", fake_screen)
    monkeypatch.setattr(fast_plan, "stream_desktop_plan", one_step_plan)
    monkeypatch.setattr(mcp_server, "_tool_desktop_act", fake_act)
    monkeypatch.setattr(voice_desktop_actions, "stop_desktop_session_after_interrupt", fake_stop)
    cache = voice_desktop_actions.ScreenContextCache(ttl_s=30.0)

    async def scenario() -> None:
        async def consume() -> None:
            async for _piece in voice_stream._voice_turn_stream("th_inflight_timeout", "点确定", _USER, 0, cache):
                pass

        task = asyncio.create_task(consume())
        await asyncio.wait_for(action_started.wait(), timeout=1.0)
        task.cancel()
        with pytest.raises(asyncio.CancelledError):
            await task

    asyncio.run(scenario())
    assert action_calls == ["active_window"]
    assert stopped == [_USER]
    assert cache.get() == ""


def test_voice_turn_interrupt_during_post_resume_retry_short_action_drains_without_stop(
    monkeypatch,
) -> None:
    from app.services import desktop_fast_plan as fast_plan
    from app.services import mcp_server

    action_started = asyncio.Event()
    release_action = asyncio.Event()
    action_calls: list[str] = []
    stopped: list[str] = []
    session_calls: list[str] = []
    goal_calls = 0
    real_act = mcp_server._tool_desktop_act

    async def fake_screen(_user_id: str) -> str:
        return "前台窗口：「无标题 - 记事本」（应用：记事本）"

    async def two_step_plan(goal: str, observation: str = ""):
        yield {"type": "start", "model": "test"}
        yield {"type": "step", "step": {"action": "active_window", "delayMs": 0}}
        yield {"type": "step", "step": {"action": "active_window", "delayMs": 0}}

    async def fake_session(action: str, _user_id: str) -> dict:
        session_calls.append(action)
        if action == "session_status":
            return {
                "ok": True,
                "result": {"success": True, "data": {"stopped": True, "userTaken": False}},
            }
        if action == "session_resume":
            return {"ok": True, "result": {"success": True, "data": {"ok": True}}}
        return {"ok": False}

    async def fake_act(arguments: dict):
        nonlocal goal_calls
        if "goal" in arguments:
            goal_calls += 1
            if goal_calls == 1:
                return {
                    "ok": False,
                    "errorCode": "USER_TAKEOVER",
                    "completedSteps": 0,
                    "partial": False,
                    "steps": [
                        {
                            "index": 1,
                            "action": "active_window",
                            "ok": False,
                            "errorCode": "USER_TAKEOVER",
                        }
                    ],
                }
            return await real_act(arguments)
        action_calls.append(str(arguments.get("action") or ""))
        action_started.set()
        await release_action.wait()
        return {"ok": True, "result": {"data": {"ok": True}}}

    async def fake_stop(user_id: str) -> bool:
        stopped.append(user_id)
        return True

    monkeypatch.setattr(voice_desktop_actions, "_call_desktop_session", fake_session)
    monkeypatch.setattr(voice_desktop_actions, "read_screen_context", fake_screen)
    monkeypatch.setattr(fast_plan, "stream_desktop_plan", two_step_plan)
    monkeypatch.setattr(mcp_server, "_tool_desktop_act", fake_act)
    monkeypatch.setattr(voice_desktop_actions, "stop_desktop_session_after_interrupt", fake_stop)
    cache = voice_desktop_actions.ScreenContextCache(ttl_s=30.0)

    async def scenario() -> None:
        async def consume() -> None:
            async for _piece in voice_stream._voice_turn_stream("th_retry_inflight", "点确定", _USER, 0, cache):
                pass

        task = asyncio.create_task(consume())
        await asyncio.wait_for(action_started.wait(), timeout=1.0)
        task.cancel()
        await asyncio.sleep(0.02)
        release_action.set()
        with pytest.raises(asyncio.CancelledError):
            await task

    asyncio.run(scenario())
    assert goal_calls == 2
    assert session_calls == ["session_status", "session_resume"]
    assert action_calls == ["active_window"]
    assert stopped == []
    assert cache.get() == ""


def test_voice_turn_interrupt_during_post_resume_retry_hang_times_out_and_stops(
    monkeypatch,
) -> None:
    from app.services import desktop_fast_plan as fast_plan
    from app.services import mcp_server

    action_started = asyncio.Event()
    action_calls: list[str] = []
    stopped: list[str] = []
    session_calls: list[str] = []
    goal_calls = 0
    real_act = mcp_server._tool_desktop_act

    async def fake_screen(_user_id: str) -> str:
        return "前台窗口：「无标题 - 记事本」（应用：记事本）"

    async def one_step_plan(goal: str, observation: str = ""):
        yield {"type": "start", "model": "test"}
        yield {"type": "step", "step": {"action": "active_window", "delayMs": 0}}
        await asyncio.Event().wait()

    async def fake_session(action: str, _user_id: str) -> dict:
        session_calls.append(action)
        if action == "session_status":
            return {
                "ok": True,
                "result": {"success": True, "data": {"stopped": True, "userTaken": False}},
            }
        if action == "session_resume":
            return {"ok": True, "result": {"success": True, "data": {"ok": True}}}
        return {"ok": False}

    async def fake_act(arguments: dict):
        nonlocal goal_calls
        if "goal" in arguments:
            goal_calls += 1
            if goal_calls == 1:
                return {
                    "ok": False,
                    "errorCode": "USER_TAKEOVER",
                    "completedSteps": 0,
                    "partial": False,
                    "steps": [
                        {
                            "index": 1,
                            "action": "active_window",
                            "ok": False,
                            "errorCode": "USER_TAKEOVER",
                        }
                    ],
                }
            return await real_act(arguments)
        action_calls.append(str(arguments.get("action") or ""))
        action_started.set()
        await asyncio.Event().wait()
        return {"ok": True}

    async def fake_stop(user_id: str) -> bool:
        stopped.append(user_id)
        return True

    monkeypatch.setattr(voice_desktop_actions, "_TAKEOVER_DRAIN_TIMEOUT_S", 0.05)
    monkeypatch.setattr(voice_desktop_actions, "_call_desktop_session", fake_session)
    monkeypatch.setattr(voice_desktop_actions, "read_screen_context", fake_screen)
    monkeypatch.setattr(fast_plan, "stream_desktop_plan", one_step_plan)
    monkeypatch.setattr(mcp_server, "_tool_desktop_act", fake_act)
    monkeypatch.setattr(voice_desktop_actions, "stop_desktop_session_after_interrupt", fake_stop)
    cache = voice_desktop_actions.ScreenContextCache(ttl_s=30.0)

    async def scenario() -> None:
        async def consume() -> None:
            async for _piece in voice_stream._voice_turn_stream("th_retry_hang", "点确定", _USER, 0, cache):
                pass

        task = asyncio.create_task(consume())
        await asyncio.wait_for(action_started.wait(), timeout=1.0)
        task.cancel()
        with pytest.raises(asyncio.CancelledError):
            await task

    asyncio.run(scenario())
    assert goal_calls == 2
    assert session_calls == ["session_status", "session_resume"]
    assert action_calls == ["active_window"]
    assert stopped == [_USER]
    assert cache.get() == ""


def test_voice_turn_interrupt_before_action_next_direction_takes_same_session(monkeypatch) -> None:
    from app.services import desktop_fast_plan as fast_plan
    from app.services import mcp_server

    entered = asyncio.Event()
    plan_calls: list[str] = []
    action_calls: list[str] = []
    stopped: list[str] = []
    session_calls: list[str] = []
    real_act = mcp_server._tool_desktop_act

    async def fake_screen(_user_id: str) -> str:
        return "前台窗口：「无标题 - 记事本」（应用：记事本）"

    async def switching_plan(goal: str, observation: str = ""):
        plan_calls.append(goal)
        if len(plan_calls) == 1:
            entered.set()
            await asyncio.Event().wait()
        yield {"type": "start", "model": "test"}
        yield {"type": "step", "step": {"action": "click_label", "label": "确定", "delayMs": 0}}

    async def fake_act(arguments: dict):
        if "goal" in arguments:
            return await real_act(arguments)
        action_calls.append(str(arguments.get("action") or ""))
        return {"ok": True, "result": {"data": {"clicked": "确定"}}}

    async def fake_stop(user_id: str) -> bool:
        stopped.append(user_id)
        return True

    async def fake_session(action: str, _user_id: str) -> dict:
        session_calls.append(action)
        return {"ok": True, "result": {"success": True, "data": {"stopped": False, "userTaken": False}}}

    monkeypatch.setattr(voice_desktop_actions, "read_screen_context", fake_screen)
    monkeypatch.setattr(fast_plan, "stream_desktop_plan", switching_plan)
    monkeypatch.setattr(mcp_server, "_tool_desktop_act", fake_act)
    monkeypatch.setattr(voice_desktop_actions, "stop_desktop_session_after_interrupt", fake_stop)
    monkeypatch.setattr(voice_desktop_actions, "_call_desktop_session", fake_session)
    cache = voice_desktop_actions.ScreenContextCache(ttl_s=30.0)

    async def scenario() -> list[str]:
        async def consume_first() -> None:
            async for _piece in voice_stream._voice_turn_stream("th_takeover", "点确定", _USER, 0, cache):
                pass

        first = asyncio.create_task(consume_first())
        await asyncio.wait_for(entered.wait(), timeout=1.0)
        first.cancel()
        with pytest.raises(asyncio.CancelledError):
            await first
        pieces: list[str] = []
        async for piece in voice_stream._voice_turn_stream("th_takeover", "再点确定", _USER, 0, cache):
            pieces.append(piece)
        return pieces

    pieces = asyncio.run(scenario())
    assert "".join(pieces) == "好了，点了「确定」。"
    assert plan_calls == ["点确定", "再点确定"]
    assert action_calls == ["click_label"]
    assert stopped == []
    assert session_calls == []


def test_ws_voice_stop_and_resume_use_existing_session_tools(monkeypatch) -> None:
    client = _make_ws_client(monkeypatch)
    calls: list[str] = []
    state = {"active": True, "stopped": False, "userTaken": False}

    async def fake_session(action: str, _user_id: str) -> dict:
        calls.append(action)
        if action == "session_status":
            return {"ok": True, "result": {"success": True, "data": dict(state)}}
        if action == "session_stop":
            state.update(active=False, stopped=True)
            return {"ok": True, "result": {"success": True, "data": {"ok": True}}}
        if action == "session_resume":
            state.update(stopped=False)
            return {"ok": True, "result": {"success": True, "data": {"ok": True}}}
        return {"ok": False}

    async def fake_direct(*_args, **_kwargs):
        yield "不该走这里"

    monkeypatch.setattr(voice_desktop_actions, "_call_desktop_session", fake_session)
    monkeypatch.setattr(voice_stream, "_direct_stream", fake_direct)

    turns = _drive_text_turns(client, ["停", "继续"])
    assert [e["text"] for e in turns[0] if e["type"] == "final"] == ["好了，已经停手了；弄完说“继续”。"]
    assert [e["text"] for e in turns[1] if e["type"] == "final"] == ["好了，继续操作电脑。"]
    assert calls == ["session_status", "session_stop", "session_status", "session_resume"]
    assert all(turn[-1]["type"] == "turn_end" for turn in turns)


def test_ws_resume_without_stopped_desktop_falls_back_to_chat(monkeypatch) -> None:
    client = _make_ws_client(monkeypatch)
    calls: list[str] = []
    direct_calls: list[str] = []

    async def fake_session(action: str, _user_id: str) -> dict:
        calls.append(action)
        return {
            "ok": True,
            "result": {"success": True, "data": {"active": False, "stopped": False, "userTaken": False}},
        }

    async def fake_direct(_thread_id: str, text: str, _user_id: str, _role_id: int, screen_context: str = ""):
        direct_calls.append(text)
        yield "好，继续聊刚才的话题。"

    monkeypatch.setattr(voice_desktop_actions, "_call_desktop_session", fake_session)
    monkeypatch.setattr(voice_stream, "_direct_stream", fake_direct)

    events = _drive_text_turn(client, "继续")
    assert [e["text"] for e in events if e["type"] == "final"] == ["好，继续聊刚才的话题。"]
    assert calls == ["session_status"]
    assert direct_calls == ["继续"]


def _capture_watchers(monkeypatch) -> list:
    created: list = []
    original = voice_desktop_actions.ScreenWatcher

    def factory(*args, **kwargs):
        watcher = original(*args, **kwargs)
        created.append(watcher)
        return watcher

    monkeypatch.setattr(voice_desktop_actions, "ScreenWatcher", factory)
    return created


def _wait_until(predicate, timeout: float = 1.0) -> bool:
    deadline = time.monotonic() + timeout
    while time.monotonic() < deadline:
        if predicate():
            return True
        time.sleep(0.01)
    return bool(predicate())


def _send_text_collect(ws, text: str) -> list[dict]:
    events: list[dict] = []
    ws.send_json({"type": "text", "text": text})
    while True:
        msg = ws.receive()
        assert msg.get("type") == "websocket.send", f"连接提前关闭: {msg}"
        if not msg.get("text"):
            continue
        ev = json.loads(msg["text"])
        events.append(ev)
        if ev["type"] == "turn_end":
            return events


def test_desktop_watch_command_only_matches_explicit_watch_phrases() -> None:
    for text in (
        "看着屏幕",
        "帮我看着我的屏幕",
        "开始看屏",
        "持续看屏幕",
        "盯着屏幕",
        "一直看着屏幕",
        "watch screen",
        "KEEP WATCHING",
    ):
        assert voice_desktop_actions.desktop_watch_command(text) == "start", text
    for text in ("别看了", "不用看了", "停止看屏", "别看屏幕", "帮我关掉看屏", "stop watching"):
        assert voice_desktop_actions.desktop_watch_command(text) == "stop", text
    for text in (
        "帮我看看屏幕上是什么",
        "看着屏幕点确定",
        "看屏幕",
        "把这篇文章看完",
        "你好",
        "",
    ):
        assert voice_desktop_actions.desktop_watch_command(text) is None, text


def test_screen_watcher_polls_on_cadence_wakes_and_stops_cleanly() -> None:
    async def scenario() -> None:
        calls: list[str] = []
        value = ["前台窗口：「记事本」"]

        async def reader(user_id: str) -> str:
            calls.append(user_id)
            return value[0]

        cache = voice_desktop_actions.ScreenContextCache(ttl_s=30.0)
        watcher = voice_desktop_actions.ScreenWatcher(
            cache, user_id=_USER, interval_s=60.0, reader=reader
        )
        assert await watcher.start() == "前台窗口：「记事本」"
        assert watcher.enabled and cache.get() == "前台窗口：「记事本」"
        value[0] = "前台窗口：「另存为」"
        watcher.wake()
        for _ in range(100):
            if cache.get() == "前台窗口：「另存为」":
                break
            await asyncio.sleep(0.01)
        assert cache.get() == "前台窗口：「另存为」"
        assert "最近变化：前台窗口从「记事本」切到「另存为」" in cache.get_with_change()
        assert calls == [_USER, _USER]
        before = len(calls)
        await watcher.stop()
        assert not watcher.enabled and cache.get() == ""
        assert cache.get_with_change() == ""
        await asyncio.sleep(0.05)
        assert len(calls) == before
        await watcher.stop()
        assert not watcher.enabled

        value2 = ["A", "B"]
        polled: list[str] = []

        async def cadence_reader(_user_id: str) -> str:
            item = value2[min(len(polled), len(value2) - 1)]
            polled.append(item)
            return item

        cache2 = voice_desktop_actions.ScreenContextCache(ttl_s=30.0)
        watcher2 = voice_desktop_actions.ScreenWatcher(
            cache2, user_id=_USER, interval_s=0.02, reader=cadence_reader
        )
        assert await watcher2.start() == "A"
        for _ in range(100):
            if cache2.get() == "B":
                break
            await asyncio.sleep(0.01)
        assert cache2.get() == "B" and polled == ["A", "B"]
        await watcher2.stop()
        assert cache2.get() == ""

    asyncio.run(scenario())


def test_screen_watcher_announces_state_on_start_focus_change_and_stop() -> None:
    async def scenario() -> None:
        states: list[tuple[bool, str]] = []
        value = [
            "前台窗口：「记事本」（应用：记事本）\n可见控件（序号对应 click_index）：1:按钮「确定」"
        ]

        async def reader(_user_id: str) -> str:
            return value[0]

        async def on_state(enabled: bool, focus_window: str) -> None:
            states.append((enabled, focus_window))

        cache = voice_desktop_actions.ScreenContextCache(ttl_s=30.0)
        watcher = voice_desktop_actions.ScreenWatcher(
            cache, user_id=_USER, interval_s=60.0, reader=reader, on_state=on_state
        )
        assert await watcher.start() == value[0]
        assert states == [(True, "记事本")]
        assert watcher.focus_window == "记事本"
        value[0] = (
            "前台窗口：「记事本」（应用：记事本）\n可见控件（序号对应 click_index）：1:按钮「保存」"
        )
        await watcher.poll_once()
        assert states == [(True, "记事本")]
        value[0] = "前台窗口：「另存为」（应用：记事本）"
        await watcher.poll_once()
        assert states == [(True, "记事本"), (True, "另存为")]
        assert watcher.focus_window == "另存为"
        value[0] = ""
        await watcher.poll_once()
        assert states[-1] == (True, "")
        await watcher.stop()
        assert states[-1] == (False, "")
        assert watcher.focus_window == ""
        before = list(states)
        await watcher.stop()
        assert states == before

    asyncio.run(scenario())


def test_run_desktop_watch_start_and_stop_replies_and_clears_cache() -> None:
    async def scenario() -> None:
        value = [""]
        reads: list[str] = []

        async def reader(user_id: str) -> str:
            reads.append(user_id)
            return value[0]

        cache = voice_desktop_actions.ScreenContextCache(ttl_s=30.0)
        watcher = voice_desktop_actions.ScreenWatcher(
            cache, user_id=_USER, interval_s=60.0, reader=reader
        )
        first = await voice_desktop_actions.run_desktop_watch("start", watcher=watcher)
        assert first == (
            "现在读不到你的屏幕，先不看了；确认桌面端连着、电脑控制开着再跟我说“开始看屏”。"
        )
        assert not watcher.enabled and cache.get() == "" and len(reads) == 1
        value[0] = "前台窗口：「记事本」"
        started = await voice_desktop_actions.run_desktop_watch("start", watcher=watcher)
        assert started == "好，我盯着屏幕了；不想让我看就说“别看了”。"
        assert watcher.enabled and "记事本" in cache.get() and len(reads) == 2
        again = await voice_desktop_actions.run_desktop_watch("start", watcher=watcher)
        assert again == "我正盯着屏幕呢；不想让我看就说“别看了”。"
        assert len(reads) == 2
        stopped = await voice_desktop_actions.run_desktop_watch("stop", watcher=watcher)
        assert stopped == "好，不看了。"
        assert not watcher.enabled and cache.get() == ""
        assert await voice_desktop_actions.run_desktop_watch("stop", watcher=watcher) is None

    asyncio.run(scenario())


def test_ws_continuous_watch_injects_latest_screen_context_into_chat_and_stops(monkeypatch) -> None:
    app = FastAPI()
    app.include_router(voice_stream.router, prefix="/api")
    monkeypatch.setattr(voice_stream, "verify_access_token", lambda _t: {"userId": _USER, "roleId": 1})
    monkeypatch.setattr(voice_desktop_actions, "SCREEN_WATCH_INTERVAL_S", 0.03)
    created = _capture_watchers(monkeypatch)
    screen_calls: list[str] = []
    direct_calls: list[dict] = []

    async def fake_screen(user_id: str) -> str:
        screen_calls.append(user_id)
        if len(screen_calls) == 1:
            return "前台窗口：「记事本」（应用：记事本）\n可见控件（序号对应 click_index）：1:按钮「确定」"
        return "前台窗口：「另存为」（应用：记事本）\n可见控件（序号对应 click_index）：1:按钮「保存」"

    async def fake_direct(_thread_id: str, text: str, _user_id: str, _role_id: int, screen_context: str = ""):
        direct_calls.append({"text": text, "screen_context": screen_context})
        yield "好的。"

    async def _fake_stt(_wav: bytes, _language):
        return "你好"

    async def _fake_tts(_text: str, _voice: str) -> bytes:
        return b"ID3-fake-mp3"

    async def _fake_thread(_u: str, _r: int) -> str:
        return "th_voice_watch"

    monkeypatch.setattr(voice_stream, "_stt", _fake_stt)
    monkeypatch.setattr(voice_stream, "_tts", _fake_tts)
    monkeypatch.setattr(voice_stream, "_new_thread", _fake_thread)
    monkeypatch.setattr(voice_desktop_actions, "read_screen_context", fake_screen)
    monkeypatch.setattr(voice_stream, "_direct_stream", fake_direct)

    client = TestClient(app)
    with client.websocket_connect("/api/voice/stream?token=t") as ws:
        assert ws.receive_json()["type"] == "ready"
        ws.send_json({"type": "start"})
        assert ws.receive_json() == {"type": "started", "threadId": "th_voice_watch"}
        started = _send_text_collect(ws, "开始看屏")
        assert [e["text"] for e in started if e["type"] == "final"] == [
            "好，我盯着屏幕了；不想让我看就说“别看了”。"
        ]
        assert any(
            e.get("type") == "screen_watch"
            and e.get("enabled") is True
            and e.get("focusWindow") == "记事本"
            for e in started
        )
        watcher = created[0]
        assert watcher.enabled and "记事本" in watcher._cache.get()
        assert _wait_until(lambda: "另存为" in watcher._cache.get())
        first = _send_text_collect(ws, "这个是什么意思")
        assert [e["text"] for e in first if e["type"] == "final"] == ["好的。"]
        assert "另存为" in direct_calls[-1]["screen_context"]
        assert "最近变化：前台窗口从「记事本」（记事本）切到「另存为」（记事本）" in direct_calls[-1]["screen_context"]
        assert any(
            e.get("type") == "screen_watch" and e.get("focusWindow") == "另存为"
            for e in first
        )
        stopped = _send_text_collect(ws, "别看了")
        assert [e["text"] for e in stopped if e["type"] == "final"] == ["好，不看了。"]
        assert any(
            e.get("type") == "screen_watch"
            and e.get("enabled") is False
            and e.get("focusWindow") == ""
            for e in stopped
        )
        assert not watcher.enabled and watcher._cache.get() == ""
        calls_at_stop = len(screen_calls)
        time.sleep(0.08)
        assert len(screen_calls) == calls_at_stop
        after = _send_text_collect(ws, "这个是什么意思")
        assert [e["text"] for e in after if e["type"] == "final"] == ["好的。"]
        assert direct_calls[-1]["screen_context"] == ""
        ws.send_json({"type": "close"})
        assert ws.receive_json()["type"] == "closed"
    assert not created[0].enabled


def test_ws_stop_control_also_stops_screen_watch(monkeypatch) -> None:
    client = _make_ws_client(monkeypatch)
    created = _capture_watchers(monkeypatch)
    calls: list[str] = []
    state = {"active": True, "stopped": False, "userTaken": False}

    async def fake_screen(_user_id: str) -> str:
        return "前台窗口：「记事本」（应用：记事本）"

    async def fake_session(action: str, _user_id: str) -> dict:
        calls.append(action)
        if action == "session_status":
            return {"ok": True, "result": {"success": True, "data": dict(state)}}
        if action == "session_stop":
            state.update(active=False, stopped=True)
            return {"ok": True, "result": {"success": True, "data": {"ok": True}}}
        return {"ok": False}

    async def fake_direct(*_args, **_kwargs):
        yield "不该走这里"

    monkeypatch.setattr(voice_desktop_actions, "read_screen_context", fake_screen)
    monkeypatch.setattr(voice_desktop_actions, "_call_desktop_session", fake_session)
    monkeypatch.setattr(voice_stream, "_direct_stream", fake_direct)

    turns = _drive_text_turns(client, ["开始看屏", "停"])
    assert [e["text"] for e in turns[0] if e["type"] == "final"] == [
        "好，我盯着屏幕了；不想让我看就说“别看了”。"
    ]
    assert [e["text"] for e in turns[1] if e["type"] == "final"] == [
        "好了，已经停手了，也不看屏了；弄完说“继续”。"
    ]
    assert calls == ["session_status", "session_stop"]
    assert created and not created[0].enabled and created[0]._cache.get() == ""


def test_ws_start_watch_when_screen_unreadable_stops_immediately(monkeypatch) -> None:
    client = _make_ws_client(monkeypatch)
    created = _capture_watchers(monkeypatch)

    async def empty_screen(_user_id: str) -> str:
        return ""

    async def fake_direct(*_args, **_kwargs):
        yield "不该走这里"

    monkeypatch.setattr(voice_desktop_actions, "read_screen_context", empty_screen)
    monkeypatch.setattr(voice_stream, "_direct_stream", fake_direct)

    events = _drive_text_turn(client, "开始看屏")
    assert [e["text"] for e in events if e["type"] == "final"] == [
        "现在读不到你的屏幕，先不看了；确认桌面端连着、电脑控制开着再跟我说“开始看屏”。"
    ]
    assert created and not created[0].enabled and created[0]._cache.get() == ""


def test_run_desktop_goal_stopped_prompts_existing_resume_then_retries_once(monkeypatch) -> None:
    from app.services import mcp_server

    session_calls: list[str] = []
    desktop_calls: list[dict] = []

    async def fake_session(action: str, _user_id: str) -> dict:
        session_calls.append(action)
        if action == "session_status":
            return {
                "ok": True,
                "result": {"success": True, "data": {"stopped": True, "userTaken": False}},
            }
        if action == "session_resume":
            return {"ok": True, "result": {"success": True, "data": {"ok": True}}}
        return {"ok": False}

    async def fake_goal(payload: dict) -> dict:
        desktop_calls.append(dict(payload))
        if len(desktop_calls) == 1:
            return {"ok": False, "errorCode": "USER_TAKEOVER"}
        return {
            "ok": True,
            "steps": [
                {
                    "index": 1,
                    "action": "click_label",
                    "ok": True,
                    "result": {"data": {"clicked": "确定"}},
                }
            ],
        }

    monkeypatch.setattr(voice_desktop_actions, "_call_desktop_session", fake_session)
    monkeypatch.setattr(mcp_server, "_tool_desktop_act", fake_goal)

    reply = asyncio.run(
        voice_desktop_actions.run_desktop_goal("点确定", user_id=_USER, observation="前台窗口：记事本")
    )
    assert reply == "好了，点了「确定」。"
    assert desktop_calls == [
        {"goal": "点确定", "observation": "前台窗口：记事本"},
        {"goal": "点确定", "observation": "前台窗口：记事本"},
    ]
    assert session_calls == ["session_status", "session_resume"]


def test_run_desktop_goal_declined_resume_does_not_retry(monkeypatch) -> None:
    from app.services import mcp_server

    session_calls: list[str] = []
    desktop_calls: list[dict] = []

    async def fake_session(action: str, _user_id: str) -> dict:
        session_calls.append(action)
        if action == "session_status":
            return {
                "ok": True,
                "result": {"success": True, "data": {"stopped": True, "userTaken": False}},
            }
        return {"ok": False, "errorCode": "USER_DECLINED"}

    async def fake_goal(payload: dict) -> dict:
        desktop_calls.append(dict(payload))
        return {"ok": False, "errorCode": "USER_TAKEOVER"}

    monkeypatch.setattr(voice_desktop_actions, "_call_desktop_session", fake_session)
    monkeypatch.setattr(mcp_server, "_tool_desktop_act", fake_goal)
    monkeypatch.setattr(
        voice_desktop_actions, "_probe_desktop_connection", _online_desktop_probe
    )

    reply = asyncio.run(voice_desktop_actions.run_desktop_goal("点确定", user_id=_USER))
    assert reply == voice_desktop_actions._FAILURE_REPLIES["USER_DECLINED"]
    assert len(desktop_calls) == 1
    assert session_calls == ["session_status", "session_resume"]


def test_run_desktop_goal_takeover_without_stopped_or_with_steps_does_not_auto_resume(monkeypatch) -> None:
    from app.services import mcp_server

    session_calls: list[str] = []
    desktop_calls: list[dict] = []
    mode = {"value": "not_stopped"}

    async def fake_session(action: str, _user_id: str) -> dict:
        session_calls.append(action)
        return {
            "ok": True,
            "result": {
                "success": True,
                "data": {"stopped": False, "userTaken": False, "active": False},
            },
        }

    async def fake_goal(payload: dict) -> dict:
        desktop_calls.append(dict(payload))
        if mode["value"] == "steps":
            return {
                "ok": False,
                "errorCode": "USER_TAKEOVER",
                "steps": [{"index": 1, "action": "click_label", "ok": True}],
            }
        return {"ok": False, "errorCode": "USER_TAKEOVER"}

    monkeypatch.setattr(voice_desktop_actions, "_call_desktop_session", fake_session)
    monkeypatch.setattr(mcp_server, "_tool_desktop_act", fake_goal)
    monkeypatch.setattr(
        voice_desktop_actions, "_probe_desktop_connection", _online_desktop_probe
    )

    first = asyncio.run(voice_desktop_actions.run_desktop_goal("点确定", user_id=_USER))
    assert first == voice_desktop_actions._FAILURE_REPLIES["USER_TAKEOVER"]
    assert session_calls == ["session_status"]
    assert len(desktop_calls) == 1

    mode["value"] = "steps"
    second = asyncio.run(voice_desktop_actions.run_desktop_goal("点确定", user_id=_USER))
    assert second == voice_desktop_actions._FAILURE_REPLIES["USER_TAKEOVER"]
    assert session_calls == ["session_status"]
    assert len(desktop_calls) == 2


def test_ws_stopped_desktop_goal_prompts_resume_then_executes_new_direction(monkeypatch) -> None:
    from app.services import mcp_server

    client = _make_ws_client(monkeypatch)
    session_calls: list[str] = []
    desktop_calls: list[dict] = []
    direct_calls: list[str] = []

    async def fake_screen(_user_id: str) -> str:
        return "前台窗口：「无标题 - 记事本」（应用：记事本）"

    async def fake_goal(payload: dict) -> dict:
        desktop_calls.append(dict(payload))
        if len(desktop_calls) == 1:
            return {"ok": False, "errorCode": "USER_TAKEOVER"}
        return {
            "ok": True,
            "steps": [
                {
                    "index": 1,
                    "action": "click_label",
                    "ok": True,
                    "result": {"data": {"clicked": "确定"}},
                }
            ],
        }

    async def fake_session(action: str, _user_id: str) -> dict:
        session_calls.append(action)
        if action == "session_status":
            return {
                "ok": True,
                "result": {"success": True, "data": {"stopped": True, "userTaken": False}},
            }
        if action == "session_resume":
            return {"ok": True, "result": {"success": True, "data": {"ok": True}}}
        return {"ok": False}

    async def fake_direct(_thread_id: str, text: str, _user_id: str, _role_id: int, screen_context: str = ""):
        direct_calls.append(text)
        yield "不该走这里"

    monkeypatch.setattr(voice_desktop_actions, "read_screen_context", fake_screen)
    monkeypatch.setattr(voice_desktop_actions, "_call_desktop_session", fake_session)
    monkeypatch.setattr(mcp_server, "_tool_desktop_act", fake_goal)
    monkeypatch.setattr(voice_stream, "_direct_stream", fake_direct)

    events = _drive_text_turn(client, "点确定")
    assert [e["text"] for e in events if e["type"] == "final"] == ["好了，点了「确定」。"]
    assert len(desktop_calls) == 2
    assert session_calls == ["session_status", "session_resume"]
    assert direct_calls == []


def test_desktop_screen_view_command_only_matches_multi_screen_view_requests() -> None:
    for text in (
        "看看所有屏幕",
        "帮我看看所有屏幕",
        "把所有屏幕都看一遍",
        "同时看两块屏",
        "看看两块显示器",
        "把每个屏幕都看一下",
        "看看多屏",
        "看两块屏幕",
        "同时看看我的两块屏幕",
    ):
        assert voice_desktop_actions.desktop_screen_view_command(text) == "all", text
    for text in (
        "看看屏幕",
        "我屏幕上现在是什么窗口",
        "帮我打开记事本",
        "把所有屏幕上的按钮点一下",
        "同时看两块屏并点击确定",
        "把所有屏幕都截屏",
        "把记事本最小化",
        "刚才你看到两块屏幕上分别显示了什么",
        "刚才两块屏幕分别显示什么",
        "帮我看看刚才两块屏幕显示什么",
        "刚才后台收到的第1帧和第2帧分别显示了什么",
        "看看第二块屏幕上写的什么",
        "看看第2块屏幕",
    ):
        assert voice_desktop_actions.desktop_screen_view_command(text) is None, text


def _stash_fake_screen_image(data_url: str) -> str:
    from app.services.tool_image_delivery import stash_image

    return stash_image(
        {
            "data_url": data_url,
            "media_type": "image/png",
            "bytes": 8,
            "width": 1,
            "height": 1,
        }
    )


def test_run_desktop_screen_view_summarizes_each_screen_in_order(monkeypatch) -> None:
    from app.services import agent_security_prefs, mcp_server
    from app.services.tool_image_delivery import reset_image_stash

    reset_image_stash()
    cid0 = _stash_fake_screen_image("data:image/png;base64,AAA0")
    cid1 = _stash_fake_screen_image("data:image/png;base64,AAA1")
    observe_calls: list[tuple[dict, str]] = []
    vision_calls: list[tuple[dict, str]] = []

    async def fake_observe(arguments: dict) -> dict:
        observe_calls.append(
            (dict(arguments), agent_security_prefs.current_security_principal())
        )
        return {
            "tool": "desktop_observe",
            "ok": True,
            "multiDisplay": True,
            "screens": [
                {"displayIndex": 0, "ok": True, "image": {"content_id": cid0}},
                {"displayIndex": 1, "ok": True, "image": {"content_id": cid1}},
            ],
            "images": [
                {"content_id": cid0},
                {"content_id": cid1},
            ],
        }

    async def fake_vision(arguments: dict) -> dict:
        vision_calls.append(
            (dict(arguments), agent_security_prefs.current_security_principal())
        )
        if arguments["image_url"].endswith("AAA0"):
            return {"ok": True, "analysis": "左边屏幕打开记事本，正在编辑一段文字。"}
        return {"ok": True, "analysis": "右边屏幕打开浏览器，停在搜索页面。"}

    monkeypatch.setattr(mcp_server, "_tool_desktop_observe", fake_observe)
    monkeypatch.setattr(mcp_server, "_tool_vision_analyze", fake_vision)
    reply = asyncio.run(voice_desktop_actions.run_desktop_screen_view(_USER2))
    assert reply == (
        "现在看到 2 块屏。第1块屏：左边屏幕打开记事本，正在编辑一段文字；"
        "第2块屏：右边屏幕打开浏览器，停在搜索页面。"
    )
    assert observe_calls == [
        (
            {"allDisplays": True, "includeWindow": False, "maxWidth": 1280, "timeout": 4000},
            _USER2,
        )
    ]
    assert len(vision_calls) == 2
    assert [call[0]["image_url"] for call in vision_calls] == [
        "data:image/png;base64,AAA0",
        "data:image/png;base64,AAA1",
    ]
    assert all(call[1] == _USER2 for call in vision_calls)
    assert all("Windows 电脑屏幕截图" in call[0]["task"] for call in vision_calls)


def _data_url_png(width: int, height: int, rgb: tuple[int, int, int]) -> str:
    import base64
    import io

    from PIL import Image

    buf = io.BytesIO()
    Image.new("RGB", (width, height), rgb).save(buf, format="PNG")
    return "data:image/png;base64," + base64.b64encode(buf.getvalue()).decode("ascii")


def _tiny_png_data_url(rgb: tuple[int, int, int]) -> str:
    import base64
    import io

    from PIL import Image

    buf = io.BytesIO()
    Image.new("RGB", (40, 24), rgb).save(buf, format="PNG")
    return "data:image/png;base64," + base64.b64encode(buf.getvalue()).decode("ascii")


def test_run_desktop_screen_view_builds_one_numbered_mosaic_for_multiple_screens(monkeypatch) -> None:
    import base64
    import io

    from PIL import Image

    from app.services import agent_security_prefs, mcp_server
    from app.services.tool_image_delivery import reset_image_stash

    reset_image_stash()
    cid0 = _stash_fake_screen_image(_tiny_png_data_url((30, 80, 180)))
    cid1 = _stash_fake_screen_image(_tiny_png_data_url((180, 70, 30)))
    vision_calls: list[tuple[dict, str]] = []

    async def fake_observe(_arguments: dict) -> dict:
        return {
            "ok": True,
            "multiDisplay": True,
            "screens": [
                {"displayIndex": 0, "ok": True, "image": {"content_id": cid0}},
                {"displayIndex": 1, "ok": True, "image": {"content_id": cid1}},
            ],
        }

    async def fake_vision(arguments: dict) -> dict:
        vision_calls.append(
            (dict(arguments), agent_security_prefs.current_security_principal())
        )
        return {"ok": True, "analysis": "第1块屏是蓝色页面；第2块屏是橙色页面。"}

    monkeypatch.setattr(mcp_server, "_tool_desktop_observe", fake_observe)
    monkeypatch.setattr(mcp_server, "_tool_vision_analyze", fake_vision)
    reply = asyncio.run(voice_desktop_actions.run_desktop_screen_view(_USER2))
    assert reply == "现在看到 2 块屏，拼成一张图一起看的：第1块屏是蓝色页面；第2块屏是橙色页面。"
    assert len(vision_calls) == 1
    assert vision_calls[0][0]["task"] == voice_desktop_actions._SCREEN_MOSAIC_VISION_TASK
    assert vision_calls[0][1] == _USER2
    mosaic_url = vision_calls[0][0]["image_url"]
    assert mosaic_url.startswith("data:image/png;base64,")
    mosaic = Image.open(
        io.BytesIO(base64.b64decode(mosaic_url.split(";base64,", 1)[1]))
    )
    assert mosaic.width > 2 * 40
    assert mosaic.height >= 24


def test_build_screen_mosaic_falls_back_when_any_screen_image_is_invalid() -> None:
    assert (
        voice_desktop_actions.build_screen_mosaic(
            [("1", "data:image/png;base64,AAA0"), ("2", _tiny_png_data_url((1, 2, 3)))]
        )
        is None
    )
    assert (
        voice_desktop_actions.build_screen_mosaic([("1", _tiny_png_data_url((1, 2, 3)))])
        is None
    )


def test_build_screen_mosaic_sixteen_screens_uses_four_columns() -> None:
    import base64
    import io

    from PIL import Image

    colours = [(index * 13 % 256, index * 29 % 256, index * 47 % 256) for index in range(16)]
    url = voice_desktop_actions.build_screen_mosaic(
        [(str(index + 1), _tiny_png_data_url(colour)) for index, colour in enumerate(colours)]
    )
    assert isinstance(url, str) and url.startswith("data:image/png;base64,")
    mosaic = Image.open(io.BytesIO(base64.b64decode(url.split(";base64,", 1)[1])))
    assert mosaic.size == (1600, 1000)
    gap = voice_desktop_actions._SCREEN_MOSAIC_GAP
    cell_w = (1600 - gap * 5) // 4
    cell_h = (1000 - gap * 5) // 4
    for index, colour in enumerate(colours):
        row, col = divmod(index, 4)
        cell_x = gap + col * (cell_w + gap)
        cell_y = gap + row * (cell_h + gap)
        off_x = cell_x + (cell_w - 40) // 2
        off_y = cell_y + (cell_h - 24) // 2
        # 取小图左上角、避开左上角编号徽标覆盖区域(徽标从 off_x+10 / off_y+8 起)。
        assert mosaic.getpixel((off_x + 5, off_y + 5))[:3] == colour


def test_run_desktop_screen_view_single_fallback_when_layout_unavailable(monkeypatch) -> None:
    from app.services import mcp_server
    from app.services.tool_image_delivery import reset_image_stash

    reset_image_stash()
    cid = _stash_fake_screen_image("data:image/png;base64,SINGLE")

    async def fake_observe(_arguments: dict) -> dict:
        return {
            "tool": "desktop_observe",
            "ok": True,
            "multiDisplay": False,
            "multiDisplayUnavailable": "当前端没有返回显示器列表",
            "image": {"content_id": cid},
        }

    async def fake_vision(arguments: dict) -> dict:
        assert arguments["image_url"] == "data:image/png;base64,SINGLE"
        return {"ok": True, "analysis": "当前屏幕是记事本。"}

    monkeypatch.setattr(mcp_server, "_tool_desktop_observe", fake_observe)
    monkeypatch.setattr(mcp_server, "_tool_vision_analyze", fake_vision)
    reply = asyncio.run(voice_desktop_actions.run_desktop_screen_view(_USER))
    assert reply == "现在只能看到当前这一块屏幕：当前屏幕是记事本。"


def test_run_desktop_screen_view_privacy_and_partial_vision_failures(monkeypatch) -> None:
    from app.services import mcp_server
    from app.services.tool_image_delivery import reset_image_stash

    reset_image_stash()
    vision_called = {"count": 0}

    async def privacy_observe(_arguments: dict) -> dict:
        return {
            "ok": False,
            "errorCode": "PRIVACY_SHIELDED",
            "screens": [
                {"displayIndex": 0, "ok": False, "errorCode": "PRIVACY_SHIELDED"},
                {"displayIndex": 1, "ok": False, "errorCode": "PRIVACY_SHIELDED"},
            ],
        }

    async def fake_vision(_arguments: dict) -> dict:
        vision_called["count"] += 1
        return {"ok": False, "errorCode": "VISION_FAILED"}

    monkeypatch.setattr(mcp_server, "_tool_desktop_observe", privacy_observe)
    monkeypatch.setattr(mcp_server, "_tool_vision_analyze", fake_vision)
    reply = asyncio.run(voice_desktop_actions.run_desktop_screen_view(_USER))
    assert reply == voice_desktop_actions._FAILURE_REPLIES["PRIVACY_SHIELDED"]
    assert vision_called["count"] == 0

    cid0 = _stash_fake_screen_image("data:image/png;base64,FAIL0")
    cid1 = _stash_fake_screen_image("data:image/png;base64,OK1")

    async def partial_observe(_arguments: dict) -> dict:
        return {
            "ok": True,
            "multiDisplay": True,
            "screens": [
                {"displayIndex": 0, "ok": True, "image": {"content_id": cid0}},
                {"displayIndex": 1, "ok": True, "image": {"content_id": cid1}},
            ],
        }

    async def partial_vision(arguments: dict) -> dict:
        if arguments["image_url"].endswith("FAIL0"):
            return {"ok": False, "errorCode": "VISION_TIMEOUT"}
        return {"ok": True, "analysis": "右边屏幕是浏览器。"}

    monkeypatch.setattr(mcp_server, "_tool_desktop_observe", partial_observe)
    monkeypatch.setattr(mcp_server, "_tool_vision_analyze", partial_vision)
    reply = asyncio.run(voice_desktop_actions.run_desktop_screen_view(_USER))
    assert reply == "一共 2 块屏，看清了 1 块。第1块屏没看清；第2块屏：右边屏幕是浏览器。"


def test_run_desktop_screen_view_observe_timeout_is_conversational(monkeypatch) -> None:
    from app.services import mcp_server

    async def slow_observe(_arguments: dict) -> dict:
        await asyncio.sleep(0.2)
        return {"ok": True}

    monkeypatch.setattr(voice_desktop_actions, "SCREEN_VIEW_OBSERVE_TIMEOUT_S", 0.01)
    monkeypatch.setattr(mcp_server, "_tool_desktop_observe", slow_observe)
    reply = asyncio.run(voice_desktop_actions.run_desktop_screen_view(_USER))
    assert reply == "看多块屏幕等太久了，这次没看完，再说一次“看看所有屏幕”，我重试。"


def test_ws_voice_multi_screen_view_short_circuits_desktop_and_chat(monkeypatch) -> None:
    client = _make_ws_client(monkeypatch)
    view_calls: list[str] = []
    screen_calls: list[str] = []
    goal_calls: list[dict] = []
    direct_calls: list[str] = []

    async def fake_view(*, user_id: str) -> str:
        view_calls.append(user_id)
        return "现在看到 2 块屏。第1块屏：记事本；第2块屏：浏览器。"

    async def fake_screen(user_id: str) -> str:
        screen_calls.append(user_id)
        return ""

    async def fake_goal(*_args, **_kwargs):
        goal_calls.append({"called": True})
        return None

    async def fake_direct(*args, **_kwargs):
        direct_calls.append(args[1] if len(args) > 1 else "")
        yield "不该走这里"

    monkeypatch.setattr(voice_desktop_actions, "run_desktop_screen_view", fake_view)
    monkeypatch.setattr(voice_desktop_actions, "read_screen_context", fake_screen)
    monkeypatch.setattr(voice_desktop_actions, "run_desktop_goal", fake_goal)
    monkeypatch.setattr(voice_stream, "_direct_stream", fake_direct)
    events = _drive_text_turn(client, "看看所有屏幕")
    finals = [e["text"] for e in events if e["type"] == "final"]
    assert finals == ["现在看到 2 块屏。第1块屏：记事本；第2块屏：浏览器。"]
    assert view_calls == [_USER]
    assert screen_calls == []
    assert goal_calls == []
    assert direct_calls == []


def test_live_screen_frame_context_analyzes_latest_changed_frame(monkeypatch) -> None:
    from app.services import mcp_server

    vision_calls: list[dict] = []

    async def fake_vision(arguments: dict) -> dict:
        vision_calls.append(dict(arguments))
        await asyncio.sleep(0.01)
        return {"ok": True, "analysis": f"画面里有 {len(vision_calls)} 个窗口"}

    monkeypatch.setattr(mcp_server, "_tool_vision_analyze", fake_vision)

    async def run() -> tuple[bool, bool, bool, str, tuple[int, int]]:
        ctx = voice_desktop_actions.LiveScreenFrameContext(_USER)
        accepted = await ctx.submit("data:image/png;base64,AAAA")
        bad_scheme = await ctx.submit("data:text/html;base64,AAAA")
        too_long = await ctx.submit("data:image/png;base64," + "A" * 5_000_001)
        await asyncio.sleep(0.05)
        summary = ctx.summary()
        stats = ctx.stats
        await ctx.close()
        return accepted, bad_scheme, too_long, summary, stats

    accepted, bad_scheme, too_long, summary, stats = asyncio.run(run())
    assert accepted is True
    assert bad_scheme is False
    assert too_long is False
    assert vision_calls and vision_calls[0]["task"] == voice_desktop_actions._SCREEN_FRAME_VISION_TASK
    assert summary == "画面里有 1 个窗口"
    assert stats == (1, 1)


def test_live_screen_frame_context_accepts_jpeg_video_frames_and_coalesces_burst(
    monkeypatch,
) -> None:
    from app.services import mcp_server

    async def fake_vision(arguments: dict) -> dict:
        await asyncio.sleep(0.01)
        return {"ok": True, "analysis": "视频帧最新画面"}

    monkeypatch.setattr(mcp_server, "_tool_vision_analyze", fake_vision)

    async def run() -> tuple[bool, str, tuple[int, int]]:
        ctx = voice_desktop_actions.LiveScreenFrameContext(_USER)
        accepted = True
        for index in range(30):
            accepted = accepted and await ctx.submit(
                f"data:image/jpeg;base64,FRAME{index:03d}", 0
            )
        for _ in range(100):
            if ctx.summary():
                break
            await asyncio.sleep(0.01)
        summary = ctx.summary()
        stats = ctx.stats
        await ctx.close()
        return accepted, summary, stats

    accepted, summary, stats = asyncio.run(run())
    assert accepted is True
    assert summary == "视频帧最新画面"
    assert stats[0] == 30


def test_live_screen_frame_context_publishes_completed_frame_while_newer_pending(
    monkeypatch,
) -> None:
    from app.services import mcp_server

    first_entered = asyncio.Event()
    release_first = asyncio.Event()
    second_entered = asyncio.Event()
    release_second = asyncio.Event()
    analyzed_tags: list[str] = []

    async def fake_vision(arguments: dict) -> dict:
        tag = str(arguments.get("image_url", ""))[-4:]
        analyzed_tags.append(tag)
        if tag == "AAA0":
            first_entered.set()
            await release_first.wait()
            return {"ok": True, "analysis": "旧画面"}
        second_entered.set()
        await release_second.wait()
        return {"ok": True, "analysis": "新画面"}

    monkeypatch.setattr(mcp_server, "_tool_vision_analyze", fake_vision)

    async def run() -> tuple[str, tuple[int, int], str, tuple[int, int]]:
        ctx = voice_desktop_actions.LiveScreenFrameContext(_USER)
        await ctx.submit("data:image/png;base64,AAA0", 0)
        await asyncio.wait_for(first_entered.wait(), timeout=1.0)
        # 第一帧还在看图时同一块屏来了更新的一帧:有界并发让新帧立刻开始看图,
        # 旧帧先完成时先补位旧摘要,新帧完成后以新摘要为准。
        await ctx.submit("data:image/png;base64,BBB0", 0)
        await asyncio.wait_for(second_entered.wait(), timeout=1.0)
        assert analyzed_tags == ["AAA0", "BBB0"]
        release_first.set()
        for _ in range(100):
            if ctx.summary():
                break
            await asyncio.sleep(0.01)
        interim_summary = ctx.summary()
        interim_stats = ctx.stats
        release_second.set()
        for _ in range(100):
            if ctx.summary() == "新画面":
                break
            await asyncio.sleep(0.01)
        final_summary = ctx.summary()
        final_stats = ctx.stats
        await ctx.close()
        return interim_summary, interim_stats, final_summary, final_stats

    interim_summary, interim_stats, final_summary, final_stats = asyncio.run(run())
    assert analyzed_tags == ["AAA0", "BBB0"]
    assert interim_summary == "旧画面"
    assert interim_stats == (2, 1)
    assert final_summary == "新画面"
    assert final_stats == (2, 2)


def test_live_screen_frame_context_bounds_concurrency_and_keeps_summary_monotonic(
    monkeypatch,
) -> None:
    from app.services import mcp_server

    entered: list[str] = []
    started: dict[str, asyncio.Event] = {}
    release: dict[str, asyncio.Event] = {}

    def event_for(bucket: dict[str, asyncio.Event], tag: str) -> asyncio.Event:
        return bucket.setdefault(tag, asyncio.Event())

    async def fake_vision(arguments: dict) -> dict:
        tag = str(arguments.get("image_url", ""))[-4:]
        entered.append(tag)
        event_for(started, tag).set()
        await event_for(release, tag).wait()
        return {"ok": True, "analysis": f"画面{tag}"}

    monkeypatch.setattr(mcp_server, "_tool_vision_analyze", fake_vision)

    async def wait_summary(ctx, expected: str) -> None:
        for _ in range(100):
            if ctx.summary() == expected:
                return
            await asyncio.sleep(0.01)
        raise AssertionError(f"摘要未等到 {expected!r},当前为 {ctx.summary()!r}")

    async def run() -> tuple[list[str], str, tuple[int, int]]:
        ctx = voice_desktop_actions.LiveScreenFrameContext(_USER)
        await ctx.submit("data:image/png;base64,AAA0", 0)
        await asyncio.wait_for(event_for(started, "AAA0").wait(), timeout=1.0)
        await ctx.submit("data:image/png;base64,BBB0", 0)
        await asyncio.wait_for(event_for(started, "BBB0").wait(), timeout=1.0)
        # 同一块屏最多两帧在途:第三帧先排队,不无限并发刷视觉模型。
        await ctx.submit("data:image/png;base64,CCC0", 0)
        await asyncio.sleep(0.05)
        before_release = list(entered)
        event_for(release, "BBB0").set()
        await wait_summary(ctx, "画面BBB0")
        event_for(release, "AAA0").set()
        await asyncio.sleep(0.05)
        after_stale = ctx.summary()
        await asyncio.wait_for(event_for(started, "CCC0").wait(), timeout=1.0)
        event_for(release, "CCC0").set()
        await wait_summary(ctx, "画面CCC0")
        stats = ctx.stats
        await ctx.close()
        return before_release, after_stale, stats

    before_release, after_stale, stats = asyncio.run(run())
    assert before_release == ["AAA0", "BBB0"]
    assert after_stale == "画面BBB0"
    assert stats == (3, 2)


def test_live_screen_frame_context_clears_old_summary_when_latest_frame_fails(
    monkeypatch,
) -> None:
    from app.services import mcp_server

    async def fake_vision(arguments: dict) -> dict:
        tag = str(arguments.get("image_url", ""))[-4:]
        if tag == "AAA0":
            return {"ok": True, "analysis": "旧画面"}
        return {"ok": False, "errorCode": "VISION_FAILED"}

    monkeypatch.setattr(mcp_server, "_tool_vision_analyze", fake_vision)

    async def run() -> tuple[str, str, tuple[int, int]]:
        ctx = voice_desktop_actions.LiveScreenFrameContext(_USER)
        await ctx.submit("data:image/png;base64,AAA0", 0)
        await asyncio.sleep(0.05)
        before = ctx.summary()
        await ctx.submit("data:image/png;base64,BBB0", 0)
        await asyncio.sleep(0.05)
        after = ctx.summary()
        stats = ctx.stats
        await ctx.close()
        return before, after, stats

    before, after, stats = asyncio.run(run())
    assert before == "旧画面"
    assert after == ""
    assert stats == (2, 1)


def test_live_screen_frame_context_clears_old_summary_when_latest_frame_returns_empty(
    monkeypatch,
) -> None:
    from app.services import mcp_server

    monkeypatch.setattr(voice_desktop_actions, "LIVE_SCREEN_RETRY_DELAYS_S", (30.0, 30.0))

    async def fake_vision(arguments: dict) -> dict:
        tag = str(arguments.get("image_url", ""))[-4:]
        if tag == "AAA0":
            return {"ok": True, "analysis": "旧画面"}
        return {"ok": True, "analysis": "   "}

    monkeypatch.setattr(mcp_server, "_tool_vision_analyze", fake_vision)

    async def run() -> tuple[str, str, tuple[int, int]]:
        ctx = voice_desktop_actions.LiveScreenFrameContext(_USER)
        await ctx.submit("data:image/png;base64,AAA0", 0)
        await asyncio.sleep(0.05)
        before = ctx.summary()
        await ctx.submit("data:image/png;base64,BBB0", 0)
        await asyncio.sleep(0.05)
        after = ctx.summary()
        stats = ctx.stats
        await ctx.close()
        return before, after, stats

    before, after, stats = asyncio.run(run())
    assert before == "旧画面"
    assert after == ""
    assert stats == (2, 1)


def test_live_screen_frame_context_retries_failed_latest_frame_until_recovered(
    monkeypatch,
) -> None:
    from app.services import mcp_server

    monkeypatch.setattr(voice_desktop_actions, "LIVE_SCREEN_RETRY_DELAYS_S", (0.05, 0.05))
    calls: list[str] = []

    async def fake_vision(arguments: dict) -> dict:
        calls.append(str(arguments.get("image_url", ""))[-4:])
        if len(calls) < 3:
            return {"ok": False, "errorCode": "VISION_FAILED"}
        return {"ok": True, "analysis": "恢复后的静态屏幕"}

    monkeypatch.setattr(mcp_server, "_tool_vision_analyze", fake_vision)

    async def run() -> tuple[str, str, tuple[int, int]]:
        ctx = voice_desktop_actions.LiveScreenFrameContext(_USER)
        await ctx.submit("data:image/png;base64,AAA0", 0)
        for _ in range(40):
            if ctx.summary():
                break
            await asyncio.sleep(0.05)
        summary = ctx.summary()
        stats = ctx.stats
        await ctx.close()
        return summary, "".join(calls), stats

    summary, analyzed_tags, stats = asyncio.run(run())
    assert summary == "恢复后的静态屏幕"
    assert analyzed_tags == "AAA0AAA0AAA0"
    assert stats == (1, 1)


def test_live_screen_frame_context_stops_retrying_after_budget_and_new_frame_resets(
    monkeypatch,
) -> None:
    from app.services import mcp_server

    monkeypatch.setattr(voice_desktop_actions, "LIVE_SCREEN_RETRY_DELAYS_S", (0.05, 0.05))
    calls: list[str] = []

    async def fake_vision(arguments: dict) -> dict:
        tag = str(arguments.get("image_url", ""))[-4:]
        calls.append(tag)
        if tag == "AAA0":
            return {"ok": False, "errorCode": "VISION_FAILED"}
        return {"ok": True, "analysis": "新画面"}

    monkeypatch.setattr(mcp_server, "_tool_vision_analyze", fake_vision)

    async def run() -> tuple[list[str], str, str, tuple[int, int]]:
        ctx = voice_desktop_actions.LiveScreenFrameContext(_USER)
        await ctx.submit("data:image/png;base64,AAA0", 0)
        await asyncio.sleep(0.25)
        before_new_frame = list(calls)
        await ctx.submit("data:image/png;base64,BBB0", 0)
        for _ in range(40):
            if ctx.summary():
                break
            await asyncio.sleep(0.05)
        summary = ctx.summary()
        stats = ctx.stats
        await ctx.close()
        return before_new_frame, "".join(calls), summary, stats

    before_new_frame, tags, summary, stats = asyncio.run(run())
    # 两次自动重试(共 1 次首判 + 2 次重试)后停止,不会无限刷视觉模型;新帧提交后重新获得首判加两次重试预算。
    assert before_new_frame == ["AAA0", "AAA0", "AAA0"]
    assert tags == "AAA0AAA0AAA0BBB0"
    assert summary == "新画面"
    assert stats == (2, 1)


def test_live_screen_frame_context_cleans_up_after_close() -> None:
    async def run() -> tuple[bool, str]:
        ctx = voice_desktop_actions.LiveScreenFrameContext(_USER)
        await ctx.close()
        after_close = await ctx.submit("data:image/png;base64,AAAA")
        return after_close, "closed:" + str(after_close)

    after_close, after = asyncio.run(run())
    assert after_close is False
    assert after == "closed:False"


def test_live_screen_frame_context_combines_displays(monkeypatch) -> None:
    from app.services import mcp_server

    async def fake_vision(arguments: dict) -> dict:
        tag = str(arguments.get("image_url", ""))[-4:]
        await asyncio.sleep(0.01)
        return {"ok": True, "analysis": f"画面{tag}"}

    monkeypatch.setattr(mcp_server, "_tool_vision_analyze", fake_vision)

    async def run() -> tuple[bool, bool, str, tuple[int, int]]:
        ctx = voice_desktop_actions.LiveScreenFrameContext(_USER)
        ok0 = await ctx.submit("data:image/png;base64,AAA0", 0)
        ok1 = await ctx.submit("data:image/png;base64,AAA1", 1)
        await asyncio.sleep(0.08)
        summary = ctx.summary()
        stats = ctx.stats
        await ctx.close()
        return ok0, ok1, summary, stats

    ok0, ok1, summary, stats = asyncio.run(run())
    assert ok0 is True and ok1 is True
    assert summary == "第1块屏：画面AAA0；第2块屏：画面AAA1"
    assert stats == (2, 2)


def test_live_screen_frame_context_accepts_sixteen_displays_and_drops_out_of_range(monkeypatch) -> None:
    from app.services import mcp_server

    async def fake_vision(arguments: dict) -> dict:
        tag = str(arguments.get("image_url", ""))[-4:]
        await asyncio.sleep(0.01)
        return {"ok": True, "analysis": f"画面{tag}"}

    monkeypatch.setattr(mcp_server, "_tool_vision_analyze", fake_vision)

    async def run() -> tuple[list[bool], str, bool, str, tuple[int, int]]:
        ctx = voice_desktop_actions.LiveScreenFrameContext(_USER)
        accepted = []
        for index in range(16):
            accepted.append(
                await ctx.submit(f"data:image/png;base64,AAA{index}", index, 16)
            )
        await asyncio.sleep(0.25)
        before = ctx.summary()
        # 非法/越界索引(第 17 块屏)必须静默丢弃,不能回落成 0 号屏覆盖第 1 块屏。
        invalid = await ctx.submit("data:image/png;base64,ZZZ9", 16, 16)
        malformed = await ctx.submit("data:image/png;base64,ZZZ8", "bad", 16)
        await asyncio.sleep(0.08)
        after = ctx.summary()
        stats = ctx.stats
        await ctx.close()
        return accepted, before, invalid, after, stats

    accepted, before, invalid, after, stats = asyncio.run(run())
    assert accepted == [True] * 16
    expected = "；".join(
        f"第{index + 1}块屏：画面{(f'AAA{index}')[-4:]}" for index in range(16)
    )
    assert before == expected
    assert invalid is True
    assert after == before
    assert stats == (16, 16)


def test_live_screen_frame_context_decodes_h264_packets_and_resets_on_keyframe(
    monkeypatch,
) -> None:
    av = pytest.importorskip("av")
    from PIL import Image

    from app.services import mcp_server

    def make_packets(colors: list[tuple[int, int, int]]) -> list[bytes]:
        ctx = av.CodecContext.create("libx264", "w")
        ctx.width = 64
        ctx.height = 48
        ctx.pix_fmt = "yuv420p"
        ctx.time_base = Fraction(1, 30)
        ctx.framerate = Fraction(30, 1)
        ctx.options = {"preset": "ultrafast", "tune": "zerolatency", "g": "30", "bf": "0"}
        ctx.open()
        packets: list[bytes] = []
        for index, color in enumerate(colors):
            image = Image.new("RGB", (64, 48), color)
            frame = av.VideoFrame.from_image(image).reformat(format="yuv420p")
            frame.pts = index
            packets.extend(bytes(packet) for packet in ctx.encode(frame))
        packets.extend(bytes(packet) for packet in ctx.encode())
        return packets

    seen_urls: list[str] = []
    seen_colors: list[str] = []

    async def fake_vision(arguments: dict) -> dict:
        url = str(arguments.get("image_url", ""))
        seen_urls.append(url)
        _, _, payload = url.partition(";base64,")
        image = Image.open(io.BytesIO(base64.b64decode(payload))).convert("RGB")
        pixel = image.getpixel((32, 24))
        color = max(
            (("红", pixel[0]), ("绿", pixel[1]), ("蓝", pixel[2])),
            key=lambda item: item[1],
        )[0]
        seen_colors.append(color)
        await asyncio.sleep(0.01)
        return {"ok": True, "analysis": f"{color}屏"}

    monkeypatch.setattr(mcp_server, "_tool_vision_analyze", fake_vision)

    async def wait_for(ctx: voice_desktop_actions.LiveScreenFrameContext, text: str) -> str:
        for _ in range(200):
            if ctx.summary() == text:
                return ctx.summary()
            await asyncio.sleep(0.01)
        return ctx.summary()

    async def run() -> tuple[list[bool], list[str], bool, bool, bool, tuple[int, int]]:
        ctx = voice_desktop_actions.LiveScreenFrameContext(_USER)
        results: list[bool] = []
        # 第一组:关键帧红 + P 帧绿,验证逐包连续解码。
        red_green_packets = make_packets([(255, 0, 0), (0, 255, 0)])
        results.append(
            await ctx.submit(
                "data:video/h264;base64," + base64.b64encode(red_green_packets[0]).decode(),
                0,
                1,
                voice_desktop_actions._annexb_h264_has_sps(red_green_packets[0]),
            )
        )
        first_ctx = ctx._h264_decoders[0]._ctx
        red_summary = await wait_for(ctx, "红屏")
        results.append(
            await ctx.submit(
                "data:video/h264;base64," + base64.b64encode(red_green_packets[1]).decode(),
                0,
                1,
                False,
            )
        )
        green_summary = await wait_for(ctx, "绿屏")
        # 第二组:换成另一路码流的关键帧(蓝)直接覆盖,冲刷缓冲并复用同一解码器(不反复新建线程池)。
        blue_packets = make_packets([(0, 0, 255)])
        results.append(
            await ctx.submit(
                "data:video/h264;base64," + base64.b64encode(blue_packets[0]).decode(),
                0,
                1,
                True,
            )
        )
        blue_summary = await wait_for(ctx, "蓝屏")
        bad = await ctx.submit("data:video/h264;base64,***", 0, 1, True)
        reused = first_ctx is not None and ctx._h264_decoders[0]._ctx is first_ctx
        stats = ctx.stats
        await ctx.close()
        return results, [red_summary, green_summary, blue_summary], bad, all(
            url.startswith("data:image/jpeg;base64,") for url in seen_urls
        ), reused, stats

    results, summaries, bad, urls_are_jpeg, reused, stats = asyncio.run(run())
    assert results == [True, True, True]
    assert summaries == ["红屏", "绿屏", "蓝屏"]
    assert bad is False
    assert urls_are_jpeg is True
    assert reused is True
    assert seen_colors == ["红", "绿", "蓝"]
    assert stats[0] == 3


def test_live_screen_frame_context_decodes_four_independent_h264_screens(
    monkeypatch,
) -> None:
    av = pytest.importorskip("av")
    from PIL import Image

    from app.services import mcp_server

    def keyframe(color: tuple[int, int, int]) -> bytes:
        ctx = av.CodecContext.create("libx264", "w")
        ctx.width = 32
        ctx.height = 24
        ctx.pix_fmt = "yuv420p"
        ctx.time_base = Fraction(1, 30)
        ctx.framerate = Fraction(30, 1)
        ctx.options = {"preset": "ultrafast", "tune": "zerolatency", "g": "30", "bf": "0"}
        ctx.open()
        frame = av.VideoFrame.from_image(Image.new("RGB", (32, 24), color))
        frame = frame.reformat(format="yuv420p")
        frame.pts = 0
        packets = [bytes(packet) for packet in ctx.encode(frame)]
        packets.extend(bytes(packet) for packet in ctx.encode())
        return packets[0]

    async def fake_vision(arguments: dict) -> dict:
        url = str(arguments.get("image_url", ""))
        _, _, payload = url.partition(";base64,")
        image = Image.open(io.BytesIO(base64.b64decode(payload))).convert("RGB")
        pixel = image.getpixel((16, 12))
        if min(pixel) > 200:
            color = "白"
        else:
            color = max(
                (("红", pixel[0]), ("绿", pixel[1]), ("蓝", pixel[2])),
                key=lambda item: item[1],
            )[0]
        await asyncio.sleep(0.01)
        return {"ok": True, "analysis": f"{color}屏"}

    monkeypatch.setattr(mcp_server, "_tool_vision_analyze", fake_vision)

    async def run() -> tuple[list[bool], str, int, bool]:
        ctx = voice_desktop_actions.LiveScreenFrameContext(_USER)
        results = []
        for index, color in enumerate(
            [(255, 0, 0), (0, 255, 0), (0, 0, 255), (255, 255, 255)]
        ):
            raw = keyframe(color)
            results.append(
                await ctx.submit(
                    "data:video/h264;base64," + base64.b64encode(raw).decode(),
                    index,
                    4,
                    True,
                )
            )
        contexts = [decoder._ctx for decoder in ctx._h264_decoders.values()]
        summary = ""
        for _ in range(200):
            summary = ctx.summary()
            if summary == "第1块屏：红屏；第2块屏：绿屏；第3块屏：蓝屏；第4块屏：白屏":
                break
            await asyncio.sleep(0.01)
        count = len(ctx._h264_decoders)
        independent = len(contexts) == 4 and len({id(item) for item in contexts}) == 4
        await ctx.close()
        return results, summary, count, independent

    results, summary, count, independent = asyncio.run(run())
    assert results == [True, True, True, True]
    assert summary == "第1块屏：红屏；第2块屏：绿屏；第3块屏：蓝屏；第4块屏：白屏"
    assert count == 4
    assert independent is True


def test_live_screen_frame_context_analyzes_displays_concurrently(monkeypatch) -> None:
    from app.services import mcp_server

    first_started = asyncio.Event()
    release_first = asyncio.Event()
    second_done = asyncio.Event()

    async def fake_vision(arguments: dict) -> dict:
        tag = str(arguments.get("image_url", ""))[-4:]
        if tag == "AAA0":
            first_started.set()
            await release_first.wait()
            return {"ok": True, "analysis": "慢屏"}
        second_done.set()
        return {"ok": True, "analysis": "快屏"}

    monkeypatch.setattr(mcp_server, "_tool_vision_analyze", fake_vision)

    async def run() -> tuple[str, str, tuple[int, int]]:
        ctx = voice_desktop_actions.LiveScreenFrameContext(_USER)
        await ctx.submit("data:image/png;base64,AAA0", 0)
        await asyncio.wait_for(first_started.wait(), timeout=1.0)
        # 第1块屏的视觉调用还没返回时,第2块屏的新帧必须立刻并行分析,不能排队等第1块屏。
        await ctx.submit("data:image/png;base64,BBB1", 1)
        await asyncio.wait_for(second_done.wait(), timeout=1.0)
        before = ctx.summary()
        release_first.set()
        for _ in range(100):
            if "慢屏" in ctx.summary():
                break
            await asyncio.sleep(0.01)
        after = ctx.summary()
        stats = ctx.stats
        await ctx.close()
        return before, after, stats

    before, after, stats = asyncio.run(run())
    assert before == "第2块屏：快屏"
    assert after == "第1块屏：慢屏；第2块屏：快屏"
    assert stats == (2, 2)


def test_live_screen_frame_context_trims_stale_displays_after_count_shrinks(monkeypatch) -> None:
    from app.services import mcp_server

    async def fake_vision(arguments: dict) -> dict:
        tag = str(arguments.get("image_url", ""))[-4:]
        await asyncio.sleep(0.01)
        return {"ok": True, "analysis": f"画面{tag}"}

    monkeypatch.setattr(mcp_server, "_tool_vision_analyze", fake_vision)

    async def run() -> tuple[str, bool, bool, str, tuple[int, int]]:
        ctx = voice_desktop_actions.LiveScreenFrameContext(_USER)
        await ctx.submit("data:image/png;base64,AAA0", 0, 2)
        await ctx.submit("data:image/png;base64,AAA1", 1, 2)
        await asyncio.sleep(0.08)
        before = ctx.summary()
        # 副屏拔掉后桌面壳随帧回执 displayCount=1：先丢掉旧第2块屏,旧布局晚到的 index=1 帧静默忽略。
        late = await ctx.submit("data:image/png;base64,BBB1", 1, 1)
        ok0 = await ctx.submit("data:image/png;base64,CCC0", 0, 1)
        await asyncio.sleep(0.08)
        after = ctx.summary()
        stats = ctx.stats
        await ctx.close()
        return before, late, ok0, after, stats

    before, late, ok0, after, stats = asyncio.run(run())
    assert before == "第1块屏：画面AAA0；第2块屏：画面AAA1"
    assert late is True and ok0 is True
    assert after == "画面CCC0"
    assert stats == (3, 3)


def test_screen_frame_ws_requires_watch_enabled(monkeypatch) -> None:
    client = _make_ws_client(monkeypatch)
    with client.websocket_connect("/api/voice/stream?token=t") as ws:
        assert ws.receive_json()["type"] == "ready"
        ws.send_json({"type": "start"})
        assert ws.receive_json()["type"] == "started"
        ws.send_json(
            {"type": "screen_frame", "image": "data:image/png;base64,AAAA", "displayIndex": 0}
        )
        error = ws.receive_json()
        assert error["type"] == "error"
        assert error["stage"] == "screen_frame"
        ws.send_json({"type": "close"})
        assert ws.receive_json()["type"] == "closed"


def test_ws_watch_start_control_restores_watch_without_chat_turn(monkeypatch) -> None:
    client = _make_ws_client(monkeypatch)
    created = _capture_watchers(monkeypatch)
    direct_calls: list[str] = []

    async def fake_screen(_user_id: str) -> str:
        return "前台窗口：「记事本」（应用：记事本）"

    async def fake_direct(*_args, **_kwargs):
        direct_calls.append("called")
        yield "不该产生对话回复。"

    monkeypatch.setattr(voice_desktop_actions, "read_screen_context", fake_screen)
    monkeypatch.setattr(voice_stream, "_direct_stream", fake_direct)
    with client.websocket_connect("/api/voice/stream?token=t") as ws:
        assert ws.receive_json()["type"] == "ready"
        ws.send_json({"type": "start"})
        assert ws.receive_json()["type"] == "started"
        ws.send_json({"type": "watch_start"})
        event = ws.receive_json()
        assert event == {
            "type": "screen_watch",
            "enabled": True,
            "focusWindow": "记事本",
        }
        watcher = created[0]
        assert watcher.enabled and "记事本" in watcher._cache.get()
        ws.send_json({"type": "close"})
        assert ws.receive_json() == {
            "type": "screen_watch",
            "enabled": False,
            "focusWindow": "",
        }
        assert ws.receive_json()["type"] == "closed"
    assert not watcher.enabled
    assert direct_calls == []


def test_ws_watch_start_without_voice_start_then_start_reuses_connection(monkeypatch) -> None:
    """显式后台看屏:允许连接后先只发 watch_start(不开麦/不 start),之后再在同一连接发 start 开语音。"""
    client = _make_ws_client(monkeypatch)
    created = _capture_watchers(monkeypatch)

    async def fake_screen(_user_id: str) -> str:
        return "前台窗口：「记事本」（应用：记事本）"

    monkeypatch.setattr(voice_desktop_actions, "read_screen_context", fake_screen)
    with client.websocket_connect("/api/voice/stream?token=t") as ws:
        assert ws.receive_json()["type"] == "ready"
        ws.send_json({"type": "watch_start"})
        assert ws.receive_json() == {
            "type": "screen_watch",
            "enabled": True,
            "focusWindow": "记事本",
        }
        watcher = created[0]
        assert watcher.enabled and "记事本" in watcher._cache.get()
        ws.send_json({"type": "start"})
        started = ws.receive_json()
        assert started["type"] == "started"
        assert started["threadId"]
        assert watcher.enabled
        ws.send_json({"type": "close"})
        assert ws.receive_json() == {
            "type": "screen_watch",
            "enabled": False,
            "focusWindow": "",
        }
        assert ws.receive_json()["type"] == "closed"
    assert not watcher.enabled


def test_ws_watch_start_when_unreadable_reports_disabled(monkeypatch) -> None:
    client = _make_ws_client(monkeypatch)
    created = _capture_watchers(monkeypatch)

    async def empty_screen(_user_id: str) -> str:
        return ""

    monkeypatch.setattr(voice_desktop_actions, "read_screen_context", empty_screen)
    with client.websocket_connect("/api/voice/stream?token=t") as ws:
        assert ws.receive_json()["type"] == "ready"
        ws.send_json({"type": "start"})
        assert ws.receive_json()["type"] == "started"
        ws.send_json({"type": "watch_start"})
        assert ws.receive_json() == {
            "type": "screen_watch",
            "enabled": False,
            "focusWindow": "",
            "reason": "unavailable",
            "message": "现在读不到你的屏幕，请确认桌面端在线且已开启电脑控制。",
        }
        assert not created[0].enabled
        ws.send_json({"type": "close"})
        assert ws.receive_json()["type"] == "closed"


def test_ws_screen_frame_visual_summary_enters_next_turn_context(monkeypatch) -> None:
    from app.services import mcp_server

    app = FastAPI()
    app.include_router(voice_stream.router, prefix="/api")
    monkeypatch.setattr(voice_stream, "verify_access_token", lambda _t: {"userId": _USER, "roleId": 1})
    monkeypatch.setattr(voice_desktop_actions, "SCREEN_WATCH_INTERVAL_S", 0.05)
    _capture_watchers(monkeypatch)
    direct_calls: list[dict] = []

    async def fake_screen(_user_id: str) -> str:
        return "前台窗口：「记事本」（应用：记事本）"

    async def fake_vision(arguments: dict) -> dict:
        tag = str(arguments.get("image_url", ""))[-4:]
        if tag == "AAAA":
            return {"ok": True, "analysis": "记事本里刚打完一行待办"}
        return {"ok": True, "analysis": f"记事本里新内容{tag}"}

    async def fake_direct(_thread_id: str, text: str, _user_id: str, _role_id: int, screen_context: str = ""):
        direct_calls.append({"text": text, "screen_context": screen_context})
        yield "看到了。"

    async def _fake_stt(_wav: bytes, _language):
        return "你好"

    async def _fake_tts(_text: str, _voice: str) -> bytes:
        return b"ID3-fake-mp3"

    async def _fake_thread(_u: str, _r: int) -> str:
        return "th_voice_frame"

    monkeypatch.setattr(voice_stream, "_stt", _fake_stt)
    monkeypatch.setattr(voice_stream, "_tts", _fake_tts)
    monkeypatch.setattr(voice_stream, "_new_thread", _fake_thread)
    monkeypatch.setattr(voice_desktop_actions, "read_screen_context", fake_screen)
    monkeypatch.setattr(voice_stream, "_direct_stream", fake_direct)
    monkeypatch.setattr(mcp_server, "_tool_vision_analyze", fake_vision)

    client = TestClient(app)
    with client.websocket_connect("/api/voice/stream?token=t") as ws:
        assert ws.receive_json()["type"] == "ready"
        ws.send_json({"type": "start"})
        assert ws.receive_json()["type"] == "started"
        _send_text_collect(ws, "开始看屏")
        ws.send_json(
            {
                "type": "screen_frame",
                "image": "data:image/png;base64,AAAA",
                "displayIndex": 1,
                "changedRatio": 0.25,
                "displayCount": 2,
            }
        )
        time.sleep(0.25)
        turn = _send_text_collect(ws, "这个页面上写了什么")
        assert "连续看屏最新画面：第2块屏：记事本里刚打完一行待办" in direct_calls[-1]["screen_context"]
        assert turn and any(e.get("type") == "final" for e in turn)
        # 副屏拔掉后桌面壳回执 displayCount=1，旧第2块屏摘要必须从下一轮上下文消失。
        ws.send_json(
            {
                "type": "screen_frame",
                "image": "data:image/png;base64,BBBB",
                "displayIndex": 0,
                "changedRatio": 0.3,
                "displayCount": 1,
            }
        )
        time.sleep(0.25)
        _send_text_collect(ws, "现在屏幕上是什么")
        latest_context = direct_calls[-1]["screen_context"]
        assert "连续看屏最新画面：记事本里新内容BBBB" in latest_context
        assert "第2块屏" not in latest_context
        assert "一行待办" not in latest_context


def test_ws_screen_frame_recall_question_uses_live_summary_without_rescreenshot(monkeypatch) -> None:
    from app.services import mcp_server

    app = FastAPI()
    app.include_router(voice_stream.router, prefix="/api")
    monkeypatch.setattr(voice_stream, "verify_access_token", lambda _t: {"userId": _USER, "roleId": 1})
    monkeypatch.setattr(voice_desktop_actions, "SCREEN_WATCH_INTERVAL_S", 0.05)
    _capture_watchers(monkeypatch)
    direct_calls: list[dict] = []
    rescreenshot_calls: list[str] = []
    vision_replies = iter(["记事本里刚打完一行待办", "浏览器打开了项目文档"])

    async def fake_screen(_user_id: str) -> str:
        return "前台窗口：「记事本」（应用：记事本）"

    async def fake_vision(_arguments: dict) -> dict:
        return {"ok": True, "analysis": next(vision_replies)}

    async def fake_screen_view(_user_id: str) -> str:
        rescreenshot_calls.append(_user_id)
        return "不应该重新截屏"

    async def fake_direct(_thread_id: str, text: str, _user_id: str, _role_id: int, screen_context: str = ""):
        direct_calls.append({"text": text, "screen_context": screen_context})
        yield "第1块屏记事本、第2块屏浏览器。"

    async def _fake_stt(_wav: bytes, _language):
        return "你好"

    async def _fake_tts(_text: str, _voice: str) -> bytes:
        return b"ID3-fake-mp3"

    async def _fake_thread(_u: str, _r: int) -> str:
        return "th_voice_frame_recall"

    monkeypatch.setattr(voice_stream, "_stt", _fake_stt)
    monkeypatch.setattr(voice_stream, "_tts", _fake_tts)
    monkeypatch.setattr(voice_stream, "_new_thread", _fake_thread)
    monkeypatch.setattr(voice_desktop_actions, "read_screen_context", fake_screen)
    monkeypatch.setattr(voice_desktop_actions, "run_desktop_screen_view", fake_screen_view)
    monkeypatch.setattr(voice_stream, "_direct_stream", fake_direct)
    monkeypatch.setattr(mcp_server, "_tool_vision_analyze", fake_vision)

    client = TestClient(app)
    with client.websocket_connect("/api/voice/stream?token=t") as ws:
        assert ws.receive_json()["type"] == "ready"
        ws.send_json({"type": "start"})
        assert ws.receive_json()["type"] == "started"
        _send_text_collect(ws, "开始看屏")
        ws.send_json(
            {
                "type": "screen_frame",
                "image": "data:image/png;base64,AAAA",
                "displayIndex": 0,
                "changedRatio": 0.25,
            }
        )
        time.sleep(0.2)
        ws.send_json(
            {
                "type": "screen_frame",
                "image": "data:image/png;base64,BBBB",
                "displayIndex": 1,
                "changedRatio": 0.25,
            }
        )
        time.sleep(0.25)
        turn = _send_text_collect(ws, "刚才你看到两块屏幕上分别显示了什么?用口语简单说。")
        context = direct_calls[-1]["screen_context"]
        assert rescreenshot_calls == []
        assert "第1块屏：记事本里刚打完一行待办" in context
        assert "第2块屏：浏览器打开了项目文档" in context
        assert turn and any(e.get("type") == "final" for e in turn)


def test_live_screen_frame_context_clear_discards_inflight_and_allows_new_frame(
    monkeypatch,
) -> None:
    from app.services import mcp_server

    first_entered = asyncio.Event()
    release_first = asyncio.Event()

    async def fake_vision(arguments: dict) -> dict:
        tag = str(arguments.get("image_url", ""))[-4:]
        if tag == "AAA0":
            first_entered.set()
            await release_first.wait()
            return {"ok": True, "analysis": "隐私窗口之前的旧画面"}
        return {"ok": True, "analysis": "新画面"}

    monkeypatch.setattr(mcp_server, "_tool_vision_analyze", fake_vision)

    async def run() -> tuple[str, str, tuple[int, int]]:
        ctx = voice_desktop_actions.LiveScreenFrameContext(_USER)
        await ctx.submit("data:image/png;base64,AAA0", 0)
        await asyncio.wait_for(first_entered.wait(), timeout=1.0)
        # 看图期间前台进入隐私屏蔽/读不到窗口:清空画面和摘要,在途旧帧结果回来也不能写回。
        ctx.clear()
        release_first.set()
        await asyncio.sleep(0.05)
        after_clear = ctx.summary()
        await ctx.submit("data:image/png;base64,BBB0", 0)
        await asyncio.sleep(0.05)
        after_new = ctx.summary()
        stats = ctx.stats
        await ctx.close()
        return after_clear, after_new, stats

    after_clear, after_new, stats = asyncio.run(run())
    assert after_clear == ""
    assert after_new == "新画面"
    assert stats == (2, 1)


def test_live_screen_frame_context_foreground_unavailable_blocks_late_frames(
    monkeypatch,
) -> None:
    from app.services import mcp_server

    seen_tags: list[str] = []

    async def fake_vision(arguments: dict) -> dict:
        tag = str(arguments.get("image_url", ""))[-4:]
        seen_tags.append(tag)
        return {"ok": True, "analysis": f"看到{tag}"}

    monkeypatch.setattr(mcp_server, "_tool_vision_analyze", fake_vision)

    async def wait_summary(ctx, expected: str) -> None:
        for _ in range(100):
            if ctx.summary() == expected:
                return
            await asyncio.sleep(0.01)

    async def run() -> tuple[bool, bool, list[str]]:
        ctx = voice_desktop_actions.LiveScreenFrameContext(_USER)
        await ctx.submit("data:image/png;base64,AAAA", 0)
        await wait_summary(ctx, "看到AAAA")
        # 前台进入隐私屏蔽/读不到窗口:立即清空旧摘要,并拒绝隐私期间晚到的旧帧。
        ctx.set_foreground_available(False)
        after_block = ctx.summary()
        late_ok = await ctx.submit("data:image/png;base64,BBBB", 0)
        await asyncio.sleep(0.05)
        during_block = (ctx.summary(), ctx.stats)
        # 前台恢复可读后才重新放行新帧。
        ctx.set_foreground_available(True)
        accepted = await ctx.submit("data:image/png;base64,CCCC", 0)
        await wait_summary(ctx, "看到CCCC")
        restored = (ctx.summary(), ctx.stats)
        await ctx.close()
        assert after_block == ""
        assert late_ok is True
        assert during_block == ("", (1, 1))
        assert accepted is True
        assert restored == ("看到CCCC", (2, 2))
        return late_ok, accepted, seen_tags

    _, _, tags = asyncio.run(run())
    assert tags == ["AAAA", "CCCC"]


def test_ws_screen_frame_summary_cleared_when_foreground_unreadable_after_privacy(
    monkeypatch,
) -> None:
    from app.services import mcp_server

    app = FastAPI()
    app.include_router(voice_stream.router, prefix="/api")
    monkeypatch.setattr(voice_stream, "verify_access_token", lambda _t: {"userId": _USER, "roleId": 1})
    monkeypatch.setattr(voice_desktop_actions, "SCREEN_WATCH_INTERVAL_S", 0.05)
    _capture_watchers(monkeypatch)
    screen_state = {"allowed": True}
    direct_calls: list[dict] = []

    async def fake_screen(_user_id: str) -> str:
        if not screen_state["allowed"]:
            return ""
        return "前台窗口：「记事本」（应用：记事本）"

    vision_tags: list[str] = []

    async def fake_vision(arguments: dict) -> dict:
        tag = str(arguments.get("image_url", ""))[-4:]
        vision_tags.append(tag)
        if tag == "CCCC":
            return {"ok": True, "analysis": "恢复看屏后的新画面"}
        return {"ok": True, "analysis": "记事本里刚打完一行待办"}

    async def fake_direct(_thread_id: str, text: str, _user_id: str, _role_id: int, screen_context: str = ""):
        direct_calls.append({"text": text, "screen_context": screen_context})
        yield "好的。"

    async def _fake_stt(_wav: bytes, _language):
        return "你好"

    async def _fake_tts(_text: str, _voice: str) -> bytes:
        return b"ID3-fake-mp3"

    async def _fake_thread(_u: str, _r: int) -> str:
        return "th_voice_privacy_clear"

    monkeypatch.setattr(voice_stream, "_stt", _fake_stt)
    monkeypatch.setattr(voice_stream, "_tts", _fake_tts)
    monkeypatch.setattr(voice_stream, "_new_thread", _fake_thread)
    monkeypatch.setattr(voice_desktop_actions, "read_screen_context", fake_screen)
    monkeypatch.setattr(voice_stream, "_direct_stream", fake_direct)
    monkeypatch.setattr(mcp_server, "_tool_vision_analyze", fake_vision)

    client = TestClient(app)
    with client.websocket_connect("/api/voice/stream?token=t") as ws:
        assert ws.receive_json()["type"] == "ready"
        ws.send_json({"type": "start"})
        assert ws.receive_json()["type"] == "started"
        _send_text_collect(ws, "开始看屏")
        ws.send_json(
            {
                "type": "screen_frame",
                "image": "data:image/png;base64,AAAA",
                "displayIndex": 0,
                "changedRatio": 0.25,
            }
        )
        time.sleep(0.25)
        _send_text_collect(ws, "现在屏幕上是什么")
        assert "记事本里刚打完一行待办" in direct_calls[-1]["screen_context"]
        # 前台切到隐私屏蔽应用/读不到当前窗口:ScreenWatcher 报空焦点,立即清旧画面摘要。
        screen_state["allowed"] = False
        time.sleep(0.3)
        # 隐私屏蔽期间晚到的旧帧必须被静默拒绝,不能把旧画面摘要重新写回来。
        ws.send_json(
            {
                "type": "screen_frame",
                "image": "data:image/png;base64,BBBB",
                "displayIndex": 0,
                "changedRatio": 0.25,
            }
        )
        time.sleep(0.2)
        _send_text_collect(ws, "现在屏幕上是什么")
        latest_context = direct_calls[-1]["screen_context"]
        assert "连续看屏最新画面" not in latest_context
        assert "记事本里刚打完一行待办" not in latest_context
        assert "隐私窗口之前的旧画面" not in latest_context
        assert "BBBB" not in vision_tags
        # 前台恢复可读后,ScreenWatcher 重新上报非空焦点,新帧才能重新生成摘要。
        screen_state["allowed"] = True
        time.sleep(0.3)
        ws.send_json(
            {
                "type": "screen_frame",
                "image": "data:image/png;base64,CCCC",
                "displayIndex": 0,
                "changedRatio": 0.25,
            }
        )
        time.sleep(0.25)
        _send_text_collect(ws, "现在屏幕上是什么")
        assert "恢复看屏后的新画面" in direct_calls[-1]["screen_context"]
        assert vision_tags == ["AAAA", "CCCC"]


def test_ws_screen_frame_summary_cleared_when_watch_stops_and_restarts(
    monkeypatch,
) -> None:
    from app.services import mcp_server

    app = FastAPI()
    app.include_router(voice_stream.router, prefix="/api")
    monkeypatch.setattr(voice_stream, "verify_access_token", lambda _t: {"userId": _USER, "roleId": 1})
    monkeypatch.setattr(voice_desktop_actions, "SCREEN_WATCH_INTERVAL_S", 0.05)
    direct_calls: list[dict] = []
    vision_tags: list[str] = []

    async def fake_screen(_user_id: str) -> str:
        return "前台窗口：「记事本」（应用：记事本）"

    async def fake_vision(arguments: dict) -> dict:
        tag = str(arguments.get("image_url", ""))[-4:]
        vision_tags.append(tag)
        if tag == "CCCC":
            return {"ok": True, "analysis": "重新开始看屏后的新画面"}
        return {"ok": True, "analysis": "上一轮看屏的旧画面摘要"}

    async def fake_direct(_thread_id: str, text: str, _user_id: str, _role_id: int, screen_context: str = ""):
        direct_calls.append({"text": text, "screen_context": screen_context})
        yield "好的。"

    async def _fake_stt(_wav: bytes, _language):
        return "你好"

    async def _fake_tts(_text: str, _voice: str) -> bytes:
        return b"ID3-fake-mp3"

    async def _fake_thread(_u: str, _r: int) -> str:
        return "th_voice_watch_restart_clear"

    monkeypatch.setattr(voice_stream, "_stt", _fake_stt)
    monkeypatch.setattr(voice_stream, "_tts", _fake_tts)
    monkeypatch.setattr(voice_stream, "_new_thread", _fake_thread)
    monkeypatch.setattr(voice_desktop_actions, "read_screen_context", fake_screen)
    monkeypatch.setattr(voice_stream, "_direct_stream", fake_direct)
    monkeypatch.setattr(mcp_server, "_tool_vision_analyze", fake_vision)

    client = TestClient(app)
    with client.websocket_connect("/api/voice/stream?token=t") as ws:
        assert ws.receive_json()["type"] == "ready"
        ws.send_json({"type": "start"})
        assert ws.receive_json()["type"] == "started"
        _send_text_collect(ws, "开始看屏")
        ws.send_json(
            {
                "type": "screen_frame",
                "image": "data:image/png;base64,AAAA",
                "displayIndex": 0,
                "changedRatio": 0.25,
            }
        )
        time.sleep(0.3)
        _send_text_collect(ws, "现在屏幕上是什么")
        assert "上一轮看屏的旧画面摘要" in direct_calls[-1]["screen_context"]
        # 停止看屏再重新开始:上一次的视觉摘要必须清掉,不能在新一轮第一帧到达前复用旧画面。
        _send_text_collect(ws, "别看了")
        _send_text_collect(ws, "开始看屏")
        _send_text_collect(ws, "现在屏幕上是什么")
        restarted_context = direct_calls[-1]["screen_context"]
        assert "连续看屏最新画面" not in restarted_context
        assert "上一轮看屏的旧画面摘要" not in restarted_context
        assert "前台窗口：「记事本」" in restarted_context
        ws.send_json(
            {
                "type": "screen_frame",
                "image": "data:image/png;base64,CCCC",
                "displayIndex": 0,
                "changedRatio": 0.25,
            }
        )
        time.sleep(0.3)
        _send_text_collect(ws, "现在屏幕上是什么")
        assert "重新开始看屏后的新画面" in direct_calls[-1]["screen_context"]
        assert vision_tags == ["AAAA", "CCCC"]


def test_screen_watcher_loop_exception_clears_cache_and_reports_empty_focus() -> None:
    async def run() -> tuple[list[tuple[bool, str]], str]:
        cache = voice_desktop_actions.ScreenContextCache()
        states: list[tuple[bool, str]] = []

        async def fake_reader(_user_id: str) -> str:
            return "前台窗口：「记事本」（应用：记事本）"

        watcher = voice_desktop_actions.ScreenWatcher(
            cache,
            user_id=_USER,
            interval_s=0.05,
            reader=fake_reader,
            on_state=lambda enabled, focus: states.append((enabled, focus)),
        )
        first = await watcher.start()
        original_poll = watcher.poll_once
        calls = {"n": 0}

        async def flaky_poll() -> str:
            calls["n"] += 1
            if calls["n"] == 1:
                raise RuntimeError("单拍异常")
            return await original_poll()

        watcher.poll_once = flaky_poll  # type: ignore[method-assign]
        watcher.wake()
        deadline = time.monotonic() + 1.0
        while time.monotonic() < deadline and (True, "") not in states:
            await asyncio.sleep(0.01)
        await watcher.stop()
        return states, first

    states, first = asyncio.run(run())
    assert "记事本" in first
    assert (True, "") in states
    assert states[-1] == (False, "")


def test_screen_continuity_store_bounded_text_only_and_ttl() -> None:
    now = [100.0]
    store = voice_desktop_actions.LiveScreenContinuityStore(
        ttl_s=20.0, max_entries=2, clock=lambda: now[0]
    )
    normalize = voice_desktop_actions.normalize_screen_continuity_id
    assert normalize("wc-valid-001") == "wc-valid-001"
    for bad in ("short", "bad id", "x" * 65, "中文令牌令牌", "", None, 123):
        assert normalize(bad) == ""
    assert store.remember(
        _USER,
        "wc-valid-001",
        {0: " 记事本待办 ", 1: "长" * 300, 2: "", 9: "越界", 17: "超十六块"},
        2,
    )
    entry = store.restore(_USER, "wc-valid-001")
    assert entry is not None
    summaries, limit = entry
    assert summaries[0] == "记事本待办"
    assert 1 in summaries and len(summaries[1]) == 120 and summaries[1].endswith("…")
    assert 2 not in summaries and 9 not in summaries and 17 not in summaries and limit == 2
    assert store.restore(_USER, "wc-valid-001") is None  # 取出即消费

    assert not store.remember(_USER, "bad id", {0: "不合法"}, 1)
    assert store.remember(_USER, "wc-valid-002", {0: "第二屏"}, 1)
    assert store.remember(_USER, "wc-valid-003", {0: "第三屏"}, 1)
    assert store.remember(_USER, "wc-valid-004", {0: "第四屏"}, 1)
    assert store.restore(_USER, "wc-valid-002") is None  # 容量上限 2 挤出最旧
    assert store.restore(_USER, "wc-valid-003") == ({0: "第三屏"}, 1)
    assert store.restore(_USER, "wc-valid-004") == ({0: "第四屏"}, 1)

    assert store.remember(_USER, "wc-valid-005", {0: "隐私前"}, 1)
    store.forget(_USER, "wc-valid-005")
    assert store.restore(_USER, "wc-valid-005") is None

    assert store.remember(_USER, "wc-valid-006", {0: "过期前"}, 1)
    now[0] += 20.0
    assert store.restore(_USER, "wc-valid-006") is None
    assert not store.remember(_USER, "wc-valid-007", {}, 1)

    assert store.remember(_USER, "wc-valid-008", {0: "用户A"}, 1)
    assert store.restore(_USER2, "wc-valid-008") is None
    assert store.restore(_USER, "wc-valid-008") == ({0: "用户A"}, 1)
    assert len(store) == 0

def test_screen_continuity_owner_rejects_stale_connection_writes_and_forgets() -> None:
    store = voice_desktop_actions.LiveScreenContinuityStore(
        ttl_s=20.0, max_entries=2, clock=lambda: 100.0
    )
    cid = "wc_owner_001"
    assert store.claim(_USER, cid, "conn-old")
    assert store.owner_of(_USER, cid) == "conn-old"
    assert store.remember(_USER, cid, {0: "旧连接画面"}, 1, owner_id="conn-old")
    assert store.owner_of(_USER, cid) == ""
    assert store.claim(_USER, cid, "conn-new")
    assert store.owner_of(_USER, cid) == "conn-new"
    assert store.restore(_USER, cid, owner_id="conn-old") is None
    assert store.restore(_USER, cid, owner_id="conn-new") == ({0: "旧连接画面"}, 1)
    assert store.remember(_USER, cid, {0: "新连接画面"}, 1, owner_id="conn-new")
    # 旧连接迟到的显式清理/暂存都不能碰到新连接已暂存的摘要。
    store.forget(_USER, cid, owner_id="conn-old")
    assert not store.remember(_USER, cid, {0: "旧连接迟到画面"}, 1, owner_id="conn-old")
    assert store.claim(_USER, cid, "conn-third")
    assert store.restore(_USER, cid, owner_id="conn-old") is None
    assert store.restore(_USER, cid, owner_id="conn-third") == ({0: "新连接画面"}, 1)
    assert store.owner_of(_USER, cid) == "conn-third"
    assert store.remember(_USER, cid, {}, 1, owner_id="conn-third") is False
    assert store.owner_of(_USER, cid) == ""
    assert store.restore(_USER, cid) is None
    store.clear()


def test_live_screen_context_restore_continuity_respects_privacy_and_display_limit() -> None:
    ctx = voice_desktop_actions.LiveScreenFrameContext(_USER)
    assert ctx.restore_continuity({0: "第一屏", 1: "第二屏"}, 2) == 2
    assert ctx.summary() == "第1块屏：第一屏；第2块屏：第二屏"

    trimmed = voice_desktop_actions.LiveScreenFrameContext(_USER)
    assert trimmed.restore_continuity({0: "只留第一屏", 1: "超出上限"}, 1) == 1
    assert trimmed.summary() == "只留第一屏"

    blocked = voice_desktop_actions.LiveScreenFrameContext(_USER)
    blocked.set_foreground_available(False)
    assert blocked.restore_continuity({0: "隐私前画面"}, 1) == 0
    assert blocked.summary() == ""
    assert blocked.export_continuity() == ({}, 16)


def test_ws_screen_summary_survives_abrupt_disconnect_only_with_same_continuity_id(
    monkeypatch,
) -> None:
    from app.services import mcp_server

    store = voice_desktop_actions._LIVE_SCREEN_CONTINUITY
    store.clear()
    app = FastAPI()
    app.include_router(voice_stream.router, prefix="/api")
    monkeypatch.setattr(voice_stream, "verify_access_token", lambda _t: {"userId": _USER, "roleId": 1})
    monkeypatch.setattr(voice_desktop_actions, "SCREEN_WATCH_INTERVAL_S", 0.05)
    _capture_watchers(monkeypatch)
    direct_calls: list[dict] = []
    vision_tags: list[str] = []

    async def fake_screen(_user_id: str) -> str:
        return "前台窗口：「记事本」（应用：记事本）"

    async def fake_vision(arguments: dict) -> dict:
        vision_tags.append(str(arguments.get("image_url", ""))[-4:])
        return {"ok": True, "analysis": "记事本里刚打完一行待办"}

    async def fake_direct(_thread_id: str, text: str, _user_id: str, _role_id: int, screen_context: str = ""):
        direct_calls.append({"text": text, "screen_context": screen_context})
        yield "看到了。"

    async def _fake_stt(_wav: bytes, _language):
        return "你好"

    async def _fake_tts(_text: str, _voice: str) -> bytes:
        return b"ID3-fake-mp3"

    async def _fake_thread(_u: str, _r: int) -> str:
        return "th_voice_continuity"

    monkeypatch.setattr(voice_stream, "_stt", _fake_stt)
    monkeypatch.setattr(voice_stream, "_tts", _fake_tts)
    monkeypatch.setattr(voice_stream, "_new_thread", _fake_thread)
    monkeypatch.setattr(voice_desktop_actions, "read_screen_context", fake_screen)
    monkeypatch.setattr(voice_stream, "_direct_stream", fake_direct)
    monkeypatch.setattr(mcp_server, "_tool_vision_analyze", fake_vision)

    client = TestClient(app)
    try:
        # 第一段连接:带续接令牌开始看屏并产生一条真实摘要,随后不带 close 帧直接断线。
        with client.websocket_connect("/api/voice/stream?token=t") as ws:
            assert ws.receive_json()["type"] == "ready"
            ws.send_json({"type": "watch_start", "continuityId": "wc_resume_001"})
            event = ws.receive_json()
            assert event["type"] == "screen_watch" and event["enabled"] is True
            ws.send_json(
                {
                    "type": "screen_frame",
                    "image": "data:image/png;base64,AAAA",
                    "displayIndex": 0,
                    "changedRatio": 0.25,
                }
            )
            assert _wait_until(lambda: len(vision_tags) == 1)
            time.sleep(0.15)
        assert _wait_until(lambda: len(store) == 1)

        # 不同续接令牌的新连接不能拿到旧摘要,显式关闭也只清自己那份,不误删原令牌暂存。
        with client.websocket_connect("/api/voice/stream?token=t") as ws:
            assert ws.receive_json()["type"] == "ready"
            ws.send_json({"type": "start", "continuityId": "wc_other_002"})
            assert ws.receive_json()["type"] == "started"
            ws.send_json({"type": "watch_start", "continuityId": "wc_other_002"})
            event = ws.receive_json()
            assert event["type"] == "screen_watch" and event["enabled"] is True
            _send_text_collect(ws, "刚才看到什么")
            other_context = direct_calls[-1]["screen_context"]
            assert "连续看屏最新画面" not in other_context
            assert "记事本里刚打完一行待办" not in other_context
            ws.send_json({"type": "close"})
            while True:
                closed_ev = ws.receive_json()
                if closed_ev["type"] == "closed":
                    break
        assert len(store) == 1

        # 同令牌新连接 watch_start 后无需新帧,下一轮上下文直接带上断线前的同一份文字摘要。
        with client.websocket_connect("/api/voice/stream?token=t") as ws:
            assert ws.receive_json()["type"] == "ready"
            ws.send_json({"type": "start", "continuityId": "wc_resume_001"})
            assert ws.receive_json()["type"] == "started"
            ws.send_json({"type": "watch_start", "continuityId": "wc_resume_001"})
            event = ws.receive_json()
            assert event["type"] == "screen_watch" and event["enabled"] is True
            assert len(store) == 0
            _send_text_collect(ws, "刚才看到什么")
            restored_context = direct_calls[-1]["screen_context"]
            assert "连续看屏最新画面：记事本里刚打完一行待办" in restored_context
            assert len(vision_tags) == 1
            ws.send_json({"type": "close"})
            while True:
                closed_ev = ws.receive_json()
                if closed_ev["type"] == "closed":
                    break
        assert len(store) == 0
    finally:
        store.clear()
def test_ws_voice_stop_handoff_to_background_watch_keeps_summary_only_when_flagged(
    monkeypatch,
) -> None:
    from app.services import mcp_server

    store = voice_desktop_actions._LIVE_SCREEN_CONTINUITY
    store.clear()
    app = FastAPI()
    app.include_router(voice_stream.router, prefix="/api")
    monkeypatch.setattr(voice_stream, "verify_access_token", lambda _t: {"userId": _USER, "roleId": 1})
    monkeypatch.setattr(voice_desktop_actions, "SCREEN_WATCH_INTERVAL_S", 0.05)
    _capture_watchers(monkeypatch)
    direct_calls: list[dict] = []
    vision_calls = 0

    async def fake_screen(_user_id: str) -> str:
        return "前台窗口：「记事本」（应用：记事本）"

    async def fake_vision(_arguments: dict) -> dict:
        nonlocal vision_calls
        vision_calls += 1
        return {"ok": True, "analysis": "记事本里刚打完一行待办"}

    async def fake_direct(_thread_id: str, text: str, _user_id: str, _role_id: int, screen_context: str = ""):
        direct_calls.append({"text": text, "screen_context": screen_context})
        yield "看到了。"

    async def _fake_thread(_u: str, _r: int) -> str:
        return "th_voice_handoff"

    monkeypatch.setattr(voice_stream, "_new_thread", _fake_thread)
    monkeypatch.setattr(voice_desktop_actions, "read_screen_context", fake_screen)
    monkeypatch.setattr(voice_stream, "_direct_stream", fake_direct)
    monkeypatch.setattr(mcp_server, "_tool_vision_analyze", fake_vision)

    client = TestClient(app)
    try:
        # 普通显式关闭(未带后台看屏保留标记)仍不得暂存摘要。
        with client.websocket_connect("/api/voice/stream?token=t") as ws:
            assert ws.receive_json()["type"] == "ready"
            ws.send_json({"type": "watch_start", "continuityId": "wc_handoff_plain"})
            event = ws.receive_json()
            assert event["type"] == "screen_watch" and event["enabled"] is True
            ws.send_json(
                {
                    "type": "screen_frame",
                    "image": "data:image/png;base64,AAAA",
                    "displayIndex": 0,
                    "changedRatio": 0.25,
                }
            )
            assert _wait_until(lambda: vision_calls == 1)
            time.sleep(0.15)
            ws.send_json({"type": "close"})
            while True:
                closed_ev = ws.receive_json()
                if closed_ev["type"] == "closed":
                    break
        assert len(store) == 0

        # 语音会话停止但显式后台看屏仍开启:带保留标记关闭,先暂存给同令牌的 watch-only 新连接。
        with client.websocket_connect("/api/voice/stream?token=t") as ws:
            assert ws.receive_json()["type"] == "ready"
            ws.send_json({"type": "start", "continuityId": "wc_handoff_keep"})
            assert ws.receive_json()["type"] == "started"
            ws.send_json({"type": "watch_start", "continuityId": "wc_handoff_keep"})
            event = ws.receive_json()
            assert event["type"] == "screen_watch" and event["enabled"] is True
            ws.send_json(
                {
                    "type": "screen_frame",
                    "image": "data:image/png;base64,BBBB",
                    "displayIndex": 0,
                    "changedRatio": 0.25,
                }
            )
            assert _wait_until(lambda: vision_calls == 2)
            time.sleep(0.15)
            ws.send_json({"type": "close", "keepScreenContinuity": True})
            while True:
                closed_ev = ws.receive_json()
                if closed_ev["type"] == "closed":
                    break
        assert len(store) == 1

        # 紧接重建的 watch-only 连接只发 watch_start,即可恢复同一份文字摘要;随后开语音沿用同一线程/令牌。
        with client.websocket_connect("/api/voice/stream?token=t") as ws:
            assert ws.receive_json()["type"] == "ready"
            ws.send_json({"type": "watch_start", "continuityId": "wc_handoff_keep"})
            event = ws.receive_json()
            assert event["type"] == "screen_watch" and event["enabled"] is True
            assert len(store) == 0
            ws.send_json({"type": "start", "continuityId": "wc_handoff_keep"})
            assert ws.receive_json()["type"] == "started"
            _send_text_collect(ws, "刚才看到什么")
            restored_context = direct_calls[-1]["screen_context"]
            assert "连续看屏最新画面：记事本里刚打完一行待办" in restored_context
            assert vision_calls == 2
            ws.send_json({"type": "close"})
            while True:
                closed_ev = ws.receive_json()
                if closed_ev["type"] == "closed":
                    break
        assert len(store) == 0
    finally:
        store.clear()

def test_ws_stale_connection_cannot_overwrite_newer_continuity_owner(
    monkeypatch,
) -> None:
    from app.services import mcp_server

    store = voice_desktop_actions._LIVE_SCREEN_CONTINUITY
    store.clear()
    app = FastAPI()
    app.include_router(voice_stream.router, prefix="/api")
    monkeypatch.setattr(voice_stream, "verify_access_token", lambda _t: {"userId": _USER, "roleId": 1})
    monkeypatch.setattr(voice_desktop_actions, "SCREEN_WATCH_INTERVAL_S", 0.05)
    _capture_watchers(monkeypatch)
    direct_calls: list[dict] = []
    vision_calls = 0

    async def fake_screen(_user_id: str) -> str:
        return "前台窗口：「记事本」（应用：记事本）"

    async def fake_vision(arguments: dict) -> dict:
        nonlocal vision_calls
        vision_calls += 1
        tail = str(arguments.get("image_url", ""))[-4:]
        return {"ok": True, "analysis": f"画面{tail}"}

    async def fake_direct(_thread_id: str, text: str, _user_id: str, _role_id: int, screen_context: str = ""):
        direct_calls.append({"text": text, "screen_context": screen_context})
        yield "看到了。"

    async def _fake_thread(_u: str, _r: int) -> str:
        return "th_voice_owner"

    monkeypatch.setattr(voice_stream, "_new_thread", _fake_thread)
    monkeypatch.setattr(voice_desktop_actions, "read_screen_context", fake_screen)
    monkeypatch.setattr(voice_stream, "_direct_stream", fake_direct)
    monkeypatch.setattr(mcp_server, "_tool_vision_analyze", fake_vision)

    client = TestClient(app)
    try:
        with client.websocket_connect("/api/voice/stream?token=t") as ws_old:
            assert ws_old.receive_json()["type"] == "ready"
            ws_old.send_json({"type": "watch_start", "continuityId": "wc_owner_ws"})
            event = ws_old.receive_json()
            assert event["type"] == "screen_watch" and event["enabled"] is True
            ws_old.send_json(
                {
                    "type": "screen_frame",
                    "image": "data:image/png;base64,AAAA",
                    "displayIndex": 0,
                    "changedRatio": 0.25,
                }
            )
            assert _wait_until(lambda: vision_calls == 1)
            time.sleep(0.15)

            with client.websocket_connect("/api/voice/stream?token=t") as ws_new:
                assert ws_new.receive_json()["type"] == "ready"
                # 新连接 claim 同一令牌并成为唯一所有者。
                ws_new.send_json({"type": "watch_start", "continuityId": "wc_owner_ws"})
                event = ws_new.receive_json()
                assert event["type"] == "screen_watch" and event["enabled"] is True
                ws_new.send_json(
                    {
                        "type": "screen_frame",
                        "image": "data:image/png;base64,BBBB",
                        "displayIndex": 0,
                        "changedRatio": 0.25,
                    }
                )
                assert _wait_until(lambda: vision_calls == 2)
                time.sleep(0.15)

                # 旧连接迟到的“带保留标记关闭”不能把旧摘要写进新连接持有的令牌。
                ws_old.send_json({"type": "close", "keepScreenContinuity": True})
                while True:
                    closed_ev = ws_old.receive_json()
                    if closed_ev["type"] == "closed":
                        break
                assert len(store) == 0
            # 新连接按异常断开收尾,只有它自己的摘要能进入暂存。
            assert len(store) == 1

        with client.websocket_connect("/api/voice/stream?token=t") as ws_resumed:
            assert ws_resumed.receive_json()["type"] == "ready"
            ws_resumed.send_json({"type": "watch_start", "continuityId": "wc_owner_ws"})
            event = ws_resumed.receive_json()
            assert event["type"] == "screen_watch" and event["enabled"] is True
            assert len(store) == 0
            ws_resumed.send_json({"type": "start", "continuityId": "wc_owner_ws"})
            assert ws_resumed.receive_json()["type"] == "started"
            _send_text_collect(ws_resumed, "刚才看到什么")
            restored_context = direct_calls[-1]["screen_context"]
            assert "连续看屏最新画面：画面BBBB" in restored_context
            assert "画面AAAA" not in restored_context
            assert vision_calls == 2
            ws_resumed.send_json({"type": "close"})
            while True:
                closed_ev = ws_resumed.receive_json()
                if closed_ev["type"] == "closed":
                    break
        assert len(store) == 0
    finally:
        store.clear()



def test_ws_new_watch_owner_revokes_old_connection_frames(monkeypatch) -> None:
    from app.services import mcp_server

    store = voice_desktop_actions._LIVE_SCREEN_CONTINUITY
    store.clear()
    app = FastAPI()
    app.include_router(voice_stream.router, prefix="/api")
    monkeypatch.setattr(voice_stream, "verify_access_token", lambda _t: {"userId": _USER, "roleId": 1})
    monkeypatch.setattr(voice_desktop_actions, "SCREEN_WATCH_INTERVAL_S", 0.05)
    created = _capture_watchers(monkeypatch)
    vision_tags: list[str] = []

    async def fake_screen(_user_id: str) -> str:
        return "前台窗口：「记事本」（应用：记事本）"

    async def fake_vision(arguments: dict) -> dict:
        tail = str(arguments.get("image_url", ""))[-4:]
        vision_tags.append(tail)
        return {"ok": True, "analysis": f"画面{tail}"}

    monkeypatch.setattr(voice_desktop_actions, "read_screen_context", fake_screen)
    monkeypatch.setattr(mcp_server, "_tool_vision_analyze", fake_vision)

    client = TestClient(app)
    try:
        with client.websocket_connect("/api/voice/stream?token=t") as ws_old:
            assert ws_old.receive_json()["type"] == "ready"
            ws_old.send_json({"type": "watch_start", "continuityId": "wc_revoke_ws"})
            event = ws_old.receive_json()
            assert event["type"] == "screen_watch" and event["enabled"] is True
            assert voice_desktop_actions.live_screen_continuity_owner_id(_USER, "wc_revoke_ws")
            ws_old.send_json(
                {
                    "type": "screen_frame",
                    "image": "data:image/png;base64,AAAA",
                    "displayIndex": 0,
                    "changedRatio": 0.25,
                }
            )
            assert _wait_until(lambda: vision_tags == ["AAAA"])
            time.sleep(0.15)

            with client.websocket_connect("/api/voice/stream?token=t") as ws_new:
                assert ws_new.receive_json()["type"] == "ready"
                ws_new.send_json({"type": "watch_start", "continuityId": "wc_revoke_ws"})
                event = ws_new.receive_json()
                assert event["type"] == "screen_watch" and event["enabled"] is True
                # 新连接接管同一令牌后,旧连接收到明确撤销通知并停表。
                revoked = ws_old.receive_json()
                assert revoked == {
                    "type": "screen_watch",
                    "enabled": False,
                    "focusWindow": "",
                    "reason": "superseded",
                }
                assert not created[0].enabled
                # 旧连接迟到的画面被拒绝,不触发视觉调用,也不进入新连接的摘要。
                ws_old.send_json(
                    {
                        "type": "screen_frame",
                        "image": "data:image/png;base64,CCCC",
                        "displayIndex": 0,
                        "changedRatio": 0.25,
                    }
                )
                rejected = ws_old.receive_json()
                assert rejected["type"] == "error" and rejected["stage"] == "screen_frame"
                assert "新连接" in rejected["message"]
                time.sleep(0.2)
                assert vision_tags == ["AAAA"]
                # 旧连接用同一令牌重复 watch_start 也不能反抢所有权或重新开表。
                ws_old.send_json({"type": "watch_start", "continuityId": "wc_revoke_ws"})
                assert ws_old.receive_json() == {
                    "type": "screen_watch",
                    "enabled": False,
                    "focusWindow": "",
                    "reason": "superseded",
                }
                assert not created[0].enabled
                # 新连接仍可正常上传画面并触发视觉摘要。
                ws_new.send_json(
                    {
                        "type": "screen_frame",
                        "image": "data:image/png;base64,BBBB",
                        "displayIndex": 0,
                        "changedRatio": 0.25,
                    }
                )
                assert _wait_until(lambda: vision_tags == ["AAAA", "BBBB"])
                # 旧连接普通关闭保持正常收尾,不影响新连接令牌所有权。
                ws_old.send_json({"type": "close"})
                assert ws_old.receive_json()["type"] == "closed"
                assert voice_desktop_actions.live_screen_continuity_owner_id(_USER, "wc_revoke_ws")
                ws_new.send_json({"type": "close"})
                while True:
                    closed_ev = ws_new.receive_json()
                    if closed_ev["type"] == "closed":
                        break
        assert len(store) == 0
    finally:
        store.clear()
def test_run_desktop_goal_incremental_payload_contains_flag_and_observer(monkeypatch) -> None:
    from app.services import mcp_server

    captured: dict = {}

    async def fake_desktop_act(arguments: dict) -> dict:
        captured.update(arguments)
        return {
            "ok": True,
            "steps": [
                {"index": 1, "action": "launch_app", "ok": True, "result": {"launched": "记事本"}},
            ],
        }

    async def observer() -> str:
        return "前台窗口：记事本"

    monkeypatch.setattr(mcp_server, "_tool_desktop_act", fake_desktop_act)
    reply = asyncio.run(
        voice_desktop_actions.run_desktop_goal(
            "打开控制面板",
            user_id=_USER,
            observation="初始桌面",
            incremental=True,
            step_observer=observer,
        )
    )
    assert reply == "好了，打开了「记事本」。"
    assert captured["incremental"] is True
    assert captured["_step_observer"] is observer
    assert captured["goal"] == "打开控制面板"


def test_voice_turn_watching_uses_incremental_goal_with_fresh_screen_observer(monkeypatch) -> None:
    captured: dict = {}

    async def fake_screen(_user_id: str) -> str:
        return "前台窗口：「无标题 - 记事本」（应用：记事本）"

    async def fake_goal(
        _goal: str,
        *,
        user_id: str,
        observation: str = "",
        incremental: bool = False,
        step_observer=None,
    ) -> str:
        captured.update(
            user_id=user_id,
            observation=observation,
            incremental=incremental,
            observer=step_observer,
        )
        return "好了，点了「确定」。"

    monkeypatch.setattr(voice_desktop_actions, "read_screen_context", fake_screen)
    monkeypatch.setattr(voice_desktop_actions, "run_desktop_goal", fake_goal)

    async def scenario() -> tuple[list[str], str]:
        cache = voice_desktop_actions.ScreenContextCache(ttl_s=30.0)
        watcher = voice_desktop_actions.ScreenWatcher(
            cache, user_id=_USER, reader=fake_screen
        )
        live_screen = voice_desktop_actions.LiveScreenFrameContext(_USER)
        live_screen.restore_continuity({0: "记事本里写着草稿"}, 1)
        await watcher.start()
        try:
            pieces = [
                piece
                async for piece in voice_stream._voice_turn_stream(
                    "th_watch_incremental",
                    "点确定",
                    _USER,
                    0,
                    cache,
                    watcher,
                    live_screen,
                )
            ]
            observer = captured["observer"]
            fresh = await observer() if callable(observer) else ""
        finally:
            await watcher.stop()
            await live_screen.close()
        return pieces, fresh

    pieces, fresh = asyncio.run(scenario())
    assert pieces == ["好了，点了「确定」。"]
    assert captured["incremental"] is True and captured["user_id"] == _USER
    assert "无标题 - 记事本" in captured["observation"]
    assert callable(captured["observer"])
    assert "无标题 - 记事本" in fresh
    assert "连续看屏最新画面：记事本里写着草稿" in fresh


def test_live_screen_summary_revision_tracks_new_summaries() -> None:
    ctx = voice_desktop_actions.LiveScreenFrameContext(_USER)
    assert ctx.summary_snapshot() == (0, "")
    ctx.restore_continuity({0: "画面一"}, 4)
    rev1, text1 = ctx.summary_snapshot()
    assert rev1 == 1 and text1 == "画面一"
    ctx.restore_continuity({0: "画面一"}, 4)
    assert ctx.summary_snapshot()[0] == 2
    ctx.clear()
    rev2, text2 = ctx.summary_snapshot()
    assert rev2 > 2 and text2 == ""


def test_background_action_scheduler_default_off_and_safe_flow() -> None:
    class FakeLive:
        def __init__(self) -> None:
            self.revision = 0
            self.text = ""

        def summary_snapshot(self) -> tuple[int, str]:
            return self.revision, self.text

    async def run() -> None:
        live = FakeLive()
        events: list[dict[str, Any]] = []
        acted: list[tuple[str, dict[str, Any]]] = []
        plans: list[dict[str, Any]] = []
        now = [10.0]

        async def fake_plan(goal: str, observation: str, history: list[dict[str, Any]]):
            return plans.pop(0)

        async def fake_act(action: str, args: dict[str, Any]):
            acted.append((action, args))
            return {"ok": True}

        scheduler = voice_desktop_actions.BackgroundActionScheduler(
            _USER,
            live,  # type: ignore[arg-type]
            notify=lambda payload: events.append(payload),
            plan_step=fake_plan,
            act=fake_act,
            clock=lambda: now[0],
            cooldown_s=6.0,
        )
        assert scheduler.enabled is False
        assert await scheduler.run_once() == {"state": "off"}
        await scheduler.configure(True, " 看到下载完成点确定 ")
        assert scheduler.enabled is True
        assert events[-1]["state"] == "armed" and events[-1]["enabled"] is True

        # 同版本摘要不重复问模型;等待结论不执行动作。
        live.revision = 1
        live.text = "正在下载 40%"
        plans.append({"wait": True, "reason": "还没完成"})
        assert (await scheduler.run_once(honor_cooldown=False))["state"] == "wait"
        assert acted == []
        assert (await scheduler.run_once(honor_cooldown=False))["state"] == "unchanged"
        assert plans == []

        live.revision = 2
        live.text = "下载完成弹窗已出现"
        plans.append({"action": "click_label", "label": "确定"})
        assert (await scheduler.run_once(honor_cooldown=False))["state"] == "acted"
        assert acted == [("click_label", {"label": "确定"})]
        assert events[-1]["state"] == "acted" and events[-1]["action"] == "click_label"

        live.revision = 3
        live.text = "弹窗仍在"
        plans.append({"action": "click_label", "label": "确定"})
        now[0] = 12.0
        assert (await scheduler.run_once())["state"] == "cooldown"
        assert len(acted) == 1
        now[0] = 16.5
        assert (await scheduler.run_once())["state"] == "acted"
        assert len(acted) == 2

        live.revision = 4
        live.text = "已完成"
        plans.append({"done": True, "reason": "已经点好"})
        assert (await scheduler.run_once(honor_cooldown=False))["state"] == "done"
        assert scheduler.enabled is False
        assert events[-1]["state"] == "done"
        await scheduler.close()

    asyncio.run(run())


def test_background_action_scheduler_rejects_unsafe_and_pauses_after_failures() -> None:
    class FakeLive:
        def __init__(self) -> None:
            self.revision = 1
            self.text = "弹窗"

        def summary_snapshot(self) -> tuple[int, str]:
            return self.revision, self.text

    async def run() -> None:
        events: list[dict[str, Any]] = []
        calls: list[tuple[str, Any]] = []

        async def fake_act(action: str, args: dict[str, Any]):
            calls.append((action, args))
            return {"ok": True}

        async def unsafe_plan(*_args: Any):
            return {"action": "keyboard_type", "text": "密码", "steps": []}

        live = FakeLive()
        scheduler = voice_desktop_actions.BackgroundActionScheduler(
            _USER,
            live,  # type: ignore[arg-type]
            notify=lambda payload: events.append(payload),
            plan_step=unsafe_plan,
            act=fake_act,
            cooldown_s=0.0,
        )
        await scheduler.configure(True, "看到弹窗点确定")
        result = await scheduler.run_once(honor_cooldown=False)
        assert result["state"] == "failed" and "安全白名单" in result["message"]
        assert scheduler.enabled is False and calls == []
        assert events[-1]["state"] == "failed"

        async def broken_plan(*_args: Any):
            raise RuntimeError("model down")

        live2 = FakeLive()
        scheduler2 = voice_desktop_actions.BackgroundActionScheduler(
            _USER,
            live2,  # type: ignore[arg-type]
            notify=lambda payload: events.append(payload),
            plan_step=broken_plan,
            act=fake_act,
            cooldown_s=0.0,
        )
        await scheduler2.configure(True, "看到弹窗点确定")
        assert (await scheduler2.run_once(honor_cooldown=False))["state"] == "failed"
        assert scheduler2.enabled is True
        live2.revision = 2
        assert (await scheduler2.run_once(honor_cooldown=False))["state"] == "failed"
        assert scheduler2.enabled is False
        assert events[-1]["state"] == "paused"
        await scheduler2.close()

        inactive = voice_desktop_actions.BackgroundActionScheduler(
            _USER,
            FakeLive(),  # type: ignore[arg-type]
            is_active=lambda: False,
            plan_step=unsafe_plan,
            act=fake_act,
        )
        await inactive.configure(True, "看到弹窗点确定")
        assert (await inactive.run_once(honor_cooldown=False))["state"] == "paused"
        await inactive.close()

    asyncio.run(run())


def test_ws_watch_start_carries_background_action_config(monkeypatch) -> None:
    client = _make_ws_client(monkeypatch)
    _capture_watchers(monkeypatch)

    async def fake_screen(_user_id: str) -> str:
        return "前台窗口：「记事本」（应用：记事本）"

    monkeypatch.setattr(voice_desktop_actions, "read_screen_context", fake_screen)
    with client.websocket_connect("/api/voice/stream?token=t") as ws:
        assert ws.receive_json()["type"] == "ready"
        ws.send_json(
            {
                "type": "watch_start",
                "backgroundActionEnabled": True,
                "backgroundActionGoal": "看到下载完成点确定",
            }
        )
        watch = ws.receive_json()
        assert watch["type"] == "screen_watch" and watch["enabled"] is True
        armed = ws.receive_json()
        assert armed["type"] == "background_action"
        assert armed["state"] == "armed" and armed["enabled"] is True

        # 下一次 watch_start 不带授权/条件:服务端立即收回后台主动动作授权。
        ws.send_json({"type": "watch_start"})
        off = ws.receive_json()
        assert off["type"] == "background_action"
        assert off["state"] == "off" and off["enabled"] is False

        ws.send_json({"type": "close"})
        assert ws.receive_json() == {
            "type": "screen_watch",
            "enabled": False,
            "focusWindow": "",
        }
        assert ws.receive_json()["type"] == "closed"


def test_background_action_inflight_plan_is_dropped_when_watch_revoked() -> None:
    class FakeLive:
        def summary_snapshot(self) -> tuple[int, str]:
            return 1, "弹窗仍在"

    async def run() -> None:
        started = asyncio.Event()
        release = asyncio.Event()
        active = [True]
        acted: list[tuple[str, dict[str, Any]]] = []

        async def slow_plan(*_args: Any):
            started.set()
            await release.wait()
            return {"action": "click_label", "label": "确定"}

        async def fake_act(action: str, args: dict[str, Any]):
            acted.append((action, args))
            return {"ok": True}

        scheduler = voice_desktop_actions.BackgroundActionScheduler(
            _USER,
            FakeLive(),  # type: ignore[arg-type]
            is_active=lambda: active[0],
            plan_step=slow_plan,
            act=fake_act,
            poll_s=10.0,
        )
        await scheduler.configure(True, "看到弹窗点确定")
        task = asyncio.create_task(scheduler.run_once(honor_cooldown=False))
        await asyncio.wait_for(started.wait(), timeout=1.0)
        # 规划仍在等模型时,看屏所有权被接管/收回:迟到的规划结果必须作废,绝不执行动作。
        active[0] = False
        release.set()
        result = await asyncio.wait_for(task, timeout=1.0)
        assert result == {"state": "paused"}
        assert acted == []
        await scheduler.close()

    asyncio.run(run())


def test_background_action_cooldown_starts_at_execution_not_planning() -> None:
    class FakeLive:
        def __init__(self) -> None:
            self.revision = 1
            self.text = "弹窗"

        def summary_snapshot(self) -> tuple[int, str]:
            return self.revision, self.text

    async def run() -> None:
        live = FakeLive()
        clock = [100.0]
        plans: list[dict[str, Any]] = [
            {"wait": True},
            {"action": "click_label", "label": "确定"},
            {"action": "click_label", "label": "确定"},
        ]
        acted_at: list[float] = []

        async def slow_plan(*_args: Any):
            decision = plans.pop(0)
            clock[0] += 7.0  # 模拟模型规划耗时超过 6 秒冷却
            return decision

        async def fake_act(action: str, args: dict[str, Any]):
            acted_at.append(clock[0])
            return {"ok": True}

        scheduler = voice_desktop_actions.BackgroundActionScheduler(
            _USER,
            live,  # type: ignore[arg-type]
            plan_step=slow_plan,
            act=fake_act,
            clock=lambda: clock[0],
            cooldown_s=6.0,
            poll_s=10.0,
        )
        await scheduler.configure(True, "看到弹窗点确定")
        assert (await scheduler.run_once())["state"] == "wait"
        live.revision = 2
        live.text = "弹窗仍在"
        assert (await scheduler.run_once())["state"] == "acted"
        assert acted_at == [114.0]
        live.revision = 3
        live.text = "弹窗还在"
        # 距真正执行动作才过去 0 秒(规划耗掉的 7 秒不能抵扣冷却),必须继续冷却。
        assert (await scheduler.run_once())["state"] == "cooldown"
        assert len(acted_at) == 1 and len(plans) == 1
        await scheduler.close()

    asyncio.run(run())


def test_ws_superseded_connection_revokes_background_action(monkeypatch) -> None:
    client = _make_ws_client(monkeypatch)
    _capture_watchers(monkeypatch)

    async def fake_screen(_user_id: str) -> str:
        return "前台窗口：「记事本」（应用：记事本）"

    monkeypatch.setattr(voice_desktop_actions, "read_screen_context", fake_screen)
    with client.websocket_connect("/api/voice/stream?token=t") as ws_old:
        assert ws_old.receive_json()["type"] == "ready"
        ws_old.send_json(
            {
                "type": "watch_start",
                "continuityId": "wc_bg_revoke_ws",
                "backgroundActionEnabled": True,
                "backgroundActionGoal": "看到下载完成点确定",
            }
        )
        watch = ws_old.receive_json()
        assert watch["type"] == "screen_watch" and watch["enabled"] is True
        armed = ws_old.receive_json()
        assert armed["type"] == "background_action"
        assert armed["state"] == "armed" and armed["enabled"] is True

        with client.websocket_connect("/api/voice/stream?token=t") as ws_new:
            assert ws_new.receive_json()["type"] == "ready"
            ws_new.send_json({"type": "watch_start", "continuityId": "wc_bg_revoke_ws"})
            event = ws_new.receive_json()
            assert event["type"] == "screen_watch" and event["enabled"] is True
            old_msgs: list[dict[str, Any]] = []
            for _ in range(4):
                old_msgs.append(ws_old.receive_json())
                bg_off = any(
                    m.get("type") == "background_action"
                    and m.get("enabled") is False
                    and m.get("state") == "off"
                    for m in old_msgs
                )
                revoked = any(
                    m.get("type") == "screen_watch"
                    and m.get("enabled") is False
                    and m.get("reason") == "superseded"
                    for m in old_msgs
                )
                if bg_off and revoked:
                    break
            assert any(
                m.get("type") == "background_action"
                and m.get("enabled") is False
                and m.get("state") == "off"
                for m in old_msgs
            )
            assert any(
                m.get("type") == "screen_watch"
                and m.get("enabled") is False
                and m.get("reason") == "superseded"
                for m in old_msgs
            )
            ws_new.send_json({"type": "close"})
            while True:
                if ws_new.receive_json()["type"] == "closed":
                    break
        ws_old.send_json({"type": "close"})
        assert ws_old.receive_json()["type"] == "closed"


def test_ws_voice_stop_watch_command_revokes_background_action(monkeypatch) -> None:
    client = _make_ws_client(monkeypatch)
    created = _capture_watchers(monkeypatch)

    async def fake_screen(_user_id: str) -> str:
        return "前台窗口：「记事本」（应用：记事本）"

    monkeypatch.setattr(voice_desktop_actions, "read_screen_context", fake_screen)
    with client.websocket_connect("/api/voice/stream?token=t") as ws:
        assert ws.receive_json()["type"] == "ready"
        ws.send_json(
            {
                "type": "watch_start",
                "continuityId": "wc_bg_stop_cmd",
                "backgroundActionEnabled": True,
                "backgroundActionGoal": "看到下载完成点确定",
            }
        )
        watch = ws.receive_json()
        assert watch["type"] == "screen_watch" and watch["enabled"] is True
        armed = ws.receive_json()
        assert armed["type"] == "background_action"
        assert armed["state"] == "armed" and armed["enabled"] is True
        ws.send_json({"type": "start", "continuityId": "wc_bg_stop_cmd"})
        assert ws.receive_json()["type"] == "started"

        stopped = _send_text_collect(ws, "别看了")
        assert [e["text"] for e in stopped if e["type"] == "final"] == ["好，不看了。"]
        assert any(
            e.get("type") == "background_action"
            and e.get("enabled") is False
            and e.get("state") == "off"
            for e in stopped
        )
        assert any(
            e.get("type") == "screen_watch"
            and e.get("enabled") is False
            and e.get("focusWindow") == ""
            and "reason" not in e
            for e in stopped
        )
        assert not created[0].enabled

        # 之后同一会话里重新开始看屏,之前被收回的后台主动动作授权绝不自动恢复。
        restarted = _send_text_collect(ws, "开始看屏")
        assert any(
            e.get("type") == "screen_watch" and e.get("enabled") is True
            for e in restarted
        )
        assert not any(e.get("type") == "background_action" for e in restarted)
        ws.send_json({"type": "close"})
        while True:
            ev = ws.receive_json()
            if ev["type"] == "closed":
                break


def test_background_action_terminal_states_clear_goal_for_fresh_reenable() -> None:
    class FakeLive:
        def __init__(self) -> None:
            self.revision = 0
            self.text = "弹窗"

        def summary_snapshot(self) -> tuple[int, str]:
            return self.revision, self.text

    async def run() -> None:
        live = FakeLive()
        events: list[dict[str, Any]] = []
        plans: list[dict[str, Any]] = []
        histories: list[list[str]] = []
        acted: list[tuple[str, dict[str, Any]]] = []

        async def fake_plan(goal: str, observation: str, history: list[dict[str, Any]]):
            histories.append([str(entry.get("action") or "") for entry in history])
            return plans.pop(0)

        async def fake_act(action: str, args: dict[str, Any]):
            acted.append((action, args))
            return {"ok": True}

        scheduler = voice_desktop_actions.BackgroundActionScheduler(
            _USER,
            live,  # type: ignore[arg-type]
            notify=lambda payload: events.append(payload),
            plan_step=fake_plan,
            act=fake_act,
            cooldown_s=0.0,
        )
        await scheduler.configure(True, "看到弹窗点确定")
        for index in range(voice_desktop_actions.BACKGROUND_ACTION_MAX_STEPS):
            live.revision = index + 1
            live.text = f"弹窗 {index + 1}"
            plans.append({"action": "click_label", "label": "确定"})
            assert (await scheduler.run_once(honor_cooldown=False))["state"] == "acted"
        assert len(acted) == voice_desktop_actions.BACKGROUND_ACTION_MAX_STEPS
        live.revision += 1
        live.text = "又出现一个弹窗"
        assert (await scheduler.run_once(honor_cooldown=False))["state"] == "done"
        assert scheduler.enabled is False
        assert events[-1]["state"] == "done" and events[-1]["enabled"] is False
        assert scheduler._goal == ""  # noqa: SLF001 - 直接验证终态清空旧条件

        # 用户用同一条件重新授权:必须从空历史、新画面重新开始,不能沿用旧 8 步历史立刻又判满。
        await scheduler.configure(True, "看到弹窗点确定")
        assert scheduler.enabled is True
        live.revision += 1
        live.text = "新弹窗"
        plans.append({"action": "click_label", "label": "确定"})
        assert (await scheduler.run_once(honor_cooldown=False))["state"] == "acted"
        assert histories[-1] == []
        assert len(acted) == voice_desktop_actions.BACKGROUND_ACTION_MAX_STEPS + 1

        # 白名单拦截也是终态:清空条件,后续 close/stop 不再因残留目标重复外显关闭事件。
        live.revision += 1
        live.text = "密码框"
        plans.append({"action": "keyboard_type", "text": "密码", "steps": []})
        blocked = await scheduler.run_once(honor_cooldown=False)
        assert blocked["state"] == "failed" and "安全白名单" in blocked["message"]
        assert scheduler.enabled is False
        assert scheduler._goal == ""  # noqa: SLF001
        event_count = len(events)
        await scheduler.close()
        assert len(events) == event_count

    asyncio.run(run())


def test_background_action_plan_failure_retries_same_revision_and_pauses_after_two() -> None:
    class FakeLive:
        def __init__(self) -> None:
            self.revision = 1
            self.text = "下载完成弹窗已出现"

        def summary_snapshot(self) -> tuple[int, str]:
            return self.revision, self.text

    async def run() -> None:
        live = FakeLive()
        events: list[dict[str, Any]] = []
        plans: list[Any] = [RuntimeError("temporary model timeout"), {"action": "click_label", "label": "确定"}]
        acted: list[str] = []

        async def flaky_plan(*_args: Any):
            item = plans.pop(0)
            if isinstance(item, Exception):
                raise item
            return item

        async def fake_act(action: str, args: dict[str, Any]):
            acted.append(action)
            return {"ok": True}

        scheduler = voice_desktop_actions.BackgroundActionScheduler(
            _USER,
            live,  # type: ignore[arg-type]
            notify=lambda payload: events.append(payload),
            plan_step=flaky_plan,
            act=fake_act,
            cooldown_s=0.0,
        )
        await scheduler.configure(True, "看到下载完成点确定")
        first = await scheduler.run_once(honor_cooldown=False)
        assert first["state"] == "failed" and scheduler.enabled is True
        # 画面完全没变(修订号仍为 1),失败不能被当作已消费,下一拍必须重试并成功执行。
        assert (await scheduler.run_once(honor_cooldown=False))["state"] == "acted"
        assert acted == ["click_label"]

        live2 = FakeLive()
        events2: list[dict[str, Any]] = []

        async def always_broken(*_args: Any):
            raise RuntimeError("model down")

        scheduler2 = voice_desktop_actions.BackgroundActionScheduler(
            _USER,
            live2,  # type: ignore[arg-type]
            notify=lambda payload: events2.append(payload),
            plan_step=always_broken,
            act=fake_act,
            cooldown_s=0.0,
        )
        await scheduler2.configure(True, "看到下载完成点确定")
        assert (await scheduler2.run_once(honor_cooldown=False))["state"] == "failed"
        assert scheduler2.enabled is True
        assert (await scheduler2.run_once(honor_cooldown=False))["state"] == "failed"
        assert scheduler2.enabled is False
        assert events2[-1]["state"] == "paused" and events2[-1]["enabled"] is False
        await scheduler2.close()

    asyncio.run(run())


def test_background_action_discards_stale_plan_when_screen_changes_during_planning() -> None:
    class FakeLive:
        def __init__(self) -> None:
            self.revision = 1
            self.text = "下载完成弹窗已出现"

        def summary_snapshot(self) -> tuple[int, str]:
            return self.revision, self.text

    async def run() -> None:
        live = FakeLive()
        events: list[dict[str, Any]] = []
        observations: list[str] = []
        plans: list[dict[str, Any]] = [
            {"action": "click_label", "label": "确定"},
            {"action": "click_label", "label": "确定"},
            {"done": True, "reason": "旧的完成结论"},
        ]
        acted: list[str] = []

        async def changing_plan(goal: str, observation: str, history: list[dict[str, Any]]):
            observations.append(observation)
            decision = plans.pop(0)
            if len(observations) == 1:
                live.revision += 1
                live.text = "新的下载完成弹窗"
            elif len(observations) == 3:
                live.revision += 1
                live.text = "另一个新弹窗"
            return decision

        async def fake_act(action: str, args: dict[str, Any]):
            acted.append(action)
            return {"ok": True}

        scheduler = voice_desktop_actions.BackgroundActionScheduler(
            _USER,
            live,  # type: ignore[arg-type]
            notify=lambda payload: events.append(payload),
            plan_step=changing_plan,
            act=fake_act,
            cooldown_s=0.0,
        )
        await scheduler.configure(True, "看到下载完成点确定")
        first = await scheduler.run_once(honor_cooldown=False)
        assert first == {"state": "stale"}
        assert acted == []
        assert scheduler.enabled is True

        # 旧画面算出的动作作废后,下一拍必须按最新画面重新规划并执行。
        second = await scheduler.run_once(honor_cooldown=False)
        assert second["state"] == "acted"
        assert acted == ["click_label"]

        # 规划期间画面又变化时,旧画面的 done 结论同样作废,不能提前结束授权。
        live.revision += 1
        live.text = "新的下载完成弹窗二"
        third = await scheduler.run_once(honor_cooldown=False)
        assert third == {"state": "stale"}
        assert scheduler.enabled is True
        assert observations == ["下载完成弹窗已出现", "新的下载完成弹窗", "新的下载完成弹窗二"]
        assert not any(event.get("state") == "done" for event in events)
        await scheduler.close()

    asyncio.run(run())


def test_background_action_stale_success_resets_consecutive_failure_count() -> None:
    class FakeLive:
        def __init__(self) -> None:
            self.revision = 1
            self.text = "初始弹窗"

        def summary_snapshot(self) -> tuple[int, str]:
            return self.revision, self.text

    async def run() -> None:
        live = FakeLive()
        events: list[dict[str, Any]] = []
        observations: list[str] = []
        acted: list[str] = []

        async def flaky_then_stale_plan(goal: str, observation: str, history: list[dict[str, Any]]):
            observations.append(observation)
            attempt = len(observations)
            if attempt == 1:
                raise RuntimeError("第一次临时超时")
            if attempt == 2:
                live.revision = 2
                live.text = "规划期间变了的新弹窗"
                return {"action": "click_label", "label": "确定"}
            if attempt == 3:
                raise RuntimeError("第二次临时超时")
            return {"action": "click_label", "label": "确定"}

        async def fake_act(action: str, args: dict[str, Any]):
            acted.append(action)
            return {"ok": True}

        scheduler = voice_desktop_actions.BackgroundActionScheduler(
            _USER,
            live,  # type: ignore[arg-type]
            notify=lambda payload: events.append(payload),
            plan_step=flaky_then_stale_plan,
            act=fake_act,
            cooldown_s=0.0,
        )
        await scheduler.configure(True, "看到弹窗点确定")
        assert (await scheduler.run_once(honor_cooldown=False))["state"] == "failed"
        assert scheduler.enabled is True

        # 规划成功但画面变化导致旧决策作废:模型本身没失败,连续失败计数必须清零。
        assert (await scheduler.run_once(honor_cooldown=False))["state"] == "stale"
        assert scheduler.enabled is True

        # 画面更新后再次模型失败:这是“作废成功”后的第一次失败,不能按连续两次失败暂停。
        assert (await scheduler.run_once(honor_cooldown=False))["state"] == "failed"
        assert scheduler.enabled is True
        assert not any(event.get("state") == "paused" for event in events)

        # 下一拍仍可继续规划并成功执行动作。
        live.revision = 3
        live.text = "第三个弹窗"
        assert (await scheduler.run_once(honor_cooldown=False))["state"] == "acted"
        assert acted == ["click_label"]
        assert observations == ["初始弹窗", "初始弹窗", "规划期间变了的新弹窗", "第三个弹窗"]
        await scheduler.close()

    asyncio.run(run())


def test_background_action_discards_plan_when_goal_changes_during_planning() -> None:
    class FakeLive:
        def __init__(self) -> None:
            self.revision = 1
            self.text = "弹窗已出现"

        def summary_snapshot(self) -> tuple[int, str]:
            return self.revision, self.text

    async def run() -> None:
        live = FakeLive()
        events: list[dict[str, Any]] = []
        observations: list[tuple[str, str]] = []
        acted: list[tuple[str, dict[str, Any]]] = []
        started = asyncio.Event()
        release = asyncio.Event()

        async def changing_plan(goal: str, observation: str, history: list[dict[str, Any]]):
            observations.append((goal, observation))
            if goal == "旧条件":
                started.set()
                await release.wait()
                return {"action": "click_label", "label": "旧按钮"}
            return {"action": "click_label", "label": "新按钮"}

        async def fake_act(action: str, args: dict[str, Any]):
            acted.append((action, args))
            return {"ok": True}

        scheduler = voice_desktop_actions.BackgroundActionScheduler(
            _USER,
            live,  # type: ignore[arg-type]
            notify=lambda payload: events.append(payload),
            plan_step=changing_plan,
            act=fake_act,
            cooldown_s=0.0,
            poll_s=60.0,
        )
        await scheduler.configure(True, "旧条件")
        in_flight = asyncio.create_task(scheduler.run_once(honor_cooldown=False))
        await started.wait()
        await scheduler.configure(True, "新条件")
        release.set()
        assert await in_flight == {"state": "paused"}
        assert acted == []
        assert scheduler.enabled is True
        assert scheduler._last_revision == -1  # noqa: SLF001 - 新条件必须从当前画面重新规划
        assert not any(event.get("state") in {"acted", "failed"} for event in events)

        # 新条件不会跳过当前画面,也不会把旧条件的决策执行到新条件上。
        live.revision += 1
        live.text = "新条件弹窗"
        assert (await scheduler.run_once(honor_cooldown=False))["state"] == "acted"
        assert acted == [("click_label", {"label": "新按钮"})]
        assert observations == [("旧条件", "弹窗已出现"), ("新条件", "新条件弹窗")]
        await scheduler.close()

    asyncio.run(run())


def test_background_action_ignores_action_result_when_goal_changes_during_execution() -> None:
    class FakeLive:
        def __init__(self) -> None:
            self.revision = 1
            self.text = "弹窗已出现"

        def summary_snapshot(self) -> tuple[int, str]:
            return self.revision, self.text

    async def run() -> None:
        live = FakeLive()
        events: list[dict[str, Any]] = []
        plan_goals: list[str] = []
        action_started = asyncio.Event()
        release_action = asyncio.Event()
        acted: list[dict[str, Any]] = []

        async def fast_plan(goal: str, observation: str, history: list[dict[str, Any]]):
            plan_goals.append(goal)
            if len(plan_goals) == 1:
                return {"action": "click_label", "label": "旧按钮"}
            return {"action": "click_label", "label": "新按钮"}

        async def slow_first_act(action: str, args: dict[str, Any]):
            acted.append(args)
            if len(acted) == 1:
                action_started.set()
                await release_action.wait()
            return {"ok": True}

        scheduler = voice_desktop_actions.BackgroundActionScheduler(
            _USER,
            live,  # type: ignore[arg-type]
            notify=lambda payload: events.append(payload),
            plan_step=fast_plan,
            act=slow_first_act,
            cooldown_s=0.0,
            poll_s=60.0,
        )
        await scheduler.configure(True, "旧执行条件")
        in_flight = asyncio.create_task(scheduler.run_once(honor_cooldown=False))
        await action_started.wait()
        await scheduler.configure(True, "新执行条件")
        release_action.set()
        assert await in_flight == {"state": "paused"}
        assert scheduler.enabled is True
        assert scheduler._history == []  # noqa: SLF001 - 旧条件动作结果不能记到新条件历史
        assert not any(
            event.get("state") in {"acted", "failed"} and event.get("action") == "click_label"
            for event in events
        )

        live.revision += 1
        live.text = "新执行条件弹窗"
        assert (await scheduler.run_once(honor_cooldown=False))["state"] == "acted"
        assert plan_goals == ["旧执行条件", "新执行条件"]
        assert acted == [{"label": "旧按钮"}, {"label": "新按钮"}]
        await scheduler.close()

    asyncio.run(run())


def test_screen_watcher_standalone_enables_frames_without_reader() -> None:
    async def run() -> None:
        reads: list[str] = []

        async def fake_reader(user_id: str) -> str:
            reads.append(user_id)
            return "不该被调用"

        cache = voice_desktop_actions.ScreenContextCache(ttl_s=30.0)
        watcher = voice_desktop_actions.ScreenWatcher(
            cache, user_id=_USER, reader=fake_reader
        )
        watcher.enable_standalone()
        assert watcher.enabled is True
        assert watcher.focus_window == ""
        assert watcher._task is None  # noqa: SLF001 - 独立模式不拉起前台窗口轮询
        await asyncio.sleep(0.05)
        assert reads == []
        await watcher.stop()
        assert watcher.enabled is False

        live = voice_desktop_actions.LiveScreenFrameContext(_USER)
        ok = await live.submit("data:image/jpeg;base64,QUJD", 0, 1)
        assert ok is True
        await live.close()

    asyncio.run(run())


_CONTROL_OBSERVATION = (
    "前台窗口：「保存 - 记事本」（应用：记事本）\n"
    "可见控件（序号对应 click_index）：1:按钮「确定」；2:按钮「蓝色的保存按钮」；3:按钮「取消」"
)


def test_control_action_goal_parses_visible_click_and_hover_controls() -> None:
    resolve = voice_desktop_actions._control_action_goal
    assert resolve("点确定", _CONTROL_OBSERVATION) == (
        {"action": "click_label", "label": "确定"},
        "好了，点了「确定」。",
    )
    assert resolve("双击保存按钮", _CONTROL_OBSERVATION) == (
        {"action": "click_label", "label": "蓝色的保存按钮", "count": 2},
        "好了，双击了「蓝色的保存按钮」。",
    )
    assert resolve("右键点击确定", _CONTROL_OBSERVATION) == (
        {"action": "click_label", "label": "确定", "button": "right"},
        "好了，右键点了「确定」。",
    )
    assert resolve("点第2个按钮", _CONTROL_OBSERVATION) == (
        {"action": "click_index", "index": 2},
        "好了，点了第2个控件「蓝色的保存按钮」。",
    )
    assert resolve("把鼠标悬停在保存按钮上", _CONTROL_OBSERVATION) == (
        {"action": "hover_label", "label": "蓝色的保存按钮"},
        "好了，把鼠标停在「蓝色的保存按钮」上了。",
    )
    assert resolve("悬停在第三个按钮上", _CONTROL_OBSERVATION) == (
        {"action": "hover_index", "index": 3},
        "好了，把鼠标停在第3个控件「取消」上了。",
    )
    assert resolve("把确定按钮拖到取消按钮上", _CONTROL_OBSERVATION) == (
        {"action": "drag_label", "fromLabel": "确定", "toLabel": "取消"},
        "好了，把「确定」拖到「取消」上了。",
    )
    assert resolve("把「保存」拖到「取消」里", _CONTROL_OBSERVATION) == (
        {"action": "drag_label", "fromLabel": "蓝色的保存按钮", "toLabel": "取消"},
        "好了，把「蓝色的保存按钮」拖到「取消」上了。",
    )
    # 摘要里没有的控件/序号、疑问句、复合句一律不直连，交回原桌面链路。
    assert resolve("点导出", _CONTROL_OBSERVATION) is None
    assert resolve("点第9个按钮", _CONTROL_OBSERVATION) is None
    assert resolve("把确定拖到导出", _CONTROL_OBSERVATION) is None
    assert resolve("把确定按钮拖到确定按钮上", _CONTROL_OBSERVATION) is None
    assert resolve("把鼠标向右拖50像素", _CONTROL_OBSERVATION) is None
    assert resolve("点确定", "") is None
    assert resolve("怎么点确定", _CONTROL_OBSERVATION) is None
    assert resolve("点确定然后按回车", _CONTROL_OBSERVATION) is None
    assert resolve("点外卖", _CONTROL_OBSERVATION) is None


def test_run_desktop_goal_control_action_direct_and_fallback(monkeypatch) -> None:
    from app.services import mcp_server

    actions: list[dict] = []

    async def fake_desktop_act(arguments: dict) -> dict:
        actions.append(dict(arguments))
        if "steps" in arguments:
            return {"ok": True, "steps": arguments["steps"]}
        if "action" in arguments:
            return {
                "ok": True,
                "steps": [
                    {
                        "index": 1,
                        "action": arguments["action"],
                        "ok": True,
                        "result": {"label": arguments.get("label", "确定")},
                    }
                ],
            }
        return {"ok": True, "steps": [{"action": "click_label", "ok": True, "result": {"label": "导出"}}]}

    async def boom(*_args, **_kwargs) -> dict:
        raise AssertionError("已有可见控件时不应再交给快判规划模型")

    monkeypatch.setattr(mcp_server, "_tool_desktop_act", fake_desktop_act)
    monkeypatch.setattr(mcp_server, "_tool_desktop_run_goal", boom)
    reply = asyncio.run(
        voice_desktop_actions.run_desktop_goal(
            "双击保存按钮",
            user_id=_USER,
            observation=_CONTROL_OBSERVATION,
        )
    )
    assert reply == "好了，双击了「蓝色的保存按钮」。"
    assert actions[-1] == {
        "action": "click_label",
        "label": "蓝色的保存按钮",
        "count": 2,
    }

    reply = asyncio.run(
        voice_desktop_actions.run_desktop_goal(
            "把鼠标悬停在确定上",
            user_id=_USER,
            observation=_CONTROL_OBSERVATION,
        )
    )
    assert reply == "好了，把鼠标停在「确定」上了。"
    assert actions[-1] == {"action": "hover_label", "label": "确定"}

    reply = asyncio.run(
        voice_desktop_actions.run_desktop_goal(
            "把确定按钮拖到取消按钮上",
            user_id=_USER,
            observation=_CONTROL_OBSERVATION,
        )
    )
    assert reply == "好了，把「确定」拖到「取消」上了。"
    assert actions[-1] == {
        "action": "drag_label",
        "fromLabel": "确定",
        "toLabel": "取消",
    }

    # 摘要里有同句但没有目标控件时回落原桌面快判，不假装已经点过。
    async def fake_fallback(arguments: dict) -> dict:
        actions.append(dict(arguments))
        return {
            "ok": True,
            "steps": [
                {"action": "click_label", "ok": True, "result": {"clicked": "导出"}}
            ],
        }

    monkeypatch.setattr(mcp_server, "_tool_desktop_act", fake_fallback)
    reply = asyncio.run(
        voice_desktop_actions.run_desktop_goal(
            "点导出",
            user_id=_USER,
            observation=_CONTROL_OBSERVATION,
        )
    )
    assert reply == "好了，点了「导出」。"
    assert actions[-1]["goal"] == "点导出"
    assert "action" not in actions[-1]


def test_uia_unreachable_control_falls_back_to_ocr_physical_click(monkeypatch) -> None:
    from app.services import mcp_server, tool_image_delivery
    from app.services.sag2_lexical import ocr_text

    png_url = _tiny_png_data_url((12, 34, 56))
    actions: list[dict] = []
    observe_calls: list[dict] = []

    async def fake_observe(arguments: dict) -> dict:
        observe_calls.append(dict(arguments))
        return {
            "ok": True,
            "result": {
                "data": {
                    "width": 800,
                    "height": 600,
                    "display": {"width": 1600, "height": 1200, "x": 100, "y": 50},
                    "origin": {"x": 100, "y": 50},
                }
            },
            "image": {"content_id": "img_ocr"},
        }

    def fake_take(ids: list[str]):
        assert ids == ["img_ocr"]
        return [{"data_url": png_url}], []

    def fake_boxes(data: bytes):
        assert isinstance(data, bytes) and data
        return ([(350.0, 280.0, 450.0, 320.0, "提交订单")], 800, 600, "")

    async def fake_act(arguments: dict) -> dict:
        actions.append(dict(arguments))
        return {
            "ok": True,
            "steps": [
                {
                    "index": 1,
                    "action": "mouse_click",
                    "ok": True,
                    "result": {"x": arguments["x"], "y": arguments["y"]},
                }
            ],
        }

    monkeypatch.setattr(mcp_server, "_tool_desktop_observe", fake_observe)
    monkeypatch.setattr(tool_image_delivery, "take_images_with_report", fake_take)
    monkeypatch.setattr(ocr_text, "ocr_line_boxes", fake_boxes)
    monkeypatch.setattr(mcp_server, "_tool_desktop_act", fake_act)
    reply = asyncio.run(
        voice_desktop_actions.run_desktop_goal(
            "点提交订单",
            user_id=_USER,
            observation="前台窗口：「自绘画布」（应用：画布）\n可见控件：未读到可点名控件",
        )
    )
    assert reply == "好了，点了「提交订单」。"
    assert actions[-1] == {"action": "mouse_click", "x": 900, "y": 650}
    assert observe_calls[0] == {
        "includeWindow": False,
        "maxWidth": 1920,
        "timeout": 4000,
    }


def test_ocr_control_matching_rejects_ambiguous_hits_and_maps_scaled_point() -> None:
    match = voice_desktop_actions._match_ocr_control_target
    lines = [
        (10.0, 10.0, 110.0, 50.0, "提交订单"),
        (10.0, 80.0, 110.0, 120.0, "取消"),
    ]
    assert match("提交订单", lines) == lines[0]
    assert match("提交订单按钮", lines) == lines[0]
    assert match("不存在", lines) is None
    assert match("提交", lines) is None
    ambiguous = [
        (10.0, 10.0, 110.0, 50.0, "提交订单"),
        (210.0, 10.0, 310.0, 50.0, "提交订单"),
    ]
    assert match("提交订单", ambiguous) is None
    fuzzy_ambiguous = [
        (10.0, 10.0, 110.0, 50.0, "提交订单并支付"),
        (210.0, 10.0, 310.0, 50.0, "提交订单草稿"),
    ]
    assert match("提交订单", fuzzy_ambiguous) is None
    # Windows 菜单的无障碍快捷键后缀与省略号不应挡住唯一匹配。
    menu_lines = [
        (10.0, 10.0, 110.0, 50.0, "文件(F)"),
        (210.0, 10.0, 310.0, 50.0, "归档(&A)"),
        (410.0, 10.0, 510.0, 50.0, "更多…"),
    ]
    assert match("文件", menu_lines) == menu_lines[0]
    assert match("归档", menu_lines) == menu_lines[1]
    assert match("更多", menu_lines) == menu_lines[2]
    assert match("文件(&F)", menu_lines) == menu_lines[0]
    point = voice_desktop_actions._ocr_physical_click_point(
        (350.0, 280.0, 450.0, 320.0, "提交订单"),
        800,
        600,
        {
            "display": {"x": 100, "y": 50, "width": 1600, "height": 1200},
            "origin": {"x": 100, "y": 50},
        },
    )
    assert point == (900, 650)
    # 副屏在主屏左侧/上方时虚拟桌面物理坐标为负数，仍应按该显示器边界正常映射。
    assert voice_desktop_actions._ocr_physical_click_point(
        (350.0, 280.0, 450.0, 320.0, "提交订单"),
        800,
        600,
        {
            "display": {"x": -1920, "y": -200, "width": 1600, "height": 1200},
            "origin": {"x": -1920, "y": -200},
        },
    ) == (-1120, 400)
    # 截图分辨率与物理分辨率不一致时按显示器宽高缩放;越界坐标不猜。
    assert voice_desktop_actions._ocr_physical_click_point(
        (900.0, 610.0, 1000.0, 640.0, "提交订单"),
        800,
        600,
        {"display": {"x": 0, "y": 0, "width": 1600, "height": 1200}},
    ) is None
    assert voice_desktop_actions._uia_observation_needs_ocr(
        "前台窗口：「画布」\n可见控件：未读到可点名控件"
    )
    assert voice_desktop_actions._uia_observation_needs_ocr(
        "前台窗口：「画布」\n可见控件（序号对应 click_index）：1:按钮「最小化」；2:按钮「关闭」"
    )
    assert not voice_desktop_actions._uia_observation_needs_ocr(
        "前台窗口：「画布」\n可见控件（序号对应 click_index）：1:按钮「保存」；2:按钮「取消」"
    )


def test_resolve_screen_context_skips_visual_when_control_matches_colored_label(
    monkeypatch,
) -> None:
    async def fake_window(_user_id: str) -> str:
        return _CONTROL_OBSERVATION

    async def boom_visual(*_args, **_kwargs) -> str:
        raise AssertionError("控件摘要里已有匹配的彩色标签，不应再截图问视觉模型")

    monkeypatch.setattr(voice_desktop_actions, "read_screen_context", fake_window)
    monkeypatch.setattr(voice_desktop_actions, "read_screen_visual_context", boom_visual)
    monkeypatch.setattr(voice_desktop_actions, "read_screen_action_visual_context", boom_visual)
    assert voice_desktop_actions.needs_screen_context("点保存按钮") is True
    context = asyncio.run(voice_desktop_actions.resolve_screen_context("点保存按钮", _USER))
    assert context == _CONTROL_OBSERVATION


def test_compound_desktop_steps_parser_covers_common_chains_without_overmatching() -> None:
    parse = voice_desktop_actions._compound_desktop_steps
    assert parse("打开记事本并输入你好") == [
        {"action": "launch_app", "name": "记事本", "delayMs": 200},
        {
            "action": "keyboard_type",
            "text": "你好",
            "expectWindow": "记事本",
            "waitWindowMs": 3000,
        },
    ]
    assert parse("输入你好然后按回车") == [
        {"action": "keyboard_type", "text": "你好", "delayMs": 150},
        {"action": "keyboard_press", "key": "Enter"},
    ]
    assert parse("全选然后复制") == [
        {"action": "keyboard_hotkey", "keys": ["Ctrl", "A"], "delayMs": 150},
        {"action": "keyboard_hotkey", "keys": ["Ctrl", "C"]},
    ]
    # “合并”里的“并”不是连接词，文字必须完整保留。
    assert parse("输入合并然后按回车") == [
        {"action": "keyboard_type", "text": "合并", "delayMs": 150},
        {"action": "keyboard_press", "key": "Enter"},
    ]
    # 普通带逗号的单步输入不能被拆成两段；不在白名单窗口的应用、疑问句不抢。
    assert parse("输入你好，世界") is None
    assert parse("打开浏览器并输入网址") is None
    assert parse("怎么打开记事本并输入你好") is None
    assert parse("不要打开记事本并输入密码") is None
    assert parse("输入你好并删除") is None
    # 复合小计划绝不串联系统级快捷键或运行框，避免绕开单独动作的安全确认链路。
    assert parse("打开运行然后输入cmd然后按回车") is None
    assert parse("打开运行窗口然后输入powershell然后按回车") is None
    assert parse("按win+r然后输入notepad然后按回车") is None
    assert parse("锁屏然后输入你好") is None
    assert parse("任务管理器然后全选然后复制") is None
    assert parse("全选然后粘贴") == [
        {"action": "keyboard_hotkey", "keys": ["Ctrl", "A"], "delayMs": 150},
        {"action": "keyboard_hotkey", "keys": ["Ctrl", "V"]},
    ]


def test_run_desktop_goal_compound_chain_uses_existing_steps(monkeypatch) -> None:
    from app.services import mcp_server

    actions: list[dict] = []

    async def fake_desktop_act(arguments: dict) -> dict:
        actions.append(dict(arguments))
        assert "steps" in arguments
        return {
            "ok": True,
            "steps": [
                {
                    "index": index,
                    "action": step["action"],
                    "ok": True,
                    "result": {"name": step.get("name"), "text": step.get("text")},
                }
                for index, step in enumerate(arguments["steps"], 1)
            ],
        }

    async def boom(*_args, **_kwargs) -> dict:
        raise AssertionError("确定性复合口令不应交给快判规划模型")

    monkeypatch.setattr(mcp_server, "_tool_desktop_act", fake_desktop_act)
    monkeypatch.setattr(mcp_server, "_tool_desktop_run_goal", boom)
    monkeypatch.setattr(
        voice_desktop_actions,
        "_probe_desktop_connection",
        boom,
    )
    reply = asyncio.run(
        voice_desktop_actions.run_desktop_goal("打开记事本并输入你好", user_id=_USER)
    )
    assert "打开了" in reply and "输入了文字" in reply
    assert actions[-1]["steps"][0] == {
        "action": "launch_app",
        "name": "记事本",
        "delayMs": 200,
    }
    assert actions[-1]["steps"][1]["action"] == "keyboard_type"
    assert actions[-1]["steps"][1]["text"] == "你好"
    assert actions[-1]["steps"][1]["expectWindow"] == "记事本"


def test_needs_screen_context_skips_deterministic_screen_free_channels(
    monkeypatch,
) -> None:
    async def boom(*_args, **_kwargs) -> str:
        raise AssertionError("确定性口令不应先读 UIA 前台窗口摘要")

    monkeypatch.setattr(voice_desktop_actions, "read_screen_context", boom)
    for text in (
        "把鼠标向右移动50像素",
        "把鼠标移到屏幕中间",
        "鼠标向下滚动3格",
        "鼠标向右拖50像素",
        "全屏",
        "打开记事本",
        "切到微信",
        "输入你好",
        "剪贴板里是什么",
        "静音",
        "清除标注",
        "打开记事本并输入你好",
        "输入你好然后按回车",
    ):
        assert voice_desktop_actions.needs_screen_context(text) is False, text
        assert asyncio.run(voice_desktop_actions.resolve_screen_context(text, _USER)) == "", text
    # 需要看当前可见控件的具名点击仍必须读一次窗口摘要。
    assert voice_desktop_actions.needs_screen_context("点保存按钮") is True
    assert voice_desktop_actions.needs_screen_context("点第2个按钮") is True
    assert voice_desktop_actions.needs_screen_context("把确定按钮拖到取消按钮上") is True


def test_keyboard_alias_parity_refresh_arrows_newwindow_and_redo() -> None:
    parse = voice_desktop_actions._keyboard_shortcut_goal
    assert parse("刷新") == ({"action": "keyboard_press", "key": "F5"}, "好了，刷新了。")
    assert parse("refresh") == ({"action": "keyboard_press", "key": "F5"}, "好了，刷新了。")
    assert parse("open new window") == (
        {"action": "keyboard_hotkey", "keys": ["Ctrl", "N"]},
        "好了，新建窗口了。",
    )
    assert parse("uparrow") == ({"action": "keyboard_press", "key": "Up"}, "好了，按了上方向键。")
    assert parse("downarrow") == (
        {"action": "keyboard_press", "key": "Down"},
        "好了，按了下方向键。",
    )
    assert parse("leftarrow") == (
        {"action": "keyboard_press", "key": "Left"},
        "好了，按了左方向键。",
    )
    assert parse("rightarrow") == (
        {"action": "keyboard_press", "key": "Right"},
        "好了，按了右方向键。",
    )
    assert parse("恢复") == ({"action": "keyboard_hotkey", "keys": ["Ctrl", "Y"]}, "好了，重做了。")
    assert voice_desktop_actions.desktop_control_command("恢复") == "resume"


def test_uia_unreachable_hover_falls_back_to_ocr_mouse_move(monkeypatch) -> None:
    from app.services import mcp_server, tool_image_delivery
    from app.services.sag2_lexical import ocr_text

    png_url = _tiny_png_data_url((12, 34, 56))
    actions: list[dict] = []
    observe_calls: list[dict] = []

    async def fake_observe(arguments: dict) -> dict:
        observe_calls.append(dict(arguments))
        return {
            "ok": True,
            "result": {
                "data": {
                    "width": 800,
                    "height": 600,
                    "display": {"width": 1600, "height": 1200, "x": 100, "y": 50},
                    "origin": {"x": 100, "y": 50},
                }
            },
            "image": {"content_id": "img_ocr_hover"},
        }

    def fake_take(ids: list[str]):
        assert ids == ["img_ocr_hover"]
        return [{"data_url": png_url}], []

    def fake_boxes(data: bytes):
        assert isinstance(data, bytes) and data
        return ([(350.0, 280.0, 450.0, 320.0, "保存")], 800, 600, "")

    async def fake_act(arguments: dict) -> dict:
        actions.append(dict(arguments))
        return {
            "ok": True,
            "steps": [
                {
                    "index": 1,
                    "action": "mouse_move",
                    "ok": True,
                    "result": {"x": arguments["x"], "y": arguments["y"]},
                }
            ],
        }

    monkeypatch.setattr(mcp_server, "_tool_desktop_observe", fake_observe)
    monkeypatch.setattr(tool_image_delivery, "take_images_with_report", fake_take)
    monkeypatch.setattr(ocr_text, "ocr_line_boxes", fake_boxes)
    monkeypatch.setattr(mcp_server, "_tool_desktop_act", fake_act)
    reply = asyncio.run(
        voice_desktop_actions.run_desktop_goal(
            "把鼠标停在保存按钮上",
            user_id=_USER,
            observation="前台窗口：「自绘画布」（应用：画布）\n可见控件：未读到可点名控件",
        )
    )
    assert reply == "好了，把鼠标停在「保存」上了。"
    assert actions[-1] == {
        "action": "mouse_move",
        "x": 900,
        "y": 650,
        "absolute": True,
    }
    assert len(observe_calls) == 1


def test_uia_unreachable_drag_falls_back_to_single_ocr_mouse_drag(monkeypatch) -> None:
    from app.services import mcp_server, tool_image_delivery
    from app.services.sag2_lexical import ocr_text

    png_url = _tiny_png_data_url((12, 34, 56))
    actions: list[dict] = []
    observe_calls: list[dict] = []
    ocr_calls: list[bytes] = []

    async def fake_observe(arguments: dict) -> dict:
        observe_calls.append(dict(arguments))
        return {
            "ok": True,
            "result": {
                "data": {
                    "width": 800,
                    "height": 600,
                    "display": {"width": 1600, "height": 1200, "x": 100, "y": 50},
                    "origin": {"x": 100, "y": 50},
                }
            },
            "image": {"content_id": "img_ocr_drag"},
        }

    def fake_take(ids: list[str]):
        assert ids == ["img_ocr_drag"]
        return [{"data_url": png_url}], []

    def fake_boxes(data: bytes):
        ocr_calls.append(data)
        return (
            [
                (40.0, 60.0, 100.0, 90.0, "文件"),
                (300.0, 200.0, 380.0, 230.0, "归档"),
            ],
            800,
            600,
            "",
        )

    async def fake_act(arguments: dict) -> dict:
        actions.append(dict(arguments))
        return {
            "ok": True,
            "steps": [
                {
                    "index": 1,
                    "action": "mouse_drag",
                    "ok": True,
                    "result": {
                        "fromX": arguments["x"],
                        "fromY": arguments["y"],
                        "toX": arguments["toX"],
                        "toY": arguments["toY"],
                    },
                }
            ],
        }

    monkeypatch.setattr(mcp_server, "_tool_desktop_observe", fake_observe)
    monkeypatch.setattr(tool_image_delivery, "take_images_with_report", fake_take)
    monkeypatch.setattr(ocr_text, "ocr_line_boxes", fake_boxes)
    monkeypatch.setattr(mcp_server, "_tool_desktop_act", fake_act)
    reply = asyncio.run(
        voice_desktop_actions.run_desktop_goal(
            "把「文件」拖到「归档」上面",
            user_id=_USER,
            observation="前台窗口：「自绘画布」（应用：画布）\n可见控件：未读到可点名控件",
        )
    )
    assert reply == "好了，把「文件」拖到「归档」上了。"
    assert actions[-1] == {
        "action": "mouse_drag",
        "x": 240,
        "y": 200,
        "toX": 780,
        "toY": 480,
    }
    assert len(observe_calls) == 1
    assert len(ocr_calls) == 1


def test_ocr_drag_rejects_ambiguous_destination(monkeypatch) -> None:
    from app.services import mcp_server, tool_image_delivery
    from app.services.sag2_lexical import ocr_text

    png_url = _tiny_png_data_url((12, 34, 56))

    async def fake_observe(_arguments: dict) -> dict:
        return {
            "ok": True,
            "result": {
                "data": {
                    "width": 800,
                    "height": 600,
                    "display": {"width": 800, "height": 600, "x": 0, "y": 0},
                }
            },
            "image": {"content_id": "img_ocr_ambiguous"},
        }

    def fake_take(_ids: list[str]):
        return [{"data_url": png_url}], []

    def fake_boxes(_data: bytes):
        return (
            [
                (40.0, 60.0, 100.0, 90.0, "文件"),
                (200.0, 100.0, 280.0, 130.0, "归档"),
                (200.0, 200.0, 280.0, 230.0, "归档"),
            ],
            800,
            600,
            "",
        )

    monkeypatch.setattr(mcp_server, "_tool_desktop_observe", fake_observe)
    monkeypatch.setattr(tool_image_delivery, "take_images_with_report", fake_take)
    monkeypatch.setattr(ocr_text, "ocr_line_boxes", fake_boxes)
    result = asyncio.run(
        voice_desktop_actions._ocr_control_action_goal(
            {"kind": "drag_label", "from": "文件", "to": "归档上"},
            user_id=_USER,
        )
    )
    assert result is None


def test_readable_uia_missing_click_target_falls_back_to_ocr(monkeypatch) -> None:
    from app.services import mcp_server, tool_image_delivery
    from app.services.sag2_lexical import ocr_text

    observation = (
        "前台窗口：「记事本」（应用：记事本）\n"
        "可见控件（序号对应 click_index）：1:按钮「文件」；2:按钮「编辑」；3:按钮「查看」"
    )
    assert voice_desktop_actions._uia_observation_needs_ocr(observation) is False
    assert voice_desktop_actions._control_action_goal("点导出按钮", observation) is None

    png_url = _tiny_png_data_url((12, 34, 56))
    actions: list[dict] = []

    async def fake_observe(_arguments: dict) -> dict:
        return {
            "ok": True,
            "result": {
                "data": {
                    "width": 800,
                    "height": 600,
                    "display": {"width": 800, "height": 600, "x": 0, "y": 0},
                }
            },
            "image": {"content_id": "img_ocr_partial_uia"},
        }

    def fake_take(_ids: list[str]):
        return [{"data_url": png_url}], []

    def fake_boxes(_data: bytes):
        return ([(300.0, 200.0, 420.0, 240.0, "导出")], 800, 600, "")

    async def fake_act(arguments: dict) -> dict:
        actions.append(dict(arguments))
        return {
            "ok": True,
            "steps": [
                {
                    "index": 1,
                    "action": "mouse_click",
                    "ok": True,
                    "result": {"x": arguments["x"], "y": arguments["y"]},
                }
            ],
        }

    monkeypatch.setattr(mcp_server, "_tool_desktop_observe", fake_observe)
    monkeypatch.setattr(tool_image_delivery, "take_images_with_report", fake_take)
    monkeypatch.setattr(ocr_text, "ocr_line_boxes", fake_boxes)
    monkeypatch.setattr(mcp_server, "_tool_desktop_act", fake_act)
    reply = asyncio.run(
        voice_desktop_actions.run_desktop_goal(
            "点导出按钮",
            user_id=_USER,
            observation=observation,
        )
    )
    assert reply == "好了，点了「导出」。"
    assert actions[-1] == {"action": "mouse_click", "x": 360, "y": 220}


def test_readable_uia_partial_drag_target_falls_back_to_ocr(monkeypatch) -> None:
    from app.services import mcp_server, tool_image_delivery
    from app.services.sag2_lexical import ocr_text

    observation = (
        "前台窗口：「记事本」（应用：记事本）\n"
        "可见控件（序号对应 click_index）：1:按钮「文件」；2:按钮「编辑」；3:按钮「查看」"
    )
    assert voice_desktop_actions._uia_observation_needs_ocr(observation) is False
    assert (
        voice_desktop_actions._control_action_goal(
            "把「文件」拖到「归档」上面", observation
        )
        is None
    )

    png_url = _tiny_png_data_url((12, 34, 56))
    actions: list[dict] = []

    async def fake_observe(_arguments: dict) -> dict:
        return {
            "ok": True,
            "result": {
                "data": {
                    "width": 800,
                    "height": 600,
                    "display": {"width": 800, "height": 600, "x": 0, "y": 0},
                }
            },
            "image": {"content_id": "img_ocr_partial_drag"},
        }

    def fake_take(_ids: list[str]):
        return [{"data_url": png_url}], []

    def fake_boxes(_data: bytes):
        return (
            [
                (40.0, 60.0, 100.0, 90.0, "文件"),
                (300.0, 200.0, 380.0, 230.0, "归档"),
            ],
            800,
            600,
            "",
        )

    async def fake_act(arguments: dict) -> dict:
        actions.append(dict(arguments))
        return {
            "ok": True,
            "steps": [
                {
                    "index": 1,
                    "action": "mouse_drag",
                    "ok": True,
                    "result": {
                        "fromX": arguments["x"],
                        "fromY": arguments["y"],
                        "toX": arguments["toX"],
                        "toY": arguments["toY"],
                    },
                }
            ],
        }

    monkeypatch.setattr(mcp_server, "_tool_desktop_observe", fake_observe)
    monkeypatch.setattr(tool_image_delivery, "take_images_with_report", fake_take)
    monkeypatch.setattr(ocr_text, "ocr_line_boxes", fake_boxes)
    monkeypatch.setattr(mcp_server, "_tool_desktop_act", fake_act)
    reply = asyncio.run(
        voice_desktop_actions.run_desktop_goal(
            "把「文件」拖到「归档」上面",
            user_id=_USER,
            observation=observation,
        )
    )
    assert reply == "好了，把「文件」拖到「归档」上了。"
    assert actions[-1] == {
        "action": "mouse_drag",
        "x": 70,
        "y": 75,
        "toX": 340,
        "toY": 215,
    }


def test_unknown_probe_without_observation_still_falls_back_to_ocr_click(
    monkeypatch,
) -> None:
    """探活未知且窗口摘要为空时，明确点名的控件仍应尝试截屏 OCR 再回落规划。"""
    from app.services import mcp_server, tool_image_delivery
    from app.services.sag2_lexical import ocr_text

    png_url = _tiny_png_data_url((12, 34, 56))
    actions: list[dict] = []

    async def unknown_probe(_user_id: str) -> tuple[None, str]:
        return None, ""

    async def fake_observe(_arguments: dict) -> dict:
        return {
            "ok": True,
            "result": {
                "data": {
                    "width": 800,
                    "height": 600,
                    "display": {"width": 800, "height": 600, "x": 0, "y": 0},
                }
            },
            "image": {"content_id": "img_ocr_no_observation"},
        }

    def fake_take(_ids: list[str]):
        return [{"data_url": png_url}], []

    def fake_boxes(_data: bytes):
        return ([(300.0, 200.0, 420.0, 240.0, "保存")], 800, 600, "")

    async def fake_act(arguments: dict) -> dict:
        actions.append(dict(arguments))
        return {
            "ok": True,
            "steps": [
                {
                    "index": 1,
                    "action": "mouse_click",
                    "ok": True,
                    "result": {"x": arguments["x"], "y": arguments["y"]},
                }
            ],
        }

    monkeypatch.setattr(voice_desktop_actions, "_probe_desktop_connection", unknown_probe)
    monkeypatch.setattr(mcp_server, "_tool_desktop_observe", fake_observe)
    monkeypatch.setattr(tool_image_delivery, "take_images_with_report", fake_take)
    monkeypatch.setattr(ocr_text, "ocr_line_boxes", fake_boxes)
    monkeypatch.setattr(mcp_server, "_tool_desktop_act", fake_act)
    reply = asyncio.run(
        voice_desktop_actions.run_desktop_goal("点保存按钮", user_id=_USER)
    )
    assert actions[-1] == {"action": "mouse_click", "x": 360, "y": 220}
    assert reply == "好了，点了「保存」。"


def test_uia_blind_two_char_common_button_falls_back_to_ocr_click(monkeypatch) -> None:
    """UIA 盲区时，两字常见按钮（点保存/点确定）也应走 OCR 命中，不被三字门槛拦掉。"""
    from app.services import mcp_server, tool_image_delivery
    from app.services.sag2_lexical import ocr_text

    observation = "前台窗口：「记事本」（应用：记事本）\n可见控件（序号对应 click_index）：未读到可点名控件"
    request = voice_desktop_actions._control_action_request("点保存")
    assert request is not None and request["target"] == "保存"
    assert voice_desktop_actions._is_groundable_click_target("保存") is False
    assert voice_desktop_actions._is_groundable_click_target("外卖") is False

    png_url = _tiny_png_data_url((12, 34, 56))
    actions: list[dict] = []

    async def fake_observe(_arguments: dict) -> dict:
        return {
            "ok": True,
            "result": {
                "data": {
                    "width": 800,
                    "height": 600,
                    "display": {"width": 800, "height": 600, "x": 0, "y": 0},
                }
            },
            "image": {"content_id": "img_ocr_two_char_common_button"},
        }

    def fake_take(_ids: list[str]):
        return [{"data_url": png_url}], []

    def fake_boxes(_data: bytes):
        return ([(300.0, 200.0, 420.0, 240.0, "保存")], 800, 600, "")

    async def fake_act(arguments: dict) -> dict:
        actions.append(dict(arguments))
        return {
            "ok": True,
            "steps": [
                {
                    "index": 1,
                    "action": "mouse_click",
                    "ok": True,
                    "result": {"x": arguments["x"], "y": arguments["y"]},
                }
            ],
        }

    monkeypatch.setattr(mcp_server, "_tool_desktop_observe", fake_observe)
    monkeypatch.setattr(tool_image_delivery, "take_images_with_report", fake_take)
    monkeypatch.setattr(ocr_text, "ocr_line_boxes", fake_boxes)
    monkeypatch.setattr(mcp_server, "_tool_desktop_act", fake_act)
    reply = asyncio.run(
        voice_desktop_actions.run_desktop_goal(
            "点保存",
            user_id=_USER,
            observation=observation,
        )
    )
    assert reply == "好了，点了「保存」。"
    assert actions[-1] == {"action": "mouse_click", "x": 360, "y": 220}


def test_visible_controls_parser_typeless_and_ambiguous_label_rejection() -> None:
    """控件摘要兼容无类型条目；同名/同前缀/同包含多命中时不再猜第一个。"""
    typeless = (
        "前台窗口：「记事本」（应用：记事本）\n"
        "可见控件（序号对应 click_index）：1「保存」；2:按钮「另存为」"
    )
    controls = voice_desktop_actions._visible_controls_from_observation(typeless)
    assert controls == [(1, "控件", "保存"), (2, "按钮", "另存为")]
    assert voice_desktop_actions._match_visible_control("保存", controls) == (
        1,
        "控件",
        "保存",
    )
    assert voice_desktop_actions._match_visible_control("另存为", controls) == (
        2,
        "按钮",
        "另存为",
    )
    assert voice_desktop_actions._control_action_goal("点另存为", typeless) == (
        {"action": "click_label", "label": "另存为"},
        "好了，点了「另存为」。",
    )

    exact_duplicate = (
        "前台窗口：「记事本」（应用：记事本）\n"
        "可见控件（序号对应 click_index）：1:按钮「保存」；2:按钮「保存」"
    )
    assert voice_desktop_actions._match_visible_control(
        "保存", voice_desktop_actions._visible_controls_from_observation(exact_duplicate)
    ) is None
    assert voice_desktop_actions._control_action_goal("点保存", exact_duplicate) is None

    prefix_duplicate = (
        "前台窗口：「记事本」（应用：记事本）\n"
        "可见控件（序号对应 click_index）：1:按钮「保存设置」；2:按钮「保存草稿」"
    )
    assert voice_desktop_actions._match_visible_control(
        "保存", voice_desktop_actions._visible_controls_from_observation(prefix_duplicate)
    ) is None

    contains_duplicate = (
        "前台窗口：「记事本」（应用：记事本）\n"
        "可见控件（序号对应 click_index）：1:按钮「立即保存」；2:按钮「快速保存」"
    )
    assert voice_desktop_actions._match_visible_control(
        "保存", voice_desktop_actions._visible_controls_from_observation(contains_duplicate)
    ) is None

    unique_prefix = (
        "前台窗口：「记事本」（应用：记事本）\n"
        "可见控件（序号对应 click_index）：1:按钮「保存设置」；2:按钮「取消」"
    )
    assert voice_desktop_actions._match_visible_control(
        "保存", voice_desktop_actions._visible_controls_from_observation(unique_prefix)
    ) == (1, "按钮", "保存设置")


def test_hover_two_char_label_routes_to_desktop_and_ocr(monkeypatch) -> None:
    """悬停明确停在两字普通标签上时也进桌面链路，并允许 OCR 唯一匹配后移动鼠标。"""
    from app.services import mcp_server, tool_image_delivery
    from app.services.sag2_lexical import ocr_text

    assert voice_desktop_actions.looks_like_desktop_command("把鼠标停在导出上") is True
    assert voice_desktop_actions.looks_like_desktop_command("把鼠标停在文件上") is True
    assert voice_desktop_actions.looks_like_desktop_command("点导出") is False

    png_url = _tiny_png_data_url((12, 34, 56))
    actions: list[dict] = []

    async def fake_observe(_arguments: dict) -> dict:
        return {
            "ok": True,
            "result": {
                "data": {
                    "width": 800,
                    "height": 600,
                    "display": {"width": 800, "height": 600, "x": 0, "y": 0},
                }
            },
            "image": {"content_id": "img_ocr_hover_two_char"},
        }

    def fake_take(_ids: list[str]):
        return [{"data_url": png_url}], []

    def fake_boxes(_data: bytes):
        return ([(300.0, 200.0, 420.0, 240.0, "导出")], 800, 600, "")

    async def fake_act(arguments: dict) -> dict:
        actions.append(dict(arguments))
        return {
            "ok": True,
            "steps": [
                {
                    "index": 1,
                    "action": "mouse_move",
                    "ok": True,
                    "result": {"x": arguments["x"], "y": arguments["y"]},
                }
            ],
        }

    monkeypatch.setattr(mcp_server, "_tool_desktop_observe", fake_observe)
    monkeypatch.setattr(tool_image_delivery, "take_images_with_report", fake_take)
    monkeypatch.setattr(ocr_text, "ocr_line_boxes", fake_boxes)
    monkeypatch.setattr(mcp_server, "_tool_desktop_act", fake_act)
    reply = asyncio.run(
        voice_desktop_actions.run_desktop_goal(
            "把鼠标停在导出上",
            user_id=_USER,
            observation="前台窗口：「自绘画布」（应用：画布）\n可见控件：未读到可点名控件",
        )
    )
    assert reply == "好了，把鼠标停在「导出」上了。"
    assert actions[-1] == {
        "action": "mouse_move",
        "x": 360,
        "y": 220,
        "absolute": True,
    }


def test_location_prefixed_control_targets_match_uia_and_ocr() -> None:
    """带“左上角/屏幕右上角那个…”位置修饰的控件名也能收敛到真实标签。"""
    assert "保存" in voice_desktop_actions._control_target_candidates("左上角的保存按钮")
    assert "导出" in voice_desktop_actions._control_target_candidates(
        "屏幕右上角那个蓝色的导出按钮"
    )
    assert "归档" in voice_desktop_actions._control_target_candidates("右下角的归档")
    assert "保存" in voice_desktop_actions._control_target_candidates("桌面右上角的保存按钮")
    assert "导出" in voice_desktop_actions._control_target_candidates(
        "屏幕最中间那个导出按钮"
    )
    assert "归档" in voice_desktop_actions._control_target_candidates("最中间的归档")
    assert "保存" in voice_desktop_actions._control_target_candidates("正中那个保存")
    # “左边栏设置”不是位置修饰 + 控件，不能误删成“栏设置”。
    assert voice_desktop_actions._control_target_candidates("左边栏设置") == ["左边栏设置"]
    # 桌面范围也不能把“桌面右边栏设置”误删成“栏设置”。
    assert voice_desktop_actions._control_target_candidates("桌面右边栏设置") == ["桌面右边栏设置"]
    assert "桌面图标" in voice_desktop_actions._control_target_candidates("桌面图标")

    observation = (
        "前台窗口：「记事本」（应用：记事本）\n"
        "可见控件（序号对应 click_index）：1:按钮「保存」；2:按钮「归档」；3:按钮「文件」"
    )
    assert voice_desktop_actions._control_action_goal("点击左上角的保存按钮", observation) == (
        {"action": "click_label", "label": "保存"},
        "好了，点了「保存」。",
    )
    assert voice_desktop_actions._control_action_goal("双击右下角的归档按钮", observation) == (
        {"action": "click_label", "label": "归档", "count": 2},
        "好了，双击了「归档」。",
    )
    assert voice_desktop_actions._control_action_goal("点桌面右上角的保存按钮", observation) == (
        {"action": "click_label", "label": "保存"},
        "好了，点了「保存」。",
    )
    lines = [
        (10.0, 10.0, 110.0, 50.0, "保存"),
        (210.0, 10.0, 310.0, 50.0, "导出"),
        (410.0, 10.0, 510.0, 50.0, "归档"),
    ]
    assert (
        voice_desktop_actions._match_ocr_control_target("左上角的保存按钮", lines)
        == lines[0]
    )
    assert (
        voice_desktop_actions._match_ocr_control_target(
            "屏幕右上角那个蓝色的导出按钮", lines
        )
        == lines[1]
    )
    assert voice_desktop_actions._match_ocr_control_target("右下角的归档", lines) == lines[2]
    assert (
        voice_desktop_actions._match_ocr_control_target("桌面右上角的保存按钮", lines)
        == lines[0]
    )
    assert (
        voice_desktop_actions._match_ocr_control_target("屏幕最中间那个导出按钮", lines)
        == lines[1]
    )


def test_location_prefixed_control_targets_support_spoken_variants() -> None:
    """口语省略“的/那个”、带窗口/应用限定和“上面/下面”等位置词也能收敛到真实标签。"""
    candidates = voice_desktop_actions._control_target_candidates
    assert "保存" in candidates("左上角保存按钮")
    assert "关闭" in candidates("右上角关闭按钮")
    assert "保存" in candidates("最上面那个保存按钮")
    assert "确定" in candidates("下面的确定按钮")
    assert "导出" in candidates("屏幕上面那个导出按钮")
    assert "关闭" in candidates("浏览器窗口右上角的关闭按钮")
    assert "保存" in candidates("记事本窗口左上角的保存按钮")
    assert "保存" in candidates("桌面右上角保存按钮")
    assert "导出" in candidates("屏幕上右上角那个导出按钮")
    # 位置词后只剩单个字时不当成控件名误删；侧边类仍不能被控件名误触发。
    assert "标" not in candidates("左上角标")
    assert candidates("左边栏设置") == ["左边栏设置"]
    assert candidates("桌面右边栏设置") == ["桌面右边栏设置"]

    observation = (
        "前台窗口：「记事本」（应用：记事本）\n"
        "可见控件（序号对应 click_index）：1:按钮「保存」；2:按钮「关闭」；3:按钮「确定」；4:按钮「导出」"
    )
    assert voice_desktop_actions._control_action_goal("点左上角保存按钮", observation) == (
        {"action": "click_label", "label": "保存"},
        "好了，点了「保存」。",
    )
    assert voice_desktop_actions._control_action_goal(
        "点浏览器窗口右上角的关闭按钮", observation
    ) == ({"action": "click_label", "label": "关闭"}, "好了，点了「关闭」。")
    assert voice_desktop_actions._control_action_goal(
        "点最上面那个保存按钮", observation
    ) == ({"action": "click_label", "label": "保存"}, "好了，点了「保存」。")
    assert voice_desktop_actions._control_action_goal("点下面的确定按钮", observation) == (
        {"action": "click_label", "label": "确定"},
        "好了，点了「确定」。",
    )

    lines = [
        (10.0, 10.0, 110.0, 50.0, "保存"),
        (210.0, 10.0, 310.0, 50.0, "关闭"),
        (410.0, 10.0, 510.0, 50.0, "确定"),
        (610.0, 10.0, 710.0, 50.0, "导出"),
    ]
    assert voice_desktop_actions._match_ocr_control_target("左上角保存按钮", lines) == lines[0]
    assert (
        voice_desktop_actions._match_ocr_control_target("浏览器窗口右上角的关闭按钮", lines)
        == lines[1]
    )
    assert voice_desktop_actions._match_ocr_control_target("最上面那个导出按钮", lines) == lines[3]


def test_scope_only_location_and_side_variants_strip_to_control_label() -> None:
    """补“屏幕上的/任务栏上的”范围短语与“左侧/上侧/右上侧”等口语位置词。"""
    candidates = voice_desktop_actions._control_target_candidates
    assert "保存" in candidates("屏幕上的保存按钮")
    assert "保存" in candidates("桌面上的保存按钮")
    assert "关闭" in candidates("浏览器窗口里的关闭按钮")
    assert "设置" in candidates("任务栏上的设置图标")
    assert "导出" in candidates("显示器上的导出按钮")
    assert "保存" in candidates("左侧的保存按钮")
    assert "导出" in candidates("上侧的导出按钮")
    assert "关闭" in candidates("右上侧的关闭按钮")
    assert "确定" in candidates("屏幕中央的确定按钮")
    # 不带“的”的完整名词仍不能被范围词误剥离。
    assert candidates("左边栏设置") == ["左边栏设置"]
    assert candidates("桌面右边栏设置") == ["桌面右边栏设置"]
    assert candidates("任务栏设置") == ["任务栏设置"]
    assert "桌面图标" in candidates("桌面图标")

    observation = (
        "前台窗口：「记事本」（应用：记事本）\n"
        "可见控件（序号对应 click_index）：1:按钮「保存」；2:按钮「导出」；3:按钮「关闭」；4:按钮「设置」"
    )
    assert voice_desktop_actions._control_action_goal("点屏幕上的保存按钮", observation) == (
        {"action": "click_label", "label": "保存"},
        "好了，点了「保存」。",
    )
    assert voice_desktop_actions._control_action_goal("点左侧的导出按钮", observation) == (
        {"action": "click_label", "label": "导出"},
        "好了，点了「导出」。",
    )
    assert voice_desktop_actions._control_action_goal(
        "点任务栏上的设置图标", observation
    ) == ({"action": "click_label", "label": "设置"}, "好了，点了「设置」。")

    lines = [
        (10.0, 10.0, 110.0, 50.0, "保存"),
        (210.0, 10.0, 310.0, 50.0, "导出"),
        (410.0, 10.0, 510.0, 50.0, "关闭"),
        (610.0, 10.0, 710.0, 50.0, "设置"),
    ]
    assert (
        voice_desktop_actions._match_ocr_control_target("屏幕上的保存按钮", lines) == lines[0]
    )
    assert (
        voice_desktop_actions._match_ocr_control_target("左侧的导出按钮", lines) == lines[1]
    )
    assert (
        voice_desktop_actions._match_ocr_control_target("任务栏上的设置图标", lines) == lines[3]
    )


def test_control_click_counts_accept_digit_and_er_counts() -> None:
    """点保存2下/1下/二下/二次等计数写法和屏幕锚点点击口径一致。"""
    request = voice_desktop_actions._control_action_request
    for text, expected in (
        ("点保存1下", 1),
        ("点保存2下", 2),
        ("点保存三下", 3),
        ("点保存二下", 2),
        ("点保存二次", 2),
        ("点保存3次", 3),
    ):
        parsed = request(text)
        assert parsed == {
            "kind": "click_label",
            "target": "保存",
            "button": "left",
            "count": expected,
        }, text

    observation = (
        "前台窗口：「记事本」（应用：记事本）\n"
        "可见控件（序号对应 click_index）：1:按钮「保存」"
    )
    assert voice_desktop_actions._control_action_goal("点保存2下", observation)[0] == {
        "action": "click_label",
        "label": "保存",
        "count": 2,
    }
    assert voice_desktop_actions._control_action_goal("点保存1下", observation)[0] == {
        "action": "click_label",
        "label": "保存",
    }


def test_keyboard_aliases_cover_switch_prefixes_close_tab_and_page_variants() -> None:
    """切到/切换到最后一个标签页、关闭当前标签页、向上/向下翻一页等口令。"""
    parse = voice_desktop_actions._keyboard_shortcut_goal
    for text in ("切到最后一个标签页", "切换到最后一个标签页", "切换最后一个标签页"):
        assert parse(text) == (
            {"action": "keyboard_hotkey", "keys": ["Ctrl", "9"]},
            "好了，切到最后一个标签页了。",
        ), text
    assert parse("切到第3个标签页") == (
        {"action": "keyboard_hotkey", "keys": ["Ctrl", "3"]},
        "好了，切到第3个标签页了。",
    )
    assert parse("切换到上一个标签页") == (
        {"action": "keyboard_hotkey", "keys": ["Ctrl", "Shift", "Tab"]},
        "好了，切到上一个标签页了。",
    )
    assert parse("切到下一个窗口") == (
        {"action": "keyboard_hotkey", "keys": ["Alt", "Tab"]},
        "好了，切换到下一个窗口了。",
    )
    assert parse("关闭当前标签页") == (
        {"action": "keyboard_hotkey", "keys": ["Ctrl", "W"]},
        "好了，关闭当前标签页了。",
    )
    assert parse("关闭标签") == (
        {"action": "keyboard_hotkey", "keys": ["Ctrl", "W"]},
        "好了，关闭当前标签页了。",
    )
    assert parse("向上翻一页") == (
        {"action": "keyboard_press", "key": "PageUp"},
        "好了，向上翻页了。",
    )
    assert parse("向下翻一页") == (
        {"action": "keyboard_press", "key": "PageDown"},
        "好了，向下翻页了。",
    )


def test_window_actions_accept_active_window_subject_and_monitor_spoken_forms() -> None:
    """活动窗口/我的窗口主语、第二个屏幕/屏幕2/那块屏幕等跨屏说法。"""
    parse = voice_desktop_actions._window_move_goal
    assert parse("把活动窗口最大化") == (
        {"action": "maximize_window"},
        "好了，把当前窗口最大化了。",
    )
    assert parse("把当前活动窗口置顶") == (
        {"action": "topmost_window", "enabled": True},
        "好了，把当前窗口置顶了。",
    )
    assert parse("把活动窗口置顶") == (
        {"action": "topmost_window", "enabled": True},
        "好了，把当前窗口置顶了。",
    )
    assert parse("把当前活动窗口取消置顶") == (
        {"action": "topmost_window", "enabled": False},
        "好了，取消置顶了。",
    )
    assert parse("取消活动窗口置顶") == (
        {"action": "topmost_window", "enabled": False},
        "好了，取消置顶了。",
    )
    assert parse("别把活动窗口置顶") == (
        {"action": "topmost_window", "enabled": False},
        "好了，取消置顶了。",
    )
    assert parse("把活动窗口贴到左边") == (
        {"action": "move_window", "anchor": "left"},
        "好了，把窗口靠左了。",
    )
    assert parse("把窗口移到第二个屏幕") == (
        {"action": "move_window", "displayIndex": 1},
        "好了，把窗口移到第2块屏了。",
    )
    assert parse("把窗口移到左边那块屏幕") == (
        {"action": "move_window", "monitor": "left"},
        "好了，把窗口移到左边的屏幕了。",
    )
    assert parse("把窗口移到屏幕2") == (
        {"action": "move_window", "displayIndex": 1},
        "好了，把窗口移到第2块屏了。",
    )
    assert parse("把我的窗口宽度调到800") == (
        {"action": "move_window", "width": 800},
        "好了，把窗口宽度调到800像素了。",
    )
    assert parse("关闭活动窗口") == (
        {"action": "close_window"},
        "好了，关掉当前窗口了。",
    )
    assert parse("把记事本窗口最大化") is None
    assert parse("把浏览器窗口最小化") is None
    assert parse("把窗口移到记事本旁边") is None


def test_app_focus_strips_common_app_suffixes_without_breaking_activate_names() -> None:
    """打开/切到带“应用/软件/程序”后缀的内置应用时收敛到真实应用名。"""
    parse = voice_desktop_actions._app_focus_goal
    assert parse("打开资源管理器应用") == (
        {"action": "launch_app", "name": "资源管理器"},
        "好了，打开资源管理器了。",
    )
    assert parse("打开浏览器软件") == (
        {"action": "launch_app", "name": "浏览器"},
        "好了，打开浏览器了。",
    )
    assert parse("切到记事本应用") == (
        {"action": "activate_window", "window": "记事本"},
        "好了，切到记事本了。",
    )
    assert parse("切到计算器软件") == (
        {"action": "activate_window", "window": "计算器"},
        "好了，切到计算器了。",
    )
    assert parse("切到企业微信应用") == (
        {"action": "activate_window", "window": "企业微信"},
        "好了，切到企业微信了。",
    )
    assert parse("切回文件资源管理器") == (
        {"action": "activate_window", "window": "文件资源管理器"},
        "好了，切到文件资源管理器了。",
    )
    assert parse("切到删除应用") is None
    assert parse("打开删除应用") is None


def test_compound_steps_handle_connector_punctuation_and_safe_edit_hotkeys() -> None:
    """标点+连接词不污染输入内容；保存/刷新/缩放类安全快捷键可确定性串联。"""
    parse = voice_desktop_actions._compound_desktop_steps
    assert parse("打开记事本，然后，输入你好") == [
        {"action": "launch_app", "name": "记事本", "delayMs": 200},
        {
            "action": "keyboard_type",
            "text": "你好",
            "expectWindow": "记事本",
            "waitWindowMs": 3000,
        },
    ]
    assert parse("输入你好然后，按回车") == [
        {"action": "keyboard_type", "text": "你好", "delayMs": 150},
        {"action": "keyboard_press", "key": "Enter"},
    ]
    assert parse("输入你好然后保存") == [
        {"action": "keyboard_type", "text": "你好", "delayMs": 150},
        {"action": "keyboard_hotkey", "keys": ["Ctrl", "S"]},
    ]
    assert parse("全选然后刷新") == [
        {"action": "keyboard_hotkey", "keys": ["Ctrl", "A"], "delayMs": 150},
        {"action": "keyboard_press", "key": "F5"},
    ]
    assert parse("全选然后放大") == [
        {"action": "keyboard_hotkey", "keys": ["Ctrl", "A"], "delayMs": 150},
        {"action": "keyboard_hotkey", "keys": ["Ctrl", "="]},
    ]
    assert parse("全选然后缩小") == [
        {"action": "keyboard_hotkey", "keys": ["Ctrl", "A"], "delayMs": 150},
        {"action": "keyboard_hotkey", "keys": ["Ctrl", "-"]},
    ]
    assert parse("全选然后恢复默认大小") == [
        {"action": "keyboard_hotkey", "keys": ["Ctrl", "A"], "delayMs": 150},
        {"action": "keyboard_hotkey", "keys": ["Ctrl", "0"]},
    ]
    assert parse("输入你好，世界") is None
    assert parse("输入你好然后删除") is None
    assert parse("打开记事本然后保存") is None
    assert parse("按win+r然后输入notepad然后按回车") is None


def test_subjectless_relative_mouse_move_and_safe_negatives() -> None:
    """无主语但方向与位移明确的口令走相对位移，含歧义/宾语/绝对目标仍不抢。"""
    parse = voice_desktop_actions._mouse_relative_move
    assert parse("向右移动50像素") == (50, 0, "右", True)
    assert parse("往左挪一点") == (-80, 0, "左", False)
    assert parse("向右上移动30像素") == (30, -30, "右上", True)
    assert parse("帮我向右移动50像素") == (50, 0, "右", True)
    assert parse("鼠标向右移动50像素") == (50, 0, "右", True)
    assert voice_desktop_actions.looks_like_desktop_command("向右移动50像素") is True
    assert voice_desktop_actions.needs_screen_context("向右移动50像素") is False
    for text in (
        "鼠标左右移动",
        "鼠标往右下角移",
        "鼠标马上移动",
        "鼠标往右看",
        "别把鼠标向右移",
        "鼠标向右移动到屏幕右边",
        "把窗口向右移50像素",
        "把图片向右移动50像素",
        "向右看",
    ):
        assert parse(text) is None, text


def test_clipboard_goal_accepts_verb_first_write_and_speak_read_hints() -> None:
    """复制<内容>到剪贴板、念给/读给/读出来等口语读写口令。"""
    parse = voice_desktop_actions._clipboard_goal
    assert parse("复制你好到剪贴板") == (
        {"action": "clipboard_set", "content": "你好"},
        "好了，复制到剪贴板了。",
    )
    assert parse("拷贝一下今天天气不错到剪贴板") == (
        {"action": "clipboard_set", "content": "今天天气不错"},
        "好了，复制到剪贴板了。",
    )
    assert parse("把剪贴板里的内容念给我听") == ({"action": "clipboard_get"}, None)
    assert parse("把剪贴板读出来") == ({"action": "clipboard_get"}, None)
    assert parse("复制到剪贴板") is None
    assert parse("复制这段内容到剪贴板") is None
    assert parse("把这段文字复制到剪贴板") is None
    assert parse("剪贴板里有什么然后粘贴") is None


def test_media_and_annotation_spoken_variants() -> None:
    """媒体键去“一下/一点/再”等口语尾缀，清除标注补“一下”和擦除说法。"""
    media = voice_desktop_actions._media_key_goal
    assert media("静音一下") == (
        {"action": "keyboard_press", "key": "VolumeMute"},
        "好了，切换静音了。",
    )
    assert media("播放一下") == (
        {"action": "keyboard_press", "key": "MediaPlayPause"},
        "好了，按了播放暂停键。",
    )
    assert media("把音量调大一点") == (
        {"action": "keyboard_press", "key": "VolumeUp"},
        "好了，音量加了一格。",
    )
    assert media("把声音再调小点") == (
        {"action": "keyboard_press", "key": "VolumeDown"},
        "好了，音量减了一格。",
    )
    assert media("音量调高一点") == (
        {"action": "keyboard_press", "key": "VolumeUp"},
        "好了，音量加了一格。",
    )
    assert media("切下一首") == (
        {"action": "keyboard_press", "key": "MediaNextTrack"},
        "好了，切到下一首了。",
    )
    assert media("别静音一下") is None

    clear = voice_desktop_actions._annotation_clear_goal
    assert clear("清除一下标注") == (
        {"action": "overlay_clear"},
        "好了，清除屏幕标注了。",
    )
    assert clear("把屏幕上的标注清除掉") == (
        {"action": "overlay_clear"},
        "好了，清除屏幕标注了。",
    )
    assert clear("怎么清除标注") is None


def test_mouse_directional_display_selection_and_anchor_parsing() -> None:
    """方向词在屏幕前的“左边屏幕/右边那块屏”按方向选屏，且不污染锚点与边缘语义。"""
    primary = {
        "index": 0,
        "primary": True,
        "x": 0,
        "y": 0,
        "width": 2560,
        "height": 1440,
        "workWidth": 2560,
        "workHeight": 1344,
    }
    right = {
        "index": 1,
        "primary": False,
        "x": 2560,
        "y": 0,
        "width": 1920,
        "height": 1080,
        "workWidth": 1920,
        "workHeight": 1040,
    }
    left = {
        "index": 2,
        "primary": False,
        "x": -1920,
        "y": 0,
        "width": 1920,
        "height": 1080,
        "workWidth": 1920,
        "workHeight": 1040,
    }
    top = {
        "index": 3,
        "primary": False,
        "x": 0,
        "y": -1080,
        "width": 1920,
        "height": 1080,
        "workWidth": 1920,
        "workHeight": 1040,
    }
    data = {"display": primary, "displays": [primary, right, left, top]}
    pick = voice_desktop_actions._pick_mouse_target_display
    rect = voice_desktop_actions._display_work_rect
    assert pick("把鼠标移到右边屏幕中间", data) == rect(right)
    assert pick("把鼠标移到左边那块屏幕右上角", data) == rect(left)
    assert pick("把鼠标移到上面屏幕中间", data) == rect(top)
    assert pick("把鼠标移到屏幕右边", data) == rect(primary)
    assert pick(
        "把鼠标移到左边屏幕中间", {"display": right, "displays": [primary, right, left]}
    ) == rect(primary)

    def parse(text: str) -> tuple[str | None, tuple[str, int] | None]:
        anchor = voice_desktop_actions._mouse_position_anchor(text)
        click = voice_desktop_actions._mouse_position_click_after_anchor(text, anchor)
        return anchor, click

    assert parse("点击左边屏幕中间") == ("中间", ("left", 1))
    assert parse("双击右边屏幕左上角") == ("左上", ("left", 2))
    assert parse("在左边屏幕右边双击") == ("右边", ("left", 2))
    assert parse("把鼠标移到右边屏幕左边") == ("左边", None)
    assert voice_desktop_actions._screen_anchor_relocation_spec("移到左边屏幕中间") == (
        "中间",
        None,
    )
    assert voice_desktop_actions._screen_anchor_relocation_spec("移到右边屏幕左上角") == (
        "左上",
        None,
    )


def test_run_desktop_goal_directional_display_selection_uses_real_layout(monkeypatch) -> None:
    from app.services import mcp_server

    primary = {
        "index": 0,
        "primary": True,
        "x": 0,
        "y": 0,
        "width": 2560,
        "height": 1440,
        "workWidth": 2560,
        "workHeight": 1344,
    }
    secondary = {
        "index": 1,
        "primary": False,
        "x": 2560,
        "y": 0,
        "width": 1920,
        "height": 1080,
        "workWidth": 1920,
        "workHeight": 1040,
    }
    current = {"display": primary}
    actions: list[dict] = []

    async def fake_observe(_arguments: dict) -> dict:
        return _layout_shot(current["display"], [primary, secondary])

    async def fake_desktop_act(arguments: dict) -> dict:
        actions.append(dict(arguments))
        return {"ok": True}

    async def boom_planner(_arguments: dict) -> dict:
        raise AssertionError("方向选屏口令不应交给快判模型猜坐标")

    monkeypatch.setattr(mcp_server, "_tool_desktop_observe", fake_observe)
    monkeypatch.setattr(mcp_server, "_tool_desktop_act", fake_desktop_act)
    monkeypatch.setattr(mcp_server, "_tool_desktop_run_goal", boom_planner)

    reply = asyncio.run(
        voice_desktop_actions.run_desktop_goal("把鼠标移到右边屏幕中间", user_id=_USER)
    )
    assert reply == "好了，把鼠标移到屏幕中间了。"
    assert actions[-1] == {
        "action": "mouse_move",
        "x": 3520,
        "y": 520,
        "absolute": True,
    }

    current["display"] = secondary
    reply = asyncio.run(
        voice_desktop_actions.run_desktop_goal("把鼠标移到左边屏幕中间", user_id=_USER)
    )
    assert reply == "好了，把鼠标移到屏幕中间了。"
    assert actions[-1] == {
        "action": "mouse_move",
        "x": 1280,
        "y": 672,
        "absolute": True,
    }

    current["display"] = primary
    asyncio.run(
        voice_desktop_actions.run_desktop_goal("点击右边屏幕中间", user_id=_USER)
    )
    assert actions[-1] == {
        "action": "mouse_click",
        "x": 3520,
        "y": 520,
        "button": "left",
        "count": 1,
    }


def test_control_click_leading_counts_accept_spoken_and_digit_forms() -> None:
    """点两下保存按钮/点3次导出按钮这类前导计数可按控件确定性点击。"""
    request = voice_desktop_actions._control_action_request
    assert request("点两下保存按钮") == {
        "kind": "click_label",
        "target": "保存按钮",
        "button": "left",
        "count": 2,
    }
    assert request("点三下保存按钮") == {
        "kind": "click_label",
        "target": "保存按钮",
        "button": "left",
        "count": 3,
    }
    assert request("按两下保存按钮") == {
        "kind": "click_label",
        "target": "保存按钮",
        "button": "left",
        "count": 2,
    }
    assert request("点2次导出按钮") == {
        "kind": "click_label",
        "target": "导出按钮",
        "button": "left",
        "count": 2,
    }
    assert request("点两下") is None
    assert request("双击三下保存按钮") is None


def test_app_name_stacked_suffixes_and_english_launch_activation() -> None:
    """应用名多层后缀循环剥离，中文/英文启动与激活都回到既有别名与安全校验。"""
    parse = voice_desktop_actions._app_focus_goal
    assert parse("打开记事本应用程序窗口") == (
        {"action": "launch_app", "name": "记事本"},
        "好了，打开记事本了。",
    )
    assert parse("open notepad app") == (
        {"action": "launch_app", "name": "记事本"},
        "好了，打开记事本了。",
    )
    assert parse("切到记事本应用程序窗口") == (
        {"action": "activate_window", "window": "记事本"},
        "好了，切到记事本了。",
    )
    assert parse("switch to notepad app") == (
        {"action": "activate_window", "window": "notepad"},
        "好了，切到notepad了。",
    )
    assert parse("切回文件资源管理器") == (
        {"action": "activate_window", "window": "文件资源管理器"},
        "好了，切到文件资源管理器了。",
    )


def test_window_keyboard_clipboard_annotation_remaining_spoken_gaps() -> None:
    """窗口跨屏分类词、关闭页面对齐 Ctrl+W、剪贴板“一下”与关闭标注均确定性解析。"""
    window = voice_desktop_actions._window_move_goal
    assert window("把窗口移到左边那个屏幕") == (
        {"action": "move_window", "monitor": "left"},
        "好了，把窗口移到左边的屏幕了。",
    )
    assert window("把窗口移到右边那一块显示器") == (
        {"action": "move_window", "monitor": "right"},
        "好了，把窗口移到右边的屏幕了。",
    )

    keyboard = voice_desktop_actions._keyboard_shortcut_goal
    for text in ("关闭当前页面", "关掉页面", "关闭网页"):
        assert keyboard(text) == (
            {"action": "keyboard_hotkey", "keys": ["Ctrl", "W"]},
            "好了，关闭当前页面了。",
        ), text
    assert keyboard("切换到上一页") is None

    clipboard = voice_desktop_actions._clipboard_goal
    assert clipboard("帮我复制一下到剪贴板：hello world") == (
        {"action": "clipboard_set", "content": "hello world"},
        "好了，复制到剪贴板了。",
    )
    assert clipboard("复制“你好世界”到系统剪贴板里") == (
        {"action": "clipboard_set", "content": "你好世界"},
        "好了，复制到剪贴板了。",
    )
    assert clipboard("复制一下到剪贴板") is None

    clear = voice_desktop_actions._annotation_clear_goal
    for text in ("关闭一下标注", "把屏幕上的标注关掉", "关掉屏幕标注"):
        assert clear(text) == (
            {"action": "overlay_clear"},
            "好了，清除屏幕标注了。",
        ), text
    assert clear("怎么关闭标注") is None


def test_batch140_control_right_middle_click_and_drag_verb_first() -> None:
    """右键/中键/左键点击与动词在前的拖拽都能收敛成同一控件意图,非控件起点仍拒绝。"""
    request = voice_desktop_actions._control_action_request
    assert request("右键保存按钮") == {
        "kind": "click_label",
        "target": "保存按钮",
        "button": "right",
        "count": 1,
    }
    assert request("中键单击保存按钮") == {
        "kind": "click_label",
        "target": "保存按钮",
        "button": "middle",
        "count": 1,
    }
    assert request("左键单击保存按钮") == {
        "kind": "click_label",
        "target": "保存按钮",
        "button": "left",
        "count": 1,
    }
    assert request("拖动保存按钮到取消按钮") == {
        "kind": "drag_label",
        "from": "保存按钮",
        "to": "取消按钮",
    }
    assert request("拖一下导出按钮到桌面") == {
        "kind": "drag_label",
        "from": "导出按钮",
        "to": "桌面",
    }
    assert request("把保存按钮拖到取消按钮") == {
        "kind": "drag_label",
        "from": "保存按钮",
        "to": "取消按钮",
    }
    assert request("拖动窗口到右边屏幕") is None
    assert request("拖动鼠标到保存按钮") is None


def test_batch140_wheel_window_keyboard_clipboard_media_spoken_variants() -> None:
    """滚轮拨调/边面侧、窗口无宾语一下、键盘中间一下、剪贴板冒号、媒体格档都能识别。"""
    wheel = voice_desktop_actions._mouse_wheel_goal
    assert wheel("滚轮往下拨两格") == (0, -2, "下", 2)
    assert wheel("滚轮往右边滚三格") == (3, 0, "右", 3)
    assert wheel("页面往上边滚一点") == (0, 1, "上", 1)
    assert wheel("把页面往下滚到底") is None

    window = voice_desktop_actions._window_move_goal
    for text, expected in (
        ("最大化一下", {"action": "maximize_window"}),
        ("最小化一下", {"action": "minimize_window"}),
        ("还原一下", {"action": "restore_window"}),
        ("恢复一下", {"action": "restore_window"}),
        ("还原成原来大小", {"action": "restore_window"}),
        ("恢复到原来大小", {"action": "restore_window"}),
        ("置顶一下", {"action": "topmost_window", "enabled": True}),
        ("取消置顶一下", {"action": "topmost_window", "enabled": False}),
        ("关闭一下窗口", {"action": "close_window"}),
        ("关闭一下当前窗口", {"action": "close_window"}),
    ):
        parsed = window(text)
        assert parsed is not None and parsed[0] == expected, text
    assert window("把窗口移到副屏") == (
        {"action": "move_window", "displayRole": "secondary"},
        "好了，把窗口移到副屏了。",
    )

    keyboard = voice_desktop_actions._keyboard_shortcut_goal
    assert keyboard("关掉当前网页") == (
        {"action": "keyboard_hotkey", "keys": ["Ctrl", "W"]},
        "好了，关闭当前页面了。",
    )
    assert keyboard("关闭一下当前标签页") == (
        {"action": "keyboard_hotkey", "keys": ["Ctrl", "W"]},
        "好了，关闭当前标签页了。",
    )
    for text in ("打开历史记录", "查看历史记录"):
        assert keyboard(text) == (
            {"action": "keyboard_hotkey", "keys": ["Ctrl", "H"]},
            "好了，打开历史记录了。",
        ), text
    assert keyboard("删除一个字") == (
        {"action": "keyboard_press", "key": "Backspace"},
        "好了，按了退格键。",
    )
    assert keyboard("切换到上一页") is None

    clipboard = voice_desktop_actions._clipboard_goal
    assert clipboard("复制一下：你好到剪贴板") == (
        {"action": "clipboard_set", "content": "你好"},
        "好了，复制到剪贴板了。",
    )
    assert clipboard("拷贝一下：hello到剪贴板") == (
        {"action": "clipboard_set", "content": "hello"},
        "好了，复制到剪贴板了。",
    )
    assert clipboard("复制一下到剪贴板") is None
    assert clipboard("剪贴板是什么") is None

    media = voice_desktop_actions._media_key_goal
    for text, key in (
        ("音量加一格", "VolumeUp"),
        ("音量减一格", "VolumeDown"),
        ("音量减一档", "VolumeDown"),
        ("切下一曲", "MediaNextTrack"),
    ):
        parsed = media(text)
        assert parsed is not None and parsed[0] == {
            "action": "keyboard_press",
            "key": key,
        }, text
    assert media("暂停一下") is None
    assert media("音量调到最大") is None

    clear = voice_desktop_actions._annotation_clear_goal
    for text in ("清空所有标注", "擦掉屏幕上的标注", "去除标注", "删去标注"):
        assert clear(text) == (
            {"action": "overlay_clear"},
            "好了，清除屏幕标注了。",
        ), text
    assert clear("怎么擦掉屏幕上的标注") is None


def test_batch140_typing_compound_relative_mouse_and_app_honesty() -> None:
    """输入冒号、顿号复合、口语相对位移可识别;未开放启动的应用不虚报成浏览器。"""
    typing = voice_desktop_actions._typing_goal
    assert typing("输入：你好") == (
        {"action": "keyboard_type", "text": "你好"},
        "好了，输入好了。",
    )
    assert typing("输入:hello") == (
        {"action": "keyboard_type", "text": "hello"},
        "好了，输入好了。",
    )
    assert typing("输入：") is None
    assert typing("输入你好呀") == (
        {"action": "keyboard_type", "text": "你好呀"},
        "好了，输入好了。",
    )

    compound = voice_desktop_actions._compound_desktop_steps
    assert compound("全选、复制、粘贴") == [
        {"action": "keyboard_hotkey", "keys": ["Ctrl", "A"], "delayMs": 150},
        {"action": "keyboard_hotkey", "keys": ["Ctrl", "C"], "delayMs": 150},
        {"action": "keyboard_hotkey", "keys": ["Ctrl", "V"]},
    ]
    assert compound("输入你好、世界") is None
    assert compound("点击保存然后关闭") is None

    relative = voice_desktop_actions._mouse_relative_move
    assert relative("鼠标往右下挪一挪") == (80, 80, "右下", False)
    assert relative("鼠标往左上移一移") == (-80, -80, "左上", False)
    assert relative("鼠标往屏幕右下挪一挪") == (80, 80, "右下", False)
    assert relative("鼠标往左移两下") is None
    assert relative("鼠标向右移动2厘米") is None

    app = voice_desktop_actions._app_focus_goal
    assert app("切到微信") == (
        {"action": "activate_window", "window": "微信"},
        "好了，切到微信了。",
    )
    assert app("打开微信") is None
    assert app("打开 Chrome") is None


def test_batch140_run_desktop_goal_spoken_window_and_switch_execute(monkeypatch) -> None:
    """口语窗口“一下”与“切到上一个窗口”走 run_desktop_goal 直达既有桌面动作。"""
    from app.services import mcp_server

    actions: list[dict] = []

    async def fake_desktop_act(arguments: dict) -> dict:
        actions.append(dict(arguments))
        return {"ok": True}

    async def boom(*_args, **_kwargs) -> dict:
        raise AssertionError("纯窗口/键盘口语口令不应截屏或交给快判模型")

    monkeypatch.setattr(mcp_server, "_tool_desktop_act", fake_desktop_act)
    monkeypatch.setattr(mcp_server, "_tool_desktop_observe", boom)
    monkeypatch.setattr(mcp_server, "_tool_desktop_run_goal", boom)

    reply = asyncio.run(
        voice_desktop_actions.run_desktop_goal("最大化一下", user_id=_USER)
    )
    assert reply == "好了，把当前窗口最大化了。"
    assert actions[-1] == {"action": "maximize_window"}

    reply = asyncio.run(
        voice_desktop_actions.run_desktop_goal("关闭一下当前标签页", user_id=_USER)
    )
    assert reply == "好了，关闭当前标签页了。"
    assert actions[-1] == {"action": "keyboard_hotkey", "keys": ["Ctrl", "W"]}

    reply = asyncio.run(
        voice_desktop_actions.run_desktop_goal("切到上一个窗口", user_id=_USER)
    )
    assert reply == "好了，切换到上一个窗口了。"
    assert actions[-1] == {
        "action": "keyboard_hotkey",
        "keys": ["Alt", "Shift", "Tab"],
    }


def test_batch141_control_hold_drag_and_click_spoken_variants() -> None:
    """“按住…拖到…”优先走拖拽,拖放动词与“点下/按下”点击不再截出怪目标。"""
    request = voice_desktop_actions._control_action_request
    for text in (
        "按住保存按钮拖到取消按钮",
        "按住鼠标左键拖动保存按钮到取消按钮",
        "用鼠标把保存按钮拖到取消按钮",
        "拖放保存按钮到取消按钮",
        "拖一下保存按钮到取消按钮",
    ):
        assert request(text) == {
            "kind": "drag_label",
            "from": "保存按钮",
            "to": "取消按钮",
        }, text
    assert request("把保存按钮拖到取消按钮上") == {
        "kind": "drag_label",
        "from": "保存按钮",
        "to": "取消按钮",
    }
    for verb in ("点下", "按下"):
        assert request(f"{verb}保存按钮") == {
            "kind": "click_label",
            "target": "保存按钮",
            "button": "left",
            "count": 1,
        }, verb
    assert request("点一下那个保存按钮") == {
        "kind": "click_label",
        "target": "那个保存按钮",
        "button": "left",
        "count": 1,
    }
    assert request("拖动窗口到右边屏幕") is None
    assert request("拖动鼠标到保存按钮") is None


def test_batch141_spoken_variants_wheel_window_keyboard_clipboard_media_app_relative() -> None:
    """滚轮滑推拨、窗口副屏/居右/平移/收起、键盘网页别名、剪贴板写进、媒体与相对鼠标补全。"""
    wheel = voice_desktop_actions._mouse_wheel_goal
    assert wheel("页面往下滑三格") == (0, -3, "下", 3)
    assert wheel("往下拨两格") == (0, -2, "下", 2)
    assert wheel("把页面往下推三格") == (0, -3, "下", 3)
    assert wheel("把页面往上滑一下") == (0, 1, "上", 1)
    assert wheel("往下翻一页") is None

    window = voice_desktop_actions._window_move_goal
    for text in (
        "把窗口移到副屏",
        "窗口移到副屏幕",
        "把窗口移到副显示器",
        "把窗口移到另一块屏",
        "把窗口移到另一个屏幕",
    ):
        assert window(text) == (
            {"action": "move_window", "displayRole": "secondary"},
            "好了，把窗口移到副屏了。",
        ), text
    assert window("把窗口移到主屏") == (
        {"action": "move_window", "monitor": "primary"},
        "好了，把窗口移到主屏了。",
    )
    assert window("把窗口移到第二块屏幕") == (
        {"action": "move_window", "displayIndex": 1},
        "好了，把窗口移到第2块屏了。",
    )
    assert window("窗口居右") == (
        {"action": "move_window", "anchor": "right"},
        "好了，把窗口靠右了。",
    )
    assert window("把窗口向左平移100像素") == (
        {"action": "move_window", "dx": -100, "dy": 0},
        "好了，把窗口往左移了100像素。",
    )
    assert window("收起所有窗口") == (
        {"action": "show_desktop"},
        "好了，回到桌面了。",
    )

    keyboard = voice_desktop_actions._keyboard_shortcut_goal
    for text in ("关闭这个网页", "关闭当前网页"):
        assert keyboard(text) == (
            {"action": "keyboard_hotkey", "keys": ["Ctrl", "W"]},
            "好了，关闭当前页面了。",
        ), text
    for text in ("打开浏览器历史记录", "看看历史记录"):
        assert keyboard(text) == (
            {"action": "keyboard_hotkey", "keys": ["Ctrl", "H"]},
            "好了，打开历史记录了。",
        ), text
    assert keyboard("打开下载页") == (
        {"action": "keyboard_hotkey", "keys": ["Ctrl", "J"]},
        "好了，打开下载内容了。",
    )
    for text in ("输入回车", "敲回车"):
        assert keyboard(text) == (
            {"action": "keyboard_press", "key": "Enter"},
            "好了，按了回车。",
        ), text

    clipboard = voice_desktop_actions._clipboard_goal
    for text in ("把你好写进剪贴板", "把你好存入剪贴板"):
        assert clipboard(text) == (
            {"action": "clipboard_set", "content": "你好"},
            "好了，复制到剪贴板了。",
        ), text
    assert clipboard("剪贴板是什么") is None

    media = voice_desktop_actions._media_key_goal
    for text, key in (
        ("调大一点音量", "VolumeUp"),
        ("降低一点音量", "VolumeDown"),
        ("声音关掉", "VolumeMute"),
        ("切到下一曲", "MediaNextTrack"),
        ("换下一曲", "MediaNextTrack"),
        ("回到上一首", "MediaPrevTrack"),
        ("继续播放音乐", "MediaPlayPause"),
    ):
        parsed = media(text)
        assert parsed is not None and parsed[0] == {
            "action": "keyboard_press",
            "key": key,
        }, text
    for text in ("暂停一下", "播放音乐", "停止播放", "音量调到最大", "别静音", "不要调小音量"):
        assert media(text) is None, text

    app = voice_desktop_actions._app_focus_goal
    assert app("打开一下记事本") == (
        {"action": "launch_app", "name": "记事本"},
        "好了，打开记事本了。",
    )
    assert app("把微信窗口切到前台") == (
        {"action": "activate_window", "window": "微信"},
        "好了，切到微信了。",
    )
    assert app("把当前窗口切到前台") is None
    assert app("打开微信") is None
    assert app("打开 Chrome") is None

    relative = voice_desktop_actions._mouse_relative_move
    assert relative("鼠标向右平移50像素") == (50, 0, "右", True)
    assert relative("鼠标向右移动2厘米") is None
    assert relative("鼠标往左移两下") is None


def test_batch141_window_secondary_display_resolves_layout(monkeypatch) -> None:
    """窗口移到副屏先读布局找非主屏下标再执行;单屏不动并说人话,主屏不在 0 号也能找准。"""
    from app.services import mcp_server

    primary = {
        "index": 0,
        "primary": True,
        "x": 0,
        "y": 0,
        "width": 2560,
        "height": 1440,
        "workX": 0,
        "workY": 0,
        "workWidth": 2560,
        "workHeight": 1400,
    }
    secondary = {
        "index": 1,
        "primary": False,
        "x": 2560,
        "y": 0,
        "width": 1920,
        "height": 1080,
        "workX": 2560,
        "workY": 0,
        "workWidth": 1920,
        "workHeight": 1040,
    }
    current_layout: dict = {}
    actions: list[dict] = []
    observe_arguments: list[dict] = []

    async def fake_desktop_act(arguments: dict) -> dict:
        actions.append(dict(arguments))
        return {"ok": True}

    async def fake_observe(arguments: dict) -> dict:
        observe_arguments.append(dict(arguments))
        return {"ok": True, "result": {"data": dict(current_layout)}}

    async def boom(*_args, **_kwargs) -> dict:
        raise AssertionError("窗口移副屏应读布局并复用 move_window,不应截屏或交给快判模型")

    monkeypatch.setattr(mcp_server, "_tool_desktop_act", fake_desktop_act)
    monkeypatch.setattr(mcp_server, "_tool_desktop_observe", fake_observe)
    monkeypatch.setattr(mcp_server, "_tool_desktop_run_goal", boom)

    current_layout = {"display": primary, "displays": [primary, secondary]}
    reply = asyncio.run(
        voice_desktop_actions.run_desktop_goal("把窗口移到副屏", user_id=_USER)
    )
    assert reply == "好了，把窗口移到副屏了。"
    assert actions == [{"action": "move_window", "displayIndex": 1}]
    assert observe_arguments[-1].get("includeWindow") is False

    actions.clear()
    current_layout = {"display": primary, "displays": [primary]}
    reply = asyncio.run(
        voice_desktop_actions.run_desktop_goal("把窗口移到副屏", user_id=_USER)
    )
    assert reply == "当前只读到一块屏幕，没找到副屏，窗口先没动。"
    assert actions == []

    secondary_first = {**secondary, "index": 0}
    primary_second = {**primary, "index": 1}
    current_layout = {
        "display": primary_second,
        "displays": [secondary_first, primary_second],
    }
    reply = asyncio.run(
        voice_desktop_actions.run_desktop_goal("把窗口移到副屏", user_id=_USER)
    )
    assert reply == "好了，把窗口移到副屏了。"
    assert actions == [{"action": "move_window", "displayIndex": 0}]


def test_batch142_control_subject_first_and_anchor_relative_drag_parsing() -> None:
    """控件主谓倒装/语速副词/从字起点，以及从屏幕锚点起手往某方向拖N像素。"""
    request = voice_desktop_actions._control_action_request
    click_save = {
        "kind": "click_label",
        "target": "保存按钮",
        "button": "left",
        "count": 1,
    }
    for text in (
        "去点保存按钮",
        "轻轻点一下保存按钮",
        "保存按钮点一下",
        "把保存按钮点一下",
        "在保存按钮上点一下",
    ):
        assert request(text) == click_save, text
    for text in ("快速双击保存按钮", "按两下保存按钮", "连按两下保存按钮", "快速点两下保存按钮"):
        assert request(text) == {**click_save, "count": 2}, text
    assert request("连按保存按钮") is None
    assert request("连续点击保存按钮") is None
    assert request("连点保存按钮") is None
    assert voice_desktop_actions.looks_like_desktop_command("点导出") is False
    assert voice_desktop_actions.looks_like_desktop_command("点外卖") is False
    assert request("从保存按钮拖到取消按钮") == {
        "kind": "drag_label",
        "from": "保存按钮",
        "to": "取消按钮",
    }
    strip_suffix = voice_desktop_actions._strip_drag_destination_suffix
    assert strip_suffix("取消按钮那里") == "取消按钮"
    assert strip_suffix("取消按钮那边") == "取消按钮"
    assert strip_suffix("取消按钮左边") == "取消按钮"

    anchor_drag = voice_desktop_actions._mouse_anchor_relative_drag
    assert anchor_drag("从屏幕右上角向下拖200像素") == (
        "右上",
        0,
        200,
        "下",
        True,
        "left",
    )
    assert anchor_drag("把鼠标从中间往右拖300像素") == ("中间", 300, 0, "右", True, "left")
    assert anchor_drag("从屏幕中间向上拖100像素") == ("中间", 0, -100, "上", True, "left")
    assert anchor_drag("按住右键从屏幕左下角往右上拖50像素") == (
        "左下",
        50,
        -50,
        "右上",
        True,
        "right",
    )
    assert anchor_drag("从屏幕左上角向右下拖100像素") == ("左上", 100, 100, "右下", True, "left")
    assert anchor_drag("从屏幕右上角向下拖一点") == ("右上", 0, 80, "下", False, "left")
    assert anchor_drag("从屏幕右上角向下拖到右下角") is None
    assert anchor_drag("从屏幕右上角向下拖") is None
    assert anchor_drag("从屏幕右上角向右拖300像素") == ("右上", 300, 0, "右", True, "left")
    relative_drag = voice_desktop_actions._mouse_relative_drag
    assert relative_drag("鼠标向右拖2厘米") is None
    assert relative_drag("鼠标向右拖两下") is None


def test_batch142_spoken_variants_wheel_window_keyboard_clipboard_media_app_anchor() -> None:
    """滚轮半格、窗口左右屏/整体缩放、键盘删除回退全选开发者工具、剪贴板元话语与媒体返回应用。"""
    wheel = voice_desktop_actions._mouse_wheel_goal
    assert wheel("滚轮往下滚半格") == (0, -1, "下", 1)
    assert wheel("把页面往下滚到底") is None
    assert wheel("往下翻一页") is None

    window = voice_desktop_actions._window_move_goal
    for text in ("把窗口移到左屏", "把窗口移到左侧屏"):
        assert window(text) == (
            {"action": "move_window", "monitor": "left"},
            "好了，把窗口移到左边的屏幕了。",
        ), text
    for text in ("把窗口移到右屏", "把窗口移到右侧显示器"):
        assert window(text) == (
            {"action": "move_window", "monitor": "right"},
            "好了，把窗口移到右边的屏幕了。",
        ), text
    assert window("把窗口移到左边屏幕中间") == (
        {"action": "move_window", "monitor": "left"},
        "好了，把窗口移到左边的屏幕了。",
    )
    assert window("把窗口放大一点") == (
        {"action": "move_window", "dw": 80, "dh": 80},
        "好了，把窗口放大了。",
    )
    assert window("把窗口缩小一点") == (
        {"action": "move_window", "dw": -80, "dh": -80},
        "好了，把窗口缩小了。",
    )

    keyboard = voice_desktop_actions._keyboard_shortcut_goal
    for text in ("按删除",):
        assert keyboard(text) == (
            {"action": "keyboard_press", "key": "Delete"},
            "好了，按了删除键。",
        ), text
    for text in ("回退一格", "回退"):
        assert keyboard(text) == (
            {"action": "keyboard_press", "key": "Backspace"},
            "好了，按了退格键。",
        ), text
    assert keyboard("返回") == (
        {"action": "keyboard_hotkey", "keys": ["Alt", "Left"]},
        "好了，后退了。",
    )
    assert keyboard("全部选中") == (
        {"action": "keyboard_hotkey", "keys": ["Ctrl", "A"]},
        "好了，全选了。",
    )
    assert keyboard("打开devtools") == (
        {"action": "keyboard_press", "key": "F12"},
        "好了，打开开发者工具了。",
    )
    for text in ("全屏显示", "窗口全屏", "窗口退出全屏"):
        assert keyboard(text) == (
            {"action": "keyboard_press", "key": "F11"},
            "好了，切换全屏了。",
        ), text
    assert keyboard("新建标签") == (
        {"action": "keyboard_hotkey", "keys": ["Ctrl", "T"]},
        "好了，新建标签页了。",
    )
    assert keyboard("放大一点") == (
        {"action": "keyboard_hotkey", "keys": ["Ctrl", "="]},
        "好了，放大了。",
    )
    assert keyboard("缩小一点") == (
        {"action": "keyboard_hotkey", "keys": ["Ctrl", "-"]},
        "好了，缩小了。",
    )
    for text in ("页面滚到底", "滚轮滚到底"):
        assert keyboard(text) == (
            {"action": "keyboard_press", "key": "End"},
            "好了，回到底部了。",
        ), text
    for text in ("窗口分屏到左边", "把窗口放到左边半屏", "窗口最大化到左半屏"):
        assert keyboard(text) == (
            {"action": "keyboard_hotkey", "keys": ["Win", "Left"]},
            "好了，把窗口放到左半屏了。",
        ), text
    assert keyboard("窗口分屏到右边") == (
        {"action": "keyboard_hotkey", "keys": ["Win", "Right"]},
        "好了，把窗口放到右半屏了。",
    )

    clipboard = voice_desktop_actions._clipboard_goal
    for text in (
        "把你好加到剪贴板",
        "把你好粘贴到剪贴板",
        "复制这段文字：你好到剪贴板",
        "复制这段内容你好到剪贴板",
        "把这段文字你好复制到剪贴板",
    ):
        assert clipboard(text) == (
            {"action": "clipboard_set", "content": "你好"},
            "好了，复制到剪贴板了。",
        ), text
    assert clipboard("复制这段文字到剪贴板") is None
    assert clipboard("剪贴板是什么") is None

    media = voice_desktop_actions._media_key_goal
    for text, key in (
        ("声音开大点", "VolumeUp"),
        ("音量提高一点", "VolumeUp"),
        ("声音关小点", "VolumeDown"),
        ("接着播放", "MediaPlayPause"),
        ("开始播放音乐", "MediaPlayPause"),
        ("关闭音乐", "MediaPlayPause"),
        ("切换到下一曲", "MediaNextTrack"),
        ("切歌", "MediaNextTrack"),
        ("换一首", "MediaNextTrack"),
    ):
        parsed = media(text)
        assert parsed is not None and parsed[0] == {
            "action": "keyboard_press",
            "key": key,
        }, text
    for text in ("暂停一下", "播放音乐", "停止播放", "音量调到最大", "别静音", "不要调小音量"):
        assert media(text) is None, text

    app = voice_desktop_actions._app_focus_goal
    for text, window_name in (
        ("返回资源管理器", "资源管理器"),
        ("返回记事本", "记事本"),
        ("回到记事本", "记事本"),
        ("回到微信", "微信"),
    ):
        assert app(text) == (
            {"action": "activate_window", "window": window_name},
            f"好了，切回{window_name}了。",
        ), text
    assert app("打开记事本一下") == (
        {"action": "launch_app", "name": "记事本"},
        "好了，打开记事本了。",
    )
    assert app("打开画图一下") == (
        {"action": "launch_app", "name": "画图"},
        "好了，打开画图了。",
    )
    assert app("把当前窗口切到前台") is None
    assert app("返回上一页") is None
    assert app("打开微信") is None
    assert app("打开Chrome") is None

    anchor = voice_desktop_actions._mouse_position_anchor
    assert anchor("鼠标去到屏幕中间") == "中间"
    assert anchor("鼠标定位到屏幕中间") == "中间"
    assert anchor("把鼠标放到屏幕那里") is None


def test_batch142_run_desktop_goal_anchor_relative_drag_executes(monkeypatch) -> None:
    """从锚点起手相对拖拽走 run_desktop_goal:先读布局换算绝对坐标,再复用既有 mouse_drag。"""
    from app.services import mcp_server

    primary = {
        "index": 0,
        "primary": True,
        "x": 0,
        "y": 0,
        "width": 2560,
        "height": 1440,
        "workX": 0,
        "workY": 0,
        "workWidth": 2560,
        "workHeight": 1400,
    }
    actions: list[dict] = []
    observe_arguments: list[dict] = []

    async def fake_desktop_act(arguments: dict) -> dict:
        actions.append(dict(arguments))
        return {"ok": True}

    async def fake_observe(arguments: dict) -> dict:
        observe_arguments.append(dict(arguments))
        return {"ok": True, "result": {"data": {"display": primary, "displays": [primary]}}}

    async def boom(*_args, **_kwargs) -> dict:
        raise AssertionError("锚点相对拖拽应直接读布局并复用 mouse_drag,不应截屏或交给快判模型")

    monkeypatch.setattr(mcp_server, "_tool_desktop_act", fake_desktop_act)
    monkeypatch.setattr(mcp_server, "_tool_desktop_observe", fake_observe)
    monkeypatch.setattr(mcp_server, "_tool_desktop_run_goal", boom)

    reply = asyncio.run(
        voice_desktop_actions.run_desktop_goal("把鼠标从中间往右拖300像素", user_id=_USER)
    )
    assert reply == "好了，把鼠标从屏幕中间往右拖了300像素。"
    assert actions == [
        {
            "action": "mouse_drag",
            "x": 1280,
            "y": 700,
            "toX": 1580,
            "toY": 700,
            "button": "left",
        }
    ]
    assert observe_arguments[-1].get("includeWindow") is False

    actions.clear()
    reply = asyncio.run(
        voice_desktop_actions.run_desktop_goal(
            "按住右键从屏幕左下角往右上拖50像素", user_id=_USER
        )
    )
    assert reply == "好了，按住右键把鼠标从屏幕左下角往右上拖了50像素。"
    assert actions == [
        {
            "action": "mouse_drag",
            "x": 77,
            "y": 1358,
            "toX": 127,
            "toY": 1308,
            "button": "right",
        }
    ]

    actions.clear()
    reply = asyncio.run(
        voice_desktop_actions.run_desktop_goal("从屏幕右上角向下拖一点", user_id=_USER)
    )
    assert reply == "好了，把鼠标从屏幕右上角往下拖了一点。"
    assert actions == [
        {
            "action": "mouse_drag",
            "x": 2483,
            "y": 42,
            "toX": 2483,
            "toY": 122,
            "button": "left",
        }
    ]


def test_batch143_control_right_button_prefix_and_toward_drag() -> None:
    """控件口令补“用右键/用鼠标左键”前缀与“往目标拖”句式,并禁止把“按住”误当点击。"""
    assert voice_desktop_actions._control_action_request("用右键点击保存按钮") == {
        "kind": "click_label",
        "target": "保存按钮",
        "button": "right",
        "count": 1,
    }
    assert voice_desktop_actions._control_action_request("用鼠标左键双击保存按钮") == {
        "kind": "click_label",
        "target": "保存按钮",
        "button": "left",
        "count": 2,
    }
    for phrase in (
        "按住保存按钮往取消按钮拖",
        "把保存按钮往取消按钮拖",
        "保存按钮往取消按钮拖",
    ):
        assert voice_desktop_actions._control_action_request(phrase) == {
            "kind": "drag_label",
            "from": "保存按钮",
            "to": "取消按钮",
        }
    assert voice_desktop_actions._control_action_request("按住保存按钮") is None
    assert voice_desktop_actions._control_action_request("按着保存按钮") is None
    assert voice_desktop_actions._control_action_request("连按保存按钮") is None
    assert voice_desktop_actions._control_action_request("连续点击保存按钮") is None
    assert voice_desktop_actions._control_action_request("把鼠标往右拖") is None
    assert voice_desktop_actions._mouse_relative_drag("鼠标向右拖一下") == (
        80,
        0,
        "右",
        False,
        "left",
    )


def test_batch143_spoken_variants_window_keyboard_clipboard_media_annotation_anchor() -> None:
    """窗口柔化词、浏览器快捷键、剪贴板冒号句式、安静口语、标注清除和鼠标去/到锚点。"""
    assert voice_desktop_actions._window_move_goal("窗口靠左一点") == (
        {"action": "move_window", "anchor": "left"},
        "好了，把窗口靠左了。",
    )
    assert voice_desktop_actions._window_move_goal("窗口靠右一点") == (
        {"action": "move_window", "anchor": "right"},
        "好了，把窗口靠右了。",
    )
    assert voice_desktop_actions._keyboard_shortcut_goal("把窗口移到左边半屏") == (
        {"action": "keyboard_hotkey", "keys": ["Win", "Left"]},
        "好了，把窗口放到左半屏了。",
    )
    assert voice_desktop_actions._keyboard_shortcut_goal("窗口移到右边半屏") == (
        {"action": "keyboard_hotkey", "keys": ["Win", "Right"]},
        "好了，把窗口放到右半屏了。",
    )
    for phrase in ("刷新当前页面", "重新加载页面", "刷新这个页面"):
        assert voice_desktop_actions._keyboard_shortcut_goal(phrase) == (
            {"action": "keyboard_press", "key": "F5"},
            "好了，刷新了。",
        )
    assert voice_desktop_actions._keyboard_shortcut_goal("保存网页") == (
        {"action": "keyboard_hotkey", "keys": ["Ctrl", "S"]},
        "好了，保存了。",
    )
    assert voice_desktop_actions._keyboard_shortcut_goal("打印页面") == (
        {"action": "keyboard_hotkey", "keys": ["Ctrl", "P"]},
        "好了，打印了。",
    )
    for phrase in ("显示书签栏", "隐藏书签栏"):
        assert voice_desktop_actions._keyboard_shortcut_goal(phrase) == (
            {"action": "keyboard_hotkey", "keys": ["Ctrl", "Shift", "B"]},
            "好了，切换书签栏了。",
        )
    assert voice_desktop_actions._keyboard_shortcut_goal("全选页面") == (
        {"action": "keyboard_hotkey", "keys": ["Ctrl", "A"]},
        "好了，全选了。",
    )
    assert voice_desktop_actions._keyboard_shortcut_goal("按Esc键") == (
        {"action": "keyboard_press", "key": "Esc"},
        "好了，按了Esc键。",
    )
    assert voice_desktop_actions._clipboard_goal("复制这句话到剪贴板：今天天气不错") == (
        {"action": "clipboard_set", "content": "今天天气不错"},
        "好了，复制到剪贴板了。",
    )
    assert voice_desktop_actions._clipboard_goal("复制一句话到剪贴板：你好") == (
        {"action": "clipboard_set", "content": "你好"},
        "好了，复制到剪贴板了。",
    )
    assert voice_desktop_actions._clipboard_goal("复制这句话到剪贴板") is None
    assert voice_desktop_actions._clipboard_goal("把一句话复制到剪贴板") is None
    assert voice_desktop_actions._media_key_goal("安静一点") == (
        {"action": "keyboard_press", "key": "VolumeDown"},
        "好了，音量减了一格。",
    )
    for phrase in ("标注全清除", "把标注全部清掉"):
        assert voice_desktop_actions._annotation_clear_goal(phrase) == (
            {"action": "overlay_clear"},
            "好了，清除屏幕标注了。",
        )
    assert voice_desktop_actions._annotation_clear_goal("隐藏标注") is None
    for phrase in ("鼠标去屏幕中间", "鼠标到屏幕中间", "鼠标移向屏幕中间"):
        assert voice_desktop_actions._mouse_position_anchor(phrase) == "中间"
    assert voice_desktop_actions._mouse_position_anchor("鼠标在屏幕中间") is None
    for phrase in (
        "用右键点击保存按钮",
        "按住保存按钮往取消按钮拖",
        "把保存按钮往取消按钮拖",
        "刷新当前页面",
        "保存网页",
        "显示书签栏",
        "按Esc键",
        "复制这句话到剪贴板：今天天气不错",
        "安静一点",
        "标注全清除",
        "鼠标去屏幕中间",
        "窗口靠左一点",
        "把窗口移到左边半屏",
    ):
        assert voice_desktop_actions.looks_like_desktop_command(phrase) is True


def test_batch143_run_desktop_goal_mouse_go_to_anchor_executes(monkeypatch) -> None:
    """“鼠标去屏幕中间”走 run_desktop_goal:先读布局再复用 mouse_move 绝对坐标。"""
    from app.services import agent_security_prefs, mcp_server

    primary = {
        "index": 0,
        "primary": True,
        "x": 0,
        "y": 0,
        "width": 2560,
        "height": 1440,
        "workX": 0,
        "workY": 0,
        "workWidth": 2560,
        "workHeight": 1344,
    }
    calls: list[tuple] = []

    async def fake_observe(arguments: dict) -> dict:
        calls.append(
            ("observe", dict(arguments), agent_security_prefs.current_security_principal())
        )
        return _layout_shot(primary, [primary])

    async def fake_desktop_act(arguments: dict) -> dict:
        calls.append(("act", dict(arguments)))
        return {"ok": True}

    async def boom_planner(_arguments: dict) -> dict:
        raise AssertionError("鼠标去锚点不应交给快判模型猜坐标")

    monkeypatch.setattr(mcp_server, "_tool_desktop_observe", fake_observe)
    monkeypatch.setattr(mcp_server, "_tool_desktop_act", fake_desktop_act)
    monkeypatch.setattr(mcp_server, "_tool_desktop_run_goal", boom_planner)
    reply = asyncio.run(
        voice_desktop_actions.run_desktop_goal("鼠标去屏幕中间", user_id=_USER)
    )
    assert reply == "好了，把鼠标移到屏幕中间了。"
    assert calls[0] == ("observe", {"includeWindow": False, "timeout": 8000}, _USER)
    assert calls[1] == (
        "act",
        {"action": "mouse_move", "x": 1280, "y": 672, "absolute": True},
    )


def test_batch144_control_drag_button_wheel_window_keyboard_spoken() -> None:
    """控件右键/拖一下/给前缀、整屏滚动、滚到底与顶、窗口还原缩放居中及浏览器快捷键。"""
    request = voice_desktop_actions._control_action_request
    assert request("右键按住保存按钮往取消按钮拖") == {
        "kind": "drag_label",
        "from": "保存按钮",
        "to": "取消按钮",
        "button": "right",
    }
    assert request("按住保存按钮拖一下到取消按钮") == {
        "kind": "drag_label",
        "from": "保存按钮",
        "to": "取消按钮",
    }
    assert request("给保存按钮点一下") == {
        "kind": "click_label",
        "target": "保存按钮",
        "button": "left",
        "count": 1,
    }
    assert request("把保存按钮往右拖") is None
    resolve = voice_desktop_actions._control_action_goal
    assert resolve("右键按住保存按钮往取消按钮拖", _CONTROL_OBSERVATION) == (
        {
            "action": "drag_label",
            "fromLabel": "蓝色的保存按钮",
            "toLabel": "取消",
            "button": "right",
        },
        "好了，把「蓝色的保存按钮」拖到「取消」上了。",
    )
    wheel = voice_desktop_actions._mouse_wheel_goal
    assert wheel("往下滚动一个屏幕") == (0, -6, "下", 6)
    assert wheel("往下滚两个屏幕") == (0, -12, "下", 12)
    assert wheel("滚轮往下滚半格") == (0, -1, "下", 1)
    keyboard = voice_desktop_actions._keyboard_shortcut_goal
    for phrase in (
        "滚轮往下滚到底",
        "页面往下滚到底",
        "把页面往下滚到底",
        "滚轮滚到最下面",
        "网页滚到最底下",
    ):
        assert keyboard(phrase) == (
            {"action": "keyboard_press", "key": "End"},
            "好了，回到底部了。",
        )
    for phrase in ("滚轮滚到最上面", "页面滚到最顶上"):
        assert keyboard(phrase) == (
            {"action": "keyboard_press", "key": "Home"},
            "好了，回到顶部了。",
        )
    assert keyboard("把窗口全屏") == (
        {"action": "keyboard_press", "key": "F11"},
        "好了，切换全屏了。",
    )
    assert keyboard("打开新窗口") == (
        {"action": "keyboard_hotkey", "keys": ["Ctrl", "N"]},
        "好了，新建窗口了。",
    )
    assert keyboard("新建一个标签页") == (
        {"action": "keyboard_hotkey", "keys": ["Ctrl", "T"]},
        "好了，新建标签页了。",
    )
    assert keyboard("把页面刷新一下") == (
        {"action": "keyboard_press", "key": "F5"},
        "好了，刷新了。",
    )
    assert keyboard("把页面放大一点") == (
        {"action": "keyboard_hotkey", "keys": ["Ctrl", "="]},
        "好了，放大了。",
    )
    assert keyboard("把页面缩小一点") == (
        {"action": "keyboard_hotkey", "keys": ["Ctrl", "-"]},
        "好了，缩小了。",
    )
    assert keyboard("恢复页面默认大小") == (
        {"action": "keyboard_hotkey", "keys": ["Ctrl", "0"]},
        "好了，恢复默认大小了。",
    )
    assert keyboard("回到上一页") == (
        {"action": "keyboard_hotkey", "keys": ["Alt", "Left"]},
        "好了，后退了。",
    )
    assert keyboard("打开系统设置界面") == (
        {"action": "keyboard_hotkey", "keys": ["Win", "I"]},
        "好了，打开系统设置了。",
    )
    window = voice_desktop_actions._window_move_goal
    assert window("窗口放到最小") == (
        {"action": "minimize_window"},
        "好了，把当前窗口最小化了。",
    )
    assert window("把窗口恢复到原来位置") == (
        {"action": "restore_window"},
        "好了，把窗口还原了。",
    )
    assert window("把窗口拉大一点") == (
        {"action": "move_window", "dw": 80, "dh": 80},
        "好了，把窗口放大了。",
    )
    assert window("把窗口变小一点") == (
        {"action": "move_window", "dw": -80, "dh": -80},
        "好了，把窗口缩小了。",
    )
    assert window("把窗口移到正中间") == (
        {"action": "move_window", "center": True},
        "好了，把窗口居中了。",
    )


def test_batch144_spoken_clipboard_media_app_annotation_and_typing() -> None:
    """读上次复制内容、占位拒绝、音量/播放/切歌、开启应用、画笔涂鸦清除与量词输入。"""
    clipboard = voice_desktop_actions._clipboard_goal
    for phrase in (
        "把剪贴板里的东西念一下",
        "念一下剪贴板里的内容",
        "剪贴板里写的啥",
        "看看复制了什么",
        "我刚才复制了什么",
        "把我刚才复制的内容念一下",
    ):
        assert clipboard(phrase) == ({"action": "clipboard_get"}, None)
    for phrase in (
        "复制这个到剪贴板",
        "把下面这段话复制到剪贴板",
        "复制下面这段文字到剪贴板",
    ):
        assert clipboard(phrase) is None
    assert clipboard("把下面这段话复制到剪贴板：你好") == (
        {"action": "clipboard_set", "content": "你好"},
        "好了，复制到剪贴板了。",
    )
    media = voice_desktop_actions._media_key_goal
    assert media("声音太大了") == (
        {"action": "keyboard_press", "key": "VolumeDown"},
        "好了，音量减了一格。",
    )
    assert media("音量太小了") == (
        {"action": "keyboard_press", "key": "VolumeUp"},
        "好了，音量加了一格。",
    )
    for phrase in ("恢复播放", "继续播"):
        assert media(phrase) == (
            {"action": "keyboard_press", "key": "MediaPlayPause"},
            "好了，按了播放暂停键。",
        )
    for phrase in ("播放下一首", "换首歌", "把歌切了"):
        assert media(phrase) == (
            {"action": "keyboard_press", "key": "MediaNextTrack"},
            "好了，切到下一首了。",
        )
    assert media("播放上一首") == (
        {"action": "keyboard_press", "key": "MediaPrevTrack"},
        "好了，切回上一首了。",
    )
    assert media("暂停") is None
    assert media("暂停一下") is None
    app = voice_desktop_actions._app_focus_goal
    for phrase in ("开启记事本", "打开个记事本", "开个记事本"):
        assert app(phrase) == (
            {"action": "launch_app", "name": "记事本"},
            "好了，打开记事本了。",
        )
    assert app("切换回微信") == (
        {"action": "activate_window", "window": "微信"},
        "好了，切到微信了。",
    )
    assert app("打开微信") is None
    annotation = voice_desktop_actions._annotation_clear_goal
    for phrase in (
        "清除标记",
        "擦掉涂鸦",
        "清除屏幕上的标记",
        "清除画笔",
        "清掉画笔痕迹",
        "把所有标注都清掉",
        "把屏幕上的标记清掉",
    ):
        assert annotation(phrase) == (
            {"action": "overlay_clear"},
            "好了，清除屏幕标注了。",
        )
    assert annotation("隐藏标注") is None
    typing = voice_desktop_actions._typing_goal
    for phrase in ("帮我打一句你好", "输入一句你好"):
        assert typing(phrase) == (
            {"action": "keyboard_type", "text": "你好"},
            "好了，输入好了。",
        )
    assert typing("输入一句") is None
    assert typing("输入一句话") is None


def test_batch144_run_desktop_goal_repeat_key_and_anchor_double_click(monkeypatch) -> None:
    """连续按两下F5 走既有复合 steps；双击屏幕中心两下走锚点点击 mouse_click(count=2)。"""
    from app.services import agent_security_prefs, mcp_server

    primary = {
        "index": 0,
        "primary": True,
        "x": 0,
        "y": 0,
        "width": 2560,
        "height": 1440,
        "workX": 0,
        "workY": 0,
        "workWidth": 2560,
        "workHeight": 1344,
    }
    calls: list[tuple] = []

    async def fake_observe(arguments: dict) -> dict:
        calls.append(
            ("observe", dict(arguments), agent_security_prefs.current_security_principal())
        )
        return _layout_shot(primary, [primary])

    async def fake_desktop_act(arguments: dict) -> dict:
        calls.append(("act", dict(arguments)))
        if "steps" in arguments:
            return {
                "ok": True,
                "steps": [
                    {
                        "index": index,
                        "action": step["action"],
                        "ok": True,
                        "result": {},
                    }
                    for index, step in enumerate(arguments["steps"], 1)
                ],
            }
        return {"ok": True}

    async def boom_planner(_arguments: dict) -> dict:
        raise AssertionError("重复按键与锚点双击均不应交给快判规划模型")

    monkeypatch.setattr(mcp_server, "_tool_desktop_observe", fake_observe)
    monkeypatch.setattr(mcp_server, "_tool_desktop_act", fake_desktop_act)
    monkeypatch.setattr(mcp_server, "_tool_desktop_run_goal", boom_planner)
    reply = asyncio.run(
        voice_desktop_actions.run_desktop_goal("连续按两下F5", user_id=_USER)
    )
    assert reply.startswith("好了")
    assert calls[-1] == (
        "act",
        {
            "steps": [
                {"action": "keyboard_press", "key": "F5", "delayMs": 150},
                {"action": "keyboard_press", "key": "F5"},
            ]
        },
    )
    calls.clear()
    reply = asyncio.run(
        voice_desktop_actions.run_desktop_goal("双击屏幕中心两下", user_id=_USER)
    )
    assert reply == "好了，把鼠标移到屏幕中间并双击了。"
    assert calls[0] == ("observe", {"includeWindow": False, "timeout": 8000}, _USER)
    assert calls[1] == (
        "act",
        {
            "action": "mouse_click",
            "x": 1280,
            "y": 672,
            "button": "left",
            "count": 2,
        },
    )


def test_batch145_control_window_and_browser_spoken_phrases() -> None:
    """控件点右键/拖过去/按住拖、窗口口语缩放铺满与浏览器无痕查找保存缩放快捷键。"""
    request = voice_desktop_actions._control_action_request
    for phrase in ("在保存按钮上点右键", "对着保存按钮点右键", "给保存按钮点右键"):
        assert request(phrase) == {
            "kind": "click_label",
            "target": "保存按钮",
            "button": "right",
            "count": 1,
        }
    assert request("把保存按钮拖过去取消按钮") == {
        "kind": "drag_label",
        "from": "保存按钮",
        "to": "取消按钮",
    }
    assert request("把保存按钮按住往取消按钮拖") == {
        "kind": "drag_label",
        "from": "保存按钮",
        "to": "取消按钮",
    }
    assert request("把保存按钮往左拖一点") is None
    window = voice_desktop_actions._window_move_goal
    assert window("把窗口弄小一点") == (
        {"action": "move_window", "dw": -80, "dh": -80},
        "好了，把窗口缩小了。",
    )
    assert window("窗口再大一点") == (
        {"action": "move_window", "dw": 80, "dh": 80},
        "好了，把窗口放大了。",
    )
    for phrase in ("窗口铺满整个屏幕", "把窗口铺满"):
        assert window(phrase) == (
            {"action": "maximize_window"},
            "好了，把当前窗口最大化了。",
        )
    assert window("把窗口缩成最小") == (
        {"action": "minimize_window"},
        "好了，把当前窗口最小化了。",
    )
    assert window("把窗口高度调小点") == (
        {"action": "move_window", "dh": -80},
        "好了，把窗口高度减小了80像素。",
    )
    assert window("窗口宽一点") == (
        {"action": "move_window", "dw": 80},
        "好了，把窗口宽度增加了80像素。",
    )
    assert window("窗口高一点") == (
        {"action": "move_window", "dh": 80},
        "好了，把窗口高度增加了80像素。",
    )
    assert window("窗口窄一点") == (
        {"action": "move_window", "dw": -80},
        "好了，把窗口宽度减小了80像素。",
    )
    assert window("窗口低一点") == (
        {"action": "move_window", "dh": -80},
        "好了，把窗口高度减小了80像素。",
    )
    assert window("窗口别置顶了") == (
        {"action": "topmost_window", "enabled": False},
        "好了，取消置顶了。",
    )
    keyboard = voice_desktop_actions._keyboard_shortcut_goal
    for phrase in ("打开无痕窗口", "打开隐身窗口"):
        assert keyboard(phrase) == (
            {"action": "keyboard_hotkey", "keys": ["Ctrl", "Shift", "N"]},
            "好了，打开无痕窗口了。",
        )
    assert keyboard("保存当前网页") == (
        {"action": "keyboard_hotkey", "keys": ["Ctrl", "S"]},
        "好了，保存了。",
    )
    assert keyboard("打印当前网页") == (
        {"action": "keyboard_hotkey", "keys": ["Ctrl", "P"]},
        "好了，打印了。",
    )
    for phrase in ("查找页面内容", "在页面里找内容"):
        assert keyboard(phrase) == (
            {"action": "keyboard_hotkey", "keys": ["Ctrl", "F"]},
            "好了，打开查找了。",
        )
    for phrase in ("回到首页", "打开主页"):
        assert keyboard(phrase) == (
            {"action": "keyboard_hotkey", "keys": ["Alt", "Home"]},
            "好了，回到首页了。",
        )
    assert keyboard("放大网页") == (
        {"action": "keyboard_hotkey", "keys": ["Ctrl", "="]},
        "好了，放大了。",
    )
    assert keyboard("把当前页面放大") == (
        {"action": "keyboard_hotkey", "keys": ["Ctrl", "="]},
        "好了，放大了。",
    )
    assert keyboard("缩小网页") == (
        {"action": "keyboard_hotkey", "keys": ["Ctrl", "-"]},
        "好了，缩小了。",
    )
    assert keyboard("把当前页面缩小") == (
        {"action": "keyboard_hotkey", "keys": ["Ctrl", "-"]},
        "好了，缩小了。",
    )
    assert keyboard("恢复网页默认大小") == (
        {"action": "keyboard_hotkey", "keys": ["Ctrl", "0"]},
        "好了，恢复默认大小了。",
    )
    assert keyboard("把网页恢复默认大小") == (
        {"action": "keyboard_hotkey", "keys": ["Ctrl", "0"]},
        "好了，恢复默认大小了。",
    )
    assert keyboard("全屏当前窗口") == (
        {"action": "keyboard_press", "key": "F11"},
        "好了，切换全屏了。",
    )


def test_batch145_clipboard_media_app_annotation_typing_and_wheel() -> None:
    """刚复制的念一遍、解除静音切歌、唤出应用、画笔标注清除、量词输入与整屏滚轮。"""
    clipboard = voice_desktop_actions._clipboard_goal
    for phrase in ("把刚复制的念一遍", "念一遍刚刚复制的内容"):
        assert clipboard(phrase) == ({"action": "clipboard_get"}, None)
    media = voice_desktop_actions._media_key_goal
    assert media("解除静音") == (
        {"action": "keyboard_press", "key": "VolumeMute"},
        "好了，解除静音了。",
    )
    assert media("切下一首歌") == (
        {"action": "keyboard_press", "key": "MediaNextTrack"},
        "好了，切到下一首了。",
    )
    assert media("切上一首歌") == (
        {"action": "keyboard_press", "key": "MediaPrevTrack"},
        "好了，切回上一首了。",
    )
    assert media("重新播放") == (
        {"action": "keyboard_press", "key": "MediaPlayPause"},
        "好了，按了播放暂停键。",
    )
    assert media("音量调到最大") is None
    app = voice_desktop_actions._app_focus_goal
    assert app("唤出记事本") == (
        {"action": "launch_app", "name": "记事本"},
        "好了，打开记事本了。",
    )
    assert app("唤醒计算器") == (
        {"action": "launch_app", "name": "计算器"},
        "好了，打开计算器了。",
    )
    assert app("把微信切到前面") == (
        {"action": "activate_window", "window": "微信"},
        "好了，切到微信了。",
    )
    annotation = voice_desktop_actions._annotation_clear_goal
    for phrase in (
        "把画的东西擦掉",
        "去掉画笔痕迹",
        "把标注都擦掉",
        "将所有标注清除掉",
        "擦除标记",
        "清除掉屏幕上的画笔痕迹",
        "把涂鸦清掉",
    ):
        assert annotation(phrase) == (
            {"action": "overlay_clear"},
            "好了，清除屏幕标注了。",
        )
    typing = voice_desktop_actions._typing_goal
    for phrase in ("打一行字：你好", "写一句话你好", "输入文字你好"):
        assert typing(phrase) == (
            {"action": "keyboard_type", "text": "你好"},
            "好了，输入好了。",
        )
    assert typing("写一句话") is None
    wheel = voice_desktop_actions._mouse_wheel_goal
    assert wheel("往下滚动半屏") == (0, -3, "下", 3)
    assert wheel("往下滚动两屏") == (0, -12, "下", 12)
    assert wheel("滚一整屏") == (0, -6, "下", 6)
    assert wheel("滚半屏") == (0, -3, "下", 3)
    assert wheel("滚两个屏幕") == (0, -12, "下", 12)
    assert wheel("向下翻半屏") == (0, -3, "下", 3)
    assert wheel("往下翻一页") is None
    assert wheel("页面滚半页") is None
    assert wheel("把页面往下滚到底") is None
    keyboard = voice_desktop_actions._keyboard_shortcut_goal
    for phrase in ("滚回顶部", "滚到页面上方", "拉到最上面", "滚动到顶端", "页面滚到最上头"):
        assert keyboard(phrase) == (
            {"action": "keyboard_press", "key": "Home"},
            "好了，回到顶部了。",
        )
    for phrase in ("回到页面底部", "滚到底部去", "网页拉到最底下"):
        assert keyboard(phrase) == (
            {"action": "keyboard_press", "key": "End"},
            "好了，回到底部了。",
        )


def test_batch145_run_desktop_goal_window_spoken_resize_and_fullscreen(monkeypatch) -> None:
    """口语窗口缩放/铺满/置顶取消与全屏当前窗口走 run_desktop_goal 直接下发既有动作。"""
    from app.services import mcp_server

    actions: list[dict] = []

    async def fake_desktop_act(arguments: dict) -> dict:
        actions.append(dict(arguments))
        return {"ok": True}

    async def boom(*_args, **_kwargs) -> dict:
        raise AssertionError("纯当前窗口口语口令不应截屏或交给快判模型")

    monkeypatch.setattr(mcp_server, "_tool_desktop_act", fake_desktop_act)
    monkeypatch.setattr(mcp_server, "_tool_desktop_observe", boom)
    monkeypatch.setattr(mcp_server, "_tool_desktop_run_goal", boom)

    reply = asyncio.run(voice_desktop_actions.run_desktop_goal("把窗口弄小一点", user_id=_USER))
    assert reply == "好了，把窗口缩小了。"
    assert actions[-1] == {"action": "move_window", "dw": -80, "dh": -80}

    reply = asyncio.run(
        voice_desktop_actions.run_desktop_goal("把窗口铺满整个屏幕", user_id=_USER)
    )
    assert reply == "好了，把当前窗口最大化了。"
    assert actions[-1] == {"action": "maximize_window"}

    reply = asyncio.run(voice_desktop_actions.run_desktop_goal("窗口别置顶了", user_id=_USER))
    assert reply == "好了，取消置顶了。"
    assert actions[-1] == {"action": "topmost_window", "enabled": False}

    reply = asyncio.run(voice_desktop_actions.run_desktop_goal("全屏当前窗口", user_id=_USER))
    assert reply == "好了，切换全屏了。"
    assert actions[-1] == {"action": "keyboard_press", "key": "F11"}


def test_batch146_control_window_and_keyboard_spoken_closure() -> None:
    """控件介词右键/按住长按拖/移到挪拖，窗口最小化到任务栏与朝角落移，浏览器快捷键收口。"""
    request = voice_desktop_actions._control_action_request
    assert request("用鼠标右键在保存按钮上点一下") == {
        "kind": "click_label",
        "target": "保存按钮",
        "button": "right",
        "count": 1,
    }
    for phrase in ("对保存按钮点一下",):
        assert request(phrase) == {
            "kind": "click_label",
            "target": "保存按钮",
            "button": "left",
            "count": 1,
        }
    for phrase in ("对保存按钮点右键", "朝保存按钮点右键", "在保存按钮上按右键"):
        assert request(phrase) == {
            "kind": "click_label",
            "target": "保存按钮",
            "button": "right",
            "count": 1,
        }
    assert request("对着保存按钮双击") == {
        "kind": "click_label",
        "target": "保存按钮",
        "button": "left",
        "count": 2,
    }
    for phrase in (
        "在保存按钮上按住拖到取消按钮",
        "把保存按钮长按拖到取消按钮",
        "保存按钮往左拖到取消按钮",
        "把保存按钮往取消按钮挪",
        "将保存按钮移到取消按钮",
        "把保存按钮移到取消按钮",
    ):
        assert request(phrase) == {
            "kind": "drag_label",
            "from": "保存按钮",
            "to": "取消按钮",
        }
    assert request("把保存按钮移到屏幕中间") is None
    assert request("把保存按钮往右拖一点") is None
    window = voice_desktop_actions._window_move_goal
    for phrase in ("把窗口最小化到任务栏", "把窗口缩小到最小"):
        assert window(phrase) == (
            {"action": "minimize_window"},
            "好了，把当前窗口最小化了。",
        )
    assert window("把窗口往左上角移") == (
        {"action": "move_window", "anchor": "top-left"},
        "好了，把窗口贴到屏幕左上角了。",
    )
    assert window("窗口往右挪一点") == (
        {"action": "move_window", "dx": 80, "dy": 0},
        "好了，把窗口往右挪了一点。",
    )
    keyboard = voice_desktop_actions._keyboard_shortcut_goal
    assert keyboard("切换标签页") == (
        {"action": "keyboard_hotkey", "keys": ["Ctrl", "Tab"]},
        "好了，切到下一个标签页了。",
    )
    assert keyboard("切换上一个标签页") == (
        {"action": "keyboard_hotkey", "keys": ["Ctrl", "Shift", "Tab"]},
        "好了，切到上一个标签页了。",
    )
    assert keyboard("强制刷新页面") == (
        {"action": "keyboard_hotkey", "keys": ["Ctrl", "Shift", "R"]},
        "好了，强制刷新了。",
    )
    assert keyboard("退出键") == (
        {"action": "keyboard_press", "key": "Esc"},
        "好了，按了Esc键。",
    )
    assert keyboard("还原页面默认大小") == (
        {"action": "keyboard_hotkey", "keys": ["Ctrl", "0"]},
        "好了，恢复默认大小了。",
    )
    assert keyboard("把网页放大一点") == (
        {"action": "keyboard_hotkey", "keys": ["Ctrl", "="]},
        "好了，放大了。",
    )
    for phrase in ("把窗口变成全屏", "窗口全屏显示"):
        assert keyboard(phrase) == (
            {"action": "keyboard_press", "key": "F11"},
            "好了，切换全屏了。",
        )
    assert keyboard("窗口放左半屏") == (
        {"action": "keyboard_hotkey", "keys": ["Win", "Left"]},
        "好了，把窗口放到左半屏了。",
    )
    assert keyboard("窗口放右半屏") == (
        {"action": "keyboard_hotkey", "keys": ["Win", "Right"]},
        "好了，把窗口放到右半屏了。",
    )


def test_batch146_clipboard_media_app_annotation_typing_and_compound() -> None:
    """剪贴板念给听、音量高低、主宾倒装开应用、标注退出清理、量词输入与无连接词复合。"""
    clipboard = voice_desktop_actions._clipboard_goal
    for phrase in ("刚才复制的念给我听", "把剪贴板里的话念给我听"):
        assert clipboard(phrase) == ({"action": "clipboard_get"}, None)
    assert clipboard("复制这个到剪贴板") is None
    media = voice_desktop_actions._media_key_goal
    assert media("音量高一点") == (
        {"action": "keyboard_press", "key": "VolumeUp"},
        "好了，音量加了一格。",
    )
    assert media("音量低一点") == (
        {"action": "keyboard_press", "key": "VolumeDown"},
        "好了，音量减了一格。",
    )
    assert media("音量调到最大") is None
    app = voice_desktop_actions._app_focus_goal
    for phrase in ("把记事本打开", "帮我把记事本打开"):
        assert app(phrase) == (
            {"action": "launch_app", "name": "记事本"},
            "好了，打开记事本了。",
        )
    assert app("把浏览器打开") == (
        {"action": "launch_app", "name": "浏览器"},
        "好了，打开浏览器了。",
    )
    assert app("把微信打开") is None
    assert app("把微信窗口提到前面") == (
        {"action": "activate_window", "window": "微信"},
        "好了，切到微信了。",
    )
    annotation = voice_desktop_actions._annotation_clear_goal
    for phrase in (
        "退出标注",
        "退出画笔",
        "去掉所有画笔痕迹",
        "清空所有涂鸦",
        "擦掉所有标记",
        "把屏幕上画的全擦掉",
        "清除屏幕上的笔迹",
        "把画的都擦了",
        "把标注都关了",
    ):
        assert annotation(phrase) == (
            {"action": "overlay_clear"},
            "好了，清除屏幕标注了。",
        )
    assert annotation("把标注隐藏") is None
    typing = voice_desktop_actions._typing_goal
    for phrase in (
        "打字你好",
        "写个你好",
        "输入一个你好",
        "输入个你好",
        "把你好输入进去",
        "写入你好",
    ):
        assert typing(phrase) == (
            {"action": "keyboard_type", "text": "你好"},
            "好了，输入好了。",
        )
    for phrase in ("打字", "写个", "写入"):
        assert typing(phrase) is None
    assert typing("在输入框里输入你好") is None
    assert typing("输入到记事本") is None
    assert typing("输入个人隐私") == (
        {"action": "keyboard_type", "text": "个人隐私"},
        "好了，输入好了。",
    )
    compound = voice_desktop_actions._compound_desktop_steps
    assert compound("输入你好按回车") == [
        {"action": "keyboard_type", "text": "你好", "delayMs": 150},
        {"action": "keyboard_press", "key": "Enter"},
    ]
    assert compound("输入你好回车") == [
        {"action": "keyboard_type", "text": "你好", "delayMs": 150},
        {"action": "keyboard_press", "key": "Enter"},
    ]
    assert compound("打开记事本并输入你好按回车") == [
        {"action": "launch_app", "name": "记事本", "delayMs": 200},
        {
            "action": "keyboard_type",
            "text": "你好",
            "expectWindow": "记事本",
            "waitWindowMs": 3000,
            "delayMs": 150,
        },
        {"action": "keyboard_press", "key": "Enter"},
    ]
    assert compound("全选复制粘贴") == [
        {"action": "keyboard_hotkey", "keys": ["Ctrl", "A"], "delayMs": 150},
        {"action": "keyboard_hotkey", "keys": ["Ctrl", "C"], "delayMs": 150},
        {"action": "keyboard_hotkey", "keys": ["Ctrl", "V"]},
    ]
    assert compound("刷新保存") == [
        {"action": "keyboard_press", "key": "F5", "delayMs": 150},
        {"action": "keyboard_hotkey", "keys": ["Ctrl", "S"]},
    ]
    assert compound("保存并关闭") is None
    assert compound("打开记事本输入你好然后保存") is None
    for phrase in (
        "将保存按钮移到取消按钮",
        "把窗口变成全屏",
        "把记事本打开",
        "把标注都关了",
        "输入你好按回车",
    ):
        assert voice_desktop_actions.looks_like_desktop_command(phrase) is True


def test_batch146_run_desktop_goal_spoken_closure(monkeypatch) -> None:
    """窗口全屏/半屏走键盘，主宾倒装开应用，输入按回车与无连接词复合走 steps。"""
    from app.services import agent_security_prefs, mcp_server

    primary = {
        "index": 0,
        "primary": True,
        "x": 0,
        "y": 0,
        "width": 2560,
        "height": 1440,
        "workX": 0,
        "workY": 0,
        "workWidth": 2560,
        "workHeight": 1344,
    }
    calls: list[tuple] = []

    async def fake_observe(arguments: dict) -> dict:
        calls.append(
            ("observe", dict(arguments), agent_security_prefs.current_security_principal())
        )
        return _layout_shot(primary, [primary])

    async def fake_desktop_act(arguments: dict) -> dict:
        calls.append(("act", dict(arguments)))
        if "steps" in arguments:
            return {
                "ok": True,
                "steps": [
                    {
                        "index": index,
                        "action": step["action"],
                        "ok": True,
                        "result": {},
                    }
                    for index, step in enumerate(arguments["steps"], 1)
                ],
            }
        return {"ok": True}

    async def boom_planner(_arguments: dict) -> dict:
        raise AssertionError("确定性口语不应交给快判规划模型")

    monkeypatch.setattr(mcp_server, "_tool_desktop_observe", fake_observe)
    monkeypatch.setattr(mcp_server, "_tool_desktop_act", fake_desktop_act)
    monkeypatch.setattr(mcp_server, "_tool_desktop_run_goal", boom_planner)

    reply = asyncio.run(voice_desktop_actions.run_desktop_goal("把窗口变成全屏", user_id=_USER))
    assert reply == "好了，切换全屏了。"
    assert calls[-1] == ("act", {"action": "keyboard_press", "key": "F11"})

    reply = asyncio.run(voice_desktop_actions.run_desktop_goal("窗口放左半屏", user_id=_USER))
    assert reply == "好了，把窗口放到左半屏了。"
    assert calls[-1] == ("act", {"action": "keyboard_hotkey", "keys": ["Win", "Left"]})

    reply = asyncio.run(voice_desktop_actions.run_desktop_goal("把记事本打开", user_id=_USER))
    assert reply == "好了，打开记事本了。"
    assert calls[-1] == ("act", {"action": "launch_app", "name": "记事本"})

    reply = asyncio.run(voice_desktop_actions.run_desktop_goal("输入你好按回车", user_id=_USER))
    assert reply.startswith("好了")
    assert calls[-1] == (
        "act",
        {
            "steps": [
                {"action": "keyboard_type", "text": "你好", "delayMs": 150},
                {"action": "keyboard_press", "key": "Enter"},
            ]
        },
    )

    reply = asyncio.run(
        voice_desktop_actions.run_desktop_goal("全选复制粘贴", user_id=_USER)
    )
    assert reply.startswith("好了")
    assert calls[-1] == (
        "act",
        {
            "steps": [
                {"action": "keyboard_hotkey", "keys": ["Ctrl", "A"], "delayMs": 150},
                {"action": "keyboard_hotkey", "keys": ["Ctrl", "C"], "delayMs": 150},
                {"action": "keyboard_hotkey", "keys": ["Ctrl", "V"]},
            ]
        },
    )


def test_batch147_control_window_mouse_wheel_and_keyboard_spoken_closure() -> None:
    """第147批：右击主宾倒装、窗口边沿与变得更、滚轮一点点/一圈/翻半屏、Tab与方向键。"""
    control = voice_desktop_actions._control_action_request
    assert control("把保存按钮右击") == {
        "kind": "click_label",
        "target": "保存按钮",
        "button": "right",
        "count": 1,
    }
    assert control("把保存按钮右击一下") == {
        "kind": "click_label",
        "target": "保存按钮",
        "button": "right",
        "count": 1,
    }
    assert control("对着保存按钮右击") == {
        "kind": "click_label",
        "target": "保存按钮",
        "button": "right",
        "count": 1,
    }
    assert control("把保存按钮拖到屏幕中间") is None

    window = voice_desktop_actions._window_move_goal
    assert window("把窗口从主屏移到副屏") == (
        {"action": "move_window", "displayRole": "secondary"},
        "好了，把窗口移到副屏了。",
    )
    assert window("把窗口移到屏幕上边") == (
        {"action": "move_window", "anchor": "top"},
        "好了，把窗口贴到屏幕顶部了。",
    )
    assert window("把窗口移到屏幕下边") == (
        {"action": "move_window", "anchor": "bottom"},
        "好了，把窗口贴到屏幕底部了。",
    )
    for phrase, delta, message in (
        ("把窗口变得宽一点", {"dw": 80}, "好了，把窗口宽度增加了80像素。"),
        ("把窗口变得窄一点", {"dw": -80}, "好了，把窗口宽度减小了80像素。"),
        ("把窗口变得高一点", {"dh": 80}, "好了，把窗口高度增加了80像素。"),
        ("把窗口变得矮一点", {"dh": -80}, "好了，把窗口高度减小了80像素。"),
    ):
        assert window(phrase) == (
            {"action": "move_window", **delta},
            message,
        )

    wheel = voice_desktop_actions._mouse_wheel_goal
    assert wheel("往下滚动一点点") == (0, -1, "下", 1)
    assert wheel("页面向下翻半屏") == (0, -3, "下", 3)
    assert wheel("鼠标滚轮向上滚一圈") == (0, 6, "上", 6)
    assert wheel("把页面往上滚一整屏") == (0, 6, "上", 6)

    keyboard = voice_desktop_actions._keyboard_shortcut_goal
    for phrase, expected in (
        ("按Tab键", "Tab"),
        ("按一下Tab键", "Tab"),
        ("按下方向键", "Down"),
        ("按向上键", "Up"),
        ("按向下键", "Down"),
        ("按向左键", "Left"),
        ("按向右键", "Right"),
        ("翻到下一页", "PageDown"),
        ("翻到上一页", "PageUp"),
    ):
        assert keyboard(phrase) == (
            {"action": "keyboard_press", "key": expected},
            keyboard(phrase)[1],
        )
    for phrase, keys in (
        ("强制刷新当前网页", ["Ctrl", "Shift", "R"]),
        ("重新打开刚关闭的标签页", ["Ctrl", "Shift", "T"]),
        ("复制选中内容", ["Ctrl", "C"]),
        ("剪切选中内容", ["Ctrl", "X"]),
        ("粘贴剪贴板", ["Ctrl", "V"]),
        ("撤销上一步", ["Ctrl", "Z"]),
        ("重做刚才的操作", ["Ctrl", "Y"]),
        ("字体放大", ["Ctrl", "="]),
        ("字体缩小", ["Ctrl", "-"]),
        ("页面还原", ["Ctrl", "0"]),
        ("跳到地址栏", ["Ctrl", "L"]),
        ("选中地址栏", ["Ctrl", "L"]),
    ):
        assert keyboard(phrase) == (
            {"action": "keyboard_hotkey", "keys": keys},
            keyboard(phrase)[1],
        )
    assert keyboard("让窗口全屏") == (
        {"action": "keyboard_press", "key": "F11"},
        "好了，切换全屏了。",
    )
    assert keyboard("按Tab") == (
        {"action": "keyboard_press", "key": "Tab"},
        "好了，按了Tab键。",
    )
    assert keyboard("按PageDown") == (
        {"action": "keyboard_press", "key": "PageDown"},
        "好了，向下翻页了。",
    )


def test_batch147_clipboard_media_app_annotation_typing_and_compound_closure() -> None:
    """第147批：查复制内容、往剪贴板写、音量与再放一遍、启动起来、退出批注、打出来与后置连接。"""
    clipboard = voice_desktop_actions._clipboard_goal
    for phrase in (
        "查一下我刚刚复制的",
        "把刚才复制的文字读出来",
        "看看我刚复制的",
        "我刚刚复制了什么",
    ):
        assert clipboard(phrase) == ({"action": "clipboard_get"}, None)
    assert clipboard("往剪贴板写你好世界") == (
        {"action": "clipboard_set", "content": "你好世界"},
        "好了，复制到剪贴板了。",
    )
    assert clipboard("清空剪贴板") is None
    assert clipboard("清空剪贴板里的内容") is None
    assert clipboard("复制这个到剪贴板") is None

    media = voice_desktop_actions._media_key_goal
    for phrase, key in (
        ("声音开小一点", "VolumeDown"),
        ("把声音开小一点", "VolumeDown"),
        ("声音降低一点", "VolumeDown"),
        ("把声音静音", "VolumeMute"),
        ("声音关一下", "VolumeMute"),
        ("听下一首", "MediaNextTrack"),
        ("听上一首", "MediaPrevTrack"),
        ("再放一遍", "MediaPlayPause"),
        ("重新播一遍", "MediaPlayPause"),
    ):
        assert media(phrase) == (
            {"action": "keyboard_press", "key": key},
            media(phrase)[1],
        )
    for phrase in ("停止播放", "暂停", "暂停一下", "播放音乐", "音量调到最大", "别静音"):
        assert media(phrase) is None

    app = voice_desktop_actions._app_focus_goal
    assert app("把记事本启动起来") == (
        {"action": "launch_app", "name": "记事本"},
        "好了，打开记事本了。",
    )
    assert app("把计算器调出来") == (
        {"action": "launch_app", "name": "计算器"},
        "好了，打开计算器了。",
    )
    assert app("把画图叫出来") == (
        {"action": "launch_app", "name": "画图"},
        "好了，打开画图了。",
    )
    assert app("显示记事本") == (
        {"action": "activate_window", "window": "记事本"},
        "好了，切到记事本了。",
    )
    assert app("把微信打开") is None
    assert app("打开微信电脑版") is None
    assert app("显示微信") is None

    annotation = voice_desktop_actions._annotation_clear_goal
    for phrase in (
        "结束标注",
        "关闭标注模式",
        "关闭标注工具",
        "退出批注",
        "清除批注",
        "擦掉画的内容",
        "把刚才画的全清掉",
        "把屏幕上的涂鸦清空",
        "清除所有笔迹",
        "标注全部清空",
        "把屏幕上的画清除掉",
    ):
        assert annotation(phrase) == (
            {"action": "overlay_clear"},
            "好了，清除屏幕标注了。",
        )
    assert annotation("打开标注") is None
    assert annotation("隐藏标注") is None
    assert annotation("把标注隐藏") is None

    typing = voice_desktop_actions._typing_goal
    for phrase, expected in (
        ("打出来你好", "你好"),
        ("敲出你好", "你好"),
        ("写下来你好", "你好"),
        ("键入你好", "你好"),
        ("输入一段文字：你好世界", "你好世界"),
        ("输入这句话：今天天气不错", "今天天气不错"),
        ("输入这段话：早上好", "早上好"),
        ("输入文字：你好", "你好"),
    ):
        assert typing(phrase) == (
            {"action": "keyboard_type", "text": expected},
            "好了，输入好了。",
        )
    for phrase in (
        "在输入框里输入你好",
        "输入到记事本",
        "输入你好然后按回车",
    ):
        assert typing(phrase) is None
    assert typing("输入个人隐私") == (
        {"action": "keyboard_type", "text": "个人隐私"},
        "好了，输入好了。",
    )
    for phrase in ("打出来", "敲出", "写下来", "输入一段文字"):
        assert typing(phrase) is None

    compound = voice_desktop_actions._compound_desktop_steps
    assert compound("全选后复制再粘贴") == [
        {"action": "keyboard_hotkey", "keys": ["Ctrl", "A"], "delayMs": 150},
        {"action": "keyboard_hotkey", "keys": ["Ctrl", "C"], "delayMs": 150},
        {"action": "keyboard_hotkey", "keys": ["Ctrl", "V"]},
    ]
    assert compound("复制后粘贴") == [
        {"action": "keyboard_hotkey", "keys": ["Ctrl", "C"], "delayMs": 150},
        {"action": "keyboard_hotkey", "keys": ["Ctrl", "V"]},
    ]
    assert compound("输入你好后回车") == [
        {"action": "keyboard_type", "text": "你好", "delayMs": 150},
        {"action": "keyboard_press", "key": "Enter"},
    ]
    assert compound("打开记事本后输入你好") == [
        {"action": "launch_app", "name": "记事本", "delayMs": 200},
        {
            "action": "keyboard_type",
            "text": "你好",
            "expectWindow": "记事本",
            "waitWindowMs": 3000,
        },
    ]
    assert compound("保存后关闭") is None
    assert compound("打开记事本输入你好然后保存") is None


def test_batch147_run_desktop_goal_spoken_closure(monkeypatch) -> None:
    """第147批端到端：Tab键、跨屏移窗、变得更宽、启动起来、往剪贴板写、打出来与后置复合。"""
    from app.services import agent_security_prefs, mcp_server

    primary = {
        "index": 0,
        "primary": True,
        "x": 0,
        "y": 0,
        "width": 2560,
        "height": 1440,
        "workX": 0,
        "workY": 0,
        "workWidth": 2560,
        "workHeight": 1344,
    }
    secondary = {
        "index": 1,
        "primary": False,
        "x": 2560,
        "y": 0,
        "width": 1920,
        "height": 1080,
        "workX": 2560,
        "workY": 0,
        "workWidth": 1920,
        "workHeight": 1040,
    }
    calls: list[tuple] = []

    async def fake_observe(arguments: dict) -> dict:
        calls.append(
            ("observe", dict(arguments), agent_security_prefs.current_security_principal())
        )
        return _layout_shot(primary, [primary, secondary])

    async def fake_desktop_act(arguments: dict) -> dict:
        calls.append(("act", dict(arguments)))
        if "steps" in arguments:
            return {
                "ok": True,
                "steps": [
                    {
                        "index": index,
                        "action": step["action"],
                        "ok": True,
                        "result": {},
                    }
                    for index, step in enumerate(arguments["steps"], 1)
                ],
            }
        return {"ok": True}

    async def boom_planner(_arguments: dict) -> dict:
        raise AssertionError("确定性口语不应交给快判规划模型")

    monkeypatch.setattr(mcp_server, "_tool_desktop_observe", fake_observe)
    monkeypatch.setattr(mcp_server, "_tool_desktop_act", fake_desktop_act)
    monkeypatch.setattr(mcp_server, "_tool_desktop_run_goal", boom_planner)

    reply = asyncio.run(voice_desktop_actions.run_desktop_goal("按Tab键", user_id=_USER))
    assert reply == "好了，按了Tab键。"
    assert calls[-1] == ("act", {"action": "keyboard_press", "key": "Tab"})

    reply = asyncio.run(
        voice_desktop_actions.run_desktop_goal("把窗口从主屏移到副屏", user_id=_USER)
    )
    assert reply == "好了，把窗口移到副屏了。"
    assert calls[-1] == ("act", {"action": "move_window", "displayIndex": 1})

    reply = asyncio.run(
        voice_desktop_actions.run_desktop_goal("把窗口变得宽一点", user_id=_USER)
    )
    assert reply == "好了，把窗口宽度增加了80像素。"
    assert calls[-1] == ("act", {"action": "move_window", "dw": 80})

    reply = asyncio.run(
        voice_desktop_actions.run_desktop_goal("把记事本启动起来", user_id=_USER)
    )
    assert reply == "好了，打开记事本了。"
    assert calls[-1] == ("act", {"action": "launch_app", "name": "记事本"})

    reply = asyncio.run(
        voice_desktop_actions.run_desktop_goal("往剪贴板写你好世界", user_id=_USER)
    )
    assert reply == "好了，复制到剪贴板了。"
    assert calls[-1] == ("act", {"action": "clipboard_set", "content": "你好世界"})

    reply = asyncio.run(voice_desktop_actions.run_desktop_goal("打出来你好", user_id=_USER))
    assert reply == "好了，输入好了。"
    assert calls[-1] == ("act", {"action": "keyboard_type", "text": "你好"})

    reply = asyncio.run(
        voice_desktop_actions.run_desktop_goal("全选后复制再粘贴", user_id=_USER)
    )
    assert reply.startswith("好了")
    assert calls[-1] == (
        "act",
        {
            "steps": [
                {"action": "keyboard_hotkey", "keys": ["Ctrl", "A"], "delayMs": 150},
                {"action": "keyboard_hotkey", "keys": ["Ctrl", "C"], "delayMs": 150},
                {"action": "keyboard_hotkey", "keys": ["Ctrl", "V"]},
            ]
        },
    )


def test_batch148_control_window_mouse_wheel_and_keyboard_spoken_closure() -> None:
    """第148批工具层：控件后置右键/拖拽后缀、窗口居中靠边缩放、滚轮修饰词与键盘口语。"""
    assert voice_desktop_actions._control_action_request("在保存按钮上点一下右键") == {
        "kind": "click_label",
        "target": "保存按钮",
        "button": "right",
        "count": 1,
    }
    assert voice_desktop_actions._control_action_request("把保存按钮拖到取消按钮里面") == {
        "kind": "drag_label",
        "from": "保存按钮",
        "to": "取消按钮",
    }
    assert voice_desktop_actions._mouse_position_anchor("移动鼠标到右上角") == "右上"
    assert voice_desktop_actions._mouse_position_anchor("鼠标回正中间") == "中间"
    assert voice_desktop_actions._mouse_wheel_goal("向下方滚动一点") == (0, -1, "下", 1)
    assert voice_desktop_actions._mouse_wheel_goal("滚轮向下快速滚三格") == (0, -3, "下", 3)
    assert voice_desktop_actions._mouse_wheel_goal("滚轮向下慢速滚两格") == (0, -2, "下", 2)
    assert voice_desktop_actions._mouse_wheel_goal("轻轻往上滚一点") == (0, 1, "上", 1)

    assert voice_desktop_actions._window_move_goal("把窗口调到屏幕中间") == (
        {"action": "move_window", "center": True},
        "好了，把窗口居中了。",
    )
    assert voice_desktop_actions._window_move_goal("把窗口往左边靠") == (
        {"action": "move_window", "anchor": "left"},
        "好了，把窗口靠左了。",
    )
    assert voice_desktop_actions._window_move_goal("窗口宽度减100像素") == (
        {"action": "move_window", "dw": -100},
        "好了，把窗口宽度减小了100像素。",
    )
    assert voice_desktop_actions._window_move_goal("取消窗口最大化") == (
        {"action": "restore_window"},
        "好了，把窗口还原了。",
    )
    assert voice_desktop_actions._window_move_goal("切到桌面") == (
        {"action": "show_desktop"},
        "好了，回到桌面了。",
    )
    assert voice_desktop_actions._keyboard_shortcut_goal("按control键加c") == (
        {"action": "keyboard_hotkey", "keys": ["Ctrl", "C"]},
        "好了，按了快捷键「Ctrl+C」。",
    )
    assert voice_desktop_actions._keyboard_shortcut_goal("后退一页")[0] == {
        "action": "keyboard_hotkey",
        "keys": ["Alt", "Left"],
    }
    assert voice_desktop_actions._keyboard_shortcut_goal("往前一页")[0] == {
        "action": "keyboard_hotkey",
        "keys": ["Alt", "Right"],
    }
    assert voice_desktop_actions._keyboard_shortcut_goal("保存当前页面")[0] == {
        "action": "keyboard_hotkey",
        "keys": ["Ctrl", "S"],
    }
    assert voice_desktop_actions._keyboard_shortcut_goal("打开下载页面")[0] == {
        "action": "keyboard_hotkey",
        "keys": ["Ctrl", "J"],
    }
    assert voice_desktop_actions._keyboard_shortcut_goal("打开书签")[0] == {
        "action": "keyboard_hotkey",
        "keys": ["Ctrl", "Shift", "O"],
    }
    assert voice_desktop_actions._keyboard_shortcut_goal("取消全屏")[0] == {
        "action": "keyboard_press",
        "key": "F11",
    }
    assert voice_desktop_actions._keyboard_shortcut_goal("把窗口铺满左半屏")[0] == {
        "action": "keyboard_hotkey",
        "keys": ["Win", "Left"],
    }
    assert voice_desktop_actions._keyboard_shortcut_goal("向上翻一屏")[0] == {
        "action": "keyboard_press",
        "key": "PageUp",
    }
    assert voice_desktop_actions._keyboard_shortcut_goal("跳到页面最上面")[0] == {
        "action": "keyboard_press",
        "key": "Home",
    }
    assert voice_desktop_actions._keyboard_shortcut_goal("翻到页面底部")[0] == {
        "action": "keyboard_press",
        "key": "End",
    }
    assert voice_desktop_actions._keyboard_shortcut_goal("打开任务视图")[0] == {
        "action": "keyboard_hotkey",
        "keys": ["Win", "Tab"],
    }
    assert voice_desktop_actions._keyboard_shortcut_goal("按Win键") is None


def test_batch148_clipboard_media_app_annotation_typing_and_compound_closure() -> None:
    """第148批工具层：剪贴板前缀、媒体音量切歌、应用置前、标注清除、输入限定词与复合按键。"""
    assert voice_desktop_actions._clipboard_goal("剪贴板里有哪些东西") == (
        {"action": "clipboard_get"},
        None,
    )
    assert voice_desktop_actions._clipboard_goal("往剪贴板里放一段话：你好") == (
        {"action": "clipboard_set", "content": "你好"},
        "好了，复制到剪贴板了。",
    )
    assert voice_desktop_actions._clipboard_goal("往剪贴板里写一段话：今天天气不错") == (
        {"action": "clipboard_set", "content": "今天天气不错"},
        "好了，复制到剪贴板了。",
    )
    assert voice_desktop_actions._media_key_goal("加大音量")[0] == {
        "action": "keyboard_press",
        "key": "VolumeUp",
    }
    assert voice_desktop_actions._media_key_goal("声音调低")[0] == {
        "action": "keyboard_press",
        "key": "VolumeDown",
    }
    assert voice_desktop_actions._media_key_goal("切歌下一首")[0] == {
        "action": "keyboard_press",
        "key": "MediaNextTrack",
    }
    assert voice_desktop_actions._media_key_goal("切歌上一首")[0] == {
        "action": "keyboard_press",
        "key": "MediaPrevTrack",
    }
    assert voice_desktop_actions._media_key_goal("继续音乐")[0] == {
        "action": "keyboard_press",
        "key": "MediaPlayPause",
    }
    assert voice_desktop_actions._media_key_goal("再播放一遍")[0] == {
        "action": "keyboard_press",
        "key": "MediaPlayPause",
    }
    assert voice_desktop_actions._media_key_goal("暂停") is None
    assert voice_desktop_actions._media_key_goal("播放音乐") is None
    assert voice_desktop_actions._media_key_goal("别静音") is None

    assert voice_desktop_actions._app_focus_goal("把计算器顶到最前面")[0] == {
        "action": "activate_window",
        "window": "计算器",
    }
    assert voice_desktop_actions._app_focus_goal("让记事本到前面来")[0] == {
        "action": "activate_window",
        "window": "记事本",
    }
    assert voice_desktop_actions._app_focus_goal("显示一下记事本")[0] == {
        "action": "activate_window",
        "window": "记事本",
    }
    assert voice_desktop_actions._app_focus_goal("把记事本显示出来")[0] == {
        "action": "activate_window",
        "window": "记事本",
    }
    assert voice_desktop_actions._app_focus_goal("显示微信") is None
    assert voice_desktop_actions._app_focus_goal("把微信启动起来") is None
    assert voice_desktop_actions._app_focus_goal("关闭记事本") is None

    assert voice_desktop_actions._annotation_clear_goal("把标注清一下")[0] == {
        "action": "overlay_clear"
    }
    assert voice_desktop_actions._annotation_clear_goal("擦掉刚画的")[0] == {
        "action": "overlay_clear"
    }
    assert voice_desktop_actions._annotation_clear_goal("关掉画笔")[0] == {
        "action": "overlay_clear"
    }
    assert voice_desktop_actions._annotation_clear_goal("把这些标记擦掉")[0] == {
        "action": "overlay_clear"
    }
    assert voice_desktop_actions._annotation_clear_goal("打开标注") is None

    assert voice_desktop_actions._typing_goal("帮我打“你好世界”")[0] == {
        "action": "keyboard_type",
        "text": "你好世界",
    }
    assert voice_desktop_actions._typing_goal("键入一下你好")[0] == {
        "action": "keyboard_type",
        "text": "你好",
    }
    assert voice_desktop_actions._typing_goal("输一下你好")[0] == {
        "action": "keyboard_type",
        "text": "你好",
    }
    assert voice_desktop_actions._typing_goal("输入英文hello")[0] == {
        "action": "keyboard_type",
        "text": "hello",
    }
    assert voice_desktop_actions._typing_goal("输入字母abc")[0] == {
        "action": "keyboard_type",
        "text": "abc",
    }
    assert voice_desktop_actions._typing_goal("输入数字一二三")[0] == {
        "action": "keyboard_type",
        "text": "一二三",
    }
    assert voice_desktop_actions._typing_goal("输入符号@")[0] == {
        "action": "keyboard_type",
        "text": "@",
    }
    assert voice_desktop_actions._typing_goal("输入英文你好")[0] == {
        "action": "keyboard_type",
        "text": "英文你好",
    }
    assert voice_desktop_actions._typing_goal("打开文件") is None

    assert voice_desktop_actions._compound_desktop_steps("输入你好然后换行") == [
        {"action": "keyboard_type", "text": "你好", "delayMs": 150},
        {"action": "keyboard_press", "key": "Enter"},
    ]
    assert voice_desktop_actions._compound_desktop_steps("输入你好按空格") == [
        {"action": "keyboard_type", "text": "你好", "delayMs": 150},
        {"action": "keyboard_press", "key": "Space"},
    ]
    assert voice_desktop_actions._compound_desktop_steps("输入你好完成后回车") == [
        {"action": "keyboard_type", "text": "你好", "delayMs": 150},
        {"action": "keyboard_press", "key": "Enter"},
    ]
    assert voice_desktop_actions._compound_desktop_steps("复制，打开记事本，粘贴") is None
    assert voice_desktop_actions._compound_desktop_steps("保存并关闭") is None


def test_batch148_run_desktop_goal_spoken_closure(monkeypatch) -> None:
    """第148批端到端：窗口居中/切桌面/铺满半屏、控件右键、剪贴板、媒体、应用、标注与复合按键。"""
    from app.services import agent_security_prefs, mcp_server

    primary = {
        "index": 0,
        "primary": True,
        "x": 0,
        "y": 0,
        "width": 2560,
        "height": 1440,
        "workX": 0,
        "workY": 0,
        "workWidth": 2560,
        "workHeight": 1344,
    }
    calls: list[tuple] = []

    async def fake_observe(arguments: dict) -> dict:
        calls.append(
            ("observe", dict(arguments), agent_security_prefs.current_security_principal())
        )
        return _layout_shot(primary, [primary])

    async def fake_desktop_act(arguments: dict) -> dict:
        calls.append(("act", dict(arguments)))
        if "steps" in arguments:
            return {
                "ok": True,
                "steps": [
                    {
                        "index": index,
                        "action": step["action"],
                        "ok": True,
                        "result": {},
                    }
                    for index, step in enumerate(arguments["steps"], 1)
                ],
            }
        return {"ok": True}

    async def boom_planner(_arguments: dict) -> dict:
        raise AssertionError("确定性口语不应交给快判规划模型")

    monkeypatch.setattr(mcp_server, "_tool_desktop_observe", fake_observe)
    monkeypatch.setattr(mcp_server, "_tool_desktop_act", fake_desktop_act)
    monkeypatch.setattr(mcp_server, "_tool_desktop_run_goal", boom_planner)

    reply = asyncio.run(voice_desktop_actions.run_desktop_goal("把窗口调到屏幕中间", user_id=_USER))
    assert reply == "好了，把窗口居中了。"
    assert calls[-1] == ("act", {"action": "move_window", "center": True})

    reply = asyncio.run(voice_desktop_actions.run_desktop_goal("切到桌面", user_id=_USER))
    assert reply == "好了，回到桌面了。"
    assert calls[-1] == ("act", {"action": "show_desktop"})

    reply = asyncio.run(
        voice_desktop_actions.run_desktop_goal("取消窗口最大化", user_id=_USER)
    )
    assert reply == "好了，把窗口还原了。"
    assert calls[-1] == ("act", {"action": "restore_window"})

    reply = asyncio.run(
        voice_desktop_actions.run_desktop_goal("把窗口铺满左半屏", user_id=_USER)
    )
    assert reply == "好了，把窗口放到左半屏了。"
    assert calls[-1] == (
        "act",
        {"action": "keyboard_hotkey", "keys": ["Win", "Left"]},
    )

    reply = asyncio.run(voice_desktop_actions.run_desktop_goal("按control键加c", user_id=_USER))
    assert reply == "好了，按了快捷键「Ctrl+C」。"
    assert calls[-1] == ("act", {"action": "keyboard_hotkey", "keys": ["Ctrl", "C"]})

    reply = asyncio.run(
        voice_desktop_actions.run_desktop_goal("往剪贴板里放一段话：你好", user_id=_USER)
    )
    assert reply == "好了，复制到剪贴板了。"
    assert calls[-1] == ("act", {"action": "clipboard_set", "content": "你好"})

    reply = asyncio.run(voice_desktop_actions.run_desktop_goal("加大音量", user_id=_USER))
    assert reply == "好了，音量加了一格。"
    assert calls[-1] == ("act", {"action": "keyboard_press", "key": "VolumeUp"})

    reply = asyncio.run(
        voice_desktop_actions.run_desktop_goal("把计算器顶到最前面", user_id=_USER)
    )
    assert reply == "好了，切到计算器了。"
    assert calls[-1] == ("act", {"action": "activate_window", "window": "计算器"})

    reply = asyncio.run(voice_desktop_actions.run_desktop_goal("把标注清一下", user_id=_USER))
    assert reply == "好了，清除屏幕标注了。"
    assert calls[-1] == ("act", {"action": "overlay_clear"})

    reply = asyncio.run(
        voice_desktop_actions.run_desktop_goal("帮我打“你好世界”", user_id=_USER)
    )
    assert reply == "好了，输入好了。"
    assert calls[-1] == ("act", {"action": "keyboard_type", "text": "你好世界"})

    reply = asyncio.run(
        voice_desktop_actions.run_desktop_goal("输入你好按空格", user_id=_USER)
    )
    assert reply.startswith("好了")
    assert calls[-1] == (
        "act",
        {
            "steps": [
                {"action": "keyboard_type", "text": "你好", "delayMs": 150},
                {"action": "keyboard_press", "key": "Space"},
            ]
        },
    )


def test_batch149_control_mouse_wheel_window_keyboard_closure() -> None:
    """第149批工具层：控件双击右键/悬停、屏幕边缘锚点、滚轮默认向下、窗口贴角置顶与键盘扩展。"""
    request = voice_desktop_actions._control_action_request
    assert request("把保存按钮点两下右键") == {
        "kind": "click_label",
        "target": "保存按钮",
        "button": "right",
        "count": 2,
    }
    assert request("把光标移到保存按钮上悬停") == {
        "kind": "hover_label",
        "target": "保存按钮",
    }
    assert request("把保存按钮拖到右下角") is None
    assert request("把保存按钮拖到屏幕左上角") is None
    assert request("把保存按钮往右下方拖一点") is None
    assert request("按住保存按钮") is None

    assert voice_desktop_actions._mouse_position_anchor("鼠标放到屏幕左边缘") == "左边"
    assert voice_desktop_actions._mouse_position_anchor("把光标移到屏幕右边") == "右边"

    wheel = voice_desktop_actions._mouse_wheel_goal
    assert wheel("页面横着往右滚两格") == (2, 0, "右", 2)
    assert wheel("整页往下滚") == (0, -3, "下", 3)
    assert wheel("往下翻一整屏") == (0, -6, "下", 6)
    assert wheel("微微往下滚一点") == (0, -1, "下", 1)
    assert wheel("滚轮滚三格") == (0, -3, "下", 3)
    assert wheel("鼠标滚轮滚两下") == (0, -2, "下", 2)
    assert wheel("页面滚两页") is None
    assert wheel("页面滚半页") is None
    assert wheel("滚一下") is None

    window = voice_desktop_actions._window_move_goal
    assert window("把窗口再居中一下") == (
        {"action": "move_window", "center": True},
        "好了，把窗口居中了。",
    )
    assert window("窗口靠着右边") == (
        {"action": "move_window", "anchor": "right"},
        "好了，把窗口靠右了。",
    )
    assert window("把窗口放左上角")[0] == {
        "action": "move_window",
        "anchor": "top-left",
    }
    assert window("退出窗口置顶") == (
        {"action": "topmost_window", "enabled": False},
        "好了，取消置顶了。",
    )
    assert window("把窗口置顶取消")[0] == {
        "action": "topmost_window",
        "enabled": False,
    }
    assert window("窗口从副屏移回主屏")[0] == {
        "action": "move_window",
        "monitor": "primary",
    }
    assert window("把窗口从右边屏幕移到左边屏幕")[0] == {
        "action": "move_window",
        "monitor": "left",
    }

    keyboard = voice_desktop_actions._keyboard_shortcut_goal
    assert keyboard("按方向键上")[0] == {"action": "keyboard_press", "key": "Up"}
    assert keyboard("按Ctrl键加C键")[0] == {
        "action": "keyboard_hotkey",
        "keys": ["Ctrl", "C"],
    }
    assert keyboard("同时按Ctrl和V")[0] == {
        "action": "keyboard_hotkey",
        "keys": ["Ctrl", "V"],
    }
    for phrase, keys in (
        ("替换", ["Ctrl", "H"]),
        ("打开查找", ["Ctrl", "F"]),
        ("把当前网页加入收藏", ["Ctrl", "D"]),
        ("新建无痕窗口", ["Ctrl", "Shift", "N"]),
        ("打开最后一个标签页", ["Ctrl", "9"]),
        ("打开第一个标签页", ["Ctrl", "1"]),
        ("放大字体一点", ["Ctrl", "="]),
        ("缩小字体一点", ["Ctrl", "-"]),
        ("恢复网页大小", ["Ctrl", "0"]),
        ("打开收藏夹", ["Ctrl", "Shift", "B"]),
        ("打开下载列表", ["Ctrl", "J"]),
    ):
        assert keyboard(phrase)[0] == {
            "action": "keyboard_hotkey",
            "keys": keys,
        }
    assert keyboard("进入全屏")[0] == {"action": "keyboard_press", "key": "F11"}
    assert keyboard("按Insert键") == (
        {"action": "keyboard_press", "key": "Insert"},
        "好了，按了插入键。",
    )
    assert keyboard("输入一个空格")[0] == {"action": "keyboard_press", "key": "Space"}
    assert keyboard("输入回车")[0] == {"action": "keyboard_press", "key": "Enter"}


def test_batch149_clipboard_media_app_annotation_typing_and_compound_closure() -> None:
    """第149批工具层：剪贴板读写扩展、媒体切歌、应用唤起、批注清除、输入限定词与换行复合。"""
    assert voice_desktop_actions._clipboard_goal("剪贴板里放着什么") == (
        {"action": "clipboard_get"},
        None,
    )
    assert voice_desktop_actions._clipboard_goal("剪贴板写入你好") == (
        {"action": "clipboard_set", "content": "你好"},
        "好了，复制到剪贴板了。",
    )
    assert voice_desktop_actions._clipboard_goal("清空剪贴板") is None

    media = voice_desktop_actions._media_key_goal
    assert media("换下一首歌")[0] == {
        "action": "keyboard_press",
        "key": "MediaNextTrack",
    }
    assert media("播放下一曲")[0] == {
        "action": "keyboard_press",
        "key": "MediaNextTrack",
    }
    assert media("切回上一首")[0] == {
        "action": "keyboard_press",
        "key": "MediaPrevTrack",
    }
    assert media("播放上一首")[0] == {
        "action": "keyboard_press",
        "key": "MediaPrevTrack",
    }
    assert media("恢复静音") is None
    assert media("从头播放") is None
    assert media("暂停") is None

    app = voice_desktop_actions._app_focus_goal
    assert app("叫记事本出来") == (
        {"action": "launch_app", "name": "记事本"},
        "好了，打开记事本了。",
    )
    assert app("让记事本出来")[0] == {"action": "launch_app", "name": "记事本"}
    assert app("打开微信") is None
    assert app("显示微信") is None
    assert app("把微信启动起来") is None
    assert app("关闭记事本") is None

    annotation = voice_desktop_actions._annotation_clear_goal
    for phrase in (
        "把标注清空",
        "把画的东西都擦掉",
        "关掉批注",
        "退出画笔模式",
        "擦除所有标注",
    ):
        assert annotation(phrase)[0] == {"action": "overlay_clear"}
    for phrase in ("隐藏标注", "把标注隐藏", "打开标注", "结束画图"):
        assert annotation(phrase) is None

    typing = voice_desktop_actions._typing_goal
    assert typing("输入中文你好") == (
        {"action": "keyboard_type", "text": "你好"},
        "好了，输入好了。",
    )
    assert typing("输入大写的hello")[0] == {
        "action": "keyboard_type",
        "text": "HELLO",
    }
    assert typing("输入小写HELLO")[0] == {
        "action": "keyboard_type",
        "text": "hello",
    }
    assert typing("输入中文hello")[0] == {
        "action": "keyboard_type",
        "text": "中文hello",
    }
    assert typing("输入空格") is None
    assert typing("输入你好世界然后按回车") is None

    compound = voice_desktop_actions._compound_desktop_steps
    assert compound("输入你好按一下回车") == [
        {"action": "keyboard_type", "text": "你好", "delayMs": 150},
        {"action": "keyboard_press", "key": "Enter"},
    ]
    assert compound("输入你好后换行输入世界") == [
        {"action": "keyboard_type", "text": "你好", "delayMs": 150},
        {"action": "keyboard_press", "key": "Enter", "delayMs": 150},
        {"action": "keyboard_type", "text": "世界"},
    ]
    assert compound("保存并关闭") is None
    assert compound("复制，打开记事本，粘贴") is None

    assert voice_desktop_actions.looks_like_desktop_command("把窗口放左上角") is True
    assert voice_desktop_actions.looks_like_desktop_command("打开冰箱门") is False
    assert voice_desktop_actions.looks_like_desktop_command("点击率是什么意思") is False
    assert voice_desktop_actions.looks_like_desktop_command("暂停营业什么意思") is False


def test_batch149_run_desktop_goal_spoken_closure(monkeypatch) -> None:
    """第149批端到端：贴角/置顶撤销/跨屏、方向键与浏览器快捷键、输入大小写/空格、换行复合、应用与批注。"""
    from app.services import agent_security_prefs, mcp_server

    primary = {
        "index": 0,
        "primary": True,
        "x": 0,
        "y": 0,
        "width": 2560,
        "height": 1440,
        "workX": 0,
        "workY": 0,
        "workWidth": 2560,
        "workHeight": 1344,
    }
    calls: list[tuple] = []

    async def fake_observe(arguments: dict) -> dict:
        calls.append(
            ("observe", dict(arguments), agent_security_prefs.current_security_principal())
        )
        return _layout_shot(primary, [primary])

    async def fake_desktop_act(arguments: dict) -> dict:
        calls.append(("act", dict(arguments)))
        if "steps" in arguments:
            return {
                "ok": True,
                "steps": [
                    {
                        "index": index,
                        "action": step["action"],
                        "ok": True,
                        "result": {},
                    }
                    for index, step in enumerate(arguments["steps"], 1)
                ],
            }
        return {"ok": True}

    async def boom_planner(_arguments: dict) -> dict:
        raise AssertionError("确定性口语不应交给快判规划模型")

    monkeypatch.setattr(mcp_server, "_tool_desktop_observe", fake_observe)
    monkeypatch.setattr(mcp_server, "_tool_desktop_act", fake_desktop_act)
    monkeypatch.setattr(mcp_server, "_tool_desktop_run_goal", boom_planner)

    reply = asyncio.run(
        voice_desktop_actions.run_desktop_goal("把窗口放左上角", user_id=_USER)
    )
    assert reply == "好了，把窗口贴到屏幕左上角了。"
    assert calls[-1] == (
        "act",
        {"action": "move_window", "anchor": "top-left"},
    )

    reply = asyncio.run(
        voice_desktop_actions.run_desktop_goal("窗口靠着右边", user_id=_USER)
    )
    assert reply == "好了，把窗口靠右了。"
    assert calls[-1] == ("act", {"action": "move_window", "anchor": "right"})

    reply = asyncio.run(
        voice_desktop_actions.run_desktop_goal("退出窗口置顶", user_id=_USER)
    )
    assert reply == "好了，取消置顶了。"
    assert calls[-1] == (
        "act",
        {"action": "topmost_window", "enabled": False},
    )

    reply = asyncio.run(
        voice_desktop_actions.run_desktop_goal("窗口从副屏移回主屏", user_id=_USER)
    )
    assert reply == "好了，把窗口移到主屏了。"
    assert calls[-1] == (
        "act",
        {"action": "move_window", "monitor": "primary"},
    )

    reply = asyncio.run(
        voice_desktop_actions.run_desktop_goal("按方向键上", user_id=_USER)
    )
    assert reply == "好了，按了上方向键。"
    assert calls[-1] == ("act", {"action": "keyboard_press", "key": "Up"})

    reply = asyncio.run(
        voice_desktop_actions.run_desktop_goal("打开查找", user_id=_USER)
    )
    assert reply == "好了，打开查找了。"
    assert calls[-1] == (
        "act",
        {"action": "keyboard_hotkey", "keys": ["Ctrl", "F"]},
    )

    reply = asyncio.run(
        voice_desktop_actions.run_desktop_goal("输入中文你好", user_id=_USER)
    )
    assert reply == "好了，输入好了。"
    assert calls[-1] == ("act", {"action": "keyboard_type", "text": "你好"})

    reply = asyncio.run(
        voice_desktop_actions.run_desktop_goal("输入大写的hello", user_id=_USER)
    )
    assert reply == "好了，输入好了。"
    assert calls[-1] == ("act", {"action": "keyboard_type", "text": "HELLO"})

    reply = asyncio.run(
        voice_desktop_actions.run_desktop_goal("输入空格", user_id=_USER)
    )
    assert reply == "好了，按了空格。"
    assert calls[-1] == ("act", {"action": "keyboard_press", "key": "Space"})

    reply = asyncio.run(
        voice_desktop_actions.run_desktop_goal(
            "输入你好按一下回车", user_id=_USER
        )
    )
    assert reply.startswith("好了")
    assert calls[-1] == (
        "act",
        {
            "steps": [
                {"action": "keyboard_type", "text": "你好", "delayMs": 150},
                {"action": "keyboard_press", "key": "Enter"},
            ]
        },
    )

    reply = asyncio.run(
        voice_desktop_actions.run_desktop_goal(
            "输入你好后换行输入世界", user_id=_USER
        )
    )
    assert reply.startswith("好了")
    assert calls[-1] == (
        "act",
        {
            "steps": [
                {"action": "keyboard_type", "text": "你好", "delayMs": 150},
                {"action": "keyboard_press", "key": "Enter", "delayMs": 150},
                {"action": "keyboard_type", "text": "世界"},
            ]
        },
    )

    reply = asyncio.run(
        voice_desktop_actions.run_desktop_goal("叫记事本出来", user_id=_USER)
    )
    assert reply == "好了，打开记事本了。"
    assert calls[-1] == ("act", {"action": "launch_app", "name": "记事本"})

    reply = asyncio.run(
        voice_desktop_actions.run_desktop_goal("把标注清空", user_id=_USER)
    )
    assert reply == "好了，清除屏幕标注了。"
    assert calls[-1] == ("act", {"action": "overlay_clear"})

    reply = asyncio.run(
        voice_desktop_actions.run_desktop_goal("滚轮滚三格", user_id=_USER)
    )
    assert reply == "好了，滚轮往下滚了3格。"
    assert calls[-1] == (
        "act",
        {"action": "mouse_scroll", "deltaX": 0, "deltaY": -3},
    )

    reply = asyncio.run(
        voice_desktop_actions.run_desktop_goal("剪贴板写入你好", user_id=_USER)
    )
    assert reply == "好了，复制到剪贴板了。"
    assert calls[-1] == (
        "act",
        {"action": "clipboard_set", "content": "你好"},
    )

    reply = asyncio.run(
        voice_desktop_actions.run_desktop_goal("换下一首歌", user_id=_USER)
    )
    assert reply == "好了，切到下一首了。"
    assert calls[-1] == (
        "act",
        {"action": "keyboard_press", "key": "MediaNextTrack"},
    )


def test_batch150_control_mouse_wheel_window_keyboard_closure() -> None:
    """第150批工具层：控件粒度词、鼠标四角/边缘锚点、滚轮口语、窗口微调与浏览器快捷键。"""
    request = voice_desktop_actions._control_action_request
    assert request("把保存按钮轻轻点一下") == {
        "kind": "click_label",
        "target": "保存按钮",
        "button": "left",
        "count": 1,
    }
    assert request("把保存按钮慢慢点两下") == {
        "kind": "click_label",
        "target": "保存按钮",
        "button": "left",
        "count": 2,
    }
    assert request("在保存按钮上悬停一下子") == {
        "kind": "hover_label",
        "target": "保存按钮",
    }
    assert request("鼠标在保存按钮上停一会儿") == {
        "kind": "hover_label",
        "target": "保存按钮",
    }
    assert request("鼠标悬停在保存按钮上别动") == {
        "kind": "hover_label",
        "target": "保存按钮",
    }
    assert request("把保存按钮往左上方拖一点") is None
    assert request("把保存按钮拖到屏幕右下角") is None
    assert request("连点保存按钮三下") is None

    anchor = voice_desktop_actions._mouse_position_anchor
    assert anchor("鼠标回到屏幕正中心") == "中间"
    assert anchor("鼠标移到屏幕最上面") == "上边"
    assert anchor("鼠标移到屏幕最下面") == "下边"
    assert anchor("鼠标移到屏幕最左边") == "左边"
    assert anchor("鼠标移到屏幕最右边") == "右边"
    assert anchor("鼠标移到屏幕最左上角") == "左上"
    assert anchor("在屏幕最右下角点一下") == "右下"

    wheel = voice_desktop_actions._mouse_wheel_goal
    assert wheel("往下划两格") == (0, -2, "下", 2)
    assert wheel("向上划三格") == (0, 3, "上", 3)
    assert wheel("页面往下拉一点") == (0, -1, "下", 1)
    assert wheel("网页往下拉两格") == (0, -2, "下", 2)
    assert wheel("滚轮推上去两格") == (0, 2, "上", 2)
    assert wheel("滚轮拉下来三格") == (0, -3, "下", 3)
    assert wheel("滚轮向前滚两格") == (0, 2, "上", 2)
    assert wheel("滚轮向后滚两格") == (0, -2, "下", 2)
    assert wheel("滚轮往上滚半页") == (0, 3, "上", 3)
    assert wheel("整页往上翻") == (0, 6, "上", 6)
    assert wheel("鼠标滚轮滚二十一下") == (0, -20, "下", 20)
    assert wheel("轻轻拉一下页面") is None
    assert wheel("页面滚半页") is None
    assert wheel("滚一下") is None

    window = voice_desktop_actions._window_move_goal
    assert window("把窗口贴到屏幕最上面") == (
        {"action": "move_window", "anchor": "top"},
        "好了，把窗口贴到屏幕顶部了。",
    )
    assert window("窗口挪到屏幕最右边") == (
        {"action": "move_window", "anchor": "right"},
        "好了，把窗口靠右了。",
    )
    assert window("窗口放到屏幕最下面") == (
        {"action": "move_window", "anchor": "bottom"},
        "好了，把窗口贴到屏幕底部了。",
    )
    assert window("窗口靠到最左边")[0] == {
        "action": "move_window",
        "anchor": "left",
    }
    assert window("窗口往右靠一靠")[0] == {
        "action": "move_window",
        "anchor": "right",
    }
    assert window("窗口贴到屏幕正中间") == (
        {"action": "move_window", "center": True},
        "好了，把窗口居中了。",
    )
    assert window("把窗口稍微放大一点") == (
        {"action": "move_window", "dw": 80, "dh": 80},
        "好了，把窗口放大了。",
    )
    assert window("窗口稍微缩小一点") == (
        {"action": "move_window", "dw": -80, "dh": -80},
        "好了，把窗口缩小了。",
    )
    assert window("窗口放大点儿")[0] == {
        "action": "move_window",
        "dw": 80,
        "dh": 80,
    }
    assert window("把窗口稍微拉大一些")[0] == {
        "action": "move_window",
        "dw": 80,
        "dh": 80,
    }
    assert window("把窗口从主屏切到副屏") == (
        {"action": "move_window", "displayRole": "secondary"},
        "好了，把窗口移到副屏了。",
    )
    assert window("把窗口切换到副屏")[0] == {
        "action": "move_window",
        "displayRole": "secondary",
    }
    assert window("窗口切到左边屏幕")[0] == {
        "action": "move_window",
        "monitor": "left",
    }
    assert window("把窗口移到屏幕正上方")[0] == {
        "action": "move_window",
        "anchor": "top",
    }
    assert window("把窗口放在屏幕正下方")[0] == {
        "action": "move_window",
        "anchor": "bottom",
    }
    assert window("窗口宽度加宽100像素") == (
        {"action": "move_window", "dw": 100},
        "好了，把窗口宽度增加了100像素。",
    )
    assert window("窗口高度调低100像素") == (
        {"action": "move_window", "dh": -100},
        "好了，把窗口高度减小了100像素。",
    )
    assert window("窗口宽度缩窄100像素") == (
        {"action": "move_window", "dw": -100},
        "好了，把窗口宽度减小了100像素。",
    )
    assert window("把窗口移到屏幕最右边去")[0] == {
        "action": "move_window",
        "anchor": "right",
    }
    assert window("把窗口贴到屏幕最上边")[0] == {
        "action": "move_window",
        "anchor": "top",
    }
    assert window("窗口挪到屏幕最下边")[0] == {
        "action": "move_window",
        "anchor": "bottom",
    }
    assert window("把窗口宽度加宽100像素高度调低100像素") is None

    keyboard = voice_desktop_actions._keyboard_shortcut_goal
    for phrase, keys in (
        ("撤消上一步", ["Ctrl", "Z"]),
        ("撤消刚才的操作", ["Ctrl", "Z"]),
        ("全选全部文字", ["Ctrl", "A"]),
        ("选中所有文字", ["Ctrl", "A"]),
        ("复制所有内容", ["Ctrl", "C"]),
        ("复制全部内容", ["Ctrl", "C"]),
        ("打印一下当前页面", ["Ctrl", "P"]),
        ("重新打开刚才关闭的标签页", ["Ctrl", "Shift", "T"]),
        ("回首页", ["Alt", "Home"]),
        ("回主页", ["Alt", "Home"]),
        ("打开首页", ["Alt", "Home"]),
        ("放大一些", ["Ctrl", "="]),
        ("网页放大一些", ["Ctrl", "="]),
        ("页面放大一些", ["Ctrl", "="]),
        ("缩小一些", ["Ctrl", "-"]),
        ("网页缩小一些", ["Ctrl", "-"]),
        ("把页面缩小一些", ["Ctrl", "-"]),
        ("重置网页缩放", ["Ctrl", "0"]),
        ("把页面缩放重置", ["Ctrl", "0"]),
        ("网页缩放恢复默认", ["Ctrl", "0"]),
        ("打开隐私窗口", ["Ctrl", "Shift", "N"]),
        ("新建一个无痕窗口", ["Ctrl", "Shift", "N"]),
        ("打开书签栏", ["Ctrl", "Shift", "B"]),
        ("查看下载列表", ["Ctrl", "J"]),
        ("查看历史", ["Ctrl", "H"]),
        ("打开浏览历史记录", ["Ctrl", "H"]),
    ):
        assert keyboard(phrase)[0] == {
            "action": "keyboard_hotkey",
            "keys": keys,
        }
    assert keyboard("进入全屏模式")[0] == {"action": "keyboard_press", "key": "F11"}
    assert keyboard("退出网页全屏模式")[0] == {
        "action": "keyboard_press",
        "key": "F11",
    }
    assert keyboard("删一个字")[0] == {
        "action": "keyboard_press",
        "key": "Backspace",
    }


def test_batch150_clipboard_media_app_annotation_typing_compound_and_looks() -> None:
    """第150批工具层：剪贴板写入口径、音量口语、应用前台、标注收笔、输入限定词与复合连打。"""
    clip = voice_desktop_actions._clipboard_goal
    for phrase, content in (
        ("剪贴板里放一句你好", "你好"),
        ("剪贴板存一句晚安", "晚安"),
        ("剪贴板里放一段文字：测试一下", "测试一下"),
        ("剪贴板里加一句你好", "你好"),
        ("剪贴板添加一段话：明天见", "明天见"),
        ("剪贴板放进去你好", "你好"),
        ("剪贴板里放个你好", "你好"),
        ("剪贴板保存一句你好", "你好"),
        ("把你好贴到剪贴板", "你好"),
        ("把下面这段话贴到剪贴板：测试", "测试"),
        ("贴一句你好到剪贴板", "你好"),
    ):
        assert clip(phrase) == (
            {"action": "clipboard_set", "content": content},
            "好了，复制到剪贴板了。",
        )
    for phrase in (
        "剪贴板里记了啥",
        "剪贴板里贴的啥",
        "剪贴板里保存的啥",
        "剪贴板里面写了些什么",
        "剪贴板里面写了些什么东西",
    ):
        assert clip(phrase) == ({"action": "clipboard_get"}, None)
    assert clip("把这句话贴进剪贴板") is None
    assert clip("清空剪贴板") is None
    assert clip("删除剪贴板内容") is None

    media = voice_desktop_actions._media_key_goal
    for phrase in (
        "声音有点小",
        "声音太低",
        "音量太低了",
        "声音太小听不见",
        "声音大点儿",
        "音量稍微大一点",
        "把音量稍微调大一点",
        "稍微调大音量",
        "大点声呗",
    ):
        assert media(phrase)[0] == {
            "action": "keyboard_press",
            "key": "VolumeUp",
        }
    for phrase in (
        "声音有点大",
        "声音太高了",
        "太吵了",
        "吵死了",
        "声音小点儿",
        "音量稍微小一点",
        "稍微调小音量",
        "小点声吧",
    ):
        assert media(phrase)[0] == {
            "action": "keyboard_press",
            "key": "VolumeDown",
        }
    assert media("太安静了")[0] == {
        "action": "keyboard_press",
        "key": "VolumeUp",
    }
    assert media("声音关了")[0] == {
        "action": "keyboard_press",
        "key": "VolumeMute",
    }
    assert media("恢复声音") == (
        {"action": "keyboard_press", "key": "VolumeMute"},
        "好了，解除静音了。",
    )
    assert media("音量怎么调") is None
    assert media("声音不太对劲") is None

    app = voice_desktop_actions._app_focus_goal
    for phrase, window in (
        ("把记事本切到最前面来", "记事本"),
        ("将记事本调到前台", "记事本"),
        ("将记事本切到前台", "记事本"),
        ("把记事本拉到前面来", "记事本"),
        ("把记事本提到前面来", "记事本"),
        ("把画图窗口调到最前面来", "画图"),
        ("麻烦把计算器调到前面来", "计算器"),
        ("把微信切到最前面来", "微信"),
        ("将微信放到前台", "微信"),
    ):
        assert app(phrase) == (
            {"action": "activate_window", "window": window},
            f"好了，切到{window}了。",
        )
    assert app("关闭计算器") is None
    assert app("退出记事本") is None
    assert app("打开微信吧") is None

    annotation = voice_desktop_actions._annotation_clear_goal
    for phrase in (
        "清除屏幕涂鸦",
        "把画的线擦掉",
        "擦掉圈出来的",
        "清除掉圈出来的",
        "把刚才画的全擦掉",
        "清空画板上的标记",
        "把批注全部清空",
        "关掉屏幕上的画笔",
        "退出涂鸦模式",
        "收起画笔",
        "清空屏幕上的笔迹",
        "清除屏幕上的批注",
        "停掉标注",
        "不画了",
        "别画了",
        "别再画了",
        "不要画了",
    ):
        assert annotation(phrase) == (
            {"action": "overlay_clear"},
            "好了，清除屏幕标注了。",
        )
    assert annotation("打开画笔") is None
    assert annotation("隐藏批注") is None
    assert annotation("结束画图") is None
    assert annotation("别清除标注") is None
    assert annotation("怎么清除标注") is None

    typing = voice_desktop_actions._typing_goal
    assert typing("输入英文：hello world")[0] == {
        "action": "keyboard_type",
        "text": "hello world",
    }
    assert typing("输入英文 hello")[0] == {
        "action": "keyboard_type",
        "text": "hello",
    }
    assert typing("输入一篇文章：你好世界")[0] == {
        "action": "keyboard_type",
        "text": "你好世界",
    }
    assert typing("输入全角标点！@#")[0] == {
        "action": "keyboard_type",
        "text": "！@#",
    }
    assert typing("输入全部大写的hello")[0] == {
        "action": "keyboard_type",
        "text": "HELLO",
    }
    assert typing("输入所有字母大写hello")[0] == {
        "action": "keyboard_type",
        "text": "HELLO",
    }
    assert typing("把你好输入到搜索框里")[0] == {
        "action": "keyboard_type",
        "text": "你好",
    }
    assert typing("在搜索框里输入你好")[0] == {
        "action": "keyboard_type",
        "text": "你好",
    }
    assert typing("输入你好，换行，输入世界") is None
    assert typing("输入你好然后写世界") is None

    compound = voice_desktop_actions._compound_desktop_steps
    repeats = [
        {"action": "keyboard_press", "key": "Enter", "delayMs": 150},
        {"action": "keyboard_press", "key": "Enter", "delayMs": 150},
        {"action": "keyboard_press", "key": "Enter"},
    ]
    for phrase in ("连按三次回车", "连敲三次回车", "按回车三下", "回车按三下"):
        assert compound(phrase) == repeats
    for phrase in (
        "输入你好然后换行输入世界",
        "输入你好，换行，输入世界",
        "输入你好，另起一行，写世界",
        "输入你好后另起一行输入世界",
        "输入你好并换行输入世界",
    ):
        assert compound(phrase) == [
            {"action": "keyboard_type", "text": "你好", "delayMs": 150},
            {"action": "keyboard_press", "key": "Enter", "delayMs": 150},
            {"action": "keyboard_type", "text": "世界"},
        ]
    for phrase in ("输入你好然后写世界", "输入你好再打世界", "输入你好再敲世界"):
        assert compound(phrase) == [
            {"action": "keyboard_type", "text": "你好", "delayMs": 150},
            {"action": "keyboard_type", "text": "世界"},
        ]
    for phrase in ("输入你好，换行", "输入你好，回车", "输入你好，然后按回车"):
        assert compound(phrase) == [
            {"action": "keyboard_type", "text": "你好", "delayMs": 150},
            {"action": "keyboard_press", "key": "Enter"},
        ]
    assert compound("输入你好按Tab输入世界") == [
        {"action": "keyboard_type", "text": "你好", "delayMs": 150},
        {"action": "keyboard_press", "key": "Tab", "delayMs": 150},
        {"action": "keyboard_type", "text": "世界"},
    ]
    assert compound("打开记事本输入你好，然后换行输入世界") == [
        {"action": "launch_app", "name": "记事本", "delayMs": 200},
        {
            "action": "keyboard_type",
            "text": "你好",
            "expectWindow": "记事本",
            "waitWindowMs": 3000,
            "delayMs": 150,
        },
        {"action": "keyboard_press", "key": "Enter", "delayMs": 150},
        {"action": "keyboard_type", "text": "世界"},
    ]

    looks = voice_desktop_actions.looks_like_desktop_command
    for household in (
        "打开空调",
        "关掉洗衣机",
        "把灯打开",
        "把窗帘关上",
        "打开微波炉",
        "打开热水器",
        "关闭路由器",
        "开一下电视",
        "把门关上",
        "把电风扇打开",
        "打开冰箱门",
        "点击率是什么意思",
    ):
        assert looks(household) is False
    for spoken in (
        "把鼠标往上划两格",
        "页面往下拉一点",
        "把窗口贴到屏幕最上面",
        "输入你好，换行，输入世界",
        "连按三次回车",
        "剪贴板里放一句你好",
        "把你好贴到剪贴板",
        "声音有点小",
        "把记事本切到最前面来",
        "将记事本调到前台",
        "撤消上一步",
        "重置页面缩放",
        "回首页",
        "删一个字",
        "打开隐私窗口",
        "别画了",
        "把保存按钮轻轻点一下",
    ):
        assert looks(spoken) is True


def test_batch150_run_desktop_goal_spoken_closure(monkeypatch) -> None:
    """第150批端到端：窗口微调、滚轮口语、快捷键、剪贴板、音量、应用前台、标注、输入与复合连打。"""
    from app.services import agent_security_prefs, mcp_server

    primary = {
        "index": 0,
        "primary": True,
        "x": 0,
        "y": 0,
        "width": 2560,
        "height": 1440,
        "workX": 0,
        "workY": 0,
        "workWidth": 2560,
        "workHeight": 1344,
    }
    secondary = {
        **primary,
        "index": 1,
        "primary": False,
        "x": 2560,
    }
    calls: list[tuple] = []

    async def fake_observe(arguments: dict) -> dict:
        calls.append(
            ("observe", dict(arguments), agent_security_prefs.current_security_principal())
        )
        return _layout_shot(primary, [primary, secondary])

    async def fake_desktop_act(arguments: dict) -> dict:
        calls.append(("act", dict(arguments)))
        if "steps" in arguments:
            return {
                "ok": True,
                "steps": [
                    {
                        "index": index,
                        "action": step["action"],
                        "ok": True,
                        "result": {},
                    }
                    for index, step in enumerate(arguments["steps"], 1)
                ],
            }
        return {"ok": True}

    async def boom_planner(_arguments: dict) -> dict:
        raise AssertionError("确定性口语不应交给快判规划模型")

    monkeypatch.setattr(mcp_server, "_tool_desktop_observe", fake_observe)
    monkeypatch.setattr(mcp_server, "_tool_desktop_act", fake_desktop_act)
    monkeypatch.setattr(mcp_server, "_tool_desktop_run_goal", boom_planner)

    reply = asyncio.run(
        voice_desktop_actions.run_desktop_goal("把窗口贴到屏幕最上面", user_id=_USER)
    )
    assert reply == "好了，把窗口贴到屏幕顶部了。"
    assert calls[-1] == ("act", {"action": "move_window", "anchor": "top"})

    reply = asyncio.run(
        voice_desktop_actions.run_desktop_goal("窗口宽度加宽100像素", user_id=_USER)
    )
    assert reply == "好了，把窗口宽度增加了100像素。"
    assert calls[-1] == ("act", {"action": "move_window", "dw": 100})

    reply = asyncio.run(
        voice_desktop_actions.run_desktop_goal("把窗口从主屏切到副屏", user_id=_USER)
    )
    assert reply == "好了，把窗口移到副屏了。"
    assert calls[-1] == (
        "act",
        {"action": "move_window", "displayIndex": 1},
    )

    reply = asyncio.run(
        voice_desktop_actions.run_desktop_goal("往下划两格", user_id=_USER)
    )
    assert reply == "好了，滚轮往下滚了2格。"
    assert calls[-1] == (
        "act",
        {"action": "mouse_scroll", "deltaX": 0, "deltaY": -2},
    )

    reply = asyncio.run(
        voice_desktop_actions.run_desktop_goal("整页往上翻", user_id=_USER)
    )
    assert reply == "好了，滚轮往上滚了6格。"
    assert calls[-1] == (
        "act",
        {"action": "mouse_scroll", "deltaX": 0, "deltaY": 6},
    )

    reply = asyncio.run(
        voice_desktop_actions.run_desktop_goal("撤消上一步", user_id=_USER)
    )
    assert reply.startswith("好了")
    assert calls[-1] == (
        "act",
        {"action": "keyboard_hotkey", "keys": ["Ctrl", "Z"]},
    )

    reply = asyncio.run(
        voice_desktop_actions.run_desktop_goal("重置页面缩放", user_id=_USER)
    )
    assert reply.startswith("好了")
    assert calls[-1] == (
        "act",
        {"action": "keyboard_hotkey", "keys": ["Ctrl", "0"]},
    )

    reply = asyncio.run(
        voice_desktop_actions.run_desktop_goal("打开隐私窗口", user_id=_USER)
    )
    assert reply.startswith("好了")
    assert calls[-1] == (
        "act",
        {"action": "keyboard_hotkey", "keys": ["Ctrl", "Shift", "N"]},
    )

    reply = asyncio.run(
        voice_desktop_actions.run_desktop_goal("进入全屏模式", user_id=_USER)
    )
    assert reply.startswith("好了")
    assert calls[-1] == ("act", {"action": "keyboard_press", "key": "F11"})

    reply = asyncio.run(
        voice_desktop_actions.run_desktop_goal("删一个字", user_id=_USER)
    )
    assert reply.startswith("好了")
    assert calls[-1] == ("act", {"action": "keyboard_press", "key": "Backspace"})

    reply = asyncio.run(
        voice_desktop_actions.run_desktop_goal("剪贴板里放一句你好", user_id=_USER)
    )
    assert reply == "好了，复制到剪贴板了。"
    assert calls[-1] == (
        "act",
        {"action": "clipboard_set", "content": "你好"},
    )

    reply = asyncio.run(
        voice_desktop_actions.run_desktop_goal("声音有点小", user_id=_USER)
    )
    assert reply == "好了，音量加了一格。"
    assert calls[-1] == (
        "act",
        {"action": "keyboard_press", "key": "VolumeUp"},
    )

    reply = asyncio.run(
        voice_desktop_actions.run_desktop_goal("太吵了", user_id=_USER)
    )
    assert reply == "好了，音量减了一格。"
    assert calls[-1] == (
        "act",
        {"action": "keyboard_press", "key": "VolumeDown"},
    )

    reply = asyncio.run(
        voice_desktop_actions.run_desktop_goal("把记事本切到最前面来", user_id=_USER)
    )
    assert reply == "好了，切到记事本了。"
    assert calls[-1] == (
        "act",
        {"action": "activate_window", "window": "记事本"},
    )

    reply = asyncio.run(
        voice_desktop_actions.run_desktop_goal("别画了", user_id=_USER)
    )
    assert reply == "好了，清除屏幕标注了。"
    assert calls[-1] == ("act", {"action": "overlay_clear"})

    reply = asyncio.run(
        voice_desktop_actions.run_desktop_goal("输入英文：hello world", user_id=_USER)
    )
    assert reply == "好了，输入好了。"
    assert calls[-1] == (
        "act",
        {"action": "keyboard_type", "text": "hello world"},
    )

    reply = asyncio.run(
        voice_desktop_actions.run_desktop_goal("输入所有字母大写hello", user_id=_USER)
    )
    assert reply == "好了，输入好了。"
    assert calls[-1] == ("act", {"action": "keyboard_type", "text": "HELLO"})

    reply = asyncio.run(
        voice_desktop_actions.run_desktop_goal("输入全角标点！@#", user_id=_USER)
    )
    assert reply == "好了，输入好了。"
    assert calls[-1] == ("act", {"action": "keyboard_type", "text": "！@#"})

    reply = asyncio.run(
        voice_desktop_actions.run_desktop_goal("输入你好，换行，输入世界", user_id=_USER)
    )
    assert reply.startswith("好了")
    assert calls[-1] == (
        "act",
        {
            "steps": [
                {"action": "keyboard_type", "text": "你好", "delayMs": 150},
                {"action": "keyboard_press", "key": "Enter", "delayMs": 150},
                {"action": "keyboard_type", "text": "世界"},
            ]
        },
    )

    reply = asyncio.run(
        voice_desktop_actions.run_desktop_goal("连按三次回车", user_id=_USER)
    )
    assert reply.startswith("好了")
    assert calls[-1] == (
        "act",
        {
            "steps": [
                {"action": "keyboard_press", "key": "Enter", "delayMs": 150},
                {"action": "keyboard_press", "key": "Enter", "delayMs": 150},
                {"action": "keyboard_press", "key": "Enter"},
            ]
        },
    )

    reply = asyncio.run(
        voice_desktop_actions.run_desktop_goal(
            "打开记事本输入你好，然后换行输入世界", user_id=_USER
        )
    )
    assert reply.startswith("好了")
    assert calls[-1] == (
        "act",
        {
            "steps": [
                {"action": "launch_app", "name": "记事本", "delayMs": 200},
                {
                    "action": "keyboard_type",
                    "text": "你好",
                    "expectWindow": "记事本",
                    "waitWindowMs": 3000,
                    "delayMs": 150,
                },
                {"action": "keyboard_press", "key": "Enter", "delayMs": 150},
                {"action": "keyboard_type", "text": "世界"},
            ]
        },
    )


def test_batch151_media_clarification_and_typing_search() -> None:
    """第151批：媒体状态口语、无方向滚轮澄清与搜索框键入前置词。"""
    media = voice_desktop_actions._media_key_goal
    looks = voice_desktop_actions.looks_like_desktop_command

    for phrase in ("太安静了", "太安静", "太小声了"):
        assert media(phrase) == (
            {"action": "keyboard_press", "key": "VolumeUp"},
            "好了，音量加了一格。",
        )
        assert looks(phrase) is True
    for phrase in ("声音关了", "把声音关了", "把系统声音关掉"):
        assert media(phrase) == (
            {"action": "keyboard_press", "key": "VolumeMute"},
            "好了，切换静音了。",
        )
        assert looks(phrase) is True
    for phrase in ("恢复声音", "把声音打开", "打开声音", "声音打开", "声音开一下"):
        assert media(phrase) == (
            {"action": "keyboard_press", "key": "VolumeMute"},
            "好了，解除静音了。",
        )
        assert looks(phrase) is True
    assert media("音量怎么调") is None
    assert media("声音不太对劲") is None

    clarify = voice_desktop_actions._desktop_clarification_goal
    expected_clarify = "你是想往上还是往下滚？说“往上滚两格”或者“往下滚两格”就行。"
    for phrase in (
        "轻轻拉一下页面",
        "拉一下页面",
        "把页面拉一下",
        "页面动一下",
        "页面滚一下",
        "页面滑一下",
        "帮我轻轻拉一下页面",
        "帮我把页面轻轻拉一下",
    ):
        assert clarify(phrase) == expected_clarify
        assert looks(phrase) is True
        assert voice_desktop_actions._mouse_wheel_goal(phrase) is None
        assert voice_desktop_actions._deterministic_screen_free_goal(phrase) is True
        assert voice_desktop_actions._needs_visual_action_observation(phrase) is False
    assert clarify("把网页轻轻往上拉一点") is None
    assert voice_desktop_actions._mouse_wheel_goal("把网页轻轻往上拉一点") == (
        0,
        1,
        "上",
        1,
    )
    assert clarify("滚一下") is None
    assert clarify("安静一点") is None
    assert looks("打开空调") is False

    typing = voice_desktop_actions._typing_goal
    for phrase, text in (
        ("搜索框里输入你好", "你好"),
        ("往搜索框里输入你好", "你好"),
        ("到搜索框里输入你好", "你好"),
        ("在搜索框里打你好", "你好"),
        ("搜索框里输入春天", "春天"),
        ("帮我在搜索框里输入你好", "你好"),
    ):
        assert typing(phrase) == (
            {"action": "keyboard_type", "text": text},
            "好了，输入好了。",
        )
    assert typing("在搜索框输入春天") is None
    assert typing("在输入框里输入你好") is None
    assert typing("在搜索框里打印") is None


def test_batch151_compound_repeated_keys_and_keyboard_aliases() -> None:
    """第151批：键入后连续按同一键的复合口令不再把“按两次/连按三次”吞成正文。"""
    compound = voice_desktop_actions._compound_desktop_steps

    def typed_then_keys(count: int) -> list[dict]:
        steps: list[dict] = [
            {"action": "keyboard_type", "text": "你好", "delayMs": 150}
        ]
        for index in range(count):
            step: dict = {"action": "keyboard_press", "key": "Enter"}
            if index < count - 1:
                step["delayMs"] = 150
            steps.append(step)
        return steps

    for phrase in (
        "输入你好后按两次回车",
        "输入你好后按两下回车",
        "输入你好按两次回车",
        "输入你好然后按两下回车",
        "输入你好完成后按两次回车",
    ):
        steps = compound(phrase)
        assert steps == typed_then_keys(2)
        assert all(
            "按两" not in str(step.get("text") or "")
            and "连按" not in str(step.get("text") or "")
            for step in steps or []
        )
    for phrase in ("输入你好按三下回车", "输入你好然后连按三次回车"):
        steps = compound(phrase)
        assert steps == typed_then_keys(3)
        assert all(
            "按三" not in str(step.get("text") or "")
            and "连按" not in str(step.get("text") or "")
            for step in steps or []
        )

    expected_tab = [
        {"action": "keyboard_type", "text": "你好", "delayMs": 150},
        {"action": "keyboard_press", "key": "Tab", "delayMs": 150},
        {"action": "keyboard_press", "key": "Tab", "delayMs": 150},
        {"action": "keyboard_type", "text": "世界"},
    ]
    assert compound("输入你好，然后按两下Tab，再输入世界") == expected_tab
    assert compound("输入你好后按两次Tab输入世界") == expected_tab
    assert compound("输入你好按Tab输入世界") == [
        {"action": "keyboard_type", "text": "你好", "delayMs": 150},
        {"action": "keyboard_press", "key": "Tab", "delayMs": 150},
        {"action": "keyboard_type", "text": "世界"},
    ]
    assert compound("输入你好按一下回车") == [
        {"action": "keyboard_type", "text": "你好", "delayMs": 150},
        {"action": "keyboard_press", "key": "Enter"},
    ]
    assert compound("输入你好按四次回车") is None
    assert compound("输入你好按四下回车") is None
    assert compound("输入你好按四次Tab输入世界") is None
    assert compound("连按四下回车") is None

    shortcut = voice_desktop_actions._keyboard_shortcut_goal
    for phrase in (
        "撤销刚才那一步",
        "撤销刚才那步",
        "撤销刚才那一步操作",
        "撤销刚才那步操作",
    ):
        assert shortcut(phrase) == (
            {"action": "keyboard_hotkey", "keys": ["Ctrl", "Z"]},
            "好了，撤销了。",
        )
    for phrase in (
        "恢复刚才关掉的标签页",
        "恢复刚才关的标签页",
        "恢复刚才关闭的标签页",
        "把刚才关掉的网页打开",
        "把刚才关的网页打开",
        "把刚才关闭的网页打开",
        "重新打开刚才关掉的标签页",
        "重新打开刚才关的标签页",
        "重新打开刚才关闭的网页",
        "重新打开刚才关掉的网页",
        "重新打开刚关掉的标签页",
        "重新打开刚关闭的标签页",
        "重新打开刚关掉的网页",
    ):
        assert shortcut(phrase) == (
            {"action": "keyboard_hotkey", "keys": ["Ctrl", "Shift", "T"]},
            "好了，重新打开标签页了。",
        )
    assert voice_desktop_actions.looks_like_desktop_command("轻轻拉一下页面") is True
    assert voice_desktop_actions.looks_like_desktop_command("撤销刚才那一步") is True
    assert voice_desktop_actions.looks_like_desktop_command("恢复刚才关掉的标签页") is True


def test_batch151_run_desktop_goal_spoken_closure(monkeypatch) -> None:
    """第151批端到端：反问澄清不碰桌面工具，其余口语按既有确定性动作闭环。"""
    from app.services import mcp_server

    calls: list[tuple] = []

    async def fake_desktop_act(arguments: dict) -> dict:
        calls.append(("act", dict(arguments)))
        if "steps" in arguments:
            return {
                "ok": True,
                "steps": [
                    {
                        "index": index,
                        "action": step["action"],
                        "ok": True,
                        "result": {},
                    }
                    for index, step in enumerate(arguments["steps"], 1)
                ],
            }
        return {"ok": True}

    async def boom_planner(_arguments: dict) -> dict:
        raise AssertionError("确定性口语不应交给快判规划模型")

    async def boom_observe(_arguments: dict) -> dict:
        raise AssertionError("确定性口语不应先读屏")

    monkeypatch.setattr(mcp_server, "_tool_desktop_act", fake_desktop_act)
    monkeypatch.setattr(mcp_server, "_tool_desktop_run_goal", boom_planner)
    monkeypatch.setattr(mcp_server, "_tool_desktop_observe", boom_observe)

    reply = asyncio.run(
        voice_desktop_actions.run_desktop_goal("轻轻拉一下页面", user_id=_USER)
    )
    assert reply == "你是想往上还是往下滚？说“往上滚两格”或者“往下滚两格”就行。"
    assert calls == []

    reply = asyncio.run(
        voice_desktop_actions.run_desktop_goal("太安静了", user_id=_USER)
    )
    assert reply == "好了，音量加了一格。"
    assert calls[-1] == (
        "act",
        {"action": "keyboard_press", "key": "VolumeUp"},
    )

    reply = asyncio.run(
        voice_desktop_actions.run_desktop_goal("恢复声音", user_id=_USER)
    )
    assert reply == "好了，解除静音了。"
    assert calls[-1] == (
        "act",
        {"action": "keyboard_press", "key": "VolumeMute"},
    )

    reply = asyncio.run(
        voice_desktop_actions.run_desktop_goal("往搜索框里输入你好", user_id=_USER)
    )
    assert reply == "好了，输入好了。"
    assert calls[-1] == (
        "act",
        {"action": "keyboard_type", "text": "你好"},
    )

    reply = asyncio.run(
        voice_desktop_actions.run_desktop_goal(
            "输入你好然后连按三次回车", user_id=_USER
        )
    )
    assert reply.startswith("好了")
    assert calls[-1] == (
        "act",
        {
            "steps": [
                {"action": "keyboard_type", "text": "你好", "delayMs": 150},
                {"action": "keyboard_press", "key": "Enter", "delayMs": 150},
                {"action": "keyboard_press", "key": "Enter", "delayMs": 150},
                {"action": "keyboard_press", "key": "Enter"},
            ]
        },
    )

    reply = asyncio.run(
        voice_desktop_actions.run_desktop_goal("恢复刚才关掉的标签页", user_id=_USER)
    )
    assert reply == "好了，重新打开标签页了。"
    assert calls[-1] == (
        "act",
        {"action": "keyboard_hotkey", "keys": ["Ctrl", "Shift", "T"]},
    )



def test_batch152_spoken_media_keyboard_app_aliases() -> None:
    """第152批：媒体状态口语、标签页/复制粘贴快捷键、调出应用口语原位补齐，旧边界保持。"""
    media = voice_desktop_actions._media_key_goal
    for goal in ("太大声了", "声音太吵了", "关小声音"):
        action, _reply = media(goal)
        assert action == {"action": "keyboard_press", "key": "VolumeDown"}
    for goal in ("开大声音", "声音调大一点"):
        action, _reply = media(goal)
        assert action == {"action": "keyboard_press", "key": "VolumeUp"}
    for goal in (
        "恢复音量",
        "音量恢复",
        "解除静音模式",
        "静音模式关掉",
        "把静音模式关掉",
        "关闭静音模式",
        "关掉静音模式",
        "声音调回正常",
        "声音恢复正常",
    ):
        action, reply = media(goal)
        assert action == {"action": "keyboard_press", "key": "VolumeMute"}
        assert reply == "好了，解除静音了。"
    assert media("恢复静音") is None

    shortcut = voice_desktop_actions._keyboard_shortcut_goal
    expected_hotkeys = {
        "复制这段文字": ["Ctrl", "C"],
        "把这段复制下来": ["Ctrl", "C"],
        "把页面关掉": ["Ctrl", "W"],
        "把这个网页关了": ["Ctrl", "W"],
        "关掉当前网页": ["Ctrl", "W"],
        "新开一页": ["Ctrl", "T"],
        "新开一个网页": ["Ctrl", "T"],
        "再开一个网页": ["Ctrl", "T"],
        "重新打开刚才关掉的页面": ["Ctrl", "Shift", "T"],
        "恢复刚才关掉的页面": ["Ctrl", "Shift", "T"],
        "把刚才关掉的页面打开": ["Ctrl", "Shift", "T"],
        "回退一页": ["Alt", "Left"],
        "粘贴刚才复制的": ["Ctrl", "V"],
        "把我刚复制的内容粘过来": ["Ctrl", "V"],
        "把刚复制的内容粘贴出来": ["Ctrl", "V"],
        "把刚复制的贴到输入框": ["Ctrl", "V"],
    }
    for goal, keys in expected_hotkeys.items():
        parsed = shortcut(goal)
        assert parsed is not None, goal
        assert parsed[0] == {"action": "keyboard_hotkey", "keys": keys}, goal
        assert parsed[1].startswith("好了"), goal
    assert shortcut("回退一下") == (
        {"action": "keyboard_press", "key": "Backspace"},
        "好了，按了退格键。",
    )

    focus = voice_desktop_actions._app_focus_goal
    assert focus("调出记事本") == (
        {"action": "launch_app", "name": "记事本"},
        "好了，打开记事本了。",
    )
    assert focus("调出计算器") == (
        {"action": "launch_app", "name": "计算器"},
        "好了，打开计算器了。",
    )
    assert focus("显示记事本窗口") == (
        {"action": "activate_window", "window": "记事本"},
        "好了，切到记事本了。",
    )
    assert focus("显示微信") is None
    assert focus("显示微信窗口") is None
    assert focus("调出微信") is None
    assert focus("调出任务管理器") is None
    assert shortcut("调出任务管理器") == (
        {"action": "keyboard_hotkey", "keys": ["Ctrl", "Shift", "Esc"]},
        "好了，打开任务管理器了。",
    )


def test_batch152_spoken_typing_compound_clarify_and_mouse_anchor() -> None:
    """第152批：大小写后缀、复合键后置次数与“再输”简写、无方向滚轮澄清、鼠标锚点回归。"""
    typing = voice_desktop_actions._typing_goal
    for goal, text in (
        ("输入hello全大写", "HELLO"),
        ("输入hello全部大写", "HELLO"),
        ("输入abc大写", "ABC"),
        ("输入ABC小写", "abc"),
        ("输入hello全小写", "hello"),
        ("输入Hello全部小写", "hello"),
        ("把hello全部大写输入", "HELLO"),
    ):
        assert typing(goal) == (
            {"action": "keyboard_type", "text": text},
            "好了，输入好了。",
        ), goal
    assert typing("输入你好大写") == (
        {"action": "keyboard_type", "text": "你好大写"},
        "好了，输入好了。",
    )
    assert typing("输入大写") == (
        {"action": "keyboard_type", "text": "大写"},
        "好了，输入好了。",
    )

    def type_then_keys(text: str, key: str, count: int) -> list[dict]:
        steps: list[dict] = [
            {"action": "keyboard_type", "text": text, "delayMs": 150}
        ]
        for index in range(count):
            step = {"action": "keyboard_press", "key": key}
            if index != count - 1:
                step["delayMs"] = 150
            steps.append(step)
        return steps

    compound = voice_desktop_actions._compound_desktop_steps
    for goal in (
        "输入你好然后回车三次",
        "输入你好按回车三次",
        "输入你好按回车三下",
        "输入你好然后按回车键三下",
    ):
        assert compound(goal) == type_then_keys("你好", "Enter", 3), goal
    for goal in ("输入你好，回车两次", "输入你好回车两次"):
        assert compound(goal) == type_then_keys("你好", "Enter", 2), goal
    assert compound("输入你好按空格三下") == type_then_keys("你好", "Space", 3)
    assert compound("输入hello全大写再输世界") == [
        {"action": "keyboard_type", "text": "HELLO", "delayMs": 150},
        {"action": "keyboard_type", "text": "世界"},
    ]
    assert compound("输入你好再输世界") == [
        {"action": "keyboard_type", "text": "你好", "delayMs": 150},
        {"action": "keyboard_type", "text": "世界"},
    ]
    for goal in ("输入你好回车四次", "输入你好按回车四次", "输入你好按空格四次"):
        assert compound(goal) is None, goal

    clarify = voice_desktop_actions._desktop_clarification_goal
    expected_clarify = "你是想往上还是往下滚？说“往上滚两格”或者“往下滚两格”就行。"
    for goal in ("轻轻滚一下", "把这页翻一下", "轻轻推一下页面"):
        assert clarify(goal) == expected_clarify, goal
    for goal in ("滚一下", "轻轻翻一下", "页面晃一下"):
        assert clarify(goal) is None, goal

    anchor = voice_desktop_actions._mouse_position_anchor
    click = voice_desktop_actions._mouse_position_click_after_anchor
    for goal, expected_anchor, expected_click in (
        ("点一下屏幕中间", "中间", ("left", 1)),
        ("点击屏幕正中心", "中间", ("left", 1)),
        ("双击屏幕中间", "中间", ("left", 2)),
        ("右键点击屏幕中间", "中间", ("right", 1)),
        ("在屏幕中间双击", "中间", ("left", 2)),
        ("在屏幕正中间右键点一下", "中间", ("right", 1)),
        ("点一下屏幕最上面", "上边", ("left", 1)),
        ("点两下屏幕左边", "左边", ("left", 2)),
        ("点一下屏幕右下角", "右下", ("left", 1)),
        ("点击左边屏幕右边", "右边", ("left", 1)),
    ):
        found = anchor(goal)
        assert found == expected_anchor, goal
        assert click(goal, found) == expected_click, goal


def test_batch152_run_desktop_goal_spoken_closure(monkeypatch) -> None:
    """第152批端到端：新增口语走向既有桌面工具，复合简写不被单次键入误吞。"""
    from app.services import mcp_server

    calls: list[tuple] = []

    async def fake_desktop_act(arguments: dict) -> dict:
        calls.append(("act", dict(arguments)))
        if "steps" in arguments:
            return {
                "ok": True,
                "steps": [
                    {"index": index, "action": step["action"], "ok": True, "result": {}}
                    for index, step in enumerate(arguments["steps"], 1)
                ],
            }
        return {"ok": True}

    async def fake_desktop_observe(arguments: dict) -> dict:
        calls.append(("observe", dict(arguments)))
        return {"ok": True}

    async def boom_planner(_arguments: dict) -> dict:
        raise AssertionError("确定性口语不应交给快判规划模型")

    monkeypatch.setattr(mcp_server, "_tool_desktop_act", fake_desktop_act)
    monkeypatch.setattr(mcp_server, "_tool_desktop_observe", fake_desktop_observe)
    monkeypatch.setattr(mcp_server, "_tool_desktop_run_goal", boom_planner)

    reply = asyncio.run(
        voice_desktop_actions.run_desktop_goal("把这页翻一下", user_id=_USER)
    )
    assert reply == "你是想往上还是往下滚？说“往上滚两格”或者“往下滚两格”就行。"
    assert calls == []

    reply = asyncio.run(voice_desktop_actions.run_desktop_goal("太大声了", user_id=_USER))
    assert reply == "好了，音量减了一格。"
    assert calls[-1] == ("act", {"action": "keyboard_press", "key": "VolumeDown"})

    reply = asyncio.run(voice_desktop_actions.run_desktop_goal("恢复音量", user_id=_USER))
    assert reply == "好了，解除静音了。"
    assert calls[-1] == ("act", {"action": "keyboard_press", "key": "VolumeMute"})

    reply = asyncio.run(
        voice_desktop_actions.run_desktop_goal("输入hello全大写", user_id=_USER)
    )
    assert reply == "好了，输入好了。"
    assert calls[-1] == ("act", {"action": "keyboard_type", "text": "HELLO"})

    reply = asyncio.run(
        voice_desktop_actions.run_desktop_goal("把hello全部大写输入", user_id=_USER)
    )
    assert reply == "好了，输入好了。"
    assert calls[-1] == ("act", {"action": "keyboard_type", "text": "HELLO"})

    reply = asyncio.run(
        voice_desktop_actions.run_desktop_goal("输入hello全大写再输世界", user_id=_USER)
    )
    assert reply.startswith("好了")
    assert calls[-1] == (
        "act",
        {
            "steps": [
                {"action": "keyboard_type", "text": "HELLO", "delayMs": 150},
                {"action": "keyboard_type", "text": "世界"},
            ]
        },
    )

    reply = asyncio.run(
        voice_desktop_actions.run_desktop_goal("粘贴刚才复制的", user_id=_USER)
    )
    assert reply == "好了，粘贴了。"
    assert calls[-1] == ("act", {"action": "keyboard_hotkey", "keys": ["Ctrl", "V"]})

    reply = asyncio.run(
        voice_desktop_actions.run_desktop_goal("把页面关掉", user_id=_USER)
    )
    assert reply == "好了，关闭当前标签页了。"
    assert calls[-1] == ("act", {"action": "keyboard_hotkey", "keys": ["Ctrl", "W"]})

    reply = asyncio.run(
        voice_desktop_actions.run_desktop_goal("调出记事本", user_id=_USER)
    )
    assert reply == "好了，打开记事本了。"
    assert calls[-1] == ("act", {"action": "launch_app", "name": "记事本"})


def test_batch153_spoken_media_clipboard_annotation_and_shortcuts() -> None:
    """第153批：媒体/快捷键/窗口/鼠标滚轮/剪贴板/标注新增口语走既有动作，旧边界保持。"""
    media = voice_desktop_actions._media_key_goal
    for goal in (
        "音量高了",
        "声音高了",
        "音量太大",
        "声音变得好大",
    ):
        action, reply = media(goal)
        assert action == {"action": "keyboard_press", "key": "VolumeDown"}, goal
        assert reply == "好了，音量减了一格。", goal
    for goal in ("声音低了", "声音太低了", "音量太小", "声音怎么这么小"):
        action, reply = media(goal)
        assert action == {"action": "keyboard_press", "key": "VolumeUp"}, goal
        assert reply == "好了，音量加了一格。", goal
    for goal in (
        "退出静音",
        "关闭静音",
        "把静音取消",
        "取消静音模式",
        "解除静音状态",
        "恢复原来的音量",
        "把音量调回正常",
        "声音回到正常",
        "声音调到正常",
    ):
        action, reply = media(goal)
        assert action == {"action": "keyboard_press", "key": "VolumeMute"}, goal
        assert reply == "好了，解除静音了。", goal
    for goal in ("恢复静音", "音量怎么调", "声音不太对劲"):
        assert media(goal) is None, goal

    shortcut = voice_desktop_actions._keyboard_shortcut_goal
    expected = {
        "打开一个新标签页": ("keyboard_hotkey", ["Ctrl", "T"]),
        "新建一个网页": ("keyboard_hotkey", ["Ctrl", "T"]),
        "开个新标签页": ("keyboard_hotkey", ["Ctrl", "T"]),
        "打开一个新的网页": ("keyboard_hotkey", ["Ctrl", "T"]),
        "把这个标签页关掉": ("keyboard_hotkey", ["Ctrl", "W"]),
        "把当前标签页关了": ("keyboard_hotkey", ["Ctrl", "W"]),
        "粘贴刚刚复制的": ("keyboard_hotkey", ["Ctrl", "V"]),
        "把刚才复制的粘贴到这里": ("keyboard_hotkey", ["Ctrl", "V"]),
        "撤销刚才的输入": ("keyboard_hotkey", ["Ctrl", "Z"]),
        "撤销上一步操作": ("keyboard_hotkey", ["Ctrl", "Z"]),
        "全选文字": ("keyboard_hotkey", ["Ctrl", "A"]),
        "选中全部内容": ("keyboard_hotkey", ["Ctrl", "A"]),
        "查找文字": ("keyboard_hotkey", ["Ctrl", "F"]),
        "在页面中查找": ("keyboard_hotkey", ["Ctrl", "F"]),
        "返回下一页": ("keyboard_hotkey", ["Alt", "Right"]),
        "回到上一个窗口": ("keyboard_hotkey", ["Alt", "Shift", "Tab"]),
        "回到刚才的窗口": ("keyboard_hotkey", ["Alt", "Shift", "Tab"]),
        "切回刚才那个窗口": ("keyboard_hotkey", ["Alt", "Shift", "Tab"]),
        "重新加载网页": ("keyboard_press", "F5"),
        "重载页面": ("keyboard_press", "F5"),
        "返回页面顶部": ("keyboard_press", "Home"),
        "回页面顶部": ("keyboard_press", "Home"),
        "返回页面底部": ("keyboard_press", "End"),
        "回页面底部": ("keyboard_press", "End"),
        "跳到最底部": ("keyboard_press", "End"),
    }
    for goal, (action, value) in expected.items():
        parsed = shortcut(goal)
        assert parsed is not None, goal
        if action == "keyboard_hotkey":
            assert parsed[0] == {"action": "keyboard_hotkey", "keys": value}, goal
        else:
            assert parsed[0] == {"action": "keyboard_press", "key": value}, goal
        assert parsed[1].startswith("好了"), goal
    assert shortcut("回退一下") == (
        {"action": "keyboard_press", "key": "Backspace"},
        "好了，按了退格键。",
    )
    assert shortcut("请把这个复制一下") is None
    assert shortcut("复制全文") is None

    window = voice_desktop_actions._window_move_goal
    assert window("窗口置中") == (
        {"action": "move_window", "center": True},
        "好了，把窗口居中了。",
    )
    assert window("窗口占满屏幕") == (
        {"action": "maximize_window"},
        "好了，把当前窗口最大化了。",
    )

    anchor = voice_desktop_actions._mouse_position_anchor
    assert anchor("鼠标放屏幕中间") == "中间"
    assert anchor("点一下屏幕中间") == "中间"
    wheel = voice_desktop_actions._mouse_wheel_goal
    for goal in ("滚轮往下滚一些", "往下滚一截", "往下滚一段", "滚轮往下滚一会儿"):
        assert wheel(goal) == (0, -1, "下", 1), goal
    assert wheel("滚一下") is None

    clipboard = voice_desktop_actions._clipboard_goal
    for goal in (
        "看看剪贴板里有什么",
        "瞧一眼剪贴板",
        "帮我读一下剪贴板",
        "读读刚才复制的",
        "读一下刚才复制的东西",
        "刚才复制的是什么",
    ):
        assert clipboard(goal) == ({"action": "clipboard_get"}, None), goal
    expected_clipboard = {
        "帮我把你好记到剪贴板": "你好",
        "记到剪贴板：你好": "你好",
        "剪贴板记一下：你好": "你好",
        "往剪贴板里加一句你好": "你好",
        "把你好放进剪贴板": "你好",
        "往剪贴板里写个你好": "你好",
    }
    for goal, content in expected_clipboard.items():
        assert clipboard(goal) == (
            {"action": "clipboard_set", "content": content},
            "好了，复制到剪贴板了。",
        ), goal

    clear = voice_desktop_actions._annotation_clear_goal
    for goal in (
        "取消批注",
        "撤销标注",
        "撤销刚才的标注",
        "把刚才画的撤回",
        "别标了",
        "别再标了",
        "不要标注了",
        "清除刚才画的",
        "关闭批注模式",
        "把圈出来的去掉",
        "擦掉这个圈",
        "清除红框",
        "把红框擦掉",
    ):
        assert clear(goal) == (
            {"action": "overlay_clear"},
            "好了，清除屏幕标注了。",
        ), goal
    assert clear("别清除标注") is None


def test_batch153_typing_case_punctuation_compound_copy() -> None:
    """第153批：英文大小写后缀、标点词映射、复合键上限扩到五步与“复制全文”两步。"""
    typing = voice_desktop_actions._typing_goal
    expected_typing = {
        "输入hello首字母大写": "Hello",
        "输入hello每个单词首字母大写": "Hello",
        "输入hello单词首字母大写": "Hello",
        "输入hello world每个单词首字母大写": "Hello World",
        "输入hello world首字母大写": "Hello world",
        "输入Hello World首字母小写": "hello World",
        "输入Hello World每个单词首字母小写": "hello world",
        "输入你好Hello首字母小写": "你好hello",
        "输入hello变成大写": "HELLO",
        "输入hello改成大写": "HELLO",
        "输入hello转成大写": "HELLO",
        "输入hello切换成大写": "HELLO",
        "输入hello世界变成大写": "HELLO世界",
        "输入hello全大写字母": "HELLO",
        "输入hello全大写形式": "HELLO",
        "输入hello变成小写": "hello",
        "输入123abc首字母大写": "123Abc",
        "把hello变成大写输入": "HELLO",
        "把hello改成大写输入": "HELLO",
        "把hello转成大写输入": "HELLO",
        "把hello world每个单词首字母大写输入": "Hello World",
        "输入逗号": "，",
        "输入一个逗号": "，",
        "输入中文逗号": "，",
        "输入英文逗号": ",",
        "输入句号": "。",
        "输入感叹号": "！",
        "输入问号": "？",
        "输入分号": "；",
        "输入冒号": "：",
        "输入顿号": "、",
        "输入左括号": "（",
        "输入右括号": "）",
        "输入斜杠": "/",
        "输入反斜杠": "\\",
        "输入百分号": "%",
        "输入美元符号": "$",
        "输入标点逗号": "，",
        "输入“逗号”": "逗号",
        "输入你好。": "你好",
    }
    for goal, text in expected_typing.items():
        assert typing(goal) == (
            {"action": "keyboard_type", "text": text},
            "好了，输入好了。",
        ), goal
    for goal, text in (("输入大写", "大写"), ("输入你好大写", "你好大写")):
        assert typing(goal) == (
            {"action": "keyboard_type", "text": text},
            "好了，输入好了。",
        ), goal
    assert typing("输入空格") is None

    compound = voice_desktop_actions._compound_desktop_steps

    def type_then_keys(text: str, key: str, count: int) -> list[dict]:
        steps: list[dict] = [
            {"action": "keyboard_type", "text": text, "delayMs": 150}
        ]
        for index in range(count):
            step = {"action": "keyboard_press", "key": key}
            if index != count - 1:
                step["delayMs"] = 150
            steps.append(step)
        return steps

    expected_five_steps = [
        {"action": "keyboard_type", "text": "你好", "delayMs": 150},
        {"action": "keyboard_press", "key": "Enter", "delayMs": 150},
        {"action": "keyboard_press", "key": "Enter", "delayMs": 150},
        {"action": "keyboard_press", "key": "Enter", "delayMs": 150},
        {"action": "keyboard_type", "text": "世界"},
    ]
    for goal in (
        "输入你好按回车三下再输入世界",
        "输入你好按三次回车再输入世界",
        "输入你好回车三下再输世界",
        "输入你好按回车三次然后输入世界",
        "输入你好按回车三下再输世界",
    ):
        assert compound(goal) == expected_five_steps, goal
    assert compound("输入你好按空格两下再输入世界") == [
        {"action": "keyboard_type", "text": "你好", "delayMs": 150},
        {"action": "keyboard_press", "key": "Space", "delayMs": 150},
        {"action": "keyboard_press", "key": "Space", "delayMs": 150},
        {"action": "keyboard_type", "text": "世界"},
    ]
    assert compound("输入hello全大写按两次Tab再输入世界") == [
        {"action": "keyboard_type", "text": "HELLO", "delayMs": 150},
        {"action": "keyboard_press", "key": "Tab", "delayMs": 150},
        {"action": "keyboard_press", "key": "Tab", "delayMs": 150},
        {"action": "keyboard_type", "text": "世界"},
    ]
    for goal in (
        "输入你好回车四次",
        "输入你好按回车四次",
        "输入你好按空格四次",
        "输入你好按回车四下再输入世界",
    ):
        assert compound(goal) is None, goal
    copy_all_steps = [
        {"action": "keyboard_hotkey", "keys": ["Ctrl", "A"], "delayMs": 150},
        {"action": "keyboard_hotkey", "keys": ["Ctrl", "C"]},
    ]
    for goal in (
        "复制全文",
        "复制整页",
        "把整页复制下来",
        "复制所有文字",
        "复制所有文本",
        "把全文复制下来",
        "帮我复制全部内容",
    ):
        assert compound(goal) == copy_all_steps, goal
    looks = voice_desktop_actions.looks_like_desktop_command
    assert looks("复制全文") is True
    assert looks("声音太大了") is True
    assert looks("恢复静音") is False


def test_batch153_run_desktop_goal_spoken_closure(monkeypatch) -> None:
    """第153批端到端：新增口语进入既有桌面工具，复合复制整页按两步热键执行。"""
    from app.services import mcp_server

    calls: list[tuple] = []

    async def fake_desktop_act(arguments: dict) -> dict:
        calls.append(("act", dict(arguments)))
        if "steps" in arguments:
            return {
                "ok": True,
                "steps": [
                    {"index": index, "action": step["action"], "ok": True, "result": {}}
                    for index, step in enumerate(arguments["steps"], 1)
                ],
            }
        if arguments.get("action") == "clipboard_get":
            return {"ok": True, "result": {"clipboard": "你好"}}
        return {"ok": True}

    async def boom_planner(_arguments: dict) -> dict:
        raise AssertionError("确定性口语不应交给快判规划模型")

    monkeypatch.setattr(mcp_server, "_tool_desktop_act", fake_desktop_act)
    monkeypatch.setattr(mcp_server, "_tool_desktop_observe", boom_planner)
    monkeypatch.setattr(mcp_server, "_tool_desktop_run_goal", boom_planner)

    reply = asyncio.run(
        voice_desktop_actions.run_desktop_goal("声音怎么这么小", user_id=_USER)
    )
    assert reply == "好了，音量加了一格。"
    assert calls[-1] == ("act", {"action": "keyboard_press", "key": "VolumeUp"})

    reply = asyncio.run(
        voice_desktop_actions.run_desktop_goal("解除静音状态", user_id=_USER)
    )
    assert reply == "好了，解除静音了。"
    assert calls[-1] == ("act", {"action": "keyboard_press", "key": "VolumeMute"})

    reply = asyncio.run(
        voice_desktop_actions.run_desktop_goal("打开一个新标签页", user_id=_USER)
    )
    assert reply == "好了，新建标签页了。"
    assert calls[-1] == (
        "act",
        {"action": "keyboard_hotkey", "keys": ["Ctrl", "T"]},
    )

    reply = asyncio.run(
        voice_desktop_actions.run_desktop_goal("复制全文", user_id=_USER)
    )
    assert reply.startswith("好了")
    assert calls[-1] == (
        "act",
        {
            "steps": [
                {"action": "keyboard_hotkey", "keys": ["Ctrl", "A"], "delayMs": 150},
                {"action": "keyboard_hotkey", "keys": ["Ctrl", "C"]},
            ]
        },
    )

    reply = asyncio.run(
        voice_desktop_actions.run_desktop_goal("输入hello每个单词首字母大写", user_id=_USER)
    )
    assert reply == "好了，输入好了。"
    assert calls[-1] == ("act", {"action": "keyboard_type", "text": "Hello"})

    reply = asyncio.run(
        voice_desktop_actions.run_desktop_goal("输入一个逗号", user_id=_USER)
    )
    assert reply == "好了，输入好了。"
    assert calls[-1] == ("act", {"action": "keyboard_type", "text": "，"})

    reply = asyncio.run(
        voice_desktop_actions.run_desktop_goal("窗口占满屏幕", user_id=_USER)
    )
    assert reply == "好了，把当前窗口最大化了。"
    assert calls[-1] == ("act", {"action": "maximize_window"})

    reply = asyncio.run(
        voice_desktop_actions.run_desktop_goal("滚轮往下滚一些", user_id=_USER)
    )
    assert reply == "好了，滚轮往下滚了一下。"
    assert calls[-1] == (
        "act",
        {"action": "mouse_scroll", "deltaX": 0, "deltaY": -1},
    )

    reply = asyncio.run(
        voice_desktop_actions.run_desktop_goal("剪贴板记一下：你好", user_id=_USER)
    )
    assert reply == "好了，复制到剪贴板了。"
    assert calls[-1] == ("act", {"action": "clipboard_set", "content": "你好"})

    reply = asyncio.run(
        voice_desktop_actions.run_desktop_goal("瞧一眼剪贴板", user_id=_USER)
    )
    assert reply is not None and "你好" in reply
    assert calls[-1] == ("act", {"action": "clipboard_get"})

    reply = asyncio.run(
        voice_desktop_actions.run_desktop_goal("别标了", user_id=_USER)
    )
    assert reply == "好了，清除屏幕标注了。"
    assert calls[-1] == ("act", {"action": "overlay_clear"})

    reply = asyncio.run(
        voice_desktop_actions.run_desktop_goal("回到刚才的窗口", user_id=_USER)
    )
    assert reply == "好了，切换到上一个窗口了。"
    assert calls[-1] == (
        "act",
        {"action": "keyboard_hotkey", "keys": ["Alt", "Shift", "Tab"]},
    )


def test_batch154_spoken_media_keyboard_window_app_mouse_clipboard_annotation() -> None:
    """第154批：媒体/快捷键/窗口/应用/鼠标拖拽滚轮/剪贴板/批注新增口语走既有动作，旧边界保持。"""
    media = voice_desktop_actions._media_key_goal
    for goal in ("声音放大", "声音放大一点", "音量往上调", "音量往上调一点"):
        action, reply = media(goal)
        assert action == {"action": "keyboard_press", "key": "VolumeUp"}, goal
        assert reply == "好了，音量加了一格。", goal
    for goal in ("声音缩小", "声音缩小一点", "声音放小", "声音放小一点", "音量往下调"):
        action, reply = media(goal)
        assert action == {"action": "keyboard_press", "key": "VolumeDown"}, goal
        assert reply == "好了，音量减了一格。", goal
    for goal in ("声音恢复", "取消静音状态", "静音解除", "把静音关了", "把静音关掉"):
        action, reply = media(goal)
        assert action == {"action": "keyboard_press", "key": "VolumeMute"}, goal
        assert reply == "好了，解除静音了。", goal
    for goal in ("静音打开", "开启静音", "打开静音", "打开静音模式"):
        action, reply = media(goal)
        assert action == {"action": "keyboard_press", "key": "VolumeMute"}, goal
        assert reply == "好了，切换静音了。", goal
    for goal in ("恢复静音", "音量怎么调", "声音不太对劲"):
        assert media(goal) is None, goal

    shortcut = voice_desktop_actions._keyboard_shortcut_goal
    expected_hotkeys = {
        "剪切这段文字": ["Ctrl", "X"],
        "把这段剪切下来": ["Ctrl", "X"],
        "复制所选的": ["Ctrl", "C"],
        "粘贴文字": ["Ctrl", "V"],
        "把剪贴板内容粘贴进来": ["Ctrl", "V"],
        "恢复刚才撤销的": ["Ctrl", "Y"],
        "撤销掉": ["Ctrl", "Z"],
        "全选所有": ["Ctrl", "A"],
        "选中页面所有内容": ["Ctrl", "A"],
        "搜索页面内容": ["Ctrl", "F"],
        "页面内查找": ["Ctrl", "F"],
        "查找上一个": ["Shift", "F3"],
        "回到上一个标签页": ["Ctrl", "Shift", "Tab"],
        "把标签页关掉": ["Ctrl", "W"],
        "缩放重置": ["Ctrl", "0"],
        "页面缩放重置": ["Ctrl", "0"],
        "恢复默认缩放": ["Ctrl", "0"],
        "放大一点网页": ["Ctrl", "="],
        "缩小一点页面": ["Ctrl", "-"],
        "保存文件": ["Ctrl", "S"],
        "保存当前文件": ["Ctrl", "S"],
    }
    for goal, keys in expected_hotkeys.items():
        parsed = shortcut(goal)
        assert parsed is not None, goal
        assert parsed[0] == {"action": "keyboard_hotkey", "keys": keys}, goal
        assert parsed[1].startswith("好了"), goal
    expected_presses = {
        "往上翻页": "PageUp",
        "往下翻页": "PageDown",
        "翻页到下一屏": "PageDown",
        "查找下一个": "F3",
        "下一个匹配": "F3",
        "滚到页面底部": "End",
        "页面滚到底部": "End",
        "滚到页面顶部": "Home",
        "往下滚到底": "End",
        "往上滚到顶": "Home",
    }
    for goal, key in expected_presses.items():
        parsed = shortcut(goal)
        assert parsed is not None, goal
        assert parsed[0] == {"action": "keyboard_press", "key": key}, goal
        assert parsed[1].startswith("好了"), goal
    assert shortcut("复制全文") is None
    assert shortcut("回退一下") == (
        {"action": "keyboard_press", "key": "Backspace"},
        "好了，按了退格键。",
    )

    window = voice_desktop_actions._window_move_goal
    assert window("把窗口置顶显示") == (
        {"action": "topmost_window", "enabled": True},
        "好了，把当前窗口置顶了。",
    )
    assert window("窗口顶格") is None

    focus = voice_desktop_actions._app_focus_goal
    for goal in ("重新打开记事本", "再打开一次记事本"):
        assert focus(goal) == (
            {"action": "launch_app", "name": "记事本"},
            "好了，打开记事本了。",
        ), goal
    for goal in ("转到记事本", "把记事本切出来", "记事本切回来", "显示浏览器出来"):
        parsed = focus(goal)
        assert parsed is not None, goal
        assert parsed[0]["action"] == "activate_window", goal
    assert focus("显示微信出来") is None
    assert focus("把微信窗口调出来") is None
    assert focus("调出微信") is None

    assert voice_desktop_actions._mouse_relative_move("鼠标移到右边一点") == (
        80,
        0,
        "右",
        False,
    )
    assert voice_desktop_actions._mouse_position_anchor("鼠标移到右边一点") is None
    anchor = voice_desktop_actions._mouse_position_anchor
    click = voice_desktop_actions._mouse_position_click_after_anchor
    found = anchor("屏幕中间快速点两下")
    assert found == "中间"
    assert click("屏幕中间快速点两下", found) == ("left", 2)
    assert anchor("点一下屏幕中间") == "中间"
    assert voice_desktop_actions._mouse_anchor_drag("从屏幕左上角拉到右下角") == (
        "左上",
        "右下",
        "left",
    )
    assert voice_desktop_actions._mouse_anchor_drag("拖动屏幕中间到右侧") == (
        "中间",
        "右边",
        "left",
    )
    assert voice_desktop_actions._mouse_anchor_drag("在屏幕中间按住右键拖到右边") == (
        "中间",
        "右边",
        "right",
    )
    assert voice_desktop_actions._mouse_anchor_relative_drag(
        "按住屏幕中间往左拖50像素"
    ) == ("中间", -50, 0, "左", True, "left")
    assert voice_desktop_actions._mouse_anchor_drag("从屏幕中间拖到屏幕左上角") == (
        "中间",
        "左上",
        "left",
    )

    wheel = voice_desktop_actions._mouse_wheel_goal
    assert wheel("滚轮往下滚很多") == (0, -6, "下", 6)
    assert wheel("滚轮往下滚少一点") == (0, -1, "下", 1)
    assert wheel("往下滚一大截") == (0, -6, "下", 6)

    clipboard = voice_desktop_actions._clipboard_goal
    assert clipboard("往剪贴板放入你好") == (
        {"action": "clipboard_set", "content": "你好"},
        "好了，复制到剪贴板了。",
    )
    assert clipboard("在剪贴板里写你好") == (
        {"action": "clipboard_set", "content": "你好"},
        "好了，复制到剪贴板了。",
    )
    assert clipboard("瞧一眼剪贴板") == ({"action": "clipboard_get"}, None)
    assert clipboard("帮我记一下：明天开会") is None

    clear = voice_desktop_actions._annotation_clear_goal
    for goal in (
        "清掉刚才的标注",
        "把屏幕上的圈去掉",
        "擦除刚才画的",
        "把画的都删掉",
        "删掉刚才画的",
        "撤回刚才的标注",
        "撤回标注",
        "撤回批注",
        "取消刚才画的",
        "不用画了",
        "不用标注了",
        "停掉批注",
    ):
        assert clear(goal) == (
            {"action": "overlay_clear"},
            "好了，清除屏幕标注了。",
        ), goal
    for goal in ("别清除标注", "把标注打开", "开始批注"):
        assert clear(goal) is None, goal


def test_batch154_typing_case_punctuation_compound_and_final_connector() -> None:
    """第154批：大小写前后缀扩展、引号括号标点、复合“最后”连接与整页复制再粘贴。"""
    typing = voice_desktop_actions._typing_goal
    expected_typing = {
        "输入大写hello": "HELLO",
        "输入大写hello world": "HELLO WORLD",
        "输入首字母大写hello": "Hello",
        "输入每个单词首字母大写hello world": "Hello World",
        "输入每个词首字母大写hello world": "Hello World",
        "输入hello的大写形式": "HELLO",
        "输入hello调整为小写": "hello",
        "输入hello首字母变大写": "Hello",
        "输入hello首字母变成大写": "Hello",
        "输入hello每个单词的首字母大写": "Hello",
        "输入hello每个词首字母大写": "Hello",
        "输入hello word每个单词首字母大写": "Hello Word",
        "输入hello每个单词开头大写": "Hello",
        "输入hello的每个单词首字母都大写": "Hello",
        "输入hello全部字母都大写": "HELLO",
        "输入hello每个字母都大写": "HELLO",
        "输入hello所有字母大写": "HELLO",
        "输入左引号": "“",
        "输入右引号": "”",
        "输入双引号": "“”",
        "输入单引号": "‘’",
        "输入英文双引号": '""',
        "输入英文单引号": "''",
        "输入英文括号": "()",
        "输入中文括号": "（）",
        "输入括号": "（）",
        "输入“逗号”": "逗号",
        "输入全角逗号": "，",
        "输入半角逗号": ",",
        "输入英文句号": ".",
        "输入英文问号": "?",
        "输入英文感叹号": "!",
        "输入中文感叹号": "！",
    }
    for goal, text in expected_typing.items():
        assert typing(goal) == (
            {"action": "keyboard_type", "text": text},
            "好了，输入好了。",
        ), goal
    for goal, text in (("输入大写", "大写"), ("输入你好大写", "你好大写")):
        assert typing(goal) == (
            {"action": "keyboard_type", "text": text},
            "好了，输入好了。",
        ), goal
    assert typing("输入空格") is None

    compound = voice_desktop_actions._compound_desktop_steps
    assert compound("把hello变成大写再输入世界") == [
        {"action": "keyboard_type", "text": "HELLO", "delayMs": 150},
        {"action": "keyboard_type", "text": "世界"},
    ]
    assert typing("把hello改成小写") == (
        {"action": "keyboard_type", "text": "hello"},
        "好了，输入好了。",
    )
    assert compound("把hello世界每个单词首字母大写再输入世界") == [
        {"action": "keyboard_type", "text": "Hello世界", "delayMs": 150},
        {"action": "keyboard_type", "text": "世界"},
    ]
    assert compound("先打开记事本，然后输入你好，最后按回车") == [
        {"action": "launch_app", "name": "记事本", "delayMs": 200},
        {
            "action": "keyboard_type",
            "text": "你好",
            "expectWindow": "记事本",
            "waitWindowMs": 3000,
            "delayMs": 150,
        },
        {"action": "keyboard_press", "key": "Enter"},
    ]
    assert compound("输入你好，最后按回车") == [
        {"action": "keyboard_type", "text": "你好", "delayMs": 150},
        {"action": "keyboard_press", "key": "Enter"},
    ]
    copy_all_steps = [
        {"action": "keyboard_hotkey", "keys": ["Ctrl", "A"], "delayMs": 150},
        {"action": "keyboard_hotkey", "keys": ["Ctrl", "C"]},
    ]
    assert compound("复制全部") == copy_all_steps
    assert compound("复制全文再粘贴") == [
        *copy_all_steps,
        {"action": "keyboard_hotkey", "keys": ["Ctrl", "V"]},
    ]
    assert compound("把整页复制下来再粘贴") == [
        *copy_all_steps,
        {"action": "keyboard_hotkey", "keys": ["Ctrl", "V"]},
    ]
    for goal in ("输入你好回车四次", "输入你好按回车四次", "输入你好按空格四次"):
        assert compound(goal) is None, goal


def test_batch154_run_desktop_goal_spoken_closure(monkeypatch) -> None:
    """第154批端到端：新增口语进入既有桌面工具，复合三步复制粘贴与最后连接成功执行。"""
    from app.services import mcp_server

    calls: list[tuple] = []

    async def fake_desktop_act(arguments: dict) -> dict:
        calls.append(("act", dict(arguments)))
        if "steps" in arguments:
            return {
                "ok": True,
                "steps": [
                    {"index": index, "action": step["action"], "ok": True, "result": {}}
                    for index, step in enumerate(arguments["steps"], 1)
                ],
            }
        return {"ok": True}

    async def boom_planner(_arguments: dict) -> dict:
        raise AssertionError("确定性口语不应交给快判规划模型")

    monkeypatch.setattr(mcp_server, "_tool_desktop_act", fake_desktop_act)
    monkeypatch.setattr(mcp_server, "_tool_desktop_observe", boom_planner)
    monkeypatch.setattr(mcp_server, "_tool_desktop_run_goal", boom_planner)

    reply = asyncio.run(
        voice_desktop_actions.run_desktop_goal("音量往上调", user_id=_USER)
    )
    assert reply == "好了，音量加了一格。"
    assert calls[-1] == ("act", {"action": "keyboard_press", "key": "VolumeUp"})

    reply = asyncio.run(
        voice_desktop_actions.run_desktop_goal("剪切这段文字", user_id=_USER)
    )
    assert reply == "好了，剪切了。"
    assert calls[-1] == (
        "act",
        {"action": "keyboard_hotkey", "keys": ["Ctrl", "X"]},
    )

    reply = asyncio.run(
        voice_desktop_actions.run_desktop_goal("查找上一个", user_id=_USER)
    )
    assert reply == "好了，查找上一个。"
    assert calls[-1] == (
        "act",
        {"action": "keyboard_hotkey", "keys": ["Shift", "F3"]},
    )

    reply = asyncio.run(
        voice_desktop_actions.run_desktop_goal("把窗口置顶显示", user_id=_USER)
    )
    assert reply == "好了，把当前窗口置顶了。"
    assert calls[-1] == ("act", {"action": "topmost_window", "enabled": True})

    reply = asyncio.run(
        voice_desktop_actions.run_desktop_goal("再打开一次记事本", user_id=_USER)
    )
    assert reply == "好了，打开记事本了。"
    assert calls[-1] == ("act", {"action": "launch_app", "name": "记事本"})

    reply = asyncio.run(
        voice_desktop_actions.run_desktop_goal("滚轮往下滚少一点", user_id=_USER)
    )
    assert reply == "好了，滚轮往下滚了一下。"
    assert calls[-1] == (
        "act",
        {"action": "mouse_scroll", "deltaX": 0, "deltaY": -1},
    )

    reply = asyncio.run(
        voice_desktop_actions.run_desktop_goal("往剪贴板放入你好", user_id=_USER)
    )
    assert reply == "好了，复制到剪贴板了。"
    assert calls[-1] == ("act", {"action": "clipboard_set", "content": "你好"})

    reply = asyncio.run(
        voice_desktop_actions.run_desktop_goal("不用画了", user_id=_USER)
    )
    assert reply == "好了，清除屏幕标注了。"
    assert calls[-1] == ("act", {"action": "overlay_clear"})

    reply = asyncio.run(
        voice_desktop_actions.run_desktop_goal("输入双引号", user_id=_USER)
    )
    assert reply == "好了，输入好了。"
    assert calls[-1] == ("act", {"action": "keyboard_type", "text": "“”"})

    reply = asyncio.run(
        voice_desktop_actions.run_desktop_goal("复制全文再粘贴", user_id=_USER)
    )
    assert reply.startswith("好了")
    assert calls[-1] == (
        "act",
        {
            "steps": [
                {"action": "keyboard_hotkey", "keys": ["Ctrl", "A"], "delayMs": 150},
                {"action": "keyboard_hotkey", "keys": ["Ctrl", "C"]},
                {"action": "keyboard_hotkey", "keys": ["Ctrl", "V"]},
            ]
        },
    )

    reply = asyncio.run(
        voice_desktop_actions.run_desktop_goal(
            "先打开记事本，然后输入你好，最后按回车", user_id=_USER
        )
    )
    assert reply.startswith("好了")
    assert calls[-1] == (
        "act",
        {
            "steps": [
                {"action": "launch_app", "name": "记事本", "delayMs": 200},
                {
                    "action": "keyboard_type",
                    "text": "你好",
                    "expectWindow": "记事本",
                    "waitWindowMs": 3000,
                    "delayMs": 150,
                },
                {"action": "keyboard_press", "key": "Enter"},
            ]
        },
    )


def test_batch155_closure_routing_guards_and_final_aliases() -> None:
    """收口批：问句式桌面口令必须先过路由守卫；补齐滚动到底/顶与查找替换等常用别名。"""
    looks = voice_desktop_actions.looks_like_desktop_command
    for goal in (
        "剪贴板里是什么内容",
        "剪贴板里是什么",
        "刚才复制的是什么",
        "剪贴板里有什么？",
        "声音怎么这么小",
        "声音怎么这么小？",
        "音量咋这么大",
    ):
        assert looks(goal) is True, goal
        assert voice_desktop_actions.needs_screen_context(goal) is False, goal
    for goal in ("恢复静音", "点击率是什么意思", "打开冰箱门", "音量怎么调"):
        assert looks(goal) is False, goal

    media = voice_desktop_actions._media_key_goal
    assert media("音量加一") == (
        {"action": "keyboard_press", "key": "VolumeUp"},
        "好了，音量加了一格。",
    )
    assert media("音量减一") == (
        {"action": "keyboard_press", "key": "VolumeDown"},
        "好了，音量减了一格。",
    )
    assert media("暂停") is None
    assert media("暂停播放") == (
        {"action": "keyboard_press", "key": "MediaPlayPause"},
        "好了，按了播放暂停键。",
    )

    shortcut = voice_desktop_actions._keyboard_shortcut_goal
    assert shortcut("查找替换") == (
        {"action": "keyboard_hotkey", "keys": ["Ctrl", "H"]},
        "好了，打开替换了。",
    )
    for goal, key in (
        ("往下滚动到底", "End"),
        ("向下滚动到底", "End"),
        ("滚动到页面底部", "End"),
        ("滚动到最底部", "End"),
        ("下拉到页面底部", "End"),
        ("往上滚动到顶", "Home"),
        ("向上滚动到顶", "Home"),
        ("滚动到页面顶部", "Home"),
        ("滚动到最顶部", "Home"),
    ):
        assert shortcut(goal) == (
            {"action": "keyboard_press", "key": key},
            "好了，回到底部了。" if key == "End" else "好了，回到顶部了。",
        ), goal


def test_batch155_voice_turn_routes_question_form_desktop_commands(monkeypatch) -> None:
    """收口批：真实语音回合入口对剪贴板问句与音量抱怨句直接投递桌面确定性通道，不误落普通聊天。"""
    routed: list[str] = []

    async def fake_goal(goal: str, *, user_id: str, observation: str = "") -> str:
        routed.append(goal)
        return f"桌面回复:{goal}"

    async def fake_direct(*_args, **_kwargs):
        yield "普通聊天回复"

    monkeypatch.setattr(voice_desktop_actions, "run_desktop_goal", fake_goal)
    monkeypatch.setattr(voice_stream, "_direct_stream", fake_direct)

    async def collect(text: str) -> str:
        pieces: list[str] = []
        async for piece in voice_stream._voice_turn_stream(
            "th_closure155", text, _USER, 0
        ):
            pieces.append(str(piece))
        return "".join(pieces)

    assert asyncio.run(collect("剪贴板里是什么内容")) == "桌面回复:剪贴板里是什么内容"
    assert asyncio.run(collect("声音怎么这么小")) == "桌面回复:声音怎么这么小"
    assert asyncio.run(collect("恢复静音")) == "普通聊天回复"
    assert routed == ["剪贴板里是什么内容", "声音怎么这么小"]


def test_batch155_followup_routing_guard_consistency() -> None:
    """维护修订：已解析的确定性口令即使带句末问号也先走桌面通道，解释类问句仍不抢。"""
    looks = voice_desktop_actions.looks_like_desktop_command
    for goal in (
        "打开记事本？",
        "打开记事本?",
        "把窗口最大化？",
        "剪切这段文字？",
        "鼠标移到右边一点？",
        "取消标注？",
        "往下滚动到底？",
    ):
        assert looks(goal) is True, goal
    for goal in (
        "剪贴板是什么意思",
        "标注是什么意思",
        "这是什么意思？",
        "怎么打开记事本",
        "今天天气怎么样",
        "输入hello变成大写？",
        "恢复静音？",
    ):
        assert looks(goal) is False, goal
    assert voice_desktop_actions.needs_screen_context("打开记事本？") is False
    assert voice_desktop_actions.needs_screen_context("把窗口最大化？") is False