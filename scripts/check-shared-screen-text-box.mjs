#!/usr/bin/env node
// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * Q2-A3「200% 字号不裁字」静态门。
 *
 * 射程: packages/app/src/features 下全部业务屏(不含测试)。
 * 只抓两类确定会随字号放大而裁字的写法:
 * ① 文字徽标/图标同时写死 width + height + fontSize + overflow:'hidden';
 * ② 被 <Text> 使用的样式同时写死 height + fontSize, 且没有 minHeight 兜底。
 * 固定高度的 TextInput 与按行截断的 numberOfLines 不在本门射程。
 *
 * 退出码:0 通过 / 1 违规 / 2 未判定(目录缺失/扫到 0 文件)。
 */
import { readFileSync, readdirSync, statSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const HERE = dirname(fileURLToPath(import.meta.url))
const ROOT = resolve(HERE, '..')
const DEFAULT_DIR = resolve(ROOT, 'packages/app/src/features')

function readTag(src, start) {
  let quote = null
  let depth = 0
  for (let i = start; i < src.length; i += 1) {
    const ch = src[i]
    if (quote) {
      if (ch === quote && src[i - 1] !== '\\') quote = null
      continue
    }
    if (ch === '"' || ch === "'") {
      quote = ch
      continue
    }
    if (ch === '{') depth += 1
    else if (ch === '}') depth -= 1
    else if (ch === '>' && depth === 0) return src.slice(start, i + 1)
  }
  return null
}

function listFiles(dir) {
  const out = []
  for (const name of readdirSync(dir)) {
    const full = join(dir, name)
    const st = statSync(full)
    if (st.isDirectory()) {
      out.push(...listFiles(full))
      continue
    }
    if (!/\.tsx$/.test(name) || /\.test\./.test(name)) continue
    out.push(full)
  }
  return out
}

function collectStyleBlocks(src) {
  const blocks = new Map()
  for (const m of src.matchAll(/(\w+)\s*:\s*\{([^{}]*)\}/g)) {
    if (!blocks.has(m[1])) blocks.set(m[1], m[2])
  }
  return blocks
}

function usedByTextTags(src) {
  const used = new Set()
  const re = /<Text\b/g
  let m
  while ((m = re.exec(src))) {
    const tag = readTag(src, m.index)
    if (!tag) continue
    for (const s of tag.matchAll(/styles\.(\w+)/g)) used.add(s[1])
  }
  return used
}

/**
 * @param {{ dir?: string }} [opts]
 */
export function checkSharedScreenTextBox(opts = {}) {
  const dir = opts.dir ?? DEFAULT_DIR
  let files
  try {
    files = listFiles(dir)
  } catch {
    return { ok: false, error: 'features-dir-missing' }
  }
  if (files.length === 0) return { ok: false, error: 'no-files' }

  const violations = []
  let styles = 0

  for (const full of files) {
    const file = full.replace(`${ROOT}/`, '').replace(/\\/g, '/')
    const src = readFileSync(full, 'utf8')
    const blocks = collectStyleBlocks(src)
    styles += blocks.size
    const textStyles = usedByTextTags(src)

    for (const [name, block] of blocks) {
      const width = /\bwidth\s*:/.test(block)
      const height = /\bheight\s*:/.test(block)
      const fontSize = /\bfontSize\s*:/.test(block)
      const clip = /overflow\s*:\s*['"]hidden['"]/.test(block)
      const minHeight = /\bminHeight\s*:/.test(block)

      if (width && height && fontSize && clip) {
        violations.push({ file, style: name, kind: 'fixed-text-box', snippet: block.replace(/\s+/g, ' ').slice(0, 180) })
      }
      if (textStyles.has(name) && height && fontSize && !minHeight) {
        violations.push({ file, style: name, kind: 'text-fixed-height', snippet: block.replace(/\s+/g, ' ').slice(0, 180) })
      }
    }
  }

  return { ok: violations.length === 0, files: files.length, styles, violations }
}

function main() {
  const result = checkSharedScreenTextBox()
  if (result.error) {
    console.error(`[shared-screen-text-box] 未判定: ${result.error}`)
    process.exit(2)
  }
  if (!result.ok) {
    const byKind = result.violations.reduce((acc, v) => {
      acc[v.kind] = (acc[v.kind] ?? 0) + 1
      return acc
    }, {})
    console.error(`[shared-screen-text-box] ❌ files=${result.files} styles=${result.styles} violations=${result.violations.length} ${JSON.stringify(byKind)}`)
    for (const v of result.violations.slice(0, 40)) console.error(`  ${v.file} styles.${v.style} ${v.kind} ${v.snippet}`)
    process.exit(1)
  }
  console.log(`[shared-screen-text-box] ✅ files=${result.files} styles=${result.styles} fixedBox=0 textFixedHeight=0`)
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main()
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
