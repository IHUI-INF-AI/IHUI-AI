# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

"""CREDENTIALS_ENCRYPTION_KEY 的解密环（2026-12-28 立）。

`CREDENTIALS_ENCRYPTION_KEY_LEGACY`（逗号分隔）里放历史主钥，**只用于解密** —— 加密永远
只用主钥。兜的是「主钥被换过」那一档：别让一次换钥把池凭据 / 税局凭据 / enc 字段全校作废。
与 apps/api/src/utils/crypto.ts 的 `getLegacyKeys` 同语义（同一 env、同取前 32 字节）。
"""

from __future__ import annotations

import os

LEGACY_ENV = "CREDENTIALS_ENCRYPTION_KEY_LEGACY"
_KEY_LEN = 32


def _to_bytes(text: str) -> bytes | None:
    raw = (text or "").strip()
    if len(raw) < _KEY_LEN:
        return None
    b = raw.encode("utf-8")
    if len(b) < _KEY_LEN:
        return None
    head = b[:_KEY_LEN]
    try:
        head.decode("utf-8")
    except UnicodeDecodeError:
        return None
    return head


def credential_aes_keys(primary_text: str | None = None) -> list[bytes]:
    """返回 [primary, *legacy] 的 32 字节 AES 钥候选；加密只用 [0]。"""
    out: list[bytes] = []
    primary = primary_text if primary_text is not None else os.environ.get("CREDENTIALS_ENCRYPTION_KEY", "")
    p = _to_bytes(primary)
    if p:
        out.append(p)
    for part in (os.environ.get(LEGACY_ENV) or "").split(","):
        k = _to_bytes(part)
        if k and k not in out:
            out.append(k)
    return out