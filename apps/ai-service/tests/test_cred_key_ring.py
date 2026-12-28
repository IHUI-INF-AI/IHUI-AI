"""CREDENTIALS_ENCRYPTION_KEY 解密环（2026-12-28 立）。

主钥被换过时，旧密文用 `CREDENTIALS_ENCRYPTION_KEY_LEGACY` 里的历史钥仍能解开；
加密永远只用主钥。
"""

from __future__ import annotations

import base64
import json

from cryptography.hazmat.primitives.ciphers.aead import AESGCM

OLD = "A" * 32
NEW = "B" * 32


def _gcm_payload(key: bytes, plaintext_json: str) -> str:
    iv = b"0123456789ab"
    out = AESGCM(key).encrypt(iv, json.dumps(plaintext_json).encode("utf-8"), None)
    return json.dumps(
        {
            "iv": base64.b64encode(iv).decode(),
            "ciphertext": base64.b64encode(out[:-16]).decode(),
            "tag": base64.b64encode(out[-16:]).decode(),
        }
    )


def test_credential_aes_keys_primary_only(monkeypatch):
    monkeypatch.setenv("CREDENTIALS_ENCRYPTION_KEY", NEW)
    monkeypatch.delenv("CREDENTIALS_ENCRYPTION_KEY_LEGACY", raising=False)
    from app.core.cred_key_ring import credential_aes_keys

    assert credential_aes_keys() == [NEW.encode()]


def test_credential_aes_keys_ring_puts_legacy_after_primary(monkeypatch):
    monkeypatch.setenv("CREDENTIALS_ENCRYPTION_KEY", NEW)
    monkeypatch.setenv("CREDENTIALS_ENCRYPTION_KEY_LEGACY", f"{OLD},{NEW},short")
    from app.core.cred_key_ring import credential_aes_keys

    assert credential_aes_keys() == [NEW.encode(), OLD.encode()]


def test_try_decrypt_payload_uses_legacy_key(monkeypatch):
    from app.core import llm_gateway

    payload = _gcm_payload(OLD.encode(), "sk-old")
    monkeypatch.setattr(llm_gateway.settings, "credentials_encryption_key", NEW)
    monkeypatch.setenv("CREDENTIALS_ENCRYPTION_KEY_LEGACY", OLD)
    value, err = llm_gateway._try_decrypt_payload(payload)
    assert err is None
    assert value == "sk-old"


def test_relay_decrypt_uses_legacy_key(monkeypatch):
    from app.services import checkin_store as cs

    payload = _gcm_payload(OLD.encode(), "dt-token")
    monkeypatch.setenv("CREDENTIALS_ENCRYPTION_KEY", NEW)
    monkeypatch.setenv("CREDENTIALS_ENCRYPTION_KEY_LEGACY", OLD)
    assert cs._relay_decrypt(payload) == "dt-token"