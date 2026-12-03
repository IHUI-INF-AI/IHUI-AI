#!/usr/bin/env python
# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""生成感知层 OCR 体检夹具（合成图 + 真值）。

设计口径：
- 合成图只用来量「下限」，不代表真实拍照/扫描分布；
- 每个场景三档退化（干净 / 轻微旋转模糊 / 手机拍照式噪声+压缩），
  同一场景共用一份真值，便于算字符错误率；
- 只生成图片和 ground-truth.json，不写任何产品代码路径。

用法：
    apps/ai-service/.venv/Scripts/python.exe benchmarks/perception/gen_fixtures.py
"""

from __future__ import annotations

import json
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont

ROOT = Path(__file__).resolve().parent
IMG_DIR = ROOT / "fixtures" / "images"
GT_PATH = ROOT / "fixtures" / "ground-truth.json"

FONT_YAHEI = "C:/Windows/Fonts/msyh.ttc"
FONT_SIMSUN = "C:/Windows/Fonts/simsun.ttc"

# 场景定义：kind=prose 走整段字符错误率；kind=fields 走字段召回（表格类不按阅读顺序拼接）
SCENES = [
    {
        "id": "body-clean",
        "kind": "prose",
        "font": (FONT_YAHEI, 24),
        "size": (860, 520),
        "lines": [
            "吉林省爱智汇人工智能科技有限公司",
            "智能体平台三端统一交付说明",
            "本季度完成工具调用协议原生面改造",
            "支持函数调用、模型上下文协议与沙箱隔离",
            "所有判据均可复现并纳入自动门禁",
        ],
    },
    {
        "id": "small-print",
        "kind": "prose",
        "font": (FONT_SIMSUN, 15),
        "size": (620, 420),
        "lines": [
            "关于办公用品采购的补充通知",
            "各部门请于本周五前提交清单",
            "逾期未报视为无需求",
            "行政部统一汇总后报批",
            "联系人：综合办公室 李明",
            "二〇二六年十二月一日",
        ],
    },
    {
        "id": "invoice",
        "kind": "prose",
        "font": (FONT_YAHEI, 21),
        "size": (820, 560),
        "lines": [
            "电子发票（普通发票）",
            "发票号码：24312000000123456789",
            "开票日期：2026年12月01日",
            "购买方名称：吉林省爱智汇人工智能科技有限公司",
            "价税合计（小写）：¥1,299.00",
            "价税合计（大写）：壹仟贰佰玖拾玖元整",
        ],
        "table": True,
    },
    {
        "id": "mixed-en",
        "kind": "prose",
        "font": (FONT_YAHEI, 22),
        "size": (860, 460),
        "lines": [
            "IHUI AI Agent 3.0",
            "支持 Function Calling / MCP / RAG",
            "兼容 OpenAI、Anthropic、Gemini 三种协议",
            "单轮平均延迟低于 20 秒",
            "工具面共 159 枚，按意图检索后下发",
        ],
    },
    {
        "id": "score-table",
        "kind": "fields",
        "font": (FONT_YAHEI, 18),
        "size": (620, 360),
        "headers": ["姓名", "语文", "数学"],
        "rows": [["李明泽", "96", "98"], ["王小雨", "91", "94"]],
    },
]

VARIANTS = [
    {"id": "clean", "rotate": 0.0, "blur": 0.0, "noise": 0.0, "jpeg": 95, "shade": 0.0},
    {"id": "tilt", "rotate": 2.0, "blur": 0.6, "noise": 4.0, "jpeg": 88, "shade": 0.0},
    {"id": "photo", "rotate": -3.0, "blur": 1.0, "noise": 14.0, "jpeg": 62, "shade": 0.18},
]


def _font(path: str, size: int) -> ImageFont.FreeTypeFont:
    return ImageFont.truetype(path, size)


def _draw_prose(scene: dict) -> Image.Image:
    width, height = scene["size"]
    img = Image.new("RGB", (width, height), "white")
    draw = ImageDraw.Draw(img)
    font = _font(*scene["font"])
    y = 48
    for line in scene["lines"]:
        draw.text((48, y), line, font=font, fill=(20, 20, 20))
        y += font.size + 26
    if scene.get("table"):
        draw.rectangle([36, 30, width - 36, height - 30], outline=(90, 90, 90), width=2)
        draw.line([36, 92, width - 36, 92], fill=(120, 120, 120), width=1)
    return img


def _draw_fields(scene: dict) -> Image.Image:
    width, height = scene["size"]
    img = Image.new("RGB", (width, height), "white")
    draw = ImageDraw.Draw(img)
    font = _font(*scene["font"])
    col_w = (width - 80) // 3
    row_h = 64
    left, top = 40, 40
    for r in range(len(scene["rows"]) + 1):
        draw.line([left, top + r * row_h, left + col_w * 3, top + r * row_h], fill=(60, 60, 60), width=2)
    for c in range(4):
        draw.line([left + c * col_w, top, left + c * col_w, top + row_h * (len(scene["rows"]) + 1)], fill=(60, 60, 60), width=2)
    for c, text in enumerate(scene["headers"]):
        draw.text((left + c * col_w + 18, top + 18), text, font=font, fill=(20, 20, 20))
    for r, row in enumerate(scene["rows"], start=1):
        for c, text in enumerate(row):
            draw.text((left + c * col_w + 18, top + r * row_h + 18), text, font=font, fill=(20, 20, 20))
    return img


def _degrade(img: Image.Image, variant: dict) -> Image.Image:
    out = img
    if variant["shade"] > 0:
        arr = np.asarray(out).astype(np.float32)
        grad = np.linspace(1.0 - variant["shade"], 1.0, arr.shape[1], dtype=np.float32)
        arr = arr * grad[None, :, None]
        out = Image.fromarray(np.clip(arr, 0, 255).astype(np.uint8))
    if variant["rotate"]:
        out = out.rotate(variant["rotate"], expand=True, fillcolor=(255, 255, 255), resample=Image.BICUBIC)
    if variant["blur"] > 0:
        out = out.filter(ImageFilter.GaussianBlur(variant["blur"]))
    if variant["noise"] > 0:
        arr = np.asarray(out).astype(np.float32)
        rng = np.random.default_rng(20261201)
        arr = arr + rng.normal(0, variant["noise"], arr.shape)
        out = Image.fromarray(np.clip(arr, 0, 255).astype(np.uint8))
    return out


def _scene_text(scene: dict) -> str:
    if scene["kind"] == "prose":
        return "\n".join(scene["lines"])
    return "\n".join(scene["headers"] + [c for row in scene["rows"] for c in row])


def _scene_fields(scene: dict) -> list[str]:
    if scene["kind"] != "fields":
        return []
    return scene["headers"] + [c for row in scene["rows"] for c in row]


def main() -> int:
    IMG_DIR.mkdir(parents=True, exist_ok=True)
    records = []
    for scene in SCENES:
        base = _draw_prose(scene) if scene["kind"] == "prose" else _draw_fields(scene)
        for variant in VARIANTS:
            img = _degrade(base, variant)
            name = f"{scene['id']}__{variant['id']}.jpg"
            path = IMG_DIR / name
            img.convert("RGB").save(path, "JPEG", quality=int(variant["jpeg"]))
            records.append(
                {
                    "file": name,
                    "scene": scene["id"],
                    "variant": variant["id"],
                    "kind": scene["kind"],
                    "text": _scene_text(scene),
                    "fields": _scene_fields(scene),
                }
            )
            print(f"[fixture] {name} {img.width}x{img.height}")
    GT_PATH.write_text(json.dumps({"generatedAt": "2026-12-01", "images": records}, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"[fixture] 共 {len(records)} 张，真值 {GT_PATH}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
