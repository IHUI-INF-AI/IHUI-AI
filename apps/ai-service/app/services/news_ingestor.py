# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠


"""真实 AI 资讯采集与封面图生成(2026-12-19)。

原刷新链路依赖免费 LLM 凭训练知识"编"今日新闻:模型/代理一挂就没有新文章,
即便成功也是没有真实来源的复述内容,且写库语句根本没有 cover_image 字段,
导致 /news 长期停在历史日期、全站文章没有配图。

本模块把刷新链路改成确定性采集:
1. 从 AIHOT 公开接口拉取最近 24 小时的精选 AI 资讯(国内可直连,不走系统代理);
   精选不足时自动回落到 24 小时全量 / 7 天全量,只取库里没有的新标题。
2. 封面图优先抓原文 og:image / twitter:image 并转存为站内 /uploads/news-covers/*.jpg;
   抓不到或来源站点(如 X)拦截时,用 Pillow 生成带分类/标题/来源的品牌封面,
   保证每一篇入库文章都有可用配图。
3. 直接写 news_articles(先草稿,再由调用方发布);每篇内容带原文来源与链接。
4. 提供存量无封面文章兜底补图,避免列表里再出现"没配图"。
"""
from __future__ import annotations

import asyncio
import hashlib
import html
import ipaddress
import logging
import os
import re
from datetime import datetime
from pathlib import Path
from typing import Any
from urllib.parse import urljoin, urlparse

import httpx
from PIL import Image, ImageDraw, ImageFont, ImageOps

from app.core.cn_time import CN_TZ as _CN_TZ
from app.core.db_pool import get_shared_pool

logger = logging.getLogger(__name__)

AIHOT_API_BASE = os.environ.get("AIHOT_API_BASE", "https://aihot.news/api/v1").rstrip("/")
AIHOT_UA = (
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 "
    "(KHTML, like Gecko) Chrome/126.0 Safari/537.36"
)
NEWS_SOURCE_MARKER = '<!-- data-ihui-news-source="aihot" -->'

# 分类白名单与 news_categories 表、前端 TAB_CATEGORY_MAP 同源
ALLOWED_CATEGORIES = {
    "AI 模型发布",
    "AI 学术前沿",
    "AI 产业动态",
    "AI 安全与治理",
    "科技前沿",
    "教育创新",
    "金融科技",
    "医疗健康",
    "机器人产业",
    "AI 艺术",
    "创业投资",
    "政策法规",
}
_DEFAULT_CATEGORY = "AI 产业动态"

_FETCH_FALLBACKS: tuple[tuple[str, str], ...] = (
    ("24h", "selected"),
    ("24h", "all"),
    ("7d", "all"),
)
_OG_IMAGE_KEYS = {
    "og:image",
    "og:image:url",
    "og:image:secure_url",
    "twitter:image",
    "twitter:image:src",
}
_SKIP_OG_HOSTS = {"x.com", "twitter.com", "mobile.twitter.com", "t.co"}
_META_TAG_RE = re.compile(r"<meta\b[^>]*>", re.IGNORECASE)
_META_ATTR_RE = re.compile(
    r"""([a-zA-Z0-9:_-]+)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+))""",
    re.IGNORECASE,
)
_LINK_IMAGE_RE = re.compile(
    r"<link\b[^>]*\brel=[\"']image_src[\"'][^>]*>", re.IGNORECASE
)
_HREF_RE = re.compile(r"""href\s*=\s*(?:"([^"]*)"|'([^']*)')""", re.IGNORECASE)

_COVER_W, _COVER_H = 960, 540
_MAX_HTML_BYTES = 400_000
_MAX_IMAGE_BYTES = 8_000_000
_OG_TIMEOUT_S = 8.0

