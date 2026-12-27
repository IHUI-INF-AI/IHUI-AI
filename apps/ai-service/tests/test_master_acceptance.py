# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠


from __future__ import annotations

import asyncio
import json
from pathlib import Path
from typing import Any

import httpx
import pytest

from app.services import master_acceptance as acc


def _json_reply(payload: dict[str, Any]) -> str:
    return json.dumps(payload, ensure_ascii=False)


def test_parse_acceptance_reply_reads_valid_json() -> None:
    parsed = acc.parse_acceptance_reply(
        _json_reply(
            {
                "verdict": "partial",
                "checklist": [
                    {"item": "列出三个竞品", "status": "met", "note": "给了三家"},
                    {"item": "给出价格对比", "status": "missing", "note": "没提价格"},
                    {"item": "乱填的状态", "status": "weird", "note": ""},
                ],
                "summary": "做了大部分，缺价格",
                "next": "补一份价格对比",
            }
        )
    )
    assert parsed is not None
    assert parsed["verdict"] == "partial"
    assert parsed["verdictLabel"] == "部分达成"
    assert parsed["checklist"][0] == {"item": "列出三个竞品", "status": "met", "note": "给了三家"}
    assert parsed["checklist"][1]["status"] == "missing"
    assert parsed["checklist"][2]["status"] == "unclear"
    assert parsed["next"] == "补一份价格对比"


def test_parse_acceptance_reply_tolerates_code_fence_and_chatter() -> None:
    text = '好的，对账如下：\n```json\n{"verdict":"met","checklist":[],"summary":"都对上了"}\n```\n以上。'
    parsed = acc.parse_acceptance_reply(text)
    assert parsed is not None
    assert parsed["verdict"] == "met"
    assert parsed["summary"] == "都对上了"


def test_parse_acceptance_reply_returns_none_on_non_json() -> None:
    assert acc.parse_acceptance_reply("") is None
    assert acc.parse_acceptance_reply("做完了，都挺好") is None
    assert acc.parse_acceptance_reply("[1,2,3]") is None


def test_parse_acceptance_reply_falls_back_to_unverified_on_bad_verdict() -> None:
    parsed = acc.parse_acceptance_reply(
        _json_reply({"verdict": "excellent", "checklist": [], "summary": "我猜的"})
    )
    assert parsed is not None
    assert parsed["verdict"] == "unverified"
    assert parsed["verdictLabel"] == "无法验证"


async def test_failure_returns_unmet_without_calling_model(monkeypatch: pytest.MonkeyPatch) -> None:
    async def _boom(**_kwargs: Any) -> Any:
        raise AssertionError("失败场景不应调用对账模型")

    monkeypatch.setattr(acc, "_ask_judge_model", _boom)
    receipt = await acc.judge_dispatch_acceptance(
        user_id="u1", goal="写周报", label="周报", outcome=None, failure=RuntimeError("模型超时")
    )
    assert receipt is not None
    assert receipt["verdict"] == "unmet"
    assert "模型超时" in receipt["summary"]
    assert receipt["next"]
    assert receipt["source"] == "async_writeback"


