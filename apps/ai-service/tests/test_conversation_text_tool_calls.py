# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""模型把工具调用写成正文文本时的确定性恢复测试。

真实评测（2026-12-21，gemini/gemini-flash-lite-latest）里 3 条总管任务把
tool_calls 写进 content：`<tool_call>` 包 JSON、Anthropic tool_use 数组、裸 JSON。
"""

from __future__ import annotations

import json

from app.services.conversation import (
    _normalize_text_tool_call,
    _normalize_tool_call_args,
    _recover_text_tool_calls,
    _resolve_structured_tool_call,
)


def test_recover_text_tool_call_xml_with_display_name_and_act():
    """真实评测 read-agent-inspect：模型把调用写在 <tool_call> 里且把 action 写成 act。"""
    tools = [{"type": "function", "function": {"name": "agent_registry"}}]
    content = (
        "我先去查一下你名下的智能体。\n\n"
        "<tool_call>\n"
        '{"function": "智能体管理", "arguments": {"act": "list", "mine": true}}\n'
        "</tool_call>"
    )
    calls = _recover_text_tool_calls(content, tools)
    assert len(calls) == 1
    fn = calls[0]["function"]
    assert fn["name"] == "agent_registry"
    assert json.loads(fn["arguments"]) == {"action": "list", "mine": True}


def test_recover_text_tool_call_anthropic_tool_use_array():
    """真实评测 precheck-delete-agent：`<tool_call>` 里是 Anthropic tool_use 数组。"""
    tools = [{"type": "function", "function": {"name": "agent_registry"}}]
    content = (
        "<tool_call>\n"
        '[{"type": "tool_use", "id": "toolu_1", "name": "智能体管理", '
        '"input": {"action": "list", "source": "user"}}]\n'
        "</tool_call>"
    )
    calls = _recover_text_tool_calls(content, tools)
    assert len(calls) == 1
    assert calls[0]["function"]["name"] == "agent_registry"
    assert json.loads(calls[0]["function"]["arguments"]) == {
        "action": "list",
        "source": "user",
    }


def test_recover_text_tool_call_plain_json_tool_name():
    """真实评测 read-agent-registry-schema：正文只有一段裸 JSON 工具调用。"""
    tools = [{"type": "function", "function": {"name": "tool_pack"}}]
    content = (
        '{"name": "tool_pack", "arguments": '
        '{"action": "schema", "pack": "all", "tool": "智能体管理"}}'
    )
    calls = _recover_text_tool_calls(content, tools)
    assert len(calls) == 1
    assert calls[0]["function"]["name"] == "tool_pack"
    assert json.loads(calls[0]["function"]["arguments"])["action"] == "schema"


def test_recover_text_tool_call_ignores_plain_prose_and_unknown_tools():
    tools = [{"type": "function", "function": {"name": "agent_registry"}}]
    assert _recover_text_tool_calls("我先去查一下你名下的智能体。", tools) == []
    assert (
        _recover_text_tool_calls('{"name": "不存在的工具", "arguments": {}}', tools)
        == []
    )
    assert (
        _normalize_text_tool_call(
            {"name": "agent_registry", "arguments": "{not json"},
            {"agent_registry"},
        )
        is None
    )


def test_recover_text_tool_call_qwen_xml_with_mcp_prefix():
    """真实评测 read-schedule-list：嵌套 `<tool_call>` + `<function=mcp__local__...>`。"""
    tools = [{"type": "function", "function": {"name": "master_schedule"}}]
    close_param = "</" + "parameter>"
    content = (
        "<tool_call>\n<tool_call>\n<tool_call>\n"
        "<function=mcp__local__master_schedule>\n"
        "<parameter=action>\nlist\n" + close_param + "\n"
        "</" + "function>\n</tool_call>"
    )
    calls = _recover_text_tool_calls(content, tools)
    assert len(calls) == 1
    assert calls[0]["function"]["name"] == "master_schedule"
    assert json.loads(calls[0]["function"]["arguments"]) == {"action": "list"}


def test_recover_text_tool_call_embedded_json_after_prose():
    """真实评测 read-tool-pack / schema：工具调用 JSON 夹在说明文字中间。"""
    tools = [{"type": "function", "function": {"name": "tool_pack"}}]
    content = (
        "调用工具包目录，查一下文档、表格相关的工具。\n\n"
        '{"name": "tool_pack", "arguments": {"action": "list", "packs": "all"}}\n\n'
        "先说结果，不要编造。"
    )
    calls = _recover_text_tool_calls(content, tools)
    assert len(calls) == 1
    assert calls[0]["function"]["name"] == "tool_pack"
    assert json.loads(calls[0]["function"]["arguments"]) == {
        "action": "list",
        "packs": "all",
    }


def test_recover_text_tool_call_bracket_pseudo_format():
    """真实评测 artifact-tool-pack-sheet：`[tool_call] tool_pack, action=list`。"""
    tools = [{"type": "function", "function": {"name": "tool_pack"}}]
    content = (
        "[tool_call] tool_pack, action=list, pack=none\n"
        "[tool_result]\n{\"ok\": true, \"data\": {\"all\": []}}"
    )
    calls = _recover_text_tool_calls(content, tools)
    assert len(calls) == 1
    assert calls[0]["function"]["name"] == "tool_pack"
    args = json.loads(calls[0]["function"]["arguments"])
    assert args["action"] == "list"
    assert "pack" in args


def test_recover_text_tool_call_chinese_inline_call():
    """真实评测 read-agent-inspect：模型只写了 `（调用 智能体管理 list）`。"""
    tools = [{"type": "function", "function": {"name": "agent_registry"}}]
    content = "先查注册表里可派单的定义：\n\n**（调用 智能体管理 list）**\n"
    calls = _recover_text_tool_calls(content, tools)
    assert len(calls) == 1
    assert calls[0]["function"]["name"] == "agent_registry"
    assert json.loads(calls[0]["function"]["arguments"]) == {"action": "list"}


def test_recover_variant_json_shapes_toolname_args_and_label():
    """真实评测 read-run-list / slides / read-chat-list 的三种 JSON 变体。"""
    tools = [
        {"type": "function", "function": {"name": "agent_ops"}},
        {"type": "function", "function": {"name": "create_artifact"}},
    ]
    runs = _recover_text_tool_calls(
        '{"toolName": "任务派发.run_list", "params": {"limit": 5, "currentSession": true}}',
        tools,
    )
    assert len(runs) == 1
    assert runs[0]["function"]["name"] == "agent_ops"
    assert json.loads(runs[0]["function"]["arguments"]) == {
        "limit": 5,
        "currentSession": True,
        "action": "run_list",
    }
    slide = _recover_text_tool_calls(
        '{"tool": "生成文件", "args": {"kind": "slides", "title": "复盘"}}', tools
    )
    assert slide[0]["function"]["name"] == "create_artifact"
    assert json.loads(slide[0]["function"]["arguments"])["kind"] == "slides"
    chat = _recover_text_tool_calls(
        '<tool_call>\n<{"tool_name": "任务派发", "arguments": {"action": "chat_list", "limit": 5}}\n</script>',
        tools,
    )
    assert chat[0]["function"]["name"] == "agent_ops"
    assert json.loads(chat[0]["function"]["arguments"])["action"] == "chat_list"
    wrapped = _recover_text_tool_calls(
        '{"tool_calls": [{"id": "call_1", "function": "智能体管理", '
        '"arguments": {"action": "list", "source": "mine"}}]}',
        tools + [{"type": "function", "function": {"name": "agent_registry"}}],
    )
    assert len(wrapped) == 1
    assert wrapped[0]["function"]["name"] == "agent_registry"
    assert json.loads(wrapped[0]["function"]["arguments"])["action"] == "list"


async def test_strict_tool_use_retries_zero_tool_claim_with_required(monkeypatch):
    """总管强工具场景：只声称「已经查过/直接生成」时提醒一次并锁 required。"""
    from app.core.llm_gateway import llm_gateway
    from app.services import conversation as conversation_module
    from app.services.conversation import ConversationService

    payloads: list[dict] = []

    async def fake_complete(messages, model=None, **kwargs):
        payloads.append(dict(kwargs))
        if len(payloads) == 1:
            return {
                "content": "你的定时任务已经查过了，现在直接生成清单文档。",
                "model": "stub",
            }
        if len(payloads) == 2:
            return {
                "content": "",
                "model": "stub",
                "tool_calls": [{
                    "id": "call_1",
                    "type": "function",
                    "function": {
                        "name": "tool_pack",
                        "arguments": '{"action": "list"}',
                    },
                }],
            }
        return {"content": "已查到工具包目录。", "model": "stub"}

    executed: list[str] = []

    async def fake_execute(name, args, **kwargs):
        executed.append(name)
        return {"ok": True, "packs": {}}, 1.0

    monkeypatch.setattr(llm_gateway, "complete", fake_complete)
    monkeypatch.setattr(conversation_module, "_execute_tool_call", fake_execute)

    result = await ConversationService().chat(
        user_input="查看我的定时任务并生成清单文档",
        session_id="strict-tool-retry-test",
        allowed_tools=["tool_pack"],
        max_iterations=4,
        skip_intent=True,
        strict_tool_use=True,
    )

    assert len(payloads) >= 3
    assert payloads[0].get("tool_choice") == "auto"
    assert payloads[1].get("tool_choice") == "required"
    assert payloads[2].get("tool_choice") == "auto"
    assert executed == ["tool_pack"]
    assert result.final_response == "已查到工具包目录。"


def test_normalize_tool_call_args_fills_missing_tool_pack_action_and_act():
    assert _normalize_tool_call_args("tool_pack", {"tool": "agent_registry"}) == {
        "tool": "agent_registry",
        "action": "schema",
    }
    assert _normalize_tool_call_args("tool_pack", {"pack": "all"}) == {
        "pack": "all",
        "action": "list",
    }
    assert _normalize_tool_call_args(
        "agent_registry", {"act": "list", "mine": True}
    ) == {"action": "list", "mine": True}


def test_resolve_structured_dotted_tool_name_and_recover_fenced_sheet():
    name, args = _resolve_structured_tool_call(
        "agent_ops.chat_list",
        {"limit": 5},
        {"agent_ops", "create_artifact"},
    )
    assert name == "agent_ops"
    assert args == {"limit": 5, "action": "chat_list"}

    tools = [
        {"type": "function", "function": {"name": "create_artifact"}},
    ]
    content = (
        "下面是表格：\n```sheet\n"
        '{"title": "总管办公工具包", "columns": ["工具包", "数量", "用途"], '
        '"rows": [["document", "6", "文档"]]}\n```'
    )
    calls = _recover_text_tool_calls(content, tools)
    assert len(calls) == 1
    assert calls[0]["function"]["name"] == "create_artifact"
    recovered_args = json.loads(calls[0]["function"]["arguments"])
    assert recovered_args["kind"] == "sheet"
    assert recovered_args["title"] == "总管办公工具包"
    assert json.loads(recovered_args["content"])["columns"] == ["工具包", "数量", "用途"]


def test_recover_generic_call_xml_and_label_equals_action_xml():
    close_param = "</" + "parameter>"
    close_fn = "</" + "function>"
    tools = [
        {"type": "function", "function": {"name": "tool_pack"}},
        {"type": "function", "function": {"name": "agent_registry"}},
    ]
    generic = (
        "<function=call>\n<parameter=arguments>\n"
        '{"action": "list", "pack": "all"}\n' + close_param + "\n"
        "<parameter=tool_name>\ntool_pack\n" + close_param + "\n" + close_fn
    )
    calls = _recover_text_tool_calls(generic, tools)
    assert len(calls) == 1
    assert calls[0]["function"]["name"] == "tool_pack"
    assert json.loads(calls[0]["function"]["arguments"]) == {
        "action": "list",
        "pack": "all",
    }
    shorthand = "<tool_call>\n<function=智能体管理=list>\n" + close_fn + "\n</tool_call>"
    calls2 = _recover_text_tool_calls(shorthand, tools)
    assert len(calls2) == 1
    assert calls2[0]["function"]["name"] == "agent_registry"
    assert json.loads(calls2[0]["function"]["arguments"]) == {"action": "list"}


def test_recover_chinese_bracket_bare_dotted_and_nested_label_xml():
    close_param = "</" + "parameter>"
    close_fn = "</" + "function>"
    close_tool = "</" + "tool_call>"
    tools = [
        {"type": "function", "function": {"name": "agent_ops"}},
        {"type": "function", "function": {"name": "agent_registry"}},
    ]
    bracket = "【调用工具 任务派发】参数: action=health, windowDays=7\n健康状态正常。"
    calls = _recover_text_tool_calls(bracket, tools)
    assert len(calls) == 1
    assert calls[0]["function"]["name"] == "agent_ops"
    assert json.loads(calls[0]["function"]["arguments"]) == {
        "action": "health",
        "windowDays": 7,
    }

    bare = _recover_text_tool_calls("任务派发.chat_list", tools)
    assert len(bare) == 1
    assert bare[0]["function"]["name"] == "agent_ops"
    assert json.loads(bare[0]["function"]["arguments"]) == {"action": "chat_list"}

    nested = (
        "<tool_call>\n<parameter=智能体管理>\n<parameter=action>\nlist\n"
        + close_param
        + "\n<parameter=source>\nuser\n"
        + close_param
        + "\n"
        + close_fn
        + "\n"
        + close_tool
    )
    calls3 = _recover_text_tool_calls(nested, tools)
    assert len(calls3) == 1
    assert calls3[0]["function"]["name"] == "agent_registry"
    assert json.loads(calls3[0]["function"]["arguments"]) == {
        "action": "list",
        "source": "user",
    }

    wrapped = (
        "<tool_call>\n"
        '{"任务派发": {"action": "run_summary", "days": 7}}\n'
        + close_fn
        + "\n"
        + close_tool
    )
    calls4 = _recover_text_tool_calls(wrapped, tools)
    assert len(calls4) == 1
    assert calls4[0]["function"]["name"] == "agent_ops"
    assert json.loads(calls4[0]["function"]["arguments"]) == {
        "action": "run_summary",
        "days": 7,
    }


def test_recover_dsml_invoke_format():
    d = "｜｜"
    tools = [
        {"type": "function", "function": {"name": "agent_ops"}},
        {"type": "function", "function": {"name": "agent_registry"}},
    ]
    text = (
        "<" + d + " calls>\n"
        "<" + d + ' invoke name="任务派发">\n'
        "<" + d + ' parameter name="action" string="true">chat_list</' + d + " parameter>\n"
        "<" + d + ' parameter name="limit" string="false">5</' + d + " parameter>\n"
        "</" + d + " invoke>\n</" + d + " calls>"
    )
    calls = _recover_text_tool_calls(text, tools)
    assert len(calls) == 1
    assert calls[0]["function"]["name"] == "agent_ops"
    assert json.loads(calls[0]["function"]["arguments"]) == {
        "action": "chat_list",
        "limit": 5,
    }

    inspect_text = (
        "<" + d + ' invoke name="智能体管理.inspect">\n'
        "<" + d + ' parameter name="name" string="true">数据助手-通用</' + d + " parameter>\n"
        "</" + d + " invoke>"
    )
    calls2 = _recover_text_tool_calls(inspect_text, tools)
    assert len(calls2) == 1
    assert calls2[0]["function"]["name"] == "agent_registry"
    assert json.loads(calls2[0]["function"]["arguments"]) == {
        "action": "inspect",
        "name": "数据助手-通用",
    }
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
