# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

# -*- coding: utf-8 -*-
"""按渠道批量重测模型并回写 last_test_status(只改状态,不动配置)。

为什么需要它(2026-12-07 立):
  sync-codex-catalog.py 的候选面只认「24 小时内 PASS」的名字;
  而 PASS 由历史探测/网关调用回写。实测发现两类死循环:
    · 健康探测把真模型判成 FAIL(nvidia 前缀 bug,已修),修完代码但
      FAIL 存量不会自己变 PASS,目录同步永远看不到它们;
    · 渠道 api_key_enc 是占位符时所有探测都 FAIL,换回真 key 之后,
      同样没有任何机制把存量 FAIL 重测一遍。
  结果就是"代码修好了,目录还是少一半"。本脚本补的正是这一步:
  指定渠道 → 逐个真打网关(非流式 + 流式首包)→ 回写 PASS/FAIL + 错误原因。

判据与 sync-codex-catalog.py 完全同源(直接 import,不复制一份):
  probe / probe_stream / classify / api_key / GATEWAY / slug_candidates。

用法:
    python scripts/ops/reprobe-provider-models.py --providers openrouter,siliconflow
    python scripts/ops/reprobe-provider-models.py --providers openrouter --limit 60
    python scripts/ops/reprobe-provider-models.py --providers all --workers 4
"""

from __future__ import annotations

import argparse
import concurrent.futures as futures
import importlib.util
import re
import subprocess
import sys
import time
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
SYNC = Path(__file__).resolve().parent / "sync-codex-catalog.py"
sys.path.insert(0, str(Path(__file__).resolve().parent))

from model_family import is_chat_candidate  # noqa: E402

spec = importlib.util.spec_from_file_location("sync_codex_catalog", SYNC)
sync = importlib.util.module_from_spec(spec)
spec.loader.exec_module(sync)

PSQL = Path(r"C:\Program Files\PostgreSQL\18\bin\psql.exe")


def run_psql(sql: str) -> str:
    user, password, host = sync.db_conn()
    return sync.psql(sql, user, password, host)


def sql_lit(s: str) -> str:
    return "'" + s.replace("'", "''") + "'"


