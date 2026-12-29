// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

import { describe, expect, it } from 'vitest'

import { shouldUseHuaweiPush } from '../push-provider-choice'

describe('shouldUseHuaweiPush —— 只有服务端真配了华为凭据才发 HMS token', () => {
  it('vendor.huawei=true 才启用 HMS', () => {
    expect(shouldUseHuaweiPush({ vendor: { huawei: true } })).toBe(true)
  })
  it('未配置、查询失败或字段缺失一律回落 FCM', () => {
    expect(shouldUseHuaweiPush({ vendor: { huawei: false } })).toBe(false)
    expect(shouldUseHuaweiPush({ vendor: null })).toBe(false)
    expect(shouldUseHuaweiPush(null)).toBe(false)
    expect(shouldUseHuaweiPush(undefined)).toBe(false)
  })
})