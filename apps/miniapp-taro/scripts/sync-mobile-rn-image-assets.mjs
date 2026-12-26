#!/usr/bin/env node
// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 商用须遵守 LICENSE（源码开放；生产使用与对外服务需商业授权）。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * sync-mobile-rn-image-assets.mjs — 把 RN 首页/榜单/模型记录用到的 mobile-rn 静态图同步进小程序产物。
 *
 * 立因(2026-12-26 真机 1.38.9)：共享 RN 屏直接 import apps/mobile-rn/assets/images 下的图，
 * Taro 只把 URL 写成 `/mobile-rn/assets/images/...`，不会搬运文件。
 * 2026-12-26 上传 1.41.1 报 80200(主包 2188KB 超 2048KB 上限)：这 9 张图在产物里只被分包引用，
 * 却因写在根目录 mobile-rn/ 被算进主包(约 134KB)。现改为按引用它们的分包分别落盘到
 * `<分包>/assets/mobile-rn/images/`，并同步改写编译后 JS 里的绝对路径引用，主包不再承载。
 *
 * 必须与包内 build 脚本链串联(见 package.json build / build:weapp)，缺这步真机就是整块灰卡。
 */
import {
  cpSync,
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  rmSync,
  statSync,
  writeFileSync,
} from 'node:fs'
import { dirname, extname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import sharp from 'sharp'

const miniappRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const sourceRoot = resolve(miniappRoot, '..', 'mobile-rn', 'assets', 'images')
const outputRoot = process.env.IHUI_MINIAPP_OUTPUT_ROOT || 'dist'
const distRoot = resolve(miniappRoot, outputRoot)
const legacyRoot = resolve(distRoot, 'mobile-rn')
const STAGING_DIR = resolve(miniappRoot, outputRoot, '.mobile-rn-staging')
const CODE_EXTS = new Set(['.js', '.wxml', '.wxss', '.json', '.wxs'])
const REF_PREFIX = 'mobile-rn/assets/images/'

/** 与 dist 中 `/mobile-rn/assets/images/...` 引用逐项对齐的 9 张图；banner 按 2.4x 屏宽输出。 */
const ASSETS = [
  { rel: 'carousel/banner-brand.jpg', kind: 'jpeg', width: 900 },
  { rel: 'carousel/banner-learn.jpg', kind: 'jpeg', width: 900 },
  { rel: 'carousel/banner-apps.jpg', kind: 'jpeg', width: 900 },
  { rel: 'common/qewm.png', kind: 'png', width: 400 },
  { rel: 'common/share-zhuanmi.png', kind: 'png', width: 400 },
  { rel: 'common/modelRecord1.png', kind: 'png', width: 400 },
  { rel: 'common/modelRecord2.png', kind: 'png', width: 400 },
  { rel: 'common/modelRecord3.png', kind: 'png', width: 400 },
  { rel: 'common/modelRecord4.png', kind: 'png', width: 400 },
]

if (!existsSync(sourceRoot)) {
  console.error('[sync-mobile-rn-image-assets] 缺源目录:', sourceRoot)
  process.exit(1)
}
if (!existsSync(distRoot)) {
  console.error(`[sync-mobile-rn-image-assets] 缺构建产物 ${outputRoot}/,请先跑 taro build`)
  process.exit(1)
}
const appJsonPath = resolve(distRoot, 'app.json')
if (!existsSync(appJsonPath)) {
  console.error('[sync-mobile-rn-image-assets] 缺 app.json,无法判断分包边界')
  process.exit(1)
}
const appJson = JSON.parse(readFileSync(appJsonPath, 'utf8'))
const subRoots = [...(appJson.subPackages || []), ...(appJson.subpackages || [])]
  .map((p) => String((p && p.root) || '').replace(/^\/+|\/+$/g, ''))
  .filter(Boolean)
if (!subRoots.length) {
  console.error('[sync-mobile-rn-image-assets] app.json 没有分包，无法下沉 mobile-rn 静态图')
  process.exit(1)
}

function walk(dir) {
  const out = []
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name)
    if (entry.isDirectory()) out.push(...walk(full))
    else if (entry.isFile() && CODE_EXTS.has(extname(entry.name))) out.push(full)
  }
  return out
}
function subRootOf(relPath) {
  return subRoots.find((root) => relPath === root || relPath.startsWith(`${root}/`))
}

