# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""跨尝试经验回灌(test):只喂回执,不喂答案。

第八轮的采样从"多掷骰子"升级成"带着上一轮的错误换路径"。这个文件钉三件事:
① 有失败才给提示,没失败必须返回 None(空提示会稀释任务本体);
② 工具错误原文能映射到可执行动作,同类错误只留一条;
③ 红线:checks 里的期望值一个字都不许进提示(那是评分细则,注进去就不是能力读数)。
"""

from __future__ import annotations

from app.services.sample_best_of import build_retry_hint


def _prev(**kw):
    base = {
        "tool_errors": 0,
        "tool_error_samples": [],
        "stop_reason": "completed",
        "iterations": 3,
    }
    base.update(kw)
    return base


def test_none_when_no_failure_info():
    assert build_retry_hint(None) is None
    assert build_retry_hint(_prev()) is None


def test_ambiguous_match_gets_actionable_recipe():
    hint = build_retry_hint(
        _prev(
            tool_errors=1,
            tool_error_samples=[
                {"name": "file_edit", "error": "AMBIGUOUS_MATCH: old_string 命中 3 处"}
            ],
        )
    )
    assert hint
    assert "file_edit" in hint
    assert "AMBIGUOUS_MATCH" in hint
    # 可执行动作:扩到唯一,而不是"再试一次"
    assert "扩到唯一" in hint


def test_not_found_points_to_candidates():
    hint = build_retry_hint(
        _prev(
            tool_errors=1,
            tool_error_samples=[
                {"name": "read_file", "error": "NOT_FOUND: pkg/a.py 不存在;相近 ['pkg/b.py']"}
            ],
        )
    )
    assert hint and "相近" in hint


def test_same_tool_errors_collapse_to_one_line():
    hint = build_retry_hint(
        _prev(
            tool_errors=3,
            tool_error_samples=[
                {"name": "read_file", "error": "NOT_FOUND: a.py"},
                {"name": "read_file", "error": "NOT_FOUND: b.py"},
                {"name": "read_file", "error": "NOT_FOUND: c.py"},
            ],
        )
    )
    assert hint
    assert hint.count("- read_file") == 1


def test_at_most_three_error_kinds():
    hint = build_retry_hint(
        _prev(
            tool_errors=5,
            tool_error_samples=[
                {"name": n, "error": f"{n} failed"}
                for n in ("read_file", "file_edit", "search_codebase", "run_command")
            ],
        )
    )
    assert hint
    # 第 4 类不进提示
    assert "run_command" not in hint


def test_max_iterations_and_error_stop_reasons():
    a = build_retry_hint(_prev(stop_reason="max_iterations"))
    b = build_retry_hint(_prev(stop_reason="error"))
    assert a and "迭代次数用尽" in a
    assert b and "错误收尾" in b


def test_checks_never_leak_into_hint():
    """红线用例:把评分细则塞进 prev,hint 里不能出现它的任何片段。"""
    prev = _prev(
        tool_errors=1,
        tool_error_samples=[{"name": "file_edit", "error": "AMBIGUOUS_MATCH"}],
        checks=[
            {
                "name": "expect_grep",
                "passed": False,
                "detail": "SECRET_EXPECTATION_字符串必须出现在 config.py 第 12 行",
            }
        ],
    )
    hint = build_retry_hint(prev)
    assert hint
    assert "SECRET_EXPECTATION" not in hint
    assert "expect_grep" not in hint
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
