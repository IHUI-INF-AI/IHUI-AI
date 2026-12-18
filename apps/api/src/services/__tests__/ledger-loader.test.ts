// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'

import { loadLedger } from '../fin-accounting/ledger-loader.js'

const API_ROOT = fileURLToPath(new URL('../../../', import.meta.url))
const SRC_SERVICES = join(API_ROOT, 'src', 'services', 'fin-accounting')

const CONSUMERS = ['ledger-report-service.ts', 'year-end-service.ts']

describe('fin-accounting 账套读取单一真相源', () => {
  it('loadLedger 是函数（模块可加载）', () => {
    expect(typeof loadLedger).toBe('function')
  })

  it('报表域不再内联第二份账套读取', () => {
    const text = readFileSync(join(SRC_SERVICES, 'ledger-report-service.ts'), 'utf8')
    expect(text).not.toContain('async function loadLedger')
    expect(text).toContain("from './ledger-loader.js'")
  })

  it('年结域不再内联第二份账套读取', () => {
    const text = readFileSync(join(SRC_SERVICES, 'year-end-service.ts'), 'utf8')
    expect(text).not.toContain('async function loadLedger')
    expect(text).toContain("from './ledger-loader.js'")
  })

  it('两个消费方都不再直接引用 finLedger 表', () => {
    for (const file of CONSUMERS) {
      const text = readFileSync(join(SRC_SERVICES, file), 'utf8')
      expect(text, `${file} 仍直接引用 finLedger`).not.toContain('finLedger')
    }
  })

  it('账套不存在错误码只在 loader 出现一次', () => {
    const loader = readFileSync(join(SRC_SERVICES, 'ledger-loader.ts'), 'utf8')
    expect(loader.split('FIN_LEDGER_NOT_FOUND').length - 1).toBe(1)
    for (const file of CONSUMERS) {
      const text = readFileSync(join(SRC_SERVICES, file), 'utf8')
      expect(text, `${file} 仍自带 FIN_LEDGER_NOT_FOUND`).not.toContain('FIN_LEDGER_NOT_FOUND')
    }
  })
})
