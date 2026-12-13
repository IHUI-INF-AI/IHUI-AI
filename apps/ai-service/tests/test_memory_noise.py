# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""空记忆判据单测（2026-12-13 立）。

钉住三件事：
1. 模型「什么都没提炼出来」的典型回复一律判空（旧代码漏拦的真实形态）；
2. 真实偏好/事实不许误杀；
3. 超过 maxCharsForMarker 的长句即便含标记也放过（不误杀夹带真实信息的长摘要）。
"""

import pytest

from app.services.memory_noise import (
    SUMMARIZE_SYSTEM_PROMPT,
    is_likely_empty_memory,
    split_atomic_facts,
)


@pytest.mark.parametrize(
    "text",
    [
        "",
        "   ",
        None,
        "无",
        "无。",
        "没有",
        "[]",
        "none",
        "NULL",
        "没有足够的对话内容可提炼出值得长期记住的用户信息。",
        "本段对话仅包含一张截图，未提供可确认的用户长期信息或偏好。",
        "用户可能使用具备浏览器操作与页面截图、控制台检查能力的助手；未体现可确认的长期个人信息或稳定偏好。",
        "无法据此确认用户的长期偏好。",
        "暂无足够信息。",
    ],
)
def test_empty_memory_is_blocked(text):
    assert is_likely_empty_memory(text) is True


@pytest.mark.parametrize(
    "text",
    [
        "用户称呼为李总",
        "用户在长春，做全栈开发，主用 TypeScript 与 Python。",
        "偏好中文回复，英文术语要先用大白话解释。",
        "已完成：把记忆面板改为读引擎四层。",
    ],
)
def test_real_memory_is_kept(text):
    assert is_likely_empty_memory(text) is False


def test_long_summary_with_marker_is_not_killed():
    long_text = "没有足够的对话内容。" + "这是用户真实的长篇需求与结论记录。" * 8
    assert len(long_text) > 90
    assert is_likely_empty_memory(long_text) is False


def test_prompt_carries_no_memory_fallback_sentence():
    # 提示词必须带回「什么都没提炼出来就说无」的兜底句，否则模型会自由发挥成整句空话
    assert "只输出" in SUMMARIZE_SYSTEM_PROMPT
    assert "无" in SUMMARIZE_SYSTEM_PROMPT
    # 原子化要求：每条一个事实、独立成行
    assert "每条只讲一个事实" in SUMMARIZE_SYSTEM_PROMPT


def test_split_multiline_bullets():
    summary = "- 用户在长春，做全栈开发\n- 偏好中文回复\n- 主用 TypeScript 与 Python"
    assert split_atomic_facts(summary) == [
        "用户在长春，做全栈开发",
        "偏好中文回复",
        "主用 TypeScript 与 Python",
    ]


def test_split_strips_numbering_and_bullets():
    summary = "1. 用户是公司法人\n2、偏好零付费方案\n· 常用 Windows 开发机\n(4) 不接受电话沟通"
    assert split_atomic_facts(summary) == [
        "用户是公司法人",
        "偏好零付费方案",
        "常用 Windows 开发机",
        "不接受电话沟通",
    ]


def test_split_sentence_fallback_without_newlines():
    assert split_atomic_facts("用户是架构师；偏好中文回复。主用 TypeScript。") == [
        "用户是架构师",
        "偏好中文回复",
        "主用 TypeScript",
    ]


def test_split_dedupes_and_keeps_order():
    summary = "- 偏好中文回复\n- 偏好中文回复\n- 用户在长春"
    assert split_atomic_facts(summary) == ["偏好中文回复", "用户在长春"]


def test_split_caps_at_five_items():
    summary = "\n".join(f"- 事实{i}" for i in range(1, 9))
    assert len(split_atomic_facts(summary)) == 5


def test_split_keeps_long_single_paragraph():
    long_text = "用户" + "很长的真实背景信息" * 10
    assert len(long_text) > 60
    assert split_atomic_facts(long_text) == [long_text]


def test_split_empty_returns_empty_list():
    assert split_atomic_facts("") == []
    assert split_atomic_facts("   ") == []
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
