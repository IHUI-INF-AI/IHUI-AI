# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""XML 工具方言补测(2026-12-05 实测两种新形态)。

既有 test_text_tool_xml.py 钉的是 Claude Code 那套(function=NAME / parameter=K);
这里钉实测里另外两种:tool 块(名称+参数各占一层)与 invoke 块(name 属性+parameter)。
尖括号一律用 LT 拼接,源码不写连续闭合形态。

以及一条比解析更重要的规矩:解析不到时,只要有调用意图,必须把"没被识别"
说给模型听 —— 静默丢弃会让它越写越退化(实测连吐 7 个空标签)。
"""

from __future__ import annotations

import json

from app.core.llm_gateway import _parse_text_tool_calls

LT = "<"
TOOL_OPEN = f"{LT}tool>"
TOOL_CLOSE = f"{LT}/tool>"
NAME_OPEN = f"{LT}name>"
NAME_CLOSE = f"{LT}/name>"
ARGS_OPEN = f"{LT}arguments>"
ARGS_CLOSE = f"{LT}/arguments>"
INVOKE_OPEN = f"{LT}invoke"
INVOKE_CLOSE = f"{LT}/invoke>"
PARAM_OPEN = f"{LT}parameter"
PARAM_CLOSE = f"{LT}/parameter>"
CALLS_OPEN = f"{LT}tool_calls>"
CALLS_CLOSE = f"{LT}/tool_calls>"
USE_OPEN = f"{LT}tool_use>"
USE_CLOSE = f"{LT}/tool_use>"


def _tool(name: str, args_json: str) -> str:
    return (
        TOOL_OPEN
        + NAME_OPEN + name + NAME_CLOSE
        + ARGS_OPEN + args_json + ARGS_CLOSE
        + TOOL_CLOSE
    )


def test_tool_block_single_call() -> None:
    text = CALLS_OPEN + _tool("read_file", '{"path": "a.py", "offset": 1}') + CALLS_CLOSE
    _, calls = _parse_text_tool_calls(text, {"read_file"})
    assert len(calls) == 1
    assert calls[0]["function"]["name"] == "read_file"
    assert calls[0]["function"]["arguments"] == '{"path": "a.py", "offset": 1}'


def test_tool_block_multiple_calls() -> None:
    text = (
        CALLS_OPEN
        + _tool("read_file", '{"path": "a.py"}')
        + _tool("read_file", '{"path": "b.py"}')
        + CALLS_CLOSE
    )
    _, calls = _parse_text_tool_calls(text, {"read_file"})
    assert len(calls) == 2


def test_invoke_alias_maps_to_search_codebase() -> None:
    text = (
        USE_OPEN
        + INVOKE_OPEN + ' name="Grep">'
        + PARAM_OPEN + ' name="pattern">def x' + PARAM_CLOSE
        + INVOKE_CLOSE
        + USE_CLOSE
    )
    _, calls = _parse_text_tool_calls(text, {"search_codebase"})
    assert len(calls) == 1
    assert calls[0]["function"]["name"] == "search_codebase"
    assert "query" in calls[0]["function"]["arguments"]


def test_non_slash_close_tag_still_parses() -> None:
    """模型用同一个开标签收尾(实测 search-deep-import 第 10 轮)。"""
    text = (
        "[[TOOL_CALL]]"
        + '{"name": "read_file", "arguments": {"path": "a.py"}}'
        + "[[TOOL_CALL]]"
    )
    cleaned, calls = _parse_text_tool_calls(text, {"read_file"})
    assert len(calls) == 1
    assert cleaned.strip() == ""


def test_unparsable_but_intentful_gets_hint() -> None:
    text = f"{LT}tool_call>\n{LT}tool_call>"
    cleaned, calls = _parse_text_tool_calls(text, {"read_file"})
    assert calls == []
    assert "宿主提示" in cleaned


def test_plain_text_is_untouched() -> None:
    text = "这是一个普通回答,没有任何工具。"
    cleaned, calls = _parse_text_tool_calls(text, {"read_file"})
    assert calls == []
    assert cleaned == text


def test_js_object_literal_wrapped_tool_calls() -> None:
    text = (
        '{"tool_calls":[{"name":"manageReactState","arguments":'
        '{"store":{"initialState":initialStateObject,'
        '"enhancers":[applyMiddleware(\'myMiddleWare\')]},'
        '"hooks":{"useStateSelector":useStateSelectorHook}}}]}'
    )
    cleaned, calls = _parse_text_tool_calls(text, {"manageReactState"})
    assert cleaned == ""
    assert len(calls) == 1
    assert json.loads(calls[0]["function"]["arguments"]) == {
        "store": {
            "initialState": "initialStateObject",
            "enhancers": ["applyMiddleware('myMiddleWare')"],
        },
        "hooks": {"useStateSelector": "useStateSelectorHook"},
    }


def test_unrelated_js_literal_is_not_recovered_as_tool_call() -> None:
    _, calls = _parse_text_tool_calls(
        '{"foo":"bar","count":1}', {"manageReactState"}
    )
    assert calls == []


def test_space_separated_bracket_tool_call_is_parsed_and_cleaned() -> None:
    """模型吐单行 [[TOOL_CALL name X arguments {...} TOOL_CALL]] 时须还原成工具调用。"""
    text = (
        "[[TOOL_CALL name agent_teams arguments "
        '{"action": "get", "teamId": "team-not-exist-0001"} TOOL_CALL]]'
    )
    cleaned, calls = _parse_text_tool_calls(text, {"agent_teams"})
    assert cleaned == ""
    assert len(calls) == 1
    assert calls[0]["function"]["name"] == "agent_teams"
    assert json.loads(calls[0]["function"]["arguments"]) == {
        "action": "get",
        "teamId": "team-not-exist-0001",
    }


def test_space_separated_bracket_tool_call_unknown_tool_is_ignored() -> None:
    text = '[[TOOL_CALL name nope arguments {"x": 1} TOOL_CALL]]'
    _, calls = _parse_text_tool_calls(text, {"agent_teams"})
    assert calls == []
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