_CATEGORY_THEMES: dict[str, tuple[tuple[int, int, int], tuple[int, int, int], tuple[int, int, int]]] = {
    "AI 模型发布": ((15, 23, 42), (29, 78, 216), (125, 211, 252)),
    "AI 学术前沿": ((23, 18, 43), (88, 28, 135), (216, 180, 254)),
    "AI 产业动态": ((9, 24, 36), (12, 74, 110), (103, 232, 249)),
    "AI 安全与治理": ((28, 20, 20), (127, 29, 29), (253, 186, 116)),
    "科技前沿": ((8, 25, 24), (6, 95, 70), (110, 231, 183)),
    "教育创新": ((23, 23, 68), (67, 56, 202), (165, 180, 252)),
    "金融科技": ((12, 28, 20), (22, 101, 52), (134, 239, 172)),
    "医疗健康": ((8, 27, 34), (14, 116, 144), (125, 211, 252)),
    "机器人产业": ((28, 23, 16), (120, 53, 15), (253, 224, 71)),
    "AI 艺术": ((33, 16, 32), (131, 24, 67), (249, 168, 212)),
    "创业投资": ((25, 19, 25), (124, 45, 18), (253, 164, 175)),
    "政策法规": ((20, 20, 24), (63, 63, 70), (228, 228, 231)),
}


class NewsIngestError(RuntimeError):
    """资讯采集失败(调用方据此返回 502 或触发调度重试)。"""


# =============================================================================
# HTTP 与文本纯函数
# =============================================================================


def _direct_client(timeout: float = 15.0) -> httpx.AsyncClient:
    """直连客户端:忽略进程级 HTTP(S)_PROXY,避免代理端口挂掉连累新闻采集。"""
    return httpx.AsyncClient(
        timeout=timeout,
        follow_redirects=True,
        trust_env=False,
        headers={
            "User-Agent": AIHOT_UA,
            "Accept": "application/json, text/html;q=0.9, */*;q=0.8",
            "Accept-Encoding": "gzip, deflate",
        },
    )


def normalize_title(title: str) -> str:
    """标题归一化:去空白/标点/符号并转小写,用于跨天去重。"""
    text = html.unescape(title or "").lower()
    return "".join(ch for ch in text if ch.isalnum())


def classify_category(item: dict[str, Any]) -> str:
    """给 AIHOT 条目分配站内 12 分类之一(关键词优先,原始分类兜底)。"""
    title = str(item.get("title") or "")
    summary = str(item.get("summary") or "")
    text = f"{title} {summary}".lower()

    keyword_groups: tuple[tuple[str, tuple[str, ...]], ...] = (
        ("政策法规", ("政策", "法规", "法案", "立法", "政府", "白宫", "国会", "欧盟", "监管")),
        ("AI 安全与治理", ("安全", "治理", "隐私", "漏洞", "入侵", "攻击", "越狱", "版权", "诉讼")),
        ("创业投资", ("融资", "投资", "估值", "收购", "并购", "ipo", "上市", "创业")),
        ("机器人产业", ("机器人", "具身", "人形", "自动驾驶", "智驾")),
        ("医疗健康", ("医疗", "药物", "健康", "生物", "医院", "诊断")),
        ("金融科技", ("金融", "银行", "支付", "证券", "保险", "量化")),
        ("教育创新", ("教育", "学校", "课程", "学生", "教师")),
        ("AI 艺术", ("艺术", "绘画", "音乐", "视频生成", "设计", "图像生成")),
        ("AI 模型发布", ("模型", "发布", "开源", "参数", "推理", "上下文", "权重", "基准", "benchmark")),
        ("AI 学术前沿", ("论文", "研究", "证明", "算法", "理论")),
    )
    for category, keywords in keyword_groups:
        if any(k in text for k in keywords):
            return category

    raw = str(item.get("category") or "").strip().lower()
    raw_map = {
        "ai-models": "AI 模型发布",
        "model": "AI 模型发布",
        "paper": "AI 学术前沿",
        "research": "AI 学术前沿",
        "ai-products": "AI 产业动态",
        "product": "AI 产业动态",
        "industry": "AI 产业动态",
        "tip": "科技前沿",
        "opinion": "AI 产业动态",
    }
    return raw_map.get(raw, _DEFAULT_CATEGORY)


