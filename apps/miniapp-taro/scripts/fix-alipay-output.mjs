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
let acssSource = 0
let acssTheme = 0
for (const f of walk(DIST, '.acss')) {
  const before = readFileSync(f, 'utf8')
  let after = before
  const srcMatches = after.match(/@source\s+[^;]+;/g)
  if (srcMatches) {
    acssSource += srcMatches.length
    after = after.replace(/@source\s+[^;]+;/g, '')
  }
  // Tailwind v4 的 @theme static{...} 是丢弃态:原样转成 :root{...} 保留变量定义,
  // 后面的同名 :root 覆盖逻辑保持不变(支付宝 ACSS 解析器不认 @theme 指令)。
  const themeBefore = after
  after = after.replace(/@theme[^{}]*\{/g, ':root{')
  if (after !== themeBefore) acssTheme++
  after = after
    .replace(/rgb\((\d+)\s+(\d+)\s+(\d+)\s*\/\s*([^)]+)\)/g, 'rgba($1,$2,$3,$4)')
    .replace(/aspect-ratio\s*:\s*(\d+)\s*\/\s*(\d+)/g, (m, a, b) =>
      a === b ? `aspect-ratio:${a}` : m,
    )
  if (after !== before) {
    writeFileSync(f, after, 'utf8')
    acssFixed++
  }
}
console.log(
  `[fix-alipay-output] ACSS 兼容改写文件数: ${acssFixed}(@source ${acssSource} 处,@theme→:root ${acssTheme} 处)`,
)

// 修补 1b：支付宝 ACSS 解析器对类名里的 `/`（哪怕写成 `\/`）直接报 Unexpected '/'。
// 把含 `/` 的 Tailwind 类名统一改名为 `*_slash_*`，并同步改写 JS 里的同名类名。
// 顺带补齐 Tailwind v4 漏掉前导点的规则（`}bg-destructive\/5{` → `}.bg-destructive\/5{`）。
const slashTokens = new Map()
for (const f of walk(DIST, '.acss')) {
  const s = readFileSync(f, 'utf8')
  const re = /[A-Za-z0-9_-]+(?:\\\/[A-Za-z0-9_-]+)+/g
  let m
  while ((m = re.exec(s))) {
    const raw = m[0]
    const orig = raw.replace(/\\\//g, '/')
    const safe = orig.replace(/\//g, '_slash_')
    slashTokens.set(raw, safe)
  }
}
if (slashTokens.size) {
  let acssRename = 0
  for (const f of walk(DIST, '.acss')) {
    let s = readFileSync(f, 'utf8')
    const before = s
    s = s.replace(/([}{])(?=(?:[A-Za-z][A-Za-z0-9-]*)\\\/)/g, '$1.')
    for (const [raw, safe] of slashTokens) {
      s = s.split(raw).join(safe)
      acssRename++
    }
    if (s !== before) writeFileSync(f, s, 'utf8')
  }
  let jsRename = 0
  for (const f of walk(DIST, '.js')) {
    let s = readFileSync(f, 'utf8')
    const before = s
    for (const [raw, safe] of slashTokens) {
      const orig = raw.replace(/\\\//g, '/')
      const esc = orig.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
      const re = new RegExp(`(?<=^|[\\s"'\`])${esc}(?=$|[\\s"'\`])`, 'g')
      s = s.replace(re, safe)
    }
    if (s !== before) {
      writeFileSync(f, s, 'utf8')
      jsRename++
    }
  }
  console.log(
    `[fix-alipay-output] 含斜杠类名改名: ${slashTokens.size} 个(ACSS 遍历 ${acssRename} 次,JS 改动 ${jsRename} 文件)`,
  )
}

// 校验 1：ACSS 不允许未转义斜杠（注释、字符串、url(...) 内豁免），也不允许残留 @source/@theme
const acssBad = []
for (const f of walk(DIST, '.acss')) {
  const s = readFileSync(f, 'utf8')
  if (/@source\b|@theme\b/.test(s)) acssBad.push(`${relative(DIST, f)} :: 残留 @source/@theme`)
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
      if (n === '/') {
        acssBad.push(
          `${relative(DIST, f)} :: 转义斜杠残留 :: ${s.slice(Math.max(0, i - 40), i + 40).replace(/\n/g, ' ')}`,
        )
        break
      }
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

// 修补 2：Babel 把 api-client dist 里的 `await import('@tarojs/taro')` 转成了
// `require("@tarojs/taro")` 留在产物里，支付宝云端编译解析不了裸模块名。定位本构建里
// @tarojs/taro 的 webpack 模块 id 与所在模块的 require 形参，改写成 `形参(id)`。
const jsFiles = walk(DIST, '.js')
let taroModuleId = null
for (const f of jsFiles) {
  const s = readFileSync(f, 'utf8')
  const m = s.match(
    /(\d+):function\([^)]*\)\{var \w+=\w+\(\d+\),i=\w+\.hooks,o=\w+\(\d+\)\.A;i\.isExist\("initNativeApi"\)/,
  )
  if (m) {
    taroModuleId = m[1]
    break
  }
}
let taroReqFixed = 0
if (taroModuleId) {
  for (const f of jsFiles) {
    let s = readFileSync(f, 'utf8')
    if (!s.includes('require("@tarojs/taro")')) continue
    let changed = false
    let idx = s.indexOf('require("@tarojs/taro")')
    while (idx >= 0) {
      const before = s.slice(0, idx)
      const headers = [...before.matchAll(/(\d+):function\(([\w$]+),([\w$]+),([\w$]+)\)\{/g)]
      const last = headers[headers.length - 1]
      if (!last) break
      const reqParam = last[4]
      const replacement = `${reqParam}(${taroModuleId})`
      s = s.slice(0, idx) + replacement + s.slice(idx + 'require("@tarojs/taro")'.length)
      taroReqFixed++
      changed = true
      idx = s.indexOf('require("@tarojs/taro")', idx + replacement.length)
    }
    if (changed) writeFileSync(f, s, 'utf8')
  }
  console.log(
    `[fix-alipay-output] @tarojs/taro 裸 require 改写: ${taroReqFixed} 处(模块 id ${taroModuleId})`,
  )
  if (taroReqFixed === 0) {
    console.warn('[fix-alipay-output] 未发现需要改写的 require("@tarojs/taro")')
  }
} else {
  console.warn('[fix-alipay-output] 未定位到 @tarojs/taro 的模块 id')
}

// 校验 2：产物 JS 不允许残留 ?. / ??（支付宝云端编译器不认）
const jsBad = []
for (const f of walk(DIST, '.js')) {
  const s = readFileSync(f, 'utf8')
  if (
    /\?\.[A-Za-z_$(\[]/.test(s) ||
    /\?\?/.test(s) ||
    s.includes('require("@tarojs/taro")')
  ) {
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