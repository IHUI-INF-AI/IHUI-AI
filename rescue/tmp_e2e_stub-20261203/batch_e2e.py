# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import ast
import json
import time
import urllib.error
import urllib.request
from pathlib import Path

BASE = "http://127.0.0.1:8010"
TOKEN = Path(r"C:\IHUI-AI\tmp_e2e_stub\token.txt").read_text(encoding="utf-8").strip()
CASES = [
    "held-edu-003", "held-edu-006", "held-edu-007", "held-edu-008", "held-edu-009",
    "held-fin-005", "held-fin-006", "held-fin-007", "held-fin-008", "held-fin-009",
    "held-media-004", "held-media-007", "held-media-008",
]
ROWS = {
    row["id"]: row
    for row in (
        json.loads(line)
        for line in Path(r"C:\IHUI-AI\.worktrees\toolsearch-closeout\benchmarks\tool-use\cases\heldout.jsonl")
        .read_text(encoding="utf-8")
        .splitlines()
        if line.strip()
    )
}
OUT = Path(r"C:\IHUI-AI\tmp_e2e_stub\batch_e2e_results.jsonl")
OUT.write_text("", encoding="utf-8")


def tool_step_ok(step: dict, expected: str) -> bool:
    name = step.get("tool_name")
    content = step.get("content")
    if name == expected and isinstance(content, dict) and content.get("ok") is True:
        return True
    if name == "invoke_tool" and isinstance(content, dict):
        return content.get("tool") == expected and content.get("ok") is True
    if name == "invoke_tool" and isinstance(content, str):
        try:
            parsed = ast.literal_eval(content)
        except Exception:
            return False
        return isinstance(parsed, dict) and parsed.get("tool") == expected and parsed.get("ok") is True
    return False


for case_id in CASES:
    row = ROWS[case_id]
    expected = row["expected_tools"][0]
    body = {
        "goal": row["user"],
        "session_id": "e2e-batch-" + case_id,
        "model": "agnes/agnes-3.0-flash",
        "max_iterations": 6,
        "tools": ["tool_search", "plan_tools", "invoke_tool", expected],
    }
    req = urllib.request.Request(
        BASE + "/api/agents/execute",
        data=json.dumps(body, ensure_ascii=False).encode("utf-8"),
        headers={"Authorization": f"Bearer {TOKEN}", "Content-Type": "application/json"},
        method="POST",
    )
    out = {"id": case_id, "expected_tool": expected, "goal": row["user"]}
    t0 = time.time()
    text = ""
    try:
        with urllib.request.urlopen(req, timeout=150) as resp:
            text = resp.read().decode("utf-8")
            out["http_status"] = resp.status
    except Exception as exc:  # noqa: BLE001
        out["error"] = f"{type(exc).__name__}: {exc}"
        if isinstance(exc, urllib.error.HTTPError):
            text = exc.read().decode("utf-8", errors="replace")
            out["http_status"] = exc.code
    out["elapsed_s"] = round(time.time() - t0, 2)
    try:
        data = json.loads(text)
    except Exception:
        data = {}
    out["status"] = data.get("status")
    out["iterations"] = data.get("iterations")
    steps = [s for s in (data.get("steps") or []) if s.get("type") == "tool"]
    out["tool_steps"] = [
        {
            "iteration": s.get("iteration"),
            "tool_name": s.get("tool_name"),
            "status": s.get("status"),
            "content_preview": str(s.get("content"))[:220],
        }
        for s in steps
    ]
    out["executed_success"] = any(tool_step_ok(s, expected) for s in steps)
    out["result_preview"] = str(data.get("result") or "")[:220]
    with OUT.open("a", encoding="utf-8") as fh:
        fh.write(json.dumps(out, ensure_ascii=False) + "\n")
    time.sleep(2)
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
