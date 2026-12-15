# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

"""总管提示词 · 工具面一致性（2026-12-15 立）。

背景：2026-12-15 修 `master_schedule` 没进 `MASTER_TOOL_NAMES` 时只补了白名单，
提示词「工具边界」节的目录仍缺这一行。模型是照目录找工具的，目录里没有就会
绕去找被明令禁止的 `schedule_task`，用户说「每天九点提醒我」只能撞墙。

本文件把两处钉在一起：提示词目录列出的工具集合，必须与白名单逐字相等。
以后再加工具，两边漏一边就红。
"""

from __future__ import annotations

import re
from pathlib import Path

from app.agents.master_profile import MASTER_TOOL_NAMES, load_master_prompt

#: 「## 工具边界」到下一个二级标题之间，是工具目录的唯一权威段落。
_BOUNDARY_START = "## 工具边界"
_BOUNDARY_END = "## 复盘与战报"
_DIRECTORY_LINE = re.compile(r"(?m)^- `([a-z_]+)`：")


def _tool_boundary_section() -> str:
    prompt = load_master_prompt()
    assert _BOUNDARY_START in prompt, "提示词里找不到「工具边界」节"
    tail = prompt.split(_BOUNDARY_START, 1)[1]
    assert _BOUNDARY_END in tail, "「工具边界」节后面找不到「复盘与战报」节，分节结构变了"
    return tail.split(_BOUNDARY_END, 1)[0]


def test_tool_boundary_lists_exactly_the_whitelist() -> None:
    listed = _DIRECTORY_LINE.findall(_tool_boundary_section())
    missing = set(MASTER_TOOL_NAMES) - set(listed)
    extra = set(listed) - set(MASTER_TOOL_NAMES)
    assert not missing, f"工具边界目录缺了白名单里的工具: {sorted(missing)}"
    assert not extra, f"工具边界目录列了白名单外的工具: {sorted(extra)}"
    assert len(listed) == len(set(listed)), f"工具边界目录有重复行: {listed}"


def test_every_whitelisted_tool_is_taught_somewhere() -> None:
    """目录只是索引；每个工具还得在正文里真有一段教怎么用，否则模型只会列不会调。"""
    prompt = load_master_prompt()
    body = prompt.split(_BOUNDARY_START, 1)[1].split(_BOUNDARY_END, 1)[0] + prompt
    for name in MASTER_TOOL_NAMES:
        # 目录行本身算一次，另外至少还要有一次独立提及（用法说明或动作清单）。
        assert body.count(f"`{name}`") >= 2, f"`{name}` 只在目录出现、正文没有用法说明"


def test_whitelist_tools_are_registered_in_mcp() -> None:
    """白名单里的每个名字都得真在 mcp_server 注册过。

    今天是反着出的问题（注册了、白名单漏了）；反方向同样致命：白名单写了、
    工具没注册，模型照着白名单调只会拿到「工具不存在」。
    """
    from app.services.mcp_server import _TOOL_HANDLERS, _TOOLS

    registered = {tool.name for tool in _TOOLS}
    for name in MASTER_TOOL_NAMES:
        assert name in registered, f"白名单里的 `{name}` 没在 mcp_server 注册"
        assert name in _TOOL_HANDLERS, f"`{name}` 有工具定义但缺处理函数"


def test_schedule_actions_are_taught() -> None:
    """定时工具的动作面要写进「定时与提醒」节。

    `ACTION_VALUES` 有 list/create/update/cancel/run 五个动作，提示词过去只教了
    list 与 cancel：用户说「把九点改成十点」「先跑一次看看」时，模型不知道有
    update / run，只能删了重建或干瞪眼。create 由「三种形态」那段覆盖，不单独锁词。
    """
    prompt = load_master_prompt()
    section = prompt.split("## 定时与提醒", 1)[1].split("## 自动开发", 1)[0]
    for word in ("list", "update", "run", "cancel"):
        assert re.search(rf"\b{word}\b", section), f"定时动作 `{word}` 没写进「定时与提醒」节"


def test_prompt_file_is_readable_as_utf8_and_not_empty() -> None:
    path = Path(__file__).resolve().parents[1] / "app" / "agents" / "master.md"
    text = path.read_text(encoding="utf-8")
    assert len(text.strip()) > 2000, "提示词短到不合理，可能被误删"