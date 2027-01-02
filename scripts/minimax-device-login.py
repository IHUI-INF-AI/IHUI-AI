# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""MiniMax Code(mcode) OAuth 设备码登录 —— 全程无需桌面客户端。

流程(RFC 8628 + PKCE):
  1) POST https://account.minimax.cn/oauth2/device/code 拿 device_code / user_code / verification_uri_complete
  2) 用户在**自己的浏览器**打开 verification_uri_complete 并登录授权(唯一的人工一步)
  3) 本脚本轮询 https://account.minimax.cn/oauth2/token,换到 mmoat_/mmort_
  4) 成功即原子写回 ~/.minimax/auth/prod/cn/mcode-public/auth.json,并把状态打到 stdout

用法:
  python minimax-device-login.py --start        # 申请设备码,打印 URL/用户码,把 pending 存盘
  python minimax-device-login.py --poll --wait 1800   # 轮询兑换,成功后落 auth.json
"""
from __future__ import annotations

import argparse
import base64
import hashlib
import json
import os
import secrets
import sys
import time
from pathlib import Path

import requests

CLIENT_ID = "mcode-public"
SCOPE = "agent.default"
AUDIENCE = "agent-backend"
DEVICE_URL = "https://account.minimax.cn/oauth2/device/code"
TOKEN_URL = "https://account.minimax.cn/oauth2/token"

HOME = Path(os.path.expanduser("~"))
AUTH_DIR = HOME / ".minimax" / "auth" / "prod" / "cn" / "mcode-public"
AUTH_JSON = AUTH_DIR / "auth.json"
PENDING = Path(os.environ.get("MINIMAX_DEVICE_PENDING", r"C:\ProgramData\IHUI\token-journal\minimax-device-pending.json"))


def _pkce() -> tuple[str, str]:
    verifier = base64.urlsafe_b64encode(secrets.token_bytes(48)).decode().rstrip("=")
    challenge = base64.urlsafe_b64encode(
        hashlib.sha256(verifier.encode()).digest()
    ).decode().rstrip("=")
    return verifier, challenge


def start() -> int:
    verifier, challenge = _pkce()
    body = {
        "client_id": CLIENT_ID,
        "scope": SCOPE,
        "audience": AUDIENCE,
        "code_challenge": challenge,
        "code_challenge_method": "S256",
    }
    # 官方客户端(@mavis/oauth-core HttpOAuthClient.startDeviceAuthorization)用
    # application/x-www-form-urlencoded 提交;此前用 JSON 虽然也返 200,但签发的
    # access token 调 agent.minimax.cn 恒 401 invalid access token(2027-01-02 实证)。
    r = requests.post(
        DEVICE_URL,
        data=body,
        headers={"Accept": "application/json"},
        timeout=25,
    )
    print(json.dumps({"status": r.status_code, "body": _safe(r)}, ensure_ascii=False))
    if r.status_code != 200:
        return 2
    data = r.json()
    PENDING.parent.mkdir(parents=True, exist_ok=True)
    PENDING.write_text(
        json.dumps(
            {
                "device_code": data.get("device_code"),
                "user_code": data.get("user_code"),
                "verification_uri": data.get("verification_uri"),
                "verification_uri_complete": data.get("verification_uri_complete"),
                "expires_in": data.get("expires_in"),
                "interval": data.get("interval", 5),
                "code_verifier": verifier,
                "started_at": int(time.time()),
            },
            ensure_ascii=False,
        ),
        encoding="utf-8",
    )
    print(
        json.dumps(
            {
                "user_code": data.get("user_code"),
                "verification_uri": data.get("verification_uri"),
                "verification_uri_complete": data.get("verification_uri_complete"),
                "expires_in": data.get("expires_in"),
                "interval": data.get("interval", 5),
            },
            ensure_ascii=False,
        )
    )
    return 0


def poll(wait_seconds: int = 1800) -> int:
    if not PENDING.exists():
        print(json.dumps({"ok": False, "error": "pending 不存在,先跑 --start"}, ensure_ascii=False))
        return 2
    st = json.loads(PENDING.read_text(encoding="utf-8"))
    interval = max(2, int(st.get("interval") or 5))
    deadline = time.time() + wait_seconds
    while time.time() < deadline:
        body = {
            "grant_type": "urn:ietf:params:oauth:grant-type:device_code",
            "device_code": st["device_code"],
            "client_id": CLIENT_ID,
            "code_verifier": st["code_verifier"],
        }
        r = requests.post(TOKEN_URL, data=body, timeout=25)
        txt = r.text[:400]
        if r.status_code == 200:
            data = r.json()
            _write_auth(data)
            print(json.dumps({"ok": True, "access_head": str(data.get("access_token"))[:12],
                              "refresh_head": str(data.get("refresh_token"))[:12],
                              "expires_in": data.get("expires_in")}, ensure_ascii=False))
            return 0
        # authorization_pending / slow_down 继续;access_denied/expired 立即失败
        try:
            err = r.json().get("error")
        except Exception:
            err = None
        if err in ("authorization_pending",):
            time.sleep(interval)
            continue
        if err in ("slow_down",):
            interval += 2
            time.sleep(interval)
            continue
        print(json.dumps({"ok": False, "status": r.status_code, "body": txt}, ensure_ascii=False))
        return 3
    print(json.dumps({"ok": False, "error": "等待超时,设备码可能已过期"}, ensure_ascii=False))
    return 4


def _write_auth(tok: dict) -> None:
    expired_at = int(time.time() * 1000) + int(tok.get("expires_in") or 43200) * 1000
    rec = {
        "schemaVersion": 1,
        "accessToken": tok["access_token"],
        "refreshToken": tok.get("refresh_token"),
        "tokenType": tok.get("token_type") or "Bearer",
        "clientId": CLIENT_ID,
        "scopes": [SCOPE],
        "audience": AUDIENCE,
        "expiresAtMs": expired_at,
        "generation": 1,
        "loginEpoch": secrets.token_hex(16),
    }
    AUTH_DIR.mkdir(parents=True, exist_ok=True)
    key = "com.minimax.mcode.oauth.prod.cn\u0000" + secrets.token_urlsafe(32)
    payload = {"schemaVersion": 1, "records": {key: rec}}
    tmp = AUTH_JSON.with_suffix(".ihui-device.tmp")
    tmp.write_text(json.dumps(payload, ensure_ascii=False, indent=2), encoding="utf-8")
    os.replace(tmp, AUTH_JSON)
    print(json.dumps({"auth_json": str(AUTH_JSON), "expiresAtMs": expired_at}, ensure_ascii=False))


def _safe(r: requests.Response):
    try:
        return r.json()
    except Exception:
        return r.text[:300]


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("--start", action="store_true")
    ap.add_argument("--poll", action="store_true")
    ap.add_argument("--wait", type=int, default=1800)
    a = ap.parse_args()
    sys.exit(start() if a.start else poll(a.wait) if a.poll else 2)
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
