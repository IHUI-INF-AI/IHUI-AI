#!/usr/bin/env node
// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * Q2-A3「共享组件读屏契约」静态门。
 *
 * 只判共享组件库(packages/app/src/components/*.tsx)里可机器确认的三件事:
 *   ① Pressable / TouchableOpacity / TouchableHighlight / TouchableWithoutFeedback
 *      必须显式写 accessibilityRole;
 *   ② 同一开标签必须有 accessibilityLabel(可来自 props,但必须显式绑定);
 *   ③ TextInput 必须有 accessibilityLabel、placeholder 或 {...rest} 透传。
 *
 * 不判业务屏里的 800+ 个可点元素、读屏播报顺序、焦点陷阱与真机 TalkBack/VoiceOver;
 * 那些要逐屏人工验收,静态门不冒充。
 *
 * 退出码:0 通过 / 1 违规 / 2 未判定(目录缺失)。
 */
import { readFileSync, readdirSync, statSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const HERE = dirname(fileURLToPath(import.meta.url))
const ROOT = resolve(HERE, '..')
const DEFAULT_DIR = resolve(ROOT, 'packages/app/src/components')
const TOUCH = new Set(['Pressable', 'TouchableOpacity', 'TouchableHighlight', 'TouchableWithoutFeedback'])

function stripComments(src) {
  return src
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/(^|[^\:])\/\/[^\n]*/g, '$1')
}

/** 从 `<Tag` 起找到开标签的 `>`,跳过引号与 `{...}`（onPress 的 `=>` 不会误截）。 */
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

/**
 * @param {{ dir?: string }} [opts]
 */
export function checkComponentA11y(opts = {}) {
  const dir = opts.dir ?? DEFAULT_DIR
  let names
  try {
    names = readdirSync(dir).filter((n) => n.endsWith('.tsx') && !n.includes('.test.'))
  } catch {
    return { ok: false, error: 'components-dir-missing' }
  }

  const violations = []
  let touchables = 0
  let textInputs = 0
  for (const name of names) {
    const full = join(dir, name)
    if (!statSync(full).isFile()) continue
    const src = stripComments(readFileSync(full, 'utf8'))
    const re = /<(Pressable|TouchableOpacity|TouchableHighlight|TouchableWithoutFeedback|TextInput)\b/g
    let m
    while ((m = re.exec(src))) {
      const tagName = m[1]
      const tag = readTag(src, m.index)
      if (!tag) {
        violations.push({ file: name, tag: tagName, kind: 'unterminated-tag' })
        continue
      }
      if (tagName === 'TextInput') {
        textInputs += 1
        const hasLabel = /\baccessibilityLabel\s*=/.test(tag)
        const hasSpread = /\{\s*\.\.\.rest\s*\}/.test(tag)
        const hasPlaceholder = /\bplaceholder\s*=/.test(tag)
        if (!hasLabel && !hasSpread && !hasPlaceholder) {
          violations.push({ file: name, tag: tagName, kind: 'textinput-without-name' })
        }
        continue
      }
      touchables += 1
      if (!/\baccessibilityRole\s*=/.test(tag)) {
        violations.push({ file: name, tag: tagName, kind: 'touchable-without-role' })
      }
      if (!/\baccessibilityLabel\s*=/.test(tag)) {
        violations.push({ file: name, tag: tagName, kind: 'touchable-without-label' })
      }
    }
  }

  return { ok: violations.length === 0, touchables, textInputs, files: names.length, violations }
}

function main() {
  const result = checkComponentA11y()
  if (result.error) {
    console.error(`[shared-component-a11y] 未判定: ${result.error}`)
    process.exit(2)
  }
  if (!result.ok) {
    console.error(`[shared-component-a11y] ❌ touchables=${result.touchables} textinputs=${result.textInputs} violations=${result.violations.length}`)
    for (const v of result.violations) console.error(`  ${v.file} <${v.tag}> ${v.kind}`)
    process.exit(1)
  }
  console.log(
    `[shared-component-a11y] ✅ files=${result.files} touchables=${result.touchables} textinputs=${result.textInputs} named=true`,
  )
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main()
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
