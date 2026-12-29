# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import base64
import json
import random

import cv2
import numpy as np
from PIL import Image

from app.services.doubao_captcha import (
    _merge_doubao_cookie_jar,
    _resolve_captcha_png,
    _sdk_verify_data,
    build_drag_points,
    build_semantic_sheet,
    coerce_verify_data,
    compute_drag_distance,
    locate_slider_target,
    parse_semantic_selection,
)


def _star_mask(size: int, points: int = 6, rotate: float = 0.0) -> np.ndarray:
    mask = np.zeros((size, size), dtype=np.uint8)
    cx = cy = size // 2
    outer = size * 0.42
    inner = size * 0.2
    pts = []
    for i in range(points * 2):
        ang = rotate + i * np.pi / points
        r = outer if i % 2 == 0 else inner
        pts.append([int(cx + r * np.cos(ang)), int(cy + r * np.sin(ang))])
    cv2.fillPoly(mask, [np.array(pts, dtype=np.int32)], 255)
    return mask


def _png_bytes(arr: np.ndarray) -> bytes:
    from io import BytesIO

    buf = BytesIO()
    Image.fromarray(arr).save(buf, format="PNG")
    return buf.getvalue()


def _make_case():
    rng = np.random.default_rng(7)
    w, h = 680, 424
    # 明亮渐变背景 + 纹理,模拟真实风景
    yy, xx = np.mgrid[0:h, 0:w]
    bg = np.stack(
        [
            (120 + 80 * xx / w + rng.normal(0, 5, (h, w))).clip(0, 255),
            (150 + 60 * yy / h + rng.normal(0, 5, (h, w))).clip(0, 255),
            (190 - 40 * xx / w + rng.normal(0, 5, (h, w))).clip(0, 255),
        ],
        axis=-1,
    ).astype(np.uint8)
    mask = _star_mask(120, points=6)
    # 干扰缺口:同样形状但缩小并旋转
    decoy = cv2.resize(_star_mask(120, points=6, rotate=0.35), (88, 88))
    dx, dy = 170, 150
    roi = bg[dy : dy + 88, dx : dx + 88].astype(np.float32)
    a = (decoy.astype(np.float32) / 255.0 * 0.55)[..., None]
    bg[dy : dy + 88, dx : dx + 88] = (roi * (1 - a)).astype(np.uint8)
    # 目标缺口:半透明黑影
    tx, ty = 396, 138
    roi = bg[ty : ty + 120, tx : tx + 120].astype(np.float32)
    a2 = (mask.astype(np.float32) / 255.0 * 0.6)[..., None]
    bg[ty : ty + 120, tx : tx + 120] = (roi * (1 - a2)).astype(np.uint8)
    # 滑块 PNG:带纹理的滑块主体 + 透明底
    yy2, xx2 = np.mgrid[0:120, 0:120]
    tex = np.stack(
        [
            (100 + xx2).astype(np.uint8),
            (120 + yy2).astype(np.uint8),
            np.full((120, 120), 170, dtype=np.uint8),
        ],
        axis=-1,
    )
    piece = np.zeros((120, 120, 4), dtype=np.uint8)
    piece[..., :3] = tex
    piece[..., 3] = mask
    return _png_bytes(bg), _png_bytes(piece), tx, ty


def test_locate_slider_target_finds_target_over_decoy():
    bg, piece, tx, ty = _make_case()
    out = locate_slider_target(bg, piece, piece_size=(120, 120), top_hint=ty)
    assert abs(out["x"] - tx) <= 3, out
    assert abs(out["y"] - ty) <= 3, out
    assert out["score"] > 0.16


def test_compute_drag_distance_scales_to_css():
    # 背景自然 680px,渲染 340px;缺口在 396px → CSS 198;滑块当前 left 0 → 198
    assert compute_drag_distance(
        match_x=396, bg_natural_width=680, bg_css_width=340, piece_css_left_rel_bg=0
    ) == 198.0
    assert compute_drag_distance(
        match_x=396, bg_natural_width=680, bg_css_width=340, piece_css_left_rel_bg=20
    ) == 178.0


def test_drag_points_end_near_distance():
    pts = build_drag_points(100.0, 50.0, 180.0, rng=random.Random(1))
    assert len(pts) >= 16
    assert pts[-1][0] == 100.0 + 180.0 * (1.0 - 0.004 * 0) or abs(pts[-1][0] - 280.0) < 2.0
    xs = [p[0] for p in pts]
    assert max(xs) >= 275.0


