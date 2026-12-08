#!/usr/bin/env python
# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""生成「真版式发票」夹具：按增值税电子普通发票的版面画，而不是把字段当散文排。

为什么要单独一套：`gen_fixtures.py` 里的 invoice 场景是 6 行散文，
量不出「表格列被读成一行」「标签与值分家」这类真问题。这套按票样画格子、画表格，
再用同一套三档退化（干净 / 旋转 / 拍照噪声）生成，真值同时给整段文本和字段清单。

用法：
    apps/ai-service/.venv/Scripts/python.exe benchmarks/perception/gen_invoice_fixtures.py
"""

from __future__ import annotations

import json
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont

ROOT = Path(__file__).resolve().parent
IMG_DIR = ROOT / "fixtures" / "images"
TRUTH_PATH = ROOT / "fixtures" / "invoice-truth.json"

FONT = "C:/Windows/Fonts/msyh.ttc"

INVOICE = {
    "no": "24312000000123456789",
    "date": "2026年12月03日",
    "buyer": "吉林省爱智汇人工智能科技有限公司",
    "buyer_tax": "91220100MA17Q4XL8K",
    "buyer_addr": "长春市朝阳区前进大街1244号",
    "item": "*信息技术服务*技术服务费",
    "spec": "—",
    "unit": "项",
    "qty": "1",
    "price": "1,299.00",
    "amount": "1,299.00",
    "rate": "6%",
    "tax": "77.94",
    "total_cn": "壹仟叁佰柒拾陆元玖角肆分",
    "total": "¥1,376.94",
    "seller": "长春市智汇云科技有限公司",
    "seller_tax": "91220101MA0Y3K7P2M",
    "seller_addr": "长春市南关区人民大街7088号",
    "bank": "中国银行长春分行 6217 8501 0000 1234 5",
    "remark": "智能体平台单机版部署服务费",
    "drawer": "李春川",
    "checker": "王小雨",
    "payee": "李春川",
}

VARIANTS = [
    {"id": "clean", "rotate": 0.0, "blur": 0.0, "noise": 0.0, "jpeg": 95, "shade": 0.0},
    {"id": "tilt", "rotate": 1.6, "blur": 0.6, "noise": 4.0, "jpeg": 88, "shade": 0.0},
    {"id": "photo", "rotate": -1.8, "blur": 1.1, "noise": 13.0, "jpeg": 62, "shade": 0.16},
]

W, H = 1600, 1040
M = 48
INK = (25, 25, 25)
LINE = (70, 70, 70)


def font(size: int) -> ImageFont.FreeTypeFont:
    return ImageFont.truetype(FONT, size)


def draw_label_value(draw, x, y, label, value, size=22, gap=8):
    f = font(size)
    draw.text((x, y), label, font=f, fill=INK)
    offset = draw.textlength(label, font=f) + gap
    draw.text((x + offset, y), value, font=f, fill=INK)
    return offset + draw.textlength(value, font=f)


def build() -> tuple[Image.Image, str, list[str]]:
    img = Image.new("RGB", (W, H), "white")
    d = ImageDraw.Draw(img)
    text_lines: list[str] = []

    title = "电子发票（普通发票）"
    d.text(((W - d.textlength(title, font=font(34))) / 2, M), title, font=font(34), fill=INK)
    text_lines.append(title)

    f18 = font(20)
    no_x = W - M - d.textlength(f"发票号码：{INVOICE['no']}", font=f18)
    d.text((no_x, M + 52), f"发票号码：{INVOICE['no']}", font=f18, fill=INK)
    text_lines.append(f"发票号码：{INVOICE['no']}")
    d.text((no_x, M + 84), f"开票日期：{INVOICE['date']}", font=f18, fill=INK)
    text_lines.append(f"开票日期：{INVOICE['date']}")

    # 购买方信息框
    top = M + 140
    box_h = 148
    d.rectangle([M, top, W - M, top + box_h], outline=LINE, width=2)
    d.text((M + 12, top + 16), "购", font=font(20), fill=INK)
    d.text((M + 12, top + 48), "买", font=font(20), fill=INK)
    d.text((M + 12, top + 80), "方", font=font(20), fill=INK)
    d.text((M + 12, top + 112), "信", font=font(20), fill=INK)
    d.text((M + 12, top + 144), "息", font=font(20), fill=INK)
    draw_label_value(d, M + 60, top + 14, "名称：", INVOICE["buyer"])
    text_lines.append(f"名称：{INVOICE['buyer']}")
    draw_label_value(d, M + 60, top + 50, "统一社会信用代码：", INVOICE["buyer_tax"])
    text_lines.append(f"统一社会信用代码：{INVOICE['buyer_tax']}")
    draw_label_value(d, M + 60, top + 86, "地址、电话：", INVOICE["buyer_addr"] + " 0431-88886666")
    text_lines.append(f"地址、电话：{INVOICE['buyer_addr']} 0431-88886666")
    draw_label_value(d, M + 60, top + 122, "开户行及账号：", INVOICE["bank"])
    text_lines.append(f"开户行及账号：{INVOICE['bank']}")

    # 明细表
    tbl_top = top + box_h
    head_h = 40
    row_h = 52
    cols = [330, 150, 90, 90, 190, 190, 150, 170]
    xs = [M]
    for width in cols:
        xs.append(xs[-1] + width)
    xs[-1] = W - M
    for y in [tbl_top, tbl_top + head_h, tbl_top + head_h + row_h]:
        d.line([M, y, W - M, y], fill=LINE, width=2)
    for x in xs:
        d.line([x, tbl_top, x, tbl_top + head_h + row_h], fill=LINE, width=2)
    headers = ["货物或应税劳务、服务名称", "规格型号", "单位", "数量", "单价", "金额", "税率/征收率", "税额"]
    f20 = font(20)
    for i, head in enumerate(headers):
        d.text((xs[i] + 8, tbl_top + 10), head, font=f20, fill=INK)
    text_lines.append(" ".join(headers))
    row = [INVOICE["item"], INVOICE["spec"], INVOICE["unit"], INVOICE["qty"], INVOICE["price"], INVOICE["amount"], INVOICE["rate"], INVOICE["tax"]]
    for i, cell in enumerate(row):
        d.text((xs[i] + 8, tbl_top + head_h + 14), cell, font=f20, fill=INK)
    text_lines.append(" ".join(row))

    # 合计行
    sum_top = tbl_top + head_h + row_h
    d.rectangle([M, sum_top, W - M, sum_top + 44], outline=LINE, width=2)
    d.text((M + 8, sum_top + 10), "合 计", font=f20, fill=INK)
    d.text((xs[5] + 8, sum_top + 10), INVOICE["amount"], font=f20, fill=INK)
    d.text((xs[7] + 8, sum_top + 10), INVOICE["tax"], font=f20, fill=INK)
    text_lines.append(f"合 计 {INVOICE['amount']} {INVOICE['tax']}")

    # 价税合计
    tot_top = sum_top + 44
    d.rectangle([M, tot_top, W - M, tot_top + 46], outline=LINE, width=2)
    draw_label_value(d, M + 8, tot_top + 11, "价税合计（大写）", INVOICE["total_cn"] + "    （小写）" + INVOICE["total"])
    text_lines.append(f"价税合计（大写）{INVOICE['total_cn']}（小写）{INVOICE['total']}")

    # 销售方信息框
    s_top = tot_top + 46
    s_h = 150
    d.rectangle([M, s_top, W - M, s_top + s_h], outline=LINE, width=2)
    for i, ch in enumerate("销售方信息"):
        d.text((M + 12, s_top + 10 + i * 22), ch, font=f20, fill=INK)
    draw_label_value(d, M + 60, s_top + 14, "名称：", INVOICE["seller"])
    text_lines.append(f"名称：{INVOICE['seller']}")
    draw_label_value(d, M + 60, s_top + 50, "统一社会信用代码：", INVOICE["seller_tax"])
    text_lines.append(f"统一社会信用代码：{INVOICE['seller_tax']}")
    draw_label_value(d, M + 60, s_top + 86, "地址、电话：", INVOICE["seller_addr"] + " 0431-85559999")
    text_lines.append(f"地址、电话：{INVOICE['seller_addr']} 0431-85559999")
    draw_label_value(d, M + 60, s_top + 122, "开户行及账号：", INVOICE["bank"])
    text_lines.append(f"开户行及账号：{INVOICE['bank']}")

    # 备注
    r_top = s_top + s_h
    d.rectangle([M, r_top, W - M, r_top + 44], outline=LINE, width=2)
    draw_label_value(d, M + 8, r_top + 10, "备注：", INVOICE["remark"])
    text_lines.append(f"备注：{INVOICE['remark']}")

    # 开票人/复核/收款人
    f_top = r_top + 44
    d.rectangle([M, f_top, W - M, f_top + 46], outline=LINE, width=2)
    draw_label_value(d, M + 8, f_top + 12, "开票人：", INVOICE["drawer"])
    text_lines.append(f"开票人：{INVOICE['drawer']}")
    draw_label_value(d, M + 320, f_top + 12, "复核：", INVOICE["checker"])
    text_lines.append(f"复核：{INVOICE['checker']}")
    draw_label_value(d, M + 620, f_top + 12, "收款人：", INVOICE["payee"])
    text_lines.append(f"收款人：{INVOICE['payee']}")

    fields = [
        INVOICE["no"],
        INVOICE["date"],
        INVOICE["buyer"],
        INVOICE["buyer_tax"],
        INVOICE["item"],
        INVOICE["amount"],
        INVOICE["tax"],
        INVOICE["total"],
        INVOICE["total_cn"],
        INVOICE["seller"],
        INVOICE["seller_tax"],
        INVOICE["drawer"],
    ]
    return img, "\n".join(text_lines), fields


def degrade(img: Image.Image, variant: dict) -> Image.Image:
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
        rng = np.random.default_rng(20261203)
        arr = arr + rng.normal(0, variant["noise"], arr.shape)
        out = Image.fromarray(np.clip(arr, 0, 255).astype(np.uint8))
    return out


def main() -> int:
    IMG_DIR.mkdir(parents=True, exist_ok=True)
    base, text, fields = build()
    records = []
    for variant in VARIANTS:
        img = degrade(base, variant)
        name = f"invoice-layout__{variant['id']}.jpg"
        img.convert("RGB").save(IMG_DIR / name, "JPEG", quality=int(variant["jpeg"]))
        records.append(
            {
                "file": name,
                "scene": "invoice-layout",
                "variant": variant["id"],
                "kind": "fields",
                "text": text,
                "fields": fields,
            }
        )
        print(f"[invoice] {name} {img.width}x{img.height}")
    TRUTH_PATH.write_text(
        json.dumps({"generatedAt": "2026-12-03", "images": records}, ensure_ascii=False, indent=2),
        encoding="utf-8",
    )
    print(f"[invoice] 共 {len(records)} 张，真值 {TRUTH_PATH}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
