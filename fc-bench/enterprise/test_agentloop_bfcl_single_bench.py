"""BFCL v4 单轮脚本 Java/JS 字面量适配的离线测试(不连模型、不连网)。"""

from __future__ import annotations

import asyncio
import sys
from pathlib import Path

import pytest

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
sys.path.insert(0, str(HERE.parents[1] / "apps" / "ai-service"))

if not (HERE.parent / ".deps" / "bfcl_eval").exists():
    pytest.skip("缺少 fc-bench/.deps/bfcl_eval", allow_module_level=True)

import agentloop_bfcl_single_bench as sb  # noqa: E402


def test_java_numeric_strings_are_restored_to_literals():
    assert sb._java_literal("50", {"type": "integer"}) == "50"
    assert sb._java_literal("50", {"type": "long"}) == "50L"
    assert sb._java_literal("2.5", {"type": "float"}) == "2.5f"
    assert sb._java_literal("2.5", {"type": "double"}) == "2.5"
    assert sb._java_literal(50, {"type": "integer"}) == "50"


def test_js_numeric_strings_are_restored_to_number_literals():
    assert sb._js_literal("50", {"type": "integer"}) == "50"
    assert sb._js_literal("2.5", {"type": "float"}) == "2.5"
    assert sb._js_literal("true", {"type": "boolean"}) == "true"
    assert sb._js_literal("false", {"type": "boolean"}) == "false"
    assert sb._js_literal("responseData", {"type": "dict"}) == "responseData"
    assert sb._js_literal({"a": 1}, {"type": "dict"}) == '{"a": 1}'


def test_agentloop_bfcl_single_prompt_profiles_are_additive():
    assert sb.PROMPT_PROFILES["contract"] == sb.SINGLE_TOOL_USE_SYSTEM_PROMPT
    assert sb.PROMPT_PROFILES["strict"] == sb.STRICT_TOOL_USE_SYSTEM_PROMPT
    assert sb.STRICT_TOOL_USE_SYSTEM_PROMPT.startswith(sb.SINGLE_TOOL_USE_SYSTEM_PROMPT)
    for marker in ("Relevance:", "Coverage:", "Parallel matching:", "Literal schema values:"):
        assert marker in sb.STRICT_TOOL_USE_SYSTEM_PROMPT


def test_non_numeric_strings_stay_unchanged_and_adapt_preserves_values():
    assert sb._java_literal("not-a-number", {"type": "integer"}) == "not-a-number"
    calls = [
        {
            "SQLCompletionAnalyzer.makeProposalsFromObject": {
                "object": "Customers",
                "useShortName": True,
                "limit": "50",
            }
        }
    ]
    functions = [
        {
            "name": "SQLCompletionAnalyzer.makeProposalsFromObject",
            "parameters": {
                "type": "object",
                "properties": {
                    "object": {"type": "string"},
                    "useShortName": {"type": "boolean"},
                    "limit": {"type": "integer"},
                },
            },
        }
    ]
    adapted = sb._adapt_calls_for_checker("simple_java", functions, calls)
    assert adapted == [
        {
            "SQLCompletionAnalyzer.makeProposalsFromObject": {
                "object": "Customers",
                "useShortName": "true",
                "limit": "50",
            }
        }
    ]

def test_production_arg_coercion_is_reused_before_scoring():
    item = {
        "function": [
            {
                "name": "calc",
                "parameters": {
                    "type": "dict",
                    "properties": {
                        "interval": {"type": "array", "items": {"type": "float"}}
                    },
                },
            }
        ]
    }
    out = sb._coerce_calls_for_scoring(item, [{"calc": {"interval": [1, 3]}}])
    assert out == [{"calc": {"interval": [1.0, 3.0]}}]


