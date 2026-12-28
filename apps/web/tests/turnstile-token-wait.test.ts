// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { describe, it, expect } from 'vitest'
import { waitForTurnstileToken } from '@/components/login/turnstile-token-wait'

/**
 * 2026-12-20:登录提交前对人机验证票据的有限等待。
 * 钉死四件事：已有票不等 / 控件不可用不等 / 等待期内到票就拿票 / 超时返回 null 照旧放行。
 */
describe('waitForTurnstileToken（人机验证票据有限等待）', () => {
  it('票据已就位：立即返回，不等待', async () => {
    const t0 = Date.now()
    const tk = await waitForTurnstileToken({
      read: () => 'tk-ready',
      enabled: true,
      timeoutMs: 5000,
    })
    expect(tk).toBe('tk-ready')
    expect(Date.now() - t0).toBeLessThan(200)
  })

  it('控件不可用（未配置 siteKey / 无 provider）：不等，直接 null', async () => {
    const t0 = Date.now()
    const tk = await waitForTurnstileToken({ read: () => null, enabled: false, timeoutMs: 5000 })
    expect(tk).toBeNull()
    expect(Date.now() - t0).toBeLessThan(200)
  })

  it('票据在等待期间到达：等到并返回该票据', async () => {
    let token: string | null = null
    setTimeout(() => {
      token = 'tk-late'
    }, 60)
    const tk = await waitForTurnstileToken({
      read: () => token,
      enabled: true,
      timeoutMs: 2000,
      pollMs: 10,
    })
    expect(tk).toBe('tk-late')
  })

  it('等到超时仍无票据：返回 null（调用方照旧无票放行，交服务端裁决）', async () => {
    const t0 = Date.now()
    const tk = await waitForTurnstileToken({
      read: () => null,
      enabled: true,
      timeoutMs: 80,
      pollMs: 10,
    })
    expect(tk).toBeNull()
    expect(Date.now() - t0).toBeGreaterThanOrEqual(60)
  })
})
