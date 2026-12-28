# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""小红书 适配器(基于 Playwright 浏览器自动化框架)。

凭证:{ web_session cookie }

实现:
- verify_credentials: 打开 https://creator.xiaohongshu.com 检查登录态
- publish: 打开 https://creator.xiaohongshu.com/publish/publish → 上传图片 → 填内容 → 点发布

反风控:接入 anti_risk 五层防线,所有输入/点击走 human_*。

注意:
- 小红书创作者中心仅支持图片笔记和视频笔记,不支持纯文本
- 笔记图片最多 9 张,正文 ≤1000 字,标题 ≤20 字
"""
from __future__ import annotations

import asyncio
from pathlib import Path
from typing import TYPE_CHECKING, Any, Literal, cast

from app.core.logging import get_logger

from ..anti_risk import (
    create_stealth_browser_context,
    human_click,
    human_pause,
    human_type,
    simulate_reading,
)
from ..anti_risk.browser_factory import close_stealth_context
from ..base_adapter import BasePlatformAdapter, PublishContent, PublishResult

logger = get_logger(__name__)


def _extract_note_id(value: Any) -> str:
    """从小红书 web_api/sns/v2/note 响应中提取 note_id（字段名随版本变化）。"""
    if isinstance(value, dict):
        for key in ("note_id", "noteId", "noteid", "noteID"):
            if value.get(key):
                return str(value[key])
        for item in value.values():
            found = _extract_note_id(item)
            if found:
                return found
    elif isinstance(value, list):
        for item in value:
            found = _extract_note_id(item)
            if found:
                return found
    return ""

def _api_reports_success(payload: dict[str, Any]) -> bool:
    """发布 POST 的响应是否明确表示成功。

    只有 HTTP 200 不够 —— 小红书也会用 200 返回 `{"code":-1,"msg":"..."}`。
    以 body 里的业务码为准;body 取不到时退回 HTTP 状态。
    """
    status = payload.get("status")
    body = payload.get("json")
    if isinstance(body, dict):
        code = body.get("code")
        if isinstance(code, int):
            return code == 0
        if isinstance(body.get("success"), bool):
            return bool(body["success"])
        if body.get("data") and not body.get("msg"):
            return True
    return isinstance(status, int) and 200 <= status < 300 and body is None and bool(payload.get("url"))


async def _has_publish_signal(page: Any) -> bool:
    """页面是否已给出"发布成功"的任一信号(跳转 or toast)。

    两个信号都不出现不代表失败 —— 只是快路径没命中,由 API/后台证据接管判定。
    """
    try:
        await page.wait_for_url("**/publish/success**", timeout=30000)
        return True
    except Exception:
        pass
    try:
        toast = page.locator('.toast:has-text("成功"), .message:has-text("成功")').first
        return int(await toast.count()) > 0
    except Exception:
        return False


try:
    from playwright.async_api import async_playwright
    _HAS_PLAYWRIGHT = True
except ImportError:
    _HAS_PLAYWRIGHT = False

if TYPE_CHECKING:
    from playwright._impl._api_structures import SetCookieParam


class XiaohongshuAdapter(BasePlatformAdapter):
    platform_id = "xiaohongshu"
    platform_name = "小红书"
    supported_formats = ["md", "html", "image", "video"]
    requires_credentials = ["web_session"]
    needs_browser = True

    def _cookies(self, credentials: dict[str, Any]) -> list[SetCookieParam]:
        jar = credentials.get("__cookie_jar__") or []
        extra = {
            k for k, v in credentials.items()
            if k not in ("web_session", "__cookie_jar__")
            and isinstance(v, str) and v.strip()
        }
        if not (isinstance(jar, list) and jar) and extra:
            from ..cookie_session import build_cookie_list

            built = build_cookie_list("xiaohongshu", credentials)
            if built:
                return built  # type: ignore[return-value]
        if isinstance(jar, list) and jar:
            out: list[SetCookieParam] = []
            for c in jar:
                if not isinstance(c, dict) or not c.get("name"):
                    continue
                out.append({
                    "name": str(c.get("name")),
                    "value": str(c.get("value") or ""),
                    "domain": str(c.get("domain") or ".xiaohongshu.com"),
                    "path": str(c.get("path") or "/"),
                    "expires": float(c["expires"]) if c.get("expires") not in (None, "") else -1,
                    "httpOnly": bool(c.get("httpOnly", False)),
                    "secure": bool(c.get("secure", False)),
                    "sameSite": cast(
                        Literal["Lax", "None", "Strict"],
                        str(c.get("sameSite") or "Lax"),
                    ),
                })
            if any(c["name"] == "web_session" for c in out):
                return out
        return [{
            "name": "web_session",
            "value": credentials.get("web_session", ""),
            "domain": ".xiaohongshu.com",
            "path": "/",
            "httpOnly": True,
            "secure": True,
            "sameSite": "Lax",
        }]

    def _account_id(self, credentials: dict[str, Any]) -> str:
        """账号唯一 ID(反风控 profile/指纹的稳定锚点)—— 委托唯一出口,禁止在此另算。"""
        return self.account_identity(credentials)

    async def verify_credentials(self, credentials: dict[str, Any]) -> tuple[bool, str]:
        if not _HAS_PLAYWRIGHT:
            return False, "Playwright not installed. Run: pip install playwright && playwright install chromium"
        web_session = credentials.get("web_session", "").strip()
        if not web_session:
            return False, "missing web_session cookie"

        try:
            async with async_playwright() as p:
                browser, context = await create_stealth_browser_context(
                    account_id=self._account_id(credentials),
                    platform=self.platform_id,
                    playwright_instance=p,
                    headless=True,
                    use_persistent=False,
                )
                try:
                    await context.add_cookies(self._cookies(credentials))
                    page = await context.new_page()
                    await human_pause(1.0, 2.0)
                    await page.goto(
                        "https://creator.xiaohongshu.com/creator/home",
                        wait_until="networkidle",
                        timeout=30000,
                    )
                    url = page.url
                    if "login" in url.lower():
                        return False, "cookie expired (redirected to login)"
                    return True, "connected (web_session valid)"
                finally:
                    await close_stealth_context(browser, context)
        except Exception as e:
            return False, f"verify failed: {type(e).__name__}: {e}"

    async def publish(
        self,
        content: PublishContent,
        credentials: dict[str, Any],
        platform_config: dict[str, Any],
    ) -> PublishResult:
        if not _HAS_PLAYWRIGHT:
            return PublishResult(
                success=False, platform=self.platform_id,
                error_message="Playwright not installed. Run: pip install playwright && playwright install chromium",
            )
        web_session = credentials.get("web_session", "").strip()
        if not web_session:
            return PublishResult(
                success=False, platform=self.platform_id,
                error_message="missing web_session cookie",
            )

        # 小红书需要至少一张图片或一个视频
        images = list(content.images or [])
        video_path = content.file_path if content.format == "video" else None
        if not images and not video_path and not content.cover_path:
            # 没有图片就用 cover_path 作为单图
            if content.cover_path:
                images = [content.cover_path]
            else:
                return PublishResult(
                    success=False, platform=self.platform_id,
                    error_message="xiaohongshu requires at least 1 image or video (cover_path or images)",
                )

        # 标题(≤20 字)
        title = (content.title or "")[:20]
        # 正文(≤1000 字,小红书笔记不需要 HTML)
        text = content.text or ""
        if not text and content.html:
            text = content.html.replace("<p>", "").replace("</p>", "\n").replace("<br>", "\n")
        text = text[:1000]
        # 标签
        tags = platform_config.get("tags", [])

        try:
            async with async_playwright() as p:
                browser, context = await create_stealth_browser_context(
                    account_id=self._account_id(credentials),
                    platform=self.platform_id,
                    playwright_instance=p,
                    headless=True,
                )
                try:
                    await context.add_cookies(self._cookies(credentials))
                    page = await context.new_page()

                    # 打开发布页
                    # 2026-12-04 修:图文笔记直接带 ?target=image 进图文态(实测 1366/1920
                    # 视口都直达「上传图片」,input 为 multiple 图片态);不再依赖点 tab—
                    # 页面里 .creator-tab 有 3 份副本,一份在 (-9726,-9918) 视口外,
                    # 且副本互相遮挡,locator/坐标点击都可能点空而静默停在视频态。
                    await human_pause(1.5, 3.0)
                    publish_entry = (
                        "https://creator.xiaohongshu.com/publish/publish?target=image"
                        if not video_path
                        else "https://creator.xiaohongshu.com/publish/publish"
                    )
                    await page.goto(
                        publish_entry,
                        wait_until="networkidle",
                        timeout=60000,
                    )
                    if "login" in page.url.lower():
                        return PublishResult(
                            success=False, platform=self.platform_id,
                            error_message="cookie expired, please refresh web_session",
                        )

                    await simulate_reading(page, min_s=3.0, max_s=8.0)

                    # 上传图片或视频
                    if video_path:
                        # 视频笔记
                        upload_tab_selector = 'div:has-text("上传视频"), .tab:has-text("视频")'
                        if await page.locator(upload_tab_selector).count() > 0:
                            await human_click(page, upload_tab_selector)
                            await page.wait_for_timeout(500)
                        file_input = page.locator('input[type="file"]').first
                        await file_input.set_input_files(video_path)
                    else:
                        # 图文笔记：默认落在「上传视频」tab，必须先点「上传图文」；
                        # 否则把 jpg 塞进视频 input 会静默失败，页面仍是视频上传态。
                        switched = False
                        # 2026-12-04:若 ?target=image 已生效,页面直接是图文态,跳过点 tab。
                        try:
                            switched = await page.locator(
                                'input[type="file"][accept*="png"], '
                                'input[type="file"][accept*="jpg"]'
                            ).count() > 0
                        except Exception:
                            switched = False
                        # 2026-12-04 修:页面里有多个 .creator-tab 副本,其中一份被移到
                        # (-9726,-9918) 视口外;且副本互相重叠,locator.click() 即使加
                        # force 也可能点到被遮挡的那份而无效(实测点完仍在视频态)。
                        # 改为:取视口内那份的中心坐标,用 page.mouse.click 真实点击,
                        # 点完用「图片 input / 上传图片文案」验证是否真切到图文态。
                        if not switched:
                            tabs = page.locator('div.creator-tab:has-text("上传图文")')
                            viewport_size = page.viewport_size or {"width": 1280, "height": 720}
                            centers = []
                            for i in range(min(await tabs.count(), 6)):
                                try:
                                    box = await tabs.nth(i).bounding_box()
                                except Exception:
                                    continue
                                if not box:
                                    continue
                                x, y = box.get("x", 0), box.get("y", 0)
                                if (
                                    0 <= x < viewport_size["width"]
                                    and 0 <= y < viewport_size["height"]
                                ):
                                    centers.append((x + box["width"] / 2, y + box["height"] / 2))
                            for cx, cy in centers:
                                await page.mouse.click(cx, cy)
                                await page.wait_for_timeout(2000)
                                try:
                                    img_ready = await page.locator(
                                        'input[type="file"][accept*="png"], '
                                        'input[type="file"][accept*="jpg"]'
                                    ).count() > 0
                                except Exception:
                                    img_ready = False
                                if img_ready or "上传图片" in (await page.evaluate("document.body.innerText")):
                                    switched = True
                                    break
                        if not switched:
                            logger.warning("[xiaohongshu] 上传图文 tab 未找到，继续用首个 file input")
                        valid_images = [str(Path(p)) for p in images if p and Path(p).is_file()]
                        if not valid_images:
                            return PublishResult(
                                success=False, platform=self.platform_id,
                                error_message=f"no valid image files: {images}",
                            )
                        # 2026-12-04 修:图片 input 是切 tab 后才异步挂载的,立即查会拿到
                        # 视频 input(accept=.mp4),把 png 塞进去静默失败、页面停在视频态,
                        # 后续标题/正文/发布全落空并超时。必须先等图片 input 出现。
                        # 2026-12-04 修:小红书图片 input 的 accept 是扩展名列表
                        # ".jpg,.jpeg,.png,.webp",不含 "image" 字样;旧选择器
                        # accept*="image" 永远匹配 0,会退回视频 input。改为按扩展名匹配。
                        img_input_sel = (
                            'input[type="file"][accept*="png"], '
                            'input[type="file"][accept*="jpg"], '
                            'input[type="file"][accept*="jpeg"], '
                            'input[type="file"][accept*="webp"]'
                        )
                        try:
                            await page.wait_for_selector(img_input_sel, timeout=8000)
                        except Exception:
                            logger.warning("[xiaohongshu] 等待图片 input 超时,继续按现有 DOM 尝试")
                        # 2026-12-03 修:页面上图片类 input 不止一个(封面/背景图那种是
                        # 单文件 input),直接对第一个传列表会抛
                        # 「Non-multiple file input can only accept single file」,
                        # 整篇图文失败。必须先取 multiple 那个;真拿不到才退回单张。
                        # 2026-12-04 修:匹配改按扩展名(见上),并**禁止**回落到视频 input。
                        multi_input = page.locator(
                            f'{img_input_sel}[multiple]'
                        ).first
                        if await multi_input.count() > 0:
                            await multi_input.set_input_files(valid_images[:9])
                        else:
                            file_input = page.locator(img_input_sel).first
                            if len(valid_images) > 1:
                                logger.warning(
                                    "[xiaohongshu] 图片 input 非 multiple,只传首张(共 %d 张)",
                                    len(valid_images),
                                )
                            await file_input.set_input_files(valid_images[0])

                    # 等待上传完成
                    await page.wait_for_timeout(3000)
                    # 图片上传后会弹「图片可以编辑啦」功能引导，按钮「我知道了」会盖住
                    # 发布区；不关闭时点发布只会保存草稿/无响应（2026-11-26 实测）。
                    guide_btn = page.locator("button.feature-guide__btn, .feature-guide__btn").first
                    if await guide_btn.count() > 0:
                        try:
                            if await guide_btn.is_visible():
                                await guide_btn.click()
                                await page.wait_for_timeout(400)
                        except Exception:
                            pass
                    await human_pause(1.0, 2.0)

                    # 填标题(人类化逐字符)
                    title_selector = 'input[placeholder*="标题"], #title, .title-input input'
                    if await page.locator(title_selector).count() > 0:
                        await human_type(page, title, title_selector)
                        await human_pause(0.5, 1.0)

                    # 填正文 + 话题标签(人类化)
                    editor_selector = 'div[contenteditable="true"], textarea[placeholder*="描述"], #desc'
                    if await page.locator(editor_selector).count() > 0:
                        tag_name = await page.locator(editor_selector).first.evaluate("el => el.tagName")
                        if tag_name == "TEXTAREA":
                            # 标签追加到正文末尾(保留原逻辑)
                            tag_text = " ".join(f"#{t}#" for t in tags[:10]) if tags else ""
                            full_text = (text + " " + tag_text).strip()[:1000] if tag_text else text[:1000]
                            await page.locator(editor_selector).first.click()
                            paragraphs = full_text.split("\n")
                            for i, para in enumerate(paragraphs):
                                if i > 0:
                                    await page.keyboard.press("Enter")
                                    await human_pause(0.3, 0.6)
                                await human_type(page, para, None)
                        else:
                            # contenteditable:仅插入正文(保留原逻辑,不追加标签)
                            await page.locator(editor_selector).first.click()
                            await human_pause(0.3, 0.6)
                            await page.evaluate(
                                """(text) => {
                                    const ed = document.querySelector('div[contenteditable="true"], #desc');
                                    if (ed) { ed.focus(); document.execCommand('insertText', false, text); }
                                }""",
                                text,
                            )

                    # 模拟阅读检查(人类发布前预览)
                    await simulate_reading(page, min_s=2.0, max_s=5.0)
                    await human_pause(1.0, 2.0)

                    # 点发布（人类化）
                    # 新版小红书底部提交按钮不在常规 DOM 文本树里（视觉为红色「发布」，
                    # 但 div.btn-inner/button:text-is("发布") 均匹配 0），实测
                    # elementFromPoint 命中视口底部正中并点击可触发发布。
                    # 同时监听 web_api/sns/v2/note 响应，回填 note_id。
                    publish_response: dict[str, Any] = {}

                    async def _on_publish_response(resp: Any) -> None:
                        if "/web_api/sns/v2/note" not in resp.url or resp.request.method != "POST":
                            return
                        publish_response["status"] = resp.status
                        publish_response["url"] = resp.url
                        try:
                            publish_response["json"] = await resp.json()
                        except Exception:
                            try:
                                publish_response["text"] = (await resp.text())[:4000]
                            except Exception:
                                pass

                    page.on("response", _on_publish_response)

                    publish_selector = (
                        'div.btn-inner:text-is("发布"), '
                        'div.btn-wrapper:text-is("发布"), '
                        'button:text-is("发布")'
                    )
                    if await page.locator(publish_selector).count() > 0:
                        await human_click(page, publish_selector)
                    else:
                        viewport = page.viewport_size or {"width": 1536, "height": 864}
                        await page.mouse.click(viewport["width"] / 2, viewport["height"] * 0.944)

                    # 等待跳转或成功提示 —— 30 秒只是快路径,**不是判定终点**。
                    # 2026-12-03 修复:旧实现在这里"等不到跳转且没有成功 toast"就直接
                    # return 失败,把后面"从 POST /web_api/sns/v2/note 响应回填 note_id"
                    # 的整段证据逻辑跳过了。库里 5 条小红书失败全是 74–97 秒
                    # `publish timeout (no success indication)`,而发布 POST 往往已 200 —
                    # 判的是页面跳转,不是发布本身。现在改为:跳转/toast 任意一个出现即为
                    # 快信号;都没有就继续走 API 证据 + 创作者后台按标题反查,两条都拿不到
                    # 才判失败(交给 scheduler 归为 verify_timeout,进入可复核队列)。
                    if not await _has_publish_signal(page):
                        logger.info(
                            "[xiaohongshu] 无跳转/无 toast,转 API 证据判定(api_status=%s)",
                            publish_response.get("status"),
                        )

                    # 小红书发布成功页不回传 note_id，从 web_api/sns/v2/note 响应回填；
                    # 响应字段随版本变化，递归找 note_id/noteId。
                    await asyncio.sleep(1.5)
                    note_id = (
                        _extract_note_id(publish_response.get("json") or {})
                        or _extract_note_id(publish_response.get("text") or "")
                    )
                    xsec_token = ""
                    if not note_id:
                        # 发布响应不一定回传 note_id；直接 fetch 创作者接口缺签名头会返回
                        # {"code":-1}。改为让创作者后台自己发请求，再用 response 监听
                        # 捕获 latest_note_data / posted 列表，按标题匹配。
                        home_payload: dict[str, Any] = {}
                        posted_payload: dict[str, Any] = {}

                        async def _on_creator_response(resp: Any) -> None:
                            if "latest_note_data" in resp.url:
                                try:
                                    home_payload["json"] = await resp.json()
                                except Exception:
                                    pass
                            elif "creator/note/user/posted" in resp.url:
                                try:
                                    posted_payload["json"] = await resp.json()
                                except Exception:
                                    pass

                        page.on("response", _on_creator_response)
                        try:
                            await page.goto(
                                "https://creator.xiaohongshu.com/new/home",
                                wait_until="networkidle",
                                timeout=45000,
                            )
                            await asyncio.sleep(2.0)
                            note_info = (
                                ((home_payload.get("json") or {}).get("data") or {}).get("noteInfo")
                                or {}
                            )
                            if str(note_info.get("title") or "").strip() == title.strip() and note_info.get("id"):
                                note_id = str(note_info["id"])
                                xsec_token = str(note_info.get("xsec_token") or "")
                            if not note_id:
                                await page.goto(
                                    "https://creator.xiaohongshu.com/new/note-manager",
                                    wait_until="networkidle",
                                    timeout=45000,
                                )
                                await asyncio.sleep(2.0)
                                notes = (
                                    ((posted_payload.get("json") or {}).get("data") or {}).get("notes")
                                    or []
                                )
                                for note in notes:
                                    if str(note.get("display_title") or "").strip() == title.strip():
                                        note_id = str(note.get("id") or "")
                                        xsec_token = str(note.get("xsec_token") or "")
                                        break
                        except Exception as exc:
                            logger.warning("[xiaohongshu] note_id fallback failed: %s", exc)
                    published_url = ""
                    if note_id:
                        published_url = f"https://www.xiaohongshu.com/explore/{note_id}"
                        if xsec_token:
                            published_url += f"?xsec_token={xsec_token}&xsec_source=pc_creatormng"
                    api_ok = _api_reports_success(publish_response)
                    # 判定顺序:有 note_id = 最强证据;没 note_id 但发布 API 明确成功 = 次强;
                    # 两者都没有 = 真拿不到成功证据,记 verify_timeout 进复核队列,而不是
                    # 让一条可能已经发出去的笔记凭空消失。
                    if not note_id and not api_ok:
                        return PublishResult(
                            success=False, platform=self.platform_id,
                            error_message=(
                                "publish timeout (no success indication): "
                                f"api_status={publish_response.get('status')}, "
                                f"api_url={publish_response.get('url') or ''}"
                            ),
                            payload={
                                "title": title,
                                "images_count": len(images),
                                "is_video": bool(video_path),
                                "publish_api": {
                                    "status": publish_response.get("status"),
                                    "url": publish_response.get("url"),
                                    "json": publish_response.get("json"),
                                },
                                "evidence": "no_note_id_and_no_api_success",
                            },
                        )
                    return PublishResult(
                        success=True, platform=self.platform_id,
                        published_url=published_url,
                        platform_content_id=note_id,
                        payload={
                            "title": title,
                            "tags": tags,
                            "images_count": len(images),
                            "is_video": bool(video_path),
                            "note": "笔记已发布,审核通过后可在小红书 App 查看",
                            "publish_api": {
                                "status": publish_response.get("status"),
                                "url": publish_response.get("url"),
                            },
                            # note_id 缺失但 API 报成功时,给创作者后台兜底链接,
                            # 避免"成功却没有可点地址"。
                            "evidence": "note_id" if note_id else "publish_api_success",
                            "fallback_url": ""
                            if note_id
                            else "https://creator.xiaohongshu.com/new/note-manager",
                        },
                    )
                finally:
                    await close_stealth_context(browser, context)
        except Exception as e:
            return PublishResult(
                success=False, platform=self.platform_id,
                error_message=f"publish failed: {type(e).__name__}: {e}",
            )
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
