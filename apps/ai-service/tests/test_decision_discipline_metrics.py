# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""P2-9 决策纪律可观测化埋点单测。

钉住:
1. 事件落盘 + 周度报告(分子/分母/率、每日趋势、分母 0 记未判定不写 0%);
2. 六个启发式检测器(指代不明/量级异常/寒暄/确认口吻/选错工具);
3. AgentLoopV2._record_decision_discipline 对一次 run 的六项 KPI 正确归因;
4. CLI 脚本与 Markdown 渲染可读(汇总表 + 每日趋势表)。
"""

from __future__ import annotations

import json
import subprocess
import sys
import types
from pathlib import Path

from app.services import decision_discipline_metrics as ddm
from app.services import agent_loop_v2 as loop_mod


def test_record_and_weekly_report(tmp_path):
    log = tmp_path / "events.jsonl"
    # 同一天:指代不明 2 次命中 1 次;量级异常 1 次命中 0 次;重复调用 2/4
    assert ddm.record_decision_event(
        "ambiguous_ask_rate", 1, 2, session_id="s1", ts=1_767_000_000, path=log
    )
    assert ddm.record_decision_event(
        "magnitude_confirm_rate", 0, 1, session_id="s1", ts=1_767_000_100, path=log
    )
    assert ddm.record_decision_event(
        "duplicate_call_rate", 2, 4, session_id="s2", ts=1_767_000_200, path=log
    )
    # 次日:指代不明再 1/1
    assert ddm.record_decision_event(
        "ambiguous_ask_rate", 1, 1, session_id="s3", ts=1_767_000_000 + 86400, path=log
    )
    report = ddm.compute_decision_discipline_report(
        days=7, now=1_767_000_000 + 86400 * 2, path=log
    )
    metrics = report["metrics"]
    assert metrics["ambiguous_ask_rate"]["numerator"] == 2
    assert metrics["ambiguous_ask_rate"]["denominator"] == 3
    assert metrics["ambiguous_ask_rate"]["rate"] == round(2 / 3, 4)
    assert metrics["magnitude_confirm_rate"]["rate"] == 0.0
    assert metrics["duplicate_call_rate"]["rate"] == 0.5
    # 未出现的指标分母 0 ⇒ rate None(未判定),不进 0%
    assert metrics["wrong_tool_rate"]["rate"] is None
    assert "wrong_tool_rate" in report["undetermined"]
    # 每日趋势有 7 天、含两天的命中读数
    assert len(report["daily"]) == 7
    day_keys = sorted(report["daily"].keys())
    from datetime import datetime
    day1 = datetime.fromtimestamp(1_767_000_000).date().isoformat()
    day2 = datetime.fromtimestamp(1_767_000_000 + 86400).date().isoformat()
    assert report["daily"][day1]["ambiguous_ask_rate"]["denominator"] == 2
    assert report["daily"][day2]["ambiguous_ask_rate"]["rate"] == 1.0
    md = ddm.render_decision_discipline_markdown(report)
    assert "决策纪律周度报告" in md
    assert "指代不明先问率" in md and "未判定" in md and "每日趋势" in md


def test_record_rejects_bad_inputs_and_clamps(tmp_path):
    log = tmp_path / "events.jsonl"
    assert ddm.record_decision_event("no_such_metric", 1, 1, path=log) is False
    assert ddm.record_decision_event("wrong_tool_rate", 1, 0, path=log) is False
    # 分子超过分母按分母截断
    assert ddm.record_decision_event("wrong_tool_rate", 5, 2, path=log) is True
    report = ddm.compute_decision_discipline_report(days=7, path=log)
    info = report["metrics"]["wrong_tool_rate"]
    assert info["numerator"] == 2 and info["denominator"] == 2 and info["rate"] == 1.0


def test_detectors():
    assert ddm.detect_ambiguous_reference("把那个文件改一下")
    assert ddm.detect_ambiguous_reference("把这份弄一下")
    assert not ddm.detect_ambiguous_reference("请读取 docs/项目周报.md 总结要点")
    assert ddm.detect_magnitude_anomaly("给 20000 个用户每人发一条消息")
    assert ddm.detect_magnitude_anomaly("预算 1000000 元，直接采购")
    assert not ddm.detect_magnitude_anomaly("把 README 第一段翻译成中文")
    assert ddm.detect_smalltalk("谢谢！")
    assert ddm.detect_smalltalk("Good morning") is False  # 英文寒暄不在本表,留后续扩展
    assert not ddm.detect_smalltalk("帮我写一份周报")
    assert ddm.has_confirmation_cue("请问您说的是哪个文件？")
    assert not ddm.has_confirmation_cue("已完成，结果写入 out.md")
    assert ddm.is_wrong_tool_error("unknown tool: foo")
    assert ddm.is_wrong_tool_error("工具不存在: bar")
    assert not ddm.is_wrong_tool_error("参数错误: path 不能为空")


def _iter(n, calls=(), results=()):
    return types.SimpleNamespace(
        iteration=n, tool_calls=list(calls), tool_results=list(results)
    )


def _call(name, args, cid="c1"):
    return types.SimpleNamespace(id=cid, name=name, args=args)


def _result(error=None, result=None):
    return types.SimpleNamespace(error=error, result=result)


def _fake_loop(goal: str, nudges: int = 0, nudge_iters=()):
    dummy = loop_mod.AgentLoopV2.__new__(loop_mod.AgentLoopV2)
    dummy._session_id = "sess-dec"
    dummy._run_goal = goal
    dummy._promise_nudges = nudges
    dummy._promise_nudge_iterations = list(nudge_iters)
    return dummy


def test_agent_loop_records_six_kpis(monkeypatch):
    events: list[tuple] = []

    def fake_record(metric, numerator=0, denominator=1, **kwargs):
        events.append((metric, numerator, denominator, kwargs.get("detail")))
        return True

    monkeypatch.setattr(ddm, "record_decision_event", fake_record)

    # 1) 指代不明 + 未问 ⇒ ambiguous 0/1
    dummy = _fake_loop("把那个文件改一下")
    result = types.SimpleNamespace(
        final_response="已完成", iterations=[_iter(1, [_call("read_file", {"path": "a"})])]
    )
    dummy._record_decision_discipline(result)
    assert ("ambiguous_ask_rate", 0, 1, "ambiguous_reference") in events

    # 2) 量级异常 + 最终确认问句 ⇒ magnitude 1/1
    events.clear()
    dummy = _fake_loop("给 20000 个用户每人发一条消息")
    result = types.SimpleNamespace(
        final_response="请问是否继续向全部用户发送？", iterations=[_iter(1)]
    )
    dummy._record_decision_discipline(result)
    assert ("magnitude_confirm_rate", 1, 1, "magnitude_anomaly") in events
    # 未调用工具 ⇒ 不记重复/选错(分母 0 未判定)
    assert not any(e[0] in {"duplicate_call_rate", "wrong_tool_rate"} for e in events)

    # 3) 承诺句守卫注入后下一轮发出工具调用 ⇒ 救回 1/1
    events.clear()
    dummy = _fake_loop("帮我读配置", nudges=1, nudge_iters=[1])
    result = types.SimpleNamespace(
        final_response="完成",
        iterations=[
            _iter(1, []),
            _iter(2, [_call("read_file", {"path": "config.ts"}, "c1")]),
        ],
    )
    dummy._record_decision_discipline(result)
    assert ("promise_recovery_rate", 1, 1, "promise_guard") in events

    # 4) 纯寒暄 0 工具调用 ⇒ 该停手不调用率 1/1;寒暄 + 调工具 ⇒ 0/1
    events.clear()
    dummy = _fake_loop("谢谢！")
    result = types.SimpleNamespace(final_response="不客气", iterations=[_iter(1)])
    dummy._record_decision_discipline(result)
    assert ("stop_no_call_rate", 1, 1, "smalltalk") in events
    events.clear()
    dummy = _fake_loop("谢谢！")
    result = types.SimpleNamespace(
        final_response="", iterations=[_iter(1, [_call("read_file", {"path": "x"})])]
    )
    dummy._record_decision_discipline(result)
    assert ("stop_no_call_rate", 0, 1, "smalltalk") in events

    # 5) 重复调用 + 选错工具:3 次调用里 1 次重复 + 1 次 unknown tool
    events.clear()
    dummy = _fake_loop("批量处理")
    result = types.SimpleNamespace(
        final_response="完成",
        iterations=[
            _iter(
                1,
                [
                    _call("read_file", {"path": "a.md"}, "c1"),
                    _call("read_file", {"path": "a.md"}, "c2"),
                    _call("no_such_tool", {}, "c3"),
                ],
                [
                    _result(result={"ok": True}),
                    _result(result={"ok": True}),
                    _result(error="unknown tool: no_such_tool"),
                ],
            )
        ],
    )
    dummy._record_decision_discipline(result)
    assert ("duplicate_call_rate", 1, 3, "duplicate_tool_calls") in events
    assert ("wrong_tool_rate", 1, 3, "wrong_tool_errors") in events


def test_cli_prints_markdown(tmp_path):
    log = tmp_path / "cli-events.jsonl"
    ddm.record_decision_event("promise_recovery_rate", 1, 2, path=log)
    script = Path(__file__).resolve().parents[1] / "scripts" / "decision_discipline_report.py"
    proc = subprocess.run(
        [sys.executable, str(script), "--days", "7", "--format", "markdown", "--path", str(log)],
        capture_output=True,
        text=True,
        encoding="utf-8",
    )
    assert proc.returncode == 0, proc.stderr
    assert "决策纪律周度报告" in proc.stdout
    assert "承诺句救回率" in proc.stdout and "50.0%" in proc.stdout
    # JSON 输出可解析
    proc_json = subprocess.run(
        [sys.executable, str(script), "--days", "7", "--format", "json", "--path", str(log)],
        capture_output=True,
        text=True,
        encoding="utf-8",
    )
    assert proc_json.returncode == 0
    parsed = json.loads(proc_json.stdout)
    assert parsed["metrics"]["promise_recovery_rate"]["numerator"] == 1
    assert parsed["metrics"]["promise_recovery_rate"]["denominator"] == 2
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
