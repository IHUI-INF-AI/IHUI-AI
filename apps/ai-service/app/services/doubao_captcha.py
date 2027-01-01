# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""豆包/字节风控滑块验证码自动处理(2026-12-29 立)。

立因:豆包账号池单号在服务器直连使用一段时间后会触发 710022004 / `bdturing-verify`
人机验证,不处理会持续累积风控直至封号。豆包网页的验证码是字节验证中心 iframe
(样式 b2),核心形态是「拖动滑块完成拼图」(新版:随机形状 + 干扰缺口)。

本模块只做两件事,且都走项目自有浏览器(own_browser,禁起外部 Chromium):
1. 自动识别滑块缺口:用页面内真实背景图 + 滑块透明 PNG,把滑块 alpha 形状当模板,
   在背景「暗度图」上做归一化模板匹配(对应字节二验 2024 改版后的阴影缺口;
   解密:缺口是半透明黑影,形状与滑块完全一致,干扰缺口大小/旋转不同)。
2. 自动拖动:按缓动轨迹把滑块按钮从起点拖到目标像素并等待验证成功回调。

浏览器交互只通过公开的字节验证中心 SDK 自动渲染 (`window.verifySDK.autoRender`
或 `renderCaptcha`),不破解加密、不接任何付费打码服务。
"""
from __future__ import annotations

import asyncio
import base64
import json
import logging
import math
import random
import time
import urllib.parse
from typing import Any

import cv2
import numpy as np
from PIL import Image

logger = logging.getLogger(__name__)

CAPTCHA_BOX_SELECTOR = "#vc_captcha_box"
BG_IMAGE_SELECTOR = "#captcha_verify_image"
PIECE_IMAGE_SELECTOR = "#captcha-verify_img_slide"
SLIDER_BTN_SELECTOR = ".captcha-slider-btn"
# 只认「真正可见」的验证码元素:页面常预埋隐藏的 #vc_captcha_box 占位,
# 不看可见性会让无验证码的正常页面被误判为 unsupported 甚至白等超时。
_CAPTCHA_PRESENT_JS = r"""
() => {
  const visible = (el) => {
    if (!el) return false;
    const r = el.getBoundingClientRect();
    if (r.width < 8 || r.height < 8) return false;
    const s = window.getComputedStyle(el);
    return s.display !== 'none' && s.visibility !== 'hidden' && Number(s.opacity || '1') > 0.05;
  };
  return !!(
    visible(document.querySelector('#captcha_verify_image')) ||
    visible(document.querySelector('#captcha-verify_img_slide')) ||
    visible(document.querySelector('.captcha-slider-btn')) ||
    visible(document.querySelector('#vc_captcha_box'))
  );
}
"""
VERIFY_CENTER_SCRIPT = (
    "https://lf-rc1.yhgfb-cn-static.com/obj/rc-verifycenter/verifycenter/@latest/index.js"
)

_EXTRACT_IMAGES_JS = r"""
() => {
  const bg = document.querySelector('#captcha_verify_image');
  const piece = document.querySelector('#captcha-verify_img_slide');
  const btn = document.querySelector('.captcha-slider-btn');
  if (!bg || !piece || !btn) return null;
  const toPng = (el) => {
    try {
      if (el.tagName === 'CANVAS') return el.toDataURL('image/png');
      const w = el.naturalWidth || el.width;
      const h = el.naturalHeight || el.height;
      if (!w || !h) return null;
      const c = document.createElement('canvas');
      c.width = w; c.height = h;
      c.getContext('2d').drawImage(el, 0, 0, w, h);
      return c.toDataURL('image/png');
    } catch (e) { return null; }
  };
  const rect = (el) => {
    const r = el.getBoundingClientRect();
    return { left: r.left, top: r.top, width: r.width, height: r.height };
  };
  const bgPng = toPng(bg);
  const piecePng = toPng(piece);
  const srcOf = (el) => {
    try { return el.currentSrc || el.src || ''; } catch (e) { return ''; }
  };
  if (!bgPng && !srcOf(bg)) return null;
  if (!piecePng && !srcOf(piece)) return null;
  const title = (document.body && document.body.innerText || '').slice(0, 400);
  return {
    bgPng, piecePng,
    bgSrc: srcOf(bg), pieceSrc: srcOf(piece),
    bgRect: rect(bg), pieceRect: rect(piece), btnRect: rect(btn),
    bgNatural: { width: bg.naturalWidth || bg.width, height: bg.naturalHeight || bg.height },
    pieceNatural: { width: piece.naturalWidth || piece.width, height: piece.naturalHeight || piece.height },
    title,
  };
}
"""

_SEMANTIC_EXTRACT_JS = r"""
() => {
  const box = document.querySelector('#vc_captcha_box');
  if (!box) return null;
  const promptEl = box.querySelector('.captcha-bar.captcha-prompt-bar .tit');
  const descEl = box.querySelector('.captcha-bar.captcha-prompt-bar .desc');
  const containers = Array.from(box.querySelectorAll('.img-container .canvas-container[data-vc-id]'));
  if (!promptEl || containers.length < 9) return null;
  const toPng = (canvas) => {
    try { return canvas ? canvas.toDataURL('image/png') : null; } catch (e) { return null; }
  };
  const first9 = containers.slice(0, 9);
  return {
    prompt: (promptEl.innerText || promptEl.textContent || '').replace(/\s+/g, ' ').trim(),
    desc: descEl ? (descEl.innerText || descEl.textContent || '').replace(/\s+/g, ' ').trim() : '',
    ids: first9.map((c) => c.getAttribute('data-vc-id') || ''),
    images: first9.map((c) => toPng(c.querySelector('canvas'))),
  };
}
"""

_INSTALL_VERIFY_SDK_JS = r"""
async () => {
  if (window.verifySDK && window.verifySDK.autoRender) return true;
  await new Promise((resolve, reject) => {
    const s = document.createElement('script');
    s.src = 'https://lf-rc1.yhgfb-cn-static.com/obj/rc-verifycenter/verifycenter/@latest/index.js';
    s.onload = () => resolve(true);
    s.onerror = () => reject(new Error('verifycenter script load failed'));
    document.head.appendChild(s);
    setTimeout(() => reject(new Error('verifycenter script load timeout')), 12000);
  });
  return !!(window.verifySDK && window.verifySDK.autoRender);
}
"""


def _decode_image_bytes(src: bytes | str) -> bytes:
    if isinstance(src, bytes):
        return src
    if src.startswith("data:"):
        return base64.b64decode(src.split(",", 1)[1])
    return base64.b64decode(src)


def _load_rgb(src: bytes | str) -> np.ndarray:
    return np.array(Image.open(__import__("io").BytesIO(_decode_image_bytes(src))).convert("RGB"))


def _load_rgba(src: bytes | str) -> np.ndarray:
    return np.array(
        Image.open(__import__("io").BytesIO(_decode_image_bytes(src))).convert("RGBA")
    )


def _resolve_captcha_png(page: Any, data: dict[str, Any], key: str) -> bytes | None:
    """优先用页面 canvas 导出的 PNG；跨域图片画布被污染时回落到页面请求上下文抓原图。"""
    png = data.get(f"{key}Png")
    if isinstance(png, str) and png:
        try:
            return _decode_image_bytes(png)
        except Exception:  # noqa: BLE001
            pass
    src = data.get(f"{key}Src")
    if not isinstance(src, str) or not src:
        return None
    try:
        resp = page.request.get(src, timeout=10_000)
        if resp.ok:
            body = resp.body()
            if body:
                return body
    except Exception as exc:  # noqa: BLE001
        logger.warning("[doubao_captcha] 抓取验证码图片失败(%s): %s", key, exc)
    return None


def locate_slider_target(
    bg_png: bytes | str,
    piece_png: bytes | str,
    *,
    piece_size: tuple[int, int] | None = None,
    top_hint: int | None = None,
) -> dict[str, Any]:
    """定位滑块缺口:返回 `{x, y, score, bg_width, bg_height}`。

    `x/y` 是滑块图片(缩放后)左上角在背景图自然像素坐标系里的坐标;
    `piece_size` 由调用方按 DOM 渲染尺寸换算成背景自然像素;缺省用滑块图自然尺寸。
    `top_hint` 来自 DOM 的滑块 top 偏移,用于把搜索行约束在真实高度附近,防干扰缺口。
    """
    bg_rgb = _load_rgb(bg_png)
    bg_h, bg_w = bg_rgb.shape[:2]
    piece_arr = _load_rgba(piece_png)
    if piece_size is not None and piece_size[0] > 0 and piece_size[1] > 0:
        if (piece_arr.shape[1], piece_arr.shape[0]) != piece_size:
            piece_arr = np.array(
                Image.fromarray(piece_arr).resize(piece_size, Image.Resampling.LANCZOS)
            )
    ph, pw = piece_arr.shape[:2]
    if bg_w < pw or bg_h < ph:
        raise ValueError(f"背景图({bg_w}x{bg_h})小于滑块图({pw}x{ph})")

    alpha = piece_arr[..., 3].astype(np.float32) / 255.0
    # 个别老版本滑块 PNG 不带透明通道:把近白底当透明,其余当形状。
    if float(alpha.mean()) > 0.98:
        rgb = piece_arr[..., :3].astype(np.float32)
        alpha = (rgb.min(axis=2) < 245).astype(np.float32)
    mask = (alpha > 0.4).astype(np.float32)
    ys, xs = np.where(mask > 0.5)
    if xs.size < 40:
        raise ValueError("滑块形状像素过少,无法识别")

    # 按滑块可见形状紧裁,匹配坐标再加回裁剪偏移 → 仍是「滑块整图左上角」坐标。
    x0, x1 = int(xs.min()), int(xs.max()) + 1
    y0, y1 = int(ys.min()), int(ys.max()) + 1
    tmpl = mask[y0:y1, x0:x1]

    gray = cv2.cvtColor(bg_rgb, cv2.COLOR_RGB2GRAY).astype(np.float32)
    # 阴影缺口比周围暗:用 (255-gray) 的高通图削弱大片暗背景的干扰。
    dark = 255.0 - gray
    dark = cv2.GaussianBlur(dark, (3, 3), 0)
    local_bg = cv2.GaussianBlur(dark, (0, 0), 12.0)
    dark_hp = dark - local_bg

    def _match_on(map_img: np.ndarray) -> tuple[float, int, int]:
        res = cv2.matchTemplate(map_img, tmpl, cv2.TM_CCOEFF_NORMED)
        if top_hint is not None and res.shape[0] > 0:
            pad = max(4, int(ph * 0.35))
            row0 = max(0, min(res.shape[0] - 1, top_hint - y0 - pad))
            row1 = max(row0 + 1, min(res.shape[0], top_hint - y0 + pad + 1))
            part = res[row0:row1, :]
            _, score, _, loc = cv2.minMaxLoc(part)
            return float(score), int(loc[0]), int(loc[1]) + row0
        _, score, _, loc = cv2.minMaxLoc(res)
        return float(score), int(loc[0]), int(loc[1])

    s1, mx1, my1 = _match_on(dark)
    s2, mx2, my2 = _match_on(dark_hp)
    # 高通分数对大片相同亮度更稳;两种都算,取分高者。
    if s2 >= s1:
        score, mx, my = s2, mx2, my2
    else:
        score, mx, my = s1, mx1, my1
    full_x = max(0, min(bg_w - pw, mx - x0))
    full_y = max(0, min(bg_h - ph, my - y0))
    return {
        "x": int(full_x),
        "y": int(full_y),
        "score": round(float(score), 4),
        "bg_width": int(bg_w),
        "bg_height": int(bg_h),
        "piece_width": int(pw),
        "piece_height": int(ph),
    }


def compute_drag_distance(
    *,
    match_x: int,
    bg_natural_width: int,
    bg_css_width: float,
    piece_css_left_rel_bg: float,
) -> float:
    """把自然像素的缺口 x 换算成 CSS 像素拖动距离(滑块按钮位移)。"""
    if bg_natural_width <= 0 or bg_css_width <= 0:
        raise ValueError("背景图尺寸非法")
    dest_css_x = match_x * (bg_css_width / bg_natural_width)
    return max(0.0, dest_css_x - piece_css_left_rel_bg)


def build_drag_points(
    start_x: float,
    start_y: float,
    distance: float,
    *,
    steps: int | None = None,
    rng: random.Random | None = None,
) -> list[tuple[float, float, int]]:
    """生成拟人化拖动轨迹:先加速后减速,带回拉过冲和轻微抖动。

    返回 `[(x, y, pause_ms), ...]`;每步坐标递增,点击位置用页面坐标。
    """
    r = rng or random.Random()
    n = steps or max(16, min(38, int(distance / 8) + 14))
    pts: list[tuple[float, float, int]] = []
    overshoot = min(6.0, max(1.5, distance * 0.015)) if distance > 20 else 0.0
    phase = r.uniform(0.0, math.pi)
    for i in range(1, n + 1):
        t = i / n
        # easeOutCubic:快速启动,末端减速
        eased = 1.0 - (1.0 - t) ** 3
        target = distance + (overshoot if i < n - 2 else 0.0)
        x = start_x + target * eased
        if i >= n - 2:
            # 最后两步先回拉一点再落定,模拟人手纠偏
            x = start_x + distance * (1.0 - 0.004 * (n - i))
        y = start_y + math.sin(t * 5.0 + phase) * (1.4 * (1.0 - t)) + r.uniform(-0.6, 0.6)
        pts.append((round(x, 1), round(y, 1), r.randint(8, 18)))
    return pts


def coerce_verify_data(raw: str | dict[str, Any] | None) -> str | None:
    """把响应头里的验证参数整理成 verifySDK.autoRender 可消费的 JSON 字符串。

    `x-vc-bdturing-parameters` 是 Base64 JSON;`bdturing-verify` 可能是明文 JSON。
    解析不出来的原样返回字符串(SDK 可能自己会解析),空值返回 None。
    """
    if raw is None:
        return None
    if isinstance(raw, dict):
        return json.dumps(raw, ensure_ascii=False)
    text = str(raw).strip()
    if not text:
        return None
    candidates = [text]
    try:
        candidates.append(urllib.parse.unquote(text))
    except Exception:  # noqa: BLE001
        pass
    for cand in list(candidates):
        if cand.startswith("{"):
            continue
        try:
            b64 = cand.replace("-", "+").replace("_", "/")
            dec = base64.b64decode(b64 + "=" * (-len(b64) % 4)).decode("utf-8", "ignore")
            if dec.strip().startswith("{"):
                candidates.append(dec.strip())
        except Exception:  # noqa: BLE001
            pass
    for cand in candidates:
        s = cand.strip()
        if not s:
            continue
        try:
            json.loads(s)
            return s
        except Exception:  # noqa: BLE001
            continue
    return text


_SDK_VERIFY_CODES = {10000, 20000, 30000, 40000}


def _sdk_verify_data(raw: str | None) -> tuple[str | None, int | None]:
    """提取 autoRender 真正能渲染的 verify_data。

    字节验证中心 SDK 只认带 `code`(10000 滑块/20000 二次验证/30000 身份/40000 活体)的 JSON;
    `x-vc-bdturing-parameters` 解出来往往只有 fp/detail，没有 code，直接丢给 autoRender
    会被 SDK 静默忽略。这种参数不硬塞 SDK，改走页面自然弹窗兜底。
    """
    if not raw:
        return None, None
    text = coerce_verify_data(raw)
    if not text:
        return None, None
    try:
        parsed = json.loads(text)
    except Exception:  # noqa: BLE001
        return None, None
    if not isinstance(parsed, dict):
        return None, None
    if "code" not in parsed and isinstance(parsed.get("verify_data"), dict):
        parsed = parsed["verify_data"]
    try:
        code = int(parsed.get("code"))
    except Exception:  # noqa: BLE001
        return None, None
    if code not in _SDK_VERIFY_CODES:
        return None, code
    return json.dumps(parsed, ensure_ascii=False), code


def _frame_has_visible_captcha(frame: Any) -> bool:
    """轻量判断某个 frame 是否出现可见验证码;不用 query_selector 以免吃满默认超时。"""
    try:
        return bool(frame.evaluate(_CAPTCHA_PRESENT_JS))
    except Exception:  # noqa: BLE001 — frame 正在导航/已销毁时跳过
        return False


def _find_captcha_frame(page: Any, timeout_s: float) -> Any | None:
    deadline = time.monotonic() + max(0.5, timeout_s)
    while True:
        for frame in list(page.frames):
            if _frame_has_visible_captcha(frame):
                return frame
        if time.monotonic() >= deadline:
            return None
        try:
            page.wait_for_timeout(250)
        except Exception:  # noqa: BLE001 — 页面已关闭时尽快退出
            return None


def find_captcha_frame(page: Any, timeout_s: float) -> Any | None:
    """公开别名:检测当前页面(含跨域 iframe)是否出现豆包验证码。"""
    return _find_captcha_frame(page, timeout_s)


def _captcha_text(frame: Any) -> str:
    try:
        return str(frame.evaluate("() => (document.body && document.body.innerText) || ''") or "")
    except Exception:  # noqa: BLE001
        return ""


def parse_semantic_selection(text: str) -> list[int]:
    """从视觉模型回复中提取九宫格编号(取最后一个合法数组,避免误抓解释里的示例)。"""
    if not text:
        return []
    import re as _re

    candidates = _re.findall(r"\[([^\[\]]{1,80})\]", str(text))
    for raw in reversed(candidates):
        # 只接受纯编号/逗号/空白/中文标点的数组,避免把说明文字里的范围误当答案
        cleaned = raw.strip()
        if not cleaned or not _re.fullmatch(r"[\d\s,，、;；]+", cleaned):
            continue
        nums: list[int] = []
        for part in _re.findall(r"\d+", cleaned):
            try:
                n = int(part)
            except ValueError:
                continue
            if 1 <= n <= 9 and n not in nums:
                nums.append(n)
        if nums:
            return sorted(nums)
    # 兜底:有些模型把答案写成 "答案: 1、2、5" 没有方括号
    tail = "\n".join(str(text).strip().splitlines()[-2:])
    m = _re.search(r"(?:答案|符合|编号)[^\d]{0,8}((?:\d[\s,，、;；]*){1,9})", tail)
    if m:
        nums = []
        for part in _re.findall(r"\d+", m.group(1)):
            n = int(part)
            if 1 <= n <= 9 and n not in nums:
                nums.append(n)
        if nums:
            return sorted(nums)
    return []


def build_semantic_sheet(tile_pngs: list[bytes], *, cell: int = 230) -> bytes:
    """把 9 张单格图拼成带红底白字编号 1-9 的 3x3 九宫格,供视觉模型识别。"""
    if len(tile_pngs) < 9:
        raise ValueError(f"语义验证码需要 9 张图,实际 {len(tile_pngs)}")
    from io import BytesIO

    from PIL import ImageDraw, ImageFont

    gap = 8
    pad = 8
    size = cell * 3 + gap * 2 + pad * 2
    sheet = Image.new("RGB", (size, size), "white")
    draw = ImageDraw.Draw(sheet)
    from pathlib import Path

    here = Path(__file__).resolve()
    font_candidates = [
        here.parents[3] / "web" / "public" / "fonts" / "HarmonyOS_Sans_SC_Bold.ttf",
        here.parents[4] / "apps" / "web" / "public" / "fonts" / "HarmonyOS_Sans_SC_Bold.ttf",
        Path(r"C:\Windows\Fonts\arialbd.ttf"),
        Path(r"C:\Windows\Fonts\simhei.ttf"),
    ]
    font = ImageFont.load_default()
    for font_path in font_candidates:
        try:
            if font_path.exists():
                font = ImageFont.truetype(str(font_path), 30)
                break
        except Exception:  # noqa: BLE001
            continue
    for i, raw in enumerate(tile_pngs[:9]):
        tile = Image.open(BytesIO(raw)).convert("RGB").resize(
            (cell, cell), Image.Resampling.LANCZOS
        )
        r, c = divmod(i, 3)
        x = pad + c * (cell + gap)
        y = pad + r * (cell + gap)
        sheet.paste(tile, (x, y))
        label = str(i + 1)
        draw.rectangle([x + 2, y + 2, x + 44, y + 42], fill=(220, 0, 0))
        draw.text((x + 11, y + 4), label, font=font, fill="white")
    buf = BytesIO()
    sheet.save(buf, format="PNG")
    return buf.getvalue()


def _semantic_task_prompt(prompt: str) -> str:
    return (
        "图中是3x3九宫格，每格是一张独立图片，左上角红底白字编号1到9。"
        f"题目：“{prompt}”。\n"
        "请严格逐格查看，先输出1到9每格是什么物品，再判断是否属于题目描述，"
        "最后单独一行给出所有符合的编号JSON数组。不要臆测，不确定的格子也要说明。"
    )


def _default_vision_ask(image_b64: str, task: str, timeout_s: float) -> dict[str, Any]:
    """同步线程中的缺省视觉调用:复用项目既有 vision_analyze 与免费视觉模型。"""
    from app.services.mcp_server import _tool_vision_analyze

    async def _go() -> dict[str, Any]:
        return await asyncio.wait_for(
            _tool_vision_analyze({"image_base64": image_b64, "task": task}),
            timeout=max(5.0, float(timeout_s)),
        )

    try:
        return asyncio.run(_go())
    except Exception as exc:  # noqa: BLE001
        return {"ok": False, "error": f"{type(exc).__name__}: {exc}"[:240]}


_SEMANTIC_STATE_JS = r"""
() => {
  const box = document.querySelector('#vc_captcha_box');
  if (!box) return { gone: true, selected: [], msg: '' };
  const sel = Array.from(box.querySelectorAll('.img-container .canvas-container.selected'))
    .map((c) => c.getAttribute('data-vc-id') || '');
  const badge = box.querySelector('#vc-drag-area .photo-badge .badge span');
  const btn = box.querySelector('[data-vc-id="btn"]');
  const msg = box.querySelector('.msg-info .msg');
  return {
    gone: false,
    selected: sel,
    badge: badge ? String(badge.innerText || badge.textContent || '').trim() : '',
    btnClass: btn ? String(btn.className || '') : '',
    btnDisabled: btn ? String(btn.className || '').indexOf('disable') >= 0 : true,
    msg: msg ? String(msg.innerText || msg.textContent || '').trim() : '',
  };
}
"""


def _semantic_drag_one(
    page: Any,
    frame: Any,
    vc_id: str,
    area_box: dict[str, float],
) -> bool:
    """把一张九宫格图拖进 #vc-drag-area;返回是否在页面状态里看到该格被选中。"""
    try:
        tile = frame.locator(
            f'.img-container .canvas-container[data-vc-id="{vc_id}"] canvas'
        ).bounding_box(timeout=3000)
    except Exception:  # noqa: BLE001
        tile = None
    if not tile or tile["width"] < 8 or tile["height"] < 8:
        return False
    # 起点取格子内偏中位置,终点落在拖拽区中部;每次带少量人类抖动
    sx = tile["x"] + tile["width"] * random.uniform(0.35, 0.65)
    sy = tile["y"] + tile["height"] * random.uniform(0.35, 0.65)
    tx = area_box["x"] + area_box["width"] * random.uniform(0.38, 0.62)
    ty = area_box["y"] + area_box["height"] * random.uniform(0.35, 0.65)
    try:
        page.mouse.move(sx - random.uniform(30, 80), sy + random.uniform(-20, 20))
        page.wait_for_timeout(random.randint(70, 140))
        page.mouse.move(sx, sy, steps=random.randint(4, 7))
        page.wait_for_timeout(random.randint(60, 120))
        page.mouse.down()
        page.wait_for_timeout(random.randint(50, 100))
        steps = 18
        ctrl_x = (sx + tx) / 2 + random.uniform(-18, 18)
        ctrl_y = min(sy, ty) - random.uniform(15, 40)
        for i in range(1, steps + 1):
            t = i / steps
            # 二次贝塞尔曲线,避免纯直线机械感
            x = (1 - t) ** 2 * sx + 2 * (1 - t) * t * ctrl_x + t ** 2 * tx
            y = (1 - t) ** 2 * sy + 2 * (1 - t) * t * ctrl_y + t ** 2 * ty
            page.mouse.move(x + random.uniform(-1.2, 1.2), y + random.uniform(-1.2, 1.2), steps=1)
            page.wait_for_timeout(random.randint(12, 28))
        page.mouse.move(tx, ty, steps=3)
        page.wait_for_timeout(random.randint(120, 220))
        page.mouse.up()
        page.wait_for_timeout(random.randint(220, 380))
    except Exception as exc:  # noqa: BLE001
        logger.warning("[doubao_captcha] 语义验证拖拽异常(%s): %s", vc_id, exc)
        return False
    try:
        state = frame.evaluate(_SEMANTIC_STATE_JS)
    except Exception:  # noqa: BLE001
        return False
    if isinstance(state, dict) and state.get("gone"):
        return True
    selected = state.get("selected") if isinstance(state, dict) else []
    return isinstance(selected, list) and vc_id in selected