def probe_one(name: str, key: str) -> dict:
    """同一个名字按 原名 → 裸名 → 小写 逐个试,与目录同步的 slug 策略一致。"""
    last = {"model": name, "status": 0, "kind": "timeout", "slug": "", "error": ""}
    for cand in sync.slug_candidates(name):
        status, body = sync.probe(cand, key)
        kind = sync.classify(status)
        if kind == "credential":
            return {"model": name, "status": status, "kind": kind, "slug": "", "error": body[:200]}
        if kind != "ok":
            last = {"model": name, "status": status, "kind": kind, "slug": "", "error": body[:200]}
            continue
        sstatus, sbody = sync.probe_stream(cand, key)
        if sync.classify(sstatus) == "ok":
            return {"model": name, "status": 200, "kind": "ok", "slug": cand, "error": ""}
        last = {"model": name, "status": sstatus, "kind": "stream", "slug": "", "error": ("stream: " + sbody)[:200]}
    return last


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--providers", default="openrouter,siliconflow,sambanova")
    ap.add_argument("--limit", type=int, default=0, help="每个渠道最多测多少个(0=不限)")
    ap.add_argument("--workers", type=int, default=4)
    ap.add_argument("--include-pass", action="store_true", help="连 PASS 的也重测(默认只测非 PASS)")
    args = ap.parse_args()

    providers = [p.strip() for p in args.providers.split(",") if p.strip()]
    if providers == ["all"]:
        out = run_psql(
            "select distinct c.provider_code from ai_model_config c "
            "where c.enabled and c.owner_uuid is null order by 1;"
        )
        providers = [x.strip() for x in out.splitlines() if x.strip()]

    cond = "" if args.include_pass else " and coalesce(m.last_test_status,'') <> 'PASS' "
    sql = (
        "select c.provider_code || '|' || m.model_id "
        "from ai_model_config c join ai_model_config_models m on m.config_id=c.id "
        "where c.enabled and c.owner_uuid is null and m.enabled "
        f"and c.provider_code = any(array[{','.join(sql_lit(p) for p in providers)}]) "
        f"{cond} order by 1;"
    )
    rows = [ln.strip() for ln in run_psql(sql).splitlines() if "|" in ln]
    picked: list[tuple[str, str]] = []
    per: dict[str, int] = {}
    for ln in rows:
        prov, name = ln.split("|", 1)
        if not is_chat_candidate(name):
            continue
        if args.limit and per.get(prov, 0) >= args.limit:
            continue
        per[prov] = per.get(prov, 0) + 1
        picked.append((prov, name))

    print(f"待测 {len(picked)} 条,渠道分布: {per}", flush=True)
    key = sync.api_key()
    results: list[tuple[str, dict]] = []
    t0 = time.time()
    with futures.ThreadPoolExecutor(max_workers=max(1, args.workers)) as ex:
        futs = {ex.submit(probe_one, name, key): (prov, name) for prov, name in picked}
        done = 0
        for fut in futures.as_completed(futs):
            prov, name = futs[fut]
            try:
                res = fut.result()
            except Exception as e:  # noqa: BLE001
                res = {"model": name, "status": 0, "kind": "timeout", "slug": "", "error": f"{type(e).__name__}: {e}"[:200]}
            results.append((prov, res))
            done += 1
            if done % 20 == 0 or done == len(picked):
                ok = sum(1 for _, r in results if r["kind"] == "ok")
                print(f"  进度 {done}/{len(picked)} 通过 {ok} 用时 {int(time.time()-t0)}s", flush=True)

    # 只回写结论变化(同状态不重写,避免把 last_tested_at 刷成无意义的抖动)
    ok_by_prov: dict[str, list[str]] = {}
    bad_by_prov: dict[str, list[str]] = {}
    for prov, r in results:
        (ok_by_prov if r["kind"] == "ok" else bad_by_prov).setdefault(prov, []).append(r)
    stmts = ["begin;"]
    for prov, items in ok_by_prov.items():
        names = ",".join(sql_lit(r["model"]) for r in items)
        stmts.append(
            "update ai_model_config_models m set last_test_status='PASS', last_tested_at=now(), last_test_error=null "
            f"from ai_model_config c where m.config_id=c.id and c.provider_code={sql_lit(prov)} "
            f"and m.model_id in ({names});"
        )
    for prov, items in bad_by_prov.items():
        for r in items:
            stmts.append(
                "update ai_model_config_models m set last_test_status='FAIL', last_tested_at=now(), "
                f"last_test_error={sql_lit(('[' + r['kind'] + '] ' + r['error'])[:240])} "
                "from ai_model_config c where m.config_id=c.id "
                f"and c.provider_code={sql_lit(prov)} and m.model_id={sql_lit(r['model'])};"
            )
    stmts.append("commit;")
    (ROOT / ".tmp" / "reprobe.sql").write_text("\n".join(stmts), encoding="utf-8")
    subprocess.run([str(PSQL), "-h", sync.db_conn()[2], "-p", "5432", "-U", sync.db_conn()[0],
                    "-d", "ihui", "-f", str(ROOT / ".tmp" / "reprobe.sql")],
                   capture_output=True, text=True, encoding="utf-8", errors="ignore",
                   env=dict(**__import__("os").environ, PGPASSWORD=sync.db_conn()[1]), timeout=180)

    for prov in providers:
        oks = ok_by_prov.get(prov, [])
        bads = bad_by_prov.get(prov, [])
        print(f"{prov}: PASS {len(oks)} / FAIL {len(bads)}")
        for r in oks[:30]:
            print(f"  ✓ {r['model']} -> {r['slug']}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
