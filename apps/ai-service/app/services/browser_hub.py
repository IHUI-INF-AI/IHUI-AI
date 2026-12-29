# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
# mypy: disable-error-code="no-any-return"

"""Browser Hub 服务(2026-07-31 新增,2026-07-31 重构为 sync_playwright)。

需求:用户要求内置浏览器是"完整 Chrome"。
当前 WorkPanel 是 iframe 架构,受 X-Frame-Options 限制无法打开第三方平台登录页。
本服务用 CDP(Chrome DevTools Protocol)远程控制真实 Chromium,通过 WebSocket
推送画面帧 + 接收鼠标键盘事件,实现"内置完整 Chrome"体验。

架构(2026-07-31 重构):
- 用 sync_playwright + ThreadPoolExecutor(max_workers=1) 运行所有 Playwright 操作
- 原因:uvicorn --reload 模式下,子进程的 event loop 是 SelectorEventLoop,
  async_playwright().start() 需要 asyncio.create_subprocess_exec 启动 node driver,
  SelectorEventLoop 不支持 → NotImplementedError。
  sync_playwright 用 subprocess.Popen,不依赖 asyncio subprocess,无此问题。
- 对外保持 async 接口不变(用 loop.run_in_executor 包装 sync 调用)
- screencast/navigation 回调用 asyncio.run_coroutine_threadsafe 跨线程传递到 main loop

CDP 关键 API:
- Page.startScreencast - 推送 JPEG/PNG 画面帧
- Page.stopScreencast - 停止推流
- Input.dispatchMouseEvent - 鼠标事件
- Input.dispatchKeyEvent - 键盘事件
- Network.getCookies - 获取 cookies(扫码登录后检测)
- Page.navigate - 导航(通过 page.goto 实现)
"""
from __future__ import annotations

import asyncio
import contextlib
import csv
import io
import json
import os
import shutil
import sys
import tempfile
import threading
import time
import uuid
import weakref
from collections import deque
from collections.abc import Callable, Coroutine
from concurrent.futures import ThreadPoolExecutor
from dataclasses import dataclass
from pathlib import Path
from typing import Any, Literal, TypeVar, cast
from urllib.parse import parse_qs, urlparse

from playwright.sync_api import (
    Browser,
    BrowserContext,
    Page,
    ViewportSize,
    sync_playwright,
)

from ..core.background_tasks import spawn
from ..core.logging import get_logger
from .browser_secret_store import (
    StorageStateError,
    decrypt_storage_state,
    encrypt_storage_state,
)
from .browser_task import (
    CHECKPOINT_WAIT_TIMEOUT_SECONDS,
    TaskValidationError,
    active_checkpoint,
    checkpoint_snapshot,
    checkpoint_timed_out,
    checkpoint_wait_remaining,
    first_unfinished_match,
    mark_checkpoint_active,
    mark_checkpoint_done,
    normalize_task,
    task_progress,
    task_snapshot,
)

logger = get_logger(__name__)

# 人工闸识别(2026-11-25):与 web 侧 browser-pip-core 的 looksLikeHumanGate 同一套
# 结构判据 —— 路径整段 / 主机前缀 / query 键名,不用子串。`/blog/how-to-login`
# 这类内容页不能误判成登录页;误报会让状态条一直喊"需要验证",比不提示更伤信任。
_GATE_PATH_SEGMENTS = frozenset({
    "login", "log-in", "log_in", "signin", "sign-in", "sign_in",
    "verify", "verification", "captcha", "challenge", "2fa",
    "two-factor", "sso", "passport", "oauth", "authorize",
})
_GATE_QUERY_KEYS = frozenset({"verify", "verification", "captcha", "login", "signin", "sso"})
_GATE_HOST_PREFIXES = ("login.", "signin.", "sso.", "auth.", "passport.")


def detect_human_gate(url: str | None) -> bool:
    """URL 是否像登录/验证/风控页。只做提示,不做"必须接管"的判定。"""
    if not url:
        return False
    try:
        parsed = urlparse(url)
    except ValueError:
        return False
    host = (parsed.hostname or "").lower()
    if not host:
        return False
    if host.startswith(_GATE_HOST_PREFIXES):
        return True
    segments = {segment.lower() for segment in parsed.path.split("/") if segment}
    if segments & _GATE_PATH_SEGMENTS:
        return True
    query_keys = set(parse_qs(parsed.query, keep_blank_values=True))
    return bool(query_keys & _GATE_QUERY_KEYS)


# 2026-11-25:活跃会话弱引用表。提问/审批这类"人必须介入"的信号发生在别的模块,
# 它们不该反向依赖 BrowserHub 实例;按属主把信号扇出到已打开的会话就够了。
_ACTIVE_SESSIONS: weakref.WeakSet[Any] = weakref.WeakSet()

# 2026-11-25:人工介入信号可能同时来自多处(提问、审批),简单"谁最后说话谁定
# phase"会让先结束的一方把仍在等待的另一方顶回 running。这里按来源记名:
# 只要还有任意一个来源在等,phase 就是 waiting;全部撤走才回 running。
_ATTENTION_SOURCES: dict[str, set[str]] = {}


async def set_user_attention(
    user_id: str | None, source: str, active: bool
) -> int:
    """登记/撤销某用户的一路人工介入来源,并按剩余来源扇出 phase。

    返回命中的会话数。source 必须是稳定的来源名(``agent-question`` /
    ``tool-approval``),不能用会变化的文案充当键。
    """
    if not user_id:
        return 0
    sources = _ATTENTION_SOURCES.setdefault(user_id, set())
    if active:
        sources.add(source)
    else:
        sources.discard(source)
    if sources:
        phase, reason = "waiting", sorted(sources)[0]
    else:
        _ATTENTION_SOURCES.pop(user_id, None)
        phase, reason = "running", None
    hits = 0
    for session in list(_ACTIVE_SESSIONS):
        if getattr(session, "owner_user_id", None) != user_id:
            continue
        # 检查点已经在等时,reason 保持 checkpoint:<label>(浮窗要显示具体步骤);
        # 审批/提问的 waiting 不抢这条文案,等检查点恢复后再按来源重新判定。
        if phase == "waiting" and active_checkpoint(session._task) is not None:
            hits += 1
            continue
        await session.set_phase(phase, reason, source="manual")
        hits += 1
    return hits


def attention_reason(user_id: str | None) -> str | None:
    """该用户当前仍在等的人工介入来源(排序后取第一个);无则 None。"""
    if not user_id:
        return None
    sources = _ATTENTION_SOURCES.get(user_id)
    if not sources:
        return None
    return sorted(sources)[0]


async def notify_user_attention(
    user_id: str | None, phase: str, reason: str | None = None
) -> int:
    """把某用户所有在役浏览器会话切到 phase(供 chat/agent 的等待事件调用)。

    兼容旧调用:只切一次状态,不参与来源记名。多来源场景请用
    :func:`set_user_attention`。
    """
    if not user_id:
        return 0
    hits = 0
    for session in list(_ACTIVE_SESSIONS):
        if getattr(session, "owner_user_id", None) != user_id:
            continue
        await session.set_phase(phase, reason, source="manual")
        hits += 1
    return hits


_T = TypeVar("_T")


# ---------------------------------------------------------------------------
# 导航 URL 的 SSRF 闸(2026-11-01 安全强化,高危)
# ---------------------------------------------------------------------------
# 缺陷:`NavigateRequest.url` 是裸 str,`create_session(url=...)` 同样不校验 ⇒ 任意登录
# 用户可让服务端 Chromium 打开 `http://169.254.169.254/latest/meta-data/`、内网
# Redis/管理面,再用 `/screenshot` 或 title/url 把内容读回,也能靠报错做端口探测。
#
# 判据复用:协议/端口/IP/DNS 一律走 `screenshot_service._validate_url_ssrf`(与
# `fetch_url` 同一把尺子,本模块不复制第二份"什么算内网")。
# 额外两条本面独有的收紧:
#   ① 本服务自身端口段 8800-8810 一律拒(8801 在既有 `_ALLOWED_PORTS` 里,而它正是
#      本机 web/后端进程段 —— 浏览器不需要回访自己的控制面);
#   ② 目标解析/IP 判定沿用同一函数(它已覆盖 169.254.0.0/16 云元数据、127.0.0.0/8、
#      ::1 与 RFC1918),这里不另列一份网段表,避免两处漂移。
#
# 重定向:Playwright 的 `page.goto` 会自己跟 302/303/307,入口校验只看首跳 ⇒ 逐跳复检
# 必须放在**请求层**。选 route 拦截(而不是 goto 前用 httpx 预探):预探看到的重定向链
# 与 Chromium 实际走的链可能不同(UA/Cookie/JS 跳转),且预探本身是第二条网络路径与
# 第二份判据;route 层复用的是既有 `_route_ssrf_guard`,每次真实请求(含重定向与子资源)
# 都过同一把尺子。
_BROWSER_SELF_PORT_RANGE = (8800, 8810)


def _validate_browser_navigate_url(url: str) -> tuple[bool, str]:
    """浏览器导航前的 SSRF 准入。返回 ``(ok, reason)``;ok=False 时调用方不得 goto。"""
    from .screenshot_service import _validate_url_ssrf

    if not isinstance(url, str) or not url.strip():
        return False, "导航 URL 为空"
    ok, reason = _validate_url_ssrf(url)
    if not ok:
        return False, reason
    try:
        parsed = urlparse(url)
        port = parsed.port
    except ValueError as e:
        return False, f"URL 端口非法: {e}"
    low, high = _BROWSER_SELF_PORT_RANGE
    if port is not None and low <= port <= high:
        return False, f"端口 {port} 属于本服务自身端口段({low}-{high}),禁止浏览器访问"
    return True, ""


def _ssrf_route_filter(route: Any) -> None:
    """Playwright route 处理器:逐请求过 SSRF 尺,合法则放行(continue_)。"""
    from .screenshot_service import _route_ssrf_guard

    if _route_ssrf_guard(route):
        return
    route.continue_()



# ---------------------------------------------------------------------------
# 反自动化 / 风控墙检测(2026-08-02)
# ---------------------------------------------------------------------------
# headless Playwright 常见指纹泄漏(webdriver=true / plugins 空 / languages 缺失)
# → 抖音/微信等反爬站点风控拦截,表现为"页面显示但点不动"(验证墙)。
_ANTI_DETECT_SCRIPT = """
// 隐藏 webdriver + 补齐常见指纹,规避自动化检测
Object.defineProperty(navigator, 'webdriver', { get: () => undefined });
Object.defineProperty(navigator, 'languages', { get: () => ['zh-CN', 'zh', 'en'] });
Object.defineProperty(navigator, 'plugins', { get: () => [1, 2, 3, 4, 5] });
Object.defineProperty(navigator, 'mimeTypes', { get: () => [1, 2, 3, 4, 5] });
window.chrome = window.chrome || { runtime: {} };
"""

# 反爬/风控墙文案(命中任意一个 → 判定为验证墙,需重建会话)
_ANTI_BOT_MARKERS = (
    "环境异常",
    "安全验证",
    "访问过于频繁",
    "请完成验证",
    "身份验证",
    "人机验证",
    "滑块验证",
    "verify you are human",
    "unusual traffic",
    "access denied",
)

# 近空白检测适用域名(风控墙高发站点,避免误伤正常轻量页面)
_CHALLENGE_SENSITIVE_HOSTS = (
    "weixin.qq.com",
    "douyin.com",
    "weibo.com",
    "zhihu.com",
    "bilibili.com",
    "xiaohongshu.com",
    "toutiao.com",
    "x.com",
    "youtube.com",
)


def _looks_like_challenge(page: Page) -> bool:
    """检测页面是否处于反爬/风控墙(验证墙或近乎空白的加载失败页)。

    仅在 executor 线程调用(sync Playwright)。
    """
    try:
        text = (page.inner_text("body") or "").strip()
    except Exception:
        return False
    lowered = text.lower()
    if any(m in lowered for m in _ANTI_BOT_MARKERS):
        return True
    # 敏感站点:已渲染但 body 几乎空白(有 JS 逻辑却无内容 → 大概率被墙)
    if len(text) < 40:
        try:
            host = (page.url or "").split("//")[-1].split("/")[0].lower()
        except Exception:
            return False
        if not any(h in host for h in _CHALLENGE_SENSITIVE_HOSTS):
            return False
        try:
            scripts = page.evaluate("document.scripts.length") or 0
            imgs = page.evaluate("document.images.length") or 0
        except Exception:
            return False
        return bool(scripts) and imgs <= 2
    return False


# ---------------------------------------------------------------------------
# Chromium 可执行文件查找(复用 scan_login.py 逻辑)
# ---------------------------------------------------------------------------
_SYSTEM_BROWSER_CANDIDATES = (
    ("PROGRAMFILES(X86)", r"Microsoft\Edge\Application\msedge.exe"),
    ("PROGRAMFILES", r"Microsoft\Edge\Application\msedge.exe"),
    ("PROGRAMFILES", r"Google\Chrome\Application\chrome.exe"),
    ("PROGRAMFILES(X86)", r"Google\Chrome\Application\chrome.exe"),
    ("LOCALAPPDATA", r"Google\Chrome\Application\chrome.exe"),
)


def _resolve_locator(page: Any, selector: str) -> Any:
    """把裸 ID 写法(`site-search`)解析成 `#site-search`，其余选择器原样使用。

    模型有时会漏掉 CSS 的 `#`；若直接按标签选择器查会超时 30 秒。这里先
    用 count() 快速判断同名 ID 是否存在，存在则优先用 ID，不存在再按原样查。
    """
    text = str(selector or "").strip()
    if (
        text
        and text[0] not in "#.[:*"
        and " " not in text
        and ">" not in text
        and "[" not in text
    ):
        try:
            id_locator = page.locator("#" + text)
            if id_locator.count() > 0:
                return id_locator.first
        except Exception:  # noqa: BLE001 - 纯探测，失败就回退原选择器
            pass
    return page.locator(text).first


def _find_chromium_executable() -> str | None:
    """查找可用的 Chromium 可执行文件路径。

    优先级:
    1. PLAYWRIGHT_BROWSERS_PATH 环境变量指向的路径(D 盘)
    2. Windows 默认路径(C:\\Users\\<user>\\AppData\\Local\\ms-playwright)
    3. 返回 None(让 Playwright 自己解析)
    """
    import os
    from pathlib import Path

    env_path = os.environ.get("PLAYWRIGHT_BROWSERS_PATH")
    if env_path:
        candidate = Path(env_path) / "chromium-1228" / "chrome-win64" / "chrome.exe"
        if candidate.exists():
            return str(candidate)
        candidate = (
            Path(env_path)
            / "chromium_headless_shell-1228"
            / "chrome-headless-shell-win64"
            / "chrome-headless-shell.exe"
        )
        if candidate.exists():
            return str(candidate)

    home = Path.home()
    candidate = home / "AppData" / "Local" / "ms-playwright" / "chromium-1228" / "chrome-win64" / "chrome.exe"
    if candidate.exists():
        return str(candidate)

    # 2026-11-25 立:开发机没有 Playwright 下载的 Chromium 时,回落到系统
    # Edge/Chrome。两者都是 Chromium 内核,Playwright 的 launch(executable_path=...)
    # 实测可用;否则 Browser Hub/画中画在此类机器上直接 500,连会话都建不出来。
    for env_name, rel in _SYSTEM_BROWSER_CANDIDATES:
        root = os.environ.get(env_name)
        if not root:
            continue
        candidate = Path(root) / rel
        if candidate.exists():
            return str(candidate)

    return None


# ---------------------------------------------------------------------------
# 用户本机浏览器探测 + 真实 profile 复用(2026-09-16,"用你自己的浏览器"扫码登录)
# ---------------------------------------------------------------------------
@dataclass(frozen=True)
class SystemBrowser:
    """用户本机的 Chromium 系浏览器(Google Chrome / Microsoft Edge)。"""

    name: str
    exe: Path
    user_data: Path


def _browser_specs() -> list[tuple[str, tuple[str, ...], list[Path], Path | None]]:
    """返回 (显示名, 默认浏览器 ProgId 关键字, exe 候选, User Data 目录) 列表。"""
    local = os.environ.get("LOCALAPPDATA")
    roots = [Path(p) for p in (local, os.environ.get("PROGRAMFILES"), os.environ.get("PROGRAMFILES(X86)")) if p]
    chrome_exes = [r / "Google" / "Chrome" / "Application" / "chrome.exe" for r in roots]
    chrome_exes += [
        Path(r"C:\Program Files\Google\Chrome\Application\chrome.exe"),
        Path(r"C:\Program Files (x86)\Google\Chrome\Application\chrome.exe"),
    ]
    edge_exes = [r / "Microsoft" / "Edge" / "Application" / "msedge.exe" for r in roots]
    edge_exes += [
        Path(r"C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe"),
        Path(r"C:\Program Files\Microsoft\Edge\Application\msedge.exe"),
    ]
    chrome_data = Path(local) / "Google" / "Chrome" / "User Data" if local else None
    edge_data = Path(local) / "Microsoft" / "Edge" / "User Data" if local else None
    return [
        ("Google Chrome", ("chrome",), chrome_exes, chrome_data),
        ("Microsoft Edge", ("msedge", "edge"), edge_exes, edge_data),
    ]


def _default_browser_progid() -> str:
    """读注册表取系统默认浏览器的 ProgId(非 Windows / 读取失败返回空串)。"""
    if sys.platform != "win32":
        return ""
    try:
        import winreg

        with winreg.OpenKey(
            winreg.HKEY_CURRENT_USER,
            r"Software\Microsoft\Windows\Shell\Associations\UrlAssociations\https\UserChoice",
        ) as key:
            return str(winreg.QueryValueEx(key, "ProgId")[0])
    except Exception:  # noqa: BLE001 — 注册表不可读时静默回退
        return ""


