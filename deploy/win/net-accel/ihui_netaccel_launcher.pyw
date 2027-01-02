r"""智汇AI 网络加速外部守护 v4：双保险（常驻守护 + 独立哨兵）+ 自安装/自修复。

部署位置：C:\ProgramData\ihui-net-accel\ihui_netaccel_launcher.pyw
关联计划任务：
  - IHUI-NetAccel-Autostart ：登录触发 + 每 5 分钟重复，跑 `--watch` 常驻守护；
  - IHUI-NetAccel-Warden    ：登录触发 + 每 1 分钟两条错峰触发，跑 `--warden` 一次性哨兵。
自安装/修复：管理员执行 `python ihui_netaccel_launcher.pyw --install`
（复制脚本到 ProgramData、重建两条计划任务并拉起守护；可反复执行，幂等）。
哨兵发现主任务丢失（被删/被拒）时也会自动调用同一安装逻辑把任务补回来。

为什么必须有独立于客户端的守护（2027-01-02 根治）：
网络加速内核 mihomo 是桌面客户端的子进程，系统代理固定指向 127.0.0.1:17890。
客户端被强杀/崩溃时，进程内的守护线程跟着消失，系统代理却还留在死端口上 —— 浏览器、
豆包、命令行整机断网。2027-01-02 就因此全机断网约 50 分钟。
旧版只有一层「拉客户端」的看门，且还注入 IHUI_FEED_URL=http://127.0.0.1:9/... 禁用更新，
客户端长期卡在 1.47.1 拿不到修复。v4 的三层兜底：

  ① 常驻守护（--watch，每 1 秒巡检）：
       · 客户端不在 → 立刻撤掉指向 17890 的系统代理（不等宽限，先把网救回来）→ 拉起客户端；
       · 客户端在但 17890 不通超过宽限（8 秒）→ 按备份还原系统代理（加速恢复后客户端自己接回）；
       · 每轮回写心跳文件 guardian.heartbeat 供哨兵判活；单实例互斥，重复启动静默退出。
  ② 独立哨兵（--warden，每 1 分钟一次 × 两条错峰触发器，不依赖常驻进程）：
       · 发现常驻守护心跳超 15 秒没更新 → 把主任务重新启用并拉起；仍不活就直接拉起守护进程
         （哪怕主任务被禁用、被删，也能把守护救回来；单实例互斥保证不会重复）；
       · 主任务不存在时自动重装任务（调用 --install 同一套逻辑，只补主任务）；
       · 每次顺手确保主任务处于启用态（防误停）；
       · 若系统代理还指着 17890 且端口不通 → 直接还原系统代理救回上网；
       · 客户端不在 → 直接拉起客户端。
  ③ 客户端自身：正常退出/启动时清代理与自救（app 内既有逻辑），与外部两层互为兜底。

系统代理还原口径与客户端 net_accel.rs 的 restore_system_proxy 完全一致：
按 %LOCALAPPDATA%\IHUI\net-accel\proxy-backup.json 还原并删除备份；没有备份就只把
指向 17890 的那一项关掉，不猜别的值。
"""

import base64
import ctypes
import ctypes.wintypes
import json
import os
import shutil
import socket
import subprocess
import sys
import time
import winreg

ROOT = "C:\\Users\\admin\\AppData\\Local\\Programs\\\u667a\u6c47AI"
BASE = "C:\\ProgramData\\ihui-net-accel"
LOG = os.path.join(BASE, "autostart.log")
HEARTBEAT = os.path.join(BASE, "guardian.heartbeat")
DATA = "C:\\Users\\admin\\AppData\\Local\\IHUI\\net-accel"
SCRIPT_NAME = "ihui_netaccel_launcher.pyw"
INET_KEY = r"Software\Microsoft\Windows\CurrentVersion\Internet Settings"
PROXY_PORT = 17890
PROXY_MARK = "127.0.0.1:%d" % PROXY_PORT
GRACE_SECS = 8  # 客户端还在但端口不通：给这么久宽限（可能正在重启内核），超时才撤代理
HEARTBEAT_STALE_SECS = 15  # 哨兵判活阈值：常驻守护每 1 秒回写一次心跳（拉客户端时最长阻塞约 8 秒）
MAIN_TASK = "IHUI-NetAccel-Autostart"
WARDEN_TASK = "IHUI-NetAccel-Warden"
MUTEX_NAME = "IHUI-NetAccel-Guardian"
PY_FLAGS = 0x08000000  # CREATE_NO_WINDOW for tasklist/schtasks/powershell
SPAWN_FLAGS = 0x00000008 | 0x00000200  # DETACHED_PROCESS | CREATE_NEW_PROCESS_GROUP

