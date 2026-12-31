// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE).

import assert from 'node:assert/strict'
import test from 'node:test'
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import {
  buildCssBundleBody,
  isLegacyFontOnlyCss,
  PUBLIC_FONT_STYLE_MARKER,
  stripLegacyFontFaces,
} from '../edge-bundle-shared.mjs'

const HERE = dirname(fileURLToPath(import.meta.url))
const MANIFEST = join(HERE, '..', '..', 'public-edge', 'fonts', 'manifest.json')

const SAMPLE_CSS = [
  "@font-face{font-family:'HarmonyOS Sans SC';font-weight:400;src:url('/fonts/slices/a.woff2') format('woff2')}",
  "@font-face{font-family:'HarmonyOS Sans SC UI';font-weight:600 700;src:url('/fonts/b.woff2') format('woff2')}",
  "@font-face{font-family:'EDIX';src:url('/fonts/EDIX.woff2') format('woff2')}",
  ':root{--font-sans:"HarmonyOS Sans SC UI","HarmonyOS Sans SC",sans-serif}',
].join('')

test('合并包剔除 HarmonyOS 字体面但保留 EDIX 等其他字体', () => {
  const out = stripLegacyFontFaces(SAMPLE_CSS)
  assert.doesNotMatch(out, /HarmonyOS_SansSC|slices\/a\.woff2|\/fonts\/b\.woff2/)
  assert.doesNotMatch(out, /font-family:'HarmonyOS Sans SC[^']*'/)
  assert.match(out, /font-family:'EDIX'/)
  assert.match(out, /--font-sans:"HarmonyOS Sans SC UI"/)
})

test('合并包必须并入公开字体变量覆盖与 Full 兜底字体面，防止回退系统字体', () => {
  const manifest = JSON.parse(readFileSync(MANIFEST, 'utf8'))
  const raw = buildCssBundleBody([SAMPLE_CSS], manifest.style).toString('utf8')
  assert.match(raw, new RegExp(`/\\* ${PUBLIC_FONT_STYLE_MARKER} \\*/`))
  assert.match(raw, /html\[data-ihui-public-font="1"\]/)
  assert.match(raw, /--font-sans:"IHUI Public Sans","IHUI Public Sans Full"/)
  assert.match(raw, /font-family:"IHUI Public Sans Full"/)
  assert.doesNotMatch(raw, /SansSC/)
})

test('未启用公开字体方案时保留原字体面且不拼覆盖样式', () => {
  const raw = buildCssBundleBody([SAMPLE_CSS], '').toString('utf8')
  assert.match(raw, /font-family:'HarmonyOS Sans SC'/)
  assert.match(raw, /font-family:'HarmonyOS Sans SC UI'/)
  assert.doesNotMatch(raw, /IHUI_PUBLIC_FONT_FACE_V1/)
})

test('公开字体样式缺少变量覆盖时拒绝构建，纯旧字体 CSS 判定保持原口径', () => {
  assert.throws(() => buildCssBundleBody([SAMPLE_CSS], '/* empty */'), /data-ihui-public-font/)
  assert.equal(
    isLegacyFontOnlyCss(
      "@font-face{font-family:'HarmonyOS Sans SC';src:url('/fonts/slices/a.woff2') format('woff2')}",
    ),
    true,
  )
  assert.equal(isLegacyFontOnlyCss(SAMPLE_CSS), false)
})

test('默认关闭公开字体子集时完整保留 font-slices.css 的全部字体面（防止切掉全量中文兜底）', () => {
  const slicesPath = join(HERE, '..', '..', '..', '..', 'apps', 'web', 'app', 'font-slices.css')
  const slicesCss = readFileSync(slicesPath, 'utf8')
  const raw = buildCssBundleBody([slicesCss], '').toString('utf8')
  const faceCount = (slicesCss.match(/@font-face/g) || []).length
  assert.ok(faceCount >= 28, `font-slices.css face count ${faceCount}`)
  assert.equal((raw.match(/@font-face/g) || []).length, faceCount)
  assert.match(raw, /HarmonyOS_SansSC_Regular-00\.woff2/)
  assert.match(raw, /HarmonyOS_SansSC_Bold-08\.woff2/)
  assert.doesNotMatch(raw, /IHUI_PUBLIC_FONT_FACE_V1/)
})