def _find_external_browser() -> SystemBrowser | None:
    """定位"用户自己的浏览器":优先系统默认浏览器(Chromium 系),否则 Chrome → Edge。

    默认浏览器是非 Chromium(如 Firefox)时,用 Chrome 兜底并照常复用其 profile。
    """
    progid = _default_browser_progid().lower()
    specs = _browser_specs()
    preferred = 1 if "edge" in progid else 0
    for idx in (preferred, 1 - preferred):
        name, _keywords, exes, user_data = specs[idx]
        exe = next((p for p in exes if p.exists()), None)
        if exe and user_data and user_data.exists():
            return SystemBrowser(name=name, exe=exe, user_data=user_data)
    return None


def _resolve_browser_profile_name(user_data: Path) -> str:
    """从 Local State 读 profile.last_used(用户真正在用的 profile),兜底 Default。"""
    try:
        state = json.loads((user_data / "Local State").read_text(encoding="utf-8"))
        last_used = str(state.get("profile", {}).get("last_used") or "")
        if last_used and (user_data / last_used).is_dir():
            return last_used
    except Exception:  # noqa: BLE001 — Local State 缺失/损坏时用 Default
        pass
    return "Default"


def _domain_suffix(login_url: str) -> str:
    """从平台登录页 URL 推导用于过滤 cookie 的域名后缀(去掉最左子域)。

    `https://passport.bilibili.com/login` → `bilibili.com`;
    `https://www.people.com.cn/` → `people.com.cn`(复合公共后缀取三段)。
    """
    from urllib.parse import urlparse

    host = (urlparse(login_url).hostname or "").lower()
    parts = [p for p in host.split(".") if p]
    if len(parts) <= 2:
        return host
    multi_suffix = {"com.cn", "net.cn", "org.cn", "gov.cn", "com.hk", "com.tw", "co.jp", "co.kr", "com.au"}
    tail2 = ".".join(parts[-2:])
    if tail2 in multi_suffix and len(parts) >= 3:
        return ".".join(parts[-3:])
    return tail2


def read_profile_cookie_names(user_data: Path, domain_suffix: str = "") -> set[str] | None:
    """只读"用户真实浏览器 profile"的 cookie 名集合(外部模式登录检测)。

    返回 None 表示**没读到**(库缺失/被占用/损坏);返回空集合表示**读到了,但该域名下没有
    cookie**(平台未登录)。两者语义不同:前者不能断言"用户没登录",UI 提示也不同。

    cookie 名在 SQLite 里是明文,不需要解密(App-Bound Encryption 只加密 value),
    因此可以在用户日常浏览器照常运行时安全读取:先把库文件复制到临时目录再读,
    避开与浏览器的锁竞争;失败重试若干次,仍失败返回空集合(调用方按"未检测到"处理)。
    """
    import sqlite3

    profile_name = _resolve_browser_profile_name(user_data)
    src = user_data / profile_name / "Network" / "Cookies"
    if not src.exists():
        return None

    tmpdir = Path(tempfile.mkdtemp(prefix="ihui-cookie-read-"))
    names: set[str] = set()
    try:
        dst = tmpdir / "Cookies"
        last_err: Exception | None = None
        for _ in range(4):
            try:
                shutil.copy2(src, dst)
                last_err = None
                break
            except Exception as e:  # noqa: BLE001 — 浏览器可能短暂占用文件
                last_err = e
                time.sleep(0.3)
        if last_err is not None:
            logger.warning(f"[browser_hub] 读取登录态失败(复制 cookie 库): {last_err}")
            return None
        con = sqlite3.connect(f"file:{dst}?mode=ro", uri=True)
        try:
            if domain_suffix:
                rows = con.execute(
                    "select distinct name from cookies where host_key like ?",
                    (f"%{domain_suffix}",),
                ).fetchall()
            else:
                rows = con.execute("select distinct name from cookies").fetchall()
            names = {str(r[0]) for r in rows if r and r[0]}
        finally:
            con.close()
    except Exception as e:  # noqa: BLE001 — 库结构变化/损坏时按"没读到"返回
        logger.warning(f"[browser_hub] 读取登录态失败: {e}")
        return None
    finally:
        shutil.rmtree(tmpdir, ignore_errors=True)
    return names


def _profile_dir_gone(path: str) -> bool:
    """ENOENT 才是真的没了。权限错误不能当成已经删掉。"""
    try:
        os.stat(path)
    except FileNotFoundError:
        return True
    except OSError:
        return False
    return False


def _prepare_scan_profile(user_data: Path, profile_dir: str) -> dict[str, Any]:
    """同步准备扫码临时 profile:清理遗留目录 + 复制登录态副本。

    内含 glob/shutil 文件操作与最多 3 次 ``time.sleep(0.3)`` 重试。
    BUG-9:必须经 ``await asyncio.to_thread(_prepare_scan_profile, ...)`` 调用,
    禁止在事件循环线程内直接跑(否则冻结全部 SSE / 健康检查 / 调度)。
    """
    _cleanup_stale_scan_profiles()
    return _copy_browser_profile(user_data, Path(profile_dir))


def _rmtree_retry(path: str, attempts: int = 5, delay: float = 0.4) -> None:
    """同步重试删除临时目录(含 time.sleep 等待 Chrome 释放句柄)。

    BUG-9:必须经 ``await asyncio.to_thread(...)`` 调用,禁止在事件循环里 sleep。
    读不到或删完仍在,都不把目录说成已经删掉。
    """
    for _ in range(attempts):
        shutil.rmtree(path, ignore_errors=True)
        if _profile_dir_gone(path):
            return
        time.sleep(delay)
    logger.warning("[browser_hub] 临时 profile 删除失败,不能把它说成已经删掉: %s", path)


def _cleanup_stale_scan_profiles(max_age_seconds: float = 2 * 3600) -> int:
    """清理遗留的扫码临时 profile 目录(内含用户登录态副本,不应长期留存)。

    仅处理系统 temp 下前缀为 `ihui-chrome-scan-` 且闲置超过 2 小时的目录(浏览器在用的
    profile 会被持续写入,不会呈现"闲置"状态;单平台排队上限 2 分钟,2 小时足够安全),
    不触碰其它任何路径。只有确认目录已经不在才计入清理数量;读不到或删不掉都不算已清理。
    """
    import glob

    removed = 0
    now = time.time()
    for path in glob.glob(os.path.join(tempfile.gettempdir(), "ihui-chrome-scan-*")):
        try:
            mtime = os.path.getmtime(path)
        except FileNotFoundError:
            continue
        except OSError:
            logger.warning("扫码 profile 读不到,不能把它说成已清理: %s", path)
            continue
        if now - mtime < max_age_seconds:
            continue
        try:
            shutil.rmtree(path)
        except FileNotFoundError:
            continue
        except OSError:
            logger.warning("扫码 profile 删不掉,不能把它说成已清理: %s", path)
            continue
        try:
            os.stat(path)
        except FileNotFoundError:
            removed += 1
        except OSError:
            logger.warning("扫码 profile 删完后读不到,不能把它说成已清理: %s", path)
        else:
            logger.warning("扫码 profile 仍在,不能把它说成已清理: %s", path)
    return removed


def _copy_browser_profile(user_data: Path, dest: Path) -> dict[str, Any]:
    """把用户真实浏览器 profile 的登录态最小文件集复制进临时 profile。

    复制清单(实测约 760KB,只读用户原 profile,不改动其中任何文件):
    - `Local State`:含 cookie 解密密钥,并把 `profile.last_used` 改写为 Default,
      使临时目录无论原 profile 叫什么名字都能被浏览器直接采用;
    - `<profile>/Preferences`:退出态修正为正常,避免"是否恢复页面"气泡;
    - `<profile>/Network/Cookies`:登录态本体;Chrome 自己负责解密
      (DPAPI + App-Bound Encryption 密钥随 Local State 一并复制,实测可正常解密)。

    返回 `{"profile_used", "profile_name", "copied", "error"}`,失败时降级为空 profile
    (仍能打开登录页,只是需要在该窗口内重新登录)。
    """
    info: dict[str, Any] = {"profile_used": False, "profile_name": "", "copied": [], "error": None}
    profile_name = _resolve_browser_profile_name(user_data)
    src_profile = user_data / profile_name
    (dest / "Default" / "Network").mkdir(parents=True, exist_ok=True)

    def _copy(src: Path, dst: Path) -> None:
        last_err: Exception | None = None
        for _ in range(3):
            try:
                shutil.copy2(src, dst)
                return
            except Exception as e:  # noqa: BLE001 — 日常浏览器可能短暂占用,重试后放弃
                last_err = e
                time.sleep(0.3)
        raise last_err if last_err else RuntimeError(f"复制失败: {src}")

    try:
        try:
            state = json.loads((user_data / "Local State").read_text(encoding="utf-8"))
        except Exception:  # noqa: BLE001
            state = {}
        if isinstance(state, dict):
            prof = state.setdefault("profile", {})
            if isinstance(prof, dict):
                prof["last_used"] = "Default"
        (dest / "Local State").write_text(json.dumps(state, ensure_ascii=False), encoding="utf-8")
        info["copied"].append("Local State")

        prefs_src = src_profile / "Preferences"
        if prefs_src.exists():
            try:
                prefs = json.loads(prefs_src.read_text(encoding="utf-8"))
                if isinstance(prefs, dict):
                    prof = prefs.setdefault("profile", {})
                    if isinstance(prof, dict):
                        prof["exit_type"] = "Normal"
                        prof["exited_cleanly"] = True
                (dest / "Default" / "Preferences").write_text(
                    json.dumps(prefs, ensure_ascii=False), encoding="utf-8"
                )
                info["copied"].append("Preferences")
            except Exception as e:  # noqa: BLE001 — Preferences 非必需
                logger.debug(f"[browser_hub] 复制 Preferences 跳过: {e}")

        for rel in ("Network/Cookies", "Network/Cookies-journal"):
            src = src_profile / rel
            if src.exists():
                _copy(src, dest / "Default" / rel)
                info["copied"].append(rel)
        if "Network/Cookies" not in info["copied"]:
            raise RuntimeError(f"未找到登录态数据库: {src_profile / 'Network' / 'Cookies'}")

        info["profile_used"] = True
        info["profile_name"] = profile_name
    except Exception as e:  # noqa: BLE001 — 任何失败都降级为"空 profile 打开",不阻断扫码
        info["error"] = str(e)
        logger.warning(f"[browser_hub] 复用用户浏览器登录态失败,退回空 profile: {e}")
    return info


# ---------------------------------------------------------------------------
# 键名 → Windows Virtual Key Code 映射(常用键)
# ---------------------------------------------------------------------------
def _key_to_vk_code(key: str) -> int:
    """键名 → Windows Virtual Key Code。"""
    vk_map = {
        "Enter": 13, "Return": 13,
        "Tab": 9,
        "Backspace": 8,
        "Delete": 46,
        "Escape": 27, "Esc": 27,
        "ArrowUp": 38, "Up": 38,
        "ArrowDown": 40, "Down": 40,
        "ArrowLeft": 37, "Left": 37,
        "ArrowRight": 39, "Right": 39,
        "Home": 36,
        "End": 35,
        "PageUp": 33,
        "PageDown": 34,
        "Space": 32, " ": 32,
        "Control": 17, "Ctrl": 17,
        "Shift": 16,
        "Alt": 18,
        "Meta": 91, "Win": 91, "OS": 91,
        "CapsLock": 20,
        "F1": 112, "F2": 113, "F3": 114, "F4": 115,
        "F5": 116, "F6": 117, "F7": 118, "F8": 119,
        "F9": 120, "F10": 121, "F11": 122, "F12": 123,
    }
    if key in vk_map:
        return vk_map[key]
    if len(key) == 1:
        return ord(key.upper())
    return 0


# ---------------------------------------------------------------------------
# 浏览器运行时观测:console / network 环形缓冲(2026-11-08)
# ---------------------------------------------------------------------------
# 遵循统一工程规范
# 不能只看截图,还要能读到"页面自己说了什么"(报错/警告)与"页面发了什么请求"
# (状态码/耗时/失败原因)。这里只做**录制 + 归一化 + 有界留存**,判定留给读取面。
#
# 三条纪律:
#   ① 有界:环形缓冲固定容量,超限丢最旧并累计 dropped —— "被截断"必须能被看到;
#   ② 截断:单条文本截到 EVENT_TEXT_LIMIT,防一条超长日志撑爆模型上下文;
#   ③ 不过滤丢弃:level/关键字过滤只在读取时做,录制面不因过滤丢事件。
CONSOLE_MAX_EVENTS = 500
NETWORK_MAX_EVENTS = 500
EVENT_TEXT_LIMIT = 2000
CONSOLE_LEVELS = frozenset({"error", "warning", "info", "log", "debug"})
_CONSOLE_LEVEL_ALIASES = {"warn": "warning", "verbose": "debug", "trace": "debug", "assert": "error"}


def normalize_console_level(raw: str | None) -> str:
    """CDP console 类型 → 五个稳定 level;未知按 log(不丢事件)。"""
    value = str(raw or "log").strip().lower()
    value = _CONSOLE_LEVEL_ALIASES.get(value, value)
    return value if value in CONSOLE_LEVELS else "log"


def _remote_object_text(obj: Any) -> str:
    """CDP RemoteObject → 可读文本(value > unserializableValue > description > type)。"""
    if not isinstance(obj, dict):
        return str(obj)
    if "value" in obj:
        value = obj["value"]
        if isinstance(value, str):
            return value
        try:
            return json.dumps(value, ensure_ascii=False, default=str)
        except Exception:  # noqa: BLE001 - 序列化失败只影响展示,不影响录制
            return str(value)
    for key in ("unserializableValue", "description"):
        value = obj.get(key)
        if value:
            return str(value)
    return str(obj.get("type") or "")


class BrowserEventBuffer:
    """固定容量事件环形缓冲(线程安全)。

    写入发生在 CDP 回调(executor 线程),读取发生在 main loop,故用 Lock 保护。
    超过容量丢**最旧**一条并累加 dropped,读取面据此判断"是否还有更早的事件"。
    """

    def __init__(
        self, max_events: int = CONSOLE_MAX_EVENTS, text_limit: int = EVENT_TEXT_LIMIT
    ) -> None:
        self._max = max(1, int(max_events))
        self._text_limit = max(1, int(text_limit))
        self._events: deque[dict[str, Any]] = deque()
        self._lock = threading.Lock()
        self._dropped = 0
        self._seq = 0

    @property
    def capacity(self) -> int:
        return self._max

    @property
    def dropped(self) -> int:
        with self._lock:
            return self._dropped

    def __len__(self) -> int:
        with self._lock:
            return len(self._events)

    def append(self, event: dict[str, Any]) -> dict[str, Any]:
        """归一化并写入环形缓冲,返回落库后的条目。"""
        with self._lock:
            self._seq += 1
            item = dict(event)
            item["seq"] = self._seq
            for key in ("text", "url", "errorText", "mimeType"):
                value = item.get(key)
                if isinstance(value, str):
                    item[key] = value[: self._text_limit]
            self._events.append(item)
            while len(self._events) > self._max:
                self._events.popleft()
                self._dropped += 1
            return item

    def snapshot(
        self,
        *,
        limit: int = 50,
        predicate: Callable[[dict[str, Any]], bool] | None = None,
    ) -> list[dict[str, Any]]:
        """按时间序取最近条目:先过滤,再截取尾部 limit 条。"""
        with self._lock:
            items = list(self._events)
        if predicate is not None:
            items = [item for item in items if predicate(item)]
        cap = max(1, int(limit))
        return items[-cap:]


def _console_event_from_cdp(params: dict[str, Any]) -> dict[str, Any]:
    """Runtime.consoleAPICalled → 归一化条目。"""
    raw_args = params.get("args") or []
    parts = [_remote_object_text(arg) for arg in raw_args] if isinstance(raw_args, list) else []
    return {
        "level": normalize_console_level(params.get("type")),
        "source": "console",
        "type": str(params.get("type") or "log"),
        "text": " ".join(part for part in parts if part),
        "url": str(params.get("url") or ""),
        "line": params.get("lineNumber"),
        "column": params.get("columnNumber"),
        "timestamp": params.get("timestamp"),
    }


def _exception_event_from_cdp(params: dict[str, Any]) -> dict[str, Any]:
    """Runtime.exceptionThrown → 归一化条目(未捕获异常一律 error)。"""
    details = params.get("exceptionDetails") or {}
    if not isinstance(details, dict):
        details = {}
    exception = details.get("exception")
    text = _remote_object_text(exception) if isinstance(exception, dict) else ""
    if not text:
        text = str(details.get("text") or "")
    return {
        "level": "error",
        "source": "exception",
        "type": "uncaught",
        "text": text,
        "url": str(details.get("url") or params.get("url") or ""),
        "line": details.get("lineNumber"),
        "column": details.get("columnNumber"),
        "timestamp": params.get("timestamp"),
    }


def _log_entry_event_from_cdp(params: dict[str, Any]) -> dict[str, Any]:
    """Log.entryAdded → 归一化条目(浏览器/网络层日志)。"""
    entry = params.get("entry") or {}
    if not isinstance(entry, dict):
        entry = {}
    return {
        "level": normalize_console_level(entry.get("level")),
        "source": "log",
        "type": str(entry.get("source") or "log"),
        "text": str(entry.get("text") or ""),
        "url": str(entry.get("url") or ""),
        "line": entry.get("lineNumber"),
        "column": None,
        "timestamp": entry.get("timestamp"),
    }


