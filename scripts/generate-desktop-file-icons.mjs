// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// 生成桌面端「打开方式」逐格式图标：Z「透视键帽」——黑色金属外壳、斜顶放原 Logo、白色正面立面压印格式名。
// 单一真相源：扩展名清单直接读取 apps/desktop/src-tauri/src/lib.rs 的 DOCUMENT_EXTS / MEDIA_EXTS；
// 原 Logo 直接从 apps/desktop/src-tauri/icons/icon.png 提取，不另存第二份图源。
// 用法：node scripts/generate-desktop-file-icons.mjs
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import sharp from 'sharp'
import { outlineHarmonySvgText } from './lib/harmony-svg-text.mjs'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')
const LIB_RS = join(ROOT, 'apps/desktop/src-tauri/src/lib.rs')
const BASE_ICON = join(ROOT, 'apps/desktop/src-tauri/icons/icon.png')
const OUT_DIR =
  process.env.IHUI_FILE_ICON_OUT || join(ROOT, 'apps/desktop/src-tauri/resources/file-icons')
const SIZES = [16, 32, 48, 256]
const FONT = "'HarmonyOS Sans SC UI', 'HarmonyOS Sans SC', 'PingFang SC', 'Microsoft YaHei', sans-serif"
const TOP_PATH =
  'M 50 18 Q 128 12 206 18 Q 225 22 229 40 L 241 150 Q 243 170 224 176 Q 128 188 32 176 Q 13 170 15 150 L 27 40 Q 31 22 50 18 Z'

// 256 大图沿用选定的 Z 设计比例；48/32/16 分别放大白色立面上的字号，保证小尺寸也能读出格式名。
const LAYOUT = {
  256: { ss: 2, markW: 150, markCy: 94, baseline: 227, tracking: 0.4, fonts: [34, 31, 27, 23] },
  48: { ss: 4, markW: 150, markCy: 94, baseline: 227, tracking: 1.2, fonts: [54, 48, 42, 37] },
  32: { ss: 4, markW: 150, markCy: 94, baseline: 228, tracking: 1.2, fonts: [58, 52, 44, 38] },
}
// 16px 单独画一枚更厚的白色立面，并把文字收敛成 3 个字符（如 DOCX→DOC、WOFF2→WO2），否则 16px 下四个字母必糊成墨团。
const TOP_PATH_16 =
  'M 3.4 1.2 Q 8 0.8 12.6 1.2 Q 14.2 1.4 14.4 2.7 L 14.9 7.9 Q 15 9.2 13.6 9.5 Q 8 9.9 2.4 9.5 Q 1 9.2 1.1 7.9 L 1.6 2.7 Q 1.8 1.4 3.4 1.2 Z'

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

// 从原图标把发光 Logo 从黑底里分离成透明底图：按亮度反推透明度并反预乘颜色，保留原始渐变。
async function extractLogoMark() {
  const { data, info } = await sharp(BASE_ICON)
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true })
  const out = Buffer.alloc(info.width * info.height * 4)
  let minX = info.width
  let minY = info.height
  let maxX = 0
  let maxY = 0
  for (let y = 0; y < info.height; y++) {
    for (let x = 0; x < info.width; x++) {
      const i = (y * info.width + x) * 4
      const r = data[i]
      const g = data[i + 1]
      const b = data[i + 2]
      const a = data[i + 3]
      const m = Math.max(r, g, b)
      if (a > 10 && m > 25) {
        if (x < minX) minX = x
        if (x > maxX) maxX = x
        if (y < minY) minY = y
        if (y > maxY) maxY = y
      }
      const alpha = Math.min(1, m / 160)
      const inv = alpha > 0.02 && alpha < 1 ? 1 / alpha : 1
      out[i] = Math.min(255, Math.round(r * inv))
      out[i + 1] = Math.min(255, Math.round(g * inv))
      out[i + 2] = Math.min(255, Math.round(b * inv))
      out[i + 3] = Math.round(a * alpha)
    }
  }
  const margin = Math.round((info.width * 18) / 512)
  const left = Math.max(0, minX - margin)
  const top = Math.max(0, minY - margin)
  const width = Math.min(info.width - left, maxX + margin - left + 1)
  const height = Math.min(info.height - top, maxY + margin - top + 1)
  return sharp(out, { raw: { width: info.width, height: info.height, channels: 4 } })
    .extract({ left, top, width, height })
    .png()
    .toBuffer()
}

