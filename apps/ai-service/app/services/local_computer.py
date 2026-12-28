# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
# mypy: disable-error-code="attr-defined, no-any-return, no-untyped-call, no-untyped-def"

"""本地桌面自动化回退（Windows）。

当 Tauri 桌面端未连接时，总管仍可在本机执行截图、鼠标、键盘、活动窗口与
剪贴板操作。全部依赖本机 Python，不产生任何外部费用。

安全边界：这些工具本身已在 MCP 层限定管理员角色；本模块只负责执行，不再
接受模型自报的身份。所有动作都走当前登录用户的桌面会话。
"""

from __future__ import annotations

import base64
import ctypes
import io
import time
from typing import Any


def _fail(code: str, message: str, **extra: Any) -> dict[str, Any]:
    return {"ok": False, "errorCode": code, "error": message, **extra}


def _ok(**data: Any) -> dict[str, Any]:
    return {"ok": True, **data}


def _require_pyautogui():
    try:
        import pyautogui
    except ImportError:
        return None, _fail(
            "LOCAL_COMPUTER_UNAVAILABLE",
            "本机缺少 pyautogui，无法执行桌面操作；请运行 pip install pyautogui",
        )
    pyautogui.FAILSAFE = False
    return pyautogui, None


def _png_base64(image) -> tuple[str, int, int]:
    buffer = io.BytesIO()
    image.save(buffer, format="PNG")
    return base64.b64encode(buffer.getvalue()).decode("ascii"), image.width, image.height


def _foreground_window_rect() -> tuple[int, int, int, int] | None:
    """返回前台窗口在虚拟桌面上的 (x, y, width, height);拿不到或最小化时返回 None。"""
    try:
        from ctypes import wintypes

        user32 = ctypes.windll.user32
        hwnd = int(user32.GetForegroundWindow() or 0)
        if not hwnd or int(user32.IsIconic(hwnd) or 0):
            return None
        rect = wintypes.RECT()
        if not user32.GetWindowRect(hwnd, ctypes.byref(rect)):
            return None
        width = int(rect.right - rect.left)
        height = int(rect.bottom - rect.top)
        if width <= 0 or height <= 0:
            return None
        return int(rect.left), int(rect.top), width, height
    except Exception:  # noqa: BLE001
        return None


def _select_local_monitor(
    monitors: list[dict[str, Any]],
    display_index: int | None,
    foreground_rect: tuple[int, int, int, int] | None,
) -> tuple[int | None, str]:
    """mss.monitors[0] 是全部屏幕的并集，真实显示器从第 1 项开始。

    显式 displayIndex 按序号；不填时跟随前台窗口中心所在屏幕，找不到或离屏回落主屏(序号 0)。
    返回 (选中序号, 来源)；显式序号越界时返回 (None, "explicit")。
    """
    actual = monitors[1:]
    if not actual:
        return None, "primary"
    if display_index is not None:
        if display_index < 0 or display_index >= len(actual):
            return None, "explicit"
        return display_index, "explicit"
    if foreground_rect:
        cx = foreground_rect[0] + foreground_rect[2] // 2
        cy = foreground_rect[1] + foreground_rect[3] // 2
        for idx, monitor in enumerate(actual):
            left = int(monitor.get("left", 0))
            top = int(monitor.get("top", 0))
            width = int(monitor.get("width", 0))
            height = int(monitor.get("height", 0))
            if left <= cx < left + width and top <= cy < top + height:
                return idx, "foreground"
    return 0, "primary"


