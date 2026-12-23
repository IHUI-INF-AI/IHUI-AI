import { describe, expect, it } from 'vitest'

import { classifyTaxPoolSessionSignal } from '../tax-session-vault.js'

describe('税局号池会话状态口径', () => {
  it('有健康账号时优先返回 healthy', () => {
    expect(
      classifyTaxPoolSessionSignal([
        { hasToken: true, sessionState: 'reauth_required' },
        { hasToken: true, sessionState: 'healthy' },
      ]),
    ).toBe('healthy')
  })

  it('全部有票账号都需重新认证才提示 reauth_required', () => {
    expect(
      classifyTaxPoolSessionSignal([
        { hasToken: true, sessionState: 'reauth_required' },
        { hasToken: false, sessionState: 'reauth_required' },
      ]),
    ).toBe('reauth_required')
  })

  it('降级或没有票据时不下结论，继续由页面探测判断', () => {
    expect(classifyTaxPoolSessionSignal([{ hasToken: true, sessionState: 'degraded' }])).toBeNull()
    expect(classifyTaxPoolSessionSignal([{ hasToken: false, sessionState: 'healthy' }])).toBeNull()
  })
})