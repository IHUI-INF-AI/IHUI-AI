// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { describe, expect, it } from 'vitest'
import {
  computeOfficialRate,
  lookupOfficialListPrice,
  officialListLookupKey,
} from '../pricing/official-list-price.js'

describe('厂商官方牌价基准倍率', () => {
  it('按渠道前缀归一后仍能命中官方牌价', () => {
    expect(officialListLookupKey('anthropic/claude-opus-5')).toBe('claude-opus-5')
    expect(officialListLookupKey('swiftapi/kimi-k3-1-pro')).toBe('kimi-k3-1-pro')
    expect(lookupOfficialListPrice('aihubmix/kimi-k3')?.inputPer1k).toBe(2)
    expect(lookupOfficialListPrice('aihubmix/kimi-k3')?.outputPer1k).toBe(10)
  })

  it('Claude Opus 5 用标准价 5/25 美元,不用 Fast mode 的 10/50', () => {
    const quote = lookupOfficialListPrice('claude-opus-5')
    expect(quote?.inputYuanPerMillion).toBe(36)
    expect(quote?.outputYuanPerMillion).toBe(180)
    const rate = computeOfficialRate('openrouter/claude-opus-5', {
      inputPer1k: 10.8,
      outputPer1k: 54,
    })
    expect(rate?.inputMultiplier).toBe(3)
    expect(rate?.outputMultiplier).toBe(3)
  })

  it('Kimi K3 与我方现价换算为 0.27x,修正后 0.30x', () => {
    const now = computeOfficialRate('swiftapi/kimi-k3', {
      inputPer1k: 0.54,
      outputPer1k: 2.7,
    })
    expect(now?.inputMultiplier).toBe(0.27)
    expect(now?.outputMultiplier).toBe(0.27)
    const fixed = computeOfficialRate('swiftapi/kimi-k3', {
      inputPer1k: 0.6,
      outputPer1k: 3,
    })
    expect(fixed?.inputMultiplier).toBe(0.3)
    expect(fixed?.outputMultiplier).toBe(0.3)
  })

  it('Kimi K3.1 Pro 修正到官方价 0.30x', () => {
    const rate = computeOfficialRate('swiftapi/kimi-k3.1-pro', {
      inputPer1k: 0.39,
      outputPer1k: 2.04,
    })
    expect(rate?.inputMultiplier).toBe(0.3)
    expect(rate?.outputMultiplier).toBe(0.3)
  })

  it('未收录官方价的模型返回 null,不拿售价冒充官方价', () => {
    expect(lookupOfficialListPrice('some-unknown-model')).toBeNull()
    expect(computeOfficialRate('some-unknown-model', { inputPer1k: 1, outputPer1k: 2 })).toBeNull()
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
