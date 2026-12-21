// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
import { describe, expect, it } from 'vitest'
import { ACCOUNT_POOL_PROVIDERS, CHECKIN_PLATFORMS, RELAY_PROVIDERS } from '../src/relay-providers'

describe('relay provider vocabulary', () => {
  it('服务商全集 14 项且账号池/签到平台都是其子集', () => {
    expect(RELAY_PROVIDERS).toHaveLength(14)
    for (const code of [...ACCOUNT_POOL_PROVIDERS, ...CHECKIN_PLATFORMS]) {
      expect(RELAY_PROVIDERS).toContain(code)
    }
  })

  it('账号池与签到平台顺序稳定', () => {
    expect(ACCOUNT_POOL_PROVIDERS).toEqual(['trae', 'workbuddy', 'qoder', 'codearts'])
    expect(CHECKIN_PLATFORMS).toEqual(['trae', 'workbuddy', 'qoder', 'minimax'])
  })
})
