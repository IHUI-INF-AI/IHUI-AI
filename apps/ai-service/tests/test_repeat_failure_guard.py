# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""重复失败守卫(test):拦"原样重掷骰子",不拦正常重试。

为什么必须钉:守卫判错会制造两种硬伤 ——
① 误报:把成功/正常的换参数试探说成"回路",模型会放弃一条本来能走通的路;
② 漏报:同参连打三轮不吭声,iteration 白烧、上下文被错误回执灌满。
所以"成功后清零"和"参数乱序同指纹"两条与告警本身同等重要。
"""

from __future__ import annotations

from types import SimpleNamespace

from app.services.repeat_failure_guard import RepeatFailureGuard, call_fingerprint


def _call(cid: str, name: str, args: dict):
    return SimpleNamespace(id=cid, name=name, args=args)


def _result(cid: str, name: str, error: str | None, payload: dict | None = None):
    return SimpleNamespace(tool_call_id=cid, name=name, error=error, result=payload)


def test_single_failure_says_nothing():
    g = RepeatFailureGuard()
    assert g.observe(
        [_call("1", "read_file", {"path": "a.py"})],
        [_result("1", "read_file", "NOT_FOUND")],
    ) is None


def test_same_args_twice_triggers_level2():
    g = RepeatFailureGuard()
    call = _call("1", "read_file", {"path": "a.py"})
    assert g.observe([call], [_result("1", "read_file", "NOT_FOUND")]) is None
    note = g.observe(
        [_call("2", "read_file", {"path": "a.py"})],
        [_result("2", "read_file", "NOT_FOUND")],
    )
    assert note and "完全相同的参数" in note and "read_file" in note


def test_same_tool_different_args_triggers_level1():
    g = RepeatFailureGuard()
    for i in range(2):
        assert g.observe(
            [_call(str(i), "file_edit", {"path": f"f{i}.py"})],
            [_result(str(i), "file_edit", "AMBIGUOUS_MATCH")],
        ) is None
    note = g.observe(
        [_call("9", "file_edit", {"path": "g.py"})],
        [_result("9", "file_edit", "AMBIGUOUS_MATCH")],
    )
    assert note and "参数不同" in note and "file_edit" in note


def test_success_resets_counters():
    g = RepeatFailureGuard()
    g.observe([_call("1", "read_file", {"path": "a.py"})], [_result("1", "read_file", "X")])
    # 成功一次 → 清零
    g.observe([_call("2", "read_file", {"path": "a.py"})], [_result("2", "read_file", None)])
    assert g.observe(
        [_call("3", "read_file", {"path": "a.py"})], [_result("3", "read_file", "X")]
    ) is None


def test_arg_order_does_not_change_fingerprint():
    assert call_fingerprint("f", {"a": 1, "b": 2}) == call_fingerprint("f", {"b": 2, "a": 1})


def test_level2_wins_over_level1_in_same_batch():
    g = RepeatFailureGuard()
    g.observe([_call("0", "file_edit", {"path": "a"})], [_result("0", "file_edit", "E")])
    g.observe([_call("1", "file_edit", {"path": "b"})], [_result("1", "file_edit", "E")])
    # 第三批里:同参第二次(file_edit/a)命中级2,同工具第三次命中级1 → 只回级2
    note = g.observe(
        [
            _call("2", "file_edit", {"path": "a"}),
            _call("3", "file_edit", {"path": "c"}),
        ],
        [_result("2", "file_edit", "E"), _result("3", "file_edit", "E")],
    )
    assert note and "完全相同的参数" in note


def test_missing_result_is_not_treated_as_failure():
    g = RepeatFailureGuard()
    # 结果缺失 → 按成功处理,绝不累计失败
    for i in range(5):
        assert g.observe([_call(str(i), "read_file", {"path": "a.py"})], []) is None


def test_level1_points_at_arguments_not_at_dropping_the_tool():
    """级 1 必须把模型引向"参数不对",不能劝它放弃正确工具(2026-12-08 修)。

    病例:task-fin-tax-social 的 special_deduction_calc 是**正确工具**,只是参数
    形状不对,连败三次。旧文案说"这条工具大概率走不通",模型照做换工具,最终该
    工具在测评里记 missing。同工具连败的第一嫌疑永远是参数。
    """
    g = RepeatFailureGuard()
    for i in range(2):
        g.observe(
            [_call(str(i), "special_deduction_calc", {"salary": i})],
            [_result(str(i), "special_deduction_calc", "INVALID_ARGUMENTS")],
        )
    note = g.observe(
        [_call("9", "special_deduction_calc", {"salary": 9})],
        [_result("9", "special_deduction_calc", "INVALID_ARGUMENTS")],
    )
    assert note
    assert "走不通" not in note, "不许把参数问题说成工具问题"
    assert "参数" in note and "schema" in note


def test_business_receipt_failure_counts_as_failure():
    """业务回执 ok=False 也算失败,即便 tr.error 是 None(2026-12-08 补)。

    病例:task-code-search-read 连调 4 次 run_tool_plan,每次回执都是
    {"ok": False, "errorCode": "TOOL_NOT_VISIBLE"},而 tr.error 为 None ——
    守卫此前只认 error,四轮打转一次都没拦到。
    """
    g = RepeatFailureGuard()
    bad = {"ok": False, "errorCode": "TOOL_NOT_VISIBLE", "error": "不在可见面"}
    assert g.observe(
        [_call("1", "run_tool_plan", {"steps": [{"tool": "nope"}]})],
        [_result("1", "run_tool_plan", None, bad)],
    ) is None
    note = g.observe(
        [_call("2", "run_tool_plan", {"steps": [{"tool": "nope"}]})],
        [_result("2", "run_tool_plan", None, bad)],
    )
    assert note and "完全相同的参数" in note


def test_business_receipt_success_does_not_count():
    """ok=True 的业务回执绝不能被算成失败(误报会让模型放弃正确路径)。"""
    g = RepeatFailureGuard()
    for i in range(4):
        note = g.observe(
            [_call(str(i), "list_files", {"path": ""})],
            [_result(str(i), "list_files", None, {"ok": True, "items": []})],
        )
        assert note is None
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
