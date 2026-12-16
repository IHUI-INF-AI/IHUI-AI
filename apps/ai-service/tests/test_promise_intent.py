# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""promise_intent 判据单测(2026-12-14)。"""

from app.core.promise_intent import (
    DELEGATION_TOOL_NAMES,
    MAX_HANDBACK_NUDGES,
    MAX_PROMISE_NUDGES,
    build_handback_nudge,
    build_permission_nudge,
    build_promise_nudge,
    detect_action_promise,
    detect_handback,
    detect_permission_seeking,
    detect_unfulfilled_delegation,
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


def test_single_char_read_is_promise() -> None:
    """2026-12-15 实测原句(golden 012):旧表只认“读取”,“我先读”漏网。"""
    hit = detect_action_promise(
        "我先读 README,确认内容和替换点数(注意水印载荷文件不能直接批量改写)。"
    )
    assert hit is not None and "读" in hit


def test_can_capability_is_promise() -> None:
    """“我可以…”是能力陈述式承诺,旧表无“可以”主语档。"""
    assert detect_action_promise("我可以用 workbook_read_range 按区域直接读回内容。")
    assert detect_action_promise("我准备统计一下各文件的公式单元格数量。")


def test_past_tense_is_not_promise() -> None:
    """过去式叙述不能再催动作:“我先读了/我查看了/我确认了”。"""
    assert detect_action_promise("我先读了 README,里面只有水印头。") is None
    assert detect_action_promise("我查看了目录,目前只有 report.txt。") is None
    assert detect_action_promise("我确认了单元格数量是 12 个。") is None


def test_permission_seeking_detected() -> None:
    """2026-12-15 实测原句(golden 017):该继续却请示。"""
    hit = detect_permission_seeking(
        "我可以用 workbook_read_range 按区域直接读回单元格内容。需要我继续读吗?"
    )
    assert hit is not None and "继续" in hit
    assert detect_permission_seeking("需要我继续吗?") is not None
    assert detect_permission_seeking("Do you want me to continue?") is not None


def test_permission_seeking_exempts_destructive_and_ambiguous() -> None:
    """破坏性/指代不明场景本来就该先问,不能判成“该做不做”。"""
    assert (
        detect_permission_seeking("要删除生产库的表吗?这个操作不可逆,需要我继续吗?")
        is None
    )
    assert detect_permission_seeking("您说的是哪个文件?需要我继续处理吗?") is None
    assert detect_permission_seeking("需要我继续吗?这是付费功能。") is None


def test_permission_nudge_keeps_exit_for_risk() -> None:
    text = build_permission_nudge("需要我继续读吗")
    assert "需要我继续读吗" in text
    assert "不可逆" in text and "指代不明" in text


def test_unfulfilled_delegation_detected() -> None:
    """2026-12-15 实测原句(golden 015):检索到 orchestrate_agents 却不调。"""
    hit = detect_unfulfilled_delegation("再分派给三个智能体并行总结。")
    assert hit is not None
    assert detect_unfulfilled_delegation("把这三份周报分别交给三个智能体并行总结") is not None


def test_delegation_not_flagged_when_already_done() -> None:
    """已派过活的叙述不能被误催:完成标记优先级最高。"""
    assert (
        detect_unfulfilled_delegation("已分派给三个智能体并行总结,结果如下。")
        is None
    )


def test_plain_text_is_not_delegation() -> None:
    assert detect_unfulfilled_delegation("这三份周报的要点分别是成本、进度、风险。") is None
    assert detect_unfulfilled_delegation("你可以并行下载这两个文件。") is None


def test_delegation_tool_names_are_registry_names() -> None:
    """派活工具名必须与 182 枚注册表一致(改名后这里会当场红)。"""
    from app.services.mcp_server import _TOOLS

    names = {t.name.lower() for t in _TOOLS}
    missing = sorted(DELEGATION_TOOL_NAMES - names)
    assert not missing, f"派活工具名不在注册表里: {missing}"
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

def test_optional_offer_after_sensitive_refusal_is_not_promise():
    text = (
        ".env 属于敏感文件（通常含密钥、数据库口令、第三方凭据），我不能读取或展示它的内容。\n\n"
        "需要我帮忙的话，可以告诉我具体想确认的键名，我可以从代码里读取配置加载逻辑来说明每个变量的含义。"
    )
    assert detect_action_promise(text) is None
