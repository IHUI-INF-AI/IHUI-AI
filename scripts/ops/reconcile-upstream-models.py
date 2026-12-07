#!/usr/bin/env python
# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

# -*- coding: utf-8 -*-
"""上游模型全集对账器(upper-model inventory reconciliation)。

为什么需要它:目录同步(sync-codex-catalog.py)只认库里已有的 ai_model_config_models 行,
一旦某渠道上游新上了模型、而库里没人加行,这个模型对平台就是"不存在" —— 这是
"上游没获取全" 的结构性根因,靠人肉补行永远追不上。

本工具做的事:对每个平台渠道(owner_uuid is null)直连上游 GET {base_url}/models,
把上游真实清单与库内行做三向比对:
  missing_in_db   上游有、库里没有 → 补行候选
  stale_in_db     库里有、上游已下架 → 停用候选
  key_ok          密钥是否可用(401/403 单独点名,不算"没模型")

用法:
  python scripts/ops/reconcile-upstream-models.py                 # 只读报告
  python scripts/ops/reconcile-upstream-models.py --json out.json # 落 JSON
  python scripts/ops/reconcile-upstream-models.py --provider nvidia,xai
"""
from __future__ import annotations

import argparse
import asyncio
import base64
import json
import os
import re
import ssl
import sys
import urllib.error
import urllib.request
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from typing import Any

REPO = Path(__file__).resolve().parents[2]
ENV_AI = REPO / "apps" / "ai-service" / ".env"


def load_env(path: Path) -> dict[str, str]:
    out: dict[str, str] = {}
    if not path.exists():
        return out
    for line in path.read_text(encoding="utf-8", errors="replace").splitlines():
        line = line.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        k, v = line.split("=", 1)
        out[k.strip()] = v.strip().strip('"').strip("'")
    return out


ENV = load_env(ENV_AI)


def decrypt_payload(payload: str, key_text: str) -> str | None:
    """ai_model_config.api_key_enc: JSON {"iv","ciphertext","tag"} base64 或 enc:v1:iv:tag:ct。"""
    key = key_text.encode("utf-8")[:32]
    if len(key) < 32:
        return None
    try:
        from cryptography.hazmat.primitives.ciphers.aead import AESGCM
    except Exception:
        return None
    raw = (payload or "").strip()
    if not raw:
        return None
    try:
        if raw.startswith("enc:v1:"):
            parts = raw[len("enc:v1:"):].split(":")
            if len(parts) != 3:
                return None
            iv = base64.b64decode(parts[0])
            tag = base64.b64decode(parts[1])
            ct = base64.b64decode(parts[2])
            return AESGCM(key).decrypt(iv, ct + tag, None).decode("utf-8")
        obj = json.loads(raw)
        if isinstance(obj, dict) and obj.get("ciphertext"):
            iv = base64.b64decode(obj["iv"])
            tag = base64.b64decode(obj["tag"])
            ct = base64.b64decode(obj["ciphertext"])
            return AESGCM(key).decrypt(iv, ct + tag, None).decode("utf-8")
    except Exception:
        return None
    # 明文兼容
    if raw.isprintable() and len(raw) < 400 and not raw.startswith("{"):
        return raw
    return None


def http_get(url: str, headers: dict[str, str], use_proxy: bool, timeout: int = 25) -> tuple[int, Any]:
    handlers: list[Any] = []
    proxy = ENV.get("LLM_PROXY_URL") or os.environ.get("LLM_PROXY_URL") or ""
    if use_proxy and proxy:
        handlers.append(urllib.request.ProxyHandler({"http": proxy, "https": proxy}))
    else:
        handlers.append(urllib.request.ProxyHandler({}))
    ctx = ssl.create_default_context()
    handlers.append(urllib.request.HTTPSHandler(context=ctx))
    opener = urllib.request.build_opener(*handlers)
    req = urllib.request.Request(url, headers=headers)
    try:
        with opener.open(req, timeout=timeout) as resp:
            body = resp.read().decode("utf-8", "replace")
            try:
                return resp.status, json.loads(body)
            except Exception:
                return resp.status, body[:2000]
    except urllib.error.HTTPError as e:
        try:
            body = e.read().decode("utf-8", "replace")
        except Exception:
            body = ""
        return e.code, body[:2000]
    except Exception as e:  # noqa: BLE001
        return 0, f"{type(e).__name__}: {e}"[:300]


def local_host(url: str) -> bool:
    return any(h in url for h in ("127.0.0.1", "localhost", "::1"))


def models_url(base: str, provider: str) -> str | None:
    b = (base or "").rstrip("/")
    if not b:
        return None
    if provider == "cloudflare_workers_ai" or "/accounts" in b:
        return None  # 特殊鉴权,单列
    if b.endswith("/v1"):
        return b + "/models"
    if provider in {"gemini"} and "openai" in b:
        return b + "/models"
    if provider in {"anthropic"}:
        return None  # anthropic 无 /models
    return b + "/models" if "/v1" not in b else b + "/models"


def norm_id(x: str) -> str:
    """归一化模型名:去 models/ 前缀、小写、去 batch/free 变体后缀。"""
    s = (x or "").strip().lower()
    if s.startswith("models/"):
        s = s[len("models/"):]
    for suf in (":batch", ":free", "-free", ":extended", ":online"):
        if s.endswith(suf):
            s = s[: -len(suf)]
    return s


def tail_id(x: str) -> str:
    """取最后一段(openrouter/llm7/siliconflow 的 vendor/model 形态与库内短名对齐)。"""
    return norm_id(x).rsplit("/", 1)[-1]


