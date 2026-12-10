#!/usr/bin/env node
// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// 守门候选:Pressable 上的函数式 style 会被 cssInterop 展开成 {} 并吞掉整份内联样式。
//
// 为什么要有这条:2026-12-10 真机复现 —— AI 首屏「AI 总管」入口卡呈现为
// 图标在上/标题在下/chevron 更下/左缘贴屏的竖排全宽裸块,四次打包 + 探针都
// 找不到原因,最后用「内联静态样式 + 红绿边框」判决实验才定位:style 传的是
// ({pressed}) => …,被 nativewind 的 cssInterop 无条件 `{ ...declaration }`
// 展开成 {}(函数的自有属性不可枚举)⇒ 整个元素的背景/圆角/描边/间距/排列全丢。
// 同一型在 BackChevron / MoreLink / ScrollJumpButton / SubscriptionsScreen 的
// 头注里早有记载(守门 131 真机定案),但一直有漏网:本次一次扫出 9 处活代码。
//
// 正解 = @ihui/ui-native 的 Tappable:类型层 style 拒函数,内部 useState 持
// pressed,以数组形态交给原生 Pressable。
//
// 用法:
//   node scripts/check-pressable-style-fn.mjs            # 扫工作树
//   node scripts/check-pressable-style-fn.mjs --json     # 机读输出
// 退出码:0 = 干净;1 = 有违规;2 = 取不到输入(未判定)

import { readFileSync } from 'node:fs'
import { readdir } from 'node:fs/promises'
import { join, relative } from 'node:path'

const ROOT = process.cwd()
const SCAN_ROOTS = [
  'apps/mobile-rn/src',
  'packages/app/src',
  'packages/ui-native/src',
]
/** 被 cssInterop 无条件包一层、从而会吃掉函数式 style 的组件 */
const GUARDED = [
  'Pressable',
  'TouchableOpacity',
  'TouchableHighlight',
  'TouchableWithoutFeedback',
]

async function walk(dir) {
  const out = []
  let entries
  try {
    entries = await readdir(dir, { withFileTypes: true })
  } catch {
    return out
  }
  for (const e of entries) {
    const p = join(dir, e.name)
    if (e.isDirectory()) {
      if (e.name === 'node_modules' || e.name === '__tests__' || e.name === 'tests') continue
      out.push(...(await walk(p)))
    } else if (e.isFile() && (e.name.endsWith('.tsx') || e.name.endsWith('.jsx'))) {
      out.push(p)
    }
  }
  return out
}

/** 去掉行注释与块注释,保留行号(用等长空格替换,避免错位) */
function stripComments(src) {
  let out = ''
  let i = 0
  const n = src.length
  let inBlock = false
  let inLine = false
  let inStr = null
  while (i < n) {
    const c = src[i]
    const c2 = src[i + 1]
    if (inBlock) {
      if (c === '*' && c2 === '/') {
        out += '  '
        i += 2
        inBlock = false
        continue
      }
      out += c === '\n' ? '\n' : ' '
      i++
      continue
    }
    if (inLine) {
      if (c === '\n') {
        out += '\n'
        inLine = false
      } else out += ' '
      i++
      continue
    }
    if (inStr) {
      out += c
      if (c === '\\') {
        out += c2 ?? ''
        i += 2
        continue
      }
      if (c === inStr) inStr = null
      i++
      continue
    }
    if (c === '/' && c2 === '*') {
      out += '  '
      i += 2
      inBlock = true
      continue
    }
    if (c === '/' && c2 === '/') {
      out += '  '
      i += 2
      inLine = true
      continue
    }
    if (c === '"' || c === "'" || c === '`') {
      inStr = c
      out += c
      i++
      continue
    }
    out += c
    i++
  }
  return out
}

function findViolations(src) {
  const clean = stripComments(src)
  const hits = []
  const openRe = new RegExp(`<(${GUARDED.join('|')})\\b`, 'g')
  let m
  while ((m = openRe.exec(clean))) {
    // 从标签开始往后找该开标签的结束 `>`(跳过嵌套的 {} 深度)
    let i = openRe.lastIndex
    let brace = 0
    let end = -1
    for (; i < clean.length; i++) {
      const c = clean[i]
      if (c === '{') brace++
      else if (c === '}') brace--
      else if (c === '>' && brace === 0) {
        end = i
        break
      }
    }
    if (end < 0) continue
    const props = clean.slice(openRe.lastIndex, end)
    const styleFn = /style\s*=\s*\{\s*\(/.exec(props)
    if (styleFn) {
      const lineNo = clean.slice(0, openRe.lastIndex).split('\n').length
      hits.push({ line: lineNo, tag: m[1], snippet: props.trim().slice(0, 120) })
    }
  }
  return hits
}

const json = process.argv.includes('--json')
const files = []
for (const r of SCAN_ROOTS) files.push(...(await walk(join(ROOT, r))))

if (files.length === 0) {
  console.error('CHECK-PRESSABLE-STYLE-FN: 取不到输入(未判定)')
  process.exit(2)
}

const all = []
for (const f of files) {
  let src
  try {
    src = readFileSync(f, 'utf8')
  } catch {
    console.error(`CHECK-PRESSABLE-STYLE-FN: 读不到 ${f}(未判定)`)
    process.exit(2)
  }
  if (!src.includes('style={(') && !src.includes('style={ (')) continue
  for (const h of findViolations(src)) all.push({ file: relative(ROOT, f), ...h })
}

if (json) {
  console.log(JSON.stringify({ scanned: files.length, violations: all }, null, 2))
} else {
  console.log(`扫描 ${files.length} 个 .tsx`)
  if (all.length === 0) {
    console.log('CHECK-PRESSABLE-STYLE-FN: 0 处(干净)')
  } else {
    for (const v of all) console.log(`  ${v.file}:${v.line}  <${v.tag}> style={(`)
    console.log(`CHECK-PRESSABLE-STYLE-FN: ${all.length} 处违规 —— 改用 @ihui/ui-native 的 Tappable`)
  }
}
process.exit(all.length === 0 ? 0 : 1)
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