def extract_original_url(item: dict[str, Any]) -> str:
    links = item.get("links") if isinstance(item.get("links"), dict) else {}
    for key in ("original", "aihot", "story"):
        value = str(links.get(key) or "").strip()
        if value.startswith(("http://", "https://")):
            return value
    return ""


def extract_source_name(item: dict[str, Any]) -> str:
    source = item.get("source") if isinstance(item.get("source"), dict) else {}
    name = str(source.get("name") or "").strip()
    return (name or "公开信源")[:60]


def format_source_time(value: Any) -> str:
    text = str(value or "").strip()
    if not text:
        return ""
    try:
        dt = datetime.fromisoformat(text.replace("Z", "+00:00"))
        if dt.tzinfo is None:
            dt = dt.replace(tzinfo=_CN_TZ)
        return dt.astimezone(_CN_TZ).strftime("%Y-%m-%d %H:%M")
    except ValueError:
        return text[:32]


def build_content_html(
    *,
    title: str,
    summary: str,
    source_name: str,
    original_url: str,
    published_at: str,
) -> str:
    """生成详情页正文(纯本地构造 HTML,全部外部字段先转义)。"""
    body = html.escape((summary or title).strip())
    safe_source = html.escape(source_name or "公开信源")
    parts = [NEWS_SOURCE_MARKER, f"<p>{body}</p>", "<h2>资讯来源</h2>", "<ul>"]
    parts.append(f"<li>来源：{safe_source}</li>")
    if published_at:
        parts.append(f"<li>原文发布：{html.escape(published_at)}</li>")
    if original_url:
        safe_url = html.escape(original_url, quote=True)
        parts.append(
            f'<li>原文链接：<a href="{safe_url}" target="_blank" '
            'rel="noopener noreferrer nofollow">查看原文</a></li>'
        )
    parts.append("</ul>")
    return "".join(parts)


def is_fetchable_url(url: str) -> bool:
    try:
        parsed = urlparse(url)
    except ValueError:
        return False
    if parsed.scheme not in ("http", "https") or not parsed.hostname:
        return False
    host = parsed.hostname.lower()
    if host in ("localhost", "127.0.0.1", "::1") or host.endswith(".local"):
        return False
    try:
        ip = ipaddress.ip_address(host)
        if ip.is_private or ip.is_loopback or ip.is_link_local or ip.is_reserved:
            return False
    except ValueError:
        pass
    return True


def extract_og_image_from_html(page_html: str, base_url: str) -> str | None:
    """从 HTML 里提取 og:image / twitter:image / image_src 绝对地址。"""
    for tag in _META_TAG_RE.findall(page_html):
        attrs: dict[str, str] = {}
        for match in _META_ATTR_RE.finditer(tag):
            key = match.group(1).lower()
            value = match.group(2) or match.group(3) or match.group(4) or ""
            attrs[key] = html.unescape(value).strip()
        key = (attrs.get("property") or attrs.get("name") or "").lower()
        if key in _OG_IMAGE_KEYS:
            content = attrs.get("content") or ""
            if content:
                candidate = urljoin(base_url, content)
                if is_fetchable_url(candidate):
                    return candidate
    link_tag = _LINK_IMAGE_RE.search(page_html)
    if link_tag:
        href_match = _HREF_RE.search(link_tag.group(0))
        if href_match:
            href = href_match.group(1) or href_match.group(2) or ""
            candidate = urljoin(base_url, href)
            if is_fetchable_url(candidate):
                return candidate
    return None


# =============================================================================
# 封面图:原文图转存 + 品牌兜底图
# =============================================================================


def covers_dir() -> Path:
    """封面落盘目录(API /uploads 静态白名单的 public 子目录)。"""
    override = os.environ.get("NEWS_COVER_DIR", "").strip()
    if override:
        path = Path(override)
    else:
        # .../apps/ai-service/app/services/news_ingestor.py -> parents[3] = apps
        apps_root = Path(__file__).resolve().parents[3]
        path = apps_root / "api" / "uploads" / "public" / "news-covers"
    path.mkdir(parents=True, exist_ok=True)
    return path


