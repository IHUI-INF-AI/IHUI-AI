# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""能力开关接线探针（2026-12-05 第十八批立）。

背景：`.ihui-agent/tmp/probe-wiring46.py` 是临时探针，两个口径问题导致连续两批误判：

1. 它只看 `pending`（无处置的默认关），**不看 `held`** —— 而 `hold-unwired` 这一档
   恰恰是靠"零调用点"这个判断进去的，探针不看它，等于这一档永远无法被复核。
2. 它只认 `_xxx_enabled_from_env()` 这种函数形态。实际代码里至少还有两种：

   - **内联** `os.environ.get("<ENV>", ...)` 直接写在 `if` / `return` 里
     （例：`AGENT_EXEC_POLICY_AMENDMENTS_ENABLED` 在 mcp_server.approve_exec_prefix）；
   - **pydantic settings 字段** `settings.<field>`（例：
     `workbuddy_tasks_behavior_driver_enabled` 在 workbuddy_tasks.run_growth）。

   这两种都被读成"零调用点"，代价是「明明有接线却被判成 hold-unwired 永不放量」。

用法：

    cd apps/ai-service
    .venv\\Scripts\\python.exe -m bench.probe_capability_wiring            # 全部默认关项
    .venv\\Scripts\\python.exe -m bench.probe_capability_wiring --json
    .venv\\Scripts\\python.exe -m bench.probe_capability_wiring --only hold-unwired

判读四档：

- ``WIRED-FN``   有开关函数且函数被调用（真接线，函数形态）
- ``INLINE``     内联 env 读取直接参与 if/return（真接线，内联形态）
- ``SETTINGS``   pydantic settings 字段被读取（真接线，settings 形态）
- ``GHOST-FN``   有开关函数但零调用点（**这才是真 unwired**）
- ``MISSING``    env 名只在台账里出现，代码里连读都没有

