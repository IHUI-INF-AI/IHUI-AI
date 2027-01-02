# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""IHUI 远程控制 · Windows 被控端。

把本机屏幕编码成 H.264 推到 /ws/remote?role=host，同时把控制端回传的
鼠标键盘事件用 SendInput 注回本机桌面。

和 Android 被控端、web 控制端共用同一套线上协议：
  - 帧：9 字节头（byte0 bit0=关键帧；byte1..8 小端 uint64 毫秒时间戳）+ AVCC 负载
  - ready 里带 avcC（base64），控制端 WebCodecs 用它 configure 解码器
  - 输入事件：mouse_move / mouse_button / mouse_wheel / key / text

用法（需要先有同账号的 access token）：
  python host.py --token <accessToken>
  python host.py --token <accessToken> --fps 60 --bitrate 20 --name 办公主机
"""

from __future__ import annotations

import argparse
import asyncio
import base64
from collections import deque
from concurrent.futures import ThreadPoolExecutor
import ctypes
import faulthandler
import gc
import hashlib
import io
import ipaddress
import json
import os
import queue
import re
import secrets
import socket
import struct
import subprocess
import sys
import threading
import time
import traceback
import urllib.error
import urllib.request
import uuid
from ctypes import wintypes
from urllib.parse import urlsplit
import power as power_mod
import cred_store
try:
    import heartbeat_bus
except Exception:  # noqa: BLE001 - 共享内存不可用时回落到旧心跳文件
    heartbeat_bus = None
from fractions import Fraction

# 2026-12-29：限制 numpy/OpenBLAS 与 OpenCV 线程池。生产机冷启动实测 numpy 默认拉起
# 64 个线程，把首次媒体库导入拖到 40~80 秒；单线程足够 960x540 缩放，显著缩短首次出帧。
for _limit_key in (
    "OPENBLAS_NUM_THREADS",
    "OMP_NUM_THREADS",
    "MKL_NUM_THREADS",
    "NUMEXPR_NUM_THREADS",
):
    os.environ.setdefault(_limit_key, "1")

# 待机常驻期间不加载视频/图像大库（numpy、PyAV、DXCam、aiortc、soundcard 合计约 75MB），
# 只在控制端真正发起观看/打洞/声音回采时按需导入，保持后台被控端待机内存尽量低。
np = None
av = None
dxcam = None
_MEDIA_LOADED = False
# 2026-12-29 生产实修：采集线程导入 av/dxcam 的同时，主事件循环线程在 p2p_offer 里
# 同步导入 aiortc（aiortc 也会导入 av），两条线程互相等 Python 模块导入锁，事件循环
# 与采集线程一起永久卡死（表现为设备在线但永远「等待被控端/等待画面」）。所有重库
# 首次导入统一串行，p2p 的首次导入改到工作线程，主循环绝不再同步撞导入锁。
_HEAVY_IMPORT_LOCK = threading.Lock()
_MEDIA_PREHEAT_STARTED = False
# 媒体大库首次导入计时：主循环看门狗与采集管线卡顿判定在导入期间放宽阈值，
# 避免杀毒/磁盘抖动导致正常冷启动被误杀重启。
_MEDIA_IMPORT_STARTED_AT = 0.0
_MEDIA_IMPORT_TIMEOUT_SEC = 90.0
_MEDIA_IMPORT_HARD_TIMEOUT_SEC = 150.0


def load_media_modules() -> bool:
    """按需加载屏幕采集与编码依赖（只加载一次）。"""
    global np, av, dxcam, _MEDIA_LOADED, _MEDIA_IMPORT_STARTED_AT
    if _MEDIA_LOADED:
        return True
    with _HEAVY_IMPORT_LOCK:
        if _MEDIA_LOADED:
            return True
        _MEDIA_IMPORT_STARTED_AT = time.monotonic()
        try:
            import av as _av
            import numpy as _np

            # 2026-12-29 生产根因：dxcam 的顶层 import 会同步枚举 DXGI 输出并可能卡死在
            # COM 调用里，进而长期占住媒体加载锁，导致进程在线却永远 0 帧。这里不再预加载
            # dxcam，只在真正选择 DXGI 抓屏时由 _get_dxcam_camera 按需导入；已彻底删除 GDI/mss 30 帧兜底路径
            # 完全不碰 dxcam。
            _dxcam = None

            # 2026-12-29：cv2 原来在采集线程首帧时才 import，满负载下导入可卡 20 秒+
            # 并拖住首次出帧；这里一并加载（首次仍可能较慢，但不再另起后台预热线程抢 GIL）。
            try:
                import cv2 as _cv2
                try:
                    _cv2.setNumThreads(1)
                except Exception:  # noqa: BLE001
                    pass
            except Exception:  # noqa: BLE001
                pass
            av, dxcam, np = _av, _dxcam, _np
            _MEDIA_LOADED = True
        finally:
            _MEDIA_IMPORT_STARTED_AT = 0.0
    return True


# 系统声音回采（WASAPI loopback）：缺库或非 Windows 时音频能力静默降级，不阻断远控。
_soundcard = None
_SOUNDCARD_LOADED = False


def load_soundcard() -> bool:
    global _soundcard, _SOUNDCARD_LOADED
    if _SOUNDCARD_LOADED:
        return _soundcard is not None
    _SOUNDCARD_LOADED = True
    try:
        import soundcard as _mod

        _soundcard = _mod
    except Exception:  # noqa: BLE001 - 没有 soundcard 只是没有声音
        _soundcard = None
    return _soundcard is not None

def trim_working_set() -> None:
    """远控结束后把空闲页还给系统，避免一次观看后大库占用的物理内存长期驻留。"""
    try:
        kernel32 = ctypes.windll.kernel32
        kernel32.GetCurrentProcess.restype = ctypes.c_void_p
        psapi = ctypes.windll.psapi
        psapi.EmptyWorkingSet.argtypes = [ctypes.c_void_p]
        psapi.EmptyWorkingSet.restype = ctypes.c_bool
        psapi.EmptyWorkingSet(kernel32.GetCurrentProcess())
    except Exception:  # noqa: BLE001 - 回收失败不影响远控功能
        pass


# ────────────────────────── 输入注入（SendInput） ──────────────────────────

user32 = ctypes.WinDLL("user32", use_last_error=True)

INPUT_MOUSE = 0
INPUT_KEYBOARD = 1

MOUSEEVENTF_MOVE = 0x0001
MOUSEEVENTF_LEFTDOWN = 0x0002
MOUSEEVENTF_LEFTUP = 0x0004
MOUSEEVENTF_RIGHTDOWN = 0x0008
MOUSEEVENTF_RIGHTUP = 0x0010
MOUSEEVENTF_MIDDLEDOWN = 0x0020
MOUSEEVENTF_MIDDLEUP = 0x0040
MOUSEEVENTF_WHEEL = 0x0800
MOUSEEVENTF_HWHEEL = 0x01000
MOUSEEVENTF_ABSOLUTE = 0x8000
MOUSEEVENTF_VIRTUALDESK = 0x4000

KEYEVENTF_KEYUP = 0x0002
KEYEVENTF_UNICODE = 0x0004
KEYEVENTF_SCANCODE = 0x0008

SM_CXVIRTUALSCREEN = 78
SM_CYVIRTUALSCREEN = 79
SM_XVIRTUALSCREEN = 76
SM_YVIRTUALSCREEN = 77


class MOUSEINPUT(ctypes.Structure):
    _fields_ = [
        ("dx", wintypes.LONG),
        ("dy", wintypes.LONG),
        ("mouseData", wintypes.DWORD),
        ("dwFlags", wintypes.DWORD),
        ("time", wintypes.DWORD),
        ("dwExtraInfo", ctypes.POINTER(wintypes.ULONG)),
    ]


class KEYBDINPUT(ctypes.Structure):
    _fields_ = [
        ("wVk", wintypes.WORD),
        ("wScan", wintypes.WORD),
        ("dwFlags", wintypes.DWORD),
        ("time", wintypes.DWORD),
        ("dwExtraInfo", ctypes.POINTER(wintypes.ULONG)),
    ]


class HARDWAREINPUT(ctypes.Structure):
    _fields_ = [("uMsg", wintypes.DWORD), ("wParamL", wintypes.WORD), ("wParamH", wintypes.WORD)]


class INPUT(ctypes.Structure):
    class _U(ctypes.Union):
        _fields_ = [("mi", MOUSEINPUT), ("ki", KEYBDINPUT), ("hi", HARDWAREINPUT)]

    _anonymous_ = ("u",)
    _fields_ = [("type", wintypes.DWORD), ("u", _U)]


def _send(inp: INPUT) -> None:
    user32.SendInput(1, ctypes.byref(inp), ctypes.sizeof(INPUT))


def _mouse(flags: int, dx: int = 0, dy: int = 0, data: int = 0) -> None:
    inp = INPUT(type=INPUT_MOUSE)
    inp.mi = MOUSEINPUT(dx, dy, data & 0xFFFFFFFF, flags, 0, None)
    _send(inp)


def _key(vk: int, down: bool) -> None:
    inp = INPUT(type=INPUT_KEYBOARD)
    inp.ki = KEYBDINPUT(vk, 0, 0 if down else KEYEVENTF_KEYUP, 0, None)
    _send(inp)


def _unicode_char(ch: str) -> None:
    data = ch.encode("utf-16-le")
    for i in range(0, len(data), 2):
        code = int.from_bytes(data[i : i + 2], "little")
        for flags in (KEYEVENTF_UNICODE, KEYEVENTF_UNICODE | KEYEVENTF_KEYUP):
            inp = INPUT(type=INPUT_KEYBOARD)
            inp.ki = KEYBDINPUT(0, code, flags, 0, None)
            _send(inp)


def enable_dpi_awareness() -> None:
    """让本进程按物理像素工作，必须在任何取屏幕尺寸/发 SendInput 之前调用。

    为什么必须有（2026-12-05 真机实测）：本机显示器 2560×1440 @225% 缩放。
    不声明 DPI 感知时 GetSystemMetrics 只返回逻辑尺寸 1138×640，而 SendInput
    的绝对坐标是 0..65535 映射到物理屏幕，于是「点画面 75%,60%」鼠标只走到
    853,384（正好是 1920/2.25、864/2.25）——手机上表现为「点哪儿都偏」。
    """
    try:
        # 必须先声明 argtypes：64 位下不声明时 c_void_p(-4) 会被截成 32 位
        # 0xFFFFFFFC，SetProcessDpiAwarenessContext 静默返回假，DPI 感知其实没设上。
        user32.SetProcessDpiAwarenessContext.argtypes = [ctypes.c_void_p]
        user32.SetProcessDpiAwarenessContext.restype = ctypes.c_bool
        # PER_MONITOR_AWARE_V2 = -4；失败再退到旧的两档
        if user32.SetProcessDpiAwarenessContext(ctypes.c_void_p(-4)):
            return
    except Exception:  # noqa: BLE001 - 老系统没有这个入口
        pass
    try:
        ctypes.windll.shcore.SetProcessDpiAwareness(2)
        return
    except Exception:  # noqa: BLE001
        pass
    try:
        user32.SetProcessDPIAware()
    except Exception:  # noqa: BLE001
        pass


def virtual_desktop() -> tuple[int, int, int, int]:
    """整个虚拟桌面的 (宽, 高, 原点 x, 原点 y)，多显示器时是并集。"""
    w = user32.GetSystemMetrics(SM_CXVIRTUALSCREEN)
    h = user32.GetSystemMetrics(SM_CYVIRTUALSCREEN)
    x = user32.GetSystemMetrics(SM_XVIRTUALSCREEN)
    y = user32.GetSystemMetrics(SM_YVIRTUALSCREEN)
    return w, h, x, y


_MONITOR_RECT_CACHE: dict[str, object] = {"at": 0.0, "list": []}


def monitor_bounds(index: int = 0) -> tuple[int, int, int, int]:
    """返回被控端当前推流显示器的 (left, top, width, height)。

    2026-12-29 真机实报「虚拟鼠标点的地方不是大鼠标点的地方」：本机有两块屏
    （3440×1440 主屏 + 2560×1440 副屏，虚拟桌面 6000×1440），旧实现把 0..1
    归一化坐标乘到整块虚拟桌面上，点画面正中间会落到主屏 x=3000 而不是 1720，
    整屏横向偏移近一倍。输入坐标必须按当前采集的那块显示器映射，而不是并集。
    """
    now = time.monotonic()
    cached = _MONITOR_RECT_CACHE.get("list") or []
    if not cached or now - float(_MONITOR_RECT_CACHE.get("at") or 0.0) > 2.0:
        try:
            cached = list_monitors()
        except Exception:  # noqa: BLE001
            cached = []
        _MONITOR_RECT_CACHE["list"] = cached
        _MONITOR_RECT_CACHE["at"] = now
    idx = max(0, int(index))
    if cached and idx < len(cached):
        m = cached[idx]
        return int(m.get("left", 0)), int(m.get("top", 0)), int(m["width"]), int(m["height"])
    w, h, ox, oy = virtual_desktop()
    return ox, oy, w, h


def monitor_point(nx: float, ny: float, monitor: int = 0) -> tuple[int, int]:
    """把控制端 0..1 归一化坐标换算成被控显示器的物理像素。"""
    left, top, w, h = monitor_bounds(monitor)
    if w <= 0 or h <= 0:
        return left, top
    x = int(round(left + max(0.0, min(1.0, nx)) * (w - 1)))
    y = int(round(top + max(0.0, min(1.0, ny)) * (h - 1)))
    return max(left, min(left + w - 1, x)), max(top, min(top + h - 1, y))


def move_pointer(nx: float, ny: float, monitor: int = 0) -> None:
    """控制端给 0..1 归一化坐标，换算成被控显示器物理像素并直接落点。

    为什么不用 SendInput 的 MOUSEEVENTF_ABSOLUTE（2026-12-05 真机实测）：
    本机 2560×1440 @225% 缩放下，ABSOLUTE 的 0..65535 归一化会被系统按一套
    额外的缩放折算，实测点 (0.75, 0.6) 光标只到 (569, 320)，等于手感「点哪儿
    都偏」。命中率优先，改用 SetCursorPos 直接给物理像素；进程已声明 DPI 感知，
    这里的坐标就是真实的屏幕像素。
    """
    left, top, w, h = monitor_bounds(monitor)
    if w <= 0 or h <= 0:
        return
    x, y = monitor_point(nx, ny, monitor)
    if os.environ.get("IHUI_DEBUG_INPUT") == "1":
        print(
            f"[dbg] move {nx:.3f},{ny:.3f} -> {x},{y} "
            f"(显示器 {monitor} {w}x{h} @{left},{top})",
            flush=True,
        )
    ok = user32.SetCursorPos(x, y)
    if os.environ.get("IHUI_DEBUG_INPUT") == "1":
        pt = wintypes.POINT()
        user32.GetCursorPos(ctypes.byref(pt))
        print(f"[dbg] SetCursorPos ret={ok} 实际光标 {pt.x},{pt.y}", flush=True)


# https://developer.mozilla.org/docs/Web/API/KeyboardEvent/code
CODE_TO_VK = {
    "KeyA": 0x41, "KeyB": 0x42, "KeyC": 0x43, "KeyD": 0x44, "KeyE": 0x45, "KeyF": 0x46,
    "KeyG": 0x47, "KeyH": 0x48, "KeyI": 0x49, "KeyJ": 0x4A, "KeyK": 0x4B, "KeyL": 0x4C,
    "KeyM": 0x4D, "KeyN": 0x4E, "KeyO": 0x4F, "KeyP": 0x50, "KeyQ": 0x51, "KeyR": 0x52,
    "KeyS": 0x53, "KeyT": 0x54, "KeyU": 0x55, "KeyV": 0x56, "KeyW": 0x57, "KeyX": 0x58,
    "KeyY": 0x59, "KeyZ": 0x5A,
    "Digit0": 0x30, "Digit1": 0x31, "Digit2": 0x32, "Digit3": 0x33, "Digit4": 0x34,
    "Digit5": 0x35, "Digit6": 0x36, "Digit7": 0x37, "Digit8": 0x38, "Digit9": 0x39,
    "Numpad0": 0x60, "Numpad1": 0x61, "Numpad2": 0x62, "Numpad3": 0x63, "Numpad4": 0x64,
    "Numpad5": 0x65, "Numpad6": 0x66, "Numpad7": 0x67, "Numpad8": 0x68, "Numpad9": 0x69,
    "NumpadAdd": 0x6B, "NumpadSubtract": 0x6D, "NumpadMultiply": 0x6A, "NumpadDivide": 0x6F,
    "NumpadDecimal": 0x6E, "NumpadEnter": 0x0D,
    "F1": 0x70, "F2": 0x71, "F3": 0x72, "F4": 0x73, "F5": 0x74, "F6": 0x75,
    "F7": 0x76, "F8": 0x77, "F9": 0x78, "F10": 0x79, "F11": 0x7A, "F12": 0x7B,
    "Enter": 0x0D, "Escape": 0x1B, "Tab": 0x09, "Backspace": 0x08, "Delete": 0x2E,
    "Insert": 0x2D, "Home": 0x24, "End": 0x23, "PageUp": 0x21, "PageDown": 0x22,
    "ArrowLeft": 0x25, "ArrowUp": 0x26, "ArrowRight": 0x27, "ArrowDown": 0x28,
    "Space": 0x20, "CapsLock": 0x14, "NumLock": 0x90, "ScrollLock": 0x91,
    "ShiftLeft": 0xA0, "ShiftRight": 0xA1, "ControlLeft": 0xA2, "ControlRight": 0xA3,
    "AltLeft": 0xA4, "AltRight": 0xA5, "MetaLeft": 0x5B, "MetaRight": 0x5C,
    "ContextMenu": 0x5D, "PrintScreen": 0x2C, "Pause": 0x13,
    "Semicolon": 0xBA, "Equal": 0xBB, "Comma": 0xBC, "Minus": 0xBD, "Period": 0xBE,
    "Slash": 0xBF, "Backquote": 0xC0, "BracketLeft": 0xDB, "Backslash": 0xDC,
    "BracketRight": 0xDD, "Quote": 0xDE, "AudioVolumeUp": 0xAF, "AudioVolumeDown": 0xAE, "AudioVolumeMute": 0xAD,
}

BUTTON_FLAGS = {
    ("left", True): MOUSEEVENTF_LEFTDOWN,
    ("left", False): MOUSEEVENTF_LEFTUP,
    ("right", True): MOUSEEVENTF_RIGHTDOWN,
    ("right", False): MOUSEEVENTF_RIGHTUP,
    ("middle", True): MOUSEEVENTF_MIDDLEDOWN,
    ("middle", False): MOUSEEVENTF_MIDDLEUP,
}


def apply_input(event: dict, monitor: int = 0) -> None:
    kind = event.get("type")
    if os.environ.get("IHUI_DEBUG_INPUT") == "1":
        print(f"[dbg] input {json.dumps(event, ensure_ascii=False)}", flush=True)
    if kind == "mouse_move":
        move_pointer(float(event.get("x", 0)), float(event.get("y", 0)), monitor)
    elif kind == "mouse_button":
        flags = BUTTON_FLAGS.get((str(event.get("button")), bool(event.get("down"))))
        if flags:
            _mouse(flags)
    elif kind == "mouse_rel":
        # 虚拟鼠标/Touchpad 的相对位移：落点用 SetCursorPos 的绝对坐标累加，
        # 不走 SendInput 的 MOUSEEVENTF_MOVE —— 后者会被 Windows「提高指针精确度」
        # 的指针加速曲线非线性放大（2026-12-10 实报 Y 轴只走应走路程的 1/4）。
        # 坐标按当前推流显示器（不是虚拟桌面并集）线性累加。
        left, top, mw, mh = monitor_bounds(monitor)
        if mw > 0 and mh > 0:
            pt = wintypes.POINT()
            user32.GetCursorPos(ctypes.byref(pt))
            nx = (pt.x - left) / max(1, mw - 1) + float(event.get("dx", 0))
            ny = (pt.y - top) / max(1, mh - 1) + float(event.get("dy", 0))
            move_pointer(min(1.0, max(0.0, nx)), min(1.0, max(0.0, ny)), monitor)
    elif kind == "mouse_wheel":
        # 控制端一格 = 1，Windows 一格 = 120
        _mouse(MOUSEEVENTF_WHEEL, data=int(event.get("delta", 0)) * 120)
    elif kind == "key":
        vk = CODE_TO_VK.get(str(event.get("code")))
        if vk:
            _key(vk, bool(event.get("down")))
    elif kind == "text":
        for ch in str(event.get("text", "")):
            _unicode_char(ch)


# ────────────────────────── 屏幕采集 + H.264 编码 ──────────────────────────




PRIVACY_SCRIPT = """
import ctypes
import os
import tkinter as tk
import tkinter.font as tkfont
font_path = os.environ.get('IHUI_PRIVACY_FONT_PATH', '')
font_loaded = False
if font_path and os.path.isfile(font_path):
    try:
        # FR_PRIVATE(0x10)：只给本进程注册随包字体，不写入被控端系统字体表。
        font_loaded = bool(ctypes.windll.gdi32.AddFontResourceExW(font_path, 0x10, None))
    except Exception:
        font_loaded = False