def _cover_filename(key: str) -> str:
    digest = hashlib.sha1((key or "news").encode("utf-8")).hexdigest()[:24]
    return f"{digest}.jpg"


def _load_font(size: int, bold: bool = True) -> ImageFont.FreeTypeFont | ImageFont.ImageFont:
    candidates = (
        [r"C:\Windows\Fonts\msyhbd.ttc", r"C:\Windows\Fonts\msyh.ttc", r"C:\Windows\Fonts\simhei.ttf"]
        if bold
        else [r"C:\Windows\Fonts\msyh.ttc", r"C:\Windows\Fonts\simhei.ttf"]
    )
    candidates += [
        "/usr/share/fonts/opentype/noto/NotoSansCJK-Bold.ttc" if bold else "/usr/share/fonts/opentype/noto/NotoSansCJK-Regular.ttc",
        "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf" if bold else "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf",
    ]
    for path in candidates:
        if os.path.exists(path):
            try:
                return ImageFont.truetype(path, size=size, index=0)
            except OSError:
                continue
    try:
        return ImageFont.load_default(size=size)
    except TypeError:
        return ImageFont.load_default()


_WRAP_TOKEN_RE = re.compile(r"[A-Za-z0-9][A-Za-z0-9.\-_/'+]*|\s+|.", re.S)


def _wrap_text(
    draw: ImageDraw.ImageDraw,
    text: str,
    font: ImageFont.FreeTypeFont | ImageFont.ImageFont,
    max_width: int,
    max_lines: int = 3,
) -> list[str]:
    """按宽度折行:中文逐字可断,英文单词/型号保持整词,避免把 Google 切成 G/ogle。"""
    text = " ".join((text or "").split())
    if not text:
        return [""]

    def _fits(value: str) -> bool:
        return draw.textlength(value, font=font) <= max_width

    tokens = _WRAP_TOKEN_RE.findall(text)
    lines: list[str] = []
    current = ""
    truncated = False
    index = 0
    while index < len(tokens):
        if len(lines) >= max_lines:
            truncated = True
            break
        token = tokens[index]
        index += 1
        if token.isspace():
            if current and _fits(current + " "):
                current += " "
            elif current:
                lines.append(current.rstrip())
                current = ""
            continue
        if _fits(current + token):
            current += token
            continue
        if current.strip():
            lines.append(current.rstrip())
            current = ""
            if len(lines) >= max_lines:
                truncated = True
                break
        if _fits(token):
            current = token
            continue
        # 超长英文串/型号才逐字硬切,保证任何宽度下都能收敛
        for ch in token:
            if _fits(current + ch):
                current += ch
            else:
                if current:
                    lines.append(current)
                    current = ""
                    if len(lines) >= max_lines:
                        truncated = True
                        break
                current = ch
        if truncated:
            break

    if len(lines) < max_lines and current.strip():
        lines.append(current.rstrip())
    elif current.strip():
        truncated = True
    if truncated:
        last = lines[-1] if lines else ""
        while last and not _fits(last + "…"):
            last = last[:-1]
        lines[-1] = (last or "…") + "…"
    return lines or [""]


def _theme_for(category: str, key: str) -> tuple[tuple[int, int, int], tuple[int, int, int], tuple[int, int, int]]:
    base = _CATEGORY_THEMES.get(category, _CATEGORY_THEMES[_DEFAULT_CATEGORY])
    # 同分类下按标题哈希轻微偏移色相,避免每天同分类封面完全一样
    shift = int(hashlib.sha1(key.encode("utf-8")).hexdigest()[:2], 16) % 24 - 12
    c1, c2, accent = base
    return (
        tuple(max(0, min(255, v + shift)) for v in c1),  # type: ignore[return-value]
        tuple(max(0, min(255, v - shift)) for v in c2),  # type: ignore[return-value]
        accent,
    )