_MUTEX_HANDLE = None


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


# ---------- 进程/端口/代理探测 ----------

_kernel32 = ctypes.WinDLL("kernel32", use_last_error=True)


class _PROCESSENTRY32W(ctypes.Structure):
    _fields_ = [
        ("dwSize", ctypes.wintypes.DWORD),
        ("cntUsage", ctypes.wintypes.DWORD),
        ("th32ProcessID", ctypes.wintypes.DWORD),
        ("th32DefaultHeapID", ctypes.c_void_p),
        ("th32ModuleID", ctypes.wintypes.DWORD),
        ("cntThreads", ctypes.wintypes.DWORD),
        ("th32ParentProcessID", ctypes.wintypes.DWORD),
        ("pcPriClassBase", ctypes.c_long),
        ("dwFlags", ctypes.wintypes.DWORD),
        ("szExeFile", ctypes.wintypes.WCHAR * 260),
    ]


_kernel32.CreateToolhelp32Snapshot.restype = ctypes.c_void_p
_kernel32.CreateToolhelp32Snapshot.argtypes = [ctypes.wintypes.DWORD, ctypes.wintypes.DWORD]
_kernel32.Process32FirstW.restype = ctypes.wintypes.BOOL
_kernel32.Process32FirstW.argtypes = [ctypes.c_void_p, ctypes.POINTER(_PROCESSENTRY32W)]
_kernel32.Process32NextW.restype = ctypes.wintypes.BOOL
_kernel32.Process32NextW.argtypes = [ctypes.c_void_p, ctypes.POINTER(_PROCESSENTRY32W)]
_kernel32.CloseHandle.restype = ctypes.wintypes.BOOL
_kernel32.CloseHandle.argtypes = [ctypes.c_void_p]


def _app_running_via_tasklist():
    try:
        out = subprocess.run(
            ["tasklist", "/FI", "IMAGENAME eq ihui-app.exe", "/NH"],
            capture_output=True, text=True, creationflags=PY_FLAGS, timeout=15
        ).stdout
        return "ihui-app.exe" in out.lower()
    except Exception:
        return False


def app_running():
    try:
        snap = _kernel32.CreateToolhelp32Snapshot(0x00000002, 0)
        if not snap or snap == ctypes.c_void_p(-1).value:
            return _app_running_via_tasklist()
        try:
            entry = _PROCESSENTRY32W()
            entry.dwSize = ctypes.sizeof(_PROCESSENTRY32W)
            ok = _kernel32.Process32FirstW(snap, ctypes.byref(entry))
            while ok:
                if entry.szExeFile.lower() == "ihui-app.exe":
                    return True
                ok = _kernel32.Process32NextW(snap, ctypes.byref(entry))
            return False
        finally:
            _kernel32.CloseHandle(snap)
    except Exception:
        return _app_running_via_tasklist()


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
    if proxy_is_ours():
        # 写完回读校验：万一没生效（被并发改回等），再按「无备份」口径强关一次
        now = _read_inet()
        if PROXY_MARK in now["server"]:
            _write_values(0, "", now["over"], now["pac"])


# ---------- 客户端拉起 / 心跳 / 单实例 ----------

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


def touch_heartbeat():
    try:
        with open(HEARTBEAT, "w") as f:
            f.write(str(int(time.time())))
    except Exception:
        pass


def heartbeat_age():
    try:
        return max(0.0, time.time() - os.path.getmtime(HEARTBEAT))
    except Exception:
        return 999999.0


def acquire_single_instance():
    global _MUTEX_HANDLE
    try:
        h = _kernel32.CreateMutexW(None, False, MUTEX_NAME)
        if not h:
            return True  # 判不了就不拦
        _MUTEX_HANDLE = h
        return ctypes.get_last_error() != 183  # ERROR_ALREADY_EXISTS
    except Exception:
        return True


# ---------- 计划任务安装/修复（--install） ----------

def _pythonw():
    exe = sys.executable
    if os.path.basename(exe).lower() == "python.exe":
        cand = os.path.join(os.path.dirname(exe), "pythonw.exe")
        if os.path.exists(cand):
            return cand
    return exe


def _is_admin():
    try:
        return bool(ctypes.windll.shell32.IsUserAnAdmin())
    except Exception:
        return False


def _current_user():
    dom = os.environ.get("USERDOMAIN", "")
    usr = os.environ.get("USERNAME", "")
    return (dom + "\\" + usr) if dom else usr


