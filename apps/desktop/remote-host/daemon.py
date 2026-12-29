# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

# 远程被控端后台守护：单实例、无窗口拉起 host.py、退出/崩溃自动重启，按需刷新长效凭据。
# 用独立的 pythonw 运行（不依赖 pwsh），自身只占十几 MB；由开机启动项与每分钟看护任务共同保障存活。
from __future__ import annotations

import ctypes
import json
import os
import shutil
import subprocess
import sys
import time
from datetime import datetime, timezone
from pathlib import Path

import cred_store

HERE = Path(__file__).resolve().parent
REPO = HERE.parents[2]
VENV = HERE / ".venv"
VENV_SITE = VENV / "Lib" / "site-packages"
HOST_PY = HERE / "host.py"
REFRESH_SCRIPT = REPO / "scripts" / "remote-host-refresh-token.mjs"
STATE_DIR = Path.home() / ".ihui"
CRED_FILE = STATE_DIR / "remote-host-cred.json"
LOG_DIR = STATE_DIR / "logs"
LOG_FILE = LOG_DIR / "remote-host.log"
ERR_FILE = LOG_DIR / "remote-host.err.log"
KEEP_FILE = LOG_DIR / "remote-host.daemon.log"
MUTEX_NAME = "IHUI-RemoteHost-Daemon"
REFRESH_AHEAD_MS = 7 * 24 * 60 * 60 * 1000
CREATE_NO_WINDOW = 0x08000000


def now_text() -> str:
    return datetime.now().strftime("%Y-%m-%d %H:%M:%S")


def keep_log(message: str) -> None:
    try:
        LOG_DIR.mkdir(parents=True, exist_ok=True)
        with open(KEEP_FILE, "a", encoding="utf-8") as fh:
            fh.write(f"{now_text()} [daemon] {message}\n")
    except OSError:
        pass


def read_cred() -> dict | None:
    try:
        if cred_store.migrate_plaintext(CRED_FILE) == "migrated":
            keep_log("旧明文凭据已迁移为 Windows DPAPI 密文")
    except Exception as exc:  # noqa: BLE001
        keep_log(f"凭据加密迁移失败：{type(exc).__name__}")
    return cred_store.load_cred(CRED_FILE)


def resolve_node() -> str | None:
    candidates = [
        Path(os.environ.get("ProgramFiles", r"C:\Program Files")) / "nodejs" / "node.exe",
        Path(os.environ.get("LOCALAPPDATA", "")) / "Programs" / "nodejs" / "node.exe",
    ]
    for candidate in candidates:
        if candidate.is_file():
            return str(candidate)
    return shutil.which("node")


def refresh_host_token(reason: str) -> bool:
    node = resolve_node()
    if not node or not REFRESH_SCRIPT.is_file():
        keep_log(f"无法刷新主机凭据（缺少 node 或刷新脚本），原因：{reason}")
        return False
    try:
        proc = subprocess.run(
            [node, str(REFRESH_SCRIPT)],
            cwd=str(REPO),
            capture_output=True,
            text=True,
            timeout=90,
            creationflags=CREATE_NO_WINDOW,
        )
        detail = " | ".join(
            line.strip() for line in ((proc.stdout or "") + "\n" + (proc.stderr or "")).splitlines() if line.strip()
        )
        keep_log(f"刷新主机凭据（{reason}）rc={proc.returncode}：{detail[:300]}")
        return proc.returncode == 0
    except Exception as exc:  # noqa: BLE001
        keep_log(f"刷新主机凭据异常（{reason}）：{exc}")
        return False


def ensure_token_fresh(cred: dict | None, force: bool = False) -> dict | None:
    if not cred or not cred.get("hostTokenMode"):
        return cred
    expires_at = 0
    try:
        expires_at = int(cred.get("hostTokenExpiresAt") or 0)
    except (TypeError, ValueError):
        expires_at = 0
    now_ms = int(time.time() * 1000)
    if not force and cred.get("hostToken") and expires_at > now_ms + REFRESH_AHEAD_MS:
        return cred
    if not refresh_host_token("到期前检查" if not force else "被控端退出后刷新"):
        return cred
    return read_cred() or cred


def resolve_base_pythonw() -> str:
    cfg = VENV / "pyvenv.cfg"
    if cfg.is_file():
        for line in cfg.read_text(encoding="utf-8", errors="ignore").splitlines():
            if line.lower().replace(" ", "").startswith("home="):
                home = line.split("=", 1)[1].strip()
                candidate = Path(home) / "pythonw.exe"
                if candidate.is_file():
                    return str(candidate)
    return str(VENV / "Scripts" / "pythonw.exe")


