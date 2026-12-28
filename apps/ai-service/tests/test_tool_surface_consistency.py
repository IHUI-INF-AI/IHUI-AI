# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""工具能力面三处登记的跨面一致性（2026-12-06）。

一个工具的能力面实际登记在三处：审批门名单（`agent_loop_v2._DEFAULT_HIGH_RISK_TOOLS`）、
危险等级表（`routers/llm._TOOL_DANGER_LEVELS`）、本地引擎白名单
（`packages/shared/src/sse/local-engine-frames.ts`）。2026-12-06 拆 terminal 时人工漏改过
后两处（白名单漏 6 枚、危险等级漏 6 枚），说明"靠人记得三处同批"不可靠。

三条断言：
1. 本地引擎白名单里的名字必须在注册表存在（幽灵名会让链路永远匹配不到）；
2. 终端族（`terminal` + `terminal_*`）必须同时判高危且危险等级 high；
3. 危险等级 high 的**已注册**工具必须同时进审批门 —— 防"本地判高危、前端不弹窗"的旁路。
"""

from __future__ import annotations

import re
from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parents[3]
TS_SRC = REPO_ROOT / "packages" / "shared" / "src" / "sse" / "local-engine-frames.ts"

TERMINAL_NAMES = (
    "terminal",
    "terminal_open",
    "terminal_send",
    "terminal_read",
    "terminal_signal",
    "terminal_close",
    "terminal_list",
)


def _local_engine_whitelist() -> set[str]:
    text = TS_SRC.read_text(encoding="utf-8")
    match = re.search(
        r"LOCAL_ENGINE_TOOL_WHITELIST\s*=\s*\[(.*?)\]\s*as const", text, re.S
    )
    assert match, "local-engine-frames.ts 里找不到 LOCAL_ENGINE_TOOL_WHITELIST"
    return set(re.findall(r"'([a-z_]+)'", match.group(1)))


def test_whitelist_has_no_ghost_names() -> None:
    from app.services.mcp_server import _TOOLS

    registered = {t.name for t in _TOOLS}
    ghosts = sorted(_local_engine_whitelist() - registered)
    assert ghosts == [], f"本地引擎白名单里有注册表不存在的工具: {ghosts}"


def test_terminal_family_consistency() -> None:
    from app.routers.llm import _TOOL_DANGER_LEVELS
    from app.services.agent_loop_v2 import _matches_high_risk_name

    whitelist = _local_engine_whitelist()
    for name in TERMINAL_NAMES:
        assert name in whitelist, f"{name} 不在本地引擎白名单"
        assert _matches_high_risk_name(name), f"{name} 未判高危"
        assert _TOOL_DANGER_LEVELS.get(name) == "high", f"{name} 危险等级不是 high"


def test_high_danger_implies_high_risk() -> None:
    """危险等级判 high 的已注册工具必须同时进审批门。"""
    from app.routers.llm import _TOOL_DANGER_LEVELS
    from app.services.agent_loop_v2 import _matches_high_risk_name
    from app.services.mcp_server import _TOOLS

    registered = {t.name for t in _TOOLS}
    mismatched = sorted(
        name
        for name, level in _TOOL_DANGER_LEVELS.items()
        if level == "high" and name in registered and not _matches_high_risk_name(name)
    )
    assert mismatched == [], f"危险等级 high 但未进审批门: {mismatched}"
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