class NetworkRecorder:
    """把 Network.* 事件合并成"一条请求一行"。

    requestWillBeSent 建档 → responseReceived 补状态 → loadingFinished/Failed 落库。
    未完成的请求**不落库**(半条记录会把"还在飞"误报成"已完成"),但读取面可通过
    `pending` 计数知道还有多少在途。
    """

    _PENDING_LIMIT = 2000

    def __init__(self, buffer: BrowserEventBuffer) -> None:
        self._buffer = buffer
        self._pending: dict[str, dict[str, Any]] = {}
        self._lock = threading.Lock()

    @property
    def pending_count(self) -> int:
        with self._lock:
            return len(self._pending)

    def on_request_will_be_sent(self, params: dict[str, Any]) -> None:
        request_id = str(params.get("requestId") or "")
        if not request_id:
            return
        request = params.get("request") or {}
        entry = {
            "requestId": request_id,
            "method": str(request.get("method") or ""),
            "url": str(request.get("url") or ""),
            "resourceType": str(params.get("type") or ""),
            "startedAt": params.get("timestamp"),
            "status": None,
            "mimeType": "",
            "failed": False,
            "errorText": "",
            "durationMs": None,
            "size": None,
        }
        with self._lock:
            if len(self._pending) >= self._PENDING_LIMIT:
                # 极端长会话:丢最旧的在途记录,避免 pending 无界增长
                self._pending.pop(next(iter(self._pending)), None)
            self._pending[request_id] = entry

    def on_response_received(self, params: dict[str, Any]) -> None:
        request_id = str(params.get("requestId") or "")
        if not request_id:
            return
        response = params.get("response") or {}
        with self._lock:
            entry = self._pending.get(request_id)
            if entry is None:
                entry = {
                    "requestId": request_id,
                    "method": "",
                    "url": str(response.get("url") or ""),
                    "resourceType": str(params.get("type") or ""),
                    "startedAt": None,
                    "status": None,
                    "mimeType": "",
                    "failed": False,
                    "errorText": "",
                    "durationMs": None,
                    "size": None,
                }
                self._pending[request_id] = entry
            entry["status"] = response.get("status")
            entry["mimeType"] = str(response.get("mimeType") or "")
            if not entry.get("url"):
                entry["url"] = str(response.get("url") or "")

    def _finish(self, params: dict[str, Any], *, failed: bool) -> None:
        request_id = str(params.get("requestId") or "")
        if not request_id:
            return
        with self._lock:
            entry = self._pending.pop(request_id, None)
        if entry is None:
            return
        entry["failed"] = failed
        if failed:
            entry["status"] = 0
            entry["errorText"] = str(params.get("errorText") or "")
        else:
            ended_at = params.get("timestamp")
            started_at = entry.get("startedAt")
            if isinstance(ended_at, (int, float)) and isinstance(started_at, (int, float)):
                entry["durationMs"] = round((ended_at - started_at) * 1000, 2)
            size = params.get("encodedDataLength")
            entry["size"] = int(size) if isinstance(size, (int, float)) else None
        self._buffer.append(entry)

    def on_loading_finished(self, params: dict[str, Any]) -> None:
        self._finish(params, failed=False)

    def on_loading_failed(self, params: dict[str, Any]) -> None:
        self._finish(params, failed=True)