r = tk.Tk()
r.attributes('-fullscreen', True)
r.attributes('-topmost', True)
r.overrideredirect(True)
r.configure(bg='black')
ui_font = 'HarmonyOS Sans SC' if font_loaded and 'HarmonyOS Sans SC' in tkfont.families(r) else 'Microsoft YaHei'
tk.Label(r, text='屏幕已隐藏', fg='#2a2a2a', bg='black', font=(ui_font, 28)).pack(expand=True)
r.mainloop()
"""

_privacy_proc = None


def _privacy_font_path() -> str:
    """随包 HarmonyOS Sans SC 字体路径；开发目录回落到主站公开字体。"""
    here = os.path.dirname(os.path.abspath(__file__))
    candidates = (
        os.path.join(here, "fonts", "HarmonyOS_Sans_SC.ttf"),
        os.path.normpath(os.path.join(here, "..", "..", "web", "public", "fonts", "HarmonyOS_Sans_SC.ttf")),
    )
    for candidate in candidates:
        if os.path.isfile(candidate):
            return candidate
    return candidates[0]


def set_privacy(on: bool) -> None:
    """控制端开关隐私屏幕：在被控端盖一层全屏黑窗，防止旁人看到画面。"""
    global _privacy_proc
    if on:
        if _privacy_proc is not None and _privacy_proc.poll() is None:
            return
        try:
            env = os.environ.copy()
            env["IHUI_PRIVACY_FONT_PATH"] = _privacy_font_path()
            _privacy_proc = subprocess.Popen(
                [sys.executable, "-c", PRIVACY_SCRIPT],
                creationflags=0x08000000,
                env=env,
            )
            print("[host] 隐私屏幕已开启", flush=True)
        except Exception as exc:
            print(f"[host] 隐私屏幕开启失败：{exc}", flush=True)
    else:
        if _privacy_proc is not None:
            try:
                _privacy_proc.terminate()
                _privacy_proc.wait(timeout=3)
            except Exception:
                try:
                    _privacy_proc.kill()
                except Exception:
                    pass
            _privacy_proc = None
            print("[host] 隐私屏幕已关闭", flush=True)


# ─────────────────── 剪贴板 / 多屏 / 文件传输（2026-12-08） ───────────────────

REMOTE_FILE_DIR = os.path.join(os.path.expanduser("~"), "Downloads", "IHUI-Remote")
FILE_MAX_BYTES = 200 * 1024 * 1024
# 跨连接断点续传：按客户端 resume_key 暂存未完成上传（仅同进程内，10 分钟无活动清理）。
RESUMABLE_UPLOADS: dict[str, dict] = {}
RESUMABLE_TTL_SECONDS = 600
# 与 packages/shared/src/constants/remote-clipboard.ts 的 REMOTE_CLIPBOARD_MAX_CHARS 保持一致。
CLIP_TEXT_LIMIT = 256 * 1024

_CF_UNICODETEXT = 13
_GMEM_MOVEABLE = 0x0002
_kernel32 = ctypes.windll.kernel32


def read_clipboard_text() -> str:
    """读 Windows 剪贴板文本；非文本内容或剪贴板被占用时返回空串。"""
    if not user32.OpenClipboard(None):
        return ""
    try:
        handle = user32.GetClipboardData(_CF_UNICODETEXT)
        if not handle:
            return ""
        ptr = _kernel32.GlobalLock(handle)
        if not ptr:
            return ""
        try:
            return ctypes.wstring_at(ptr)[:CLIP_TEXT_LIMIT]
        finally:
            _kernel32.GlobalUnlock(handle)
    finally:
        user32.CloseClipboard()


def clipboard_text_allowed(text: str) -> bool:
    """纯文本剪贴板上限：空文本与超过上限的内容都拒绝，不截断后静默写入半截内容。"""
    return isinstance(text, str) and 0 < len(text) <= CLIP_TEXT_LIMIT


def unique_remote_upload_path(directory: str, raw_name: str) -> str:
    """生成不覆盖已有文件的安全上传路径：去路径分隔符/控制字符，重名追加 (1)(2)。"""
    cleaned = "".join(ch for ch in str(raw_name or "") if ch >= " " and ch not in '/\\:*?"<>|')
    base = os.path.basename(cleaned).strip().strip(".") or "upload.bin"
    os.makedirs(directory, exist_ok=True)
    candidate = os.path.join(directory, base)
    if not os.path.exists(candidate):
        return candidate
    stem, ext = os.path.splitext(base)
    for index in range(1, 10001):
        candidate = os.path.join(directory, f"{stem} ({index}){ext}")
        if not os.path.exists(candidate):
            return candidate
    return os.path.join(directory, f"{stem}-{int(time.time() * 1000)}{ext}")


def write_clipboard_text(text: str) -> bool:
    """把控制端剪贴板写进 Windows 剪贴板；失败返回 False，不抛异常。"""
    if not clipboard_text_allowed(text):
        return False
    if not user32.OpenClipboard(None):
        return False
    try:
        user32.EmptyClipboard()
        size = (len(text) + 1) * 2
        handle = _kernel32.GlobalAlloc(_GMEM_MOVEABLE, size)
        if not handle:
            return False
        ptr = _kernel32.GlobalLock(handle)
        if not ptr:
            _kernel32.GlobalFree(handle)
            return False
        try:
            ctypes.memmove(ptr, ctypes.create_unicode_buffer(text), size)
        finally:
            _kernel32.GlobalUnlock(handle)
        # SetClipboardData 成功后内存所有权归系统，不能再 GlobalFree
        return bool(user32.SetClipboardData(_CF_UNICODETEXT, handle))
    finally:
        user32.CloseClipboard()


def _enum_monitors_win32() -> list[dict]:
    """用 Win32 API 枚举物理显示器，不依赖 mss（生产 venv 未装 mss 也能切屏）。"""
    class RECT(ctypes.Structure):
        _fields_ = [
            ("left", wintypes.LONG),
            ("top", wintypes.LONG),
            ("right", wintypes.LONG),
            ("bottom", wintypes.LONG),
        ]

    class MONITORINFO(ctypes.Structure):
        _fields_ = [
            ("cbSize", wintypes.DWORD),
            ("rcMonitor", RECT),
            ("rcWork", RECT),
            ("dwFlags", wintypes.DWORD),
        ]

    user32 = ctypes.windll.user32
    found: list[dict] = []
    enum_proc = ctypes.WINFUNCTYPE(
        wintypes.BOOL, wintypes.HANDLE, wintypes.HDC, ctypes.POINTER(RECT), wintypes.LPARAM
    )

    def _collect(hmon, _hdc, _rect, _lparam):
        info = MONITORINFO()
        info.cbSize = ctypes.sizeof(MONITORINFO)
        if user32.GetMonitorInfoW(hmon, ctypes.byref(info)):
            r = info.rcMonitor
            found.append(
                {
                    "width": int(r.right - r.left),
                    "height": int(r.bottom - r.top),
                    "left": int(r.left),
                    "top": int(r.top),
                    "primary": bool(info.dwFlags & 1),
                }
            )
        return True

    callback = enum_proc(_collect)
    user32.GetMonitorInfoW.argtypes = [wintypes.HANDLE, ctypes.c_void_p]
    user32.GetMonitorInfoW.restype = wintypes.BOOL
    user32.EnumDisplayMonitors.argtypes = [wintypes.HDC, ctypes.c_void_p, enum_proc, wintypes.LPARAM]
    user32.EnumDisplayMonitors.restype = wintypes.BOOL
    if not user32.EnumDisplayMonitors(0, 0, callback, 0):
        return []
    found.sort(key=lambda m: (not m["primary"], m["left"], m["top"]))
    return [
        {
            "index": index,
            "width": m["width"],
            "height": m["height"],
            "left": m["left"],
            "top": m["top"],
        }
        for index, m in enumerate(found)
    ]


def current_monitor_size(index: int = 0) -> tuple[int, int]:
    """显示器当前的实际像素尺寸。

    2026-12-10 实报「连上后画面全黑、帧率却有三四十」：推流中途分辨率被改
    （RDP 断开/缩放切换会把桌面从 2560×1440 变成 1280×720），采集线程还按旧尺寸
    建好的编码器硬编新尺寸的帧，编出来就是一整片黑。开始推流时按现值校验一次，
    尺寸对不上就重建管线，别让用户对着黑屏。
    """
    monitors = list_monitors()
    if not monitors:
        return (0, 0)
    idx = max(0, int(index))
    if idx >= len(monitors):
        idx = 0
    mon = monitors[idx]
    return int(mon["width"]), int(mon["height"])


# 中继服务器公网上行约 8.9Mbps：2027-01-02 真机实测 8Mbps 会吃满九成上行，
# 视频把服务端发送队列灌满后控制面 pong 被压在后面，端到端延迟从 40ms 抬到 1~2 秒。
# 安全档下调到 5.5Mbps，留出约 3.4Mbps 余量给 TCP 重传/控制消息/临时波动，保低延迟稳定；
# 只有真正高于安全档的直连才需要标记 p2p_direct 阻止断连时倒灌中继。
RELAY_SAFE_BITRATE_MBPS = 5.5


def clamp_relay_request_bitrate(bitrate_mbps: float, direct_active: bool) -> float:
    """非 P2P 直连一律封顶到中继安全档，防止旧控制端/异常请求把服务端上行打满。"""
    value = float(bitrate_mbps)
    return value if direct_active else min(value, RELAY_SAFE_BITRATE_MBPS)


def pipeline_direct_cap_active(direct: bool, bitrate_mbps: float) -> bool:
    """只有「直连 + 请求码率高于中继安全档」才进入高码率防倒灌模式。"""
    return bool(direct) and float(bitrate_mbps) > RELAY_SAFE_BITRATE_MBPS


def effective_encode_width(
    req_width: int | None,
    max_width_cap: int | None = None,
    default_width: int | None = None,
) -> int:
    """把画质档位宽度折算成实际生效的编码宽度上限。

    控制端「原画」档传 width=0（不限宽），「超清」档传 1920；而 AVCC/fMP4 编码
    默认都受 IHUI_AVCC_MAX_WIDTH(默认 1920)封顶，两者实际输出完全相同。若直接拿原始
    width 比较是不是同一套参数，切档时会被误判成参数变化而重建整条采集管线（黑屏跳帧）。
    这里统一折算成最终生效值，保证同参数切档原地复用、不重建。
    """
    if max_width_cap is None:
        max_width_cap = int(os.environ.get("IHUI_AVCC_MAX_WIDTH", "1920") or "0")
    if default_width is None:
        default_width = int(os.environ.get("IHUI_ENCODE_WIDTH", "1920"))
    raw_width = default_width if req_width is None else int(req_width)
    if max_width_cap > 0:
        return max_width_cap if raw_width <= 0 else min(raw_width, max_width_cap)
    return raw_width


def effective_view_encode_width(
    req_width: int | None,
    view_height: int | None,
    screen_width: int | None,
    screen_height: int | None,
    max_width_cap: int | None = None,
    default_width: int | None = None,
) -> int:
    """按控制端实际显示高度收紧编码宽度，避免手机小屏白白编解码 1080p 再缩回 720p。

    2027-01-02 真机实测：手机横屏全屏远控画面实际只有 1280x720，被控端却仍按 1920x1080
    编码，手机解码后再缩到 1280x720 显示——多出 2.25 倍像素的缩放、编码、解码和 Surface
    缩放开销。控制端在 start 里带上自己可见画面高度 viewHeight 后，按被控屏宽高比换算
    刚好覆盖该高度的编码宽度（1280x720 手机屏 → 1280x720 编解码），端到端再省几毫秒；
    未带 viewHeight 的旧客户端、竖向小窗或关闭宽度封顶时保持原逻辑不变。
    """
    base = effective_encode_width(req_width, max_width_cap, default_width)
    if base <= 0:
        return base
    try:
        vh = int(view_height or 0)
        sw = int(screen_width or 0)
        sh = int(screen_height or 0)
    except (TypeError, ValueError):
        return base
    if vh <= 0 or sw <= 0 or sh <= 0:
        return base
    want = int(round(vh * sw / sh)) & ~1
    want = max(320, want)
    return min(base, want)


def pipeline_screen_ok(pipe: object, monitor: int) -> bool:
    """复用已有采集管线前，确认它抓的尺寸还是当前屏幕尺寸。"""
    width = int(getattr(pipe, "width", 0) or 0)
    height = int(getattr(pipe, "height", 0) or 0)
    if not width or not height:
        return True
    cur_w, cur_h = current_monitor_size(monitor)
    if not cur_w or not cur_h:
        return True
    return (cur_w, cur_h) == (width, height)


def stalled_pipeline_stop_action(
    phase: object,
    thread_alive: bool,
    viewer_watching: bool,
    same_pipe: bool,
) -> str:
    """采集管线 stop() 超时后的处置：detach_import / keep / exit。

    - import：旧线程只是堵在媒体模块导入锁上，拿到锁看到 running=False 会自行退出；
    - keep：期间控制端重新连入或管线已被替换，不在有人观看时退出进程；
    - exit：运行期采集线程 12 秒仍未退出（疑似 DXGI 卡死），分离旧线程会把坏掉的
      DXGI 状态留在进程里，下一次入流又要等看门狗 4 秒 + 重建失败才退出。趁无人
      观看直接退出进程，由守护 3 秒内拉起干净的 DXGI 60 帧进程。
    """
    if phase == "import" and thread_alive:
        return "detach_import"
    if viewer_watching or not same_pipe:
        return "keep"
    return "exit"


def list_monitors() -> list[dict]:
    """枚举显示器：Win32 API 优先（零依赖），失败时回退 mss。"""
    if sys.platform == "win32":
        try:
            monitors = _enum_monitors_win32()
            if monitors:
                return monitors
        except Exception as exc:  # noqa: BLE001 - 继续尝试 mss 回退
            print(f"[host] Win32 枚举显示器失败：{exc}", flush=True)
    try:
        import mss

        with mss.mss() as sct:
            out = []
            for index, mon in enumerate(sct.monitors[1:]):
                out.append(
                    {
                        "index": index,
                        "width": int(mon["width"]),
                        "height": int(mon["height"]),
                        "left": int(mon["left"]),
                        "top": int(mon["top"]),
                    }
                )
            return out
    except Exception:  # noqa: BLE001 - 枚举失败不该断会话
        return []


_LOOP_HEARTBEAT = {"armed": False, "last": 0.0}
_LOOP_HEARTBEAT_TASK = None
_ACTIVE_LOOP = None
_LOOP_WATCHDOG_STARTED = False
_LOOP_HEARTBEAT_INTERVAL_SEC = 0.5
# 生产 09:47–10:56 部署构建/内存抖动期间，整机调度停顿曾多次超过 15 秒，旧阈值
# 把仍会恢复的被控端反复杀掉重启，形成重启循环。60 秒足够覆盖整机卡顿，又能在
# 事件循环真正卡死（Python 层无法自愈）时由进程内看门狗兜底重启。
_LOOP_WATCHDOG_STALL_SEC = 60.0
_HEARTBEAT_FILE = os.environ.get("IHUI_REMOTE_HEARTBEAT_FILE", "").strip() or os.path.join(
    os.path.expanduser("~"), ".ihui", "remote-host.heartbeat"
)
_HEARTBEAT_MMAP = None
_HEARTBEAT_MMAP_TRIED = False


class _AsyncLogStream:
    """把 stdout/stderr 写入移到后台线程：磁盘 I/O 被构建/杀毒打满时，
    事件循环与采集线程的 print 只入有界队列，绝不阻塞或拖死主循环。"""

    _ihui_async_log = True

    def __init__(self, target, name: str):
        self._target = target
        self._name = name
        self.encoding = getattr(target, "encoding", None) or "utf-8"
        self.errors = getattr(target, "errors", None) or "replace"
        self._queue: queue.Queue = queue.Queue(maxsize=1024)
        if target is not None:
            threading.Thread(target=self._drain, name=f"ihui-{name}-log", daemon=True).start()

    def write(self, text) -> int:
        data = str(text)
        if not data:
            return 0
        if self._target is None:
            return len(data)
        try:
            self._queue.put_nowait(data)
        except queue.Full:
            pass
        return len(data)

    def flush(self) -> None:
        return None

    def isatty(self) -> bool:
        return False

    def writable(self) -> bool:
        return True

    def fileno(self) -> int:
        if self._target is None:
            raise OSError("log stream has no fileno")
        return self._target.fileno()

    def _drain(self) -> None:
        target = self._target
        while True:
            try:
                chunk = self._queue.get(timeout=0.5)
            except queue.Empty:
                try:
                    target.flush()
                except Exception:  # noqa: BLE001
                    pass
                continue
            try:
                target.write(chunk)
            except Exception:  # noqa: BLE001
                pass
            finally:
                self._queue.task_done()
            if self._queue.empty():
                try:
                    target.flush()
                except Exception:  # noqa: BLE001
                    pass


def install_nonblocking_stdio() -> None:
    """启动最早期安装异步日志包装；重复调用无副作用。"""
    for name in ("stdout", "stderr"):
        stream = getattr(sys, name, None)
        if stream is not None and getattr(stream, "_ihui_async_log", False):
            continue
        setattr(sys, name, _AsyncLogStream(stream, name))


def flush_async_stdio(timeout: float = 0.5) -> None:
    """退出前最多等一小会儿让日志线程落盘；磁盘卡死时绝不无限等。"""
    deadline = time.monotonic() + max(0.0, timeout)
    for name in ("stdout", "stderr"):
        stream = getattr(sys, name, None)
        q = getattr(stream, "_queue", None)
        if q is None:
            continue
        while time.monotonic() < deadline:
            if getattr(q, "unfinished_tasks", 0) <= 0:
                break
            time.sleep(0.02)


def _open_heartbeat_map():
    global _HEARTBEAT_MMAP, _HEARTBEAT_MMAP_TRIED
    if _HEARTBEAT_MMAP is not None or _HEARTBEAT_MMAP_TRIED:
        return _HEARTBEAT_MMAP
    _HEARTBEAT_MMAP_TRIED = True
    if heartbeat_bus is None:
        return None
    try:
        _HEARTBEAT_MMAP = heartbeat_bus.open_map()
    except Exception:  # noqa: BLE001
        _HEARTBEAT_MMAP = None
    return _HEARTBEAT_MMAP


def touch_loop_heartbeat() -> None:
    """主事件循环每 0.5 秒更新一次共享内存心跳（不落盘，磁盘打满也不阻塞）。"""
    mm = _open_heartbeat_map()
    if mm is not None:
        try:
            heartbeat_bus.write_tick(mm, time.monotonic_ns())
            return
        except Exception:  # noqa: BLE001
            pass
    # 共享内存不可用时的兼容兜底（正常 Windows 路径不会走到这里）
    try:
        os.makedirs(os.path.dirname(_HEARTBEAT_FILE), exist_ok=True)
        with open(_HEARTBEAT_FILE, "w", encoding="utf-8") as fh:
            fh.write(str(time.time()))
    except OSError:
        pass


def start_loop_watchdog() -> None:
    """2026-12-29 实修：进程内第二道保险。主事件循环被同步阻塞卡住超过 60 秒时，
    等 2 秒再确认一次（避免整机卡顿刚恢复、事件循环还没来得及续心跳的瞬间误杀），
    仍无心跳才退出等待 daemon 拉起；全程用单调时钟避免系统时间跳变误判。"""
    global _LOOP_WATCHDOG_STARTED
    if _LOOP_WATCHDOG_STARTED:
        return
    _LOOP_WATCHDOG_STARTED = True

    def _watch() -> None:
        while True:
            time.sleep(1.0)
            if not _LOOP_HEARTBEAT["armed"]:
                continue
            if (
                _MEDIA_IMPORT_STARTED_AT
                and time.monotonic() - _MEDIA_IMPORT_STARTED_AT < _MEDIA_IMPORT_HARD_TIMEOUT_SEC
            ):
                continue
            if time.monotonic() - float(_LOOP_HEARTBEAT["last"]) <= _LOOP_WATCHDOG_STALL_SEC:
                continue
            # 2026-12-29 生产二次根因：心跳协程任务可能因未保留强引用/异常退出而停止续写，
            # 此时主循环、推流、WS 都还活着，却会被看门狗误判「主循环卡死」强杀重启（code=75）。
            # 先向事件循环投递一个探针回调：只要主循环还能调度就会立刻执行并刷新心跳，绝不误杀；
            # 探针 2 秒内没执行才说明事件循环真的被同步调用堵死，再进入退出判定。
            loop = _ACTIVE_LOOP
            if loop is not None and not loop.is_closed():
                probe_done = threading.Event()

                def _probe(_done=probe_done):
                    _LOOP_HEARTBEAT["last"] = time.monotonic()
                    _done.set()

                try:
                    loop.call_soon_threadsafe(_probe)
                except Exception:  # noqa: BLE001
                    pass
                if probe_done.wait(2.0):
                    continue
            # 整机被构建/换页卡住时看门狗线程和事件循环会一起停顿；醒来后先给
            # 事件循环一个调度恢复窗口，若它确实只是被系统饿住，会在这里补上心跳。
            time.sleep(2.0)
            if time.monotonic() - float(_LOOP_HEARTBEAT["last"]) <= _LOOP_WATCHDOG_STALL_SEC:
                continue
            try:
                print(
                    f"[host] 主循环超过 {int(_LOOP_WATCHDOG_STALL_SEC)} 秒无心跳，判定事件循环卡死：立即退出等待守护重启",
                    flush=True,
                )
                flush_async_stdio(0.3)
            except Exception:  # noqa: BLE001
                pass
            # 2026-12-29 根因修复：卡死路径绝不调 faulthandler.dump_traceback，也不做
            # traceback.format_stack 遍历（实测两者都会和卡在 C 扩展里的采集线程互锁，
            # 把 GIL 攥住十几秒到上百秒，os._exit 都被拖住）。直接退出，越干净越可靠。
            os._exit(75)

    threading.Thread(target=_watch, name="ihui-loop-watchdog", daemon=True).start()


def split_annexb(data: bytes):
    """把 Annex-B 字节流拆成 NALU 列表。

    2026-12-30 高负载实修：旧实现逐字节 Python 循环扫描 1080p 帧（每帧 10–20KB），
    高负载下占用编码线程约 2–3ms 抢 GIL；改用 bytes.find 在 C 层定位起始码，
    保持原有「00 00 01 为界、4 字节起始码多出的前导 0 留在上一段尾部」的语义。
    """
    if not data:
        return []
    sep = b"\x00\x00\x01"
    out = []
    start = -1
    pos = 0
    n = len(data)
    while True:
        idx = data.find(sep, pos)
        if idx < 0:
            break
        if start >= 0:
            out.append(data[start:idx])
        start = idx + 3
        pos = start
    if start >= 0 and start < n:
        out.append(data[start:])
    if not out:
        out.append(data)
    return out


def build_avcc(sps: bytes, pps: bytes) -> bytes:
    """AVCDecoderConfigurationRecord：WebCodecs 的 description 就吃这一串。"""
    return (
        bytes([1, sps[1], sps[2], sps[3], 0xFF, 0xE1])
        + len(sps).to_bytes(2, "big")
        + sps
        + bytes([1])
        + len(pps).to_bytes(2, "big")
        + pps
    )


def to_avcc(nalus) -> bytes:
    """每段 NALU 前补 4 字节大端长度。"""
    parts = []
    for nal in nalus:
        parts.append(len(nal).to_bytes(4, "big"))
        parts.append(nal)
    return b"".join(parts)


def avcc_nvenc_preset(bitrate_mbps: float) -> str:
    """NVENC 预设统一 p1：高负载下 p4 硬件编码延迟翻倍会直接跌破 60 帧。"""
    # 2026-12-30 高负载实测（系统 20 逻辑核 60%~90% 被并发编译/渲染占用）：
    # nvidia-smi 硬编码会话延迟 p4=7121µs、p1=3618µs；p4 编码线程每帧 17~21ms、
    # 掉到 45~58 帧并排队丢帧；p1 编码线程降到约 7~9ms，实时日志与全动态基准均恢复 60.0 帧。
    # 新控制端已用帧内刷新摊平大关键帧，p1 仅在首帧/按需恢复时出 IDR，码率由 CBR 封顶。
    return "p1"


def avcc_nvenc_options(
    bitrate_mbps: float, keyframe_request: bool = False
) -> dict[str, str]:
    """AVCC 路径 NVENC 选项：老控制端保留每秒周期 IDR，支持按需请求的新控制端才启用帧内刷新。"""
    options = {
        "preset": avcc_nvenc_preset(bitrate_mbps),
        "tune": "ull",
        "rc": "cbr",
        "delay": "0",
        "zerolatency": "1",
        "surfaces": "4",
        "g": "60",
        # 对齐开源 Sunshine / Moonlight 的最低延迟组合：显式锁死单遍、零提前量、无 B 帧参考，
        # 并打开 nonref_p（自动插入非参考 P 帧）——P2P 视频通道改成不可靠无序后，单包丢失只会
        # 掉这一帧的画面，不会让后续 P 帧继续引用缺失帧而花屏到下一次 IDR。
        "rc-lookahead": "0",
        "multipass": "disabled",
        "b_ref_mode": "disabled",
        "nonref_p": "1",
        "lookahead_level": "0",
        # 注意：h264_nvenc 只认 no-scenecut（布尔开关），sc_threshold 会被 FFmpeg 静默忽略；
        # 禁场景切换额外强插大关键帧，避免除周期 IDR 外多出不可控尖峰。
        "no-scenecut": "1",
    }
    if keyframe_request:
        # 每秒一次的大 IDR（实测约 200KB）会在 P2P 通道上顶出 47ms 到达缺口；
        # 新控制端声明 keyframeReq 后改 intra-refresh 把刷新宏块摊到后续帧里，首帧仍是 IDR，
        # 之后由控制端按需请求 IDR（forced-idr 让 frame.pict_type=I 真正产出带 SPS/PPS 的 IDR）。
        # 老控制端不会发请求，继续走上面的每秒周期 IDR，不能直接丢掉周期 IDR 导致旧页面黑屏。
        options.update(
            {
                "intra-refresh": "1",
                "forced-idr": "1",
            }
        )
    return options


def make_encoder(
    width: int, height: int, fps: int, bitrate_mbps: float, keyframe_request: bool = False
):
    """优先 NVENC（RTX 上延迟最低），不行退回 libx264。"""
    load_media_modules()
    bitrate = int(bitrate_mbps * 1_000_000)
    avcc_nvenc = avcc_nvenc_options(bitrate_mbps, keyframe_request)
    # 支持按需关键帧的新控制端已启用帧内刷新，刷新周期放宽到 4 秒（每帧刷新的宏块
    # 摊薄到 1/240），避免 1 秒周期把刷新集中成一个固定大帧；控制端丢参考/花屏时仍由
    # __keyframe_req 立即请求 IDR（网页端已按 250ms 节流重试请求）。
    avcc_nvenc["g"] = str(max(1, fps * 4 if keyframe_request else fps))
    for name, options in (
        (
            "h264_nvenc",
            avcc_nvenc,
        ),
        (
            "libx264",
            {
                "preset": "ultrafast",
                "tune": "zerolatency",
                "x264-params": f"repeat-headers=1:rc-lookahead=0:sync-lookahead=0:keyint={max(1, fps)}",
            },
        ),
    ):
        try:
            ctx = av.CodecContext.create(name, "w")
            ctx.width = width
            ctx.height = height
            ctx.pix_fmt = "yuv420p"
            ctx.time_base = Fraction(1, fps)
            ctx.framerate = Fraction(fps, 1)
            ctx.bit_rate = bitrate
            ctx.gop_size = max(1, fps)
            ctx.max_b_frames = 0
            # 2026-12-31 真实 24 路满载 + 全动态桌面 A/B 实测（三轮取中位）：
            # NVENC 默认 VBV（2 倍码率≈2 秒）单帧可放到 140~350KB，到达缺口 35~80ms；
            # 0.125 秒（8Mbps 时 1Mbit）反而让 NVENC 编码变慢，P99 27~29ms，不采用；
            # 0.25 秒（2Mbit）大帧 80~111KB，单向 P99 7~9ms；
            # 0.1875 秒（1.5Mbit）大帧 40~85KB，P95 18.7~20.5ms / P99 24~28ms，
            # 单向 P50 3.3~3.5ms / P95 4.6~4.8ms / P99 5.2~5.6ms，综合最优。
            vbv_bits = max(500_000, int(bitrate * 0.1875))
            ctx.rc_buffer_size = vbv_bits
            ctx.bit_rate_tolerance = vbv_bits
            ctx.options = options
            ctx.open()
            print(
                f"[host] 编码器 {name} {width}x{height}@{fps} {bitrate_mbps}Mbps preset={options.get('preset')}"
                f" vbv={ctx.rc_buffer_size // 1000}kb",
                flush=True,
            )
            return ctx, name
        except Exception as exc:  # noqa: BLE001 - 逐个尝试，最后才报错
            print(f"[host] {name} 不可用：{exc}", flush=True)
    raise RuntimeError("没有可用的 H.264 编码器")


# ────────────────────────── 光标叠加（让控制端看得见指针） ──────────────────────────
# 2026-12-06 机主实报「没有鼠标指针，我都没法控制」。DXGI Desktop Duplication 与
# GDI BitBlt 拿到的桌面位图都不含硬件光标（光标是独立叠加层，不在桌面表面上），
# 所以推过去的分辨率再高也没有指针。这里每帧读一次 GetCursorInfo，把光标图标按
# alpha 混合进帧里再编码；光标句柄不变就复用已解析的 RGBA，不重复解析也不重复缩放。

_CURSOR_SHOWING = 0x0001


_PAIR_CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"  # 去掉 I/O/0/1 等易混字符


def _new_pair_code(length: int = 8) -> str:
    """免密协助连接码：8 位大写字母数字，控制端输这组码就能找到本机。"""
    return "".join(secrets.choice(_PAIR_CODE_ALPHABET) for _ in range(length))


def _pair_code_file() -> str:
    """协助码文件路径：桌面端内置被控端用独立路径，避免覆盖独立安装版的协助码。"""
    return os.environ.get("IHUI_REMOTE_PAIR_FILE", "").strip() or os.path.join(
        os.path.expanduser("~"), ".ihui", "remote-host-pair-code.txt"
    )


def _record_pair_code(code: str) -> None:
    """把当前协助码落到固定小文件，供远程被控端 -Status 与用户随时查看（不含任何凭据）。"""
    try:
        path = _pair_code_file()
        os.makedirs(os.path.dirname(path), exist_ok=True)
        tmp = path + ".tmp"
        with open(tmp, "w", encoding="utf-8") as fh:
            fh.write(f"{code}\n{int(time.time())}\n")
        os.replace(tmp, path)
    except Exception:  # noqa: BLE001
        pass


def _load_last_pair_code(max_age_sec: int = 86400) -> str | None:
    """重启后沿用上一枚协助码，控制端旧页面断线重连无需重新输码。

    2026-12-29 实修：长时间观看时刷新登记不会再写文件，mtime 会超过 24 小时；
    若重启按 mtime 丢弃旧码，正在重连的控制端会报 4003。这里只要文件里是
    合法协助码就一直沿用，真正轮换由空闲时的 pair_code_loop 负责。"""
    try:
        path = _pair_code_file()
        if not os.path.isfile(path):
            return None
        with open(path, encoding="utf-8") as fh:
            code = (fh.readline() or "").strip().upper()
        return code if re.fullmatch(r"[A-Z0-9]{6,10}", code) else None
    except Exception:  # noqa: BLE001
        return None


# ────────────────────────── 远程开机（WOL） ──────────────────────────
# 网卡探测/魔术包发送已统一迁到 power.py（单一实现），这里仅保留协议入口。

# ────────────────────────── 远程终端（对齐 UU 远程「远程终端」） ──────────────────────────
# 单条命令执行，不启交互式 PTY：Windows 管道下的交互式 shell 会改走非交互输出、
# 阻塞读取和编码都不可靠。默认关闭 —— 只有被控端自己允许，控制端才能在本机执行命令。
TERM_TIMEOUT_SEC = 30
TERM_MAX_CHARS = 6000
ALLOW_TERMINAL = os.environ.get("IHUI_REMOTE_ALLOW_TERMINAL", "0").strip() == "1"
# 远程电源统一开关（RP-61/62）：默认 off；IHUI_REMOTE_NO_POWER=1 仍最高优先强制关闭。
POWER_MODE = power_mod.resolve_power_mode()
NO_POWER = POWER_MODE == "off"
ANTI_SLEEP_POLICY = os.environ.get("IHUI_REMOTE_ANTI_SLEEP_POLICY", "during_remote").strip().lower()
KEEP_DISPLAY_AWAKE = os.environ.get("IHUI_REMOTE_KEEP_DISPLAY", "0").strip() == "1"


def apply_anti_sleep(watching: bool) -> None:
    """远控会话期间保持系统在线且强制点亮显示器；空闲时仍遵循系统熄屏策略。"""
    if sys.platform != "win32" or POWER_MODE == "off" or ANTI_SLEEP_POLICY == "off":
        return
    try:
        ES_CONTINUOUS = 0x80000000
        ES_SYSTEM_REQUIRED = 0x00000001
        ES_DISPLAY_REQUIRED = 0x00000002
        if watching:
            # 2026-12-29 生产实修：远控会话期间必须保持显示器点亮。默认策略只在空闲时允许
            # 熄屏；有人观看仍熄屏会让 DXGI 抓屏卡在原生调用里，造成 12 秒断流甚至整进程重启。
            flags = ES_CONTINUOUS | ES_SYSTEM_REQUIRED | ES_DISPLAY_REQUIRED
        elif ANTI_SLEEP_POLICY == "always":
            flags = ES_CONTINUOUS | ES_SYSTEM_REQUIRED
            if KEEP_DISPLAY_AWAKE:
                flags |= ES_DISPLAY_REQUIRED
        else:
            flags = ES_CONTINUOUS
        ctypes.windll.kernel32.SetThreadExecutionState(flags)
    except Exception:  # noqa: BLE001
        pass


def _decode_console(raw: bytes) -> str:
    """PowerShell 在中文系统上按 GBK 写管道，这里两种编码都试一遍。"""
    if not raw:
        return ""
    for enc in ("utf-8", "gbk"):
        try:
            return raw.decode(enc)
        except UnicodeDecodeError:
            continue
    return raw.decode("utf-8", "replace")


def run_terminal_command(command: str) -> dict:
    text = (command or "").strip()
    if not text:
        return {"ok": False, "message": "命令为空"}
    started = time.time()
    ps = _powershell_exe()
    argv = [
        ps,
        "-NoLogo",
        "-NoProfile",
        "-Command",
        text,
    ]
    sysroot = os.environ.get("SystemRoot", r"C:\Windows")
    env = dict(os.environ)
    env["PATH"] = os.pathsep.join(
        [
            os.path.join(sysroot, "System32"),
            os.path.join(sysroot, "System32", "WindowsPowerShell", "v1.0"),
            env.get("PATH", ""),
        ]
    )
    try:
        proc = subprocess.run(
            argv,
            env=env,
            capture_output=True,
            timeout=TERM_TIMEOUT_SEC,
            creationflags=getattr(subprocess, "CREATE_NO_WINDOW", 0),
        )
    except subprocess.TimeoutExpired:
        return {"ok": False, "message": f"命令超过 {TERM_TIMEOUT_SEC} 秒未结束，已终止"}
    except Exception as exc:  # noqa: BLE001 - 执行失败原样告诉控制端
        return {"ok": False, "message": f"命令执行失败：{exc}"}
    return {
        "ok": True,
        "code": int(proc.returncode),
        "stdout": _decode_console(proc.stdout)[-TERM_MAX_CHARS:],
        "stderr": _decode_console(proc.stderr)[-TERM_MAX_CHARS:],
        "ms": int((time.time() - started) * 1000),
    }


AUDIO_OUT_RATE = 24000
AUDIO_BLOCK_IN = 960  # 48kHz 下 20ms
AUDIO_OUT_BLOCK = 480  # 降采样到 24kHz 后 20ms


class AudioStreamer:
    """系统声音回采（WASAPI loopback）。

    以 48kHz 采集，2:1 抽样降到 24kHz 单声道 s16le，每 20ms 一包交给回调推送。
    采集线程与 asyncio 主循环通过队列解耦，采集异常只丢声音、不掐远控画面。
    """

    def __init__(self, push) -> None:
        self._push = push
        self._stop = threading.Event()
        self._thread: threading.Thread | None = None

    def start(self) -> None:
        load_soundcard()
        if _soundcard is None or sys.platform != "win32":
            return
        if self._thread is not None and self._thread.is_alive():
            return
        self._stop.clear()
        self._thread = threading.Thread(target=self._run, name="ihui-audio", daemon=True)
        self._thread.start()

    def stop(self) -> None:
        self._stop.set()
        thread = self._thread
        if thread is not None:
            thread.join(timeout=2)
        self._thread = None

    def _run(self) -> None:
        load_media_modules()
        try:
            # soundcard 走 MediaFoundation，后台线程必须先初始化 COM，否则 0x800401f0
            ctypes.windll.ole32.CoInitialize(None)
            speaker = _soundcard.default_speaker()
            loop = _soundcard.get_microphone(id=str(speaker.id), include_loopback=True)
            with loop.recorder(samplerate=48000, channels=1, blocksize=AUDIO_BLOCK_IN) as rec:
                while not self._stop.is_set():
                    chunk = rec.record(numframes=AUDIO_BLOCK_IN)
                    mono = np.asarray(chunk, dtype=np.float32).reshape(-1)[::2]
                    pcm = (np.clip(mono, -1.0, 1.0) * 32767).astype(np.int16).tobytes()
                    self._push(pcm)
        except Exception as exc:  # noqa: BLE001 - 采集失败只丢声音
            print(f"[host] 音频采集失败：{exc}", flush=True)
        finally:
            ctypes.windll.ole32.CoUninitialize()


class _CursorInfo(ctypes.Structure):
    _fields_ = [
        ("cbSize", wintypes.DWORD),
        ("flags", wintypes.DWORD),
        ("hCursor", wintypes.HANDLE),
        ("ptScreenPos", wintypes.POINT),
    ]


class _IconInfo(ctypes.Structure):
    _fields_ = [
        ("fIcon", wintypes.BOOL),
        ("xHotspot", wintypes.DWORD),
        ("yHotspot", wintypes.DWORD),
        ("hbmMask", wintypes.HBITMAP),
        ("hbmColor", wintypes.HBITMAP),
    ]


class _BitmapHeader(ctypes.Structure):
    _fields_ = [
        ("bmType", wintypes.LONG),
        ("bmWidth", wintypes.LONG),
        ("bmHeight", wintypes.LONG),
        ("bmWidthBytes", wintypes.LONG),
        ("bmPlanes", wintypes.WORD),
        ("bmBitsPixel", wintypes.WORD),
        ("bmBits", ctypes.c_void_p),
    ]


class _BitmapInfoHeader(ctypes.Structure):
    _fields_ = [
        ("biSize", wintypes.DWORD),
        ("biWidth", wintypes.LONG),
        ("biHeight", wintypes.LONG),
        ("biPlanes", wintypes.WORD),
        ("biBitCount", wintypes.WORD),
        ("biCompression", wintypes.DWORD),
        ("biSizeImage", wintypes.DWORD),
        ("biXPelsPerMeter", wintypes.LONG),
        ("biYPelsPerMeter", wintypes.LONG),
        ("biClrUsed", wintypes.DWORD),
        ("biClrImportant", wintypes.DWORD),
    ]


class CursorOverlay:
    """把系统光标画进采集帧。

    前提：进程必须是 DPI 感知（main 里已设 PER_MONITOR_AWARE_V2），否则
    GetCursorPos 返回逻辑坐标，和 DXGI 的物理像素对不上，指针会画偏。
    多显示器场景下光标坐标是虚拟桌面坐标，这里按主屏原点裁剪，越界部分不画。
    """

    def __init__(self) -> None:
        self.user32 = ctypes.WinDLL("user32", use_last_error=True)
        self.gdi32 = ctypes.WinDLL("gdi32", use_last_error=True)
        self.user32.GetCursorInfo.argtypes = [ctypes.POINTER(_CursorInfo)]
        self.user32.GetCursorInfo.restype = wintypes.BOOL
        self.user32.GetIconInfo.argtypes = [wintypes.HANDLE, ctypes.POINTER(_IconInfo)]
        self.user32.GetIconInfo.restype = wintypes.BOOL
        self.gdi32.GetObjectW.argtypes = [wintypes.HANDLE, ctypes.c_int, ctypes.c_void_p]
        self.gdi32.GetObjectW.restype = ctypes.c_int
        self.gdi32.GetDIBits.argtypes = [
            wintypes.HDC,
            wintypes.HBITMAP,
            wintypes.UINT,
            wintypes.UINT,
            ctypes.c_void_p,
            ctypes.POINTER(_BitmapInfoHeader),
            wintypes.UINT,
        ]
        self.gdi32.GetDIBits.restype = ctypes.c_int
        self.gdi32.DeleteObject.argtypes = [wintypes.HANDLE]
        self.gdi32.DeleteObject.restype = wintypes.BOOL
        self._h_cursor = None
        self._rgba = None
        self._hot = (0, 0)
        self._scaled_key = None
        self._scaled = None
        self._scaled_hot = (0, 0)
        self._logged_shapes: set[tuple[tuple[int, ...], tuple[int, int]]] = set()
        # GDI 光标位图解析（GetIconInfo/GetDIBits）在系统繁忙时可能卡住采集线程数百毫秒甚至
        # 一秒，导致 60 帧编码窗口出现 60 帧/2 秒的假 30 帧。把解析挪到后台线程：采集线程每帧
        # 只读 GetCursorInfo 并用最近一次缓存位图画光标，等新位图解析好再原子切换，绝不阻塞。
        self._lock = threading.Lock()
        self._req_lock = threading.Lock()
        self._req_event = threading.Event()
        self._req_h = None
        self._extract_worker: threading.Thread | None = None

    def _schedule_extract(self, h_cursor) -> None:
        with self._req_lock:
            if self._req_h == h_cursor:
                return
            self._req_h = h_cursor
            if self._extract_worker is None:
                self._extract_worker = threading.Thread(
                    target=self._extract_loop,
                    name="ihui-cursor-extract",
                    daemon=True,
                )
                self._extract_worker.start()
        self._req_event.set()

    def _extract_loop(self) -> None:
        while True:
            self._req_event.wait()
            self._req_event.clear()
            while True:
                with self._req_lock:
                    h_cursor = self._req_h
                if not h_cursor:
                    break
                try:
                    parsed = self._extract(h_cursor)
                except Exception:  # noqa: BLE001 - 光标解析失败绝不能影响推流
                    parsed = None
                apply = False
                with self._req_lock:
                    apply = self._req_h == h_cursor
                if apply:
                    with self._lock:
                        self._h_cursor = h_cursor
                        self._rgba = parsed[0] if parsed else None
                        self._hot = parsed[1] if parsed else (0, 0)
                        self._scaled_key = None
                        self._scaled = None
                        if self._rgba is not None:
                            shape_key = (tuple(self._rgba.shape), self._hot)
                            if shape_key not in self._logged_shapes:
                                self._logged_shapes.add(shape_key)
                                print(
                                    f"[host] 光标叠加已启用 {self._rgba.shape[1]}x{self._rgba.shape[0]}"
                                    f" hotspot={self._hot}",
                                    flush=True,
                                )
                    with self._req_lock:
                        if self._req_h == h_cursor:
                            self._req_h = None
                            break
                # 解析期间又来了更新的光标句柄：只保留并解析最新一个。

    def _dib(self, hbm, w: int, h: int, bpp: int):
        # GetDIBits 对设备相关位图（光标给的是 DDB）必须带一个有效的 DC，
        # 传 NULL 会直接返回 0（2026-12-06 实测 err=87 无效参数）。
        gdi32 = self.gdi32
        gdi32.CreateCompatibleDC.argtypes = [wintypes.HDC]
        gdi32.CreateCompatibleDC.restype = wintypes.HDC
        gdi32.DeleteDC.argtypes = [wintypes.HDC]
        gdi32.DeleteDC.restype = wintypes.BOOL
        hdc = gdi32.CreateCompatibleDC(None)
        bi = _BitmapInfoHeader()
        bi.biSize = ctypes.sizeof(_BitmapInfoHeader)
        bi.biWidth = w
        bi.biHeight = -h  # 负数 = 自上而下，省一次垂直翻转
        bi.biPlanes = 1
        bi.biBitCount = bpp
        bi.biCompression = 0
        stride = ((w * bpp + 31) // 32) * 4
        buf = (ctypes.c_ubyte * (stride * h))()
        try:
            n = gdi32.GetDIBits(hdc, hbm, 0, h, buf, ctypes.byref(bi), 0)
        finally:
            if hdc:
                gdi32.DeleteDC(hdc)
        if n == 0:
            return None
        return np.frombuffer(buf, dtype=np.uint8).reshape((h, stride))

    def _extract(self, h_cursor):
        """把光标句柄解析成 (RGBA ndarray, (hotspot_x, hotspot_y))。"""
        ii = _IconInfo()
        if not self.user32.GetIconInfo(h_cursor, ctypes.byref(ii)):
            return None
        try:
            bm = _BitmapHeader()
            if ii.hbmColor and self.gdi32.GetObjectW(
                ii.hbmColor, ctypes.sizeof(_BitmapHeader), ctypes.byref(bm)
            ):
                w, h = int(bm.bmWidth), abs(int(bm.bmHeight))
                if w <= 0 or h <= 0:
                    return None
                raw = self._dib(ii.hbmColor, w, h, 32)
                if raw is None:
                    return None
                bgra = raw[:, : w * 4].reshape((h, w, 4))
                alpha = bgra[..., 3].copy()
                if int(alpha.max(initial=0)) == 0:
                    # 少数老式彩色光标 alpha 通道全 0，按「非纯黑即不透明」兜底
                    alpha = np.where(bgra[..., :3].max(axis=2) > 0, 255, 0).astype(np.uint8)
                rgb = bgra[..., 2::-1]  # BGRA → RGB
                return np.dstack([rgb, alpha]), (int(ii.xHotspot), int(ii.yHotspot))
            # 单色光标：hbmMask 上半是 AND 掩码、下半是 XOR 掩码
            if not self.gdi32.GetObjectW(
                ii.hbmMask, ctypes.sizeof(_BitmapHeader), ctypes.byref(bm)
            ):
                return None
            w, h2 = int(bm.bmWidth), abs(int(bm.bmHeight))
            h = h2 // 2
            if w <= 0 or h <= 0:
                return None
            raw = self._dib(ii.hbmMask, w, h2, 1)
            if raw is None:
                return None
            bits = np.unpackbits(raw, axis=1)[:, :w]
            and_mask = bits[:h] == 1
            xor_mask = bits[h:] == 1
            alpha = np.where(and_mask, 0, 255).astype(np.uint8)
            color = np.where(xor_mask[..., None], 255, 0).astype(np.uint8).repeat(3, axis=2)
            return np.dstack([color, alpha]), (int(ii.xHotspot), int(ii.yHotspot))
        finally:
            for hbm in (ii.hbmMask, ii.hbmColor):
                if hbm:
                    self.gdi32.DeleteObject(hbm)

    def _prepare(self, scale: float):
        """按画面缩放比缓存一份光标位图，避免每帧 resize。"""
        if self._rgba is None:
            return None
        key = (self._h_cursor, round(scale, 4))
        if key == self._scaled_key and self._scaled is not None:
            return self._scaled
        if abs(scale - 1.0) < 0.005:
            self._scaled = self._rgba
            self._scaled_hot = self._hot
        else:
            import cv2

            h, w = self._rgba.shape[:2]
            nw = max(1, int(round(w * scale)))
            nh = max(1, int(round(h * scale)))
            self._scaled = cv2.resize(self._rgba, (nw, nh), interpolation=cv2.INTER_LINEAR)
            self._scaled_hot = (
                int(round(self._hot[0] * scale)),
                int(round(self._hot[1] * scale)),
            )
        self._scaled_key = key
        return self._scaled

    def state_key(self, monitor: int = 0):
        """光标可见位置与形状的缓存键：静屏且光标不动时可复用上一帧 I420。

        hCursor 切换后异步解析尚未完成时，用 _h_cursor/_scaled_key 区分，解析完成
        缓存键随之变化，下一帧会重新转换并叠上新光标，不会把旧光标定格。
        """
        ci = _CursorInfo()
        ci.cbSize = ctypes.sizeof(_CursorInfo)
        if not self.user32.GetCursorInfo(ctypes.byref(ci)):
            return None
        if not (ci.flags & _CURSOR_SHOWING) or not ci.hCursor:
            return None
        left, top, mw, mh = monitor_bounds(monitor)
        local_x = ci.ptScreenPos.x - left
        local_y = ci.ptScreenPos.y - top
        if mw > 0 and mh > 0 and not (0 <= local_x < mw and 0 <= local_y < mh):
            return None
        with self._lock:
            return (
                int(ci.hCursor),
                int(local_x),
                int(local_y),
                int(self._h_cursor or 0),
                self._scaled_key,
            )

    def draw(
        self,
        frame: np.ndarray,
        scale: float = 1.0,
        inplace: bool = False,
        monitor: int = 0,
    ) -> np.ndarray:
        """把光标画到帧上。光标不可见时原样返回（零拷贝）。

        inplace=True 只在 frame 确定是自己的数组时用（例如 cv2.resize 的产物）；
        dxcam 的帧是复用缓存，必须让本函数复制一份再画，否则会留残影。
        多显示器时 GetCursorPos 是虚拟桌面坐标，先减去当前采集显示器原点再缩放，
        否则副屏帧上的光标会整体偏移一个主屏宽度。
        """
        ci = _CursorInfo()
        ci.cbSize = ctypes.sizeof(_CursorInfo)
        if not self.user32.GetCursorInfo(ctypes.byref(ci)):
            return frame
        if not (ci.flags & _CURSOR_SHOWING) or not ci.hCursor:
            return frame
        left, top, mw, mh = monitor_bounds(monitor)
        local_x = ci.ptScreenPos.x - left
        local_y = ci.ptScreenPos.y - top
        if mw > 0 and mh > 0 and not (0 <= local_x < mw and 0 <= local_y < mh):
            return frame
        h_cur = ci.hCursor
        with self._lock:
            need_extract = h_cur != self._h_cursor
        if need_extract:
            # 绝不在采集线程同步调 GetIconInfo/GetDIBits；后台解析完再切换缓存。
            self._schedule_extract(h_cur)
        with self._lock:
            cur = self._prepare(scale)
            if cur is None:
                return frame
            scaled_hot = self._scaled_hot
        h, w = cur.shape[:2]
        px = int(round(local_x * scale)) - scaled_hot[0]
        py = int(round(local_y * scale)) - scaled_hot[1]
        fh, fw = frame.shape[:2]
        x0, y0 = max(0, px), max(0, py)
        x1, y1 = min(fw, px + w), min(fh, py + h)
        if x1 <= x0 or y1 <= y0:
            return frame
        sub = cur[y0 - py : y1 - py, x0 - px : x1 - px]
        a = sub[..., 3:4].astype(np.uint16)
        if int(a.max(initial=0)) == 0:
            return frame
        # dxcam 的帧是复用缓存，原地写会留残影；只有调用方自证是新数组时才允许多省这一份
        out = frame if inplace else np.array(frame, copy=True)
        roi = out[y0:y1, x0:x1]
        blended = (
            sub[..., :3].astype(np.uint16) * a
            + roi.astype(np.uint16) * (255 - a)
            + 127
        ) // 255
        roi[:] = blended.astype(np.uint8)
        return out


_cursor_overlay = None


def cursor_overlay_state(monitor: int = 0):
    """全局出口：读取当前光标缓存键；任何异常都返回 None 让调用方照常重算。"""
    global _cursor_overlay
    if os.environ.get("IHUI_HIDE_CURSOR") == "1":
        return None
    try:
        if _cursor_overlay is None:
            _cursor_overlay = CursorOverlay()
        return _cursor_overlay.state_key(monitor)
    except Exception:  # noqa: BLE001 - 画不出光标不能把推流搞挂
        return None


def draw_cursor(
    frame: np.ndarray,
    scale: float = 1.0,
    inplace: bool = False,
    monitor: int = 0,
) -> np.ndarray:
    """全局出口：懒建叠加器；任何异常都吞掉，画不出光标不能把推流搞挂。"""
    global _cursor_overlay
    if os.environ.get("IHUI_HIDE_CURSOR") == "1":
        return frame
    try:
        if _cursor_overlay is None:
            _cursor_overlay = CursorOverlay()
        return _cursor_overlay.draw(frame, scale, inplace, monitor)
    except Exception as exc:  # noqa: BLE001
        if os.environ.get("IHUI_CURSOR_DEBUG") == "1":
            print(f"[host] 光标叠加失败：{exc!r}", flush=True)
        return frame


_HYBRID_CORE_MASKS: tuple[int, int] | None = None
_HYBRID_P_CORES: list[int] = []
_VIDEO_THREAD_SLOT = 0
_VIDEO_THREAD_SLOT_LOCK = threading.Lock()


def _host_has_system_cursor() -> bool:
    """被控端是否自带真实系统鼠标：桌面系统由被控端叠真实光标，无系统光标设备才交控制端画虚拟光标。"""
    override = os.environ.get("IHUI_HOST_SYSTEM_CURSOR")
    if override is not None:
        return override.strip().lower() not in ("0", "false", "no", "off")
    return sys.platform.startswith("win") or sys.platform == "darwin" or sys.platform.startswith("linux")


def _hybrid_core_masks() -> tuple[int, int]:
    """返回大小核 Windows 上的（能效核掩码，性能核掩码）；非大小核返回 (0, 0)。

    2026-12-30 高负载实测（i7-12700F，8 性能核 16 线程 + 4 能效核）：三级流水线的
    抓屏/准备/编码线程不绑核时，会被满载进程挤到同一物理核的超线程兄弟上，抓屏与编码
    耗时被反复拉扯，发端帧间隔 p95 29ms；把这 3 个关键线程绑到单线程能效核后，发端
    帧间隔 p95 19ms、p99 23ms、超 30ms 为 0，到达间隔 p95 20.1ms，单向延迟
    p50 3.3ms / p95 5.4ms，每秒稳定 60 帧。主网络线程另绑性能核，避免反向抢占能效核。
    非大小核 CPU 或跨处理器组环境不绑核，保持系统默认调度。
    """
    global _HYBRID_CORE_MASKS
    if _HYBRID_CORE_MASKS is not None:
        return _HYBRID_CORE_MASKS
    e_mask = 0
    p_mask = 0
    if os.name == "nt":
        try:
            k32 = ctypes.WinDLL("kernel32", use_last_error=True)
            k32.GetLogicalProcessorInformationEx.argtypes = [
                ctypes.c_int,
                ctypes.c_void_p,
                ctypes.POINTER(wintypes.DWORD),
            ]
            k32.GetLogicalProcessorInformationEx.restype = wintypes.BOOL
            size = wintypes.DWORD(0)
            k32.GetLogicalProcessorInformationEx(0, None, ctypes.byref(size))
            if size.value:
                buf = (ctypes.c_byte * size.value)()
                if k32.GetLogicalProcessorInformationEx(
                    0, buf, ctypes.byref(size)
                ):
                    classes: dict[int, int] = {}
                    core_entries: list[tuple[int, int]] = []
                    off = 0
                    while off + 32 <= size.value:
                        rel = ctypes.cast(
                            ctypes.byref(buf, off), ctypes.POINTER(ctypes.c_uint32)
                        )[0]
                        rec = ctypes.cast(
                            ctypes.byref(buf, off + 4), ctypes.POINTER(ctypes.c_uint32)
                        )[0]
                        if rec <= 0:
                            break
                        if rel == 0:
                            groups = ctypes.cast(
                                ctypes.byref(buf, off + 30),
                                ctypes.POINTER(wintypes.WORD),
                            )[0]
                            core_mask = ctypes.cast(
                                ctypes.byref(buf, off + 32),
                                ctypes.POINTER(ctypes.c_size_t),
                            )[0]
                            if groups == 1:
                                eff = buf[off + 9]
                                classes[eff] = classes.get(eff, 0) | int(core_mask)
                                core_entries.append((eff, int(core_mask)))
                        off += rec
                    if len(classes) >= 2:
                        # 数值越小性能越低（Intel 12 代：性能核=1，能效核=0）。
                        low = min(classes)
                        candidate_e = classes[low]
                        candidate_p = 0
                        for eff, core_mask in classes.items():
                            if eff > low:
                                candidate_p |= core_mask
                        if (
                            candidate_e
                            and candidate_p
                            and bin(candidate_e).count("1") >= 2
                        ):
                            e_mask = candidate_e
                            p_mask = candidate_p
                            _HYBRID_P_CORES[:] = [
                                mask for eff, mask in core_entries if eff > low
                            ]
                            print(
                                f"[host] 大小核调度就绪：能效核 0x{e_mask:X} / 性能核 0x{p_mask:X}"
                                f" / 性能物理核 {[hex(x) for x in _HYBRID_P_CORES]}",
                                flush=True,
                            )
        except Exception:  # noqa: BLE001 - 检测失败就不绑核，不影响推流
            e_mask = p_mask = 0
    _HYBRID_CORE_MASKS = (e_mask, p_mask)
    return _HYBRID_CORE_MASKS


def _video_thread_affinity_mask() -> int:
    """采集/准备/半屏缩放/编码关键线程的专属物理核掩码。

    2026-12-31 高负载实测：流水线有采集、准备、两个半屏缩放、编码共 5 个 TIME_CRITICAL
    线程，此前全部挤在能效核上，新帧到达时多线程同时就绪，被挤掉的线程要等约 30ms 才
    再上核，发端间隔每秒出现 15~22 次 30ms 尖峰。改为每个关键线程独占一颗性能核
    （线程级优先级仍为最高，可抢占普通后台负载），主事件循环固定避开这 5 颗核。
    """
    e_mask, _p_mask = _hybrid_core_masks()
    if not e_mask:
        return 0
    global _VIDEO_THREAD_SLOT
    with _VIDEO_THREAD_SLOT_LOCK:
        cores = _HYBRID_P_CORES
        if cores:
            # 视频流水线固定占用前 5 颗性能核，主循环占 cores[5:]；只在这 5 颗内轮转，
            # 重连多次后也不会落进主循环核域互相抢核。
            mask = cores[_VIDEO_THREAD_SLOT % min(5, len(cores))]
            _VIDEO_THREAD_SLOT += 1
            return mask
    return e_mask


def _pin_main_thread_to_performance_cores() -> None:
    """把主事件循环/网络线程留在性能核，避开流水线已占用的 5 颗性能核。"""
    try:
        _e_mask, p_mask = _hybrid_core_masks()
        if not p_mask:
            return
        cores = _HYBRID_P_CORES
        main_mask = p_mask
        if len(cores) > 5:
            main_mask = 0
            for core_mask in cores[5:]:
                main_mask |= core_mask
        kernel32 = ctypes.WinDLL("kernel32", use_last_error=True)
        kernel32.GetCurrentThread.restype = wintypes.HANDLE
        kernel32.SetThreadAffinityMask.argtypes = [wintypes.HANDLE, ctypes.c_size_t]
        kernel32.SetThreadAffinityMask.restype = ctypes.c_size_t
        kernel32.SetThreadPriority.argtypes = [wintypes.HANDLE, ctypes.c_int]
        kernel32.SetThreadPriority.restype = wintypes.BOOL
        handle = kernel32.GetCurrentThread()
        kernel32.SetThreadAffinityMask(handle, main_mask)
        # 主事件循环/网络发送线程同样提最高线程优先级：进程整体回到 Normal 后（避免
        # NVENC/SSL 等辅助线程继承 High 抢占前台应用），这一条保证收帧唤醒、P2P 发送、
        # 输入回传不被普通优先级的高负载任务拖慢。
        kernel32.SetThreadPriority(handle, 15)
    except Exception:  # noqa: BLE001 - 失败时保持全核调度，不影响推流
        pass


def _raise_current_thread_priority() -> None:
    """把关键采集/准备/编码线程提到最高线程优先级，并优先避开满载时的超线程争抢。"""
    try:
        kernel32 = ctypes.WinDLL("kernel32", use_last_error=True)
        kernel32.GetCurrentThread.restype = wintypes.HANDLE
        kernel32.SetThreadPriority.argtypes = [wintypes.HANDLE, ctypes.c_int]
        kernel32.SetThreadPriority.restype = wintypes.BOOL
        kernel32.SetThreadPriority(kernel32.GetCurrentThread(), 15)  # TIME_CRITICAL
        mask = _video_thread_affinity_mask()
        if mask:
            kernel32.SetThreadAffinityMask.argtypes = [wintypes.HANDLE, ctypes.c_size_t]
            kernel32.SetThreadAffinityMask.restype = ctypes.c_size_t
            kernel32.SetThreadAffinityMask(kernel32.GetCurrentThread(), mask)
    except Exception:  # noqa: BLE001 - 权限受限时保持原优先级，不影响推流
        pass


def _prepare_cv2(cv2_module) -> None:
    """OpenCV 固定单线程，避免高负载下辅助线程晚调度拖出 20~35ms 的转色/缩放尖峰。

    2026-12-30 真机实测：系统高负载且桌面全动态时，4 线程 OpenCV 的辅助线程是普通优先级，
    调用线程（已提到 TIME_CRITICAL）反而要等它们干活，采集准备段峰值 25~35ms，60 帧窗口
    被拖到 50~58fps。改为单线程后在采集线程内一次跑完，不再等外部线程，尾延迟稳定。
    2026-12-31：半屏缩放改由准备线程自有的两个 TIME_CRITICAL 专属线程并行写入同一块
    预分配小图，整帧转色只在准备线程做一次，不再逐帧分配中间数组/多次拷贝。
    """
    try:
        cv2_module.setNumThreads(1)
    except Exception:  # noqa: BLE001 - 设置失败不影响推流
        pass


def _can_parallel_scale(frame, out_w: int, out_h: int) -> bool:
    return (
        isinstance(frame, np.ndarray)
        and frame.ndim == 3
        and frame.shape[2] == 3
        and frame.dtype == np.uint8
        and frame.shape[0] >= 8
        and frame.shape[0] % 4 == 0
        and out_w % 2 == 0
        and out_h % 4 == 0
        and frame.flags["C_CONTIGUOUS"]
    )


def _resize_rgb_band_into(cv2_module, band, dst, out_w: int, out_h: int) -> None:
    cv2_module.resize(
        band, (out_w, out_h), dst=dst, interpolation=cv2_module.INTER_LINEAR
    )


def _resize_rgb_split_into(
    frame, out_w: int, out_h: int, dst, pool, cv2_module
) -> None:
    """上下半屏并行缩放到预分配 dst 的对应半区；任一半失败也会等两边收尾再抛出。"""
    in_half = frame.shape[0] // 2
    out_half = out_h // 2
    top_f = None
    bot_f = None
    err: BaseException | None = None
    try:
        top_f = pool.submit(
            _resize_rgb_band_into,
            cv2_module,
            frame[:in_half],
            dst[:out_half],
            out_w,
            out_half,
        )
        bot_f = pool.submit(
            _resize_rgb_band_into,
            cv2_module,
            frame[in_half:],
            dst[out_half:],
            out_w,
            out_half,
        )
    except BaseException as exc:  # noqa: BLE001 - 提交失败回退单线程
        err = exc
    for fut in (top_f, bot_f):
        if fut is None:
            continue
        try:
            fut.result()
        except BaseException as exc:  # noqa: BLE001
            if err is None:
                err = exc
    if err is not None:
        raise err


def _resize_rgb_thirds_into(
    frame, out_w: int, out_h: int, dst, pool, cv2_module
) -> None:
    """三段并行缩放：两个工作线程各一段，准备线程自己缩放第三段后统一收尾。

    不新增线程、不扩大核槽占用，三颗既有性能核同时干活；任一失败也先等已提交
    任务收尾再抛出，由调用方整帧回退单线程缩放，避免留下半张旧图。
    """
    in_band = frame.shape[0] // 3
    out_band = out_h // 3
    bands = (
        (0, in_band, 0, out_band),
        (in_band, in_band * 2, out_band, out_band * 2),
        (in_band * 2, frame.shape[0], out_band * 2, out_h),
    )
    futs = []
    err: BaseException | None = None
    try:
        for b0, b1, o0, o1 in bands[:2]:
            futs.append(
                pool.submit(
                    _resize_rgb_band_into,
                    cv2_module,
                    frame[b0:b1],
                    dst[o0:o1],
                    out_w,
                    o1 - o0,
                )
            )
    except BaseException as exc:  # noqa: BLE001 - 提交失败回退单线程
        err = exc
    b0, b1, o0, o1 = bands[2]
    try:
        _resize_rgb_band_into(cv2_module, frame[b0:b1], dst[o0:o1], out_w, o1 - o0)
    except BaseException as exc:  # noqa: BLE001
        if err is None:
            err = exc
    for fut in futs:
        try:
            fut.result()
        except BaseException as exc:  # noqa: BLE001
            if err is None:
                err = exc
    if err is not None:
        raise err


class _YuvSlot:
    """一块可复用 I420 输出缓冲；pinned 表示仍被静屏缓存引用，in_flight 表示编码线程持有。"""

    __slots__ = ("arr", "in_flight", "pinned", "in_pool")

    def __init__(self, arr) -> None:
        self.arr = arr
        self.in_flight = 0
        self.pinned = False
        self.in_pool = False


class YuvBufferPool:
    """预分配 I420 输出缓冲池：写入不再每帧分配 2.3MB，又保证在飞编码帧不被覆盖。"""

    def __init__(self, shape: tuple[int, int], count: int = 3) -> None:
        self._shape = shape
        self._lock = threading.Lock()
        self._free: list[_YuvSlot] = []
        self._cache: _YuvSlot | None = None
        for _ in range(max(1, count)):
            slot = _YuvSlot(np.empty(shape, dtype=np.uint8))
            slot.in_pool = True
            self._free.append(slot)

    def checkout(self) -> _YuvSlot:
        with self._lock:
            if self._free:
                slot = self._free.pop()
                slot.in_pool = False
            else:
                slot = _YuvSlot(np.empty(self._shape, dtype=np.uint8))
            slot.in_flight += 1
            return slot

    def retain(self, slot: _YuvSlot) -> None:
        with self._lock:
            slot.in_flight += 1

    def release(self, slot: _YuvSlot) -> None:
        with self._lock:
            if slot.in_flight > 0:
                slot.in_flight -= 1
            if slot.in_flight == 0 and not slot.pinned and not slot.in_pool:
                slot.in_pool = True
                self._free.append(slot)

    def pin_cache(self, slot: _YuvSlot) -> None:
        with self._lock:
            old = self._cache
            self._cache = slot
            slot.pinned = True
            if old is not None and old is not slot:
                old.pinned = False
                if old.in_flight == 0 and not old.in_pool:
                    old.in_pool = True
                    self._free.append(old)

    def cached(self) -> _YuvSlot | None:
        with self._lock:
            return self._cache


def _video_frame_from_yuv(yuv):
    """优先零拷贝包装 I420 缓冲；旧版 PyAV 没有该入口时回落复制构造。

    2026-12-31 实测：from_ndarray 每帧把 2.3MB I420 复制进新 VideoFrame，
    满载下封装段要 0.8~1.1ms；PyAV 19 的 from_numpy_buffer 直接引用只读缓冲，
    封装降到约 0.004ms。调用方缓冲池保证编码线程释放槽位前该内存不会被覆盖。
    """
    wrap = getattr(av.VideoFrame, "from_numpy_buffer", None)
    if callable(wrap):
        return wrap(yuv, format="yuv420p")
    return av.VideoFrame.from_ndarray(yuv, format="yuv420p")


def _qpc_frequency() -> int:
    """Windows 性能计数器频率（DXGI 呈现时间戳与 perf_counter 同源）；非 Windows 返回 0。"""
    if os.name != "nt":
        return 0
    try:
        freq = ctypes.c_longlong()
        if ctypes.windll.kernel32.QueryPerformanceFrequency(ctypes.byref(freq)):
            return int(freq.value)
    except Exception:  # noqa: BLE001
        pass
    return 0


def requested_fps(value, fallback: int = 60) -> int:
    """远控最低 60 帧：旧缓存控制端误传 30 帧时也强制拉回 60，避免卡顿回潮。"""
    return max(60, int(value or fallback))


_CAPTURE_CAM_LOCK = threading.Lock()
_CAPTURE_CAMS: dict[int, object] = {}


def _get_dxcam_camera(monitor: int):
    """进程内只创建一次 DXCam 相机并复用；禁止并发/反复 create 抢 DXGI 复制会话。

    2026-12-29 生产实修：旧逻辑每次 start/抓屏异常都新建管线并再调 dxcam.create，
    多线程同时卡进 IDXGIOutput5.DuplicateOutput1（原生 COM 调用持 GIL），事件循环
    连同看门狗一起冻死；且旧线程永不退出。现在全进程按显示器缓存唯一相机。
    """
    with _CAPTURE_CAM_LOCK:
        cam = _CAPTURE_CAMS.get(monitor)
        if cam is not None and not getattr(cam, "is_released", False):
            return cam
        global dxcam
        if dxcam is None:
            try:
                import dxcam as _dxcam
            except Exception as exc:  # noqa: BLE001
                raise RuntimeError(f"DXCam 不可用（当前桌面会话不支持 COM/DXGI）：{exc}") from exc
            dxcam = _dxcam
        try:
            cam = dxcam.create(output_color="RGB", output_idx=monitor)
        except Exception:  # noqa: BLE001 - 显示器序号越界时退回主屏
            cam = dxcam.create(output_color="RGB")
        if cam is not None:
            _CAPTURE_CAMS[monitor] = cam
        return cam


class CapturePipeline:
    """采集线程：只走 DXGI 60 帧抓屏 → 编码 → 帧进队列，严禁 GDI/mss 30 帧兜底。"""

    def __init__(
        self,
        fps: int,
        bitrate_mbps: float,
        encode_width: int | None = None,
        monitor: int = 0,
        client_cursor: bool = False,
        p2p_direct: bool = False,
        p2p_only: bool = False,
        keyframe_request: bool = False,
        view_height: int | None = None,
    ):
        self.fps = requested_fps(fps)
        self.bitrate_mbps = float(bitrate_mbps)
        self.monitor = max(0, int(monitor))
        # 点对点专用：只通过 P2P DataChannel 发帧，严禁把视频倒灌给平台 WS 中继（平台只留信令）。
        self.p2p_only = bool(p2p_only)
        # 新控制端声明 keyframeReq 才启用帧内刷新 + 按需强制 IDR；老页面仍用每秒周期 IDR。
        self.keyframe_request = bool(keyframe_request)
        # 触控端自己在画面上叠一枚大光标；被控端再叠一层系统光标就会出现两个鼠标。
        # 由控制端 start.clientCursor 显式声明后，采集线程跳过系统光标叠加。
        self.client_cursor = bool(client_cursor)
        # 直连（P2P）建立后按观看端所选档位放开码率上限（8→30Mbps）；中继沿用 8Mbps 安全档，
        # 避免压垮服务器约 8.9Mbps 的公网上行。宽度仍封顶 1920 保证所有档位稳定 60 帧。
        self.p2p_direct = bool(p2p_direct)
        # 控制端可见画面高度（横屏手机短边像素）：在真正拿到采集首帧后按被控画面自身宽高比
        # 收紧编码宽度，不依赖 Windows 多显示器枚举顺序（主/副屏索引与 DXGI 顺序可能不一致）。
        try:
            self.view_height = max(0, int(view_height or 0))
        except (TypeError, ValueError):
            self.view_height = 0
        self.frames: queue.Queue = queue.Queue(maxsize=8)
        self.ready_info: queue.Queue = queue.Queue(maxsize=1)
        self.running = False
        self.thread: threading.Thread | None = None
        self.phase = "init"
        self.backend = ""
        self.sent_ready = False
        # AVCC 改用帧内刷新后没有周期 IDR；解码器重配/丢参考/队列追不上时控制端发请求，
        # 编码线程在下一帧把画面类型标成 I（配合 forced-idr=1）立即产出一个可按需恢复的 IDR。
        self._keyframe_req = threading.Event()
        # 控制端 ABR 实时降/升码率：只让编码线程在下一帧换编码器上下文，
        # 采集/缩放/转色管线保持不动，避免每次码率变化整条管线重建造成黑屏跳帧。
        self._requested_bitrate_mbps: float | None = None
        self._bitrate_req_lock = threading.Lock()
        self._encoder_bitrate_mbps = 0.0
        self.width = 0
        self.height = 0
        # 帧事件唤醒：主循环不再靠 20ms 定时轮询取帧（轮询会把 60fps 拆成 50 次/秒的成簇突发，
        # 手机端队列忽高忽低、帧率忽 110 忽 3）。采集线程每产出 1 帧就唤醒 asyncio 等帧协程。
        self.last_frame_at = time.time()
        self._loop: asyncio.AbstractEventLoop | None = None
        self._wake: asyncio.Event | None = None
        # AVCC 路径的编码缩放（2026-12-06 补）：此前只有 fMP4 路径按
        # IHUI_ENCODE_WIDTH 缩放，AVCC 把 2560x1440 全量推，线上经 Cloudflare
        # 代理实测只剩 1.5fps；手机屏宽 1080，推 1440p 本来就是浪费带宽。
        # 与 Fmp4Pipeline 同口径：IHUI_ENCODE_WIDTH 环境变量，默认 1920，设 0 关闭。
        # 控制端画质档位传下来的 width 优先于环境变量。
        self.encode_width = (
            int(encode_width)
            if encode_width is not None
            else int(os.environ.get("IHUI_ENCODE_WIDTH", "1920"))
        )

    def start(self, loop: asyncio.AbstractEventLoop | None = None, wake: asyncio.Event | None = None) -> None:
        if self.running:
            return
        self.running = True
        self.last_frame_at = time.time()
        if loop is not None and wake is not None:
            # 调用方在事件循环线程里预先建好 loop/Event，再把这个方法放到工作线程执行：
            # Python 的 Thread.start() 会等新线程完成引导拿到 GIL，满负载冷启动导入大库时
            # 这一步可能阻塞事件循环十几秒，被主循环看门狗误判卡死强杀。
            self._loop = loop
            self._wake = wake
        else:
            try:
                self._loop = asyncio.get_running_loop()
                self._wake = asyncio.Event()
            except RuntimeError:
                self._loop = None
                self._wake = None
        self.thread = threading.Thread(target=self._run, name="ihui-capture", daemon=True)
        self.thread.start()

    def _notify_frame(self) -> None:
        """采集线程产出新帧后线程安全唤醒主循环。"""
        self.last_frame_at = time.time()
        loop, wake = self._loop, self._wake
        if loop is not None and wake is not None:
            try:
                loop.call_soon_threadsafe(wake.set)
            except RuntimeError:
                pass

    def clear_wakeup(self) -> None:
        if self._wake is not None:
            self._wake.clear()

    def request_keyframe(self) -> None:
        """控制端解码器需要恢复时请求下一帧强制 IDR。"""
        self._keyframe_req.set()

    def request_bitrate(self, bitrate_mbps: float) -> None:
        """ABR 原地切换编码码率：不重建采集管线，由编码线程在下一帧换编码器。"""
        try:
            value = float(bitrate_mbps)
        except (TypeError, ValueError):
            return
        if not (value > 0):
            return
        with self._bitrate_req_lock:
            self._requested_bitrate_mbps = value
        self._keyframe_req.set()

    def _consume_keyframe_request(self, frame) -> bool:
        """编码线程消费一次关键帧请求：把下一帧标记成 I 帧（AV_PICTURE_TYPE_I=1）。"""
        if not self._keyframe_req.is_set():
            return False
        self._keyframe_req.clear()
        frame.pict_type = 1
        return True

    async def wait_frame(self, timeout: float) -> None:
        wake = self._wake
        if wake is None:
            await asyncio.sleep(min(timeout, 0.02))
            return
        try:
            await asyncio.wait_for(wake.wait(), timeout=timeout)
        except asyncio.TimeoutError:
            pass

    def stop(self, timeout: float = 12.0) -> bool:
        """停止采集线程；返回线程是否已真正退出（False=仍卡在原生调用里）。"""
        self.running = False
        thread = self.thread
        if thread is not None:
            # 满负载下单次编码可能尖峰超过数秒，默认给足 12 秒；
            # DXGI 卡死时不再切 GDI，而是由主循环重启被控端进程重建 DXGI 60 帧。
            thread.join(timeout=max(0.1, float(timeout)))
            if thread.is_alive():
                return False
            self.thread = None
        return True

    def _run(self) -> None:
        # 2026-12-29：采集线程任何异常都不能静默死亡还留着 running=True
        #（那会让主循环永远等不到 ready，且自愈判定误以为管线仍在跑）。统一兜底并打日志。
        try:
            self._run_inner()
        except Exception as exc:  # noqa: BLE001
            print(f"[host] 采集线程异常退出：{type(exc).__name__}: {exc}", flush=True)
            traceback.print_exc(file=sys.stderr)
        finally:
            self.running = False

    def _run_inner(self) -> None:
        _raise_current_thread_priority()
        # 停在导入锁等待期间被停掉的旧管线，拿到锁后不要再白做一轮抓屏和编码初始化，否则
        # 会往旧队列里塞 ready/帧，让控制端先收到一份马上作废的解码参数。
        if not self.running:
            return
        self.phase = "import"
        load_media_modules()
        if not self.running:
            return
        self.phase = "capture"
        cam = None
        grab = None
        using = "dxgi"
        first = None
        # 李总定规：远控任何时刻都必须 60 帧起步；GDI/mss 在 1920x1080 下物理上限只有约
        # 30 帧，因此彻底删除自动兜底与人工覆盖。DXGI 拿不到画面就停掉本管线，由主循环
        # 重启被控端进程重建 DXGI 60 帧，绝不输出任何 30 帧画面。
        try:
            cam = _get_dxcam_camera(self.monitor)
            if cam is not None:
                # 2026-12-29 真机实测：dxcam 默认 copy=True 会在静态桌面下每帧 memcpy
                # 3440x1440（约 10.5ms），叠加缩放转色 4ms 后 60 帧只剩 2ms 余量，主机有
                # 并发负载就掉到 54 帧；copy=False 复用内部缓存帧（静态时约 0.08ms）。
                # 2026-12-30 根治：dxcam 的 cv2 处理器连“新画面”都写回同一个内部数组对象
                # （_cv2_dst 复用），所以绝不能拿 frame is 上一帧判断静屏（那样动态桌面会
                # 一直复用旧 I420，画面定格）。必须用 new_frame_only=True：无新画面返回 None
                # （静态正常节拍，不拷贝不转色），有新画面返回非 None（内容已变，必须重算 I420）。
                grab = lambda: cam.grab(new_frame_only=True, copy=False)
        except Exception as exc:  # noqa: BLE001
            print(f"[host] DXGI 初始化失败（无 GDI 回退）：{type(exc).__name__}: {exc}", flush=True)
            grab = None
        if grab is not None:
            deadline = time.monotonic() + 2.0
            while first is None and time.monotonic() < deadline:
                try:
                    # 首帧取“最近一帧缓存”而非等新画面：静态桌面初始化时 DXGI 可能暂时没有新帧。
                    first = cam.grab(new_frame_only=False, copy=False)
                except Exception as exc:  # noqa: BLE001
                    print(f"[host] DXGI 抓屏异常（无 GDI 回退）：{type(exc).__name__}: {exc}", flush=True)
                    break
                if first is None:
                    time.sleep(0.05)
            if first is not None:
                self.backend = using
                print(f"[host] DXGI 第一帧已拿到 {first.shape[1]}x{first.shape[0]}", flush=True)
            else:
                print("[host] DXGI 两秒内没有拿到画面（无 GDI 回退）", flush=True)
        if first is None:
            print("[host] DXGI 未就绪，本管线退出等待重建 60 帧画面（绝不切 GDI/mss）", flush=True)
            self.running = False
            return

        h, w = first.shape[:2]
        self.width, self.height = w, h
        out_w, out_h = w, h
        # 2026-12-29 真机实测：2560x1440 原画在宿主有构建负载时 cv2 色转 + NVENC 只能跑到
        # 44fps 且排队丢帧；手机屏宽普遍 ≤1080p，30Mbps 还会打满家宽上行导致延迟飙升。
        # 因此 AVCC 编码宽度默认封顶 1920（与控制端超清档 1920×1080 对齐；1600 封顶会把
        # 用户主动选定的 1080p60 偷偷降成 900p，清晰度肉眼变糊），可用 IHUI_AVCC_MAX_WIDTH 调整，0=不封顶；
        # 且缩放后的码率默认封顶 8Mbps（与 CLI 默认一致，实测真机连续 60.0fps 且上行不拥塞）。
        max_width = int(os.environ.get("IHUI_AVCC_MAX_WIDTH", "1920") or "0")
        target_width = self.encode_width if self.encode_width > 0 else max_width
        if max_width > 0 and target_width > max_width:
            target_width = max_width
        # 以实际采集到的桌面帧宽高比换算控制端显示高度对应的编码宽度（手机 720p 屏 16:9 →
        # 1280x720）；用首帧真实尺寸，不依赖 Win32 多显示器枚举顺序（主/副屏索引与 DXGI 不一致）。
        target_width = effective_view_encode_width(
            target_width,
            getattr(self, "view_height", 0),
            w,
            h,
            max_width_cap=0,
            default_width=0,
        )
        if target_width > 0 and w > target_width:
            out_w = target_width
            out_h = max(2, int(round(h * (out_w / w))) & ~1)
        need_scale = (out_w, out_h) != (w, h)
        bitrate_mbps = self.bitrate_mbps
        max_bitrate = float(os.environ.get("IHUI_AVCC_MAX_BITRATE_MBPS", "30" if self.p2p_direct else "8") or "0")
        if max_bitrate > 0 and bitrate_mbps > max_bitrate:
            bitrate_mbps = max_bitrate
        if need_scale:
            print(f"[host] 编码缩放 {w}x{h} → {out_w}x{out_h}", flush=True)
        if bitrate_mbps != self.bitrate_mbps:
            print(
                f"[host] 码率保护 {self.bitrate_mbps:.1f}Mbps → {bitrate_mbps:.1f}Mbps（保证 60fps 低延迟）",
                flush=True,
            )
        print(f"[host] 抓屏后端：DXGI {w}x{h}", flush=True)
        ctx, _name = make_encoder(
            out_w, out_h, self.fps, bitrate_mbps, keyframe_request=self.keyframe_request
        )
        self._encoder_bitrate_mbps = bitrate_mbps
        interval = 1.0 / self.fps
        pts = 0
        last_frame = first
        last_sent = 0.0
        scale = out_w / w if w else 1.0
        # 2026-12-21 实测 2560x1440 → 640x360：dxcam 取帧 ~5ms + 拷贝 3.6ms + PyAV swscale 9ms
        # 只能到 47fps；改走 cv2 缩放 + I420 + 光标直接画在小图上（~5.7ms/帧含编码），
        # 预览/远控都能稳定贴住 60fps。cv2 不可用时回落 PyAV reformat。
        try:
            import cv2
            _prepare_cv2(cv2)
            _has_cv2 = True
        except Exception:  # noqa: BLE001
            _has_cv2 = False
        # 2026-12-30 高负载实修：完整的第 2 代垃圾回收（gen2）实测停顿 24ms，期间采集、
        # 编码线程全被冻结，1 秒窗口直接掉到 58 帧。启动推流前先清理不可达对象并把
        # 常驻大对象（已导入模块、编码器、管线状态）冻结到永久代，运行时不再反复扫描。
        try:
            gc.collect()
            gc.freeze()
        except Exception:  # noqa: BLE001
            pass

        enc_q: queue.Queue = queue.Queue(maxsize=3)
        # 2026-12-30 极致低延迟重构：把“抓屏+拷入自有缓冲”和“缩放转色”拆成两条独立线程。
        # 真机实测全动态桌面下原单线程每帧抓屏 12~15ms + 准备 8~11ms，合计峰值 24~26ms，
        # 必然错过 16.7ms 节拍掉到 53~58fps。现在抓屏线程只做 DXGI 抓取并直接写入自有缓冲
        # （_grab_into，零额外整帧拷贝），准备线程只做缩放/光标/转色，编码线程只编码；
        # 三段流水线并行后每段都有充足余量，且新鲜帧仍是“抓完立刻交下一段”，不额外攒帧。
        tick_q: queue.Queue = queue.Queue(maxsize=1)
        raw_pool: queue.Queue = queue.Queue()
        _RAW_BUFFERS = 4
        for _ in range(_RAW_BUFFERS):
            raw_pool.put(np.empty((h, w, 3), dtype=np.uint8))
        _STOP = object()
        avcc_state = {
            "tick": 0,
            "since": time.time(),
            "dropped": 0,
            "prep_s": 0.0,
            "prep_n": 0,
            "prep_cpu_s": 0.0,
            "work_s": 0.0,
            "work_n": 0,
            "work_cpu_s": 0.0,
            "enc_wall_s": 0.0,
            "parse_wall_s": 0.0,
            "wrap_wall_s": 0.0,
            "cap_max_ms": 0.0,
            "cap_max_cpu_ms": 0.0,
            "cap_max_grab_ms": 0.0,
            "prep_max_ms": 0.0,
            "prep_max_resize_ms": 0.0,
            "prep_max_cursor_ms": 0.0,
            "prep_max_cvt_ms": 0.0,
            "last_resize_ms": 0.0,
            "last_cursor_ms": 0.0,
            "last_cvt_ms": 0.0,
            "work_max_ms": 0.0,
            "enc_max_ms": 0.0,
            "begin_gap_max_ms": 0.0,
            "pkt_gap_max_ms": 0.0,
            "pkt_gap_gt25": 0,
            "frame_pkts_max": 0,
            "cap_gap_max_ms": 0.0,
            "cap_gap_gt25": 0,
            "prep_gap_max_ms": 0.0,
            "prep_gap_gt25": 0,
            "fresh_n": 0,
            "stale_n": 0,
        }
        # 静屏复用：桌面帧对象未变，且光标位置/形状也未变（触屏端由客户端自己画光标，
        # 无需看系统光标），直接复用上一份 I420，省掉每帧缩放+转色约 6ms；普通桌面端
        # 光标一移动缓存键变化会立即重算，不会定格旧光标。
        avcc_yuv_cache: dict = {"frame": None, "yuv": None, "cursor": None, "base": None}
        # 预分配缩放缓冲：逐帧只分配最终 YUV，不再每帧创建/搬运 6 份中间数组。
        prep_small_buf = (
            np.empty((out_h, out_w, 3), dtype=np.uint8) if _has_cv2 and need_scale else None
        )
        # 预分配 I420 输出缓冲：整帧转色直接写入池中缓冲，省掉每帧分配/缺页；
        # 编码线程用完才归还，静屏缓存使用 pin 计数，绝不覆盖仍在编码的帧。
        yuv_pool = YuvBufferPool((out_h * 3 // 2, out_w), 3) if _has_cv2 else None
        prep_pool: ThreadPoolExecutor | None = None
        parallel_fail_logged = [False]
        worker_thread: threading.Thread | None = None

        def avcc_worker() -> None:
            nonlocal ctx
            _raise_current_thread_priority()
            last_entry = 0.0
            last_pkt_ms = 0
            while True:
                item = enc_q.get()
                if item is None:
                    break
                pending_bitrate = None
                with self._bitrate_req_lock:
                    if self._requested_bitrate_mbps is not None:
                        pending_bitrate = self._requested_bitrate_mbps
                        self._requested_bitrate_mbps = None
                if pending_bitrate is not None:
                    target_bitrate = pending_bitrate
                    max_br = float(
                        os.environ.get(
                            "IHUI_AVCC_MAX_BITRATE_MBPS", "30" if self.p2p_direct else "8"
                        )
                        or "0"
                    )
                    if max_br > 0 and target_bitrate > max_br:
                        target_bitrate = max_br
                    if abs(target_bitrate - self._encoder_bitrate_mbps) >= 0.01:
                        swap_started = time.perf_counter()
                        try:
                            new_ctx, new_name = make_encoder(
                                out_w,
                                out_h,
                                self.fps,
                                target_bitrate,
                                keyframe_request=self.keyframe_request,
                            )
                            old_ctx = ctx
                            ctx = new_ctx
                            self._encoder_bitrate_mbps = target_bitrate
                            self.bitrate_mbps = target_bitrate
                            self.sent_ready = False
                            self._keyframe_req.set()
                            # PyAV 19 的 CodecContext 没有 close()，靠引用计数释放旧 NVENC 会话。
                            del old_ctx
                            print(
                                f"[host] 码率原地切换 {target_bitrate:.2f}Mbps（编码器 {new_name} "
                                f"{(time.perf_counter() - swap_started) * 1000:.0f}ms，采集管线不重建）",
                                flush=True,
                            )
                        except Exception as exc:  # noqa: BLE001
                            print(f"[host] 码率原地切换失败，保持旧编码器：{exc}", flush=True)
                    else:
                        self.bitrate_mbps = target_bitrate
                entry_now = time.time()
                if last_entry:
                    entry_gap_ms = (entry_now - last_entry) * 1000.0
                    if entry_gap_ms > avcc_state["begin_gap_max_ms"]:
                        avcc_state["begin_gap_max_ms"] = entry_gap_ms
                last_entry = entry_now
                frame_pts, yuv, yuv_slot = item
                work_started = time.perf_counter()
                work_cpu_started = time.thread_time()
                frame_pkts = 0
                try:
                    wrap_started = time.perf_counter()
                    vf = _video_frame_from_yuv(yuv)
                    vf.pts = frame_pts
                    self._consume_keyframe_request(vf)
                    avcc_state["wrap_wall_s"] += time.perf_counter() - wrap_started
                    enc_started = time.perf_counter()
                    parse_total = 0.0
                    for packet in ctx.encode(vf):
                        parse_started = time.perf_counter()
                        try:
                            data = bytes(packet)
                            nalus = split_annexb(data)
                            if not self.sent_ready:
                                sps = next((x for x in nalus if x and (x[0] & 0x1F) == 7), None)
                                pps = next((x for x in nalus if x and (x[0] & 0x1F) == 8), None)
                                if sps and pps:
                                    avcc = base64.b64encode(build_avcc(sps, pps)).decode()
                                    profile = f"avc1.{sps[1]:02X}{sps[2]:02X}{sps[3]:02X}"
                                    self.ready_info.put(
                                        {
                                            "type": "ready",
                                            "codec": profile,
                                            "description": avcc,
                                            # 手机端原生预览解码器需要编码后的真实宽高来建 MediaCodec
                                            "width": out_w,
                                            "height": out_h,
                                        }
                                    )
                                    self.sent_ready = True
                            if not self.sent_ready:
                                continue
                            payload = to_avcc([x for x in nalus if x and (x[0] & 0x1F) not in (7, 8, 9)])
                            if not payload:
                                continue
                            key = bool(packet.is_keyframe)
                            pkt_ms = int(time.time() * 1000)
                            if last_pkt_ms:
                                pkt_gap = pkt_ms - last_pkt_ms
                                if pkt_gap > avcc_state["pkt_gap_max_ms"]:
                                    avcc_state["pkt_gap_max_ms"] = pkt_gap
                                if pkt_gap > 25:
                                    avcc_state["pkt_gap_gt25"] += 1
                            last_pkt_ms = pkt_ms
                            frame_pkts += 1
                            header = bytes([1 if key else 0]) + pkt_ms.to_bytes(8, "little")
                            if put_latest_frame(self.frames, header + payload):
                                self._notify_frame()
                        finally:
                            parse_total += time.perf_counter() - parse_started
                    frame_wall_ms = (time.perf_counter() - enc_started - parse_total) * 1000.0
                    if frame_wall_ms > avcc_state["enc_max_ms"]:
                        avcc_state["enc_max_ms"] = frame_wall_ms
                    if frame_pkts > avcc_state["frame_pkts_max"]:
                        avcc_state["frame_pkts_max"] = frame_pkts
                    avcc_state["parse_wall_s"] += parse_total
                    avcc_state["enc_wall_s"] += max(0.0, time.perf_counter() - enc_started - parse_total)
                    total_work_ms = (time.perf_counter() - work_started) * 1000.0
                    if total_work_ms > avcc_state["work_max_ms"]:
                        avcc_state["work_max_ms"] = total_work_ms
                    avcc_state["work_s"] += time.perf_counter() - work_started
                    avcc_state["work_cpu_s"] += time.thread_time() - work_cpu_started
                    avcc_state["work_n"] += 1
                    avcc_state["tick"] += 1
                    if avcc_state["tick"] % 60 == 0:
                        now = time.time()
                        span = now - avcc_state["since"]
                        if span > 0:
                            extra = f"，排队丢帧 {avcc_state['dropped']}" if avcc_state["dropped"] else ""
                            if (
                                span > 1.03
                                or avcc_state["dropped"]
                                or avcc_state["cap_max_ms"] > 17.5
                                or avcc_state["prep_max_ms"] > 17.5
                                or avcc_state["pkt_gap_gt25"]
                                or avcc_state["begin_gap_max_ms"] > 25.0
                                or avcc_state["work_max_ms"] > 18.0
                                or avcc_state["cap_gap_gt25"]
                                or avcc_state["prep_gap_gt25"]
                            ):
                                prep_avg = (
                                    avcc_state["prep_s"] * 1000.0 / avcc_state["prep_n"]
                                    if avcc_state["prep_n"]
                                    else 0.0
                                )
                                work_avg = (
                                    avcc_state["work_s"] * 1000.0 / avcc_state["work_n"]
                                    if avcc_state["work_n"]
                                    else 0.0
                                )
                                work_cpu_avg = (
                                    avcc_state["work_cpu_s"] * 1000.0 / avcc_state["work_n"]
                                    if avcc_state["work_n"]
                                    else 0.0
                                )
                                enc_avg = (
                                    avcc_state["enc_wall_s"] * 1000.0 / avcc_state["work_n"]
                                    if avcc_state["work_n"]
                                    else 0.0
                                )
                                parse_avg = (
                                    avcc_state["parse_wall_s"] * 1000.0 / avcc_state["work_n"]
                                    if avcc_state["work_n"]
                                    else 0.0
                                )
                                wrap_avg = (
                                    avcc_state["wrap_wall_s"] * 1000.0 / avcc_state["work_n"]
                                    if avcc_state["work_n"]
                                    else 0.0
                                )
                                prep_cpu_avg = (
                                    avcc_state["prep_cpu_s"] * 1000.0 / avcc_state["prep_n"]
                                    if avcc_state["prep_n"]
                                    else 0.0
                                )
                                extra += (
                                    f"，准备均 {prep_avg:.1f}ms(CPU {prep_cpu_avg:.1f})"
                                    f" 编码均 {work_avg:.1f}ms(CPU {work_cpu_avg:.1f}"
                                    f" 封装 {wrap_avg:.1f} 编码器 {enc_avg:.1f} 解析 {parse_avg:.1f})"
                                    f" 采集峰值 {avcc_state['cap_max_ms']:.0f}ms"
                                    f"(抓屏 {avcc_state['cap_max_grab_ms']:.0f},"
                                    f"CPU {avcc_state['cap_max_cpu_ms']:.0f})"
                                    f" 准备峰值 {avcc_state['prep_max_ms']:.0f}ms"
                                    f"(缩放 {avcc_state['prep_max_resize_ms']:.0f}"
                                    f" 光标 {avcc_state['prep_max_cursor_ms']:.0f}"
                                    f" 转色 {avcc_state['prep_max_cvt_ms']:.0f})"
                                    f" 工作峰值 {avcc_state['work_max_ms']:.0f}ms"
                                    f"(编码器峰值 {avcc_state['enc_max_ms']:.0f})"
                                    f" 入口间隔峰值 {avcc_state['begin_gap_max_ms']:.0f}ms"
                                    f" 发端间隔峰值 {avcc_state['pkt_gap_max_ms']:.0f}ms"
                                    f"/超25ms {avcc_state['pkt_gap_gt25']}次"
                                    f" 单帧最多 {avcc_state['frame_pkts_max']} 包"
                                    f" 采集节拍峰值 {avcc_state['cap_gap_max_ms']:.0f}ms"
                                    f"/超25ms {avcc_state['cap_gap_gt25']}次"
                                    f" 准备节拍峰值 {avcc_state['prep_gap_max_ms']:.0f}ms"
                                    f"/超25ms {avcc_state['prep_gap_gt25']}次"
                                )
                            print(
                                f"[host] AVCC 实测编码 {60 / span:.1f} fps（{span:.2f}s / 60 帧"
                                f"，新帧 {avcc_state['fresh_n']}/{avcc_state['fresh_n'] + avcc_state['stale_n']}{extra}）",
                                flush=True,
                            )
                        avcc_state["since"] = now
                        avcc_state["dropped"] = 0
                        avcc_state["prep_s"] = 0.0
                        avcc_state["prep_n"] = 0
                        avcc_state["prep_cpu_s"] = 0.0
                        avcc_state["work_s"] = 0.0
                        avcc_state["work_n"] = 0
                        avcc_state["work_cpu_s"] = 0.0
                        avcc_state["enc_wall_s"] = 0.0
                        avcc_state["parse_wall_s"] = 0.0
                        avcc_state["wrap_wall_s"] = 0.0
                        avcc_state["cap_max_ms"] = 0.0
                        avcc_state["cap_max_cpu_ms"] = 0.0
                        avcc_state["cap_max_grab_ms"] = 0.0
                        avcc_state["prep_max_ms"] = 0.0
                        avcc_state["prep_max_resize_ms"] = 0.0
                        avcc_state["prep_max_cursor_ms"] = 0.0
                        avcc_state["prep_max_cvt_ms"] = 0.0
                        avcc_state["work_max_ms"] = 0.0
                        avcc_state["enc_max_ms"] = 0.0
                        avcc_state["begin_gap_max_ms"] = 0.0
                        avcc_state["pkt_gap_max_ms"] = 0.0
                        avcc_state["pkt_gap_gt25"] = 0
                        avcc_state["frame_pkts_max"] = 0
                        avcc_state["cap_gap_max_ms"] = 0.0
                        avcc_state["cap_gap_gt25"] = 0
                        avcc_state["prep_gap_max_ms"] = 0.0
                        avcc_state["prep_gap_gt25"] = 0
                        avcc_state["fresh_n"] = 0
                        avcc_state["stale_n"] = 0
                except Exception as exc:  # noqa: BLE001
                    print(f"[host] 编码异常：{exc}", flush=True)
                finally:
                    if yuv_slot is not None:
                        yuv_pool.release(yuv_slot)

        def prepare_tick(frame, fresh):
            nonlocal pts
            prep_started = time.perf_counter()
            prep_cpu_started = time.thread_time()
            resize_ms = 0.0
            cursor_ms = 0.0
            cvt_ms = 0.0
            yuv_slot: _YuvSlot | None = None
            if _has_cv2:
                if self.client_cursor:
                    cursor_key = None
                else:
                    _t_cur = time.perf_counter()
                    cursor_key = cursor_overlay_state(self.monitor)
                    cursor_ms += (time.perf_counter() - _t_cur) * 1000.0
                if (
                    not fresh
                    and avcc_yuv_cache["yuv"] is not None
                    and (
                        self.client_cursor
                        or cursor_key == avcc_yuv_cache["cursor"]
                    )
                ):
                    # 真静屏：DXGI 没有新画面（fresh=False）且光标也没动，直接复用上一份 I420。
                    # 绝不能用帧数组对象身份判静屏：dxcam 的新画面也复用同一个内部数组。
                    yuv_slot = yuv_pool.cached()
                    if yuv_slot is not None:
                        yuv_pool.retain(yuv_slot)
                        yuv = yuv_slot.arr
                    else:
                        yuv = avcc_yuv_cache["yuv"]
                elif not fresh and not self.client_cursor and avcc_yuv_cache["frame"] is not None:
                    # 静屏但光标在动：只复用无光标的缩放底图，拷一份叠新光标再转色，
                    # 省掉每帧 4.7ms 的整屏缩放；底图只在首次需要时懒生成一次。
                    base = avcc_yuv_cache.get("base")
                    _t_rs = time.perf_counter()
                    if base is None and frame is not None:
                        if need_scale:
                            base = cv2.resize(
                                frame, (out_w, out_h), interpolation=cv2.INTER_LINEAR
                            )
                        else:
                            base = frame
                        avcc_yuv_cache["base"] = base
                    if base is None:
                        yuv = avcc_yuv_cache["yuv"]
                    else:
                        if need_scale:
                            np.copyto(prep_small_buf, base)
                            small = prep_small_buf
                        else:
                            small = np.array(base, copy=True)
                        resize_ms += (time.perf_counter() - _t_rs) * 1000.0
                        _t_cu = time.perf_counter()
                        small = draw_cursor(
                            small, scale=scale, inplace=True, monitor=self.monitor
                        )
                        cursor_ms += (time.perf_counter() - _t_cu) * 1000.0
                        _t_cv = time.perf_counter()
                        yuv_slot = yuv_pool.checkout()
                        cv2.cvtColor(small, cv2.COLOR_RGB2YUV_I420, dst=yuv_slot.arr)
                        cvt_ms += (time.perf_counter() - _t_cv) * 1000.0
                        yuv = yuv_slot.arr
                        yuv_pool.pin_cache(yuv_slot)
                        avcc_yuv_cache["yuv"] = yuv
                        avcc_yuv_cache["cursor"] = cursor_key
                else:
                    # 新画面（fresh=True）：内容已更新，必须重新缩放+叠光标+转 I420。
                    if frame is None:
                        return
                    _t_rs = time.perf_counter()
                    if need_scale:
                        # 半屏并行只做缩放：两个自有 TIME_CRITICAL 线程各缩放半屏写入同一块
                        # 预分配小图（无中间数组、无逐帧分配），准备线程整帧统一叠光标+转 I420。
                        resized_parallel = False
                        if (
                            prep_pool is not None
                            and prep_small_buf is not None
                            and _can_parallel_scale(frame, out_w, out_h)
                        ):
                            try:
                                if (
                                    frame.shape[0] % 3 == 0
                                    and out_h % 3 == 0
                                    and frame.shape[0] >= 12
                                    and out_h >= 12
                                ):
                                    _resize_rgb_thirds_into(
                                        frame, out_w, out_h, prep_small_buf, prep_pool, cv2
                                    )
                                else:
                                    _resize_rgb_split_into(
                                        frame, out_w, out_h, prep_small_buf, prep_pool, cv2
                                    )
                                resized_parallel = True
                            except Exception as exc:  # noqa: BLE001 - 并行失败回退单线程
                                if not parallel_fail_logged[0]:
                                    parallel_fail_logged[0] = True
                                    print(f"[host] 半屏并行缩放失败，回退单线程：{exc}", flush=True)
                        if not resized_parallel:
                            cv2.resize(
                                frame, (out_w, out_h), dst=prep_small_buf,
                                interpolation=cv2.INTER_LINEAR,
                            )
                        small = prep_small_buf
                        resize_ms += (time.perf_counter() - _t_rs) * 1000.0
                        if not self.client_cursor:
                            _t_cu = time.perf_counter()
                            small = draw_cursor(
                                small, scale=scale, inplace=True, monitor=self.monitor
                            )
                            cursor_ms += (time.perf_counter() - _t_cu) * 1000.0
                    elif not self.client_cursor:
                        small = np.array(frame, copy=True)
                        resize_ms += (time.perf_counter() - _t_rs) * 1000.0
                        _t_cu = time.perf_counter()
                        small = draw_cursor(small, inplace=True, monitor=self.monitor)
                        cursor_ms += (time.perf_counter() - _t_cu) * 1000.0
                    else:
                        small = frame
                        resize_ms += (time.perf_counter() - _t_rs) * 1000.0
                    _t_cv = time.perf_counter()
                    yuv_slot = yuv_pool.checkout()
                    cv2.cvtColor(small, cv2.COLOR_RGB2YUV_I420, dst=yuv_slot.arr)
                    cvt_ms += (time.perf_counter() - _t_cv) * 1000.0
                    yuv = yuv_slot.arr
                    yuv_pool.pin_cache(yuv_slot)
                    avcc_yuv_cache["frame"] = frame
                    avcc_yuv_cache["yuv"] = yuv
                    avcc_yuv_cache["cursor"] = cursor_key
                    avcc_yuv_cache["base"] = None
                avcc_state["last_resize_ms"] = resize_ms
                avcc_state["last_cursor_ms"] = cursor_ms
                avcc_state["last_cvt_ms"] = cvt_ms
                item = (pts, yuv, yuv_slot)
                pts += 1
                if enc_q.full():
                    try:
                        old_item = enc_q.get_nowait()
                        old_slot = old_item[2] if old_item is not None else None
                        if old_slot is not None:
                            yuv_pool.release(old_slot)
                        avcc_state["dropped"] += 1
                    except queue.Empty:
                        pass
                try:
                    enc_q.put_nowait(item)
                except queue.Full:
                    if yuv_slot is not None:
                        yuv_pool.release(yuv_slot)
                    avcc_state["dropped"] += 1
                prep_elapsed = (time.perf_counter() - prep_started) * 1000.0
                if prep_elapsed > avcc_state["prep_max_ms"]:
                    avcc_state["prep_max_ms"] = prep_elapsed
                    avcc_state["prep_max_resize_ms"] = resize_ms
                    avcc_state["prep_max_cursor_ms"] = cursor_ms
                    avcc_state["prep_max_cvt_ms"] = cvt_ms
                avcc_state["prep_s"] += time.perf_counter() - prep_started
                avcc_state["prep_cpu_s"] += time.thread_time() - prep_cpu_started
                avcc_state["prep_n"] += 1
                return
            # 无 cv2 时保留同步 PyAV 路径（极少见，缺 opencv 的环境）
            if frame is None:
                return
            frame = np.array(frame, copy=True)
            if not self.client_cursor:
                frame = draw_cursor(frame, inplace=True, monitor=self.monitor)
            vf = av.VideoFrame.from_ndarray(frame, format="rgb24")
            if need_scale:
                # PyAV 走 sws_scale 直接缩放并转 yuv420p，比 numpy 切片再转更省
                vf = vf.reformat(width=out_w, height=out_h, format="yuv420p")
            vf.pts = pts
            pts += 1
            self._consume_keyframe_request(vf)
            for packet in ctx.encode(vf):
                data = bytes(packet)
                nalus = split_annexb(data)
                if not self.sent_ready:
                    sps = next((x for x in nalus if x and (x[0] & 0x1F) == 7), None)
                    pps = next((x for x in nalus if x and (x[0] & 0x1F) == 8), None)
                    if sps and pps:
                        avcc = base64.b64encode(build_avcc(sps, pps)).decode()
                        profile = f"avc1.{sps[1]:02X}{sps[2]:02X}{sps[3]:02X}"
                        self.ready_info.put(
                            {
                                "type": "ready",
                                "codec": profile,
                                "description": avcc,
                                "width": out_w,
                                "height": out_h,
                            }
                        )
                        self.sent_ready = True
                if not self.sent_ready:
                    continue
                payload = to_avcc([x for x in nalus if x and (x[0] & 0x1F) not in (7, 8, 9)])
                if not payload:
                    continue
                key = bool(packet.is_keyframe)
                header = bytes([1 if key else 0]) + int(time.time() * 1000).to_bytes(8, "little")
                if put_latest_frame(self.frames, header + payload):
                    self._notify_frame()

        prep_thread: threading.Thread | None = None

        def prep_worker() -> None:
            nonlocal last_raw, prep_pool
            _raise_current_thread_priority()
            try:
                prep_pool = ThreadPoolExecutor(
                    max_workers=2,
                    initializer=_raise_current_thread_priority,
                    thread_name_prefix="ihui-capture-prepw",
                )
            except Exception as exc:  # noqa: BLE001 - 创建失败回退单线程
                prep_pool = None
                print(f"[host] 半屏缩放线程池创建失败，回退单线程：{exc}", flush=True)
            last_prep_entry = 0.0
            while True:
                item = tick_q.get()
                if item is _STOP:
                    break
                entry_at = time.time()
                if last_prep_entry:
                    prep_gap = (entry_at - last_prep_entry) * 1000.0
                    if prep_gap > avcc_state["prep_gap_max_ms"]:
                        avcc_state["prep_gap_max_ms"] = prep_gap
                    if prep_gap > 25.0:
                        avcc_state["prep_gap_gt25"] += 1
                last_prep_entry = entry_at
                if isinstance(item, np.ndarray):
                    fresh = True
                    frame = item
                    old = last_raw
                    last_raw = item
                    if old is not None:
                        raw_pool.put(old)
                else:
                    fresh = False
                    frame = last_raw
                if frame is None:
                    continue
                try:
                    prepare_tick(frame, fresh)
                except Exception as exc:  # noqa: BLE001 - 单帧失败不该整条流崩掉
                    print(f"[host] 编码异常：{exc}", flush=True)
            if prep_pool is not None:
                prep_pool.shutdown(wait=False)

        def publish_tick(payload) -> None:
            while True:
                try:
                    old = tick_q.get_nowait()
                except queue.Empty:
                    break
                if isinstance(old, np.ndarray):
                    raw_pool.put(old)
            try:
                tick_q.put_nowait(payload)
            except queue.Full:
                if isinstance(payload, np.ndarray):
                    raw_pool.put(payload)

        if _has_cv2:
            worker_thread = threading.Thread(target=avcc_worker, name="ihui-capture-encode", daemon=True)
            worker_thread.start()
        prep_thread = threading.Thread(target=prep_worker, name="ihui-capture-prep", daemon=True)
        prep_thread.start()
        # 绝对时钟排程：Windows 上 time.sleep 每次会多睡约 0.8ms，
        # 若按「每轮重新算 interval」会把多睡累计进去（实测 57fps），
        # 用边界推进 + 高精度等待把平均周期拉回 16.67ms 真 60fps。
        waiter = HighResWaiter()
        full_region = (0, 0, w, h)
        qpf = _qpc_frequency()

        def grab_into(buf) -> tuple[bool, int, int, int]:
            """把一帧新画面直接抓进调用方缓冲；返回 (是否新画面, 呈现时间戳, 宽, 高)。"""
            grab_into_fn = getattr(cam, "_grab_into", None)
            if callable(grab_into_fn):
                captured, ticks, gw, gh = grab_into_fn(full_region, buf)
                return bool(captured), int(ticks or 0), int(gw), int(gh)
            frame = grab()
            if frame is None:
                return False, 0, 0, 0
            if frame.shape[:2] != buf.shape[:2]:
                return False, 0, int(frame.shape[1]), int(frame.shape[0])
            np.copyto(buf, frame)
            return True, 0, int(buf.shape[1]), int(buf.shape[0])

        def present_seconds(ticks: int) -> float:
            if ticks and qpf:
                return ticks / qpf
            return time.perf_counter()

        # 2026-12-31 实测结论（24 路满载 + 全动态桌面）：
        # 固定定时器或固定 60.000Hz 目标格会与真实显示器（59.9~60Hz，甚至高负载被
        # DWM 降拍）产生拍频：相位一旦落在新画面呈现前，整段每秒 60 帧里只有几帧是
        # 新画面（旧方案实测 fresh 仅 30~39/60）；软件锁相也追不上 DWM 降拍后的相位。
        # 最终方案：启动先实测显示器真实帧周期，随后每接一帧就用它的真实呈现时间
        # 重新锚定下一拍（呈现后约 1.1ms 醒来直接抓最新帧）：永不累计漂移，始终拿到
        # 刚呈现的新画面；醒来略早时只在 1.5ms 小窗内补等，等不到立刻发缓存并顺延
        # 一格，绝不把节拍拖歪。配合 1.5Mbit VBV 封顶大帧 + 关键线程分核独占性能核，
        # 真实满载实测 fresh 56~60/60、到达间隔 P95 18.7~20.5ms、单向 P99 5.2~5.6ms。
        display_period = interval
        cal_last_ticks = 0
        if callable(getattr(cam, "_grab_into", None)) and qpf:
            cal_samples: list[float] = []
            cal_prev = 0
            cal_buf = None
            try:
                cal_buf = raw_pool.get_nowait()
            except queue.Empty:
                cal_buf = None
            if cal_buf is not None:
                cal_deadline = time.perf_counter() + 0.25
                while (
                    len(cal_samples) < 5
                    and time.perf_counter() < cal_deadline
                    and self.running
                ):
                    try:
                        ok, ticks, _gw, _gh = grab_into(cal_buf)
                    except Exception:  # noqa: BLE001 - 校准失败退回默认 60Hz 假设
                        break
                    if ok and ticks:
                        if cal_prev:
                            step = (ticks - cal_prev) / qpf
                            if 0.003 <= step <= 0.05:
                                cal_samples.append(step)
                        cal_prev = ticks
                        cal_last_ticks = ticks
                    else:
                        waiter.wait(0.0004)
                raw_pool.put(cal_buf)
            if len(cal_samples) >= 3:
                cal_samples.sort()
                display_period = max(0.004, min(0.05, cal_samples[len(cal_samples) // 2]))
                print(
                    f"[host] 采集对相：实测桌面帧周期 {display_period * 1000:.2f}ms"
                    f"（{1.0 / display_period:.1f}Hz，目标 {self.fps}fps）",
                    flush=True,
                )
        tolerance_s = max(0.0008, min(display_period * 0.35, interval * 0.35))
        safety_s = max(0.001, min(0.0018, display_period * 0.07))
        poll_window_s = 0.0015
        next_target: float | None = None
        if cal_last_ticks and qpf:
            # 用校准最后一帧的真实呈现时间直接算出首拍相位：第一次醒来越过下一帧
            # 呈现约 1ms，新帧必然已在 DXGI 里，不会因启动相位随机而整段只发旧缓存。
            cal_present = cal_last_ticks / qpf
            cal_elapsed = max(0.0, time.perf_counter() - cal_present)
            cal_steps = int(cal_elapsed / interval) + 1
            next_target = cal_present + cal_steps * interval + safety_s

        # 首帧直接拷入自有缓冲并立刻送给准备线程（保持原有 ready/首帧行为）。
        last_raw = None
        init_buf = raw_pool.get_nowait()
        np.copyto(init_buf, first)
        publish_tick(init_buf)

        last_cap_entry = 0.0
        try:
            while self.running:
                if next_target is not None:
                    wait_s = next_target - time.perf_counter()
                    if wait_s > 0:
                        waiter.wait(wait_s)
                cap_entry_at = time.time()
                if last_cap_entry:
                    cap_gap = (cap_entry_at - last_cap_entry) * 1000.0
                    if cap_gap > avcc_state["cap_gap_max_ms"]:
                        avcc_state["cap_gap_max_ms"] = cap_gap
                    if cap_gap > 25.0:
                        avcc_state["cap_gap_gt25"] += 1
                last_cap_entry = cap_entry_at
                cap_cpu_started = time.thread_time()
                grab_started = time.perf_counter()
                fresh = False
                buf = None
                gw = gh = 0
                accepted = False
                try:
                    buf = raw_pool.get_nowait()
                except queue.Empty:
                    buf = None
                if buf is not None:
                    poll_started = time.perf_counter()
                    while self.running:
                        try:
                            captured, ticks, gw, gh = grab_into(buf)
                        except Exception as exc:  # noqa: BLE001 - 锁屏/切桌面会触发 DXGI access loss
                            raw_pool.put(buf)
                            buf = None
                            print(
                                f"[host] DXGI 抓屏异常（{type(exc).__name__}: {exc}），"
                                "停止本管线等待 DXGI 60 帧重建（绝不切 GDI/mss）",
                                flush=True,
                            )
                            self.running = False
                            break
                        if captured:
                            # 固定节拍采样：每一拍取当前最新桌面帧，不再用「呈现时间必须紧贴上一拍」
                            # 的阈值挑帧（该阈值在高刷屏上会让 60fps 跑成 61~62fps、90fps 被卡在 62fps）。
                            # 节拍由 next_target 绝对推进，帧率严格等于目标 fps。
                            accepted = True
                            break
                        if not captured and gw and gh and (gw != w or gh != h):
                            break
                        if time.perf_counter() - poll_started >= poll_window_s:
                            break
                        waiter.wait(0.0004)
                grab_ms = (time.perf_counter() - grab_started) * 1000.0
                if not self.running:
                    if buf is not None:
                        raw_pool.put(buf)
                    break
                if accepted and buf is not None:
                    fresh = True
                    avcc_state["fresh_n"] += 1
                    publish_tick(buf)
                else:
                    if buf is not None:
                        raw_pool.put(buf)
                    if gw and gh and (gw != w or gh != h):
                        print(
                            f"[host] 分辨率变化 {w}x{h} → {gw}x{gh}，停止本管线等待重建",
                            flush=True,
                        )
                        self.running = False
                        break
                    # 真静屏（整个时间窗都没有新呈现帧）：照常发缓存补帧。
                    avcc_state["stale_n"] += 1
                    publish_tick(None)
                now = time.perf_counter()
                # 固定绝对节拍推进（出新帧/静屏补帧同一规则）：长时间落后超过一拍才重置相位。
                if next_target is None:
                    next_target = now + interval + safety_s
                else:
                    next_target += interval
                    if next_target < now - interval:
                        next_target = now + interval + safety_s
                slow_ms = (now - grab_started) * 1000.0
                if slow_ms > avcc_state["cap_max_ms"]:
                    avcc_state["cap_max_ms"] = slow_ms
                    avcc_state["cap_max_cpu_ms"] = (time.thread_time() - cap_cpu_started) * 1000.0
                    avcc_state["cap_max_grab_ms"] = grab_ms
                if slow_ms > 250.0:
                    print(
                        f"[host] 采集慢帧 {slow_ms:.0f}ms（抓屏 {grab_ms:.0f}ms）",
                        flush=True,
                    )
        finally:
            waiter.close()
            try:
                while True:
                    old = tick_q.get_nowait()
                    if isinstance(old, np.ndarray):
                        raw_pool.put(old)
            except queue.Empty:
                pass
            try:
                tick_q.put_nowait(_STOP)
            except queue.Full:
                try:
                    tick_q.get_nowait()
                    tick_q.put_nowait(_STOP)
                except Exception:  # noqa: BLE001
                    pass
            if prep_thread is not None:
                prep_thread.join(timeout=1.5)
            if worker_thread is not None:
                try:
                    while True:
                        try:
                            enc_q.get_nowait()
                        except queue.Empty:
                            break
                    enc_q.put_nowait(None)
                except Exception:  # noqa: BLE001
                    pass
                worker_thread.join(timeout=1.5)
            try:
                ctx.close()
            except Exception:  # noqa: BLE001
                pass

class Fmp4Sink(io.RawIOBase):
    """把 mp4 muxer 写出的字节收集起来，按帧增量取走。"""

    def __init__(self) -> None:
        super().__init__()
        self._buf = bytearray()

    def writable(self) -> bool:
        return True

    def write(self, b) -> int:  # type: ignore[override]
        self._buf.extend(b)
        return len(b)

    def drain(self) -> bytes:
        out = bytes(self._buf)
        self._buf.clear()
        return out


NVENC_FMP4_OPTS = {
    # p1 最快但关键帧偏大（原画实测约 344KB，要拆 6 段串行发完，造成 47~63ms 到达缺口）；
    # p4 实测单帧编码仅 3.45ms（上限 5.8ms，远低于 16.7ms 帧预算），关键帧反而小 14%，
    # 发送段数 6→5，直接缩短关键帧在 P2P DataChannel 上的串行发送耗时。
    "preset": "p4",
    "tune": "ull",
    "rc": "cbr",
    "zerolatency": "1",
    "delay": "0",
    # 周期内刷新替代每秒一次的大 IDR 关键帧：把刷新宏块摊到后续帧里，避免 379KB
    # 关键帧在 30Mbps 通道上每 1 秒制造一次 32~77ms 到达缺口；首帧仍是正常 IDR，
    # 新控制端接入/断线重建仍能立即解码。同时禁用场景切换强插 IDR，防止桌面换窗回潮。
    "intra-refresh": "1",
    # 注意：FFmpeg 的 h264_nvenc 只认 no-scenecut（布尔开关），旧写法 sc_threshold=0 会被静默忽略，
    # 等于场景切换时仍会额外强插 IDR；这里必须用 no-scenecut=1 才真正关掉。
    "no-scenecut": "1",
}


class Fmp4Splitter:
    """把 muxer 吐出的字节流按 mp4 box 切开，再按 ISO-BMFF 语义整段抛出。

    必须这么做的原因：ffmpeg 的 AVIO 缓冲会让“一次 drain”只拿到半个分片，
    而 MSE 的 appendBuffer 只接受完整分片（moof+mdat）或完整初始化段
    （ftyp+moov），切一半喂进去就是 CHUNK_DEMUXER_ERROR。
    """

    def __init__(self) -> None:
        self.buf = bytearray()
        self.init_sent = False
        self.pending = bytearray()

    def feed(self, data: bytes) -> list[bytes]:
        self.buf.extend(data)
        out: list[bytes] = []
        while True:
            if len(self.buf) < 8:
                break
            size = int.from_bytes(self.buf[0:4], "big")
            header = 8
            if size == 1:
                if len(self.buf) < 16:
                    break
                size = int.from_bytes(self.buf[8:16], "big")
                header = 16
            if size < header:
                # 流错位（极少见）：丢一字节重新对齐，避免整条流卡死
                del self.buf[:1]
                continue
            if len(self.buf) < size:
                break
            box = bytes(self.buf[:size])
            del self.buf[:size]
            out.extend(self._absorb(box))
        return out

    def _absorb(self, box: bytes) -> list[bytes]:
        typ = box[4:8]
        out: list[bytes] = []
        if typ in (b"ftyp", b"moov", b"free", b"skip"):
            self.pending.extend(box)
            if typ == b"moov":
                out.append(bytes(self.pending))
                self.pending.clear()
                self.init_sent = True
        elif typ in (b"styp", b"sidx"):
            self.pending.extend(box)
        elif typ == b"moof":
            if self.pending:
                out.append(bytes(self.pending))
                self.pending.clear()
            self.pending.extend(box)
        elif typ == b"mdat":
            self.pending.extend(box)
            out.append(bytes(self.pending))
            self.pending.clear()
        else:
            self.pending.extend(box)
        return out


class Fmp4Pipeline:
    """fMP4 推流管道：给没有 WebCodecs 的控制端（Android Chrome）用。

    抓屏与编码和 CapturePipeline 一样（DXGI 优先、失败退 mss，NVENC 优先、
    失败退 libx264），区别只在封装：编码出来的 packet 交给 PyAV 的 mp4
    muxer 打成 fMP4 分片（moof+mdat）后整块发出，控制端用 MediaSource
    直接 append 播放。首块自带 ftyp+moov，SourceBuffer 一拿到就能解码。
    """

    def __init__(
        self,
        fps: int,
        bitrate_mbps: float,
        encode_width: int | None = None,
        monitor: int = 0,
        client_cursor: bool = False,
        p2p_direct: bool = False,
        p2p_only: bool = False,
    ) -> None:
        self.fps = requested_fps(fps)
        self.bitrate_mbps = float(bitrate_mbps)
        self.monitor = max(0, int(monitor))
        self.client_cursor = bool(client_cursor)
        self.p2p_direct = bool(p2p_direct)
        self.p2p_only = bool(p2p_only)
        self.frames: queue.Queue = queue.Queue(maxsize=8)
        self.ready_info: queue.Queue = queue.Queue(maxsize=1)
        self.splitter = Fmp4Splitter()
        self.dump_n = 0
        self.ready_sent = False
        self.running = False
        self.thread: threading.Thread | None = None
        self.phase = "init"
        self.width = 0
        self.height = 0
        self._fps_tick = 0
        self._fps_since = time.time()
        self.last_frame_at = time.time()
        self.src_format = "rgb24"
        self._prof_from = 0.0
        self._prof_enc = 0.0
        self._prof_mux = 0.0
        self._prof_n = 0
        # 编码分辨率上限：控制端多为手机，2560x1440 解码压力大（2026-12-05 实测
        # 页面端 33% 丢帧、实际只跑 27fps）。按宽度等比缩放，设 0 关闭。
        self.encode_width = (
            int(encode_width)
            if encode_width is not None
            else int(os.environ.get("IHUI_ENCODE_WIDTH", "1920"))
        )
        self._out_w = 0
        self._out_h = 0
        self._need_scale = False

    def start(self, loop: asyncio.AbstractEventLoop | None = None, wake: asyncio.Event | None = None) -> None:
        if self.running:
            return
        self.running = True
        self.thread = threading.Thread(target=self._run, name="ihui-capture-fmp4", daemon=True)
        self.thread.start()

    def stop(self) -> bool:
        self.running = False
        thread = self.thread
        if thread is not None:
            # 同 CapturePipeline.stop：满负载尖峰下给足 12 秒，避免误杀正常采集线程。
            thread.join(timeout=12.0)
            if thread.is_alive():
                return False
            self.thread = None
        return True

    def _make_writer(self, w: int, h: int):
        out_w, out_h = w, h
        max_width = int(os.environ.get("IHUI_AVCC_MAX_WIDTH", "1920") or "0")
        target_width = self.encode_width if self.encode_width > 0 else max_width
        if max_width > 0 and target_width > max_width:
            target_width = max_width
        if target_width > 0 and w > target_width:
            out_w = target_width
            out_h = max(2, int(round(h * (out_w / w))) & ~1)
        bitrate_mbps = self.bitrate_mbps
        max_bitrate = float(os.environ.get("IHUI_AVCC_MAX_BITRATE_MBPS", "30" if self.p2p_direct else "8") or "0")
        if max_bitrate > 0 and bitrate_mbps > max_bitrate:
            bitrate_mbps = max_bitrate
        self._out_w, self._out_h = out_w, out_h
        self._need_scale = (out_w, out_h) != (w, h)
        if self._need_scale:
            print(f"[host] fMP4 编码缩放 {w}x{h} → {out_w}x{out_h}", flush=True)
        sink = Fmp4Sink()
        container = av.open(
            sink,
            mode="w",
            format="mp4",
            options={
                "movflags": "frag_keyframe+empty_moov+default_base_moof",
                "frag_duration": str(max(1000, int(1_000_000 // max(1, self.fps)))),
            },
        )
        encoder = None
        last_exc = None
        # NVENC 的关键帧周期跟随帧率：60fps 时每秒一个关键帧，断流/重连不用等 4 秒。
        # 2 秒关键帧虽把尖峰次数减半，但单个 IDR 会涨到约 490KB（6 段发完要 62~78ms），
        # 单次缺口更长；保留 1 秒周期 + p4 把 IDR 压到约 300KB，兼顾快恢复与更短缺口。
        nvenc_opts = dict(NVENC_FMP4_OPTS)
        nvenc_opts["g"] = str(max(1, self.fps))
        for name, options in (
            ("h264_nvenc", nvenc_opts),
            ("libx264", {"preset": "ultrafast", "tune": "zerolatency", "bf": "0", "g": str(max(1, self.fps))}),
        ):
            try:
                stream = container.add_stream(name, rate=self.fps)
                stream.width = out_w
                stream.height = out_h
                # NVENC 能直接吃 bgr0（GPU 内转 YUV），省掉 CPU 上的 sws_scale。
                # 2026-12-05 实测：yuv420p 时 2560x1440 只有 13-18 fps，瓶颈就是
                # 每帧 11MB RGB->YUV 的软件转换；bgr0 + dxcam 的 BGRA 输出是零转换路径。
                # 2026-12-05 实测（本机 2560x1440 @225%）：
                #   RGB 输出 + yuv420p  → 16 fps
                #   BGRA 输出 + bgr0    → 2.8 fps（dxcam 的 BGRA 采集路径反而更慢）
                # 2026-12-30 二次实测：BGRA 输出 + 4 通道 resize 反而掉到 50fps（抓屏多一次
                # 20MB 全图拷贝、4 通道缩放更慢），因此继续保留 RGB + yuv420p。
                stream.pix_fmt = "yuv420p"
                self.src_format = "rgb24"
                stream.bit_rate = int(bitrate_mbps * 1_000_000)
                stream.options = options
                stream.max_b_frames = 0
                encoder = stream
                print(f"[host] fMP4 编码器 {name} {out_w}x{out_h}@{self.fps}", flush=True)
                break
            except Exception as exc:  # noqa: BLE001 - 逐个尝试
                last_exc = exc
                print(f"[host] fMP4 {name} 不可用：{exc}", flush=True)
        if encoder is None:
            raise RuntimeError(f"fMP4 没有可用的 H.264 编码器：{last_exc}")
        return sink, container, encoder

    def _run(self) -> None:
        try:
            self._run_inner()
        except Exception as exc:  # noqa: BLE001 - 与 CapturePipeline 对齐：异常钉日志并复位 running
            print(f"[host] fMP4 采集线程异常退出：{type(exc).__name__}: {exc}", flush=True)
            traceback.print_exc(file=sys.stderr)
        finally:
            self.running = False

    def _run_inner(self) -> None:
        _raise_current_thread_priority()
        self.phase = "import"
        load_media_modules()
        self.phase = "capture"
        # 2026-12-05 二轮实测：dxcam 0.3.0 的 grab(new_frame_only=False) 在静态
        # 桌面下会复用上一帧，2560x1440 只要 3.0ms；mss 的 BitBlt 要 35-50ms。
        # 之前「DXGI 只有 2.7fps」是 new_frame_only=True 造成的：静态时它永远
        # 返回 None，主循环空转。严禁 mss/GDI 30 帧兜底，只保留 DXGI 60 帧。
        self._run_dxgi()

    def _publish_ready_and_chunks(self, stream, sink: Fmp4Sink) -> None:
        """把 muxer 吐出的完整分片交给发送队列；首片补发一次解码参数。"""
        for data in self.splitter.feed(sink.drain()):
            # ready 只发一次：ready_info 被 pump 取走后队列就空了，如果只看
            # “队列空不空”来判定，每一帧都会补发一个 ready，控制端会不停重建
            # MediaSource 把已经排队的初始化段丢掉，画面永远出不来。
            if not self.ready_sent:
                extra = bytes(stream.codec_context.extradata or b"")
                # extradata 有两种形态：Annex-B（00 00 00 01 67 <profile><compat><level>…）
                # 或 AVCC（01 <profile><compat><level> …）。codec 串必须与真实 SPS 一致，
                # 否则 MSE 的 isTypeSupported 与 appendBuffer 都会失败。
                codec = "avc1.42E01E"
                if extra[:4] == b"\x00\x00\x00\x01" and len(extra) >= 8:
                    codec = f"avc1.{extra[5]:02X}{extra[6]:02X}{extra[7]:02X}"
                elif extra[:1] == b"\x01" and len(extra) >= 4:
                    codec = f"avc1.{extra[1]:02X}{extra[2]:02X}{extra[3]:02X}"
                print(f"[host] fMP4 codec={codec} extradata[{len(extra)}]={extra[:12].hex()}", flush=True)
                self.ready_info.put({"type": "ready", "codec": codec, "description": "", "transport": "fmp4"})
                self.ready_sent = True
            self._push(data)

    def _run_cv2_loop(self, get_frame, w: int, h: int) -> bool:
        """抓屏+RGB→I420 与 NVENC 编码分两线程重叠，让原画 3440×1440 也贴住 60fps。

        单线程里 dxcam 抓屏 ~5ms + cv2 转 I420 ~4ms + PyAV/NVENC ~7ms 会超过 16.7ms；
        把抓屏转码和编码重叠后生产者/消费者各自都在 16.7ms 以内，成本降到近一半。
        队列只留 3 帧并丢旧帧，避免编码/网络抖动时把延迟越积越大。
        """
        try:
            import cv2
            _prepare_cv2(cv2)
        except Exception as exc:  # noqa: BLE001
            print(f"[host] fMP4 cv2 不可用，保留单线程编码：{exc}", flush=True)
            return False
        try:
            sink, container, stream = self._make_writer(w, h)
        except Exception as exc:  # noqa: BLE001
            print(f"[host] fMP4 编码器初始化失败：{exc}", flush=True)
            return True
        self.width, self.height = w, h
        self.src_format = "yuv420p"
        enc_q: queue.Queue = queue.Queue(maxsize=3)
        enc_state = {"tick": 0, "since": time.time(), "dropped": 0}
        # 与 AVCC 管线同规：触屏端不画系统光标时，桌面未变化可复用上一份 I420，
        # 省掉每帧缩放+转色（约 3ms），把高负载下的 60 帧余量留给编码线程。
        yuv_cache: dict = {"frame": None, "yuv": None}

        def encode_worker() -> None:
            _raise_current_thread_priority()
            try:
                while True:
                    item = enc_q.get()
                    if item is None:
                        break
                    pts, yuv = item
                    try:
                        vf = av.VideoFrame.from_ndarray(yuv, format="yuv420p")
                        vf.pts = pts
                        for packet in stream.encode(vf):
                            container.mux(packet)
                        self._publish_ready_and_chunks(stream, sink)
                        enc_state["tick"] += 1
                        if enc_state["tick"] % 60 == 0:
                            now = time.time()
                            span = now - enc_state["since"]
                            if span > 0:
                                extra = f"，排队丢帧 {enc_state['dropped']}" if enc_state["dropped"] else ""
                                print(
                                    f"[host] 实测编码 {60 / span:.1f} fps（{span:.2f}s / 60 帧{extra}）",
                                    flush=True,
                                )
                            enc_state["since"] = now
                            enc_state["dropped"] = 0
                    except Exception as exc:  # noqa: BLE001
                        print(f"[host] fMP4 编码异常：{exc}", flush=True)
            finally:
                self._close(container, stream)

        enc_thread = threading.Thread(target=encode_worker, name="ihui-fmp4-encode", daemon=True)
        enc_thread.start()
        interval = 1.0 / self.fps
        pts = 0
        next_tick = time.perf_counter()
        try:
            while self.running:
                frame = get_frame()
                if frame is not None:
                    try:
                        if (
                            self.client_cursor
                            and frame is yuv_cache["frame"]
                            and yuv_cache["yuv"] is not None
                        ):
                            yuv = yuv_cache["yuv"]
                        else:
                            if self._need_scale:
                                small = cv2.resize(frame, (self._out_w, self._out_h), interpolation=cv2.INTER_LINEAR)
                                scale = self._out_w / max(1, w)
                                inplace = True
                            else:
                                small = frame
                                scale = 1.0
                                inplace = False
                            if not self.client_cursor:
                                if not inplace:
                                    small = np.array(frame, copy=True)
                                small = draw_cursor(small, scale, True, monitor=self.monitor)
                            yuv = cv2.cvtColor(small, cv2.COLOR_RGB2YUV_I420)
                            if self.client_cursor:
                                yuv_cache["frame"] = frame
                                yuv_cache["yuv"] = yuv
                        item = (pts, yuv)
                        pts += 1
                        if enc_q.full():
                            try:
                                enc_q.get_nowait()
                                enc_state["dropped"] += 1
                            except queue.Empty:
                                pass
                        try:
                            enc_q.put_nowait(item)
                        except queue.Full:
                            enc_state["dropped"] += 1
                    except Exception as exc:  # noqa: BLE001
                        print(f"[host] fMP4 预处理异常：{exc}", flush=True)
                next_tick += interval
                rest = next_tick - time.perf_counter()
                if rest > 0:
                    time.sleep(rest)
                elif time.perf_counter() - next_tick > interval * 2:
                    next_tick = time.perf_counter()
        finally:
            self.running = False
            try:
                enc_q.put_nowait(None)
            except queue.Full:
                try:
                    enc_q.get_nowait()
                    enc_q.put_nowait(None)
                except Exception:  # noqa: BLE001
                    pass
            enc_thread.join(timeout=8.0)
            if enc_thread.is_alive():
                print("[host] fMP4 编码线程 8 秒未退出，已分离等待收尾", flush=True)
        return True

    def _run_dxgi(self) -> None:
        """DXGI 采集主路径：new_frame_only=False 静态复用缓存帧，3ms/帧；严禁 GDI/mss 兜底。"""
        cam = None
        try:
            cam = _get_dxcam_camera(self.monitor)
        except Exception as exc:  # noqa: BLE001
            print(f"[host] fMP4 DXGI 初始化失败（无 GDI 回退）：{exc}", flush=True)
        first = None
        if cam is not None:
            deadline = time.monotonic() + 2
            try:
                first = cam.grab(new_frame_only=False, copy=False)
                while first is None and time.monotonic() < deadline and self.running:
                    time.sleep(0.05)
                    first = cam.grab(new_frame_only=False, copy=False)
            except Exception as exc:  # noqa: BLE001
                print(f"[host] fMP4 DXGI 抓屏异常（无 GDI 回退）：{exc}", flush=True)
                first = None
        if first is None:
            print("[host] fMP4：DXGI 没拿到画面，本管线退出等待重建 60 帧（绝不切 GDI/mss）", flush=True)
            self.running = False
            return
        h, w = first.shape[:2]
        if self._run_cv2_loop(lambda: cam.grab(new_frame_only=False, copy=False), w, h):
            try:
                cam.release()
            except Exception:  # noqa: BLE001
                pass
            return
        try:
            sink, container, stream = self._make_writer(w, h)
        except Exception as exc:  # noqa: BLE001
            print(f"[host] fMP4 编码器初始化失败：{exc}", flush=True)
            return
        self.width, self.height = w, h
        self.src_format = "rgb24"
        interval = 1.0 / self.fps
        pts = 0
        self._fps_tick = 0
        self._fps_since = time.time()
        next_tick = time.perf_counter()
        try:
            while self.running:
                tick = time.perf_counter()
                frame = cam.grab(new_frame_only=False, copy=False)
                if frame is not None:
                    pts = self._encode_one(stream, container, sink, frame, pts)
                    self._fps_tick += 1
                    if self._fps_tick % 60 == 0:
                        now = time.time()
                        span = now - self._fps_since
                        if span > 0:
                            print(f"[host] 实测编码 {60 / span:.1f} fps（{span:.2f}s / 60 帧）", flush=True)
                        self._fps_since = now
                next_tick += interval
                rest = next_tick - time.perf_counter()
                if rest > 0:
                    time.sleep(rest)
                elif time.perf_counter() - next_tick > interval * 2:
                    next_tick = time.perf_counter()
        finally:
            self._close(container, stream)
            try:
                cam.release()
            except Exception:  # noqa: BLE001
                pass

    def _encode_one(self, stream, container, sink: Fmp4Sink, frame, pts: int) -> int:
        t0 = time.perf_counter()
        scale = 1.0
        inplace = False
        if self._need_scale:
            import cv2

            _prepare_cv2(cv2)
            frame = cv2.resize(frame, (self._out_w, self._out_h), interpolation=cv2.INTER_LINEAR)
            scale = self._out_w / max(1, self.width)
            inplace = True  # resize 出来是新数组，可以直接画
        # 光标是硬件叠加层，采集拿不到，必须画进画面，否则控制端看不见指针（机主实报）。
        # 触控端自带大光标时跳过系统光标，避免画面里同时出现两个鼠标。
        if not self.client_cursor:
            frame = draw_cursor(frame, scale, inplace, monitor=self.monitor)
        vf = av.VideoFrame.from_ndarray(frame, format=self.src_format)
        t1 = time.perf_counter()
        vf.pts = pts
        pts += 1
        try:
            for packet in stream.encode(vf):
                t_enc = time.perf_counter()
                container.mux(packet)
                self._prof_mux += time.perf_counter() - t_enc
        except Exception as exc:  # noqa: BLE001 - 单帧失败不该断流
            print(f"[host] fMP4 编码异常：{exc}", flush=True)
            return pts
        t2 = time.perf_counter()
        if os.environ.get("IHUI_PROFILE_ENCODE") == "1":
            self._prof_from += t1 - t0
            self._prof_enc += t2 - t1
            self._prof_n += 1
            if self._prof_n % 60 == 0:
                n = 60
                print(
                    f"[prof] from_ndarray {self._prof_from / n * 1000:.1f}ms "
                    f"encode {self._prof_enc / n * 1000:.1f}ms "
                    f"（其中 mux {self._prof_mux / n * 1000:.1f}ms）",
                    flush=True,
                )
                self._prof_from = 0.0
                self._prof_enc = 0.0
                self._prof_mux = 0.0
        self._publish_ready_and_chunks(stream, sink)
        return pts

    def _push(self, data: bytes) -> None:
        if os.environ.get("IHUI_FMP4_DUMP") == "1" and self.dump_n < 4:
            try:
                path = os.path.join(
                    os.path.dirname(os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))),
                    ".ihui-agent",
                    "tmp",
                    f"fmp4-live-{self.dump_n}.bin",
                )
                with open(path, "wb") as fh:
                    fh.write(data)
                print(f"[host] dump #{self.dump_n} {len(data)}B -> {path}", flush=True)
                self.dump_n += 1
            except Exception as exc:  # noqa: BLE001
                print(f"[host] dump 失败：{exc}", flush=True)
        try:
            self.frames.put_nowait(data)
        except queue.Full:
            try:
                self.frames.get_nowait()
            except queue.Empty:
                pass
            try:
                self.frames.put_nowait(data)
            except queue.Full:
                pass
        self.last_frame_at = time.time()

    def _close(self, container, stream) -> None:
        try:
            for packet in stream.encode():
                container.mux(packet)
        except Exception:  # noqa: BLE001
            pass
        try:
            container.close()
        except Exception:  # noqa: BLE001
            pass


# ────────────────────────── 换票 + 主循环 ──────────────────────────


def _csrf_headers(api_base: str) -> dict[str, str]:
    """取一枚 CSRF 双提交票据（token + cookie）。

    2026-12-13 生产实测：POST /ws/ticket 未带 CSRF 时被 403「CSRF 令牌缺失或无效」挡死，
    而桌面 host 没有浏览器会话、天然拿不到 CSRF cookie。这里先 GET /api/csrf-token
    领票，再把 token 放头和 cookie 一起带回；服务端若已对该路由豁免 CSRF，多带也无害。
    领票失败一律返回空 dict，让原请求照常发出、由服务端给出真实错误。
    """
    req = urllib.request.Request(
        api_base.rstrip("/") + "/api/csrf-token",
        method="GET",
        headers={"User-Agent": "IHUI-RemoteHost/1.0 (+https://aizhs.top)"},
    )
    try:
        with urllib.request.urlopen(req, timeout=10) as resp:
            payload = json.loads(resp.read().decode())
            token = ((payload.get("data") or {}).get("csrfToken") or "").strip()
            cookies = []
            for raw in resp.headers.get_all("Set-Cookie") or []:
                pair = raw.split(";", 1)[0].strip()
                if pair:
                    cookies.append(pair)
            if not token:
                return {}
            headers = {"X-CSRF-Token": token, "X-Requested-With": "XMLHttpRequest"}
            if cookies:
                headers["Cookie"] = "; ".join(cookies)
            return headers
    except Exception:  # noqa: BLE001 - 领票失败不阻断，交给服务端判真实原因
        return {}


def fetch_ws_ticket(api_base: str, access_token: str) -> str:
    req = urllib.request.Request(
        api_base.rstrip("/") + "/ws/ticket",
        method="POST",
        headers={
            "Authorization": f"Bearer {access_token}",
            "X-Requested-With": "XMLHttpRequest",
            "Content-Type": "application/json",
            # Cloudflare WAF 按 UA 拦截扫描器：Python-urllib 默认 UA 会被 /ws/ticket
            # 直接 403（2026-12-06 实测：curl/PowerShell 同 URL 均 200，仅 Python 403）。
            "User-Agent": "IHUI-RemoteHost/1.0 (+https://aizhs.top)",
            **_csrf_headers(api_base),
        },
        data=b"{}",
    )
    with urllib.request.urlopen(req, timeout=10) as resp:
        payload = json.loads(resp.read().decode())
    token = (payload.get("data") or {}).get("wsToken")
    if not token:
        raise RuntimeError(f"换票失败：{payload}")
    return token


def login_for_token(api_base: str, account: str, password: str) -> str:
    """账号密码换一枚新的 access token（票据过期时自愈，免人工重启）。"""
    req = urllib.request.Request(
        api_base.rstrip("/") + "/api/auth/login",
        method="POST",
        headers={
            "Content-Type": "application/json",
            # 同上：Cloudflare WAF 拦 Python 默认 UA，换票失效后的自动重登也会 403。
            "User-Agent": "IHUI-RemoteHost/1.0 (+https://aizhs.top)",
        },
        data=json.dumps({"account": account, "password": password}).encode(),
    )
    with urllib.request.urlopen(req, timeout=15) as resp:
        payload = json.loads(resp.read().decode())
    token = (payload.get("data") or {}).get("accessToken") or ""
    if not token:
        raise RuntimeError(f"登录失败：{str(payload)[:200]}")
    return token


def login_any(api_bases: list[str], account: str, password: str) -> tuple[str, str]:
    """依次尝试各 API 入口登录；直连 IPv6 入口失效时自动落到备用入口。

    返回 (access_token, 登录成功的入口)，调用方把成功入口排到连接顺序最前，
    避免每次启动都先在失效直连入口上白等一轮超时。
    """
    last_err: Exception | None = None
    for base in api_bases:
        try:
            return login_for_token(base, account, password), base
        except Exception as exc:  # noqa: BLE001
            last_err = exc
            print(f"[host] 入口 {base} 登录失败（{type(exc).__name__}: {exc}）", flush=True)
    raise RuntimeError(f"全部 API 入口登录失败：{last_err}")


class HostTokenInvalid(RuntimeError):
    """长效被控端票据被服务端拒绝；主进程退出，由守护进程刷新票据后重启。"""


def needs_password_login(token: str, host_token: str, host_token_file: str) -> bool:
    """没有任何现成凭据时才走账号密码登录；内存主机票（stdin）同样免登录。"""
    return not token and not host_token and not host_token_file


class TokenSource:
    """access token 供给：持有的那枚失效(401/403)时，用账号密码换新的。

    api_base 支持逗号分隔的多个入口（如 直连 IPv6 入口,Cloudflare 备用入口），
    换票时可显式指定本次使用的入口。
    """

    def __init__(
        self,
        api_base: str,
        token: str,
        account: str = "",
        password: str = "",
        host_token_file: str = "",
        host_token: str = "",
    ):
        bases = [part.strip().rstrip("/") for part in str(api_base).split(",") if part.strip()]
        self.api_bases = bases or [api_base.rstrip("/")]
        self.api_base = self.api_bases[0]
        self.token = token
        self.account = account
        self.password = password
        self.host_token_file = host_token_file
        self.host_token = str(host_token or "").strip()
        self.uses_host_token = bool(host_token_file or self.host_token)

    def _host_token(self) -> str:
        if self.host_token:
            return self.host_token
        try:
            cred = cred_store.load_cred(self.host_token_file) or {}
            token = str(cred.get("hostToken") or "").strip()
            if token:
                return token
        except Exception:  # noqa: BLE001
            pass
        raise RuntimeError(f"长效主机凭据缺失或格式错误：{self.host_token_file}")

    def ticket(self, api_base: str | None = None) -> str:
        if self.uses_host_token:
            # 长效主机票（type=host）可直接作为 /ws/remote?role=host 的连接票，
            # 不需要走 5 分钟 ws ticket 换票；文件由守护进程按需刷新。
            return self._host_token()
        base = (api_base or self.api_base).rstrip("/")
        try:
            return fetch_ws_ticket(base, self.token)
        except urllib.error.HTTPError as exc:
            if exc.code not in (401, 403) or not (self.account and self.password):
                raise
            print(f"[host] 票据失效({exc.code})，用账号重新登录换 token", flush=True)
            self.token = login_for_token(base, self.account, self.password)
            return fetch_ws_ticket(base, self.token)


# ────────────────────── P2P 打洞（WebRTC DataChannel，2026-12-07） ──────────────────────
# 打洞优先、中继兜底：控制端经原有 WS 通道发 p2p_offer，这里建 PeerConnection，
# 打通后视频帧和输入事件都走 DataChannel（UDP 直连），WS 只留控制消息。
# 依赖 aiortc；装不上就整体禁用 P2P，原 WS 路径逐字节不变。首次收到打洞请求时才导入。
_AIORTC = None


def remote_p2p_enabled() -> bool:
    """P2P 默认开启：直连走 UDP DataChannel，绕开中继服务器 8.9Mbps 上行瓶颈与 TCP 丢包队头阻塞。
    2026-12-29 曾因 aiortc 首次导入与采集线程抢模块锁拖垮事件循环而临时默认关闭；
    现首次导入统一经 _HEAVY_IMPORT_LOCK 串行并放到工作线程，生产信令验证 30Mbps 直连 60fps
    稳定；打洞失败/被 NAT 拦截时自动回落中继，设 IHUI_REMOTE_P2P=0 可强制关闭。"""
    return os.environ.get("IHUI_REMOTE_P2P", "1").strip() != "0"


def _patch_aioice_windows_ipv6() -> None:
    """修 Windows 上 aioice 的 IPv6 发包静默失败（公网直连 P2P 的根因）。

    Windows 的 asyncio UDP 传输层要求 IPv6 目标地址是四元组 (host, port, 0, 0)，
    aioice 在 datagram_received 里把来源统一压成二元组后再回包，transport.sendto
    会报 WSAEINVAL(10022) 并把错误丢进 error_received 静默吞掉：表现为手机发来的
    ICE 请求主机全都收到了、也“回复”了，手机却一条响应/请求都收不到；同网段走
    IPv4 二元组正常，所以只有公网 IPv6 直连失败。这里只统一补全发送地址形态，
    不改 STUN 包内容与端口。"""
    if os.name != "nt":
        return
    try:
        import aioice.ice as _aioice_ice

        proto_cls = _aioice_ice.StunProtocol
        if getattr(proto_cls, "_ihui_win_ipv6_send_fixed", False):
            return

        def _norm_addr(addr):
            if (
                isinstance(addr, tuple)
                and len(addr) == 2
                and isinstance(addr[0], str)
                and ":" in addr[0]
            ):
                return (addr[0], addr[1], 0, 0)
            return addr

        _orig_send_stun = proto_cls.send_stun
        _orig_send_data = proto_cls.send_data

        def _send_stun(self, message, addr):
            return _orig_send_stun(self, message, _norm_addr(addr))

        async def _send_data(self, data, addr):
            return await _orig_send_data(self, data, _norm_addr(addr))

        proto_cls.send_stun = _send_stun
        proto_cls.send_data = _send_data
        proto_cls._ihui_win_ipv6_send_fixed = True
    except Exception as exc:  # noqa: BLE001 - 补丁失败只退回原有行为，不拖垮被控端
        print(f"[host] aioice IPv6 发送补丁失败：{exc}", flush=True)


def load_aiortc():
    global _AIORTC
    if _AIORTC is not None:
        return _AIORTC or None
    with _HEAVY_IMPORT_LOCK:
        if _AIORTC is not None:
            return _AIORTC or None
        try:
            from aiortc import (
                RTCConfiguration,
                RTCIceServer,
                RTCPeerConnection,
                RTCSessionDescription,
            )

            _patch_aioice_windows_ipv6()
            _AIORTC = (RTCConfiguration, RTCIceServer, RTCPeerConnection, RTCSessionDescription)
        except Exception:  # noqa: BLE001 - 缺依赖只关 P2P，不拖垮被控端
            _AIORTC = False
    return _AIORTC or None

# 单段负载 4KB：控制在 SCTP 单轮突发窗口以内，控制面 ping/pong 插队时最多
# 只等当前这一小片发完，不被整帧 62KB 堵在身后；接收端按分片头照常重组。
P2P_SEG = 4 * 1024 - 16
# P2P 直连每发送满 4KB 才让出一次事件循环（sleep(0) 非阻塞，不依赖 Windows 15.6ms 定时器）。
P2P_YIELD_BYTES = 4 * 1024


_STUN_SERVERS = (
    ("stun.chat.bilibili.com", 3478),
    ("stun.miwifi.com", 3478),
    ("stun.douyucdn.cn", 18000),
)
_STUN_SERVER_CACHE = {"url": "", "expires": 0.0}


def _is_usable_stun_ip(value: str) -> bool:
    """过滤掉代理 TUN 伪造地址(198.18.0.0/15)和内网地址：它们参与 STUN 会超时 5 秒。"""
    try:
        addr = ipaddress.ip_address(value)
    except ValueError:
        return False
    return addr.version == 4 and not (
        addr.is_private
        or addr.is_loopback
        or addr.is_link_local
        or addr.is_multicast
        or addr.is_unspecified
        or addr in ipaddress.ip_network("198.18.0.0/15")
    )


def _stun_ipv4_from_doh(host_name: str) -> list[str]:
    """用阿里 DoH 查真实 IP，绕开本机代理 TUN 把域名解析成 198.18.x.x 假地址。"""
    try:
        req = urllib.request.Request(
            f"https://dns.alidns.com/resolve?name={host_name}&type=A",
            headers={"Accept": "application/dns-json", "User-Agent": "ihui-remote-host"},
        )
        with urllib.request.urlopen(req, timeout=1.2) as resp:
            payload = json.loads(resp.read().decode("utf-8", "ignore"))
        answers = payload.get("Answer") if isinstance(payload, dict) else None
        ips = [
            str(item.get("data") or "")
            for item in answers or []
            if isinstance(item, dict) and item.get("type") == 1
        ]
        return [ip for ip in ips if _is_usable_stun_ip(ip)]
    except Exception:  # noqa: BLE001 - DoH 不可用时宁可不带 STUN，也不让建连卡 5 秒
        return []


def _stun_probe_ipv4(ip: str, port: int, timeout: float = 0.6) -> bool:
    """先探一次 STUN Binding，确认可达再交给 aiortc，避免收集阶段等满 5 秒超时。"""
    try:
        with socket.socket(socket.AF_INET, socket.SOCK_DGRAM) as sock:
            sock.settimeout(timeout)
            txid = secrets.token_bytes(12)
            request = struct.pack("!HHI12s", 0x0001, 0, 0x2112A442, txid)
            sock.sendto(request, (ip, port))
            data, _ = sock.recvfrom(256)
            return len(data) >= 20 and data[:2] == b"\x01\x01"
    except Exception:  # noqa: BLE001
        return False


def _public_stun_url() -> str:
    now = time.time()
    if now < float(_STUN_SERVER_CACHE.get("expires") or 0.0):
        return str(_STUN_SERVER_CACHE.get("url") or "")
    url = ""
    for host_name, port in _STUN_SERVERS:
        for ip in _stun_ipv4_from_doh(host_name)[:3]:
            if _stun_probe_ipv4(ip, port):
                url = f"stun:{ip}:{port}"
                break
        if url:
            break
    _STUN_SERVER_CACHE["url"] = url
    _STUN_SERVER_CACHE["expires"] = now + (600.0 if url else 30.0)
    return url


def p2p_stun_urls(fast_lan: bool) -> list[str]:
    """快连尝试（控制端判断可能同网段）不查 STUN，候选毫秒级收齐立即回 answer；
    走公网/蜂窝时才用可达的国内免费 STUN 做 NAT 穿透。aiortc 只认第一个 STUN，
    且海外/被代理 TUN 劫持的域名会等满 5 秒，所以这里用 DoH 真 IP + 预探测选路。"""
    if fast_lan:
        return []
    url = _public_stun_url()
    return [url] if url else []


def _p2p_warm_packet() -> bytes:
    """构造 STUN Binding Indication（无需响应的标准包）：只用来触发本机防火墙的
    出站映射；对端 ICE 按标准忽略，不改变候选对状态。"""
    return b"\x00\x11\x00\x00\x21\x12\xa4\x42" + secrets.token_bytes(12)


def _warm_remote_candidates_once(pc) -> int:
    """向所有远端候选各发一个极小的出站包，让 Windows 防火墙按出站 5 元组临时
    放行对端回包（普通权限不靠管理员规则也有机会打洞）。任何失败静默忽略。"""
    packet = _p2p_warm_packet()
    sent = 0
    transports = getattr(pc, "_RTCPeerConnection__iceTransports", None) or ()
    for ice_transport in list(transports):
        conn = getattr(ice_transport, "_connection", None)
        if conn is None:
            continue
        try:
            protocols = list(getattr(conn, "_protocols", ()) or ())
            remotes = list(getattr(conn, "_remote_candidates", ()) or ())
        except Exception:  # noqa: BLE001
            continue
        if not remotes:
            continue
        for proto in protocols:
            udp = getattr(proto, "transport", None)
            local = getattr(proto, "local_candidate", None)
            if udp is None or local is None:
                continue
            try:
                local_ip = ipaddress.ip_address(str(getattr(local, "host", "")).split("%")[0])
            except ValueError:
                continue
            for cand in remotes:
                host = str(getattr(cand, "host", "") or "").strip("[]")
                try:
                    port = int(getattr(cand, "port", 0) or 0)
                except (TypeError, ValueError):
                    continue
                if not host or port <= 0:
                    continue
                try:
                    remote_ip = ipaddress.ip_address(host.split("%")[0])
                except ValueError:
                    # mDNS 主机名（xxx.local）等无法直接发 UDP，跳过。
                    continue
                if remote_ip.version != local_ip.version:
                    continue
                try:
                    target = (host, port, 0, 0) if os.name == "nt" and remote_ip.version == 6 else (host, port)
                    udp.sendto(packet, target)
                    sent += 1
                except Exception:  # noqa: BLE001
                    pass
    return sent


class P2PSession:
    """一路 WebRTC 会话：video 通道发视频，input 通道收控制事件。"""

    def __init__(self, on_input) -> None:
        self.on_input = on_input
        self.pc = None
        self.video = None
        self.input = None
        self.frame_id = 0
        # 发送队列：动画关键帧可达 300~400KB，若在一次事件循环回调里同步 ch.send 全部分片，
        # aiortc 纯 Python 的 SCTP 封包/加密会阻塞主循环近 100ms，采集队列溢出丢帧且画面起顿。
        # 改由后台 drain_loop 每片 yield 一次，让主循环继续把采集帧搬进队列，稳定 60 帧。
        self._outbox: deque[bytes] = deque()
        self._outbox_bytes = 0
        # 新分片入队立刻唤醒发送循环：原来空队列固定 sleep(3ms) 轮询，帧边界会随机多等
        # 0~3ms（每秒 60 次把抖动打进到达间隔），改成事件唤醒后零轮询延迟。
        self._outbox_event = asyncio.Event()
        # 多端同时（或网页重连与探针相邻）发来 p2p_offer 时串行处理，避免旧连接的
        # closed 回调或旧任务的异常收尾把新建立的连接误关掉。
        self._offer_lock = asyncio.Lock()
        self._warm_task = None

    @property
    def active(self) -> bool:
        v = self.video
        return self.connected and v is not None and v.readyState == "open"

    @property
    def connected(self) -> bool:
        pc = self.pc
        return pc is not None and str(getattr(pc, "connectionState", "")) in ("connected", "completed")

    async def close(self) -> None:
        v, i, pc = self.video, self.input, self.pc
        self.video = None
        self.input = None
        self.pc = None
        self._outbox.clear()
        self._outbox_bytes = 0
        self._outbox_event.set()
        warm_task, self._warm_task = self._warm_task, None
        if warm_task is not None and not warm_task.done():
            warm_task.cancel()
        for ch in (v, i):
            try:
                if ch is not None:
                    ch.close()
            except Exception:  # noqa: BLE001
                pass
        if pc is not None:
            try:
                # aiortc 的 pc.close() 在底层 DTLS/SCTP 已半死时可能永不返回；不设上限会卡住
                # 整个 run() 清理路径，表现为画面停住后再也不重连、编码线程空转 60fps。
                # 正常关闭在百毫秒内完成，0.6 秒仍不返回就放弃旧连接，缩短断开重连的停顿。
                await asyncio.wait_for(pc.close(), timeout=0.6)
            except asyncio.TimeoutError:
                print("[host] P2P 关闭超时（0.6s），放弃旧连接继续重建", flush=True)
            except Exception as exc:  # noqa: BLE001
                pass

    def _bind(self, ch) -> None:
        if ch.label == "video":
            self.video = ch
            print(
                f"[host] P2P 视频通道已建立（ordered={getattr(ch, 'ordered', '?')} "
                f"maxRetransmits={getattr(ch, 'maxRetransmits', '?')}）",
                flush=True,
            )
        elif ch.label == "input":
            self.input = ch

            @ch.on("message")
            def _on_input(message):  # noqa: ANN001
                try:
                    event = json.loads(message)
                except Exception:  # noqa: BLE001
                    return
                # P2P 延迟探针：控制端直连状态条显示真实 UDP 往返时延，不再拿中继
                # WS ping/pong 的几百毫秒误导用户；探针不注入任何键鼠事件。
                if isinstance(event, dict) and event.get("type") == "__rtt_ping":
                    try:
                        payload = json.dumps({"type": "__rtt_pong", "t": event.get("t")})
                        # 控制消息插到数据通道队列最前：视频分片在发送时不会挡住 ping/pong，
                        # pong 最多只等当前正在发的一小片（P2P_SEG=4KB）发完就轮到它。
                        transport = getattr(ch, "transport", None)
                        queue = getattr(transport, "_data_channel_queue", None)
                        if queue is not None and hasattr(queue, "appendleft"):
                            data = payload.encode("utf8")
                            ch._addBufferedAmount(len(data))
                            queue.appendleft((ch, 51, data))
                            asyncio.ensure_future(transport._data_channel_flush())
                        else:
                            ch.send(payload)
                    except Exception:  # noqa: BLE001
                        try:
                            ch.send(json.dumps({"type": "__rtt_pong", "t": event.get("t")}))
                        except Exception:  # noqa: BLE001
                            pass
                    return
                try:
                    self.on_input(event)
                except Exception as exc:  # noqa: BLE001
                    print(f"[host] P2P 输入注入失败：{exc}", flush=True)

            print("[host] P2P 控制通道已建立", flush=True)

    async def handle_offer(self, event: dict, reply) -> None:
        """收到控制端 offer：建 PC、回 answer（非 trickle，一次带全 SDP）。"""
        mods = load_aiortc()
        if not mods:
            return
        RTCConfiguration, RTCIceServer, RTCPeerConnection, RTCSessionDescription = mods
        sdp = str(event.get("sdp") or "")
        nonce = str(event.get("nonce") or "")
        if not sdp:
            return
        async with self._offer_lock:
            await self.close()
            fast_lan = bool(event.get("fast"))
            if fast_lan:
                stun_urls = p2p_stun_urls(fast_lan)
            else:
                # DoH 查真实 STUN IP + 预探测放到工作线程，别阻塞主循环收帧/心跳。
                stun_urls = await asyncio.to_thread(p2p_stun_urls, fast_lan)
            cfg = RTCConfiguration(
                iceServers=[RTCIceServer(urls=stun_urls)] if stun_urls else []
            )
            pc = RTCPeerConnection(cfg)
            self.pc = pc
            pc.on("datachannel", self._bind)

            @pc.on("connectionstatechange")
            def _on_state():  # noqa: ANN202
                state = pc.connectionState
                print(f"[host] P2P 状态 {state}", flush=True)
                # 只关自己这一路：旧连接被新 offer 替换后触发的 closed 不能误杀新连接。
                if state in ("failed", "closed") and self.pc is pc:
                    asyncio.ensure_future(self.close())

            try:
                await pc.setRemoteDescription(RTCSessionDescription(sdp=sdp, type="offer"))
                answer = await pc.createAnswer()
                await pc.setLocalDescription(answer)
                # 非 trickle：等候选收集完再一次性回；STUN 在部分网络会被丢弃，最多等 2 秒
                #（实测 4 秒会把 P2P 接管拖到 6 秒以后；同网段仅靠 host 候选就足够连通）。
                # fast_lan 请求不带 STUN，收集会立即完成，直接回 answer 让同网段快速直连。
                if not fast_lan:
                    for _ in range(20):
                        if pc.iceGatheringState == "complete":
                            break
                        await asyncio.sleep(0.1)
            except Exception as exc:  # noqa: BLE001
                print(f"[host] P2P 协商失败：{exc}", flush=True)
                if self.pc is pc:
                    await self.close()
                return
            # 零点击直连预热：answer 发出前先向所有远端候选外发一个标准 STUN 指示包，
            # 让 Windows 防火墙记下出站映射，对端随后的入站 ICE 包即可按状态放行；
            # 普通权限没有入站规则时也能尽量直连，打不通仍由控制端看门狗自动回落中继。
            try:
                _warm_remote_candidates_once(pc)
                self._warm_task = asyncio.ensure_future(self._keep_p2p_warm(pc))
            except Exception:  # noqa: BLE001
                pass
            print(f"[host] P2P answer 已生成（{pc.iceGatheringState} fast={fast_lan}）", flush=True)
            await reply(
                {
                    "type": "p2p_answer",
                    "sdp": pc.localDescription.sdp,
                    "nonce": nonce,
                }
            )

    async def _keep_p2p_warm(self, pc) -> None:
        """多轮补发预热：ICE 完整握手可能持续数秒，期间维持入站回包的放行状态。"""
        for delay in (0.3, 0.8, 1.6, 3.0, 5.0):
            try:
                await asyncio.sleep(delay)
            except asyncio.CancelledError:
                return
            if self.pc is not pc or str(getattr(pc, "connectionState", "")) in (
                "connected",
                "completed",
                "failed",
                "closed",
            ):
                return
            try:
                _warm_remote_candidates_once(pc)
            except Exception:  # noqa: BLE001
                return

    def send_unit(self, data: bytes) -> bool:
        """把一个完整单元（AVCC 帧或 fMP4 分片）切成段放入 P2P 发送队列，不阻塞主循环。"""
        ch = self.video
        if ch is None or ch.readyState != "open" or not self.connected:
            return False
        try:
            # 拥塞背压：通道缓冲 + 本会话待发队列合计超过 3MB 就丢这一帧，让后续帧追上。
            buffered = int(getattr(ch, "bufferedAmount", 0) or 0)
            if buffered + self._outbox_bytes > 3 * 1024 * 1024:
                return False
        except Exception:  # noqa: BLE001
            return False
        # 极低延迟兜底：事件循环被长任务占住时，绝不把几百毫秒前的旧分片继续发往手机。
        # 未发完的旧帧整批丢弃，下一帧从新画面开始；接收端按帧号跳帧并补关键帧。
        if self._outbox_bytes > 128 * 1024:
            self._outbox.clear()
            self._outbox_bytes = 0
        self.frame_id = self.frame_id + 1 if self.frame_id < 0xFFFFFFFF else 1
        fid = self.frame_id
        total = len(data)
        segs = max(1, (total + P2P_SEG - 1) // P2P_SEG)
        header_prefix = fid.to_bytes(4, "little")
        for idx in range(segs):
            part = data[idx * P2P_SEG : (idx + 1) * P2P_SEG]
            msg = (
                header_prefix
                + idx.to_bytes(2, "little")
                + segs.to_bytes(2, "little")
                + part
            )
            self._outbox.append(msg)
            self._outbox_bytes += len(msg)
        self._outbox_event.set()
        return True

    async def drain_loop(self) -> None:
        """逐片发送并让出事件循环，避免大关键帧的一整串 ch.send 卡死采集泵与心跳。

        2026-12-30 生产实控根因：Windows asyncio 定时器实际粒度约 15.6ms，且
        BaseEventLoop._clock_resolution 默认为 0.015625，会把 ≤15.6ms 的定时器当“已到期”
        同轮立刻执行；旧的每片 sleep(0.001) 修复前其实是每片空转 0.02ms，修复时钟后又变成
        每片真睡 15ms（8Mbps 每帧 2~3 片会被拖到 20~30fps）。这里改成发送字节预算让出：
        正常链路每发满 P2P_YIELD_BYTES 只 await sleep(0) 让出调度权，不再依赖毫秒定时器；
        只有通道 bufferedAmount 超 8KB 背压时才 sleep(0.001) 真正等 15ms 让 SCTP 排空。"""
        turn_bytes = 0
        while True:
            ch = self.video
            if ch is None or ch.readyState != "open" or not self.connected:
                self._outbox.clear()
                self._outbox_bytes = 0
                turn_bytes = 0
                self._outbox_event.clear()
                try:
                    await asyncio.wait_for(self._outbox_event.wait(), timeout=0.05)
                except asyncio.TimeoutError:
                    pass
                continue
            if not self._outbox:
                # 队列空时等新帧事件唤醒；50ms 仅作断连兜底自检。
                self._outbox_event.clear()
                if not self._outbox:
                    try:
                        await asyncio.wait_for(self._outbox_event.wait(), timeout=0.05)
                    except asyncio.TimeoutError:
                        pass
                continue
            # 背压节流：aiortc 通道里还压着较多数据就先别继续灌，避免发送队列堆成
            # 几百毫秒的长队；8KB 在 8Mbps 安全档也只占约 8ms 发送时间，控制在途
            # 数据量可保证控制面 pong 插队后不被 16KB 以上的旧分片压出两位数延迟。
            # 秒级大关键帧已由 NVENC 帧内刷新摊平，这里保持最紧的排队上限。
            try:
                if int(getattr(ch, "bufferedAmount", 0) or 0) > 8 * 1024:
                    await asyncio.sleep(0.001)
                    turn_bytes = 0
                    continue
            except Exception:  # noqa: BLE001
                pass
            msg = self._outbox.popleft()
            self._outbox_bytes = max(0, self._outbox_bytes - len(msg))
            try:
                t0 = time.perf_counter()
                ch.send(msg)
                dt = time.perf_counter() - t0
                if dt > 0.05:
                    print(f"[host] P2P 分片发送耗时 {dt * 1000:.0f}ms size={len(msg)}", flush=True)
            except Exception:  # noqa: BLE001
                self._outbox.clear()
                self._outbox_bytes = 0
                turn_bytes = 0
                await asyncio.sleep(0.001)
                continue
            turn_bytes += len(msg)
            if turn_bytes >= P2P_YIELD_BYTES:
                turn_bytes = 0
                # sleep(0) 只让出一次事件循环调度（非阻塞定时器）；采集线程靠 1ms GIL
                # 切换间隔与事件循环每轮 IOCP poll 的 GIL 释放正常插队。
                await asyncio.sleep(0)


def pick_avcc_lane(pending: list[int], cursor: int = 0) -> int:
    """选在途帧最少的 AVCC 分流 lane；积压相同时按 cursor 轮转。

    旧实现 min(send_queues, key=qsize) 在三个队列都空时永远命中第 0 条，
    三路并发实际只有主连接在扛视频帧；这里把「在途发送中」也计入积压，
    并用轮转游标打破平局，保证 60 帧流量真正分散到多条独立连接。
    """
    if not pending:
        return 0
    count = len(pending)
    start = cursor % count
    best = start
    for step in range(1, count):
        idx = (start + step) % count
        if pending[idx] < pending[best]:
            best = idx
    return best


def choose_fast_frame_lane(
    send_pending: list[int], lane_busy_since: list[float], now: float, stall_sec: float
) -> int:
    """fast 直连正常单 lane 保序；仅当 lane 0 写阻塞超阈值才切到最空闲且未卡死的备用 lane。"""
    count = len(send_pending)
    if count <= 0:
        return 0

    def stalled(index: int) -> bool:
        since = lane_busy_since[index] if index < len(lane_busy_since) else 0.0
        return since > 0.0 and (now - since) >= stall_sec

    if not stalled(0):
        return 0
    backup: int | None = None
    best_key: tuple[int, int, int] | None = None
    for idx in range(1, count):
        if stalled(idx):
            continue
        busy = 1 if idx < len(lane_busy_since) and lane_busy_since[idx] > 0.0 else 0
        key = (busy, send_pending[idx], idx)
        if best_key is None or key < best_key:
            best_key = key
            backup = idx
    return 0 if backup is None else backup


def put_latest_frame(q: queue.Queue, item: bytes) -> bool:
    """队列满时丢最旧帧、保留最新帧，避免背压后继续补发过期画面拖高延迟。"""
    try:
        q.put_nowait(item)
        return True
    except queue.Full:
        try:
            q.get_nowait()
        except queue.Empty:
            pass
        try:
            q.put_nowait(item)
            return True
        except queue.Full:
            return False


_FAST_REAL_IP_CACHE = {"ip": "", "expires_at": 0.0}


def _is_fake_tun_ipv4(ip: str) -> bool:
    return str(ip).startswith("198.18.") or str(ip).startswith("198.19.")


def _is_public_unicast_ipv4(ip: str) -> bool:
    try:
        parts = [int(x) for x in str(ip).split(".")]
    except Exception:  # noqa: BLE001
        return False
    if len(parts) != 4 or any(x < 0 or x > 255 for x in parts):
        return False
    a, b = parts[0], parts[1]
    return not (
        a in (0, 10, 127)
        or (a == 100 and 64 <= b <= 127)
        or (a == 169 and b == 254)
        or (a == 172 and 16 <= b <= 31)
        or (a == 192 and b == 168)
        or (a == 198 and b in (18, 19))
        or a >= 224
    )


def _is_cloudflare_warp_v4(ip: str) -> bool:
    """Cloudflare/WARP 出口地址不能当源站公网 IP（国内用户不可达）。"""
    try:
        a, b, _c, _d = [int(x) for x in str(ip).split(".")]
    except Exception:  # noqa: BLE001
        return False
    return (
        a == 104 and 16 <= b <= 31
        or a == 172 and 64 <= b <= 127
        or a == 162 and 158 <= b <= 159
    )


_FAST_REAL_IP_CACHE_FILE = os.path.join(os.path.expanduser("~"), ".ihui", "fast-real-ip.json")


def _load_persisted_fast_real_ip() -> str:
    try:
        with open(_FAST_REAL_IP_CACHE_FILE, "r", encoding="utf-8") as fh:
            ip = str((json.load(fh) or {}).get("ip") or "")
        return ip if _is_public_unicast_ipv4(ip) and not _is_cloudflare_warp_v4(ip) else ""
    except Exception:  # noqa: BLE001
        return ""


def _save_persisted_fast_real_ip(ip: str) -> None:
    try:
        os.makedirs(os.path.dirname(_FAST_REAL_IP_CACHE_FILE), exist_ok=True)
        tmp = _FAST_REAL_IP_CACHE_FILE + ".tmp"
        with open(tmp, "w", encoding="utf-8") as fh:
            json.dump({"ip": ip, "at": int(time.time())}, fh)
        os.replace(tmp, _FAST_REAL_IP_CACHE_FILE)
    except Exception:  # noqa: BLE001
        pass


def _doh_query_fast_ipv4(doh_host: str, doh_ip: str, path: str, timeout: float = 3.0) -> str:
    """绑定物理网卡直连 DoH 公网 IP 查询 A 记录。

    不依赖系统 DNS/代理 TUN：本机 TUN 的 fake-ip 与 DNS 偶发超时会让
    urllib 按域名访问 DoH 直接失败，进而整条 fast 直连失效退回被劫持路径。
    """
    import ssl

    local_ip = _pick_physical_local_ipv4()
    raw = socket.socket(socket.AF_INET, socket.SOCK_STREAM)
    raw.settimeout(timeout)
    try:
        if local_ip:
            raw.bind((local_ip, 0))
        raw.connect((doh_ip, 443))
        ctx = ssl.create_default_context()
        with ctx.wrap_socket(raw, server_hostname=doh_host) as tls:
            req = (
                f"GET {path} HTTP/1.1\r\n"
                f"Host: {doh_host}\r\n"
                "Accept: application/dns-json\r\n"
                "User-Agent: IHUI-RemoteHost/1.0\r\n"
                "Connection: close\r\n\r\n"
            )
            tls.sendall(req.encode("ascii"))
            chunks: list[bytes] = []
            total = 0
            while total < 65536:
                part = tls.recv(8192)
                if not part:
                    break
                chunks.append(part)
                total += len(part)
        body = b"".join(chunks).split(b"\r\n\r\n", 1)[-1]
        payload = json.loads(body.decode("utf-8", "ignore"))
        for item in payload.get("Answer") or []:
            ip = str(item.get("data") or "")
            if item.get("type") == 1 and _is_public_unicast_ipv4(ip) and not _is_cloudflare_warp_v4(ip):
                return ip
    except Exception:  # noqa: BLE001
        pass
    finally:
        try:
            raw.close()
        except Exception:  # noqa: BLE001
            pass
    return ""


def _resolve_fast_real_ipv4() -> str:
    """查 fast.aizhs.top 的真实公网 IPv4（绕开本机代理 fake-ip）。"""
    now = time.time()
    if _FAST_REAL_IP_CACHE["ip"] and now < _FAST_REAL_IP_CACHE["expires_at"]:
        return _FAST_REAL_IP_CACHE["ip"]
    if not _FAST_REAL_IP_CACHE["ip"]:
        persisted = _load_persisted_fast_real_ip()
        if persisted:
            _FAST_REAL_IP_CACHE["ip"] = persisted
            _FAST_REAL_IP_CACHE["expires_at"] = now + 50.0
            return persisted
    endpoints = (
        ("dns.alidns.com", "223.5.5.5", "/resolve?name=fast.aizhs.top&type=A"),
        ("dns.alidns.com", "223.6.6.6", "/resolve?name=fast.aizhs.top&type=A"),
        ("doh.pub", "1.12.12.12", "/dns-query?name=fast.aizhs.top&type=A"),
    )
    for doh_host, doh_ip, path in endpoints:
        ip = _doh_query_fast_ipv4(doh_host, doh_ip, path)
        if ip:
            _FAST_REAL_IP_CACHE["ip"] = ip
            _FAST_REAL_IP_CACHE["expires_at"] = now + 50.0
            _save_persisted_fast_real_ip(ip)
            return ip
    # 查询失败时继续用上一次成功的真实 IP（WAN 不常变；连不上会自动回退系统路径并清缓存）
    stale = str(_FAST_REAL_IP_CACHE.get("ip") or "") or _load_persisted_fast_real_ip()
    return stale


def _pick_physical_local_ipv4() -> str:
    """挑一张物理网卡的 IPv4 作为源地址，绕开代理 TUN 虚拟网卡。"""
    try:
        _, _, addrs = socket.gethostbyname_ex(socket.gethostname())
    except Exception:  # noqa: BLE001
        return ""
    for ip in addrs:
        if _is_public_unicast_ipv4(ip) and not str(ip).startswith("198."):
            continue
        if not _is_fake_tun_ipv4(ip) and _is_private_unicast_ipv4(ip):
            return ip
    return ""


def _is_private_unicast_ipv4(ip: str) -> bool:
    try:
        parts = [int(x) for x in str(ip).split(".")]
    except Exception:  # noqa: BLE001
        return False
    if len(parts) != 4:
        return False
    a, b = parts[0], parts[1]
    return a == 10 or (a == 172 and 16 <= b <= 31) or (a == 192 and b == 168)


async def _fast_direct_bypass_socket(url: str):
    """本机开代理 TUN 时，fast 入口经 fake-ip/TUN 会 TLS 握手超时或 EOF。

    只有在系统把 fast 解析成 fake-ip（198.18/15）时才启用：查真实公网 IPv4，
    把 TCP 源地址绑到物理网卡直连；证书校验与 SNI 仍走 fast.aizhs.top。
    正常机器（系统 DNS 返回真实公网地址）直接返回 None，走原有连接路径。
    """
    try:
        parsed = urlsplit(url)
        if parsed.hostname != "fast.aizhs.top":
            return None
        port = parsed.port or 443
        # 本机装了代理 TUN（fake-ip 或按 IP 劫持）时，系统 DNS/TCP 不可信；
        # 统一优先用「物理网卡源地址 + 真实直连 IP」试一次，失败由调用方回退系统路径。
        real_ip = await asyncio.to_thread(_resolve_fast_real_ipv4)
        local_ip = _pick_physical_local_ipv4()
        if not real_ip or not local_ip:
            return None
        raw = socket.socket(socket.AF_INET, socket.SOCK_STREAM)
        raw.setblocking(False)
        try:
            raw.bind((local_ip, 0))
            loop = asyncio.get_running_loop()
            await asyncio.wait_for(loop.sock_connect(raw, (real_ip, port)), timeout=3.5)
        except Exception:  # noqa: BLE001
            raw.close()
            return None
        # 记录一次直连成功，便于连接日志核对实际路径。
        print(f"[{time.strftime('%H:%M:%S')}] fast 直连绕开代理 TUN：{local_ip} -> {real_ip}:{port}", flush=True)
        return raw
    except Exception:  # noqa: BLE001
        return None


async def _fast_ipv6_direct_socket(url: str):
    """优先用公网 IPv6 直连 fast 入口。

    2026-12-30 生产实测：服务器本机到 fast 公网 IPv4 绕回拥塞（curl -4 超时 10s、
    正常路径 5.8s），而 IPv6 仅 ~0.1s；旧逻辑只试 IPv4/系统路径，导致发布切断长连接后
    被控端反复握手超时无法回归。先尝试 IPv6，连接失败返回 None 再走原有 IPv4 路径。
    """
    try:
        parsed = urlsplit(url)
        host = parsed.hostname
        if not host:
            return None
        port = parsed.port or 443
        infos = await asyncio.to_thread(socket.getaddrinfo, host, port, socket.AF_INET6, socket.SOCK_STREAM)
        loop = asyncio.get_running_loop()
        for info in infos[:3]:
            sockaddr = info[4]
            raw = socket.socket(socket.AF_INET6, socket.SOCK_STREAM)
            raw.setblocking(False)
            try:
                await asyncio.wait_for(loop.sock_connect(raw, sockaddr), timeout=1.8)
                print(f"[{time.strftime('%H:%M:%S')}] fast IPv6 直连成功：{sockaddr[0]}:{port}", flush=True)
                return raw
            except Exception:  # noqa: BLE001
                try:
                    raw.close()
                except Exception:
                    pass
    except Exception:  # noqa: BLE001
        pass
    return None


async def _connect_host_lane(url: str, timeout: float = 6.0):
    """建立一条被控端 WS 连接；超时后由调用方硬掐底层 TCP。"""
    import websockets

    # 心跳放宽（2026-12-05 真机实测）：原来 10s/20s 在推流忙时会被误判死连接。
    # open_timeout 收到 4 秒：直连入口不可达时尽快判失败并切到备用入口，
    # 不再让默认 10 秒握手把一次故障转移拖到十几秒。
    # 2026-12-29：直连入口 fast.aizhs.top 在 TLS 1.3 + SNI 下会被边缘直接断开
    # （实测 unexpected eof，被控端 4 秒超时后永远落到 Cloudflare 备用入口，延迟
    # 飙升到秒级）；这里只对 fast 入口限定 TLS 1.2（实测握手 57ms、HTTP 200），
    # 其余入口保持默认 TLS 版本，证书校验照常。
    connect_kwargs: dict = {
        "max_size": None,
        # 视频帧本身已是编码后的二进制，开 deflate 只会让主事件循环每帧在纯 Python
        # zlib 压缩上烧掉近一个 CPU 核，拖住采集/编码 GIL 并把中继帧率从 60 压到 25–45；
        # 协商关闭压缩，文字控制帧体积也可忽略。
        "compression": None,
        "ping_interval": 20,
        "ping_timeout": 45,
        "open_timeout": 4,
    }
    is_fast = False
    try:
        is_fast = urlsplit(url).hostname == "fast.aizhs.top"
        if is_fast:
            import ssl

            fast_ctx = ssl.create_default_context()
            fast_ctx.maximum_version = ssl.TLSVersion.TLSv1_2
            connect_kwargs["ssl"] = fast_ctx
    except Exception:  # noqa: BLE001 - 解析失败时退回默认握手参数
        pass
    raw = None
    if is_fast:
        # 2026-12-30 生产实修：快入口公网 IPv4 绕回拥塞（实测 5.8~10s+ 超时），
        # IPv6 直连 ~0.1s；先走 IPv6，失败再走物理网卡 IPv4 / 系统路径。
        raw = await _fast_ipv6_direct_socket(url)
        if raw is None:
            raw = await _fast_direct_bypass_socket(url)
    if raw is not None:
        try:
            return await asyncio.wait_for(websockets.connect(url, sock=raw, **connect_kwargs), timeout=timeout)
        except Exception as exc:  # noqa: BLE001 - 直连失败就回退系统路径，不中断重连
            print(f"[{time.strftime('%H:%M:%S')}] fast 源地址绑定直连失败，回退系统路径：{exc}", flush=True)
            try:
                raw.close()
            except Exception:  # noqa: BLE001
                pass
            _FAST_REAL_IP_CACHE["expires_at"] = 0.0
    return await asyncio.wait_for(websockets.connect(url, **connect_kwargs), timeout=timeout)


def _hard_abort_ws(ws) -> None:
    """立即销毁底层 TCP，不等关闭握手。

    ws.close() 在服务端/中间层无响应时会一直等对端回 Close 帧；只用 wait_for
    取消 close() 并不会关掉 transport（实测被控端遗留 ESTABLISHED 幽灵连接，
    服务端 remoteSockets 累加、连接配额 12 被吃满后新连接全被踢）。
    """
    transport = getattr(ws, "transport", None)
    if transport is not None:
        try:
            transport.abort()
            return
        except Exception:  # noqa: BLE001
            pass
    try:
        abort = getattr(ws, "abort", None)
        if callable(abort):
            abort()
    except Exception:  # noqa: BLE001
        pass


async def wait_host_ready(ws, timeout: float = 6.0) -> None:
    """等主连接拿到服务端 host_ready 再开分流 lane。

    服务端要先完成异步 wsAuth 并建房才会登记 deviceId；旧实现一拿到 TCP 101 就
    立刻并发连 lane 1/2，早到的分流连接会撞「主连接尚未就绪」被拒，整轮连接又
    因一条 lane 失败被全部拆掉重来——表现为设备反复掉线、控制端永远等不到画面。
    """
    deadline = time.monotonic() + timeout
    while True:
        remaining = deadline - time.monotonic()
        if remaining <= 0:
            raise asyncio.TimeoutError("等待 host_ready 超时")
        raw = await asyncio.wait_for(ws.recv(), timeout=remaining)
        if isinstance(raw, str) and raw.startswith("{"):
            try:
                msg = json.loads(raw)
            except Exception:
                continue
            if msg.get("type") == "host_ready":
                return


def preserve_p2p_on_lane_failure(index: int, fast_single_lane: bool, p2p_connected: bool) -> bool:
    """生产 fast 直连只走 lane 0；备用 lane 断开时绝不能拆掉当前画面或房间。

    服务端边缘滚动重启/空闲回收/双实例接管会先掐掉 lane 1/2：旧逻辑任一分流 lane 失效就
    abort 全部连接并退出 run()，即使 P2P 直连在线也会被连带关闭，手机端直接冻屏等重连；
    空闲待命时还会陷入「主连接重连→服务端 terminate 旧房间→新分流又掉」的重连风暴。
    fast 直连模式下备用 lane 断开只需后台补连；只有主 lane 0 失效或非直连兜底态才整链重建。
    """
    return index > 0 and bool(fast_single_lane)


async def run_host_lane_reader(index: int, ws, send_lock, on_failed) -> None:
    """持续消费分流 lane 的入站消息，避免 websockets 读队列被保活消息塞满。

    2026-12-29 根因实修：服务端每条分流 lane 每 15 秒下发一条 ``keepalive`` 文本，
    旧代码只读主连接（``async for message in main_ws``），lane 1/2 从不 recv。
    websockets 17 默认 ``max_queue=16``，约 4 分钟后入站队列塞满、底层停止读 socket，
    客户端协议 ping 再也收不到 pong，约 315 秒（5 分 15 秒）以 1011
    ``keepalive ping timeout`` 关闭 lane 并触发整链重连——表现为画面每 5 分钟固定卡死。
    这里把每条分流 lane 的文本消息消费掉（ping 回 pong，keepalive 直接忽略），
    读循环退出即视为该 lane 失效，通知外层整链重建。
    """
    try:
        async for raw in ws:
            if not isinstance(raw, str) or not raw.startswith("{"):
                continue
            try:
                msg = json.loads(raw)
            except Exception:  # noqa: BLE001 - 非法 JSON 忽略，保持消费节奏
                continue
            if not isinstance(msg, dict):
                continue
            if msg.get("type") == "ping":
                try:
                    async with send_lock:
                        await asyncio.wait_for(
                            ws.send(json.dumps({"type": "pong", "t": msg.get("t")})), timeout=3.0
                        )
                except Exception:  # noqa: BLE001 - 回执失败不阻塞读循环，交由外层重连
                    pass
    except asyncio.CancelledError:
        raise
    except Exception as exc:  # noqa: BLE001 - 连接坏了交给外层整体重连
        print(f"[host] lane {index} 接收中断，触发整体重连：{type(exc).__name__}: {exc}", flush=True)
    else:
        print(f"[host] lane {index} 已被服务端关闭，触发整体重连", flush=True)
    on_failed(index)


async def connect_missing_host_lanes(
    missing: list[tuple[int, str]],
    connect,
    on_connected,
    *,
    initial_delay: float = 2.0,
    retry_delay: float = 3.0,
    timeout: float = 4.5,
) -> None:
    """后台补连启动时握手失败的分流 lane，不改动已经在线的主连接。

    2026-12-29 实测：生产边缘滚动重启时主连接先连上，但分流 lane 1/2 握手超时；
    旧逻辑只打一行「其余分流稍后整体重连再补」就长期停在 1/3 路，只有等到某条
    在线 lane 自己断开才会触发整链重建。这里按退避持续重试缺失 lane，连上后由
    ``on_connected`` 动态接入发送轮转，全程不打断正在推流的主连接。
    """
    first = True
    while missing:
        await asyncio.sleep(max(0.0, initial_delay if first else retry_delay))
        first = False
        index, url = missing[0]
        try:
            ws = await connect(url, timeout=timeout)
        except asyncio.CancelledError:
            raise
        except Exception as exc:  # noqa: BLE001 - 边缘滚动重启/瞬断期间持续重试
            print(
                f"[host] lane {index} 后台补连失败（{type(exc).__name__}），"
                f"{retry_delay:.1f} 秒后重试",
                flush=True,
            )
            continue
        try:
            on_connected(index, ws)
        except Exception as exc:  # noqa: BLE001 - 接入失败不破坏现有连接
            print(f"[host] lane {index} 后台补连接入失败：{exc}", flush=True)
            _hard_abort_ws(ws)
            continue
        missing.pop(0)


async def serve_forever(
    build_urls,
    tokens: TokenSource,
    fps: int,
    bitrate_mbps: float,
    lanes: int,
    endpoints: list[tuple[str, str]] | None = None,
    power_caps: dict | None = None,
    power_network=None,
) -> None:
    """外层重连环：WS 断开不退出进程，按退避重连（被控端必须在无人值守时自愈）。

    endpoints 为 [(api_base, ws_base), ...]：某个入口连不上（如家宽 IPv6 直连掉线/前缀变更）
    就自动轮到下一个入口（Cloudflare 备用入口），连稳后不再频繁切换；秒断才切入口，
    避免正常的长连接被短暂抖动打断。
    """
    backoff = [1, 2, 3, 5, 8]
    if not endpoints:
        endpoints = [(tokens.api_base, "")]

    global _ACTIVE_LOOP, _LOOP_HEARTBEAT_TASK
    _ACTIVE_LOOP = asyncio.get_running_loop()

    async def loop_heartbeat() -> None:
        """2026-12-29 实修：心跳协程挂在整个 serve_forever 生命周期上。

        旧实现放在 run() 里，首次连接握手/分流 lane/协助码登记之前、以及断线退避
        （单轮最多 6s×3 + 12s ≈ 30s）期间都不写心跳，既会被本进程看门狗误杀，也会
        被守护按心跳文件过期强杀。事件循环活着就必须持续续写，重连中也一样。
        """
        while True:
            try:
                _LOOP_HEARTBEAT["last"] = time.monotonic()
                _LOOP_HEARTBEAT["armed"] = True
                touch_loop_heartbeat()
            except Exception as exc:  # noqa: BLE001 - 心跳任务本身绝不能静默退出
                print(f"[host] 主循环心跳续写异常（继续保活）：{exc}", flush=True)
            await asyncio.sleep(_LOOP_HEARTBEAT_INTERVAL_SEC)

    # 保留强引用，避免 asyncio 只持弱引用导致心跳任务被回收后看门狗误杀
    _LOOP_HEARTBEAT_TASK = asyncio.create_task(loop_heartbeat(), name="ihui-loop-heartbeat")

    attempt = 0
    index = 0
    # 连不上的入口冷却一段时间不再反复试：避免一个失效的直连入口每次都浪费
    # 4 秒握手超时、把真正可用的备用入口的重连节奏拖长；冷却到期会重新探测。
    # 2026-12-29 实测加固：生产每次蓝绿发布都会主动断开被控端 WS，单次瞬断若立刻把
    # fast 直连入口冷却 120 秒，会切到经系统 TUN 的 api 入口连续超时，重连从几秒拖到
    # 三十多秒（手机端表现为长时间高延迟/低帧率）。改为连续失败 8 次才短暂冷却。
    skip_until: dict[int, float] = {}
    short_failures: dict[int, int] = {}
    while True:
        # 2026-12-29 底层修复：断线重连/入口冷却等待期间也要续写心跳文件，
        # 否则外层退避超过 25 秒会被守护误判“主循环卡死”而强杀，制造不必要的重连抖动。
        touch_loop_heartbeat()
        now = time.monotonic()
        if len(endpoints) > 1 and skip_until.get(index, 0.0) > now:
            # 当前入口在冷却中：优先换一个没冷却的入口；全在冷却就换冷却最早到期的那一个。
            next_index: int | None = None
            for step in range(1, len(endpoints)):
                candidate = (index + step) % len(endpoints)
                if skip_until.get(candidate, 0.0) <= now:
                    next_index = candidate
                    break
            if next_index is None:
                next_index = min(
                    range(len(endpoints)), key=lambda i: skip_until.get(i, 0.0)
                )
            index = next_index
        api_base, ws_base = endpoints[index % len(endpoints)]
        print(f"[host] 连接入口 {ws_base or api_base}", flush=True)
        started = time.monotonic()
        try:
            ticket = await asyncio.to_thread(tokens.ticket, api_base)
            urls = build_urls(ws_base, ticket)
            await run(urls, fps, bitrate_mbps, lanes, power_caps, power_network)
            print("[host] 服务端正常关闭连接，1 秒后重连", flush=True)
            attempt = 0
            short_failures.pop(index, None)
            skip_until.pop(index, None)
            await asyncio.sleep(1)
        except HostTokenInvalid as exc:
            print(f"[host] 主机凭据被拒绝（{exc}），退出等待守护进程刷新凭据", flush=True)
            raise SystemExit(3)
        except asyncio.CancelledError:
            raise
        except Exception as exc:  # noqa: BLE001 - 任何异常都不该让被控端死掉
            # 连接稳定跑过 8 秒后断开视为网络抖动：重置退避并留在原入口重试；
            # 连不上/秒断累计 8 次才短暂冷却该入口并轮到下一个可用入口。
            elapsed = time.monotonic() - started
            stable = elapsed >= 8.0
            if stable:
                attempt = 0
                short_failures.pop(index, None)
                skip_until.pop(index, None)
                # 稳定连接断开后优先回到第一入口（直连 fast）：Cloudflare 备用入口
                # 约 5 分钟会被回收且单流吞吐受限，不能因为一次 fallback 就永久留在备用上。
                if index != 0 and len(endpoints) > 1:
                    index = 0
            elif len(endpoints) > 1:
                short_failures[index] = short_failures.get(index, 0) + 1
                if short_failures[index] >= 8:
                    skip_until[index] = time.monotonic() + 30.0
                    short_failures[index] = 0
            wait = backoff[min(attempt, len(backoff) - 1)]
            attempt += 1
            print(
                f"[host] 连接断开（{type(exc).__name__}: {exc}）"
                f" via {ws_base or tokens.api_base}（{elapsed:.1f}s），{wait} 秒后第 {attempt} 次重连",
                flush=True,
            )
            await asyncio.sleep(wait)


# 断线重连采集管线保温：API 蓝绿切换/网络抖动会主动断开被控端 WS，旧实现 run() finally
# 无条件 stop 采集管线，导致每次重连都要重新导入媒体库/DXGI/NVENC 冷启动（3~10 秒首帧等待）。
# 断线时把仍在运行的管线暂存在这里，下一轮 run() 成功接管则原地续流；15 秒无人接管才真正停止释放资源。
_WARM_PIPELINE_STATE: dict = {"pipeline": None, "ready": None, "stop_task": None}
_WARM_PIPELINE_GRACE_SEC = 15.0


async def _stop_warm_pipeline_later(pipe) -> None:
    try:
        await asyncio.sleep(_WARM_PIPELINE_GRACE_SEC)
    except asyncio.CancelledError:
        return
    if _WARM_PIPELINE_STATE.get("pipeline") is not pipe:
        return
    _WARM_PIPELINE_STATE["pipeline"] = None
    _WARM_PIPELINE_STATE["ready"] = None
    _WARM_PIPELINE_STATE["stop_task"] = None
    try:
        pipe.running = False
        await asyncio.to_thread(pipe.stop)
    except Exception as exc:  # noqa: BLE001
        print(f"[host] 停止保温采集管线异常：{exc}", flush=True)
    try:
        trim_working_set()
    except Exception:  # noqa: BLE001
        pass
    print("[host] 重连宽限到期，停止保温采集管线", flush=True)


async def run(
    conn_urls: list[str],
    fps: int,
    bitrate_mbps: float,
    lanes: int,
    power_caps: dict | None = None,
    power_network=None,
) -> None:
    pipeline: CapturePipeline | None = None
    # 最近一次控制端 start 的参数：管线缺失/意外停止时看门狗据此自动重建，
    # 不再出现「有人观看、pong 正常、但已经 0 帧」的永久冻屏状态。
    last_start_spec: dict | None = None
    last_input_at = 0.0
    # P2P 打洞会话：一条视频通道 + 一条控制通道；WS 永远是信令与兜底，
    # 打洞通了帧和输入都切到 UDP，断了 send_unit 自然失败、回到 WS 老路。
    active_input_monitor = {"index": 0}

    def request_pipeline_keyframe() -> None:
        pipe = pipeline
        if isinstance(pipe, CapturePipeline):
            pipe.request_keyframe()

    def handle_input_event(event: dict) -> None:
        # 控制端走 P2P input 通道发来的解码恢复关键帧请求：只触发编码器，不注入键鼠事件。
        if isinstance(event, dict) and event.get("type") == "__keyframe_req":
            request_pipeline_keyframe()
            return
        # 输入坐标按当前正在推流的那块显示器换算；切换显示器时同步更新。
        apply_input(event, active_input_monitor["index"])

    p2p = P2PSession(handle_input_event)
    p2p_send_task = asyncio.create_task(p2p.drain_loop())
    print("[host] P2P 打洞：按需启用（首次协商时加载）", flush=True)

    # 多连接（2026-12-06）：一条 WS 经 Cloudflare 实测只有约 600kbps（带宽时延积
    # 卡死单条 TCP），三路并发实测总吞吐 5.2 倍。这里按 --lanes 建 N 条独立连接，
    # 视频帧整帧轮转到「队列最短」的那条发，慢连接自然少分帧、不拖累其他 lane。
    # 2026-12-29 加固：主连接先拿到 host_ready 建房；分流 lane 尽力而为，单条分流
    # 握手失败绝不再拆掉已经可用的主连接（否则设备在线上会反复掉线、控制端连不上）。
    conns: list = []
    missing_lanes: list[tuple[int, str]] = []
    try:
        main_ws = await _connect_host_lane(conn_urls[0])
        conns.append(main_ws)
        print(f"[host] lane 0/{len(conn_urls) - 1} 已连上", flush=True)
        await wait_host_ready(main_ws)
        if len(conn_urls) > 1:
            async def _open_extra(index: int, url: str):
                try:
                    ws = await _connect_host_lane(url, timeout=4.5)
                    return index, ws
                except Exception as exc:  # noqa: BLE001
                    print(
                        f"[host] lane {index}/{len(conn_urls) - 1} 握手失败"
                        f"（{type(exc).__name__}），忽略该分流连接，主连接继续",
                        flush=True,
                    )
                    return index, None

            extra_results = await asyncio.gather(
                *(_open_extra(i, url) for i, url in enumerate(conn_urls) if i > 0)
            )
            for index, ws in sorted(extra_results, key=lambda item: item[0]):
                if ws is None:
                    missing_lanes.append((index, conn_urls[index]))
                    continue
                conns.append(ws)
                print(f"[host] lane {index}/{len(conn_urls) - 1} 已连上", flush=True)
        if len(conns) < lanes:
            print(
                f"[host] 当前以 {len(conns)}/{lanes} 路在线"
                f"（缺失 {len(missing_lanes)} 路分流将在后台自动补连）",
                flush=True,
            )
    except Exception:  # noqa: BLE001 - 主连接建不起来才整轮重试
        for ws in conns:
            _hard_abort_ws(ws)
        raise

    main_ws = conns[0]
    # 直连 fast 入口启用单通道严格保序：多 lane 走不同 TCP，任何一条抖动几十毫秒都会让
    # 服务端按 frameId 重排整段等待，出现「一顿一突」的卡顿；fast 直连带宽充足，
    # 单 lane 顺序发送彻底消除乱序等待（Cloudflare 备用入口仍用多 lane 绕开单流限速）。
    fast_single_lane = bool(conn_urls) and "fast.aizhs.top" in str(conn_urls[0])
    if fast_single_lane and len(conn_urls) > 1:
        print("[host] fast 直连入口启用单通道严格保序发送（消除多路乱序等待）", flush=True)
    # 正常只走 lane 0 保序；若 lane 0 写阻塞超过该阈值，临时切到空闲备用 lane 继续出画面。
    # 服务端按 frameId 最多等 160ms 就会跳过阻塞的旧帧继续下发，不会像等待发送超时那样
    # 把三条 lane 全部拆掉重连（实测一次发送阻塞 8 秒会拖出 10 秒级画面冻结）。
    FAST_LANE_STALL_SEC = 0.45
    # 每条 lane 的发送串行锁：视频帧、控制消息、音频可能并发写同一条 ws，
    # 串行后帧序稳定，也避免控制消息被某次大帧写入打断。
    send_locks = [asyncio.Lock() for _ in conns]

    # 免密协助（2026-12-08）：生成连接码登记到服务端，未登录的控制端输码即可连本机。
    # 2026-12-29 稳定性修复：服务端兑换协助码时会删除登记（一次性）；原来被控端只每 4
    # 分钟换新码、从不重新登记当前码，导致控制端 WS 一断，重连必报 4003。现在：
    #  - 有控制端连着或刚离开 30 分钟宽限期：每 15 秒用**同一枚码**重新登记续期，
    #    控制端断线自动重连仍用原码，不再报失效；
    #  - 空闲无人观看：沿用 4 分钟轮换防止长期静态码；
    #  - 重启后沿用 24 小时内的上一枚码，页面刷新/守护重启也能直接连回。
    saved_pair_code = _load_last_pair_code()
    pair_code_holder = {"code": saved_pair_code or _new_pair_code()}
    pair_state = {
        "last_viewer_at": 0.0,
        "last_rotate": time.monotonic(),
        "started_with_saved": bool(saved_pair_code),
    }
    # 专用保活码：不出示给任何人，只用来让服务端每 15 秒回一条 pair_code_ack，
    # 保证空闲待命时「服务端→被控端」方向也有真实文本帧。
    keepalive_pair_code = _new_pair_code()
    keepalive_ack_logged = False

    async def send_pair_code(rotate: bool = False, announce: bool = False) -> bool:
        if rotate:
            pair_code_holder["code"] = _new_pair_code()
            pair_state["last_rotate"] = time.monotonic()
            pair_state["last_viewer_at"] = 0.0
        try:
            async with send_locks[0]:
                await main_ws.send(json.dumps({"type": "pair_code", "code": pair_code_holder["code"]}))
            if announce or rotate:
                _record_pair_code(pair_code_holder["code"])
                if announce:
                    print(f"[host] 协助连接码：{pair_code_holder['code']}（控制端断线会自动重连）", flush=True)
                else:
                    print(f"[host] 协助连接码已刷新：{pair_code_holder['code']}", flush=True)
            return True
        except Exception:  # noqa: BLE001
            return False

    async def announce_pair_code() -> None:
        if not await send_pair_code(False, announce=True):
            return

    async def pair_code_loop() -> None:
        PAIR_REFRESH_SEC = 15.0
        PAIR_IDLE_ROTATE_SEC = 240.0
        PAIR_BOOT_SAVED_GRACE_SEC = 1800.0
        PAIR_RECENT_KEEP_SEC = 1800.0
        while True:
            await asyncio.sleep(PAIR_REFRESH_SEC)
            now = time.monotonic()
            if viewer_watching:
                pair_state["last_viewer_at"] = now
            recent = (
                pair_state["last_viewer_at"] > 0
                and now - pair_state["last_viewer_at"] < PAIR_RECENT_KEEP_SEC
            )
            # 2026-12-29：刚重启沿用旧协助码时，给 30 分钟重连窗口再进入 4 分钟空闲轮换；
            # 否则机器无人值守重启后，用户还没看到新码旧链接就失效，远程端无法自连。
            idle_grace = (
                PAIR_BOOT_SAVED_GRACE_SEC if pair_state.get("started_with_saved") else PAIR_IDLE_ROTATE_SEC
            )
            boot_grace = (
                pair_state["last_viewer_at"] == 0 and now - pair_state["last_rotate"] < idle_grace
            )
            if viewer_watching or recent or boot_grace:
                # 续期由 pump 每 15 秒经 control_queue 发送真实协助码（与保活码同一
                # 控制通道）；这里不再抢 send_locks[0]，避免推流时被视频帧锁饿死。
                continue
            new_code = _new_pair_code()
            pair_code_holder["code"] = new_code
            pair_state["last_rotate"] = now
            pair_state["last_viewer_at"] = 0.0
            pair_state["started_with_saved"] = False
            _record_pair_code(new_code)
            queue_control(json.dumps({"type": "pair_code", "code": new_code}))
            print(f"[host] 协助连接码已刷新：{new_code}", flush=True)

    await announce_pair_code()
    pair_task = asyncio.create_task(pair_code_loop())

    # 每条 lane 队列只留最新 2 帧：WS 回退慢链路满队列时丢旧帧追新帧，
    # 旧上限 8 帧会在云边缘排队 130ms 以上，尾延迟直接飙到三位数毫秒。
    send_queues: list[asyncio.Queue] = [asyncio.Queue(maxsize=2) for _ in conns]
    # 每条 lane 真正排队/正在 await ws.send 的帧数（队列 get 后 qsize 变 0，
    # 只看 qsize 会在三路都空闲时永远选中 lane 0）。轮转游标负责平局时均匀分配。
    send_pending = [0] * len(conns)
    sent_by_lane = [0] * len(conns)
    # 每条 lane 当前正在 await 发送的起始时间（0 表示空闲）；用于识别单条连接卡死并热切备用 lane。
    lane_busy_since = [0.0] * len(conns)

    def drop_lane_queue(index: int) -> None:
        """通道卡住时清掉其排队旧帧，释放队列并避免恢复后补发过期画面。"""
        q = send_queues[index]
        while not q.empty():
            try:
                q.get_nowait()
                q.task_done()
            except Exception:  # noqa: BLE001
                break
            send_pending[index] = max(0, send_pending[index] - 1)

    lane_cursor = 0
    frame_id = 0
    sent = {"frames": 0, "bytes": 0}
    # 最近一次下发的解码参数：新控制端挂到已在推流的房间时（重复 start 被忽略）
    # 必须补发一份，否则它永远等不到 ready（2026-12-21 手机预览小窗补）。
    last_ready_payload: dict | None = None
    warm_pipe = _WARM_PIPELINE_STATE.get("pipeline")
    if warm_pipe is not None and getattr(warm_pipe, "running", False):
        # 接管上一轮连接断开后仍在运行的采集管线：同一个事件循环，换一个新唤醒事件并主动要 IDR，
        # 让重连后的第一帧就是干净关键帧；被控端 start 处理走 same_params/bitrate_only 原地续流。
        pipeline = warm_pipe
        last_ready_payload = _WARM_PIPELINE_STATE.get("ready")
        _WARM_PIPELINE_STATE["pipeline"] = None
        _WARM_PIPELINE_STATE["ready"] = None
        _WARM_PIPELINE_STATE["stop_task"] = None
        try:
            pipeline._loop = asyncio.get_running_loop()
            pipeline._wake = asyncio.Event()
        except Exception:  # noqa: BLE001
            pass
        try:
            pipeline.request_keyframe()
        except Exception:  # noqa: BLE001
            pass
        print(
            f"[host] 接管断线前仍在运行的采集管线（{getattr(pipeline, 'fps', '?')}fps/"
            f"{getattr(pipeline, 'bitrate_mbps', '?')}Mbps），跳过冷启动",
            flush=True,
        )
    elif warm_pipe is not None:
        # 残留管线已停：清理引用，等新 start 正常冷启动
        _WARM_PIPELINE_STATE["pipeline"] = None
        _WARM_PIPELINE_STATE["ready"] = None
        _WARM_PIPELINE_STATE["stop_task"] = None
    # 控制面文本（ready / host_ping / 保活探测）走独立队列由单独协程发送：
    # 2026-12-22 实测主连接拥塞时 pump 里直接 await main_ws.send 会被背压卡死，
    # 整条帧泵停摆 -> 被控端发送 0.0fps、手机画面冻结，而 WS 还活着看起来像“在线”。
    control_queue: asyncio.Queue[str] = asyncio.Queue(maxsize=32)

    def queue_control(text: str) -> None:
        try:
            control_queue.put_nowait(text)
        except asyncio.QueueFull:
            # 清掉最旧的非关键保活，给 ready 让路
            try:
                control_queue.get_nowait()
                control_queue.task_done()
            except Exception:  # noqa: BLE001
                pass
            try:
                control_queue.put_nowait(text)
            except Exception:  # noqa: BLE001
                pass

    async def control_writer() -> None:
        while True:
            text = await control_queue.get()
            try:
                async with send_locks[0]:
                    await main_ws.send(text)
            except Exception:  # noqa: BLE001 - 连接坏了交给外层整体重连
                print("[host] 控制消息发送失败，等待外层重连", flush=True)
            finally:
                control_queue.task_done()

    control_task = asyncio.create_task(control_writer())

    # 远程电源命令层（RP-61）：协议无关状态机；真实系统动作默认关闭，由 POWER_MODE 控制。
    power_loop = asyncio.get_running_loop()
    power_executor = power_mod.WindowsPowerExecutor(POWER_MODE)
    power_layer = power_mod.PowerCommandLayer(POWER_MODE, power_caps or {}, power_executor)

    def emit_power(payload: dict) -> None:
        try:
            text = power_mod.dumps(payload)
            power_loop.call_soon_threadsafe(queue_control, text)
        except Exception:  # noqa: BLE001
            pass

    def send_initial_caps() -> None:
        if power_caps:
            queue_control(power_mod.dumps(power_caps))

    # wait_host_ready 在开分流 lane 前已经消费掉主连接唯一一条 host_ready；事件循环里不会再收到它。
    # 若只在事件循环收到 host_ready 时才上报能力，生产设备会永远停在 powerMode=off（UI 显示未开启远程电源）。
    send_initial_caps()

    # 主/分流 lane 失效分开处理：生产 fast 直连只走 lane 0，备用 lane 1/2 断开时
    # 保持 P2P 会话与推流管线不动并后台补连；只有主 lane 失效或兜底中继态才整链重建。
    failed_lane_queue: asyncio.Queue[int] = asyncio.Queue()
    failed_lanes_reported: set[int] = set()

    def report_lane_failure(index: int) -> None:
        if index in failed_lanes_reported:
            return
        failed_lanes_reported.add(index)
        try:
            failed_lane_queue.put_nowait(index)
        except Exception:  # noqa: BLE001
            pass

    async def lane_writer(index: int) -> None:
        """每条 lane 一个独立发送协程：慢连接只积压自己的队列。"""
        ws = conns[index]
        q = send_queues[index]
        lock = send_locks[index]
        while True:
            payload = None
            try:
                # 空闲 lane 每 12 秒发一条文本保活：生产边缘/Cloudflare 会回收
                # 长时间无上行数据的 WS；服务端对分流 lane 的非二进制消息直接忽略。
                try:
                    payload = await asyncio.wait_for(q.get(), timeout=12.0)
                except asyncio.TimeoutError:
                    if index > 0:
                        async with lock:
                            lane_busy_since[index] = time.monotonic()
                            try:
                                await asyncio.wait_for(ws.send('{"type":"lane_keepalive"}'), timeout=5.0)
                            finally:
                                lane_busy_since[index] = 0.0
                    continue
                # 正常视频帧不做 8 秒强制超时：发送阻塞超过 8 秒就取消写入并拆掉全部 lane，
                # 会把服务端短暂卡顿/公网拥塞放大成 10 秒以上重连冻结。实时帧由热备切道 +
                # 发送看门狗兜底；真断链由读循环/ping 超时抛错触发整体重连。
                async with lock:
                    lane_busy_since[index] = time.monotonic()
                    try:
                        await ws.send(payload)
                    finally:
                        lane_busy_since[index] = 0.0
                sent["frames"] += 1
                sent["bytes"] += len(payload)
                sent_by_lane[index] += 1
            except Exception as exc:  # noqa: BLE001 - 连接坏了交给外层整体重连
                print(f"[host] lane {index} 发送失败，触发整体重连：{exc!r}", flush=True)
                # 清空该 lane 残留排队帧并归还 pending，避免死 lane 长期显示高 pending
                while not q.empty():
                    try:
                        q.get_nowait()
                        q.task_done()
                        send_pending[index] = max(0, send_pending[index] - 1)
                    except Exception:  # noqa: BLE001
                        break
                # 死 lane 的 pending 抬高，fast 直连热备选道不会再把帧派给已退出的 writer。
                send_pending[index] = 10**6
                report_lane_failure(index)
                return
            finally:
                if payload is not None:
                    q.task_done()
                    send_pending[index] = max(0, send_pending[index] - 1)

    spare_lane_tasks: list[asyncio.Task] = []

    async def lane_failure_watch() -> None:
        while True:
            index = await failed_lane_queue.get()
            if not preserve_p2p_on_lane_failure(index, fast_single_lane, p2p.connected):
                print(f"[host] lane {index} 失效（主通道或兜底态），主动断开全部连接以重建", flush=True)
                for ws in conns:
                    try:
                        ws.transport.abort()
                    except Exception:  # noqa: BLE001
                        pass
                return
            print(
                f"[host] 备用 lane {index} 断开，主通道仍在线，当前房间/画面不断流，后台补连",
                flush=True,
            )
            spare_lane_tasks.append(asyncio.create_task(reconnect_spare_lane(index)))

    async def reconnect_spare_lane(original_index: int) -> None:
        url = conn_urls[original_index] if original_index < len(conn_urls) else conn_urls[0]
        delay = 1.0
        while True:
            await asyncio.sleep(delay)
            delay = min(5.0, delay + 1.0)
            try:
                ws = await _connect_host_lane(url, timeout=4.5)
            except asyncio.CancelledError:
                raise
            except Exception as exc:  # noqa: BLE001
                print(
                    f"[host] 备用 lane {original_index} 后台补连失败（{type(exc).__name__}），继续重试",
                    flush=True,
                )
                continue
            adopt_reconnected_lane(original_index, ws)
            return

    lane_watch_task = asyncio.create_task(lane_failure_watch())
    writers = [asyncio.create_task(lane_writer(i)) for i in range(len(conns))]
    # 分流 lane 必须有独立读循环：只发不收会把 websockets 入站队列塞满，~315 秒后
    # 协议 ping 超时断链（见 run_host_lane_reader 注释）。
    lane_readers = [
        asyncio.create_task(run_host_lane_reader(i, conns[i], send_locks[i], report_lane_failure))
        for i in range(1, len(conns))
    ]

    def adopt_reconnected_lane(index: int, ws) -> None:
        """把后台补连成功的分流 lane 动态接入发送队列、writer 与读循环。"""
        new_index = len(conns)
        conns.append(ws)
        send_locks.append(asyncio.Lock())
        send_queues.append(asyncio.Queue(maxsize=2))
        send_pending.append(0)
        sent_by_lane.append(0)
        lane_busy_since.append(0.0)
        writers.append(asyncio.create_task(lane_writer(new_index)))
        lane_readers.append(
            asyncio.create_task(
                run_host_lane_reader(new_index, ws, send_locks[new_index], report_lane_failure)
            )
        )
        print(
            f"[host] lane {index}/{len(conn_urls) - 1} 后台补连成功（当前 {len(conns)}/{lanes} 路在线）",
            flush=True,
        )

    lane_heal_task: asyncio.Task | None = None
    if missing_lanes:
        lane_heal_task = asyncio.create_task(
            connect_missing_host_lanes(missing_lanes, _connect_host_lane, adopt_reconnected_lane)
        )

    async def stats_loop() -> None:
        last_frames = 0
        last_bytes = 0
        last_by_lane = [0] * len(conns)
        while True:
            await asyncio.sleep(10)
            if len(last_by_lane) < len(conns):
                last_by_lane.extend([0] * (len(conns) - len(last_by_lane)))
            df = sent["frames"] - last_frames
            db = sent["bytes"] - last_bytes
            last_frames, last_bytes = sent["frames"], sent["bytes"]
            lane_delta = [sent_by_lane[i] - last_by_lane[i] for i in range(len(conns))]
            last_by_lane = list(sent_by_lane)
            print(
                f"[host] 发送 {df / 10:.1f} fps {db * 8 / 10000:.0f} kbps "
                f"lanes={len(conns)} per_lane={lane_delta}",
                flush=True,
            )

    stats_task = asyncio.create_task(stats_loop())

    async def send_watchdog() -> None:
        """发送通道卡死自愈：采集还在出帧但 8 秒内所有 lane 一帧都没发出去，
        说明代理/边缘背压把 WS 写堵死了——主动断开让外层换新连接重连。

        跳过 P2P 协商中/已直连：直连帧走 DataChannel、不累加 WS 的 sent 计数；
        旧逻辑只判 p2p.active，协商阶段 pc 已建但 video 还没 open，会被误判成
        「发送通道卡死」而每轮打洞都硬断开重连一次（手机端表现为反复掉线/等待）。"""
        last_count = sent["frames"]
        stall_since = 0.0
        while True:
            await asyncio.sleep(2.0)
            now = time.monotonic()
            count = sent["frames"]
            if count != last_count:
                last_count = count
                stall_since = 0.0
                continue
            cur = pipeline
            producing = (
                isinstance(cur, (CapturePipeline, Fmp4Pipeline))
                and cur.running
                and time.time() - cur.last_frame_at < 2.0
            )
            p2p_busy = p2p.pc is not None
            if viewer_watching and not p2p_busy and producing:
                if stall_since == 0.0:
                    stall_since = now
                elif now - stall_since >= 8.0:
                    print("[host] 画面已产出但发送通道 8 秒无进展，主动断开重连自愈", flush=True)
                    for ws in conns:
                        try:
                            ws.transport.abort()
                        except Exception:  # noqa: BLE001
                            pass
                    return
            else:
                stall_since = 0.0

    send_watchdog_task = asyncio.create_task(send_watchdog())

    viewer_watching = False
    viewer_stop_task: asyncio.Task | None = None
    # 所有“停旧管线/建新管线”的路径共用一把异步锁：彻底消除
    # start 事件与延迟停流线程之间的竞态（start 刚被忽略、后台又把管线停掉导致永久 0 帧）。
    pipeline_lock = asyncio.Lock()
    restart_state = {"last": 0.0, "count": 0}

    async def stop_pipeline_after_grace(pipe: CapturePipeline | Fmp4Pipeline) -> None:
        """控制端断开后延迟 15 秒再停采集管线：覆盖 API 蓝绿切流/控制端自动重连所需时间，
        避免短暂断线就拆管线；宽限后停线程与 start 事件共用 pipeline_lock，避免竞态。"""
        nonlocal pipeline, last_ready_payload
        try:
            await asyncio.sleep(15.0)
        except asyncio.CancelledError:
            return
        async with pipeline_lock:
            if viewer_watching or pipeline is not pipe:
                return
            # 同步先置停：保证随后到达的 start 事件一定把这条管线视作“已停”，会重建而不是被忽略
            pipe.running = False
            try:
                exited = await asyncio.to_thread(pipe.stop)
            except Exception as exc:  # noqa: BLE001
                print(f"[host] 停止采集管线异常：{exc}", flush=True)
                exited = False
            if not exited:
                old_thread = getattr(pipe, "thread", None)
                action = stalled_pipeline_stop_action(
                    getattr(pipe, "phase", ""),
                    bool(old_thread is not None and old_thread.is_alive()),
                    viewer_watching,
                    pipeline is pipe,
                )
                if action == "detach_import":
                    print("[host] 采集线程仍在导入媒体模块，停止后自行退出，不重启进程", flush=True)
                    if pipeline is pipe:
                        pipeline = None
                        last_ready_payload = None
                    return
                if action == "keep":
                    print("[host] 控制端已重新连入，保留进程等待旧采集线程退出", flush=True)
                    return
                print(
                    "[host] 控制端断开后采集线程超过 12 秒未退出（疑似 DXGI 卡死），"
                    "退出进程等待守护重启重建干净的 DXGI 60 帧",
                    flush=True,
                )
                try:
                    flush_async_stdio(0.3)
                except Exception:  # noqa: BLE001
                    pass
                os._exit(75)
            if viewer_watching or pipeline is not pipe:
                return
            pipeline = None
            last_ready_payload = None
            # 空闲时再清理循环引用垃圾，避免为压低运行时卡顿而放宽 GC 阈值后长期涨内存。
            try:
                await asyncio.to_thread(gc.collect)
            except Exception:  # noqa: BLE001
                pass
        trim_working_set()
        print("[host] 控制端断开，暂停推流", flush=True)

    async def restart_stalled_pipeline(
        old: CapturePipeline | Fmp4Pipeline | None, reason: str = "推流管线超过 8 秒没有产出新帧"
    ) -> None:
        """采集/编码线程静默退出或管线缺失时重建；严禁任何 GDI/mss 30 帧兜底。

        李总定规：远控任何时刻都必须 60 帧起步。GDI/mss 在 1920x1080 下物理上限只有
        约 30 帧，因此彻底删除自动兜底：DXGI 卡死/异常时不再切 GDI 保连接，而是直接
        退出被控端进程（exit 75），由守护进程 3 秒内拉起全新的 DXGI 60 帧进程。
        连续多次重建仍无画面同样退出进程，避免同进程里反复复用坏掉的 DXGI 相机。
        """
        nonlocal pipeline, last_ready_payload
        async with pipeline_lock:
            if old is not None and pipeline is not old:
                return
            if old is None and pipeline is not None and getattr(pipeline, "running", False):
                return
            if not viewer_watching:
                return
            spec = last_start_spec
            if not isinstance(spec, dict):
                return
            restart_state["count"] = int(restart_state.get("count", 0)) + 1
            if restart_state["count"] >= 3:
                print(
                    f"[host] 连续 {restart_state['count']} 次重建仍没有 DXGI 60 帧画面，"
                    "退出进程等待守护重启（绝不切 GDI/mss 30 帧）",
                    flush=True,
                )
                try:
                    flush_async_stdio(0.3)
                except Exception:  # noqa: BLE001
                    pass
                os._exit(75)
            print(f"[host] {reason}，自动重建采集管线（仅 DXGI 60 帧）", flush=True)
            cur = pipeline
            cur_phase = getattr(cur, "phase", "") if cur is not None else ""
            cur_thread = getattr(cur, "thread", None) if cur is not None else None
            if cur is not None:
                cur.running = False
                phase = cur_phase
                thread = cur_thread
                if phase == "import" and thread is not None and thread.is_alive():
                    # 旧线程还堵在媒体模块导入锁上，不是在原生抓屏调用里卡死：
                    # 不能等 12 秒（预热会从头再来，变成重启循环）。它拿到锁后看到
                    # running=False 会立刻退出，这里直接交给新管线。
                    pipeline = None
                else:
                    exited = False
                    try:
                        exited = await asyncio.to_thread(cur.stop, 2.0)
                    except TypeError:
                        try:
                            exited = await asyncio.to_thread(cur.stop)
                        except Exception as exc:  # noqa: BLE001
                            print(f"[host] 停止旧管线失败：{exc}", flush=True)
                    except Exception as exc:  # noqa: BLE001
                        print(f"[host] 停止旧管线失败：{exc}", flush=True)
                    if not exited:
                        print(
                            "[host] 旧采集线程未能退出（疑似 DXGI 卡死），"
                            "退出进程等待守护重启重建 DXGI 60 帧（绝不切 GDI/mss）",
                            flush=True,
                        )
                        try:
                            flush_async_stdio(0.3)
                        except Exception:  # noqa: BLE001
                            pass
                        os._exit(75)
                    if pipeline is not cur:
                        # 停旧管线期间 start 事件已建好新管线，不能把新管线覆盖掉
                        return
                    pipeline = None
            last_ready_payload = None
            if not viewer_watching:
                return
            try:
                req_fps = requested_fps(spec.get("fps"), fps)
                req_bitrate = float(spec.get("bitrate") or bitrate_mbps)
                req_width = spec.get("width")
                req_width = int(req_width) if req_width is not None else None
                req_monitor = max(0, int(spec.get("monitor") or 0))
                width_effective = effective_encode_width(req_width)
                direct_active = bool(spec.get("direct")) and p2p.connected
                direct_high = pipeline_direct_cap_active(direct_active, req_bitrate)
                newp = (
                    Fmp4Pipeline(
                        req_fps,
                        req_bitrate,
                        width_effective,
                        req_monitor,
                        client_cursor=bool(spec.get("client_cursor")),
                        p2p_direct=direct_high,
                        p2p_only=bool(spec.get("p2p_only")),
                    )
                    if bool(spec.get("want_fmp4"))
                    else CapturePipeline(
                        req_fps,
                        req_bitrate,
                        width_effective,
                        req_monitor,
                        client_cursor=bool(spec.get("client_cursor")),
                        p2p_direct=direct_high,
                        p2p_only=bool(spec.get("p2p_only")),
                        keyframe_request=bool(spec.get("keyframeReq")),
                        view_height=spec.get("view_height"),
                    )
                )
                pipeline = newp
                await asyncio.to_thread(newp.start, asyncio.get_running_loop(), asyncio.Event())
                print("[host] 推流管线已重建（DXGI 60 帧）", flush=True)
            except Exception as exc:  # noqa: BLE001
                pipeline = None
                print(f"[host] 重建采集管线失败：{exc}", flush=True)

    async def pump_frames():
        nonlocal pipeline, frame_id, last_ready_payload, lane_cursor
        last_idle_ping = time.monotonic()
        last_stall_check = time.monotonic()
        viewer_missing_since = 0.0
        while True:
            try:
                ready = None
                frames = []
                pipe = pipeline
                if isinstance(pipe, CapturePipeline):
                    # 先清唤醒再取帧，避免「取完刚好来新帧」到等待之间丢唤醒
                    pipe.clear_wakeup()
                if pipe is not None:
                    try:
                        ready = pipe.ready_info.get_nowait()
                    except queue.Empty:
                        ready = None
                    while True:
                        try:
                            frames.append(pipe.frames.get_nowait())
                        except queue.Empty:
                            break
                if ready is not None:
                    last_ready_payload = ready
                    queue_control(json.dumps(ready))
                    print(f"[host] 已下发解码参数 {ready['codec']}", flush=True)
                for item in frames:
                    # P2P 直连优先（2026-12-07）：打洞通了帧走 DataChannel（UDP），
                    # 只有通道拥塞/未就绪才回落到 WS 老路。
                    if p2p.active and p2p.send_unit(item):
                        continue
                    if getattr(pipe, "p2p_only", False):
                        # 点对点专用会话（原生手机/新版控制端）：平台服务器只做信令，
                        # 未连上或直连断开都直接丢帧，绝不把视频灌进 WS 中继占平台带宽。
                        continue
                    if getattr(pipe, "p2p_direct", False):
                        # 高码率直连管线绝不在直连断开/拥塞时倒灌中继：等观看端回落并重建
                        # 8Mbps 安全档，避免 30Mbps 瞬间打满服务器 8.9Mbps 上行。
                        continue
                    if isinstance(pipe, Fmp4Pipeline):
                        # fMP4 是连续字节流，P2P 在线时宁可丢片也不能回 WS ——
                        # 一半 DC 一半 WS 会交错，MSE 解析直接坏掉。
                        if p2p.active:
                            continue
                        # fMP4 有初始化段顺序要求，多连接只用于 AVCC；fMP4 固定走主连接直通
                        q = send_queues[0]
                        if q.full():
                            try:
                                q.get_nowait()
                                q.task_done()
                            except Exception:  # noqa: BLE001
                                pass
                        try:
                            q.put_nowait(item)
                        except Exception:  # noqa: BLE001
                            pass
                        continue
                    # AVCC：整帧轮转，首字节 bit7 标分片 + frameId；服务端按 frameId 重排后
                    # 用原协议转发，控制端完全无感
                    frame_id = frame_id + 1 if frame_id < 0xFFFFFFFF else 1
                    packet = (
                        bytes([item[0] | 0x80])
                        + bytes(item[1:9])
                        + frame_id.to_bytes(4, "little")
                        + bytes(item[9:])
                    )
                    if fast_single_lane:
                        lane = choose_fast_frame_lane(
                            send_pending, lane_busy_since, time.monotonic(), FAST_LANE_STALL_SEC
                        )
                        if lane != 0:
                            drop_lane_queue(0)
                    else:
                        lane = pick_avcc_lane(send_pending, lane_cursor)
                    lane_cursor = (lane + 1) % len(send_queues)
                    q = send_queues[lane]
                    if q.full():
                        try:
                            q.get_nowait()
                            q.task_done()
                            send_pending[lane] = max(0, send_pending[lane] - 1)
                        except Exception:  # noqa: BLE001
                            pass
                    try:
                        q.put_nowait(packet)
                        send_pending[lane] += 1
                    except Exception:  # noqa: BLE001
                        pass
                if frames:
                    # 确实有帧产出，清零“连续重建无画面”计数
                    restart_state["count"] = 0
                # 无论有没有控制端在观看都必须每 15 秒发一条文本心跳：实测反代/边缘节点按
                # 「客户端→服务端」方向判空闲，推流时被控端只收帧和回协议 pong，约 80–100 秒必断。
                # 空闲与推流共用同一节拍，保证文字帧在两个方向都不间断。
                if time.monotonic() - last_idle_ping >= 15.0:
                    queue_control(json.dumps({"type": "host_ping", "ts": int(time.time() * 1000)}))
                    # 兼容生产环境：边缘节点对「服务端→被控端」方向无数据帧同样会断开
                    # （纯协议 pong / 4 位 PING 探测可能被服务端直接忽略不回执）。每 15 秒
                    # 重报一次当前真实协助码，服务端必回 pair_code_ack 且顺手续期 5 分钟，
                    # 两个方向都有真实文本帧，空闲待命时也不会被中间层掐线。
                    # 2026-12-29 生产实修：真实协助码也走 control_queue 每 15 秒续登记；
                    # 只靠单次重报/独立锁任务时，推流高负载下会被视频帧锁饿死，5 分钟后过期成 4003。
                    queue_control(json.dumps({"type": "pair_code", "code": pair_code_holder["code"]}))
                    queue_control(json.dumps({"type": "pair_code", "code": keepalive_pair_code}))
                    last_idle_ping = time.monotonic()
                now_mono = time.monotonic()
                if now_mono - last_stall_check >= 1.0:
                    last_stall_check = now_mono
                    cur = pipeline
                    if viewer_watching:
                        if (
                            isinstance(cur, (CapturePipeline, Fmp4Pipeline))
                            and cur.running
                        ):
                            viewer_missing_since = 0.0
                            # 首帧前给足 35 秒冷启动（满负载下媒体大库导入实测 15~31 秒），
                            # 已出过解码参数后 12 秒无新帧才判定卡死。导入阶段线程在等模块锁，
                            # 此时判卡死只会反复重建、把正常预热拖成重启循环。
                            thread = getattr(cur, "thread", None)
                            import_wait = time.time() - cur.last_frame_at
                            importing = (
                                getattr(cur, "phase", "") == "import"
                                and thread is not None
                                and thread.is_alive()
                                and import_wait < _MEDIA_IMPORT_TIMEOUT_SEC
                            )
                            cold = not (
                                getattr(cur, "sent_ready", False)
                                or getattr(cur, "ready_sent", False)
                            )
                            cur_phase = getattr(cur, "phase", "") or ""
                            # 严禁 GDI/mss 30 帧兜底（李总定规：任何时刻都 60 帧起步）。
                            # DXGI 推流中 30 秒无新帧才判定卡死，给构建/负载突发留足恢复余量；
                            # 超过阈值不再切 GDI，直接退出进程由守护重启全新 DXGI 60 帧。
                            # 2026-12-29 实修：首帧前（cold）DXGI 初始化/首次抓屏在满负载下
                            # 可能超过 8 秒；8 秒是已出帧后的运行期卡死阈值，不能拿来误杀
                            # 刚启动的管线（18:50 生产实测 start 后 8 秒被 watchdog 退出重启）。
                            if cold and cur_phase == "import":
                                stall_limit = _MEDIA_IMPORT_TIMEOUT_SEC
                            elif cold:
                                stall_limit = 35.0
                            else:
                                stall_limit = 30.0
                            if (
                                cur_phase == "import"
                                and thread is not None
                                and thread.is_alive()
                                and import_wait > _MEDIA_IMPORT_HARD_TIMEOUT_SEC
                            ):
                                print(
                                    "[host] 媒体模块首次导入超过 "
                                    f"{int(_MEDIA_IMPORT_HARD_TIMEOUT_SEC)} 秒仍无进展，退出进程等待守护重启",
                                    flush=True,
                                )
                                try:
                                    flush_async_stdio(0.3)
                                except Exception:  # noqa: BLE001
                                    pass
                                os._exit(75)
                            if (
                                not importing
                                and time.time() - cur.last_frame_at > stall_limit
                                and now_mono - restart_state["last"] > 4.0
                            ):
                                print(
                                    f"[host] 推流管线超过 {int(stall_limit)} 秒没有产出新帧，"
                                    "退出进程等待守护重启重建 DXGI 60 帧（绝不切 GDI/mss 30 帧）",
                                    flush=True,
                                )
                                try:
                                    flush_async_stdio(0.3)
                                except Exception:  # noqa: BLE001
                                    pass
                                os._exit(75)
                        elif last_start_spec is not None:
                            # 有控制端观看但管线是 None / 已停：同样要自愈（原逻辑只查 running=True，
                            # 抓屏初始化失败或竞态停掉后会永远停在“在线 0 帧”）。
                            thread = getattr(cur, "thread", None) if cur is not None else None
                            importing = (
                                cur is not None
                                and getattr(cur, "phase", "") == "import"
                                and thread is not None
                                and thread.is_alive()
                            )
                            if importing:
                                viewer_missing_since = 0.0
                            elif viewer_missing_since == 0.0:
                                viewer_missing_since = now_mono
                            elif (
                                now_mono - viewer_missing_since > 4.0
                                and now_mono - restart_state["last"] > 4.0
                            ):
                                viewer_missing_since = 0.0
                                restart_state["last"] = now_mono
                                asyncio.create_task(
                                    restart_stalled_pipeline(
                                        None, "有控制端观看但推流管线缺失/已停止超过 4 秒"
                                    )
                                )
                        else:
                            viewer_missing_since = 0.0
                    else:
                        viewer_missing_since = 0.0
                # 有帧时立即继续取；队列空时等待采集线程唤醒（最长 50ms 兜底），
                # 不再用固定 20ms 轮询把 60fps 拆成成簇突发。
                if not frames:
                    if isinstance(pipe, CapturePipeline):
                        await pipe.wait_frame(0.05)
                    else:
                        await asyncio.sleep(0.02)
            except asyncio.CancelledError:
                raise
            except Exception as exc:  # noqa: BLE001 - 帧泵绝不能因单次异常静默死亡
                print(f"[host] 帧泵异常（已恢复）：{type(exc).__name__}: {exc}", flush=True)
                await asyncio.sleep(0.05)

    pump = asyncio.create_task(pump_frames())

    def _pump_done(task: asyncio.Task) -> None:
        if task.cancelled():
            return
        exc = task.exception()
        if exc is not None:
            print(f"[host] 帧泵意外退出：{type(exc).__name__}: {exc}", flush=True)

    pump.add_done_callback(_pump_done)

    clipboard_state = {"watch": False, "last": ""}
    uploads: dict[str, dict] = {}
    download_cancels: dict[str, asyncio.Event] = {}
    download_pauses: dict[str, asyncio.Event] = {}
    upload_idle_seconds = 120

    def drop_upload(file_id: str) -> None:
        item = uploads.pop(file_id, None)
        if not item:
            return
        resume_key = str(item.get("resume_key") or "")
        if resume_key:
            RESUMABLE_UPLOADS.pop(resume_key, None)
        try:
            item["fh"].close()
        except Exception:  # noqa: BLE001
            pass
        part = item.get("part")
        if part:
            try:
                os.remove(part)
            except OSError:
                pass

    def sweep_stale_uploads() -> None:
        now = time.time()
        for stale_id, item in list(uploads.items()):
            if item.get("paused"):
                continue
            if now - float(item.get("updated", now)) > upload_idle_seconds:
                drop_upload(stale_id)
                print(f"[host] 上传超时未完成，已清理临时文件 {os.path.basename(str(item.get('path') or ''))}", flush=True)

    async def clipboard_loop() -> None:
        """被控端剪贴板变化推给控制端；只在 clipboard_watch 打开时工作。"""
        while True:
            await asyncio.sleep(1.0)
            if not clipboard_state["watch"]:
                continue
            text = read_clipboard_text()
            if not clipboard_text_allowed(text) or text == clipboard_state["last"]:
                continue
            clipboard_state["last"] = text
            try:
                await main_ws.send(json.dumps({"type": "clipboard", "text": text}))
            except Exception:  # noqa: BLE001 - 连接坏了交给外层重连
                return

    async def send_file(path: str, file_id: str) -> None:
        """把被控端文件分块回传给控制端；限制 200MB，块间让路给视频。"""
        cancel = asyncio.Event()
        pause = asyncio.Event()
        download_cancels[file_id] = cancel
        download_pauses[file_id] = pause
        try:
            full = os.path.abspath(os.path.expanduser(path))
            if not os.path.isfile(full):
                await main_ws.send(json.dumps({"type": "file_error", "id": file_id, "message": "文件不存在"}))
                return
            size = os.path.getsize(full)
            if size > FILE_MAX_BYTES:
                await main_ws.send(json.dumps({"type": "file_error", "id": file_id, "message": "文件超过 200MB 上限"}))
                return
            await main_ws.send(
                json.dumps({"type": "file_begin", "id": file_id, "name": os.path.basename(full), "size": size})
            )
            hasher = hashlib.sha256()
            with open(full, "rb") as fh:
                while True:
                    while pause.is_set() and not cancel.is_set():
                        await asyncio.sleep(0.1)
                    if cancel.is_set():
                        return
                    chunk = fh.read(256 * 1024)
                    if not chunk:
                        break
                    hasher.update(chunk)
                    await main_ws.send(
                        json.dumps({"type": "file_chunk", "id": file_id, "data": base64.b64encode(chunk).decode()})
                    )
                    if cancel.is_set():
                        return
                    await asyncio.sleep(0.005)
            while pause.is_set() and not cancel.is_set():
                await asyncio.sleep(0.1)
            if cancel.is_set():
                return
            await main_ws.send(json.dumps({"type": "file_end", "id": file_id, "sha256": hasher.hexdigest()}))
        except Exception as exc:  # noqa: BLE001 - 单文件失败不该断流
            try:
                await main_ws.send(json.dumps({"type": "file_error", "id": file_id, "message": str(exc)}))
            except Exception:  # noqa: BLE001
                pass
        finally:
            download_cancels.pop(file_id, None)
            download_pauses.pop(file_id, None)

    audio_queue: queue.Queue = queue.Queue(maxsize=48)
    audio_wake = asyncio.Event()
    audio_loop_ref = asyncio.get_running_loop()
    audio_state = {"on": False, "streamer": None}

    def enqueue_audio(pcm: bytes) -> None:
        if audio_queue.full():
            return
        try:
            audio_queue.put_nowait(pcm)
        except queue.Full:
            return
        try:
            audio_loop_ref.call_soon_threadsafe(audio_wake.set)
        except RuntimeError:
            pass

    async def audio_loop() -> None:
        """把采集线程塞进来的 20ms PCM 包转成 JSON 推给控制端；事件唤醒零 15ms 轮询。"""
        seq = 0
        while True:
            try:
                pcm = audio_queue.get_nowait()
            except queue.Empty:
                audio_wake.clear()
                if audio_queue.empty():
                    try:
                        await asyncio.wait_for(audio_wake.wait(), timeout=0.5)
                    except asyncio.TimeoutError:
                        pass
                continue
            seq += 1
            try:
                async with send_locks[0]:
                    await main_ws.send(
                        json.dumps(
                            {
                                "type": "audio",
                                "seq": seq,
                                "ts": int(time.time() * 1000),
                                "data": base64.b64encode(pcm).decode(),
                            },
                            separators=(",", ":"),
                        )
                    )
            except Exception:  # noqa: BLE001 - 连接坏了交给外层重连
                return

    audio_task = asyncio.create_task(audio_loop())

    clipboard_task = asyncio.create_task(clipboard_loop())

    # 2026-12-29 生产实修：媒体库预热改到主连接已上线、心跳已开始之后的后台线程。
    # 原先在 main() 里同步预热，在满负载生产机上实测 av/dxcam/numpy/cv2 导入耗时
    # 82 秒，期间被控端根本没连上 WS 也没有心跳，守护 120 秒宽限一到就会误杀重启，
    # 控制端页面只能看到连接异常。现在先秒级上线并写心跳，预热慢只影响首帧等待。
    global _MEDIA_PREHEAT_STARTED
    # 2026-12-29：取消主连接建立后的“后台预热线程”。生产实测预热在线程里导入 av/dxcam/cv2
    # 时会长时间占住 GIL，主事件循环心跳任务停摆超过 15 秒，被进程内看门狗/守护误判卡死
    # 反复强杀（连空闲无人都被杀）。改为首次收到 start 时由采集线程按需加载，预热不再抢跑。
    _MEDIA_PREHEAT_STARTED = True

    try:
        async for message in main_ws:
            if isinstance(message, (bytes, bytearray)):
                continue
            try:
                event = json.loads(message)
            except Exception:  # noqa: BLE001
                continue
            kind = event.get("type")
            if kind == "pair_code_ack" and event.get("code") == keepalive_pair_code:
                if not keepalive_ack_logged:
                    keepalive_ack_logged = True
                    print("[host] 空闲保活通道已确认（服务端回执正常）", flush=True)
            # 保活探测的回执每 15 秒一条，不刷日志（真协助码注册仍由下方正常回执）。
            if not (
                kind == "pair_code_ack"
                and (
                    event.get("code") in ("PING", keepalive_pair_code)
                    or event.get("code") == pair_code_holder["code"]
                )
            ):
                print(f"[host] ← {kind}", flush=True)
            if kind == "host_ready":
                print(f"[host] 设备已上线 deviceId={event.get('deviceId')}", flush=True)
                send_initial_caps()
            elif kind == "viewer_joined":
                viewer_watching = True
                pair_state["last_viewer_at"] = time.monotonic()
                apply_anti_sleep(True)
                if viewer_stop_task is not None and not viewer_stop_task.done():
                    viewer_stop_task.cancel()
                viewer_stop_task = None
                # 服务端兑换协助码后会删除登记；立刻重新登记当前码，保证控制端哪怕
                # 下一秒就断线重连，原码仍然有效，不会 4003。
                queue_control(json.dumps({"type": "pair_code", "code": pair_code_holder["code"]}))
            elif kind == "keyframe_req":
                # 中继/普通 WS 路径的解码恢复请求（P2P 直连走 input 通道，不在主循环里）。
                request_pipeline_keyframe()
            elif kind == "ping":
                # 控制端每 2 秒一次；回执放独立控制队列，绝不阻塞主读循环（输入事件也在这条循环里）
                queue_control(json.dumps({"type": "pong", "t": event.get("t")}))
            elif kind == "monitors_get":
                await main_ws.send(json.dumps({"type": "monitors", "list": list_monitors()}))
            elif kind == "clipboard_watch":
                clipboard_state["watch"] = bool(event.get("on"))
                if not clipboard_state["watch"]:
                    clipboard_state["last"] = ""
                print(f"[host] 剪贴板同步 {'开启' if clipboard_state['watch'] else '关闭'}", flush=True)
            elif kind == "clipboard_set":
                text = str(event.get("text") or "")
                if len(text) > CLIP_TEXT_LIMIT:
                    await main_ws.send(
                        json.dumps({"type": "clipboard_ack", "ok": False, "error": "too_large"})
                    )
                    continue
                if not text:
                    await main_ws.send(
                        json.dumps({"type": "clipboard_ack", "ok": False, "error": "empty"})
                    )
                    continue
                ok = write_clipboard_text(text)
                if ok and clipboard_state["watch"]:
                    # 记住自己刚写入的内容：下一轮轮询读回同一文本时不再回推，避免控制端/被控端回声循环。
                    clipboard_state["last"] = text
                await main_ws.send(
                    json.dumps(
                        {
                            "type": "clipboard_ack",
                            "ok": ok,
                            "error": "" if ok else "write_failed",
                        }
                    )
                )
            elif kind == "file_begin":
                sweep_stale_uploads()
                now_resume = time.time()
                for stale_key, stale_item in list(RESUMABLE_UPLOADS.items()):
                    if now_resume - float(stale_item.get("updated", now_resume)) > RESUMABLE_TTL_SECONDS:
                        RESUMABLE_UPLOADS.pop(stale_key, None)
                        try:
                            os.remove(stale_item.get("part", ""))
                        except OSError:
                            pass
                file_id = str(event.get("id") or "")
                name = os.path.basename(str(event.get("name") or "upload.bin")) or "upload.bin"
                size = int(event.get("size") or 0)
                resume_key = str(event.get("resume_key") or "").strip()[:128]
                if size > FILE_MAX_BYTES:
                    await main_ws.send(
                        json.dumps({"type": "file_error", "id": file_id, "message": "文件超过 200MB 上限"})
                    )
                    continue
                try:
                    existing = RESUMABLE_UPLOADS.pop(resume_key, None) if resume_key else None
                    if (
                        existing
                        and int(existing.get("expected", -1)) == size
                        and os.path.isfile(str(existing.get("part") or ""))
                        and int(existing.get("bytes", 0)) <= size
                    ):
                        part = str(existing["part"])
                        target = str(existing["path"])
                        offset = int(existing.get("bytes", 0))
                        uploads[file_id] = {
                            "fh": open(part, "ab"),
                            "path": target,
                            "part": part,
                            "bytes": offset,
                            "expected": size,
                            "hasher": existing.get("hasher") or hashlib.sha256(),
                            "updated": time.time(),
                            "paused": False,
                            "last_ack": offset,
                            "resume_key": resume_key,
                        }
                        await main_ws.send(
                            json.dumps({"type": "file_begin_ack", "id": file_id, "offset": offset})
                        )
                        print(f"[host] 断点续传 {os.path.basename(target)} 从 {offset} 字节继续", flush=True)
                        continue
                    if existing:
                        try:
                            os.remove(str(existing.get("part") or ""))
                        except OSError:
                            pass
                    target = unique_remote_upload_path(REMOTE_FILE_DIR, name)
                    part = target + ".part"
                    uploads[file_id] = {
                        "fh": open(part, "wb"),
                        "path": target,
                        "part": part,
                        "bytes": 0,
                        "expected": size,
                        "hasher": hashlib.sha256(),
                        "updated": time.time(),
                        "paused": False,
                        "last_ack": 0,
                        "resume_key": resume_key,
                    }
                    await main_ws.send(json.dumps({"type": "file_begin_ack", "id": file_id, "offset": 0}))
                    print(f"[host] 接收文件 {os.path.basename(target)}", flush=True)
                except Exception as exc:  # noqa: BLE001
                    await main_ws.send(json.dumps({"type": "file_error", "id": file_id, "message": str(exc)}))
            elif kind == "file_chunk":
                sweep_stale_uploads()
                file_id = str(event.get("id") or "")
                item = uploads.get(file_id)
                if item:
                    item["updated"] = time.time()
                    item["paused"] = False
                    try:
                        data = base64.b64decode(str(event.get("data") or ""), validate=True)
                    except Exception:  # noqa: BLE001
                        item["fh"].close()
                        try:
                            os.remove(item["part"])
                        except OSError:
                            pass
                        uploads.pop(file_id, None)
                        await main_ws.send(
                            json.dumps({"type": "file_error", "id": file_id, "message": "分块数据不合法"})
                        )
                        continue
                    if item["bytes"] + len(data) > FILE_MAX_BYTES:
                        item["fh"].close()
                        try:
                            os.remove(item["part"])
                        except OSError:
                            pass
                        uploads.pop(file_id, None)
                        await main_ws.send(
                            json.dumps({"type": "file_error", "id": file_id, "message": "文件超过 200MB 上限"})
                        )
                        continue
                    item["fh"].write(data)
                    item["hasher"].update(data)
                    item["bytes"] += len(data)
                    if item["bytes"] - int(item.get("last_ack", 0)) >= 256 * 1024:
                        item["last_ack"] = item["bytes"]
                        await main_ws.send(
                            json.dumps({"type": "file_progress", "id": file_id, "bytes": item["bytes"]})
                        )
            elif kind == "file_pause":
                pause_id = str(event.get("id") or "")
                paused_flag = bool(event.get("paused", True))
                item = uploads.get(pause_id)
                if item:
                    item["paused"] = paused_flag
                    item["updated"] = time.time()
                pause_event = download_pauses.get(pause_id)
                if pause_event:
                    if paused_flag:
                        pause_event.set()
                    else:
                        pause_event.clear()
            elif kind == "file_cancel":
                cancel_id = str(event.get("id") or "")
                drop_upload(cancel_id)
                cancel_event = download_cancels.get(cancel_id)
                if cancel_event:
                    cancel_event.set()
            elif kind == "file_end":
                file_id = str(event.get("id") or "")
                item = uploads.pop(file_id, None)
                if item:
                    item["fh"].close()
                    if item.get("expected") and item["bytes"] != item["expected"]:
                        try:
                            os.remove(item["part"])
                        except OSError:
                            pass
                        await main_ws.send(
                            json.dumps(
                                {
                                    "type": "file_error",
                                    "id": file_id,
                                    "message": "文件接收不完整，请重试",
                                }
                            )
                        )
                        continue
                    expected_sha = str(event.get("sha256") or "").strip().lower()
                    if expected_sha and item["hasher"].hexdigest() != expected_sha:
                        try:
                            os.remove(item["part"])
                        except OSError:
                            pass
                        await main_ws.send(
                            json.dumps(
                                {
                                    "type": "file_error",
                                    "id": file_id,
                                    "message": "文件校验失败，请重试",
                                }
                            )
                        )
                        continue
                    try:
                        os.replace(item["part"], item["path"])
                        rk = str(item.get("resume_key") or "")
                        if rk:
                            RESUMABLE_UPLOADS.pop(rk, None)
                    except OSError as exc:
                        try:
                            os.remove(item["part"])
                        except OSError:
                            pass
                        await main_ws.send(
                            json.dumps({"type": "file_error", "id": file_id, "message": str(exc)})
                        )
                        continue
                    await main_ws.send(
                        json.dumps(
                            {
                                "type": "file_ack",
                                "id": file_id,
                                "ok": True,
                                "path": item["path"],
                                "size": item["bytes"],
                            }
                        )
                    )
                    print(f"[host] 文件已落盘 {item['path']}", flush=True)
            elif kind == "file_get":
                file_id = str(event.get("id") or "")
                asyncio.ensure_future(send_file(str(event.get("path") or ""), file_id))
            elif kind == "start":
                viewer_watching = True
                pair_state["last_viewer_at"] = time.monotonic()
                if viewer_stop_task is not None and not viewer_stop_task.done():
                    viewer_stop_task.cancel()
                viewer_stop_task = None
                apply_anti_sleep(True)
                req_fps = requested_fps(event.get("fps"), fps)
                req_bitrate = float(event.get("bitrateMbps") or bitrate_mbps)
                want_fmp4 = str(event.get("transport") or "") == "fmp4"
                req_width = event.get("width")
                req_width = int(req_width) if req_width is not None else None
                req_view_height = event.get("viewHeight")
                try:
                    req_view_height = int(req_view_height) if req_view_height is not None else None
                except (TypeError, ValueError):
                    req_view_height = None
                req_monitor = max(0, int(event.get("monitor") or 0))
                active_input_monitor["index"] = req_monitor
                # 光标模式由被控端能力决定：本机有真实系统鼠标时必须由被控端叠真实光标，
                # 控制端只能在没有系统光标的设备（未来非电脑被控端）上声明虚拟光标。
                # 仅新版控制端（带 cursorMode）才允许压掉本机真实光标；旧缓存页面仍按旧协议自画本地箭头，
                # 避免滚动发布窗口期出现「真实鼠标 + 本地假箭头」双光标。
                viewer_knows_host_cursor = str(event.get("cursorMode") or "") in ("system", "virtual")
                want_client_cursor = bool(event.get("clientCursor")) and not (
                    _host_has_system_cursor() and viewer_knows_host_cursor
                )
                # 新 AVCC 控制端明确声明能按需请求关键帧，才允许关掉每秒周期 IDR；
                # 老页面不声明必须继续周期性发 IDR，否则重配/丢帧后的解码器永远等不到关键帧。
                want_keyframe_req = bool(event.get("keyframeReq")) and not want_fmp4
                force_rebuild = bool(event.get("rebuild"))
                # 观看端明确声明当前在 P2P 直连时才放开高码率档；老旧端/中继端不声明即为安全档。
                want_direct = bool(event.get("direct"))
                # 新版控制端声明只走点对点：平台 WS 仅保留信令/控制，绝不转发视频帧。
                req_p2p_only = bool(event.get("p2pOnly"))
                direct_active = want_direct and p2p.connected
                # 5.5Mbps 安全档不因 P2P 连上/断开而改变编码参数：旧版观看端每次 P2P
                # 建立都带 rebuild=true 重发安全档 start，若把 p2p_direct 算进同参比较，
                # 就会无意义拆掉正在 60 帧推流的管线，画面卡顿甚至触发 DXGI 重建超时。
                direct_high = pipeline_direct_cap_active(direct_active, req_bitrate)
                req_bitrate = clamp_relay_request_bitrate(req_bitrate, direct_active)
                width_effective = effective_encode_width(req_width)
                last_start_spec = {
                    "fps": req_fps,
                    "bitrate": req_bitrate,
                    "width": req_width,
                    "view_height": req_view_height,
                    "monitor": req_monitor,
                    "want_fmp4": want_fmp4,
                    "client_cursor": want_client_cursor,
                    "keyframeReq": want_keyframe_req,
                    "direct": want_direct,
                    "p2p_only": req_p2p_only,
                }
                # 点对点专用会话不承载音频媒体：切到 p2p_only 时立刻停掉已开的声音回传。
                if req_p2p_only and audio_state.get("on"):
                    try:
                        if audio_state.get("streamer") is not None:
                            audio_state["streamer"].stop()
                    except Exception:  # noqa: BLE001
                        pass
                    audio_state["on"] = False
                    await main_ws.send(
                        json.dumps(
                            {
                                "type": "audio_error",
                                "message": "平台只做信令，不转发音频媒体，声音已关闭",
                            }
                        )
                    )
                # 2026-12-29 生产实修：只要现有管线还在正常推流且屏幕尺寸没变，就沿用
                # 现有管线，不因 fps/bitrate/width/transport 请求值有差异而重建——
                # 控制端在 onopen / paired / viewer_joined 会发多次 start，重连也可能
                # 带来不同默认宽度；旧逻辑一 stop 超时就整进程退出，导致守护冷启动
                # 很久、控制端直接断线。参数差异留到无人观看停流后下次 start 再生效。
                # 与延迟停流/看门狗重建共用 pipeline_lock，避免停流线程在 start 被忽略后把管线杀掉。
                async with pipeline_lock:
                    cur_pipe = pipeline
                    if (
                        cur_pipe is not None
                        and getattr(cur_pipe, "running", False)
                        and pipeline_screen_ok(cur_pipe, req_monitor)
                    ):
                        # 触控端声明的光标模式可以原地切换，不需要停流重建。
                        try:
                            cur_pipe.client_cursor = want_client_cursor
                        except Exception:  # noqa: BLE001
                            pass
                        try:
                            cur_pipe.p2p_only = req_p2p_only
                        except Exception:  # noqa: BLE001
                            pass
                        same_params = (
                            cur_pipe.fps == req_fps
                            and abs(cur_pipe.bitrate_mbps - req_bitrate) < 0.01
                            and isinstance(cur_pipe, Fmp4Pipeline) == want_fmp4
                            and getattr(cur_pipe, "monitor", 0) == req_monitor
                            and getattr(cur_pipe, "encode_width", None) == width_effective
                            and int(getattr(cur_pipe, "view_height", 0) or 0)
                            == int(req_view_height or 0)
                            and (
                                want_fmp4
                                or bool(getattr(cur_pipe, "keyframe_request", False))
                                == want_keyframe_req
                            )
                            and (
                                bool(getattr(cur_pipe, "p2p_direct", False)) == direct_high
                                or req_bitrate <= RELAY_SAFE_BITRATE_MBPS
                            )
                        )
                        if same_params:
                            # 安全档直连不锁死回落：P2P 抖动断开时仍可从中继续帧，画面不黑等重建。
                            cur_pipe.p2p_direct = direct_high
                            print("[host] 已在推流，忽略重复 start", flush=True)
                        elif not force_rebuild:
                            print(
                                f"[host] 已在推流，忽略参数变化 start（保持 {cur_pipe.fps}fps/"
                                f"{cur_pipe.bitrate_mbps}Mbps，画面连续优先）",
                                flush=True,
                            )
                        else:
                            bitrate_only = (
                                not want_fmp4
                                and cur_pipe.fps == req_fps
                                and getattr(cur_pipe, "monitor", 0) == req_monitor
                                and getattr(cur_pipe, "encode_width", None) == width_effective
                                and int(getattr(cur_pipe, "view_height", 0) or 0)
                                == int(req_view_height or 0)
                                and bool(getattr(cur_pipe, "keyframe_request", False))
                                == want_keyframe_req
                                and hasattr(cur_pipe, "request_bitrate")
                            )
                            if bitrate_only:
                                prev_bitrate = cur_pipe.bitrate_mbps
                                cur_pipe.request_bitrate(req_bitrate)
                                cur_pipe.p2p_direct = direct_high
                                print(
                                    f"[host] 收到码率切换请求：{prev_bitrate}Mbps → "
                                    f"{req_bitrate}Mbps，原地换编码器不重建采集管线",
                                    flush=True,
                                )
                                continue
                            print(
                                f"[host] 收到画质/帧率切换请求：{cur_pipe.fps}fps/"
                                f"{cur_pipe.bitrate_mbps}Mbps → {req_fps}fps/{req_bitrate}Mbps，重建推流管线",
                                flush=True,
                            )
                        if same_params or not force_rebuild:
                            if last_ready_payload is not None:
                                queue_control(json.dumps(last_ready_payload))
                                print("[host] 补发解码参数给新控制端", flush=True)
                            continue
                    if cur_pipe is not None:
                        # 同步先置停，避免 await 停线程期间仍被当成“正在推流”
                        cur_pipe.running = False
                        old_thread = getattr(cur_pipe, "thread", None)
                        old_importing = (
                            getattr(cur_pipe, "phase", "") == "import"
                            and old_thread is not None
                            and old_thread.is_alive()
                        )
                        # 旧线程只是堵在媒体模块导入锁上时不用等它：新管线会排在锁后面，
                        # 旧线程拿到锁看到 running=False 就退出，避免 12 秒等待和误杀。
                        if not old_importing and not await asyncio.to_thread(cur_pipe.stop):
                            # 有人正在看时不能退出整进程（冷启动期间控制端会失去连接）；
                            # 保留进程和旧管线，等旧线程退出后的下一次 start 再重建。
                            print("[host] 切换推流参数时旧采集线程 12 秒未退出，保留进程等待重试", flush=True)
                            continue
                    restart_state["count"] = 0
                    last_ready_payload = None
                    new_pipe = (
                        Fmp4Pipeline(
                            req_fps,
                            req_bitrate,
                            width_effective,
                            req_monitor,
                            client_cursor=want_client_cursor,
                            p2p_direct=direct_high,
                            p2p_only=req_p2p_only,
                        )
                        if want_fmp4
                        else CapturePipeline(
                            req_fps,
                            req_bitrate,
                            width_effective,
                            req_monitor,
                            client_cursor=want_client_cursor,
                            p2p_direct=direct_high,
                            p2p_only=req_p2p_only,
                            keyframe_request=want_keyframe_req,
                            view_height=req_view_height,
                        )
                    )
                    pipeline = new_pipe
                    await asyncio.to_thread(new_pipe.start, asyncio.get_running_loop(), asyncio.Event())
                    print(
                        f"[host] 开始推流 {req_fps}fps {req_bitrate}Mbps {'fMP4' if want_fmp4 else 'AVCC'} lanes={lanes}",
                        flush=True,
                    )
            elif kind == "stop":
                # 控制端主动 stop 即视为本轮观看结束：必须清掉观看态，否则 viewer_left
                # 晚到/丢失时看门狗会误判「有人观看但管线缺失」，4 秒后把刚停掉的
                # 采集管线重新拉起来，控制端刷新/重连就多等一个冷启动周期。
                viewer_watching = False
                apply_anti_sleep(False)
                async with pipeline_lock:
                    old_pipe = pipeline
                    if old_pipe is not None:
                        old_pipe.running = False
                        old_thread = getattr(old_pipe, "thread", None)
                        old_importing = (
                            getattr(old_pipe, "phase", "") == "import"
                            and old_thread is not None
                            and old_thread.is_alive()
                        )
                        if old_importing:
                            # 还在等媒体库导入锁：它拿到锁后看到 running=False 会自行退出，不杀进程。
                            pipeline = None
                        else:
                            exited = False
                            try:
                                exited = await asyncio.to_thread(old_pipe.stop)
                            except Exception as exc:  # noqa: BLE001
                                print(f"[host] 停止推流时停止采集线程异常：{exc}", flush=True)
                            if not exited:
                                action = stalled_pipeline_stop_action(
                                    getattr(old_pipe, "phase", ""),
                                    bool(old_thread is not None and old_thread.is_alive()),
                                    viewer_watching,
                                    pipeline is old_pipe,
                                )
                                if action == "exit":
                                    print(
                                        "[host] 停止推流时采集线程超过 12 秒未退出（疑似 DXGI 卡死），"
                                        "退出进程等待守护重启重建干净的 DXGI 60 帧",
                                        flush=True,
                                    )
                                    try:
                                        flush_async_stdio(0.3)
                                    except Exception:  # noqa: BLE001
                                        pass
                                    os._exit(75)
                                print("[host] 停止推流时采集线程未退出，分离旧线程并停止推流", flush=True)
                            if pipeline is old_pipe:
                                pipeline = None
                    if pipeline is None:
                        last_ready_payload = None
                trim_working_set()
                print("[host] 停止推流", flush=True)
            elif kind == "audio_start":
                if last_start_spec and last_start_spec.get("p2p_only"):
                    if audio_state.get("streamer") is not None:
                        audio_state["streamer"].stop()
                    audio_state["on"] = False
                    await main_ws.send(
                        json.dumps(
                            {
                                "type": "audio_error",
                                "message": "平台只做信令，不转发音频媒体，已关闭声音回传",
                            }
                        )
                    )
                    print("[host] p2p_only 会话拒绝音频回传（平台不承载媒体）", flush=True)
                elif not load_soundcard():
                    await main_ws.send(
                        json.dumps({"type": "audio_error", "message": "被控端缺少 soundcard，声音不可用"})
                    )
                else:
                    if audio_state["streamer"] is None:
                        audio_state["streamer"] = AudioStreamer(enqueue_audio)
                    # 丢弃开启前的陈旧积压，避免一开声先放一段过期音频
                    while not audio_queue.empty():
                        try:
                            audio_queue.get_nowait()
                        except queue.Empty:
                            break
                    audio_state["streamer"].start()
                    audio_state["on"] = True
                    print("[host] 声音回传已开启", flush=True)
            elif kind == "audio_stop":
                if audio_state["streamer"] is not None:
                    audio_state["streamer"].stop()
                audio_state["on"] = False
                print("[host] 声音回传已关闭", flush=True)
            elif kind == "privacy":
                set_privacy(bool(event.get("on")))
            elif kind == "term_run":
                if not ALLOW_TERMINAL:
                    await main_ws.send(
                        json.dumps(
                            {
                                "type": "term_error",
                                "message": "被控端未开启远程终端：在被控电脑设环境变量 IHUI_REMOTE_ALLOW_TERMINAL=1 后重启被控端即可",
                            }
                        )
                    )
                else:
                    result = await asyncio.to_thread(
                        run_terminal_command, str(event.get("command") or "")
                    )
                    await main_ws.send(json.dumps({"type": "term_output", **result}))
            elif kind == "wol_send":
                # 远程开机：替同局域网关机电脑广播魔术包；仅同 LAN 的授权中继会收到。
                if NO_POWER:
                    await main_ws.send(
                        json.dumps(
                            {
                                "type": "wol_ack",
                                "requestId": str(event.get("requestId") or ""),
                                "ok": False,
                                "mac": str(event.get("mac") or ""),
                                "error": "power_disabled",
                            }
                        )
                    )
                else:
                    ack_payload = await asyncio.to_thread(
                        power_mod.send_magic_packets,
                        str(event.get("mac") or ""),
                        str(event.get("broadcast") or ""),
                        POWER_MODE,
                        power_network,
                    )
                    await main_ws.send(
                        json.dumps(
                            {
                                "type": "wol_ack",
                                "requestId": str(event.get("requestId") or ""),
                                "mac": ack_payload.get("mac") or str(event.get("mac") or ""),
                                "ok": bool(ack_payload.get("ok")),
                                "sentInterfaces": ack_payload.get("sentInterfaces") or [],
                                "error": ack_payload.get("error") or "",
                            }
                        )
                    )
            elif kind == "power_cmd":
                print(f"[host] 收到电源指令 action={event.get('action')}", flush=True)
                power_layer.handle_message(event, emit_power)
            elif kind == "power_cancel":
                power_layer.handle_message(event, emit_power)
            elif kind == "viewer_left":
                viewer_watching = False
                apply_anti_sleep(False)
                if viewer_stop_task is not None and not viewer_stop_task.done():
                    viewer_stop_task.cancel()
                if pipeline is not None:
                    viewer_stop_task = asyncio.create_task(stop_pipeline_after_grace(pipeline))
                else:
                    viewer_stop_task = None
                    last_ready_payload = None
            elif kind == "p2p_offer":
                if not remote_p2p_enabled():
                    print("[host] 收到 P2P offer：已通过 IHUI_REMOTE_P2P=0 关闭，继续走中继通道", flush=True)
                    continue
                # 打洞协商在后台跑（等 ICE 收集最多 4 秒），不阻塞主循环收 start/input。
                # 2026-12-29 实修：aiortc 首次导入和采集线程的 av 导入都 import av，
                # 两条线程并发导入会互等模块锁把整个事件循环卡死；这里放工作线程，
                # 由 load_aiortc 内部的重库导入锁与采集线程严格串行。
                offer_event = dict(event)
                reply_ws = main_ws

                async def _start_p2p(ev=offer_event, ws=reply_ws):
                    mods = await asyncio.to_thread(load_aiortc)
                    if not mods:
                        return

                    async def _reply(payload):
                        await ws.send(json.dumps(payload))

                    await p2p.handle_offer(ev, _reply)

                asyncio.ensure_future(_start_p2p())
            elif kind == "input":
                payload = event.get("event") or {}
                now = time.time()
                last_input_at = now
                try:
                    handle_input_event(payload)
                except Exception as exc:  # noqa: BLE001 - 单个事件失败不该断流
                    print(f"[host] 输入注入失败：{exc}", flush=True)
    finally:
        auth_close = getattr(main_ws, "close_code", None)
        pump.cancel()
        pair_task.cancel()
        control_task.cancel()
        send_watchdog_task.cancel()
        stats_task.cancel()
        clipboard_task.cancel()
        audio_task.cancel()
        if audio_state["streamer"] is not None:
            audio_state["streamer"].stop()
        for item in uploads.values():
            try:
                item["fh"].close()
            except Exception:  # noqa: BLE001
                pass
            item["fh"] = None
            resume_key = str(item.get("resume_key") or "")
            if resume_key and os.path.isfile(str(item.get("part") or "")):
                item["updated"] = time.time()
                RESUMABLE_UPLOADS[resume_key] = item
                continue
            part = item.get("part")
            if part:
                try:
                    os.remove(part)
                except OSError:
                    pass
        uploads.clear()
        if p2p_send_task is not None:
            p2p_send_task.cancel()
            try:
                await p2p_send_task
            except (asyncio.CancelledError, Exception):
                pass
        await p2p.close()
        power_layer.close()
        apply_anti_sleep(False)
        if lane_heal_task is not None:
            lane_heal_task.cancel()
        try:
            lane_watch_task.cancel()
        except Exception:  # noqa: BLE001
            pass
        for task in spare_lane_tasks:
            try:
                task.cancel()
            except Exception:  # noqa: BLE001
                pass
        for w in writers:
            w.cancel()
        for reader in lane_readers:
            reader.cancel()
        for ws in conns:
            try:
                await asyncio.wait_for(ws.close(), timeout=0.5)
            except Exception:  # noqa: BLE001
                pass
            # 关闭握手成功或超时都再硬掐一次底层 TCP：wait_for 取消 close()
            # 不会释放 transport，幽灵连接会吃满服务端每用户 12 条连接配额。
            _hard_abort_ws(ws)
        if pipeline:
            if auth_close in (4001, 4003, 4004) or not getattr(pipeline, "running", False):
                # 凭据失效/管线已自行停止：立即释放，不保温。
                try:
                    await asyncio.to_thread(pipeline.stop)
                except Exception:  # noqa: BLE001
                    pass
            else:
                # 蓝绿切换/网络断开：采集与编码仍在跑，先保温 15 秒等下一轮 run() 接管；
                # 若期间已有更新一轮的保温管线，旧管线当场停掉，避免多管线同时占 GPU。
                prev_warm = _WARM_PIPELINE_STATE.get("pipeline")
                if prev_warm is not None and prev_warm is not pipeline:
                    try:
                        prev_warm.running = False
                        await asyncio.to_thread(prev_warm.stop)
                    except Exception:  # noqa: BLE001
                        pass
                _WARM_PIPELINE_STATE["pipeline"] = pipeline
                _WARM_PIPELINE_STATE["ready"] = last_ready_payload
                _WARM_PIPELINE_STATE["stop_task"] = asyncio.create_task(
                    _stop_warm_pipeline_later(pipeline)
                )
                print("[host] 连接断开，采集管线保温 15 秒等待重连接管", flush=True)
        if auth_close in (4001, 4003, 4004):
            raise HostTokenInvalid(f"close={auth_close}")


FIREWALL_RULE = "IHUI-Remote-P2P-UDP"
# 普通用户零点击：运行期绝不弹 UAC、不要求任何确认。进程本身是管理员时静默补齐/修正
# 规则；普通权限只记一行日志，由 ICE 出站预热探测争取 P2P 直连，打不通自动回落中继。
# 内置引擎通过稳定目录联接启动 Python（见 Rust engine.rs），自动更新换版本后程序
# 路径不变，已放行的规则不会失效。


def _netsh_path() -> str:
    return os.path.join(os.environ.get("SystemRoot", r"C:\Windows"), "System32", "netsh.exe")


def _firewall_rule_state() -> str:
    """返回 valid / wrong / missing；查询失败按 missing 处理（后续补建）。"""
    if sys.platform != "win32":
        return "valid"
    try:
        out = subprocess.run(
            [_netsh_path(), "advfirewall", "firewall", "show", "rule", f"name={FIREWALL_RULE}", "verbose"],
            capture_output=True,
            timeout=10,
            creationflags=0x08000000,  # CREATE_NO_WINDOW：后台静默，不弹控制台
        )
    except (OSError, subprocess.SubprocessError):
        return "missing"
    text = _decode_console(out.stdout or b"")
    if FIREWALL_RULE not in text:
        return "missing"
    # 只看规则名会被旧规则骗过去：曾出现同名规则绑定到 sandbox_runtime 的
    # python.exe，导致真实被控端进程的入站 UDP 全被丢弃、手机永远卡在中继。
    # 这里必须核对规则里的 Program 就是当前解释器（或显式 Any）才算放行。
    program = ""
    for line in text.splitlines():
        key, sep, value = line.partition(":")
        if sep and key.strip().lower() == "program":
            program = value.strip().strip('"')
            break
    if program.lower() == "any":
        return "valid"
    current = os.path.normcase(os.path.normpath(sys.executable))
    if program and os.path.normcase(os.path.normpath(program)) == current:
        return "valid"
    if not program and sys.executable.lower() in text.lower():
        return "valid"
    return "wrong"


def _firewall_netsh_args(state: str) -> list[str]:
    exe = os.path.normpath(sys.executable)
    if state == "wrong":
        # 同名旧规则绑了别的解释器（旧版本路径/测试路径）：原地改成当前解释器。
        return [
            "advfirewall",
            "firewall",
            "set",
            "rule",
            f"name={FIREWALL_RULE}",
            "new",
            f"program={exe}",
            "dir=in",
            "action=allow",
            "protocol=udp",
            "enable=yes",
            "profile=any",
        ]
    return [
        "advfirewall",
        "firewall",
        "add",
        "rule",
        f"name={FIREWALL_RULE}",
        "dir=in",
        "action=allow",
        f"program={exe}",
        "protocol=udp",
        "enable=yes",
        "profile=any",
    ]


def _is_admin() -> bool:
    try:
        return bool(ctypes.windll.shell32.IsUserAnAdmin())
    except Exception:  # noqa: BLE001
        return False


def _run_netsh_firewall(args: list[str]) -> bool:
    try:
        out = subprocess.run(
            [_netsh_path(), *args],
            capture_output=True,
            timeout=15,
            creationflags=0x08000000,
        )
        return out.returncode == 0
    except (OSError, subprocess.SubprocessError):
        return False


def ensure_p2p_firewall() -> None:
    """零点击：有管理员权限时静默补齐规则；普通权限绝不弹 UAC，直连失败自动中继。"""
    if sys.platform != "win32" or os.environ.get("IHUI_SKIP_FIREWALL_CHECK"):
        return
    try:
        state = _firewall_rule_state()
        if state == "valid":
            return
        if _is_admin():
            if _run_netsh_firewall(_firewall_netsh_args(state)) and _firewall_rule_state() == "valid":
                print("[host] 已自动放行 P2P 入站 UDP（管理员权限静默补齐）", flush=True)
                return
            print("[host] 自动放行 P2P 防火墙规则失败，P2P 暂回落中继", flush=True)
            return
        print("[host] 普通权限保持零点击：P2P 由出站探测争取直连，打不通自动回落中继", flush=True)
    except Exception as exc:  # noqa: BLE001
        try:
            print(f"[host] 自动配置 P2P 防火墙异常：{exc}", flush=True)
        except Exception:  # noqa: BLE001
            pass

def raise_process_priority() -> None:
    """把进程基准优先级固定为 Normal，避免计划任务继承的 BelowNormal 饿死编码线程。

    2026-12-29 生产实修：计划任务默认以 BelowNormal 拉起守护进程，被控端继承后整机
    一有正常优先级负载，采集/编码线程就会被饿住 1~5 秒。此前直接整进程提 High，
    2026-12-31 高负载实测发现副作用：NVENC、SSL、aiortc 等内部辅助线程也继承 High，
    24 路满载时会把普通优先级的前台应用/动画线程饿住数秒（画面静止、DXGI 无新帧）。
    现改为：进程基准 Normal（显式纠正 BelowNormal），只把采集、准备、两个半屏缩放、编码
    这 5 个视频关键线程与主事件循环提 TIME_CRITICAL 并各自绑独占性能核（见
    _raise_current_thread_priority / _pin_main_thread_to_performance_cores），既保 60 帧与低抖动，又不抢占整机。
    """
    try:
        kernel32 = ctypes.WinDLL("kernel32", use_last_error=True)
        # 必须显式声明 64 位伪句柄类型：不声明时 GetCurrentProcess 的 -1 会被截成
        # 32 位 0xFFFFFFFF，SetPriorityClass 报参数/句柄无效、优先级提不上去。
        kernel32.GetCurrentProcess.restype = wintypes.HANDLE
        kernel32.SetPriorityClass.argtypes = [wintypes.HANDLE, wintypes.DWORD]
        kernel32.SetPriorityClass.restype = wintypes.BOOL
        if kernel32.SetPriorityClass(kernel32.GetCurrentProcess(), 0x00000020):
            print("[host] 进程基准优先级已固定为 Normal（关键线程保持最高优先级独占性能核）", flush=True)
        else:
            print(f"[host] 设置进程优先级失败 code={ctypes.get_last_error() or kernel32.GetLastError()}", flush=True)
    except Exception as exc:  # noqa: BLE001
        print(f"[host] 设置进程优先级异常：{exc}", flush=True)


def enable_high_resolution_timer() -> None:
    """Windows 默认 15.6ms 定时器粒度会把 asyncio.sleep(2ms) 放大成 15ms，导致 P2P
    分片成串发送、关键帧到达出现几十毫秒抖动；进程启动时申请 1ms 精度，退出由系统回收。"""
    if os.name != "nt":
        return
    try:
        ctypes.windll.winmm.timeBeginPeriod(1)
        print("[host] 定时器精度已提升为 1ms", flush=True)
    except Exception as exc:  # noqa: BLE001
        print(f"[host] 提升定时器精度失败：{exc}", flush=True)


def new_low_latency_event_loop() -> asyncio.AbstractEventLoop:
    """创建修正了 Windows 15.6ms 时钟容差的 asyncio 事件循环。

    BaseEventLoop._clock_resolution 默认取 monotonic 原始精度 0.015625s，_run_once 会把
    ≤15.6ms 的定时器当“已到期”在同一轮立刻执行：asyncio.sleep(0.01) 实测 0.02ms 返回，
    两个轮询协程就能空转 10 万次/秒吃满主线程、把 60 帧采集拖到 30~40 帧。进程启动时
    已声明 1ms 定时器精度，这里把时钟容差收紧到 1ms；注意 Windows 的 IOCP 实际等待
    粒度仍约 15ms，所以热路径不能依赖毫秒级 asyncio.sleep 做高频节流。
    """
    loop = asyncio.new_event_loop()
    try:
        loop._clock_resolution = min(0.001, float(loop._clock_resolution))
    except Exception:  # noqa: BLE001 - 私有属性缺失时保持默认，不影响主流程
        pass
    return loop


class HighResWaiter:
    """Windows 高精度可等待定时器：替代 time.sleep 的毫秒向上取整。

    time.sleep(1ms) 实测常睡 2.5ms、p95 接近 5ms；采集节拍用绝对 deadline 虽能
    补回平均帧率，单帧仍会被向上取整推晚几毫秒，形成 21–26ms 帧间隔尾刺。
    CREATE_WAITABLE_TIMER_HIGH_RESOLUTION 定时器实测超时中位 0.37ms、p95 0.75ms；
    非 Windows 或创建失败时自动回落到 time.sleep，不影响其它平台。
    """

    def __init__(self) -> None:
        self._handle = None
        self._k32 = None
        if os.name != "nt":
            return
        try:
            k32 = ctypes.windll.kernel32
            k32.CreateWaitableTimerExW.restype = wintypes.HANDLE
            k32.CreateWaitableTimerExW.argtypes = [
                wintypes.LPVOID,
                wintypes.LPCWSTR,
                wintypes.DWORD,
                wintypes.DWORD,
            ]
            handle = k32.CreateWaitableTimerExW(None, None, 0x00000002, 0x001F0003)
            if handle:
                k32.SetWaitableTimer.argtypes = [
                    wintypes.HANDLE,
                    ctypes.POINTER(ctypes.c_int64),
                    wintypes.LONG,
                    wintypes.LPVOID,
                    wintypes.LPVOID,
                    wintypes.BOOL,
                ]
                k32.SetWaitableTimer.restype = wintypes.BOOL
                k32.WaitForSingleObject.argtypes = [wintypes.HANDLE, wintypes.DWORD]
                k32.WaitForSingleObject.restype = wintypes.DWORD
                k32.CloseHandle.argtypes = [wintypes.HANDLE]
                self._handle = handle
                self._k32 = k32
        except Exception:  # noqa: BLE001
            self._handle = None
            self._k32 = None

    def wait(self, seconds: float) -> None:
        if seconds <= 0:
            return
        if self._handle is not None and self._k32 is not None:
            try:
                # 负值表示相对时间，单位 100 纳秒；至少 1 tick 避免 0 变成取消定时。
                due = ctypes.c_int64(-max(1, int(seconds * 10_000_000)))
                if self._k32.SetWaitableTimer(
                    self._handle, ctypes.byref(due), 0, None, None, False
                ):
                    self._k32.WaitForSingleObject(self._handle, 0xFFFFFFFF)
                    return
            except Exception:  # noqa: BLE001
                pass
        time.sleep(seconds)

    def close(self) -> None:
        if self._handle is not None and self._k32 is not None:
            try:
                self._k32.CloseHandle(self._handle)
            except Exception:  # noqa: BLE001
                pass
        self._handle = None
        self._k32 = None


def main() -> int:
    # 2026-12-29 生产实修：先把 stdout/stderr 换成有界异步队列，任何线程的
    # print 都不再同步写磁盘。部署构建把磁盘打满时，旧同步写日志会把主事件
    # 循环卡在文件写入里几十秒甚至数分钟，心跳/WS 全停，看门狗退出也卡住。
    install_nonblocking_stdio()
    try:
        _pin_main_thread_to_performance_cores()
        # 2026-12-30 高负载实修：默认 (700,10,10) 在高频帧对象分配下会频繁触发 gen2
        # 全量扫描（实测 24ms 全进程停顿）。抬高阈值并配合推流前 gc.freeze()，把扫描
        # 频率降两个数量级，运行时不再出现整进程停顿；空闲停流后仍会主动 gc.collect()。
        gc.set_threshold(20000, 20, 20)
        _gc_started = [0.0]

        def _gc_probe(phase, info):
            if phase == "start":
                _gc_started[0] = time.perf_counter()
            elif phase == "stop":
                spent_ms = (time.perf_counter() - _gc_started[0]) * 1000.0
                if spent_ms >= 10.0:
                    print(
                        f"[host] GC 暂停 {spent_ms:.0f}ms gen={info.get('generation')} "
                        f"collected={info.get('collected')}",
                        flush=True,
                    )

        gc.callbacks.append(_gc_probe)
    except Exception:  # noqa: BLE001
        pass
    raise_process_priority()
    enable_high_resolution_timer()

    # Python 默认 GIL 切换间隔是 5ms：编码/采集线程持有 GIL 时，主事件循环回
    # ping/pong 最多会被拖 5ms 以上，尾延迟冲上两位数。压到 1ms 让控制通道
    # 及时插队，同时仍给编码线程足够的切换窗口维持 60 帧。
    try:
        sys.setswitchinterval(0.001)
    except Exception:  # noqa: BLE001
        pass
    # 启动即更新共享内存心跳，便于守护区分“启动很慢但还活着”和“从未启动”；
    # 真正的事件循环心跳由 serve_forever 的常驻协程按 0.5 秒续写。
    touch_loop_heartbeat()
    enable_dpi_awareness()
    _vw, _vh, _vx, _vy = virtual_desktop()
    print(f"[host] 虚拟桌面 {_vw}x{_vh} 原点 {_vx},{_vy}（DPI 感知后应为物理分辨率）", flush=True)
    parser = argparse.ArgumentParser(description="IHUI 远程控制 Windows 被控端")
    parser.add_argument("--token", help="access token（不填则读环境变量 IHUI_ACCESS_TOKEN）")
    parser.add_argument(
        "--host-token-file",
        default="",
        help="长效主机凭据 JSON 文件（含 hostToken 字段；守护进程按需刷新）",
    )
    parser.add_argument(
        "--host-token-stdin",
        action="store_true",
        help="从标准输入读取一枚长效主机票（桌面端内置引擎使用，不落盘、不进命令行）",
    )
    parser.add_argument(
        "--api",
        default="http://127.0.0.1:8802",
        help="API 地址；可用逗号分隔多个入口按顺序故障转移（直连入口,备用入口）",
    )
    parser.add_argument(
        "--ws",
        default="ws://127.0.0.1:8802",
        help="WS 地址；可用逗号分隔多个入口，与 --api 一一对应",
    )
    parser.add_argument("--fps", type=int, default=60)
    # 2026-12-29 李总定规：远控任何时刻都 60 帧起步，--fps 低于 60 会被 requested_fps
    # 强制拉回 60，且代码中已彻底删除 GDI/mss 30 帧兜底。默认码率 8Mbps：线上单条 WS
    # 经 Cloudflare 实测吞吐约 600kbps，60fps/20Mbps 只会让编码器与发送队列空转；
    # 60fps/8Mbps 在本地直连稳定吃满，要更高画质可用 --bitrate 显式覆盖。
    parser.add_argument("--bitrate", type=float, default=8)
    parser.add_argument(
        "--lanes",
        type=int,
        default=1,
        help="多连接分片条数（1=单连接；线上建议 3，三路并发实测总吞吐约 5.2 倍）",
    )
    parser.add_argument("--name", default="Windows 桌面")
    parser.add_argument("--device-id", default="windows-desktop")
    args = parser.parse_args()
    p2p_enabled = remote_p2p_enabled()
    if p2p_enabled:
        # 启动后台预热 STUN 选路缓存，首次接到打洞请求时无需再等 DoH/探测。
        threading.Thread(target=_public_stun_url, daemon=True, name="stun-route-warm").start()
    # 防火墙检测会起 netsh 子进程，放到后台线程，绝不阻塞启动/心跳；P2P 默认开启，
    # 同网段直连是大延迟场景（经云端中转几百毫秒）下唯一能做到几十毫秒手感的链路。
    if p2p_enabled:
        try:
            threading.Thread(
                target=ensure_p2p_firewall,
                name="ihui-p2p-firewall-check",
                daemon=True,
            ).start()
        except Exception:  # noqa: BLE001
            pass
    start_loop_watchdog()
    # 2026-12-29：媒体库预热已移到 run() 中主连接上线之后的后台线程执行，
    # 避免启动阶段同步阻塞 82 秒导致被控端迟迟不上线/被守护误杀。
    # P2P 需要 aiortc；后台预加载与采集线程的重库导入共用 _HEAVY_IMPORT_LOCK 串行，
    # 避免首次收到 offer 时才临时导入卡住事件循环。
    if p2p_enabled:
        try:
            threading.Thread(target=load_aiortc, name="ihui-preload-aiortc", daemon=True).start()
        except Exception:  # noqa: BLE001
            pass

    account = os.environ.get("IHUI_REMOTE_ACCOUNT", "")
    password = os.environ.get("IHUI_REMOTE_PASSWORD", "")
    token = args.token or os.environ.get("IHUI_ACCESS_TOKEN", "")
    host_token_file = "" if args.host_token_stdin else (args.host_token_file or os.environ.get("IHUI_HOST_TOKEN_FILE", ""))
    host_token = ""
    if args.host_token_stdin:
        try:
            host_token = sys.stdin.read().strip()
        except Exception:  # noqa: BLE001
            host_token = ""
        if not host_token:
            print("标准输入未提供长效主机票", file=sys.stderr)
            return 2
    if host_token_file and not os.path.isfile(host_token_file):
        print(f"找不到长效主机凭据文件：{host_token_file}", file=sys.stderr)
        return 2
    if not token and not host_token and not host_token_file and not (account and password):
        print(
            "缺少凭据：--token 或 IHUI_ACCESS_TOKEN、--host-token-file、--host-token-stdin，或 IHUI_REMOTE_ACCOUNT + IHUI_REMOTE_PASSWORD",
            file=sys.stderr,
        )
        return 2

    tokens = TokenSource(args.api, token, account, password, host_token_file, host_token=host_token)
    login_base = ""
    if needs_password_login(token, host_token, host_token_file):
        try:
            tokens.token, login_base = login_any(tokens.api_bases, account, password)
            print("[host] 已用账号密码换到 access token", flush=True)
        except (urllib.error.URLError, RuntimeError) as exc:
            print(f"登录失败：{exc}", file=sys.stderr)
            return 1

    w, h, _ox, _oy = virtual_desktop()
    from urllib.parse import quote

    # 远程电源能力（RP-61/62/63）：默认关闭，不探测、不上报、不执行；由安装脚本显式启用。
    power_network = power_mod.probe_network()
    power_system = power_mod.probe_system_power()
    power_caps = power_mod.build_host_caps(POWER_MODE, power_network, power_system)
    mac_addr = str(power_caps.get("wol", {}).get("mac") or "")
    bcast_addr = str(power_caps.get("wol", {}).get("broadcast") or "")
    if POWER_MODE == "off":
        print("[host] 电源能力已关闭（默认；不阻止休眠、不上报唤醒地址、不代发唤醒包）", flush=True)
    else:
        mode_label = "模拟模式（只做流程与回执，不执行真实电源动作）" if POWER_MODE == "simulate" else "真实模式"
        print(
            f"[host] 电源能力{mode_label}：动作={','.join(power_caps.get('actions') or []) or '无'}；"
            f"休眠={'可用' if power_system.hibernation_enabled else '未启用'}；"
            f"唤醒网卡={mac_addr or '未探测到'} 广播={bcast_addr or '未探测到'}；"
            f"防休眠策略={ANTI_SLEEP_POLICY}；保持显示器亮={KEEP_DISPLAY_AWAKE}",
            flush=True,
        )

    lanes = max(1, min(7, args.lanes))

    # 入口列表：--api 与 --ws 支持逗号分隔多个，二者按位置一一对应。
    api_bases = tokens.api_bases
    ws_bases = [part.strip().rstrip("/") for part in str(args.ws).split(",") if part.strip()]
    endpoints: list[tuple[str, str]] = []
    for idx, api_base in enumerate(api_bases):
        ws_base = ws_bases[idx] if idx < len(ws_bases) else ws_bases[-1] if ws_bases else ""
        endpoints.append((api_base, ws_base))
    if login_base:
        # 登录成功的入口排最前（稳定排序），启动即连可用入口，不再先撞失效直连
        endpoints.sort(key=lambda item: 0 if item[0].rstrip("/") == login_base.rstrip("/") else 1)

    system_cursor_flag = "1" if _host_has_system_cursor() else "0"

    def build_urls(ws_base: str, ws_token: str) -> list[str]:
        base = (
            f"{ws_base.rstrip('/')}/ws/remote?role=host&token={ws_token}"
            f"&deviceId={quote(args.device_id)}&name={quote(args.name)}"
            f"&platform=windows&systemCursor={system_cursor_flag}&width={w}&height={h}&lanes={lanes}"
            f"&mac={quote(mac_addr)}&broadcast={quote(bcast_addr)}"
        )
        return [f"{base}&lane={i}" for i in range(lanes)]

    try:
        # RP-62：防休眠默认「仅远控中保持在线」，仅进程级 SetThreadExecutionState，不改系统电源计划；
        # 显示器默认允许关闭（如 DXCam 抓屏变黑，显式设 IHUI_REMOTE_KEEP_DISPLAY=1 可保持亮屏）。
        if ANTI_SLEEP_POLICY == "always":
            apply_anti_sleep(False)
        loop = new_low_latency_event_loop()
        asyncio.set_event_loop(loop)
        try:
            loop.run_until_complete(
                serve_forever(
                    build_urls,
                    tokens,
                    requested_fps(args.fps),
                    args.bitrate,
                    lanes,
                    endpoints,
                    power_caps=power_caps,
                    power_network=power_network,
                )
            )
        finally:
            loop.close()
        apply_anti_sleep(False)
    except KeyboardInterrupt:
        print("\n[host] 已退出", flush=True)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