def _screenshot(params: dict[str, Any]) -> dict[str, Any]:
    try:
        import mss
        from PIL import Image
    except ImportError:
        return _fail("LOCAL_COMPUTER_UNAVAILABLE", "本机缺少 mss/Pillow，无法截图")

    raw_display = params.get("displayIndex")
    display_index: int | None = None
    if raw_display is not None and raw_display != "":
        try:
            display_index = int(raw_display)
        except (TypeError, ValueError):
            return _fail("BAD_PARAMS", "displayIndex 必须是整数")
    region = params.get("region")
    try:
        with mss.mss() as sct:
            monitors = sct.monitors
            foreground = _foreground_window_rect() if display_index is None else None
            selected_index, selection = _select_local_monitor(
                monitors, display_index, foreground
            )
            if selected_index is None:
                shown = display_index if display_index is not None else 0
                return _fail(
                    "BAD_PARAMS",
                    f"displayIndex={shown} 不存在；可用 0..{max(0, len(monitors) - 2)}",
                )
            display_index = selected_index
            monitor = monitors[display_index + 1]
            bbox = {
                "left": monitor["left"],
                "top": monitor["top"],
                "width": monitor["width"],
                "height": monitor["height"],
            }
            if region:
                if not isinstance(region, (list, tuple)) or len(region) != 4:
                    return _fail("BAD_PARAMS", "region 必须是 [x, y, w, h] 四个数字")
                x, y, w, h = (int(v) for v in region)
                if w <= 0 or h <= 0:
                    return _fail("BAD_PARAMS", "region 的宽高必须大于 0")
                bbox = {
                    "left": monitor["left"] + x,
                    "top": monitor["top"] + y,
                    "width": w,
                    "height": h,
                }
            shot = sct.grab(bbox)
            image = Image.frombytes("RGB", shot.size, shot.rgb)
    except Exception as exc:  # noqa: BLE001
        return _fail("SCREENSHOT_FAILED", f"本地截图失败：{exc}"[:300])
    b64, width, height = _png_base64(image)
    return _ok(
        width=width,
        height=height,
        displayIndex=display_index,
        displaySelection=selection,
        screenshot=b64,
        executedBy="local-python",
    )


def _active_window(_params: dict[str, Any]) -> dict[str, Any]:
    """优先走 Win32，拿不到再退回 pygetwindow。

    pygetwindow 在部分无标题/提权窗口上会返回空标题；Win32 的
    GetForegroundWindow + GetWindowTextW 更可靠。
    """
    try:
        from ctypes import wintypes

        user32 = ctypes.windll.user32
        hwnd = int(user32.GetForegroundWindow() or 0)
        if hwnd:
            length = int(user32.GetWindowTextLengthW(hwnd))
            buffer = ctypes.create_unicode_buffer(length + 1)
            user32.GetWindowTextW(hwnd, buffer, length + 1)
            rect = wintypes.RECT()
            user32.GetWindowRect(hwnd, ctypes.byref(rect))
            pid = wintypes.DWORD()
            user32.GetWindowThreadProcessId(hwnd, ctypes.byref(pid))
            app = ""
            if pid.value:
                try:
                    import psutil

                    app = psutil.Process(int(pid.value)).name()
                except Exception:  # noqa: BLE001
                    app = ""
            return _ok(
                title=buffer.value,
                app=app,
                pid=int(pid.value) or None,
                bounds={
                    "left": int(rect.left),
                    "top": int(rect.top),
                    "width": max(0, int(rect.right - rect.left)),
                    "height": max(0, int(rect.bottom - rect.top)),
                },
                executedBy="local-python",
            )
    except Exception:  # noqa: BLE001
        pass

    try:
        import pygetwindow as gw
    except ImportError:
        return _fail("LOCAL_COMPUTER_UNAVAILABLE", "本机缺少 pygetwindow，无法读取活动窗口")
    try:
        window = gw.getActiveWindow()
    except Exception as exc:  # noqa: BLE001
        return _fail("ACTIVE_WINDOW_FAILED", f"读取活动窗口失败：{exc}"[:300])
    if window is None:
        return _fail("ACTIVE_WINDOW_NOT_FOUND", "当前没有活动窗口")
    return _ok(
        title=str(getattr(window, "title", "") or ""),
        app="",
        pid=None,
        bounds={
            "left": int(getattr(window, "left", 0)),
            "top": int(getattr(window, "top", 0)),
            "width": int(getattr(window, "width", 0)),
            "height": int(getattr(window, "height", 0)),
        },
        executedBy="local-python",
    )