# ---------------------------------------------------------------------------
# BrowserSession:单个浏览器会话(sync_playwright 对象,async 接口)
# ---------------------------------------------------------------------------
class BrowserSession:
    """单个浏览器会话:一个 BrowserContext + Page + CDP session。

    sync_playwright 对象必须在创建它的线程里使用,因此所有操作通过
    ThreadPoolExecutor(max_workers=1) 串行执行。
    对外暴露 async 接口(用 loop.run_in_executor 包装)。
    """

    def __init__(
        self,
        session_id: str,
        context: BrowserContext,
        page: Page,
        executor: ThreadPoolExecutor,
        main_loop: asyncio.AbstractEventLoop,
        user_agent: str | None = None,
        owner_user_id: str | None = None,
    ) -> None:
        self.session_id = session_id
        self._context = context
        # 一个 BrowserContext 可挂多枚 Page。自动化动作面默认只认当前页；
        # switch_tab/new_tab/close_tab 在这里换 `_page_index`，不改会话归属。
        self._pages: list[Page] = [page]
        self._page_index = 0
        self._executor = executor
        self._main_loop = main_loop
        self._user_agent = user_agent or ""
        # 属主:令牌主体 id。**None = 系统级会话**(由内部链路创建、无调用方身份),
        # 对已登录调用方一律不可见 —— 与 session_store.owner_scoped_allows 同一条口径,
        # 宁可让"没盖章的会话"少一个人能看见,也不给"谁都能碰"留口子。
        self.owner_user_id: str | None = owner_user_id or None
        _ACTIVE_SESSIONS.add(self)
        self._cdp: Any | None = None  # sync CDPSession
        self._screencast_running = False
        self._screenshot_task: asyncio.Task[None] | None = None  # 推流后台 task
        # CDP screencast:同步回调只入队,主 loop ack + fan-out;监听只挂一次。
        self._screencast_frame_queue: asyncio.Queue[dict[str, Any]] | None = None
        self._screencast_listener_registered = False
        # 2026-11-24:画面观众从"单回调"改为"回调列表"—— 主工作面板与画中画浮窗
        # 可能同时在看同一个 tab;单回调会被后连的观众覆盖,先连的随即断流。
        # 截图仍只跑一条循环(同一帧 fan-out 给所有观众),CPU 不随观众数线性增长。
        self._frame_handlers: list[Callable[[str, dict[str, Any]], Coroutine[Any, Any, None]]] = []
        self._navigation_handlers: list[
            Callable[[str, str | None], Coroutine[Any, Any, None]]
        ] = []
        # page.on("framenavigated") 只挂一次:多个观众(主面板 + 画中画)共用同一监听,
        # 否则每个观众连接都挂一条,同一次导航会被广播 N 遍。
        self._navigation_listener_registered = False
        # 2026-11-24:人工节点(phase)通道 —— 与画面/导航同为"多观众"语义。
        # 自动化侧可在任意时刻把会话标成 waiting(等人接管),所有观众同一刻收到;
        # phase 是低频状态,不做轮询,只在变更时 fan-out,晚连的观众登记时补发快照。
        self._phase_handlers: list[
            Callable[[dict[str, Any]], Coroutine[Any, Any, None]]
        ] = []
        self._phase_state: dict[str, Any] = {"phase": "running", "reason": None}
        # 谁设的:manual(编排层明确声明)/ auto(本服务按 URL 自动判 gate)/ system
        # 自动判 gate 不能把人工声明的 waiting 顶掉 —— 人明确说在等,机器别改口。
        self._phase_source = "system"
        # 2026-11-25:任务模板 + 检查点。任务生命周期跟会话走,不进磁盘:
        # 进程重启后旧任务复活只会让人对着一个早已结束的清单发号施令。
        # 检查点进入 = phase waiting(source=checkpoint),只有 resume 能解除,
        # ask_user_question / gate 的自动状态不能把它顶掉。
        self._task: dict[str, Any] | None = None
        self._checkpoint_timeout_task: asyncio.Task[None] | None = None
        self._task_handlers: list[
            Callable[[dict[str, Any]], Coroutine[Any, Any, None]]
        ] = []
        self._checkpoint_handlers: list[
            Callable[[dict[str, Any]], Coroutine[Any, Any, None]]
        ] = []
        self._lock = threading.Lock()
        # 2026-11-08 运行时观测:console / network 各有独立环形缓冲,读写线程不同,
        # 由 BrowserEventBuffer 内部锁保护;enable 幂等,失败降级为"观测不可用"。
        self.console_buffer = BrowserEventBuffer(CONSOLE_MAX_EVENTS)
        self.network_buffer = BrowserEventBuffer(NETWORK_MAX_EVENTS)
        self._network_recorder = NetworkRecorder(self.network_buffer)
        self._observability_enabled = False
        self._observability_lock = threading.Lock()
        self._observability_warned = False

    # ---- 内部辅助 ----
    @property
    def _page(self) -> Page:
        """当前活动页；`_pages` 由 tab 动作在 executor 线程维护。"""
        if not self._pages:
            raise RuntimeError("浏览器会话没有可用页面")
        if self._page_index >= len(self._pages):
            self._page_index = len(self._pages) - 1
        return self._pages[self._page_index]

    async def _run_sync(self, func: Callable[[], _T]) -> _T:
        """在专用 executor 线程运行 sync 函数,返回结果。"""
        loop = asyncio.get_running_loop()
        return await loop.run_in_executor(self._executor, func)

    def _schedule_coro(self, coro: Coroutine[Any, Any, None]) -> None:
        """从 executor 线程向 main loop 提交 coroutine(navigation 回调用)。"""
        asyncio.run_coroutine_threadsafe(coro, self._main_loop)

    # ---- 运行时观测(console / network) ----
    async def enable_observability(self) -> bool:
        """订阅 console / network 的 CDP 事件(幂等)。

        必须在 executor 线程里取 CDP session 并注册回调。失败返回 False 而不是抛:
        观测是"增强",不是会话存续的必要条件;一次失败只告警一次,后续读取仍可重试。
        """
        if self._observability_enabled:
            return True

        def _sync() -> bool:
            with self._observability_lock:
                if self._observability_enabled:
                    return True
                cdp = self._ensure_cdp()
                # 先开域再挂回调:迟到的事件不会漏掉回调注册。
                cdp.send("Runtime.enable")
                cdp.send("Log.enable")
                cdp.send("Network.enable")
                cdp.on(
                    "Runtime.consoleAPICalled",
                    lambda params: self.console_buffer.append(
                        _console_event_from_cdp(params or {})
                    ),
                )
                cdp.on(
                    "Runtime.exceptionThrown",
                    lambda params: self.console_buffer.append(
                        _exception_event_from_cdp(params or {})
                    ),
                )
                cdp.on(
                    "Log.entryAdded",
                    lambda params: self.console_buffer.append(_log_entry_event_from_cdp(params or {})),
                )
                cdp.on("Network.requestWillBeSent", self._network_recorder.on_request_will_be_sent)
                cdp.on("Network.responseReceived", self._network_recorder.on_response_received)
                cdp.on("Network.loadingFinished", self._network_recorder.on_loading_finished)
                cdp.on("Network.loadingFailed", self._network_recorder.on_loading_failed)
                self._observability_enabled = True
                return True

        try:
            return await self._run_sync(_sync)
        except Exception as exc:  # noqa: BLE001 - 观测失败不得影响导航/输入
            if not self._observability_warned:
                self._observability_warned = True
                logger.warning(
                    f"[browser_hub] session {self.session_id} 运行时观测启用失败,降级为不可用: {exc}"
                )
            return False

    async def console_messages(
        self,
        *,
        level: str | None = None,
        limit: int = 50,
        text_contains: str | None = None,
    ) -> dict[str, Any]:
        """读取最近的 console / 未捕获异常 / 浏览器日志。

        level="all"/None 表示不过滤;其它值按 normalize_console_level 归一后再比。
        过滤在读取时做 —— 录制面永远保留全量(受环形容量约束)。
        """
        enabled = await self.enable_observability()
        raw_level = str(level or "").strip().lower()
        want_level = None if raw_level in ("", "all", "*") else normalize_console_level(raw_level)
        needle = str(text_contains or "").strip().lower()

        def _match(item: dict[str, Any]) -> bool:
            if want_level is not None and item.get("level") != want_level:
                return False
            return not needle or needle in str(item.get("text") or "").lower()

        events = self.console_buffer.snapshot(limit=limit, predicate=_match)
        return {
            "enabled": enabled,
            "count": len(events),
            "dropped": self.console_buffer.dropped,
            "events": events,
        }

    async def network_requests(
        self,
        *,
        limit: int = 50,
        url_contains: str | None = None,
        method: str | None = None,
        status_min: int | None = None,
        failed_only: bool = False,
    ) -> dict[str, Any]:
        """读取最近完成的网络请求(一条请求一行,未完成的不落库)。

        status_min 只对**已有状态码**的请求生效;failed_only 只看 loadingFailed。
        在途请求数由 pending 返回,避免把"还在飞"误判成"没发生"。
        """
        enabled = await self.enable_observability()
        needle = str(url_contains or "").strip().lower()
        want_method = str(method or "").strip().upper()
        min_status = int(status_min) if status_min is not None else None

        def _match(item: dict[str, Any]) -> bool:
            if failed_only and not item.get("failed"):
                return False
            if want_method and str(item.get("method") or "").upper() != want_method:
                return False
            if needle and needle not in str(item.get("url") or "").lower():
                return False
            if min_status is not None:
                status = item.get("status")
                return isinstance(status, int) and status >= min_status
            return True

        events = self.network_buffer.snapshot(limit=limit, predicate=_match)
        return {
            "enabled": enabled,
            "count": len(events),
            "dropped": self.network_buffer.dropped,
            "pending": self._network_recorder.pending_count,
            "events": events,
        }

    # ---- 导航 ----
    async def navigate(
        self,
        url: str,
        wait_until: Literal["commit", "domcontentloaded", "load", "networkidle"] = "domcontentloaded",
        timeout: int = 30000,
    ) -> dict[str, Any]:
        """导航到指定 URL。"""
        # 2026-11-01 安全强化:goto 之前先过 SSRF 闸(与 fetch_url 同一判据)。
        # 被拒时**不触碰 page**(不产生任何网络请求),按既有错误形状返回。
        allowed, reason = _validate_browser_navigate_url(url)
        if not allowed:
            logger.warning(
                f"[browser_hub] session {self.session_id} 导航被 SSRF 闸拒绝: {url} - {reason}"
            )
            return {
                "url": url,
                "title": "",
                "status": None,
                "error": reason[:200],
                "errorCode": "SSRF_BLOCKED",
            }

        # 2026-11-08:导航前订阅观测,保证本次 page load 的 console/network 能录到。
        # 失败只降级(enable_observability 内部已吞异常),不阻断导航。
        await self.enable_observability()

        def _sync() -> dict[str, Any]:
            try:
                response = self._page.goto(url, wait_until=wait_until, timeout=timeout)
                return {
                    "url": self._page.url,
                    "title": self._page.title(),
                    "status": response.status if response else None,
                }
            except Exception as e:
                logger.warning(f"[browser_hub] session {self.session_id} 导航失败: {url} - {e}")
                return {"url": self._page.url, "title": "", "status": None, "error": str(e)[:200]}
        return await self._run_sync(_sync)

    async def set_viewport_size(self, width: int, height: int) -> dict[str, Any]:
        """2026-08-17:动态调整视口大小(前端容器 1:1,消除缩放/letterbox)。"""
        width = max(320, min(int(width), 1920))
        height = max(240, min(int(height), 1200))

        def _sync() -> dict[str, Any]:
            try:
                self._page.set_viewport_size({"width": width, "height": height})
                return {"width": width, "height": height}
            except Exception as e:
                logger.warning(f"[browser_hub] set_viewport 失败: {e}")
                return {"error": str(e)[:200]}

        return await self._run_sync(_sync)

    async def get_current_url(self) -> str:
        def _sync() -> str:
            return self._page.url
        return await self._run_sync(_sync)

    async def get_title(self) -> str:
        def _sync() -> str:
            return self._page.title()
        return await self._run_sync(_sync)

    async def go_back(self) -> bool:
        def _sync() -> bool:
            return self._page.go_back() is not None
        return await self._run_sync(_sync)

    async def go_forward(self) -> bool:
        def _sync() -> bool:
            return self._page.go_forward() is not None
        return await self._run_sync(_sync)

    async def reload(self) -> None:
        def _sync() -> None:
            try:
                self._page.reload(wait_until="domcontentloaded", timeout=30000)
            except Exception as e:
                logger.warning(f"[browser_hub] session {self.session_id} reload 异常: {e}")
        await self._run_sync(_sync)

    async def is_challenged(self) -> bool:
        """页面是否处于反爬/风控墙(在 executor 线程检测)。"""
        return await self._run_sync(lambda: _looks_like_challenge(self._page))

    async def reload_with_recovery(self) -> bool:
        """刷新页面;命中反爬/风控墙返回 True(由 hub 重建会话)。"""
        await self.reload()
        return await self.is_challenged()

    @property
    def viewport(self) -> dict[str, int]:
        """会话视口(用于风控墙重建时保持同尺寸)。"""
        # Playwright BrowserContext 无 viewport_size 属性,改从 Page.viewport_size 取
        size = self._page.viewport_size
        if size:
            return {"width": int(size["width"]), "height": int(size["height"])}
        return {"width": 1280, "height": 720}

    # ---- Cookies / 截图 / JS ----
    async def get_cookies(self, urls: list[str] | None = None) -> list[dict[str, Any]]:
        def _sync() -> list[dict[str, Any]]:
            return cast(list[dict[str, Any]], self._context.cookies(urls))
        return await self._run_sync(_sync)

    async def screenshot(self, full_page: bool = False) -> bytes:
        def _sync() -> bytes:
            return self._page.screenshot(type="png", full_page=full_page)
        return await self._run_sync(_sync)

    async def screenshot_selector(self, selector: str, *, timeout: int = 30000) -> bytes:
        """按 CSS 选择器截取单个元素;失败抛异常,由调用方转成具名错误。"""
        def _sync() -> bytes:
            locator = _resolve_locator(self._page, selector)
            locator.wait_for(state="visible", timeout=timeout)
            return locator.screenshot(type="png", timeout=timeout)

        return await self._run_sync(_sync)

    async def execute_js(self, script: str) -> Any:
        def _sync() -> Any:
            return self._page.evaluate(script)
        return await self._run_sync(_sync)

    # ---- 标签页 ----
    def _refresh_pages_sync(self) -> list[Page]:
        """在 executor 线程刷新 context.pages，保持当前活动页不漂移。"""
        active = self._page if self._pages else None
        try:
            pages = [p for p in self._context.pages if not p.is_closed()]
        except Exception:  # noqa: BLE001
            pages = list(self._pages)
        if not pages:
            pages = list(self._pages) or ([active] if active is not None else [])
        self._pages = pages
        if active is not None and active in pages:
            self._page_index = pages.index(active)
        elif self._page_index >= len(pages):
            self._page_index = max(0, len(pages) - 1)
        return pages

    @staticmethod
    def _tab_info(index: int, page: Page) -> dict[str, Any]:
        try:
            url = page.url
        except Exception:  # noqa: BLE001
            url = ""
        try:
            title = page.title()
        except Exception:  # noqa: BLE001
            title = ""
        return {"index": index, "url": url, "title": title}

    async def list_tabs(self) -> dict[str, Any]:
        def _sync() -> dict[str, Any]:
            pages = self._refresh_pages_sync()
            return {
                "ok": True,
                "total": len(pages),
                "activeIndex": self._page_index,
                "tabs": [self._tab_info(i, p) for i, p in enumerate(pages)],
            }

        return await self._run_sync(_sync)

    async def new_tab(self, url: str | None = None) -> dict[str, Any]:
        def _sync() -> dict[str, Any]:
            page = self._context.new_page()
            pages = self._refresh_pages_sync()
            self._pages = pages
            self._page_index = pages.index(page) if page in pages else 0
            if url:
                page.goto(url, wait_until="domcontentloaded", timeout=30000)
            page.bring_to_front()
            return {
                "ok": True,
                "activeIndex": self._page_index,
                "total": len(pages),
                **self._tab_info(self._page_index, page),
            }

        return await self._run_sync(_sync)

    async def switch_tab(self, index: int) -> dict[str, Any]:
        def _sync() -> dict[str, Any]:
            pages = self._refresh_pages_sync()
            if index < 0 or index >= len(pages):
                return {
                    "ok": False,
                    "error": f"标签页索引越界: {index},共 {len(pages)} 个",
                    "errorCode": "TAB_INDEX_OUT_OF_RANGE",
                    "total": len(pages),
                }
            page = pages[index]
            page.bring_to_front()
            self._page_index = index
            return {
                "ok": True,
                "activeIndex": index,
                "total": len(pages),
                **self._tab_info(index, page),
            }

        return await self._run_sync(_sync)

    async def close_active_tab(self) -> dict[str, Any]:
        def _sync() -> dict[str, Any]:
            pages = self._refresh_pages_sync()
            if len(pages) <= 1:
                return {
                    "ok": False,
                    "error": "只剩一个标签页，不能关闭；关闭会话请用会话关闭动作",
                    "errorCode": "LAST_TAB",
                    "total": len(pages),
                }
            old_index = self._page_index
            self._page.close()
            pages = [
                p for p in self._context.pages if not p.is_closed()
            ]
            self._pages = pages
            new_index = min(old_index, len(pages) - 1)
            self._page_index = new_index
            pages[new_index].bring_to_front()
            return {
                "ok": True,
                "closedIndex": old_index,
                "activeIndex": new_index,
                "total": len(pages),
                **self._tab_info(new_index, pages[new_index]),
            }

        return await self._run_sync(_sync)

    # ---- 导航事件监听 ----
    async def set_navigation_handler(
        self, on_nav: Callable[[str, str | None], Coroutine[Any, Any, None]]
    ) -> None:
        """注册导航事件回调(页面加载完成时触发)。

        on_nav: async 函数(url, title) -> None,在 main loop 执行。
        多个观众可同时登记;同一回调重复登记不重复触发。
        """
        if on_nav not in self._navigation_handlers:
            self._navigation_handlers.append(on_nav)
        if self._navigation_listener_registered:
            return

        def _register() -> None:
            def _on_frame_navigated(frame: Any) -> None:
                try:
                    if frame == self._page.main_frame:
                        url = self._page.url
                        for handler in tuple(self._navigation_handlers):
                            # title 在 sync 线程取可能为空,延迟到 main loop 取
                            self._schedule_coro(handler(url, None))
                        # 登录/验证墙自动判 + 任务检查点自动进入:导航是唯一可靠的
                        # 触发点,一次导航只判一次,与观众数无关(page.on 只挂了一条监听)。
                        self._schedule_coro(self._sync_after_navigation(url))
                except Exception as e:
                    logger.debug(f"[browser_hub] navigation 回调异常: {e}")
            self._page.on("framenavigated", _on_frame_navigated)
        # 先置位再 await:两个观众同时接入时,第二个在 _run_sync 让出期间不会再挂一条监听。
        self._navigation_listener_registered = True
        try:
            await self._run_sync(_register)
        except Exception:
            self._navigation_listener_registered = False
            raise

    async def remove_navigation_handler(
        self, on_nav: Callable[[str, str | None], Coroutine[Any, Any, None]]
    ) -> None:
        """移除一个导航观众(WebSocket 断开时调用);监听本体保留,重连后复用。"""
        if on_nav in self._navigation_handlers:
            self._navigation_handlers.remove(on_nav)

    # ---- 人工节点(phase)----
    # 状态机认四档:running(自动化在跑)/ waiting(已停下来等人)/ gate(页面像登录
    # 或验证墙)/ error。gate 由本服务按 URL 结构自动判,不需要自动化显式声明。
    _PHASE_VALUES = ("running", "waiting", "gate", "error")

    async def set_phase_handler(
        self, on_phase: Callable[[dict[str, Any]], Coroutine[Any, Any, None]]
    ) -> None:
        """登记 phase 观众;登记即补发当前状态,晚连的浮窗不会停在旧状态。"""
        if on_phase not in self._phase_handlers:
            self._phase_handlers.append(on_phase)
        try:
            await on_phase(dict(self._phase_state))
        except asyncio.CancelledError:
            raise
        except Exception as e:
            logger.debug(f"[browser_hub] phase 快照发送失败(跳过): {e}")

    async def remove_phase_handler(
        self, on_phase: Callable[[dict[str, Any]], Coroutine[Any, Any, None]]
    ) -> None:
        if on_phase in self._phase_handlers:
            self._phase_handlers.remove(on_phase)

    # ---- 任务模板 / 检查点(2026-11-25)----
    async def set_task_handler(
        self, on_task: Callable[[dict[str, Any]], Coroutine[Any, Any, None]]
    ) -> None:
        """登记任务观众;登记即补发快照,晚连的浮窗立刻看到目标与进度。"""
        if on_task not in self._task_handlers:
            self._task_handlers.append(on_task)
        try:
            await on_task(self._task_state())
        except asyncio.CancelledError:
            raise
        except Exception as e:
            logger.debug(f"[browser_hub] task 快照发送失败(跳过): {e}")

    async def remove_task_handler(
        self, on_task: Callable[[dict[str, Any]], Coroutine[Any, Any, None]]
    ) -> None:
        if on_task in self._task_handlers:
            self._task_handlers.remove(on_task)

    async def set_checkpoint_handler(
        self, on_checkpoint: Callable[[dict[str, Any]], Coroutine[Any, Any, None]]
    ) -> None:
        if on_checkpoint not in self._checkpoint_handlers:
            self._checkpoint_handlers.append(on_checkpoint)

    async def remove_checkpoint_handler(
        self, on_checkpoint: Callable[[dict[str, Any]], Coroutine[Any, Any, None]]
    ) -> None:
        if on_checkpoint in self._checkpoint_handlers:
            self._checkpoint_handlers.remove(on_checkpoint)

    def _task_state(self) -> dict[str, Any]:
        return {
            "task": task_snapshot(self._task),
            "progress": task_progress(self._task),
        }

    async def _broadcast_task(self) -> None:
        state = self._task_state()
        for handler in tuple(self._task_handlers):
            try:
                await handler(state)
            except asyncio.CancelledError:
                raise
            except Exception as e:
                logger.debug(f"[browser_hub] task 观众接收失败(跳过): {e}")

    def _cancel_checkpoint_timeout(self) -> None:
        task = self._checkpoint_timeout_task
        self._checkpoint_timeout_task = None
        if task is not None and not task.done():
            task.cancel()

    def _checkpoint_timeout_seconds(self) -> float:
        """当前任务的检查点等待上限;任务没配就回默认 15 分钟。"""
        task = self._task or {}
        raw = task.get("checkpoint_timeout_seconds")
        if isinstance(raw, (int, float)) and not isinstance(raw, bool) and raw > 0:
            return float(raw)
        return float(CHECKPOINT_WAIT_TIMEOUT_SECONDS)

    def _schedule_checkpoint_timeout(self, checkpoint: dict[str, Any] | None) -> None:
        """给 active 检查点挂一次性超时提醒;只广播 timed_out,绝不自动恢复。"""
        self._cancel_checkpoint_timeout()
        if checkpoint is None:
            return
        remaining = checkpoint_wait_remaining(
            checkpoint, timeout_seconds=self._checkpoint_timeout_seconds()
        )
        if remaining is None or remaining <= 0:
            return
        self._checkpoint_timeout_task = asyncio.create_task(
            self._checkpoint_timeout_watch(str(checkpoint.get("id")), remaining + 0.05)
        )

    async def _checkpoint_timeout_watch(self, checkpoint_id: str, delay: float) -> None:
        try:
            await asyncio.sleep(delay)
        except asyncio.CancelledError:
            return
        active = active_checkpoint(self._task)
        if active is None or str(active.get("id")) != checkpoint_id:
            return
        if not checkpoint_timed_out(
            active, timeout_seconds=self._checkpoint_timeout_seconds()
        ):
            return
        await self._broadcast_checkpoint(active)

    async def _broadcast_checkpoint(self, checkpoint: dict[str, Any]) -> None:
        state = {
            "checkpoint": checkpoint_snapshot(
                checkpoint, timeout_seconds=self._checkpoint_timeout_seconds()
            ),
            "task": task_snapshot(self._task),
            "progress": task_progress(self._task),
        }
        for handler in tuple(self._checkpoint_handlers):
            try:
                await handler(state)
            except asyncio.CancelledError:
                raise
            except Exception as e:
                logger.debug(f"[browser_hub] checkpoint 观众接收失败(跳过): {e}")

    async def start_task(self, payload: object) -> dict[str, Any]:
        """绑定任务模板。非法载荷抛 TaskValidationError,由路由转 400。"""
        task = normalize_task(payload)
        self._cancel_checkpoint_timeout()
        self._task = task
        # 旧任务的检查点等待不能带到新任务上:新任务从 running 起跑。
        if self._phase_state.get("phase") == "waiting" and str(
            self._phase_state.get("reason") or ""
        ).startswith("checkpoint:"):
            await self.set_phase("running", None, source="checkpoint")
        snapshot = task_snapshot(self._task)
        assert snapshot is not None
        await self._broadcast_task()
        return snapshot

    async def clear_task(self) -> None:
        self._cancel_checkpoint_timeout()
        self._task = None
        if self._phase_state.get("phase") == "waiting" and str(
            self._phase_state.get("reason") or ""
        ).startswith("checkpoint:"):
            await self.set_phase("running", None, source="checkpoint")
        await self._broadcast_task()

    async def task_state(self) -> dict[str, Any]:
        return self._task_state()

    async def live_state(self) -> dict[str, Any]:
        """PIP HTTP 通道用的轻量状态:不取 cookies,只给画面配套的导航/任务/phase。"""
        return {
            "url": await self.get_current_url(),
            "title": await self.get_title(),
            "phase": dict(self._phase_state),
            **self._task_state(),
        }

    def checkpoint_attention(self) -> dict[str, Any] | None:
        """当前是否有等待用户处理的检查点;有则返回聊天提示所需的最小快照。

        只读内存任务快照,不取页面 URL/title —— 调用方先筛出"确实在等"的会话,
        再按需补导航信息,避免每轮轮询都把每个会话的 page 读一遍。
        """
        snapshot = task_snapshot(self._task)
        if not snapshot:
            return None
        active = next(
            (
                cp
                for cp in snapshot.get("checkpoints") or []
                if isinstance(cp, dict) and cp.get("status") == "active"
            ),
            None,
        )
        if not active:
            return None
        return {
            "session_id": self.session_id,
            "task_id": snapshot.get("task_id"),
            "goal": snapshot.get("goal"),
            "checkpoint": active,
            "phase": dict(self._phase_state),
            "timed_out": bool(active.get("timed_out")),
        }

    def persisted_state(self) -> dict[str, Any]:
        """可跨进程恢复的任务/phase 快照(仅内部持久化用,不对外)。"""
        import copy

        return {
            "task": copy.deepcopy(self._task),
            "phase": copy.deepcopy(self._phase_state),
            "phase_source": self._phase_source,
        }

    async def capture_storage_state(self) -> dict[str, Any] | None:
        """抓取 Cookie/localStorage 快照;失败返回 None,由调用方保留旧密文。

        必须在专用线程里跑:sync_playwright 对象不能跨线程。
        """
        def _sync() -> dict[str, Any] | None:
            try:
                state = self._context.storage_state()
                return cast(dict[str, Any], state) if isinstance(state, dict) else None
            except Exception as exc:  # noqa: BLE001
                logger.debug(f"[browser_hub] 抓取 storage_state 失败 {self.session_id}: {exc}")
                return None

        return await self._run_sync(_sync)

    def restore_persisted_state(self, record: dict[str, Any]) -> None:
        """启动恢复:任务与 phase 原样接回,检查点等待继续计时。"""
        task = record.get("task")
        if not isinstance(task, dict):
            return
        import copy

        self._task = copy.deepcopy(task)
        phase = record.get("phase")
        if isinstance(phase, dict) and phase.get("phase") in self._PHASE_VALUES:
            self._phase_state = copy.deepcopy(phase)
            self._phase_source = str(record.get("phase_source") or "system")
        active = active_checkpoint(self._task)
        if active is not None:
            self._schedule_checkpoint_timeout(active)

    async def enter_checkpoint(
        self, checkpoint_id: str, reason: str | None = None
    ) -> dict[str, Any]:
        """进入检查点:置 active + phase waiting,并 fan-out 给所有观众。"""
        if not self._task:
            raise TaskValidationError("task_not_started", "当前会话还没有绑定任务")
        active = active_checkpoint(self._task)
        if active is not None and str(active.get("id")) == str(checkpoint_id):
            # 幂等:自动化轮询式调用不会把同一个检查点反复广播成新事件。
            self._schedule_checkpoint_timeout(active)
            return {
                "checkpoint": checkpoint_snapshot(
                    active, timeout_seconds=self._checkpoint_timeout_seconds()
                ),
                "task": task_snapshot(self._task),
            }
        checkpoint = mark_checkpoint_active(self._task, checkpoint_id)
        label = str(checkpoint.get("label") or checkpoint_id)
        await self.set_phase(
            "waiting",
            reason or f"checkpoint:{label}",
            source="checkpoint",
        )
        self._schedule_checkpoint_timeout(checkpoint)
        await self._broadcast_checkpoint(checkpoint)
        return {
            "checkpoint": checkpoint_snapshot(
                checkpoint, timeout_seconds=self._checkpoint_timeout_seconds()
            ),
            "task": task_snapshot(self._task),
        }

    async def resume_checkpoint(self, checkpoint_id: str | None = None) -> dict[str, Any]:
        """恢复检查点(幂等)。只有检查点造成的 waiting 会被收回 running。"""
        if not self._task:
            raise TaskValidationError("task_not_started", "当前会话还没有绑定任务")
        target = checkpoint_id
        if not target:
            active = active_checkpoint(self._task)
            if active is None:
                raise TaskValidationError("checkpoint_not_active", "当前没有等待中的检查点")
            target = str(active.get("id"))
        self._cancel_checkpoint_timeout()
        checkpoint = mark_checkpoint_done(self._task, target)
        if self._phase_state.get("phase") == "waiting" and str(
            self._phase_state.get("reason") or ""
        ).startswith("checkpoint:"):
            # 检查点恢复后不能一律回 running:审批/提问可能还在等,按来源续上。
            pending_reason = attention_reason(self.owner_user_id)
            if pending_reason:
                await self.set_phase("waiting", pending_reason, source="manual")
            else:
                await self.set_phase("running", None, source="checkpoint")
        await self._broadcast_checkpoint(checkpoint)
        return {
            "checkpoint": checkpoint_snapshot(
                checkpoint, timeout_seconds=self._checkpoint_timeout_seconds()
            ),
            "task": task_snapshot(self._task),
        }

    async def _sync_task_checkpoint(self, url: str) -> None:
        """导航后按任务顺序自动进入第一个命中的未完成检查点。

        命中多个取第一个未完成;已完成的不再触发;已在等待同一项时不重复广播。
        """
        if not self._task:
            return
        active = active_checkpoint(self._task)
        if active is not None:
            return
        hit = first_unfinished_match(self._task, url)
        if hit is None:
            return
        try:
            await self.enter_checkpoint(str(hit.get("id")), f"checkpoint:{hit.get('label')}")
        except TaskValidationError as e:
            logger.debug(f"[browser_hub] 自动检查点跳过: {e.code}")

    async def _sync_after_navigation(self, url: str) -> None:
        """一次导航只跑一遍:先登录闸,再任务检查点(检查点优先级更高)。"""
        await self._sync_gate_phase(url)
        await self._sync_task_checkpoint(url)


    async def set_phase(
        self, phase: str, reason: str | None = None, *, source: str = "manual"
    ) -> dict[str, Any]:
        """把会话切到某个人工节点状态,并 fan-out 给所有观众。

        同一状态重复设置不重复广播(自动化轮询式调用不会刷屏);
        非法值一律归 running,不把未知字符串原样传给前端。
        source=auto 是服务端按 URL 自动判的 gate;它不会覆盖人工声明的 waiting。
        """
        normalized = phase if phase in self._PHASE_VALUES else "running"
        # 检查点等待是比普通 waiting 更强的人工节点:只有 resume_checkpoint
        # (source=checkpoint)能把它收回 running。提问答复、审批结算、gate 自动判定
        # 都不能替用户把"还没确认的这一步"放过去。
        if (
            normalized == "running"
            and source != "checkpoint"
            and active_checkpoint(self._task) is not None
        ):
            return dict(self._phase_state)
        next_state = {"phase": normalized, "reason": reason}
        if normalized == self._phase_state.get("phase") and reason == self._phase_state.get("reason"):
            self._phase_source = source
            return dict(self._phase_state)
        self._phase_state = next_state
        self._phase_source = source
        for handler in tuple(self._phase_handlers):
            try:
                await handler(dict(next_state))
            except asyncio.CancelledError:
                raise
            except Exception as e:
                logger.debug(f"[browser_hub] phase 观众接收失败(跳过): {e}")
        return dict(next_state)

    async def _sync_gate_phase(self, url: str) -> None:
        """导航后按 URL 自动维护 gate:进登录/验证页标 gate,离开则收回 running。

        人工声明的 waiting 是更高优先级:人已经说在等,自动判据不改口。
        """
        if self._phase_source in ("manual", "checkpoint") and self._phase_state.get(
            "phase"
        ) == "waiting":
            return
        if detect_human_gate(url):
            if self._phase_state.get("phase") != "gate":
                await self.set_phase("gate", "login-or-captcha", source="auto")
        elif self._phase_source == "auto" and self._phase_state.get("phase") == "gate":
            await self.set_phase("running", None, source="auto")

    # ---- 画面流(CDP Page.startScreencast,2026-11-26 重塑)----
    # 旧方案是 page.screenshot 每 0.3s 轮询(~3fps),这版改成 CDP screencast:
    # 只在页面真正重绘时出帧,动态页面可到 20-30fps,静态页面不空转。
    #
    # 关键是不能在 sync_playwright 的 CDP 事件回调里直接 ack —— 那会等 transport
    # 空闲,而 transport 正在处理回调,首帧就会卡 25s+。这里回调只把帧塞进
    # asyncio 队列(线程安全地 call_soon_threadsafe),ack 由主循环在回调返回后
    # 通过 executor 发送;帧按"ack 全部、只广播最新一帧"处理,避免观众慢时堆积。
    # screencast 启动失败时自动回落到 screenshot 轮询,不影响会话可用性。
    async def start_screencast(
        self, on_frame: Callable[[str, dict[str, Any]], Coroutine[Any, Any, None]]
    ) -> None:
        """开始推流 CDP 画面帧。

        on_frame: async 函数(data_b64: str, metadata: dict) -> None,在 main loop 执行。
        - data_b64: base64 编码的 JPEG 图片
        - metadata: {"deviceWidth": ..., "deviceHeight": ...}(取自 screencast 事件)

        每个观众登记一个回调;首个观众负责拉起后台循环,后续观众共用同一条循环。
        重复登记同一回调不会重复收帧。
        """
        if on_frame not in self._frame_handlers:
            self._frame_handlers.append(on_frame)
        if self._screencast_running:
            return
        self._screencast_running = True
        self._screencast_frame_queue = asyncio.Queue()
        try:
            await self._start_cdp_screencast()
            self._screenshot_task = asyncio.create_task(self._cdp_screencast_loop())
            logger.info(
                f"[browser_hub] session {self.session_id} CDP screencast 已启动"
            )
        except Exception as e:
            # FakePage/旧浏览器/权限受限时不让整个监看挂掉:退回截图轮询。
            logger.warning(
                f"[browser_hub] CDP screencast 启动失败,回落截图轮询: {e}"
            )
            self._screencast_frame_queue = None
            self._screenshot_task = asyncio.create_task(self._screenshot_loop())

    def _enqueue_screencast_frame(self, params: dict[str, Any]) -> None:
        """主 loop 回调:把同步 CDP 线程送来的帧放进 asyncio 队列。"""
        if not self._screencast_running:
            return
        queue = self._screencast_frame_queue
        if queue is None:
            return
        try:
            queue.put_nowait(params)
        except asyncio.QueueFull:
            # 队列无界;这里只兜底未来改有界时丢帧不抛。
            pass

    async def _start_cdp_screencast(self) -> None:
        loop = asyncio.get_running_loop()

        def _sync_start() -> None:
            cdp = self._ensure_cdp()
            if not self._screencast_listener_registered:
                def _on_frame(params: dict[str, Any]) -> None:
                    try:
                        loop.call_soon_threadsafe(
                            self._enqueue_screencast_frame, params or {}
                        )
                    except RuntimeError:
                        # 主 loop 已关闭,忽略迟到的帧。
                        return

                cdp.on("Page.screencastFrame", _on_frame)
                self._screencast_listener_registered = True
            cdp.send(
                "Page.startScreencast",
                {
                    "format": "jpeg",
                    "quality": 62,
                    "maxWidth": 1280,
                    "maxHeight": 720,
                    "everyNthFrame": 1,
                },
            )

        await self._run_sync(_sync_start)

    async def _ack_screencast_frame(self, session_id: Any) -> None:
        def _sync_ack() -> None:
            self._ensure_cdp().send(
                "Page.screencastFrameAck", {"sessionId": session_id}
            )

        await self._run_sync(_sync_ack)

    async def _ack_and_pump_screencast(self, frames: list[dict[str, Any]]) -> None:
        """一次 executor 调用里批量 ack 所有帧并泵事件，避免逐帧 ack 把帧率压到个位数。"""

        def _sync_ack_and_pump() -> None:
            cdp = self._ensure_cdp()
            for params in frames:
                session_id = params.get("sessionId")
                if session_id is not None:
                    cdp.send(
                        "Page.screencastFrameAck", {"sessionId": session_id}
                    )
            # ack 后 Chrome 才会继续出下一帧；零等待调用把事件派发出来。
            self._page.wait_for_timeout(0)

        await self._run_sync(_sync_ack_and_pump)

    async def _fanout_frame(
        self, data_b64: str, metadata: dict[str, Any]
    ) -> None:
        for handler in tuple(self._frame_handlers):
            try:
                await handler(data_b64, metadata)
            except asyncio.CancelledError:
                raise
            except Exception as e:
                logger.debug(f"[browser_hub] 观众收帧失败(跳过): {e}")

    @staticmethod
    def _screencast_payload(params: dict[str, Any]) -> tuple[str, dict[str, Any]] | None:
        data = params.get("data")
        if not isinstance(data, str) or not data:
            return None
        meta = params.get("metadata") or {}
        if not isinstance(meta, dict):
            meta = {}
        width = meta.get("deviceWidth")
        height = meta.get("deviceHeight")
        width_i: int
        height_i: int
        try:
            width_i = int(width or 0)
            height_i = int(height or 0)
        except (TypeError, ValueError):
            width_i, height_i = 1280, 720
        # 缺尺寸(deviceWidth/Height 为 None 或 0)一律回落到 1280×720。
        # 旧写法 max(1, 0) = 1 会让前端画面塌成一个点 —— 0 不是"合法的 0 像素宽",
        # 而是"这一帧没带尺寸";两种语义不得合并。
        # 钉住用例:tests/test_browser_hub.py::test_screencast_payload_uses_event_dimensions
        if width_i <= 0:
            width_i = 1280
        if height_i <= 0:
            height_i = 720
        return data, {
            "deviceWidth": width_i,
            "deviceHeight": height_i,
        }

    async def _pump_screencast_events(self) -> None:
        """让 sync_playwright 的 CDP 事件队列有机会被派发。

        `Page.startScreencast` 的事件不是后台自动冲刷的:sync API 只有在调用
        Playwright 方法时才会推进 dispatcher。`wait_for_timeout(0)` 是一个零等待
        的调用,能把 screencastFrame 事件泵出来,又不会真的占用 executor 时间。
        """

        def _sync_pump() -> None:
            self._page.wait_for_timeout(0)

        await self._run_sync(_sync_pump)

    async def _cdp_screencast_loop(self) -> None:
        """主 loop:ack 全部到达帧,只把最新一帧 fan-out 给观众。"""
        queue = self._screencast_frame_queue
        if queue is None:
            return
        last: tuple[str, dict[str, Any]] | None = None
        last_broadcast = 0.0
        while self._screencast_running:
            try:
                first = await asyncio.wait_for(queue.get(), timeout=0.02)
            except TimeoutError:
                # 静态页面不会自己出新帧;泵一次 CDP 事件队列,并每 2s 重播
                # 最后一帧,避免前端 15s 判 stalled。
                try:
                    await self._pump_screencast_events()
                except asyncio.CancelledError:
                    raise
                except Exception as e:
                    logger.debug(f"[browser_hub] screencast pump 失败: {e}")
                if last is not None and time.monotonic() - last_broadcast >= 2.0:
                    await self._fanout_frame(*last)
                    last_broadcast = time.monotonic()
                continue
            except asyncio.CancelledError:
                raise

            # 把当前已有帧全部取完并逐帧 ack;只广播最后一帧。ack 不能少,
            # 否则 Chrome 会停在等 ack 的状态,后续不再出帧。
            frames = [first]
            while True:
                try:
                    frames.append(queue.get_nowait())
                except asyncio.QueueEmpty:
                    break
            # 一批帧只进一次 executor：批量 ack + 泵事件，再广播最后一帧。
            # 逐帧 ack 会让每帧各排一次单线程 executor，满载时帧率被压到个位数。
            try:
                await self._ack_and_pump_screencast(frames)
            except asyncio.CancelledError:
                raise
            except Exception as e:
                logger.debug(f"[browser_hub] screencast ack+pump 失败: {e}")
            payload = None
            for params in frames:
                candidate = self._screencast_payload(params)
                if candidate is not None:
                    payload = candidate
            if payload is not None:
                last = payload
                await self._fanout_frame(*payload)
                last_broadcast = time.monotonic()

    async def _screenshot_loop(self) -> None:
        """兜底截图循环(在 main loop 运行,截图操作在 executor 线程执行)。"""
        import base64 as _base64
        while self._screencast_running:
            try:
                def _sync_shot() -> bytes:
                    return self._page.screenshot(type="jpeg", quality=60)
                jpeg_bytes = await self._run_sync(_sync_shot)
                data_b64 = _base64.b64encode(jpeg_bytes).decode("ascii")
                vp = self._page.viewport_size  # {"width": ..., "height": ...}
                metadata = {
                    "deviceWidth": vp.get("width", 1280) if vp else 1280,
                    "deviceHeight": vp.get("height", 720) if vp else 720,
                }
                await self._fanout_frame(data_b64, metadata)
            except asyncio.CancelledError:
                raise
            except Exception as e:
                logger.warning(f"[browser_hub] 截图循环异常: {e}")
            await asyncio.sleep(0.08)  # 兜底 ~10fps

    async def stop_screencast(self) -> None:
        was_running = self._screencast_running
        self._screencast_running = False
        if self._screenshot_task:
            self._screenshot_task.cancel()
            with contextlib.suppress(asyncio.CancelledError):
                await self._screenshot_task
            self._screenshot_task = None
        if was_running:
            try:
                await self._run_sync(
                    lambda: self._ensure_cdp().send("Page.stopScreencast")
                )
            except Exception as e:
                logger.debug(f"[browser_hub] 停止 screencast 失败(忽略): {e}")
        self._screencast_frame_queue = None
        self._frame_handlers.clear()

    async def remove_frame_handler(self, on_frame: Callable[..., Any]) -> None:
        """移除指定观众;最后一个观众离开时才停流(WebSocket 断开时调用)。"""
        if on_frame in self._frame_handlers:
            self._frame_handlers.remove(on_frame)
        if not self._frame_handlers:
            await self.stop_screencast()

    # ---- CDP 输入事件(鼠标/键盘/滚轮)----
    async def dispatch_mouse(
        self,
        x: float,
        y: float,
        button: str = "left",
        event_type: str = "mousePressed",
        click_count: int = 1,
        modifiers: int = 0,
    ) -> None:
        """鼠标事件(CDP Input.dispatchMouseEvent)。"""
        def _sync() -> None:
            cdp = self._ensure_cdp()
            cdp.send("Input.dispatchMouseEvent", {
                "type": event_type,
                "x": x,
                "y": y,
                "button": button,
                "clickCount": click_count,
                "modifiers": modifiers,
            })
        await self._run_sync(_sync)

    async def dispatch_mouse_wheel(self, x: float, y: float, delta_x: float = 0, delta_y: float = 0) -> None:
        """滚轮事件(CDP Input.dispatchMouseEvent with mouseWheel)。"""
        def _sync() -> None:
            cdp = self._ensure_cdp()
            cdp.send("Input.dispatchMouseEvent", {
                "type": "mouseWheel",
                "x": x,
                "y": y,
                "deltaX": delta_x,
                "deltaY": delta_y,
            })
        await self._run_sync(_sync)

    async def dispatch_key(
        self,
        key: str,
        event_type: str = "keyDown",
        modifiers: int = 0,
        text: str | None = None,
    ) -> None:
        """键盘事件(CDP Input.dispatchKeyEvent)。"""
        def _sync() -> None:
            cdp = self._ensure_cdp()
            params: dict[str, Any] = {
                "type": event_type,
                "key": key,
                "modifiers": modifiers,
                "windowsVirtualKeyCode": _key_to_vk_code(key),
            }
            if text:
                params["text"] = text
            cdp.send("Input.dispatchKeyEvent", params)
        await self._run_sync(_sync)

    async def type_text(self, text: str) -> None:
        """输入文本(逐字符发送 char 事件)。"""
        def _sync() -> None:
            cdp = self._ensure_cdp()
            for char in text:
                cdp.send("Input.dispatchKeyEvent", {
                    "type": "char",
                    "text": char,
                })
        await self._run_sync(_sync)

    # ---- 选择器级动作(本地 agent 回退用) ----
    async def click_selector(
        self, selector: str, *, timeout: int = 30000, button: str = "left", click_count: int = 1
    ) -> dict[str, Any]:
        """按 CSS 选择器点击元素;失败返回具名错误,不向上抛。"""
        def _sync() -> dict[str, Any]:
            try:
                locator = _resolve_locator(self._page, selector)
                locator.wait_for(state="visible", timeout=timeout)
                locator.click(button=button, click_count=max(1, int(click_count)), timeout=timeout)
                return {"ok": True, "url": self._page.url, "title": self._page.title()}
            except Exception as exc:  # noqa: BLE001
                return {"ok": False, "error": str(exc)[:300], "errorCode": "SELECTOR_NOT_FOUND"}

        return await self._run_sync(_sync)

    async def fill_selector(
        self, selector: str, text: str, *, timeout: int = 30000, clear: bool = True
    ) -> dict[str, Any]:
        """按 CSS 选择器填写输入框;clear=False 时追加到现有值。"""
        def _sync() -> dict[str, Any]:
            try:
                locator = _resolve_locator(self._page, selector)
                locator.wait_for(state="visible", timeout=timeout)
                if clear:
                    locator.fill(text, timeout=timeout)
                else:
                    locator.focus(timeout=timeout)
                    locator.press_sequentially(text, timeout=timeout)
                return {
                    "ok": True,
                    "url": self._page.url,
                    "title": self._page.title(),
                    "value": locator.input_value(timeout=timeout),
                }
            except Exception as exc:  # noqa: BLE001
                return {"ok": False, "error": str(exc)[:300], "errorCode": "SELECTOR_NOT_FOUND"}

        return await self._run_sync(_sync)

    async def hover_selector(self, selector: str, *, timeout: int = 30000) -> dict[str, Any]:
        def _sync() -> dict[str, Any]:
            try:
                locator = _resolve_locator(self._page, selector)
                locator.wait_for(state="visible", timeout=timeout)
                locator.hover(timeout=timeout)
                return {"ok": True, "url": self._page.url, "title": self._page.title()}
            except Exception as exc:  # noqa: BLE001
                return {"ok": False, "error": str(exc)[:300], "errorCode": "SELECTOR_NOT_FOUND"}

        return await self._run_sync(_sync)

    async def scroll_page(
        self, direction: str, *, amount: int = 300, selector: str | None = None
    ) -> dict[str, Any]:
        """滚动页面或把指定元素滚进视口。"""
        def _sync() -> dict[str, Any]:
            try:
                if selector:
                    locator = _resolve_locator(self._page, selector)
                    locator.scroll_into_view_if_needed(timeout=30000)
                step = max(1, int(amount))
                dx = step if direction == "right" else -step if direction == "left" else 0
                dy = step if direction == "down" else -step if direction == "up" else 0
                self._page.mouse.wheel(dx, dy)
                self._page.wait_for_timeout(200)
                return {
                    "ok": True,
                    "url": self._page.url,
                    "title": self._page.title(),
                    "scrollY": self._page.evaluate("() => window.scrollY"),
                }
            except Exception as exc:  # noqa: BLE001
                return {"ok": False, "error": str(exc)[:300], "errorCode": "SCROLL_FAILED"}

        return await self._run_sync(_sync)

    async def select_option_selector(
        self, selector: str, value: str, *, timeout: int = 30000
    ) -> dict[str, Any]:
        """选择 select 下拉项；先按 value 匹配，失败再按可见文本匹配。"""
        def _sync() -> dict[str, Any]:
            try:
                locator = _resolve_locator(self._page, selector)
                locator.wait_for(state="visible", timeout=timeout)
                try:
                    selected = locator.select_option(value=value, timeout=timeout)
                except Exception:  # noqa: BLE001 - value 不匹配时按 label 再试
                    selected = locator.select_option(label=value, timeout=timeout)
                return {
                    "ok": True,
                    "url": self._page.url,
                    "title": self._page.title(),
                    "selected": selected,
                }
            except Exception as exc:  # noqa: BLE001
                return {"ok": False, "error": str(exc)[:300], "errorCode": "SELECT_OPTION_FAILED"}

        return await self._run_sync(_sync)

    async def wait_for_selector(
        self, selector: str, *, state: str = "visible", timeout: int = 30000
    ) -> dict[str, Any]:
        def _sync() -> dict[str, Any]:
            try:
                locator = _resolve_locator(self._page, selector)
                locator.wait_for(state=state, timeout=timeout)
                return {"ok": True, "url": self._page.url, "title": self._page.title()}
            except Exception as exc:  # noqa: BLE001
                return {"ok": False, "error": str(exc)[:300], "errorCode": "WAIT_TIMEOUT"}

        return await self._run_sync(_sync)

    async def get_attribute_selector(
        self, selector: str, attribute: str, *, timeout: int = 30000
    ) -> dict[str, Any]:
        def _sync() -> dict[str, Any]:
            try:
                locator = _resolve_locator(self._page, selector)
                locator.wait_for(state="attached", timeout=timeout)
                return {
                    "ok": True,
                    "value": locator.get_attribute(attribute, timeout=timeout),
                    "url": self._page.url,
                    "title": self._page.title(),
                }
            except Exception as exc:  # noqa: BLE001
                return {"ok": False, "error": str(exc)[:300], "errorCode": "SELECTOR_NOT_FOUND"}

        return await self._run_sync(_sync)

    async def extract_dom(
        self,
        selector: str = "",
        *,
        attributes: list[str] | None = None,
        max_nodes: int = 100,
    ) -> dict[str, Any]:
        """提取页面节点；selector 空=body 可见节点，all=全文档，其它=CSS 选择器。"""
        attrs = list(attributes or ["text", "href", "src", "value"])
        limit = max(1, min(int(max_nodes or 100), 500))

        def _sync() -> dict[str, Any]:
            try:
                result = self._page.evaluate(
                    """(args) => {
                        const selector = args.selector || '';
                        let nodes;
                        if (selector === 'all') {
                            nodes = Array.from(document.querySelectorAll('*'));
                        } else if (selector) {
                            // 精确选择器应返回全部命中的顶层节点（如招聘卡片 .joblist-item），
                            // 不能只取第一个元素再把它的后代摊平，否则 20 张卡片会被误判成 65 个嵌套节点。
                            nodes = Array.from(document.querySelectorAll(selector));
                        } else {
                            nodes = Array.from(document.body ? document.body.querySelectorAll('*') : []);
                        }
                        const total = nodes.length;
                        const out = nodes.slice(0, args.maxNodes).map((el) => {
                            const item = { tag: el.tagName.toLowerCase() };
                            if (args.attributes.includes('text')) {
                                item.text = (el.innerText || el.textContent || '').trim().slice(0, 500);
                            }
                            for (const attr of args.attributes) {
                                if (attr === 'text') continue;
                                if (attr === 'value') {
                                    item.value = el.value || '';
                                } else {
                                    const value = el.getAttribute(attr);
                                    if (value !== null) item[attr] = value;
                                }
                            }
                            return item;
                        });
                        return { ok: true, count: total, truncated: total > args.maxNodes, nodes: out };
                    }""",
                    {"selector": selector, "attributes": attrs, "maxNodes": limit},
                )
                result["url"] = self._page.url
                result["title"] = self._page.title()
                return result
            except Exception as exc:  # noqa: BLE001
                return {"ok": False, "error": str(exc)[:300], "errorCode": "EXTRACT_DOM_FAILED"}

        return await self._run_sync(_sync)

    async def copy_table(
        self,
        *,
        max_rows: int = 500,
        timeout: int = 30000,
    ) -> dict[str, Any]:
        """把当前页面的表格复制到剪贴板并转成 CSV。

        飞书表格用 canvas 渲染，DOM 文本拿不到单元格；真实浏览器里
        Ctrl+A / Ctrl+C 能复制选中区域，这是页面提供的只读复制能力，
        不是后台 API 读取。只对当前可见页面生效。
        """

        def _sync() -> dict[str, Any]:
            try:
                page = self._page
                page.bring_to_front()
                with contextlib.suppress(Exception):
                    page.context.grant_permissions(["clipboard-read", "clipboard-write"])
                canvases = page.locator("canvas").all()
                boxes: list[tuple[float, Any]] = []
                for canvas in canvases:
                    with contextlib.suppress(Exception):
                        box = canvas.bounding_box()
                        if box and box.get("width") and box.get("height"):
                            boxes.append((float(box["width"]) * float(box["height"]), box))
                if not boxes:
                    return {"ok": False, "error": "页面没有可复制的表格画布", "errorCode": "NO_TABLE_CANVAS"}
                box = max(boxes, key=lambda item: item[0])[1]
                # 点进表格左上角单元格，保证 Ctrl+A 的焦点在表格内。
                page.mouse.click(
                    float(box["x"]) + min(40.0, float(box["width"]) / 4),
                    float(box["y"]) + min(20.0, float(box["height"]) / 4),
                )
                page.wait_for_timeout(300)
                page.keyboard.press("Control+A")
                page.wait_for_timeout(300)
                page.keyboard.press("Control+C")
                page.wait_for_timeout(800)
                text = page.evaluate("navigator.clipboard.readText()")
                if not isinstance(text, str) or not text.strip():
                    return {"ok": False, "error": "剪贴板为空，表格可能未获得焦点", "errorCode": "EMPTY_CLIPBOARD"}
                rows = list(csv.reader(io.StringIO(text), delimiter="\t"))
                rows = [row for row in rows if any(str(cell).strip() for cell in row)]
                rows = rows[: max(1, min(int(max_rows or 500), 2000))]
                out = io.StringIO()
                csv.writer(out, lineterminator="\n").writerows(rows)
                return {
                    "ok": True,
                    "csv": out.getvalue(),
                    "rows": len(rows),
                    "columns": max((len(row) for row in rows), default=0),
                    "url": page.url,
                    "title": page.title(),
                }
            except Exception as exc:  # noqa: BLE001
                return {"ok": False, "error": str(exc)[:300], "errorCode": "COPY_TABLE_FAILED"}

        return await self._run_sync(_sync)

    def _ensure_cdp(self) -> Any:
        """获取或创建 CDP session(必须在 executor 线程调用)。"""
        if self._cdp is None:
            self._cdp = self._context.new_cdp_session(self._page)
        return self._cdp

    # ---- 关闭 ----
    async def close(self) -> None:
        """关闭会话。"""
        self._cancel_checkpoint_timeout()
        self._task = None
        await self.stop_screencast()
        def _sync_close() -> None:
            if self._cdp:
                with contextlib.suppress(Exception):
                    self._cdp.detach()
            with contextlib.suppress(Exception):
                self._context.close()
        await self._run_sync(_sync_close)