def _ps(script, timeout=90):
    """静默执行一段 PowerShell（UTF-16LE base64，规避中文/引号转义问题）。"""
    try:
        enc = base64.b64encode(script.encode("utf-16-le")).decode("ascii")
        r = subprocess.run(
            ["powershell.exe", "-NoProfile", "-NonInteractive", "-ExecutionPolicy", "Bypass",
             "-EncodedCommand", enc],
            capture_output=True, creationflags=PY_FLAGS, timeout=timeout)
        return r.returncode
    except Exception as e:
        log("install: powershell error " + repr(e))
        return -1


def _sq(s):
    return "'" + str(s).replace("'", "''") + "'"


def _register_main_task():
    pyw = _sq(_pythonw())
    script = _sq(os.path.join(BASE, SCRIPT_NAME))
    user = _sq(_current_user())
    return _ps(
        "$ErrorActionPreference='Stop'\n"
        "$a = New-ScheduledTaskAction -Execute " + pyw + " -Argument " + script + "\n"
        "$t1 = New-ScheduledTaskTrigger -AtLogOn -User " + user + "\n"
        "$t2 = New-ScheduledTaskTrigger -Once -At (Get-Date).AddSeconds(20) -RepetitionInterval (New-TimeSpan -Minutes 5)\n"
        "$p = New-ScheduledTaskPrincipal -UserId " + user + " -LogonType Interactive -RunLevel Highest\n"
        "$s = New-ScheduledTaskSettingsSet -MultipleInstances IgnoreNew -ExecutionTimeLimit ([TimeSpan]::Zero)"
        " -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries -StartWhenAvailable"
        " -RestartCount 3 -RestartInterval (New-TimeSpan -Minutes 1)\n"
        "Register-ScheduledTask -TaskName '" + MAIN_TASK + "' -Action $a -Trigger @($t1,$t2)"
        " -Principal $p -Settings $s -Force | Out-Null\n"
    )


def _register_warden_task():
    pyw = _sq(_pythonw())
    arg = _sq(os.path.join(BASE, SCRIPT_NAME) + " --warden")
    user = _sq(_current_user())
    return _ps(
        "$ErrorActionPreference='Stop'\n"
        "$a = New-ScheduledTaskAction -Execute " + pyw + " -Argument " + arg + "\n"
        "$t1 = New-ScheduledTaskTrigger -AtLogOn -User " + user + "\n"
        "$o1 = New-ScheduledTaskTrigger -Once -At (Get-Date).AddSeconds(25) -RepetitionInterval (New-TimeSpan -Minutes 1)\n"
        "$o2 = New-ScheduledTaskTrigger -Once -At (Get-Date).AddSeconds(55) -RepetitionInterval (New-TimeSpan -Minutes 1)\n"
        "$p = New-ScheduledTaskPrincipal -UserId " + user + " -LogonType Interactive -RunLevel Highest\n"
        "$s = New-ScheduledTaskSettingsSet -MultipleInstances IgnoreNew -ExecutionTimeLimit (New-TimeSpan -Minutes 2)"
        " -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries -StartWhenAvailable"
        " -RestartCount 3 -RestartInterval (New-TimeSpan -Minutes 1)\n"
        "Register-ScheduledTask -TaskName '" + WARDEN_TASK + "' -Action $a -Trigger @($t1,$o1,$o2)"
        " -Principal $p -Settings $s -Force | Out-Null\n"
    )


def install_tasks(include_warden=True, run_main=True):
    """幂等安装/修复：需要管理员权限；复制本脚本到 ProgramData 并重建计划任务。"""
    if not _is_admin():
        log("install: refused (not elevated)")
        return 2
    try:
        os.makedirs(BASE, exist_ok=True)
    except Exception:
        pass
    me = os.path.abspath(__file__)
    target = os.path.join(BASE, SCRIPT_NAME)
    if os.path.normcase(me) != os.path.normcase(target):
        try:
            shutil.copyfile(me, target)
        except Exception as e:
            log("install: copy self error " + repr(e))
            return 3
    rc_main = _register_main_task()
    rc_warden = 0 if not include_warden else _register_warden_task()
    ok = rc_main == 0 and rc_warden == 0
    log("install: register main rc=%d warden rc=%d -> %s" % (
        rc_main, rc_warden, "ok" if ok else "FAILED"))
    if ok and run_main:
        _schtasks(["/Run", "/TN", MAIN_TASK])
    return 0 if ok else 1


# ---------- 常驻守护（--watch） ----------