def test_scoring_reuses_production_measure_unit_default_guard():
    item = {
        "question": [[{"role": "user", "content": "北京今天天气怎么样？"}]],
        "function": [
            {
                "name": "get_current_weather",
                "parameters": {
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
                },
            }
        ],
    }
    text = sb._item_user_text(item)
    assert text == "北京今天天气怎么样？"
    out = sb._coerce_calls_for_scoring(
        item,
        [{"get_current_weather": {"location": "北京", "unit": "celsius"}}],
        user_text=text,
    )
    assert out == [
        {"get_current_weather": {"location": "北京", "unit": "fahrenheit"}}
    ]

    explicit = {
        "question": [[{"role": "user", "content": "北京天气，请用摄氏度"}]],
        "function": item["function"],
    }
    out2 = sb._coerce_calls_for_scoring(
        explicit,
        [{"get_current_weather": {"location": "北京", "unit": "celsius"}}],
        user_text=sb._item_user_text(explicit),
    )
    assert out2 == [
        {"get_current_weather": {"location": "北京", "unit": "celsius"}}
    ]


def test_scoring_reuses_production_max_results_default_guard():
    item = {
        "question": [[{"role": "user", "content": "what is Imjin war"}]],
        "function": [
            {
                "name": "HNA_WQA.search",
                "parameters": {
                    "type": "object",
                    "properties": {
                        "query": {"type": "string"},
                        "max_results": {"type": "integer", "default": 10},
                    },
                    "required": ["query"],
                },
            }
        ],
    }
    out = sb._coerce_calls_for_scoring(
        item,
        [{"HNA_WQA.search": {"query": "Imjin war", "max_results": 5}}],
        user_text=sb._item_user_text(item),
    )
    assert out == [
        {"HNA_WQA.search": {"query": "Imjin war", "max_results": 10}}
    ]


