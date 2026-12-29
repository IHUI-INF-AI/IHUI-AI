# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

"""远程被控端电源模块（RP-61/RP-62/RP-63）。

协议无关的 Command 层（PowerCommandLayer） + 系统执行器（WindowsPowerExecutor）：
- 默认关闭（IHUI_REMOTE_POWER_MODE=off），必须由安装脚本显式启用 simulate/live；
- 兼容 IHUI_REMOTE_NO_POWER=1 作为最高优先级全局关闭键；
- 所有子进程带 CREATE_NO_WINDOW、参数白名单、绝不使用 shell，也绝不加 /f；
- 不注入/不读取浏览器凭据/不隐藏自身/不下载代码；所有动作仅当前普通用户权限。
"""
from __future__ import annotations

import ctypes
import hashlib
import ipaddress
import json
import os
import re
import socket
import subprocess
import sys
import threading
import time
from dataclasses import dataclass, field
from typing import Callable

CREATE_NO_WINDOW = getattr(subprocess, "CREATE_NO_WINDOW", 0)
POWER_MODES = ("off", "simulate", "live")
DEFAULT_DELAY_SEC = 15
MIN_DELAY_SEC = 5
MAX_DELAY_SEC = 120
SUPPORTED_PROTOCOL_ACTIONS = ("lock", "sleep", "hibernate", "shutdown", "reboot")
_SAFE_TOKEN_RE = re.compile(r"^[A-Za-z0-9_-]{1,128}$")
_MAC_RE = re.compile(r"[^0-9A-Fa-f]")
_VIRTUAL_ADAPTER_HINTS = (
    "warp",
    "vpn",
    "virtual",
    "hyper-v",
    "vethernet",
    "wsl",
    "loopback",
    "bluetooth",
    "tap-",
    "tun",
    "tailscale",
    "zerotier",
    "wireguard",
    "vbox",
    "vmware",
    "docker",
    "npcap",
    "teredo",
    "isatap",
    "6to4",
)

Emit = Callable[[dict], None]


def resolve_power_mode(env: dict | None = None) -> str:
    """默认关闭；旧开关 IHUI_REMOTE_NO_POWER=1 永远优先强制 off。"""
    source = os.environ if env is None else env
    if str(source.get("IHUI_REMOTE_NO_POWER", "")).strip() == "1":
        return "off"
    raw = str(source.get("IHUI_REMOTE_POWER_MODE", "off")).strip().lower()
    return raw if raw in POWER_MODES else "off"


@dataclass
class NetworkInfo:
    adapter: str = ""
    mac: str = ""
    ipv4: str = ""
    subnet_mask: str = ""
    broadcast: str = ""
    lan_id: str = ""
    physical: bool = False
    interfaces: list[dict] = field(default_factory=list)


@dataclass
class SystemPowerInfo:
    sleep_available: bool = False
    hibernation_enabled: bool = False
    session_state: str = "unknown"


def _is_virtual_adapter(name: str) -> bool:
    lower = (name or "").lower()
    return any(hint in lower for hint in _VIRTUAL_ADAPTER_HINTS)


def _mask_from_prefix(prefix: int) -> str:
    bits = max(0, min(32, int(prefix)))
    value = (0xFFFFFFFF << (32 - bits)) & 0xFFFFFFFF if bits else 0
    return ".".join(str((value >> shift) & 0xFF) for shift in (24, 16, 8, 0))


def lan_id_for_network(network: ipaddress.IPv4Network) -> str:
    """只保存哈希后的 LAN 标识，不落明文网段到日志/数据库。"""
    raw = network.with_prefixlen.encode("utf-8")
    return hashlib.sha256(raw).hexdigest()[:32]


