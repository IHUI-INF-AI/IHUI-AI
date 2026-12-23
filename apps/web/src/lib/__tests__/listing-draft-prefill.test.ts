// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { beforeEach, describe, expect, it } from 'vitest'
import {
  LISTING_DRAFT_STORAGE_KEY,
  checkListingDraft,
  clearListingDraftPrefill,
  readListingDraftPrefill,
  saveListingDraftPrefill,
} from '../listing-draft-prefill'
import {
  buildListingDraftPrefill,
  draftPriceRangeText,
  type ListingDraftLike,
} from '@ihui/shared/master'

const FULL_DRAFT: ListingDraftLike = {
  title: '口播稿代写助手',
  summary: '帮不会写文案的店主写口播稿',
  priceMinYuan: 99,
  priceMaxYuan: 299,
  priceBasis: '同类人工代写 200 元起',
  tags: ['口播', '文案'],
  copy: '一句话说清你的产品，剩下的交给我。',
  delivery: ['一版口播稿', '一次修改'],
}

const EMPTY_DRAFT: ListingDraftLike = {
  title: '',
  summary: '',
  priceMinYuan: null,
  priceMaxYuan: null,
  priceBasis: '',
  tags: [],
  copy: '',
  delivery: [],
}

beforeEach(() => {
  window.sessionStorage.clear()
})

describe('listing-draft-prefill 预填映射', () => {
  it('有定价时：名称/简介填进对应栏位，价格取区间下限，备注分块写全', () => {
    const prefill = buildListingDraftPrefill(FULL_DRAFT)
    expect(prefill.name).toBe('口播稿代写助手')
    expect(prefill.description).toBe('帮不会写文案的店主写口播稿')
    expect(prefill.price).toBe('99')
    expect(prefill.isFree).toBe(false)
    expect(prefill.remark).toContain('【发布文案】\n一句话说清你的产品，剩下的交给我。')
    expect(prefill.remark).toContain('【建议定价】¥99 – ¥299（依据：同类人工代写 200 元起）')
    expect(prefill.remark).toContain('【标签】口播 / 文案')
    expect(prefill.remark).toContain('【交付清单】\n1. 一版口播稿\n2. 一次修改')
    expect(prefill.tags).toEqual(['口播', '文案'])
  })

  it('没给定价时：价格填 0 并打开免费开关，不会把 0 元当收费价', () => {
    const prefill = buildListingDraftPrefill({ ...EMPTY_DRAFT, title: '免费小工具' })
    expect(prefill.price).toBe('0')
    expect(prefill.isFree).toBe(true)
    expect(prefill.remark).toBe('')
  })

  it('只有上限没有下限时价格取上限；只有定价依据时写成【定价依据】不留空括号', () => {
    const onlyMax = buildListingDraftPrefill({
      ...EMPTY_DRAFT,
      title: '只给上限',
      priceMaxYuan: 199,
    })
    expect(onlyMax.price).toBe('199')
    expect(onlyMax.isFree).toBe(false)

    const onlyBasis = buildListingDraftPrefill({
      ...EMPTY_DRAFT,
      title: '只有依据',
      priceBasis: '按同行均价',
    })
    expect(onlyBasis.remark).toBe('【定价依据】按同行均价')
  })

  it('价格区间文案同一份：区间/相同价/起/以内/空', () => {
    expect(draftPriceRangeText({ priceMinYuan: 99, priceMaxYuan: 299 })).toBe('¥99 – ¥299')
    expect(draftPriceRangeText({ priceMinYuan: 99, priceMaxYuan: 99 })).toBe('¥99')
    expect(draftPriceRangeText({ priceMinYuan: 99, priceMaxYuan: null })).toBe('¥99 起')
    expect(draftPriceRangeText({ priceMinYuan: null, priceMaxYuan: 299 })).toBe('¥299 以内')
    expect(draftPriceRangeText({ priceMinYuan: null, priceMaxYuan: null })).toBe('')
  })
})

describe('listing-draft-prefill 会话存取', () => {
  it('存进 sessionStorage、读回形状一致，清掉后读不到', () => {
    saveListingDraftPrefill(FULL_DRAFT)
    expect(window.sessionStorage.getItem(LISTING_DRAFT_STORAGE_KEY)).toBeTruthy()

    const read = readListingDraftPrefill()
    expect(read).toEqual(buildListingDraftPrefill(FULL_DRAFT))

    clearListingDraftPrefill()
    expect(readListingDraftPrefill()).toBeNull()
  })

  it('脏数据当没有：非 JSON、空名称、价格不是数字都不往表单里填', () => {
    window.sessionStorage.setItem(LISTING_DRAFT_STORAGE_KEY, '{broken')
    expect(readListingDraftPrefill()).toBeNull()

    window.sessionStorage.setItem(LISTING_DRAFT_STORAGE_KEY, JSON.stringify({ name: '  ' }))
    expect(readListingDraftPrefill()).toBeNull()

    window.sessionStorage.setItem(
      LISTING_DRAFT_STORAGE_KEY,
      JSON.stringify({ name: '手写', price: 'abc', isFree: 'yes', tags: ['a', 2, 'b'] }),
    )
    const read = readListingDraftPrefill()
    expect(read?.price).toBe('0')
    expect(read?.isFree).toBe(false)
    expect(read?.tags).toEqual(['a', 'b'])
  })
})

describe('checkListingDraft 上架前检查清单', () => {
  function itemOf(items: ReturnType<typeof checkListingDraft>, key: string) {
    const found = items.find((item) => item.key === key)
    if (!found) throw new Error(`检查清单缺条目：${key}`)
    return found
  }

  it('完整草案逐项打勾：名称、简介、定价带依据、文案、交付清单、标签', () => {
    const items = checkListingDraft(FULL_DRAFT)
    expect(items.every((item) => item.ok)).toBe(true)
    expect(itemOf(items, 'name').label).toContain('名称已填：7 字')
    expect(itemOf(items, 'price').label).toContain(
      '建议定价 ¥99 – ¥299，依据：同类人工代写 200 元起',
    )
    expect(itemOf(items, 'delivery').label).toContain('交付清单 2 条')
    expect(itemOf(items, 'tags').label).toContain('标签 2 个')
  })

  it('空草案：缺项明确判红并给建议，不把缺项画成绿勾', () => {
    const items = checkListingDraft(EMPTY_DRAFT)
    expect(itemOf(items, 'name').ok).toBe(false)
    expect(itemOf(items, 'name').hint).toBeTruthy()
    expect(itemOf(items, 'summary').ok).toBe(false)
    expect(itemOf(items, 'summary').hint).toBeTruthy()
    expect(itemOf(items, 'price').ok).toBe(false)
    expect(itemOf(items, 'price').hint).toBeTruthy()
    expect(itemOf(items, 'copy').ok).toBe(false)
    expect(itemOf(items, 'delivery').ok).toBe(false)
    expect(itemOf(items, 'delivery').hint).toBeTruthy()
    expect(itemOf(items, 'tags').ok).toBe(true)
    expect(itemOf(items, 'tags').hint).toBeTruthy()
  })

  it('有定价没写依据时仍算有定价，但明说缺依据', () => {
    const items = checkListingDraft({
      ...FULL_DRAFT,
      priceBasis: '',
    })
    const price = items.find((item) => item.key === 'price')
    expect(price?.ok).toBe(true)
    expect(price?.hint).toContain('没写定价依据')
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
