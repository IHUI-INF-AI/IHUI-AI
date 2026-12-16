// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 上架草案归一化判据（2026-12-17 立）。
 * 钉住：缺内容整份判 null、价格颠倒调正、脏价格不冒充 0、标签去重截断、交付清单清洗。
 */
import { describe, expect, it } from 'vitest'

import { normalizeListingDraft } from '../monetize-draft.js'

describe('normalizeListingDraft', () => {
  it('完整草案原样收成前端形状', () => {
    const draft = normalizeListingDraft({
      title: '口播稿代写助手',
      summary: '帮不会写文案的店主写口播稿',
      priceMinYuan: 99,
      priceMaxYuan: 299,
      priceBasis: '同类人工代写 200 元起',
      tags: ['口播', '文案'],
      copy: '一句话说清你的产品，剩下的交给我。',
      delivery: ['一版口播稿', '一次修改'],
    })
    expect(draft).toEqual({
      title: '口播稿代写助手',
      summary: '帮不会写文案的店主写口播稿',
      priceMinYuan: 99,
      priceMaxYuan: 299,
      priceBasis: '同类人工代写 200 元起',
      tags: ['口播', '文案'],
      copy: '一句话说清你的产品，剩下的交给我。',
      delivery: ['一版口播稿', '一次修改'],
    })
  })

  it('缺标题又缺简介 → null（不拿半成品冒充草案）', () => {
    expect(normalizeListingDraft({ title: '  ', summary: '' })).toBeNull()
    expect(normalizeListingDraft(null)).toBeNull()
    expect(normalizeListingDraft('oops')).toBeNull()
  })

  it('价格颠倒自动调正；脏价格给 null，不画成 0', () => {
    const flipped = normalizeListingDraft({
      title: '甲',
      priceMinYuan: 500,
      priceMaxYuan: 100,
    })
    expect(flipped?.priceMinYuan).toBe(100)
    expect(flipped?.priceMaxYuan).toBe(500)

    const dirty = normalizeListingDraft({
      title: '甲',
      priceMinYuan: '很贵',
      priceMaxYuan: -3,
      priceBasis: '看行情',
    })
    expect(dirty?.priceMinYuan).toBeNull()
    expect(dirty?.priceMaxYuan).toBeNull()
    expect(dirty?.priceBasis).toBe('看行情')
  })

  it('字符串价格也能收成整数元，小数四舍五入', () => {
    const draft = normalizeListingDraft({ title: '甲', priceMinYuan: '99.6', priceMaxYuan: '299' })
    expect(draft?.priceMinYuan).toBe(100)
    expect(draft?.priceMaxYuan).toBe(299)
  })

  it('标签去重、空白丢弃、最多 6 个；交付清单清掉空条最多 6 条', () => {
    const draft = normalizeListingDraft({
      title: '甲',
      tags: ['a', 'a', ' ', 'b', 'c', 'd', 'e', 'f', 'g'],
      delivery: ['第一步', '', '  ', '第二步', '3', '4', '5', '6', '7'],
    })
    expect(draft?.tags).toEqual(['a', 'b', 'c', 'd', 'e', 'f'])
    expect(draft?.delivery).toEqual(['第一步', '第二步', '3', '4', '5', '6'])
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
