#!/usr/bin/env node
// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * Q2-A3「200% 字号」静态门。
 *
 * 只判两件不需要真机布局就能断定的事:
 *   ① 手动缩放通道的上限必须 ≥ 2.0。共享屏里凡 `allowFontScaling={false}` 的内容文字,
 *      靠 `scaleText()` 自己乘倍率;上限若还是 1.4,系统字号 200% 时仍只放大 1.4 倍。
 *   ② 每一处 `allowFontScaling={false}` 所在的 <Text> 开标签必须同时出现 `scaleText(`。
 *      没有它就是纯关闭缩放 —— 用户在系统里调大字号,这段字永远不变。
 *
 * 不判:固定 height 是否裁切、numberOfLines 截断、图标/容器是否同比长。这些需要真机
 * 200% 巡检或布局引擎,静态门不冒充已通过。
 *
 * 退出码:0 通过 / 1 有违规 / 2 未判定(目标或常量缺失)。
 */
import { stripJsCommentsKeepUrl } from './lib/scan-utils.mjs'
import { readFileSync, readdirSync, statSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const HERE = dirname(fileURLToPath(import.meta.url))
const ROOT = resolve(HERE, '..')
const DEFAULT_APP = resolve(ROOT, 'packages/app/src')

export const MIN_MULTIPLIER = 2.0

function stripComments(src) {
  return stripJsCommentsKeepUrl(src)
}

function walkTsx(dir, out = []) {
  for (const name of readdirSync(dir)) {
    if (name === 'node_modules' || name === '__tests__') continue
    const full = join(dir, name)
    const st = statSync(full)
    if (st.isDirectory()) {
      walkTsx(full, out)
      continue
    }
    if (/\.tsx?$/.test(name) && !/\.test\.tsx?$/.test(name)) out.push(full)
  }
  return out
}

/**
 * @param {{ appRoot?: string }} [opts]
 * @returns {{ ok: boolean, error?: string, cap?: number, optOuts?: number, violations?: object[] }}
 */
export function checkFontScale(opts = {}) {
  const appRoot = opts.appRoot ?? DEFAULT_APP
  const moreLink = join(appRoot, 'components', 'MoreLink.tsx')
  let capSource
  try {
    capSource = readFileSync(moreLink, 'utf8')
  } catch {
    return { ok: false, error: 'morelink-missing' }
  }
  const capMatch = /const\s+MAX_FONT_MULTIPLIER\s*=\s*(\d+(?:\.\d+)?)/.exec(capSource)
  if (!capMatch) return { ok: false, error: 'cap-unparseable' }
  const cap = Number(capMatch[1])

  const violations = []
  const files = [...walkTsx(join(appRoot, 'features')), ...walkTsx(join(appRoot, 'components'))]

  let optOuts = 0
  for (const file of files) {
    const src = stripComments(readFileSync(file, 'utf8'))
    const re = /allowFontScaling\s*=\s*\{false\}/g
    let m
    while ((m = re.exec(src))) {
      optOuts += 1
      const openRe = /<(Text|TextInput)\b/g
      let open = null
      let om
      while ((om = openRe.exec(src)) && om.index < m.index) open = { idx: om.index, name: om[1] }
      if (!open) {
        violations.push({ file, index: m.index, kind: 'opt-out-outside-text' })
        continue
      }
      const tagEnd = src.indexOf('>', m.index)
      const tag = src.slice(open.idx, tagEnd === -1 ? src.length : tagEnd + 1)
      if (!/\bscaleText\s*\(/.test(tag)) {
        violations.push({
          file,
          index: m.index,
          kind: 'opt-out-without-scaleText',
          tag: tag.slice(0, 160),
        })
      }
    }

    const literalRe = /maxFontSizeMultiplier\s*=\s*\{\s*(\d+(?:\.\d+)?)\s*\}/g
    let lm
    while ((lm = literalRe.exec(src))) {
      if (Number(lm[1]) < MIN_MULTIPLIER) {
        violations.push({
          file,
          index: lm.index,
          kind: 'max-multiplier-below-200',
          value: Number(lm[1]),
        })
      }
    }
  }

  if (cap < MIN_MULTIPLIER) {
    violations.push({ file: 'components/MoreLink.tsx', kind: 'cap-below-200', value: cap })
  }

  return { ok: violations.length === 0, cap, optOuts, files: files.length, violations }
}

function rel(file) {
  return file.replace(/\\/g, '/').replace(`${ROOT.replace(/\\/g, '/')}/`, '')
}

function main() {
  const result = checkFontScale()
  if (result.error) {
    console.error(`[shared-screen-font-scale] 未判定: ${result.error}`)
    process.exit(2)
  }
  if (!result.ok) {
    console.error(
      `[shared-screen-font-scale] ❌ cap=${result.cap} optouts=${result.optOuts} violations=${result.violations.length}`,
    )
    for (const v of result.violations) {
      const where = v.file.startsWith('components/') ? v.file : rel(v.file)
      console.error(`  ${where} ${v.kind}${v.value !== undefined ? ` value=${v.value}` : ''}`)
    }
    process.exit(1)
  }
  console.log(
    `[shared-screen-font-scale] ✅ cap=${result.cap.toFixed(1)} optouts=${result.optOuts} all-manual=true files=${result.files}`,
  )
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main()
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
