# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
"""[IHUI-AI-PROVENANCE]
远程被控端凭据安全存储（RP-62）：Windows DPAPI 当前用户加密 + 仅当前用户 ACL。

- 文件格式仍为 remote-host-cred.json，兼容旧明文格式（读取时自动解密/识别）。
- 新写入一律为 DPAPI 密文信封 {"dpapi": 1, "data": "<base64>"}，token/密码不经命令行参数。
- CLI：--write-stdin（标准输入 JSON 写入密文）、--read（仅输出键名/状态，不打印值）、--migrate（明文迁密文）。
"""
from __future__ import annotations

import base64
import ctypes
import getpass
import json
import os
import subprocess
import sys
import tempfile
from ctypes import wintypes
from pathlib import Path

STATE_DIR = Path.home() / ".ihui"
DEFAULT_CRED_FILE = STATE_DIR / "remote-host-cred.json"
CRYPTPROTECT_UI_FORBIDDEN = 0x1


class DATA_BLOB(ctypes.Structure):
    _fields_ = [("cbData", wintypes.DWORD), ("pbData", ctypes.POINTER(ctypes.c_char))]


def _make_blob(data: bytes):
    buf = ctypes.create_string_buffer(data, len(data))
    blob = DATA_BLOB(len(data), ctypes.cast(buf, ctypes.POINTER(ctypes.c_char)))
    return blob, buf


def _dpapi_call(func_name: str, data: bytes) -> bytes:
    if os.name != "nt":
        raise RuntimeError("DPAPI 仅在 Windows 上可用")
    crypt32 = ctypes.windll.crypt32
    kernel32 = ctypes.windll.kernel32
    func = getattr(crypt32, func_name)
    in_blob, _in_buf = _make_blob(data)
    out_blob = DATA_BLOB()
    ok = func(
        ctypes.byref(in_blob),
        None,
        None,
        None,
        None,
        CRYPTPROTECT_UI_FORBIDDEN,
        ctypes.byref(out_blob),
    )
    if not ok:
        raise OSError("DPAPI 调用失败")
    try:
        return ctypes.string_at(out_blob.pbData, out_blob.cbData)
    finally:
        try:
            kernel32.LocalFree(out_blob.pbData)
        except Exception:  # noqa: BLE001
            pass


def protect_bytes(plain: bytes) -> bytes:
    return _dpapi_call("CryptProtectData", plain)


def unprotect_bytes(cipher: bytes) -> bytes:
    return _dpapi_call("CryptUnprotectData", cipher)


def is_encrypted(payload: object) -> bool:
    return isinstance(payload, dict) and payload.get("dpapi") == 1 and isinstance(payload.get("data"), str)


def encrypt_cred_dict(cred: dict) -> dict:
    raw = json.dumps(cred, ensure_ascii=False).encode("utf-8")
    return {"dpapi": 1, "data": base64.b64encode(protect_bytes(raw)).decode("ascii")}


def decrypt_envelope(envelope: dict) -> dict:
    raw = unprotect_bytes(base64.b64decode(str(envelope.get("data") or "")))
    data = json.loads(raw.decode("utf-8"))
    if not isinstance(data, dict):
        raise ValueError("凭据内容格式错误")
    return data


def _restrict_acl(path: Path) -> None:
    if os.name != "nt":
        return
    user = os.environ.get("USERNAME") or getpass.getuser()
    if not user:
        return
    try:
        subprocess.run(
            ["icacls", str(path), "/inheritance:r", "/grant:r", f"{user}:(R,W)"],
            check=False,
            capture_output=True,
            creationflags=0x08000000,
        )
    except Exception:  # noqa: BLE001
        pass


def load_cred(path: str | Path = DEFAULT_CRED_FILE) -> dict | None:
    """读取凭据：自动识别并解密 DPAPI 信封，兼容旧明文。失败返回 None，不打印内容。"""
    p = Path(path)
    try:
        payload = json.loads(p.read_text(encoding="utf-8"))
    except Exception:  # noqa: BLE001
        return None
    if is_encrypted(payload):
        try:
            decrypted = decrypt_envelope(payload)
            return decrypted if isinstance(decrypted, dict) else None
        except Exception:  # noqa: BLE001
            return None
    return payload if isinstance(payload, dict) else None


