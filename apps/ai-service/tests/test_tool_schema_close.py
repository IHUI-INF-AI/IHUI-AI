# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""工具 schema 闭包硬化的纯函数与装配面用例（2026-12-03）。

判据只有一条：声明了 properties 的对象补 `additionalProperties: false`；
没有 properties 的自由键值 map 不许动（否则 run_command.env 这类合法动态键会被关死）。
"""

from __future__ import annotations

import copy


def test_top_level_object_is_closed_and_input_untouched() -> None:
    from app.services.tool_schema import close_object_schemas

    schema = {
        "type": "object",
        "properties": {"path": {"type": "string"}},
        "required": ["path"],
    }
    before = copy.deepcopy(schema)

    out = close_object_schemas(schema)

    assert out["additionalProperties"] is False
    assert schema == before, "不得回写入参（注册表那份还要给执行期校验用）"


def test_nested_array_item_object_is_closed() -> None:
    from app.services.tool_schema import close_object_schemas

    schema = {
        "type": "object",
        "properties": {
            "files": {
                "type": "array",
                "items": {
                    "type": "object",
                    "properties": {"path": {"type": "string"}},
                    "required": ["path"],
                },
            }
        },
        "required": ["files"],
    }

    out = close_object_schemas(schema)

    assert out["additionalProperties"] is False
    assert out["properties"]["files"]["items"]["additionalProperties"] is False


def test_free_form_map_is_left_open() -> None:
    from app.services.tool_schema import close_object_schemas

    schema = {
        "type": "object",
        "properties": {
            "env": {
                "type": "object",
                "description": "环境变量 dict",
                "additionalProperties": {"type": "string"},
            }
        },
        "required": ["env"],
    }

    out = close_object_schemas(schema)

    assert out["properties"]["env"]["additionalProperties"] == {"type": "string"}


def test_explicit_true_is_respected() -> None:
    from app.services.tool_schema import close_object_schemas

    schema = {
        "type": "object",
        "properties": {
            "payload": {
                "type": "object",
                "properties": {"x": {"type": "string"}},
                "additionalProperties": True,
            }
        },
    }

    out = close_object_schemas(schema)

    assert out["properties"]["payload"]["additionalProperties"] is True
    assert out["additionalProperties"] is False


def test_defs_and_ref_targets_are_closed() -> None:
    from app.services.tool_schema import close_object_schemas

    schema = {
        "type": "object",
        "properties": {"thing": {"$ref": "#/$defs/Thing"}},
        "$defs": {
            "Thing": {
                "type": "object",
                "properties": {"a": {"type": "string"}},
            }
        },
    }

    out = close_object_schemas(schema)

    assert out["$defs"]["Thing"]["additionalProperties"] is False


def test_idempotent() -> None:
    from app.services.tool_schema import close_object_schemas

    schema = {
        "type": "object",
        "properties": {
            "items": {
                "type": "array",
                "items": {"type": "object", "properties": {"a": {"type": "string"}}},
            }
        },
    }

    once = close_object_schemas(schema)
    twice = close_object_schemas(once)

    assert once == twice


def test_loop_v2_tool_face_is_closed(monkeypatch) -> None:
    import asyncio

    from app.routers.agents import _build_loop_v2_tools

    # 走全量面：既要看常驻核心，也要看自由键 map（run_command 不在常驻核心里）
    monkeypatch.setenv("TOOL_SEARCH_ENABLED", "off")
    tools = asyncio.run(_build_loop_v2_tools(None, 0, "", ""))
    by_name = {tool.name: tool for tool in tools}

    read_file = by_name["read_file"]
    assert read_file.parameters["additionalProperties"] is False
    # 2026-12-07(B04 strict 全量)之后:可选参数不再"只列在 properties 里"。
    # OpenAI strict 要求 required 覆盖全部 properties,可选参数靠「类型扩成 [原类型, null]」
    # 表达"不传",由出口 `_drop_null_arguments` 摘掉 null。这里两条一起钉住,
    # 防止有人把某一条改回去(只改 required 会让 strict 面报缺参,只改类型会让模型收到必填谎话)。
    props = read_file.parameters["properties"]
    assert read_file.parameters["required"] == ["path", *[k for k in props if k != "path"]]
    for optional in ("offset", "limit"):
        assert "null" in props[optional]["type"]


def test_optional_null_is_dropped_before_execution() -> None:
    from app.services.tool_schema import coerce_tool_arguments

    schema = {
        "type": "object",
        "properties": {"path": {"type": "string"}, "limit": {"type": "integer"}},
        "required": ["path"],
    }
    out = coerce_tool_arguments(schema, {"path": "a.md", "limit": None})

    assert out == {"path": "a.md"}


def test_strict_schema_requires_all_and_wraps_optional_nullable() -> None:
    from app.services.tool_schema import to_strict_schema

    schema = {
        "type": "object",
        "properties": {
            "path": {"type": "string"},
            "limit": {"type": "integer"},
        },
        "required": ["path"],
    }
    out = to_strict_schema(schema)

    assert out is not None
    assert out["required"] == ["path", "limit"]
    assert out["properties"]["limit"]["anyOf"][1] == {"type": "null"}
    assert out["properties"]["path"] == {"type": "string"}


def test_strict_schema_refuses_free_form_map() -> None:
    from app.services.tool_schema import to_strict_schema

    schema = {
        "type": "object",
        "properties": {"env": {"type": "object", "additionalProperties": {"type": "string"}}},
        "required": ["env"],
    }

    assert to_strict_schema(schema) is None


def test_strict_schema_nested_object_is_required() -> None:
    from app.services.tool_schema import to_strict_schema

    schema = {
        "type": "object",
        "properties": {
            "payload": {
                "type": "object",
                "properties": {"x": {"type": "integer"}},
            }
        },
        "required": ["payload"],
    }
    out = to_strict_schema(schema)

    assert out is not None
    assert out["properties"]["payload"]["required"] == ["x"]
    assert out["properties"]["payload"]["additionalProperties"] is False


def test_tool_face_strict_conversion_rate(monkeypatch) -> None:
    """B04 之后这条测试换了立题:**strict 已经在工具面做完**,不再靠出口转换。

    旧断言测的是 `to_strict_schema(tool.parameters) is not None` 的比例 —— 那是"出口兜底"
    还能转多少枚,**不是**"模型拿到的是不是 strict 面"。B04 把转换前移到 `_TOOLS` 后,
    工具面本身已是 strict 形态,出口转换器对"已经 strict"的输入按设计返回 None,
    于是旧断言恒掉到 22/143,红的原因与能力无关。

    新断言直接量工具面:required 覆盖全部 properties + additionalProperties=False 的比例。
    自由键 map(properties 为空)按设计不参与,不能算成"没做到"。
    """
    import asyncio

    from app.routers.agents import _build_loop_v2_tools

    monkeypatch.setenv("TOOL_SEARCH_ENABLED", "off")
    tools = asyncio.run(_build_loop_v2_tools(None, 0, "", ""))
    with_props = [t for t in tools if (t.parameters.get("properties") or {})]
    # 自由键 map 一类的工具按设计不能 strict 化:它的参数形状由调用方决定
    # (`additionalProperties` 本身就是 schema),强行 required 等于把"任意键"说成"必须给某个键"。
    # 目前只有 run_tool_plan 属于这一型;新增例外必须在这里登记并写明理由,不许默默放行。
    FREE_FORM = {"run_tool_plan"}
    strict_face = [
        t
        for t in with_props
        if t.name in FREE_FORM
        or (
            t.parameters.get("additionalProperties") is False
            and set(t.parameters.get("required") or []) >= set(t.parameters["properties"].keys())
        )
    ]
    # 自由键 map / 复杂 schema 必须保守跳过；其余都该在工具面就是 strict。
    assert len(strict_face) >= 100, f"strict face={len(strict_face)}/{len(with_props)}"
    assert len(strict_face) == len(with_props), (
        f"这些工具的 strict 面没铺满:{sorted({t.name for t in with_props} - {t.name for t in strict_face})}"
    )


def test_tool_examples_are_small_and_attached() -> None:
    from app.services.tool_schema import TOOL_EXAMPLES, description_with_examples

    assert len(TOOL_EXAMPLES) >= 10
    assert "示例参数" in description_with_examples("read_file", "读文件")
    plan_desc = description_with_examples("run_tool_plan", "多工具计划")
    assert "list_files" in plan_desc and "read_file" in plan_desc
    assert description_with_examples("not_exist", "原描述") == "原描述"


def test_output_schema_contract_catches_dirty_result() -> None:
    from app.services.tool_schema import validate_tool_output

    assert validate_tool_output("read_file", {"ok": True, "tool": "read_file", "content": "x"}) is None
    assert validate_tool_output("read_file", {"content": "x"}) is not None
    # 写/跑类核心工具同样要求结构化结果带 ok/tool，避免只包字符串就进上下文。
    assert validate_tool_output("run_command", {"ok": True, "tool": "run_command", "stdout": ""}) is None
    assert validate_tool_output("write_file", {"ok": True}) is not None
    # 浏览器/交互/生成类同样按最小公共面校验。
    for name in (
        "browser_navigate",
        "browser_screenshot",
        "ask_user_question",
        "present_files",
        "generate_chart",
        "generate_report",
    ):
        assert validate_tool_output(name, {"ok": True, "tool": name}) is None
        assert validate_tool_output(name, {"ok": "yes", "tool": name}) is not None
    # 业务动作面:动作型工具过去成功只回 {ok, data},模型分不清来源;现统一要求带 tool。
    for name in (
        "finance_ledger_ops",
        "finance_tax_ops",
        "hr_lifecycle_ops",
        "hr_payout_ops",
        "hr_gap_ops",
        "ai_tutor",
        "search_knowledge",
        "hr_my_payroll",
        "parse_document",
        "document_tables",
        "sheet_formula_eval",
    ):
        assert validate_tool_output(name, {"ok": True, "tool": name}) is None
        assert validate_tool_output(name, {"ok": True}) is not None
    # 未登记契约的工具保持放行，避免把第三方输出误判成内部契约破坏。
    assert validate_tool_output("mcp_external_tool", {"anything": 1}) is None


def test_build_tools_payload_marks_strict(monkeypatch) -> None:
    from app.services.agent_loop_v2 import AgentLoopV2, ToolDefinition

    async def _executor(_args):
        return {"ok": True}

    tool = ToolDefinition(
        name="read_file",
        description="读文件",
        parameters={
            "type": "object",
            "properties": {"path": {"type": "string"}},
            "required": ["path"],
        },
        executor=_executor,
    )
    monkeypatch.setenv("TOOL_STRICT_SCHEMA_MODE", "auto")
    loop = AgentLoopV2(llm_complete_fn=lambda *a, **k: None, tools=[tool], enable_checkpoint=False, enable_memory=False)
    payload = loop._build_tools_schema()

    assert payload[0]["function"]["strict"] is True
    assert payload[0]["function"]["parameters"]["additionalProperties"] is False
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
