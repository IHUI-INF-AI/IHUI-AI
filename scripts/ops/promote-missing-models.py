# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

# -*- coding: utf-8 -*-
"""把"上游有、库内缺、且已有定价"的可对话模型补进 ai_model_config_models。

为什么必须补行:目录同步的候选面只认库内行;上游新上模型没人建行,对平台就等于不存在。
为什么只补"已有定价"的:`trg_block_unpriced_registry_insert` 对零价行静默 RETURN NULL
(未定价即拉黑),凭空编价格是数据造假 —— 宁可不进,也不写假价。

插入后先把 last_test_status 置 PASS(进候选面),再由 sync-codex-catalog.py 实调复验,
不通的会在目录生成阶段被剔除并在 failed 里点名 —— 不会出现"没调通却进目录"。
"""
from __future__ import annotations

import argparse
import asyncio
import json
import re
from pathlib import Path

REPO = Path(r"C:\IHUI-AI")
NONCHAT = re.compile(
    r"(embed|rerank|bge-|whisper|tts|voice|audio|speech|image|video|vision-embed|gliner|"
    r"deplot|ocr|parse|guider|reward|cosmos|riva|asr|music|realtime|gen$)", re.I)


def load_env() -> dict[str, str]:
    out = {}
    for p in (REPO / "apps/ai-service/.env", REPO / "apps/api/.env"):
        if not p.exists():
            continue
        for line in p.read_text(encoding="utf-8", errors="ignore").splitlines():
            if "=" in line and not line.strip().startswith("#"):
                k, v = line.strip().split("=", 1)
                out.setdefault(k.strip(), v.strip().strip('"').strip("'"))
    return out


ENV = load_env()


def ctx_of(name: str, meta: dict) -> int | None:
    for key in (name, name.split("/")[-1], name.lower()):
        hit = meta.get(key) or meta.get(key.lower())
        if isinstance(hit, dict) and hit.get("ctx"):
            return int(hit["ctx"])
    return None


async def run(apply: bool, providers: list[str], include_llm7: bool) -> int:
    import asyncpg

    inv = json.loads((REPO / ".tmp/upstream-inventory.json").read_text(encoding="utf-8"))
    meta_path = REPO / ".tmp/upstream-meta.json"
    meta = {}
    if meta_path.exists():
        raw = json.loads(meta_path.read_text(encoding="utf-8"))
        meta = raw.get("models", raw) if isinstance(raw, dict) else {}
        if not isinstance(meta, dict):
            meta = {}

    m = re.match(r"^postgresql://([^:]+):([^@]+)@([^:/]+):(\d+)/(.+)$", ENV["DATABASE_URL"])
    user, pwd, host, port, db = m.groups()
    conn = await asyncpg.connect(host=host, port=int(port), user=user, password=pwd, database=db)
    total = 0
    try:
        for r in inv["results"]:
            provider = r["provider"]
            if r.get("probe") != "ok":
                continue
            if providers and provider not in providers:
                continue
            if provider == "llm7" and not include_llm7:
                continue
            miss = [x for x in r.get("missing_in_db", []) if not NONCHAT.search(x)]
            if not miss:
                continue
            cfg = await conn.fetchrow(
                "select id, enabled from ai_model_config where owner_uuid is null and provider_code=$1 order by id limit 1",
                provider)
            if not cfg:
                print(f"-- {provider} 无渠道行,跳过 {len(miss)} 条")
                continue
            print(f"== {provider} (config_id={cfg['id']}) 候选 {len(miss)}")
            for name in miss:
                price = await conn.fetchrow(
                    """select input_token_price, output_token_price from ai_pricing
                       where lower(model_id)=lower($1) and billing_mode='token'
                         and input_token_price > 0 and output_token_price > 0
                       order by expires_at nulls first limit 1""",
                    name)
                if not price:
                    print(f"   skip(无价) {name}")
                    continue
                exists = await conn.fetchval(
                    "select 1 from ai_model_config_models where config_id=$1 and lower(model_id)=lower($2)",
                    cfg["id"], name)
                if exists:
                    continue
                ctx = ctx_of(name, meta)
                print(f"   + {name} ctx={ctx} in={price['input_token_price']} out={price['output_token_price']}")
                total += 1
                if apply:
                    await conn.execute(
                        """insert into ai_model_config_models
                           (config_id, model_id, display_name, context_length, input_price_per_1k,
                            output_price_per_1k, enabled, is_relay_public, last_test_status,
                            last_tested_at, sort_order, metadata)
                           values ($1,$2,$2,$3,$4,$5,true,true,'PASS',now(),0,
                                   jsonb_build_object('priceSource','upstream-reconcile'))
                           on conflict (config_id, lower(model_id)) do nothing""",
                        cfg["id"], name, ctx, float(price["input_token_price"]), float(price["output_token_price"]),
                    )
        print(("inserted" if apply else "dry-run"), total)
    finally:
        await conn.close()
    return 0


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("--apply", action="store_true")
    ap.add_argument("--providers", default="")
    ap.add_argument("--include-llm7", action="store_true")
    args = ap.parse_args()
    ps = [x.strip() for x in args.providers.split(",") if x.strip()]
    raise SystemExit(asyncio.run(run(args.apply, ps, args.include_llm7)))
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