def _solve_semantic_round(
    page: Any,
    frame: Any,
    *,
    prompt: str,
    ids: list[str],
    tile_pngs: list[bytes],
    timeout_s: float,
    vision_ask: Any = None,
    attempt: int = 1,
) -> dict[str, Any]:
    """语义点选拖拽验证码的一轮求解:视觉识别 -> 逐张拖入 -> 提交 -> 等结果。"""
    deadline = time.monotonic() + max(6.0, timeout_s)
    ask = vision_ask or _default_vision_ask
    try:
        sheet_png = build_semantic_sheet(tile_pngs)
    except Exception as exc:  # noqa: BLE001
        return {
            "ok": False,
            "status": "semantic_error",
            "detail": f"构造语义验证码九宫格失败: {type(exc).__name__}: {exc}"[:200],
            "attempts": attempt,
            "prompt": prompt,
        }
    try:
        import tempfile
        from pathlib import Path as _Path

        ( _Path(tempfile.gettempdir()) / "doubao_captcha_sheet.png" ).write_bytes(sheet_png)
    except Exception:  # noqa: BLE001
        pass
    remain = deadline - time.monotonic()
    if remain < 6.0:
        return {
            "ok": False,
            "status": "timeout",
            "detail": "语义验证码求解时间不足",
            "attempts": attempt,
            "prompt": prompt,
        }
    vision_budget = min(22.0, max(6.0, remain - 8.0))
    image_b64 = base64.b64encode(sheet_png).decode("ascii")
    t0 = time.monotonic()
    vr = ask(image_b64, _semantic_task_prompt(prompt), vision_budget)
    elapsed = time.monotonic() - t0
    used_model = vr.get("model") if isinstance(vr, dict) else ""
    analysis = str(vr.get("analysis") or "") if isinstance(vr, dict) else ""
    if not isinstance(vr, dict) or not vr.get("ok"):
        err = vr.get("error") if isinstance(vr, dict) else "invalid vision result"
        logger.warning(
            "[doubao_captcha] 语义验证视觉识别失败 prompt=%s %.1fs err=%s",
            prompt[:60],
            elapsed,
            str(err)[:200],
        )
        return {
            "ok": False,
            "status": "vision_failed",
            "detail": f"语义验证码视觉识别失败: {str(err)[:180]}",
            "attempts": attempt,
            "prompt": prompt,
            "vision_model": used_model,
        }
    selected = parse_semantic_selection(analysis)
    logger.info(
        "[doubao_captcha] 语义验证识别 prompt=%s selected=%s model=%s %.1fs analysis=%s",
        prompt[:80],
        selected,
        used_model,
        elapsed,
        analysis.replace("\n", " / ")[:320],
    )
    if not selected:
        return {
            "ok": False,
            "status": "parse_failed",
            "detail": f"视觉模型未给出可用编号: {analysis[:160]}",
            "attempts": attempt,
            "prompt": prompt,
            "vision_model": used_model,
        }
    try:
        area_box = frame.locator("#vc-drag-area").bounding_box(timeout=2500)
    except Exception:  # noqa: BLE001
        area_box = None
    if not area_box or area_box["width"] < 20 or area_box["height"] < 10:
        return {
            "ok": False,
            "status": "no_drag_area",
            "detail": "语义验证码未找到拖拽区域",
            "attempts": attempt,
            "prompt": prompt,
            "selected": selected,
        }
    logger.info(
        "[doubao_captcha] 语义验证拖拽区 box=%s 选中=%s",
        {k: round(float(v), 1) for k, v in area_box.items()},
        selected,
    )
    dragged: list[int] = []
    for n in selected:
        if time.monotonic() >= deadline - 4.0:
            break
        vc_id = ids[n - 1] if n - 1 < len(ids) and ids[n - 1] else f"imgs-{n - 1}"
        ok = _semantic_drag_one(page, frame, vc_id, area_box)
        if not ok:
            # 失败再试一次,避免一次手抖导致漏选
            ok = _semantic_drag_one(page, frame, vc_id, area_box)
        if ok:
            dragged.append(n)
        else:
            logger.warning("[doubao_captcha] 语义验证拖拽未生效 n=%d id=%s", n, vc_id)
    if len(dragged) < len(selected):
        return {
            "ok": False,
            "status": "drag_failed",
            "detail": f"有图片未成功拖入拖拽区: 目标{selected} 成功{dragged}",
            "attempts": attempt,
            "prompt": prompt,
            "selected": selected,
            "dragged": dragged,
        }
    try:
        state = frame.evaluate(_SEMANTIC_STATE_JS)
    except Exception:  # noqa: BLE001
        state = {}
    logger.info(
        "[doubao_captcha] 语义验证拖拽完成 selected=%s state=%s",
        dragged,
        json.dumps(state, ensure_ascii=False)[:500],
    )
    try:
        import tempfile
        from pathlib import Path as _Path

        page.screenshot(
            path=str(_Path(tempfile.gettempdir()) / "doubao_captcha_selected.png"),
            timeout=6000,
        )
    except Exception:  # noqa: BLE001
        pass
    # 提交:优先按真实坐标点击;按钮隐藏/被遮挡时回退 DOM click
    clicked = False
    for sel in ('[data-vc-id="btn"]', '[data-vc-id="ntb"]'):
        try:
            loc = frame.locator(sel)
            box = loc.bounding_box(timeout=1500)
            if not box or box["width"] < 4 or box["height"] < 4:
                continue
            logger.info(
                "[doubao_captcha] 语义验证提交按钮 %s box=%s",
                sel,
                {k: round(float(v), 1) for k, v in box.items()},
            )
            loc.click(timeout=2500)
            clicked = True
            break
        except Exception as exc:  # noqa: BLE001
            logger.warning("[doubao_captcha] 点击提交按钮 %s 失败: %s", sel, str(exc)[:160])
    if not clicked:
        try:
            clicked = bool(
                frame.evaluate(
                    """() => {
                      const b = document.querySelector('[data-vc-id="btn"]') ||
                                document.querySelector('[data-vc-id="ntb"]');
                      if (!b) return false;
                      b.click();
                      return true;
                    }"""
                )
            )
        except Exception:  # noqa: BLE001
            clicked = False
    if not clicked:
        return {
            "ok": False,
            "status": "submit_failed",
            "detail": "语义验证码提交按钮无法点击",
            "attempts": attempt,
            "prompt": prompt,
            "selected": selected,
        }
    # 等结果:成功文案/验证框关闭/失败文案;留出足够时间给服务端校验
    result_deadline = min(deadline, time.monotonic() + 8.0)
    outcome = "unknown"
    last_text = ""
    while time.monotonic() < result_deadline:
        page.wait_for_timeout(250)
        try:
            last_text = _captcha_text(frame)
        except Exception:  # noqa: BLE001
            last_text = ""
        if "验证成功" in last_text or "恭喜您验证成功" in last_text:
            outcome = "success"
            try:
                import tempfile
                from pathlib import Path as _Path

                page.screenshot(
                    path=str(_Path(tempfile.gettempdir()) / "doubao_captcha_success.png"),
                    timeout=6000,
                )
            except Exception:  # noqa: BLE001
                pass
            break
        if any(
            k in last_text
            for k in ("验证失败", "答案错误", "当前环境存在风险", "尝试次数过多", "验证超时", "请重试")
        ):
            outcome = "failed"
            break
        if not _frame_has_visible_captcha(frame):
            outcome = "closed"
            break
    if outcome == "success" or outcome == "closed":
        logger.info(
            "[doubao_captcha] 语义验证成功 prompt=%s selected=%s outcome=%s",
            prompt[:80],
            selected,
            outcome,
        )
        return {
            "ok": True,
            "status": "success",
            "detail": "语义拖拽验证成功" if outcome == "success" else "语义验证框已关闭(按成功处理)",
            "attempts": attempt,
            "prompt": prompt,
            "selected": selected,
            "vision_model": used_model,
        }
    return {
        "ok": False,
        "status": "failed",
        "detail": f"语义验证提交后未确认成功({outcome}) text={last_text[:100]}",
        "attempts": attempt,
        "prompt": prompt,
        "selected": selected,
        "vision_model": used_model,
    }


