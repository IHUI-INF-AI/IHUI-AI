# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""主链统一参数校验单测（2026-12-10 立）。

背景：计划器多步入口与 invoke_tool 内层调用早已接 jsonschema 统一校验，
AgentLoopV2 主链直调路径此前只做保守类型纠偏、不校验必填/形状，参数错误漏到
handler 抛裸异常，被错误分类归成 unknown，回灌给模型的是无 path/expected/got
的散文。本票把校验实现下沉到 services.tool_schema 单一真相源，主链复用同一出口。

判据：
1. 公开出口 validate_tool_arguments 能从 services.tool_schema 导入；
2. 必填缺失、类型错误、模型真传额外键都被拦下，错误体带 path/expected/got/tool；
3. `__` 前缀宿主注入键不参与校验；
4. 开关 TOOL_ARG_VALIDATION=off 时整段跳过（零行为变化回退）；
5. routers.agents 旧别名转发到同一实现，旧 import 路径不破；
6. 端到端：主链漏必填键时 executor 零调用，回 invalid_arguments 结构化错误体。
"""

from __future__ import annotations

import pytest

from app.services.tool_schema import validate_tool_arguments

ZERO_ARG = {"type": "object", "properties": {}, "additionalProperties": False}

SCHEMA_MONTH = {
    "type": "object",
    "properties": {"periodMonth": {"type": "string"}},
    "required": ["periodMonth"],
    "additionalProperties": False,
}


def test_public_export_exists() -> None:
    """单一真相源公开出口可导入。"""
    assert callable(validate_tool_arguments)


def test_missing_required_is_blocked() -> None:
    err = validate_tool_arguments(SCHEMA_MONTH, {"__user_id": "u-1"})
    assert err is not None
    assert err["errorCode"] == "INVALID_ARGUMENTS"
    assert "periodMonth" in err["error"]
    # required 错误的实例路径落在对象根,缺失键名写在 message 里。
    assert err["path"] == "$"
    assert err["retryable"] is True


def test_wrong_type_is_blocked() -> None:
    err = validate_tool_arguments(SCHEMA_MONTH, {"periodMonth": 202610})
    assert err is not None
    assert err["errorCode"] == "INVALID_ARGUMENTS"
    assert err["got"] == 202610


def test_model_extra_key_still_rejected() -> None:
    err = validate_tool_arguments(ZERO_ARG, {"periodMonth": "2026-10"})
    assert err is not None
    assert err["errorCode"] == "INVALID_ARGUMENTS"


def test_host_injection_keys_are_stripped() -> None:
    assert validate_tool_arguments(ZERO_ARG, {"__user_id": "u-1"}) is None
    assert (
        validate_tool_arguments(
            ZERO_ARG, {"__user_id": "u-1", "__session_id": "s-1"}
        )
        is None
    )


def test_error_body_carries_tool_name() -> None:
    err = validate_tool_arguments(
        ZERO_ARG, {"periodMonth": "2026-10"}, tool_name="hr_my_payroll_periods"
    )
    assert err is not None
    assert err["tool"] == "hr_my_payroll_periods"


def test_missing_required_has_add_required_prescription() -> None:
    """缺必填键时处方点名缺哪个键，并给一份可直接照抄的示例对象。"""
    err = validate_tool_arguments(SCHEMA_MONTH, {}, tool_name="hr_my_payroll")
    assert err is not None
    prescription = err["prescription"]
    assert prescription["action"] == "add_required"
    assert prescription["field"] == "periodMonth"
    assert prescription["example"]["periodMonth"] == "2026-12"
    assert "periodMonth" in prescription["hint"]


def test_wrong_type_has_fix_type_prescription() -> None:
    err = validate_tool_arguments(SCHEMA_MONTH, {"periodMonth": 202610})
    assert err is not None
    prescription = err["prescription"]
    assert prescription["action"] == "fix_type"
    assert prescription["field"] == "periodMonth"
    assert prescription["expected"] == "string"
    assert prescription["example"] == "2026-12"


def test_extra_key_has_remove_extra_prescription() -> None:
    err = validate_tool_arguments(
        ZERO_ARG, {"periodMonth": "2026-10", "__user_id": "u-1"}
    )
    assert err is not None
    prescription = err["prescription"]
    assert prescription["action"] == "remove_extra"
    assert "periodMonth" in prescription["fields"]
    assert "__user_id" not in prescription["fields"], "宿主注入键不是模型参数，不该被点名删除"


def test_enum_error_has_allowed_values() -> None:
    schema = {
        "type": "object",
        "properties": {"status": {"type": "string", "enum": ["draft", "published"]}},
        "required": ["status"],
        "additionalProperties": False,
    }
    err = validate_tool_arguments(schema, {"status": "deleted"})
    assert err is not None
    prescription = err["prescription"]
    assert prescription["action"] == "use_enum"
    assert prescription["allowed"] == ["draft", "published"]


def test_validation_switch_off_skips(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("TOOL_ARG_VALIDATION", "off")
    # 开关关掉后即便必填缺失也放行（回退旧行为，由 handler 兜底）。
    assert validate_tool_arguments(SCHEMA_MONTH, {}) is None


def test_router_alias_forwards_to_same_implementation() -> None:
    """routers.agents 旧名 _validate_tool_arguments 必须转发到 services 同一实现。"""
    from app.routers.agents import _validate_tool_arguments

    direct = validate_tool_arguments(SCHEMA_MONTH, {}, tool_name="t")
    via_alias = _validate_tool_arguments(SCHEMA_MONTH, {}, tool_name="t")
    assert direct is not None and via_alias is not None
    assert direct["error"] == via_alias["error"]
    assert via_alias["tool"] == "t"


@pytest.mark.asyncio
async def test_mainloop_blocks_missing_required_before_executor() -> None:
    """端到端：主链漏必填键时工具 executor 零调用，回 invalid_arguments。"""
    from app.services.agent_loop_v2 import AgentLoopV2, ToolDefinition

    calls = {"llm": 0, "exec": 0}

    async def mock_llm(messages, tools, tool_choice=None):
        calls["llm"] += 1
        return {
            "content": "查一下工资月",
            "tool_calls": [
                {"id": "c1", "name": "hr_my_payroll", "args": {"extra": "x"}}
            ],
        }

    async def executor(args):  # pragma: no cover - 校验拦截后不该被调到
        calls["exec"] += 1
        return {"ok": True, "tool": "hr_my_payroll"}

    tool = ToolDefinition(
        name="hr_my_payroll",
        description="查工资",
        parameters=SCHEMA_MONTH,
        executor=executor,
    )
    loop = AgentLoopV2(mock_llm, [tool], max_iterations=3)
    result = await loop.run([{"role": "user", "content": "查工资"}])

    assert calls["exec"] == 0, "参数非法不得进入 executor"
    blocked = [
        tr
        for iteration in result.iterations
        for tr in iteration.tool_results
        if tr.error_type == "invalid_arguments"
    ]
    assert blocked, "必须回 invalid_arguments"
    body = blocked[0].result
    assert body is not None
    assert body["errorCode"] == "INVALID_ARGUMENTS"
    assert body["tool"] == "hr_my_payroll"
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
