# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""豆包「网页内发起」写腿（2026-12-07 立，2026-12-08 收口）。

约束（李总 2026-12-08 明确）：不启动、不读取、不修改豆包桌面客户端；
只使用独立无头 Chromium 打开 www.doubao.com，注入号池 cookie，让页面自己的
请求层补签名。本模块不依赖 Doubao.exe，也不会按进程名清理客户端。

实测边界：
- 裸 HTTP 读 detail 可通；写 `/alice/ug/campaign/landing/checkin` 恒 710010702；
- 页面请求层可以补 msToken/a_bogus，但公共参数必须切到
  `aid=497858&device_platform=web&web_platform=desktop`，否则 v3 detail 会
  返回 campaign not found；
- 因此本腿在页面内覆盖 FlowApiOptionsClass.getCommonParams 后再调
  incentiveTaskUgCampaignApiService，成功与否以页面返回 code 为准，绝不造假。
"""

from __future__ import annotations

import asyncio
import os
from pathlib import Path
from typing import Any, Final

from app.core.logging import get_logger

logger = get_logger(__name__)

_RUN_TIMEOUT: Final = 170.0
_CONCURRENCY: Final = max(1, int(os.environ.get("DOUBAO_WEB_LEG_CONCURRENCY", "1")))
_SEM: asyncio.Semaphore | None = None

_WEB_QUERY = {
    "version_code": "20800",
    "language": "zh",
    "device_platform": "web",
    "doubao_device_platform": "web",
    "aid": "497858",
    "real_aid": "497858",
    "pkg_type": "release_version",
    "pc_version": "2.33.5",
    "doubao_pc_version": "5.72.66",
    "samantha_web": "1",
    "web_platform": "desktop",
    "use-olympus-account": "1",
    "web_tab_id": "0",
    "device_id": "",
    "region": "",
    "sys_region": "",
}

_CALL_JS = r"""
async ({scene, query}) => {
  const key = Object.keys(window).find(k => /rspackChunk|webpackChunk/i.test(k))
  if (!key) return {code: null, message: 'no chunk global'}
  let req = null
  window[key].push([['webleg' + Date.now()], {}, (r) => { req = r }])
  if (!req) return {code: null, message: 'no require'}

  const ids = Object.keys(req.m || {})
  let svc = null
  for (const id of ids) {
    try {
      const src = String(req.m[id])
      if (!/initApiService\s*\)?\s*\(\s*['"]ugCampaign['"]/.test(src)) continue
      const mod = req(id)
      const obj = mod && (mod.incentiveTaskUgCampaignApiService || mod.a || mod.default || mod)
      if (obj && typeof obj.DailyCheckIn === 'function') { svc = obj; break }
    } catch (e) {}
  }
  if (!svc) return {code: null, message: 'api module missing', modules: ids.length}

  const F = req('85672').FlowApiOptionsClass
  const opts = F.serviceConstructorOptions
  const old = opts.getCommonParams
  opts.getCommonParams = () => ({...query})

  const out = {detail_code: null, checkin_code: null, checked: null, reward: null}
  try {
    const d = await svc.GetCampaignV3Detail({campaign_group_code: scene})
    out.detail_code = d && d.code
    const data = (d && d.data) || {}
    const tasks = Array.isArray(data.tasks) ? data.tasks : []
    const daily = data.daily_signin || data.daily_checkin ||
      tasks.find(t => t && /daily|checkin|sign/i.test(String(t.task_kind || t.campaign_code || ''))) || null
    if (daily) {
      out.checked = daily.checked_in_today === true || daily.checked === true || daily.task_status === 3
      out.reward = daily.reward_amount ?? daily.reward ?? null
      out.continuous_days = daily.continuous_days ?? null
    }
  } catch (e) {
    out.detail_error = String((e && e.message) || e).slice(0, 160)
  }

  if (out.detail_code !== 0) {
    out.code = out.detail_code
    out.message = 'detail not ok'
    opts.getCommonParams = old
    return out
  }
  if (out.checked === true) {
    out.code = 0
    out.ok = true
    out.message = '今日已签到'
    opts.getCommonParams = old
    return out
  }

  try {
    const res = await svc.DailyCheckIn({scene})
    out.code = res && res.code
    out.message = (res && (res.msg || res.message)) || ''
    out.checked = res && res.data ? !!res.data.checked_in : out.checked
    out.reward = res && res.data ? (res.data.reward_amount ?? res.data.reward ?? out.reward) : out.reward
    out.continuous_days = res && res.data ? (res.data.continuous_days ?? out.continuous_days) : out.continuous_days
  } catch (e) {
    const msg = String((e && e.message) || e)
    const m = /code=(\d+)/.exec(msg)
    out.code = m ? Number(m[1]) : null
    out.message = msg.slice(0, 160)
  } finally {
    opts.getCommonParams = old
  }
  out.ok = out.code === 0
  return out
}
"""


def _sem() -> asyncio.Semaphore:
    global _SEM
    if _SEM is None:
        _SEM = asyncio.Semaphore(_CONCURRENCY)
    return _SEM


def _chrome_exe() -> str | None:
    candidates = [
        os.environ.get("DOUBAO_WEB_CHROME") or "",
        r"D:\DevCaches\playwright\chromium-1255\chrome-win64\chrome.exe",
        r"C:\Users\Administrator\AppData\Local\ms-playwright\chromium-1255\chrome-win64\chrome.exe",
        r"C:\Users\Administrator\AppData\Local\ms-playwright\chromium-1234\chrome-win64\chrome.exe",
        r"C:\Users\Administrator\AppData\Local\ms-playwright\chromium-1223\chrome-win64\chrome.exe",
    ]
    for p in candidates:
        if p and Path(p).is_file():
            return p
    return None


def _do_checkin(cookie_header: str, scene: str, proxy: str, timeout: float) -> dict[str, Any]:
    """同步执行一次网页签到；由 async 外层用 to_thread 调。"""
    from playwright.sync_api import sync_playwright

    chrome = _chrome_exe()
    if not chrome:
        return {"code": None, "message": "未找到无头 Chromium", "ok": False, "status": "fail", "action": "checkin"}

    with sync_playwright() as p:
        browser = p.chromium.launch(
            headless=True,
            executable_path=chrome,
            proxy={"server": proxy} if proxy else None,
            args=["--disable-blink-features=AutomationControlled", "--no-first-run"],
        )
        try:
            ctx = browser.new_context(locale="zh-CN", viewport={"width": 1440, "height": 900})
            page = ctx.new_page()
            page.set_default_timeout(int(timeout * 1000))
            page.goto("https://www.doubao.com/chat/", wait_until="domcontentloaded", timeout=int(timeout * 1000))
            for part in cookie_header.split("; "):
                if "=" not in part:
                    continue
                name, value = part.split("=", 1)
                page.evaluate(
                    "(a) => { document.cookie = a.name + '=' + a.value + '; domain=.doubao.com; path=/; secure; SameSite=Lax' }",
                    {"name": name, "value": value},
                )
            page.goto("https://www.doubao.com/pc/agent-explore", wait_until="domcontentloaded", timeout=int(timeout * 1000))
            page.wait_for_timeout(6000)
            result = page.evaluate(_CALL_JS, {"scene": scene, "query": _WEB_QUERY})
            return result if isinstance(result, dict) else {"code": None, "message": str(result), "ok": False}
        finally:
            browser.close()


async def client_checkin(
    account_key: str,
    cookie_header: str,
    *,
    proxy: str = "",
    scene: str = "pc_incentive_task_mvp_v3",
    timeout: float = _RUN_TIMEOUT,
) -> dict[str, Any]:
    """网页内发起签到，不触碰豆包客户端。返回 {code, message, ok, status, action, ...}。"""
    if not cookie_header.strip():
        return {"code": None, "message": "cookie 为空", "ok": False, "status": "fail", "action": "checkin"}
    try:
        async with _sem():
            data = await asyncio.wait_for(asyncio.to_thread(_do_checkin, cookie_header, scene, proxy, timeout), timeout=timeout + 5)
    except asyncio.TimeoutError:
        return {"code": None, "message": "网页内签到超时", "ok": False, "status": "fail", "action": "checkin"}
    except Exception as e:  # noqa: BLE001
        logger.warning("[doubao-web-leg] 执行失败 key=%s: %s", account_key, e)
        return {"code": None, "message": f"网页写腿异常: {e}", "ok": False, "status": "fail", "action": "checkin"}

    code = data.get("code")
    ok = code == 0
    return {
        "code": code,
        "message": str(data.get("message") or ("签到成功" if ok else "签到失败")),
        "ok": ok,
        "status": "ok" if ok else "fail",
        "action": "claim_ok" if ok else "checkin",
        "detail_code": data.get("detail_code"),
        "checked": data.get("checked"),
        "reward": data.get("reward"),
        "continuous_days": data.get("continuous_days"),
    }


__all__ = ["client_checkin"]
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
