# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""总管提示词热更新（2026-12-14）。

提示词是李总会直接调的东西：改完不该要求重启 ai-service，更不该因为重启
打断正在跑的活。这里钉住三件事——改了文件下一轮就生效、没改不重复读盘、
文件一时读不到时沿用上一版而不是把对话打成不可用。
"""

from __future__ import annotations

import os
import time
from pathlib import Path

import pytest

from app.agents import master_profile


@pytest.fixture()
def prompt_file(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> Path:
    path = tmp_path / "master.md"
    path.write_text("第一版提示词", encoding="utf-8")
    monkeypatch.setattr(master_profile, "MASTER_PROMPT_PATH", path)
    monkeypatch.setattr(master_profile, "_prompt_cache", None)
    return path


def _bump(path: Path, text: str) -> None:
    path.write_text(text, encoding="utf-8")
    future = time.time() + 5
    os.utime(path, (future, future))


def test_prompt_reloads_after_file_change(prompt_file: Path) -> None:
    assert master_profile.load_master_prompt() == "第一版提示词"
    _bump(prompt_file, "第二版提示词")
    assert master_profile.load_master_prompt() == "第二版提示词"


def test_build_uses_latest_prompt(prompt_file: Path) -> None:
    master_profile.load_master_prompt()
    _bump(prompt_file, "标记-甲乙丙")
    assert "标记-甲乙丙" in master_profile.build_master_system_prompt()


def test_falls_back_to_last_good_when_file_missing(prompt_file: Path) -> None:
    master_profile.load_master_prompt()
    prompt_file.unlink()
    assert master_profile.load_master_prompt() == "第一版提示词"


def test_real_prompt_documents_failure_review_path() -> None:
    """「让总管查这次失败的原因」这句承诺必须在提示词里有对应的做法。"""
    text = master_profile.load_master_prompt()
    assert "让总管查这次失败的原因" in text
    assert "run_logs" in text


def test_real_prompt_documents_health_review_path() -> None:
    """界面上的「一键巡检 / 全员体检」必须在提示词里有讲法，且不许把 0 说成正常。"""
    text = master_profile.load_master_prompt()
    assert "health" in text
    assert "需处置" in text
    # 「未参战」不能并进「正常」——这条口径必须写死在提示词里，而不是靠模型自觉。
    assert "不代表它坏了" in text
    # 停用会改派单面，必须先说后果再等用户点头。
    assert "agent_registry.disable" in text
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
