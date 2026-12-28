# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

# -*- coding: utf-8 -*-
"""Codex 模型目录守护:被并发会话改成"未验收条目"时就地还原已验收快照。

背景(2026-12-07 实测 5 次):本机同时有多个会话在跑目录同步,旧版本脚本没有
单写者锁,会把库里没实调过的模型名(如 claude-fable-5-2 / gemini-4-argon)写进
`model-catalog.local.json`,把"百分百能调通"的口径破坏掉。锁只能约束新版脚本,
约束不了别的会话,所以在文件这一层加一道可核对的还原器。

口径:
- 基准 = `model-catalog.approved.json`(由 sync/验收流程写完目录后 promote 生成)
- 现目录的 slug 集合必须与基准完全一致;多一个、少一个都还原
- 还原前看 `.catalog-writer.lock`:存在且 90 秒内被写过 ⇒ 认为是本仓工具在写,
  本轮跳过(不抢写)
- 每次还原都追加 `.tmp/catalog-guard/guard.jsonl`,记时间/多出/缺少/文件 mtime
"""
import argparse
import hashlib
import json
import shutil
import time
from datetime import datetime
from pathlib import Path

CODEX = Path.home() / ".codex"
CATALOG = CODEX / "model-catalog.local.json"
APPROVED = CODEX / "model-catalog.approved.json"
LOCK = CODEX / ".catalog-writer.lock"
LEDGER = Path(r"C:\IHUI-AI\.tmp\catalog-guard\guard.jsonl")


def slugs(p: Path) -> list[str]:
    try:
        data = json.loads(p.read_text(encoding="utf-8"))
        return [m["slug"] for m in data.get("models", [])]
    except Exception:
        return []


def sha(p: Path) -> str:
    return hashlib.sha256(p.read_bytes()).hexdigest()[:16] if p.exists() else "-"


def note(rec: dict) -> None:
    LEDGER.parent.mkdir(parents=True, exist_ok=True)
    with LEDGER.open("a", encoding="utf-8") as f:
        f.write(json.dumps(rec, ensure_ascii=False) + "\n")


def _lock_owner_alive(p: Path) -> bool:
    try:
        info = json.loads(p.read_text(encoding="utf-8") or "{}")
    except Exception:
        return False
    try:
        import _proc_alive  # 同目录小模块
        return _proc_alive.pid_alive(int(info.get("pid") or 0))
    except Exception:
        return False


def writer_busy() -> bool:
    # sync 的写锁是 `<catalog>.lock`(见 sync-codex-catalog.py 的 acquire_write_lock),
    # 本守护自己的写者锁是 `.catalog-writer.lock`;两者任一"持有者进程还活着"都让路。
    for p in (LOCK, CATALOG.with_suffix(CATALOG.suffix + ".lock")):
        try:
            if not p.exists():
                continue
            if _lock_owner_alive(p):
                return True
            if time.time() - p.stat().st_mtime < 120:  # 无 pid 的短锁仍按新旧让路
                return True
        except OSError:
            continue
    return False


def tick() -> int:
    if not APPROVED.exists() or not CATALOG.exists():
        return 0
    want, have = slugs(APPROVED), slugs(CATALOG)
    if want == have:
        return 0
    if writer_busy():
        return 0
    extra = [s for s in have if s not in set(want)]
    missing = [s for s in want if s not in set(have)]
    rec = {"ts": datetime.now().isoformat(timespec="seconds"),
           "action": "restore", "extra": extra, "missing": missing,
           "catalog_sha": sha(CATALOG), "approved_sha": sha(APPROVED),
           "catalog_mtime": datetime.fromtimestamp(CATALOG.stat().st_mtime).isoformat(timespec="seconds")}
    note(rec)
    shutil.copyfile(APPROVED, CATALOG)
    return 1


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--promote", action="store_true", help="把当前目录登记为验收基准")
    ap.add_argument("--once", action="store_true", help="只跑一轮(默认常驻)")
    ap.add_argument("--interval", type=float, default=3.0)
    a = ap.parse_args()
    if a.promote:
        data = json.loads(CATALOG.read_text(encoding="utf-8"))
        APPROVED.write_text(json.dumps(data, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
        note({"ts": datetime.now().isoformat(timespec="seconds"), "action": "promote",
              "count": len(data.get("models", [])), "sha": sha(APPROVED)})
        print(json.dumps({"promoted": len(data.get("models", [])), "sha": sha(APPROVED)}))
        return 0
    if a.once:
        print(json.dumps({"restored": tick()}))
        return 0
    while True:
        try:
            tick()
        except Exception as exc:  # 守护不能因为一次异常就死掉
            note({"ts": datetime.now().isoformat(timespec="seconds"), "action": "error", "err": str(exc)[:200]})
        time.sleep(a.interval)


if __name__ == "__main__":
    raise SystemExit(main())
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
