// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { describe, expect, it } from 'vitest'
import { pausedKindOf, quotaBalanceOf } from '../relay-account-pool-scheduler.js'

/**
 * 暂停分类判据的钉子(2026-12-08)。
 *
 * 这条判据决定「一个 down 号该留在 down 继续重试/重新授权,还是归到 paused 等额度回补」。
 * 判错的代价是双向的:
 *   · 把真实鉴权失败判成 paused ⇒ 该修的号从面板消失、也不再重试,等于掩埋故障;
 *   · 把额度耗尽判成 down ⇒ 面板永远是死号,每轮巡检继续白撞 402/401。
 *
 * 判据只有一份(调度器导出的 `pausedKindOf`),生产巡检与 paused 复检腿共用;
 * 这里逐条钉住"该收的收、不该收的绝不收",防止日后有人为了消红把判据放宽。
 */
describe('pausedKindOf · 只收「重试也不会自愈」的那几类', () => {
  it('额度耗尽 ⇒ quota', () => {
    expect(pausedKindOf('workbuddy', null, 'getQuota: remaining=0')).toBe('quota')
    expect(pausedKindOf('workbuddy', null, '额度 360/360 已用完')).toBe('quota')
    expect(pausedKindOf('loomy', null, 'paused 复检:额度仍为 0')).toBe('quota')
    expect(pausedKindOf('qoder', null, 'quota exceeded')).toBe('quota')
    // OpenAI 式 insufficient_quota 是「额度用尽」,归 quota 而非余额不足(credit)。
    expect(pausedKindOf('qoder', null, 'insufficient_quota')).toBe('quota')
  })

  it('余额/积分不足 ⇒ credit', () => {
    expect(pausedKindOf('minimax', null, 'HTTP 402 insufficient balance (1008)')).toBe('credit')
    expect(pausedKindOf('loomy', null, '积分余额不足')).toBe('credit')
  })

  it('MiniMax OAuth 票型不被公开 API 接受 ⇒ credential', () => {
    expect(pausedKindOf('minimax', null, 'HTTP 401 Please carry the API secret key')).toBe(
      'credential',
    )
    expect(pausedKindOf('minimax', 'mmoat_xxx', 'HTTP 401 invalid access token')).toBe('credential')
  })

  it('非 MiniMax 的 401 一律不收(必须留在 down 走重新授权)', () => {
    expect(pausedKindOf('trae', null, 'HTTP 401 refresh token is invalid')).toBeNull()
    expect(pausedKindOf('codearts', null, 'HTTP 400 STS5.1806')).toBeNull()
    expect(pausedKindOf('workbuddy', null, 'HTTP 401 Unauthorized')).toBeNull()
    expect(pausedKindOf('doubao', null, 'HTTP 401 会话过期')).toBeNull()
  })

  it('MiniMax 的 API key 余额不足走 credit,不能误判成票型', () => {
    expect(pausedKindOf('minimax', 'sk-api-xxx', 'HTTP 402 insufficient balance (1008)')).toBe(
      'credit',
    )
  })

  it('认不出的错误保持 null,不猜', () => {
    expect(pausedKindOf('trae', null, '')).toBeNull()
    expect(pausedKindOf('doubao', null, 'socket hang up')).toBeNull()
    expect(pausedKindOf('qoder', null, 'HTTP 500 upstream error')).toBeNull()
  })
})

describe('quotaBalanceOf · 额度读数', () => {
  it('优先取 remaining', () => {
    expect(
      quotaBalanceOf({ ok: true, quota: { remaining: 7, total: 360, used: 353 } } as never),
    ).toBe(7)
  })

  it('没有 remaining 时用 total - used', () => {
    expect(quotaBalanceOf({ ok: true, quota: { total: 360, used: 360 } } as never)).toBe(0)
  })

  it('按 packs 求和', () => {
    expect(
      quotaBalanceOf({ ok: true, quota: { packs: [{ remaining: 3 }, { remaining: 2 }] } } as never),
    ).toBe(5)
  })

  it('读不出数字时给 null —— 不用 0 冒充「没额度」', () => {
    expect(quotaBalanceOf({ ok: true, quota: {} } as never)).toBeNull()
    expect(quotaBalanceOf({ ok: false } as never)).toBeNull()
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