def probe_network() -> NetworkInfo:
    """挑选正在联网的有线/物理网卡，计算定向广播与 LAN 哈希；失败不抛异常。"""
    try:
        import psutil  # type: ignore
    except Exception:
        psutil = None  # type: ignore
    if psutil is None:
        return NetworkInfo()
    try:
        local_ip = ""
        try:
            with socket.socket(socket.AF_INET, socket.SOCK_DGRAM) as sock:
                sock.connect(("1.1.1.1", 80))
                local_ip = sock.getsockname()[0]
        except OSError:
            local_ip = ""
        stats = psutil.net_if_stats()
        addrs = psutil.net_if_addrs()
        candidates: list[NetworkInfo] = []
        for name, addr_list in addrs.items():
            if _is_virtual_adapter(name):
                continue
            ipv4 = ""
            netmask = ""
            mac = ""
            for item in addr_list:
                family = getattr(item, "family", None)
                if family == socket.AF_INET:
                    ipv4 = str(item.address or "")
                    netmask = str(item.netmask or "")
                elif family == getattr(psutil, "AF_LINK", -1):
                    mac = normalize_mac(getattr(item, "address", "") or "")
            if not ipv4 or ipv4.startswith("127.") or ipv4.startswith("169.254."):
                continue
            try:
                iface = ipaddress.IPv4Interface(f"{ipv4}/{netmask or '255.255.255.0'}")
            except ValueError:
                continue
            network = iface.network
            info = NetworkInfo(
                adapter=name[:64],
                mac=mac,
                ipv4=ipv4,
                subnet_mask=str(iface.netmask),
                broadcast=str(network.broadcast_address),
                lan_id=lan_id_for_network(network),
                physical=bool(mac) and not _is_virtual_adapter(name),
            )
            candidates.append(info)
        # 汇总所有物理接口，供多网卡 WOL 中继发送魔术包。
        interfaces = [
            {
                "adapter": c.adapter,
                "mac": c.mac,
                "ipv4": c.ipv4,
                "broadcast": c.broadcast,
                "lan_id": c.lan_id,
            }
            for c in candidates
        ]
        if not candidates:
            return NetworkInfo()
        chosen = None
        if local_ip:
            chosen = next((c for c in candidates if c.ipv4 == local_ip), None)
        if chosen is None:
            # 优先已启用、非虚拟、带默认出口特征的接口
            def score(c: NetworkInfo) -> tuple:
                st = stats.get(c.adapter)
                return (1 if getattr(st, "isup", False) else 0, 1 if c.physical else 0)

            chosen = sorted(candidates, key=score, reverse=True)[0]
        chosen.interfaces = interfaces
        return chosen
    except Exception:
        return NetworkInfo()


def normalize_mac(raw: str) -> str:
    clean = _MAC_RE.sub("", str(raw or "")).upper()
    if len(clean) != 12 or clean == "000000000000":
        return ""
    return ":".join(clean[i : i + 2] for i in range(0, 12, 2))


def _run_hidden(argv: list[str], timeout: float = 5.0) -> subprocess.CompletedProcess[bytes] | None:
    try:
        return subprocess.run(
            argv,
            capture_output=True,
            timeout=timeout,
            creationflags=CREATE_NO_WINDOW,
            shell=False,
        )
    except Exception:
        return None


def _decode_output(raw: bytes) -> str:
    for enc in ("utf-8", "gbk", "mbcs"):
        try:
            return raw.decode(enc)
        except Exception:
            continue
    return raw.decode("utf-8", "replace")


