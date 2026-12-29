// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE).
/**
 * 值班汇报与操作记录筛选标签五语言守卫（2026-12-29）：
 * Web/RN 统一走 reportFilterLabel / auditFilterLabel；缺词条或未传翻译器回落规范中文。
 */
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import {
  auditFilterLabel,
  MASTER_AUDIT_FILTERS,
  REPORT_FILTERS,
  reportFilterLabel,
  type MasterTextFn,
} from '../index'

const LOCALES = ['zh-CN', 'zh-TW', 'en', 'ja', 'ko'] as const

function load(locale: string) {
  return JSON.parse(
    readFileSync(resolve(__dirname, `../../../../i18n/messages/shared/${locale}.json`), 'utf8'),
  ) as {
    master: {
      reports: { filter: Record<string, string> }
      opsLog: { filter: Record<string, string> }
    }
  }
}

function translatorFor(locale: string): MasterTextFn {
  const dict = load(locale)
  return (key) => {
    let node: unknown = dict
    for (const part of key.split('.')) node = (node as Record<string, unknown> | undefined)?.[part]
    return typeof node === 'string' ? node : key
  }
}

describe('master filter labels i18n', () => {
  it('五语言词条覆盖全部筛选档', () => {
    for (const locale of LOCALES) {
      const { reports, opsLog } = load(locale).master
      for (const option of REPORT_FILTERS) {
        expect(
          reports.filter[option.value]?.trim(),
          `${locale}.reports.${option.value}`,
        ).toBeTruthy()
      }
      for (const option of MASTER_AUDIT_FILTERS) {
        expect(opsLog.filter[option.key]?.trim(), `${locale}.opsLog.${option.key}`).toBeTruthy()
      }
    }
  })

  it('传翻译器时按当前语言输出，简中与规范标签逐字一致', () => {
    const zh = translatorFor('zh-CN')
    for (const option of REPORT_FILTERS) {
      expect(reportFilterLabel(option.value, zh)).toBe(option.label)
    }
    for (const option of MASTER_AUDIT_FILTERS) {
      expect(auditFilterLabel(option.key, zh)).toBe(option.label)
    }
    expect(reportFilterLabel('all', translatorFor('en'))).toBe('All')
    expect(reportFilterLabel('execution_succeeded', translatorFor('en'))).toBe(
      'Execution succeeded',
    )
    expect(auditFilterLabel('rollback', translatorFor('ja'))).toBe('復元とロールバック')
    expect(auditFilterLabel('delete', translatorFor('ko'))).toBe('삭제')
    for (const locale of LOCALES) {
      const t = translatorFor(locale)
      for (const option of REPORT_FILTERS) {
        expect(reportFilterLabel(option.value, t), `${locale}.report`).not.toContain('master.')
      }
      for (const option of MASTER_AUDIT_FILTERS) {
        expect(auditFilterLabel(option.key, t), `${locale}.audit`).not.toContain('master.')
      }
    }
  })

  it('不传翻译器或缺词条时回落规范中文，不泄露词条键', () => {
    expect(reportFilterLabel('failed')).toBe('没跑成')
    expect(auditFilterLabel('rollback')).toBe('恢复与回滚')
    const missing: MasterTextFn = (key) => key
    expect(reportFilterLabel('failed', missing)).toBe('没跑成')
    expect(auditFilterLabel('rollback', missing)).toBe('恢复与回滚')
  })
})
