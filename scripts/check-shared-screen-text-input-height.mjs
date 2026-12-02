#!/usr/bin/env node
// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * Q2-A3「输入框 200% 不裁字」静态门。
 *
 * 射程: packages/app/src/features 下全部业务屏(不含测试)。
 * 被 <TextInput> 或 <TextField>(内部转发 TextInput) 使用、且同时写死
 * height + fontSize、没有 minHeight 兜底的样式 ⇒ 红。
 * 输入框写死高度后, 200% 字号只放大文字不放大盒, 会裁掉上下行高。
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

function collectInputStyles(src) {
  const used = new Map()
  const re = /<(TextInput|TextField)\b/g
  let m
  while ((m = re.exec(src))) {
    const tag = readTag(src, m.index)
    if (!tag) continue
    for (const s of tag.matchAll(/styles\.(\w+)/g)) {
      if (!used.has(s[1])) used.set(s[1], m[1])
    }
  }
  return used
}

/**
 * @param {{ dir?: string }} [opts]
 */
export function checkSharedScreenTextInputHeight(opts = {}) {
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
  let inputTags = 0

  for (const full of files) {
    const file = full.replace(`${ROOT}/`, '').replace(/\\/g, '/')
    const src = readFileSync(full, 'utf8')
    const blocks = collectStyleBlocks(src)
    styles += blocks.size
    const inputStyles = collectInputStyles(src)
    inputTags += [...src.matchAll(/<(?:TextInput|TextField)\b/g)].length

    for (const [name, tagName] of inputStyles) {
      const block = blocks.get(name)
      if (!block) continue
      const height = /\bheight\s*:/.test(block)
      const fontSize = /\bfontSize\s*:/.test(block)
      const hasMinHeight = /\bminHeight\s*:/.test(block)
      if (height && fontSize && !hasMinHeight) {
        violations.push({ file, style: name, tag: tagName, kind: 'input-fixed-height', snippet: block.replace(/\s+/g, ' ').slice(0, 180) })
      }
    }
  }

  return { ok: violations.length === 0, files: files.length, styles, inputTags, violations }
}

function main() {
  const result = checkSharedScreenTextInputHeight()
  if (result.error) {
    console.error(`[shared-screen-text-input-height] 未判定: ${result.error}`)
    process.exit(2)
  }
  if (!result.ok) {
    const byKind = result.violations.reduce((acc, v) => {
      acc[v.kind] = (acc[v.kind] ?? 0) + 1
      return acc
    }, {})
    console.error(`[shared-screen-text-input-height] ❌ files=${result.files} inputTags=${result.inputTags} violations=${result.violations.length} ${JSON.stringify(byKind)}`)
    for (const v of result.violations.slice(0, 50)) console.error(`  ${v.file} styles.${v.style} <${v.tag}> ${v.kind} ${v.snippet}`)
    process.exit(1)
  }
  console.log(`[shared-screen-text-input-height] ✅ files=${result.files} inputTags=${result.inputTags} styles=${result.styles} fixedHeight=0`)
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main()
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
