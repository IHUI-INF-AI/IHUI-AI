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


def solve_slider_captcha(
    page: Any,
    *,
    timeout_s: float = 30.0,
    max_attempts: int = 2,
    min_score: float = 0.16,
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
        page.wait_for_timeout(1200)
        ok = page.evaluate(
            r"""
            () => {
              const isVisible = (el) => {
                const r = el.getBoundingClientRect();
                return r.width > 20 && r.height > 10 && r.bottom > 0 && r.top < window.innerHeight;
              };
              const cands = Array.from(document.querySelectorAll('textarea, [contenteditable="true"], [data-testid*="input"]'));
              const el = cands.find(isVisible);
              if (!el) return false;
              el.focus();
              const text = '你好';
              if (el.tagName === 'TEXTAREA' || el.tagName === 'INPUT') {
                const proto = el.tagName === 'TEXTAREA' ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
                const setter = Object.getOwnPropertyDescriptor(proto, 'value').set;
                setter.call(el, text);
                el.dispatchEvent(new Event('input', {bubbles: true}));
              } else {
                document.execCommand('insertText', false, text);
              }
              return true;
            }
            """
        )
        if not ok:
            return False
        page.wait_for_timeout(300)
        page.keyboard.press("Enter")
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
) -> dict[str, Any]:
    """在已连上的项目自有浏览器上执行一次豆包验证码处理(由 BrowserHub 专用线程复用长连接)。"""
    from app.services.own_browser import OwnBrowserUnavailable

    deadline = time.monotonic() + max(15.0, timeout)
    ctx = None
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
        page = ctx.new_page()
        page.set_default_timeout(12_000)
        page.goto("https://www.doubao.com/chat/", wait_until="domcontentloaded", timeout=35_000)
        page.wait_for_timeout(1500)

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
            if _trigger_chat_message(page):
                frame = _find_captcha_frame(page, 15.0)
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
        out = solve_slider_captcha(page, timeout_s=min(max(remain, 8.0), 35.0))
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

    return await hub.run_owned_browser(
        lambda browser: _do_verify_on_browser(
            browser,
            cookie_header,
            verify_data=verify_data,
            trigger_message=trigger_message,
            timeout=timeout,
            cookie_trace=cookie_trace,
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
    except asyncio.TimeoutError:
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