def _same_owner(session_owner: str | None, caller: str | None) -> bool:
    """会话属主与调用方主体是否同一人。

    判序刻意为三态,不是 `==`:
      - `caller is None` → 系统级调用(内部链路,无令牌主体),不设过滤 —— 与
        `session_store.owner_scoped_allows` 里"None = 系统级"同一条口径;
      - `caller` 有值而 `session_owner is None` → **不放行**(没盖章的会话对已登录
        用户不可见,否则任何一次内部创建都等于向全站开放);
      - 两者都有值 → 逐字等值才算。
    """
    if caller is None:
        return True
    return session_owner is not None and session_owner == caller


# ---------------------------------------------------------------------------
# Tab 级作用域(2026-10-31,gap#3,对照 Trae T2§3.2 的
# Scope{sessionId, browserOwner, strictBrowserOwner, tabId})
# ---------------------------------------------------------------------------
# 修的是哪一格:`_same_owner` 只到 **user 级**,而 `create_session` 那条 10s URL 幂等窗
# 也只管"同 URL 别串属主"。动作面(navigate / 鼠标键盘 / type / screenshot / execute_js)
# 从来没有"这一枚 tab 是不是登记在你名下、是不是你点名的那一枚"的判定 —— 拿到一个
# session_id 就等于拿到该用户作用域里所有满足归属的 tab。本节把动作入口收成"点名一枚
# 已登记 tab 才放行",缺位与错配一律拒,**绝不回退到 user 级**(回退=这次改动本身被绕过)。
#
# 刻意没接的一格(如实登记,不当已完成):请求侧一次性消费(jti 防重放)。
#   本仓唯一的 jti 消费判据 `consume(jti) -> 'consumed' | 'replayed'` 住在 apps/api 的
#   TS 侧(`src/plugins/internal-service-ticket.ts` 的 `ReplayStore`,Redis SET NX +
#   sha256 指纹键),而 ai-service 这边只有**发票**出口(`app/core/internal_ticket.py`),
#   没有验票口;更关键的是这条浏览器动作腿走的是**用户 access JWT**(routers/browser_hub
#   的 `Depends(get_current_user_id)` 与 WS 的 `verify_access_token`),请求形状里根本没有
#   jti 可消费。按 AGENTS §0.6(同类判据全仓只许一份)不在 Python 侧另抄第二份防重放
#   判据、不新造第三把密钥 ⇒ 跨语言复用受阻,交主席裁决(出路二选一:网关侧在动作腿前置
#   一次性票并由 api 侧 consume,或本腿显式改走内部票契约)。