def probe_windows_powercfg() -> tuple[bool, bool]:
    """只读探测 powercfg /a：返回 (睡眠可用, 休眠已启用)。"""
    sleep_available = False
    hibernate_enabled = False
    if sys.platform != "win32":
        if sys.platform.startswith("linux"):
            # 有 /sys/power/state 才认为可睡眠；无 systemd 时保守返回 False。
            try:
                with open("/sys/power/state", "r", encoding="utf-8") as fh:
                    state = fh.read()
                sleep_available = "mem" in state.split()
                hibernate_enabled = "disk" in state.split()
            except OSError:
                sleep_available = False
        return sleep_available, hibernate_enabled
    exe = os.path.join(os.environ.get("SystemRoot", r"C:\Windows"), "System32", "powercfg.exe")
    proc = _run_hidden([exe, "/a"])
    if proc is not None:
        text = _decode_output(proc.stdout or b"")
        lines = [line.strip() for line in text.splitlines() if line.strip()]
        for idx, line in enumerate(lines):
            lower = line.lower()
            if "待机" in line or "standby" in lower:
                # “不支持”/“不可用”行不视为可用
                if "不支持" not in line and "不可用" not in line and "not supported" not in lower:
                    sleep_available = True
            if "休眠" in line or "hibernate" in lower:
                if "尚未启用" in line or "未启用" in line or "not enabled" in lower or "disabled" in lower:
                    continue
                if "不支持" in line or "不可用" in line or "not supported" in lower:
                    continue
                hibernate_enabled = True
    # 注册表 HibernateEnabled 是更准确的启用位（只读）
    try:
        import winreg  # type: ignore

        with winreg.OpenKey(
            winreg.HKEY_LOCAL_MACHINE,
            r"SYSTEM\CurrentControlSet\Control\Power",
        ) as key:
            value, _kind = winreg.QueryValueEx(key, "HibernateEnabled")
            if int(value) == 0:
                hibernate_enabled = False
            elif int(value) == 1 and sys.platform == "win32":
                # 注册表开启也要求 powercfg 未明确报“不可用”；保守以两者之一确认
                hibernate_enabled = True
    except Exception:
        pass
    return sleep_available, hibernate_enabled


def probe_session_state() -> str:
    if sys.platform != "win32":
        return "logged_in" if os.environ.get("DISPLAY") else "unknown"
    try:
        user32 = ctypes.windll.user32
        DESKTOP_SWITCHDESKTOP = 0x0100
        handle = user32.OpenInputDesktop(0, False, DESKTOP_SWITCHDESKTOP)
        if handle:
            user32.CloseDesktop(handle)
            return "logged_in"
        # 打不开输入桌面通常意味着当前在锁屏/安全桌面
        return "locked"
    except Exception:
        return "unknown"


def probe_system_power() -> SystemPowerInfo:
    sleep_available, hibernate_enabled = probe_windows_powercfg()
    return SystemPowerInfo(
        sleep_available=sleep_available,
        hibernation_enabled=hibernate_enabled,
        session_state=probe_session_state(),
    )


def build_host_caps(
    mode: str,
    network: NetworkInfo | None = None,
    system: SystemPowerInfo | None = None,
    now_ms: int | None = None,
) -> dict:
    """构造 host_caps 消息载荷（与 @ihui/shared/constants/remote-power 契约一致）。"""
    net = network if network is not None else probe_network()
    sysinfo = system if system is not None else probe_system_power()
    now_value = int(now_ms if now_ms is not None else time.time() * 1000)
    if mode not in POWER_MODES:
        mode = "off"
    actions: list[str] = []
    if mode != "off":
        actions.append("lock")
        if sysinfo.sleep_available:
            actions.append("sleep")
        if sysinfo.hibernation_enabled:
            actions.append("hibernate")
        if sys.platform in ("win32", "linux"):
            actions.extend(["shutdown", "reboot"])
    wol_supported = mode != "off" and bool(net.mac) and bool(net.broadcast)
    return {
        "type": "host_caps",
        "version": 1,
        "powerMode": mode,
        "actions": actions,
        "cancellable": bool(actions),
        "sleepAvailable": bool(sysinfo.sleep_available),
        "hibernationEnabled": bool(sysinfo.hibernation_enabled),
        "sessionState": sysinfo.session_state if sysinfo.session_state in ("logged_in", "locked", "logged_out") else "unknown",
        "wol": {
            "supported": wol_supported,
            "mac": net.mac or None,
            "broadcast": net.broadcast if wol_supported else None,
            "ipv4": net.ipv4 if wol_supported else None,
            "adapter": net.adapter if wol_supported else None,
            "relayEligible": mode != "off" and bool(net.lan_id) and bool(net.broadcast),
            "lanId": net.lan_id if mode != "off" else None,
        },
        "probedAt": now_value,
    }


