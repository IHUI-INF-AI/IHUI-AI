# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""豆包「网页内发起」写腿（2026-12-07 立，替代桌面客户端写腿）。

背景（2026-12-07 实测）：
- 裸 HTTP / 页面裸 fetch 调 `/alice/ug/campaign/landing/checkin` 恒 710010702；
- 桌面客户端 `f6O` 模块只在 `Doubao.exe` bundle 里，网页 `/chat/` 没有；
- 网页 `/pc/agent-explore` 会加载 `incentiveTaskUgCampaignApiService`
  （页面 rspack 模块），其 `DailyCheckIn` 由页面请求层补 msToken/a_bogus；
- 用服务端无头 Chromium 打开该页面并注入号池 cookie，`DailyCheckIn` 返回
  code=0、reward 400、checked_in=true（2026-12-07 实弹）。

本模块只负责调用 `scripts/doubao-web-checkin.mjs`，不启动豆包客户端、不读取
用户 Chrome 配置；脚本每次使用临时 user-data-dir，退出即删。对外契约与其它
平台一致：返回 {ok, status, action, code, message, ...} 子集。
"""

from __future__ import annotations

import asyncio
import json
import os
import shutil
import subprocess
import tempfile
from pathlib import Path
from typing import Any, Final

from app.core.logging import get_logger

logger = get_logger(__name__)

_REPO_NODE_SCRIPT: Final = Path(__file__).resolve().parents[4] / "scripts" / "doubao-web-checkin.mjs"
_SCRIPT_ENV: Final = "DOUBAO_WEB_LEG_SCRIPT"
_NODE_ENV: Final = "DOUBAO_WEB_NODE"
_CHROME_ENV: Final = "DOUBAO_WEB_CHROME"
_RUN_TIMEOUT: Final = 170.0
_CONCURRENCY: Final = max(1, int(os.environ.get("DOUBAO_WEB_LEG_CONCURRENCY", "1")))
_SEM: asyncio.Semaphore | None = None


def _script_path() -> Path:
    return Path(os.environ.get(_SCRIPT_ENV) or _REPO_NODE_SCRIPT)


def _node_exe() -> str | None:
    """服务以 SYSTEM 运行时 PATH 里通常没有 node，按绝对路径兜底。"""
    candidates = [
        os.environ.get(_NODE_ENV) or "",
        r"D:\DevEnv\runtimes\node\node.exe",
        r"D:\DevEnv\runtimes\node22\node.exe",
        r"C:\Program Files\nodejs\node.exe",
    ]
    for p in candidates:
        if p and Path(p).is_file():
            return p
    return shutil.which("node")


def _chrome_exe() -> str | None:
    """无头 Chromium 绝对路径（服务账号看不到用户级 PATH）。"""
    candidates = [
        os.environ.get(_CHROME_ENV) or "",
        r"C:\Users\Administrator\AppData\Local\ms-playwright\chromium-1255\chrome-win64\chrome.exe",
        r"C:\Users\Administrator\AppData\Local\ms-playwright\chromium-1234\chrome-win64\chrome.exe",
        r"C:\Users\Administrator\AppData\Local\ms-playwright\chromium-1223\chrome-win64\chrome.exe",
    ]
    for p in candidates:
        if p and Path(p).is_file():
            return p
    return None


def _sem() -> asyncio.Semaphore:
    global _SEM
    if _SEM is None:
        _SEM = asyncio.Semaphore(_CONCURRENCY)
    return _SEM


async def client_checkin(
    account_key: str,
    cookie_header: str,
    *,
    proxy: str = "",
    scene: str = "pc_incentive_task_mvp_v3",
    timeout: float = _RUN_TIMEOUT,
) -> dict[str, Any]:
    """网页内发起签到。返回 {code, message, ok, status, action, reward, ...}。"""
    if not cookie_header or not cookie_header.strip():
        return {"code": None, "message": "cookie 为空，跳过网页写腿", "ok": False, "status": "fail", "action": "checkin"}
    node = _node_exe()
    if not node:
        return {"code": None, "message": "未找到 node，无法驱动网页写腿", "ok": False, "status": "fail", "action": "checkin"}
    script = _script_path()
    if not script.exists():
        return {"code": None, "message": f"网页写腿脚本缺失: {script}", "ok": False, "status": "fail", "action": "checkin"}
    chrome = _chrome_exe()
    if not chrome:
        return {"code": None, "message": "未找到无头 Chromium（Playwright 缓存）", "ok": False, "status": "fail", "action": "checkin"}

    cookie_file = Path(tempfile.gettempdir()) / f".doubao-web-{os.getpid()}-{abs(hash(account_key)) % 100000}.ck"
    output_file = Path(tempfile.gettempdir()) / f".doubao-web-{os.getpid()}-{abs(hash(account_key)) % 100000}.json"
    output_file.unlink(missing_ok=True)
    cookie_file.write_text(cookie_header, encoding="utf-8")
    cmd = [
        node,
        str(script),
        "--cookie-file",
        str(cookie_file),
        "--scene",
        scene,
        "--chrome",
        chrome,
        "--output-file",
        str(output_file),
        "--timeout-ms",
        str(int(timeout * 1000)),
    ]
    if proxy:
        cmd.extend(["--proxy", proxy])
    try:
        async with _sem():
            run = await asyncio.to_thread(
                subprocess.run,
                cmd,
                capture_output=True,
                text=True,
                encoding="utf-8",
                errors="replace",
                timeout=timeout,
                creationflags=getattr(subprocess, "CREATE_NO_WINDOW", 0),
            )
        raw = (run.stdout or "").strip().splitlines()
        payload = next((ln for ln in reversed(raw) if ln.startswith("{")), "")
        if not payload and output_file.exists():
            payload = output_file.read_text(encoding="utf-8").strip()
        if not payload:
            return {
                "code": None,
                "message": f"网页写腿无输出(rc={run.returncode}): {(run.stderr or '')[:200]}",
                "ok": False,
                "status": "fail",
                "action": "checkin",
            }
        data: dict[str, Any] = json.loads(payload)
        code = data.get("code")
        ok = code == 0
        return {
            "code": code,
            "message": str(data.get("message") or ""),
            "ok": ok,
            "status": "ok" if ok else "fail",
            "action": "claim_ok" if ok else "checkin",
            "detail_code": data.get("detail_code"),
            "checked": data.get("checked"),
            "reward": data.get("reward"),
            "continuous_days": data.get("continuous_days"),
        }
    except subprocess.TimeoutExpired:
        return {"code": None, "message": "网页内签到超时", "ok": False, "status": "fail", "action": "checkin"}
    except Exception as e:  # noqa: BLE001 - 写腿失败不拖垮主签到流程
        logger.warning("[doubao-web-leg] 执行失败 key=%s: %s", account_key, e)
        return {"code": None, "message": f"网页写腿异常: {e}", "ok": False, "status": "fail", "action": "checkin"}
    finally:
        cookie_file.unlink(missing_ok=True)
        output_file.unlink(missing_ok=True)


__all__ = ["client_checkin"]
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