TAB_SCOPE_MISSING = "missing_tab_scope"
TAB_SCOPE_UNKNOWN = "unknown_tab"
TAB_SCOPE_OWNER_MISMATCH = "tab_owner_mismatch"
TAB_SCOPE_SESSION_MISMATCH = "tab_session_mismatch"
TAB_SCOPE_UNVERIFIED_CALLER = "unverified_caller"

#: 拒因封闭集:审计与测试按名点名,新增一档必须同笔补对应用例。
TAB_SCOPE_DENY_CODES: frozenset[str] = frozenset(
    {
        TAB_SCOPE_MISSING,
        TAB_SCOPE_UNKNOWN,
        TAB_SCOPE_OWNER_MISMATCH,
        TAB_SCOPE_SESSION_MISMATCH,
        TAB_SCOPE_UNVERIFIED_CALLER,
    }
)


def _scope_text(raw: str | None) -> str | None:
    """作用域取值归一:空串/纯空白 = **该维缺位**(None),不得当成"匹配任何"。"""
    text = str(raw or "").strip()
    return text or None


class BrowserTabScopeError(RuntimeError):
    """tab 级作用域判定不通过。

    具名拒因(``code``)是这一格的交付物本身:调用方必须能区分"你没点名 tab"与
    "这枚 tab 不是你的",而承载层把它翻成 HTTP 时,跨属主/未登记必须与"不存在"同形
    (见 routers/browser_hub.py 的映射),不得成为探测他人 tab 的预言机。
    """

    def __init__(self, code: str, tab_id: str | None = None) -> None:
        if code not in TAB_SCOPE_DENY_CODES:  # 拒因封闭集外的代码一律判死,不许自创
            raise ValueError(f"未知的 tab 作用域拒因 {code!r};封闭集见 TAB_SCOPE_DENY_CODES")
        super().__init__(code)
        self.code = code
        self.tab_id = tab_id


@dataclass(frozen=True)
class BrowserTabScope:
    """浏览器动作的作用域(四个轴与 Trae 的 Scope 一一对应)。

    来源纪律(AGENTS §5「认证不等于授权」):三个字段的值**只能来自承载层**——
      - ``tab_id``:承载层给出的这一枚 tab 的指针(HTTP 路径参数 / 承载层注入的会话态键),
        不接受"我最近打开的那个"这类隐式解析,也不接受"用户的所有 tab"这种集合;
      - ``owner_user_id``:承载层已验证的令牌主体(JWT → request.state.user_id,或
        call_tool 覆盖写的 ``__user_id``),不得取自模型可填的入参形状;
      - ``chat_session_id``:承载层注入的会话态(call_tool 的 ``__session_id`` 同型)。
        浏览器 HTTP 主链路今天没有这一路承载层输入 ⇒ 恒 None,该维**不设限**;这不等於
        放宽 tab/owner 两维,也不是"回退到 user 级"(user 级只是 owner 这一维的名字)。
      - ``strict_browser_owner``:动作面必须为 True —— 它关掉的是 `_same_owner` 里
        `caller is None ⇒ True` 那格系统级放行,即"没有主体的调用不得动别人的 tab"。
        False 只留给内部系统级链路,且它仍要求 tab 已登记。
    """

    tab_id: str | None = None
    owner_user_id: str | None = None
    chat_session_id: str | None = None
    strict_browser_owner: bool = True

    @property
    def normalized_tab_id(self) -> str | None:
        return _scope_text(self.tab_id)

    @property
    def normalized_owner(self) -> str | None:
        return _scope_text(self.owner_user_id)

    @property
    def normalized_chat_session(self) -> str | None:
        return _scope_text(self.chat_session_id)


@dataclass(frozen=True)
class BrowserTabRegistration:
    """hub 侧的 tab 登记条目:创建即盖章,此后动作判定只认这份登记。

    `registered_at` 用 `time.monotonic()`(与 `_recent_creations` 同一时基),只用于诊断
    与后续清理策略;作用域判定不读它 —— 把"账龄"混进鉴权判据会变成第四把尺子。
    """

    tab_id: str
    owner_user_id: str | None
    chat_session_id: str | None
    registered_at: float


def _registration_session_matches(
    registration: BrowserTabRegistration | None, chat_session_id: str | None
) -> bool:
    """幂等复用同样不得跨会话态串 tab:动作方声明了会话态,就必须对上登记值。

    登记缺失(账上没有)而调用方声明了会话态 ⇒ False(拒),而不是"没记就当通过"。
    """
    declared = _scope_text(chat_session_id)
    if declared is None:
        return True
    return registration is not None and registration.chat_session_id == declared


# ---------------------------------------------------------------------------
# BrowserHub:单例,管理持续运行的 Chromium 实例
# ---------------------------------------------------------------------------
_SESSION_STORE_VERSION = 1
_SESSION_STORE_MAX_AGE_SECONDS = 7 * 24 * 60 * 60


def _session_store_path() -> Path:
    configured = os.environ.get("IHUI_BROWSER_SESSION_STORE_PATH", "").strip()
    if configured:
        return Path(configured).expanduser()
    return Path.home() / ".ihui" / "browser-sessions.json"


def _read_persisted_sessions() -> list[dict[str, Any]]:
    path = _session_store_path()
    try:
        payload = json.loads(path.read_text(encoding="utf-8"))
    except FileNotFoundError:
        return []
    except Exception as exc:  # noqa: BLE001
        logger.warning(f"[browser_hub] 会话持久化文件不可读,忽略: {exc}")
        return []
    if not isinstance(payload, dict) or payload.get("version") != _SESSION_STORE_VERSION:
        return []
    rows = payload.get("sessions")
    return [row for row in rows if isinstance(row, dict)] if isinstance(rows, list) else []


