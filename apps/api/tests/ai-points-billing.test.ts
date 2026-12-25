// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * LLM 积分换算单测(纯函数,不连库)。
 *
 * 口径(2026-12-21 恢复 WorkBuddy 倍率):
 *   扣智汇值 = ceil((prompt + completion) / 1000 × 模型倍率)
 * - 输入/输出同价,1x = 每千 token 扣 1 智汇值;1 元 = 100 智汇值;
 * - 有 token 且倍率 > 0 最少 1 智汇值,零 token 或 0 倍率(免费)为 0。
 */
import { describe, expect, it } from 'vitest'
import {
  applySplitTokenPromotion,
  computeLlmPoints,
  isSplitTokenBillingModel,
  readMaxCompletionTokens,
} from '../src/services/ai-points-billing.js'

describe('computeLlmPoints', () => {
  it('输入/输出分开计价并向上取整', () => {
    expect(
      computeLlmPoints({
        promptTokens: 1000,
        completionTokens: 0,
        inputPointsPer1k: 1,
        outputPointsPer1k: 30,
      }),
    ).toBe(1)
    expect(
      computeLlmPoints({
        promptTokens: 500,
        completionTokens: 500,
        inputPointsPer1k: 2,
        outputPointsPer1k: 4,
      }),
    ).toBe(3)
    expect(
      computeLlmPoints({
        promptTokens: 1500,
        completionTokens: 500,
        inputPointsPer1k: 10,
        outputPointsPer1k: 10,
      }),
    ).toBe(20)
  })

  it('输出比输入贵时不会被输入价稀释', () => {
    expect(
      computeLlmPoints({
        promptTokens: 1000,
        completionTokens: 4096,
        inputPointsPer1k: 17.82,
        outputPointsPer1k: 71.28,
      }),
    ).toBe(310) // 17.82 + 291.96 ≈ 309.78 → 310
  })

  it('有 token 至少 1 积分,零 token 才 0', () => {
    expect(
      computeLlmPoints({
        promptTokens: 1,
        completionTokens: 0,
        inputPointsPer1k: 0.1,
        outputPointsPer1k: 0.1,
      }),
    ).toBe(1)
    expect(
      computeLlmPoints({
        promptTokens: 0,
        completionTokens: 0,
        inputPointsPer1k: 30,
        outputPointsPer1k: 30,
      }),
    ).toBe(0)
  })

  it('倍率模型:输入输出同价,按总 token × 倍率向上取整', () => {
    expect(
      computeLlmPoints({
        promptTokens: 500,
        completionTokens: 1500,
        inputPointsPer1k: 0.2,
        outputPointsPer1k: 0.2,
      }),
    ).toBe(1) // 2000/1000 × 0.2 = 0.4 → 最少 1
    expect(
      computeLlmPoints({
        promptTokens: 1000,
        completionTokens: 4000,
        inputPointsPer1k: 3,
        outputPointsPer1k: 3,
      }),
    ).toBe(15)
    expect(
      computeLlmPoints({
        promptTokens: 1000,
        completionTokens: 1000,
        inputPointsPer1k: 0,
        outputPointsPer1k: 0,
      }),
    ).toBe(0)
  })

  it('负数 token 按 0 处理,不产生负积分', () => {
    expect(
      computeLlmPoints({
        promptTokens: -10,
        completionTokens: 0,
        inputPointsPer1k: 3,
        outputPointsPer1k: 3,
      }),
    ).toBe(0)
    expect(
      computeLlmPoints({
        promptTokens: 1000,
        completionTokens: -5,
        inputPointsPer1k: 3,
        outputPointsPer1k: 3,
      }),
    ).toBe(3)
  })

  it('非法费率不产生负积分', () => {
    expect(
      computeLlmPoints({
        promptTokens: 1000,
        completionTokens: 0,
        inputPointsPer1k: Number.NaN,
        outputPointsPer1k: Number.NaN,
      }),
    ).toBe(0)
    expect(
      computeLlmPoints({
        promptTokens: 1000,
        completionTokens: 0,
        inputPointsPer1k: -3,
        outputPointsPer1k: -3,
      }),
    ).toBe(0)
  })
})

describe('applySplitTokenPromotion', () => {
  it('按真实成本做 1.8 倍活动保底,日常价已低于保底时不放大也不打折', () => {
    expect(
      applySplitTokenPromotion(
        {
          inputPointsPer1k: 1,
          outputPointsPer1k: 1,
          inputCostPer1k: 1,
          outputCostPer1k: 1,
          costBasis: 'config',
        },
        0.6,
      ),
    ).toEqual({ inputPointsPer1k: 1, outputPointsPer1k: 1 })
  })

  it('正常成本 3 倍基线折后仍为成本 1.8 倍', () => {
    expect(
      applySplitTokenPromotion(
        {
          inputPointsPer1k: 0.324,
          outputPointsPer1k: 0.972,
          inputCostPer1k: 0.036,
          outputCostPer1k: 0.108,
          costBasis: 'config',
        },
        0.6,
      ),
    ).toEqual({ inputPointsPer1k: 0.1944, outputPointsPer1k: 0.5832 })
  })

  it('无采购成本时只按零售价基线打折,不把零售价当成本二次放大', () => {
    expect(
      applySplitTokenPromotion(
        {
          inputPointsPer1k: 0.324,
          outputPointsPer1k: 0.972,
          inputCostPer1k: 0.324,
          outputCostPer1k: 0.972,
          costBasis: 'points_3x',
        },
        0.6,
      ),
    ).toEqual({ inputPointsPer1k: 0.1944, outputPointsPer1k: 0.5832 })
  })
})

describe('isSplitTokenBillingModel', () => {
  it('TTS 与 :batch 走输入输出分项计价', () => {
    expect(isSplitTokenBillingModel('gemini-3.8-flash-tts')).toBe(true)
    expect(isSplitTokenBillingModel('gemini-3.8-flash-lite-tts')).toBe(true)
    expect(isSplitTokenBillingModel('openrouter/gemini/tts-preview')).toBe(true)
    expect(isSplitTokenBillingModel('thinkingmachines/inkling-small:batch')).toBe(true)
  })

  it('普通对话模型继续走统一倍率', () => {
    expect(isSplitTokenBillingModel('glm-5.4')).toBe(false)
    expect(isSplitTokenBillingModel('openai/gpt-5.4')).toBe(false)
    expect(isSplitTokenBillingModel('deepseek-v4.1-flash')).toBe(false)
    expect(isSplitTokenBillingModel('')).toBe(false)
  })
})

describe('readMaxCompletionTokens', () => {
  it('兼容 max_tokens / max_completion_tokens / maxTokens / max_output_tokens', () => {
    expect(readMaxCompletionTokens({ max_tokens: 100 })).toBe(100)
    expect(readMaxCompletionTokens({ max_completion_tokens: 200 })).toBe(200)
    expect(readMaxCompletionTokens({ maxTokens: 300 })).toBe(300)
    expect(readMaxCompletionTokens({ max_output_tokens: 400 })).toBe(400)
  })

  it('缺省用 4096;非法/0/负数用 4096;超大值夹到 128K', () => {
    expect(readMaxCompletionTokens({})).toBe(4096)
    expect(readMaxCompletionTokens({ max_tokens: 0 })).toBe(4096)
    expect(readMaxCompletionTokens({ max_tokens: -1 })).toBe(4096)
    expect(readMaxCompletionTokens({ max_tokens: Number.NaN })).toBe(4096)
    expect(readMaxCompletionTokens({ max_tokens: 999_999 })).toBe(131_072)
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