const outside = []
const bySubRoot = new Map()
for (const abs of walk(distRoot)) {
  const rel = abs.slice(distRoot.length + 1).replace(/\\/g, '/')
  const content = readFileSync(abs, 'utf8')
  if (!content.includes(REF_PREFIX)) continue
  const root = subRootOf(rel)
  if (!root) {
    outside.push(rel)
    continue
  }
  if (!bySubRoot.has(root)) bySubRoot.set(root, [])
  bySubRoot.get(root).push({ abs, rel, content })
}
if (outside.length) {
  console.error(
    '[sync-mobile-rn-image-assets] 主包/非分包文件仍引用 mobile-rn 静态图，不能下沉:',
    outside.slice(0, 10),
  )
  process.exit(1)
}
if (!bySubRoot.size) {
  if (existsSync(legacyRoot)) {
    console.error('[sync-mobile-rn-image-assets] 根目录仍有 mobile-rn 但没有任何分包引用，拒绝盲删')
    process.exit(1)
  }
  console.info('[sync-mobile-rn-image-assets] 无可搬迁引用（已处理或无需搬迁）')
  process.exit(0)
}

rmSync(STAGING_DIR, { recursive: true, force: true })
mkdirSync(STAGING_DIR, { recursive: true })

let totalSrc = 0
let totalOut = 0
for (const asset of ASSETS) {
  const src = resolve(sourceRoot, asset.rel)
  const out = resolve(STAGING_DIR, asset.rel)
  if (!existsSync(src)) {
    console.error('[sync-mobile-rn-image-assets] 缺源文件:', src)
    rmSync(STAGING_DIR, { recursive: true, force: true })
    process.exit(1)
  }
  mkdirSync(dirname(out), { recursive: true })
  const image = sharp(src)
  const meta = await image.metadata()
  const targetWidth = Math.min(asset.width, meta.width ?? asset.width)
  if (asset.kind === 'jpeg') {
    await sharp(src)
      .resize({ width: targetWidth, withoutEnlargement: true })
      .jpeg({ quality: 72, mozjpeg: true })
      .toFile(out)
  } else {
    await sharp(src)
      .resize({ width: targetWidth, withoutEnlargement: true })
      .png({ compressionLevel: 9, palette: true, quality: 80 })
      .toFile(out)
  }
  const srcSize = statSync(src).size
  const outSize = statSync(out).size
  totalSrc += srcSize
  totalOut += outSize
  console.info(
    `[sync-mobile-rn-image-assets] ${asset.rel} ${srcSize}B -> ${outSize}B (${meta.width}x${meta.height})`,
  )
}

let rewrittenFiles = 0
const copiedRoots = []
for (const [root, entries] of bySubRoot) {
  const needed = new Set()
  for (const entry of entries) {
    for (const asset of ASSETS) {
      if (entry.content.includes(`${REF_PREFIX}${asset.rel}`)) needed.add(asset.rel)
    }
    const next = entry.content.split(REF_PREFIX).join(`${root}/assets/mobile-rn/images/`)
    if (next !== entry.content) {
      writeFileSync(entry.abs, next)
      rewrittenFiles++
    }
  }
  if (!needed.size) {
    console.error(`[sync-mobile-rn-image-assets] 分包 ${root} 有引用但未匹配到资产清单`)
    rmSync(STAGING_DIR, { recursive: true, force: true })
    process.exit(1)
  }
  const destRoot = resolve(distRoot, ...root.split('/'), 'assets', 'mobile-rn', 'images')
  rmSync(destRoot, { recursive: true, force: true })
  for (const rel of needed) {
    const src = resolve(STAGING_DIR, rel)
    const out = resolve(destRoot, rel)
    mkdirSync(dirname(out), { recursive: true })
    cpSync(src, out)
  }
  copiedRoots.push(`${root}(${needed.size})`)
}

rmSync(STAGING_DIR, { recursive: true, force: true })
rmSync(legacyRoot, { recursive: true, force: true })

const remaining = []
for (const abs of walk(distRoot)) {
  if (readFileSync(abs, 'utf8').includes(REF_PREFIX)) {
    remaining.push(abs.slice(distRoot.length + 1).replace(/\\/g, '/'))
  }
}
if (remaining.length) {
  console.error('[sync-mobile-rn-image-assets] 改写后仍有根 mobile-rn 引用:', remaining.slice(0, 10))
  process.exit(1)
}

console.info(
  `[sync-mobile-rn-image-assets] 已把 ${ASSETS.length} 张图下沉到分包 ${copiedRoots.join(', ')}，改写 ${rewrittenFiles} 个文件（${totalSrc}B -> ${totalOut}B），主包不再承载根 mobile-rn/`,
)
