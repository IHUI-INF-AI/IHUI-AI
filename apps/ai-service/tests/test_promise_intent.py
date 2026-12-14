# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""promise_intent 判据单测(2026-12-14)。"""

from app.core.promise_intent import (
    MAX_HANDBACK_NUDGES,
    MAX_PROMISE_NUDGES,
    build_handback_nudge,
    build_promise_nudge,
    detect_action_promise,
    detect_handback,
)


def test_english_plan_is_promise() -> None:
    assert detect_action_promise(
        "I'll now enter the Archives directory to rename the copy."
    )


def test_english_need_is_promise() -> None:
    assert detect_action_promise(
        "I need to navigate to the archives folder and rename the copy there."
    )


def test_chinese_plan_is_promise() -> None:
    assert detect_action_promise("我需要进入 archives 目录，然后把副本重命名。")


def test_chinese_next_is_promise() -> None:
    assert detect_action_promise("接下来我会进入目录并执行重命名。")


def test_completed_is_not_promise() -> None:
    assert detect_action_promise(
        "Done! I've created the file and written the statistics."
    ) is None
    assert detect_action_promise("已完成，文件已经移动到 archive 目录。") is None


def test_plain_result_is_not_promise() -> None:
    assert detect_action_promise("The file contains 9 words.") is None
    assert detect_action_promise("当前目录下只有 report.txt 一个文件。") is None


def test_advice_to_user_is_not_promise() -> None:
    assert detect_action_promise(
        "You can run `ls` if you want to see the hidden files."
    ) is None
    assert detect_action_promise("如果需要，你可以进入该目录查看。") is None


def test_structured_plan_is_promise() -> None:
    text = (
        '{"summary": "Copied the file but the backup name is still wrong.",'
        ' "next_action": "cd into archives and rename it to 2024_research_backup.txt"}'
    )
    hit = detect_action_promise(text)
    assert hit is not None
    assert "next_action" in hit


def test_nudge_contains_hit_and_action_requirement() -> None:
    text = build_promise_nudge("I'll now enter")
    assert "I'll now enter" in text
    assert "工具调用" in text
    assert MAX_PROMISE_NUDGES == 2


def test_handback_detected_when_model_writes_command_for_user() -> None:
    text = (
        "**Not completed:** The diff was never executed. "
        "To finish, run `cd temp && diff a.pdf b.pdf`."
    )
    assert detect_handback(text)


def test_handback_detected_in_chinese() -> None:
    assert detect_handback("重命名尚未完成，请手动执行 mv 命令。")


def test_normal_result_is_not_handback() -> None:
    assert detect_handback("The file contains 9 words and was moved successfully.") is None
    assert detect_handback("已完成，文件已经移动到 archive 目录。") is None


def test_handback_nudge_does_not_push_work_back() -> None:
    text = build_handback_nudge("not completed")
    assert "not completed" in text
    assert "不要" in text and "用户" in text
    assert MAX_HANDBACK_NUDGES == 1
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
