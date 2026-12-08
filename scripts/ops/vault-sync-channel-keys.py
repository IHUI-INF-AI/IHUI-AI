# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

# -*- coding: utf-8 -*-
"""用密钥库里的有效 key 修复平台渠道的 api_key_enc(可回滚)。

只做三件事:
  1. 解密现有 api_key_enc,打印尾 6 位指纹(不打印明文);
  2. 对指定渠道,若密钥库命中的 key 与库内不同,重新 AES-256-GCM 加密后写回,
     旧密文原样备份到 .tmp/key-enc-backup-<时间戳>.json(可回滚);
  3. 输出修复前后指纹对照。

加密格式与 apps/api/utils/crypto.ts / llm_gateway._try_decrypt_payload 对齐:
JSON {"iv","ciphertext","tag"} 三段 base64,AES-256-GCM,AAD=None,
key = CREDENTIALS_ENCRYPTION_KEY 的 UTF-8 前 32 字节。
"""
from __future__ import annotations

import argparse
import asyncio
import base64
import json
import os
import re
import sys
import time
from pathlib import Path

REPO = Path(r"C:\IHUI-AI")
ENV_FILES = [REPO / "apps/ai-service/.env", REPO / "apps/api/.env"]


def load_env() -> dict[str, str]:
    out = {}
    for p in ENV_FILES:
        if not p.exists():
            continue
        for line in p.read_text(encoding="utf-8", errors="ignore").splitlines():
            if "=" in line and not line.strip().startswith("#"):
                k, v = line.strip().split("=", 1)
                out.setdefault(k.strip(), v.strip().strip('"').strip("'"))
    return out


ENV = load_env()
KEY_TEXT = ENV.get("CREDENTIALS_ENCRYPTION_KEY", "")
KEY = KEY_TEXT.encode("utf-8")[:32]


def decrypt_payload(payload: str) -> str | None:
    from cryptography.hazmat.primitives.ciphers.aead import AESGCM

    if not payload:
        return None
    raw = payload.strip()
    try:
        if raw.startswith("enc:v1:"):
            parts = raw[len("enc:v1:"):].split(":")
            iv, tag, ct = (base64.b64decode(x) for x in parts)
            return AESGCM(KEY).decrypt(iv, ct + tag, None).decode()
        obj = json.loads(raw)
        iv = base64.b64decode(obj["iv"])
        ct = base64.b64decode(obj["ciphertext"])
        tag = base64.b64decode(obj["tag"])
        return AESGCM(KEY).decrypt(iv, ct + tag, None).decode()
    except Exception:
        return None


def encrypt_payload(plain: str) -> str:
    from cryptography.hazmat.primitives.ciphers.aead import AESGCM

    iv = os.urandom(12)
    blob = AESGCM(KEY).encrypt(iv, plain.encode(), None)
    ct, tag = blob[:-16], blob[-16:]
    return json.dumps({
        "iv": base64.b64encode(iv).decode(),
        "ciphertext": base64.b64encode(ct).decode(),
        "tag": base64.b64encode(tag).decode(),
    })


def fp(s: str | None) -> str:
    return ("…" + s[-6:]) if s else "<empty>"


def vault_key(provider: str) -> tuple[str, dict] | None:
    probe = json.loads((REPO / ".tmp/vault-probe.json").read_text(encoding="utf-8"))
    hit = (probe.get(provider) or {}).get("hit")
    if not hit:
        return None
    fname = hit["file"]
    want_fp = hit["fp"]
    text = (Path(r"D:\BaiduSyncdisk\密钥\模型") / fname).read_text(encoding="utf-8", errors="ignore")
    tok_re = re.compile(r"(sk-[A-Za-z0-9_\-\.]{16,}|nvapi-[A-Za-z0-9_\-]{16,}|AIza[A-Za-z0-9_\-]{20,}|[A-Za-z0-9_\-\.]{32,})")
    for m in tok_re.finditer(text):
        t = m.group(1).strip().strip('"').strip("'")
        if t.endswith(want_fp):
            return t, hit
    return None


async def run(apply: bool, providers: list[str]) -> int:
    import asyncpg

    dsn = ENV["DATABASE_URL"]
    m = re.match(r"^postgresql://([^:]+):([^@]+)@([^:/]+):(\d+)/(.+)$", dsn)
    user, pwd, host, port, db = m.groups()
    conn = await asyncpg.connect(host=host, port=int(port), user=user, password=pwd, database=db)
    try:
        rows = await conn.fetch(
            "select id, provider_code, base_url, api_key_enc from ai_model_config "
            "where owner_uuid is null and provider_code = any($1::text[]) order by provider_code",
            providers,
        )
        backup = []
        print(f"{'id':<4} {'provider':<12} {'当前指纹':<12} {'库内命中':<12} 动作")
        for r in rows:
            cur = decrypt_payload(r["api_key_enc"])
            vk = vault_key(r["provider_code"])
            if not vk:
                print(f"{r['id']:<4} {r['provider_code']:<12} {fp(cur):<12} {'-':<12} 密钥库无命中,跳过")
                continue
            token, hit = vk
            same = cur is not None and cur == token
            action = "已一致" if same else ("将写回" if apply else "待写回(预演)")
            print(f"{r['id']:<4} {r['provider_code']:<12} {fp(cur):<12} {fp(token):<12} {action}")
            if not same:
                backup.append({"id": r["id"], "provider": r["provider_code"], "old": r["api_key_enc"]})
                if apply:
                    await conn.execute(
                        "update ai_model_config set api_key_enc=$1, updated_at=now() where id=$2",
                        encrypt_payload(token), r["id"],
                    )
        if backup:
            out = REPO / ".tmp" / f"key-enc-backup-{time.strftime('%Y%m%d%H%M%S')}.json"
            out.write_text(json.dumps(backup, ensure_ascii=False, indent=1), encoding="utf-8")
            print("旧密文备份:", out)
        print("applied" if apply else "dry-run,未改动")
    finally:
        await conn.close()
    return 0


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("--apply", action="store_true")
    ap.add_argument("--providers", default="qwen,moonshot,minimax,deepseek,gemini,xai,nvidia,openrouter,siliconflow,sambanova,stepfun,mimo,agnes")
    args = ap.parse_args()
    raise SystemExit(asyncio.run(run(args.apply, [x.strip() for x in args.providers.split(",") if x.strip()])))
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