def solve_slider_captcha(
    page: Any,
    *,
    timeout_s: float = 30.0,
    max_attempts: int = 2,
    min_score: float = 0.16,
    vision_ask: Any = None,
) -> dict[str, Any]:
    """对当前页面中已出现的字节滑块验证码自动求解(同步 Playwright 页面)。

    返回 `{ok, status, detail, attempts, score, distance}`;不抛异常。
    """
    from app.services.own_browser import OwnBrowserUnavailable  # noqa: F401 — 仅文档引用

    deadline = time.monotonic() + max(3.0, timeout_s)
    last: dict[str, Any] = {"ok": False, "status": "not_found", "detail": "未出现验证码", "attempts": 0}
    for attempt in range(1, max_attempts + 1):
        remain = deadline - time.monotonic()
        if remain <= 1.0:
            break
        frame = _find_captcha_frame(page, min(8.0, remain))
        if frame is None:
            return last
        try:
            text = _captcha_text(frame)
            if "验证成功" in text or "恭喜您验证成功" in text:
                return {"ok": True, "status": "success", "detail": "验证成功", "attempts": attempt - 1}
            # 等图片加载完成
            wait_img_until = min(deadline, time.monotonic() + 5.0)
            data = None
            while time.monotonic() < wait_img_until:
                data = frame.evaluate(_EXTRACT_IMAGES_JS)
                if isinstance(data, dict):
                    break
                page.wait_for_timeout(250)
            if not isinstance(data, dict):
                # 豆包新版验证码:3x3 九宫格语义点选拖拽(非滑块),先走语义求解分支
                sem = None
                try:
                    sem = frame.evaluate(_SEMANTIC_EXTRACT_JS)
                except Exception as sem_exc:  # noqa: BLE001
                    logger.warning("[doubao_captcha] 语义验证码提取异常: %s", sem_exc)
                if isinstance(sem, dict) and str(sem.get("prompt") or "").strip():
                    prompt_text = str(sem.get("prompt") or "").strip()
                    ids = [
                        str(x) if x else f"imgs-{i}"
                        for i, x in enumerate((sem.get("ids") or [])[:9])
                    ]
                    while len(ids) < 9:
                        ids.append(f"imgs-{len(ids)}")
                    images = sem.get("images") or []
                    tile_pngs: list[bytes] = []
                    for i in range(9):
                        png: bytes | None = None
                        raw = images[i] if i < len(images) else None
                        if isinstance(raw, str) and raw.startswith("data:"):
                            try:
                                png = _decode_image_bytes(raw)
                            except Exception:  # noqa: BLE001
                                png = None
                        if not png:
                            try:
                                png = frame.locator(
                                    ".img-container .canvas-container canvas"
                                ).nth(i).screenshot(timeout=1800)
                            except Exception:  # noqa: BLE001
                                png = None
                        if png:
                            tile_pngs.append(png)
                    if len(tile_pngs) == 9:
                        remain_sem = max(8.0, deadline - time.monotonic())
                        out = _solve_semantic_round(
                            page,
                            frame,
                            prompt=prompt_text,
                            ids=ids,
                            tile_pngs=tile_pngs,
                            timeout_s=min(remain_sem, 42.0),
                            vision_ask=vision_ask,
                            attempt=attempt,
                        )
                        if out.get("ok"):
                            return out
                        retryable = out.get("status") in {
                            "failed",
                            "vision_failed",
                            "drag_failed",
                        }
                        if (
                            retryable
                            and attempt < max_attempts
                            and deadline - time.monotonic() > 14.0
                        ):
                            last = out
                            page.wait_for_timeout(random.randint(800, 1300))
                            continue
                        return out
                    logger.warning(
                        "[doubao_captcha] 语义验证码九宫格截图不完整 count=%d",
                        len(tile_pngs),
                    )
                try:
                    info = frame.evaluate(
                        r"""
                        () => {
                          const pick = (s) => {
                            const el = document.querySelector(s);
                            if (!el) return null;
                            const r = el.getBoundingClientRect();
                            const cs = getComputedStyle(el);
                            return { w: Math.round(r.width), h: Math.round(r.height), display: cs.display,
                                     vis: cs.visibility, op: cs.opacity, tag: el.tagName,
                                     html: (el.outerHTML || '').slice(0, 240) };
                          };
                          const imgs = Array.from(document.images || []).slice(0, 6).map(
                            (i) => ({ id: i.id, w: i.naturalWidth, h: i.naturalHeight,
                                      html: (i.outerHTML || '').slice(0, 160) })
                          );
                          return {
                            url: location.href,
                            text: ((document.body && document.body.innerText) || '').slice(0, 300),
                            box: pick('#vc_captcha_box'),
                            bg: pick('#captcha_verify_image'),
                            piece: pick('#captcha-verify_img_slide'),
                            btn: pick('.captcha-slider-btn'),
                            imgs,
                          };
                        }
                        """
                    )
                    info.pop("url", None)
                    logger.warning(
                        "[doubao_captcha] 非滑块取证 frame_url=%s info=%s",
                        str(getattr(frame, "url", ""))[:100],
                        json.dumps(info, ensure_ascii=False)[:2000],
                    )
                    import tempfile
                    from pathlib import Path as _Path

                    html = frame.content()
                    html_path = _Path(tempfile.gettempdir()) / "doubao_captcha_frame.html"
                    html_path.write_text(html, encoding="utf-8")
                    logger.warning(
                        "[doubao_captcha] 已保存验证iframe HTML: %s len=%s",
                        html_path,
                        len(html),
                    )
                except Exception as diag_exc:  # noqa: BLE001
                    logger.warning("[doubao_captcha] 非滑块取证失败: %s", diag_exc)
                try:
                    import tempfile

                    shot = str(__import__("pathlib").Path(tempfile.gettempdir()) / "doubao_captcha_debug.png")
                    page.screenshot(path=shot)
                    logger.warning("[doubao_captcha] 已保存页面截图: %s", shot)
                except Exception:  # noqa: BLE001
                    pass
                return {
                    "ok": False,
                    "status": "unsupported",
                    "detail": "当前不是滑块拼图验证码(未找到背景图/滑块图)",
                    "attempts": attempt,
                }
            bg_rect = data["bgRect"]
            piece_rect = data["pieceRect"]
            bg_nat = data["bgNatural"]
            if bg_rect["width"] <= 0 or bg_rect["height"] <= 0 or bg_nat["width"] <= 0:
                page.wait_for_timeout(400)
                continue
            bg_bytes = _resolve_captcha_png(page, data, "bg")
            piece_bytes = _resolve_captcha_png(page, data, "piece")
            if not bg_bytes or not piece_bytes:
                last = {
                    "ok": False,
                    "status": "image_unavailable",
                    "detail": "验证码图片无法读取(canvas 跨域且原图抓取失败)",
                    "attempts": attempt,
                }
                page.wait_for_timeout(300)
                continue
            # 滑块渲染尺寸换算成背景自然像素尺寸
            scale_x = bg_nat["width"] / bg_rect["width"]
            scale_y = bg_nat["height"] / bg_rect["height"]
            target_pw = max(8, int(round(piece_rect["width"] * scale_x)))
            target_ph = max(8, int(round(piece_rect["height"] * scale_y)))
            top_hint = int(round((piece_rect["top"] - bg_rect["top"]) * scale_y))
            target = locate_slider_target(
                bg_bytes,
                piece_bytes,
                piece_size=(target_pw, target_ph),
                top_hint=top_hint,
            )
            score = float(target["score"])
            if score < min_score:
                return {
                    "ok": False,
                    "status": "low_confidence",
                    "detail": f"滑块缺口匹配置信度过低({score:.3f}<{min_score}),不盲拖",
                    "attempts": attempt,
                    "score": score,
                }
            piece_left_rel = float(piece_rect["left"] - bg_rect["left"])
            distance = compute_drag_distance(
                match_x=int(target["x"]),
                bg_natural_width=int(target["bg_width"]),
                bg_css_width=float(bg_rect["width"]),
                piece_css_left_rel_bg=piece_left_rel,
            )
            if distance < 2 or distance > bg_rect["width"]:
                return {
                    "ok": False,
                    "status": "bad_distance",
                    "detail": f"换算拖动距离异常({distance:.1f}px)",
                    "attempts": attempt,
                    "score": score,
                }
            btn_box = frame.locator(SLIDER_BTN_SELECTOR).bounding_box(
                timeout=max(1000, min(4000, int((deadline - time.monotonic()) * 1000)))
            )
            if not btn_box:
                return {
                    "ok": False,
                    "status": "no_slider",
                    "detail": "未找到滑块按钮",
                    "attempts": attempt,
                }
            start_x = btn_box["x"] + btn_box["width"] * random.uniform(0.35, 0.6)
            start_y = btn_box["y"] + btn_box["height"] * random.uniform(0.45, 0.6)
            # 模拟人手:先移动/悬停,按下,缓动拖动,松手。
            page.mouse.move(start_x - random.uniform(20, 60), start_y + random.uniform(-4, 4))
            page.wait_for_timeout(random.randint(80, 160))
            page.mouse.move(start_x, start_y, steps=random.randint(4, 8))
            page.wait_for_timeout(random.randint(90, 180))
            page.mouse.down()
            page.wait_for_timeout(random.randint(50, 110))
            for px, py, pause in build_drag_points(start_x, start_y, distance):
                page.mouse.move(px, py, steps=1)
                page.wait_for_timeout(pause)
            page.wait_for_timeout(random.randint(120, 260))
            page.mouse.up()
            # 等待验证结果:成功文案 / 框消失 / 失败文案
            result_deadline = min(deadline, time.monotonic() + 5.0)
            outcome = "unknown"
            while time.monotonic() < result_deadline:
                page.wait_for_timeout(250)
                try:
                    now_text = _captcha_text(frame)
                except Exception:  # noqa: BLE001 — 成功后 iframe 会被移除
                    now_text = ""
                if "验证成功" in now_text or "恭喜您验证成功" in now_text:
                    outcome = "success"
                    break
                if any(
                    k in now_text
                    for k in ("验证失败", "答案错误", "当前环境存在风险", "尝试次数过多", "验证超时")
                ):
                    outcome = "failed"
                    last = {
                        "ok": False,
                        "status": "failed",
                        "detail": "提交后验证未通过,页面提示:" + now_text[:80],
                        "attempts": attempt,
                        "score": score,
                        "distance": round(distance, 1),
                    }
                    break
                # iframe 被移除且页面上没有可见 captcha 框,视为自动关闭成功
                still = any(_frame_has_visible_captcha(fr) for fr in list(page.frames))
                if not still:
                    outcome = "closed"
                    break
            if outcome == "success":
                logger.info(
                    "[doubao_captcha] 滑块验证成功 score=%.3f distance=%.1f attempt=%d",
                    score,
                    distance,
                    attempt,
                )
                return {
                    "ok": True,
                    "status": "success",
                    "detail": "滑块验证成功",
                    "attempts": attempt,
                    "score": score,
                    "distance": round(distance, 1),
                }
            if outcome == "closed":
                # 有些版本成功后直接销毁 iframe 不展示中文文案
                logger.info(
                    "[doubao_captcha] 滑块提交后验证框关闭,按成功处理 score=%.3f distance=%.1f",
                    score,
                    distance,
                )
                return {
                    "ok": True,
                    "status": "success",
                    "detail": "验证框已关闭(按成功处理)",
                    "attempts": attempt,
                    "score": score,
                    "distance": round(distance, 1),
                }
            last = {
                "ok": False,
                "status": "failed",
                "detail": f"拖动后未确认成功({outcome})",
                "attempts": attempt,
                "score": score,
                "distance": round(distance, 1),
            }
            if attempt < max_attempts:
                page.wait_for_timeout(random.randint(800, 1400))
        except Exception as exc:  # noqa: BLE001
            last = {
                "ok": False,
                "status": "error",
                "detail": f"滑块求解异常: {type(exc).__name__}: {exc}"[:240],
                "attempts": attempt,
            }
            logger.warning("[doubao_captcha] 求解异常: %s", exc)
            page.wait_for_timeout(500)
    return last


