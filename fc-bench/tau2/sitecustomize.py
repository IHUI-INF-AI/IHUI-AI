# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""τ²-bench 零成本判分模型补丁（仅评测进程加载，不改上游源码）。

为什么需要它
------------
tau2（τ²-bench 官方仓库，Sierra 开源）把「自然语言断言」判分模型默认写死成
`gpt-5.4-mini-2026-03-17`，用户模拟器与通信判官默认 `gpt-5.5`，都走付费 OpenAI。
本项目铁律是零付费，所以评测时由 wrapper 注入本文件（通过 PYTHONPATH 让官方
CLI 及其 worker 子进程都自动加载），把写死的判分模型换成账号池网关上的同一个
零成本模型；用户模拟器与通信判官由 CLI 参数显式传入，不走这里。

只读环境变量，不配置时原样返回，不影响官方默认行为。
"""

from __future__ import annotations

import json
import os


def _apply_nl_judge() -> None:
    nl_model = os.environ.get("IHUI_TAU2_NL_JUDGE_MODEL", "").strip()
    if not nl_model:
        return
    raw_args = os.environ.get("IHUI_TAU2_NL_JUDGE_ARGS", "").strip()
    nl_args = json.loads(raw_args) if raw_args else {}
    import tau2.config as cfg

    cfg.DEFAULT_LLM_NL_ASSERTIONS = nl_model
    cfg.DEFAULT_LLM_NL_ASSERTIONS_ARGS = dict(nl_args)
    # 该模块用 `from tau2.config import ...` 绑定了名字；若已导入需同步改写。
    import sys

    mod = sys.modules.get("tau2.evaluator.evaluator_nl_assertions")
    if mod is not None:
        mod.DEFAULT_LLM_NL_ASSERTIONS = nl_model
        mod.DEFAULT_LLM_NL_ASSERTIONS_ARGS = dict(nl_args)


def _apply_agent_guardrails() -> None:
    """把被测 agent 的 system prompt 追加一段通用执行守护规则（显式开关）。"""
    guide = os.environ.get("IHUI_TAU2_AGENT_GUIDE", "").strip()
    if not guide:
        return
    import tau2.agent.llm_agent as llm_agent

    cls = llm_agent.LLMAgent
    if getattr(cls, "_ihui_guardrails_patched", False):
        return
    original = cls.system_prompt

    def system_prompt_with_guardrails(self) -> str:
        return (
            original.fget(self)
            + "\n\n<execution_guardrails>\n"
            + guide
            + "\n</execution_guardrails>"
        )

    cls.system_prompt = property(system_prompt_with_guardrails)
    cls._ihui_guardrails_patched = True


def _apply() -> None:
    _apply_nl_judge()
    _apply_agent_guardrails()


try:
    _apply()
except Exception:  # noqa: BLE001 - 补丁失败不能拖垮无关 Python 进程
    pass
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
