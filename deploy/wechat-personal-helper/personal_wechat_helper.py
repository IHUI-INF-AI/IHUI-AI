#!/usr/bin/env python3
# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""IHUI-AI 个人微信只读小助手（2026-12-21 立）。

普通个人微信没有开放「全部群聊 + 转账」接口，所以由用户在已登录个人微信的 Windows
电脑上运行本小助手：
- 只读本机微信 4.x 本地消息库（经同目录 fetch_personal.py，不发言、不点界面、不碰支付）；
- 只上传当天摘要（转账统计 + 群聊候选），不上传原始聊天记录；
- 平台按用户在「总管秘书 · 汇报设置」里配置的时间，通过微信总管私聊推送。

用法：
  python personal_wechat_helper.py bind --api https://www.aizhs.top --token ihui_pw_... --name 李总
  python personal_wechat_helper.py run
  python personal_wechat_helper.py run-once --date 2026-12-21
  python personal_wechat_helper.py status
  python personal_wechat_helper.py unbind
"""
from __future__ import annotations

import argparse
import json
import logging
import logging.handlers
import os
import platform
import subprocess
import sys
import time
import urllib.error
import urllib.parse
import urllib.request
from datetime import datetime, timedelta, timezone
from pathlib import Path
from typing import Any

HELPER_VERSION = "1.2.0"
CN_TZ = timezone(timedelta(hours=8))
DEFAULT_INTERVAL_SECONDS = 600
MIN_INTERVAL_SECONDS = 60
EXPORT_TIMEOUT_SECONDS = 240
KEEPALIVE_TEXT = "[IHUI自动续约]"
KEEPALIVE_DEFAULT_TITLE = "微信ClawBot"
KEEPALIVE_SUCCESS_COOLDOWN_SECONDS = 1800
KEEPALIVE_FAILURE_COOLDOWN_SECONDS = 300
KEEPALIVE_CHECK_SECONDS = 90
AUTO_UPDATE_FAILURE_COOLDOWN_SECONDS = 1800
WATCHDOG_DEFAULT_INTERVAL_SECONDS = 120
WATCHDOG_STALE_SECONDS = 600
CREATE_NO_WINDOW = 0x08000000 if os.name == "nt" else 0
LOG = logging.getLogger("ihui.personal_wechat_helper")


class HelperHttpError(RuntimeError):
    def __init__(self, status: int, message: str) -> None:
        super().__init__(f"平台返回 {status}: {message}")
        self.status = status
        self.message = message


class HelperNetworkError(RuntimeError):
    pass


def _config_dir() -> Path:
    override = os.environ.get("IHUI_PERSONAL_HELPER_HOME", "").strip()
    if override:
        return Path(override)
    base = os.environ.get("APPDATA") or str(Path.home() / ".config")
    return Path(base) / "IHUI" / "personal-wechat-helper"


def _config_path() -> Path:
    return _config_dir() / "config.json"


def _log_path() -> Path:
    return _config_dir() / "helper.log"


def _setup_logging(*, console: bool) -> None:
    _config_dir().mkdir(parents=True, exist_ok=True)
    root = logging.getLogger("ihui.personal_wechat_helper")
    root.setLevel(logging.INFO)
    root.handlers.clear()
    formatter = logging.Formatter("%(asctime)s %(levelname)s %(message)s")
    file_handler = logging.handlers.RotatingFileHandler(
        _log_path(), maxBytes=1_000_000, backupCount=2, encoding="utf-8"
    )
    file_handler.setFormatter(formatter)
    root.addHandler(file_handler)
    if console and sys.stdout is not None and hasattr(sys.stdout, "write"):
        stream = logging.StreamHandler(sys.stderr)
        stream.setFormatter(formatter)
        root.addHandler(stream)


def _load_config() -> dict[str, Any]:
    path = _config_path()
    if not path.exists():
        raise RuntimeError("尚未绑定。请先在平台生成绑定码，再运行 bind 命令。")
    try:
        data = json.loads(path.read_text(encoding="utf-8"))
    except (OSError, ValueError) as exc:
        raise RuntimeError(f"配置文件读取失败: {exc}") from exc
    if not isinstance(data, dict) or not data.get("token") or not data.get("apiBaseUrl"):
        raise RuntimeError("配置文件缺少 token 或 apiBaseUrl，请重新 bind。")
    return data


def _save_config(config: dict[str, Any]) -> None:
    path = _config_path()
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(config, ensure_ascii=False, indent=2), encoding="utf-8")
    try:
        os.chmod(path, 0o600)
    except OSError:
        pass


def _normalize_api_base(value: str) -> str:
    base = str(value or "").strip().rstrip("/")
    if not base.startswith(("http://", "https://")):
        raise RuntimeError("--api 必须以 http:// 或 https:// 开头，例如 https://www.aizhs.top")
    return base


def _mask_token(token: str) -> str:
    return f"{token[:12]}…{token[-6:]}" if len(token) > 24 else "***"


def _request_json(
    method: str,
    url: str,
    *,
    token: str,
    payload: dict[str, Any] | None = None,
    owner_name: str = "",
    timeout: int = 30,
) -> dict[str, Any]:
    data = json.dumps(payload, ensure_ascii=False).encode("utf-8") if payload is not None else None
    headers = {
        "Accept": "application/json",
        # Cloudflare 会拦截 Python-urllib 默认 UA（Error 1010），必须显式标识为 IHUI 小助手。
        "User-Agent": f"IHUI-PersonalWechatHelper/{HELPER_VERSION}",
        "X-Personal-Wechat-Token": token,
        "X-Helper-Version": HELPER_VERSION,
    }
    if owner_name:
        headers["X-Personal-Owner-Name"] = urllib.parse.quote(owner_name, safe="")
    if data is not None:
        headers["Content-Type"] = "application/json; charset=utf-8"
    request = urllib.request.Request(url, data=data, headers=headers, method=method)
    try:
        with urllib.request.urlopen(request, timeout=timeout) as response:
            raw = response.read().decode("utf-8", errors="replace")
    except urllib.error.HTTPError as exc:
        body = exc.read().decode("utf-8", errors="replace")
        message = f"HTTP {exc.code}"
        try:
            parsed = json.loads(body)
            if isinstance(parsed, dict):
                message = str(parsed.get("error") or parsed.get("message") or message)
        except ValueError:
            if body.strip():
                message = body.strip()[:200]
        raise HelperHttpError(exc.code, message) from exc
    except (urllib.error.URLError, TimeoutError, OSError) as exc:
        raise HelperNetworkError(f"连接平台失败: {exc}") from exc
    try:
        parsed = json.loads(raw)
    except ValueError as exc:
        raise HelperNetworkError(f"平台返回不是 JSON: {raw[:200]}") from exc
    # 平台统一响应包装是 {code:0, message:'success', data}；同时兼容旧式 {success:true,data}。
    ok = isinstance(parsed, dict) and (parsed.get("success") is True or parsed.get("code") == 0)
    if not ok:
        message = "未知响应"
        if isinstance(parsed, dict):
            message = str(parsed.get("error") or parsed.get("message") or message)
        else:
            message = raw[:200]
        raise HelperNetworkError(f"平台返回失败: {message}")
    result = parsed.get("data")
    return result if isinstance(result, dict) else {}


def _now_iso() -> str:
    return datetime.now(CN_TZ).isoformat(timespec="seconds")


def collect_telemetry(config: dict[str, Any]) -> dict[str, Any]:
    """上报给平台的状态摘要：不含任何聊天内容、wxid 或绑定码。"""
    data: dict[str, Any] = {
        "helperVersion": HELPER_VERSION,
        "host": (platform.node() or "")[:80],
    }
    for key in ("lastUploadAt", "lastUploadDate", "lastKeepaliveAt"):
        value = config.get(key)
        if isinstance(value, str) and value.strip():
            data[key] = value.strip()[:64]
    if "lastKeepaliveOk" in config:
        data["lastKeepaliveOk"] = bool(config.get("lastKeepaliveOk"))
    err = config.get("lastKeepaliveError")
    data["lastKeepaliveError"] = err.strip()[:300] if isinstance(err, str) and err.strip() else None
    last_error = config.get("lastError")
    if isinstance(last_error, str) and last_error.strip():
        data["lastError"] = last_error.strip()[:300]
        last_error_at = config.get("lastErrorAt")
        data["lastErrorAt"] = (
            last_error_at.strip()[:64] if isinstance(last_error_at, str) and last_error_at.strip() else None
        )
    else:
        # 显式带 null：本地恢复后让平台清掉旧报错，避免连接器页一直挂着历史失败提示。
        data["lastError"] = None
        data["lastErrorAt"] = None
    return data


def ping_platform(api_base: str, token: str, telemetry: dict[str, Any] | None = None) -> dict[str, Any]:
    path = f"{api_base}/api/wechat-hub/personal-secretary/helper/ping"
    if telemetry is None:
        return _request_json("GET", path, token=token)
    try:
        return _request_json("POST", path, token=token, payload=telemetry)
    except HelperHttpError as exc:
        # 平台尚未升级到 1.2.0（无 POST 路由）或旧版 CSRF 未放行时，退回旧版 GET 心跳，
        # 避免遥测上报失败被主循环误判成绑定码失效而停掉小助手。
        if exc.status not in (403, 404, 405):
            raise
        return _request_json("GET", path, token=token)


def _record_helper_error(config: dict[str, Any], message: str) -> None:
    config["lastError"] = str(message)[:300]
    config["lastErrorAt"] = _now_iso()
    try:
        _save_config(config)
    except OSError:
        pass


def _clear_helper_error(config: dict[str, Any]) -> None:
    changed = False
    for key in ("lastError", "lastErrorAt"):
        if key in config:
            config.pop(key, None)
            changed = True
    if changed:
        try:
            _save_config(config)
        except OSError:
            pass


def _find_fetch_script() -> Path:
    env_path = os.environ.get("PERSONAL_WECHAT_FETCH_SCRIPT", "").strip()
    candidates = [
        Path(env_path) if env_path else None,
        Path(__file__).resolve().with_name("fetch_personal.py"),
        Path(__file__).resolve().parent.parent / "wechat-db-sidecar" / "fetch_personal.py",
    ]
    for candidate in candidates:
        if candidate and candidate.exists():
            return candidate
    raise RuntimeError(
        "找不到 fetch_personal.py。请重新运行平台安装脚本，或设置 PERSONAL_WECHAT_FETCH_SCRIPT。"
    )


def _exporter_python() -> str:
    configured = os.environ.get("PERSONAL_WECHAT_PYTHON", "").strip()
    if configured and Path(configured).exists():
        return configured
    current = Path(sys.executable)
    sibling = current.with_name("python.exe")
    if sibling.exists():
        return str(sibling)
    return str(current)


def export_daily(date_label: str) -> dict[str, Any]:
    script = _find_fetch_script()
    cmd = [
        _exporter_python(),
        "-X",
        "utf8",
        str(script),
        "--kind",
        "daily",
        "--date",
        date_label,
    ]
    env = os.environ.copy()
    env.setdefault("PYTHONIOENCODING", "utf-8")
    try:
        proc = subprocess.run(
            cmd,
            capture_output=True,
            text=True,
            encoding="utf-8",
            errors="replace",
            timeout=EXPORT_TIMEOUT_SECONDS,
            env=env,
            creationflags=CREATE_NO_WINDOW,
        )
    except subprocess.TimeoutExpired as exc:
        raise RuntimeError(f"本机微信导出超时（>{EXPORT_TIMEOUT_SECONDS}s）") from exc
    stdout = (proc.stdout or "").strip()
    payload: dict[str, Any] | None = None
    for line in reversed(stdout.splitlines()):
        line = line.strip()
        if line.startswith("{") and line.endswith("}"):
            try:
                payload = json.loads(line)
                break
            except ValueError:
                continue
    if payload is None:
        err_tail = (proc.stderr or "").strip()[-300:]
        raise RuntimeError(
            f"导出器没有返回 JSON（exit={proc.returncode}）{('：' + err_tail) if err_tail else ''}"
        )
    if proc.returncode != 0 or not payload.get("ok"):
        raise RuntimeError(str(payload.get("reason") or f"导出失败 exit={proc.returncode}"))
    return payload


def _find_keepalive_script() -> Path:
    env_path = os.environ.get("PERSONAL_WECHAT_KEEPALIVE_SCRIPT", "").strip()
    candidates = [
        Path(env_path) if env_path else None,
        Path(__file__).resolve().with_name("wechat-ocr.ps1"),
        Path(__file__).resolve().parent.parent / "wechat-bridge" / "tools" / "wechat-ocr.ps1",
        Path(r"C:\IHUI-AI\deploy\wechat-bridge\tools\wechat-ocr.ps1"),
    ]
    for candidate in candidates:
        if candidate and candidate.exists():
            return candidate
    raise RuntimeError("找不到 wechat-ocr.ps1，无法自动续约；请重新运行平台安装脚本。")


def _windows_powershell() -> str:
    configured = os.environ.get("IHUI_WINDOWS_POWERSHELL", "").strip()
    if configured and Path(configured).exists():
        return configured
    default = Path(r"C:\Windows\System32\WindowsPowerShell\v1.0\powershell.exe")
    if default.exists():
        return str(default)
    raise RuntimeError("找不到 Windows PowerShell 5.1，无法自动续约。")


def send_wechat_keepalive(title: str) -> dict[str, Any]:
    """在本机已登录的微信里，向总管会话发送一条固定续约心跳。

    只发送固定文本 KEEPALIVE_TEXT，不读取、不转发任何聊天内容；用户正在操作电脑或输入框有草稿时自动跳过。
    """
    script = _find_keepalive_script()
    ps = _windows_powershell()
    cmd = [
        ps,
        "-NoProfile",
        "-ExecutionPolicy",
        "Bypass",
        "-File",
        str(script),
        "-Mode",
        "send",
        "-Title",
        title,
        "-Text",
        KEEPALIVE_TEXT,
        "-AutoShow",
    ]
    try:
        proc = subprocess.run(
            cmd,
            capture_output=True,
            text=True,
            encoding="utf-8",
            errors="replace",
            timeout=60,
            creationflags=CREATE_NO_WINDOW,
        )
    except subprocess.TimeoutExpired as exc:
        raise RuntimeError("自动续约超时（>60s）") from exc
    output = (proc.stdout or "").strip()
    payload: dict[str, Any] | None = None
    for line in reversed(output.splitlines()):
        line = line.strip()
        if line.startswith("{") and line.endswith("}"):
            try:
                payload = json.loads(line)
                break
            except ValueError:
                continue
    if payload is None:
        tail = (proc.stderr or "").strip()[-200:]
        raise RuntimeError(f"续约脚本没有返回 JSON（exit={proc.returncode}）{('：' + tail) if tail else ''}")
    if not payload.get("ok"):
        reason = str(payload.get("reason") or f"exit={proc.returncode}")
        detail = str(payload.get("detail") or "")
        raise RuntimeError(f"{reason}{('：' + detail) if detail else ''}")
    return payload


def _version_tuple(value: Any) -> tuple[int, int, int] | None:
    if not isinstance(value, str):
        return None
    raw = value.strip().lstrip("vV")
    parts = raw.split(".")
    if len(parts) != 3 or not all(part.isdigit() for part in parts):
        return None
    major, minor, patch = (int(part) for part in parts)
    return major, minor, patch


def is_helper_outdated(current: str, latest: Any) -> bool:
    latest_tuple = _version_tuple(latest)
    if latest_tuple is None:
        return False
    current_tuple = _version_tuple(current) or (0, 0, 0)
    return current_tuple < latest_tuple


def _helper_script_path() -> Path:
    return Path(__file__).resolve()


def _download_helper_source(api_base: str, token: str) -> str:
    url = f"{api_base}/api/wechat-hub/personal-secretary/helper/files/personal_wechat_helper.py"
    request = urllib.request.Request(
        url,
        headers={
            "Accept": "text/plain",
            "User-Agent": f"IHUI-PersonalWechatHelper/{HELPER_VERSION}",
            "X-Personal-Wechat-Token": token,
            "X-Helper-Version": HELPER_VERSION,
        },
        method="GET",
    )
    try:
        with urllib.request.urlopen(request, timeout=30) as response:
            raw = response.read(600_000)
    except urllib.error.HTTPError as exc:
        raise HelperHttpError(exc.code, f"下载新版本失败 HTTP {exc.code}") from exc
    except (urllib.error.URLError, TimeoutError, OSError) as exc:
        raise HelperNetworkError(f"下载新版本失败: {exc}") from exc
    return raw.decode("utf-8", errors="strict")


def maybe_auto_update(config: dict[str, Any], info: dict[str, Any]) -> bool:
    """平台版本更新时自动下载并原地重启；同一版本失败后冷却 30 分钟再试。"""
    if os.environ.get("IHUI_PERSONAL_AUTO_UPDATE", "1").strip().lower() in ("0", "off", "false", "no"):
        return False
    latest = info.get("latestVersion")
    outdated = bool(info.get("helperOutdated")) or is_helper_outdated(HELPER_VERSION, latest)
    if not outdated or _version_tuple(latest) is None:
        return False
    attempt_raw = str(config.get("lastAutoUpdateAttemptAt") or "").strip()
    if attempt_raw:
        try:
            elapsed = (datetime.now(CN_TZ) - datetime.fromisoformat(attempt_raw)).total_seconds()
            if 0 <= elapsed < AUTO_UPDATE_FAILURE_COOLDOWN_SECONDS:
                return False
        except ValueError:
            pass
    api_base = _normalize_api_base(config["apiBaseUrl"])
    token = str(config["token"])
    config["lastAutoUpdateAttemptAt"] = _now_iso()
    try:
        _save_config(config)
    except OSError:
        pass
    try:
        source = _download_helper_source(api_base, token)
        expected_line = f'HELPER_VERSION = "{latest}"'
        if expected_line not in source or "def main(" not in source:
            raise RuntimeError("新版本文件校验未通过（缺少版本号或主入口）")
        helper_path = _helper_script_path()
        temp_path = helper_path.with_name(helper_path.name + ".new")
        temp_path.write_text(source, encoding="utf-8")
        os.replace(temp_path, helper_path)
        config["helperVersion"] = str(latest)
        config.pop("lastAutoUpdateError", None)
        try:
            _save_config(config)
        except OSError:
            pass
        LOG.info("小助手已自动更新到 %s，正在重启", latest)
        os.execv(sys.executable, [sys.executable, str(helper_path), *sys.argv[1:]])
        return True
    except Exception as exc:  # noqa: BLE001 -- 自动更新失败不能影响主循环
        config["lastAutoUpdateError"] = str(exc)[:300]
        try:
            _save_config(config)
        except OSError:
            pass
        LOG.warning("小助手自动更新到 %s 失败（将继续使用 %s）：%s", latest, HELPER_VERSION, exc)
        return False


def maybe_keepalive(config: dict[str, Any]) -> bool:
    """向平台确认是否需要自动续约；需要时在本机微信向总管会话发固定心跳。

    返回 True 表示本次确实发送成功。网络/平台异常向上抛，由运行循环记录。
    """
    if os.environ.get("IHUI_PERSONAL_KEEPALIVE", "1").strip().lower() in ("0", "off", "false", "no"):
        return False
    api_base = _normalize_api_base(config["apiBaseUrl"])
    token = str(config["token"])
    info = ping_platform(api_base, token, collect_telemetry(config))
    if maybe_auto_update(config, info):
        return False
    if not info.get("keepaliveNeeded"):
        # 即使平台上下文仍新鲜，也把本机配置里的版本号对齐到当前脚本，避免升级后本地状态仍显示旧版本。
        if config.get("helperVersion") != HELPER_VERSION:
            config["helperVersion"] = HELPER_VERSION
            try:
                _save_config(config)
            except OSError:
                pass
        return False
    reason = str(info.get("keepaliveReason") or "keepalive")
    title = str(info.get("keepaliveChatTitle") or KEEPALIVE_DEFAULT_TITLE)
    last_raw = str(config.get("lastKeepaliveAt") or "").strip()
    last_ok = bool(config.get("lastKeepaliveOk"))
    if last_raw:
        try:
            last = datetime.fromisoformat(last_raw)
            elapsed = (datetime.now(CN_TZ) - last).total_seconds()
            cooldown = KEEPALIVE_SUCCESS_COOLDOWN_SECONDS if last_ok else KEEPALIVE_FAILURE_COOLDOWN_SECONDS
            if elapsed < cooldown:
                return False
        except ValueError:
            pass
    now = datetime.now(CN_TZ)
    try:
        payload = send_wechat_keepalive(title)
    except Exception as exc:  # noqa: BLE001 -- 记录失败原因，下一轮再试
        config["lastKeepaliveAt"] = now.isoformat()
        config["lastKeepaliveOk"] = False
        config["lastKeepaliveError"] = str(exc)[:300]
        config["helperVersion"] = HELPER_VERSION
        _save_config(config)
        LOG.warning("自动续约未完成（%s）：%s；平台需要时会自动重试", reason, exc)
        return False
    config["lastKeepaliveAt"] = now.isoformat()
    config["lastKeepaliveOk"] = True
    config.pop("lastKeepaliveError", None)
    config["helperVersion"] = HELPER_VERSION
    _save_config(config)
    LOG.info("已自动续约：在微信会话「%s」发送固定心跳，刷新总管主动推送上下文", title)
    return bool(payload.get("sent"))


def _today_label() -> str:
    return datetime.now(CN_TZ).strftime("%Y-%m-%d")


def upload_once(config: dict[str, Any], *, date_label: str | None = None) -> dict[str, Any]:
    label = date_label or _today_label()
    api_base = _normalize_api_base(config["apiBaseUrl"])
    token = str(config["token"])
    owner_name = str(config.get("ownerName") or "")
    try:
        exported = export_daily(label)
        # 只上传摘要字段：不上传 self wxid、窗口、扫描统计，也不上传原始数据库。
        payload = {
            "ok": True,
            "date": label,
            "generatedAt": exported.get("generatedAt") or int(time.time()),
            "transfers": exported.get("transfers") or {},
            "groups": exported.get("groups") or {},
        }
        result = _request_json(
            "POST",
            f"{api_base}/api/wechat-hub/personal-secretary/report",
            token=token,
            payload=payload,
            owner_name=owner_name,
            timeout=45,
        )
    except Exception as exc:  # noqa: BLE001 -- 记录最近一次报错供连接器页显示，再交给主循环重试
        _record_helper_error(config, str(exc))
        raise
    config["lastUploadAt"] = _now_iso()
    config["lastUploadDate"] = label
    config["helperVersion"] = HELPER_VERSION
    for key in ("lastError", "lastErrorAt"):
        config.pop(key, None)
    try:
        _save_config(config)
    except OSError:
        pass
    transfers = payload["transfers"] if isinstance(payload["transfers"], dict) else {}
    in_count = int((transfers.get("inboundTotals") or {}).get("count") or 0)
    out_count = int((transfers.get("outboundTotals") or {}).get("count") or 0)
    groups = payload["groups"] if isinstance(payload["groups"], dict) else {}
    LOG.info(
        "已上传 %s 摘要：收到 %d 笔、发出 %d 笔、候选群 %d 个",
        label,
        in_count,
        out_count,
        len(groups.get("items") or []),
    )
    return result


def cmd_bind(args: argparse.Namespace) -> int:
    api_base = _normalize_api_base(args.api)
    token = str(args.token or "").strip()
    if not token.startswith("ihui_pw_"):
        raise RuntimeError("绑定码应以 ihui_pw_ 开头，请从平台连接器页复制完整绑定码。")
    info = ping_platform(api_base, token)
    owner_name = str(args.name or info.get("ownerName") or "").strip()
    interval = max(MIN_INTERVAL_SECONDS, int(args.interval or DEFAULT_INTERVAL_SECONDS))
    config = {
        "version": 1,
        "apiBaseUrl": api_base,
        "token": token,
        "ownerName": owner_name,
        "intervalSeconds": interval,
        "boundAt": datetime.now(CN_TZ).isoformat(),
        "helperVersion": HELPER_VERSION,
    }
    _save_config(config)
    print(
        json.dumps(
            {
                "ok": True,
                "apiBaseUrl": api_base,
                "tokenPreview": _mask_token(token),
                "ownerName": owner_name or None,
                "pushTime": info.get("pushTime"),
                "intervalSeconds": interval,
                "configPath": str(_config_path()),
            },
            ensure_ascii=False,
        )
    )
    return 0


def cmd_status(args: argparse.Namespace) -> int:
    config = _load_config()
    info = ping_platform(_normalize_api_base(config["apiBaseUrl"]), str(config["token"]))
    print(
        json.dumps(
            {
                "ok": True,
                "apiBaseUrl": config["apiBaseUrl"],
                "tokenPreview": _mask_token(str(config["token"])),
                "ownerName": config.get("ownerName") or info.get("ownerName") or None,
                "pushTime": info.get("pushTime"),
                "lastUploadDate": info.get("lastUploadDate"),
                "keepaliveNeeded": bool(info.get("keepaliveNeeded")),
                "keepaliveReason": info.get("keepaliveReason"),
                "helperVersion": HELPER_VERSION,
                "latestVersion": info.get("latestVersion"),
                "helperOutdated": bool(info.get("helperOutdated")),
                "configPath": str(_config_path()),
                "logPath": str(_log_path()),
            },
            ensure_ascii=False,
        )
    )
    return 0


def cmd_unbind(args: argparse.Namespace) -> int:
    path = _config_path()
    if path.exists():
        path.unlink()
    print(json.dumps({"ok": True, "removed": str(path)}, ensure_ascii=False))
    return 0


def cmd_run_once(args: argparse.Namespace) -> int:
    config = _load_config()
    try:
        maybe_keepalive(config)
    except Exception as exc:  # noqa: BLE001 -- 续约失败不阻断摘要上传
        LOG.warning("自动续约检查失败（忽略，继续上传摘要）：%s", exc)
    result = upload_once(config, date_label=args.date or None)
    print(json.dumps(result, ensure_ascii=False))
    return 0


def _acquire_single_instance() -> Any:
    """避免开机自启与手动 run 同时跑两份；拿不到锁返回 None。"""
    path = _config_dir() / "helper.lock"
    path.parent.mkdir(parents=True, exist_ok=True)
    handle = open(path, "a+b")
    try:
        if os.name == "nt":
            import msvcrt  # noqa: PLC0415

            handle.seek(0)
            msvcrt.locking(handle.fileno(), msvcrt.LK_NBLCK, 1)
        else:
            import fcntl  # noqa: PLC0415

            fcntl.flock(handle.fileno(), fcntl.LOCK_EX | fcntl.LOCK_NB)
    except OSError:
        handle.close()
        return None
    return handle


def _safe_keepalive(config: dict[str, Any]) -> None:
    try:
        maybe_keepalive(config)
    except HelperHttpError:
        raise
    except Exception as exc:  # noqa: BLE001 -- 续约失败只记录，不打断摘要上传
        LOG.warning("自动续约检查失败：%s", exc)


def cmd_run(args: argparse.Namespace) -> int:
    lock = _acquire_single_instance()
    if lock is None:
        LOG.info("已有小助手实例在运行，本次退出")
        return 0
    try:
        config = _load_config()
        interval = max(
            MIN_INTERVAL_SECONDS,
            int(args.interval or config.get("intervalSeconds") or DEFAULT_INTERVAL_SECONDS),
        )
        LOG.info(
            "小助手启动：api=%s owner=%s 每 %d 秒上传一次当天摘要，自动续约每 %d 秒检查一次",
            config.get("apiBaseUrl"),
            config.get("ownerName") or "未设置",
            interval,
            KEEPALIVE_CHECK_SECONDS,
        )
        next_upload = 0.0
        next_keepalive = 0.0
        pid_path = _config_dir() / "helper.pid"
        try:
            pid_path.parent.mkdir(parents=True, exist_ok=True)
            pid_path.write_text(str(os.getpid()), encoding="utf-8")
        except OSError:
            pass
        try:
            while True:
                now = time.monotonic()
                try:
                    config = _load_config()
                    config["lastLoopAt"] = _now_iso()
                    config["helperVersion"] = HELPER_VERSION
                    try:
                        _save_config(config)
                    except OSError:
                        pass
                    if now >= next_keepalive:
                        next_keepalive = now + KEEPALIVE_CHECK_SECONDS
                        _safe_keepalive(config)
                    if now >= next_upload:
                        upload_once(config)
                        next_upload = time.monotonic() + interval
                except HelperHttpError as exc:
                    if exc.status in (401, 403):
                        LOG.error("绑定码无效或已被撤销，小助手停止；请重新生成绑定码并 bind：%s", exc)
                        return 3
                    LOG.warning("上传失败，60 秒后重试：%s", exc)
                    next_upload = time.monotonic() + 60
                except HelperNetworkError as exc:
                    LOG.warning("网络异常，60 秒后重试：%s", exc)
                    next_upload = time.monotonic() + 60
                    next_keepalive = time.monotonic() + 30
                except Exception as exc:  # noqa: BLE001 -- 单次失败不退出守护循环
                    LOG.warning("本轮上传失败，60 秒后重试：%s", exc)
                    next_upload = time.monotonic() + 60
                time.sleep(15)
        finally:
            try:
                if pid_path.exists() and pid_path.read_text(encoding="utf-8").strip() == str(os.getpid()):
                    pid_path.unlink()
            except OSError:
                pass
    finally:
        try:
            lock.close()
        except OSError:
            pass


def _pythonw_executable() -> str:
    current = Path(sys.executable).resolve()
    if current.name.lower() == "pythonw.exe":
        return str(current)
    candidate = current.with_name("pythonw.exe")
    return str(candidate) if candidate.exists() else str(current)


def _launch_helper_run() -> None:
    helper_path = _helper_script_path()
    subprocess.Popen(
        [_pythonw_executable(), str(helper_path), "run"],
        cwd=str(helper_path.parent),
        stdin=subprocess.DEVNULL,
        stdout=subprocess.DEVNULL,
        stderr=subprocess.DEVNULL,
        creationflags=CREATE_NO_WINDOW,
        close_fds=True,
    )


def _heartbeat_stale() -> bool:
    try:
        config = _load_config()
    except Exception:  # noqa: BLE001
        return False
    raw = config.get("lastLoopAt")
    if not isinstance(raw, str) or not raw.strip():
        return False
    try:
        elapsed = (datetime.now(CN_TZ) - datetime.fromisoformat(raw.strip())).total_seconds()
    except ValueError:
        return False
    return elapsed > WATCHDOG_STALE_SECONDS


def _kill_stale_helper() -> None:
    pid_path = _config_dir() / "helper.pid"
    try:
        pid = int(pid_path.read_text(encoding="utf-8").strip())
    except (OSError, ValueError):
        return
    if pid <= 0 or pid == os.getpid():
        return
    LOG.warning("小助手心跳超过 %d 秒未更新，尝试结束卡死进程 PID=%d", WATCHDOG_STALE_SECONDS, pid)
    try:
        if os.name == "nt":
            subprocess.run(
                ["taskkill", "/PID", str(pid), "/F"],
                capture_output=True,
                timeout=15,
                creationflags=CREATE_NO_WINDOW,
            )
        else:
            os.kill(pid, 9)
    except Exception as exc:  # noqa: BLE001
        LOG.warning("结束卡死小助手失败：%s", exc)
    time.sleep(2)


def watchdog_check_once() -> bool:
    """小助手进程不在运行（单实例锁空闲）时静默拉起；进程卡死时结束后再拉起。"""
    if not _config_path().exists():
        return False
    lock = _acquire_single_instance()
    if lock is None:
        if not _heartbeat_stale():
            return False
        _kill_stale_helper()
        lock = _acquire_single_instance()
        if lock is None:
            return False
    try:
        lock.close()
    except OSError:
        pass
    _launch_helper_run()
    return True


def cmd_watchdog(args: argparse.Namespace) -> int:
    interval = max(
        15,
        int(args.interval or os.environ.get("IHUI_PERSONAL_WATCHDOG_INTERVAL") or WATCHDOG_DEFAULT_INTERVAL_SECONDS),
    )
    LOG.info("小助手看门狗启动：每 %d 秒检查一次进程是否存活", interval)
    logged_unbound = False
    while True:
        try:
            if not _config_path().exists():
                if not logged_unbound:
                    LOG.info("尚未绑定，看门狗等待绑定后再拉起小助手")
                    logged_unbound = True
            else:
                logged_unbound = False
                if watchdog_check_once():
                    LOG.warning("检测到小助手未运行，已自动拉起")
        except Exception as exc:  # noqa: BLE001 -- 看门狗不能因单次检查失败退出
            LOG.warning("看门狗检查失败：%s", exc)
        time.sleep(interval)


def build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(description="IHUI-AI 个人微信只读小助手")
    sub = parser.add_subparsers(dest="command", required=True)

    bind = sub.add_parser("bind", help="用平台绑定码绑定本机小助手")
    bind.add_argument("--api", required=True, help="平台地址，例如 https://www.aizhs.top")
    bind.add_argument("--token", required=True, help="平台生成的绑定码（只显示一次）")
    bind.add_argument("--name", default="", help="报告里希望总管对你的称呼（可选）")
    bind.add_argument("--interval", type=int, default=DEFAULT_INTERVAL_SECONDS)
    bind.set_defaults(func=cmd_bind)

    status = sub.add_parser("status", help="查看绑定状态")
    status.set_defaults(func=cmd_status)

    unbind = sub.add_parser("unbind", help="删除本机配置")
    unbind.set_defaults(func=cmd_unbind)

    once = sub.add_parser("run-once", help="立即导出并上传一次摘要")
    once.add_argument("--date", default="", help="东八区日期 YYYY-MM-DD，默认今天")
    once.set_defaults(func=cmd_run_once)

    run = sub.add_parser("run", help="常驻运行：启动时立即上传，之后定时上传")
    run.add_argument("--interval", type=int, default=0)
    run.set_defaults(func=cmd_run)

    watchdog = sub.add_parser("watchdog", help="看门狗：定时检查小助手是否存活，掉线自动拉起")
    watchdog.add_argument("--interval", type=int, default=0)
    watchdog.set_defaults(func=cmd_watchdog)
    return parser


def main(argv: list[str] | None = None) -> int:
    parser = build_parser()
    args = parser.parse_args(argv)
    _setup_logging(console=args.command != "run")
    try:
        return int(args.func(args))
    except Exception as exc:  # noqa: BLE001
        LOG.error("%s", exc)
        if sys.stderr is not None and hasattr(sys.stderr, "write"):
            print(json.dumps({"ok": False, "error": str(exc)}, ensure_ascii=False), file=sys.stderr)
        return 1


if __name__ == "__main__":
    sys.exit(main())
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