def generate_branded_cover(
    *,
    title: str,
    category: str,
    source_name: str,
    filename: str,
) -> str:
    """生成品牌兜底封面(960x540 JPEG),返回站内 URL;同文件已存在直接复用。"""
    target_dir = covers_dir()
    target = target_dir / filename
    url = f"/uploads/news-covers/{filename}"
    if target.exists() and target.stat().st_size > 1000:
        return url

    c1, c2, accent = _theme_for(category, filename + title)
    bg = Image.new("RGB", (2, 2))
    bg.putpixel((0, 0), c1)
    bg.putpixel((1, 0), tuple(int((c1[i] + c2[i]) / 2) for i in range(3)))
    bg.putpixel((0, 1), tuple(int((c1[i] + c2[i]) / 2) for i in range(3)))
    bg.putpixel((1, 1), c2)
    img = bg.resize((_COVER_W, _COVER_H), Image.Resampling.BICUBIC).convert("RGBA")

    overlay = Image.new("RGBA", (_COVER_W, _COVER_H), (0, 0, 0, 0))
    draw = ImageDraw.Draw(overlay)
    seed = int(hashlib.sha1((title + category).encode("utf-8")).hexdigest()[:6], 16)
    cx = _COVER_W - 120 - (seed % 160)
    cy = 80 + (seed % 110)
    for radius, alpha in ((280, 26), (200, 34), (120, 44)):
        draw.ellipse(
            (cx - radius, cy - radius, cx + radius, cy + radius),
            outline=(*accent, alpha),
            width=2,
        )
    for i in range(7):
        y = 70 + i * 64
        draw.line((0, y, _COVER_W, y - 120), fill=(255, 255, 255, 10), width=1)
    watermark_font = _load_font(250, bold=True)
    draw.text((_COVER_W - 330, _COVER_H - 300), "AI", font=watermark_font, fill=(255, 255, 255, 18))

    # 底部渐变压暗,保证标题与来源可读
    shade = Image.new("RGBA", (_COVER_W, _COVER_H), (0, 0, 0, 0))
    shade_draw = ImageDraw.Draw(shade)
    for y in range(_COVER_H):
        alpha = int(120 * max(0.0, (y - 180) / (_COVER_H - 180)) ** 1.4)
        shade_draw.line((0, y, _COVER_W, y), fill=(0, 0, 0, alpha))
    img = Image.alpha_composite(Image.alpha_composite(img, overlay), shade)
    # 半透明元素先画到透明前景层再整体合成;直接画在 RGBA 图上会把 alpha 丢掉变实色
    fg = Image.new("RGBA", (_COVER_W, _COVER_H), (0, 0, 0, 0))
    draw = ImageDraw.Draw(fg)

    category_font = _load_font(24, bold=True)
    pill_text = category or _DEFAULT_CATEGORY
    pill_w = int(draw.textlength(pill_text, font=category_font)) + 40
    draw.rounded_rectangle((54, 48, 54 + pill_w, 96), radius=24, fill=(255, 255, 255, 42))
    draw.rounded_rectangle((54, 48, 62, 96), radius=4, fill=(*accent, 255))
    draw.text((78, 57), pill_text, font=category_font, fill=(255, 255, 255, 255))

    brand_font = _load_font(22, bold=False)
    brand_text = "IHUI AI · 每日 AI 资讯"
    brand_w = draw.textlength(brand_text, font=brand_font)
    draw.text((_COVER_W - 54 - brand_w, 60), brand_text, font=brand_font, fill=(255, 255, 255, 205))

    title_font = _load_font(52, bold=True)
    lines = _wrap_text(draw, title or "AI 资讯", title_font, max_width=820, max_lines=3)
    y = 176 if len(lines) >= 2 else 224
    for line in lines:
        draw.text((56, y + 3), line, font=title_font, fill=(0, 0, 0, 120))
        draw.text((54, y), line, font=title_font, fill=(255, 255, 255, 255))
        y += 72

    source_font = _load_font(24, bold=False)
    source_text = _wrap_text(draw, source_name or "IHUI AI 资讯", source_font, max_width=600, max_lines=1)[0]
    draw.text((56, _COVER_H - 76), f"来源：{source_text}", font=source_font, fill=(255, 255, 255, 220))
    draw.text((_COVER_W - 250, _COVER_H - 72), "AI NEWS", font=_load_font(20, bold=True), fill=(*accent, 230))

    img = Image.alpha_composite(img, fg)
    tmp = target.with_suffix(".tmp")
    img.convert("RGB").save(tmp, format="JPEG", quality=86, optimize=True)
    os.replace(tmp, target)
    return url


