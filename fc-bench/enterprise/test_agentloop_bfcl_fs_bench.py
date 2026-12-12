# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""BFCL 文件系统适配器的纯状态/解析测试（不连模型、不连库）。"""

from __future__ import annotations

import json
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))

from agentloop_bfcl_fs_bench import (  # noqa: E402
    FsWorld,
    apply_call,
    apply_gt_turn,
    build_system_prompt,
    clone_state,
    create_state,
    follow_move_target_folder,
    last_move_target_folder,
    parse_gt_call,
    should_restore_readonly_cwd,
    snapshot,
    states_equal,
)

BFCL_DIR = HERE.parent / "bfcl-data"


def _config() -> dict:
    return {
        "GorillaFileSystem": {
            "root": {
                "workspace": {
                    "type": "directory",
                    "contents": {
                        "document": {
                            "type": "directory",
                            "contents": {
                                "final_report.pdf": {
                                    "type": "file",
                                    "content": "budget analysis\nother",
                                }
                            },
                        },
                        "archive": {"type": "directory", "contents": {}},
                    },
                }
            }
        }
    }


def test_initial_state_uses_workspace_and_walks_tree() -> None:
    state = create_state(_config())
    assert state.cwd == "/workspace"
    assert "/workspace/document" in state.dirs
    assert "/workspace/archive" in state.dirs
    assert state.files["/workspace/document/final_report.pdf"].startswith("budget")


def test_move_to_directory_keeps_source_basename() -> None:
    state = create_state(_config())
    apply_call(state, "cd", {"folder": "document"})
    apply_call(state, "mkdir", {"dir_name": "temp"})
    apply_call(state, "mv", {"source": "final_report.pdf", "destination": "temp"})
    assert state.cwd == "/workspace/document"
    assert "/workspace/document/temp/final_report.pdf" in state.files
    assert "/workspace/document/final_report.pdf" not in state.files


def test_cp_and_rm_tree_match_js_reference() -> None:
    state = create_state(_config())
    apply_call(state, "cp", {"source": "document", "destination": "archive"})
    assert "/workspace/archive/document/final_report.pdf" in state.files
    apply_call(state, "rm", {"file_name": "archive"})
    assert "/workspace/archive/document" not in state.dirs
    assert "/workspace/archive/document/final_report.pdf" not in state.files


def test_parse_gt_call_quoted_comma_and_positional() -> None:
    assert parse_gt_call("echo(content='a, b', file_name='x.txt')") == (
        "echo",
        {"content": "a, b", "file_name": "x.txt"},
    )
    assert parse_gt_call("sort('a.pdf')") == ("sort", {"file_name": "a.pdf"})
    assert parse_gt_call("ls(a=True)") == ("ls", {"a": True})
    assert parse_gt_call("tail(file_name='x.txt', lines=20)") == (
        "tail",
        {"file_name": "x.txt", "lines": 20},
    )


def test_all_pure_fs_ground_truth_parses() -> None:
    items = [
        json.loads(line)
        for line in (BFCL_DIR / "BFCL_v4_multi_turn_base.json")
        .read_text(encoding="utf-8")
        .splitlines()
        if line.strip()
    ]
    answers = {
        row["id"]: row["ground_truth"]
        for row in (
            json.loads(line)
            for line in (BFCL_DIR / "possible_answer_multi_turn_base.json")
            .read_text(encoding="utf-8")
            .splitlines()
            if line.strip()
        )
    }
    pure = [
        item
        for item in items
        if sorted(item.get("involved_classes") or []) == ["GorillaFileSystem"]
    ]
    assert len(pure) == 13
    for item in pure:
        for turn in answers[item["id"]]:
            for call in turn:
                parsed = parse_gt_call(call)
                assert parsed is not None, call
                assert parsed[0], call


def test_expected_state_is_deterministic_and_clone_isolated() -> None:
    state = create_state(_config())
    expected = clone_state(state)
    apply_gt_turn(expected, ["cd(folder='document')", "mkdir(dir_name='temp')"])
    assert snapshot(state)["cwd"] == "/workspace"
    assert snapshot(expected)["cwd"] == "/workspace/document"
    assert not states_equal(state, expected)


def test_rmdir_from_inside_current_directory() -> None:
    """case38 实况：cd 进 SuperResearch 后直接 rmdir 同名，必须离开并删掉。"""
    state = create_state(_config())
    state.dirs.add("/workspace/SuperResearch")
    state.files["/workspace/SuperResearch/findings_report"] = "x"
    apply_call(state, "cd", {"folder": "SuperResearch"})
    apply_call(state, "rm", {"file_name": "findings_report"})
    result = apply_call(state, "rmdir", {"dir_name": "SuperResearch"})
    assert result["ok"] is True
    assert result["output"].startswith("removed directory")
    assert "/workspace/SuperResearch" not in state.dirs
    assert state.cwd == "/workspace"


def test_rmdir_removes_empty_directory_only() -> None:
    """BFCL 真值包含 rmdir，适配器必须真的移除空目录，不能 no-op。"""
    state = create_state(_config())
    before = snapshot(state)
    result = apply_call(state, "rmdir", {"dir_name": "archive"})
    assert result["ok"] is True
    assert "/workspace/archive" not in state.dirs
    assert snapshot(state) != before
    # 非空目录必须报错且树不变。
    apply_call(state, "cd", {"folder": "document"})
    blocked = apply_call(state, "rmdir", {"dir_name": "."})
    assert blocked["ok"] is False
    assert "/workspace/document" in state.dirs
    # 模型站在待删目录里直接 rmdir 同名目录：按“先离开再删”归一。
    apply_call(state, "cd", {"folder": ".."})
    apply_call(state, "cd", {"folder": "archive"})
    removed = apply_call(state, "rmdir", {"dir_name": "archive"})
    assert removed["ok"] is True
    assert "/workspace/archive" not in state.dirs
    assert state.cwd == "/workspace"


