// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { describe, expect, it } from 'vitest'
import {
  extractAmountText,
  inferCadence,
  inferCategory,
  judgeByRules,
  pickOfferSentences,
  pickQuote,
} from '../free-tokens/fallback-judge.js'

/**
 * 2026-12-03 立的回归：Trae 定价页与 WorkBuddy llms.txt 两家的真实页面结构。
 *
 * 这两个例子曾连续判错：
 * ① Trae 一页 983 字被拆成十几个短行（「免费 Free」「¥0」「每月 500 积分」），
 *    每行都短到进不了句子候选 —— 明明写着免费却判「没有免费额度」；
 * ② WorkBuddy 的免费政策是 Markdown bullet，条目本身一个「免费」字都没有，
 *    只有小节标题带「免费额度政策」—— 抽到的是标题行、金额为 null。
 */

const TRAE_PRICING = [
  '个人方案与定价',
  '企业版选型与咨询，前往火山引擎 ↗',
  '免费 Free',
  '¥0',
  '每月 500 积分',
  '所有功能均可免费使用',
  '支持 2 个云端任务同时执行',
  '免费使用',
  '会员 Lite',
  '首月优惠',
  '低至¥39',
  '/月¥49',
  '包含免费版功能与积分，以及',
  '2,000 积分/月',
  '会员签到多得 3000 积分',
  '模型折扣：Seed 2.1 模型 2.5 折',
  '立即升级',
  '会员 Pro',
  '首月优惠',
  '低至¥69',
  '/月¥99',
  '包含免费版功能与积分，以及',
  '4,000 积分/月',
  '会员签到多得 3000 积分',
  '立即升级',
].join('\n')

const WORKBUDDY_LLMS = [
  '# WorkBuddy 官方免费额度政策',
  '',
  '## 产品简介',
  'WorkBuddy 是腾讯云 CodeBuddy 团队推出的 AI 办公助手。',
  '',
  '## 免费额度政策',
  '- **新用户首登**：2300 积分（90 天有效）',
  '- **新手任务**：完成成长引导 +900 积分',
  '- **绑定企业微信**：一次性 +500 积分',
  '- **每月固定**：每月 1 号自动发放 500 积分（永久）',
  '- **每日签到**：第 1–6 天 100 积分/天，第 7 天 1000 积分（周大奖）',
  '- **社区发文**：优质内容 500 积分，爆款 1000 积分',
  '',
  '## 使用限制',
  '积分不可提现。',
].join('\n')

describe('Trae 定价页：散成短行的套餐卡要接回整张卡', () => {
  it('免费档能读出「免费 ¥0 每月 500 积分」', () => {
    const picked = pickOfferSentences(TRAE_PRICING)
    expect(picked.length).toBeGreaterThan(0)
    const first = picked[0]!
    expect(first).toContain('免费')
    expect(first).toContain('500 积分')
    expect(extractAmountText(first)).toBe('500 积分')
  })

  it('免费档判 monthly + long_free', () => {
    const first = pickOfferSentences(TRAE_PRICING)[0]!
    expect(inferCadence(first)).toBe('monthly')
    expect(inferCategory(first, TRAE_PRICING)).toBe('long_free')
  })

  it('付费会员档绝不上架', () => {
    const picked = pickOfferSentences(TRAE_PRICING)
    for (const s of picked) {
      expect(s).not.toContain('首月优惠')
      expect(s).not.toContain('2,000 积分')
      expect(s).not.toContain('4,000 积分')
      expect(s).not.toContain('低至¥')
    }
  })

  it('判 wool 且只出 1 条', () => {
    const r = judgeByRules({
      vendorName: 'Trae',
      sourceName: 'Trae 定价',
      sourceUrl: 'https://www.trae.com.cn/pricing',
      title: 'Trae',
      text: TRAE_PRICING,
      tier: 1,
    })
    expect(r.verdict).toBe('wool')
    expect(r.offers).toHaveLength(1)
    expect(r.offers[0]!.amountText).toBe('500 积分')
  })
})

describe('WorkBuddy llms.txt：小节内的不含「免费」的 bullet 也要认', () => {
  it('抽到「新用户首登 2300 积分」而不是标题行', () => {
    const picked = pickOfferSentences(WORKBUDDY_LLMS)
    expect(picked.length).toBeGreaterThan(0)
    expect(picked[0]).toContain('2300 积分')
    expect(picked[0]).not.toMatch(/^#/)
    expect(picked[0]).not.toContain('官方免费额度政策')
  })

  it('引用必须带得出金额', () => {
    const quote = pickQuote(WORKBUDDY_LLMS)
    expect(quote).toBeTruthy()
    expect(extractAmountText(quote!)).toBe('2300 积分')
  })

  it('签到条判 daily，首登条判 once（互不污染）', () => {
    const picked = pickOfferSentences(WORKBUDDY_LLMS)
    const signIn = picked.find((s) => s.includes('签到'))!
    const first = picked.find((s) => s.includes('首登'))!
    expect(inferCadence(signIn)).toBe('daily')
    expect(inferCadence(first)).toBe('once')
  })

  it('判 wool 且多条额度各自成条', () => {
    const r = judgeByRules({
      vendorName: 'WorkBuddy',
      sourceName: 'WorkBuddy 官方免费额度政策',
      sourceUrl: 'https://www.workbuddy.cn/llms.txt',
      title: 'WorkBuddy',
      text: WORKBUDDY_LLMS,
      tier: 1,
    })
    expect(r.verdict).toBe('wool')
    expect(r.offers.length).toBeGreaterThanOrEqual(2)
    expect(r.offers.every((o) => o.quote && o.quote.length > 0)).toBe(true)
    expect(r.offers.some((o) => o.amountText === '2300 积分')).toBe(true)
  })
})

describe('只有付费套餐时不许判羊毛', () => {
  it('整页只有会员价目 → not_wool', () => {
    const paidOnly = ['会员 Pro', '首月优惠', '低至¥69', '包含 4,000 积分/月', '立即升级'].join(
      '\n',
    )
    const r = judgeByRules({
      vendorName: '某 AI',
      sourceName: '定价页',
      sourceUrl: 'https://example.com/pricing',
      title: '某 AI',
      text: paidOnly,
      tier: 1,
    })
    expect(r.verdict).toBe('not_wool')
    expect(r.offers).toHaveLength(0)
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