class WindowsPowerExecutor:
    """系统电源执行器：只做参数白名单内的系统调用，默认测试用 FakeExecutor 替代。"""

    def __init__(self, mode: str, system: SystemPowerInfo | None = None):
        self.mode = mode if mode in POWER_MODES else "off"
        self.system = system or SystemPowerInfo()

    def acquire_shutdown_privilege(self) -> tuple[bool, str]:
        if self.mode == "simulate":
            return True, ""
        if sys.platform != "win32":
            return True, ""
        try:
            advapi32 = ctypes.windll.advapi32
            kernel32 = ctypes.windll.kernel32
            TOKEN_ADJUST_PRIVILEGES = 0x0020
            TOKEN_QUERY = 0x0008
            SE_PRIVILEGE_ENABLED = 0x00000002

            class LUID(ctypes.Structure):
                _fields_ = [("LowPart", ctypes.c_ulong), ("HighPart", ctypes.c_long)]

            class LUID_AND_ATTRIBUTES(ctypes.Structure):
                _fields_ = [("Luid", LUID), ("Attributes", ctypes.c_ulong)]

            class TOKEN_PRIVILEGES(ctypes.Structure):
                _fields_ = [("PrivilegeCount", ctypes.c_ulong), ("Privileges", LUID_AND_ATTRIBUTES * 1)]

            token = ctypes.c_void_p()
            if not advapi32.OpenProcessToken(
                kernel32.GetCurrentProcess(),
                TOKEN_ADJUST_PRIVILEGES | TOKEN_QUERY,
                ctypes.byref(token),
            ):
                return False, "OpenProcessToken 失败"
            try:
                luid = LUID()
                if not advapi32.LookupPrivilegeValueW(None, "SeShutdownPrivilege", ctypes.byref(luid)):
                    return False, "LookupPrivilegeValue 失败"
                tp = TOKEN_PRIVILEGES()
                tp.PrivilegeCount = 1
                tp.Privileges[0].Luid = luid
                tp.Privileges[0].Attributes = SE_PRIVILEGE_ENABLED
                ok = advapi32.AdjustTokenPrivileges(token, False, ctypes.byref(tp), 0, None, None)
                err = kernel32.GetLastError()
                if not ok or err == 1300:  # ERROR_NOT_ALL_ASSIGNED
                    return False, "当前用户没有关机权限（SeShutdownPrivilege）"
                return True, ""
            finally:
                kernel32.CloseHandle(token)
        except Exception as exc:  # noqa: BLE001
            return False, f"获取关机权限失败：{type(exc).__name__}"

    def _shutdown_exe(self) -> str:
        return os.path.join(os.environ.get("SystemRoot", r"C:\Windows"), "System32", "shutdown.exe")

    def abort_system_shutdown(self) -> tuple[bool, str]:
        """倒计时取消时的系统级 /a；本实现只在真正下发系统关机后才可能生效。"""
        if self.mode != "live" or sys.platform != "win32":
            return True, ""
        proc = _run_hidden([self._shutdown_exe(), "/a"], timeout=10)
        if proc is None:
            return False, "无法调用系统 shutdown.exe"
        return proc.returncode == 0, ""

    def execute(self, action: str) -> tuple[bool, str, str]:
        """执行白名单动作，返回 (是否成功, 错误码, 系统消息)。"""
        if action not in SUPPORTED_PROTOCOL_ACTIONS:
            return False, "unsupported_action", "不支持的电源动作"
        if self.mode == "off":
            return False, "power_disabled", "电源能力未开启"
        if self.mode == "simulate":
            return True, "", ""
        if action == "lock":
            try:
                if sys.platform == "win32":
                    ok = bool(ctypes.windll.user32.LockWorkStation())
                else:
                    proc = _run_hidden(["loginctl", "lock-session"], timeout=5)
                    ok = bool(proc and proc.returncode == 0)
                return (True, "", "") if ok else (False, "os_command_failed", "锁定系统失败")
            except Exception as exc:  # noqa: BLE001
                return False, "os_command_failed", f"锁定系统失败：{type(exc).__name__}"
        if action in ("sleep", "hibernate"):
            if action == "sleep" and not self.system.sleep_available:
                return False, "unsupported_action", "系统未启用睡眠（S3）"
            if action == "hibernate" and not self.system.hibernation_enabled:
                return False, "hibernate_not_enabled", "系统尚未启用休眠"
            if sys.platform == "win32":
                try:
                    ok = bool(ctypes.windll.powrprof.SetSuspendState(1 if action == "hibernate" else 0, 1, 0))
                    if ok:
                        return True, "", ""
                    return False, "os_command_failed", "系统拒绝进入睡眠/休眠"
                except Exception as exc:  # noqa: BLE001
                    return False, "os_command_failed", f"睡眠/休眠调用失败：{type(exc).__name__}"
            argv = ["systemctl", "hibernate" if action == "hibernate" else "suspend"]
            proc = _run_hidden(argv, timeout=20)
            if proc and proc.returncode == 0:
                return True, "", ""
            return False, "os_command_failed", "systemctl 进入睡眠/休眠失败"
        # shutdown / reboot：先获取关机权限；绝不含 /f；参数全部白名单
        ok_priv, priv_msg = self.acquire_shutdown_privilege()
        if not ok_priv:
            return False, "privilege_required", priv_msg
        if sys.platform == "win32":
            argv = [self._shutdown_exe(), "/r" if action == "reboot" else "/s", "/t", "0"]
            proc = _run_hidden(argv, timeout=20)
            if proc is None:
                return False, "os_command_failed", "无法调用系统 shutdown.exe"
            if proc.returncode != 0:
                detail = _decode_output(proc.stderr or proc.stdout or b"").strip().splitlines()
                message = f"{detail[0][:140]}（退出码 {proc.returncode}）" if detail else f"shutdown.exe 退出码 {proc.returncode}"
                return False, "os_command_failed", message
            return True, "", ""
        if sys.platform == "linux":
            argv = ["systemctl", "reboot" if action == "reboot" else "poweroff"]
            proc = _run_hidden(argv, timeout=20)
            if proc and proc.returncode == 0:
                return True, "", ""
            return False, "os_command_failed", "systemctl 关机/重启失败"
        return False, "unsupported_action", "当前平台不支持该动作"