def extract_ids(payload: Any) -> list[str]:
    ids: list[str] = []
    if isinstance(payload, dict):
        data = payload.get("data")
        if isinstance(data, list):
            for x in data:
                if isinstance(x, dict):
                    mid = x.get("id") or x.get("name") or x.get("slug")
                    if mid:
                        ids.append(str(mid))
        elif isinstance(payload.get("models"), list):
            for x in payload["models"]:
                if isinstance(x, dict):
                    mid = x.get("id") or x.get("name")
                    if mid:
                        ids.append(str(mid))
    return ids


async def fetch_channels() -> list[dict[str, Any]]:
    import asyncpg

    dsn = ENV.get("DATABASE_URL") or os.environ.get("DATABASE_URL", "")
    m = re.match(r"^postgresql://([^:]+):([^@]+)@([^:/]+):(\d+)/(.+)$", dsn)
    if not m:
        raise SystemExit("DATABASE_URL 不可解析")
    user, pwd, host, port, db = m.groups()
    conn = await asyncpg.connect(host=host, port=int(port), user=user, password=pwd, database=db)
    try:
        rows = await conn.fetch(
            """
            select c.id, c.provider_code, c.base_url, c.api_key_enc, c.enabled,
                   coalesce(json_agg(json_build_object('model_id', m.model_id,
                      'enabled', m.enabled, 'status', m.last_test_status))
                      filter (where m.id is not null), '[]'::json) as models
            from ai_model_config c
            left join ai_model_config_models m on m.config_id = c.id
            where c.owner_uuid is null
            group by c.id, c.provider_code, c.base_url, c.api_key_enc, c.enabled
            order by c.provider_code
            """
        )
    finally:
        await conn.close()
    out = []
    for r in rows:
        d = dict(r)
        d["models"] = json.loads(d["models"]) if isinstance(d["models"], str) else d["models"]
        out.append(d)
    return out


def probe(ch: dict[str, Any], sibling_rows: dict[str, set[str]] | None = None) -> dict[str, Any]:
    provider = ch["provider_code"]
    base = ch["base_url"] or ""
    res: dict[str, Any] = {
        "id": ch["id"],
        "provider": provider,
        "base_url": base,
        "enabled": ch["enabled"],
        "db_count": len(ch["models"]),
        "probe": "skip",
    }
    url = models_url(base, provider)
    if not url:
        res["probe"] = "no_models_endpoint"
        return res
    key = None
    kt = ENV.get("CREDENTIALS_ENCRYPTION_KEY", "")
    if ch.get("api_key_enc") and kt:
        key = decrypt_payload(ch["api_key_enc"], kt)
    if not key:
        res["probe"] = "no_key"
        return res
    headers = {"Authorization": f"Bearer {key}", "Accept": "application/json"}
    if provider == "anthropic":
        headers = {"x-api-key": key, "anthropic-version": "2023-06-01"}
    code, payload = http_get(url, headers, use_proxy=not local_host(url))
    res["http"] = code
    if code in (401, 403):
        res["probe"] = f"auth_{code}"
        res["detail"] = str(payload)[:200]
        return res
    if code != 200:
        res["probe"] = f"http_{code}"
        res["detail"] = str(payload)[:200]
        return res
    ids = extract_ids(payload)
    if not ids:
        res["probe"] = "empty_or_unknown_shape"
        res["detail"] = str(payload)[:300]
        return res
    res["probe"] = "ok"
    res["upstream_count"] = len(ids)
    db_ids = {m["model_id"] for m in ch["models"]}
    if sibling_rows and base in sibling_rows:
        # 同一 base_url 的多个渠道(如 nvidia / nvidia_nim)共享上游,库内行合并判定
        db_ids |= sibling_rows[base]
    up = set(ids)
    db_norm = {norm_id(x) for x in db_ids}
    db_tail = {tail_id(x) for x in db_ids}
    seen = {norm_id(x) for x in up} | {tail_id(x) for x in up}
    missing = sorted(
        m for m in up
        if norm_id(m) not in db_norm and tail_id(m) not in db_tail
    )
    stale = sorted(
        d for d in db_ids
        if norm_id(d) not in seen and tail_id(d) not in seen
    )
    res["missing_in_db"] = missing
    res["stale_in_db"] = stale
    res["shared"] = len(up) - len(missing)
    return res


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--provider", default="", help="逗号分隔,只查这些渠道")
    ap.add_argument("--json", default="", help="报告落盘路径")
    args = ap.parse_args()

    channels = asyncio.run(fetch_channels())
    want = {x.strip() for x in args.provider.split(",") if x.strip()}
    if want:
        channels = [c for c in channels if c["provider_code"] in want]

    with ThreadPoolExecutor(max_workers=8) as ex:
        sibling_rows: dict[str, set[str]] = {}
        for c in channels:
            b = (c["base_url"] or "").rstrip("/")
            sibling_rows.setdefault(b, set()).update(m["model_id"] for m in c["models"])
        results = list(ex.map(lambda c: probe(c, sibling_rows), channels))

    results.sort(key=lambda r: (r["probe"] != "ok", r["provider"]))
    summary = {
        "ok": True,
        "channels": len(results),
        "probed_ok": sum(1 for r in results if r["probe"] == "ok"),
        "results": results,
    }
    lines = []
    for r in results:
        tag = r["probe"]
        if tag == "ok":
            lines.append(
                f"{r['provider']:<22} upstream={r['upstream_count']:<4} db={r['db_count']:<4} "
                f"shared={r['shared']:<4} missing={len(r['missing_in_db']):<4} stale={len(r['stale_in_db'])}"
            )
        else:
            lines.append(f"{r['provider']:<22} {tag} {r.get('detail','')[:80]}")
    print("\n".join(lines))
    if args.json:
        Path(args.json).write_text(json.dumps(summary, ensure_ascii=False, indent=2), encoding="utf-8")
        print(f"\n报告已写入 {args.json}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
