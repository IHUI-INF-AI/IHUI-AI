// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

//
// 托盘图标单独烘焙（2026-12-15 立）
//
// 根因：build_tray 直接用 app.default_window_icon()，而应用图标是近黑方块
// （不透明区平均 RGB 34,33,38）。Windows 11 任务栏默认深色底，黑图标放上去
// 等于隐形 —— 用户报「启动后右下角没有托盘图标」，其实图标建了、IsPromoted=1、
// 只是肉眼看不见。
//
// 这里生成一枚专供托盘用的高对比版：不透明区按亮度反相拉伸出「浅底 + 深纹」，
// 透明区外缘补 1~2px 深色描边，于是深色任务栏（白块）与浅色任务栏（黑边）
// 都看得见。输出 tray-32.png / tray-16.png，由 build_tray 用 include_bytes 内嵌。
//
// 用法：node scripts/make-tray-icon.mjs（不改源图，只产托盘专用两档）

import sharp from 'sharp'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const scriptDir = dirname(fileURLToPath(import.meta.url))
const desktopRoot = resolve(scriptDir, '..')
const srcPath = join(desktopRoot, 'src-tauri/icons/source-rounded.png')
const outDir = join(desktopRoot, 'src-tauri/icons')

const S = 128
const { data, info } = await sharp(srcPath)
  .resize(S, S, { fit: 'cover' })
  .ensureAlpha()
  .raw()
  .toBuffer({ resolveWithObject: true })
if (info.channels !== 4) throw new Error(`期望 RGBA，实际 ${info.channels} 通道`)

const base = Buffer.from(data)
let opaque = 0
for (let i = 0; i < base.length; i += 4) {
  const a = base[i + 3]
  if (a < 24) {
    base[i + 3] = 0
    continue
  }
  opaque += 1
  const v = (base[i] * 30 + base[i + 1] * 59 + base[i + 2] * 11) / 100
  // 源图底色约 30~38，内部纹样更亮。反相后底色趋白、纹样压深，形成对比。
  let nv = 255 - (v - 30) * 4
  nv = Math.max(0, Math.min(255, Math.round(nv)))
  base[i] = nv
  base[i + 1] = nv
  base[i + 2] = nv
  base[i + 3] = 255
}
if (opaque === 0) throw new Error('源图解析出 0 个不透明像素，拒绝生成')

// 透明像素若在 2px 内挨着不透明像素，补深色描边（浅色任务栏下也能立住轮廓）
const edged = Buffer.from(base)
let edgePixels = 0
for (let y = 0; y < S; y += 1) {
  for (let x = 0; x < S; x += 1) {
    const i = (y * S + x) * 4
    if (base[i + 3] !== 0) continue
    let near = false
    for (let dy = -2; dy <= 2 && !near; dy += 1) {
      for (let dx = -2; dx <= 2 && !near; dx += 1) {
        const nx = x + dx
        const ny = y + dy
        if (nx < 0 || ny < 0 || nx >= S || ny >= S) continue
        if (base[(ny * S + nx) * 4 + 3] !== 0) near = true
      }
    }
    if (near) {
      edged[i] = 20
      edged[i + 1] = 20
      edged[i + 2] = 24
      edged[i + 3] = 235
      edgePixels += 1
    }
  }
}

for (const n of [32, 16]) {
  await sharp(edged, { raw: { width: S, height: S, channels: 4 } })
    .resize(n, n, { kernel: 'lanczos3' })
    .png()
    .toFile(join(outDir, `tray-${n}.png`))
}

console.log(
  `[tray-icon] 已生成 tray-32.png / tray-16.png（不透明 ${opaque} 像素，描边 ${edgePixels} 像素）`,
)
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
