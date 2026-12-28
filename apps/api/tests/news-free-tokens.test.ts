// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

import { describe, it, expect } from 'vitest'
import {
  buildFreeTokensMarkdown,
  buildPublicFreeTokensPayload,
  formatBeijingTime,
  normalizeFreeTokenCadence,
  type PublicFreeTokenOffer,
} from '../src/utils/news-free-tokens.js'

const offers: PublicFreeTokenOffer[] = [
  {
    id: 'o1',
    slug: 'trae-daily',
    provider: '字节 TRAE',
    title: 'TRAE 每天签到领 100 积分',
    cadence: 'daily',
    category: 'coding',
    amountText: '100 积分',
    amountCents: 1000,
    amountBasis: '按官方积分包折算',
    howToClaim: '国内版点头像 → 签到，每天一次。',
    whereUsable: 'TRAE 内置模型',
    threshold: '限产品内使用',
    validUntil: '领取后 31 天',
    deadline: '2026-12-31T15:59:00.000Z',
    claimUrl: 'https://www.trae.cn/',
    claimMode: 'web',
    deepLink: null,
    downloadUrl: null,
    verifyStatus: 'verified',
    verifyUrl: 'https://docs.trae.cn/ide_plans-and-billing',
    verifiedAt: '2026-12-22T02:30:00.000Z',
  },
  {
    id: 'o2',
    slug: 'hailuo-once',
    provider: 'MiniMax',
    title: '海螺新人体验金',
    cadence: 'once',
    category: 'other',
    amountText: '$5 赠金',
    amountCents: 0,
    amountBasis: null,
    howToClaim: '注册后进入控制台领取。',
    whereUsable: null,
    threshold: null,
    validUntil: null,
    deadline: null,
    claimUrl: null,
    claimMode: null,
    deepLink: null,
    downloadUrl: 'https://platform.minimaxi.com/',
    verifyStatus: 'cross_only',
    verifyUrl: null,
    verifiedAt: null,
  },
]

describe('Token 羊毛公开 Markdown 与 JSON 同源', () => {
  it('按节奏分组并汇总折价/未折价数量', () => {
    const payload = buildPublicFreeTokensPayload(offers, {
      generatedAt: '2026-12-22T02:40:00.000Z',
      webUrl: 'https://www.aizhs.top/news/free-tokens',
    })
    expect(payload.type).toBe('free-tokens')
    expect(payload.summary).toMatchObject({
      activeCount: 2,
      pricedCount: 1,
      unpricedCount: 1,
      totalCents: 1000,
    })
    expect(payload.summary.byCadence).toEqual({ daily: 1, weekly: 0, monthly: 0, once: 1 })
    expect(payload.groups.daily).toHaveLength(1)
    expect(payload.groups.once).toHaveLength(1)
    expect(payload.groups.weekly).toEqual([])
  })

  it('Markdown 写全提供方、折价口径、门槛、截止、核实与领取链接', () => {
    const payload = buildPublicFreeTokensPayload(offers, {
      generatedAt: '2026-12-22T02:40:00.000Z',
      webUrl: 'https://www.aizhs.top/news/free-tokens',
    })
    const md = buildFreeTokensMarkdown(payload, { origin: 'https://www.aizhs.top' })
    expect(md).toContain('# Token 羊毛：大模型免费额度雷达')
    expect(md).toContain('## 每天都能领（1 个）')
    expect(md).toContain('## 一次性 · 新人 / 限时福利（1 个）')
    expect(md).toContain('## 每周都能领（0 个）')
    expect(md).toContain('### TRAE 每天签到领 100 积分')
    expect(md).toContain('- 提供方：字节 TRAE')
    expect(md).toContain('折合约 ¥10，按官方积分包折算')
    expect(md).toContain('暂无适用单价，暂不折价')
    expect(md).toContain('- 门槛：限产品内使用')
    expect(md).toContain('- 截止：2026-12-31 23:59（北京时间）')
    expect(md).toContain('- 核实：官方页已核实 · 2026-12-22 10:30（北京时间）')
    expect(md).toContain('- 去领：https://www.trae.cn/')
    expect(md).toContain('- 去领：https://platform.minimaxi.com/')
    expect(md).toContain('/api/news/free-tokens')
    expect(md).toContain('/api/news/agent/free-tokens')
  })

  it('节奏归一、北京时间格式与空集输出稳定', () => {
    expect(normalizeFreeTokenCadence('weekly')).toBe('weekly')
    expect(normalizeFreeTokenCadence('unknown')).toBe('once')
    expect(formatBeijingTime('2026-12-22T02:30:00.000Z')).toBe('2026-12-22 10:30')
    expect(formatBeijingTime(null)).toBe('未知')
    const empty = buildPublicFreeTokensPayload([], {
      generatedAt: '2026-12-22T02:40:00.000Z',
      webUrl: 'https://www.aizhs.top/news/free-tokens',
    })
    const md = buildFreeTokensMarkdown(empty)
    expect(md).toContain('- 暂无在架条目')
    expect(md).toContain('在架：0 项')
  })
})