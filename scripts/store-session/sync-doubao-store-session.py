#!/usr/bin/env python
# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

# -*- coding: utf-8 -*-
"""把豆包内置浏览器已登录的程序发布平台会话，同步进智汇AI桌面端种子。

用途：用户在豆包内置浏览器里扫码登录了支付宝开放平台等后台，但桌面端保活窗
不知道这份登录态。本脚本只读快照 + 本机 DPAPI/AES-GCM 解密，把对应平台的
Cookie 写入桌面端 `store-sessions.json` 种子；不打印 Cookie 值、不改源库。
"""
import argparse
import importlib.util
import json
import os
import re
import shutil
import sqlite3
import subprocess
import sys
import tempfile
import time
from pathlib import Path


def _ensure_crypto():
    try:
        import cryptography  # noqa: F401
        return
    except ImportError:
        pass
    repo = Path(__file__).resolve().parents[2]
    candidates = [
        repo / "apps" / "ai-service" / ".venv" / "Scripts" / "python.exe",
        repo / "apps" / "ai-service" / ".venv" / "bin" / "python",
    ]
    if not os.environ.get("_IHUI_SYNC_REEXEC"):
        for exe in candidates:
            if exe.is_file():
                env = dict(os.environ)
                env["_IHUI_SYNC_REEXEC"] = "1"
                os.execve(str(exe), [str(exe), str(Path(__file__).resolve()), *sys.argv[1:]], env)
    for candidate in (
        repo / "apps" / "ai-service" / ".venv" / "Lib" / "site-packages",
        repo / "apps" / "ai-service" / ".venv" / "lib" / "site-packages",
    ):
        if candidate.is_dir():
            sys.path.insert(0, str(candidate))
            return


_ensure_crypto()


def _load_decrypt_module(repo: Path):
    helper = repo / "scripts" / "tax-session" / "read-builtin-cookies.py"
    spec = importlib.util.spec_from_file_location("_ihui_builtin_cookies", helper)
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


def _find_doubao_profile() -> Path:
    local = os.environ.get("LOCALAPPDATA") or str(Path.home() / "AppData" / "Local")
    base = Path(local) / "Doubao" / "User Data" / "aha" / "users"
    candidates = list(base.glob("*/profile_explorer"))
    if not candidates:
        raise SystemExit(f"未找到豆包内置浏览器配置目录：{base}")
    candidates.sort(
        key=lambda p: (p / "Network" / "Cookies").stat().st_mtime
        if (p / "Network" / "Cookies").exists()
        else 0,
        reverse=True,
    )
    return candidates[0]


def _snapshot_db(source: Path, out: Path) -> None:
    repo = Path(__file__).resolve().parents[2]
    ps1 = repo / "scripts" / "lib" / "doubao-cookie-snapshot.ps1"
    try:
        kwargs = {"creationflags": 0x08000000} if os.name == "nt" else {}
        proc = subprocess.run(
            [
                "powershell",
                "-NoProfile",
                "-ExecutionPolicy",
                "Bypass",
                "-File",
                str(ps1),
                "-SourcePath",
                str(source),
                "-OutPath",
                str(out),
            ],
            capture_output=True,
            text=True,
            timeout=30,
            **kwargs,
        )
        if proc.returncode == 0 and out.exists() and out.stat().st_size > 0:
            return
    except Exception:
        pass
    shutil.copy2(source, out)


def _root_domain(host: str) -> str:
    host = host.strip().lower().strip(".")
    parts = [p for p in host.split(".") if p]
    if len(parts) <= 2:
        return ".".join(parts)
    two = ".".join(parts[-2:])
    if two in ("com.cn", "com.hk", "com.tw", "co.uk", "co.jp", "com.au", "com.sg"):
        return ".".join(parts[-3:])
    return two


def _platform_domains(repo: Path):
    text = (repo / "packages" / "shared" / "src" / "constants" / "store-platforms.ts").read_text(
        encoding="utf-8"
    )
    out = {}
    for m in re.finditer(
        r"providerCode:\s*'([^']+)'[\s\S]*?loginUrl:\s*'https?://([^'/]+)", text
    ):
        code, host = m.group(1), m.group(2)
        out[code] = _root_domain(host)
    return out


