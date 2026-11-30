#!/usr/bin/env node
// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * Q2-A3「弹层焦点契约」静态门。
 *
 * 射程: packages/app/src/features 下全部业务屏(不含测试)。
 * 每个 <Modal> 必须:
 * ① 有 onRequestClose(Android 返回键可关);
 * ② 首个内容节点有 accessibilityViewIsModal(iOS 把焦点限制在弹层内);
 * ③ 首个内容节点有 onAccessibilityEscape(iOS 双指 Z 手势可逃逸)。
 *
 * 不证明真机焦点顺序、焦点陷阱的实际播报顺序,也不证明弹层关闭后焦点归还原触发器。
 * 退出码:0 通过 / 1 违规 / 2 未判定(目录缺失/扫到 0 文件)。
 */
import { readFileSync, readdirSync, statSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const HERE = dirname(fileURLToPath(import.meta.url))
const ROOT = resolve(HERE, '..')
const DEFAULT_DIR = resolve(ROOT, 'packages/app/src/features')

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
export function checkSharedScreenFocus(opts = {}) {
  const dir = opts.dir ?? DEFAULT_DIR
  let files
  try {
    files = listFiles(dir)
  } catch {
    return { ok: false, error: 'features-dir-missing' }
  }
  if (files.length === 0) return { ok: false, error: 'no-files' }

  const violations = []
  let modals = 0
  let requestClose = 0
  let modalView = 0
  let escape = 0

  for (const full of files) {
    const file = full.replace(`${ROOT}/`, '').replace(/\\/g, '/')
    const src = maskComments(readFileSync(full, 'utf8'))
    const re = /<Modal\b/g
    let m
    while ((m = re.exec(src))) {
      const line = src.slice(0, m.index).split('\n').length
      const open = readTag(src, m.index)
      if (!open) {
        violations.push({ file, line, kind: 'unterminated-modal-tag' })
        continue
      }
      modals += 1
      const tagLine = open.tag.replace(/\s+/g, ' ').slice(0, 220)

      if (/\bonRequestClose\s*=/.test(open.tag)) requestClose += 1
      else violations.push({ file, line, kind: 'modal-without-request-close', snippet: tagLine })

      const childMatch = src.slice(open.end).match(/<(?!\/)([A-Za-z][A-Za-z0-9._-]*)/)
      if (!childMatch) {
        violations.push({ file, line, kind: 'modal-without-content', snippet: tagLine })
        continue
      }
      const childStart = open.end + childMatch.index
      const child = readTag(src, childStart)
      if (!child) {
        violations.push({ file, line, kind: 'modal-unterminated-content', snippet: tagLine })
        continue
      }

      if (/\baccessibilityViewIsModal\b/.test(child.tag)) modalView += 1
      else violations.push({ file, line, kind: 'modal-content-without-modal-view', snippet: tagLine })

      if (/\bonAccessibilityEscape\s*=/.test(child.tag)) escape += 1
      else violations.push({ file, line, kind: 'modal-content-without-escape', snippet: tagLine })
    }
  }

  return { ok: violations.length === 0, files: files.length, modals, requestClose, modalView, escape, violations }
}

function main() {
  const result = checkSharedScreenFocus()
  if (result.error) {
    console.error(`[shared-screen-focus] 未判定: ${result.error}`)
    process.exit(2)
  }
  if (!result.ok) {
    const byKind = result.violations.reduce((acc, v) => {
      acc[v.kind] = (acc[v.kind] ?? 0) + 1
      return acc
    }, {})
    console.error(
      `[shared-screen-focus] ❌ files=${result.files} modals=${result.modals} requestClose=${result.requestClose} modalView=${result.modalView} escape=${result.escape} violations=${result.violations.length} ${JSON.stringify(byKind)}`,
    )
    for (const v of result.violations.slice(0, 60)) console.error(`  ${v.file}:${v.line} ${v.kind} ${v.snippet ?? ''}`)
    process.exit(1)
  }
  console.log(
    `[shared-screen-focus] ✅ files=${result.files} modals=${result.modals} requestClose=${result.requestClose} modalView=${result.modalView} escape=${result.escape}`,
  )
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main()
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