async def _download_binary(client: httpx.AsyncClient, url: str, max_bytes: int, *, referer: str | None = None) -> bytes | None:
    headers = {}
    if referer:
        headers["Referer"] = referer
    try:
        async with client.stream("GET", url, headers=headers, timeout=_OG_TIMEOUT_S) as res:
            if res.status_code >= 400:
                return None
            ctype = (res.headers.get("content-type") or "").lower()
            length = res.headers.get("content-length")
            if length and length.isdigit() and int(length) > max_bytes:
                return None
            chunks: list[bytes] = []
            total = 0
            async for chunk in res.aiter_bytes():
                total += len(chunk)
                if total > max_bytes:
                    return None
                chunks.append(chunk)
            data = b"".join(chunks)
            return data if data else None
    except Exception:
        return None


async def fetch_og_cover_bytes(client: httpx.AsyncClient, page_url: str) -> bytes | None:
    """抓原文页面的 og:image 并下载图片字节;失败一律返回 None 走品牌兜底。"""
    host = (urlparse(page_url).hostname or "").lower()
    if host in _SKIP_OG_HOSTS or not is_fetchable_url(page_url):
        return None
    try:
        res = await client.get(page_url, timeout=_OG_TIMEOUT_S, headers={"Accept": "text/html,application/xhtml+xml"})
        if res.status_code >= 400:
            return None
        ctype = (res.headers.get("content-type") or "").lower()
        if ctype and "html" not in ctype:
            return None
        page_html = res.text[:_MAX_HTML_BYTES]
    except Exception:
        return None
    og_url = extract_og_image_from_html(page_html, str(res.url))
    if not og_url:
        return None
    return await _download_binary(client, og_url, _MAX_IMAGE_BYTES, referer=page_url)


def save_processed_cover(image_bytes: bytes, filename: str) -> str | None:
    """校验并裁剪转成 960x540 JPEG 落盘;失败返回 None。"""
    try:
        with Image.open(__import__("io").BytesIO(image_bytes)) as raw:
            raw = ImageOps.exif_transpose(raw)
            if getattr(raw, "is_animated", False):
                raw.seek(0)
            img = raw.convert("RGB")
            if img.width < 200 or img.height < 120:
                return None
            fitted = ImageOps.fit(img, (_COVER_W, _COVER_H), method=Image.Resampling.LANCZOS)
        target = covers_dir() / filename
        tmp = target.with_suffix(".tmp")
        fitted.save(tmp, format="JPEG", quality=85, optimize=True)
        os.replace(tmp, target)
        return f"/uploads/news-covers/{filename}"
    except Exception:
        return None


async def resolve_cover_for_item(
    client: httpx.AsyncClient,
    *,
    title: str,
    category: str,
    source_name: str,
    original_url: str,
    filename: str,
) -> str | None:
    """一篇资讯的封面:先复用已有文件 → 试原文 og:image → 品牌兜底。"""
    try:
        target = covers_dir() / filename
        if target.exists() and target.stat().st_size > 1000:
            return f"/uploads/news-covers/{filename}"
        if original_url:
            raw = await fetch_og_cover_bytes(client, original_url)
            if raw:
                saved = await asyncio.to_thread(save_processed_cover, raw, filename)
                if saved:
                    return saved
        return await asyncio.to_thread(
            generate_branded_cover,
            title=title,
            category=category,
            source_name=source_name,
            filename=filename,
        )
    except Exception as exc:
        logger.warning("[news_ingestor] 封面处理失败 title=%r: %s", title[:30], exc)
        try:
            return await asyncio.to_thread(
                generate_branded_cover,
                title=title,
                category=category,
                source_name=source_name,
                filename=filename,
            )
        except Exception as exc2:
            logger.error("[news_ingestor] 品牌封面也失败 title=%r: %s", title[:30], exc2)
            return None


