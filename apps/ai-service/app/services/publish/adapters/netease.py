# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""网易号 适配器(基于 Playwright + 反风控五层防线)。

凭证:{ P_INFO, S_INFO, NTES_SESS } — 均为 .163.com 域 cookie

实现:
- verify_credentials: 打开 https://mp.163.com 检查登录态
- publish: 打开 https://mp.163.com/editor/article.html
          → 人类化填标题 → 分段填正文(富文本 execCommand)→ 选分类 → 填标签 → 点发布

2026-08-12 重构:骨架下沉到 PlaywrightBaseAdapter(声明式配置),本文件仅保留平台常量。
"""
from __future__ import annotations

from typing import Any

from .playwright_base import CookieSpec, PlaywrightBaseAdapter


class NeteaseAdapter(PlaywrightBaseAdapter):
    """网易号适配器。"""

    platform_id = "netease"
    platform_name = "网易号"
    # verify_credentials 复用 cookie_session.verify_cookie_session(已在探针里回写轮换 cookie),
    # session_keeper 不必再额外开一轮浏览器刷新，避免双倍浏览器启动拖慢体检/超时。
    verify_refreshes_cookies = True
    supported_formats = ["md", "html", "image"]
    requires_credentials = ["P_INFO", "S_INFO", "NTES_SESS"]

    home_url = "https://mp.163.com"
    create_url = "https://mp.163.com/editor/article.html"
    title_selector = "input.article-title"
    editor_selector = '.article-editor [contenteditable="true"], [contenteditable="true"]'
    tag_selector = 'input[placeholder*="标签"]'
    publish_selector = 'button:has-text("发布")'
    category_selector = "select.category"
    success_selector = (
        ".el-message--success, .toast-success, .success-tip, "
        ".ant-message-success, .msg-success"
    )
    cookie_specs = [
        CookieSpec("P_INFO", ".163.com", http_only=True),
        CookieSpec("S_INFO", ".163.com"),
        CookieSpec("NTES_SESS", ".163.com", http_only=True),
    ]
    primary_cookie = "P_INFO"
    verify_logout_required = True
    max_title_len = 80
    max_tags = 5
    simulate_read_min = 15.0
    simulate_read_max = 45.0
    success_url_include = ""
    success_url_exclude = ("/editor/article", "login")

    def _cookies(self, credentials: dict[str, Any]) -> list[Any]:  # type: ignore[override]
        # 2026-12-24:扫码登录落库的是完整扁平 cookie(含 NTES_YD_SESS 等),
        # 只注旧三件套 NTES_SESS 会假过期;统一交给 cookie_session 单源补域。
        from ..cookie_session import build_cookie_list

        built = build_cookie_list("netease", credentials)
        if built:
            return built
        return super()._cookies(credentials)

    async def verify_credentials(self, credentials: dict[str, Any]) -> tuple[bool, str]:  # type: ignore[override]
        from ..cookie_session import cookie_platform, verify_cookie_session
        from ..web_fallback import _has_cookie_material

        if cookie_platform("netease") and _has_cookie_material("netease", credentials):
            if self.db_account_id is None:
                return False, "cookie 账号缺少 account_id,无法校验网页登录态"
            return await verify_cookie_session(
                account_id=int(self.db_account_id),
                platform="netease",
                credentials=credentials,
            )
        return await super().verify_credentials(credentials)
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
