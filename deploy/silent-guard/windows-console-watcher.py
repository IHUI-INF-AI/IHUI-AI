# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

# 部署位置: C:\Users\<user>\.ihui-silent-guard\windows-console-watcher.py
# 由计划任务 IHUI-Console-Watcher 以 pythonw 常驻启动（单实例靠 Global\IHUI_ConsoleWatcher 互斥体）。
# 本文件是仓库内的权威副本；现场运行时改了规则，必须同步回这里，否则换机/重装会丢。
## 实时控制台窗口压制器（常驻，无界面）。
#
# 为什么需要它：有些启动路径（别的会话临时 Start-Process python / node、老脚本）
# 仍会在我们的控制之外新建一个真实的控制台窗口。计划任务每分钟扫一次只能"事后擦掉"，
# 会闪一下；这里改成事件驱动：SetWinEventHook 监听窗口 CREATE/SHOW，
# 窗口刚被创建/显示就在毫秒级 SW_HIDE，配合 15ms 轮询兜底，做到肉眼不可见。
#
# 只压制命中下列特征的控制台窗口，绝不碰用户手开的交互终端：
#   - 进程是 python.exe / node.exe（一律压制，用户口径：这两类的黑框不许出现）
#   - 进程是 pwsh.exe / powershell.exe / cmd.exe，且命令行确实指向本项目的批处理调用
#     （含 IHUI-AI，并且带 -File / -Command 或落在 deploy / scripts 目录）。
#     用户手开的终端命令行里不会有这些特征，所以不会被误吞。
#
# 命中即隐藏（不杀进程），并记一行 C:\IHUI-AI\logs\window-hide-watcher.log。

import ctypes
import ctypes.wintypes as wt
import os
import sys
import time
import threading

try:
    sys.setswitchinterval(0.0005)
except Exception:
    pass

# 日志落点必须随机器走:旧值写死 C:\IHUI-AI,本机仓库在 D:\ ⇒ 守卫每写一行都失败且静默,
# "藏了哪些窗口"这一维就永远没有证据(2026-12-04 实测)。默认落用户目录,可用环境变量覆盖。
LOG = os.environ.get('IHUI_SILENT_GUARD_LOG') or os.path.join(
    os.environ.get('USERPROFILE') or os.path.expanduser('~'),
    '.ihui-silent-guard', 'window-hide-watcher.log')
MUTEX_NAME = 'Global\\IHUI_ConsoleWatcher'
CONHOST_CLSID = '{B23D10C0-E52E-411E-9D5B-C09FDF709C7D}'

user32 = ctypes.WinDLL('user32', use_last_error=True)
kernel32 = ctypes.WinDLL('kernel32', use_last_error=True)
ntdll = ctypes.WinDLL('ntdll', use_last_error=True)

# 64 位下不声明签名会把 HANDLE/HWND 截成 32 位，必须显式声明。
kernel32.OpenProcess.argtypes = [wt.DWORD, wt.BOOL, wt.DWORD]
kernel32.OpenProcess.restype = wt.HANDLE
kernel32.CloseHandle.argtypes = [wt.HANDLE]
kernel32.CloseHandle.restype = wt.BOOL
kernel32.QueryFullProcessImageNameW.argtypes = [wt.HANDLE, wt.DWORD, wt.LPWSTR, ctypes.POINTER(wt.DWORD)]
kernel32.QueryFullProcessImageNameW.restype = wt.BOOL
kernel32.ReadProcessMemory.argtypes = [wt.HANDLE, ctypes.c_void_p, ctypes.c_void_p, ctypes.c_size_t, ctypes.POINTER(ctypes.c_size_t)]
kernel32.ReadProcessMemory.restype = wt.BOOL
kernel32.CreateMutexW.argtypes = [ctypes.c_void_p, wt.BOOL, wt.LPCWSTR]
kernel32.CreateMutexW.restype = wt.HANDLE
user32.GetWindowThreadProcessId.argtypes = [wt.HWND, ctypes.POINTER(wt.DWORD)]
user32.GetWindowThreadProcessId.restype = wt.DWORD
user32.GetClassNameW.argtypes = [wt.HWND, wt.LPWSTR, ctypes.c_int]
user32.GetClassNameW.restype = ctypes.c_int
user32.GetWindowTextW.argtypes = [wt.HWND, wt.LPWSTR, ctypes.c_int]
user32.GetWindowTextW.restype = ctypes.c_int
user32.IsWindowVisible.argtypes = [wt.HWND]
user32.IsWindowVisible.restype = wt.BOOL
user32.ShowWindow.argtypes = [wt.HWND, ctypes.c_int]
user32.ShowWindow.restype = wt.BOOL
user32.GetMessageW.argtypes = [ctypes.POINTER(wt.MSG), wt.HWND, wt.UINT, wt.UINT]
user32.GetMessageW.restype = ctypes.c_int
user32.TranslateMessage.argtypes = [ctypes.POINTER(wt.MSG)]
user32.DispatchMessageW.argtypes = [ctypes.POINTER(wt.MSG)]

