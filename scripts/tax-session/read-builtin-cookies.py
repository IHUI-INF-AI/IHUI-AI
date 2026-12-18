#!/usr/bin/env python
# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

# -*- coding: utf-8 -*-
"""从项目内置浏览器（智汇AI 桌面端的 WebView2）里直接读出税局会话。

为什么走这条路：李总明确不要独立浏览器窗口。而桌面端内置浏览器本来就是他日常登税局
的地方——会话就在它的 Cookie 库里。与其另起一个浏览器让人再登一次，不如直接把内置
浏览器已经拿到的会话读过来：不弹窗、不重复登录、不用他做任何事。

WebView2 的 Cookie 是 Chromium 格式：
  - 主密钥存在 `Local State` 的 os_crypt.encrypted_key，外面裹了一层 DPAPI（同用户可解）；
  - 每条 Cookie 是 v10/v11 前缀 + AES-256-GCM（nonce 12 字节 + 密文 + tag）；
  - **Chromium 130 起明文前面多了 32 字节 SHA256(host_key)**，不剥掉解出来全是乱码
    （2026-12-15 实测踩过这个坑，第一版解出来是二进制垃圾就是这个原因）。

输出：stdout 一行 JSON
  {"ok":bool,"source":"...","reason":"...","cookies":[{name,value,domain,path,secure,httpOnly,expires}]}
"""
import argparse
import base64
import ctypes
import hashlib
import json
import os
import sqlite3
import sys
from ctypes import wintypes

from cryptography.hazmat.primitives.ciphers.aead import AESGCM

def _default_roots():
    r"""按当前用户与本机用户目录发现桌面端内置浏览器的 WebView2 配置目录。

    旧版硬编码 Administrator，换到 admin 等其他 Windows 账号就永远读不到；
    这里从 LOCALAPPDATA 出发并枚举 C:\Users\*，同一台机器上的任意常用账号都能命中。
    """
    profiles = []
    local = os.environ.get("LOCALAPPDATA")
    if local:
        profiles.append(os.path.join(local, "com.ihui.desktop"))
    bases = []
    if os.environ.get("USERPROFILE"):
        bases.append(os.environ["USERPROFILE"])
    for drive in ("C:\\Users", "D:\\Users"):
        try:
            for name in os.listdir(drive):
                bases.append(os.path.join(drive, name))
        except OSError:
            pass
    for base in bases:
        profiles.append(os.path.join(base, "AppData", "Local", "com.ihui.desktop"))
    roots = []
    seen = set()
    for profile in profiles:
        for sub in (
            os.path.join("builtin-browser-profile", "dock-profile", "EBWebView"),
            os.path.join("builtin-browser-profile", "tab-1", "EBWebView"),
            os.path.join("builtin-browser-profile", "EBWebView"),
        ):
            root = os.path.join(profile, sub)
            norm = os.path.normcase(os.path.abspath(root))
            if norm not in seen:
                seen.add(norm)
                roots.append(root)
    return roots


DEFAULT_ROOTS = _default_roots()
# 判定「这份会话能不能用」的硬指标
REQUIRED = ("token", "JSESSIONID", "znhd-ssotoken")


class DATA_BLOB(ctypes.Structure):
    _fields_ = [("cbData", wintypes.DWORD), ("pbData", ctypes.POINTER(ctypes.c_char))]


def dpapi_unprotect(data: bytes) -> bytes:
    buf_in = DATA_BLOB(
        len(data),
        ctypes.cast(ctypes.create_string_buffer(data, len(data)), ctypes.POINTER(ctypes.c_char)),
    )
    buf_out = DATA_BLOB()
    ok = ctypes.windll.crypt32.CryptUnprotectData(
        ctypes.byref(buf_in), None, None, None, None, 0, ctypes.byref(buf_out)
    )
    if not ok:
        raise OSError("DPAPI 解密失败")
    try:
        return ctypes.string_at(buf_out.pbData, buf_out.cbData)
    finally:
        ctypes.windll.kernel32.LocalFree(buf_out.pbData)


def master_key(root: str) -> bytes:
    with open(os.path.join(root, "Local State"), "r", encoding="utf-8") as fh:
        state = json.load(fh)
    enc = base64.b64decode(state["os_crypt"]["encrypted_key"])
    if enc.startswith(b"DPAPI"):
        enc = enc[5:]
    return dpapi_unprotect(enc)


def decrypt_value(key: bytes, blob: bytes, host: str) -> str:
    if blob[:3] in (b"v10", b"v11"):
        plain = AESGCM(key).decrypt(blob[3:15], blob[15:], None)
        if host and len(plain) > 32 and plain[:32] == hashlib.sha256(host.encode("utf-8")).digest():
            plain = plain[32:]
        return plain.decode("utf-8", "replace")
    if blob[:3] == b"v20":
        raise RuntimeError("v20(App-Bound) 暂不支持")
    return dpapi_unprotect(blob).decode("utf-8", "replace")


def read_profile(root: str):
    db = os.path.join(root, "Default", "Network", "Cookies")
    if not os.path.exists(db):
        return []
    key = master_key(root)
    con = sqlite3.connect("file:%s?mode=ro" % db.replace("\\", "/"), uri=True)
    con.text_factory = bytes
    try:
        rows = con.execute(
            "SELECT host_key,name,encrypted_value,path,is_secure,is_httponly,expires_utc "
            "FROM cookies WHERE host_key LIKE '%chinatax%'"
        ).fetchall()
    finally:
        con.close()

    out = []
    for host, name, enc, path, secure, http_only, exp in rows:
        host = host.decode()
        name = name.decode()
        try:
            val = decrypt_value(key, enc, host)
        except Exception:  # noqa: BLE001
            continue
        out.append(
            {
                "name": name,
                "value": val,
                "domain": host,
                "path": (path or b"/").decode(),
                "secure": bool(secure),
                "httpOnly": bool(http_only),
                "expires": (exp / 1000000 - 11644473600) if exp else -1,
            }
        )
    return out


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--root", action="append", help="指定 EBWebView 目录，可多次")
    ap.add_argument("--all", action="store_true", help="把找到的所有 profile 都扫一遍合并")
    args = ap.parse_args()

    roots = args.root or DEFAULT_ROOTS
    best = (None, [])
    seen = set()
    merged = []
    for root in roots:
        if not os.path.isdir(root):
            continue
        try:
            cookies = read_profile(root)
        except Exception as exc:  # noqa: BLE001
            sys.stderr.write("读取 %s 失败：%s\n" % (root, exc))
            continue
        names = {c["name"] for c in cookies}
        if not all(k in names for k in REQUIRED):
            continue
        if args.all:
            for c in cookies:
                k = (c["domain"], c["name"])
                if k in seen:
                    continue
                seen.add(k)
                merged.append(c)
        elif len(cookies) > len(best[1]):
            best = (root, cookies)

    cookies = merged if args.all else best[1]
    source = "多个标签页合并" if args.all else (best[0] or "")

    payload = {
        "ok": bool(cookies) and all(any(c["name"] == k for c in cookies) for k in REQUIRED),
        "source": source,
        "reason": "" if cookies else "内置浏览器里没有可用的税局会话",
        "cookies": cookies,
    }
    if not payload["ok"] and cookies:
        missing = [k for k in REQUIRED if not any(c["name"] == k for c in cookies)]
        payload["reason"] = "缺少关键 Cookie：%s" % ", ".join(missing)
    sys.stdout.write(json.dumps(payload, ensure_ascii=False))
    sys.stdout.flush()
    return 0


if __name__ == "__main__":
    sys.exit(main())
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