def _trigger_chat_message(page: Any) -> bool:
    """无 verify_data 时,在豆包聊天页发一条探测消息触发风控弹窗。"""
    try:
        page.wait_for_timeout(600)
        sel = (
            'textarea:visible, [contenteditable="true"]:visible, '
            '[role="textbox"]:visible'
        )
        loc = page.locator(sel)
        count = loc.count()
        if count <= 0:
            logger.warning("[doubao_captcha] 触发聊天消息失败: 未找到可见输入框 url=%s", page.url)
            return False
        el = loc.first
        el.click(timeout=4_000)
        page.keyboard.type("你好", delay=40)
        page.wait_for_timeout(400)
        page.keyboard.press("Enter")
        logger.warning("[doubao_captcha] 触发聊天消息输入框探查 ok=True count=%d url=%s", count, page.url)
        page.wait_for_timeout(1800)
        try:
            import tempfile
            from pathlib import Path as _Path

            shot = str(_Path(tempfile.gettempdir()) / "doubao_trigger_debug.png")
            page.screenshot(path=shot, timeout=8_000)
            logger.warning("[doubao_captcha] 触发聊天消息后截图: %s", shot)
        except Exception:  # noqa: BLE001
            pass
        return True
    except Exception as exc:  # noqa: BLE001
        logger.warning("[doubao_captcha] 触发聊天消息失败: %s", exc)
        return False


