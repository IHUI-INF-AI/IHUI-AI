// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 号池调度纯口径单测(2026-12-08 重写)。
 *
 * 原文件测的 `pausedKindOf` / `quotaBalanceOf` 已在上游重构中从调度器移出(额度复检腿
 * 迁到 scripts/paused-account-recheck),测试仍引用旧导出 ⇒ 整包 tsc 必红、部署构建必挂。
 * 这里改为钉调度器**当前仍对外**的四个纯函数:提前刷新窗口、续期策略、客户端握票判定、
 * 请求链路让位判定。全部无副作用、不连库、不读真实环境变量。
 */
import { describe, expect, it, vi } from 'vitest'

vi.hoisted(() => {
  process.env.DATABASE_URL ??= 'postgresql://test:test@localhost:5432/test'
  process.env.JWT_SECRET ??= 'test-jwt-secret-for-vitest-at-least-32-chars'
  process.env.NODE_ENV = 'test'
})

import {
  allowRequestPathRefreshOf,
  hasLocalRenewingClient,
  refreshAheadMs,
  renewalPolicyOf,
} from '../relay-account-pool-scheduler.js'

describe('refreshAheadMs', () => {
  it('未配置时用默认 15 分钟', () => {
    expect(refreshAheadMs({} as NodeJS.ProcessEnv)).toBe(15 * 60 * 1000)
  })

  it('合法覆盖值生效', () => {
    expect(refreshAheadMs({ RELAY_ACCOUNT_REFRESH_AHEAD_MS: '60000' } as NodeJS.ProcessEnv)).toBe(60000)
  })

  it('非法/非正数回落默认,不把坏配置当 0', () => {
    expect(refreshAheadMs({ RELAY_ACCOUNT_REFRESH_AHEAD_MS: 'abc' } as NodeJS.ProcessEnv)).toBe(900000)
    expect(refreshAheadMs({ RELAY_ACCOUNT_REFRESH_AHEAD_MS: '-5' } as NodeJS.ProcessEnv)).toBe(900000)
    expect(refreshAheadMs({ RELAY_ACCOUNT_REFRESH_AHEAD_MS: '  ' } as NodeJS.ProcessEnv)).toBe(900000)
  })
})

describe('renewalPolicyOf / hasLocalRenewingClient', () => {
  it('不在开关表的平台一律 server', () => {
    expect(renewalPolicyOf('codearts', {} as NodeJS.ProcessEnv)).toBe('server')
  })

  it('开关表内平台默认 client-first', () => {
    expect(renewalPolicyOf('trae', {} as NodeJS.ProcessEnv)).toBe('client-first')
  })

  it('显式关闭(0/false/off)回 server', () => {
    for (const v of ['0', 'false', 'off', ' OFF ']) {
      expect(
        renewalPolicyOf('trae', { RELAY_TRAE_CLIENT_FIRST_REFRESH: v } as NodeJS.ProcessEnv),
      ).toBe('server')
    }
  })

  it('握票判定只看开关表键集,与开关值无关(qoder 2027-01-01 移出该表 ⇒ 不再算客户端握票)', () => {
    expect(hasLocalRenewingClient('trae')).toBe(true)
    expect(hasLocalRenewingClient('qoder')).toBe(false)
    expect(hasLocalRenewingClient('minimax')).toBe(true)
    // 2026-12-30 workbuddy 恢复 client-first(在 CLIENT_FIRST_FLAGS 表内)⇒ 算握票平台
    expect(hasLocalRenewingClient('workbuddy')).toBe(true)
  })
})

describe('allowRequestPathRefreshOf', () => {
  it('client-first 平台请求链路必须让位', () => {
    expect(allowRequestPathRefreshOf('trae', {} as NodeJS.ProcessEnv)).toBe(false)
  })

  it('开关关掉后允许请求链路换票', () => {
    expect(
      allowRequestPathRefreshOf('trae', { RELAY_TRAE_CLIENT_FIRST_REFRESH: '0' } as NodeJS.ProcessEnv),
    ).toBe(true)
  })

  it('非 client-first 平台不受影响', () => {
    expect(allowRequestPathRefreshOf('codearts', {} as NodeJS.ProcessEnv)).toBe(true)
    // qoder 2027-01-01 起=server ⇒ 请求链路允许换票(号池刷新器自己续期口径)
    expect(allowRequestPathRefreshOf('qoder', {} as NodeJS.ProcessEnv)).toBe(true)
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