def test_readonly_turn_blocks_cd_but_write_turn_allows_it() -> None:
    """只读回合 cd 不得留下 cwd 副作用；写回合仍允许导航。"""
    world = FsWorld(_config())
    world.read_only_turn = True
    result = world.apply("cd", {"folder": "document"})
    assert result["ok"] is False
    assert world.state.cwd == "/workspace"
    world.read_only_turn = False
    assert world.apply("cd", {"folder": "document"})["ok"] is True
    assert world.state.cwd == "/workspace/document"


def test_should_restore_readonly_cwd_only_without_named_folder() -> None:
    """只说 any/current 目录时恢复 cwd；点名 Documentation 时保留。"""
    assert should_restore_readonly_cwd(
        "Find test files in any folder under current directory",
        "/workspace",
        "/workspace/projects",
    )
    assert not should_restore_readonly_cwd(
        "Find FinalReport.txt in the Documentation folder",
        "/workspace",
        "/workspace/Documentation",
    )
    assert not should_restore_readonly_cwd(
        "Copy files into backup_tests",
        "/workspace",
        "/workspace/backup_tests",
    )
    assert not should_restore_readonly_cwd(
        "Open up VisionX folder and report disk usage",
        "/workspace",
        "/workspace/VisionX",
    )


def test_follow_move_target_folder_enters_named_destination() -> None:
    """搬进点名的 Projects 后，cwd 跟到目标目录，后续回合从同一层开始。"""
    state = create_state(_config())
    apply_call(state, "mkdir", {"dir_name": "Projects"})
    target = follow_move_target_folder(
        state,
        [
            {
                "name": "mv",
                "args": {
                    "source": "proposal.docx",
                    "destination": "Projects/final_proposal_2024",
                },
            }
        ],
        "Move the proposal into this 'Projects' folder and rename it to 'final_proposal_2024'.",
    )
    assert target == "/workspace/Projects"


def test_follow_move_target_folder_accepts_directory_wording() -> None:
    """`to the 'Archives' directory` 与 into ... folder 同等处理。"""
    state = create_state(_config())
    apply_call(state, "cd", {"folder": "document"})
    apply_call(state, "mkdir", {"dir_name": "Archives"})
    target = follow_move_target_folder(
        state,
        [{"name": "cp", "args": {"source": "FinalReport.txt", "destination": "Archives"}}],
        "Make a copy to the 'Archives' directory inside the Documentation folder, preserved as 'ArchivedFinalReport2024.txt'.",
    )
    assert target == "/workspace/document/Archives"


def test_follow_move_target_folder_accepts_folder_named_and_bare_into() -> None:
    """`to the folder named 'archives'` 与 `into 'Research2023'` 都要跟过去。"""
    state = create_state(_config())
    apply_call(state, "cd", {"folder": "document"})
    apply_call(state, "mkdir", {"dir_name": "archives"})
    target = follow_move_target_folder(
        state,
        [
            {
                "name": "cp",
                "args": {
                    "source": "research_notes.txt",
                    "destination": "archives/2024_research_backup.txt",
                }
            }
        ],
        "Make a backup by moving a copy to the folder named 'archives' within research, labeling the new file as '2024_research_backup.txt'.",
    )
    assert target == "/workspace/document/archives"
    target = last_move_target_folder(
        state,
        [{"name": "cp", "args": {"source": "summary.txt", "destination": "archives"}}],
        "Copy it into 'archives'.",
    )
    assert target == "/workspace/document/archives"
    # 单纯复制不跟 cwd；该目标留给下一回合的 pending 上下文承接。
    assert (
        follow_move_target_folder(
            state,
            [{"name": "cp", "args": {"source": "summary.txt", "destination": "archives"}}],
            "Copy it into 'archives'.",
        )
        is None
    )


def test_system_prompt_uses_real_initial_cwd() -> None:
    """BFCL 初始根不一定是 /workspace；提示词必须按实际状态告诉模型。"""
    prompt = build_system_prompt("/alex")
    assert "The initial working directory is /alex." in prompt
    assert "The initial working directory is /workspace." not in prompt
    assert "The initial working directory is /workspace." in build_system_prompt("")
    assert "call diff instead of reading them one by one" in build_system_prompt("/alex")
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

def test_wc_returns_real_counts_and_du_returns_bytes() -> None:
    state = create_state(_config())
    apply_call(state, "cd", {"folder": "document"})
    content = state.files["/workspace/document/final_report.pdf"]

    chars = apply_call(state, "wc", {"file_name": "final_report.pdf", "mode": "c"})
    lines = apply_call(state, "wc", {"file_name": "final_report.pdf", "mode": "l"})
    words = apply_call(state, "wc", {"file_name": "final_report.pdf", "mode": "w"})

    assert chars["output"] == f"{len(content)} characters"
    assert lines["output"] == "2 lines"
    assert words["output"] == "3 words"

    du = apply_call(state, "du", {"human_readable": False})
    assert du["output"] == f"{len(content.encode('utf-8'))} bytes"