def _is_doubao_cookie(c: dict[str, Any]) -> bool:
    return "doubao.com" in str(c.get("domain") or c.get("host") or "").lower()


def _merge_doubao_cookie_jar(
    cookies_obj: list[Any],
    browser_before: list[dict[str, Any]],
    browser_after: list[dict[str, Any]],
) -> tuple[list[Any], int, int]:
    """把浏览器验证后轮换的新 cookie 合并回号池 cookie 列表(不引入其它任务/账号的 cookie)。"""
    original = [dict(item) if isinstance(item, dict) else item for item in cookies_obj]
    original_by_name = {
        item.get("name"): item
        for item in original
        if isinstance(item, dict) and isinstance(item.get("name"), str)
    }
    before_names = {
        c.get("name")
        for c in browser_before
        if isinstance(c, dict) and _is_doubao_cookie(c) and isinstance(c.get("name"), str)
    }
    after_by_name = {
        c.get("name"): c
        for c in browser_after
        if isinstance(c, dict) and _is_doubao_cookie(c) and isinstance(c.get("name"), str)
    }
    changed = 0
    added = 0
    for item in original:
        if not isinstance(item, dict):
            continue
        name = item.get("name")
        cur = item.get("value")
        new_cookie = after_by_name.get(name) if isinstance(name, str) else None
        new_val = new_cookie.get("value") if isinstance(new_cookie, dict) else None
        if isinstance(new_val, str) and new_val and new_val != cur:
            item["value"] = new_val
            changed += 1
    for name, cookie in after_by_name.items():
        if name in original_by_name or name in before_names:
            continue
        value = cookie.get("value")
        if not isinstance(value, str) or not value:
            continue
        entry: dict[str, Any] = {"name": name, "value": value}
        host = cookie.get("domain") or cookie.get("host")
        if isinstance(host, str) and host:
            entry["host"] = host
        original.append(entry)
        added += 1
    return original, changed, added


