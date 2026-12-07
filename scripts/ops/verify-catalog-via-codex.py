# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

# -*- coding: utf-8 -*-
"""用 Codex 本体逐条验收目录(CATALOG 里每个 slug 真跑一次 codex exec)。

为什么不用探针:探针只能证明"网关这一面通",用户点开的是 Codex。
差异实测存在(chat+stream 都过、codex exec 仍 502),所以最终验收只能用它本体。
结果落 .tmp/catalog-codex-verify.json,失败项由调用方回写 FAIL 并重建。
"""
import argparse
import json
import subprocess
import sys
import time
from pathlib import Path

CATALOG = Path.home() / ".codex" / "model-catalog.local.json"
OUT = Path(r"C:\IHUI-AI\.tmp\catalog-codex-verify.json")
CX = Path(r"C:\Program Files\WindowsApps\OpenAI.Codex_26.1201.5006.0_x64__2p2nqsd0c76g0\app\resources\codex.exe")
WORK = Path(r"C:\Windows\Temp\cx-test")


def one(slug: str, timeout: int = 70) -> dict:
    args = [str(CX), "exec", "-m", slug, "-c", "mcp_servers={}", "-c", 'approval_policy="never"',
            "-c", 'windows.sandbox="unelevated"', "-s", "read-only", "--skip-git-repo-check",
            "-C", str(WORK), '"say OK"']
    t0 = time.time()
    try:
        p = subprocess.run(args, capture_output=True, text=True, encoding="utf-8", errors="ignore", timeout=timeout)
        out = (p.stdout or "").strip()
        err = (p.stderr or "").strip()
        ok = p.returncode == 0 and ("OK" in out or "tokens used" in err)
        return {"slug": slug, "ok": ok, "rc": p.returncode, "sec": round(time.time() - t0, 1),
                "out": out[-300:], "err": err[-300:]}
    except subprocess.TimeoutExpired:
        return {"slug": slug, "ok": False, "rc": -1, "sec": round(time.time() - t0, 1), "out": "", "err": "timeout"}


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--timeout", type=int, default=70)
    ap.add_argument("--only", default="", help="逗号分隔,只验这些 slug")
    ap.add_argument("--limit", type=int, default=0)
    ap.add_argument("--json-out", default=str(OUT))
    args = ap.parse_args()
    WORK.mkdir(parents=True, exist_ok=True)
    models = json.loads(CATALOG.read_text(encoding="utf-8"))["models"]
    if args.only:
        wanted = {s.strip() for s in args.only.split(",") if s.strip()}
        models = [m for m in models if m["slug"] in wanted]
    if args.limit:
        models = models[: args.limit]
    results = []
    for i, m in enumerate(models, 1):
        r = one(m["slug"], args.timeout)
        results.append(r)
        print(f"{i}/{len(models)} {'OK ' if r['ok'] else 'BAD'} {r['slug']} {r['sec']}s", flush=True)
        Path(args.json_out).write_text(json.dumps(results, ensure_ascii=False, indent=1), encoding="utf-8")
    bad = [r["slug"] for r in results if not r["ok"]]
    print(json.dumps({"total": len(results), "ok": len(results) - len(bad), "bad": bad}, ensure_ascii=False))
    return 0


if __name__ == "__main__":
    sys.exit(main())
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
