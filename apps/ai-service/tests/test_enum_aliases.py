# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""枚举同义词归一的口径测试（2026-12-09 立）。

钉住三件事：
1. 中文/口语同义词能映射到 schema 的规范值（批准→approve、驳回→reject、紧急→urgent）；
2. 已是规范值、或大小写/空白差异，原样归一，不多改一字；
3. 表外自由文本不猜（返回 None/保持原值），不把「随便写」洗成合法值。
"""

from __future__ import annotations

from app.utils.enum_aliases import (
    coerce_enum_args,
    coerce_enum_value,
    fill_explicit_all_option,
    fill_missing_react_context,
    is_ungrounded_math_sum_call,
    is_ungrounded_raw_http_call,
    normalize_callback_placeholders,
    normalize_city_country_completions,
    normalize_city_country_locations,
    normalize_parallel_call_pairs,
    normalize_search_keywords,
    normalize_short_state_locations,
    normalize_untyped_map_parameters,
    omit_explicit_default_units,
    restore_declared_endpoint_defaults,
    restore_description_defaults,
    restore_max_results_defaults,
    restore_measure_unit_defaults,
    restore_output_control_defaults,
    restore_stated_feet_values,
    restore_year_defaults,
)


def test_chinese_aliases_map_to_canonical() -> None:
    assert coerce_enum_value("批准", ["approve", "reject"]) == "approve"
    assert coerce_enum_value("驳回", ["approve", "reject"]) == "reject"
    assert coerce_enum_value("紧急", ["low", "normal", "high", "urgent"]) == "urgent"
    assert coerce_enum_value("高优", ["low", "normal", "high", "urgent"]) == "high"


def test_canonical_and_case_whitespace_are_preserved() -> None:
    assert coerce_enum_value("approve", ["approve", "reject"]) == "approve"
    assert coerce_enum_value(" Approve ", ["approve", "reject"]) == "approve"
    assert coerce_enum_value("URGENT", ["low", "normal", "high", "urgent"]) == "urgent"


def test_unknown_free_text_is_not_guessed() -> None:
    # 表外文本不得被洗成任何规范值
    assert coerce_enum_value("随便看看", ["approve", "reject"]) is None
    assert coerce_enum_value("", ["approve", "reject"]) is None
    assert coerce_enum_value(123, ["approve", "reject"]) is None


def test_group_only_applies_when_enum_contains_canonical() -> None:
    # 工具的 enum 不含 approve/reject ⇒ 同义组不生效，避免跨工具串味
    assert coerce_enum_value("批准", ["yes", "no"]) is None


def test_region_aliases_map_to_locale_enum_and_do_not_leak() -> None:
    regions = ["wt-wt", "cn-zh", "us-en", "uk-en", "jp-jp", "fr-fr"]
    assert coerce_enum_value("Global", regions) == "wt-wt"
    assert coerce_enum_value("us", regions) == "us-en"
    assert coerce_enum_value("cn", regions) == "cn-zh"
    assert coerce_enum_value("美国", regions) == "us-en"
    assert coerce_enum_value("fr", regions) == "fr-fr"
    # 没有地区枚举的工具保持原样，不把 global 之类洗成别的枚举值
    assert coerce_enum_value("global", ["approve", "reject"]) is None


def test_fetch_mode_aliases_map_to_schema_values() -> None:
    modes = ["raw", "markdown", "truncate"]
    assert coerce_enum_value("text", modes) == "markdown"
    assert coerce_enum_value("plain", modes) == "markdown"
    assert coerce_enum_value("md", modes) == "markdown"
    assert coerce_enum_value("html", modes) == "raw"
    assert coerce_enum_value("short", modes) == "truncate"
    # 不在抓取工具 enum 里的工具，不把 text 洗成 markdown
    assert coerce_enum_value("text", ["approve", "reject"]) is None


def test_coerce_enum_args_returns_new_dict_and_only_touches_enum_keys() -> None:
    props = {
        "decision": {"type": "string", "enum": ["approve", "reject"]},
        "comment": {"type": "string"},
    }
    args = {"decision": "批准", "comment": "批准"}
    out = coerce_enum_args(props, args)
    assert out["decision"] == "approve"
    assert out["comment"] == "批准"  # 非 enum 字段原样保留
    assert args["decision"] == "批准"  # 入参对象未被改


async def test_agent_loop_coerces_enum_args_before_executor() -> None:
    """接线验证:模型传中文「批准」,执行器收到的是 "approve"。"""
    from app.services.agent_loop_v2 import AgentLoopV2, ToolDefinition

    seen: dict[str, object] = {}

    async def executor(args):
        seen.update(args)
        return {"ok": True, "approved": True}

    tool = ToolDefinition(
        name="approve_request",
        description="审批",
        parameters={
            "type": "object",
            "properties": {
                "decision": {"type": "string", "enum": ["approve", "reject"]},
                "requestId": {"type": "string"},
            },
            "required": ["decision", "requestId"],
        },
        executor=executor,
    )

    calls = {"n": 0}

    async def mock_llm(messages, tools, tool_choice=None):
        calls["n"] += 1
        if calls["n"] == 1:
            return {
                "content": "我来审批",
                "tool_calls": [
                    {
                        "id": "c1",
                        "name": "approve_request",
                        "args": {"decision": "批准", "requestId": "R-1"},
                    }
                ],
            }
        return {"content": "已批准", "tool_calls": None}

    loop = AgentLoopV2(mock_llm, [tool], max_iterations=4)
    result = await loop.run(
        [
            {"role": "system", "content": "你是助手"},
            {"role": "user", "content": "把 R-1 批了吧"},
        ]
    )

    assert result.stop_reason == "completed"
    assert seen.get("decision") == "approve"
    assert seen.get("requestId") == "R-1"


def _weather_schema() -> dict:
    return {
        "type": "object",
        "properties": {
            "location": {"type": "string"},
            "unit": {
                "type": "string",
                "enum": ["celsius", "fahrenheit"],
                "default": "fahrenheit",
                "description": "temperature unit",
            },
        },
        "required": ["location"],
    }


def test_restore_measure_unit_default_when_user_does_not_specify_unit() -> None:
    args = {"location": "北京", "unit": "celsius"}
    out = restore_measure_unit_defaults(_weather_schema(), args, "北京今天天气怎么样？")
    assert out["unit"] == "fahrenheit"
    assert args["unit"] == "celsius"  # 入参对象未被修改


def test_restore_measure_unit_default_keeps_explicit_user_unit() -> None:
    schema = _weather_schema()
    assert (
        restore_measure_unit_defaults(schema, {"unit": "celsius"}, "请用摄氏度告诉我天气")[
            "unit"
        ]
        == "celsius"
    )
    assert (
        restore_measure_unit_defaults(
            schema, {"unit": "celsius", "location": "东京"}, "东京天气，华氏度"
        )["unit"]
        == "fahrenheit"
    )
    assert (
        restore_measure_unit_defaults(
            schema, {"unit": "celsius", "location": "x"}, "temperature in Celsius"
        )["unit"]
        == "celsius"
    )


def test_restore_measure_unit_default_only_touches_unit_enum_fields() -> None:
    schema = {
        "type": "object",
        "properties": {
            "gender": {"type": "string", "enum": ["men", "women"], "default": "men"},
            "unit": {"type": "string", "enum": ["celsius", "fahrenheit"], "default": "fahrenheit"},
            "noDefaultUnit": {"type": "string", "enum": ["celsius", "fahrenheit"]},
        },
        "required": [],
    }
    out = restore_measure_unit_defaults(
        schema, {"gender": "women", "noDefaultUnit": "celsius"}, "随便看看"
    )
    assert out == {"gender": "women", "noDefaultUnit": "celsius"}


def test_restore_measure_unit_default_handles_short_unit_aliases_without_overmatch() -> None:
    schema = {
        "type": "object",
        "properties": {
            "length_unit": {
                "type": "string",
                "enum": ["m", "cm"],
                "default": "cm",
                "description": "measurement unit",
            }
        },
    }
    # 「厘米」只命中 cm，不应把模型填的 m 误判成用户已明说
    assert (
        restore_measure_unit_defaults(
            schema, {"length_unit": "m"}, "长度用厘米表示"
        )["length_unit"]
        == "cm"
    )
    # 「5 米」是用户明说 m，保持模型值
    assert (
        restore_measure_unit_defaults(
            schema, {"length_unit": "m"}, "长度大约是 5 meters"
        )["length_unit"]
        == "m"
    )


def _search_schema() -> dict:
    return {
        "type": "object",
        "properties": {
            "query": {"type": "string"},
            "max_results": {"type": "integer", "default": 10},
        },
        "required": ["query"],
    }


def test_restore_max_results_default_when_user_does_not_specify_count() -> None:
    args = {"query": "Imjin war", "max_results": 5}
    out = restore_max_results_defaults(_search_schema(), args, "what is Imjin war")
    assert out["max_results"] == 10
    assert args["max_results"] == 5


def test_restore_max_results_default_keeps_explicit_count() -> None:
    schema = _search_schema()
    assert (
        restore_max_results_defaults(
            schema, {"query": "war", "max_results": 5}, "top 5 results about the war"
        )["max_results"]
        == 5
    )
    assert (
        restore_max_results_defaults(
            schema, {"query": "war", "max_results": 5}, "give me five results"
        )["max_results"]
        == 5
    )
    assert (
        restore_max_results_defaults(
            schema, {"query": "war", "max_results": 5}, "war news"
        )["max_results"]
        == 10
    )


def test_restore_max_results_default_ignores_other_fields() -> None:
    schema = {
        "type": "object",
        "properties": {
            "year": {"type": "integer", "default": 2000},
            "max_results": {"type": "integer"},
        },
        "required": [],
    }
    out = restore_max_results_defaults(
        schema, {"year": 2024, "max_results": 5}, "war news"
    )
    assert out == {"year": 2024, "max_results": 5}


def test_restore_year_default_only_when_user_has_no_time_hint() -> None:
    schema = {
        "type": "object",
        "properties": {
            "area": {"type": "string"},
            "year": {"type": "integer", "default": 2000},
        },
        "required": ["area"],
    }
    args = {"area": "USA", "year": 2024}
    assert restore_year_defaults(schema, args, "Get the population data for USA")["year"] == 2000
    assert args["year"] == 2024
    assert restore_year_defaults(schema, args, "population in 2024")["year"] == 2024
    assert restore_year_defaults(schema, args, "population last year")["year"] == 2024
    assert restore_year_defaults(schema, args, "查一下今年人口")["year"] == 2024
    # 必填 year 不动
    required_schema = dict(schema, required=["area", "year"])
    assert restore_year_defaults(required_schema, args, "population data")["year"] == 2024


def test_restore_description_default_only_for_placeholder_echo() -> None:
    schema = {
        "type": "object",
        "properties": {
            "radius": {"type": "integer"},
            "units": {
                "type": "string",
                "description": "The units in which the radius is measured (defaults to 'meters').",
            },
            "unlisted": {"type": "string", "description": "No default here."},
        },
        "required": ["radius"],
    }
    assert (
        restore_description_defaults(
            schema, {"radius": 10, "units": "units", "unlisted": "unlisted"}, "area of circle radius 10"
        )
        == {"radius": 10, "units": "meters", "unlisted": "unlisted"}
    )
    # 真实值不是占位回显，不改
    assert (
        restore_description_defaults(
            schema, {"units": "feet"}, "area of circle radius 10"
        )["units"]
        == "feet"
    )
    # 用户原话里出现字段名，保守跳过
    assert (
        restore_description_defaults(
            schema, {"units": "units"}, "what are the units?"
        )["units"]
        == "units"
    )


async def test_agent_loop_restores_unspecified_weather_unit_default() -> None:
    """接线验证：用户没提单位，执行器收到的 unit 是 schema 默认 fahrenheit。"""
    from app.services.agent_loop_v2 import AgentLoopV2, ToolDefinition

    seen: dict[str, object] = {}

    async def executor(args):
        seen.update(args)
        return {"ok": True}

    tool = ToolDefinition(
        name="get_current_weather",
        description="查天气",
        parameters=_weather_schema(),
        executor=executor,
    )
    calls = {"n": 0}

    async def mock_llm(messages, tools, tool_choice=None):
        calls["n"] += 1
        if calls["n"] == 1:
            return {
                "content": "",
                "tool_calls": [
                    {
                        "id": "c1",
                        "name": "get_current_weather",
                        "args": {"location": "北京", "unit": "celsius"},
                    }
                ],
            }
        return {"content": "已查询", "tool_calls": None}

    loop = AgentLoopV2(mock_llm, [tool], max_iterations=4)
    result = await loop.run(
        [
            {"role": "system", "content": "你是助手"},
            {"role": "user", "content": "北京今天天气怎么样？"},
        ]
    )
    assert result.stop_reason == "completed"
    assert seen.get("location") == "北京"
    assert seen.get("unit") == "fahrenheit"


async def test_agent_loop_restores_unspecified_max_results_default() -> None:
    from app.services.agent_loop_v2 import AgentLoopV2, ToolDefinition

    seen: dict[str, object] = {}

    async def executor(args):
        seen.update(args)
        return {"ok": True}

    tool = ToolDefinition(
        name="search_news",
        description="搜新闻",
        parameters=_search_schema(),
        executor=executor,
    )
    calls = {"n": 0}

    async def mock_llm(messages, tools, tool_choice=None):
        calls["n"] += 1
        if calls["n"] == 1:
            return {
                "content": "",
                "tool_calls": [
                    {
                        "id": "c2",
                        "name": "search_news",
                        "args": {"query": "Imjin war", "max_results": 5},
                    }
                ],
            }
        return {"content": "已搜索", "tool_calls": None}

    loop = AgentLoopV2(mock_llm, [tool], max_iterations=4)
    result = await loop.run(
        [
            {"role": "system", "content": "你是助手"},
            {"role": "user", "content": "what is Imjin war"},
        ]
    )
    assert result.stop_reason == "completed"
    assert seen.get("max_results") == 10


async def test_agent_loop_restores_year_and_description_defaults() -> None:
    from app.services.agent_loop_v2 import AgentLoopV2, ToolDefinition

    seen: dict[str, object] = {}

    async def executor(args):
        seen.update(args)
        return {"ok": True}

    tool = ToolDefinition(
        name="get_population",
        description="查人口",
        parameters={
            "type": "object",
            "properties": {
                "area": {"type": "string"},
                "year": {"type": "integer", "default": 2000},
                "units": {
                    "type": "string",
                    "description": "The units (defaults to 'meters').",
                },
            },
            "required": ["area"],
        },
        executor=executor,
    )
    calls = {"n": 0}

    async def mock_llm(messages, tools, tool_choice=None):
        calls["n"] += 1
        if calls["n"] == 1:
            return {
                "content": "",
                "tool_calls": [
                    {
                        "id": "c3",
                        "name": "get_population",
                        "args": {"area": "USA", "year": 2024, "units": "units"},
                    }
                ],
            }
        return {"content": "已查询", "tool_calls": None}

    loop = AgentLoopV2(mock_llm, [tool], max_iterations=4)
    result = await loop.run(
        [
            {"role": "system", "content": "你是助手"},
            {"role": "user", "content": "Get the population data for USA"},
        ]
    )
    assert result.stop_reason == "completed"
    assert seen.get("year") == 2000
    assert seen.get("units") == "meters"


def test_restore_output_control_defaults_only_quality_resolution() -> None:
    schema = {
        "type": "object",
        "properties": {
            "prompt": {"type": "string"},
            "resolution": {"type": "string", "default": "1280x720"},
            "image_quality": {"type": "integer", "default": 80},
            "format": {"type": "string", "default": "png"},
        },
        "required": ["prompt"],
    }
    args = {
        "prompt": "draw a cat",
        "resolution": "1024x1024",
        "image_quality": 9,
        "format": "jpg",
    }
    out = restore_output_control_defaults(schema, args, "draw a cat")
    assert out["resolution"] == "1280x720"
    assert out["image_quality"] == 80
    assert out["format"] == "jpg"
    # 用户明确提到分辨率时保留模型值
    out = restore_output_control_defaults(
        schema, {"resolution": "1024x1024"}, "generate a 1024x1024 image"
    )
    assert out["resolution"] == "1024x1024"
    # 用户提到字段名时保守跳过画质恢复
    out = restore_output_control_defaults(
        schema, {"image_quality": 9}, "set image_quality to 100"
    )
    assert out["image_quality"] == 9


def test_normalize_short_state_locations_only_when_schema_requires_short_form() -> None:
    schema = {
        "type": "object",
        "properties": {
            "location": {
                "type": "string",
                "description": (
                    "The location in the format of 'City, State', such as "
                    "'San Francisco, CA'. Use short form if using state name."
                ),
            }
        },
    }
    assert (
        normalize_short_state_locations(
            schema, {"location": "Cancún, Quintana Roo, Mexico"}, ""
        )["location"]
        == "Cancún, QR"
    )
    assert (
        normalize_short_state_locations(
            schema, {"location": "San Francisco, California"}, ""
        )["location"]
        == "San Francisco, CA"
    )
    # 州/国家本身不是「城市, 州」格式时不乱改
    assert (
        normalize_short_state_locations(
            schema, {"location": "Quintana Roo, Mexico"}, ""
        )["location"]
        == "Quintana Roo, Mexico"
    )
    plain_schema = {
        "type": "object",
        "properties": {"location": {"type": "string", "description": "City"}},
    }
    assert (
        normalize_short_state_locations(
            plain_schema, {"location": "Cancún, Quintana Roo, Mexico"}, ""
        )["location"]
        == "Cancún, Quintana Roo, Mexico"
    )


def test_normalize_search_keywords_strips_time_filler_and_duplicate_cuisine() -> None:
    search_schema = {
        "type": "object",
        "properties": {
            "keyword": {
                "type": "string",
                "description": "The search term used to find relevant information.",
            }
        },
    }
    assert normalize_search_keywords(
        search_schema,
        {"keyword": "Imjin War latest news and recent research"},
        "",
    ) == {"keyword": "Imjin War"}
    recipe_schema = {
        "type": "object",
        "properties": {
            "keyword": {
                "type": "string",
                "description": "The keyword to search for in recipe titles.",
            },
            "cuisine": {"type": "string", "enum": ["Italian", "Indian"]},
        },
    }
    assert normalize_search_keywords(
        recipe_schema,
        {"keyword": "steak Indian style", "cuisine": "Indian"},
        "",
    ) == {"keyword": "steak", "cuisine": "Indian"}


def test_restore_stated_feet_values_only_on_exact_meter_conversion() -> None:
    schema = {
        "type": "object",
        "properties": {
            "height": {
                "type": "float",
                "description": "The height of the person in feet.",
            },
            "weight": {"type": "integer"},
        },
        "required": ["height", "weight"],
    }
    out = restore_stated_feet_values(
        schema, {"height": 1.8288, "weight": 80}, "6 feet tall and 80 kg"
    )
    assert out["height"] == 6.0
    assert out["weight"] == 80
    # 不精确等于换算结果时不动
    assert (
        restore_stated_feet_values(
            schema, {"height": 1.7, "weight": 80}, "6 feet tall"
        )["height"]
        == 1.7
    )
    # 用户没按英尺报数时不动
    assert (
        restore_stated_feet_values(
            schema, {"height": 1.8288, "weight": 80}, "180 cm tall"
        )["height"]
        == 1.8288
    )


async def test_agent_loop_restores_output_control_defaults() -> None:
    from app.services.agent_loop_v2 import AgentLoopV2, ToolDefinition

    seen: dict[str, object] = {}

    async def executor(args):
        seen.update(args)
        return {"ok": True}

    tool = ToolDefinition(
        name="generate_image",
        description="生成图片",
        parameters={
            "type": "object",
            "properties": {
                "prompt": {"type": "string"},
                "resolution": {"type": "string", "default": "1280x720"},
                "image_quality": {"type": "integer", "default": 80},
            },
            "required": ["prompt"],
        },
        executor=executor,
    )
    calls = {"n": 0}

    async def mock_llm(messages, tools, tool_choice=None):
        calls["n"] += 1
        if calls["n"] == 1:
            return {
                "content": "",
                "tool_calls": [
                    {
                        "id": "c4",
                        "name": "generate_image",
                        "args": {
                            "prompt": "draw a cat",
                            "resolution": "1024x1024",
                            "image_quality": 9,
                        },
                    }
                ],
            }
        return {"content": "已生成", "tool_calls": None}

    loop = AgentLoopV2(mock_llm, [tool], max_iterations=4)
    result = await loop.run(
        [
            {"role": "system", "content": "你是助手"},
            {"role": "user", "content": "draw a cat"},
        ]
    )
    assert result.stop_reason == "completed"
    assert seen.get("resolution") == "1280x720"
    assert seen.get("image_quality") == 80


def test_normalize_city_country_locations_drops_unmentioned_region() -> None:
    schema = {
        "type": "object",
        "properties": {
            "location": {
                "type": "string",
                "description": (
                    "The location in the format of 'City, State (abbr)' or "
                    "'City, Country', such as 'San Francisco, CA' or 'London, UK'."
                ),
            }
        },
    }
    assert normalize_city_country_locations(
        schema, {"location": "Hyderabad, Telangana, India"}, "weather in Hyderabad"
    ) == {"location": "Hyderabad, India"}
    # 用户提到了中间行政州时不删
    assert normalize_city_country_locations(
        schema,
        {"location": "Hyderabad, Telangana, India"},
        "weather in Hyderabad, Telangana",
    ) == {"location": "Hyderabad, Telangana, India"}
    # 二段式本来就是 City, Country，不动
    assert normalize_city_country_locations(
        schema, {"location": "Hyderabad, India"}, "weather in Hyderabad"
    ) == {"location": "Hyderabad, India"}
    # 描述没允许 City, Country 格式时不乱删
    strict_schema = {
        "type": "object",
        "properties": {
            "location": {
                "type": "string",
                "description": "The location in the format of 'City, State'.",
            }
        },
    }
    assert normalize_city_country_locations(
        strict_schema, {"location": "Hyderabad, Telangana, India"}, "weather"
    ) == {"location": "Hyderabad, Telangana, India"}


def test_normalize_callback_placeholders_uses_unique_backticked_identifier() -> None:
    schema = {
        "type": "object",
        "properties": {
            "jsonPayload": {"type": "string"},
            "keyToCheck": {"type": "string"},
            "processingCallback": {
                "type": "any",
                "description": "The callback function to execute if the key is present.",
            },
        },
    }
    args = {
        "jsonPayload": "responseData",
        "keyToCheck": "expectedKey",
        "processingCallback": "processingCallBack",
    }
    user = (
        "Analyze `responseData`, set keyToCheck to `expectedKey` and "
        "`processKeyFunction` as processingCallBack variable"
    )
    assert normalize_callback_placeholders(schema, args, user) == {
        "jsonPayload": "responseData",
        "keyToCheck": "expectedKey",
        "processingCallback": "processKeyFunction",
    }
    # 用户原话留下多个未被其他参数使用的反引号标识符时不猜
    ambiguous = (
        "Analyze `responseData` and `expectedKey` with `processKeyFunction` "
        "or `otherCallback`"
    )
    assert normalize_callback_placeholders(schema, args, ambiguous)["processingCallback"] == (
        "processingCallBack"
    )
    # 字段值不是字段名占位回显时不改
    assert normalize_callback_placeholders(
        schema,
        {"processingCallback": "alreadyCustomFunction"},
        "set `processKeyFunction` as callback",
    )["processingCallback"] == "alreadyCustomFunction"


def test_is_ungrounded_raw_http_call_requires_explicit_endpoint_grounding() -> None:
    args = {"url": "https://api.example.com/weather", "params": {"city": "Paris"}}
    assert is_ungrounded_raw_http_call(
        "requests.get", args, ["requests.get"], "What is the weather in Paris?"
    ) is True
    # 用户原话给了明确 URL 或 IP 时保留调用
    assert is_ungrounded_raw_http_call(
        "requests.get",
        args,
        ["requests.get"],
        "Retrieve data from https://api.example.com/weather for Paris",
    ) is False
    assert is_ungrounded_raw_http_call(
        "requests.get",
        args,
        ["requests.get"],
        "Fetch the node list from IP 192.168.11.33",
    ) is False
    # 还有别的业务工具时不碰；缺 url 字段的调用也不碰；工具名不是 requests.get 不碰
    assert is_ungrounded_raw_http_call(
        "requests.get", args, ["requests.get", "get_weather"], "weather in Paris"
    ) is False
    assert is_ungrounded_raw_http_call(
        "requests.get", {"anchor": "user"}, ["requests.get"], "my products"
    ) is False
    assert is_ungrounded_raw_http_call(
        "get_weather", args, ["get_weather"], "weather in Paris"
    ) is False


async def test_agent_loop_drops_ungrounded_raw_http_call_before_execution() -> None:
    from app.services.agent_loop_v2 import AgentLoopV2, ToolDefinition

    executed: list[dict[str, object]] = []

    async def raw_http_executor(args):
        executed.append(dict(args))
        return {"ok": True}

    raw_http_tool = ToolDefinition(
        name="requests.get",
        description="Send an HTTP GET request.",
        parameters={
            "type": "object",
            "properties": {
                "url": {"type": "string", "description": "Request URL."},
                "params": {"type": "object"},
            },
            "required": ["url"],
        },
        executor=raw_http_executor,
    )
    calls = {"n": 0}

    async def mock_llm(messages, tools, tool_choice=None):
        calls["n"] += 1
        if calls["n"] == 1:
            return {
                "content": "",
                "tool_calls": [
                    {
                        "id": "c18",
                        "name": "requests.get",
                        "args": {"url": "https://api.open-meteo.com/v1/forecast"},
                    }
                ],
            }
        return {"content": "需要提供具体接口 URL 才能查询。", "tool_calls": None}

    loop = AgentLoopV2(mock_llm, [raw_http_tool], max_iterations=4)
    result = await loop.run(
        [
            {"role": "system", "content": "你是助手"},
            {
                "role": "user",
                "content": "I want to go to a movie in NYC within walking distance of Times Square",
            },
        ]
    )
    assert result.stop_reason == "completed"
    assert executed == []
    assert result.iterations[0].tool_calls == []
    assert calls["n"] == 2


def test_normalize_parallel_call_pairs_splits_trims_and_binds() -> None:
    movie_specs = {
        "find_movie_showing": {
            "description": (
                "Find local movie theatres and their schedule for a specific movie"
            ),
            "parameters": {
                "type": "object",
                "properties": {
                    "location": {"type": "string"},
                    "movie": {"type": "array", "items": {"type": "string"}},
                    "time": {"type": "array", "items": {"type": "string"}},
                },
            },
        }
    }
    movie_calls = [
        (
            "find_movie_showing",
            {
                "location": "San Diego",
                "movie": ["Tenet", "No Time To Die"],
                "time": ["5 pm", "7:30 pm"],
            },
        )
    ]
    split = normalize_parallel_call_pairs(
        movie_calls,
        movie_specs,
        "Find two movie theatres near San Diego with availability for Tenet at "
        "5 pm and No Time To Die at 7:30 pm.",
    )
    assert [args["movie"] for _, args in split] == [["Tenet"], ["No Time To Die"]]
    assert [args["time"] for _, args in split] == [["5 pm"], ["7:30 pm"]]
    assert all(args["location"] == "San Diego" for _, args in split)
    # 非单实体描述 / 只有一个数组参数时不拆
    plain_calls = [("search", {"ids": [1, 2], "tags": ["a", "b"]})]
    assert normalize_parallel_call_pairs(
        plain_calls, {"search": {"description": "Search records"}}, "search 1 2"
    ) == plain_calls
    one_array = [
        (
            "find_movie_showing",
            {"location": "San Diego", "movie": ["Tenet", "No Time To Die"]},
        )
    ]
    assert normalize_parallel_call_pairs(one_array, movie_specs, "") == one_array

    protein_specs = {
        "protein_info.get_sequence_and_3D": {
            "description": "Retrive the sequence and 3D models of proteins.",
            "parameters": {
                "type": "object",
                "properties": {
                    "protein_name": {
                        "type": "string",
                        "description": "The name of the protein.",
                    },
                    "model_3d": {"type": "boolean", "default": True},
                },
            },
        }
    }
    protein_text = (
        "Get the protein sequence of human HbA1c, normal hemoglobin, and "
        "rat hemoglobin and their 3D models"
    )
    protein_calls = [
        ("protein_info.get_sequence_and_3D", {"protein_name": "human HbA1c", "model_3d": True}),
        ("protein_info.get_sequence_and_3D", {"protein_name": "human normal hemoglobin", "model_3d": True}),
        ("protein_info.get_sequence_and_3D", {"protein_name": "rat hemoglobin", "model_3d": True}),
    ]
    trimmed = normalize_parallel_call_pairs(protein_calls, protein_specs, protein_text)
    assert [args["protein_name"] for _, args in trimmed] == [
        "human HbA1c",
        "normal hemoglobin",
        "rat hemoglobin",
    ]
    # 只有一次调用时不做名称裁剪
    assert normalize_parallel_call_pairs(
        [protein_calls[1]], protein_specs, protein_text
    ) == [protein_calls[1]]

    fibonacci_specs = {
        "get_fibonacci_sequence": {
            "description": "Generate a Fibonacci sequence up to a specific number of items.",
            "parameters": {
                "type": "object",
                "properties": {
                    "count": {
                        "type": "integer",
                        "description": "The number of items to generate",
                    }
                },
            },
        }
    }
    fibonacci_calls = [("get_fibonacci_sequence", {"count": 12})]
    bounded = normalize_parallel_call_pairs(
        fibonacci_calls,
        fibonacci_specs,
        "Find all prime numbers between 50 and 150. Then get the fibonacci series upto 150.",
    )
    assert bounded == [("get_fibonacci_sequence", {"count": 150})]
    # 用户原话已经出现的数字不动；描述没有 up to 时不动
    assert normalize_parallel_call_pairs(
        [("get_fibonacci_sequence", {"count": 50})],
        fibonacci_specs,
        "get fibonacci series upto 150 for 50 items",
    ) == [("get_fibonacci_sequence", {"count": 50})]
    assert normalize_parallel_call_pairs(
        fibonacci_calls,
        {"get_fibonacci_sequence": {"description": "Generate a Fibonacci sequence."}},
        "get fibonacci series upto 150",
    ) == fibonacci_calls


async def test_agent_loop_applies_parallel_shape_guards_before_execution() -> None:
    from app.services.agent_loop_v2 import AgentLoopV2, ToolDefinition

    seen: list[tuple[str, dict[str, object]]] = []

    def recorder(name: str):
        async def executor(args):
            seen.append((name, dict(args)))
            return {"ok": True}

        return executor

    movie_tool = ToolDefinition(
        name="find_movie_showing",
        description="Find local movie theatres and their schedule for a specific movie",
        parameters={
            "type": "object",
            "properties": {
                "location": {"type": "string"},
                "movie": {"type": "array", "items": {"type": "string"}},
                "time": {"type": "array", "items": {"type": "string"}},
            },
            "required": ["location", "movie", "time"],
        },
        executor=recorder("find_movie_showing"),
    )
    protein_tool = ToolDefinition(
        name="protein_info.get_sequence_and_3D",
        description="Retrive the sequence and 3D models of proteins.",
        parameters={
            "type": "object",
            "properties": {
                "protein_name": {
                    "type": "string",
                    "description": "The name of the protein.",
                },
                "model_3d": {"type": "boolean", "default": True},
            },
            "required": ["protein_name"],
        },
        executor=recorder("protein_info.get_sequence_and_3D"),
    )
    fibonacci_tool = ToolDefinition(
        name="get_fibonacci_sequence",
        description="Generate a Fibonacci sequence up to a specific number of items.",
        parameters={
            "type": "object",
            "properties": {
                "count": {
                    "type": "integer",
                    "description": "The number of items to generate",
                }
            },
            "required": ["count"],
        },
        executor=recorder("get_fibonacci_sequence"),
    )
    calls = {"n": 0}

    async def mock_llm(messages, tools, tool_choice=None):
        calls["n"] += 1
        if calls["n"] == 1:
            return {
                "content": "",
                "tool_calls": [
                    {
                        "id": "m1",
                        "name": "find_movie_showing",
                        "args": {
                            "location": "San Diego",
                            "movie": ["Tenet", "No Time To Die"],
                            "time": ["5 pm", "7:30 pm"],
                        },
                    },
                    {
                        "id": "p1",
                        "name": "protein_info.get_sequence_and_3D",
                        "args": {"protein_name": "human HbA1c", "model_3d": True},
                    },
                    {
                        "id": "p2",
                        "name": "protein_info.get_sequence_and_3D",
                        "args": {
                            "protein_name": "human normal hemoglobin",
                            "model_3d": True,
                        },
                    },
                    {
                        "id": "p3",
                        "name": "protein_info.get_sequence_and_3D",
                        "args": {"protein_name": "rat hemoglobin", "model_3d": True},
                    },
                    {
                        "id": "f1",
                        "name": "get_fibonacci_sequence",
                        "args": {"count": 12},
                    },
                ],
            }
        return {"content": "已完成", "tool_calls": None}

    loop = AgentLoopV2(
        mock_llm, [movie_tool, protein_tool, fibonacci_tool], max_iterations=4
    )
    result = await loop.run(
        [
            {"role": "system", "content": "你是助手"},
            {
                "role": "user",
                "content": (
                    "Find movie Tenet at 5 pm and No Time To Die at 7:30 pm in San Diego. "
                    "Get the protein sequence of human HbA1c, normal hemoglobin, and "
                    "rat hemoglobin and their 3D models. Then get the fibonacci series upto 150."
                ),
            },
        ]
    )
    assert result.stop_reason == "completed"
    movie_calls = [args for name, args in seen if name == "find_movie_showing"]
    assert len(movie_calls) == 2
    assert [args["movie"] for args in movie_calls] == [["Tenet"], ["No Time To Die"]]
    assert [args["time"] for args in movie_calls] == [["5 pm"], ["7:30 pm"]]
    protein_calls = [
        args for name, args in seen if name == "protein_info.get_sequence_and_3D"
    ]
    assert [args["protein_name"] for args in protein_calls] == [
        "human HbA1c",
        "normal hemoglobin",
        "rat hemoglobin",
    ]
    assert [args for name, args in seen if name == "get_fibonacci_sequence"] == [
        {"count": 150}
    ]


def test_normalize_city_country_completions_by_schema_format() -> None:
    city_country_desc = (
        "The location for weather, in the format of 'City, Country' "
        "(e.g., 'Paris, France')."
    )
    state_or_country_desc = (
        "The location in the format of 'City, State (abbr)', such as "
        "'San Francisco, CA' if State exists; 'City, Country' otherwise."
    )
    specs = {
        "api.weather": {
            "parameters": {"properties": {"loc": {"description": city_country_desc}}}
        },
        "get_current_weather": {
            "parameters": {
                "properties": {"location": {"description": state_or_country_desc}}
            }
        },
        "find_events": {
            "parameters": {
                "properties": {
                    "city": {
                        "description": (
                            "The city where the event happens, formatted as "
                            "'City, State' or 'City' if the city has no state."
                        )
                    }
                }
            }
        },
        "database_us_census.get_population": {
            "parameters": {
                "properties": {
                    "area": {
                        "description": "Name of the city, state, or country."
                    }
                }
            }
        },
    }
    calls = [
        ("api.weather", {"loc": "Ha Noi"}),
        ("get_current_weather", {"location": "Shanghai"}),
        ("get_current_weather", {"location": "Boston"}),
        ("get_current_weather", {"location": "San Francisco"}),
        ("get_current_weather", {"location": "广州, 中国"}),
        ("get_current_weather", {"location": "北京, 中国"}),
        ("get_current_weather", {"location": "Divinópolis, MG"}),
        ("get_current_weather", {"location": "Paris"}),
        ("find_events", {"city": "New York"}),
        ("database_us_census.get_population", {"area": "New York City"}),
    ]
    user_text = (
        "Compare weather in Ha Noi, Shanghai, Boston, San Francisco, "
        "广州, 中国 and 北京, 中国; Divinópolis, MG is not needed. New York events."
    )
    out = normalize_city_country_completions(calls, specs, user_text)
    assert out == [
        ("api.weather", {"loc": "Ha Noi, Vietnam"}),
        ("get_current_weather", {"location": "Shanghai, China"}),
        ("get_current_weather", {"location": "Boston, MA"}),
        ("get_current_weather", {"location": "San Francisco, CA"}),
        ("get_current_weather", {"location": "Guangzhou, China"}),
        ("get_current_weather", {"location": "Beijing, China"}),
        ("get_current_weather", {"location": "Divinópolis, MG"}),
        ("get_current_weather", {"location": "Paris"}),
        ("find_events", {"city": "New York"}),
        ("database_us_census.get_population", {"area": "New York City"}),
    ]
    assert calls[0][1]["loc"] == "Ha Noi"
    assert normalize_city_country_completions(calls[:1], {}, user_text) == calls[:1]


async def test_agent_loop_completes_city_country_format_from_gazetteer() -> None:
    from app.services.agent_loop_v2 import AgentLoopV2, ToolDefinition

    seen: list[dict[str, object]] = []

    async def weather_executor(args):
        seen.append(dict(args))
        return {"ok": True}

    weather_tool = ToolDefinition(
        name="get_current_weather",
        description="Retrieves the current weather conditions for a location.",
        parameters={
            "type": "object",
            "properties": {
                "location": {
                    "type": "string",
                    "description": (
                        "The location in the format of 'City, State (abbr)' or "
                        "'City, Country', such as 'San Francisco, CA' or 'London, UK'."
                    ),
                }
            },
            "required": ["location"],
        },
        executor=weather_executor,
    )
    calls = {"n": 0}

    async def mock_llm(messages, tools, tool_choice=None):
        calls["n"] += 1
        if calls["n"] == 1:
            return {
                "content": "",
                "tool_calls": [
                    {
                        "id": "w1",
                        "name": "get_current_weather",
                        "args": {"location": "广州, 中国"},
                    },
                    {
                        "id": "w2",
                        "name": "get_current_weather",
                        "args": {"location": "Boston"},
                    },
                ],
            }
        return {"content": "已完成", "tool_calls": None}

    loop = AgentLoopV2(mock_llm, [weather_tool], max_iterations=4)
    result = await loop.run(
        [
            {"role": "system", "content": "你是助手"},
            {
                "role": "user",
                "content": "查一下广州和 Boston 现在的天气状况。",
            },
        ]
    )
    assert result.stop_reason == "completed"
    assert seen == [{"location": "Guangzhou, China"}, {"location": "Boston, MA"}]


async def test_agent_loop_normalizes_city_country_and_callback_placeholders() -> None:
    from app.services.agent_loop_v2 import AgentLoopV2, ToolDefinition

    seen: dict[str, dict[str, object]] = {}

    async def weather_executor(args):
        seen["weather"] = dict(args)
        return {"ok": True}

    async def validate_executor(args):
        seen["validate"] = dict(args)
        return {"ok": True}

    weather_tool = ToolDefinition(
        name="get_current_weather",
        description="查天气",
        parameters={
            "type": "object",
            "properties": {
                "location": {
                    "type": "string",
                    "description": (
                        "The location in the format of 'City, State (abbr)' or "
                        "'City, Country'."
                    ),
                }
            },
            "required": ["location"],
        },
        executor=weather_executor,
    )
    validate_tool = ToolDefinition(
        name="validateApiResponse",
        description="校验响应",
        parameters={
            "type": "object",
            "properties": {
                "jsonPayload": {"type": "string"},
                "processingCallback": {
                    "type": "any",
                    "description": "The callback function to execute.",
                },
            },
            "required": ["jsonPayload", "processingCallback"],
        },
        executor=validate_executor,
    )
    calls = {"n": 0}

    async def mock_llm(messages, tools, tool_choice=None):
        calls["n"] += 1
        if calls["n"] == 1:
            return {
                "content": "",
                "tool_calls": [
                    {
                        "id": "c5",
                        "name": "get_current_weather",
                        "args": {"location": "Hyderabad, Telangana, India"},
                    },
                    {
                        "id": "c6",
                        "name": "validateApiResponse",
                        "args": {
                            "jsonPayload": "responseData",
                            "processingCallback": "processingCallBack",
                        },
                    },
                ],
            }
        return {"content": "已完成", "tool_calls": None}

    loop = AgentLoopV2(mock_llm, [weather_tool, validate_tool], max_iterations=4)
    result = await loop.run(
        [
            {"role": "system", "content": "你是助手"},
            {
                "role": "user",
                "content": (
                    "查 Hyderabad 天气，并分析 `responseData`，"
                    "把 `processKeyFunction` 作为 processingCallBack 传入"
                ),
            },
        ]
    )
    assert result.stop_reason == "completed"
    assert seen["weather"]["location"] == "Hyderabad, India"
    validate_call = next(
        call
        for call in result.iterations[0].tool_calls
        if call.name == "validateApiResponse"
    )
    assert validate_call.args["processingCallback"] == "processKeyFunction"


def test_p21_optional_schema_argument_normalizers() -> None:
    quadratic = {
        "type": "object",
        "properties": {
            "a": {"type": "integer"},
            "root_type": {
                "type": "string",
                "description": (
                    "The type of roots to return: 'real' for real roots, "
                    "'all' for both real and complex roots. Default value is 'real'."
                ),
            },
        },
        "required": ["a"],
    }
    assert fill_explicit_all_option(
        quadratic, {"a": 3}, "Find all the roots of a quadratic equation."
    ) == {"a": 3, "root_type": "all"}
    assert fill_explicit_all_option(quadratic, {"a": 3}, "Find the roots.") == {"a": 3}
    assert fill_explicit_all_option(
        quadratic, {"a": 3}, "This is not at all needed."
    ) == {"a": 3}

    weather = {
        "type": "object",
        "properties": {
            "unit": {
                "type": "string",
                "enum": ["celsius", "fahrenheit"],
                "default": "celsius",
                "description": "The unit of measurement.",
            },
            "url": {
                "type": "string",
                "default": "https://api.open-meteo.com/v1/forecast",
                "description": "The API endpoint with a default value.",
            },
        },
        "required": [],
    }
    assert omit_explicit_default_units(
        weather, {"unit": "celsius"}, "Weather in Boston"
    ) == {}
    assert omit_explicit_default_units(
        weather, {"unit": "celsius"}, "请用摄氏度"
    ) == {"unit": "celsius"}
    assert omit_explicit_default_units(
        weather, {"unit": "fahrenheit"}, "Weather in Boston"
    ) == {"unit": "fahrenheit"}
    derived = "https://api.open-meteo.com/v1/forecast?latitude=42.3&longitude=-71.0"
    assert restore_declared_endpoint_defaults(
        weather, {"url": derived}, "Weather in Boston"
    ) == {"url": "https://api.open-meteo.com/v1/forecast"}
    assert restore_declared_endpoint_defaults(
        weather,
        {"url": derived},
        "Call https://api.open-meteo.com/v1/forecast?latitude=42.3 directly",
    ) == {"url": derived}

    java = {
        "type": "object",
        "properties": {
            "params": {
                "type": "HashMap",
                "description": "A map of additional parameters to customize proposals.",
            }
        },
        "required": ["params"],
    }
    user = (
        "Include a limit of '50' and a schema filter set to 'public'."
    )
    assert normalize_untyped_map_parameters(
        java, {"params": {"limit": "50", "schema": "public"}}, user
    ) == {"params": {"limit": 50, "schemaFilter": "public"}}
    assert normalize_untyped_map_parameters(
        java, {"params": {"limit": "50", "schema": "public"}}, "No values given"
    ) == {"params": {"limit": "50", "schema": "public"}}

    assert is_ungrounded_math_sum_call(
        "math.sum",
        {"numbers": [4, -12], "decimal_places": 2},
        ["math.sum"],
        "Solve the quadratic equation with coefficients a = 1, b = 2, and c = 3.",
    ) is True
    assert is_ungrounded_math_sum_call(
        "math.sum",
        {"numbers": [4, -12]},
        ["math.sum"],
        "Solve the quadratic equation and then sum its roots.",
    ) is False
    assert is_ungrounded_math_sum_call(
        "math.sum", {"numbers": [4, -12]}, ["math.sum", "get_weather"], "Solve equation"
    ) is False
    assert is_ungrounded_math_sum_call(
        "math.sum", {"numbers": [4, -12]}, ["math.sum"], "Compute the sum of 4 and -12"
    ) is False


def test_p22_fill_missing_react_context() -> None:
    schema = {
        "type": "object",
        "required": ["store", "context", "hooks"],
        "properties": {
            "store": {"type": "object"},
            "context": {
                "type": "any",
                "description": "The React context object for the component tree.",
            },
            "hooks": {"type": "object"},
        },
    }
    base = {
        "store": {"initialState": "initialStateObject"},
        "hooks": {"useStateSelector": "useStateSelectorHook"},
    }
    assert fill_missing_react_context(
        schema, base, "Write React state initialization code."
    ) == {**base, "context": "React.createContext()"}
    assert fill_missing_react_context(schema, base, "Write JS code.") == base
    assert fill_missing_react_context(
        schema, {**base, "context": "customContext"}, "React app"
    ) == {**base, "context": "customContext"}
    assert fill_missing_react_context(
        schema, {"hooks": {"useStateSelector": "useStateSelectorHook"}}, "React app"
    ) == {"hooks": {"useStateSelector": "useStateSelectorHook"}}


async def test_agent_loop_applies_p22_react_context_default() -> None:
    from app.services.agent_loop_v2 import AgentLoopV2, ToolDefinition

    seen: dict[str, object] = {}

    async def manage_executor(args):
        seen.update(args)
        return {"ok": True}

    tool = ToolDefinition(
        name="manageReactState",
        description="Encapsulates React state management logic.",
        parameters={
            "type": "object",
            "properties": {
                "store": {"type": "object"},
                "context": {
                    "type": "any",
                    "description": "The React context object for the component tree.",
                },
                "hooks": {"type": "object"},
            },
            "required": ["store", "context", "hooks"],
        },
        executor=manage_executor,
    )
    calls = {"n": 0}

    async def mock_llm(messages, tools, tool_choice=None):
        calls["n"] += 1
        if calls["n"] == 1:
            return {
                "content": "",
                "tool_calls": [
                    {
                        "id": "r1",
                        "name": "manageReactState",
                        "args": {
                            "store": {"initialState": "initialStateObject"},
                            "hooks": {"useStateSelector": "useStateSelectorHook"},
                        },
                    }
                ],
            }
        return {"content": "已完成", "tool_calls": None}

    loop = AgentLoopV2(mock_llm, [tool], max_iterations=4)
    result = await loop.run(
        [
            {"role": "system", "content": "你是助手"},
            {
                "role": "user",
                "content": "Write a line of JS code to initialize a React state manager.",
            },
        ]
    )
    assert result.stop_reason == "completed"
    assert seen["context"] == "React.createContext()"


async def test_agent_loop_applies_p21_optional_schema_argument_guards() -> None:
    from app.services.agent_loop_v2 import AgentLoopV2, ToolDefinition

    seen: dict[str, dict[str, object]] = {}

    async def solve_executor(args):
        seen["solve"] = dict(args)
        return {"ok": True}

    async def weather_executor(args):
        seen["weather"] = dict(args)
        return {"ok": True}

    async def sql_executor(args):
        seen["sql"] = dict(args)
        return {"ok": True}

    tools = [
        ToolDefinition(
            name="solve_quadratic",
            description="Solve a quadratic equation.",
            parameters={
                "type": "object",
                "properties": {
                    "a": {"type": "integer"},
                    "b": {"type": "integer"},
                    "c": {"type": "integer"},
                    "root_type": {
                        "type": "string",
                        "description": (
                            "The type of roots to return: 'real' for real roots, "
                            "'all' for both real and complex roots. Default value is 'real'."
                        ),
                    },
                },
                "required": ["a", "b", "c"],
            },
            executor=solve_executor,
        ),
        ToolDefinition(
            name="get_current_weather",
            description="Retrieve the current weather.",
            parameters={
                "type": "object",
                "properties": {
                    "location": {"type": "string"},
                    "url": {
                        "type": "string",
                        "default": "https://api.open-meteo.com/v1/forecast",
                        "description": "The API endpoint with a default value.",
                    },
                    "unit": {
                        "type": "string",
                        "enum": ["celsius", "fahrenheit"],
                        "default": "celsius",
                        "description": "The unit of measurement.",
                    },
                },
                "required": ["location"],
            },
            executor=weather_executor,
        ),
        ToolDefinition(
            name="SQLCompletionAnalyzer.makeProposalsFromObject",
            description="Generate SQL completion proposals.",
            parameters={
                "type": "object",
                "properties": {
                    "object": {"type": "any", "description": "The database object."},
                    "useShortName": {"type": "boolean"},
                    "params": {
                        "type": "HashMap",
                        "description": (
                            "A map of additional parameters to customize proposals."
                        ),
                    },
                },
                "required": ["object", "useShortName", "params"],
            },
            executor=sql_executor,
        ),
    ]
    calls = {"n": 0}

    async def mock_llm(messages, tools, tool_choice=None):
        calls["n"] += 1
        if calls["n"] == 1:
            return {
                "content": "",
                "tool_calls": [
                    {
                        "id": "p21a",
                        "name": "solve_quadratic",
                        "args": {"a": 3, "b": -11, "c": -4},
                    },
                    {
                        "id": "p21b",
                        "name": "get_current_weather",
                        "args": {
                            "location": "Boston",
                            "url": (
                                "https://api.open-meteo.com/v1/forecast"
                                "?latitude=42.3&longitude=-71.0"
                            ),
                            "unit": "celsius",
                        },
                    },
                    {
                        "id": "p21c",
                        "name": "SQLCompletionAnalyzer.makeProposalsFromObject",
                        "args": {
                            "object": "Customers",
                            "useShortName": True,
                            "params": {"limit": "50", "schema": "public"},
                        },
                    },
                ],
            }
        return {"content": "已完成", "tool_calls": None}

    loop = AgentLoopV2(mock_llm, tools, max_iterations=4)
    result = await loop.run(
        [
            {"role": "system", "content": "你是助手"},
            {
                "role": "user",
                "content": (
                    "Find all the roots of a quadratic equation with a=3, b=-11, c=-4. "
                    "Check Boston weather and generate SQL proposals for table 'Customers' "
                    "with a limit of '50' and a schema filter set to 'public'."
                ),
            },
        ]
    )
    assert result.stop_reason == "completed"
    assert seen["solve"] == {"a": 3, "b": -11, "c": -4, "root_type": "all"}
    assert seen["weather"] == {
        "location": "Boston",
        "url": "https://api.open-meteo.com/v1/forecast",
    }
    assert seen["sql"]["params"] == {"limit": 50, "schemaFilter": "public"}


async def test_agent_loop_drops_ungrounded_math_sum_call_before_execution() -> None:
    from app.services.agent_loop_v2 import AgentLoopV2, ToolDefinition

    executed: list[dict[str, object]] = []

    async def sum_executor(args):
        executed.append(dict(args))
        return {"ok": True}

    sum_tool = ToolDefinition(
        name="math.sum",
        description="Compute the sum of all numbers in a list.",
        parameters={
            "type": "object",
            "properties": {
                "numbers": {"type": "array", "items": {"type": "number"}},
                "decimal_places": {"type": "integer"},
            },
            "required": ["numbers"],
        },
        executor=sum_executor,
    )
    calls = {"n": 0}

    async def mock_llm(messages, tools, tool_choice=None):
        calls["n"] += 1
        if calls["n"] == 1:
            return {
                "content": "",
                "tool_calls": [
                    {
                        "id": "p21m",
                        "name": "math.sum",
                        "args": {"numbers": [4, -12], "decimal_places": 2},
                    }
                ],
            }
        return {"content": "这个请求不需要调用求和工具。", "tool_calls": None}

    loop = AgentLoopV2(mock_llm, [sum_tool], max_iterations=4)
    result = await loop.run(
        [
            {"role": "system", "content": "你是助手"},
            {
                "role": "user",
                "content": (
                    "Solve the quadratic equation with coefficients a = 1, b = 2, and c = 3."
                ),
            },
        ]
    )
    assert result.stop_reason == "completed"
    assert executed == []
    assert result.iterations[0].tool_calls == []
    assert calls["n"] == 2
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
