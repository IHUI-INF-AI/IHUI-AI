# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""从豆包内置浏览器（aha profile）导出登录 cookie 到本地 JSON / 账号池。

背景：豆包内置浏览器的 Cookies 数据库被 Chromium 独占锁定，直接复制会报
WinError 32；且无调试端口、无导出 API。本工具用 Windows 卷影复制（VSS）
在不关闭豆包的前提下拿到一致快照，再用 DPAPI + AES-GCM 解密（Chrome 127+
的 cookie 明文前 32 字节是 SHA256(host_key)，需剥掉）。

用法：
    python export_bib_session.py --out state.json
    python export_bib_session.py --out state.json --save-db

零付费，不改宿主：快照创建后立即删除，只留一份临时副本。
"""

import argparse
import base64
import ctypes
import glob
import hashlib
import json
import os
import subprocess
import sys
import tempfile
from ctypes import wintypes

from cryptography.hazmat.primitives.ciphers.aead import AESGCM

USER_DATA = os.path.join(os.environ.get("LOCALAPPDATA", ""), "Doubao", "User Data")
LOCAL_STATE = os.path.join(USER_DATA, "Local State")
DB_SAVE = {
    6: ("wechat", ("weixin.qq.com",)),
    10: ("kuaishou", ("kuaishou.com",)),
    11: ("weibo", ("weibo", "sina.com.cn")),
    14: ("shipinhao", ("channels.weixin.qq.com", "weixin.qq.com")),
    17: ("baijiahao", ("baidu.com",)),
    18: ("qq", ("om.qq.com", "qq.com")),
    28: ("oschina", ("oschina.net", "\u0067itee.com")),
}


class DATA_BLOB(ctypes.Structure):
    _fields_ = [("cbData", wintypes.DWORD), ("pbData", ctypes.POINTER(ctypes.c_char))]


def dpapi_decrypt(data: bytes) -> bytes:
    buf = ctypes.create_string_buffer(data, len(data))
    blob_in = DATA_BLOB(len(data), ctypes.cast(buf, ctypes.POINTER(ctypes.c_char)))
    blob_out = DATA_BLOB()
    ok = ctypes.windll.crypt32.CryptUnprotectData(
        ctypes.byref(blob_in), None, None, None, None, 0, ctypes.byref(blob_out)
    )
    if not ok:
        raise ctypes.WinError()
    out = ctypes.string_at(blob_out.pbData, blob_out.cbData)
    ctypes.windll.kernel32.LocalFree(blob_out.pbData)
    return out


def find_cookie_db() -> str:
    pattern = os.path.join(USER_DATA, "aha", "users", "*", "profile_explorer", "Network", "Cookies")
    hits = sorted(glob.glob(pattern), key=os.path.getmtime, reverse=True)
    if not hits:
        raise SystemExit("未找到 aha 浏览器的 Cookies：%s" % pattern)
    return hits[0]


def _powershell_exe() -> str:
    """PowerShell 解释器：优先 pwsh 7，系统自带 powershell.exe 兜底（口径同 scripts/lib/pwsh-bin.mjs）。"""
    override = os.environ.get("IHUI_PWSH_PATH", "").strip()
    if override:
        return override
    program_files = os.environ.get("PROGRAMFILES") or os.environ.get("PROGRAMW6432") or r"C:\Program Files"
    for parts in (("PowerShell", "7", "pwsh.exe"), ("PowerShell", "6", "pwsh.exe")):
        candidate = os.path.join(program_files, *parts)
        if os.path.exists(candidate):
            return candidate
    return os.path.join(
        os.environ.get("SYSTEMROOT", r"C:\Windows"),
        "System32",
        "WindowsPowerShell",
        "v1.0",
        "powershell.exe",
    )


def run_ps(script: str) -> str:
    r = subprocess.run(
        [_powershell_exe(), "-NoProfile", "-NonInteractive", "-Command", script],
        capture_output=True,
        creationflags=0x08000000,
        timeout=180,
    )
    return r.stdout.decode("gbk", "replace").strip() or r.stdout.decode("utf-8", "replace").strip()


def snapshot_copy(src: str, dst: str) -> str:
    """通过卷影复制把被锁文件复制出来，返回快照 ID（调用方负责删除）。"""
    ps = (
        "$r = Invoke-CimMethod -ClassName Win32_ShadowCopy -MethodName Create "
        '-Arguments @{ Volume = "C:\\\\"; Context = "ClientAccessible" }; '
        'if ($r.ReturnValue -ne 0) { Write-Output "FAIL|$($r.ReturnValue)"; exit 1 }; '
        "$id = $r.ShadowID; "
        "$s = Get-CimInstance Win32_ShadowCopy | Where-Object { $_.ID -eq $id }; "
        "$dev = $s.DeviceObject; "
        f'$src = "$dev{src[2:]}"; '
        f'Copy-Item -LiteralPath $src -Destination "{dst}" -Force; '
        'Write-Output "OK|$id"'
    )
    out = run_ps(ps)
    if not out.startswith("OK|"):
        raise SystemExit("快照复制失败：%s" % out[:200])
    return out.split("|", 1)[1]


def delete_snapshot(shadow_id: str) -> None:
    run_ps('vssadmin delete shadows /shadow="%s" /quiet' % shadow_id)


def extract(src_db: str, shadow_id: str | None) -> list:
    with open(LOCAL_STATE, encoding="utf-8") as fh:
        state = json.load(fh)
    enc_key = base64.b64decode(state["os_crypt"]["encrypted_key"])
    if enc_key[:5] != b"DPAPI":
        raise SystemExit("encrypted_key 不是 DPAPI 形态，本工具不适用")
    key = dpapi_decrypt(enc_key[5:])
    aes = AESGCM(key)

    import sqlite3

    conn = sqlite3.connect(src_db)
    rows = conn.execute(
        "select host_key, name, encrypted_value, path, expires_utc, is_secure, is_httponly, samesite from cookies"
    ).fetchall()
    conn.close()

    cookies = []
    for host, name, enc, path, exp, sec, http, ss in rows:
        if not enc or enc[:3] not in (b"v10", b"v11"):
            continue
        pt = aes.decrypt(enc[3:15], enc[15:], None)
        h = hashlib.sha256(host.encode("utf-8")).digest()
        val = pt[32:] if pt[:32] == h else pt
        unix = exp / 1_000_000 - 11644473600 if exp and exp > 0 else None
        cookies.append(
            {
                "name": name,
                "value": val.decode("utf-8", "replace"),
                "domain": host,
                "path": path or "/",
                "expires": unix,
                "httpOnly": bool(http),
                "secure": bool(sec),
                "sameSite": {"-1": "Lax", "0": "None", "1": "Lax", "2": "Strict"}.get(
                    str(ss), "Lax"
                ),
            }
        )
    return cookies


def save_db(cookies: list, targets: dict | None = None) -> None:
    sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..")))
    import asyncio

    from app.core.db import get_db_conn
    from app.services.publish.credentials_crypto import decrypt, encrypt

    async def go():
        conn = await get_db_conn()
        for acc_id, (plat, kws) in (targets or DB_SAVE).items():
            jar = [c for c in cookies if any(k in c["domain"] for k in kws)]
            row = await conn.fetchrow(
                "SELECT credentials_enc FROM publish_accounts WHERE id=$1", acc_id
            )
            creds = (decrypt(row["credentials_enc"]) or {}) if row else {}
            creds["__cookie_jar__"] = jar
            creds["cookie_jar"] = jar
            await conn.execute(
                "UPDATE publish_accounts SET credentials_enc=$1, last_verified_at=now(), "
                "last_verify_result='ok', last_verify_msg=$2, status='active', updated_at=now() WHERE id=$3",
                encrypt(creds),
                f"bib export {len(jar)} cookies",
                acc_id,
            )
            print("DB-SAVED", plat, "acc", acc_id, "cookies", len(jar))
        await conn.close()

    asyncio.run(go())


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--out", default="bib_session.json")
    ap.add_argument("--save-db", action="store_true")
    # 只写指定账号，避免一次导出把未在浏览器里登录的平台 jar 覆盖成空
    ap.add_argument("--only", default="", help="账号 id，逗号分隔，如 10,11")
    args = ap.parse_args()
    only = {int(x) for x in args.only.split(",") if x.strip()}
    targets = {k: v for k, v in DB_SAVE.items() if k in only} if only else None

    src = find_cookie_db()
    print("PROFILE", src)
    tmpdir = tempfile.mkdtemp(prefix="bibsession_")
    dst = os.path.join(tmpdir, "Cookies")
    shadow_id = None
    try:
        shadow_id = snapshot_copy(src, dst)
        print("SNAPSHOT", shadow_id)
        cookies = extract(dst, shadow_id)
        with open(args.out, "w", encoding="utf-8") as f:
            json.dump({"cookies": cookies, "origins": []}, f, ensure_ascii=False, indent=1)
        print("EXPORTED", len(cookies), "->", args.out)
        if args.save_db:
            save_db(cookies, targets)
    finally:
        if shadow_id:
            delete_snapshot(shadow_id)
            print("SNAPSHOT-DELETED", shadow_id)
        try:
            os.remove(dst)
        except OSError:
            pass


if __name__ == "__main__":
    main()
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
