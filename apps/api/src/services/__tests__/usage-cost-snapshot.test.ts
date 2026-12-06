// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { beforeEach, describe, expect, it, vi } from 'vitest'

const hoisted = vi.hoisted(() => ({
  calculateCost: vi.fn(),
}))

vi.mock('../pricing-service.js', () => ({
  calculateCost: hoisted.calculateCost,
}))

import { attachUsageCostSnapshot } from '../usage-cost-snapshot.js'

const usage = {
  promptTokens: 1439,
  completionTokens: 455,
  totalTokens: 1894,
  model: 'glm-5.3',
  costUsd: null,
}

beforeEach(() => {
  hoisted.calculateCost.mockReset()
})

describe('attachUsageCostSnapshot', () => {
  it('命中 CNY 价目时写入 6 位小数人民币快照与生效时刻', async () => {
    hoisted.calculateCost.mockResolvedValue({
      inputCost: 0.17268,
      outputCost: 0.1911,
      regionMultiplier: 1,
      discountMultiplier: 1,
      totalCost: 0.36378,
      currency: 'CNY',
      pricingEffectiveAt: new Date('2026-10-26T09:16:00+08:00'),
    })

    const out = await attachUsageCostSnapshot(usage, 'glm-5.3')

    expect(out).toMatchObject({
      ...usage,
      costCny: 0.003638,
      pricingEffectiveAt: '2026-10-26T01:16:00.000Z',
      costSource: 'ai_pricing',
    })
  })

  it('无有效价目 / 非 CNY 时原样返回,不落 0 元假账单', async () => {
    hoisted.calculateCost.mockResolvedValueOnce({
      inputCost: 0,
      outputCost: 0,
      regionMultiplier: 1,
      discountMultiplier: 1,
      totalCost: 0,
      currency: 'CNY',
      pricingEffectiveAt: null,
    })
    expect(await attachUsageCostSnapshot(usage, 'unknown-model')).toBe(usage)

    hoisted.calculateCost.mockResolvedValueOnce({
      inputCost: 1,
      outputCost: 1,
      regionMultiplier: 1,
      discountMultiplier: 1,
      totalCost: 2,
      currency: 'USD',
      pricingEffectiveAt: new Date('2026-10-26T09:16:00+08:00'),
    })
    expect(await attachUsageCostSnapshot(usage, 'usd-model')).toBe(usage)
  })

  it('已带 costCny 的旧消息不重算(重试幂等)', async () => {
    const withSnapshot = { ...usage, costCny: 0.003638 }
    expect(await attachUsageCostSnapshot(withSnapshot, 'glm-5.3')).toBe(withSnapshot)
    expect(hoisted.calculateCost).not.toHaveBeenCalled()
  })

  it('查询异常降级为无快照,不阻塞落库', async () => {
    hoisted.calculateCost.mockRejectedValue(new Error('db down'))
    expect(await attachUsageCostSnapshot(usage, 'glm-5.3')).toBe(usage)
  })

  it('上游只回 total + 单边分项时,用 total 反推缺失的一边再计价', async () => {
    hoisted.calculateCost.mockResolvedValue({
      inputCost: 0.17268,
      outputCost: 0.1911,
      regionMultiplier: 1,
      discountMultiplier: 1,
      totalCost: 0.36378,
      currency: 'CNY',
      pricingEffectiveAt: new Date('2026-10-26T09:16:00+08:00'),
    })

    await attachUsageCostSnapshot(
      { promptTokens: null, completionTokens: 455, totalTokens: 1894, model: 'glm-5.3' },
      'glm-5.3',
    )
    expect(hoisted.calculateCost).toHaveBeenCalledWith({
      modelId: 'glm-5.3',
      inputTokens: 1439,
      outputTokens: 455,
    })

    hoisted.calculateCost.mockClear()
    await attachUsageCostSnapshot(
      { promptTokens: 1439, completionTokens: undefined, totalTokens: 1894, model: 'glm-5.3' },
      'glm-5.3',
    )
    expect(hoisted.calculateCost).toHaveBeenCalledWith({
      modelId: 'glm-5.3',
      inputTokens: 1439,
      outputTokens: 455,
    })
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
