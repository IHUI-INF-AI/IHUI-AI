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

import argparse
import asyncio
import base64
import ctypes
import json
import queue
import sys
import threading
import time
import urllib.error
import urllib.request
from ctypes import wintypes
from fractions import Fraction

import av
import dxcam
import numpy as np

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


def virtual_desktop() -> tuple[int, int, int, int]:
    """整个虚拟桌面的 (宽, 高, 原点 x, 原点 y)，多显示器时是并集。"""
    w = user32.GetSystemMetrics(SM_CXVIRTUALSCREEN)
    h = user32.GetSystemMetrics(SM_CYVIRTUALSCREEN)
    x = user32.GetSystemMetrics(SM_XVIRTUALSCREEN)
    y = user32.GetSystemMetrics(SM_YVIRTUALSCREEN)
    return w, h, x, y


def move_pointer(nx: float, ny: float) -> None:
    """控制端给 0..1 归一化坐标（相对整个虚拟桌面），换算成 0..65535 绝对坐标。"""
    w, h, _ox, _oy = virtual_desktop()
    if w <= 0 or h <= 0:
        return
    ax = int(round(max(0.0, min(1.0, nx)) * 65535))
    ay = int(round(max(0.0, min(1.0, ny)) * 65535))
    _mouse(MOUSEEVENTF_MOVE | MOUSEEVENTF_ABSOLUTE | MOUSEEVENTF_VIRTUALDESK, ax, ay)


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
    "BracketRight": 0xDD, "Quote": 0xDE,
}

BUTTON_FLAGS = {
    ("left", True): MOUSEEVENTF_LEFTDOWN,
    ("left", False): MOUSEEVENTF_LEFTUP,
    ("right", True): MOUSEEVENTF_RIGHTDOWN,
    ("right", False): MOUSEEVENTF_RIGHTUP,
    ("middle", True): MOUSEEVENTF_MIDDLEDOWN,
    ("middle", False): MOUSEEVENTF_MIDDLEUP,
}


def apply_input(event: dict) -> None:
    kind = event.get("type")
    if kind == "mouse_move":
        move_pointer(float(event.get("x", 0)), float(event.get("y", 0)))
    elif kind == "mouse_button":
        flags = BUTTON_FLAGS.get((str(event.get("button")), bool(event.get("down"))))
        if flags:
            _mouse(flags)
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


def split_annexb(data: bytes):
    """把 Annex-B 字节流拆成 NALU 列表。"""
    out = []
    start = -1
    i = 0
    n = len(data)
    while i + 2 < n:
        if data[i] == 0 and data[i + 1] == 0 and data[i + 2] == 1:
            if start >= 0:
                out.append(data[start:i])
            start = i + 3
            i = start
            continue
        i += 1
    if start >= 0 and start < n:
        out.append(data[start:])
    if not out and data:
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