def save_cred(cred: dict, path: str | Path = DEFAULT_CRED_FILE) -> None:
    """原子写入 DPAPI 密文；仅当前用户 ACL。"""
    p = Path(path)
    p.parent.mkdir(parents=True, exist_ok=True)
    envelope = encrypt_cred_dict(cred) if os.name == "nt" else cred
    text = json.dumps(envelope, ensure_ascii=False)
    fd, tmp_name = tempfile.mkstemp(prefix=".remote-host-cred-", suffix=".tmp", dir=str(p.parent))
    try:
        with os.fdopen(fd, "w", encoding="utf-8") as fh:
            fh.write(text)
        try:
            os.replace(tmp_name, p)
        except OSError:
            # 目标被占用时退化为直接写入（不创建备份文件）
            try:
                os.unlink(tmp_name)
            except OSError:
                pass
            p.write_text(text, encoding="utf-8")
        _restrict_acl(p)
        if os.path.exists(tmp_name):
            try:
                os.unlink(tmp_name)
            except OSError:
                pass
    except Exception:
        try:
            os.unlink(tmp_name)
        except OSError:
            pass
        raise


def migrate_plaintext(path: str | Path = DEFAULT_CRED_FILE) -> str:
    """旧明文凭据在线迁为 DPAPI 密文；返回状态文本（不含凭据本体）。"""
    p = Path(path)
    if not p.is_file():
        return "missing"
    try:
        payload = json.loads(p.read_text(encoding="utf-8"))
    except Exception:  # noqa: BLE001
        return "unreadable"
    if is_encrypted(payload):
        return "already_encrypted"
    if not isinstance(payload, dict):
        return "unreadable"
    if os.name != "nt":
        return "skipped_non_windows"
    save_cred(payload, p)
    return "migrated"


def main(argv: list[str]) -> int:
    action = argv[1] if len(argv) > 1 else ""
    path = DEFAULT_CRED_FILE
    if "--path" in argv:
        try:
            path = Path(argv[argv.index("--path") + 1])
        except Exception:  # noqa: BLE001
            print("路径参数错误", file=sys.stderr)
            return 2
    if action == "--write-stdin":
        try:
            data = json.loads(sys.stdin.read())
            if not isinstance(data, dict):
                raise ValueError("需要 JSON 对象")
            save_cred(data, path)
        except Exception as exc:  # noqa: BLE001
            print(f"写入凭据失败：{type(exc).__name__}", file=sys.stderr)
            return 1
        print("credential_written")
        return 0
    if action == "--migrate":
        print(migrate_plaintext(path))
        return 0
    if action == "--read":
        cred = load_cred(path)
        if cred is None:
            print("credential_missing_or_unreadable")
            return 1
        # 只输出键名与不含敏感值的开关，绝不输出 token/密码
        summary = {
            "present": True,
            "keys": sorted(cred.keys()),
            "hostTokenMode": bool(cred.get("hostTokenMode")),
            "powerMode": str(cred.get("powerMode") or "off"),
            "hasHostToken": bool(str(cred.get("hostToken") or "").strip()),
            "hostTokenExpiresAt": int(cred.get("hostTokenExpiresAt") or 0),
        }
        print(json.dumps(summary, ensure_ascii=False))
        return 0
    if action == "--summary-json":
        cred = load_cred(path) or {}
        summary = {
            "present": bool(cred),
            "hostTokenMode": bool(cred.get("hostTokenMode")),
            "powerMode": str(cred.get("powerMode") or "off"),
            "antiSleepPolicy": str(cred.get("antiSleepPolicy") or "during_remote"),
            "keepDisplayAwake": cred.get("keepDisplayAwake") is True,
            "hasPowerMode": "powerMode" in cred,
            "hasHostToken": bool(str(cred.get("hostToken") or "").strip()),
            "hostTokenExpiresAt": int(cred.get("hostTokenExpiresAt") or 0),
        }
        print(json.dumps(summary, ensure_ascii=False))
        return 0
    if action == "--merge-stdin":
        try:
            patch = json.loads(sys.stdin.read())
            if not isinstance(patch, dict):
                raise ValueError("需要 JSON 对象")
            existing = load_cred(path) or {}
            merged = dict(existing)
            for key in patch.get("_remove") or []:
                if isinstance(key, str):
                    merged.pop(key, None)
            for key, value in patch.items():
                if key != "_remove":
                    merged[key] = value
            save_cred(merged, path)
        except Exception as exc:  # noqa: BLE001
            print(f"合并写入凭据失败：{type(exc).__name__}", file=sys.stderr)
            return 1
        print("credential_merged")
        return 0
    print("用法：cred_store.py --write-stdin|--merge-stdin|--read|--summary-json|--migrate [--path 文件]", file=sys.stderr)
    return 2


if __name__ == "__main__":
    raise SystemExit(main(sys.argv))