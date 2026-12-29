// 生成桌面端「打开方式」逐格式图标：品牌黑卡 + 原 Logo 重排 + 右下角标。
// 单一真相源：扩展名清单直接读取 apps/desktop/src-tauri/src/lib.rs 的 DOCUMENT_EXTS / MEDIA_EXTS。
// 用法：node scripts/generate-desktop-file-icons.mjs
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import sharp from 'sharp'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')
const LIB_RS = join(ROOT, 'apps/desktop/src-tauri/src/lib.rs')
const BASE_ICON = join(ROOT, 'apps/desktop/src-tauri/icons/icon.png')
const OUT_DIR = join(ROOT, 'apps/desktop/src-tauri/resources/file-icons')

function extsOf(source, name) {
  const block = source.match(new RegExp(`const ${name}: &\\[&str\\] = &\\[([\\s\\S]*?)\\];`))?.[1]
  if (!block) throw new Error(`lib.rs 缺少 ${name}`)
  return [...block.matchAll(/"(\.[\w-]+)"/g)].map((m) => m[1])
}

function icoFromPngs(entries) {
  const header = Buffer.alloc(6)
  header.writeUInt16LE(0, 0)
  header.writeUInt16LE(1, 2)
  header.writeUInt16LE(entries.length, 4)
  const dir = Buffer.alloc(16 * entries.length)
  let offset = 6 + dir.length
  entries.forEach(({ size, png }, i) => {
    const base = i * 16
    dir[base] = size >= 256 ? 0 : size
    dir[base + 1] = size >= 256 ? 0 : size
    dir[base + 2] = 0
    dir[base + 3] = 0
    dir.writeUInt16LE(1, base + 4)
    dir.writeUInt16LE(32, base + 6)
    dir.writeUInt32LE(png.length, base + 8)
    dir.writeUInt32LE(offset, base + 12)
    offset += png.length
  })
  return Buffer.concat([header, dir, ...entries.map((e) => e.png)])
}

// 256 大图按 256 坐标系设计；48/32/16 单独排版，避免等比缩小后角标文字不可读。
const SMALL = {
  48: { margin: 1, radius: 11, logo: 38, lx: 3, ly: 0, bx: 16.5, by: 30.5, bw: 29.5, bh: 14.5, br: 4, fs: 8.5, ls: -0.35 },
  32: { margin: 1, radius: 7.5, logo: 27, lx: 1.5, ly: 0, bx: 10.5, by: 20.5, bw: 20.5, bh: 10.5, br: 2.8, fs: 5.9, ls: -0.25 },
  16: { margin: 0.5, radius: 4, logo: 13, lx: 1.5, ly: 0, bx: 7.5, by: 10.5, bw: 8, bh: 5, br: 1.4, fs: 0, ls: 0 },
}

async function renderIcon(size, label) {
  const p = SMALL[size] || {
    margin: 6,
    radius: 58,
    logo: 200,
    lx: 28,
    ly: 4,
    bx: 116,
    by: 172,
    bw: 120,
    bh: 54,
    br: 14,
    fs: label.length >= 4 ? 27 : 30,
    ls: -0.5,
    view: 256,
  }
  const vb = p.view || size
  const card = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${vb}" height="${vb}" viewBox="0 0 ${vb} ${vb}">
    <rect x="${p.margin}" y="${p.margin}" width="${vb - p.margin * 2}" height="${vb - p.margin * 2}" rx="${p.radius}" fill="#000000"/>
    <rect x="${p.margin + 1.4}" y="${p.margin + 1.4}" width="${vb - p.margin * 2 - 2.8}" height="${vb - p.margin * 2 - 2.8}" rx="${Math.max(0, p.radius - 1.4)}" fill="none" stroke="#2B2F3A" stroke-width="${Math.max(0.6, vb * 0.0058)}"/>
  </svg>`)
  const logoSize = Math.max(1, Math.round(p.logo * size / vb))
  const logoLeft = Math.round(p.lx * size / vb)
  const logoTop = Math.round(p.ly * size / vb)
  const logo = await sharp(BASE_ICON).resize(logoSize, logoSize).png().toBuffer()
  const textY = p.by + p.bh / 2 + p.fs * 0.35
  const text = p.fs > 0
    ? `<text x="${p.bx + p.bw / 2}" y="${textY.toFixed(2)}" text-anchor="middle" font-family="Arial, Helvetica, sans-serif" font-weight="700" font-size="${p.fs}" letter-spacing="${p.ls}" fill="#08090C">${label}</text>`
    : ''
  const badge = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${vb}" height="${vb}" viewBox="0 0 ${vb} ${vb}">
    <rect x="${p.bx}" y="${p.by}" width="${p.bw}" height="${p.bh}" rx="${p.br}" fill="#FFFFFF"/>
    ${text}
  </svg>`)
  const badgeLayer = await sharp(badge).resize(size, size).png().toBuffer()
  return sharp(card)
    .composite([
      { input: logo, left: logoLeft, top: logoTop },
      { input: badgeLayer, left: 0, top: 0 },
    ])
    .png({ compressionLevel: 9, palette: true })
    .toBuffer()
}

const libSource = readFileSync(LIB_RS, 'utf8')
const exts = [...new Set([...extsOf(libSource, 'DOCUMENT_EXTS'), ...extsOf(libSource, 'MEDIA_EXTS')])]
mkdirSync(OUT_DIR, { recursive: true })
const sizes = [16, 32, 48, 256]
for (const ext of exts) {
  const label = ext.slice(1).toUpperCase().slice(0, 4)
  const entries = []
  for (const size of sizes) {
    entries.push({ size, png: await renderIcon(size, label) })
  }
  writeFileSync(join(OUT_DIR, `${ext}.ico`), icoFromPngs(entries))
}
console.log(`已生成 ${exts.length} 个逐格式图标 -> ${OUT_DIR}`)
