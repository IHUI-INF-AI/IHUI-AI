// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE).

import assert from 'node:assert/strict'
import test from 'node:test'
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { buildCssBundleBody } from '../edge-bundle-shared.mjs'

const HERE = dirname(fileURLToPath(import.meta.url))

const SAMPLE_CSS = [
  "@font-face{font-family:'HarmonyOS Sans SC';font-weight:300;src:url('/fonts/slices/HarmonyOS_SansSC_Light-00.woff2') format('woff2')}",
  "@font-face{font-family:'HarmonyOS Sans SC';font-weight:400;src:url('/fonts/slices/HarmonyOS_SansSC_Regular-00.woff2') format('woff2')}",
  "@font-face{font-family:'HarmonyOS Sans SC';font-weight:500;src:url('/fonts/slices/HarmonyOS_SansSC_Medium-00.woff2') format('woff2')}",
  "@font-face{font-family:'HarmonyOS Sans SC';font-weight: 600 800;src:url('/fonts/slices/HarmonyOS_SansSC_Bold-00.woff2') format('woff2')}",
  "@font-face{font-family:'EDIX';src:url('/fonts/EDIX.woff2') format('woff2')}",
  ':root{--font-sans:"HarmonyOS Sans SC",sans-serif}',
].join('')

test('合并包完整保留 HarmonyOS 四档与 EDIX，不再出现旧 Public Sans 方案', () => {
  const raw = buildCssBundleBody([SAMPLE_CSS]).toString('utf8')
  assert.equal(raw, `${SAMPLE_CSS}\n`)
  for (const token of [
    "font-family:'HarmonyOS Sans SC';font-weight:300",
    "font-family:'HarmonyOS Sans SC';font-weight:400",
    "font-family:'HarmonyOS Sans SC';font-weight:500",
    "font-family:'HarmonyOS Sans SC';font-weight: 600 800",
    "font-family:'EDIX'",
    '--font-sans:"HarmonyOS Sans SC",sans-serif',
  ]) {
    assert.ok(raw.includes(token), `缺 ${token}`)
  }
  assert.doesNotMatch(
    raw,
    /IHUI_PUBLIC_FONT_FACE_V1|IHUI Public Sans|PublicFull|PublicRoute|data-ihui-public-font/,
  )
})

test('合并包按原样拼接多份 CSS，不丢字面也不夹带旧覆盖样式', () => {
  const raw = buildCssBundleBody([SAMPLE_CSS, '.x{font-family:"HarmonyOS Sans SC"}']).toString(
    'utf8',
  )
  assert.equal(raw, `${SAMPLE_CSS}\n.x{font-family:"HarmonyOS Sans SC"}\n`)
  assert.doesNotMatch(raw, /IHUI_PUBLIC_FONT_FACE_V1|Public Sans/)
})

test('完整保留 font-slices.css 全部 68 个字体面（四档 x 17 切片）', () => {
  const slicesPath = join(HERE, '..', '..', '..', '..', 'apps', 'web', 'app', 'font-slices.css')
  const slicesCss = readFileSync(slicesPath, 'utf8')
  const raw = buildCssBundleBody([slicesCss]).toString('utf8')
  const faceCount = (slicesCss.match(/@font-face/g) || []).length
  assert.equal(faceCount, 68, `font-slices.css face count ${faceCount}`)
  assert.equal((raw.match(/@font-face/g) || []).length, faceCount)
  for (const tier of ['Light', 'Regular', 'Medium', 'Bold']) {
    for (let i = 0; i < 17; i += 1) {
      const idx = String(i).padStart(2, '0')
      assert.match(raw, new RegExp(`HarmonyOS_SansSC_${tier}-${idx}\\.woff2`))
    }
  }
  assert.match(raw, /font-weight:\s*600 800/)
  assert.doesNotMatch(raw, /IHUI_PUBLIC_FONT_FACE_V1|PublicFull|PublicRoute/)
})