def watch():
    if not acquire_single_instance():
        return 0
    rotate_log()
    log("watchdog start pid=%d session=%s user=%s v4" % (
        os.getpid(), os.environ.get("SESSIONNAME", "?"), os.environ.get("USERNAME", "?")))
    touch_heartbeat()
    down_since = None
    while True:
        try:
            app = app_running()
            ours = proxy_is_ours()
            up = port_open(PROXY_PORT)
            if ours and not up:
                if not app:
                    # 客户端都没了 —— 内核必死，立刻撤代理把网救回来，不等宽限
                    restore_system_proxy()
                    log("proxy restored -> direct (client absent, %s unreachable) network recovered" % PROXY_MARK)
                    down_since = None
                else:
                    if down_since is None:
                        down_since = time.time()
                    elif time.time() - down_since >= GRACE_SECS:
                        restore_system_proxy()
                        log("proxy restored -> direct (%s unreachable %.0fs) network recovered" % (
                            PROXY_MARK, time.time() - down_since))
                        down_since = None
            else:
                down_since = None
            if not app:
                try:
                    spawned = spawn_app()
                except Exception as e:
                    log("spawn error: " + repr(e))
                    spawned = False
                if spawned:
                    for _ in range(16):
                        time.sleep(0.5)
                        if app_running():
                            log("app process detected")
                            break
                    else:
                        log("app process not detected after 8s")
            touch_heartbeat()
        except Exception as e:
            log("watchdog loop error: " + repr(e))
        time.sleep(1)


# ---------- 独立哨兵（--warden，每 1 分钟一次 × 两条错峰） ----------

def _schtasks(args):
    try:
        r = subprocess.run(["schtasks.exe"] + args, capture_output=True,
                           creationflags=PY_FLAGS, timeout=25)
        return r.returncode
    except Exception:
        return -1


def spawn_guardian():
    try:
        subprocess.Popen([_pythonw(), os.path.join(BASE, SCRIPT_NAME), "--watch"],
                         close_fds=True, creationflags=SPAWN_FLAGS)
        return True
    except Exception as e:
        log("warden spawn guardian error: " + repr(e))
        return False


def warden():
    rotate_log()
    age = heartbeat_age()
    # 1) 每次顺手确保主任务处于启用态（防被误停/误禁用）；任务不存在则重装补回
    rc = _schtasks(["/Change", "/TN", MAIN_TASK, "/ENABLE"])
    if rc != 0:
        log("warden: main task missing/denied rc=%d -> re-register" % rc)
        try:
            irc = install_tasks(include_warden=False, run_main=False)
            log("warden: re-register rc=%d" % irc)
            if irc == 0:
                rc = _schtasks(["/Change", "/TN", MAIN_TASK, "/ENABLE"])
        except Exception as e:
            log("warden re-register error: " + repr(e))
    # 2) 常驻守护心跳过期 → 拉起
    if age > HEARTBEAT_STALE_SECS:
        rc_run = _schtasks(["/Run", "/TN", MAIN_TASK])
        time.sleep(2.5)
        if heartbeat_age() > HEARTBEAT_STALE_SECS:
            spawn_guardian()
            time.sleep(2.0)
        log("warden: guardian heartbeat stale %.0fs -> revived (now %.0fs, run rc=%d)" % (
            age, heartbeat_age(), rc_run))
    # 3) 系统代理还指着死端口 → 立即还原，救回上网
    try:
        if proxy_is_ours() and not port_open(PROXY_PORT):
            restore_system_proxy()
            log("warden: proxy restored -> direct (dead port %s) network recovered" % PROXY_MARK)
    except Exception as e:
        log("warden restore error: " + repr(e))
    # 4) 客户端不在 → 直接拉起
    if not app_running():
        try:
            spawn_app()
        except Exception as e:
            log("warden spawn error: " + repr(e))
    return 0


def selftest():
    print(json.dumps({
        "app_running": app_running(),
        "port_17890": port_open(PROXY_PORT),
        "proxy_is_ours": proxy_is_ours(),
        "heartbeat_age": round(heartbeat_age(), 1),
        "admin": _is_admin(),
        "pythonw": _pythonw(),
        "main_task_query_rc": _schtasks(["/Query", "/TN", MAIN_TASK]),
        "warden_task_query_rc": _schtasks(["/Query", "/TN", WARDEN_TASK]),
        "log": LOG,
    }, ensure_ascii=False))
    return 0


def main():
    args = sys.argv[1:]
    if "--warden" in args:
        return warden()
    if "--install" in args:
        return install_tasks()
    if "--selftest" in args:
        return selftest()
    return watch()


if __name__ == "__main__":
    sys.exit(main())