async def test_canceled_returns_unmet_without_calling_model(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    async def _boom(**_kwargs: Any) -> Any:
        raise AssertionError("取消场景不应调用对账模型")

    monkeypatch.setattr(acc, "_ask_judge_model", _boom)
    receipt = await acc.judge_dispatch_acceptance(
        user_id="u1",
        goal="写周报",
        label="周报",
        outcome={"runStatus": "canceled", "output": ""},
        failure=None,
    )
    assert receipt is not None
    assert receipt["verdict"] == "unmet"
    assert "停" in receipt["summary"]


async def test_success_without_output_is_unverified(monkeypatch: pytest.MonkeyPatch) -> None:
    async def _boom(**_kwargs: Any) -> Any:
        raise AssertionError("空结果不应调用对账模型")

    monkeypatch.setattr(acc, "_ask_judge_model", _boom)
    receipt = await acc.judge_dispatch_acceptance(
        user_id="u1",
        goal="写周报",
        label="周报",
        outcome={"runStatus": "succeeded", "output": "   "},
        failure=None,
    )
    assert receipt is not None
    assert receipt["verdict"] == "unverified"
    assert "没有交回" in receipt["summary"]


async def test_success_with_output_uses_model_verdict(monkeypatch: pytest.MonkeyPatch) -> None:
    calls: list[dict[str, Any]] = []

    async def _fake_judge(user_id: str, *, goal: str, label: str, output: str) -> dict[str, Any]:
        calls.append({"user_id": user_id, "goal": goal, "label": label, "output": output})
        return acc.parse_acceptance_reply(
            _json_reply(
                {
                    "verdict": "met",
                    "checklist": [{"item": "写周报", "status": "met", "note": "交了"}],
                    "summary": "达成",
                    "next": "",
                }
            )
        )

    monkeypatch.setattr(acc, "_ask_judge_model", _fake_judge)
    receipt = await acc.judge_dispatch_acceptance(
        user_id="u1",
        goal="写一份周报",
        label="周报",
        outcome={"runStatus": "succeeded", "output": "本周完成了三件事……"},
        failure=None,
    )
    assert receipt is not None
    assert receipt["verdict"] == "met"
    assert receipt["goal"] == "写一份周报"
    assert receipt["judgedAt"]
    assert receipt["source"] == "async_writeback"
    assert calls and calls[0]["user_id"] == "u1"


async def test_judge_model_failure_returns_none(monkeypatch: pytest.MonkeyPatch) -> None:
    async def _broken(**_kwargs: Any) -> Any:
        raise RuntimeError("网关 502")

    monkeypatch.setattr(acc, "_ask_judge_model", _broken)
    receipt = await acc.judge_dispatch_acceptance(
        user_id="u1",
        goal="写周报",
        label="周报",
        outcome={"runStatus": "succeeded", "output": "交了结果"},
        failure=None,
    )
    assert receipt is None


async def test_judge_model_timeout_returns_none(monkeypatch: pytest.MonkeyPatch) -> None:
    async def _slow(**_kwargs: Any) -> Any:
        await asyncio.sleep(5)
        return None

    monkeypatch.setattr(acc, "JUDGE_TIMEOUT_S", 0.05)
    monkeypatch.setattr(acc, "_ask_judge_model", _slow)
    receipt = await acc.judge_dispatch_acceptance(
        user_id="u1",
        goal="写周报",
        label="周报",
        outcome={"runStatus": "succeeded", "output": "交了结果"},
        failure=None,
    )
    assert receipt is None


@pytest.mark.parametrize(
    ("verdict", "label"),
    [("met", "达成"), ("partial", "部分达成"), ("unmet", "未达成"), ("unverified", "无法验证")],
)
def test_render_acceptance_block_contains_label_checklist_and_next(
    verdict: str, label: str
) -> None:
    receipt = {
        "verdict": verdict,
        "verdictLabel": label,
        "goal": "写周报",
        "checklist": [
            {"item": "覆盖三件事", "status": "met", "note": "有"},
            {"item": "给数据", "status": "missing", "note": "没写数字"},
        ],
        "summary": "一句话结论",
        "next": "补数据后重试",
    }
    block = acc.render_acceptance_block(receipt)
    assert f"【交付对账】{label}" in block
    assert "按你原话对账" in block
    assert "✅ 覆盖三件事" in block
    assert "⚠️ 给数据：没写数字" in block
    assert "结论：一句话结论" in block
    assert "下一步：补数据后重试" in block
    assert acc.render_acceptance_block(None) == ""


def test_acceptance_metadata_is_json_serializable_in_both_cases() -> None:
    receipt = {
        "verdict": "partial",
        "verdictLabel": "部分达成",
        "goal": "x",
        "checklist": [],
        "summary": "s",
        "next": "n",
        "judgedAt": "2026-12-27T00:00:00+00:00",
        "source": "async_writeback",
    }
    assert (
        json.loads(json.dumps(acc.acceptance_metadata(receipt), ensure_ascii=False))["verdict"]
        == "partial"
    )
    placeholder = acc.acceptance_metadata(None)
    assert placeholder["verdict"] == "unverified"
    assert json.loads(json.dumps(placeholder, ensure_ascii=False))["verdictLabel"] == "无法验证"


def _patch_notify(monkeypatch: pytest.MonkeyPatch) -> list[dict[str, Any]]:
    calls: list[dict[str, Any]] = []

    async def _fake_notify(**kwargs: Any) -> dict[str, Any]:
        calls.append(kwargs)
        return {"ok": True}

    monkeypatch.setattr("app.services.master_notify.notify_master", _fake_notify)
    return calls


def _ledger_transport(seen: list[dict[str, Any]]) -> httpx.MockTransport:
    def _handler(request: httpx.Request) -> httpx.Response:
        seen.append(
            {
                "method": request.method,
                "path": request.url.path,
                "body": json.loads(request.content or b"{}"),
            }
        )
        return httpx.Response(200, json={"code": 0, "data": {"ok": True}})

    return httpx.MockTransport(_handler)


async def test_notify_background_done_appends_acceptance_block_and_records_ledger(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    from app.services.master_tools.ops import _notify_background_done

    notified = _patch_notify(monkeypatch)

    async def _fake_judge(**kwargs: Any) -> dict[str, Any]:
        return {
            "verdict": "partial",
            "verdictLabel": "部分达成",
            "goal": kwargs["goal"],
            "checklist": [{"item": "列三个竞品", "status": "met", "note": "给了"}],
            "summary": "少了一个",
            "next": "补上",
            "judgedAt": "2026-12-27T00:00:00+00:00",
            "source": "async_writeback",
        }

    monkeypatch.setattr(acc, "judge_dispatch_acceptance", _fake_judge)
    ledger_seen: list[dict[str, Any]] = []
    await _notify_background_done(
        user_id="u1",
        master_session_id="s1",
        mode="single",
        run_id="run-1",
        goal="写竞品分析",
        label="竞品分析",
        outcome={"runStatus": "succeeded", "output": "两个竞品……"},
        failure=None,
        base_url="http://test",
        transport=_ledger_transport(ledger_seen),
    )
    assert len(notified) == 1
    text = notified[0]["text"]
    assert "做完了" in text
    assert "【交付对账】部分达成" in text
    assert "✅ 列三个竞品" in text
    assert notified[0]["metadata"]["acceptance"]["verdict"] == "partial"
    assert notified[0]["metadata"]["runId"] == "run-1"
    assert any(
        item["method"] == "PATCH"
        and item["path"].endswith("/runs/run-1")
        and item["body"]["metadata"]["acceptance"]["verdict"] == "partial"
        for item in ledger_seen
    ), ledger_seen


async def test_notify_background_done_survives_judge_exception(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    from app.services.master_tools.ops import _notify_background_done

    notified = _patch_notify(monkeypatch)

    async def _explode(**_kwargs: Any) -> Any:
        raise RuntimeError("judge crashed")

    monkeypatch.setattr(acc, "judge_dispatch_acceptance", _explode)
    ledger_seen: list[dict[str, Any]] = []
    await _notify_background_done(
        user_id="u1",
        master_session_id="s1",
        mode="single",
        run_id="run-2",
        goal="写周报",
        label="周报",
        outcome={"runStatus": "succeeded", "output": "写完了"},
        failure=None,
        base_url="http://test",
        transport=_ledger_transport(ledger_seen),
    )
    assert len(notified) == 1
    assert "【交付对账】" not in notified[0]["text"]
    assert "写完了" in notified[0]["text"]
    assert notified[0]["metadata"]["acceptance"]["verdict"] == "unverified"


async def test_notify_background_done_failure_still_records_unmet(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    from app.services.master_tools.ops import _notify_background_done

    notified = _patch_notify(monkeypatch)
    ledger_seen: list[dict[str, Any]] = []
    await _notify_background_done(
        user_id="u1",
        master_session_id="s1",
        mode="single",
        run_id="run-3",
        goal="写周报",
        label="周报",
        outcome=None,
        failure=RuntimeError("boom"),
        base_url="http://test",
        transport=_ledger_transport(ledger_seen),
    )
    assert len(notified) == 1
    assert "没跑成" in notified[0]["text"]
    assert "【交付对账】未达成" in notified[0]["text"]
    assert notified[0]["metadata"]["acceptance"]["verdict"] == "unmet"


def test_master_prompt_has_acceptance_section() -> None:
    root = Path(__file__).resolve().parents[1]
    text = (root / "app/agents/master.md").read_text(encoding="utf-8")
    assert "## 交付对账（强制）" in text
    for word in ("达成", "部分达成", "未达成", "无法验证"):
        assert word in text
    # 必须排在「复盘与战报」之前
    assert text.index("## 交付对账（强制）") < text.index("## 复盘与战报")


async def test_ask_judge_model_uses_tier_default_not_bare_auto(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    """真机踩坑回归（2026-12-27）：explicit 传裸 "auto" 会走 auto 池，25s 内轮询多个
    404/502 直接超时；首选必须走与正常总管对话同一条档位解析（explicit=None）。"""
    from app.api.v1 import master_chat

    seen_models: list[str] = []
    seen_explicit: list[str | None] = []

    async def _model_for(user_id: str, explicit: str | None) -> str:
        seen_explicit.append(explicit)
        return "doubao/person-deepseek-v4-1-flash-261017"

    async def _sys_prompt(*_args: Any, **_kwargs: Any) -> str:
        return "系统提示"

    async def _call_once(**kwargs: Any) -> dict[str, Any]:
        seen_models.append(str(kwargs.get("model") or ""))
        return {"final_response": '{"verdict":"met","checklist":[],"summary":"做好了","next":""}'}

    monkeypatch.setattr(master_chat, "_master_model_for", _model_for)
    monkeypatch.setattr(master_chat, "_master_system_prompt", _sys_prompt)
    monkeypatch.setattr(master_chat, "_call_master_once", _call_once)

    out = await acc._ask_judge_model("u1", goal="写周报", label="周报", output="已写好")
    assert out is not None and out["verdict"] == "met"
    assert seen_models == ["doubao/person-deepseek-v4-1-flash-261017"]
    assert seen_explicit[0] is None, "首选必须走档位默认（explicit=None），不能传裸 auto"
