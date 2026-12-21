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

from app.utils.enum_aliases import coerce_enum_args, coerce_enum_value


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
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
