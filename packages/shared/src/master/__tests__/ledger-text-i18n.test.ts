// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
/**
 * 账本动态话术五语言守卫（2026-12-29）：
 * 递话读账本、叫醒空闲员工：传翻译器按当前语言输出；不传/缺词条回落旧中文。
 */
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import {
  buildLedgerPrompt,
  buildWakeIdlePrompt,
  LEDGER_PROMPT,
  type LedgerEmployee,
  type MasterTextFn,
} from '../index'

const LOCALES = ['zh-CN', 'zh-TW', 'en', 'ja', 'ko'] as const
const KEYS = [
  'ledgerPrompt',
  'wakeIdleHead',
  'wakeIdleMore',
  'wakeIdleAsk',
  'wakeIdleJoin',
  'nameQuote',
] as const

function load(locale: string) {
  return JSON.parse(
    readFileSync(resolve(__dirname, `../../../../i18n/messages/shared/${locale}.json`), 'utf8'),
  ) as { master: { ledgerText: Record<string, string> } }
}

function translatorFor(locale: string): MasterTextFn {
  const dict = load(locale)
  return (key, values) => {
    let node: unknown = dict
    for (const part of key.split('.')) node = (node as Record<string, unknown> | undefined)?.[part]
    if (typeof node !== 'string') return key
    if (!values) return node
    return node.replace(/\{(\w+)\}/g, (m, k) => (k in values ? String(values[k]) : m))
  }
}

function employee(title: string, runs7d = 0, status = 'active'): LedgerEmployee {
  return {
    id: title,
    title,
    sourceLabel: 'test',
    status,
    runs7d,
    runsTotal: runs7d,
    successRate: 1,
    costPoints7d: 0,
    lastRunStatus: null,
    lastRunAt: null,
  }
}

describe('ledger dynamic text i18n', () => {
  it('五语言词条对齐且非空', () => {
    for (const locale of LOCALES) {
      const dict = load(locale).master.ledgerText
      for (const key of KEYS) {
        expect(typeof dict[key], `${locale}.${key}`).toBe('string')
        expect(dict[key]!.trim().length, `${locale}.${key}`).toBeGreaterThan(0)
      }
    }
  })

  it('传翻译器时逐语言输出，不泄露词条键', () => {
    const idle = [employee('冷板凳写手'), employee('刚入职的剪辑'), employee('干活的运营', 3)]
    const en = buildWakeIdlePrompt(idle, translatorFor('en'))!
    expect(en).toContain('2 employees')
    expect(en).toContain('"冷板凳写手"')
    expect(en).not.toContain('干活的运营')
    expect(en).not.toContain('master.')
    expect(buildLedgerPrompt(translatorFor('en'))).not.toBe(LEDGER_PROMPT)
    expect(buildLedgerPrompt(translatorFor('en'))).toContain('run_summary')

    for (const locale of LOCALES) {
      const t = translatorFor(locale)
      const prompt = buildLedgerPrompt(t)
      expect(prompt, locale).not.toContain('master.ledgerText')
      expect(prompt.length, locale).toBeGreaterThan(10)
      const wake = buildWakeIdlePrompt(idle, t)!
      expect(wake, locale).not.toContain('master.ledgerText')
      expect(wake, locale).toContain('冷板凳写手')
    }
  })

  it('超过 12 人时带「等 N 个」且边界正确', () => {
    const many = Array.from({ length: 14 }, (_, i) => employee(`员工${i + 1}`))
    const en = buildWakeIdlePrompt(many, translatorFor('en'))!
    expect(en).toContain('14 employees')
    expect(en).toContain('and 14 more')
    expect(buildWakeIdlePrompt([employee('干活的运营', 3)], translatorFor('en'))).toBeNull()
  })

  it('不传翻译器或局部缺词条时回落旧中文，不把词条键给用户', () => {
    const idle = [employee('冷板凳写手')]
    expect(buildLedgerPrompt()).toBe(LEDGER_PROMPT)
    expect(buildWakeIdlePrompt(idle)).toContain('《冷板凳写手》')
    const missing: MasterTextFn = (key) => key
    expect(buildLedgerPrompt(missing)).toBe(LEDGER_PROMPT)
    expect(buildWakeIdlePrompt(idle, missing)).toBe(buildWakeIdlePrompt(idle))
    const partial: MasterTextFn = (key, values) =>
      key === 'master.ledgerText.nameQuote' ? `[${values?.name}]` : key
    const out = buildWakeIdlePrompt(idle, partial)!
    expect(out).toContain('[冷板凳写手]')
    expect(out).toContain('请先用 agent_registry.list')
    expect(out).not.toContain('master.ledgerText')
    expect(out).toContain('[冷板凳写手]。请先用')
  })
})
