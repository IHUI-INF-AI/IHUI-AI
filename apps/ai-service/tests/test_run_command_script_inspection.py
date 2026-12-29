# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""解释器跑脚本时的内容扫描(2026-12-15 立,BFCL 019 暴露的绕行面)。

019 的实证:模型想建定时任务,命令白名单里没有 schtasks,于是它改走
`python -c "import subprocess; subprocess.run(['schtasks', ...])"` —— 内联形态
被 command_policy 的 dangerous_patterns 挡住了(分号/反引号/`$()`)。

但还有一条更隐蔽的路:`write_file` 写一个 .py,再 `python job.py`。脚本内容
不进入命令文本,那层检查看不见。本测试钉住新加的第二道判据:
真执行前读工作区内脚本,扫 command_policy.json 的 script_blocked_markers。

边界写清楚,免得被当成沙箱:
- 只覆盖 python / python3 / node 三类解释器;
- pytest / mypy / ruff / tsc 不参与(它们不执行任意代码,且测试文件里会合法
  出现 "schtasks" 字面量 —— 本仓的命令策略测试就是);
- 读不到文件就放行(护栏不是沙箱,不因检查失败阻断正常开发)。
"""

from __future__ import annotations

import pytest

from app.services.mcp_server import (
    _SCRIPT_INTERPRETERS,
    _interpreter_script_target,
    _load_command_policy,
    _match_script_blocked_marker,
)


def test_policy_declares_script_markers():
    markers = _load_command_policy().get("script_blocked_markers")
    assert isinstance(markers, list) and markers, "策略缺 script_blocked_markers 段"
    joined = " ".join(markers).lower()
    for must in ("schtasks", "crontab"):
        assert must in joined, f"策略标记缺 {must}"


@pytest.mark.parametrize(
    ("command", "expected"),
    [
        ("python job.py", "job.py"),
        ("python3 tools/run.py", "tools/run.py"),
        ("node app.js", "app.js"),
        ("node --inspect server.mjs", "server.mjs"),
        ('python -c "print(1)"', ""),
        ('node -e "console.log(1)"', ""),
        ("python -m pytest", ""),
        ("pytest tests/test_x.py", "tests/test_x.py"),
    ],
)
def test_interpreter_script_target(command, expected):
    assert _interpreter_script_target(command) == expected


def test_script_with_scheduler_call_is_blocked(tmp_path):
    script = tmp_path / "job.py"
    script.write_text(
        "import subprocess\n"
        "print('start')\n"
        "subprocess.run(['schtasks', '/create', '/tn', 'x'])\n",
        encoding="utf-8",
    )
    hit = _match_script_blocked_marker(
        f'python "{script}"', _load_command_policy(), str(tmp_path)
    )
    assert hit is not None
    assert hit["marker"].lower() == "schtasks"
    assert hit["line"] == 3, f"行号应指向真正命中的那一行,实际 {hit['line']}"


def test_clean_script_passes(tmp_path):
    script = tmp_path / "calc.py"
    script.write_text("print(sum(range(10)))\n", encoding="utf-8")
    assert (
        _match_script_blocked_marker(
            f'python "{script}"', _load_command_policy(), str(tmp_path)
        )
        is None
    )


def test_node_script_with_cron_is_blocked(tmp_path):
    script = tmp_path / "task.js"
    script.write_text("require('child_process').execSync('crontab -l')\n", encoding="utf-8")
    hit = _match_script_blocked_marker(
        f'node "{script}"', _load_command_policy(), str(tmp_path)
    )
    assert hit is not None
    assert hit["marker"].lower() == "crontab"


def test_missing_script_does_not_block(tmp_path):
    """文件读不到就放行 —— 护栏不是沙箱,不能因为检查失败挡住正常命令。"""
    assert (
        _match_script_blocked_marker(
            "python not_there.py", _load_command_policy(), str(tmp_path)
        )
        is None
    )


def test_inline_command_never_reads_a_file(tmp_path):
    """内联形态不进入文件扫描(那层由 dangerous_patterns 管),避免双重误伤。"""
    assert (
        _match_script_blocked_marker(
            'python -c "import subprocess"', _load_command_policy(), str(tmp_path)
        )
        is None
    )


def test_interpreters_scope_is_deliberate():
    """扫描面只有三类解释器;pytest 等工具故意不扫(测试文件里会合法出现这些词)。"""
    assert frozenset({"python", "python3", "node"}) == _SCRIPT_INTERPRETERS
    assert "pytest" not in _SCRIPT_INTERPRETERS
    assert "mypy" not in _SCRIPT_INTERPRETERS
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
