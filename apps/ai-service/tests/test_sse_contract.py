# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""SSE 事件契约单一事实源测试(#25,2026-09-16 立)。

覆盖:
- SSE_EVENTS 事件名集合完整性(26 个:2026-09-19 补录 fallback/usage/steer/budget、
  删 repair/resumed 孤儿事件)与无重复
- SSE_EVENT_CONTRACTS 清单与 SSE_EVENTS 集合严格对齐
- #25 补录的 3 个对话流漂移事件(plan_updated/terminal_start/terminal_end)

注: TS 侧(packages/shared/src/sse/contract.ts)与 PY 侧的集合一致性由
scripts/check-agent-event-parity.mjs 守门断言, 本文件不重复。
"""

from __future__ import annotations

from app.core.sse_contract import SSE_EVENT_CONTRACTS, SSE_EVENTS


def test_sse_events_completeness() -> None:
    """事件名集合共 33 个且无重复。

    这个数字此前**落后实际两轮**还一路报绿:`26` 是 2026-09-19 的读数,D113 入
    `tool-delta`、V3 #63 入 `form_request` 都没同步它 ⇒ 本用例红在干净 HEAD 上
    (即"恒红门"那一型,AGENTS §12f)。下面那条对齐用例同时补上了 `tool-delta` 缺失的
    契约条目 —— 两处都是记账缺口,不是本票引入的行为变化。

    30 → 31 是 D151(2026-09-29)新增 `terminal_interaction` 一帧;31 → 32 是 D152
    (2026-09-29)新增 `goal_updated` 一帧:**改被审代码的写法必须同时改审它的数字**,
    否则这条计数就变成替旧契约背书的死账。
    33 → 34 是 D115(2026-10-24,提交 2fc9ab9b55a)新增 `review-finding`(review 收尾
    投影)一帧 —— 该提交只改了被审代码没同步本计数,本用例在干净 HEAD 上红了 9 例
    之一;此处按演进链补记,不是行为变化。
    34 → 35 是 `hook-failed`(提交 9bfb056a38)入契约时没同步本计数 —— 又一格记账
    缺口,本票现读钉住,不是本票引入的行为变化。
    35 → 36 是差距①(2026-10-30)新增 `admission`(发送准入回执)一帧。
    36 → 37 是 2026-11-05 新增 `tool-call-args-delta`(工具入参逐分片直推)一帧。
    37 → 38 是 2026-11-08 新增 `question-resolved`(AskUserQuestion 闭环结局)一帧。
    """
    assert len(SSE_EVENTS) == 38
    assert len(set(SSE_EVENTS)) == 38
    # D151 的新帧必须真在集合里(光有计数会放过"删了别的、加了这个"):
    assert "terminal_interaction" in SSE_EVENTS
    # D152 同理 —— 计数只保证"没少",点名才保证"加的就是这一名":
    assert "goal_updated" in SSE_EVENTS
    # G-815976(2026-10-04):流式中断标记帧入契约(此前只有生产者,端上静默丢弃)
    assert "partial_done" in SSE_EVENTS
    # D115(2026-10-24):review 收尾投影帧 —— 计数只保证"没少",点名才保证"加的就是这一名"
    assert "review-finding" in SSE_EVENTS
    # 差距①(2026-10-30):发送准入回执帧 —— 同上,点名钉住
    assert "admission" in SSE_EVENTS
    # 2026-11-05:工具入参逐分片直推帧 —— 点名钉住(契约清单与集合由下一条用例看护)
    assert "tool-call-args-delta" in SSE_EVENTS
    # 2026-11-08:AskUserQuestion 闭环结局帧 —— 点名钉住
    assert "question-resolved" in SSE_EVENTS


def test_sse_events_p4_d1_steer_members() -> None:
    """2026-09-19 入契约的 4 个事件在位(P4-2 降级/D1 计量帧/Steer 引导注入/预算分档提醒)。"""
    assert {"fallback", "usage", "steer", "budget"} <= SSE_EVENTS


def test_sse_events_contains_dialog_drift_events() -> None:
    """#25 补录的 3 个对话流漂移事件在契约内。"""
    assert {"plan_updated", "terminal_start", "terminal_end"} <= SSE_EVENTS
    # D34(2026-09-22):运行环境交代两帧必须同时出现在两份契约里
    # (事件名为我方协议自定,字段形状才是同类产品实证部分;TS 侧见
    #  packages/shared/src/sse/__tests__/contract.test.ts 的同名用例)
    assert {"injection_applied", "retry_scheduled"} <= SSE_EVENTS


def test_sse_events_core_members() -> None:
    """核心流式事件在位。"""
    assert {
        "chunk",
        "reasoning",
        "thinking",
        "tool-call-start",
        "tool-result",
        "subagent_spawn",
        "plan-step",
        "done",
        "error",
        "compaction",
    } <= SSE_EVENTS


def test_contracts_align_with_events() -> None:
    """SSE_EVENT_CONTRACTS 清单与 SSE_EVENTS 集合严格一致(不多不少)。"""
    contract_names = [c.name for c in SSE_EVENT_CONTRACTS]
    assert len(contract_names) == len(set(contract_names)), "契约清单存在重复条目"
    assert set(contract_names) == SSE_EVENTS


def test_every_contract_has_payload_fields() -> None:
    """每个契约条目均登记 payload 字段提示(文档性最低要求)。"""
    for contract in SSE_EVENT_CONTRACTS:
        assert contract.payload_fields, f"契约事件 {contract.name} 未登记 payload_fields"
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