def test_coerce_verify_data_base64_json():
    raw = base64.b64encode(json.dumps({"code": 10000, "fp": "x"}).encode()).decode()
    out = coerce_verify_data(raw)
    assert json.loads(out)["code"] == 10000
    assert coerce_verify_data("") is None
    assert coerce_verify_data(None) is None


def test_sdk_verify_data_accepts_captcha_code_and_rejects_bdturing_params():
    valid, code = _sdk_verify_data(json.dumps({"code": 10000, "fp": "x"}))
    assert code == 10000
    assert json.loads(valid)["fp"] == "x"

    b64 = base64.b64encode(
        json.dumps({"code": "10000", "verify_scene": "captcha"}).encode()
    ).decode()
    from_b64, b64_code = _sdk_verify_data(b64)
    assert b64_code == 10000 and json.loads(from_b64)["code"] == "10000"

    raw_params = base64.b64encode(json.dumps({"fp": "x", "detail": "d"}).encode()).decode()
    no_sdk, no_code = _sdk_verify_data(raw_params)
    assert no_sdk is None and no_code is None

    other, other_code = _sdk_verify_data(json.dumps({"code": 20000}))
    assert other is not None and other_code == 20000


def test_resolve_captcha_png_falls_back_to_page_request():
    body = b"fake-png-bytes"

    class FakeResponse:
        ok = True

        def body(self):
            return body

    class FakeRequest:
        def __init__(self):
            self.urls = []

        def get(self, url, timeout=0):
            self.urls.append((url, timeout))
            return FakeResponse()

    class FakePage:
        def __init__(self):
            self.request = FakeRequest()

    page = FakePage()
    assert _resolve_captcha_png(page, {"bgSrc": "https://cdn/bg.png"}, "bg") == body
    assert page.request.urls == [("https://cdn/bg.png", 10_000)]

    png = _png_bytes(np.zeros((4, 4, 4), dtype=np.uint8))
    data_url = "data:image/png;base64," + base64.b64encode(png).decode()
    assert _resolve_captcha_png(page, {"bgPng": data_url}, "bg") == png


def test_merge_doubao_cookie_jar_updates_rotated_and_adds_new_only():
    original = [
        {"host": ".doubao.com", "name": "sessionid", "value": "old"},
        {"host": ".doubao.com", "name": "ttwid", "value": "same"},
    ]
    before = [
        {"name": "sessionid", "value": "other", "domain": ".doubao.com"},
        {"name": "user_tab_cookie", "value": "keep", "domain": ".doubao.com"},
    ]
    after = [
        {"name": "sessionid", "value": "new", "domain": ".doubao.com"},
        {"name": "ttwid", "value": "same", "domain": ".doubao.com"},
        {"name": "fresh_ticket", "value": "abc", "domain": ".doubao.com"},
        {"name": "user_tab_cookie", "value": "tampered", "domain": ".doubao.com"},
        {"name": "other_site", "value": "x", "domain": ".example.com"},
    ]
    merged, changed, added = _merge_doubao_cookie_jar(original, before, after)
    by_name = {item["name"]: item for item in merged}
    assert changed == 1 and added == 1
    assert by_name["sessionid"]["value"] == "new"
    assert by_name["fresh_ticket"] == {
        "name": "fresh_ticket",
        "value": "abc",
        "host": ".doubao.com",
    }
    assert "user_tab_cookie" not in by_name
    assert "other_site" not in by_name


def test_parse_semantic_selection_takes_last_valid_json_array():
    text = "1号是床，2号是椅子...\n示例格式 [1,2,3]\n最终答案：[1, 2, 6, 7, 8, 9]"
    assert parse_semantic_selection(text) == [1, 2, 6, 7, 8, 9]
    # 去重、过滤越界编号、拒绝说明文字数组
    assert parse_semantic_selection("答案：[9, 9, 0, 10, 3]") == [3, 9]
    assert parse_semantic_selection("答案：符合的是 1、4、5") == [1, 4, 5]
    assert parse_semantic_selection("没有任何可用数组") == []


def test_build_semantic_sheet_is_722px_grid():
    tiles = []
    for i in range(9):
        arr = np.full((32, 32, 3), (i * 25) % 255, dtype=np.uint8)
        tiles.append(_png_bytes(arr))
    png = build_semantic_sheet(tiles)
    img = Image.open(__import__("io").BytesIO(png))
    assert img.size == (722, 722)
    assert img.format == "PNG"