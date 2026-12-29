# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""Cookie 自动保活守护进程(2026-08-01 新增)。

设计:
- 每 COOKIE_REFRESH_INTERVAL_HOURS(默认 6)小时遍历所有账号
- 用 Playwright headless 访问平台首页(已登录态下访问会刷新 cookie)
- 等待 5-10 秒后关闭,保持 cookie 活跃
- 仅对 browser_cookie 类型平台有效;api_key/oauth 平台跳过(密钥不会过期)
- 模块级单例 cookie_daemon,首次访问 cookie-refresh 端点时懒启动

配置(环境变量):
- COOKIE_REFRESH_INTERVAL_HOURS=6  轮询间隔(小时)
- COOKIE_REFRESH_ENABLED=true      是否启用自动守护(默认 true;显式 false 关闭)

实现:
- start() 启动 asyncio 后台任务循环
- stop() 取消后台任务
- refresh_all_accounts() 遍历所有用户的 browser_cookie 账号
- refresh_single(account_id, platform) 单账号保活,返回 RefreshResult
- get_refresh_stats() 返回统计

注意:Windows + uvicorn(--reload)下事件循环是 SelectorEventLoop,async_playwright
的 subprocess 启动会抛 NotImplementedError(与 browser_render.py 相同的坑)。
因此 refresh_single 用 sync_playwright + asyncio.to_thread(根治,见 browser_render.py)。
"""
from __future__ import annotations

import asyncio
import os
import time
from dataclasses import dataclass
from datetime import UTC, datetime
from typing import TYPE_CHECKING, Any

from fastapi import APIRouter, HTTPException, Request

if TYPE_CHECKING:
    from playwright._impl._api_structures import SetCookieParam

import contextlib

from app.core.background_tasks import spawn
from app.core.db import get_db_conn
from app.core.logging import get_logger

logger = get_logger(__name__)

router = APIRouter(prefix="/publish/cookie-refresh", tags=["publish-cookie-refresh"])

# 轮询间隔(小时),默认 6 小时
_INTERVAL_HOURS = float(os.environ.get("COOKIE_REFRESH_INTERVAL_HOURS", "6"))
# 是否启用自动守护(默认 true;显式 COOKIE_REFRESH_ENABLED=false 关闭)
# 2026-12-05 放量第二十五批:发布账号保活是长期要求,默认开;main.py lifespan 的
# ensure_started() 已带单调度源保护(keepalive 中心 / session_keeper 接管时不重复起)。
_AUTO_ENABLED = os.environ.get("COOKIE_REFRESH_ENABLED", "true").lower() == "true"
# 访问首页后等待秒数(让 cookie 刷新生效)
_VISIT_WAIT_SECONDS = 7


@dataclass
class RefreshResult:
    """单账号保活结果。"""
    account_id: int
    platform: str
    success: bool
    message: str
    duration_ms: int = 0


@dataclass
class RefreshStats:
    """保活统计。"""
    total: int = 0
    success: int = 0
    failed: int = 0
    skipped: int = 0
    last_run_at: str | None = None
    running: bool = False


def _ok(data: Any, message: str = "ok") -> dict[str, Any]:
    return {"code": 0, "message": message, "data": data}


def _get_user_id(request: Request) -> str:
    uid = getattr(request.state, "user_id", None)
    if not uid:
        raise HTTPException(status_code=401, detail="未登录")
    return str(uid)


class CookieRefreshDaemon:
    """Cookie 自动保活守护进程。

    模块级单例 cookie_daemon,首次调用 ensure_started() 启动后台循环。
    """

    def __init__(self) -> None:
        self._task: asyncio.Task[None] | None = None
        self._stats = RefreshStats()
        self._lock = asyncio.Lock()

    def ensure_started(self) -> None:
        """懒启动后台守护任务(仅在 _AUTO_ENABLED=true 时启动循环)。"""
        if not _AUTO_ENABLED:
            return
        if self._task is not None and not self._task.done():
            return
        try:
            loop = asyncio.get_running_loop()
        except RuntimeError:
            return  # 无事件循环(同步上下文),跳过
        self._task = loop.create_task(self._run_loop(), name="cookie-refresh-daemon")
        logger.info("[cookie_daemon] 后台守护任务已启动,间隔 %s 小时", _INTERVAL_HOURS)

    async def start(self) -> None:
        """显式启动守护进程(手动触发)。"""
        if self._task is not None and not self._task.done():
            return
        self._task = asyncio.create_task(self._run_loop(), name="cookie-refresh-daemon")
        logger.info("[cookie_daemon] 守护进程已启动")

    async def stop(self) -> None:
        """停止守护进程。"""
        if self._task is not None and not self._task.done():
            self._task.cancel()
            with contextlib.suppress(asyncio.CancelledError):
                await self._task
        self._task = None
        logger.info("[cookie_daemon] 守护进程已停止")

    async def _run_loop(self) -> None:
        """后台循环:每 _INTERVAL_HOURS 小时执行一次 refresh_all_accounts。"""
        while True:
            try:
                await self.refresh_all_accounts()
            except Exception:
                logger.exception("[cookie_daemon] refresh_all_accounts 异常")
            await asyncio.sleep(_INTERVAL_HOURS * 3600)

    async def refresh_all_accounts(self) -> RefreshStats:
        """遍历所有 browser_cookie 账号执行保活。"""
        async with self._lock:
            self._stats.running = True
            self._stats.total = 0
            self._stats.success = 0
            self._stats.failed = 0
            self._stats.skipped = 0
            try:
                from app.services.scan_login import PLATFORM_SCAN_CONFIG
                conn = await get_db_conn()
                try:
                    rows = await conn.fetch(
                        "SELECT id, platform FROM publish_accounts WHERE status='active'"
                    )
                finally:
                    await conn.close()
                self._stats.total = len(rows)
                for r in rows:
                    cfg = PLATFORM_SCAN_CONFIG.get(r["platform"])
                    # 跳过 api_key/oauth 平台(success_cookies 为空)
                    if not cfg or not cfg.get("success_cookies"):
                        self._stats.skipped += 1
                        continue
                    result = await self.refresh_single(r["id"], r["platform"])
                    if result.success:
                        self._stats.success += 1
                    else:
                        self._stats.failed += 1
                self._stats.last_run_at = datetime.now(UTC).isoformat()
                return self._stats
            finally:
                self._stats.running = False

    async def refresh_single(self, account_id: int, platform: str) -> RefreshResult:
        """单账号保活:用 Playwright headless 访问平台首页,保持 cookie 活跃。"""
        from app.services.scan_login import PLATFORM_SCAN_CONFIG
        cfg = PLATFORM_SCAN_CONFIG.get(platform)
        if not cfg or not cfg.get("success_cookies"):
            return RefreshResult(
                account_id=account_id, platform=platform, success=False,
                message="此平台不支持 Cookie 保活(API 密钥类型)",
            )
        login_url = cfg["login_url"]
        start = time.time()
        try:
            # 可用性探针:实际调用在 _visit_and_check 内;此处 import 仅为提前给出友好报错,
            # 且 tests/test_cookie_refresh_daemon.py 通过 monkeypatch __import__ 模拟未安装,
            # 故不能用 find_spec 替代(ruff F401 显式豁免)。
            from playwright.sync_api import sync_playwright  # noqa: F401
        except ImportError as e:
            return RefreshResult(
                account_id=account_id, platform=platform, success=False,
                message=f"Playwright 未安装: {e}",
            )

        # 加载该账号的 cookies 注入浏览器
        try:
            from app.services.publish.credentials_crypto import decrypt
            conn = await get_db_conn()
            try:
                row = await conn.fetchrow(
                    "SELECT credentials_enc, user_id FROM publish_accounts WHERE id=$1",
                    account_id,
                )
            finally:
                await conn.close()
            if not row:
                return RefreshResult(
                    account_id=account_id, platform=platform, success=False,
                    message="账号不存在",
                )
            try:
                owner_uid = str(row["user_id"] or "")
            except (KeyError, IndexError, TypeError):
                owner_uid = ""
            credentials = decrypt(row["credentials_enc"])
        except Exception as e:
            # 文案带"需重新扫码录入":这句话会原样进告警。原先只说"加载凭证失败:
            # InvalidTag",用户看到的是异常类名,不知道该做什么 —— 解密失败唯一
            # 的出路就是重录,得把动作写在消息里。
            # 没有 message 的异常(InvalidTag 就是)只留类名,避免出现 "InvalidTag: "
            # 这种尾巴空着的字符串(形似笔误,看着像 bug)。
            detail = type(e).__name__ + (f": {e}" if str(e).strip() else "")
            return RefreshResult(
                account_id=account_id, platform=platform, success=False,
                message=f"凭证无法解密({detail}),需重新扫码录入该账号",
            )

        # 注入 cookies 并访问首页(sync_playwright 在线程池跑,规避 Windows
        # SelectorEventLoop 下 async_playwright 启动 subprocess 抛 NotImplementedError)
        try:
            alive, updated_cookies = await asyncio.to_thread(
                self._visit_and_check, platform, login_url, credentials
            )
        except Exception as e:
            logger.exception("[cookie_daemon] refresh_single account=%s failed", account_id)
            return RefreshResult(
                account_id=account_id, platform=platform, success=False,
                message=f"保活异常: {type(e).__name__}: {str(e)[:200]}",
                duration_ms=int((time.time() - start) * 1000),
            )
        duration = int((time.time() - start) * 1000)

        # Cookie 回写(2026-09-15 新增):平台在访问时可能轮换 cookie 值(如 z_c0),
        # 只检查不回写会让 stored cookie 与服务端会话逐渐脱节,最终"保活成功但发布
        # 时 cookie 过期"。这里把浏览器最终持有的新值合并回凭证并持久化。
        # 2026-09-27:这一步恰好就是"刷新"动作本身,过去它**无条件覆盖**旧密文不留余料;
        # 现在一律走唯一出口 credential_history.apply_credentials_update —— 覆盖前把库里
        # 那份旧密文压进有界历史,历史准备失败只喊 error 并退回原写入,不阻断保活。
        if alive and updated_cookies:
            changed = {k: v for k, v in updated_cookies.items() if credentials.get(k) != v}
            if changed:
                try:
                    from app.services.publish.credential_history import (
                        apply_credentials_update,
                    )
                    from app.services.publish.credentials_crypto import decrypt, encrypt
                    conn = await get_db_conn()
                    try:
                        merged = {**credentials, **changed}
                        enc = encrypt(merged)
                        await apply_credentials_update(
                            conn, account_id, enc,
                            source_note="Cookie 保活轮换回写",
                        )
                    finally:
                        await conn.close()
                    logger.info(
                        "[cookie_daemon] account=%s cookie 已回写更新字段=%s",
                        account_id, sorted(changed),
                    )
                    if owner_uid:
                        try:
                            from app.services.publish.login_profile_store import save_cookies_sync

                            snapshot = merged.get("__cookie_jar__")
                            if not isinstance(snapshot, list) or not snapshot:
                                snapshot = CookieRefreshDaemon._build_playwright_cookies(
                                    platform, merged, login_url
                                )
                            saved = await asyncio.to_thread(
                                save_cookies_sync, owner_uid, platform, account_id, snapshot
                            )
                            if not saved:
                                logger.info(
                                    "[cookie_daemon] account=%s 云端登录态同步跳过(无有效快照)",
                                    account_id,
                                )
                        except Exception as snap_err:  # noqa: BLE001 —— 云端同步失败不影响保活
                            logger.warning(
                                "[cookie_daemon] account=%s 云端登录态同步失败: %s",
                                account_id, snap_err,
                            )
                except Exception as e:
                    logger.warning(
                        "[cookie_daemon] account=%s cookie 回写失败(不影响保活结论): %s",
                        account_id, e,
                    )

        if alive:
            msg = f"Cookie 保活成功,访问 {self._visit_url(platform, login_url)}"
            await self._stamp_verified(account_id, msg)
            return RefreshResult(
                account_id=account_id, platform=platform, success=True,
                message=msg, duration_ms=duration,
            )
        return RefreshResult(
            account_id=account_id, platform=platform, success=False,
            message="Cookie 保活校验未通过,登录态可能已过期", duration_ms=duration,
        )

    async def _stamp_verified(self, account_id: int, message: str) -> None:
        """保活成功即"凭证确认有效",戳新 last_verified_at(2026-09-29)。

        此前只有 cookie 轮换回写路径(apply_credentials_update)才顺带戳;访问成功但
        平台没轮换 cookie 时(常态),健康度永远停留在旧时间 —— 自动保活做了也
        "看不见",用户仍需操心。失败只告警不影响保活结论。手动端点
        (account_groups.refresh_cookie)的同名戳保留,幂等无害。
        """
        try:
            conn = await get_db_conn()
            try:
                await conn.execute(
                    "UPDATE publish_accounts SET last_verified_at=NOW(),"
                    " last_verify_msg=$1 WHERE id=$2",
                    message, account_id,
                )
            finally:
                await conn.close()
        except Exception as e:
            logger.warning(
                "[cookie_daemon] account=%s last_verified_at 戳新失败(不影响保活): %s",
                account_id, e,
            )

    @staticmethod
    def _visit_url(platform: str, login_url: str) -> str:
        """保活访问地址:有已登录后台入口的平台访问后台(与 cookie_session 同源),
        不访问登录页;无后台入口的平台保留原登录地址兜底。"""
        from app.services.publish.cookie_session import COOKIE_HOME_URLS

        return COOKIE_HOME_URLS.get(platform) or login_url

    @staticmethod
    def _visit_and_check(platform: str, login_url: str, credentials: dict[str, Any]) -> tuple[bool, dict[str, str]]:
        """同步版保活：默认用**无头 Chromium**（本机 Chrome --headless，独立进程无窗口）
        访问平台后台，返回(登录态是否仍有效, 平台最终下发的 cookie 值)。

        2026-12-29 铁律修正：不再优先连智汇AI内置浏览器 CDP 开页 —— CDP new_page 在桌面端
        会冒出独立浏览器窗口（违反「禁止任何独立浏览器窗口」铁律）。仅当本机找不到无头内核
        时才回退自有浏览器。
        """
        from playwright.sync_api import sync_playwright

        from app.services.own_browser import OwnBrowserUnavailable, connect_sync
        from app.services.publish.cookie_session import (
            COOKIE_HOME_URLS,
            LOGIN_BODY_MARKERS,
            _login_redirect,
        )
        from app.services.scan_login import PLATFORM_SCAN_CONFIG

        cfg = PLATFORM_SCAN_CONFIG[platform]
        visit_url = CookieRefreshDaemon._visit_url(platform, login_url)
        with sync_playwright() as p:
            launched_headless: Any = None
            from app.services.publish.anti_risk.browser_factory import (
                resolve_headless_browser_executable,
            )

            exe = resolve_headless_browser_executable()
            if exe:
                launch_kwargs: dict[str, Any] = {
                    "headless": True,
                    "args": [
                        "--no-sandbox",
                        "--disable-setuid-sandbox",
                        "--disable-dev-shm-usage",
                        "--disable-gpu",
                        "--disable-blink-features=AutomationControlled",
                    ],
                    "executable_path": exe,
                }
                launched_headless = p.chromium.launch(**launch_kwargs)
                context = launched_headless.new_context(
                    viewport={"width": 1280, "height": 800},
                    locale="zh-CN",
                    timezone_id="Asia/Shanghai",
                    user_agent=(
                        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 "
                        "(KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36"
                    ),
                )
            else:
                try:
                    _own_browser, context = connect_sync(p, label=f"cookie_refresh:{platform}")
                except OwnBrowserUnavailable:
                    launch_kwargs = {
                        "headless": True,
                        "args": [
                            "--no-sandbox",
                            "--disable-setuid-sandbox",
                            "--disable-dev-shm-usage",
                            "--disable-gpu",
                            "--disable-blink-features=AutomationControlled",
                        ],
                    }
                    launched_headless = p.chromium.launch(**launch_kwargs)
                    context = launched_headless.new_context(
                        viewport={"width": 1280, "height": 800},
                        locale="zh-CN",
                        timezone_id="Asia/Shanghai",
                    )
            try:
                # 优先使用内置浏览器 profile 的现役登录态；现役没有该平台登录 Cookie
                # 时再把账号快照补种进去，避免旧快照覆盖用户刚在里面登录的新会话。
                # 无头兜底是新开的空上下文，live_names 为空 ⇒ 自动走 should_seed 投递。
                cookies_list = CookieRefreshDaemon._build_playwright_cookies(
                    platform, credentials, visit_url
                )
                live_cookies = context.cookies()
                live_names = {str(c.get("name") or "") for c in (live_cookies or [])}
                if platform == "youtube":
                    auth_names = {"SID", "HSID", "SSID", "SAPISID", "__Secure-1PSID", "__Secure-3PSID", "LOGIN_INFO"}
                    should_seed = not bool(auth_names & live_names)
                else:
                    expected_names = {str(c.get("name") or "") for c in cookies_list}
                    should_seed = not bool(expected_names & live_names)
                if should_seed and cookies_list:
                    context.add_cookies(cookies_list)
                page = context.new_page()
                try:
                    page.goto(visit_url, wait_until="domcontentloaded", timeout=30000)
                    page.wait_for_timeout(_VISIT_WAIT_SECONDS * 1000)
                    final_cookies = context.cookies()
                    final_names = {c["name"] for c in final_cookies}
                    target = cfg["success_cookies"][0]
                    updated = CookieRefreshDaemon._merge_rotated_cookies(
                        credentials, final_cookies
                    )
                    if platform in COOKIE_HOME_URLS:
                        alive = not _login_redirect(platform, page.url)
                        if alive:
                            markers = LOGIN_BODY_MARKERS.get(platform, ())
                            if markers:
                                body = page.inner_text("body")
                                alive = not any(marker in body for marker in markers)
                    else:
                        alive = target in final_names
                    return alive, updated
                finally:
                    try:
                        context.close()
                    except Exception:
                        pass
            finally:
                if launched_headless is not None:
                    try:
                        launched_headless.close()
                    except Exception:
                        pass

    @staticmethod
    def _build_playwright_cookies(
        platform: str, credentials: dict[str, Any], url: str
    ) -> list[Any]:
        """注入浏览器用的 cookie 列表:有 __cookie_jar__ 时走 cookie_session 单源解析,
        保住 domain/path/httpOnly/expires/__Host- 语义;无 jar 才回落到扁平字典按 url 补域。"""
        try:
            from app.services.publish.cookie_session import build_cookie_list

            jar_cookies = build_cookie_list(platform, credentials)
            if jar_cookies:
                return jar_cookies
        except Exception as e:  # noqa: BLE001 — 解析失败回落旧路径,不阻断保活
            logger.warning("[cookie_daemon] cookie_session 解析失败,回落扁平注入: %s", e)
        return CookieRefreshDaemon._build_cookies(credentials, url)

    @staticmethod
    def _merge_rotated_cookies(
        credentials: dict[str, Any], final_cookies: list[dict[str, Any]]
    ) -> dict[str, Any]:
        """把浏览器最终持有的 cookie 合并回凭证(含 __cookie_jar__ 轮换值/过期时间)。"""
        final_by_name: dict[str, list[dict[str, Any]]] = {}
        for c in final_cookies:
            name = str(c.get("name") or "")
            value = c.get("value")
            if name and value not in (None, ""):
                final_by_name.setdefault(name, []).append(c)

        updated: dict[str, Any] = {}
        for name, old in credentials.items():
            if name == "__cookie_jar__" or not isinstance(old, str) or not old:
                continue
            candidates = final_by_name.get(str(name))
            if candidates:
                updated[name] = str(candidates[0]["value"])

        jar = credentials.get("__cookie_jar__")
        if isinstance(jar, list):
            new_jar: list[Any] = []
            changed = False
            for entry in jar:
                if not isinstance(entry, dict):
                    new_jar.append(entry)
                    continue
                copy = dict(entry)
                name = str(entry.get("name") or "")
                domain = str(entry.get("domain") or "").lstrip(".").lower()
                candidates = final_by_name.get(name, [])
                exact = [
                    c for c in candidates
                    if str(c.get("domain") or "").lstrip(".").lower() == domain
                ]
                matched = (exact or candidates or [None])[0]
                if matched is not None:
                    new_value = str(matched.get("value") or "")
                    if new_value and copy.get("value") != new_value:
                        copy["value"] = new_value
                        changed = True
                    expires = matched.get("expires")
                    if isinstance(expires, (int, float)) and expires > 0:
                        if float(copy.get("expires") or 0) != float(expires):
                            copy["expires"] = expires
                            changed = True
                new_jar.append(copy)
            if changed:
                updated["__cookie_jar__"] = new_jar
        return updated

    @staticmethod
    def _build_cookies(credentials: dict[str, Any], url: str) -> list[SetCookieParam]:
        """把凭证 dict 转为 Playwright add_cookies 格式。"""
        from urllib.parse import urlparse
        parsed = urlparse(url)
        domain = parsed.hostname or ""
        # 去掉前导点,Playwright 接受 example.com
        domain = domain.lstrip(".")
        if not domain:
            return []
        out: list[SetCookieParam] = []
        for name, value in credentials.items():
            if not isinstance(value, str) or not value:
                continue
            out.append({
                "name": name,
                "value": value,
                "domain": domain,
                "path": "/",
                "httpOnly": False,
                "secure": parsed.scheme == "https",
                "sameSite": "Lax",
            })
        return out

    def get_refresh_stats(self) -> RefreshStats:
        return self._stats


# 模块级单例
cookie_daemon = CookieRefreshDaemon()


# =============================================================================
# API 端点
# =============================================================================
@router.get("/stats")
async def get_stats(request: Request) -> dict[str, Any]:
    """查询保活统计。"""
    _get_user_id(request)  # 鉴权
    cookie_daemon.ensure_started()
    s = cookie_daemon.get_refresh_stats()
    return _ok({
        "total": s.total,
        "success": s.success,
        "failed": s.failed,
        "skipped": s.skipped,
        "last_run_at": s.last_run_at,
        "running": s.running,
        "interval_hours": _INTERVAL_HOURS,
        "auto_enabled": _AUTO_ENABLED,
    })


@router.post("/trigger")
async def trigger_refresh(request: Request) -> dict[str, Any]:
    """手动触发全量保活(异步执行,立即返回)。"""
    _get_user_id(request)  # 鉴权
    cookie_daemon.ensure_started()
    # 后台触发,不阻塞响应
    spawn(cookie_daemon.refresh_all_accounts(), name="cookie-refresh-manual")
    return _ok({"triggered": True}, "保活任务已触发,后台执行中")
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
