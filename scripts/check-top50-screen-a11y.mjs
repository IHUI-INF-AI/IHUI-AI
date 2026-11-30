#!/usr/bin/env node
// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * Q2-A3「Top 50 屏无障碍静态体检」。
 *
 * 点名表在 scripts/data/top50-screens-a11y.json,只覆盖真实可达链路上的 50 个高价值屏,
 * 不冒充全量 323 个共享屏。每屏核验:
 *   ① 每个 Pressable / Touchable* 开标签必须显式写 accessibilityRole;
 *   ② 同一开标签必须有 accessibilityLabel,或屏内自带可读文字(Text / 裸文本);
 *      纯图标按钮没有文字时必须有 accessibilityLabel;
 *   ③ TextInput 必须有 accessibilityLabel、placeholder 或 {...rest} 透传。
 *
 * 不证明真机 TalkBack/VoiceOver 播报顺序、焦点陷阱、200% 字号无裁切;
 * 那些必须真机巡检,静态门不冒充。
 *
 * 退出码:0 通过 / 1 违规 / 2 未判定(点名表缺失或条目缺文件)。
 */
import { readFileSync, statSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const HERE = dirname(fileURLToPath(import.meta.url))
const ROOT = resolve(HERE, '..')
const DEFAULT_MANIFEST = resolve(ROOT, 'scripts/data/top50-screens-a11y.json')
const TOUCH = new Set([
  'Pressable',
  'TouchableOpacity',
  'TouchableHighlight',
  'TouchableWithoutFeedback',
])

/** 把注释替换为等长空格,保证行号与下标不变。 */
function maskComments(src) {
  return src
    .replace(/\/\*[\s\S]*?\*\//g, (m) => ' '.repeat(m.length))
    .replace(/(^|[^\:])\/\/[^\n]*/g, (m, p1) => p1 + ' '.repeat(m.length - p1.length))
}

/** 从 `<Tag` 起找到开标签的 `>`,跳过引号与 `{...}`;返回标签文本与结束下标。 */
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

/** 找 `</Tag>` 的起点;自闭合返回 -1。 */
function closingIndex(src, tagName, from) {
  const close = src.indexOf(`</${tagName}>`, from)
  return close
}

/** 判断可点元素内部是否有可被读屏当成名称的文字。 */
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
  // 裸文本(非标签内)也算名称;纯 {...} 图标子树不算。
  return /(^|[\s>])[A-Za-z0-9\u4e00-\u9fa5][^<>{}]{1,}/.test(plain)
}

/**
 * @param {{ manifestPath?: string, root?: string }} [opts]
 */
export function checkTop50A11y(opts = {}) {
  const manifestPath = opts.manifestPath ?? DEFAULT_MANIFEST
  const root = opts.root ?? ROOT
  let manifest
  try {
    manifest = JSON.parse(readFileSync(manifestPath, 'utf8'))
  } catch {
    return { ok: false, error: 'manifest-missing-or-invalid' }
  }
  const entries = Array.isArray(manifest.entries) ? manifest.entries : []
  if (entries.length !== 50) {
    return { ok: false, error: `manifest-count-${entries.length}` }
  }

  const violations = []
  let touchables = 0
  let textInputs = 0
  let labeledTouchables = 0
  const perScreen = []
  for (const entry of entries) {
    const full = resolve(root, entry.shared)
    let srcRaw
    try {
      if (!statSync(full).isFile()) throw new Error('not-file')
      srcRaw = readFileSync(full, 'utf8')
    } catch {
      return { ok: false, error: `missing-screen:${entry.shared}` }
    }
    const src = maskComments(srcRaw)
    let screenTouchables = 0
    let screenViolations = 0
    const re =
      /<(Pressable|TouchableOpacity|TouchableHighlight|TouchableWithoutFeedback|TextInput)\b/g
    let m
    while ((m = re.exec(src))) {
      const tagName = m[1]
      const line = src.slice(0, m.index).split('\n').length
      const open = readTag(src, m.index)
      if (!open) {
        violations.push({
          id: entry.id,
          file: entry.shared,
          tag: tagName,
          line,
          kind: 'unterminated-tag',
        })
        screenViolations += 1
        continue
      }
      if (tagName === 'TextInput') {
        textInputs += 1
        const hasLabel = /\baccessibilityLabel\s*=/.test(open.tag)
        const hasSpread = /\{\s*\.\.\.rest\s*\}/.test(open.tag)
        const hasPlaceholder = /\bplaceholder\s*=/.test(open.tag)
        if (!hasLabel && !hasSpread && !hasPlaceholder) {
          violations.push({
            id: entry.id,
            file: entry.shared,
            tag: tagName,
            line,
            kind: 'textinput-without-name',
          })
          screenViolations += 1
        }
        continue
      }
      touchables += 1
      screenTouchables += 1
      if (!/\baccessibilityRole\s*=/.test(open.tag)) {
        violations.push({
          id: entry.id,
          file: entry.shared,
          tag: tagName,
          line,
          kind: 'touchable-without-role',
        })
        screenViolations += 1
      }
      const explicitLabel = /\baccessibilityLabel\s*=/.test(open.tag)
      const close = closingIndex(src, tagName, open.end)
      const readable = explicitLabel || hasReadableContent(src, tagName, open.end, close)
      if (!readable) {
        violations.push({
          id: entry.id,
          file: entry.shared,
          tag: tagName,
          line,
          kind: 'touchable-without-name',
        })
        screenViolations += 1
      } else {
        labeledTouchables += 1
      }
    }
    perScreen.push({ id: entry.id, touchables: screenTouchables, violations: screenViolations })
  }

  return {
    ok: violations.length === 0,
    screens: entries.length,
    touchables,
    textInputs,
    labeledTouchables,
    violations,
    perScreen,
  }
}

function main() {
  const result = checkTop50A11y()
  if (result.error) {
    console.error(`[top50-screen-a11y] 未判定: ${result.error}`)
    process.exit(2)
  }
  if (!result.ok) {
    const byKind = result.violations.reduce((acc, v) => {
      acc[v.kind] = (acc[v.kind] ?? 0) + 1
      return acc
    }, {})
    console.error(
      `[top50-screen-a11y] ❌ screens=${result.screens} touchables=${result.touchables} textinputs=${result.textInputs} violations=${result.violations.length} ${JSON.stringify(byKind)}`,
    )
    for (const v of result.violations) console.error(`  ${v.id}:${v.line} <${v.tag}> ${v.kind}`)
    process.exit(1)
  }
  console.log(
    `[top50-screen-a11y] ✅ screens=${result.screens} touchables=${result.touchables} textinputs=${result.textInputs} named=${result.labeledTouchables}/${result.touchables}`,
  )
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main()
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
