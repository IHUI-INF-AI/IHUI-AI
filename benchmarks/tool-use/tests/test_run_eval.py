# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""FC-A01 三层评测入口的回归测试。

本机 pytest 子进程用管道会撞 WinError 6（句柄无效），所以输出一律落临时文件，
不经过管道——这不是评测逻辑的一部分，只是 Windows 上的稳定写法。
"""

from __future__ import annotations

import json
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
REPO_ROOT = ROOT.parent.parent


def _run(tmp_path: Path, *args: str) -> tuple[int, str]:
    log = tmp_path / "run.log"
    with log.open("w", encoding="utf-8") as handle:
        completed = subprocess.run(
            [sys.executable, str(ROOT / "run_eval.py"), *args],
            cwd=REPO_ROOT,
            stdin=subprocess.DEVNULL,
            stdout=handle,
            stderr=subprocess.STDOUT,
            timeout=900,
            check=False,
        )
    return completed.returncode, log.read_text(encoding="utf-8")


def test_retrieval_layer_reports_real_metrics(tmp_path: Path) -> None:
    json_out = tmp_path / "eval.json"
    md_out = tmp_path / "eval.md"
    code, output = _run(
        tmp_path,
        "--layer",
        "retrieval",
        "--json-out",
        str(json_out),
        "--md-out",
        str(md_out),
    )
    assert code == 0, output
    report = json.loads(json_out.read_text(encoding="utf-8"))
    layer = report["layers"][0]
    assert layer["layer"] == "retrieval"
    assert layer["status"] == "ok"
    assert layer["metrics"]["cases"] > 0
    assert 0.0 <= layer["metrics"]["recall@1"] <= 1.0
    assert 0.0 <= layer["metrics"]["recall@5"] <= 1.0
    assert md_out.read_text(encoding="utf-8").startswith("# 工具调用三层评测")


def test_selection_layer_is_unjudged_without_network(tmp_path: Path) -> None:
    json_out = tmp_path / "eval.json"
    code, output = _run(
        tmp_path,
        "--layer",
        "selection",
        "--json-out",
        str(json_out),
        "--md-out",
        str(tmp_path / "eval.md"),
    )
    assert code == 0, output
    layer = json.loads(json_out.read_text(encoding="utf-8"))["layers"][0]
    assert layer["status"] == "unjudged"
    assert "--allow-network" in layer["reason"]


def test_strict_turns_unjudged_into_exit_2(tmp_path: Path) -> None:
    code, output = _run(
        tmp_path,
        "--layer",
        "selection",
        "--strict",
        "--json-out",
        str(tmp_path / "eval.json"),
        "--md-out",
        str(tmp_path / "eval.md"),
    )
    assert code == 2, output
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