# =============================================================================
# 采集与入库
# =============================================================================


async def fetch_aihot_items(*, limit: int = 50, window: str = "24h", mode: str = "selected") -> list[dict[str, Any]]:
    """从 AIHOT 公开接口取实时资讯(直连,不依赖 LLM)。"""
    params = {
        "mode": mode,
        "window": window,
        "limit": max(1, min(limit, 100)),
        "lang": "zh",
    }
    async with _direct_client(timeout=20.0) as client:
        res = await client.get(f"{AIHOT_API_BASE}/items", params=params)
        res.raise_for_status()
        payload = res.json()
    items = payload.get("items") if isinstance(payload, dict) else None
    if not isinstance(items, list):
        return []
    return [item for item in items if isinstance(item, dict)]


async def _collect_candidates(limit: int, existing_titles: set[str]) -> list[dict[str, Any]]:
    seen = set(existing_titles)
    output: list[dict[str, Any]] = []
    first_error: Exception | None = None
    for window, mode in _FETCH_FALLBACKS:
        try:
            items = await fetch_aihot_items(limit=80, window=window, mode=mode)
        except Exception as exc:
            if first_error is None:
                first_error = exc
            logger.warning("[news_ingestor] AIHOT %s/%s 抓取失败: %s", window, mode, exc)
            continue
        for item in items:
            title = str(item.get("title") or "").strip()
            key = normalize_title(title)
            if not title or not key or key in seen:
                continue
            seen.add(key)
            output.append(item)
            if len(output) >= limit:
                return output
    if not output and first_error is not None:
        raise NewsIngestError(f"AIHOT 抓取失败: {first_error}") from first_error
    return output


