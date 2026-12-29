// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
/**
 * 变现草案动态文案五语言守卫（2026-12-29）：
 * 上架草案、检查清单、跟进提醒、录数据后的总管话术，传翻译器时按当前语言输出；
 * 不传翻译器保持旧中文（旧调用与单测兼容）；缺词条/局部词库时回落中文，不把词条键渲染给用户。
 */
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import {
  buildFollowupPrompt,
  buildListingDraftPrefill,
  buildMetricsPrompt,
  buildMonetizePrompt,
  checkListingDraft,
  draftPriceRangeText,
  draftToText,
  marketCaption,
  type ListingDraft,
  type ListingMetricsStore,
  type MonetizeDraftTranslate,
} from '../index'

function loadDict(locale: string) {
  return JSON.parse(
    readFileSync(resolve(__dirname, `../../../../i18n/messages/shared/${locale}.json`), 'utf8'),
  ) as { master: { monetizeDraft: Record<string, string> } }
}

const dicts = {
  'zh-CN': loadDict('zh-CN'),
  'zh-TW': loadDict('zh-TW'),
  en: loadDict('en'),
  ja: loadDict('ja'),
  ko: loadDict('ko'),
} as const

function translatorFor(locale: keyof typeof dicts): MonetizeDraftTranslate {
  return (key, values) => {
    let node: unknown = dicts[locale]
    for (const part of key.split('.')) node = (node as Record<string, unknown> | undefined)?.[part]
    if (typeof node !== 'string') return key
    if (!values) return node
    return node.replace(/\{(\w+)\}/g, (m, k) => (k in values ? String(values[k]) : m))
  }
}

const DRAFT: ListingDraft = {
  title: '口播稿代写助手',
  summary: '把商品卖点写成顺口的口播稿。',
  priceMinYuan: 9.9,
  priceMaxYuan: 29,
  priceBasis: '同类工具 9–39 元',
  tags: ['口播稿', '带货'],
  copy: '把卖点交给我，30 秒给你一版能直接念的稿。',
  delivery: ['口播稿一版', '修改一次'],
}

const METRICS: ListingMetricsStore = {
  version: 1,
  items: [
    {
      name: '口播稿代写助手',
      exposure: 1200,
      inquiries: 15,
      orders: 2,
      revenueYuan: 58,
      recordedAt: '2026-12-28T09:00:00Z',
    },
  ],
}

describe('monetizeDraft 五语言词库与动态文案', () => {
  it('五种语言词块键集合一致且值非空', () => {
    const baseKeys = Object.keys(dicts['zh-CN'].master.monetizeDraft).sort()
    expect(baseKeys).toContain('promptBase')
    expect(baseKeys).toContain('metricsPromptAsk')
    expect(baseKeys.length).toBe(55)
    for (const locale of Object.keys(dicts) as Array<keyof typeof dicts>) {
      const block = dicts[locale].master.monetizeDraft as Record<string, string>
      expect(Object.keys(block).sort()).toEqual(baseKeys)
      for (const key of baseKeys) expect(block[key]?.trim()).toBeTruthy()
    }
  })

  it('五种语言下草案、清单、提示词都按当前语言输出且带真实数据', () => {
    for (const locale of Object.keys(dicts) as Array<keyof typeof dicts>) {
      const t = translatorFor(locale)
      const range = draftPriceRangeText(DRAFT, t)
      expect(range).toContain('9.9')
      expect(range).toContain('29')
      const text = draftToText(DRAFT, t)
      expect(text).toContain('口播稿代写助手')
      expect(text).toContain('同类工具 9–39 元')
      expect(text).not.toContain('master.monetizeDraft')
      const items = checkListingDraft(DRAFT, t)
      expect(items).toHaveLength(6)
      expect(items.every((item) => !item.label.includes('master.monetizeDraft'))).toBe(true)
      expect(marketCaption({ status: 'ok', data: { published: 1, pending: 2 } }, t)).toContain('1')
      const prefill = buildListingDraftPrefill(DRAFT, t)
      expect(prefill.name).toBe('口播稿代写助手')
      expect(prefill.remark).toContain('口播稿一版')
      expect(prefill.remark).not.toContain('master.monetizeDraft')
      const monetize = buildMonetizePrompt(
        {
          artifacts: {
            status: 'ok',
            data: {
              total: 1,
              latestName: '口播稿代写助手',
              items: [{ name: '口播稿代写助手', kind: 'doc', createdAt: '2026-12-20T00:00:00Z' }],
            },
          },
          staffTotal: 5,
          market: { status: 'ok', data: { published: 1, pending: 2 } },
          focusName: '口播稿代写助手',
        },
        t,
      )
      expect(monetize).toContain('5')
      expect(monetize).toContain('口播稿代写助手')
      expect(monetize).not.toContain('master.monetizeDraft')
      const followup = buildFollowupPrompt('口播稿代写助手', t)
      expect(followup).toContain('口播稿代写助手')
      expect(followup).not.toContain('master.monetizeDraft')
      const metrics = buildMetricsPrompt(METRICS, '口播稿代写助手', t)
      expect(metrics).toContain('1200')
      expect(metrics).toContain('口播稿代写助手')
      expect(metrics).not.toContain('master.monetizeDraft')
    }
    expect(draftToText(DRAFT, translatorFor('en'))).toContain('[Listing name]')
    expect(
      buildMonetizePrompt(
        { artifacts: { status: 'loading' }, staffTotal: null, market: { status: 'loading' } },
        translatorFor('ja'),
      ),
    ).toContain('収益化プラン')
    expect(buildFollowupPrompt('', translatorFor('ko'))).toContain('방금 등록한 에이전트')
  })

  it('不传翻译器或局部词库缺键时回落旧中文', () => {
    expect(draftToText(DRAFT)).toContain('【上架名称】')
    expect(checkListingDraft(DRAFT)[0]?.label).toContain('名称已填')
    expect(marketCaption({ status: 'error' })).toBe('上架记录暂时读不到，进去看看')
    expect(buildMetricsPrompt(METRICS, '口播稿代写助手')).toContain('不是平台后台自动同步的')
    const partial: MonetizeDraftTranslate = (key) => key
    expect(draftToText(DRAFT, partial)).toContain('【上架名称】')
    expect(buildMetricsPrompt(METRICS, undefined, partial)).toContain('不是平台后台自动同步的')
  })
})
