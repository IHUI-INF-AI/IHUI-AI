# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""B站 适配器(基于 Cookie + Web API,完整代码)。

凭证:{ sessdata, bili_jct, dedeuserid }

实现:
- verify_credentials: GET /x/web-interface/nav 检查登录状态
- publish: 视频上传 → 三步流程:
  1. POST /preupload 获取上传凭证(upload token, endpoint, biz_id)
  2. PUT/POST 上传视频文件分片到 B站 OSS(此处简化:直接 PUT 完整文件)
  3. POST /x/web-interface/v1/draft/add 提交元数据(title/desc/tid/cover/tag)

注意:
- B站 Web API 非官方公开接口,可能随平台变更失效
- 视频审核通常需要 1-2 小时
- tid(分区 ID)需根据视频类型选择,默认 122(野生技术协会)
"""
from __future__ import annotations

import asyncio
from pathlib import Path
from typing import Any

import httpx

from app.core.logging import get_logger

from ..base_adapter import BasePlatformAdapter, PublishContent, PublishResult

logger = get_logger(__name__)

_API_BASE = "https://api.bilibili.com"


def _read_chunk_sync(path: Path, offset: int, size: int) -> bytes:
    """单个工作线程内完成 open+seek+read+close,避免 fd 跨线程存活。"""
    with open(path, "rb") as f:
        f.seek(offset)
        return f.read(size)


class BilibiliAdapter(BasePlatformAdapter):
    platform_id = "bilibili"
    platform_name = "B站"
    # 2026-12-04:新增专栏(md/html)能力。此前只支持视频,图文内容无法分发到 B站;
    # 实测专栏编辑器可走 Playwright DOM 全自动发布(见 _publish_article)。
    supported_formats = ["video", "md", "html"]
    requires_credentials = ["sessdata", "bili_jct", "dedeuserid"]

    @staticmethod
    def _cred(credentials: dict[str, Any], *names: str) -> str:
        """按大小写不敏感读取 cookie:扫码落库是 SESSDATA/DedeUserID,旧手工凭证是小写。"""
        for name in names:
            value = credentials.get(name)
            if isinstance(value, str) and value.strip():
                return value.strip()
        return ""

    def _cookies(self, credentials: dict[str, Any]) -> dict[str, str]:
        return {
            "SESSDATA": self._cred(credentials, "sessdata", "SESSDATA"),
            "bili_jct": self._cred(credentials, "bili_jct"),
            "DedeUserID": self._cred(credentials, "dedeuserid", "DedeUserID"),
        }

    def _headers(self, credentials: dict[str, Any]) -> dict[str, str]:
        return {
            "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 "
                          "(KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
            "Referer": "https://member.bilibili.com",
            "Origin": "https://member.bilibili.com",
        }

    async def verify_credentials(self, credentials: dict[str, Any]) -> tuple[bool, str]:
        sessdata = self._cred(credentials, "sessdata", "SESSDATA")
        if not sessdata:
            return False, "missing sessdata cookie"

        try:
            async with httpx.AsyncClient(timeout=20.0) as client:
                resp = await client.get(
                    f"{_API_BASE}/x/web-interface/nav",
                    cookies=self._cookies(credentials),
                    headers=self._headers(credentials),
                )
        except httpx.HTTPError as e:
            return False, f"http error: {type(e).__name__}: {e}"

        if resp.status_code != 200:
            return False, f"API {resp.status_code}: {resp.text[:200]}"

        try:
            data = resp.json()
        except Exception as e:
            logger.warning("bilibili.verify_credentials JSON parse 失败: %s", e, exc_info=True)
            return False, f"invalid json response: {resp.text[:200]}"

        if data.get("code") != 0:
            return False, f"not logged in: code={data.get('code')} msg={data.get('message')}"

        uinfo = data.get("data") or {}
        uname = uinfo.get("uname") or "?"
        uid = uinfo.get("mid") or "?"
        vip = uinfo.get("vipStatus", 0)
        return True, f"connected as {uname} (uid={uid}, vip={vip})"

    async def _find_article_id(self, credentials: dict[str, Any], title: str) -> str:
        """从创作者专栏列表按标题反查 cv id。"""
        try:
            async with httpx.AsyncClient(timeout=20.0) as client:
                resp = await client.get(
                    f"{_API_BASE}/x/article/creative/article/list",
                    params={"pn": 1, "ps": 10},
                    cookies=self._cookies(credentials),
                    headers=self._headers(credentials),
                )
            data = resp.json()
            articles = ((data.get("artlist") or {}).get("articles") or [])
            for a in articles:
                if str(a.get("title") or "").strip() == title.strip():
                    return str(a.get("id") or "")
        except Exception as e:
            logger.warning("bilibili._find_article_id 失败: %s", e, exc_info=True)
        return ""

    async def _publish_article(
        self,
        content: PublishContent,
        credentials: dict[str, Any],
        platform_config: dict[str, Any],
    ) -> PublishResult:
        """B站专栏:Playwright 操作 read-editor iframe 发布图文长文。

        2026-12-04 实测流程:new-edit 页面 -> iframe(read-editor) ->
        textarea.title-input__inner 填标题 -> div.tiptap.ProseMirror 填正文 ->
        button.vui_button--blue "发布" -> 出现「你的专栏已提交成功」;
        再调 /x/article/creative/article/list 按标题反查 cv id 作为落地证据。
        """
        title = (content.title or "").strip()
        if not title:
            return PublishResult(
                success=False, platform=self.platform_id,
                error_message="article title required",
            )
        text = (content.text or "").strip()
        if not text and content.html:
            import re as _re
            text = _re.sub(r"<br\s*/?>|</p>", "\n", content.html)
            text = _re.sub(r"<[^>]+>", "", text)
        text = text.replace("**", "")
        lines = text.split("\n")
        if lines and lines[0].lstrip().startswith("#"):
            lines = lines[1:]
        text = "\n".join(lines).strip()
        if len(text) < 50:
            return PublishResult(
                success=False, platform=self.platform_id,
                error_message=f"article body too short ({len(text)} chars)",
            )

        jar = credentials.get("__cookie_jar__")
        if jar:
            jar = [
                {k: v for k, v in c.items() if k in ("name", "value", "domain", "path")}
                for c in jar if isinstance(c, dict)
            ]
        else:
            jar = [
                {"name": "SESSDATA", "value": credentials.get("sessdata", ""),
                 "domain": ".bilibili.com", "path": "/"},
                {"name": "bili_jct", "value": credentials.get("bili_jct", ""),
                 "domain": ".bilibili.com", "path": "/"},
                {"name": "DedeUserID", "value": credentials.get("dedeuserid", ""),
                 "domain": ".bilibili.com", "path": "/"},
            ]

        try:
            from playwright.async_api import async_playwright
        except ImportError:
            return PublishResult(
                success=False, platform=self.platform_id,
                error_message="Playwright not installed",
            )
        from ..anti_risk.browser_factory import (
            close_stealth_context,
            create_stealth_browser_context,
        )

        try:
            async with async_playwright() as p:
                browser, context = await create_stealth_browser_context(
                    account_id=f"bilibili_article_{credentials.get('dedeuserid', 'x')}",
                    platform=self.platform_id,
                    playwright_instance=p,
                    headless=True,
                )
                try:
                    await context.add_cookies(jar)
                    page = await context.new_page()
                    await page.goto(
                        "https://member.bilibili.com/platform/upload/text/new-edit",
                        wait_until="networkidle",
                        timeout=60000,
                    )
                    if "login" in page.url.lower():
                        return PublishResult(
                            success=False, platform=self.platform_id,
                            error_message="cookie expired, please refresh bilibili cookies",
                        )
                    await page.wait_for_timeout(5000)
                    frame = next(
                        (f for f in page.frames if "read-editor" in f.url), None
                    )
                    if not frame:
                        return PublishResult(
                            success=False, platform=self.platform_id,
                            error_message="read-editor iframe not found",
                        )
                    await frame.locator("textarea.title-input__inner").click()
                    await page.wait_for_timeout(300)
                    await page.keyboard.type(title, delay=15)
                    await page.wait_for_timeout(600)
                    await frame.locator(
                        'div.tiptap.ProseMirror[contenteditable="true"]'
                    ).first.click()
                    await page.wait_for_timeout(300)
                    for i, para in enumerate(text.split("\n")):
                        if i > 0:
                            await page.keyboard.press("Enter")
                            await page.wait_for_timeout(80)
                        if para.strip():
                            await page.keyboard.type(para.strip(), delay=2)
                    await page.wait_for_timeout(1200)
                    chars = await frame.evaluate(
                        "document.querySelector('.ProseMirror').innerText.length"
                    )
                    await frame.locator(
                        'button.vui_button--blue:has-text("发布")'
                    ).first.click()
                    await page.wait_for_timeout(5000)
                    body_txt = await frame.evaluate("document.body.innerText")
                    submitted = "提交成功" in body_txt
                    article_id = await self._find_article_id(credentials, title)
                    if not submitted and not article_id:
                        return PublishResult(
                            success=False, platform=self.platform_id,
                            error_message=(
                                "publish not confirmed: no success dialog and no "
                                f"article found by title (body_chars={chars})"
                            ),
                            payload={"body_chars": chars},
                        )
                    published_url = (
                        f"https://www.bilibili.com/read/cv{article_id}"
                        if article_id else ""
                    )
                    return PublishResult(
                        success=True,
                        platform=self.platform_id,
                        published_url=published_url,
                        platform_content_id=article_id or None,
                        payload={
                            "flow": "dom-article",
                            "title": title,
                            "body_chars": chars,
                            "submitted_dialog": submitted,
                            "note": "专栏提交后进入审核,审核通过后公开可见",
                        },
                    )
                finally:
                    await close_stealth_context(browser, context)
        except Exception as e:
            return PublishResult(
                success=False, platform=self.platform_id,
                error_message=f"article publish failed: {type(e).__name__}: {e}",
            )

    async def publish(
        self,
        content: PublishContent,
        credentials: dict[str, Any],
        platform_config: dict[str, Any],
    ) -> PublishResult:
        # 2026-12-04:md/html 走专栏;video 走原视频上传流程
        if content.format in ("md", "html"):
            return await self._publish_article(content, credentials, platform_config)
        if content.format != "video":
            return PublishResult(
                success=False, platform=self.platform_id,
                error_message=f"B站 supports video/md/html, got {content.format}",
            )
        if not content.file_path:
            return PublishResult(
                success=False, platform=self.platform_id,
                error_message="missing file_path (video file required)",
            )

        video_path = Path(content.file_path)
        if not video_path.is_file():
            return PublishResult(
                success=False, platform=self.platform_id,
                error_message=f"video file not found: {content.file_path}",
            )
        file_size = video_path.stat().st_size
        if file_size == 0:
            return PublishResult(
                success=False, platform=self.platform_id,
                error_message="video file is empty",
            )

        # Step 1: /preupload 获取上传凭证
        try:
            async with httpx.AsyncClient(timeout=30.0) as client:
                resp = await client.post(
                    f"{_API_BASE}/preupload",
                    data={
                        "name": video_path.name,
                        "size": file_size,
                        "r": "upos",
                        "profile": "ugcfx/bup",
                        "ssl": 0,
                        "version": "2.14.0",
                        "build": 2140000,
                        "upcdn": "bda2",
                        "probe_version": 20221109,
                    },
                    cookies=self._cookies(credentials),
                    headers=self._headers(credentials),
                )
        except httpx.HTTPError as e:
            return PublishResult(
                success=False, platform=self.platform_id,
                error_message=f"preupload failed: {type(e).__name__}: {e}",
            )

        if resp.status_code != 200:
            return PublishResult(
                success=False, platform=self.platform_id,
                error_message=f"preupload {resp.status_code}: {resp.text[:300]}",
            )

        try:
            pre_data = resp.json()
        except Exception as e:
            logger.warning("bilibili.publish preupload JSON parse 失败: %s", e, exc_info=True)
            return PublishResult(
                success=False, platform=self.platform_id,
                error_message=f"preupload invalid json: {resp.text[:300]}",
            )

        upos_uri = pre_data.get("upos_uri", "")
        biz_id = pre_data.get("biz_id", "")
        auth = pre_data.get("auth", "")
        endpoint = pre_data.get("endpoint", "https://upos-sz-upcdnbda2.bilivideo.com")
        chunk_size = pre_data.get("chunk_size", 4 * 1024 * 1024)

        if not upos_uri:
            return PublishResult(
                success=False, platform=self.platform_id,
                error_message=f"preupload missing upos_uri: {pre_data}",
            )

        # Step 2: 初始化分片上传
        upos_path = upos_uri.replace("upos://", "")
        upload_url = f"{endpoint}/{upos_path}"
        n_chunks = (file_size + chunk_size - 1) // chunk_size

        try:
            async with httpx.AsyncClient(timeout=60.0) as client:
                init_resp = await client.post(
                    f"{upload_url}?uploads&output=json",
                    headers={
                        "X-Upos-Auth": auth,
                        "Content-Type": "application/octet-stream",
                    },
                    content=b"",
                )
        except httpx.HTTPError as e:
            return PublishResult(
                success=False, platform=self.platform_id,
                error_message=f"init upload failed: {type(e).__name__}: {e}",
            )

        if init_resp.status_code != 200:
            return PublishResult(
                success=False, platform=self.platform_id,
                error_message=f"init upload {init_resp.status_code}: {init_resp.text[:300]}",
            )

        # Step 3: 分片上传(简化:每个分片顺序 PUT)
        upload_id = ""
        try:
            upload_id = init_resp.json().get("upload_id", "")
        except Exception as e:
            logger.warning("bilibili.publish upload_id parse 失败: %s", e, exc_info=True)

        try:
            for i in range(n_chunks):
                # 2026-11-05:每个分片在**同一个工作线程**内 open+seek+read+close,
                # fd 不再跨线程存活(旧实现 open 在 A 线程、read 在 B 线程、
                # 取消时 close 在事件循环线程,存在 close 与在飞 read 竞争)。
                chunk = await asyncio.to_thread(
                    _read_chunk_sync, video_path, i * chunk_size, chunk_size
                )
                async with httpx.AsyncClient(timeout=300.0) as client:
                    part_resp = await client.put(
                        f"{upload_url}",
                        params={
                            "partNumber": i + 1,
                            "uploadId": upload_id,
                            "chunk": i,
                            "chunks": n_chunks,
                            "size": len(chunk),
                            "start": i * chunk_size,
                            "end": i * chunk_size + len(chunk),
                            "total": file_size,
                        },
                        headers={
                            "X-Upos-Auth": auth,
                            "Content-Type": "application/octet-stream",
                        },
                        content=chunk,
                    )
                if part_resp.status_code != 200:
                    return PublishResult(
                        success=False, platform=self.platform_id,
                        error_message=f"chunk {i+1}/{n_chunks} upload failed: "
                                      f"{part_resp.status_code} {part_resp.text[:200]}",
                    )
        except Exception as e:
            return PublishResult(
                success=False, platform=self.platform_id,
                error_message=f"upload chunks failed: {type(e).__name__}: {e}",
            )

        # Step 4: 合并分片 + 提交草稿
        title = (content.title or "Untitled")[:80]
        desc = (platform_config.get("desc", "") or content.text or "")[:2000]
        tid = int(platform_config.get("tid", 122))  # 默认野生技术协会
        tag = platform_config.get("tag", "")
        cover = content.cover_path or ""

        # 视频文件名(用于最终元数据)
        filename = f"{upos_path.split('/')[-1]}.{video_path.suffix.lstrip('.')}"

        submit_data = {
            "copyright": platform_config.get("copyright", 1),  # 1=自制 2=转载
            "videos": [{
                "filename": filename,
                "title": title,
                "desc": desc,
                "cid": biz_id,
                "page": 1,
            }],
            "source": platform_config.get("source", ""),
            "tid": tid,
            "cover": cover,
            "title": title,
            "tag": tag,
            "desc_format_id": 0,
            "desc": desc,
            "dynamic": platform_config.get("dynamic", ""),
            "subtitle": {"open": 0, "lan": ""},
            "csrf": credentials.get("bili_jct", ""),
        }

        try:
            async with httpx.AsyncClient(timeout=30.0) as client:
                submit_resp = await client.post(
                    f"{_API_BASE}/x/web-interface/v1/draft/add",
                    data=submit_data,
                    cookies=self._cookies(credentials),
                    headers=self._headers(credentials),
                )
        except httpx.HTTPError as e:
            return PublishResult(
                success=False, platform=self.platform_id,
                error_message=f"submit draft failed: {type(e).__name__}: {e}",
            )

        if submit_resp.status_code != 200:
            return PublishResult(
                success=False, platform=self.platform_id,
                error_message=f"submit {submit_resp.status_code}: {submit_resp.text[:300]}",
            )

        try:
            sdata = submit_resp.json()
        except Exception as e:
            logger.warning("bilibili.publish submit JSON parse 失败: %s", e, exc_info=True)
            sdata = {}

        if sdata.get("code") != 0:
            return PublishResult(
                success=False, platform=self.platform_id,
                error_message=f"submit failed: code={sdata.get('code')} msg={sdata.get('message')}",
            )

        avid = (sdata.get("data") or {}).get("aid") or ""
        bvid = (sdata.get("data") or {}).get("bvid") or ""
        published_url = f"https://www.bilibili.com/video/{bvid}" if bvid else ""

        return PublishResult(
            success=True, platform=self.platform_id,
            published_url=published_url, platform_content_id=str(avid),
            payload={
                "aid": avid,
                "bvid": bvid,
                "biz_id": biz_id,
                "file_size": file_size,
                "is_draft": True,
                "note": "B站 视频提交后进入审核,1-2 小时后可见",
            },
        )
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