async def ingest_real_news(count: int = 6) -> dict[str, Any]:
    """采集真实 AI 资讯写入 news_articles 草稿(status=0),带封面图与来源链接。"""
    count = max(1, min(count, 12))
    pool = await get_shared_pool()
    async with pool.acquire() as conn:
        cat_rows = await conn.fetch("SELECT id, name FROM news_categories WHERE status = 1")
        cat_map = {str(r["name"]): r["id"] for r in cat_rows}
        if not cat_map:
            raise NewsIngestError("news_categories 表为空")
        existing_rows = await conn.fetch(
            """
            SELECT title FROM news_articles
            WHERE created_at > now() - interval '90 days'
            ORDER BY created_at DESC
            LIMIT 5000
            """
        )
        existing_titles = {normalize_title(str(r["title"] or "")) for r in existing_rows if r["title"]}
        today_count = await conn.fetchval(
            """
            SELECT count(*) FROM news_articles
            WHERE content LIKE $1
              AND created_at >= (
                date_trunc('day', now() AT TIME ZONE 'Asia/Shanghai') AT TIME ZONE 'Asia/Shanghai'
              )
            """,
            f'%{NEWS_SOURCE_MARKER}%',
        )

    remaining = count - int(today_count or 0)
    if remaining <= 0:
        return {
            "generated": 0,
            "inserted": 0,
            "skipped": 0,
            "ids": [],
            "source": "aihot",
            "with_covers": 0,
            "dailyQuotaReached": True,
            "executedAt": datetime.now(_CN_TZ).isoformat(),
        }

    candidates = await _collect_candidates(remaining, existing_titles)
    if not candidates:
        raise NewsIngestError("AIHOT 没有返回可用的新资讯")

    prepared: list[dict[str, Any]] = []
    for item in candidates[:remaining]:
        title = " ".join(str(item.get("title") or "").split())[:200]
        if not title:
            continue
        summary = " ".join(str(item.get("summary") or "").split())[:500]
        source_name = extract_source_name(item)
        original_url = extract_original_url(item)
        source_time = format_source_time(item.get("publishedAt"))
        category_name = classify_category(item)
        category_id = cat_map.get(category_name) or cat_map.get(_DEFAULT_CATEGORY) or next(iter(cat_map.values()))
        content = build_content_html(
            title=title,
            summary=summary,
            source_name=source_name,
            original_url=original_url,
            published_at=source_time,
        )
        filename = _cover_filename(original_url or title)
        prepared.append(
            {
                "title": title,
                "summary": summary,
                "source_name": source_name,
                "source_time": source_time,
                "original_url": original_url,
                "category_name": category_name,
                "category_id": category_id,
                "content": content,
                "filename": filename,
            }
        )

    if not prepared:
        raise NewsIngestError("AIHOT 返回的条目缺少标题")

    async with _direct_client(timeout=_OG_TIMEOUT_S + 4) as client:
        covers = await asyncio.gather(
            *[
                resolve_cover_for_item(
                    client,
                    title=p["title"],
                    category=p["category_name"],
                    source_name=p["source_name"],
                    original_url=p["original_url"],
                    filename=p["filename"],
                )
                for p in prepared
            ],
            return_exceptions=True,
        )

    inserted_ids: list[str] = []
    skipped = 0
    with_covers = 0
    now = datetime.now(_CN_TZ)
    async with pool.acquire() as conn:
        for idx, item in enumerate(prepared):
            cover = covers[idx] if idx < len(covers) else None
            if isinstance(cover, Exception):
                logger.warning("[news_ingestor] 封面异常 %r: %s", item["title"][:30], cover)
                cover = None
            if cover:
                with_covers += 1
            row = await conn.fetchrow(
                """
                INSERT INTO news_articles
                  (category_id, title, summary, content, cover_image, author_name,
                   is_published, is_pinned, view_count, sort, status,
                   published_at, created_at, updated_at)
                VALUES
                  ($1, $2, $3, $4, $5, $6,
                   false, false, 0, 100, 0,
                   null, $7, $7)
                RETURNING id
                """,
                item["category_id"],
                item["title"],
                item["summary"],
                item["content"],
                cover,
                item["source_name"],
                now,
            )
            if row:
                inserted_ids.append(str(row["id"]))
            else:
                skipped += 1

    logger.info(
        "[news_ingestor] AIHOT 实时采集完成: candidates=%d inserted=%d skipped=%d with_covers=%d",
        len(candidates),
        len(inserted_ids),
        skipped,
        with_covers,
    )
    return {
        "generated": len(prepared),
        "inserted": len(inserted_ids),
        "skipped": skipped,
        "ids": inserted_ids,
        "source": "aihot",
        "with_covers": with_covers,
        "executedAt": now.isoformat(),
    }


async def backfill_missing_covers(limit: int = 300) -> dict[str, Any]:
    """给存量没有封面的文章补品牌封面(只更新 cover_image,不改发布时间与正文)。"""
    pool = await get_shared_pool()
    async with pool.acquire() as conn:
        rows = await conn.fetch(
            """
            SELECT a.id, a.title, COALESCE(c.name, 'AI 产业动态') AS category_name
            FROM news_articles a
            LEFT JOIN news_categories c ON c.id = a.category_id
            WHERE a.cover_image IS NULL OR btrim(a.cover_image) = ''
            ORDER BY a.created_at DESC
            LIMIT $1
            """,
            max(1, limit),
        )
        updated = 0
        failed = 0
        for row in rows:
            title = str(row["title"] or "AI 资讯")
            category = str(row["category_name"] or _DEFAULT_CATEGORY)
            filename = _cover_filename(f"backfill:{row['id']}")
            try:
                url = await asyncio.to_thread(
                    generate_branded_cover,
                    title=title,
                    category=category,
                    source_name="IHUI AI 资讯",
                    filename=filename,
                )
                await conn.execute(
                    "UPDATE news_articles SET cover_image = $1, updated_at = now() WHERE id = $2",
                    url,
                    row["id"],
                )
                updated += 1
            except Exception as exc:
                failed += 1
                logger.warning("[news_ingestor] 存量补图失败 id=%s: %s", row["id"], exc)
    return {"scanned": len(rows), "backfilled": updated, "failed": failed}
