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
import stat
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
    # 2026-12-30 后豆包把内置浏览器分区名从 profile_explorer 改为
    # profile_side_explorer / profile_ai_explorer；按 Cookies 最新修改时间选当前活跃分区。
    candidates = []
    for pattern in ("*/profile_explorer", "*/profile_side_explorer", "*/profile_ai_explorer"):
        candidates.extend(base.glob(pattern))
    candidates = [p for p in candidates if (p / "Network" / "Cookies").exists()]
    if not candidates:
        raise SystemExit(f"未找到豆包内置浏览器配置目录：{base}")
    candidates.sort(
        key=lambda p: (p / "Network" / "Cookies").stat().st_mtime,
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
        query = (
            "SELECT host_key,name,encrypted_value,path,is_secure,is_httponly,expires_utc"
            + (",samesite" if has_ss else "")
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
        for raw in rows:
            host_b, name_b, enc, path_b, secure, http_only, exp_utc = raw[:7]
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
            if has_ss and len(raw) > 7 and raw[7] in (1, 2):
                rec["sameSite"] = "Lax" if raw[7] == 1 else "Strict"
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
        fresh_names = {c.get("name") for c in payload["cookies"]}
        old_cookies = slot.get("cookies") if isinstance(slot.get("cookies"), list) else []
        # 浏览器内存态 Cookie 可能尚未落盘；采集到的是子集时保留旧库里同名缺失项，避免把仍有效的登录 Cookie 覆盖丢。
        kept = [c for c in old_cookies if isinstance(c, dict) and c.get("name") not in fresh_names]
        merged = payload["cookies"] + kept

        def _sig(cookies):
            return sorted(
                (
                    str(c.get("name", "")),
                    str(c.get("domain", "")),
                    str(c.get("path", "/")),
                    str(c.get("value", "")),
                    bool(c.get("secure")),
                    bool(c.get("httpOnly")),
                )
                for c in cookies
                if isinstance(c, dict)
            )

        # Cookie 未变化时不刷新 savedAt，避免每 5 分钟都把全部平台重复上云并触发无谓探活。
        if not old_cookies or _sig(old_cookies) != _sig(merged) or not slot.get("savedAt"):
            slot["cookies"] = merged
            slot["savedAt"] = payload["savedAt"]

    was_readonly = out_path.exists() and not (out_path.stat().st_mode & stat.S_IWRITE)
    if was_readonly:
        out_path.chmod(out_path.stat().st_mode | stat.S_IWRITE)
    try:
        out_path.write_text(json.dumps(root_obj, ensure_ascii=False, indent=2), encoding="utf-8")
    finally:
        if was_readonly:
            out_path.chmod(out_path.stat().st_mode & ~stat.S_IWRITE)
    summary = ", ".join(f"{k}={len(v['cookies'])}" for k, v in by_platform.items()) or "无匹配"
    print(f"已同步到本机种子：{out_path}（{summary}）")


if __name__ == "__main__":
    main()
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
