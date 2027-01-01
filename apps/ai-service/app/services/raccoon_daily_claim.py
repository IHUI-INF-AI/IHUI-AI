# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""小浣熊每日积分「模拟人工领取」浏览器腿（2026-12-30 立，2026-12-31 改真页面）。

2026-12-09 上游把每日 300 积分改为网页/客户端手动领取 + 阿里云滑块验证。
本模块只做一件事：在**项目自有浏览器**里打开小浣熊工作页，像真人一样点击
页面自己的「领取积分」按钮并拖动页面自己的阿里云滑块，让页面原生 JS 完成
prepare → 滑块 → daily-claim 全流程；模块只读取最终响应，不伪造/注入验证码参数。

红线：
- 只用项目自有浏览器（own_browser / browser_hub），不启动 Chrome/Edge/Playwright
  自带内核；连不上时返回结构化不可用，由签到引擎回落 claim_required。
- 不打印、不落盘 token / captcha_param。
- 2026-12-31 实测：注入伪造滑块实例拿到的 captcha_param 会被上游判
  `1000201 captcha_invalid`；真实页面按钮 + 真实滑块一次通过（+300）。
"""

from __future__ import annotations

import time
from typing import Any

from app.core.logging import get_logger

logger = get_logger(__name__)

RACCOON_WORK_URL = "https://xiaohuanxiong.com/work"
CAPTCHA_POPUP_SELECTOR = "#aliyunCaptcha-window-popup"
CLAIM_PATH_PART = "/api/web/points/v2/daily-claim"


def _slider_geometry(page: Any) -> dict[str, float] | None:
    """读取阿里云滑块按钮与轨道的 CSS 几何；兼容两个已取证选择器。"""
    slider = page.locator("#aliyunCaptcha-sliding-slider, .aliyunCaptcha-sliding-slider").first
    try:
        slider.wait_for(state="visible", timeout=6000)
        sb = slider.bounding_box()
        track = page.locator("#aliyunCaptcha-sliding-wrapper").first.bounding_box()
        if not sb or not track:
            return None
        if float(track.get("width") or 0) <= 0 or float(sb.get("width") or 0) <= 0:
            return None
        return {
            "sx": float(sb["x"]) + float(sb["width"]) / 2,
            "sy": float(sb["y"]) + float(sb["height"]) / 2,
            "ex": float(track["x"]) + float(track["width"]) - 8,
        }
    except Exception:
        return None


def _drag_slider(page: Any, geom: dict[str, float]) -> None:
    """拟人化拖动：先加速后减速，中段轻微抖动，末段回拉落定。"""
    sx, sy, ex = geom["sx"], geom["sy"], geom["ex"]
    page.mouse.move(sx, sy)
    page.mouse.down()
    steps = 46
    for i in range(1, steps + 1):
        p = i / steps
        x = sx + (ex - sx) * p + (1.4 * (p ** 2))
        y = sy + 0.9 * (i % 7 - 3) / 4
        page.mouse.move(x, y)
        page.wait_for_timeout(18 + (i % 5) * 4)
    page.mouse.move(ex + 5, sy + 0.5)
    page.wait_for_timeout(120)
    page.mouse.move(ex, sy)
    page.mouse.up()


def _try_refresh_captcha(page: Any) -> bool:
    for selector in (
        "#aliyunCaptcha-sliding-refresh",
        ".aliyunCaptcha-sliding-refresh",
        ".aliyunCaptcha-refresh",
        ".aliyunCaptcha-refresh-icon",
    ):
        loc = page.locator(selector).first
        try:
            if loc.count() and loc.is_visible():
                loc.click()
                page.wait_for_timeout(1200)
                return True
        except Exception:
            continue
    return False


def _find_real_claim_button(page: Any) -> Any | None:
    """只找小浣熊页面自己的「领取积分」按钮（排除我们历史上注入的隐藏按钮）。

    注意：小浣熊工作页部分账号的按钮在无障碍树里会被算成无名字（get_by_role
    count=0），所以按 DOM button + 精确 inner_text 找，最稳。
    """
    try:
        loc = page.locator("button").filter(has_text="领取积分")
        count = loc.count()
    except Exception:
        return None
    for i in range(min(count, 12)):
        cand = loc.nth(i)
        try:
            if (cand.inner_text() or "").strip() != "领取积分":
                continue
            el_id = cand.get_attribute("id") or ""
            if el_id == "ihui-raccoon-captcha-btn":
                continue
            if cand.is_visible():
                return cand
        except Exception:
            continue
    return None


def _close_blocking_dialogs(page: Any) -> bool:
    """关闭会拦截点击的 Radix 弹窗(如 2027 元旦「小浣熊年度总结」引导)。

    2026-12-31 实测页面改版后弹窗的关闭按钮只有 aria-label(如
    「关闭年度总结引导」),没有「我知道了/关闭」文字;只按文字找关不掉,
    底层「领取积分」按钮会被 z-[390] 遮罩拦截点击。只点可见 dialog 内
    带「关闭」语义的按钮,不按 Esc,避免误关验证码滑块弹窗。
    """
    closed_any = False
    for _ in range(4):
        dialogs = page.locator('[role="dialog"], [role="alertdialog"]')
        try:
            n = dialogs.count()
        except Exception:
            break
        closed = False
        for i in range(min(n, 6)):
            dlg = dialogs.nth(i)
            try:
                if not dlg.is_visible():
                    continue
                close_btn = dlg.locator(
                    'button[aria-label*="关闭"], button[title*="关闭"], '
                    'button[aria-label*="close" i], button[title*="close" i]'
                ).first
                if close_btn.count() and close_btn.is_visible():
                    close_btn.click(timeout=2000)
                    page.wait_for_timeout(350)
                    closed = True
                    closed_any = True
                    break
            except Exception:
                continue
        if not closed:
            break
    return closed_any


def _dismiss_blocking_popups(page: Any) -> None:
    """关闭遮挡「领取积分」的新手引导/年度总结/公告浮层,只认页面可见的关闭控件。"""
    if _close_blocking_dialogs(page):
        # 关掉顶层 dialog 后再走一遍文字关闭按钮,兼容非 dialog 的普通浮层。
        pass
    for label in ("我知道了", "关闭"):
        for _ in range(3):
            try:
                loc = page.locator("button").filter(has_text=label)
                count = loc.count()
            except Exception:
                break
            clicked = False
            for i in range(min(count, 16)):
                cand = loc.nth(i)
                try:
                    if (cand.inner_text() or "").strip() != label:
                        continue
                    if cand.is_visible():
                        cand.click(timeout=1200)
                        page.wait_for_timeout(250)
                        clicked = True
                        break
                except Exception:
                    continue
            if not clicked:
                break


def _accept_agreement_if_needed(page: Any) -> None:
    """首次在浏览器打开网页版会先出协议页；按真实用户流程勾选并登录进入工作页。"""
    if "/agreement" not in str(page.url or ""):
        return
    page.wait_for_timeout(800)
    try:
        checkbox = page.locator("button.peer, input[type=checkbox], [role=checkbox]").first
        if checkbox.count() and checkbox.is_visible():
            state = checkbox.get_attribute("data-state") or ""
            if state != "checked":
                checkbox.click(timeout=3000)
                page.wait_for_timeout(300)
    except Exception:
        pass
    try:
        loc = page.locator("button").filter(has_text="登录")
        for i in range(min(loc.count(), 8)):
            login_btn = loc.nth(i)
            if (login_btn.inner_text() or "").strip() != "登录":
                continue
            if login_btn.is_visible() and login_btn.is_enabled():
                login_btn.click(timeout=5000)
                break
    except Exception:
        pass
    for _ in range(15):
        page.wait_for_timeout(1000)
        if "/agreement" not in str(page.url or ""):
            break


def _is_claim_response(resp: Any) -> bool:
    try:
        return (
            str(resp.request.method or "").upper() == "POST"
            and CLAIM_PATH_PART in str(resp.url or "")
        )
    except Exception:
        return False


def _open_claim_page(ctx: Any) -> tuple[Any, bool]:
    """打开小浣熊工作页；返回 (page, 是否借用停靠区标签)。

    2027-01-02 生产根治：隐藏 broker 下复用 about:blank 再 goto 会把 WebView2
    页面卡死；优先由自有浏览器带最终 URL 新建标签直接加载。测试替身没有新方法时
    保留旧路径。
    """
    opener = getattr(ctx, "open_url_tab", None)
    if callable(opener):
        page = opener(RACCOON_WORK_URL, timeout_ms=45_000)
        page.set_default_timeout(12_000)
        return page, False
    try:
        page = ctx.new_page(reuse_existing=True)
        borrowed = True
    except TypeError:
        page = ctx.new_page()
        borrowed = False
    except Exception:
        page = ctx.new_page()
        borrowed = False
    try:
        page.bring_to_front()
    except Exception:
        pass
    page.set_default_timeout(12_000)
    page.goto(RACCOON_WORK_URL, wait_until="domcontentloaded", timeout=45_000)
    return page, borrowed


def _claim_daily_sync(
    browser: Any,
    token: str,
    *,
    timeout: float = 90.0,
    max_attempts: int = 3,
) -> dict[str, Any]:
    """在项目自有浏览器里走一遍真实领取按钮 + 阿里云滑块，读取页面自己的 claim 响应。"""
    deadline = time.monotonic() + max(25.0, timeout)
    ctx = None
    page = None
    borrowed = False
    try:
        ctx = browser.new_context(locale="zh-CN", viewport={"width": 1366, "height": 900})
        try:
            ctx.add_cookies(
                [
                    {
                        "name": "xhx_token",
                        "value": token,
                        "domain": ".xiaohuanxiong.com",
                        "path": "/",
                        "httpOnly": False,
                        "secure": True,
                        "sameSite": "Lax",
                    },
                    {
                        "name": "website-session-present",
                        "value": "1",
                        "domain": ".xiaohuanxiong.com",
                        "path": "/",
                        "httpOnly": False,
                        "secure": True,
                        "sameSite": "Lax",
                    },
                ]
            )
        except Exception:
            # 某些 WebView2 版本对 sameSite 大小写敏感；不带 sameSite 重试一次。
            ctx.add_cookies(
                [
                    {
                        "name": "xhx_token",
                        "value": token,
                        "domain": ".xiaohuanxiong.com",
                        "path": "/",
                        "secure": True,
                    },
                    {
                        "name": "website-session-present",
                        "value": "1",
                        "domain": ".xiaohuanxiong.com",
                        "path": "/",
                        "secure": True,
                    },
                ]
            )
        page, borrowed = _open_claim_page(ctx)
        page.wait_for_timeout(1800)
        _accept_agreement_if_needed(page)
        _dismiss_blocking_popups(page)

        last_error = ""
        for attempt in range(1, max(1, max_attempts) + 1):
            if time.monotonic() >= deadline:
                last_error = "超时"
                break
            try:
                _dismiss_blocking_popups(page)
                # 若滑块已弹出则直接拖；否则点页面真实「领取积分」按钮触发 prepare+滑块。
                slider = page.locator("#aliyunCaptcha-sliding-slider, .aliyunCaptcha-sliding-slider").first
                slider_visible = False
                try:
                    slider_visible = bool(slider.count() and slider.is_visible())
                except Exception:
                    slider_visible = False
                if not slider_visible:
                    btn = _find_real_claim_button(page)
                    if btn is None:
                        # 页面是客户端渲染,冷加载/弹窗关闭后按钮可能晚几秒才出现:
                        # 首轮最多轮询 20s、重试轮最多 8s(不再等 1.5s 就判失败),
                        # 每次轮询顺带关掉后到的年度总结/引导弹窗。
                        wait_cap = 20.0 if attempt == 1 else 8.0
                        wait_until = min(deadline, time.monotonic() + wait_cap)
                        while time.monotonic() < wait_until:
                            page.wait_for_timeout(700)
                            if "/agreement" in str(page.url or ""):
                                _accept_agreement_if_needed(page)
                            _dismiss_blocking_popups(page)
                            btn = _find_real_claim_button(page)
                            if btn is not None:
                                break
                    if btn is None:
                        last_error = "未找到页面「领取积分」按钮（可能未登录或今日展示异常）"
                        break
                    try:
                        btn.click(timeout=10_000)
                    except Exception:
                        # 浮层可能后到，清一遍再点
                        _dismiss_blocking_popups(page)
                        btn = _find_real_claim_button(page)
                        if btn is None:
                            raise
                        btn.click(timeout=10_000)
                    page.wait_for_timeout(2500)

                geom = _slider_geometry(page)
                if not geom:
                    last_error = "未出现安全验证滑块"
                    page.wait_for_timeout(1200)
                    _try_refresh_captcha(page)
                    continue

                try:
                    with page.expect_response(_is_claim_response, timeout=25_000) as resp_info:
                        _drag_slider(page, geom)
                    resp = resp_info.value
                    http_status = int(resp.status)
                    try:
                        body = resp.json()
                    except Exception:
                        body = {}
                    code = body.get("code") if isinstance(body, dict) else None
                    data = (body.get("data") or {}) if isinstance(body, dict) else {}
                    if http_status in (401, 403) or code in (401, 403):
                        return {
                            "ok": False,
                            "status": "auth_expired",
                            "http_status": http_status,
                            "code": code,
                            "error": f"领取接口会话失效(HTTP {http_status})",
                            "attempts": attempt,
                        }
                    if http_status == 200 and code == 0 and data.get("status") == "claimed":
                        return {
                            "ok": True,
                            "status": "claimed",
                            "granted_points": data.get("granted_points"),
                            "available_points": data.get("available_points"),
                            "attempts": attempt,
                        }
                    if (
                        http_status == 200
                        and code == 0
                        and data.get("status") in ("already_claimed", "already")
                    ):
                        return {
                            "ok": True,
                            "status": "already",
                            "granted_points": 0,
                            "available_points": data.get("available_points"),
                            "attempts": attempt,
                        }
                    msg = body.get("message") if isinstance(body, dict) else ""
                    last_error = f"HTTP {http_status} code={code} {msg}".strip()
                except Exception as exc:
                    last_error = (
                        f"未取得领取响应: {type(exc).__name__}: {exc}"
                    )[:240]
                page.wait_for_timeout(1200)
                _try_refresh_captcha(page)
                page.wait_for_timeout(800)
            except Exception as exc:
                last_error = f"{type(exc).__name__}: {exc}"[:240]
                page.wait_for_timeout(1000)

        return {
            "ok": False,
            "status": "claim_required",
            "error": last_error or "未取得 captcha_param(滑块验证未通过)",
            "attempts": max(1, max_attempts),
        }
    finally:
        if ctx is not None and page is not None:
            try:
                # 借用的停靠区标签不关闭，但还原为空白页，保证下次还能被预暖复用。
                if borrowed:
                    page.goto("about:blank", wait_until="domcontentloaded", timeout=8000)
            except Exception:
                pass
            try:
                if not borrowed:
                    page.close()
            except Exception:
                pass
        if ctx is not None:
            try:
                ctx.close()
            except Exception:
                pass


async def claim_raccoon_daily_in_browser(
    token: str,
    *,
    timeout: float = 90.0,
) -> dict[str, Any]:
    """异步入口：经 BrowserHub 自有浏览器专用线程完成真实页面「领取积分」。

    返回 `{ok, status, granted_points?, available_points?, error?, attempts?}`；不会抛异常。
    """
    from app.services.browser_hub import hub
    from app.services.own_browser import OwnBrowserUnavailable

    def _go() -> dict[str, Any]:
        try:
            return _claim_daily_sync(
                hub._get_owned_browser_sync(),  # noqa: SLF001 — 专用线程内复用同一 CDP 长连接
                token,
                timeout=timeout,
            )
        except OwnBrowserUnavailable as exc:
            return {"ok": False, "status": "claim_required", "error": str(exc), "browser_unavailable": True}
        except Exception as exc:  # noqa: BLE001
            logger.warning("[raccoon_daily_claim] 自有浏览器领取流程失败: %s", exc)
            return {
                "ok": False,
                "status": "claim_required",
                "error": f"{type(exc).__name__}: {exc}"[:240],
            }

    try:
        return await hub.run_owned_browser(lambda _browser: _go())
    except OwnBrowserUnavailable as exc:
        return {
            "ok": False,
            "status": "claim_required",
            "error": str(exc),
            "browser_unavailable": True,
        }
    except Exception as exc:  # noqa: BLE001
        logger.warning("[raccoon_daily_claim] 自有浏览器执行异常: %s", exc)
        return {
            "ok": False,
            "status": "claim_required",
            "error": f"{type(exc).__name__}: {exc}"[:240],
        }
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
