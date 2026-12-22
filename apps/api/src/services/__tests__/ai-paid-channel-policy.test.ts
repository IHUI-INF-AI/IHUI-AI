// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { describe, it, expect } from 'vitest'
import {
  defaultPaidChannelPolicy,
  isAutomationFreeModel,
  isModelInPaidAllowlist,
  isNonPaidProviderCode,
  isPaidChannelCandidateAllowed,
  parsePaidChannelPolicy,
} from '../ai-paid-channel-policy.js'

describe('ai paid channel policy', () => {
  it('缺失或损坏配置时一律默认拒绝', () => {
    for (const raw of [null, undefined, '', 'not-json', '[]', '{}']) {
      const p = parsePaidChannelPolicy(raw)
      expect(p).toEqual(defaultPaidChannelPolicy())
      expect(p.allowPaidChannels).toBe(false)
    }
  })

  it('解析并去重白名单，只放行管理员指定的渠道+模型', () => {
    const p = parsePaidChannelPolicy({
      allowPaidChannels: true,
      allowedModels: [
        { providerCode: 'SWIFTAPI', modelId: 'glm-5.4' },
        { providerCode: 'swiftapi', modelId: 'GLM-5.4' },
        { providerCode: '', modelId: 'x' },
      ],
      note: '只测一个',
    })
    expect(p.allowedModels).toEqual([{ providerCode: 'swiftapi', modelId: 'glm-5.4' }])
    expect(isModelInPaidAllowlist(p, 'swiftapi', 'glm-5.4')).toBe(true)
    expect(isModelInPaidAllowlist(p, 'swiftapi', 'swiftapi/glm-5.4')).toBe(true)
    expect(isModelInPaidAllowlist(p, 'zhipu', 'glm-5.4')).toBe(false)
    expect(isModelInPaidAllowlist(p, 'swiftapi', 'glm-5.3')).toBe(false)
  })

  it('总开关关闭时即使白名单有模型也一律拦截', () => {
    const p = parsePaidChannelPolicy({
      allowPaidChannels: false,
      allowedModels: [{ providerCode: 'swiftapi', modelId: 'glm-5.4' }],
    })
    expect(isPaidChannelCandidateAllowed(p, 'swiftapi', 'glm-5.4')).toBe(false)
  })

  it('免费/本地 provider 不受付费授权门影响', () => {
    const p = defaultPaidChannelPolicy()
    expect(isNonPaidProviderCode('pollinations')).toBe(true)
    expect(isNonPaidProviderCode('ollama')).toBe(true)
    expect(isNonPaidProviderCode('anything', 'llm7/model')).toBe(true)
    expect(isNonPaidProviderCode('ihui_relay', 'ihui_relay/DeepSeek-V4.1-Flash')).toBe(true)
    expect(isNonPaidProviderCode('workbuddy', 'workbuddy/deepseek-v4-flash')).toBe(true)
    expect(isPaidChannelCandidateAllowed(p, 'pollinations', 'pollinations/openai')).toBe(true)
    expect(isPaidChannelCandidateAllowed(p, 'swiftapi', 'glm-5.4')).toBe(false)
  })

  it('评测自动化只允许免费模型和账号池句柄', () => {
    expect(isAutomationFreeModel('doubao/seed-lite-7b')).toBe(true)
    expect(isAutomationFreeModel('pollinations/openai')).toBe(true)
    expect(isAutomationFreeModel('workbuddy/deepseek-v3')).toBe(true)
    expect(isAutomationFreeModel('glm-5.4')).toBe(false)
    expect(isAutomationFreeModel('swiftapi/glm-5.4')).toBe(false)
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
