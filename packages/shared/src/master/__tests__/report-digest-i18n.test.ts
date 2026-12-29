// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
/**
 * 无标题值班汇报的分组兜底标题五语言守卫（2026-12-29）：
 * Web/RN 的汇报摘要与可复制简报都要按当前语言显示兜底组名，不把中文写死到别的语言界面。
 */
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import {
  REPORT_INBOX_TITLE,
  buildReportBriefing,
  buildReportDigest,
  type MasterReportItem,
  type MasterTextFn,
} from '../index'

const LOCALES = ['zh-CN', 'zh-TW', 'en', 'ja', 'ko'] as const

function load(locale: string): { master: { reports: { title: string } } } {
  return JSON.parse(
    readFileSync(resolve(__dirname, `../../../../i18n/messages/shared/${locale}.json`), 'utf8'),
  ) as { master: { reports: { title: string } } }
}

function translatorFor(locale: string): MasterTextFn {
  const dict = load(locale)
  return (key, params) => {
    let node: unknown = dict
    for (const part of key.split('.')) node = (node as Record<string, unknown> | undefined)?.[part]
    const template = typeof node === 'string' ? node : key
    if (!params) return template
    return template.replace(/\{(\w+)\}/g, (match, name: string) =>
      Object.prototype.hasOwnProperty.call(params, name) ? String(params[name]) : match,
    )
  }
}

function item(over: Partial<MasterReportItem>): MasterReportItem {
  return {
    id: over.id ?? 'r-1',
    title: over.title ?? '  ',
    kind: over.kind ?? 'other',
    ok: over.ok ?? true,
    status: over.status ?? 'succeeded',
    summary: over.summary ?? '已检查完',
    detail: over.detail ?? '',
    created_at: over.created_at ?? '2026-12-29T10:00:00',
    execution_of: over.execution_of ?? null,
    followup_of: over.followup_of ?? null,
    duration_ms: over.duration_ms ?? null,
  }
}

describe('report digest untitled fallback i18n', () => {
  it('五种语言都有汇报标题词条，无标题分组跟随当前语言', () => {
    for (const locale of LOCALES) {
      const title = load(locale).master.reports.title.trim()
      expect(title, locale).toBeTruthy()
      const digest = buildReportDigest(
        [item({})],
        new Date('2026-12-29T12:00:00'),
        translatorFor(locale),
      )
      expect(digest.groups[0]?.title, locale).toBe(title)
    }
    expect(
      buildReportDigest([item({})], new Date('2026-12-29T12:00:00'), translatorFor('en')).groups[0]
        ?.title,
    ).not.toBe(REPORT_INBOX_TITLE)
    expect(
      buildReportDigest([item({})], new Date('2026-12-29T12:00:00'), translatorFor('zh-CN'))
        .groups[0]?.title,
    ).toBe(REPORT_INBOX_TITLE)
  })

  it('可复制简报的分组标题也走翻译器；缺翻译器或缺词条回落中文', () => {
    const items = [item({ title: '', created_at: '2026-12-29T10:00:00' })]
    const now = new Date('2026-12-29T12:00:00')
    const en = buildReportBriefing(items, now, { t: translatorFor('en') })
    expect(en).toContain(load('en').master.reports.title)
    expect(en).not.toContain(REPORT_INBOX_TITLE)

    const missing: MasterTextFn = (key) => key
    expect(buildReportDigest(items, now, missing).groups[0]?.title).toBe(REPORT_INBOX_TITLE)
    expect(buildReportDigest(items, now).groups[0]?.title).toBe(REPORT_INBOX_TITLE)
  })
})
