#!/usr/bin/env python3
"""等待 p3-03-final/verify.json 落盘后自动调用 finalize_p3_03.py 收官。"""

from __future__ import annotations

import json
import os
import subprocess
import sys
import time
import traceback
from datetime import datetime
from pathlib import Path

W = Path(__file__).resolve().parent
FINAL = W / "p3-03-final"
VERIFY = FINAL / "verify.json"
RAW = FINAL / "raw.json"
CP = FINAL / "checkpoints.jsonl"
SUMMARY = FINAL / "summary.md"
LOG = FINAL / "finalize-watch.log"
DONE = FINAL / "finalize-watch.done.json"


def log(msg: str) -> None:
    stamp = datetime.now().strftime("%Y-%m-%d %H:%M:%S")
    with LOG.open("a", encoding="utf-8") as fh:
        fh.write(f"[{stamp}] {msg}\n")


def main() -> int:
    log(f"watcher started pid={os.getpid()}")
    deadline = time.time() + 30 * 3600
    verify = None
    while time.time() < deadline:
        try:
            if VERIFY.exists() and RAW.exists() and VERIFY.stat().st_size > 200:
                raw_text = VERIFY.read_text(encoding="utf-8")
                verify = json.loads(raw_text)
                time.sleep(8)
                break
        except Exception:
            verify = None
        time.sleep(30)
    if verify is None:
        log("timeout waiting for verify.json")
        return 3
    log(f"verify detected ok={verify.get('ok')} checks={len(verify.get('checks') or {})}; starting finalize")
    cmd = [
        sys.executable,
        str(W / "finalize_p3_03.py"),
        "--verify", str(VERIFY),
        "--raw", str(RAW),
        "--checkpoints", str(CP),
        "--summary", str(SUMMARY),
    ]
    try:
        res = subprocess.run(cmd, capture_output=True, text=True, encoding="utf-8", timeout=900, cwd=str(W))
        log(f"finalize rc={res.returncode} stdout={res.stdout.strip()[:2000]} stderr={res.stderr.strip()[:2000]}")
        DONE.write_text(json.dumps({
            "rc": res.returncode,
            "stdout": res.stdout.strip(),
            "stderr": res.stderr.strip(),
            "verify_ok": verify.get("ok"),
        }, ensure_ascii=False, indent=2), encoding="utf-8")
        return res.returncode
    except Exception:
        log("finalize exception: " + traceback.format_exc()[:3000])
        return 4


if __name__ == "__main__":
    sys.exit(main())
