# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""GLM/智谱 文本工具调用方言的解析回归锁。

2026-12-15 由 product 档全量跑批 013/016 暴露:GLM-5.4 经网关返回的是

    <tool_call>workspace_agents<arg_key>action</arg_key><arg_value>create</arg_value>
    <arg_key>name</arg_key><arg_value>数据助手</arg_value></tool_call>

工具名**裸写**在 `<tool_call>` 里,参数是 `<arg_key>/<arg_value>` 成对出现 ——
与 `<tool_call>{"name":...}</tool_call>` 不是同一种形态。旧解析把它当 payload
喂给 JSON 解析器,必然失败,整块落进正文:模型调了工具、宿主听不见,用户在气泡
里还会看到原始 XML。产品侧 `_parse_text_tool_calls` 已补这条方言,本测试钉住它。
"""

from __future__ import annotations

import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from app.core.llm_gateway import _parse_text_tool_calls  # noqa: E402

ALLOWED = {"workspace_agents", "master_memory", "read_file", "run_command"}


def _calls_of(content: str, allowed: set[str] = ALLOWED):
    clean, calls = _parse_text_tool_calls(content, allowed)
    return clean, [c["function"]["name"] for c in calls], [c["function"]["arguments"] for c in calls]


def test_glm_single_call_is_parsed() -> None:
    content = (
        "<tool_call>workspace_agents<arg_key>action</arg_key><arg_value>create</arg_value>"
        "<arg_key>name</arg_key><arg_value>数据助手</arg_value></tool_call>"
    )
    clean, names, args = _calls_of(content)
    assert names == ["workspace_agents"]
    assert '"action": "create"' in args[0]
    assert '"name": "数据助手"' in args[0]
    # 标签必须从正文里清掉,不能留给用户看到
    assert "<tool_call>" not in clean
    assert clean.strip() == ""


def test_glm_multiple_calls_are_parsed() -> None:
    content = (
        "<tool_call>master_memory<arg_key>action</arg_key><arg_value>memory_write</arg_value></tool_call>\n"
        "<tool_call>master_memory<arg_key>action</arg_key><arg_value>memory_write</arg_value></tool_call>"
    )
    clean, names, _ = _calls_of(content)
    assert names == ["master_memory", "master_memory"]
    assert "<tool_call>" not in clean


def test_glm_call_mixed_with_prose_keeps_prose() -> None:
    content = (
        "我先查一下。\n"
        "<tool_call>read_file<arg_key>path</arg_key><arg_value>README.md</arg_value></tool_call>\n"
        "稍等。"
    )
    clean, names, args = _calls_of(content)
    assert names == ["read_file"]
    assert '"path": "README.md"' in args[0]
    assert "我先查一下" in clean
    assert "稍等" in clean
    assert "<tool_call>" not in clean


def test_glm_numeric_and_bool_args_are_typed() -> None:
    content = (
        "<tool_call>read_file<arg_key>path</arg_key><arg_value>a.py</arg_value>"
        "<arg_key>limit</arg_key><arg_value>50</arg_value>"
        "<arg_key>follow</arg_key><arg_value>true</arg_value></tool_call>"
    )
    _, names, args = _calls_of(content)
    assert names == ["read_file"]
    assert '"limit": 50' in args[0]
    assert '"follow": true' in args[0]


def test_glm_unknown_tool_is_ignored() -> None:
    """不在可见面里的工具名一律不采纳(防止正文里随手举例被当调用)。"""
    content = (
        "<tool_call>not_a_real_tool<arg_key>action</arg_key><arg_value>x</arg_value></tool_call>"
    )
    _, names, _ = _calls_of(content)
    assert names == []


def test_json_form_of_tool_call_still_works() -> None:
    """标准 JSON 形态不能被新方言的改动挤掉。"""
    content = '<tool_call>{"name": "read_file", "arguments": {"path": "a.py"}}</tool_call>'
    _, names, args = _calls_of(content)
    assert names == ["read_file"]
    assert '"path": "a.py"' in args[0]


def test_plain_text_returns_no_calls() -> None:
    _, names, _ = _calls_of("这是一个普通回答,没有工具调用。")
    assert names == []
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
