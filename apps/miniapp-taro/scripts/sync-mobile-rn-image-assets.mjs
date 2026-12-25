#!/usr/bin/env node
// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 商用须遵守 LICENSE（源码开放；生产使用与对外服务需商业授权）。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * sync-mobile-rn-image-assets.mjs — 把 RN 首页/榜单/模型记录用到的 mobile-rn 静态图同步进小程序产物。
 *
 * 立因(2026-12-26 真机 1.38.9)：共享 RN 屏直接 import apps/mobile-rn/assets/images 下的图，
 * Taro 只把 URL 写成 `/mobile-rn/assets/images/...`，不会搬运文件；主包 2MB 硬上限容不下原图
 * (3 张 banner 共约 954KB)。这里以 mobile-rn 原图为唯一真相源，按展示尺寸生成压缩副本到
 * dist/mobile-rn/assets/images，总增量约 130KB，让主包仍有安全余量。
 *
 * 必须与包内 build 脚本链串联(见 package.json build / build:weapp)，缺这步真机就是整块灰卡。
 */
import { existsSync, mkdirSync, rmSync, statSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import sharp from 'sharp'

const miniappRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const sourceRoot = resolve(miniappRoot, '..', 'mobile-rn', 'assets', 'images')
const outputRoot = process.env.IHUI_MINIAPP_OUTPUT_ROOT || 'dist'
const destRoot = resolve(miniappRoot, outputRoot, 'mobile-rn', 'assets', 'images')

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
if (!existsSync(resolve(miniappRoot, outputRoot))) {
  console.error(`[sync-mobile-rn-image-assets] 缺构建产物 ${outputRoot}/,请先跑 taro build`)
  process.exit(1)
}

rmSync(destRoot, { recursive: true, force: true })
mkdirSync(destRoot, { recursive: true })

let totalSrc = 0
let totalOut = 0
for (const asset of ASSETS) {
  const src = resolve(sourceRoot, asset.rel)
  const out = resolve(destRoot, asset.rel)
  if (!existsSync(src)) {
    console.error('[sync-mobile-rn-image-assets] 缺源文件:', src)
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

console.info(
  `[sync-mobile-rn-image-assets] 已同步 ${ASSETS.length} 张图 → ${outputRoot}/mobile-rn/assets/images（${totalSrc}B -> ${totalOut}B）`,
)
