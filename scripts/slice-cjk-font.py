#!/usr/bin/env python3
# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""把「一面一个文件」的中文字体切成按用字频率排序的分片(unicode-range 驱动)。

立因(2026-12-14 实测):切页时最大单项是字体 —— `HarmonyOS_SansSC_Regular.gb2312-l12.woff2`
988KB + `Medium.gb2312-l1.woff2` 282KB,合计 1,270KB,占路由切换新增下载量的 73%。
原因是正文字体家族(HarmonyOS Sans SC)三个字重都是**单面单文件、无 unicode-range**,
页面上只要出现一个汉字,浏览器就必须整份下载。

做法:同一份源文件按「本项目真实用字频率」切成 N 片,每片保留 unicode-range 声明。
浏览器只下载页面真正用到的汉字所在的分片(Chrome 对 @font-face + unicode-range 的标准行为),
字形与源文件逐字一致(切片只是取子集,不重绘、不改字重),因此不会出现「同一行两种字面」。

输入:apps/web/public/fonts/HarmonyOS_Sans_SC{,_Light,_Medium,_Bold}.ttf(官方完整字库,29063 码位/20902 汉字,不删)
输出:
  apps/web/public/fonts/slices/<Weight>-NN.woff2      分片(仅新增,不动原文件)
  apps/web/app/font-slices.css                        分片 @font-face 声明(由 layout.tsx 引入)
  scripts/data/font-slices-manifest.json              逐片码位数/体积/覆盖率对账件