async def _persist_doubao_cookies(
    pool_account_id: str,
    cred_version: int,
    cookies_obj: list[Any],
) -> bool:
    """CAS 回写豆包 cookie（带 cred_version 防止用旧浏览器快照覆盖并发登录/续期的新票）。"""
    from app.services import checkin_store

    try:
        raw = json.dumps(cookies_obj, ensure_ascii=False, separators=(",", ":"))
        encrypted = checkin_store._relay_encrypt(raw)
    except Exception as exc:  # noqa: BLE001
        logger.warning("[doubao_captcha] 加密新 cookie 失败: %s", exc)
        return False
    pool = await checkin_store.get_shared_pool()
    async with pool.acquire() as conn:
        applied = await conn.fetchval(
            """
            UPDATE ai_relay_account_pool
               SET cookies_enc = $2,
                   cred_version = cred_version + 1,
                   updated_at = NOW()
             WHERE id::text = $1
               AND provider_code = 'doubao'
               AND cred_version = $3
         RETURNING cred_version
            """,
            str(pool_account_id),
            encrypted,
            int(cred_version),
        )
    if applied is None:
        logger.info(
            "[doubao_captcha] 豆包 cookie 未回写(版本已前进,避免覆盖新票) account=%s",
            pool_account_id,
        )
        return False
    logger.info(
        "[doubao_captcha] 豆包 cookie 已回写 account=%s new_version=%s",
        pool_account_id,
        applied,
    )
    return True