class PowerCommandLayer:
    """协议无关的电源命令状态机（单设备互斥、过期/重放校验、倒计时与取消）。"""

    def __init__(
        self,
        mode: str,
        caps: dict,
        executor,
        *,
        min_delay: int = MIN_DELAY_SEC,
        max_delay: int = MAX_DELAY_SEC,
        default_delay: int = DEFAULT_DELAY_SEC,
        time_scale: float = 1.0,
        now_fn: Callable[[], float] | None = None,
    ):
        self.mode = mode if mode in POWER_MODES else "off"
        self.caps = caps or {}
        self.executor = executor
        self.min_delay = min_delay
        self.max_delay = max_delay
        self.default_delay = default_delay
        self.time_scale = max(0.001, float(time_scale))
        self.now_fn = now_fn or time.time
        self._lock = threading.RLock()
        self._pending: dict | None = None
        self._busy = False
        self._seen: dict[str, str] = {}  # requestId -> pending/accepted/cancelled/executing/done/failed
        self._timer: threading.Timer | None = None

    def now_ms(self) -> int:
        return int(self.now_fn() * 1000)

    def is_busy(self) -> bool:
        with self._lock:
            return self._busy

    def pending_request_id(self) -> str:
        with self._lock:
            return str(self._pending.get("requestId") or "") if self._pending else ""

    def close(self) -> None:
        """连接/进程退出时取消内存倒计时，不留下会突然执行的定时器。"""
        with self._lock:
            if self._timer is not None:
                self._timer.cancel()
                self._timer = None
            self._pending = None
            self._busy = False

    def _emit_safe(self, emit: Emit, payload: dict) -> None:
        try:
            emit(payload)
        except Exception:
            pass

    def _reject(self, emit: Emit, request_id: str, error_code: str, message: str = "") -> None:
        payload = {
            "type": "power_ack",
            "requestId": request_id,
            "status": "rejected",
            "errorCode": error_code,
        }
        if message:
            payload["message"] = message[:160]
        self._emit_safe(emit, payload)

    def handle_message(self, event: dict, emit: Emit) -> None:
        kind = str((event or {}).get("type") or "")
        if kind == "power_cmd":
            self._handle_power_cmd(event or {}, emit)
        elif kind == "power_cancel":
            self._handle_power_cancel(event or {}, emit)
        elif kind == "host_caps_probe":
            self._emit_safe(emit, self.caps)

    def _normalize_delay(self, action: str, raw) -> int | None:
        if action == "lock":
            return 0
        if raw is None or raw == "":
            return int(self.default_delay)
        try:
            value = float(raw)
        except (TypeError, ValueError):
            return None
        if value != value:  # NaN
            return None
        return int(max(self.min_delay, min(self.max_delay, round(value))))

    def _handle_power_cmd(self, event: dict, emit: Emit) -> None:
        request_id = event.get("requestId")
        if not isinstance(request_id, str) or not _SAFE_TOKEN_RE.match(request_id):
            self._reject(emit, "", "invalid_request", "requestId 格式不合法")
            return
        request_id = request_id.strip()
        action = str(event.get("action") or "")
        intent_token = event.get("intentToken")
        with self._lock:
            seen = self._seen.get(request_id)
            if seen == "pending":
                pending = self._pending
                if pending and pending.get("requestId") == request_id:
                    self._emit_safe(
                        emit,
                        {
                            "type": "power_ack",
                            "requestId": request_id,
                            "status": "accepted",
                            "action": pending["action"],
                            "delaySec": pending["delaySec"],
                        },
                    )
                    self._emit_safe(
                        emit,
                        {
                            "type": "power_countdown",
                            "requestId": request_id,
                            "remainingSec": self._remaining_sec(pending),
                            "expiresAt": pending["expiresAtMs"],
                        },
                    )
                return
            if seen is not None:
                self._reject(emit, request_id, "intent_used", "重复的 requestId")
                return
            if self._busy:
                self._reject(emit, request_id, "device_busy", "已有电源操作进行中")
                return
            if self.mode == "off":
                self._reject(emit, request_id, "power_disabled", "电源能力未开启")
                return
            if action not in SUPPORTED_PROTOCOL_ACTIONS:
                self._reject(emit, request_id, "unsupported_action", "不支持的电源动作")
                return
            actions = self.caps.get("actions") or []
            if action not in actions:
                code = "hibernate_not_enabled" if action == "hibernate" else "unsupported_action"
                self._reject(emit, request_id, code, "当前系统不支持该电源动作")
                return
            if not isinstance(intent_token, str) or not _SAFE_TOKEN_RE.match(intent_token):
                self._reject(emit, request_id, "intent_invalid", "intentToken 格式不合法")
                return
            expires_at = event.get("expiresAt")
            if not isinstance(expires_at, (int, float)) or int(expires_at) < self.now_ms():
                self._reject(emit, request_id, "intent_expired", "指令已过期")
                return
            delay_sec = self._normalize_delay(action, event.get("delaySec"))
            if delay_sec is None:
                self._reject(emit, request_id, "invalid_request", "delaySec 不合格式")
                return
            now_ms = self.now_ms()
            pending = {
                "requestId": request_id,
                "action": action,
                "delaySec": delay_sec,
                "intentToken": intent_token,
                "receivedAtMs": now_ms,
                "expiresAtMs": now_ms + delay_sec * 1000,
                "deadline": self.now_fn() + max(0.0, delay_sec * self.time_scale),
                "executed": False,
                "cancelled": False,
            }
            self._pending = pending
            self._busy = True
            self._seen[request_id] = "pending"
            self._emit_safe(
                emit,
                {
                    "type": "power_ack",
                    "requestId": request_id,
                    "status": "accepted",
                    "action": action,
                    "delaySec": delay_sec,
                },
            )
            self._emit_safe(
                emit,
                {
                    "type": "power_countdown",
                    "requestId": request_id,
                    "remainingSec": delay_sec,
                    "expiresAt": pending["expiresAtMs"],
                },
            )
            self._schedule_locked(emit)

    def _remaining_sec(self, pending: dict) -> int:
        delta = max(0.0, pending["deadline"] - self.now_fn())
        return int(round(delta / self.time_scale))

    def _schedule_locked(self, emit: Emit) -> None:
        if self._timer is not None:
            self._timer.cancel()
            self._timer = None
        pending = self._pending
        if pending is None:
            return
        remaining_detail = pending["deadline"] - self.now_fn()
        if remaining_detail <= 0:
            self._timer = threading.Timer(0.0, self._execute_from_timer, args=(pending["requestId"], emit))
        else:
            tick = min(self.time_scale, remaining_detail)
            tick = max(0.005, tick)
            self._timer = threading.Timer(tick, self._tick_from_timer, args=(pending["requestId"], emit))
        self._timer.daemon = True
        self._timer.start()

    def _tick_from_timer(self, request_id: str, emit: Emit) -> None:
        with self._lock:
            pending = self._pending
            if pending is None or pending["requestId"] != request_id or pending["cancelled"]:
                return
            if pending["executed"]:
                return
            remaining = pending["deadline"] - self.now_fn()
            if remaining <= 0:
                self._timer = None
                should_execute = True
            else:
                should_execute = False
                self._emit_safe(
                    emit,
                    {
                        "type": "power_countdown",
                        "requestId": request_id,
                        "remainingSec": self._remaining_sec(pending),
                        "expiresAt": pending["expiresAtMs"],
                    },
                )
                self._schedule_locked(emit)
        if should_execute:
            self._execute(request_id, emit)

    def _execute_from_timer(self, request_id: str, emit: Emit) -> None:
        self._execute(request_id, emit)

    def _execute(self, request_id: str, emit: Emit) -> None:
        with self._lock:
            pending = self._pending
            if pending is None or pending["requestId"] != request_id:
                return
            if pending["cancelled"] or pending["executed"]:
                return
            pending["executed"] = True
            self._seen[request_id] = "executing"
            action = pending["action"]
            self._timer = None
        self._emit_safe(emit, {"type": "power_ack", "requestId": request_id, "status": "executing"})
        ok, error_code, message = self.executor.execute(action)
        with self._lock:
            if ok:
                self._seen[request_id] = "done"
                # 关机/重启/睡眠后进程通常被系统挂起或退出；保持 busy 拒绝新指令
                if action == "lock":
                    self._busy = False
                if self._pending and self._pending.get("requestId") == request_id:
                    self._pending = None
            else:
                self._seen[request_id] = "failed"
                self._busy = False
                if self._pending and self._pending.get("requestId") == request_id:
                    self._pending = None
                payload = {
                    "type": "power_ack",
                    "requestId": request_id,
                    "status": "failed",
                    "errorCode": error_code or "os_command_failed",
                }
                if message:
                    payload["message"] = str(message)[:160]
                self._emit_safe(emit, payload)

    def _handle_power_cancel(self, event: dict, emit: Emit) -> None:
        request_id = str(event.get("requestId") or "")
        with self._lock:
            pending = self._pending
            if not request_id or pending is None or pending.get("requestId") != request_id:
                seen = self._seen.get(request_id) if request_id else None
                code = "too_late" if seen in ("executing", "done") else "no_active_request"
                self._reject(emit, request_id, code, "当前没有可取消的倒计时")
                return
            if pending.get("executed"):
                self._reject(emit, request_id, "too_late", "已进入执行阶段")
                return
            if self._timer is not None:
                self._timer.cancel()
                self._timer = None
            pending["cancelled"] = True
            self._pending = None
            self._busy = False
            self._seen[request_id] = "cancelled"
        try:
            self.executor.abort_system_shutdown()
        except Exception:
            pass
        self._emit_safe(emit, {"type": "power_ack", "requestId": request_id, "status": "cancelled"})
        self._emit_safe(emit, {"type": "power_cancelled", "requestId": request_id})


