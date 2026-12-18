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
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs'
import { listTsxFiles, readJsxTag } from './lib/scan-utils.mjs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const HERE = dirname(fileURLToPath(import.meta.url))
const ROOT = resolve(HERE, '..')
const DEFAULT_DIR = resolve(ROOT, 'packages/app/src/features')

// JSX 标签跨度读法走 lib/scan-utils.readJsxTag(单一真相源,2026-12-15 五份副本清零);
// 本门沿用「只要标签原文」的旧契约,故取 .tag。
const readTag = (src, start) => readJsxTag(src, start)?.tag ?? null
function listFiles(dir) {
  return listTsxFiles(dir)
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
  if (!existsSync(dir) || !statSync(dir).isDirectory()) return { ok: false, error: 'features-dir-missing' }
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