def _do_verify_on_browser(
    browser: Any,
    cookie_header: str,
    *,
    verify_data: str | None = None,
    trigger_message: bool = False,
    timeout: float = 90.0,
    cookie_trace: dict[str, Any] | None = None,
    vision_ask: Any = None,
) -> dict[str, Any]:
    """在已连上的项目自有浏览器上执行一次豆包验证码处理(由 BrowserHub 专用线程复用长连接)。"""
    from app.services.own_browser import OwnBrowserUnavailable

    deadline = time.monotonic() + max(15.0, timeout)
    ctx = None
    page = None
    try:
        for attempt in range(2):
            try:
                ctx = browser.new_context(locale="zh-CN", viewport={"width": 1440, "height": 900})
                break
            except OwnBrowserUnavailable as exc:
                return {
                    "ok": False,
                    "status": "own_browser_unavailable",
                    "detail": str(exc),
                    "attempts": 0,
                }
            except Exception as exc:  # noqa: BLE001
                logger.warning(
                    "[doubao_captcha] 连接自有浏览器失败(第 %s 次): %s", attempt + 1, exc
                )
                if attempt == 0 and (deadline - time.monotonic()) > 50.0:
                    time.sleep(2.0)
                    continue
                return {
                    "ok": False,
                    "status": "own_browser_unavailable",
                    "detail": f"连接自有浏览器超时: {type(exc).__name__}: {exc}"[:240],
                    "attempts": 0,
                }
        if ctx is None:
            return {
                "ok": False,
                "status": "own_browser_unavailable",
                "detail": "连接自有浏览器失败",
                "attempts": 0,
            }
        if cookie_trace is not None:
            try:
                cookie_trace["before"] = ctx.cookies()
            except Exception:  # noqa: BLE001
                cookie_trace["before"] = []
        items: list[dict[str, Any]] = []
        for part in cookie_header.split("; "):
            if "=" not in part:
                continue
            name, value = part.split("=", 1)
            if name.strip():
                items.append(
                    {
                        "name": name.strip(),
                        "value": value.strip(),
                        "domain": ".doubao.com",
                        "path": "/",
                    }
                )
        if items:
            ctx.add_cookies(items)
        opener = getattr(ctx, "open_url_tab", None)
        if callable(opener):
            # 2027-01-02 同源修复：隐藏 broker 下复用 about:blank 再 goto 会卡死 WebView2。
            page = opener("https://www.doubao.com/chat/", timeout_ms=35_000)
        else:
            try:
                page = ctx.new_page(reuse_existing=True)
            except TypeError:
                page = ctx.new_page()
            page.goto("https://www.doubao.com/chat/", wait_until="domcontentloaded", timeout=35_000)

        def _on_page_close(_p: Any) -> None:
            try:
                url = page.url
            except Exception:  # noqa: BLE001
                url = "?"
            logger.warning("[doubao_captcha] 验证页被关闭 url=%s", url)

        page.on("close", _on_page_close)
        page.set_default_timeout(12_000)
        t_ready = time.monotonic()
        ready_sel = (
            'textarea:visible, [contenteditable]:not([contenteditable="false"]):visible, '
            '[role="textbox"]:visible, [data-testid*="input"]:visible'
        )
        ready_ok = False
        try:
            page.wait_for_selector(
                ready_sel, state="visible", timeout=max(3_000, min(20_000, int((deadline - time.monotonic()) * 1000)))
            )
            ready_ok = True
        except Exception:  # noqa: BLE001
            ready_ok = False
        logger.warning(
            "[doubao_captcha] 验证页打开完成 url=%s closed=%s ready=%.1fs input_ready=%s",
            page.url,
            page.is_closed(),
            time.monotonic() - t_ready,
            ready_ok,
        )
        page.wait_for_timeout(600)

        # 先看页面自己是否已经弹验证码
        frame = _find_captcha_frame(page, 1.5)
        sdk_vd, sdk_code = _sdk_verify_data(verify_data)
        if verify_data and not sdk_vd:
            logger.info(
                "[doubao_captcha] 头参数不是 SDK 渲染格式(code=%s),跳过 autoRender 改走页面触发", sdk_code
            )
        if frame is None and sdk_vd:
            installed = page.evaluate(_INSTALL_VERIFY_SDK_JS)
            if not installed:
                logger.warning("[doubao_captcha] 字节验证中心 SDK 未加载,尝试页面自然触发")
            else:
                rendered = page.evaluate(
                    r"""
                    (vd) => {
                      window.__doubaoVerifyResult = { status: 'pending' };
                      try {
                        const commonOptions = { aid: 497858, app_name: 'doubao', lang: 'zh', scene_level: 'p2' };
                        if (window.verifySDK.initVerifyOptions) window.verifySDK.initVerifyOptions({ commonOptions, captchaOptions: {} });
                        window.verifySDK.autoRender({
                          verify_data: vd,
                          commonOptions,
                          captchaOptions: {
                            successCb: (headers) => { window.__doubaoVerifyResult = { status: 'success', headers: headers || null }; },
                            closeCb: () => { window.__doubaoVerifyResult = { status: 'closed' }; },
                            errorCb: (e) => { window.__doubaoVerifyResult = { status: 'error', message: String((e && e.message) || e) }; }
                          }
                        });
                        return true;
                      } catch (e) {
                        window.__doubaoVerifyResult = { status: 'error', message: String((e && e.message) || e) };
                        return false;
                      }
                    }
                    """,
                    sdk_vd,
                )
                if rendered:
                    frame = _find_captcha_frame(page, 10.0)
                else:
                    result = page.evaluate("() => window.__doubaoVerifyResult || null")
                    logger.warning("[doubao_captcha] verifySDK.autoRender 渲染失败: %s", result)
        # 页面自然弹窗兜底:调用方要求探测消息,或收到风控头但 SDK 参数渲染不出验证码时,
        # 发一条探测消息把真实风控弹窗引出来;例行巡检(无头参数且未要求触发)不打扰账号。
        if frame is None and (trigger_message or verify_data):
            triggered = _trigger_chat_message(page)
            logger.warning("[doubao_captcha] 触发聊天消息返回 triggered=%s", triggered)
            if triggered:
                frame = _find_captcha_frame(page, 15.0)
                logger.warning(
                    "[doubao_captcha] 触发后查找验证码 frame=%s",
                    bool(frame),
                )
            if frame is None:
                return {
                    "ok": False,
                    "status": "no_captcha",
                    "detail": (
                        f"未出现滑块验证码(可能当前无需验证、页面未登录或验证类型不是滑块 code={sdk_code})"
                    ),
                    "attempts": 0,
                }
        if frame is None:
            return {
                "ok": False,
                "status": "not_found",
                "detail": "等待验证码弹窗超时",
                "attempts": 0,
            }
        remain = max(5.0, deadline - time.monotonic())
        out = solve_slider_captcha(
            page,
            timeout_s=min(max(remain, 8.0), 55.0),
            vision_ask=vision_ask,
        )
        if out.get("ok"):
            # 等 SDK 成功回调/服务端落状态
            page.wait_for_timeout(1000)
            try:
                sdk_state = page.evaluate("() => window.__doubaoVerifyResult || null")
                if isinstance(sdk_state, dict):
                    if sdk_state.get("status") in ("error", "closed"):
                        out = {
                            **out,
                            "ok": sdk_state.get("status") == "success",
                            "status": str(sdk_state.get("status")),
                            "detail": str(sdk_state.get("message") or out.get("detail") or ""),
                        }
                    elif sdk_state.get("status") == "success":
                        headers = sdk_state.get("headers")
                        if isinstance(headers, dict) and headers:
                            out = {**out, "verifyHeaders": headers}
            except Exception:  # noqa: BLE001
                pass
        return out
    except Exception as exc:  # noqa: BLE001
        logger.warning("[doubao_captcha] 处理异常: %s", exc)
        return {
            "ok": False,
            "status": "error",
            "detail": f"{type(exc).__name__}: {exc}"[:240],
            "attempts": 0,
        }
    finally:
        if page is not None:
            try:
                page.remove_listener("close", _on_page_close)
            except Exception:  # noqa: BLE001
                pass
        if ctx is not None:
            if cookie_trace is not None:
                try:
                    cookie_trace["after"] = ctx.cookies()
                except Exception:  # noqa: BLE001
                    cookie_trace["after"] = []
            try:
                ctx.close()
            except Exception:  # noqa: BLE001
                pass