def _clipboard_get(params: dict[str, Any]) -> dict[str, Any]:
    fmt = str(params.get("format") or "text").lower()
    if fmt == "text":
        try:
            import pyperclip

            text = pyperclip.paste()
        except Exception as exc:  # noqa: BLE001
            return _fail("CLIPBOARD_READ_FAILED", f"读取剪贴板文本失败：{exc}"[:300])
        return _ok(format="text", text=text or "", executedBy="local-python")
    if fmt == "image":
        try:
            from PIL import Image, ImageGrab

            image = ImageGrab.grabclipboard()
        except Exception as exc:  # noqa: BLE001
            return _fail("CLIPBOARD_READ_FAILED", f"读取剪贴板图片失败：{exc}"[:300])
        if not isinstance(image, Image.Image):
            return _fail("CLIPBOARD_IMAGE_EMPTY", "剪贴板里没有图片")
        b64, width, height = _png_base64(image.convert("RGB"))
        return _ok(format="image", width=width, height=height, image=b64, executedBy="local-python")
    return _fail("BAD_PARAMS", "format 仅支持 text/image")


def _clipboard_set(params: dict[str, Any]) -> dict[str, Any]:
    fmt = str(params.get("format") or "text").lower()
    content = str(params.get("content") or "")
    if fmt == "text":
        try:
            import pyperclip

            pyperclip.copy(content)
        except Exception as exc:  # noqa: BLE001
            return _fail("CLIPBOARD_WRITE_FAILED", f"写入剪贴板文本失败：{exc}"[:300])
        return _ok(format="text", chars=len(content), executedBy="local-python")
    if fmt == "image":
        try:
            import win32clipboard
            import win32con
            from PIL import Image
        except ImportError:
            return _fail("LOCAL_COMPUTER_UNAVAILABLE", "本机缺少 Pillow/pywin32，无法写入剪贴板图片")
        raw = content.strip()
        if raw.startswith("data:"):
            _, _, raw = raw.partition(",")
        try:
            image = Image.open(io.BytesIO(base64.b64decode(raw))).convert("RGB")
            bmp = io.BytesIO()
            image.save(bmp, format="BMP")
            dib = bmp.getvalue()[14:]
            win32clipboard.OpenClipboard()
            try:
                win32clipboard.EmptyClipboard()
                win32clipboard.SetClipboardData(win32con.CF_DIB, dib)
            finally:
                win32clipboard.CloseClipboard()
        except Exception as exc:  # noqa: BLE001
            return _fail("CLIPBOARD_WRITE_FAILED", f"写入剪贴板图片失败：{exc}"[:300])
        return _ok(
            format="image", width=image.width, height=image.height, executedBy="local-python"
        )
    return _fail("BAD_PARAMS", "format 仅支持 text/image")


def _keyboard_type(params: dict[str, Any]) -> dict[str, Any]:
    pyautogui, error = _require_pyautogui()
    if error:
        return error
    text = str(params.get("text") or "")
    if not text:
        return _fail("BAD_PARAMS", "text 不能为空")
    delay = max(0, int(params.get("delay") or 0)) / 1000.0
    old_clipboard = ""
    try:
        import pyperclip

        old_clipboard = pyperclip.paste()
        pyperclip.copy(text)
        pyautogui.hotkey("ctrl", "v")
        time.sleep(max(0.2, delay))
        if old_clipboard:
            pyperclip.copy(old_clipboard)
    except Exception as exc:  # noqa: BLE001
        return _fail("KEYBOARD_TYPE_FAILED", f"本地键盘输入失败：{exc}"[:300])
    return _ok(chars=len(text), executedBy="local-python")


def _keyboard_press(params: dict[str, Any]) -> dict[str, Any]:
    pyautogui, error = _require_pyautogui()
    if error:
        return error
    key = str(params.get("key") or "").strip()
    if not key:
        return _fail("BAD_PARAMS", "key 不能为空")
    try:
        pyautogui.press(key)
    except Exception as exc:  # noqa: BLE001
        return _fail("KEYBOARD_PRESS_FAILED", f"本地按键失败：{exc}"[:300])
    return _ok(key=key, executedBy="local-python")