def write_pid_file() -> None:
    try:
        LOG_DIR.mkdir(parents=True, exist_ok=True)
        (LOG_DIR / "remote-host-daemon.pid").write_text(str(os.getpid()), encoding="utf-8")
    except OSError:
        pass


def kill_orphan_hosts() -> None:
    try:
        if str(VENV_SITE) not in sys.path:
            sys.path.insert(0, str(VENV_SITE))
        import psutil  # type: ignore

        me = os.getpid()
        for proc in psutil.process_iter(["pid", "name", "cmdline"]):
            try:
                if proc.info["pid"] == me:
                    continue
                name = (proc.info.get("name") or "").lower()
                if name not in ("pythonw.exe", "python.exe"):
                    continue
                cmd = " ".join(proc.info.get("cmdline") or [])
                if str(HOST_PY) in cmd:
                    proc.terminate()
                    try:
                        proc.wait(timeout=3)
                    except Exception:  # noqa: BLE001
                        proc.kill()
            except Exception:  # noqa: BLE001
                continue
    except Exception as exc:  # noqa: BLE001
        keep_log(f"清理遗留被控端失败：{exc}")


def rotate_log_if_needed() -> None:
    try:
        if LOG_FILE.is_file() and LOG_FILE.stat().st_size > 10 * 1024 * 1024:
            LOG_FILE.replace(Path(str(LOG_FILE) + ".1"))
    except OSError:
        pass


def resolve_power_config(cred: dict | None) -> dict[str, str]:
    """远程电源与防休眠配置：默认全部关闭/仅远控中保持在线，兼容旧 noPower 字段。"""
    data = cred if isinstance(cred, dict) else {}
    mode = str(data.get("powerMode") or "").strip().lower()
    if mode not in ("off", "simulate", "live"):
        mode = "off"
    if data.get("noPower") is True and not data.get("powerMode"):
        mode = "off"
    anti_sleep = str(data.get("antiSleepPolicy") or "during_remote").strip().lower()
    if anti_sleep not in ("during_remote", "always", "off"):
        anti_sleep = "during_remote"
    keep_display = "1" if data.get("keepDisplayAwake") is True else "0"
    return {"mode": mode, "antiSleepPolicy": anti_sleep, "keepDisplayAwake": keep_display}


def build_host_command(cred: dict | None) -> tuple[list[str], dict[str, str]]:
    pythonw = resolve_base_pythonw()
    device_id = (os.environ.get("COMPUTERNAME", "windows").lower()) + "-desktop"
    name = f"{os.environ.get('COMPUTERNAME', 'Windows')} 桌面"
    cmd = [
        pythonw,
        str(HOST_PY),
        "--api",
        "https://fast.aizhs.top:8443,https://api.aizhs.top",
        "--ws",
        "wss://fast.aizhs.top:8443,wss://api.aizhs.top",
        "--fps",
        "30",
        "--bitrate",
        "8",
        "--lanes",
        "3",
        "--name",
        name,
        "--device-id",
        device_id,
    ]
    env = dict(os.environ)
    if VENV_SITE.is_dir():
        env["PYTHONPATH"] = str(VENV_SITE) + (os.pathsep + env["PYTHONPATH"] if env.get("PYTHONPATH") else "")
    env["VIRTUAL_ENV"] = str(VENV)
    env["PYTHONIOENCODING"] = "utf-8"
    host_token_mode = bool(cred and cred.get("hostTokenMode"))
    if host_token_mode:
        cmd += ["--host-token-file", str(CRED_FILE)]
        env["IHUI_REMOTE_ACCOUNT"] = ""
        env["IHUI_REMOTE_PASSWORD"] = ""
    elif cred and cred.get("account") and cred.get("password"):
        env["IHUI_REMOTE_ACCOUNT"] = str(cred["account"])
        env["IHUI_REMOTE_PASSWORD"] = str(cred["password"])
    else:
        env["IHUI_REMOTE_ACCOUNT"] = ""
        env["IHUI_REMOTE_PASSWORD"] = ""
    power = resolve_power_config(cred)
    env["IHUI_REMOTE_POWER_MODE"] = power["mode"]
    env["IHUI_REMOTE_NO_POWER"] = "1" if power["mode"] == "off" else ""
    env["IHUI_REMOTE_ANTI_SLEEP_POLICY"] = power["antiSleepPolicy"]
    env["IHUI_REMOTE_KEEP_DISPLAY"] = power["keepDisplayAwake"]
    return cmd, env