用法:python scripts/slice-cjk-font.py [--dry]
"""
from __future__ import annotations

import json
import subprocess
import sys
from collections import Counter
from pathlib import Path

from fontTools.ttLib import TTFont

ROOT = Path(__file__).resolve().parent.parent
WEB = ROOT / "apps" / "web"
FONTS = WEB / "public" / "fonts"
OUT_DIR = FONTS / "slices"
CSS_PATH = WEB / "app" / "font-slices.css"
MANIFEST_PATH = ROOT / "scripts" / "data" / "font-slices-manifest.json"
PYFTSUBSET = Path(sys.executable).parent / "pyftsubset.exe"

# 字重面 → 源 TTF 文件名。直接切完整 TTF：fontTools 读取 29k 码位的 WOFF2 解压极慢(单次实测 90s)，
# TTF 原始轮廓同源且可秒级切片；线上原始 WOFF2 与完整 TTF 同源同步发布。1500/900 不在全站常用档,不为它们付体积。
FACES = [
    ("Light", "HarmonyOS_Sans_SC_Light.ttf", "300"),
    ("Regular", "HarmonyOS_Sans_SC.ttf", "400"),
    ("Medium", "HarmonyOS_Sans_SC_Medium.ttf", "500"),
    ("Bold", "HarmonyOS_Sans_SC_Bold.ttf", "600 800"),
]

# 分片规模:前几片覆盖高频字,后面几何增长 —— 常用页只落在前 3~5 片。
SLICE_SIZES = [260, 330, 420, 540, 690, 880, 1120, 1430, 1820, 2320, 2960, 3800]

# 第 0 片(永远下载)必须钉住「非汉字但每页都有」的码位:数字、拉丁、标点、全角形式。
# 立因:这些字符在语料里出现频次也高,若按频率排进第 5、6 片,那么任何一页只要出现
# 一个数字就得额外拉一片 100KB;更糟的是漏掉全角标点(，。：)会让标点掉回系统字体,
# 出现「汉字是 HarmonyOS、标点是别的字体」的混排。所以它们不进频率排序,固定在第 0 片。
BASE_RANGES = [
    (0x0020, 0x007E),  # 基本拉丁 + 数字 + 半角标点
    (0x00A0, 0x00FF),  # 拉丁补充(·°×÷ 等)
    (0x2000, 0x206F),  # 通用标点(—…“”‘’•)
    (0x20A0, 0x20CF),  # 货币符号(￥€$)
    (0x3000, 0x303F),  # 中文标点(。、《》「」)
    (0xFE10, 0xFE1F),  # 竖排标点
    (0xFE30, 0xFE4F),  # 兼容形式(︿﹀)
    (0xFF00, 0xFF65),  # 全角 ASCII(，：；！？（）)
]

CORPUS_GLOBS = [
    "apps/web/src/**/*.ts",
    "apps/web/src/**/*.tsx",
    "apps/web/app/**/*.ts",
    "apps/web/app/**/*.tsx",
    "apps/web/app/**/*.css",
    "packages/*/src/**/*.ts",
    "packages/*/src/**/*.tsx",
]
SKIP_PARTS = {"node_modules", "dist", ".next", "build", ".turbo"}


def is_cjk(ch: str) -> bool:
    cp = ord(ch)
    return 0x3400 <= cp <= 0x4DBF or 0x4E00 <= cp <= 0x9FFF or 0xF900 <= cp <= 0xFAFF


def corpus_frequency() -> Counter:
    freq: Counter = Counter()
    files = 0
    for pattern in CORPUS_GLOBS:
        for path in ROOT.glob(pattern):
            if any(part in SKIP_PARTS for part in path.parts):
                continue
            try:
                text = path.read_text(encoding="utf-8", errors="ignore")
            except OSError:
                continue
            files += 1
            for ch in text:
                if is_cjk(ch):
                    freq[ch] += 1
    print(f"语料:{files} 个文件,命中汉字 {len(freq)} 个")
    return freq


def face_chars(src: Path) -> set[str]:
    font = TTFont(str(src), lazy=True)
    cmap = font.getBestCmap()
    chars = {chr(cp) for cp in cmap if 0x20 <= cp <= 0xFFFF}
    font.close()
    return chars


def plan_slices(chars: set[str], freq: Counter) -> list[list[str]]:
    base = sorted(
        (c for c in chars if any(lo <= ord(c) <= hi for lo, hi in BASE_RANGES)),
        key=ord,
    )
    rest = sorted(
        (c for c in chars if not any(lo <= ord(c) <= hi for lo, hi in BASE_RANGES)),
        key=lambda c: (-freq.get(c, 0), ord(c)),
    )
    slices: list[list[str]] = [base]
    i = 0
    si = 0
    while i < len(rest):
        size = SLICE_SIZES[min(si, len(SLICE_SIZES) - 1)]
        slices.append(rest[i : i + size])
        i += size
        si += 1
    # 尾片过碎(不足 150 字)并回前一片,避免为一页尾部几十个字多付一次往返。
    if len(slices) > 2 and len(slices[-1]) < 150:
        slices[-2].extend(slices.pop())
    return slices


def to_unicode_ranges(chars: list[str]) -> str:
    cps = sorted(ord(c) for c in chars)
    parts: list[str] = []
    start = prev = cps[0]
    for cp in cps[1:]:
        if cp == prev + 1:
            prev = cp
            continue
        parts.append(f"U+{start:X}" if start == prev else f"U+{start:X}-{prev:X}")
        start = prev = cp
    parts.append(f"U+{start:X}" if start == prev else f"U+{start:X}-{prev:X}")
    return ", ".join(parts)


def main() -> int:
    dry = "--dry" in sys.argv
    if not PYFTSUBSET.exists():
        print(f"pyftsubset 不在预期位置:{PYFTSUBSET}")
        return 1
    freq = corpus_frequency()
    OUT_DIR.mkdir(parents=True, exist_ok=True)

    manifest: dict = {"generated_at": None, "slice_sizes": SLICE_SIZES, "faces": {}}
    css_blocks: list[str] = [
        "/* 自动生成:python scripts/slice-cjk-font.py —— 勿手改。",
        " * 立因:正文字体单面单文件 988KB,任意一个汉字就整份下载;切片后按 unicode-range 只取用到的片。",
        " * 第 0 片钉住数字/拉丁/中文标点(每页都下载),第 1 片起按本项目真实用字频率排,常用页只落前 3~5 片。",
        " * 字形与源文件逐字一致(子集,不重绘),故不会出现同页两种字面。 */",
    ]

    for name, src_name, css_weight in FACES:
        src = FONTS / src_name
        if not src.exists():
            print(f"缺源文件:{src}")
            return 1
        chars = face_chars(src)
        slices = plan_slices(chars, freq)
        total = 0
        entries = []
        covered: set[str] = set()
        for idx, chunk in enumerate(slices, start=0):
            dst = OUT_DIR / f"HarmonyOS_SansSC_{name}-{idx:02d}.woff2"
            unicodes = ",".join(f"U+{ord(c):04X}" for c in chunk)
            cmd = [
                str(PYFTSUBSET),
                str(src),
                f"--output-file={dst}",
                "--flavor=woff2",
                f"--unicodes={unicodes}",
                # 只保留 kern：完整字库上 --layout-features=* 的闭包会拖到分钟级/片；
                # 汉字无连字需求，kern 保留西文/数字字距，3500 字实测 3.6s/片。
                "--layout-features=kern",
                "--name-IDs=1,2,3,4,6",
                "--notdef-glyph",
                "--notdef-outline",
                "--recommended-glyphs",
                "--drop-tables+=DSIG",
            ]
            if dry:
                print("dry:", " ".join(cmd)[:120], "...")
            else:
                subprocess.run(cmd, check=True, stdout=subprocess.DEVNULL, stderr=subprocess.PIPE)
            size = dst.stat().st_size if dst.exists() else 0
            total += size
            covered |= set(chunk)
            entries.append({"index": idx, "file": dst.name, "chars": len(chunk), "bytes": size})
            css_blocks.append(
                "@font-face {\n"
                "  font-family: 'HarmonyOS Sans SC';\n"
                f"  font-weight: {css_weight};\n"
                "  font-style: normal;\n"
                "  font-display: swap;\n"
                f"  src: url('/fonts/slices/{dst.name}') format('woff2');\n"
                f"  unicode-range: {to_unicode_ranges(chunk)};\n"
                "}"
            )
        missing = chars - covered
        if missing:
            print(f"{name}: 覆盖缺口 {len(missing)} 个码位 —— 非零退出")
            return 1
        # 第 0 片必须自己带上每页都会用到的数字/拉丁/中文标点,否则会出现混排回退。
        must_have = [0x30, 0x41, 0xFF0C, 0x3002, 0x2014, 0xFF1A, 0xFF08, 0x201C, 0x2026]
        base_set = {ord(c) for c in slices[0]}
        lost = [hex(cp) for cp in must_have if cp not in base_set and chr(cp) in chars]
        if lost:
            print(f"{name}: 第 0 片缺必备码位 {lost} —— 非零退出")
            return 1
        src_kb = src.stat().st_size // 1024
        print(f"{name}: 源 {src_kb}KB → {len(slices)} 片合计 {total // 1024}KB,覆盖 {len(covered)} 码位(无缺口)")
        manifest["faces"][name] = {
            "src": src_name,
            "src_kb": src_kb,
            "css_weight": css_weight,
            "chars": len(chars),
            "slices": entries,
            "total_kb": total // 1024,
        }

    if not dry:
        CSS_PATH.write_text("\n".join(css_blocks) + "\n", encoding="utf-8")
        from datetime import datetime, timezone

        manifest["generated_at"] = datetime.now(timezone.utc).isoformat()
        MANIFEST_PATH.write_text(json.dumps(manifest, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
        print(f"写出 {CSS_PATH.relative_to(ROOT)} 与 {MANIFEST_PATH.relative_to(ROOT)}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