EVENT_OBJECT_CREATE = 0x8000
EVENT_OBJECT_SHOW = 0x8002
WINEVENT_OUTOFCONTEXT = 0x0000
OBJID_WINDOW = 0
PROCESS_QUERY_LIMITED_INFORMATION = 0x1000
ERROR_ALREADY_EXISTS = 183


def log(line):
    try:
        p = LOG
        if os.path.exists(p) and os.path.getsize(p) > 2 * 1024 * 1024:
            try:
                os.replace(p, p + '.old')
            except OSError:
                pass
        os.makedirs(os.path.dirname(p), exist_ok=True)
        with open(p, 'a', encoding='utf-8') as f:
            f.write('%s %s\n' % (time.strftime('%Y-%m-%dT%H:%M:%S'), line))
    except Exception:
        pass


def get_pid(hwnd):
    pid = wt.DWORD()
    user32.GetWindowThreadProcessId(hwnd, ctypes.byref(pid))
    return pid.value


def get_class(hwnd):
    buf = ctypes.create_unicode_buffer(256)
    user32.GetClassNameW(hwnd, buf, 256)
    return buf.value


def get_title(hwnd):
    buf = ctypes.create_unicode_buffer(512)
    user32.GetWindowTextW(hwnd, buf, 512)
    return buf.value


def get_exe(pid):
    h = kernel32.OpenProcess(PROCESS_QUERY_LIMITED_INFORMATION, False, pid)
    if not h:
        return ''
    try:
        buf = ctypes.create_unicode_buffer(1024)
        size = wt.DWORD(1024)
        if kernel32.QueryFullProcessImageNameW(h, 0, buf, ctypes.byref(size)):
            return buf.value
        return ''
    finally:
        kernel32.CloseHandle(h)


class PBI64(ctypes.Structure):
    _fields_ = [
        ('ExitStatus', ctypes.c_long),
        ('Pad0', ctypes.c_long),
        ('PebBaseAddress', ctypes.c_void_p),
        ('AffinityMask', ctypes.c_void_p),
        ('BasePriority', ctypes.c_long),
        ('Pad1', ctypes.c_long),
        ('UniqueProcessId', ctypes.c_void_p),
        ('InheritedFromUniqueProcessId', ctypes.c_void_p),
    ]


