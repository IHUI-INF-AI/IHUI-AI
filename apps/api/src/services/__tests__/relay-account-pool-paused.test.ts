// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 非故障性暂停分类(2026-12-08 v3)纯函数锁。
 *
 * 目标:额度/积分/票型三类失败写 paused 而不是 down;可自动复核的只有 quota/credit,
 * credential(MiniMax OAuth 票型)必须等新凭据。这里只测纯分类与余额读数,
 * 零 DB / 零上游。
 */
import { describe, expect, it, vi } from 'vitest'

vi.hoisted(() => {
  process.env.DATABASE_URL ??= 'postgresql://test:test@localhost:5432/test'
  process.env.JWT_SECRET ??= 'test-jwt-secret-for-vitest-at-least-32-chars'
  process.env.NODE_ENV = 'test'
})

import { pausedKindOf, quotaBalanceOf } from '../relay-account-pool-scheduler.js'

describe('pausedKindOf', () => {
  it('WorkBuddy 额度耗尽 → quota', () => {
    expect(
      pausedKindOf(
        'workbuddy',
        'jwt',
        'WorkBuddy quota exhausted: 360/360 credits used; paused until top-up',
      ),
    ).toBe('quota')
  })

  it('Loomy 402 积分余额不足 → credit', () => {
    expect(pausedKindOf('loomy', 'session', '实弹 chat 402: 积分余额不足')).toBe('credit')
  })

  it('MiniMax OAuth 票型不被公开 API 接受 → credential', () => {
    expect(
      pausedKindOf(
        'minimax',
        'mmoat_PzCA',
        'login fail: Please carry the API secret key in the Authorization field',
      ),
    ).toBe('credential')
  })

  it('MiniMax API key 余额不足 → credit(等充值/回补,不是票型死)', () => {
    expect(pausedKindOf('minimax', 'sk-api-iii', '402 insufficient balance (1008)')).toBe('credit')
  })

  it('普通 RT 失效 / 5xx / 401 不误判为暂停', () => {
    expect(pausedKindOf('trae', 'jwt', 'refresh token is invalid')).toBeNull()
    expect(pausedKindOf('qoder', 'jwt', 'upstream 503 Service Unavailable')).toBeNull()
    expect(pausedKindOf('workbuddy', 'jwt', '401 Unauthorized')).toBeNull()
  })
})

describe('quotaBalanceOf', () => {
  it('remaining 优先', () => {
    expect(quotaBalanceOf({ ok: true, quota: { remaining: 12, total: 100, used: 88 } })).toBe(12)
  })

  it('无 remaining 用 total-used', () => {
    expect(quotaBalanceOf({ ok: true, quota: { total: 100, used: 100 } })).toBe(0)
  })

  it('packs 求和', () => {
    expect(
      quotaBalanceOf({ ok: true, quota: { packs: [{ remaining: 3 }, { remaining: 4 }] } }),
    ).toBe(7)
  })

  it('读不到返回 null,不得把未知当 0', () => {
    expect(quotaBalanceOf({ ok: true, quota: {} })).toBeNull()
    expect(quotaBalanceOf({ ok: false, error: 'timeout' })).toBeNull()
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