def _keyboard_hotkey(params: dict[str, Any]) -> dict[str, Any]:
    pyautogui, error = _require_pyautogui()
    if error:
        return error
    raw_keys = params.get("keys")
    if not isinstance(raw_keys, list) or not raw_keys:
        return _fail("BAD_PARAMS", "keys 必须是非空数组，如 ['Control','Shift','A']")
    mapping = {
        "control": "ctrl",
        "ctrl": "ctrl",
        "command": "ctrl",
        "cmd": "ctrl",
        "option": "alt",
        "meta": "win",
        "windows": "win",
        "win": "win",
    }
    keys = [mapping.get(str(key).strip().lower(), str(key).strip().lower()) for key in raw_keys]
    try:
        pyautogui.hotkey(*keys)
    except Exception as exc:  # noqa: BLE001
        return _fail("KEYBOARD_HOTKEY_FAILED", f"本地组合键失败：{exc}"[:300])
    return _ok(keys=keys, executedBy="local-python")


def _mouse_move(params: dict[str, Any]) -> dict[str, Any]:
    pyautogui, error = _require_pyautogui()
    if error:
        return error
    try:
        x, y = int(params["x"]), int(params["y"])
        pyautogui.moveTo(x, y, duration=0)
    except Exception as exc:  # noqa: BLE001
        return _fail("MOUSE_MOVE_FAILED", f"本地鼠标移动失败：{exc}"[:300])
    return _ok(x=int(params["x"]), y=int(params["y"]), executedBy="local-python")


def _mouse_click(params: dict[str, Any]) -> dict[str, Any]:
    pyautogui, error = _require_pyautogui()
    if error:
        return error
    button = str(params.get("button") or "left").lower()
    count = max(1, int(params.get("count") or 1))
    if button not in ("left", "right", "middle"):
        return _fail("BAD_PARAMS", "button 仅支持 left/right/middle")
    try:
        x, y = int(params["x"]), int(params["y"])
        pyautogui.click(x, y, clicks=count, interval=0.05, button=button)
    except Exception as exc:  # noqa: BLE001
        return _fail("MOUSE_CLICK_FAILED", f"本地鼠标点击失败：{exc}"[:300])
    return _ok(x=int(params["x"]), y=int(params["y"]), button=button, count=count, executedBy="local-python")


def _mouse_scroll(params: dict[str, Any]) -> dict[str, Any]:
    pyautogui, error = _require_pyautogui()
    if error:
        return error
    try:
        delta = int(params.get("deltaY") or 0)
        x, y = params.get("x"), params.get("y")
        if x is not None and y is not None:
            pyautogui.scroll(delta, x=int(x), y=int(y))
        else:
            pyautogui.scroll(delta)
    except Exception as exc:  # noqa: BLE001
        return _fail("MOUSE_SCROLL_FAILED", f"本地鼠标滚轮失败：{exc}"[:300])
    return _ok(deltaY=int(params.get("deltaY") or 0), executedBy="local-python")


_ACTIONS = {
    "screenshot_screen": _screenshot,
    "active_window": _active_window,
    "clipboard_get": _clipboard_get,
    "clipboard_set": _clipboard_set,
    "keyboard_type": _keyboard_type,
    "keyboard_press": _keyboard_press,
    "keyboard_hotkey": _keyboard_hotkey,
    "mouse_move": _mouse_move,
    "mouse_click": _mouse_click,
    "mouse_scroll": _mouse_scroll,
}


def execute(action: str, params: dict[str, Any]) -> dict[str, Any]:
    handler = _ACTIONS.get(action)
    if handler is None:
        return _fail("UNSUPPORTED_ACTION", f"本地桌面不支持动作 {action!r}")
    return handler(params)


def is_available() -> bool:
    try:
        import pyautogui  # noqa: F401
    except ImportError:
        return False
    return True


# 2026-12-06:不依赖 pyautogui 的动作。active_window 走纯 ctypes(Win32
# GetForegroundWindow/GetWindowTextW),装机没装 pyautogui 也能用 —— 之前
# is_available 一刀切把这类动作也判死,直连探针实测报"缺少依赖"。
_NO_PYAUTOGUI_ACTIONS = frozenset({"active_window"})


def is_action_available(action: str) -> bool:
    """按动作判可用性:整体可用,或该动作自带零依赖实现。"""
    if is_available():
        return True
    return action in _NO_PYAUTOGUI_ACTIONS


__all__ = ["execute", "is_available", "is_action_available"]
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
