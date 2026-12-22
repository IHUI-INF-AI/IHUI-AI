import { describe, it, expect } from 'vitest'
import { isFreeProviderModel } from '../src/services/free-provider-prefixes.js'
import {
  defaultPaidChannelPolicy,
  isNonPaidProviderCode,
  isPaidChannelCandidateAllowed,
} from '../src/services/ai-paid-channel-policy.js'

describe('free-provider-prefixes(OpenRouter 零价 :free 变体)', () => {
  it(':free 后缀一律判免费,不受付费通道授权门拦截', () => {
    const model = 'openrouter/nvidia/nemotron-3.5-lightning:free'
    expect(isFreeProviderModel(model)).toBe(true)
    expect(isNonPaidProviderCode('openrouter', model)).toBe(true)
    expect(isPaidChannelCandidateAllowed(defaultPaidChannelPolicy(), 'openrouter', model)).toBe(true)
    expect(isFreeProviderModel('OPENROUTER/LIQUID/LFM-3-1.7B:FREE')).toBe(true)
  })

  it('非免费 OpenRouter 模型仍被默认拒绝', () => {
    const model = 'openrouter/nvidia/nemotron-3.5-lightning'
    expect(isFreeProviderModel(model)).toBe(false)
    expect(isNonPaidProviderCode('openrouter', model)).toBe(false)
    expect(isPaidChannelCandidateAllowed(defaultPaidChannelPolicy(), 'openrouter', model)).toBe(false)
  })
})