def send_magic_packets(mac_raw: str, broadcast: str = "", mode: str = "off", network: NetworkInfo | None = None) -> dict:
    """向所有可用 IPv4 接口发送标准 WOL 魔术包（UDP 9），返回回执载荷。"""
    mac = normalize_mac(mac_raw)
    if not mac:
        return {"ok": False, "mac": str(mac_raw or ""), "sentInterfaces": [], "error": "invalid_mac"}
    if mode == "off":
        return {"ok": False, "mac": mac, "sentInterfaces": [], "error": "power_disabled"}
    if mode == "simulate":
        net = network if network is not None else probe_network()
        interfaces = [item.get("adapter") or "simulate" for item in (net.interfaces or [])]
        return {"ok": True, "mac": mac, "sentInterfaces": interfaces or ["simulate"], "error": ""}
    if sys.platform != "win32" and sys.platform != "linux":
        return {"ok": False, "mac": mac, "sentInterfaces": [], "error": "unsupported_platform"}
    payload = b"\xff" * 6 + bytes.fromhex(mac.replace(":", "")) * 16
    net = network if network is not None else probe_network()
    interfaces = net.interfaces or []
    if not interfaces and net.ipv4:
        interfaces = [{"adapter": net.adapter, "ipv4": net.ipv4, "broadcast": net.broadcast}]
    targets: list[tuple[str, str]] = []  # (local_ip, broadcast)
    for item in interfaces:
        bcast = str(item.get("broadcast") or "")
        if bcast:
            try:
                ip = ipaddress.IPv4Address(bcast)
                if not ip.is_loopback and not ip.is_unspecified:
                    targets.append((str(item.get("ipv4") or ""), bcast))
            except ValueError:
                pass
    if broadcast:
        try:
            ip = ipaddress.IPv4Address(broadcast)
            if not ip.is_loopback and not ip.is_unspecified:
                targets.append(("", broadcast))
        except ValueError:
            pass
    targets.append(("", "255.255.255.255"))
    sent: list[tuple[str, str]] = []
    errors: list[str] = []
    for local_ip, target in targets:
        sock = None
        try:
            sock = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
            sock.setsockopt(socket.SOL_SOCKET, socket.SO_BROADCAST, 1)
            if local_ip:
                try:
                    sock.bind((local_ip, 0))
                except OSError:
                    pass
            sock.sendto(payload, (target, 9))
            sent.append((local_ip, target))
        except OSError as exc:
            errors.append(type(exc).__name__)
        finally:
            if sock is not None:
                try:
                    sock.close()
                except OSError:
                    pass
    if not sent:
        return {"ok": False, "mac": mac, "sentInterfaces": [], "error": "relay_failed", "detail": ",".join(sorted(set(errors)))[:120]}
    adapter_by_ip = {str(item.get("ipv4") or ""): str(item.get("adapter") or "") for item in interfaces}
    interface_names: list[str] = []
    for local_ip, target in sent:
        name = adapter_by_ip.get(local_ip) or (
            local_ip if local_ip else ("broadcast" if target == "255.255.255.255" else target)
        )
        if name and name not in interface_names:
            interface_names.append(name)
    return {"ok": True, "mac": mac, "sentInterfaces": interface_names, "error": ""}


def dumps(message: dict) -> str:
    return json.dumps(message, ensure_ascii=False, separators=(",", ":"))