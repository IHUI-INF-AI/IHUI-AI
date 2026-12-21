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
import subprocess
import sys
import time
import urllib.error
import urllib.parse
import urllib.request
from datetime import datetime, timedelta, timezone
from pathlib import Path
from typing import Any

HELPER_VERSION = "1.1.0"
CN_TZ = timezone(timedelta(hours=8))
DEFAULT_INTERVAL_SECONDS = 600
MIN_INTERVAL_SECONDS = 60
EXPORT_TIMEOUT_SECONDS = 240
KEEPALIVE_TEXT = "[IHUI自动续约]"
KEEPALIVE_DEFAULT_TITLE = "微信ClawBot"
KEEPALIVE_SUCCESS_COOLDOWN_SECONDS = 1800
KEEPALIVE_FAILURE_COOLDOWN_SECONDS = 300
KEEPALIVE_CHECK_SECONDS = 90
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


def ping_platform(api_base: str, token: str) -> dict[str, Any]:
    return _request_json(
        "GET",
        f"{api_base}/api/wechat-hub/personal-secretary/helper/ping",
        token=token,
    )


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


def maybe_keepalive(config: dict[str, Any]) -> bool:
    """向平台确认是否需要自动续约；需要时在本机微信向总管会话发固定心跳。

    返回 True 表示本次确实发送成功。网络/平台异常向上抛，由运行循环记录。
    """
    if os.environ.get("IHUI_PERSONAL_KEEPALIVE", "1").strip().lower() in ("0", "off", "false", "no"):
        return False
    api_base = _normalize_api_base(config["apiBaseUrl"])
    token = str(config["token"])
    info = ping_platform(api_base, token)
    if not info.get("keepaliveNeeded"):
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
        while True:
            now = time.monotonic()
            try:
                config = _load_config()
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
            lock.close()
        except OSError:
            pass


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