def _write_persisted_sessions(rows: list[dict[str, Any]]) -> None:
    path = _session_store_path()
    path.parent.mkdir(parents=True, exist_ok=True)
    tmp = path.with_suffix(path.suffix + ".tmp")
    payload = {"version": _SESSION_STORE_VERSION, "sessions": rows}
    tmp.write_text(json.dumps(payload, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    try:
        os.chmod(tmp, 0o600)
    except OSError:
        pass
    tmp.replace(path)
    logger.info(f"[browser_hub] 已持久化 {len(rows)} 个会话到 {path}")


class BrowserHub:
    """浏览器中枢:管理持续运行的 Chromium 实例 + 多 session。

    用 sync_playwright + ThreadPoolExecutor(max_workers=1):
    - 所有 Playwright 操作在同一个线程执行(sync_playwright 对象非线程安全)
    - 对外 async 接口不变(用 loop.run_in_executor 包装)
    """

    # 会话创建幂等窗口:同一 URL 在此窗口内的重复创建请求返回已有会话
    _DEDUP_WINDOW_SECONDS: float = 10.0

    # AIS-029:单主体并存会话上限。`_sessions` 原本无上限 —— 单个登录用户反复
    # POST /sessions 即可无限创建 Chromium BrowserContext(内存/句柄耗尽)。
    _MAX_SESSIONS_PER_OWNER: int = 6

    def __init__(self) -> None:
        self._playwright: Any | None = None
        self._browser: Browser | None = None
        self._sessions: dict[str, BrowserSession] = {}
        self._executor = ThreadPoolExecutor(max_workers=1, thread_name_prefix="playwright")
        # 豆包验证/网页签到等「自带浏览器」任务走独立常驻线程与独立 CDP 长连接:
        # 与通用网页自动化共用单线程会被长任务(视频/批量页面操作)排队饿死,
        # 而每条 lane 内仍保持单线程串行,避免 WebView2 调试端口被反复开关连接打坏。
        self._owned_executor = ThreadPoolExecutor(max_workers=1, thread_name_prefix="owned-browser")
        self._owned_browser: Any | None = None
        self._owned_playwright: Any | None = None
        self._lock = asyncio.Lock()
        self._started = False
        self._main_loop: asyncio.AbstractEventLoop | None = None
        # URL → (session_id, timestamp) 幂等去重表,防止前端重复请求创建多个会话
        self._recent_creations: dict[str, tuple[str, float]] = {}
        # 外部 Chrome 扫码会话:session_id → (subprocess, connected Browser, 临时 profile 目录)
        self._external_procs: dict[str, tuple[Any, Any, str]] = {}
        # tab 级作用域登记表:tab_id → 创建时盖的章(属主 + 会话态)。
        # 动作面 require_tab 只认这张表;`_sessions` 是"会话存续",两者缺一不可。
        self._tab_registry: dict[str, BrowserTabRegistration] = {}
        # 2026-11-26:服务重启不再丢会话。记录只含会话元数据/任务/phase,不含 cookie;
        # 启动时按原 session_id 重建页面,任务条与检查点等待一并接回。
        self._persisted_sessions: dict[str, dict[str, Any]] = {
            str(row.get("session_id")): row
            for row in _read_persisted_sessions()
            if row.get("session_id") and row.get("owner_user_id")
        }
        self._persist_lock = asyncio.Lock()
        self._restored = False
        self._restoring = False
        self._snapshot_task: asyncio.Task[None] | None = None

    async def start(self) -> None:
        """启动 Chromium 实例(应用启动时调用)。"""
        if self._started:
            return
        async with self._lock:
            if self._started:
                return
            self._main_loop = asyncio.get_running_loop()
            logger.info("[browser_hub] 启动 Chromium 实例(sync_playwright + 专用线程)...")

            def _sync_start() -> None:
                from app.services.own_browser import OwnBrowserSyncBrowser

                self._playwright = sync_playwright().start()
                # 2026-12-24 李总定规:产品运行期一律只用项目桌面端「智汇AI」内置浏览器,
                # 不再拉起系统 Chrome/Edge 或 Playwright 自带 Chromium。
                # 连接按需建立(首次 new_context 时),桌面端未启动时不影响服务启动。
                self._browser = OwnBrowserSyncBrowser(self._playwright)
                logger.info("[browser_hub] 使用项目自有浏览器(智汇AI内置浏览器)")
            await asyncio.get_running_loop().run_in_executor(self._executor, _sync_start)
            self._started = True
            logger.info("[browser_hub] 项目自有浏览器接入就绪")
            await self._restore_persisted_sessions()
            if self._snapshot_task is None or self._snapshot_task.done():
                self._snapshot_task = asyncio.create_task(self._session_snapshot_loop())

    def _get_owned_browser_sync(self) -> Any:
        """在自有浏览器专用线程内惰性创建并复用同一条常驻 Playwright/CDP 连接。"""
        if self._owned_browser is None:
            from app.services.own_browser import OwnBrowserSyncBrowser

            self._owned_playwright = sync_playwright().start()
            self._owned_browser = OwnBrowserSyncBrowser(self._owned_playwright)
        return self._owned_browser

    async def run_owned_browser(self, func: Callable[[Any], _T]) -> _T:
        """在自有浏览器专用线程里执行自带上下文的任务(独立 CDP 长连接)。

        不复用通用 browser_hub 的 `_executor`:那条线程被长网页任务占住时,
        豆包滑块自动验证/网页签到会被无限排队,直到调用方超时。
        专用 lane 内仍使用 max_workers=1 常驻复用,不反复 connect/disconnect。
        """
        loop = asyncio.get_running_loop()

        def _work() -> _T:
            return func(self._get_owned_browser_sync())

        return await loop.run_in_executor(self._owned_executor, _work)

    async def stop(self) -> None:
        """关闭 Chromium 实例(应用关闭时调用)。"""
        if self._snapshot_task is not None:
            self._snapshot_task.cancel()
            with contextlib.suppress(asyncio.CancelledError):
                await self._snapshot_task
            self._snapshot_task = None
        if self._started:
            # 先落一次最新快照;即使本次是正常停机,下次启动也要把会话接回来。
            await self.persist_sessions()
        async with self._lock:
            for session_id in list(self._sessions.keys()):
                await self._close_session_internal(session_id)
            if self._browser:
                browser = self._browser
                playwright_inst = self._playwright
                def _sync_stop_browser() -> None:
                    try:
                        browser.close()
                    except Exception as e:
                        logger.warning(f"[browser_hub] 关闭浏览器异常: {e}")
                    if playwright_inst:
                        try:
                            playwright_inst.stop()
                        except Exception as e:
                            logger.warning(f"[browser_hub] 关闭 playwright 异常: {e}")
                if self._main_loop:
                    await self._main_loop.run_in_executor(self._executor, _sync_stop_browser)
            self._browser = None
            self._playwright = None
            self._started = False
            self._restored = False
            logger.info("[browser_hub] Chromium 实例已关闭")
        # 自有浏览器独立 lane 也要优雅断开 CDP,不关闭桌面端内置浏览器本身。
        owned_browser, owned_pw = self._owned_browser, self._owned_playwright
        if owned_browser is not None or owned_pw is not None:

            def _sync_stop_owned() -> None:
                if owned_browser is not None:
                    try:
                        owned_browser.close()
                    except Exception as e:  # noqa: BLE001
                        logger.warning(f"[browser_hub] 关闭自有浏览器连接异常: {e}")
                if owned_pw is not None:
                    try:
                        owned_pw.stop()
                    except Exception as e:  # noqa: BLE001
                        logger.warning(f"[browser_hub] 关闭自有浏览器 playwright 异常: {e}")

            try:
                await asyncio.get_running_loop().run_in_executor(
                    self._owned_executor, _sync_stop_owned
                )
            except Exception as e:  # noqa: BLE001
                logger.warning(f"[browser_hub] 回收自有浏览器执行器异常: {e}")
            self._owned_browser = None
            self._owned_playwright = None

    async def persist_sessions(self) -> None:
        """把当前活会话的元数据/任务/phase 原子落盘;失败只告警,不影响主链路。"""
        if self._restoring:
            return
        rows: list[dict[str, Any]] = []
        now = time.time()
        live_ids = set(self._sessions)
        for sid, session in list(self._sessions.items()):
            existing = self._persisted_sessions.get(sid) or {}
            try:
                url = await session.get_current_url()
                title = await session.get_title()
            except Exception:
                # 停机时 page 可能已被浏览器关闭；已有记录必须原样保留，
                # 不能因为这一轮读不到 URL 就把恢复的唯一副本写成空数组。
                if not existing:
                    continue
                url = str(existing.get("url") or "about:blank")
                title = str(existing.get("title") or "")
            storage_state = await session.capture_storage_state()
            row = {
                **existing,
                "session_id": sid,
                "owner_user_id": session.owner_user_id,
                "url": url,
                "title": title,
                "updated_at": now,
            }
            if storage_state:
                try:
                    row["storage_state"] = encrypt_storage_state(storage_state)
                except StorageStateError as exc:
                    logger.warning(f"[browser_hub] 会话 {sid} 登录态加密失败,保留旧密文: {exc}")
            # 抓不到或加密失败时保留 existing 里的密文;不能用空状态覆盖登录态。
            row.update(session.persisted_state())
            self._persisted_sessions[sid] = row
            rows.append(row)
        # 未恢复成功的旧会话记录不能因为「这次没活着」就被快照抹掉；
        # 保留它，下次启动仍有机会按原 session_id 接回。
        for sid, row in list(self._persisted_sessions.items()):
            if sid not in live_ids and now - float(row.get("updated_at") or 0) <= _SESSION_STORE_MAX_AGE_SECONDS:
                rows.append(row)
        # 同一账号最多保留 6 条(与 _MAX_SESSIONS_PER_OWNER 对齐);超龄的直接清掉。
        rows = [
            row for row in rows
            if now - float(row.get("updated_at") or 0) <= _SESSION_STORE_MAX_AGE_SECONDS
        ]
        rows.sort(key=lambda row: float(row.get("updated_at") or 0), reverse=True)
        bounded: list[dict[str, Any]] = []
        owner_counts: dict[str, int] = {}
        for row in rows:
            owner = str(row.get("owner_user_id") or "")
            count = owner_counts.get(owner, 0)
            if count >= self._MAX_SESSIONS_PER_OWNER:
                continue
            owner_counts[owner] = count + 1
            bounded.append(row)
        async with self._persist_lock:
            try:
                await asyncio.to_thread(_write_persisted_sessions, bounded)
            except Exception as exc:  # noqa: BLE001
                logger.warning(f"[browser_hub] 会话持久化失败: {exc}")

    async def _session_snapshot_loop(self) -> None:
        while self._started:
            try:
                await asyncio.sleep(5)
                if self._started:
                    await self.persist_sessions()
            except asyncio.CancelledError:
                raise
            except Exception as exc:  # noqa: BLE001
                logger.warning(f"[browser_hub] 会话快照循环异常: {exc}")

    async def _restore_persisted_sessions(self) -> None:
        """进程启动后按原 session_id 重建页面;任务/phase 交给会话自己接回。"""
        if self._restored:
            return
        self._restored = True
        self._restoring = True
        now = time.time()
        rows = sorted(
            self._persisted_sessions.values(),
            key=lambda row: float(row.get("updated_at") or 0),
            reverse=True,
        )
        for row in rows:
            sid = str(row.get("session_id") or "")
            owner = str(row.get("owner_user_id") or "")
            if not sid or not owner or sid in self._sessions:
                continue
            if now - float(row.get("updated_at") or 0) > _SESSION_STORE_MAX_AGE_SECONDS:
                self._persisted_sessions.pop(sid, None)
                continue
            try:
                storage_state: dict[str, Any] | None = None
                token = str(row.get("storage_state") or "")
                if token:
                    try:
                        storage_state = decrypt_storage_state(token)
                    except StorageStateError as exc:
                        # 密钥丢失/密文损坏时仍恢复页面与任务,但不能假装登录态还在。
                        logger.warning(f"[browser_hub] 恢复会话 {sid} 的登录态失败: {exc}")
                session = await self.create_session(
                    url=str(row.get("url") or "") or None,
                    session_id=sid,
                    viewport=row.get("viewport") if isinstance(row.get("viewport"), dict) else None,
                    user_agent=str(row.get("user_agent") or "") or None,
                    owner_user_id=owner,
                    chat_session_id=str(row.get("chat_session_id") or "") or None,
                    dedupe=False,
                    storage_state=storage_state,
                )
                session.restore_persisted_state(row)
                logger.info(f"[browser_hub] 已恢复会话 {sid} ({row.get('url') or 'about:blank'})")
            except Exception as exc:  # noqa: BLE001
                # 页面被平台关闭/URL 失效不能拖垮整个服务;记录留到下次再试。
                logger.warning(f"[browser_hub] 恢复会话 {sid} 失败: {exc}")
        self._restoring = False
        await self.persist_sessions()

    async def create_session(
        self,
        url: str | None = None,
        session_id: str | None = None,
        viewport: dict[str, int] | None = None,
        user_agent: str | None = None,
        owner_user_id: str | None = None,
        chat_session_id: str | None = None,
        dedupe: bool = True,
        storage_state: dict[str, Any] | None = None,
    ) -> BrowserSession:
        """创建新的浏览器会话(带 URL 幂等去重)。

        2026-07-31 完美化:同一 URL 在 _DEDUP_WINDOW_SECONDS 内的重复创建请求
        直接返回已有会话,防止前端 React StrictMode/双击/重试导致多会话泄漏。

        2026-10-31(gap#3):新增 `chat_session_id` —— 承载层注入的会话态(MCP 侧
        `__session_id` 同型;HTTP 主链路没有这一路输入,传 None)。创建即登记到
        `_tab_registry`,此后动作面只认登记;幂等复用档也必须同会话态才对上,
        否则 A 会话开的 tab 会被 B 会话的重复创建请求直接接走。

        2026-11-26:内部恢复路径可传 `storage_state`(Cookie/localStorage),
        让 AI-SERVICE 重启后不是只恢复一个未登录的 URL,而是接回原浏览器状态。
        这是内部参数,不暴露到 HTTP 请求体。
        """
        if not self._started or not self._browser:
            await self.start()
        else:
            # 2026-12-10 根治：Chromium 进程崩了但 `_browser` 句柄还在时，
            # 旧逻辑会一直拿死句柄 `new_context()` → TargetClosedError → 前端只看到
            # 「服务内部错误」。这里主动探活，断了就整机重启后再建会话。
            # `is_connected` 是 Playwright Browser 的公开探活口；测试替身没有时按可用处理。
            probe = getattr(self._browser, "is_connected", None)
            try:
                connected = True if probe is None else bool(probe())
            except Exception:  # noqa: BLE001 — 探活本身失败按断开处理
                connected = False
            if not connected:
                logger.warning("[browser_hub] 浏览器内核连接已断开，自动重启后再建会话")
                try:
                    await self.stop()
                except Exception:  # noqa: BLE001 — 停不干净也要把状态复位，继续重启
                    logger.warning("[browser_hub] 重启前关闭旧内核失败", exc_info=True)
                    self._browser = None
                    self._playwright = None
                    self._started = False
                    self._restored = False
                await self.start()
        assert self._browser is not None

        # 2026-11-01 安全强化:初始 URL 与 navigate 同闸(创建会话即导航,等价入口)。
        # 放在幂等去重**之前**:被拒的请求不得命中已有会话,也不得写进去重表。
        if url:
            allowed, reason = _validate_browser_navigate_url(url)
            if not allowed:
                raise ValueError(f"URL 不允许访问: {reason}")

        # ---- 幂等去重:同一 URL 短时间内的重复请求返回已有会话 ----
        if url and dedupe:
            import time as _time
            now = _time.monotonic()
            # 清理过期条目
            stale = [
                u for u, (sid, ts) in self._recent_creations.items()
                if now - ts > self._DEDUP_WINDOW_SECONDS or sid not in self._sessions
            ]
            for u in stale:
                self._recent_creations.pop(u, None)
            # 检查是否有同 URL 的近期会话
            existing = self._recent_creations.get(url)
            if existing:
                sid, ts = existing
                if now - ts < self._DEDUP_WINDOW_SECONDS and sid in self._sessions:
                    candidate = self._sessions[sid]
                    # 幂等窗口**不得跨属主复用**:这张表的键只有 URL,而两个人同时打开
                    # 同一个平台登录页是常态(扫码登录更是如此)。旧写法会让第二个人拿到
                    # 第一个人的 context —— 于是他的 cookies、他的登录态、他的画面全在
                    # 别人屏幕上。判据用"同属主才复用",跨属主一律往下新建。
                    if _same_owner(candidate.owner_user_id, owner_user_id) and (
                        _registration_session_matches(self._tab_registry.get(sid), chat_session_id)
                    ):
                        logger.info(f"[browser_hub] 幂等命中:复用 session {sid} (url={url})")
                        return candidate
                    logger.info(f"[browser_hub] 幂等窗口内但属主不同:为 {session_id or '新会话'} 另建会话")

        # AIS-029:单主体并存会话上限(幂等复用不计)。超限即拒,提示先关不用的会话;
        # 放在 _build_session 之前,避免先建 context 再拒造成泄漏。
        if owner_user_id:
            owned = sum(
                1
                for sid, registration in self._tab_registry.items()
                if sid in self._sessions and _same_owner(registration.owner_user_id, owner_user_id)
            )
            if owned >= self._MAX_SESSIONS_PER_OWNER:
                raise ValueError(
                    f"同一账号并存浏览器会话已达上限 {self._MAX_SESSIONS_PER_OWNER},"
                    "请先关闭不用的会话"
                )

        self._main_loop = asyncio.get_running_loop()
        session_id = session_id or str(uuid.uuid4())
        vp = viewport or {"width": 1280, "height": 720}
        ua = user_agent or (
            "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 "
            "(KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36"
        )

        session = await self._build_session(
            url=url,
            session_id=session_id,
            viewport=vp,
            user_agent=ua,
            owner_user_id=owner_user_id,
            storage_state=storage_state,
        )

        self._sessions[session_id] = session
        self._register_tab(session_id, owner_user_id, chat_session_id)
        # 注册到幂等去重表(同 URL 在 _DEDUP_WINDOW_SECONDS 内复用此会话)
        if url:
            import time as _time
            self._recent_creations[url] = (session_id, _time.monotonic())
        record = self._persisted_sessions.get(session_id) or {}
        record.update(
            {
                "session_id": session_id,
                "owner_user_id": owner_user_id,
                "chat_session_id": chat_session_id,
                "url": url or record.get("url") or "about:blank",
                "viewport": vp,
                "user_agent": ua,
                "updated_at": time.time(),
            }
        )
        self._persisted_sessions[session_id] = record
        if self._restored:
            # 新建会话立即落一条,进程在下一个 5s 快照前崩溃也能恢复。
            spawn(self.persist_sessions(), name="persist-browser-sessions")
        logger.info(f"[browser_hub] 创建 session {session_id} (url={url})")
        return session

    async def _build_session(
        self,
        url: str | None,
        session_id: str,
        viewport: dict[str, int],
        user_agent: str,
        owner_user_id: str | None = None,
        storage_state: dict[str, Any] | None = None,
    ) -> BrowserSession:
        """创建独立 BrowserContext 会话;初始导航命中反爬/风控墙时自动重建。

        2026-08-02 fix:抖音/微信等对全新浏览器指纹的首访可能下发验证墙
        (表现为"页面显示但点不动"),重建 context(新指纹)通常可绕过,最多重试 2 次。
        """
        browser = self._browser
        assert browser is not None

        def _sync_create() -> tuple[BrowserContext, Page]:
            context_kwargs: dict[str, Any] = {
                "viewport": cast(ViewportSize, viewport),
                "locale": "zh-CN",
                "timezone_id": "Asia/Shanghai",
                "user_agent": user_agent,
            }
            # 只在恢复/重建路径注入;空对象没有意义,反而让新会话多拷一份空状态。
            if storage_state:
                context_kwargs["storage_state"] = storage_state
            context = browser.new_context(**context_kwargs)
            # 2026-08-02 fix:隐藏 webdriver + 补齐指纹(抖音/微信等对自动化检测严格,
            # headless Playwright 默认 webdriver=true 会被风控拦截)
            context.add_init_script(_ANTI_DETECT_SCRIPT)
            page = context.new_page()
            # 2026-11-01 安全强化:逐跳/逐子资源 SSRF(page.goto 内部会跟 302,
            # 入口校验只看首跳)。route 层装不上就**不建会话**(fail-closed)——
            # 少了这层等于把重定向绕过重新放回生产。
            page.route("**/*", _ssrf_route_filter)
            return context, page

        session: BrowserSession | None = None
        for attempt in range(1, 3):
            context, page = await asyncio.get_running_loop().run_in_executor(
                self._executor, _sync_create
            )
            assert self._main_loop is not None  # _ensure_browser 已赋值,类型守卫
            session = BrowserSession(
                session_id,
                context,
                page,
                self._executor,
                self._main_loop,
                user_agent,
                owner_user_id=owner_user_id,
            )
            if url:
                await session.navigate(url)
            if url and await session.is_challenged():
                logger.warning(
                    f"[browser_hub] session {session_id} 命中风控墙(attempt {attempt}/2, url={url}),重建 context..."
                )
                await session.close()
                if attempt == 1:
                    # 首次命中:还有一次重建机会,丢弃当前 context
                    session = None
                    continue
                # 第二次命中(2026-08-12 修):保留最后现场(即使已 close),
                # 供 reload 端点触发 recreate_session 重建;此前 session 被置 None
                # 导致循环后 assert session is not None 抛 AssertionError 崩溃
                break
            return session
        # 连续命中风控墙 → 保留最后一个现场,用户可手动刷新(reload 端点会自动重建)
        assert session is not None
        return session

    async def recreate_session(
        self, session_id: str, owner_user_id: str | None = None
    ) -> BrowserSession | None:
        """风控墙重建:以旧会话 URL/视口创建全新 context,关闭旧会话。

        返回新会话;旧会话不存在返回 None。
        """
        async with self._lock:
            old = self._sessions.get(session_id)
            if not old:
                return None
            if not _same_owner(old.owner_user_id, owner_user_id):
                # 与 get_session 同形:别人的会话在这里同样"不存在"
                return None
            # 重建前先把旧登记抄下来:新 tab 必须**沿用同一作用域**(属主 + 会话态),
            # 否则一次风控墙重建就把 A 会话的 tab 变成未登记/换了归属的 tab。
            old_registration = self._tab_registry.get(session_id)
            url = await old.get_current_url()
            vp = old.viewport
            old_state = old.persisted_state()
            old_record = self._persisted_sessions.get(session_id) or {}
            # 先抓旧 context 的 Cookie/localStorage,再用它建新 context。
            # 风控重建不能把用户刚登录好的状态丢掉,否则"刷新一次就退出登录"。
            old_storage = await old.capture_storage_state()
            if not old_storage and old_record.get("storage_state"):
                try:
                    old_storage = decrypt_storage_state(str(old_record["storage_state"]))
                except StorageStateError as exc:
                    logger.warning(f"[browser_hub] 重建会话 {session_id} 登录态解密失败: {exc}")
            await self._close_session_internal(session_id, forget=True)
            new_id = str(uuid.uuid4())
            session = await self._build_session(
                url=url or None,
                session_id=new_id,
                viewport=vp,
                user_agent=old._user_agent,
                owner_user_id=old.owner_user_id,
                storage_state=old_storage,
            )
            session.restore_persisted_state(old_state)
            self._sessions[new_id] = session
            new_record = {
                **old_record,
                "session_id": new_id,
                "url": url or old_record.get("url") or "about:blank",
                "updated_at": time.time(),
            }
            if old_storage:
                try:
                    new_record["storage_state"] = encrypt_storage_state(old_storage)
                except StorageStateError as exc:
                    logger.warning(f"[browser_hub] 重建会话 {session_id} 登录态加密失败: {exc}")
            self._persisted_sessions[new_id] = new_record
            self._register_tab(
                new_id,
                old.owner_user_id,
                old_registration.chat_session_id if old_registration else None,
            )
            if url:
                import time as _time
                self._recent_creations[url] = (new_id, _time.monotonic())
            spawn(self.persist_sessions(), name="persist-browser-sessions")
            logger.info(f"[browser_hub] 风控墙重建 session {session_id} -> {new_id} (url={url})")
            return session

    def get_session(
        self, session_id: str, owner_user_id: str | None = None
    ) -> BrowserSession | None:
        """取会话;给了调用方身份时**按属主过滤**。

        返回 None 而不是抛 403:与 session_store / 引擎那几处同一条口径 —— 别人的会话
        与"不存在"必须同码同形,否则这个端点就成了"探测别人的 session_id 是否存在"的
        预言机(session_id 是 uuid4,但内部链路会把它们回显到日志与前端状态里)。

        注意:这是**读取/内部链路**的出口(扫码登录轮询、发布风控工厂等)。浏览器动作
        一律走 `require_tab` —— 那里才判"点名的这一枚 tab 是否已登记、登记的作用域是否
        就是调用方的作用域"。用 get_session 做动作面 = 只到 user 级(gap#3 的病灶)。
        """
        session = self._sessions.get(session_id)
        if session is None:
            return None
        if owner_user_id is not None and not _same_owner(session.owner_user_id, owner_user_id):
            return None
        return session

    def latest_session(self, owner_user_id: str | None = None) -> BrowserSession | None:
        """取该主体最近创建的一个会话(读出口;跨主体不可见)。

        2026-12-08:模型调 console/network 观测类工具时会把 session_id 写成
        "current"/"latest" —— 会话 id 是 mcp-browser-<uid> 形式内部串,模型无从知道。
        观测面在"只读本人会话"前提下放宽为"该主体最近一个",与 get_session 共用同一条
        属主判据(_same_owner),别人的会话仍不可见;session_id 精确匹配仍优先于本出口。
        """
        for session in reversed(list(self._sessions.values())):
            if owner_user_id is None or _same_owner(session.owner_user_id, owner_user_id):
                return session
        return None

    # ---- tab 级作用域(gap#3)----
    def _register_tab(
        self, tab_id: str, owner_user_id: str | None, chat_session_id: str | None
    ) -> BrowserTabRegistration:
        """创建即盖章:把承载层给出的作用域记进登记表(同 tab 重复登记 = 覆盖)。"""
        registration = BrowserTabRegistration(
            tab_id=tab_id,
            owner_user_id=_scope_text(owner_user_id),
            chat_session_id=_scope_text(chat_session_id),
            registered_at=time.monotonic(),
        )
        self._tab_registry[tab_id] = registration
        return registration

    def tab_registration(self, tab_id: str) -> BrowserTabRegistration | None:
        """登记表只读出口(诊断/测试用;作用域判定请走 `require_tab`)。"""
        return self._tab_registry.get(tab_id)

    def require_tab(self, scope: BrowserTabScope) -> BrowserSession:
        """动作面唯一的取 tab 出口:命中**已登记**的这一枚 tab 才放行。

        判序(每一步不过 ⇒ `BrowserTabScopeError` 具名拒因,绝不回退到 user 级):
          1. `tab_id` 缺位 ⇒ `missing_tab_scope` —— "帮我点一下"这类没有点名 tab 的动作
             不接受,因为隐式解析"该用户的当前 tab"就是把边界重新降回 user 级;
          2. 登记表里没有 ⇒ `unknown_tab` —— 只在 `_sessions` 里、账上没登记的会话(旁路
             写入/已关闭的残留)对动作面一律不存在;
          3. 严格属主档下:调用方主体缺位 ⇒ `unverified_caller`(系统级放行不得从动作面
             进来),登记属主缺位或与之不等 ⇒ `tab_owner_mismatch`;非严格档回落到
             `_same_owner` 的既有三态(仍要求已登记);
          4. 调用方声明了会话态 ⇒ 必须与登记值逐字相等,否则 `tab_session_mismatch`
             (登记缺失而调用方声明了会话态同样是不匹配,不当成"通过");
          5. 登记与存续同轮核对:账上有、`_sessions` 里没有 ⇒ 摘账并按 `unknown_tab` 拒。
        """
        tab_id = scope.normalized_tab_id
        if tab_id is None:
            raise BrowserTabScopeError(TAB_SCOPE_MISSING)
        registration = self._tab_registry.get(tab_id)
        if registration is None:
            raise BrowserTabScopeError(TAB_SCOPE_UNKNOWN, tab_id)
        caller = scope.normalized_owner
        if scope.strict_browser_owner:
            if caller is None:
                raise BrowserTabScopeError(TAB_SCOPE_UNVERIFIED_CALLER, tab_id)
            if registration.owner_user_id is None or registration.owner_user_id != caller:
                # 跨属主与"没盖章"在这里同形:都是"这一枚 tab 不是你的"
                raise BrowserTabScopeError(TAB_SCOPE_OWNER_MISMATCH, tab_id)
        elif not _same_owner(registration.owner_user_id, caller):
            raise BrowserTabScopeError(TAB_SCOPE_OWNER_MISMATCH, tab_id)
        declared_session = scope.normalized_chat_session
        if declared_session is not None and registration.chat_session_id != declared_session:
            raise BrowserTabScopeError(TAB_SCOPE_SESSION_MISMATCH, tab_id)
        session = self._sessions.get(tab_id)
        if session is None:
            self._tab_registry.pop(tab_id, None)
            raise BrowserTabScopeError(TAB_SCOPE_UNKNOWN, tab_id)
        return session

    async def close_tab(self, scope: BrowserTabScope) -> bool:
        """按作用域关闭这一枚 tab:先过 `require_tab`,再走既有内部关闭出口。"""
        session = self.require_tab(scope)
        async with self._lock:
            ok = await self._close_session_internal(session.session_id, forget=True)
        if ok:
            await self.persist_sessions()
        return ok

    # ---- 外部 Chrome 扫码登录(2026-09-02 新增,2026-09-16 改为复用用户真实 profile)----
    async def launch_external_chrome(
        self,
        url: str,
        owner_user_id: str | None = None,
        chat_session_id: str | None = None,
    ) -> tuple[BrowserSession, dict[str, Any]]:
        """在项目自有浏览器(智汇AI内置浏览器)中打开登录页并注册为 hub 会话。

        2026-12-24:彻底移除外部 Chrome/Edge 独立窗口、临时 profile 复制与拉起进程逻辑。
        复用既有 create_session()(内置浏览器共享上下文 + 幂等去重 + 属主登记)。
        """
        from .own_browser import OwnBrowserUnavailable
        try:
            session = await self.create_session(
                url=url,
                owner_user_id=owner_user_id,
                chat_session_id=chat_session_id,
            )
        except OwnBrowserUnavailable as e:
            raise RuntimeError(str(e)) from e
        meta: dict[str, Any] = {
            "browser": "智汇AI内置浏览器",
            "profile_used": True,
            "profile_name": "内置浏览器默认配置",
            "error": None,
        }
        logger.info(f"[browser_hub] 已在内置浏览器打开登录会话 {session.session_id} (url={url})")
        return session, meta

    async def read_profile_cookies(self, user_data: Path | None = None) -> dict[str, str]:
        """无窗口读取"用户真实浏览器 profile 快照"的 cookie 值(只要值,不要归属)。

        需要按站点归属筛 cookie 的调用方**必须**改用 `read_profile_cookies_with_domains` ——
        只返回值会把整浏览器 jar 交给上层,而"是不是这一站的 cookie"这件事在值上判不出来
        (2026-09-27 实测:发布账号里因此落进过 533 字段整浏览器混包)。
        """
        values, _domains = await self.read_profile_cookies_with_domains(user_data)
        return values

    async def read_profile_cookies_with_domains(
        self, user_data: Path | None = None
    ) -> tuple[dict[str, str], dict[str, str]]:
        """同 `read_profile_cookies`,但**同一次启动**里一并返回 name → domain。

        域名来自 CDP 的 cookie 条目本身(不是猜的),供上层按平台域名白名单筛;
        个别条目缺 domain 时该名字不进 domains 映射(上层据此退到名称兜底)。
        """
        raw = await self._read_profile_cookie_entries(user_data)
        values: dict[str, str] = {}
        domains: dict[str, str] = {}
        for c in raw:
            name = str(c.get("name") or "")
            value = c.get("value")
            if not name or not value:
                continue
            values[name] = str(value)
            dom = str(c.get("domain") or "").strip()
            if dom:
                domains[name] = dom
        return values, domains

    async def read_profile_cookie_entries(
        self, user_data: Path | None = None
    ) -> list[dict[str, object]]:
        """公开给登录态导入：内置浏览器现役 Cookie 原始条目（含 domain/path/expires 等完整字段）。"""
        return await self._read_profile_cookie_entries(user_data)

    async def _read_profile_cookie_entries(
        self, user_data: Path | None = None
    ) -> list[dict[str, object]]:
        """从项目自有浏览器(智汇AI内置浏览器)读取现役 Cookie 条目(含域名)。"""
        from .own_browser import OwnBrowserUnavailable
        if not self._started or not self._browser:
            await self.start()
        if not self._browser:
            return []
        try:
            browser = self._browser
            def _read_sync() -> list[dict[str, object]]:
                # 必须在创建 browser 的同一执行线程内 new_context + cookies,
                # 否则 Playwright 同步 greenlet 会报 "Cannot switch to a different thread"。
                ctx = browser.new_context()
                return [dict(c) for c in ctx.cookies() if c.get("value")]
            entries = await asyncio.get_running_loop().run_in_executor(self._executor, _read_sync)
            logger.info(f"[browser_hub] 已从内置浏览器读取 {len(entries)} 条 cookie 条目(含域名)")
            return entries
        except OwnBrowserUnavailable as e:
            logger.warning(f"[browser_hub] 读取内置浏览器登录态失败: {e}")
            return []
        except Exception as e:  # noqa: BLE001
            logger.warning(f"[browser_hub] 读取内置浏览器登录态失败: {e}")
            return []

    def list_sessions(self, owner_user_id: str | None = None) -> list[str]:
        return [
            sid
            for sid, s in self._sessions.items()
            if owner_user_id is None or _same_owner(s.owner_user_id, owner_user_id)
        ]

    async def list_checkpoint_attention(
        self, owner_user_id: str | None = None
    ) -> list[dict[str, Any]]:
        """列出"检查点正在等用户"的会话,供聊天输入区提示条轮询。

        先走内存任务快照过滤,只有命中检查点的会话才读 URL/title;
        最多 6 个会话,轮询成本被压在个位数页面读取。
        """
        rows: list[dict[str, Any]] = []
        for _sid, session in list(self._sessions.items()):
            if owner_user_id is not None and not _same_owner(
                session.owner_user_id, owner_user_id
            ):
                continue
            item = session.checkpoint_attention()
            if not item:
                continue
            try:
                item["url"] = await session.get_current_url()
                item["title"] = await session.get_title()
            except Exception:
                item["url"] = ""
                item["title"] = ""
            rows.append(item)
        rows.sort(key=lambda row: str(row.get("checkpoint", {}).get("entered_at") or ""))
        return rows

    async def close_session(self, session_id: str, owner_user_id: str | None = None) -> bool:
        if self.get_session(session_id, owner_user_id) is None:
            return False
        async with self._lock:
            ok = await self._close_session_internal(session_id, forget=True)
        if ok:
            await self.persist_sessions()
        return ok

    async def _close_session_internal(self, session_id: str, *, forget: bool = False) -> bool:
        session = self._sessions.pop(session_id, None)
        if not session:
            return False
        if forget:
            self._persisted_sessions.pop(session_id, None)
        # 摘账:登记与存续同生命周期。留着一条已关 tab 的登记 = 作用域判定会先"命中"
        # 一枚不存在的 tab(require_tab 的第 5 步会兜住并摘掉,但那条路径是异常残留,
        # 不能当常规回收口)。
        self._tab_registry.pop(session_id, None)
        # 清理幂等去重表中引用此会话的条目
        stale_urls = [
            u for u, (sid, _) in self._recent_creations.items() if sid == session_id
        ]
        for u in stale_urls:
            self._recent_creations.pop(u, None)
        await session.close()
        # 外部 Chrome 扫码会话:终止 Chrome 进程 + 清理临时 profile
        ext = self._external_procs.pop(session_id, None)
        if ext:
            proc, ext_browser, profile_dir = ext

            def _sync_cleanup_external() -> None:
                import contextlib

                with contextlib.suppress(Exception):
                    ext_browser.close()  # connect_over_cdp 只断开连接,不杀浏览器
                with contextlib.suppress(Exception):
                    proc.terminate()
                # 2026-09-16:terminate 是异步的,Chrome 尚未释放文件句柄时 rmtree 会静默失败,
                # 导致含用户 cookie 副本的临时目录残留在 %TEMP%(实测残留 27 份)。
                # 改为「等进程退出 + 重试删除」,仍失败则告警(下次启动按 2h 规则兜底清理)。
                with contextlib.suppress(Exception):
                    proc.wait(timeout=5)
                for _ in range(5):
                    shutil.rmtree(profile_dir, ignore_errors=True)
                    if _profile_dir_gone(profile_dir):
                        break
                    time.sleep(0.4)
                if not _profile_dir_gone(profile_dir):
                    logger.warning(f"[browser_hub] 临时 profile 删除失败,不能把它说成已经删掉: {profile_dir}")

            # 用当前 loop 调度清理(旧写法 `if self._main_loop:` 在未启动 / loop 未注入时
            # 会把清理整段静默跳过,正是临时 profile 残留的原因之一)
            await asyncio.get_running_loop().run_in_executor(self._executor, _sync_cleanup_external)
            logger.info(f"[browser_hub] 外部 Chrome session {session_id} 已关闭并清理")
        logger.info(f"[browser_hub] 关闭 session {session_id}")
        return True

    @property
    def is_started(self) -> bool:
        return self._started

    @property
    def session_count(self) -> int:
        return len(self._sessions)

    def session_count_for(self, owner_user_id: str | None = None) -> int:
        """计数必须与 `list_sessions` **同一个谓词**(旧写法两个端点各算各的会分叉)。"""
        return len(self.list_sessions(owner_user_id))


# 全局单例
hub = BrowserHub()
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