**不判红的理由**：本工具是**取证器**不是门。它回答"这一档判得对不对"，
红的判定仍在 `check-capability-matrix`（台账登记完整性）与人工复核。
"""

from __future__ import annotations

import argparse
import json
import os
import re
import sys
from dataclasses import asdict, dataclass
from typing import Any

from app.core.capability_matrix import get_capability_matrix

APP_ROOT = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "app")

DEF_RE = re.compile(r"^\s*(?:async\s+)?def\s+(\w+)\s*\(")
ENV_CALL_RE = re.compile(r"(?:os\.environ(?:\.get)?|os\.getenv|getenv)\s*\(")
SETTINGS_RE = re.compile(r"settings\s*\.\s*(\w+)")
BRANCH_WORDS = ("if ", "return ", "raise ", "elif ", "while ")


@dataclass
class ProbeRow:
    key: str
    env: str
    disposition: str
    verdict: str
    funcs: list[str]
    sites: int
    files: list[str]
    note: str = ""


def load_py_files(root: str) -> dict[str, list[str]]:
    out: dict[str, list[str]] = {}
    for dirpath, dirnames, filenames in os.walk(root):
        dirnames[:] = [d for d in dirnames if d not in ("__pycache__", ".git", "node_modules")]
        for fn in filenames:
            if not fn.endswith(".py"):
                continue
            p = os.path.join(dirpath, fn)
            try:
                with open(p, encoding="utf-8", errors="replace") as fh:
                    out[p] = fh.read().splitlines()
            except OSError:
                continue
    return out


def owning_func(lines: list[str], idx: int) -> str | None:
    for j in range(idx, -1, -1):
        m = DEF_RE.match(lines[j])
        if m:
            return m.group(1)
    return None


def call_sites(files: dict[str, list[str]], func_name: str) -> int:
    pat = re.compile(r"\b" + re.escape(func_name) + r"\s*\(")
    n = 0
    for p, lines in files.items():
        if os.path.basename(p) in ("capability_matrix.py",):
            continue
        for ln in lines:
            # 调用名是字面量:先做子串快筛,避免对全量源码逐行跑正则。
            if func_name not in ln:
                continue
            if DEF_RE.match(ln):
                continue
            if pat.search(ln):
                n += 1
    return n


def settings_field_of(env: str) -> str:
    """env 名 → pydantic 字段名（全小写；不猜别名，别名靠 settings 定义本身）。"""
    return env.strip().lower()


def probe_one(
    files: dict[str, list[str]], key: str, env: str, disp: str, default: str = ""
) -> ProbeRow:
    funcs: list[str] = []
    inline = 0
    files_hit: set[str] = set()
    field = settings_field_of(env)
    # 取值型旋钮(默认值是纯数字,如 tool_budget_*_limit 的 0=不限制):它本来就不该
    # 有 "*_enabled_from_env()" 那种布尔闸,拿「函数有没有被调用」判它必然误报
    # GHOST-FN。2026-12-05 第三十二批补这一档:扫全量 108 条时它把
    # tool_budget_mcp_tool_limit 误判成幽灵,而那条其实是数值上限。
    is_knob = bool(re.fullmatch(r"-?\d+", str(default or "").strip()))
    # 逐行跑 re.search 在 108 条能力 × 全量源码上会退化到分钟级;模式本身要求
    # 字面量 "settings",先做一次子串快筛,再把正则编译提到循环外。行为不变。
    settings_re = re.compile(r"\bsettings\s*\.\s*" + re.escape(field) + r"\b")

    for p, lines in files.items():
        base = os.path.basename(p)
        if base == "capability_matrix.py":
            continue
        for i, ln in enumerate(lines):
            hit_env = env in ln
            hit_settings = "settings" in ln and bool(settings_re.search(ln))
            if not (hit_env or hit_settings):
                continue
            files_hit.add(os.path.relpath(p, APP_ROOT))
            fn = owning_func(lines, i)
            if hit_env:
                stripped = ln.strip()
                if ENV_CALL_RE.search(stripped) and any(w in stripped for w in BRANCH_WORDS):
                    inline += 1
                if fn:
                    funcs.append(fn)

    funcs_u = sorted(set(funcs))
    sites = sum(call_sites(files, f) for f in funcs_u)

    if is_knob and files_hit:
        verdict = "KNOB"
    elif inline:
        verdict = "INLINE"
    elif funcs_u and sites:
        verdict = "WIRED-FN"
    elif funcs_u:
        # 有函数但零调用 —— 但是不是 settings 形态也要看
        verdict = "GHOST-FN"
    elif files_hit:
        # 没有函数形态，但代码里读了 env 或 settings 字段
        verdict = "SETTINGS"
    else:
        verdict = "MISSING"

    return ProbeRow(
        key=key,
        env=env,
        disposition=disp,
        verdict=verdict,
        funcs=funcs_u,
        sites=sites,
        files=sorted(files_hit),
    )


def _field(item: Any, name: str, default: Any = "") -> Any:
    """build_plan 的元素可能是 dict 也可能是 dataclass/对象，两种都认。"""
    if isinstance(item, dict):
        return item.get(name, default)
    return getattr(item, name, default)


def collect(
    only: str | None = None,
    scope: str = "default-off",
    files: dict[str, list[str]] | None = None,
) -> list[ProbeRow]:
    """扫台账的接线形态。

    ``scope="default-off"``（默认，向后兼容）只扫待放量/灰度中/已定档 —— 也就是
    「默认关」的三类。``scope="all"`` 再补上默认已开的条目，标记为 ``enabled``。

    为什么要补这一档（2026-12-05 第三十二批）：默认关的三类是「还没开的能力」，
    它们没接线是欠账或终态，台账里本来就有账；而默认**已开**的条目此前从没被
    机器验过 —— 开关写着 true、代码里却没人读，这就是假放量（第二十五批抓到的
    ``MCP_OFFICE_TOOLS_ENABLED`` 就是这一型：台账说已放量，代码默认还是 false）。
    射程外的 80 条正是这类问题唯一能藏的地方。

    ``files`` 可由调用方传入已扫好的源码表（``capability_health`` 一次体检要同时
    喂接线探针与运行时探针，传同一份可省一次 1145 文件的遍历）。
    """
    from bench.capability_rollout import build_plan

    rows = get_capability_matrix()
    plan = build_plan(rows)
    # build_plan 第十二批起返三元组；保持向后兼容
    if isinstance(plan, tuple) and len(plan) == 3:
        pending, in_rollout, held = plan
    else:  # pragma: no cover - 旧签名兜底
        pending, in_rollout = plan
        held = []

    files = files if files is not None else load_py_files(APP_ROOT)
    out: list[ProbeRow] = []
    probed: set[str] = set()

    def _add(item: Any, disp: str) -> None:
        key = str(_field(item, "key") or "")
        out.append(
            probe_one(
                files,
                key,
                str(_field(item, "env") or ""),
                disp,
                str(_field(item, "default") or ""),
            )
        )
        probed.add(key)

    for it in pending:
        _add(it, "pending")
    for it in in_rollout:
        _add(it, "rollout")
    for it in held:
        _add(it, str(_field(it, "disposition", "") or ""))

    if scope == "all":
        for r in rows:
            if str(_field(r, "key") or "") not in probed:
                _add(r, "enabled")

    if only:
        out = [r for r in out if r.disposition == only]
    return out


def render_text(rows: list[ProbeRow]) -> str:
    lines = []
    for r in rows:
        lines.append(
            "%-38s %-10s %-11s sites=%-3d fns=%s files=%s"
            % (
                r.key[:38],
                r.disposition[:10],
                r.verdict,
                r.sites,
                ",".join(r.funcs)[:28] or "-",
                ",".join(r.files)[:64],
            )
        )
    # 汇总
    from collections import Counter

    c = Counter((r.disposition, r.verdict) for r in rows)
    lines.append("")
    lines.append("=== 交叉表（档位 × 判定）===")
    for (disp, verdict), n in sorted(c.items()):
        lines.append("  %-12s %-11s %d" % (disp, verdict, n))
    return "\n".join(lines)


def main(argv: list[str] | None = None) -> int:
    ap = argparse.ArgumentParser(description="能力开关接线探针")
    ap.add_argument("--json", action="store_true", help="输出 JSON")
    ap.add_argument("--only", default=None, help="只看某一档（如 hold-unwired）")
    args = ap.parse_args(argv)

    rows = collect(only=args.only)
    if args.json:
        print(json.dumps([asdict(r) for r in rows], ensure_ascii=False, indent=1))
    else:
        print(render_text(rows))
    return 0


if __name__ == "__main__":
    sys.exit(main())
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
