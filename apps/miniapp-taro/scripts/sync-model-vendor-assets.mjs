#!/usr/bin/env node
// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 商用须遵守 LICENSE（源码开放；生产使用与对外服务需商业授权）。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * sync-model-vendor-assets.mjs — 核对模型厂商矢量资产引用并清掉主包里的冗余副本。
 *
 * Taro 会把需要独立文件的厂商 SVG 输出到 dist/src/assets/model-vendors/，编译后的引用
 * 也全部指向 src/assets/model-vendors/；旧逻辑又往 dist/assets/model-vendors/ 复制一份
 * (约 55KB)，产物里无任何代码引用这份副本，却计入主包。2026-12-26 上传 1.41.1 因此报
 * 80200(主包 2188KB 超 2048KB 上限)。现改为只清理冗余目录并核对被引用的资产真实存在。
 */
import { existsSync, readdirSync, readFileSync, rmSync } from 'node:fs'
import { dirname, extname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const distRoot = resolve(root, 'dist')
const src = resolve(root, 'src/assets/model-vendors')
const legacyDest = resolve(distRoot, 'assets/model-vendors')
const emittedDir = resolve(distRoot, 'src/assets/model-vendors')
const CODE_EXTS = new Set(['.js', '.wxml', '.wxss', '.json', '.wxs'])

if (!existsSync(src)) {
  console.error('[sync-model-vendor-assets] 缺源目录:', src)
  process.exit(1)
}
if (!existsSync(distRoot)) {
  console.error('[sync-model-vendor-assets] 缺构建产物 dist/,请先跑 taro build')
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

if (existsSync(legacyDest)) {
  rmSync(legacyDest, { recursive: true, force: true })
}

const REF_RE = /src\/assets\/model-vendors\/([A-Za-z0-9_.-]+\.(?:svg|png))/g
const referenced = new Set()
let refFiles = 0
for (const abs of walk(distRoot)) {
  const content = readFileSync(abs, 'utf8')
  let hit = false
  for (const match of content.matchAll(REF_RE)) {
    referenced.add(match[1])
    hit = true
  }
  if (hit) refFiles++
}
if (!referenced.size) {
  console.error('[sync-model-vendor-assets] 产物里找不到任何 src/assets/model-vendors 引用，构建异常')
  process.exit(1)
}
const missing = [...referenced].filter((name) => !existsSync(resolve(emittedDir, name)))
if (missing.length) {
  console.error('[sync-model-vendor-assets] 被引用的厂商资产缺失:', missing)
  process.exit(1)
}
console.info(
  `[sync-model-vendor-assets] 已清理冗余副本 dist/assets/model-vendors；核对 ${refFiles} 个文件引用的 ${referenced.size} 个厂商资产齐全`,
)
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
