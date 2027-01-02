"""智汇AI 网络加速外部守护（计划任务 IHUI-NetAccel-Autostart）。

部署位置：C:\\ProgramData\\ihui-net-accel\\ihui_netaccel_launcher.pyw
任务动作：pythonw.exe 本脚本（登录触发，每 5 分钟重复触发兜底：脚本若被结束会在下个
触发点自动拉起；MultipleInstances=IgnoreNew 保证单实例）。

为什么必须有这个独立进程（2027-01-02 根治）：
网络加速内核 mihomo 是桌面客户端的子进程，系统代理固定指向 127.0.0.1:17890。
客户端被强杀/崩溃时，进程内的守护线程跟着消失，系统代理却还留在死端口上 —— 浏览器、
豆包、命令行整机断网。2027-01-02 就因此全机断网约 50 分钟。
本守护独立于客户端进程，每 3 秒巡检：
  1) 客户端不在 → 拉起客户端（--broker 隐藏待命）；
  2) 系统代理仍指向 127.0.0.1:17890 但端口不通超过宽限（8 秒）→ 按客户端写下的
     proxy-backup.json 还原系统代理并通知 WinINet 立即生效，先把上网救回来；
     加速链路恢复后客户端会自己把系统代理重新接上；
  3) 不注入任何环境变量：旧版曾注入 IHUI_FEED_URL=http://127.0.0.1:9/... 禁用更新，
     导致客户端长期卡在 1.47.1 拿不到修复（更新检查全部 502）。
"""

import ctypes
import json
import os
import socket
import subprocess
import sys
import time
import winreg

ROOT = "C:\\Users\\admin\\AppData\\Local\\Programs\\\u667a\u6c47AI"
LOG = "C:\\ProgramData\\ihui-net-accel\\autostart.log"
DATA = "C:\\Users\\admin\\AppData\\Local\\IHUI\\net-accel"
INET_KEY = r"Software\Microsoft\Windows\CurrentVersion\Internet Settings"
PROXY_PORT = 17890
PROXY_MARK = "127.0.0.1:%d" % PROXY_PORT
GRACE_SECS = 8  # 端口不通持续这么久才撤系统代理，避开客户端正常的启停瞬间
PY_FLAGS = 0x08000000  # CREATE_NO_WINDOW for tasklist
SPAWN_FLAGS = 0x00000008 | 0x00000200  # DETACHED_PROCESS | CREATE_NEW_PROCESS_GROUP


def log(msg):
    try:
        with open(LOG, "a", encoding="utf-8") as f:
            f.write("[" + time.strftime("%Y-%m-%d %H:%M:%S") + "] " + msg + "\n")
    except Exception:
        pass


def rotate_log():
    try:
        if os.path.getsize(LOG) > 1500000:
            os.replace(LOG, LOG + ".old")
    except Exception:
        pass


def app_running():
    try:
        out = subprocess.run(
            ["tasklist", "/FI", "IMAGENAME eq ihui-app.exe", "/NH"],
            capture_output=True, text=True, creationflags=PY_FLAGS, timeout=15
        ).stdout
        return "ihui-app.exe" in out.lower()
    except Exception:
        return False


def spawn_app():
    exe = os.path.join(ROOT, "\u667a\u6c47AI.exe")
    if not os.path.exists(exe):
        log("launcher missing: " + exe)
        return False
    env = os.environ.copy()
    env.pop("IHUI_FEED_URL", None)  # 不再禁用更新
    subprocess.Popen(
        [exe, "--broker"], cwd=ROOT, env=env, close_fds=True,
        creationflags=SPAWN_FLAGS
    )
    log("app launch requested (--broker)")
    return True


def port_open(port):
    try:
        with socket.create_connection(("127.0.0.1", port), timeout=0.8):
            return True
    except Exception:
        return False


