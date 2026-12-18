# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""执行前参数体检的单测(2026-12-01 第三刀补)。

判据只认一件事:交给执行器的 root 是不是一个真实存在的目录。
这里的每条用例都为一个"会真实发生"的现场:目录被删、目录被改名、root 误传成文件、
相对路径。最后一个用例专门钉住"不许把盘根当成任务根" —— 那等于让一条任务扫全盘。
"""

from __future__ import annotations

from app.services import task_args_healer as h


def test_existing_dir_is_left_alone(tmp_path):
    args, repairs = h.heal_task_args({"root": str(tmp_path)})

    assert args["root"] == str(tmp_path)
    assert repairs == []


def test_missing_dir_falls_back_to_nearest_existing_ancestor(tmp_path):
    missing = tmp_path / "a" / "b" / "c"

    args, repairs = h.heal_task_args({"root": str(missing)})

    assert args["root"] == str(tmp_path)
    assert len(repairs) == 1
    assert repairs[0].field == "root"
    assert repairs[0].original == str(missing)
    assert repairs[0].repaired == str(tmp_path)


def test_root_pointing_at_a_file_goes_to_its_parent(tmp_path):
    file_path = tmp_path / "report.txt"
    file_path.write_text("x", encoding="utf-8")

    args, repairs = h.heal_task_args({"root": str(file_path)})

    assert args["root"] == str(tmp_path)
    assert "文件" in repairs[0].reason


def test_relative_path_is_not_guessed(tmp_path):
    # worker 与 API 的 cwd 未必一致,猜基准等于制造两个结果
    args, repairs = h.heal_task_args({"root": "relative/root"})

    assert args["root"] == "relative/root"
    assert repairs == []


def test_drive_root_is_never_used_as_task_root(tmp_path):
    missing = tmp_path / "gone" / "gone2"
    missing_str = str(missing)

    # 把整条链都做成不存在,直到只剩盘根:此时必须放弃纠正,而不是退回 C:\
    args, repairs = h.heal_task_args({"root": missing_str})
    assert args["root"] == str(tmp_path)  # 正常情况退到 tmp_path

    # 直接给盘根下的不存在路径:祖先只剩盘根,应当不修
    fake = str(tmp_path.drive + "\\__ihui_not_exist__\\deeper")
    args2, repairs2 = h.heal_task_args({"root": fake})
    assert args2["root"] == fake
    assert repairs2 == []


def test_non_string_and_empty_values_are_ignored():
    for value in (None, "", "   ", 123, ["x"]):
        args, repairs = h.heal_task_args({"root": value})
        assert args["root"] == value
        assert repairs == []


def test_does_not_mutate_caller_dict():
    original = {"root": str(h.__file__), "other": 1}  # __file__ 是文件,必被纠正

    args, repairs = h.heal_task_args(original)

    assert original["root"] == str(h.__file__)  # 入参没被改
    assert args["root"] != str(h.__file__)
    assert args["other"] == 1
    assert repairs


def test_unknown_fields_are_untouched():
    # target/path 的语义可能是文件或测试名,这层不碰
    args, repairs = h.heal_task_args(
        {"target": "some/where/missing", "path": "also/missing", "root": ""}
    )

    assert args["target"] == "some/where/missing"
    assert args["path"] == "also/missing"
    assert repairs == []
