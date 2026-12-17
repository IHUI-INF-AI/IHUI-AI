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
const displaySize = new Map()
for (const tag of html.matchAll(/<img\b[^>]*>/g)) {
  const src = /\bsrc="(\/[^"?]+)(?:\?[^"]*)?"/.exec(tag[0])
  if (!src) continue
  const w = Number((/\bwidth="(\d+)"/.exec(tag[0]) || [])[1] || 0)
  const h = Number((/\bheight="(\d+)"/.exec(tag[0]) || [])[1] || 0)
  if (!w || !h) continue
  const prev = displaySize.get(src[1]) || { w: 0, h: 0 }
  displaySize.set(src[1], { w: Math.max(prev.w, w), h: Math.max(prev.h, h) })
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
  // 仅对体积较大的品牌/标识 SVG 栅格化（小 SVG 矢量的 br 只剩 1-5KB，转栅格不划算）。
  if (isSvg && orig.size < 30 * 1024) continue
  const display = displaySize.get(pathname)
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
      if (isSvg) p = p.resize(display.w * 3, display.h * 3, { fit: 'inside', withoutEnlargement: true })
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
