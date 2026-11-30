#!/usr/bin/env node
// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * Top 50 屏可点元素补角色的一次性维护脚本。
 *
 * 只做一件事: 给点名表里缺 accessibilityRole 的 Pressable / Touchable* 开标签补
 * accessibilityRole="button"; 有 accessibilityState.selected 的补 "tab"。
 * 不改名称、不改布局、不碰其它标签。默认 dry-run, --write 才落盘。
 */
import { readFileSync, writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const HERE = dirname(fileURLToPath(import.meta.url))
const ROOT = resolve(HERE, '..')
const MANIFEST = resolve(ROOT, 'scripts/data/top50-screens-a11y.json')
const TOUCH = ['Pressable', 'TouchableOpacity', 'TouchableHighlight', 'TouchableWithoutFeedback']

/** 把注释替换为等长空格,保证下标不变。 */
function maskComments(src) {
  const block = /\/\*[\s\S]*?\*\//g
  const line = /(^|[^\:])\/\/[^\n]*/g
  return src
    .replace(block, (m) => ' '.repeat(m.length))
    .replace(line, (m, p1) => p1 + ' '.repeat(m.length - p1.length))
}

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
    else if (ch === '>' && depth === 0) return { tag: src.slice(start, i + 1), end: i + 1 }
  }
  return null
}

const write = process.argv.includes('--write')
const manifest = JSON.parse(readFileSync(MANIFEST, 'utf8'))
let total = 0
for (const entry of manifest.entries) {
  const file = resolve(ROOT, entry.shared)
  const src = readFileSync(file, 'utf8')
  const masked = maskComments(src)
  const inserts = []
  for (const tagName of TOUCH) {
    const re = new RegExp(`<${tagName}\\b`, 'g')
    let m
    while ((m = re.exec(masked))) {
      const open = readTag(masked, m.index)
      if (!open) continue
      if (/\baccessibilityRole\s*=/.test(open.tag)) continue
      const role = /accessibilityState\s*=\s*\{\{[^}]*selected/.test(open.tag) ? 'tab' : 'button'
      inserts.push({ at: m.index + 1 + tagName.length, text: ` accessibilityRole="${role}"` })
    }
  }
  if (inserts.length === 0) continue
  inserts.sort((a, b) => b.at - a.at)
  let next = src
  for (const ins of inserts) next = next.slice(0, ins.at) + ins.text + next.slice(ins.at)
  total += inserts.length
  console.log(`${write ? 'write' : 'plan'} ${entry.shared} +${inserts.length}`)
  if (write) writeFileSync(file, next, 'utf8')
}
console.log(`${write ? '写入' : '计划'} ${total} 处`)
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