def get_cmdline(pid):
    """通过 PEB 读命令行：只读，失败就返回空串。"""
    h = kernel32.OpenProcess(
        PROCESS_QUERY_LIMITED_INFORMATION | 0x0010, False, pid)  # 0x0010 = PROCESS_VM_READ
    if not h:
        return ''
    try:
        pbi = PBI64()
        ret = wt.ULONG()
        if ntdll.NtQueryInformationProcess(h, 0, ctypes.byref(pbi), ctypes.sizeof(pbi), ctypes.byref(ret)) != 0:
            return ''
        if not pbi.PebBaseAddress:
            return ''
        params_ptr = ctypes.c_void_p()
        if not kernel32.ReadProcessMemory(h, ctypes.c_void_p(pbi.PebBaseAddress + 0x20),
                                          ctypes.byref(params_ptr), 8, None):
            return ''
        if not params_ptr.value:
            return ''
        # UNICODE_STRING: Length(2) Max(2) pad(4) Buffer(8)
        buf = ctypes.create_string_buffer(16)
        if not kernel32.ReadProcessMemory(h, ctypes.c_void_p(params_ptr.value + 0x70),
                                          buf, 16, None):
            return ''
        length = int.from_bytes(buf.raw[0:2], 'little')
        if length == 0 or length > 4096:
            return ''
        bufptr = int.from_bytes(buf.raw[8:16], 'little')
        if not bufptr:
            return ''
        text = ctypes.create_unicode_buffer(length // 2 + 1)
        if not kernel32.ReadProcessMemory(h, ctypes.c_void_p(bufptr), text, length, None):
            return ''
        return text.value
    except Exception:
        return ''
    finally:
        kernel32.CloseHandle(h)


def get_ppid(pid):
    """读取父进程 PID；只读，失败返回 0。"""
    h = kernel32.OpenProcess(PROCESS_QUERY_LIMITED_INFORMATION, False, pid)
    if not h:
        return 0
    try:
        pbi = PBI64()
        ret = wt.ULONG()
        if ntdll.NtQueryInformationProcess(h, 0, ctypes.byref(pbi), ctypes.sizeof(pbi), ctypes.byref(ret)) != 0:
            return 0
        return int(pbi.InheritedFromUniqueProcessId or 0)
    except Exception:
        return 0
    finally:
        kernel32.CloseHandle(h)


_cache = {}
_cache_lock = threading.Lock()
MARKERS = ('ihui-ai', 'uvicorn', 'tsx', 'next start', 'app.main')


def why_target(pid):
    now = time.time()
    with _cache_lock:
        hit = _cache.get(pid)
        if hit and now - hit[0] < 30:
            return hit[1]
    exe = get_exe(pid).lower()
    base = os.path.basename(exe)
    why = ''
    if base in ('python.exe', 'node.exe', 'emulator.exe', 'ihui-desktop.exe', 'ihui-tool-host.exe'):
        # 用户口径：Python / Node / Android emulator / IHUI 桌面端及其工具宿主的控制台窗口
        # 一律不许出现，不再按命令行挑。ihui-desktop.exe 的 debug 构建自带控制台，刷的
        # 是运行日志；真正界面是同一进程的 webview 窗口，隐藏控制台不影响使用。
        why = 'proc=%s' % base
    elif base in ('pwsh.exe', 'powershell.exe', 'cmd.exe'):
        # 交互终端绝不能被吞。只有命令行确实指向本项目的批处理式 shell 才压制：
        # 用户手开的 pwsh / Windows Terminal，命令行里不会有 -File / -Command 指向 IHUI-AI。
        cmd = get_cmdline(pid).lower()
        parent = get_ppid(pid)
        parent_exe = os.path.basename(get_exe(parent)).lower() if parent else ''
        # 2026-11-30 补:桌面端/工具宿主派生的 PowerShell 必须无条件隐藏。
        # 即使某个调用点忘了 CREATE_NO_WINDOW,也不能把控制台漏到桌面。
        if base in ('pwsh.exe', 'powershell.exe') and parent_exe in ('ihui-desktop.exe', 'ihui-tool-host.exe'):
            why = 'shell=desktop-child(%s)' % parent_exe
        else:
            # 本项目标识：仓库路径，或 monorepo 包作用域 @ihui/。
            # 2026-11-28 实测补：某会话用 `pnpm --filter @ihui/api exec tsx src/index.ts` 起 api，
            # 命令行里只有 @ihui/api 与沙箱路径、没有 ihui-ai 字样 ⇒ 旧判据漏掉，弹了一个 cmd 黑框。
            # 2026-11-30 补：D:\IHUI-Work\ma-api 的 pwsh 计划任务不含 ihui-ai 字样，
            # 旧判据漏掉 ⇒ 登录时弹 PowerShell。项目路径族一并认定为“自己人”。
            is_ours = (
                'ihui-ai' in cmd or '@ihui/' in cmd or 'ihui-work' in cmd or 'ma-api' in cmd or
                'ihui-pnpm-store' in cmd or 'programdata\\ihui' in cmd or '\\.ihui-agent\\' in cmd or
                # 2026-12-04 补:生产仓在 D:\DevEnv\ihui-prod,命令行里没有 ihui-ai 字样 ⇒ 旧判据漏掉,
                # 「next build」窗口正是从这条路径起的(部署/构建脚本在 ihui-prod\deploy\win)。
                'ihui-prod' in cmd or 'devenv\\ihui' in cmd or 'ihui-deploy-build' in cmd or
                # 2026-12-11 补:agent 会话工作目录里的临时 .cmd(推送/测试/构建包装脚本,
                # run-land-push.cmd / run-test-guard.cmd / build-run.cmd)既不含 ihui-ai
                # 也不在 scripts/deploy 下 ⇒ 旧判据放行,桌面上常驻黑框(实测 3 个)。
                # 用户手开的终端不会带着 .doubao\agent_mode\workspace 这种路径。
                '.doubao\\agent_mode\\workspace' in cmd
            )
            # 只认"批处理式"调用；用户手开的交互终端（命令行无这些特征）永远不匹配。
            batchy = (
                '-file' in cmd or '-command' in cmd or
                '\\deploy\\' in cmd or '/deploy/' in cmd or
                '\\scripts\\' in cmd or '/scripts/' in cmd or
                ('--filter' in cmd and (' exec ' in cmd or ' dev' in cmd or ' start' in cmd)) or
                # 2026-12-04 补:cmd /c 是"执行完即退"的批处理形态,不是给人交互的终端。
                # 某会话用 WMI 起 `cmd /c cd /d C:\IHUI-AI\apps\api && node ...` 常驻服务,
                # 命令行既无 -File 也无 deploy/scripts 字样 ⇒ 旧判据漏掉,黑框常驻桌面。
                # 用户手开的 cmd 命令行不带 /c,不受影响。
                (base == 'cmd.exe' and (' /c ' in cmd or ' /c"' in cmd or cmd.endswith(' /c')))
            )
            if cmd and is_ours and batchy:
                why = 'shell=ihui-batch'
    elif exe and 'ihui-ai' in exe:
        why = 'exe=%s' % exe
    with _cache_lock:
        _cache[pid] = (now, why)
    return why


_hidden_log = {}


def hide_if_target(hwnd, source):
    try:
        if not hwnd:
            return
        if get_class(hwnd) != 'ConsoleWindowClass':
            return
        if not user32.IsWindowVisible(hwnd):
            return
        pid = get_pid(hwnd)
        why = why_target(pid)
        if not why:
            return
        user32.ShowWindow(hwnd, 0)  # SW_HIDE
        now = time.time()
        with _cache_lock:
            last = _hidden_log.get(hwnd, 0)
            if now - last > 5:
                _hidden_log[hwnd] = now
                log('hidden pid=%d title=%r %s [%s]' % (pid, get_title(hwnd), why, source))
    except Exception:
        pass


WNDENUMPROC = ctypes.WINFUNCTYPE(wt.BOOL, wt.HWND, wt.LPARAM)
WinEventProc = ctypes.WINFUNCTYPE(None, wt.HANDLE, wt.DWORD, wt.HWND, wt.LONG, wt.LONG, wt.DWORD, wt.DWORD)
user32.EnumWindows.argtypes = [WNDENUMPROC, wt.LPARAM]
user32.EnumWindows.restype = wt.BOOL
user32.SetWinEventHook.argtypes = [wt.DWORD, wt.DWORD, ctypes.c_void_p, WinEventProc, wt.DWORD, wt.DWORD, wt.DWORD]
user32.SetWinEventHook.restype = wt.HANDLE


def sweep():
    def cb(hwnd, _):
        hide_if_target(hwnd, 'sweep')
        return True
    user32.EnumWindows(WNDENUMPROC(cb), 0)


def poll_forever():
    while True:
        time.sleep(0.010)
        sweep()


def on_event(_hook, event, hwnd, _id_object, _id_child, _thread, _ms):
    # 不按 idObject 过滤：控制台窗口的 SHOW 事件并不总是带 OBJID_WINDOW，
    # 用类名判断更可靠（hide_if_target 内部第一道就是 ConsoleWindowClass 检查）。
    if event in (EVENT_OBJECT_CREATE, EVENT_OBJECT_SHOW):
        hide_if_target(hwnd, 'hook')


def ensure_conhost_delegation():
    """把 HKCU 控制台委托键钉回 conhost。

    为什么守卫自己做这一件事:本守卫只认 ConsoleWindowClass,而 Win11 默认把新控制台
    交给 Windows Terminal(CASCADIA 类)⇒ 窗口一弹出来守卫就是"看不见"的(2026-12-04 实测)。
    委托键被系统更新/他人改回 WT 时,守卫在重启那一刻把它掰回来并留一行证据。
    """
    try:
        import winreg
        key = winreg.CreateKeyEx(winreg.HKEY_CURRENT_USER, r'Console\%%Startup', 0,
                                 winreg.KEY_READ | winreg.KEY_WRITE)
        changed = False
        for name in ('DelegationConsole', 'DelegationTerminal'):
            try:
                cur, _ = winreg.QueryValueEx(key, name)
            except OSError:
                cur = ''
            if str(cur).strip().upper() != CONHOST_CLSID:
                winreg.SetValueEx(key, name, 0, winreg.REG_SZ, CONHOST_CLSID)
                changed = True
        winreg.CloseKey(key)
        if changed:
            log('delegation repaired -> conhost')
    except Exception:
        pass


def main():
    mutex = kernel32.CreateMutexW(None, False, MUTEX_NAME)
    if not mutex:
        return 2
    if kernel32.GetLastError() == ERROR_ALREADY_EXISTS:
        return 0

    try:
        kernel32.SetPriorityClass(kernel32.GetCurrentProcess(), 0x00000080)  # HIGH_PRIORITY_CLASS
    except Exception:
        pass
    ensure_conhost_delegation()
    log('watcher started pid=%d log=%s' % (os.getpid(), LOG))
    sweep()
    threading.Thread(target=poll_forever, daemon=True).start()

    proc = WinEventProc(on_event)
    hooks = []
    for ev in (EVENT_OBJECT_CREATE, EVENT_OBJECT_SHOW):
        h = user32.SetWinEventHook(ev, ev, None, proc, 0, 0, WINEVENT_OUTOFCONTEXT)
        if h:
            hooks.append(h)
    log('hooks=%d' % len(hooks))

    msg = wt.MSG()
    while user32.GetMessageW(ctypes.byref(msg), None, 0, 0) > 0:
        user32.TranslateMessage(ctypes.byref(msg))
        user32.DispatchMessageW(ctypes.byref(msg))
    return 0


if __name__ == '__main__':
    sys.exit(main())


# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