function baseSvg(outPx) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${outPx}" height="${outPx}" viewBox="0 0 256 256">
    <defs>
      <filter id="bs" x="-25%" y="-20%" width="150%" height="165%"><feGaussianBlur stdDeviation="8.5"/></filter>
      <filter id="lipBlur" x="-20%" y="-50%" width="140%" height="200%"><feGaussianBlur stdDeviation="4"/></filter>
      <linearGradient id="shell" x1="0.12" y1="0" x2="0.88" y2="1"><stop offset="0" stop-color="#5B657B"/><stop offset="0.14" stop-color="#2B3244"/><stop offset="0.45" stop-color="#121621"/><stop offset="0.78" stop-color="#07090E"/><stop offset="1" stop-color="#000000"/></linearGradient>
      <linearGradient id="edge" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#E0E7F6" stop-opacity="0.42"/><stop offset="0.35" stop-color="#FFFFFF" stop-opacity="0.08"/><stop offset="1" stop-color="#000000" stop-opacity="0.35"/></linearGradient>
      <linearGradient id="topbg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2B3348"/><stop offset="0.42" stop-color="#141926"/><stop offset="1" stop-color="#080A10"/></linearGradient>
      <linearGradient id="topEdge" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FFFFFF" stop-opacity="0.42"/><stop offset="0.35" stop-color="#FFFFFF" stop-opacity="0.08"/><stop offset="0.7" stop-color="#000000" stop-opacity="0.25"/><stop offset="1" stop-color="#FFFFFF" stop-opacity="0.12"/></linearGradient>
      <linearGradient id="paper" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FAFBFD"/><stop offset="0.55" stop-color="#F1F4F9"/><stop offset="1" stop-color="#E1E7F0"/></linearGradient>
      <radialGradient id="amb" cx="0.5" cy="0.4" r="0.62"><stop offset="0" stop-color="#8E7FFF" stop-opacity="0.24"/><stop offset="0.55" stop-color="#57ABFF" stop-opacity="0.06"/><stop offset="1" stop-color="#000000" stop-opacity="0"/></radialGradient>
      <radialGradient id="spec" cx="0.5" cy="0.5" r="0.5"><stop offset="0" stop-color="#FFFFFF" stop-opacity="0.20"/><stop offset="1" stop-color="#FFFFFF" stop-opacity="0"/></radialGradient>
      <clipPath id="body"><rect x="8" y="8" width="240" height="240" rx="54"/></clipPath>
      <clipPath id="inner"><rect x="13" y="13" width="230" height="230" rx="49"/></clipPath>
      <clipPath id="topClip"><path d="${TOP_PATH}"/></clipPath>
    </defs>
    <rect x="8" y="16" width="240" height="240" rx="54" fill="#080D16" opacity="0.36" filter="url(#bs)"/>
    <g clip-path="url(#body)">
      <rect x="8" y="8" width="240" height="240" fill="url(#shell)"/>
      <g clip-path="url(#inner)">
        <rect x="13" y="156" width="230" height="90" fill="url(#paper)"/>
        <rect x="13" y="156" width="230" height="16" fill="#FFFFFF" opacity="0.35"/>
        <path d="M 32 181 Q 128 193 224 181" fill="none" stroke="#000000" stroke-opacity="0.28" stroke-width="9" filter="url(#lipBlur)"/>
      </g>
      <path d="${TOP_PATH}" fill="url(#topbg)"/>
      <g clip-path="url(#topClip)">
        <circle cx="128" cy="94" r="124" fill="url(#amb)"/>
        <ellipse cx="116" cy="38" rx="82" ry="30" fill="url(#spec)"/>
      </g>
      <path d="${TOP_PATH}" fill="none" stroke="url(#topEdge)" stroke-width="1.8"/>
    </g>
    <rect x="9.2" y="9.2" width="237.6" height="237.6" rx="52.8" fill="none" stroke="url(#edge)" stroke-width="1.6"/>
  </svg>`
}

function baseSvg16() {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64" viewBox="0 0 16 16">
    <defs>
      <filter id="bs" x="-25%" y="-20%" width="150%" height="165%"><feGaussianBlur stdDeviation="0.55"/></filter>
      <filter id="lb" x="-20%" y="-50%" width="140%" height="200%"><feGaussianBlur stdDeviation="0.25"/></filter>
      <linearGradient id="shell" x1="0.12" y1="0" x2="0.88" y2="1"><stop offset="0" stop-color="#5B657B"/><stop offset="0.14" stop-color="#2B3244"/><stop offset="0.45" stop-color="#121621"/><stop offset="0.78" stop-color="#07090E"/><stop offset="1" stop-color="#000000"/></linearGradient>
      <linearGradient id="topbg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2B3348"/><stop offset="0.42" stop-color="#141926"/><stop offset="1" stop-color="#080A10"/></linearGradient>
      <linearGradient id="topEdge" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FFFFFF" stop-opacity="0.42"/><stop offset="0.35" stop-color="#FFFFFF" stop-opacity="0.08"/><stop offset="0.7" stop-color="#000000" stop-opacity="0.25"/><stop offset="1" stop-color="#FFFFFF" stop-opacity="0.12"/></linearGradient>
      <linearGradient id="paper" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FAFBFD"/><stop offset="0.55" stop-color="#F1F4F9"/><stop offset="1" stop-color="#E1E7F0"/></linearGradient>
      <radialGradient id="amb" cx="0.5" cy="0.4" r="0.62"><stop offset="0" stop-color="#8E7FFF" stop-opacity="0.24"/><stop offset="0.55" stop-color="#57ABFF" stop-opacity="0.06"/><stop offset="1" stop-color="#000000" stop-opacity="0"/></radialGradient>
      <clipPath id="body"><rect x="0.5" y="0.5" width="15" height="15" rx="4.1"/></clipPath>
      <clipPath id="inner"><rect x="0.8" y="0.8" width="14.4" height="14.4" rx="3.8"/></clipPath>
      <clipPath id="topClip"><path d="${TOP_PATH_16}"/></clipPath>
    </defs>
    <rect x="0.5" y="0.9" width="15" height="15" rx="4.1" fill="#080D16" opacity="0.34" filter="url(#bs)"/>
    <g clip-path="url(#body)">
      <rect x="0.5" y="0.5" width="15" height="15" fill="url(#shell)"/>
      <g clip-path="url(#inner)">
        <rect x="0.8" y="8.3" width="14.4" height="7.2" fill="url(#paper)"/>
        <rect x="0.8" y="8.3" width="14.4" height="0.9" fill="#FFFFFF" opacity="0.35"/>
        <path d="M 2 9.8 Q 8 10.4 14 9.8" fill="none" stroke="#000000" stroke-opacity="0.28" stroke-width="0.7" filter="url(#lb)"/>
      </g>
      <path d="${TOP_PATH_16}" fill="url(#topbg)"/>
      <g clip-path="url(#topClip)"><circle cx="8" cy="5.4" r="7.5" fill="url(#amb)"/></g>
      <path d="${TOP_PATH_16}" fill="none" stroke="url(#topEdge)" stroke-width="0.14"/>
    </g>
    <rect x="0.58" y="0.58" width="14.84" height="14.84" rx="4" fill="none" stroke="#FFFFFF" stroke-opacity="0.16" stroke-width="0.12"/>
  </svg>`
}