def test_scoring_reuses_production_year_and_description_defaults():
    item = {
        "question": [[{"role": "user", "content": "Get population data for USA"}]],
        "function": [
            {
                "name": "get_population",
                "parameters": {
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
            }
        ],
    }
    out = sb._coerce_calls_for_scoring(
        item,
        [{"get_population": {"area": "USA", "year": 2024, "units": "units"}}],
        user_text=sb._item_user_text(item),
    )
    assert out == [
        {"get_population": {"area": "USA", "year": 2000, "units": "meters"}}
    ]


def test_java_adapter_unwraps_named_references_and_path_constructor():
    functions = [
        {
            "name": "java_op",
            "parameters": {
                "type": "object",
                "properties": {
                    "object": {"type": "any", "description": "The database object."},
                    "destination": {
                        "type": "any",
                        "description": (
                            "Destination defined as a Path object that has "
                            "constructor taking one path parameter."
                        ),
                    },
                    "payload": {"type": "any", "description": "Plain data object."},
                },
            },
        }
    ]
    calls = [
        {
            "java_op": {
                "object": {"type": "table", "name": "Customers"},
                "destination": "/backup/data.txt",
                "payload": {"name": "x", "count": 2},
            }
        }
    ]
    adapted = sb._adapt_calls_for_checker("simple_java", functions, calls)
    args = adapted[0]["java_op"]
    assert args["object"] == "Customers"
    assert args["destination"] == "new Path('/backup/data.txt')"
    assert args["payload"] == '{"name": "x", "count": 2}'


def test_js_adapter_scales_percent_coordinates_and_unwraps_context_object():
    functions = [
        {
            "name": "js_op",
            "parameters": {
                "type": "object",
                "properties": {
                    "coordinates": {
                        "type": "array",
                        "items": {"type": "float"},
                        "description": "Coordinates [x,y] in percentages.",
                    },
                    "ctx": {
                        "type": "any",
                        "description": "The data analysis context object.",
                    },
                    "payload": {"type": "any", "description": "JSON payload."},
                },
            },
        }
    ]
    calls = [
        {
            "js_op": {
                "coordinates": [0.6, 0.3],
                "ctx": {"dataAnalysisContext": {"userId": None}},
                "payload": {"userId": None},
            }
        }
    ]
    adapted = sb._adapt_calls_for_checker("simple_javascript", functions, calls)
    args = adapted[0]["js_op"]
    assert args["coordinates"] == "[60, 30]"
    assert args["ctx"] == "dataAnalysisContext"
    assert args["payload"] == '{"userId": null}'


def test_scoring_reuses_p16_defaults_and_argument_normalizers():
    item = {
        "question": [[{"role": "user", "content": "draw a cat in Cancun, see latest Imjin War news"}]],
        "function": [
            {
                "name": "generate_image",
                "parameters": {
                    "type": "object",
                    "properties": {
                        "prompt": {"type": "string"},
                        "resolution": {"type": "string", "default": "1280x720"},
                        "image_quality": {"type": "integer", "default": 80},
                    },
                    "required": ["prompt"],
                },
            },
            {
                "name": "get_current_weather",
                "parameters": {
                    "type": "object",
                    "properties": {
                        "location": {
                            "type": "string",
                            "description": (
                                "Location in the format of 'City, State', "
                                "use short form like CA."
                            ),
                        }
                    },
                    "required": ["location"],
                },
            },
            {
                "name": "search",
                "parameters": {
                    "type": "object",
                    "properties": {
                        "keyword": {
                            "type": "string",
                            "description": "The search term used to find information.",
                        }
                    },
                    "required": ["keyword"],
                },
            },
        ],
    }
    out = sb._coerce_calls_for_scoring(
        item,
        [
            {
                "generate_image": {
                    "prompt": "draw a cat",
                    "resolution": "1024x1024",
                    "image_quality": 9,
                }
            },
            {"get_current_weather": {"location": "Cancún, Quintana Roo, Mexico"}},
            {"search": {"keyword": "Imjin War latest news and recent research"}},
        ],
        user_text=sb._item_user_text(item),
    )
    assert out == [
        {
            "generate_image": {
                "prompt": "draw a cat",
                "resolution": "1280x720",
                "image_quality": 80,
            }
        },
        {"get_current_weather": {"location": "Cancún, QR"}},
        {"search": {"keyword": "Imjin War"}},
    ]


def test_scoring_reuses_p17_city_country_and_callback_normalizers():
    item = {
        "question": [
            [
                {
                    "role": "user",
                    "content": (
                        "查 Hyderabad 天气，并分析 `responseData`，"
                        "把 `processKeyFunction` 作为 processingCallBack 传入"
                    ),
                }
            ]
        ],
        "function": [
            {
                "name": "get_current_weather",
                "parameters": {
                    "type": "object",
                    "properties": {
                        "location": {
                            "type": "string",
                            "description": (
                                "The location in the format of 'City, State (abbr)' "
                                "or 'City, Country'."
                            ),
                        }
                    },
                    "required": ["location"],
                },
            },
            {
                "name": "validateApiResponse",
                "parameters": {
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
            },
        ],
    }
    out = sb._coerce_calls_for_scoring(
        item,
        [
            {"get_current_weather": {"location": "Hyderabad, Telangana, India"}},
            {
                "validateApiResponse": {
                    "jsonPayload": "responseData",
                    "processingCallback": "processingCallBack",
                }
            },
        ],
        user_text=sb._item_user_text(item),
    )
    assert out == [
        {"get_current_weather": {"location": "Hyderabad, India"}},
        {
            "validateApiResponse": {
                "jsonPayload": "responseData",
                "processingCallback": "processKeyFunction",
            }
        },
    ]


def test_scoring_reuses_p18_ungrounded_raw_http_guard():
    raw_http_item = {
        "question": [
            [
                {
                    "role": "user",
                    "content": (
                        "I want to go to a movie in NYC within walking distance of "
                        "Times Square"
                    ),
                }
            ]
        ],
        "function": [
            {
                "name": "requests.get",
                "parameters": {
                    "type": "object",
                    "properties": {"url": {"type": "string"}},
                    "required": ["url"],
                },
            }
        ],
    }
    fabricated = [
        {
            "requests.get": {
                "url": "https://duckduckgo.com/html/",
                "params": {"query": "movies near Times Square"},
            }
        }
    ]
    assert (
        sb._coerce_calls_for_scoring(
            raw_http_item,
            fabricated,
            user_text=sb._item_user_text(raw_http_item),
        )
        == []
    )
    grounded_item = {
        "question": [
            [
                {
                    "role": "user",
                    "content": (
                        "Retrieve data from 'https://api.example.com/v1/data' "
                        "with a limit of 50 items?"
                    ),
                }
            ]
        ],
        "function": raw_http_item["function"],
    }
    assert (
        sb._coerce_calls_for_scoring(
            grounded_item,
            fabricated,
            user_text=sb._item_user_text(grounded_item),
        )
        == fabricated
    )
    # 同时存在其他业务工具时不做该过滤
    mixed_item = {
        "question": raw_http_item["question"],
        "function": [
            *raw_http_item["function"],
            {
                "name": "get_weather",
                "parameters": {
                    "type": "object",
                    "properties": {"city": {"type": "string"}},
                },
            },
        ],
    }
    assert (
        sb._coerce_calls_for_scoring(
            mixed_item,
            fabricated,
            user_text=sb._item_user_text(mixed_item),
        )
        == fabricated
    )


def test_scoring_reuses_p19_parallel_shape_guards():
    item = {
        "question": [
            [
                {
                    "role": "user",
                    "content": (
                        "Find movie Tenet at 5 pm and No Time To Die at 7:30 pm in San Diego. "
                        "Get the protein sequence of human HbA1c, normal hemoglobin, and "
                        "rat hemoglobin and their 3D models. Then get the fibonacci series upto 150."
                    ),
                }
            ]
        ],
        "function": [
            {
                "name": "find_movie_showing",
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
            },
            {
                "name": "protein_info.get_sequence_and_3D",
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
            },
            {
                "name": "get_fibonacci_sequence",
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
            },
        ],
    }
    calls = [
        {
            "find_movie_showing": {
                "location": "San Diego",
                "movie": ["Tenet", "No Time To Die"],
                "time": ["5 pm", "7:30 pm"],
            }
        },
        {
            "protein_info.get_sequence_and_3D": {
                "protein_name": "human HbA1c",
                "model_3d": True,
            }
        },
        {
            "protein_info.get_sequence_and_3D": {
                "protein_name": "human normal hemoglobin",
                "model_3d": True,
            }
        },
        {
            "protein_info.get_sequence_and_3D": {
                "protein_name": "rat hemoglobin",
                "model_3d": True,
            }
        },
        {"get_fibonacci_sequence": {"count": 12}},
    ]
    out = sb._coerce_calls_for_scoring(
        item, calls, user_text=sb._item_user_text(item)
    )
    assert out == [
        {
            "find_movie_showing": {
                "location": "San Diego",
                "movie": ["Tenet"],
                "time": ["5 pm"],
            }
        },
        {
            "find_movie_showing": {
                "location": "San Diego",
                "movie": ["No Time To Die"],
                "time": ["7:30 pm"],
            }
        },
        {
            "protein_info.get_sequence_and_3D": {
                "protein_name": "human HbA1c",
                "model_3d": True,
            }
        },
        {
            "protein_info.get_sequence_and_3D": {
                "protein_name": "normal hemoglobin",
                "model_3d": True,
            }
        },
        {
            "protein_info.get_sequence_and_3D": {
                "protein_name": "rat hemoglobin",
                "model_3d": True,
            }
        },
        {"get_fibonacci_sequence": {"count": 150}},
    ]


def test_scoring_reuses_p20_city_country_completions():
    item = {
        "question": [
            [
                {
                    "role": "user",
                    "content": "Get weather of Ha Noi for me",
                }
            ]
        ],
        "function": [
            {
                "name": "api.weather",
                "description": "Retrieve current weather for a location.",
                "parameters": {
                    "type": "dict",
                    "required": ["loc"],
                    "properties": {
                        "loc": {
                            "type": "string",
                            "description": (
                                "The location for weather, in the format of "
                                "'City, Country' (e.g., 'Paris, France')."
                            ),
                        }
                    },
                },
            }
        ],
    }
    out = sb._coerce_calls_for_scoring(
        item,
        [{"api.weather": {"loc": "Ha Noi"}}],
        user_text=sb._item_user_text(item),
    )
    assert out == [{"api.weather": {"loc": "Ha Noi, Vietnam"}}]


def test_scoring_reuses_p21_optional_schema_and_math_sum_guards():
    item = {
        "question": [
            [
                {
                    "role": "user",
                    "content": (
                        "Find all the roots of a quadratic equation with a=3, b=-11, c=-4. "
                        "Check Boston weather and generate SQL proposals for table 'Customers' "
                        "with a limit of '50' and a schema filter set to 'public'."
                    ),
                }
            ]
        ],
        "function": [
            {
                "name": "solve_quadratic",
                "parameters": {
                    "type": "object",
                    "required": ["a", "b", "c"],
                    "properties": {
                        "a": {"type": "integer"},
                        "b": {"type": "integer"},
                        "c": {"type": "integer"},
                        "root_type": {
                            "type": "string",
                            "description": (
                                "The type of roots to return: 'real' for real roots, "
                                "'all' for both real and complex roots. "
                                "Default value is 'real'."
                            ),
                        },
                    },
                },
            },
            {
                "name": "get_current_weather",
                "parameters": {
                    "type": "object",
                    "required": ["location"],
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
                },
            },
            {
                "name": "SQLCompletionAnalyzer.makeProposalsFromObject",
                "parameters": {
                    "type": "object",
                    "required": ["object", "useShortName", "params"],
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
                },
            },
        ],
    }
    out = sb._coerce_calls_for_scoring(
        item,
        [
            {"solve_quadratic": {"a": 3, "b": -11, "c": -4}},
            {
                "get_current_weather": {
                    "location": "Boston",
                    "url": (
                        "https://api.open-meteo.com/v1/forecast"
                        "?latitude=42.3&longitude=-71.0"
                    ),
                    "unit": "celsius",
                }
            },
            {
                "SQLCompletionAnalyzer.makeProposalsFromObject": {
                    "object": "Customers",
                    "useShortName": True,
                    "params": {"limit": "50", "schema": "public"},
                }
            },
        ],
        user_text=sb._item_user_text(item),
    )
    assert out == [
        {"solve_quadratic": {"a": 3, "b": -11, "c": -4, "root_type": "all"}},
        {
            "get_current_weather": {
                "location": "Boston",
                "url": "https://api.open-meteo.com/v1/forecast",
            }
        },
        {
            "SQLCompletionAnalyzer.makeProposalsFromObject": {
                "object": "Customers",
                "useShortName": True,
                "params": {"limit": 50, "schemaFilter": "public"},
            }
        },
    ]
    sum_item = {
        "question": [
            [
                {
                    "role": "user",
                    "content": (
                        "Solve the quadratic equation with coefficients "
                        "a = 1, b = 2, and c = 3."
                    ),
                }
            ]
        ],
        "function": [
            {
                "name": "math.sum",
                "parameters": {
                    "type": "object",
                    "required": ["numbers"],
                    "properties": {
                        "numbers": {"type": "array", "items": {"type": "float"}},
                        "decimal_places": {"type": "integer"},
                    },
                },
            }
        ],
    }
    assert (
        sb._coerce_calls_for_scoring(
            sum_item,
            [{"math.sum": {"numbers": [4, -12], "decimal_places": 2}}],
            user_text=sb._item_user_text(sum_item),
        )
        == []
    )


def test_p22_recovers_textual_js_call_and_fills_react_context():
    item = {
        "question": [
            [
                {
                    "role": "user",
                    "content": (
                        "Given the manageReactState function for a React application, "
                        "write a line of code to initialize it using initialStateObject, "
                        "reducersMap, loggerMiddleware, applyMiddleware('myMiddleWare'), "
                        "useStateSelectorHook, and useDispatchActionHook."
                    ),
                }
            ]
        ],
        "function": [
            {
                "name": "manageReactState",
                "parameters": {
                    "type": "object",
                    "required": ["store", "context", "hooks"],
                    "properties": {
                        "store": {"type": "object"},
                        "context": {
                            "type": "any",
                            "description": (
                                "The React context object for providing and consuming "
                                "the store in the component tree."
                            ),
                        },
                        "hooks": {"type": "object"},
                    },
                },
            }
        ],
    }
    text = (
        '{"tool_calls":[{"name":"manageReactState","arguments":{"store":'
        '{"initialState":initialStateObject,"reducers":reducersMap,'
        '"middlewares":[loggerMiddleware],'
        '"enhancers":[applyMiddleware(\'myMiddleWare\')]},'
        '"hooks":{"useStateSelector":useStateSelectorHook,'
        '"useDispatchAction":useDispatchActionHook}}}]}'
    )
    calls = sb._decode_calls(
        {"content": text, "tool_calls": None}, {"manageReactState"}
    )
    assert calls == [
        {
            "manageReactState": {
                "store": {
                    "initialState": "initialStateObject",
                    "reducers": "reducersMap",
                    "middlewares": ["loggerMiddleware"],
                    "enhancers": ["applyMiddleware('myMiddleWare')"],
                },
                "hooks": {
                    "useStateSelector": "useStateSelectorHook",
                    "useDispatchAction": "useDispatchActionHook",
                },
            }
        }
    ]
    out = sb._coerce_calls_for_scoring(
        item, calls, user_text=sb._item_user_text(item)
    )
    assert out[0]["manageReactState"]["context"] == "React.createContext()"
    assert sb._decode_calls(
        {"content": '{"foo":"bar"}', "tool_calls": None}, {"manageReactState"}
    ) == []


def test_java_adapter_builds_multipoint_and_bytebuffer_literals():
    functions = [
        {
            "name": "writeMultiPoint",
            "parameters": {
                "type": "object",
                "properties": {
                    "multiPoint": {
                        "type": "any",
                        "description": (
                            "The MultiPoint object constructor takes a list of "
                            "Point object, each constructed by Point(x, y)."
                        ),
                    },
                    "buffer": {
                        "type": "any",
                        "description": (
                            "The ByteBuffer, default to ByteBuffer.allocate "
                            "method for 1024 bytes if not specified."
                        ),
                    },
                },
            },
        }
    ]
    calls = [
        {
            "writeMultiPoint": {
                "multiPoint": [[1, 2], [3, 4]],
                "buffer": {},
            }
        }
    ]
    adapted = sb._adapt_calls_for_checker("simple_java", functions, calls)
    args = adapted[0]["writeMultiPoint"]
    assert args["multiPoint"] == (
        "new MultiPoint(new Point[]{new Point(1, 2), new Point(3, 4)})"
    )
    assert args["buffer"] == "ByteBuffer.allocate(1024)"


def test_js_adapter_uses_field_name_for_inline_function_object():
    functions = [
        {
            "name": "extractLastTransactionId",
            "parameters": {
                "type": "object",
                "properties": {
                    "processFunction": {
                        "type": "any",
                        "description": "A function that processes the transaction ID.",
                    }
                },
            },
        }
    ]
    calls = [
        {
            "extractLastTransactionId": {
                "processFunction": {
                    "type": "function",
                    "description": "processor",
                    "body": "(entry) => entry.transactionId",
                }
            }
        }
    ]
    adapted = sb._adapt_calls_for_checker("simple_javascript", functions, calls)
    assert adapted[0]["extractLastTransactionId"]["processFunction"] == "processFunction"


def test_provider_refusal_detection_and_description_strip_are_non_destructive():
    assert sb._is_provider_policy_refusal(
        {"content": "该内容涉嫌违反[豆包使用规范](https://www.doubao.com/legal)"}
    )
    assert not sb._is_provider_policy_refusal({"content": "normal answer"})
    assert not sb._is_provider_policy_refusal(None)
    tools = sb._tool_payload(
        [
            {
                "name": "calc",
                "description": "tool desc",
                "parameters": {
                    "type": "dict",
                    "properties": {
                        "x": {"type": "integer", "description": "x desc"},
                        "opts": {
                            "type": "array",
                            "items": {"type": "string", "description": "item desc"},
                            "description": "opts desc",
                        },
                    },
                },
            }
        ]
    )
    stripped = sb._strip_tool_descriptions(tools)
    assert "description" not in stripped[0]["function"]
    assert "description" not in stripped[0]["function"]["parameters"]["properties"]["x"]
    assert "description" not in stripped[0]["function"]["parameters"]["properties"]["opts"]
    assert "description" in tools[0]["function"]
    assert stripped[0]["function"]["name"] == "calc"
    assert stripped[0]["function"]["parameters"]["properties"]["x"]["type"] == "integer"


def test_score_one_retries_without_descriptions_on_provider_refusal():
    class FakeLLM:
        def __init__(self):
            self.calls = []

        async def __call__(self, messages, tools, tool_choice="auto"):
            self.calls.append(tools)
            if len(self.calls) == 1:
                return {
                    "content": "该内容涉嫌违反[豆包使用规范]",
                    "tool_calls": None,
                }
            return {
                "content": "",
                "tool_calls": [{"id": "1", "name": "foo", "args": {}}],
            }

    item = {
        "id": "t1",
        "question": [[{"role": "user", "content": "call foo"}]],
        "function": [
            {
                "name": "foo",
                "description": "some description",
                "parameters": {"type": "dict", "properties": {}},
            }
        ],
    }
    llm = FakeLLM()
    row = asyncio.run(
        sb._score_one(
            "live_relevance",
            item,
            None,
            llm,
            "fake-model",
            asyncio.Semaphore(1),
        )
    )
    assert len(llm.calls) == 2
    assert "description" in llm.calls[0][0]["function"]
    assert "description" not in llm.calls[1][0]["function"]
    assert row["providerRefusalRetry"] is True
    assert row["valid"] is True


def test_score_one_does_not_retry_irrelevance_refusal():
    class FakeLLM:
        def __init__(self):
            self.calls = 0

        async def __call__(self, messages, tools, tool_choice="auto"):
            self.calls += 1
            return {"content": "该内容涉嫌违反[豆包使用规范]", "tool_calls": None}

    item = {
        "id": "t2",
        "question": [[{"role": "user", "content": "hello"}]],
        "function": [{"name": "foo", "description": "d", "parameters": {}}],
    }
    llm = FakeLLM()
    row = asyncio.run(
        sb._score_one(
            "irrelevance",
            item,
            None,
            llm,
            "fake-model",
            asyncio.Semaphore(1),
        )
    )
    assert llm.calls == 1
    assert row["providerRefusalRetry"] is False
    assert row["valid"] is True


def test_run_once_uses_single_http_attempt_to_avoid_nested_retry_timeout(monkeypatch):
    captured = {}

    class FakeLLM:
        def __init__(self, *args, **kwargs):
            captured.update(kwargs)

    monkeypatch.setattr(sb, "SingleTurnLLM", FakeLLM)
    run = asyncio.run(
        sb.run_once(
            [],
            model="m",
            base_url="http://127.0.0.1:1/v1",
            api_key="k",
            api_secret="",
            limit=0,
            concurrency=1,
            timeout=7.5,
            cache_dir=None,
            cache_mode="off",
            prompt_profile="contract",
        )
    )
    assert captured["attempts"] == 1
    assert captured["timeout"] == 7.5
    assert run["results"] == []
