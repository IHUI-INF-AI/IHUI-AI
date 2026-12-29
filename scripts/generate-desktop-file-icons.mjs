// 生成桌面端「打开方式」逐格式图标：主图标 + 右下角扩展名角标。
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

function badgeSvg(size, label) {
  const w = Math.round(size * 0.62)
  const h = Math.round(size * 0.42)
  const x = size - w - Math.max(1, Math.round(size * 0.02))
  const y = size - h - Math.max(1, Math.round(size * 0.02))
  const radius = Math.max(2, Math.round(size * 0.09))
  const fontSize = Math.max(5, Math.round(h * (label.length > 3 ? 0.52 : 0.66)))
  const stroke = Math.max(1, Math.round(size * 0.025))
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}">
    <rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${radius}" fill="#0f172a" stroke="#ffffff" stroke-width="${stroke}"/>
    <text x="${x + w / 2}" y="${y + h / 2 + fontSize * 0.36}" text-anchor="middle" font-family="Arial, Helvetica, sans-serif" font-weight="700" font-size="${fontSize}" fill="#ffffff">${label}</text>
  </svg>`
}

const libSource = readFileSync(LIB_RS, 'utf8')
const exts = [...new Set([...extsOf(libSource, 'DOCUMENT_EXTS'), ...extsOf(libSource, 'MEDIA_EXTS')])]
mkdirSync(OUT_DIR, { recursive: true })
const base = sharp(BASE_ICON).png()
const sizes = [16, 32, 48, 256]
for (const ext of exts) {
  const label = ext.slice(1).toUpperCase().slice(0, 4)
  const entries = []
  for (const size of sizes) {
    const resized = await base.clone().resize(size, size).toBuffer()
    const png = await sharp(resized)
      .composite([{ input: Buffer.from(badgeSvg(size, label)) }])
      .png({ compressionLevel: 9, palette: true })
      .toBuffer()
    entries.push({ size, png })
  }
  writeFileSync(join(OUT_DIR, `${ext}.ico`), icoFromPngs(entries))
}
console.log(`已生成 ${exts.length} 个逐格式图标 -> ${OUT_DIR}`)
