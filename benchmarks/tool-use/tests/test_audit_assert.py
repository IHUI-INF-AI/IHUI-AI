# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""工具面棘轮的判据测试：证明「变差会红」，不是只会绿。

只测纯函数 run_assert，不加载 mcp_server（避免把工具面本身的变化耦合进判据测试）。
"""

from __future__ import annotations

import json
from pathlib import Path

from audit_tool_surface import run_assert


def _report(**overrides):
    base = {
        "tool_count": 159,
        "schema_tokens": 51586,
        "strict_compatible": 12,
        "param_description_coverage": 0.9048,
        "duplicate_pairs": [{"kind": "name_order", "tools": ["a", "b"], "similarity": 1.0}],
        "tools_with_output_schema": 0,
        "tools_with_examples": 0,
    }
    base.update(overrides)
    return base


def _baseline(tmp_path: Path, **overrides) -> Path:
    base = {
        "pinnedAt": "2026-12-01",
        "commit": "581709640",
        "tool_count": 159,
        "schema_tokens": 51586,
        "strict_compatible": 12,
        "param_description_coverage": 0.9,
        "duplicate_pair_count": 1,
        "tools_with_output_schema": 0,
        "tools_with_examples": 0,
    }
    base.update(overrides)
    path = tmp_path / "baseline.json"
    path.write_text(json.dumps(base), encoding="utf-8")
    return path


def test_equal_readings_pass(tmp_path):
    assert run_assert(_report(), json.loads(_baseline(tmp_path).read_text(encoding="utf-8")), _baseline(tmp_path)) == 0


def test_strict_drop_fails(tmp_path):
    path = _baseline(tmp_path)
    assert run_assert(_report(strict_compatible=11), json.loads(path.read_text(encoding="utf-8")), path) == 1


def test_schema_token_bloat_beyond_two_percent_fails(tmp_path):
    path = _baseline(tmp_path)
    bloat = int(51586 * 1.03)
    assert run_assert(_report(schema_tokens=bloat), json.loads(path.read_text(encoding="utf-8")), path) == 1


def test_schema_token_within_noise_passes(tmp_path):
    path = _baseline(tmp_path)
    noise = int(51586 * 1.01)
    assert run_assert(_report(schema_tokens=noise), json.loads(path.read_text(encoding="utf-8")), path) == 0


def test_duplicate_pairs_regression_fails(tmp_path):
    path = _baseline(tmp_path)
    pairs = [
        {"kind": "name_order", "tools": ["a", "b"], "similarity": 1.0},
        {"kind": "description", "tools": ["c", "d"], "similarity": 0.95},
    ]
    assert run_assert(_report(duplicate_pairs=pairs), json.loads(path.read_text(encoding="utf-8")), path) == 1


def test_unregistered_baseline_key_fails(tmp_path):
    path = _baseline(tmp_path)
    data = json.loads(path.read_text(encoding="utf-8"))
    data.pop("tools_with_examples")
    path.write_text(json.dumps(data), encoding="utf-8")
    assert run_assert(_report(tools_with_examples=3), json.loads(path.read_text(encoding="utf-8")), path) == 1
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
