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

_RUN_TIMEOUT: Final = 90.0
_NAV_TIMEOUT_MS: Final = 20000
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
({scene, query}) => {
  window.__doubaoLegState = {phase: 'starting'}
  const restore = () => {
    try {
      if (window.__doubaoLegOpts) window.__doubaoLegOpts.getCommonParams = window.__doubaoLegOld
    } catch (e) {}
  }
  const key = Object.keys(window).find(k => /rspackChunk|webpackChunk/i.test(k))
  if (!key) {
    window.__doubaoLegState = {phase: 'done', code: null, message: 'no chunk global'}
    return window.__doubaoLegState
  }
  let req = null
  window[key].push([['webleg' + Date.now()], {}, (r) => { req = r }])
  if (!req) {
    window.__doubaoLegState = {phase: 'done', code: null, message: 'no require'}
    return window.__doubaoLegState
  }

  const ids = Object.keys(req.m || {})
  let svc = null
  for (const id of ids) {
    try {
      const src = String(req.m[id])
      if (!src.includes('initApiService') || !src.includes('ugCampaign')) continue
      const mod = req(id)
      const obj = mod && (mod.incentiveTaskUgCampaignApiService || mod.a || mod.default || mod)
      if (obj && typeof obj.DailyCheckIn === 'function') { svc = obj; break }
    } catch (e) {}
  }
  if (!svc) {
    window.__doubaoLegState = {phase: 'done', code: null, message: 'api module missing', modules: ids.length}
    return window.__doubaoLegState
  }

  // 2026-12-29:构建模块号会随豆包前端发版漂移(旧硬编码 85672 现已指向别的模块,
  // req('85672') 直接抛 "Cannot read properties of undefined (reading 'call')")。
  // 改为按源码特征动态定位 FlowApiOptionsClass,不再依赖构建哈希/模块号。
  let flowClass = null
  for (const id of ids) {
    try {
      const src = String(req.m[id])
      if (!src.includes('FlowApiOptionsClass') || !src.includes('serviceConstructorOptions')) continue
      const mod = req(id)
      const direct = mod && mod.FlowApiOptionsClass
      if (direct && direct.serviceConstructorOptions) { flowClass = direct; break }
      if (mod) {
        for (const k of Object.keys(mod)) {
          const v = mod[k]
          if (v && v.serviceConstructorOptions) { flowClass = v; break }
        }
      }
      if (flowClass) break
    } catch (e) {}
  }
  if (!flowClass) {
    window.__doubaoLegState = {phase: 'done', code: null, message: 'flow api options missing', modules: ids.length}
    return window.__doubaoLegState
  }

  const opts = flowClass.serviceConstructorOptions
  const old = opts.getCommonParams
  opts.getCommonParams = () => ({...query})
  window.__doubaoLegOpts = opts
  window.__doubaoLegOld = old

  // 后台标签页的 setTimeout 会被浏览器节流,所以异步调用只负责把结果落到
  // window.__doubaoLegState,由 Python 侧短轮询取结果并控总超时(绝不把页面卡死
  // 拖成线程泄漏)。
  ;(async () => {
    try {
      window.__doubaoLegState = {phase: 'detail'}
      const d = await svc.GetCampaignV3Detail({campaign_group_code: scene})
      const data = (d && d.data) || {}
      const tasks = Array.isArray(data.tasks) ? data.tasks : []
      const daily = data.daily_signin || data.daily_checkin ||
        tasks.find(t => t && /daily|checkin|sign/i.test(String(t.task_kind || t.campaign_code || ''))) || null
      const checked = daily ? (daily.checked_in_today === true || daily.checked === true || daily.task_status === 3) : null
      const reward = daily ? (daily.reward_amount ?? daily.reward ?? null) : null
      const days = daily ? (daily.continuous_days ?? null) : null
      if ((d && d.code) !== 0) {
        const msg = (d && (d.msg || d.message)) || ''
        window.__doubaoLegState = {phase: 'done', code: d && d.code, message: ('detail not ok ' + msg).trim(), checked, reward, continuous_days: days}
        return
      }
      if (checked === true) {
        window.__doubaoLegState = {phase: 'done', code: 0, ok: true, message: '今日已签到', checked: true, reward, continuous_days: days}
        return
      }
      window.__doubaoLegState = {phase: 'claiming', detail_code: 0, checked, reward, continuous_days: days}
      const res = await svc.DailyCheckIn({scene})
      window.__doubaoLegState = {
        phase: 'done',
        code: res && res.code,
        message: (res && (res.msg || res.message)) || '',
        checked: res && res.data ? !!res.data.checked_in : checked,
        reward: res && res.data ? (res.data.reward_amount ?? res.data.reward ?? reward) : reward,
        continuous_days: res && res.data ? (res.data.continuous_days ?? days) : days,
      }
    } catch (e) {
      const msg = String((e && e.message) || e)
      const m = /code=(\d+)/.exec(msg)
      window.__doubaoLegState = {phase: 'done', code: m ? Number(m[1]) : null, message: msg.slice(0, 160)}
    } finally {
      restore()
    }
  })()
  return window.__doubaoLegState
}
"""


def _sem() -> asyncio.Semaphore:
    global _SEM
    if _SEM is None:
        _SEM = asyncio.Semaphore(_CONCURRENCY)
    return _SEM


def _do_checkin(cookie_header: str, scene: str, proxy: str, timeout: float) -> dict[str, Any]:
    """同步执行一次网页签到；由 async 外层用 to_thread 调。

    总时长在函数内部按 deadline 收敛:页面异步请求结果写回
    window.__doubaoLegState,这里短轮询取结果；超时当场关页返回失败,
    不把卡住的同步线程遗留给服务进程(旧版 wait_for(to_thread) 超时后线程
    仍在跑,会占着标签页把后续 CDP/页面操作一起拖死)。
    """
    import time

    from playwright.sync_api import sync_playwright

    from app.services.own_browser import OwnBrowserSyncBrowser, OwnBrowserUnavailable

    deadline = time.monotonic() + max(15.0, float(timeout))
    with sync_playwright() as p:
        # 2026-12-24 李总定规:网页签到只在项目自有浏览器(智汇AI内置浏览器)里跑,
        # 不再查找或启动系统 Chromium/Playwright 自带内核。
        browser = OwnBrowserSyncBrowser(p)
        try:
            ctx = browser.new_context(locale="zh-CN", viewport={"width": 1440, "height": 900})
        except OwnBrowserUnavailable as e:
            return {"code": None, "message": str(e), "ok": False, "status": "fail", "action": "checkin"}
        try:
            # cookie 直接写进共享上下文(仅 .doubao.com 域),比逐条页面内 evaluate
            # 少等几十秒页面主线程,且首跳就带登录态。
            cookie_items: list[dict[str, Any]] = []
            for part in cookie_header.split("; "):
                if "=" not in part:
                    continue
                name, value = part.split("=", 1)
                if not name.strip():
                    continue
                cookie_items.append({
                    "name": name.strip(),
                    "value": value.strip(),
                    "domain": ".doubao.com",
                    "path": "/",
                })
            if cookie_items:
                ctx.add_cookies(cookie_items)
            page = ctx.new_page()
            page.set_default_timeout(_NAV_TIMEOUT_MS)
            page.goto(
                "https://www.doubao.com/pc/agent-explore",
                wait_until="domcontentloaded",
                timeout=min(int(timeout * 1000), _NAV_TIMEOUT_MS),
            )
            remain_ms = int((deadline - time.monotonic()) * 1000)
            page.wait_for_timeout(max(1000, min(6000, remain_ms // 4)))
            # 2026-12-29 豆包风控自动处理:打开网页就被弹滑块/图片验证时自动完成,
            # 避免签到请求在风控页上反复失败并继续累积风控。
            from app.services.doubao_captcha import (
                find_captcha_frame as _find_captcha_frame,
                solve_slider_captcha as _solve_slider_captcha,
            )
            if _find_captcha_frame(page, 1.2) is not None:
                cap = _solve_slider_captcha(
                    page, timeout_s=min(25.0, max(5.0, deadline - time.monotonic()))
                )
                logger.info("[doubao-web-leg] 页面滑块自动验证结果: %s", cap)
            state = page.evaluate(_CALL_JS, {"scene": scene, "query": _WEB_QUERY})
            # 懒加载 chunk 可能晚于首屏就绪:模块暂缺时短暂重试扫描,而不是一次判死。
            ready_deadline = min(deadline, time.monotonic() + 25.0)
            while (
                isinstance(state, dict)
                and state.get("phase") == "done"
                and state.get("code") is None
                and time.monotonic() < ready_deadline
                and str(state.get("message") or "") in (
                    "no chunk global", "no require", "api module missing", "flow api options missing"
                )
            ):
                page.wait_for_timeout(800)
                state = page.evaluate(_CALL_JS, {"scene": scene, "query": _WEB_QUERY})
            while isinstance(state, dict) and state.get("phase") != "done" and time.monotonic() < deadline:
                page.wait_for_timeout(400)
                state = page.evaluate("() => window.__doubaoLegState || null")
            if not isinstance(state, dict):
                return {"code": None, "message": "页面未返回签到结果", "ok": False, "status": "fail", "action": "checkin"}
            if state.get("phase") != "done":
                return {
                    "code": None,
                    "message": f"网页签到请求超时({int(timeout)}s)",
                    "ok": False,
                    "status": "fail",
                    "action": "checkin",
                }
            # 请求返回风控人机验证码时:等验证码弹窗出现→自动完成→重放一次签到调用。
            verifier_code = str(state.get("code") or "")
            verifier_msg = str(state.get("message") or "")
            if (
                (verifier_code == "710022004" or "验证" in verifier_msg)
                and state.get("code") != 0
                and time.monotonic() + 8.0 < deadline
            ):
                if _find_captcha_frame(page, 2.5) is not None:
                    cap = _solve_slider_captcha(
                        page, timeout_s=min(30.0, max(5.0, deadline - time.monotonic()))
                    )
                    logger.info("[doubao-web-leg] 风控后滑块自动验证结果: %s", cap)
                    if cap.get("ok"):
                        page.wait_for_timeout(1200)
                        state = page.evaluate(_CALL_JS, {"scene": scene, "query": _WEB_QUERY})
                        retry_until = min(deadline, time.monotonic() + 20.0)
                        while (
                            isinstance(state, dict)
                            and state.get("phase") != "done"
                            and time.monotonic() < retry_until
                        ):
                            page.wait_for_timeout(400)
                            state = page.evaluate("() => window.__doubaoLegState || null")
            return state
        finally:
            ctx.close()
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
    except TimeoutError:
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