def make_encoder(width: int, height: int, fps: int, bitrate_mbps: float):
    """优先 NVENC（RTX 上延迟最低），不行退回 libx264。"""
    bitrate = int(bitrate_mbps * 1_000_000)
    for name, options in (
        (
            "h264_nvenc",
            {
                "preset": "p1",
                "tune": "ull",
                "rc": "cbr",
                "delay": "0",
                "zerolatency": "1",
                "surfaces": "4",
                "g": str(max(1, fps)),
            },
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
            ctx.options = options
            ctx.open()
            print(f"[host] 编码器 {name} {width}x{height}@{fps} {bitrate_mbps}Mbps", flush=True)
            return ctx, name
        except Exception as exc:  # noqa: BLE001 - 逐个尝试，最后才报错
            print(f"[host] {name} 不可用：{exc}", flush=True)
    raise RuntimeError("没有可用的 H.264 编码器")


class CapturePipeline:
    """采集线程：DXGI 抓屏 → NVENC 编码 → 帧进队列，由 asyncio 主循环发出。"""

    def __init__(self, fps: int, bitrate_mbps: float):
        self.fps = max(1, int(fps))
        self.bitrate_mbps = float(bitrate_mbps)
        self.frames: queue.Queue = queue.Queue(maxsize=8)
        self.ready_info: queue.Queue = queue.Queue(maxsize=1)
        self.running = False
        self.thread: threading.Thread | None = None
        self.sent_ready = False
        self.width = 0
        self.height = 0

    def start(self) -> None:
        if self.running:
            return
        self.running = True
        self.thread = threading.Thread(target=self._run, name="ihui-capture", daemon=True)
        self.thread.start()

    def stop(self) -> None:
        self.running = False
        if self.thread:
            self.thread.join(timeout=2)
        self.thread = None

    def _run(self) -> None:
        cam = dxcam.create(output_color="RGB")
        if cam is None:
            print("[host] 无法初始化 DXGI 采集（可能没有可用输出）", flush=True)
            self.running = False
            return
        first = cam.grab()
        deadline = time.time() + 2
        while first is None and time.time() < deadline:
            time.sleep(0.05)
            first = cam.grab()
        if first is None:
            print("[host] DXGI 两秒内没有拿到画面，退回 mss", flush=True)
            self._run_fallback()
            return

        h, w = first.shape[:2]
        self.width, self.height = w, h
        ctx, _name = make_encoder(w, h, self.fps, self.bitrate_mbps)
        interval = 1.0 / self.fps
        pts = 0
        last_frame = first
        last_sent = 0.0

        def encode(frame):
            nonlocal pts, last_sent
            vf = av.VideoFrame.from_ndarray(frame, format="rgb24")
            vf.pts = pts
            pts += 1
            for packet in ctx.encode(vf):
                data = bytes(packet)
                nalus = split_annexb(data)
                if not self.sent_ready:
                    sps = next((x for x in nalus if x and (x[0] & 0x1F) == 7), None)
                    pps = next((x for x in nalus if x and (x[0] & 0x1F) == 8), None)
                    if sps and pps:
                        avcc = base64.b64encode(build_avcc(sps, pps)).decode()
                        profile = f"avc1.{sps[1]:02X}{sps[2]:02X}{sps[3]:02X}"
                        self.ready_info.put({"type": "ready", "codec": profile, "description": avcc})
                        self.sent_ready = True
                if not self.sent_ready:
                    continue
                payload = to_avcc([x for x in nalus if x and (x[0] & 0x1F) not in (7, 8, 9)])
                if not payload:
                    continue
                key = bool(packet.is_keyframe)
                header = bytes([1 if key else 0]) + int(time.time() * 1000).to_bytes(8, "little")
                item = header + payload
                try:
                    self.frames.put_nowait(item)
                except queue.Full:
                    try:
                        self.frames.get_nowait()
                    except queue.Empty:
                        pass
                    try:
                        self.frames.put_nowait(item)
                    except queue.Full:
                        pass
                last_sent = time.time()

        encode(first)

        while self.running:
            tick = time.time()
            frame = cam.grab()
            if frame is not None:
                last_frame = frame
            elif time.time() - last_sent > 1.0 and last_frame is not None:
                # 画面长时间没变化也补一帧，防止新控制端进来看到黑屏
                frame = last_frame
            if frame is not None:
                try:
                    encode(frame)
                except Exception as exc:  # noqa: BLE001 - 单帧失败不该整条流崩掉
                    print(f"[host] 编码异常：{exc}", flush=True)
            rest = interval - (time.time() - tick)
            if rest > 0:
                time.sleep(rest)

        try:
            ctx.close()
        except Exception:  # noqa: BLE001
            pass

    def _run_fallback(self) -> None:
        import mss

        with mss.mss() as sct:
            mon = sct.monitors[0]
            w, h = mon["width"], mon["height"]
            self.width, self.height = w, h
            ctx, _name = make_encoder(w, h, self.fps, self.bitrate_mbps)
            interval = 1.0 / self.fps
            pts = 0
            while self.running:
                tick = time.time()
                raw = sct.grab(mon)
                arr = np.frombuffer(raw.rgb, dtype=np.uint8).reshape((h, w, 3))
                vf = av.VideoFrame.from_ndarray(arr, format="rgb24")
                vf.pts = pts
                pts += 1
                try:
                    for packet in ctx.encode(vf):
                        nalus = split_annexb(bytes(packet))
                        if not self.sent_ready:
                            sps = next((x for x in nalus if x and (x[0] & 0x1F) == 7), None)
                            pps = next((x for x in nalus if x and (x[0] & 0x1F) == 8), None)
                            if sps and pps:
                                avcc = base64.b64encode(build_avcc(sps, pps)).decode()
                                self.ready_info.put(
                                    {
                                        "type": "ready",
                                        "codec": f"avc1.{sps[1]:02X}{sps[2]:02X}{sps[3]:02X}",
                                        "description": avcc,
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
                        try:
                            self.frames.put_nowait(header + payload)
                        except queue.Full:
                            pass
                except Exception as exc:  # noqa: BLE001
                    print(f"[host] 编码异常：{exc}", flush=True)
                rest = interval - (time.time() - tick)
                if rest > 0:
                    time.sleep(rest)
            try:
                ctx.close()
            except Exception:  # noqa: BLE001
                pass


# ────────────────────────── 换票 + 主循环 ──────────────────────────


def fetch_ws_ticket(api_base: str, access_token: str) -> str:
    req = urllib.request.Request(
        api_base.rstrip("/") + "/ws/ticket",
        method="POST",
        headers={
            "Authorization": f"Bearer {access_token}",
            "X-Requested-With": "XMLHttpRequest",
            "Content-Type": "application/json",
        },
        data=b"{}",
    )
    with urllib.request.urlopen(req, timeout=10) as resp:
        payload = json.loads(resp.read().decode())
    token = (payload.get("data") or {}).get("wsToken")
    if not token:
        raise RuntimeError(f"换票失败：{payload}")
    return token


async def run(ws_url: str, fps: int, bitrate_mbps: float) -> None:
    import websockets

    pipeline: CapturePipeline | None = None
    last_input_at = 0.0

    async with websockets.connect(ws_url, max_size=None, ping_interval=10, ping_timeout=20) as ws:
        print("[host] 已连上服务端，等待控制端接入", flush=True)

        async def pump_frames():
            nonlocal pipeline
            while True:
                ready = None
                frames = []
                pipe = pipeline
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
                    await ws.send(json.dumps(ready))
                    print(f"[host] 已下发解码参数 {ready['codec']}", flush=True)
                for item in frames:
                    await ws.send(item)
                await asyncio.sleep(0.004)

        pump = asyncio.create_task(pump_frames())

        try:
            async for message in ws:
                if isinstance(message, (bytes, bytearray)):
                    continue
                try:
                    event = json.loads(message)
                except Exception:  # noqa: BLE001
                    continue
                kind = event.get("type")
                print(f"[host] ← {kind}", flush=True)
                if kind == "host_ready":
                    print(f"[host] 设备已上线 deviceId={event.get('deviceId')}", flush=True)
                elif kind == "start":
                    req_fps = int(event.get("fps") or fps)
                    req_bitrate = float(event.get("bitrateMbps") or bitrate_mbps)
                    if pipeline:
                        pipeline.stop()
                    pipeline = CapturePipeline(req_fps, req_bitrate)
                    pipeline.start()
                    print(f"[host] 开始推流 {req_fps}fps {req_bitrate}Mbps", flush=True)
                elif kind == "stop":
                    if pipeline:
                        pipeline.stop()
                        pipeline = None
                    print("[host] 停止推流", flush=True)
                elif kind == "viewer_left":
                    if pipeline:
                        pipeline.stop()
                        pipeline = None
                    print("[host] 控制端断开，暂停推流", flush=True)
                elif kind == "input":
                    payload = event.get("event") or {}
                    now = time.time()
                    last_input_at = now
                    try:
                        apply_input(payload)
                    except Exception as exc:  # noqa: BLE001 - 单个事件失败不该断流
                        print(f"[host] 输入注入失败：{exc}", flush=True)
        finally:
            pump.cancel()
            if pipeline:
                pipeline.stop()


def main() -> int:
    parser = argparse.ArgumentParser(description="IHUI 远程控制 Windows 被控端")
    parser.add_argument("--token", help="access token（不填则读环境变量 IHUI_ACCESS_TOKEN）")
    parser.add_argument("--api", default="http://127.0.0.1:8802", help="API 地址")
    parser.add_argument("--ws", default="ws://127.0.0.1:8802", help="WS 地址")
    parser.add_argument("--fps", type=int, default=60)
    parser.add_argument("--bitrate", type=float, default=20)
    parser.add_argument("--name", default="Windows 桌面")
    parser.add_argument("--device-id", default="windows-desktop")
    args = parser.parse_args()

    token = args.token or __import__("os").environ.get("IHUI_ACCESS_TOKEN", "")
    if not token:
        print("缺少 access token：--token 或 IHUI_ACCESS_TOKEN", file=sys.stderr)
        return 2

    try:
        ws_token = fetch_ws_ticket(args.api, token)
    except (urllib.error.URLError, RuntimeError) as exc:
        print(f"换票失败：{exc}", file=sys.stderr)
        return 1

    w, h, _ox, _oy = virtual_desktop()
    from urllib.parse import quote

    ws_url = (
        f"{args.ws.rstrip('/')}/ws/remote?role=host&token={ws_token}"
        f"&deviceId={quote(args.device_id)}&name={quote(args.name)}"
        f"&platform=windows&width={w}&height={h}"
    )

    try:
        asyncio.run(run(ws_url, args.fps, args.bitrate))
    except KeyboardInterrupt:
        print("\n[host] 已退出", flush=True)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
