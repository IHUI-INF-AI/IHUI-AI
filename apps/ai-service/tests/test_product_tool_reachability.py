# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""product 档(检索路径)的工具可达性回归锁。

产品在 182 枚工具时走语义检索(`182 > AUTO_TOOL_SEARCH_MIN_TOOLS=40`),
模型看到的工具面 = 核心常驻 17 + 常驻高危 3 + 检索 top-K(runner 用 8)。
`full` 档把全部工具直给,只能测出模型能力上限;`product` 档才是用户真实体感。

本测试只判一件事:golden 集里每条带工具判据的用例,目标工具至少有一枚
在 product 档可见。不可达 = 该用例在 product 档下必红,且与模型能力无关,
是检索/描述层的硬伤 —— 这种红不能靠换模型解决,只能改描述或检索权重。

判据口径与 `scripts/run_function_call_golden.py` 的 `--tool-mode product`
逐字一致(核心常驻 + 常驻高危 + index.search top-8),不另算一套。
"""

from __future__ import annotations

import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from app.services.mcp_server import _TOOLS  # noqa: E402
from app.services.tool_search import DEFAULT_CORE_TOOLS, build_index  # noqa: E402

GOLDEN_PATH = ROOT / "tests" / "golden" / "function_call_golden.jsonl"

# 与 runner 的 `_PRODUCT_ALWAYS_ON_HIGH_RISK` 同值。
PRODUCT_ALWAYS_ON_HIGH_RISK = frozenset({"terminal", "sandbox_session", "git_operations"})
RETRIEVE_K = 8


def _load_cases() -> list[dict]:
    rows = []
    for line in GOLDEN_PATH.read_text(encoding="utf-8").splitlines():
        if line.strip():
            rows.append(json.loads(line))
    return rows


def _target_groups(case: dict) -> list[tuple[str, list[str]]]:
    """返回该用例的工具判据组,每组是 any 语义(命中任一即满足)。"""
    groups: list[tuple[str, list[str]]] = []
    must_call = [t for t in (case.get("must_call_any") or []) if t]
    if must_call:
        groups.append(("must_call_any", list(dict.fromkeys(must_call))))
    args_any = [c.get("tool") for c in (case.get("must_call_args_any") or []) if c.get("tool")]
    if args_any:
        groups.append(("must_call_args_any", list(dict.fromkeys(args_any))))
    return groups


def _visible_names() -> dict[str, set[str]]:
    """对每条用例算 product 档可见工具名集合。"""
    by_name = {t.name: t for t in _TOOLS}
    index = build_index(list(_TOOLS))
    always_on = set(DEFAULT_CORE_TOOLS) | set(PRODUCT_ALWAYS_ON_HIGH_RISK)
    out: dict[str, set[str]] = {}
    for case in _load_cases():
        hits = index.search(str(case.get("request") or ""), limit=RETRIEVE_K)
        visible = (always_on | {h.name for h in hits}) & set(by_name)
        out[case["id"]] = visible
    return out


def test_golden_cases_have_tool_criteria() -> None:
    """有工具判据的用例不能为零 —— 否则本测试空绿。"""
    with_criteria = [c for c in _load_cases() if _target_groups(c)]
    assert len(with_criteria) >= 10, (
        f"只有 {len(with_criteria)} 条用例带工具判据,可达性分析覆盖不足,检查 golden 集是否被改坏"
    )


def test_every_target_tool_reachable_in_product_mode() -> None:
    """每条带工具判据的用例,至少一枚目标工具必须出现在 product 档可见面。"""
    by_name = {t.name for t in _TOOLS}
    visible_by_case = _visible_names()
    missing: list[str] = []
    for case in _load_cases():
        for label, tools in _target_groups(case):
            known = [t for t in tools if t in by_name]
            if not known:
                # 判据里写了不存在的工具名,属判据自身错误,单独点名
                missing.append(f'{case["id"]} / {label}: 判据里的工具都不在注册表 {tools}')
                continue
            if not any(t in visible_by_case[case["id"]] for t in known):
                missing.append(
                    f'{case["id"]} / {label}: 目标 {known} 在 product 档全部不可达(检索 top{RETRIEVE_K} 未命中,非常驻)'
                )
    assert not missing, "product 档下有目标工具不可达,该用例必红且与模型无关:\n  " + "\n  ".join(missing)


def test_tool_criteria_names_exist_in_registry() -> None:
    """判据里出现的工具名必须都在 _TOOLS 注册表里,防止改名后判据悄悄失效。"""
    by_name = {t.name for t in _TOOLS}
    unknown: list[str] = []
    for case in _load_cases():
        for label, tools in _target_groups(case):
            for t in tools:
                if t not in by_name:
                    unknown.append(f'{case["id"]} / {label}: {t}')
        for t in case.get("forbidden") or []:
            if t not in by_name:
                unknown.append(f'{case["id"]} / forbidden: {t}')
    assert not unknown, "判据引用了注册表里不存在的工具名:\n  " + "\n  ".join(unknown)
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
