// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * auth-entry-fields 单一真相源的接线锁。
 *
 * 立因：cstr 与 fingerprintOf 曾在 13 个 *-auth-extract.mjs 里各抄一份
 * （cstr 10 份逐字相同，fingerprintOf 10 份逐字相同 + cursor 参数名不同 +
 * trae/workbuddy 少了显式 'utf8'）。这一族最危险的是"一处 trim 没了、
 * 一处指纹长度变了"，提取结果对不上却各自看着自己那份是对的。
 */
import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import test from 'node:test'
import { fileURLToPath } from 'node:url'

import {
  cstr,
  fingerprintOf,
  pickImportableEntries,
  summarizeEntry,
} from '../lib/auth-entry-fields.mjs'

const LIB_DIR = fileURLToPath(new URL('../lib/', import.meta.url))
const FILES = readdirSync(LIB_DIR).filter((f) => f.endsWith('-auth-extract.mjs'))

test('A1 任何提取器都不再自带 cstr / fingerprintOf / 摘要函数定义', () => {
  assert.ok(FILES.length >= 10, `扫描面异常，只找到 ${FILES.length} 个提取器`)
  for (const f of FILES) {
    const src = readFileSync(join(LIB_DIR, f), 'utf8')
    assert.ok(!/function cstr\(/.test(src), `${f} 仍在本地定义 cstr`)
    assert.ok(!/function fingerprintOf\(/.test(src), `${f} 仍在本地定义 fingerprintOf`)
    assert.ok(!/function summarizeEntry\(/.test(src), `${f} 仍在本地定义 summarizeEntry`)
    assert.ok(
      !/function pickImportableEntries\(/.test(src),
      `${f} 仍在本地定义 pickImportableEntries`,
    )
  }
})

test('A2 用到的提取器都从 auth-entry-fields 引入', () => {
  for (const f of FILES) {
    const src = readFileSync(join(LIB_DIR, f), 'utf8')
    // 只约束"确实在调这两个工具"的文件：有些提取器（如 raccoon）压根不用它们。
    const uses = /\bcstr\(|\bfingerprintOf\(/.test(src)
    if (!uses) continue
    assert.match(src, /from '\.\/auth-entry-fields\.mjs'/, `${f} 未接共享字段工具`)
  }
})

test('A3 cstr 只接受字符串并去掉前后空白', () => {
  assert.equal(cstr('  abc  '), 'abc')
  assert.equal(cstr(''), '')
  assert.equal(cstr(undefined), '')
  assert.equal(cstr(null), '')
  assert.equal(cstr(123), '')
  assert.equal(cstr({ a: 1 }), '')
})

test('A4 fingerprintOf 固定 12 位十六进制且同值同指纹', () => {
  const a = fingerprintOf('token-abc')
  assert.match(a, /^[0-9a-f]{12}$/)
  assert.equal(a, fingerprintOf('token-abc'))
  assert.notEqual(a, fingerprintOf('token-abd'))
  assert.equal(fingerprintOf(''), fingerprintOf(''))
  assert.match(fingerprintOf(undefined), /^[0-9a-f]{12}$/)
})

test('A5 指纹不回显原值', () => {
  const secret = 'super-secret-token-value'
  assert.ok(!fingerprintOf(secret).includes(secret))
})

test('A6 summarizeEntry 空条目走占位符且零明文', () => {
  const s = summarizeEntry(undefined)
  assert.equal(s.source, '(未知源)')
  assert.equal(s.key, '(未知键)')
  assert.equal(s.host, '-')
  assert.equal(s.valueLength, 0)
  assert.equal(s.valueFingerprint, '-')

  const real = summarizeEntry({ source: 'chrome', key: 'sid', host: 'a.b', value: 'secret' })
  assert.equal(real.valueLength, 6)
  assert.match(real.valueFingerprint, /^[0-9a-f]{12}$/)
  assert.ok(!JSON.stringify(real).includes('secret'), '摘要不得出现明文')
})

test('A7 pickImportableEntries 只按值是否为空分流并如实计数', () => {
  const valid = { source: 'x', key: 'k', value: 'v' }
  const r = pickImportableEntries([valid, { value: '' }, { value: null }, { value: '   ' }])
  assert.equal(r.valid.length, 1, '只有真值可导入；空串/null/纯空白都不算')
  assert.equal(r.skipped, 3)
  assert.equal(pickImportableEntries(null).valid.length, 0)
  assert.equal(pickImportableEntries(null).skipped, 0)
})

test('A8 doubao 提取器仍以命名导出提供摘要函数（continuity-face 依赖）', async () => {
  const m = await import('../lib/doubao-auth-extract.mjs')
  assert.equal(typeof m.summarizeEntry, 'function')
  assert.equal(typeof m.pickImportableEntries, 'function')
})
