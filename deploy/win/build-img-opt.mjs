#!/usr/bin/env node
// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// 离线构建边缘图片协商资产：从页面 HTML 提取引用的位图，生成更小的 AVIF/WebP 到边缘自己的 img-opt 目录。
// 用法: node deploy/win/build-img-opt.mjs --html <home.html> --public <public目录> --out <img-opt目录>
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { dirname, extname, join, resolve } from 'node:path'
import sharp from 'sharp'

const args = process.argv.slice(2)
function arg(name) {
  const i = args.indexOf(`--${name}`)
  return i >= 0 ? args[i + 1] : null
}
const htmlPath = arg('html')
const publicRoot = arg('public')
const outDir = arg('out')
if (!htmlPath || !publicRoot || !outDir) {
  console.error('usage: node deploy/win/build-img-opt.mjs --html <html> --public <publicRoot> --out <outDir>')
  process.exit(2)
}
const html = readFileSync(resolve(htmlPath), 'utf8')
const urls = [...new Set([...html.matchAll(/(?:src|href)="(\/[^"]+)"/g)].map((m) => m[1]))]
  .map((u) => u.split('#')[0])
  .filter((u) => /^\/(?:images|brands|footer)\//.test(u))
  .filter((u) => /\.(?:png|jpe?g|webp|svg)$/i.test(u.split('?')[0]))
const paths = [...new Set(urls.map((u) => u.split('?')[0]))]
  // 二维码（/footer/erweima/）不做有损转码，避免边缘模糊导致扫不出来。
  .filter((p) => !p.startsWith('/footer/erweima/'))
// 记录每个图片在页面 <img> 上的展示尺寸（SVG 矢量图转栅格时按 3 倍图尺寸渲染，保留高分屏清晰度）。
// R22：同一张图可能在桌面/移动出现多个展示宽度（页脚 36px 与 14px 两套），全部收集，
// 这样 14px 的移动端标签能拿到 14w/28w 小图，而不是被迫下 36px 大图，桌面 36px 标签不受影响。
const displaySizes = new Map()
for (const tag of html.matchAll(/<img\b[^>]*>/g)) {
  const src = /\bsrc="(\/[^"?]+)(?:\?[^"]*)?"/.exec(tag[0])
  if (!src) continue
  const w = Number((/\bwidth="(\d+)"/.exec(tag[0]) || [])[1] || 0)
  const h = Number((/\bheight="(\d+)"/.exec(tag[0]) || [])[1] || 0)
  if (!w || !h) continue
  let byWidth = displaySizes.get(src[1])
  if (!byWidth) {
    byWidth = new Map()
    displaySizes.set(src[1], byWidth)
  }
  byWidth.set(w, Math.max(byWidth.get(w) || 0, h))
}
mkdirSync(resolve(outDir), { recursive: true })
const manifest = {}
let origTotal = 0
let savedTotal = 0
let count = 0
for (const pathname of paths) {
  const src = join(resolve(publicRoot), pathname.replace(/^\/+/, ''))
  if (!existsSync(src)) continue
  const orig = statSync(src)
  if (!orig.isFile() || orig.size === 0) continue
  const isSvg = extname(src).toLowerCase() === '.svg'
  const byWidth = displaySizes.get(pathname)
  let display = null
  if (byWidth) {
    for (const [w, h] of byWidth) {
      if (!display || w > display.w) display = { w, h }
    }
  }
  // R22：14px 页脚支付图标虽然 SVG 只有 4-16KB，但 br 后仍需约 1-5KB，栅格成 42px WebP 只需几百字节；
  // 只放行小展示尺寸（<=32px）的小 SVG，144px 品牌 SVG 保持矢量，避免 2x 屏栅格反而变大。
  if (isSvg && orig.size < 30 * 1024 && !(display && display.w <= 32)) continue
  if (isSvg && !display) continue
  const hash = createHash('sha1').update(pathname).digest('hex').slice(0, 16)
  const item = {}
  let best = orig.size
  try {
    let input = readFileSync(src)
    if (isSvg) input = Buffer.from(input.toString('utf8').replace(/^\uFEFF?<!--[\s\S]*?-->\s*/, ''))
    const meta = await sharp(input).metadata()
    if (!meta.width || !meta.height) throw new Error('invalid image metadata')
    const makePipeline = () => {
      let p = sharp(input).rotate()
      // 位图也按页面真实展示尺寸缩到 3 倍图：此前只缩矢量 SVG，位图按原像素重编码，
      // 512px 小方(展示 120px)、2000px 平台图标(展示 36px) 都被白白下发上百 KB。
      if (display) {
        const maxW = Math.max(1, Math.round(display.w * 3))
        const maxH = Math.max(1, Math.round(display.h * 3))
        p = p.resize(maxW, maxH, { fit: 'inside', withoutEnlargement: true })
      }
      return p
    }
    const avif = await makePipeline().avif(isSvg ? { quality: 70, effort: 6 } : { quality: 55, effort: 6 }).toBuffer()
    if (avif.length < best * 0.94) {
      const file = `${hash}.avif`
      writeFileSync(join(resolve(outDir), file), avif)
      item.avif = file
      best = Math.min(best, avif.length)
    }
    const webp = await makePipeline().webp(isSvg ? { quality: 85, effort: 5 } : { quality: 82, effort: 5 }).toBuffer()
    if (webp.length < orig.size * 0.94) {
      const file = `${hash}.webp`
      writeFileSync(join(resolve(outDir), file), webp)
      item.webp = file
      best = Math.min(best, webp.length)
    }
    // R20/R22：从“只给小方做 1x/2x”推广到所有值得的展示图（页头 logo、页脚 36px/14px 图标等）。
    // 边缘按 <img width> 的展示像素写 sizes，浏览器按 DPR 选 1x/2x；多展示宽度全部生成候选。
    // 3x 仍回落到原 3 倍基线。小文件（<600B）通常不扩，但 <=32px 的小图标例外（省一半以上）。
    const baseMeta = await sharp(avif).metadata()
    const baseW = baseMeta.width || 0
    const smallDisplay = !!(byWidth && [...byWidth.keys()].some((w) => w <= 32))
    if (display && baseW > 0 && (best >= 600 || smallDisplay)) {
      const sizes = {}
      const maxSizeW = isSvg ? baseW : meta.width
      const targets = new Map()
      for (const [dw, dh] of byWidth || new Map([[display.w, display.h]])) {
        // R23：<=32px 的小图标补 3x（如 14px → 42w），手机 3x 屏不再被迫选 72w 大图；
        // 大图仍只做 1x/2x，3x 回落原 3 倍基线。
        const mults = dw <= 32 ? [1, 2, 3] : [1, 2]
        for (const mult of mults) {
          const w = Math.max(1, Math.round(dw * mult))
          const h = Math.max(1, Math.round(dh * mult))
          if (w >= baseW || w > maxSizeW) continue
          targets.set(w, Math.max(targets.get(w) || 0, h))
        }
      }
      for (const [w, h] of [...targets.entries()].sort((a, b) => a[0] - b[0])) {
        const sizeItem = {}
        let sizeBest = Infinity
        const avifSize = await sharp(input).rotate().resize(w, h, { fit: 'inside', withoutEnlargement: true })
          .avif(isSvg ? { quality: 70, effort: 6 } : { quality: 55, effort: 6 }).toBuffer()
        if (avifSize.length < avif.length) sizeBest = Math.min(sizeBest, avifSize.length)
        const webpSize = await sharp(input).rotate().resize(w, h, { fit: 'inside', withoutEnlargement: true })
          .webp(isSvg ? { quality: 85, effort: 5 } : { quality: 82, effort: 5 }).toBuffer()
        if (webpSize.length < webp.length) sizeBest = Math.min(sizeBest, webpSize.length)
        // R22：候选图本身必须比基线更小，否则浏览器会被 srcset 引导去下更大的 28w（如 760B 的
        // AVIF 替代 402B 的基线 WebP），桌面/高分屏反而变慢。
        if (sizeBest >= best) continue
        if (avifSize.length < avif.length) {
          const file = `${hash}-w${w}.avif`
          writeFileSync(join(resolve(outDir), file), avifSize)
          sizeItem.avif = file
        }
        if (webpSize.length < webp.length) {
          const file = `${hash}-w${w}.webp`
          writeFileSync(join(resolve(outDir), file), webpSize)
          sizeItem.webp = file
        }
        sizes[String(w)] = sizeItem
      }
      if (Object.keys(sizes).length) {
        item.sizes = sizes
        item.baseWidth = baseW
      }
    }
  } catch (err) {
    console.error('skip', pathname, err.message)
  }
  if (item.avif || item.webp) {
    manifest[pathname] = item
    origTotal += orig.size
    savedTotal += orig.size - best
    count += 1
    console.log(pathname, orig.size, '->', item.avif ? 'avif' : '', item.webp ? 'webp' : '', 'best', best)
  }
}
writeFileSync(resolve(outDir, 'manifest.json'), JSON.stringify(manifest, null, 2))
console.log(JSON.stringify({ count, paths: paths.length, origKB: Math.round(origTotal / 1024), savedKB: Math.round(savedTotal / 1024), out: resolve(outDir) }))
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