def run_daemon() -> int:
    cred = read_cred()
    if not cred or (
        not cred.get("hostTokenMode") and not (cred.get("account") and cred.get("password"))
    ):
        message = f"凭据文件不存在或格式错误：{CRED_FILE}（先完成一次配置）"
        try:
            ERR_FILE.write_text(message, encoding="utf-8")
        except OSError:
            pass
        keep_log(message)
        return 2
    if not (VENV / "Scripts" / "pythonw.exe").is_file() and not resolve_base_pythonw():
        keep_log(f"找不到被控端运行环境：{VENV}")
        return 2

    write_pid_file()
    keep_log(f"守护启动 pid={os.getpid()}")
    kill_orphan_hosts()
    cred = ensure_token_fresh(cred)
    backoff = 3
    heartbeat_file = STATE_DIR / "remote-host.heartbeat"
    while True:
        started_at = time.time()
        proc = None
        try:
            rotate_log_if_needed()
            cmd, env = build_host_command(cred)
            LOG_DIR.mkdir(parents=True, exist_ok=True)
            try:
                heartbeat_file.unlink()
            except OSError:
                pass
            with open(LOG_FILE, "a", encoding="utf-8", errors="ignore") as out_fh, open(
                ERR_FILE, "a", encoding="utf-8", errors="ignore"
            ) as err_fh:
                proc = subprocess.Popen(
                    cmd,
                    cwd=str(HERE),
                    env=env,
                    stdin=subprocess.DEVNULL,
                    stdout=out_fh,
                    stderr=err_fh,
                    creationflags=CREATE_NO_WINDOW,
                )
                keep_log(f"启动被控端 pid={proc.pid} deviceId={(os.environ.get('COMPUTERNAME', 'windows').lower())}-desktop")
                # 2026-12-29 实修：不再无限期阻塞在 proc.wait()。旧实现遇到被控端
                # 卡死在 DXGI 原生调用/僵尸进程时，四分钟都感知不到退出，控制端只能干等。
                # 现在每秒检查独立心跳文件（主事件循环每秒续写），25 秒没更新直接硬杀重启。
                last_check = 0.0
                code = None
                while True:
                    rc = proc.poll()
                    if rc is not None:
                        code = rc
                        break
                    now_mono = time.monotonic()
                    if now_mono - last_check >= 1.0:
                        last_check = now_mono
                        try:
                            hb_mtime = heartbeat_file.stat().st_mtime
                        except OSError:
                            hb_mtime = 0.0
                        hb_age = (time.time() - hb_mtime) if hb_mtime > 0 else (time.time() - started_at)
                        # 启动宽限 120 秒：主连接冷启动/隧道抖动时可能 20-40 秒才拿到 host_ready，
                        # 主循环心跳任务在握手完成后才开始写；这段窗口内不能按“卡死”误杀新进程。
                        if time.time() - started_at > 120.0 and hb_age > 25.0:
                            keep_log(
                                f"被控端 pid={proc.pid} 心跳文件已 {int(hb_age)} 秒未更新（主循环卡死），强制结束并重启"
                            )
                            try:
                                proc.kill()
                            except Exception as exc:  # noqa: BLE001
                                keep_log(f"硬杀被控端 pid={proc.pid} 失败：{exc}")
                            try:
                                proc.wait(timeout=5)
                            except Exception:  # noqa: BLE001
                                pass
                            code = -9
                            break
                    time.sleep(0.5)
            keep_log(f"被控端退出 code={code}，准备重启")
            if cred and cred.get("hostTokenMode") and code in (1, 2, 3):
                prev_token = cred.get("hostToken")
                fresh = ensure_token_fresh(cred, force=(code == 3))
                cred = fresh or cred
                if not fresh or fresh.get("hostToken") == prev_token:
                    time.sleep(30)
            if code in (75, -9):
                # 内部看门狗/心跳看护触发的主动重启：立即拉起，不等待长退避
                backoff = 1
            elif time.time() - started_at > 300:
                backoff = 3
        except Exception as exc:  # noqa: BLE001
            keep_log(f"启动/看护失败：{exc}")
            if proc is not None and proc.poll() is None:
                try:
                    proc.kill()
                except Exception:  # noqa: BLE001
                    pass
        time.sleep(backoff)
        backoff = min(backoff * 2, 8)


def main() -> int:
    if sys.platform != "win32":
        return 2
    kernel32 = ctypes.windll.kernel32
    kernel32.SetLastError(0)
    mutex = kernel32.CreateMutexW(None, False, MUTEX_NAME)
    if not mutex:
        keep_log("创建单实例互斥量失败")
        return 2
    if kernel32.GetLastError() == 183:  # ERROR_ALREADY_EXISTS
        kernel32.CloseHandle(mutex)
        return 0
    try:
        return run_daemon()
    finally:
        kernel32.CloseHandle(mutex)


if __name__ == "__main__":
    raise SystemExit(main())
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
