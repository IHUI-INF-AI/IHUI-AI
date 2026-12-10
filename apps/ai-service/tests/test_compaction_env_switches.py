# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""长链上下文压缩的 env 开关接线(2026-12-10)单测。

背景:32 回合单链实测(`fc-bench/enterprise/ultrachain-cases.json`)在压缩关闭时,
本地 4B 于第 25 回合窗口打满、连续七回合空回复,整题终态失败;打开压缩后同题整题
终态通过。压缩默认 off 且 context_limit 默认 0 —— 两个默认值叠在一起等于"生产里
从来不压",这条接线必须有测试钉住,否则下次被人改回默认没人知道。

与 `test_compaction_wiring.py` 的分工:那份测 LLM 摘要质量门(保留率/降级),
这份只测"开关与窗口从 env 到构造器"这一段接线。判据:
1. 两个 env 都没设 → 关、窗口 0(与历史行为逐零一致);
2. 开关认 on/1/true/yes(大小写与空白不敏感),其余一律关;
3. 窗口只认非负整数,非法值回落 0(不猜);
4. 构造器显式参数优先于 env,便于评测按模型窗口临时覆盖。
"""

from __future__ import annotations

import pytest

from app.services.agent_loop_v2 import (
    AgentLoopV2,
    _compaction_context_limit_from_env,
    _compaction_enabled_from_env,
)


class _StubLLM:
    """构造器只保存 llm、不调用 —— 给个最小可调用对象即可。"""

    async def __call__(self, *args, **kwargs):  # noqa: ANN002, ANN003, ANN204
        return None


def _make() -> AgentLoopV2:
    return AgentLoopV2(_StubLLM(), {})


def test_defaults_are_off_and_zero(monkeypatch) -> None:
    monkeypatch.delenv("AGENT_COMPACTION_ENABLED", raising=False)
    monkeypatch.delenv("AGENT_COMPACTION_CONTEXT_LIMIT", raising=False)
    assert _compaction_enabled_from_env() is False
    assert _compaction_context_limit_from_env() == 0
    loop = _make()
    assert loop._compaction_enabled is False
    assert loop._compaction_context_limit == 0


@pytest.mark.parametrize("value", ["1", "on", "true", "yes", "TRUE", " On "])
def test_enabled_accepts_truthy_words(monkeypatch, value: str) -> None:
    monkeypatch.setenv("AGENT_COMPACTION_ENABLED", value)
    assert _compaction_enabled_from_env() is True


@pytest.mark.parametrize("value", ["0", "off", "false", "no", "", "maybe"])
def test_enabled_rejects_everything_else(monkeypatch, value: str) -> None:
    monkeypatch.setenv("AGENT_COMPACTION_ENABLED", value)
    assert _compaction_enabled_from_env() is False


@pytest.mark.parametrize("value,expected", [("32000", 32000), ("16000", 16000), ("0", 0), ("-5", 0)])
def test_context_limit_parses_non_negative_int(monkeypatch, value: str, expected: int) -> None:
    monkeypatch.setenv("AGENT_COMPACTION_CONTEXT_LIMIT", value)
    assert _compaction_context_limit_from_env() == expected


@pytest.mark.parametrize("value", ["abc", "", "32k", "1.5"])
def test_context_limit_bad_value_falls_back_to_zero(monkeypatch, value: str) -> None:
    monkeypatch.setenv("AGENT_COMPACTION_CONTEXT_LIMIT", value)
    assert _compaction_context_limit_from_env() == 0


def test_ctor_overrides_env(monkeypatch) -> None:
    """评测按模型窗口临时覆盖(本地 16k 窗口配 16000)必须生效。"""
    monkeypatch.setenv("AGENT_COMPACTION_ENABLED", "0")
    monkeypatch.setenv("AGENT_COMPACTION_CONTEXT_LIMIT", "0")
    loop = AgentLoopV2(
        _StubLLM(),
        {},
        compaction_enabled=True,
        compaction_context_limit=16000,
    )
    assert loop._compaction_enabled is True
    assert loop._compaction_context_limit == 16000
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
