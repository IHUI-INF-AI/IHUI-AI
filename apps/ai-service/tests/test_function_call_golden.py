# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠


"""项目自己的 function call 回归集(2026-12-15 立,第三档7)。

数据:tests/data/function_call_golden.jsonl —— 12 条项目真实场景
(纯读/读后改/检索/新建/命令/列举/外部信息/内部知识/图片/删除/纯解释/批量替换),
每条声明 must_include(必须全部出现)、must_include_any(至少一个)、forbidden(不得出现)。

本测试只做**数据完整性**校验(单测可跑,零模型调用):
1. id 唯一、request 非空;
2. 三个工具字段的工具名必须都在 mcp_server._TOOLS 注册表里;
3. must_include 与 forbidden 不得重叠;must_include_any 与 forbidden 也不得重叠;
4. 每条至少有一个正向约束(must_include 或 must_include_any 非空)。

带真实模型的跑批是另一条腿(manual/nightly),不进 CI:模型行为有随机性,
单测只钉「尺子本身没坏」,不钉模型当场必须选对。
"""

from __future__ import annotations

import json
from pathlib import Path

from app.services.mcp_server import _TOOLS

GOLDEN_PATH = Path(__file__).parent / "golden" / "function_call_golden.jsonl"
_TOOL_NAMES = {t.name for t in _TOOLS}


def _load() -> list[dict]:
    rows = []
    for line in GOLDEN_PATH.read_text(encoding="utf-8").splitlines():
        line = line.strip()
        if line:
            rows.append(json.loads(line))
    return rows


def test_golden_rows_unique_and_nonempty():
    rows = _load()
    assert len(rows) >= 10, f"回归集至少 10 条,现 {len(rows)} 条"
    ids = [r["id"] for r in rows]
    assert len(ids) == len(set(ids)), "id 重复"
    assert all(r.get("request", "").strip() for r in rows), "存在空 request"


def test_golden_tool_names_exist_in_registry():
    # run_tool_plan 等元工具由主循环动态注入,不在 _TOOLS 注册表里;
    # 合法名字的唯一真相源 = 注册表 ∪ agents.py 的 _META_TOOL_NAMES。
    from app.routers.agents import _META_TOOL_NAMES

    known = _TOOL_NAMES | set(_META_TOOL_NAMES)
    rows = _load()
    unknown = []
    for r in rows:
        for key in ("must_include", "must_include_any", "forbidden"):
            for name in r.get(key) or []:
                if name not in known:
                    unknown.append(f"{r['id']}.{key}:{name}")
    assert unknown == [], f"引用了不存在的工具: {unknown}"


def test_golden_constraints_do_not_conflict():
    rows = _load()
    bad = []
    for r in rows:
        must = set(r.get("must_include") or [])
        anyof = set(r.get("must_include_any") or [])
        forb = set(r.get("forbidden") or [])
        if must & forb:
            bad.append(f"{r['id']} must∩forbidden={sorted(must & forb)}")
        if anyof & forb:
            bad.append(f"{r['id']} any∩forbidden={sorted(anyof & forb)}")
        if not must and not anyof and not r.get("allow_no_call"):
            bad.append(f"{r['id']} 无正向约束")
    assert bad == [], f"约束冲突/缺失: {bad}"
