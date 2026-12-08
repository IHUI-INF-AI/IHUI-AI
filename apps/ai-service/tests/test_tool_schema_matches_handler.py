# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""工具入参 schema 必须与 handler 的真实接受面一致(2026-12-08 立)。

病例:special_deduction_calc 的 `employees` 旧声明只有 `"type": "string"`,而
handler `_parse_employees` 三形态兼容(数组/单对象/JSON 字符串)。模型按直觉传
`employees: [{...}]` 时,参数校验在 handler 之前就以 "is not of type 'string'"
否掉,同一签名连试三次,doom loop 直接中断 —— 执行层 task-fin-tax-social 的
special_deduction_calc 记 missing 就是这个,不是模型不会用。

第二层同病:`_strictify_input_schemas` 按 OpenAI strict 档把**原可选**参数包成
nullable 并一起写进 required。模型少传可选键时,校验按 required 直接判红,而
那两个字段语义上就是"不传 = 用默认值"。同一用例的 6 个可选字段一个没传,三轮
全被 required 挡下。

判据一律走**真实校验入口** `_validate_tool_arguments`(不是裸
Draft202012Validator):只测 schema、或只测 handler,都会让另一面漂移。
"""

from __future__ import annotations

import asyncio

import pytest

from app.routers.agents import _validate_tool_arguments
from app.services.mcp_server import mcp_server
from app.tools.social_insurance_tools import social_insurance_calc
from app.tools.special_deduction_tools import special_deduction_calc

TOOL = "special_deduction_calc"


def _schema(name: str) -> dict:
    for tool in mcp_server.list_tools():
        if getattr(tool, "name", "") == name:
            schema = getattr(tool, "input_schema", None)
            assert isinstance(schema, dict), f"{name} 缺 input_schema"
            return schema
    raise AssertionError(f"工具面里找不到 {name}")

def _accepts(payload: dict) -> dict | None:
    return _validate_tool_arguments(_schema(TOOL), payload, tool_name=TOOL)


@pytest.mark.parametrize(
    "employees",
    [
        pytest.param([{"name": "我", "children": [{"age": 3}]}], id="array"),
        pytest.param({"name": "我", "children": [{"age": 3}]}, id="object"),
        pytest.param(
            '[{"name": "我", "children": [{"age": 3}]}]',
            id="json-string",
        ),
    ],
)
def test_special_deduction_accepts_all_handler_forms(employees) -> None:
    payload = {"employees": employees, "period": "2026-12"}
    invalid = _accepts(payload)
    assert invalid is None, f"schema 拒绝了 handler 本来接受的参数: {invalid}"

    row = asyncio.run(
        special_deduction_calc({**payload, "output_dir": "tmp/artifacts/schema_forms"})
    )
    assert row["ok"] is True, row
    assert row["employees"], "至少要算出一个人的明细"


def test_special_deduction_accepts_numeric_amount_overrides() -> None:
    """金额档也要吃数字:模型把 2000 写成 2000 而不是 "2000" 是最自然的一种。"""
    invalid = _accepts(
        {
            "employees": [{"name": "我", "children": [{"age": 3}]}],
            "period": "2026-12",
            "child_edu_monthly": 2000,
            "infant_monthly": 2000,
            "housing_loan_monthly": 1000,
            "elderly_only_monthly": 3000,
        }
    )
    assert invalid is None, invalid


def test_omitting_all_optional_fields_is_accepted() -> None:
    """模型只传真正必填的那一个键,其余可选项一个都不传,必须通过(2026-12-08)。"""
    invalid = _accepts({"employees": [{"name": "我"}]})
    assert invalid is None, (
        "可选字段缺失被 required 挡下:strictify 把原本可选的参数一起写进了 "
        f"required,校验必须按 nullable 放宽: {invalid}"
    )


def test_truly_required_field_still_required() -> None:
    """放宽只对 nullable(原可选)生效:真必填项缺了仍要红,不能顺带放行。"""
    invalid = _accepts({"period": "2026-12"})
    assert invalid is not None, "employees 是真必填,缺了必须报错"
    assert "employees" in str(invalid)


@pytest.mark.parametrize(
    "emp",
    [
        pytest.param({"name": "我", "children": 1}, id="children-count"),
        pytest.param({"name": "我", "children": "1"}, id="children-count-str"),
        pytest.param({"name": "我", "child": 1}, id="child-singular"),
        pytest.param({"name": "我", "infant": 1}, id="infant-singular"),
    ],
)
def test_handler_accepts_headcount_writing(emp) -> None:
    """口语里"有一个孩子"常被模型写成人数而不是数组(2026-12-08 补)。

    病例:用户原话"有一个 3 岁孩子",模型写 `children: 1`,旧 handler 直接
    ValueError("必须是数组或 dict"),同一签名连试三次 doom loop 中断。
    description 承诺"简化形态只给若干字段",只给人数就是最简形态。
    """
    row = asyncio.run(
        special_deduction_calc(
            {"employees": [emp], "period": "2026-12", "output_dir": "tmp/artifacts/headcount"}
        )
    )
    assert row["ok"] is True, row


def test_social_insurance_accepts_array_and_object() -> None:
    """社保精算同一型病:handler `_normalize_employees` 吃数组,声明旧写 string。"""
    for employees in (
        [{"name": "我", "gross": 12000}],
        {"name": "我", "gross": 12000},
        '[{"name": "我", "gross": 12000}]',
    ):
        payload = {"period": "2026-12", "employees": employees}
        invalid = _validate_tool_arguments(
            _schema("social_insurance_calc"), payload, tool_name="social_insurance_calc"
        )
        assert invalid is None, invalid
        row = asyncio.run(
            social_insurance_calc({**payload, "output_dir": "tmp/artifacts/si_forms"})
        )
        assert row.get("ok") is True, row


def test_social_insurance_accepts_salary_aliases() -> None:
    """口语"月薪 12000"常被写成 salary/monthly_salary/工资,而不是 gross。

    病例(2026-12-08):模型传 `{"name":"我","salary":"12000"}` → handler 只读 gross
    ⇒ "employees[0].gross: 金额缺失或形态非法",同签名三次 → doom loop。
    """
    for key in ("salary", "monthly_salary", "工资", "应发"):
        payload = {"period": "2026-12", "employees": [{"name": "我", key: 12000}]}
        row = asyncio.run(
            social_insurance_calc({**payload, "output_dir": "tmp/artifacts/si_alias"})
        )
        assert row.get("ok") is True, (key, row)
        head = row.get("phaseResult", {}).get("summary", {})
        assert str(head.get("headcount", "")) in ("1", "1.0"), (key, row)
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