def _read_inet():
    try:
        with winreg.OpenKey(winreg.HKEY_CURRENT_USER, INET_KEY) as k:
            def g(name):
                try:
                    v, _ = winreg.QueryValueEx(k, name)
                    return v
                except Exception:
                    return ""
            return {
                "enable": int(g("ProxyEnable") or 0),
                "server": str(g("ProxyServer") or ""),
                "over": str(g("ProxyOverride") or ""),
                "pac": str(g("AutoConfigURL") or ""),
            }
    except Exception:
        return {"enable": 0, "server": "", "over": "", "pac": ""}


def _notify_wininet():
    try:
        wininet = ctypes.windll.wininet
        wininet.InternetSetOptionW(0, 39, 0, 0)  # SETTINGS_CHANGED
        wininet.InternetSetOptionW(0, 37, 0, 0)  # REFRESH
    except Exception:
        pass


def _write_values(enable, server, over, pac):
    with winreg.OpenKey(winreg.HKEY_CURRENT_USER, INET_KEY, 0,
                        winreg.KEY_READ | winreg.KEY_WRITE) as k:
        winreg.SetValueEx(k, "ProxyEnable", 0, winreg.REG_DWORD, int(enable))
        if server:
            winreg.SetValueEx(k, "ProxyServer", 0, winreg.REG_SZ, server)
        else:
            try:
                winreg.DeleteValue(k, "ProxyServer")
            except FileNotFoundError:
                pass
        for name, val in (("ProxyOverride", over), ("AutoConfigURL", pac)):
            if val:
                winreg.SetValueEx(k, name, 0, winreg.REG_SZ, val)
            else:
                try:
                    winreg.DeleteValue(k, name)
                except FileNotFoundError:
                    pass
    _notify_wininet()


def proxy_is_ours():
    b = _read_inet()
    return b["enable"] == 1 and PROXY_MARK in b["server"]


def restore_system_proxy():
    """与客户端 net_accel.rs 的 restore_system_proxy 同一口径：按备份还原并删备份。"""
    backup_path = os.path.join(DATA, "proxy-backup.json")
    backup = None
    try:
        with open(backup_path, "r", encoding="utf-8") as f:
            backup = json.load(f)
    except Exception:
        backup = None
    if backup is not None:
        enable = int(backup.get("enable", 0) or 0)
        server = str(backup.get("server", "") or "")
        over = str(backup.get("over", "") or "")
        pac = str(backup.get("pac", "") or "")
        if PROXY_MARK in server:  # 历史脏备份绝不能再指回死端口
            _write_values(0, "", over, pac)
        else:
            _write_values(enable, server, over, pac)
        try:
            os.remove(backup_path)
        except Exception:
            pass
    else:
        now = _read_inet()
        if PROXY_MARK in now["server"]:
            _write_values(0, "", now["over"], now["pac"])


def main():
    rotate_log()
    log("watchdog start pid=%d session=%s user=%s v2" % (
        os.getpid(), os.environ.get("SESSIONNAME", "?"), os.environ.get("USERNAME", "?")))
    down_since = None
    while True:
        try:
            if not app_running():
                time.sleep(1)
                if not app_running():
                    spawned = False
                    try:
                        spawned = spawn_app()
                    except Exception as e:
                        log("spawn error: " + repr(e))
                    if spawned:
                        for _ in range(10):
                            time.sleep(1)
                            if app_running():
                                log("app process detected")
                                break
                        else:
                            log("app process not detected after 10s")
            ours = proxy_is_ours()
            up = port_open(PROXY_PORT)
            if ours and not up:
                if down_since is None:
                    down_since = time.time()
                elif time.time() - down_since >= GRACE_SECS:
                    try:
                        restore_system_proxy()
                        log("proxy restored -> direct (%s unreachable %.0fs) network recovered" % (
                            PROXY_MARK, time.time() - down_since))
                    except Exception as e:
                        log("restore proxy error: " + repr(e))
                    down_since = None
            else:
                down_since = None
        except Exception as e:
            log("watchdog loop error: " + repr(e))
        time.sleep(3)


if __name__ == "__main__":
    sys.exit(main())