function textSvg16(label) {
  const safe = label.replace(/[&<>"']/g, '')
  return `<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64" viewBox="0 0 16 16">
    <text x="8" y="14.25" text-anchor="middle" font-family="${FONT}" font-weight="700" font-size="5.4" letter-spacing="0" fill="#07090E">${safe}</text>
  </svg>`
}

function textSvg(size, label) {
  const cfg = LAYOUT[size]
  const len = Math.min(6, Math.max(1, label.length))
  const fs = cfg.fonts[Math.min(3, Math.max(0, len - 3))]
  const safe = label.replace(/[&<>"']/g, '')
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size * cfg.ss}" height="${size * cfg.ss}" viewBox="0 0 256 256">
    <text x="128" y="${cfg.baseline}" text-anchor="middle" font-family="${FONT}" font-weight="700" font-size="${fs}" letter-spacing="${cfg.tracking}" fill="#07090E">${safe}</text>
  </svg>`
}

function formatLabel(ext, size) {
  const raw = ext.slice(1).toUpperCase()
  if (size === 16 && raw.length > 3)
    return raw.length === 4 ? raw.slice(0, 3) : raw.slice(0, 2) + raw.slice(-1)
  return raw.slice(0, 6)
}

const libSource = readFileSync(LIB_RS, 'utf8')
const exts = [
  ...new Set([...extsOf(libSource, 'DOCUMENT_EXTS'), ...extsOf(libSource, 'MEDIA_EXTS')]),
]
const only = process.env.IHUI_FILE_ICON_EXTS
  ? new Set(process.env.IHUI_FILE_ICON_EXTS.split(',').map((s) => s.trim().toLowerCase()))
  : null
const targets = only ? exts.filter((ext) => only.has(ext)) : exts
if (!targets.length) throw new Error('没有匹配到任何扩展名')

const markSrc = await extractLogoMark()
const meta = await sharp(markSrc).metadata()
const markRatio = meta.height / meta.width

// 底板与 Logo 每档只渲染一次，802 个图标共用；每个格式只额外渲染文字层。
const bases = {}
const marks = {}
for (const size of SIZES) {
  if (size === 16) {
    bases[size] = await sharp(Buffer.from(baseSvg16())).png().toBuffer()
    marks[size] = { buf: await sharp(markSrc).resize(28, 19).png().toBuffer(), left: 18, top: 12 }
    continue
  }
  const cfg = LAYOUT[size]
  const outPx = size * cfg.ss
  bases[size] = await sharp(Buffer.from(baseSvg(outPx)))
    .png()
    .toBuffer()
  const w = Math.max(1, Math.round((cfg.markW / 256) * outPx))
  const h = Math.max(1, Math.round(w * markRatio))
  marks[size] = {
    buf: await sharp(markSrc).resize(w, h).png().toBuffer(),
    left: Math.round(outPx / 2 - w / 2),
    top: Math.round((cfg.markCy / 256) * outPx - h / 2),
  }
}

async function renderPng(size, ext) {
  const mark = marks[size]
  // 文字先由项目 HarmonyOS Sans SC 轮廓转成 <path>（不依赖系统安装字体），再光栅化
  const textSvgMarkup =
    size === 16 ? textSvg16(formatLabel(ext, 16)) : textSvg(size, formatLabel(ext, size))
  const textLayer = await sharp(Buffer.from(outlineHarmonySvgText(textSvgMarkup)))
    .png()
    .toBuffer()
  const composed = await sharp(bases[size])
    .composite([
      { input: mark.buf, left: mark.left, top: mark.top },
      { input: textLayer, left: 0, top: 0 },
    ])
    .png()
    .toBuffer()
  return sharp(composed)
    .resize(size, size, { kernel: 'lanczos3' })
    .png({ compressionLevel: 9, palette: true })
    .toBuffer()
}

mkdirSync(OUT_DIR, { recursive: true })
const queue = [...targets]
let done = 0
let failed = 0
async function worker() {
  while (queue.length) {
    const ext = queue.shift()
    try {
      const entries = []
      for (const size of SIZES) entries.push({ size, png: await renderPng(size, ext) })
      writeFileSync(join(OUT_DIR, `${ext}.ico`), icoFromPngs(entries))
    } catch (err) {
      failed++
      console.error(`生成失败 ${ext}:`, err)
    }
    done++
    if (done % 100 === 0 || done === targets.length) console.log(`进度 ${done}/${targets.length}`)
  }
}
await Promise.all(Array.from({ length: 8 }, () => worker()))
if (failed) throw new Error(`${failed} 个图标生成失败`)
console.log(`已生成 ${targets.length} 个逐格式图标 -> ${OUT_DIR}`)
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
