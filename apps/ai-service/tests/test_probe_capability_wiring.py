# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""bench/probe_capability_wiring 的判定测试。

2026-12-05 第三十二批补：探针此前没有任何测试文件，而它判的「有没有接线」
被体检当成最要紧的判据。这里钉住四种形态与一个边界 —— 取值型旋钮不能被
误判成幽灵。
"""

from __future__ import annotations

import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from bench.probe_capability_wiring import probe_one  # noqa: E402

# 一个最小夹具:常量 + 读取它的函数,函数本身零调用(与 mcp_server.py 那类同形)。
# 读取行刻意写成纯赋值 —— 探针把「env 调用出现在 if/return/raise 等分支行」算 inline,
# 夹具要测的是「有函数但零调用」那条路,不能被 inline 那一档抢先命中。
FAKE_FILES = {
    "app/services/x.py": [
        'X_LIMIT_ENV = "X_LIMIT"',
        "",
        "",
        "def _limit_from_env():",
        '    """读上限。"""',
        '    raw = os.environ.get("X_LIMIT", "0")',
        "    return int(raw)",
    ],
}


def test_knob_when_default_is_numeric():
    """默认值是纯数字 ⇒ 取值型旋钮,不按「开关函数有没有被调用」判。"""
    row = probe_one(FAKE_FILES, "x_limit", "X_LIMIT", "enabled", "0")
    assert row.verdict == "KNOB", row
    assert row.files, "必须先在代码里找到读取点,才谈得上旋钮"


def test_ghost_fn_when_default_boolean_and_func_uncalled():
    """默认值是 false 且有函数零调用 ⇒ GHOST-FN(真有开关没人调)。"""
    row = probe_one(FAKE_FILES, "x_limit", "X_LIMIT", "enabled", "false")
    assert row.verdict == "GHOST-FN", row
    assert row.funcs == ["_limit_from_env"]
    assert row.sites == 0


def test_numeric_default_without_read_site_is_missing():
    """没有读取点时即使默认值是数字也不能算旋钮 —— KNOB 的前提是代码里真读了。"""
    row = probe_one({}, "x_limit", "X_LIMIT", "enabled", "0")
    assert row.verdict == "MISSING", row


def test_non_numeric_default_keeps_old_verdict():
    """带单位的默认值(如 100(MODE 未设置时不生效))不是纯数字,走原判据。"""
    row = probe_one(FAKE_FILES, "x_limit", "X_LIMIT", "enabled", "100(MODE 未设置时不生效)")
    assert row.verdict == "GHOST-FN", row
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
