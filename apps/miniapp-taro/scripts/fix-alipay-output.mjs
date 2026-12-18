// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * fix-alipay-output.mjs — 支付宝云端编译器兼容修补（2026-12-18 首发版）
 *
 * 支付宝云端编译（minidev upload 上传后的编译阶段）比微信严格，实测两类问题：
 * 1) ACSS 解析器不认 Tailwind v4 的现代写法：
 *    - `rgb(255 255 255/var(--tw-bg-opacity,1))` → 改成 `rgba(255,255,255,var(--tw-bg-opacity,1))`
 *    - `aspect-ratio:1/1` → 改成 `aspect-ratio:1`
 *    修完后再扫一遍全部 .acss 的未转义 `/`（排除注释/url），有残留直接判失败。
 * 2) 云端编译器 JS 解析不认 `?.` / `??`（ES2020）：由 config/index.ts 的 compile.include
 *    把 api-client 等包的 dist 和 zod 纳入 babel 编译面解决；这里做产物兜底校验，
 *    任意 .js 仍含 `?.` / `??` 直接判失败，避免上传到云端才炸。
 */
import { readFileSync, writeFileSync, readdirSync, existsSync } from 'node:fs'
import { resolve, dirname, join, relative } from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = dirname(fileURLToPath(import.meta.url))
const DIST = resolve(__dirname, '..', 'dist-alipay')

function walk(dir, ext, out = []) {
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    const p = join(dir, e.name)
    if (e.isDirectory()) walk(p, ext, out)
    else if (e.name.endsWith(ext)) out.push(p)
  }
  return out
}

if (!existsSync(DIST)) {
  console.error('[fix-alipay-output] dist-alipay 不存在，先执行 taro build --type alipay')
  process.exit(1)
}

let acssFixed = 0
for (const f of walk(DIST, '.acss')) {
  const before = readFileSync(f, 'utf8')
  let after = before
    .replace(/rgb\((\d+)\s+(\d+)\s+(\d+)\s*\/\s*([^)]+)\)/g, 'rgba($1,$2,$3,$4)')
    .replace(/aspect-ratio\s*:\s*(\d+)\s*\/\s*(\d+)/g, (m, a, b) =>
      a === b ? `aspect-ratio:${a}` : m,
    )
  if (after !== before) {
    writeFileSync(f, after, 'utf8')
    acssFixed++
  }
}
console.log(`[fix-alipay-output] ACSS 兼容改写文件数: ${acssFixed}`)

// 校验 1：ACSS 不允许未转义斜杠（注释、url(...) 内豁免）
const acssBad = []
for (const f of walk(DIST, '.acss')) {
  const s = readFileSync(f, 'utf8')
  let i = 0
  let inComment = false
  let parenDepth = 0
  let inUrl = false
  let quote = ''
  while (i < s.length) {
    const c = s[i]
    const n = s[i + 1]
    if (quote) {
      if (c === '\\') {
        i += 2
        continue
      }
      if (c === quote) quote = ''
      i++
      continue
    }
    if (!inComment && (c === '"' || c === "'")) {
      quote = c
      i++
      continue
    }
    if (!inComment && c === '/' && n === '*') {
      inComment = true
      i += 2
      continue
    }
    if (inComment) {
      if (c === '*' && n === '/') {
        inComment = false
        i += 2
        continue
      }
      i++
      continue
    }
    if (!inUrl && /u/.test(c) && s.slice(i, i + 4).toLowerCase() === 'url(') {
      inUrl = true
      parenDepth = 0
    }
    if (inUrl) {
      if (c === '(') parenDepth++
      if (c === ')') {
        parenDepth--
        if (parenDepth <= 0) inUrl = false
      }
      i++
      continue
    }
    if (c === '\\') {
      i += 2
      continue
    }
    if (c === '/') {
      acssBad.push(`${relative(DIST, f)} :: ${s.slice(Math.max(0, i - 40), i + 40).replace(/\n/g, ' ')}`)
      break
    }
    i++
  }
}
if (acssBad.length) {
  console.error('[fix-alipay-output] ❌ ACSS 仍有未转义斜杠:')
  acssBad.slice(0, 10).forEach((x) => console.error('   ' + x))
  process.exit(1)
}

// 校验 2：产物 JS 不允许残留 ?. / ??（支付宝云端编译器不认）
const jsBad = []
for (const f of walk(DIST, '.js')) {
  const s = readFileSync(f, 'utf8')
  if (/\?\.[A-Za-z_$(\[]/.test(s) || /\?\?/.test(s)) {
    jsBad.push(relative(DIST, f))
  }
}
if (jsBad.length) {
  console.error('[fix-alipay-output] ❌ 产物 JS 仍含 ?. / ??:')
  jsBad.slice(0, 10).forEach((x) => console.error('   ' + x))
  process.exit(1)
}

// 校验 3：app.json 声明了自定义 tabBar 时，支付宝端 customize-tab-bar 必须真实出包
const appJson = JSON.parse(readFileSync(join(DIST, 'app.json'), 'utf8'))
if (appJson.tabBar && appJson.tabBar.customize) {
  const need = ['customize-tab-bar/index.js', 'customize-tab-bar/index.axml']
  const miss = need.filter((x) => !existsSync(join(DIST, x)))
  if (miss.length) {
    console.error('[fix-alipay-output] ❌ 缺少自定义 tabBar 产物: ' + miss.join(', '))
    process.exit(1)
  }
}

console.log('[fix-alipay-output] ✅ 支付宝产物兼容校验通过')