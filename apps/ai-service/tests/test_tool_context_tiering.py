# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""上下文预算分档用例(2026-12-10)。

判据三件事:
  ① 脏工具(检索/浏览/命令族)进上下文的预算收紧到 1500 token,超出部分落工件;
  ② 读取族(用户的明确取证动作)保留 4000,不提前裁剪;
  ③ TOOL_CONTEXT_TIERING=0 能整档回滚到"全用全局 8000"的历史行为。
"""

from __future__ import annotations

import json


def _payload(chars: int) -> dict:
    return {"content": "x" * max(0, chars - 20)}


def _fits(text: str) -> int:
    """进上下文的 token 估算(与实现同口径,不复制判据)。"""
    from app.services.mcp_server import _estimate_tokens_len

    return _estimate_tokens_len(text)


def test_budget_classification() -> None:
    from app.services.agent_loop_v2 import _tool_context_budget_tokens

    default = 8000
    assert _tool_context_budget_tokens("search_web", default) == 1500
    assert _tool_context_budget_tokens("search_codebase", default) == 1500
    assert _tool_context_budget_tokens("browser_navigate", default) == 1500
    assert _tool_context_budget_tokens("list_files", default) == 1500
    assert _tool_context_budget_tokens("run_command", default) == 1500
    assert _tool_context_budget_tokens("terminal", default) == 1500
    assert _tool_context_budget_tokens("read_file", default) == 4000
    assert _tool_context_budget_tokens("read_tool_output", default) == 4000
    assert _tool_context_budget_tokens("get_tool_schema", default) == 4000
    assert _tool_context_budget_tokens("write_file", default) == 8000
    assert _tool_context_budget_tokens(None, default) == 8000
    assert _tool_context_budget_tokens("", default) == 8000


def test_env_override_and_rollback(monkeypatch) -> None:
    from app.services.agent_loop_v2 import _tool_context_budget_tokens

    monkeypatch.setenv("TOOL_CONTEXT_TIGHT_TOKENS", "300")
    assert _tool_context_budget_tokens("search_web", 8000) == 300

    monkeypatch.setenv("TOOL_CONTEXT_WIDE_TOKENS", "900")
    assert _tool_context_budget_tokens("read_file", 8000) == 900

    monkeypatch.setenv("TOOL_CONTEXT_TIERING", "0")
    assert _tool_context_budget_tokens("search_web", 8000) == 8000
    assert _tool_context_budget_tokens("read_file", 8000) == 8000


def test_dirty_tool_is_tightened_and_spilled(monkeypatch, tmp_path) -> None:
    from app.services import tool_output_artifacts as tao
    from app.services.agent_loop_v2 import bound_tool_result_for_context

    monkeypatch.setattr(tao, "artifact_dir", lambda: tmp_path)
    text = bound_tool_result_for_context(
        _payload(7000), tool_name="search_web", session_id="s-tier"
    )

    assert "output_artifact_id" in text
    # 收紧档:正文(含定界框与凭据说明)必须明显小于原文
    assert len(text) < 7000
    assert _fits(text) < 1500 + 400


def test_read_tool_keeps_more_context(monkeypatch, tmp_path) -> None:
    from app.services import tool_output_artifacts as tao
    from app.services.agent_loop_v2 import bound_tool_result_for_context

    monkeypatch.setattr(tao, "artifact_dir", lambda: tmp_path)
    text = bound_tool_result_for_context(
        _payload(7000), tool_name="read_file", session_id="s-tier"
    )

    # 读取族 4000 token(16000 字符)以内:原样进上下文,不落盘
    assert "output_artifact_id" not in text
    assert len(text) >= 7000


def test_read_tool_over_wide_budget_still_spills(monkeypatch, tmp_path) -> None:
    from app.services import tool_output_artifacts as tao
    from app.services.agent_loop_v2 import bound_tool_result_for_context

    monkeypatch.setattr(tao, "artifact_dir", lambda: tmp_path)
    text = bound_tool_result_for_context(
        _payload(20000), tool_name="read_file", session_id="s-tier"
    )

    assert "output_artifact_id" in text
    assert _fits(text) < 4000 + 400


def test_unknown_tool_keeps_global_budget(monkeypatch, tmp_path) -> None:
    from app.services import tool_output_artifacts as tao
    from app.services.agent_loop_v2 import bound_tool_result_for_context

    monkeypatch.setattr(tao, "artifact_dir", lambda: tmp_path)
    text = bound_tool_result_for_context(
        _payload(7000), tool_name="write_file", session_id="s-tier"
    )

    # 未分类工具沿用全局 8000 token(32000 字符):7000 字符原样进上下文,仅被宿主定界框包裹
    assert "output_artifact_id" not in text
    assert "x" * 200 in text


def test_artifact_is_readable_after_tiering(monkeypatch, tmp_path) -> None:
    """收紧后必须还能续读到原文 —— 预算收紧不是丢数据。"""
    from app.services import tool_output_artifacts as tao
    from app.services.agent_loop_v2 import bound_tool_result_for_context

    monkeypatch.setattr(tao, "artifact_dir", lambda: tmp_path)
    payload = _payload(7000)
    text = bound_tool_result_for_context(payload, tool_name="search_web", session_id="s")

    status = text[text.rindex("{"):]
    status = json.loads(status[: status.index("}") + 1])
    artifact_id = status["output_artifact_id"]

    page = tao.read_tool_output_page(artifact_id, offset=0, limit=tao.MAX_PAGE_CHARS)
    assert page["ok"] is True
    assert page["content"].startswith('{"content"')
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