def _seed_path(argv_out: str | None) -> Path:
    if argv_out:
        return Path(argv_out)
    env = os.environ.get("IHUI_SECRET_DIR")
    if env and Path(env).is_dir():
        return Path(env) / "store-sessions.json"
    for drive in ("F", "D", "E"):
        p = Path(f"{drive}:\\BaiduSyncdisk\\密钥")
        if p.is_dir():
            return p / "store-sessions.json"
    local = os.environ.get("LOCALAPPDATA") or str(Path.home() / "AppData" / "Local")
    return Path(local) / "com.ihui.desktop" / "store-sessions.json"


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--platform", action="append", help="平台码，可重复；默认全部")
    ap.add_argument("--profile-dir", help="指定豆包内置浏览器 profile_explorer 目录")
    ap.add_argument("--out", help="指定 store-sessions.json 输出路径")
    args = ap.parse_args()

    repo = Path(__file__).resolve().parents[2]
    profile = Path(args.profile_dir) if args.profile_dir else _find_doubao_profile()
    cookies_db = profile / "Network" / "Cookies"
    if not cookies_db.exists():
        raise SystemExit(f"未找到 Cookie 数据库：{cookies_db}")

    state_root = profile
    while state_root != state_root.parent and not (state_root / "Local State").exists():
        state_root = state_root.parent
    if not (state_root / "Local State").exists():
        raise SystemExit("未找到豆包浏览器主密钥文件 Local State")

    helper = _load_decrypt_module(repo)
    key = helper.master_key(str(state_root))
    domains = _platform_domains(repo)
    wanted = args.platform or list(domains.keys())

    tmp_fd, tmp_name = tempfile.mkstemp(prefix="ihui-doubao-cookies-", suffix=".db")
    os.close(tmp_fd)
    snap = Path(tmp_name)
    try:
        _snapshot_db(cookies_db, snap)
        con = sqlite3.connect(str(snap))
        con.text_factory = bytes
        cols = {r[1] for r in con.execute("PRAGMA table_info(cookies)").fetchall()}
        has_ss = "samesite" in cols
        extra = []
        if has_ss:
            extra.append("samesite")
        for optional in ("creation_utc", "last_update_utc", "top_frame_site_key"):
            if optional in cols:
                extra.append(optional)
        query = (
            "SELECT host_key,name,encrypted_value,path,is_secure,is_httponly,expires_utc"
            + "".join(f",{c}" for c in extra)
            + " FROM cookies"
        )
        rows = con.execute(query).fetchall()
        con.close()
    finally:
        try:
            snap.unlink()
        except OSError:
            pass

    now = int(time.time())
    by_platform = {}
    for code in wanted:
        root = domains.get(code)
        if not root:
            continue
        matched = []
        dedup = {}
        for raw in rows:
            host_b, name_b, enc, path_b, secure, http_only, exp_utc = raw[:7]
            vals = dict(zip(extra, raw[7:]))
            host = host_b.decode("utf-8", "replace")
            host_clean = host.lstrip(".").lower()
            if not (host_clean == root or host_clean.endswith("." + root)):
                continue
            name = name_b.decode("utf-8", "replace")
            if not name:
                continue
            try:
                value = helper.decrypt_value(key, enc, host)
            except Exception:
                continue
            rec = {
                "name": name,
                "value": value,
                "domain": host,
                "path": (path_b or b"/").decode("utf-8", "replace"),
                "secure": bool(secure),
                "httpOnly": bool(http_only),
            }
            if exp_utc:
                exp = int(exp_utc / 1000000 - 11644473600)
                if exp > 0:
                    rec["expires"] = exp
            ss = vals.get("samesite")
            if has_ss and isinstance(ss, (int, bytes)) and ss in (1, 2):
                rec["sameSite"] = "Lax" if ss == 1 else "Strict"
            # 登录瞬间浏览器库里可能同时残留旧、新两枚同三元组会话票；只保留最新创建的一枚，
            # 否则补种时后写覆盖先写，会把刚扫码拿到的新票顶回旧票。
            create_utc = vals.get("creation_utc") or 0
            update_utc = vals.get("last_update_utc") or 0
            top_frame = vals.get("top_frame_site_key") or b""
            if isinstance(top_frame, bytes):
                top_frame = top_frame.decode("utf-8", "replace")
            key3 = (host.lower(), name, rec["path"], str(top_frame))
            freshness = (int(create_utc or 0), int(update_utc or 0))
            prev = dedup.get(key3)
            if prev is None or freshness >= prev[0]:
                dedup[key3] = (freshness, rec)
        for _fresh, rec in sorted(dedup.values(), key=lambda x: x[0]):
            matched.append(rec)
        if matched:
            by_platform[code] = {"cookieDomain": root, "cookies": matched, "savedAt": now}

    out_path = _seed_path(args.out)
    out_path.parent.mkdir(parents=True, exist_ok=True)
    root_obj = {}
    if out_path.exists():
        try:
            root_obj = json.loads(out_path.read_text(encoding="utf-8"))
        except Exception:
            root_obj = {}
    if not isinstance(root_obj, dict):
        root_obj = {}
    systems = root_obj.get("systems")
    if not isinstance(systems, dict):
        systems = {}
        root_obj["systems"] = systems
    for code, payload in by_platform.items():
        slot = systems.get(code)
        if not isinstance(slot, dict):
            slot = {}
            systems[code] = slot
        slot["cookieDomain"] = payload["cookieDomain"]
        slot["cookies"] = payload["cookies"]
        slot["savedAt"] = payload["savedAt"]

    out_path.write_text(json.dumps(root_obj, ensure_ascii=False, indent=2), encoding="utf-8")
    summary = ", ".join(f"{k}={len(v['cookies'])}" for k, v in by_platform.items()) or "无匹配"
    print(f"已同步到本机种子：{out_path}（{summary}）")


if __name__ == "__main__":
    main()
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
