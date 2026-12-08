#!/usr/bin/env node
// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * Q2-A3「全量共享屏读屏契约」静态门。
 *
 * 射程: packages/app/src/features 下全部业务屏(不含测试),不再只点名 Top 50。
 * 每个可点元素必须有 accessibilityRole,并有可读名称(显式 label 或屏内文字);
 * 纯图标按钮没有文字时必须显式 label。每个 TextInput 必须有 label、placeholder
 * 或 {...rest} 透传。
 *
 * 不证明真机 TalkBack/VoiceOver 播报、焦点顺序、焦点陷阱、弹层焦点归还。
 * 退出码:0 通过 / 1 违规 / 2 未判定(目录缺失/扫到 0 文件)。
 */
import { readFileSync, readdirSync, statSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const HERE = dirname(fileURLToPath(import.meta.url))
const ROOT = resolve(HERE, '..')
const DEFAULT_DIR = resolve(ROOT, 'packages/app/src/features')
const TOUCH = new Set(['Pressable', 'TouchableOpacity', 'TouchableHighlight', 'TouchableWithoutFeedback'])

function maskComments(src) {
  return src
    .replace(/\/\*[\s\S]*?\*\//g, (m) => ' '.repeat(m.length))
    .replace(/(^|[^\:])\/\/[^\n]*/g, (m, p1) => p1 + ' '.repeat(m.length - p1.length))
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

function hasReadableContent(src, tagName, openEnd, closeStart) {
  if (closeStart < 0) return false
  const body = src.slice(openEnd, closeStart)
  if (/<Text\b/.test(body)) {
    const textBody = body.match(/<Text\b[^>]*>([\s\S]*?)<\/Text>/)
    if (textBody) {
      const plain = textBody[1].replace(/<[^>]*>/g, ' ')
      if (/[A-Za-z0-9\u4e00-\u9fa5]/.test(plain)) return true
      if (/\{[^{}]*[A-Za-z\u4e00-\u9fa5][^{}]*\}/.test(plain)) return true
    }
  }
  const plain = body.replace(/<[^>]*>/g, ' ')
  return /(^|[\s>])[A-Za-z0-9\u4e00-\u9fa5][^<>{}]{1,}/.test(plain)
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

/**
 * @param {{ dir?: string }} [opts]
 */
export function checkSharedScreenA11y(opts = {}) {
  const dir = opts.dir ?? DEFAULT_DIR
  let files
  try {
    files = listFiles(dir)
  } catch {
    return { ok: false, error: 'features-dir-missing' }
  }
  if (files.length === 0) return { ok: false, error: 'no-files' }

  const violations = []
  let touchables = 0
  let textInputs = 0
  let named = 0
  for (const full of files) {
    const file = full.replace(`${ROOT}/`, '').replace(/\\/g, '/')
    const src = maskComments(readFileSync(full, 'utf8'))
    const re = /<(Pressable|TouchableOpacity|TouchableHighlight|TouchableWithoutFeedback|TextInput)\b/g
    let m
    while ((m = re.exec(src))) {
      const tagName = m[1]
      const line = src.slice(0, m.index).split('\n').length
      const open = readTag(src, m.index)
      if (!open) {
        violations.push({ file, tag: tagName, line, kind: 'unterminated-tag' })
        continue
      }
      const tagLine = open.tag.replace(/\s+/g, ' ').slice(0, 200)
      if (tagName === 'TextInput') {
        textInputs += 1
        const hasLabel = /\baccessibilityLabel\s*=/.test(open.tag)
        const hasSpread = /\{\s*\.\.\.rest\s*\}/.test(open.tag)
        const hasPlaceholder = /\bplaceholder\s*=/.test(open.tag)
        if (!hasLabel && !hasSpread && !hasPlaceholder) {
          violations.push({ file, tag: tagName, line, kind: 'textinput-without-name', snippet: tagLine })
        }
        continue
      }
      touchables += 1
      if (!/\baccessibilityRole\s*=/.test(open.tag)) {
        violations.push({ file, tag: tagName, line, kind: 'touchable-without-role', snippet: tagLine })
      }
      const explicitLabel = /\baccessibilityLabel\s*=/.test(open.tag)
      const close = src.indexOf(`</${tagName}>`, open.end)
      const readable = explicitLabel || hasReadableContent(src, tagName, open.end, close)
      if (!readable) {
        violations.push({ file, tag: tagName, line, kind: 'touchable-without-name', snippet: tagLine })
      } else {
        named += 1
      }
    }
  }

  return { ok: violations.length === 0, files: files.length, touchables, textInputs, named, violations }
}

function main() {
  const result = checkSharedScreenA11y()
  if (result.error) {
    console.error(`[shared-screen-a11y] 未判定: ${result.error}`)
    process.exit(2)
  }
  if (!result.ok) {
    const byKind = result.violations.reduce((acc, v) => {
      acc[v.kind] = (acc[v.kind] ?? 0) + 1
      return acc
    }, {})
    console.error(
      `[shared-screen-a11y] ❌ files=${result.files} touchables=${result.touchables} textinputs=${result.textInputs} violations=${result.violations.length} ${JSON.stringify(byKind)}`,
    )
    for (const v of result.violations.slice(0, 60)) console.error(`  ${v.file}:${v.line} <${v.tag}> ${v.kind} ${v.snippet ?? ''}`)
    if (result.violations.length > 60) console.error(`  ... 其余 ${result.violations.length - 60} 条加 --verbose 或看 JSON`)
    process.exit(1)
  }
  console.log(
    `[shared-screen-a11y] ✅ files=${result.files} touchables=${result.touchables} textinputs=${result.textInputs} named=${result.named}/${result.touchables}`,
  )
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main()
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