async def _run_verify_via_browser_hub(
    cookie_header: str,
    *,
    verify_data: str | None = None,
    trigger_message: bool = False,
    timeout: float = 90.0,
    cookie_trace: dict[str, Any] | None = None,
) -> dict[str, Any]:
    """经 browser_hub 的常驻 Playwright 连接与专用线程执行验证,避免反复 connect_over_cdp 卡死。"""
    import asyncio

    from app.services.browser_hub import hub

    main_loop = asyncio.get_running_loop()

    def _ask_vision(image_b64: str, task: str, timeout_s: float) -> dict[str, Any]:
        """在服务主事件循环里复用既有 vision_analyze(免费视觉模型),避免占用浏览器专用线程事件循环。"""
        from app.services.mcp_server import _tool_vision_analyze

        async def _go() -> dict[str, Any]:
            return await asyncio.wait_for(
                _tool_vision_analyze({"image_base64": image_b64, "task": task}),
                timeout=max(5.0, float(timeout_s)),
            )

        fut = asyncio.run_coroutine_threadsafe(_go(), main_loop)
        try:
            return fut.result(timeout=max(6.0, float(timeout_s)) + 4.0)
        except Exception as exc:  # noqa: BLE001
            fut.cancel()
            return {"ok": False, "error": f"{type(exc).__name__}: {exc}"[:240]}

    return await hub.run_owned_browser(
        lambda browser: _do_verify_on_browser(
            browser,
            cookie_header,
            verify_data=verify_data,
            trigger_message=trigger_message,
            timeout=timeout,
            cookie_trace=cookie_trace,
            vision_ask=_ask_vision,
        )
    )


async def ensure_doubao_verified(
    pool_account_id: str,
    *,
    verify_data: str | None = None,
    trigger_message: bool = False,
    timeout: float = 90.0,
) -> dict[str, Any]:
    """加载号池豆包账号的 cookie,到项目自有浏览器里自动完成一次滑块验证。

    单账号并发合并:同一账号同时只跑一次验证,后续调用共享结果。
    """
    from app.services import checkin_store

    pool = await checkin_store.get_shared_pool()
    async with pool.acquire() as conn:
        row = await conn.fetchrow(
            """
            SELECT id, uid, provider_code, cookies_enc, cred_version
            FROM ai_relay_account_pool
            WHERE id::text = $1 AND provider_code = 'doubao'
            """,
            str(pool_account_id),
        )
    if row is None:
        return {
            "ok": False,
            "status": "account_not_found",
            "detail": f"豆包号池账号不存在: {pool_account_id}",
            "attempts": 0,
        }
    try:
        cookies_raw = checkin_store._relay_decrypt(row["cookies_enc"]) if row["cookies_enc"] else ""
        cookies_obj = json.loads(cookies_raw) if cookies_raw else []
    except Exception as exc:  # noqa: BLE001
        return {
            "ok": False,
            "status": "credential_error",
            "detail": f"豆包 cookie 解密失败: {exc}",
            "attempts": 0,
        }
    parts: list[str] = []
    if isinstance(cookies_obj, list):
        for item in cookies_obj:
            if isinstance(item, dict):
                name, val = item.get("name"), item.get("value")
                if isinstance(name, str) and name and isinstance(val, str):
                    parts.append(f"{name}={val}")
    elif isinstance(cookies_obj, str):
        parts.append(cookies_obj.strip().rstrip(";"))
    cookie_header = "; ".join(p for p in parts if p)
    if not cookie_header:
        return {
            "ok": False,
            "status": "no_cookie",
            "detail": "豆包账号 cookie 为空,无法进行网页验证",
            "attempts": 0,
        }
    vd = coerce_verify_data(verify_data)
    if vd:
        # 记录 verify_scene/code 便于排障,不打印敏感值
        try:
            parsed = json.loads(vd)
            logger.info(
                "[doubao_captcha] 收到 verify_data account=%s code=%s scene=%s",
                pool_account_id,
                parsed.get("code") if isinstance(parsed, dict) else None,
                parsed.get("verify_scene") if isinstance(parsed, dict) else None,
            )
        except Exception:  # noqa: BLE001
            pass
    logger.info(
        "[doubao_captcha] 开始自动验证 account=%s 有头参数=%s 触发消息=%s",
        pool_account_id,
        bool(vd),
        bool(trigger_message),
    )
    cookie_trace: dict[str, Any] = {}
    # 总时限含自有浏览器专用线程排队:接口/API 派发等待有上限,不能无限挂住。
    # 未开始执行的任务被取消后会直接从队列移除;已开始的由函数内部 deadline 自然收尾。
    try:
        out = await asyncio.wait_for(
            _run_verify_via_browser_hub(
                cookie_header,
                verify_data=vd,
                trigger_message=trigger_message,
                timeout=timeout,
                cookie_trace=cookie_trace,
            ),
            timeout=min(95.0, max(15.0, float(timeout)) + 5.0),
        )
    except TimeoutError:
        out = {
            "ok": False,
            "status": "timeout",
            "detail": "浏览器验证等待超时(验证专用线程排队或页面操作超过时限),可稍后重试",
            "attempts": 0,
        }
    if isinstance(cookies_obj, list):
        merged, changed, added = _merge_doubao_cookie_jar(
            cookies_obj,
            cookie_trace.get("before") or [],
            cookie_trace.get("after") or [],
        )
        if changed or added:
            ok_persist = await _persist_doubao_cookies(
                str(pool_account_id), int(row["cred_version"] or 0), merged
            )
            out = {
                **out,
                "cookieSync": {
                    "changed": changed,
                    "added": added,
                    "persisted": ok_persist,
                },
            }
    logger.info(
        "[doubao_captcha] 自动验证结束 account=%s ok=%s status=%s detail=%s",
        pool_account_id,
        out.get("ok"),
        out.get("status"),
        str(out.get("detail") or "")[:160],
    )
    return out
