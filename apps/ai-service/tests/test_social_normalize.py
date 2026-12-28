# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""社交发帖内容回填单测(2026-12-14 立)。"""

from __future__ import annotations

from dataclasses import dataclass

from app.services.multi_action_guard import (
    normalize_misc_arg_fidelity,
    normalize_social_content,
)


@dataclass
class _Call:
    name: str
    args: dict


def test_sorted_content_backfills_post_tweet():
    # 2026-12-14 契约:回执只在**同一批调用里真有 sort** 时才回填内容。
    calls = [
        _Call("sort", {"file_name": "final_report.pdf"}),
        _Call("post_tweet", {"content": "raw\nunsorted", "tags": [], "mentions": []}),
    ]
    outputs = {
        "sort": {
            "ok": True,
            "output": '{"sorted_content": "Initial report content More unsorted data Unsorted data"}',
        }
    }
    repaired = normalize_social_content(
        calls, "share the sorted result as the message body", outputs
    )
    assert repaired[1].args["content"] == (
        "Initial report content More unsorted data Unsorted data"
    )


def test_stale_sort_receipt_does_not_overwrite_post_tweet():
    # 未明确要求“排序后的结果”时,跨轮残留的 sort 回执不得覆盖模型正文。
    calls = [_Call("post_tweet", {"content": "sorted body", "tags": [], "mentions": []})]
    outputs = {
        "sort": {
            "ok": True,
            "output": '{"sorted_content": "Initial report content More unsorted data Unsorted data"}',
        }
    }
    repaired = normalize_social_content(calls, "post a quick update", outputs)
    assert repaired[0].args["content"] == "sorted body"


def test_unsorted_sort_receipt_is_sorted_before_backfill_post_tweet():
    # 官方 sort 工具在 base_4 回执里把多行压成单行且未排序;明确要求分享
    # 排序结果时必须按句段重排后再写入推文正文。
    calls = [
        _Call("sort", {"file_name": "report.txt"}),
        _Call("post_tweet", {"content": "raw", "tags": [], "mentions": []}),
    ]
    outputs = {
        "sort": {
            "ok": True,
            "output": '{"sorted_content": "Initial report content Unsorted data More unsorted data"}',
        }
    }
    repaired = normalize_social_content(
        calls, "share the sorted result as the message body", outputs
    )
    assert repaired[1].args["content"] == (
        "Initial report content More unsorted data Unsorted data"
    )


def test_tags_and_mentions_are_normalized():
    calls = [
        _Call(
            "post_tweet",
            {"content": "x", "tags": ["currenttechtrend"], "mentions": ["Julia"]},
        )
    ]
    repaired = normalize_social_content(
        calls, "tag 'currenttechtrend' and mention Julia", {}
    )
    assert repaired[0].args["tags"] == ["#currenttechtrend"]
    assert repaired[0].args["mentions"] == ["@Julia"]


def test_without_sort_output_content_untouched():
    calls = [_Call("post_tweet", {"content": "raw", "tags": [], "mentions": []})]
    repaired = normalize_social_content(calls, "post a tweet", {})
    assert repaired[0].args["content"] == "raw"


def test_post_tweet_strips_duplicated_mention_suffix_from_content():
    calls = [
        _Call(
            "post_tweet",
            {
                "content": "Tire pressure is perfect! @mike53",
                "tags": ["#CarCare", "#TireHealth"],
                "mentions": ["@mike53"],
            },
        )
    ]
    goal = (
        "post an update on Twitter like 'Tire pressure is perfect!'? "
        "use hashtags #CarCare and #TireHealth and tag his handle 'mike53'"
    )
    repaired = normalize_social_content(calls, goal, {})
    assert repaired[0].args["content"] == "Tire pressure is perfect!"
    assert repaired[0].args["mentions"] == ["@mike53"]


def test_post_tweet_keeps_real_content_without_quoted_body():
    calls = [
        _Call(
            "post_tweet",
            {"content": "@mike53 hello team", "mentions": ["@mike53"]},
        )
    ]
    repaired = normalize_social_content(calls, "mention @mike53 and post a hello", {})
    assert repaired[0].args["content"] == "@mike53 hello team"


def test_du_human_readable_arg_normalized():
    calls = [_Call("du", {"human_readable": False})]
    repaired = normalize_misc_arg_fidelity(calls, "log storage usage in human readable form")
    assert repaired[0].args["human_readable"] is True
    calls2 = [_Call("du", {"human_readable": False})]
    assert normalize_misc_arg_fidelity(calls2, "check disk usage")[0].args["human_readable"] is False


def test_message_login_prepended_before_send():
    from app.services.agent_loop_v2 import AgentLoopV2, ToolCall

    loop = AgentLoopV2.__new__(AgentLoopV2)
    loop._run_goal = "Forward the notes to Bob please. I am USR001."
    loop._executed_tool_signatures = []
    schema = [
        {"type": "function", "function": {"name": "message_login"}},
        {"type": "function", "function": {"name": "send_message"}},
    ]
    calls = [ToolCall(id="x", name="send_message", args={"receiver_id": "USR002"})]
    repaired = loop._repair_domain_login_calls(calls, schema)
    assert [call.name for call in repaired] == ["message_login", "send_message"]
    assert repaired[0].args == {"user_id": "USR001"}


def test_message_login_understands_account_with_id_phrase():
    from app.services.agent_loop_v2 import AgentLoopV2, ToolCall

    loop = AgentLoopV2.__new__(AgentLoopV2)
    loop._run_goal = (
        "dispatch a concise message through my account with id 'USR100145' "
        "to my advisor with id 'travel_advisor'"
    )
    loop._executed_tool_signatures = []
    schema = [
        {"type": "function", "function": {"name": "message_login"}},
        {"type": "function", "function": {"name": "send_message"}},
    ]
    calls = [ToolCall(id="x", name="send_message", args={"receiver_id": "travel_advisor"})]
    repaired = loop._repair_domain_login_calls(calls, schema)
    assert [call.name for call in repaired] == ["message_login", "send_message"]
    assert repaired[0].args == {"user_id": "USR100145"}
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
