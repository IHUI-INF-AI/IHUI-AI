// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { describe, expect, it } from 'vitest'
import {
  isCursorFreePlanBilling,
  parseCursorPlanBilling,
} from '../src/services/upstream-adapters/cursor-adapter.js'
import {
  isLoomyDailyFreeSnapshot,
  parseLoomyDailyQuotaPayload,
} from '../src/services/upstream-adapters/loomy-adapter.js'
import {
  buildCodeArtsPriceIndex,
  buildOpenCodePriceIndex,
  buildOpenRouterPriceIndex,
  buildSwiftPublishedImagePriceIndex,
  buildSwiftPublishedPriceIndex,
  buildXaiPriceIndex,
  isFreeQuotaChannel,
  matchOpenCodeModelPrice,
  matchOpenRouterModelPrice,
  matchSwiftApiGroupRatio,
  matchSwiftPublishedPrice,
  matchXaiModelPrice,
  parseSwiftApiGroupRatios,
  resolveCodeArtsCostDecision,
  resolveOpenCodeCostDecision,
  resolveOpenRouterCostDecision,
  resolveFreeQuotaVerification,
  resolveGeminiFreeTierVerification,
  resolvePackageCostVerification,
  resolveSwiftPublishedCostDecision,
  resolveXaiCostDecision,
} from '../src/services/provider-cost-sync.js'

const SWIFT_GROUPS = {
  auto: 1,
  '国外系列（生图+模型）': 0.3,
  '国模自营（1号主力池）': 0.1,
  '国模自营（2号主力池）': 0.1,
  '国模自营（3号备用池）': 0.12,
  '国模自营（4号兜底池）': 0.15,
  测试勿选: 1,
}

describe('provider-cost-sync SwiftAPI group ratio verification', () => {
  it('parses group_ratio from provider pricing payload', () => {
    expect(parseSwiftApiGroupRatios({ group_ratio: SWIFT_GROUPS })).toEqual(SWIFT_GROUPS)
    expect(parseSwiftApiGroupRatios({})).toBeNull()
    expect(parseSwiftApiGroupRatios({ group_ratio: {} })).toBeNull()
  })

  it('verifies domestic SwiftAPI only when the public API returns a matching 国模自营 ratio', () => {
    const match = matchSwiftApiGroupRatio('swiftapi', 0.1, SWIFT_GROUPS)
    expect(match).not.toBeNull()
    expect(match?.ratio).toBe(0.1)
    expect(match?.matchedGroup).toContain('国模自营（1号主力池）')
    expect(match?.evidenceRef).toContain('group_ratio=0.1')
  })

  it('does not verify hidden Claude/GPT groups from an unrelated same-value public group', () => {
    expect(matchSwiftApiGroupRatio('swiftapi_claude', 0.05, SWIFT_GROUPS)).toBeNull()
    expect(matchSwiftApiGroupRatio('swiftapi_gpt', 0.1, SWIFT_GROUPS)).toBeNull()
    expect(matchSwiftApiGroupRatio('swiftapi_image', 1, SWIFT_GROUPS)).toBeNull()
  })

  it('verifies foreign SwiftAPI against the 国外系列 group and rejects mismatches', () => {
    const match = matchSwiftApiGroupRatio('swiftapi_foreign', 0.3, SWIFT_GROUPS)
    expect(match?.matchedGroup).toBe('国外系列（生图+模型）')
    expect(matchSwiftApiGroupRatio('swiftapi_foreign', 0.1, SWIFT_GROUPS)).toBeNull()
  })
})

describe('provider-cost-sync package pool verification', () => {
  it('verifies WorkBuddy cost when upstream credits × 0.25 matches current cost columns', () => {
    const result = resolvePackageCostVerification({
      providerCode: 'workbuddy',
      costInputPricePer1k: 0.0425,
      costOutputPricePer1k: 0.0425,
      metadata: { upstreamCreditRate: 0.17 },
    })
    expect(result?.source).toBe('account_pool_package')
    expect(result?.evidenceRef).toContain('credits/千token=0.17')
    expect(result?.evidenceRef).toContain('0.25 分/积分')
  })

  it('skips WorkBuddy rows without interface credit rate or with drifted cost columns', () => {
    expect(
      resolvePackageCostVerification({
        providerCode: 'workbuddy',
        costInputPricePer1k: 0.0425,
        costOutputPricePer1k: 0.0425,
        metadata: {},
      }),
    ).toBeNull()
    expect(
      resolvePackageCostVerification({
        providerCode: 'workbuddy',
        costInputPricePer1k: 0.05,
        costOutputPricePer1k: 0.05,
        metadata: { upstreamCreditRate: 0.17 },
      }),
    ).toBeNull()
  })

  it('verifies Trae only when upstream input/output credit rates × 2.5 match cost columns', () => {
    const result = resolvePackageCostVerification({
      providerCode: 'trae',
      costInputPricePer1k: 1.15,
      costOutputPricePer1k: 3.4525,
      metadata: { upstreamCreditRates: { inputPer1k: 0.46, outputPer1k: 1.381 } },
    })
    expect(result?.source).toBe('account_pool_package')
    expect(result?.evidenceRef).toContain('输入0.46/输出1.381')
    expect(result?.evidenceRef).toContain('2.5 分/积分')
  })

  it('skips Trae rows without observed upstream credit rates', () => {
    expect(
      resolvePackageCostVerification({
        providerCode: 'trae',
        costInputPricePer1k: 1.008,
        costOutputPricePer1k: 3.168,
        metadata: {},
      }),
    ).toBeNull()
  })
})

describe('provider-cost-sync OpenRouter interface pricing', () => {
  const payload = {
    data: [
      {
        id: 'aion-labs/aion-3.0',
        pricing: { prompt: '0.000003', completion: '0.000006' },
      },
      { id: 'openai/gpt-5', pricing: { prompt: '0.00000125', completion: '0.00001' } },
      { id: 'free/model', pricing: { prompt: '0', completion: '0' } },
      { id: 'broken/model', pricing: { prompt: 'n/a', completion: '0.000001' } },
    ],
  }

  it('parses model-level pricing and matches exact or unique suffix ids', () => {
    const index = buildOpenRouterPriceIndex(payload)
    expect(index).not.toBeNull()
    expect(matchOpenRouterModelPrice('aion-labs/aion-3.0', index!)?.id).toBe('aion-labs/aion-3.0')
    expect(matchOpenRouterModelPrice('gpt-5', index!)?.id).toBe('openai/gpt-5')
    expect(matchOpenRouterModelPrice('missing-model', index!)).toBeNull()
    expect(buildOpenRouterPriceIndex({})).toBeNull()
  })

  it('matches OpenRouter latest alias entries carrying a leading tilde', () => {
    const index = buildOpenRouterPriceIndex({
      data: [
        {
          id: '~openai/gpt-5-latest',
          pricing: { prompt: '0.000002', completion: '0.00001' },
        },
      ],
    })!
    expect(matchOpenRouterModelPrice('~openai/gpt-5-latest', index)?.id).toBe(
      '~openai/gpt-5-latest',
    )
    expect(matchOpenRouterModelPrice('openai/gpt-5-latest', index)?.id).toBe('~openai/gpt-5-latest')
  })

  it('refuses ambiguous suffix matches and never guesses', () => {
    const index = buildOpenRouterPriceIndex({
      data: [
        { id: 'vendor-a/shared-model', pricing: { prompt: '0.000001', completion: '0.000002' } },
        { id: 'vendor-b/shared-model', pricing: { prompt: '0.000003', completion: '0.000004' } },
      ],
    })
    expect(matchOpenRouterModelPrice('shared-model', index!)).toBeNull()
    expect(matchOpenRouterModelPrice('vendor-a/shared-model', index!)?.id).toBe(
      'vendor-a/shared-model',
    )
  })

  it('converts USD/token interface pricing to cents per 1k tokens with CNY rate', () => {
    const index = buildOpenRouterPriceIndex(payload)!
    const price = matchOpenRouterModelPrice('aion-labs/aion-3.0', index)!
    const decision = resolveOpenRouterCostDecision({ price, usdToCny: 7.2 })
    expect(decision?.source).toBe('verified_purchase')
    expect(decision?.costInputPricePer1k).toBe(2.16)
    expect(decision?.costOutputPricePer1k).toBe(4.32)
    expect(decision?.evidenceRef).toBe('https://openrouter.ai/api/v1/models#aion-labs/aion-3.0')
  })

  it('treats zero-priced OpenRouter models as free quota and rejects invalid exchange rates', () => {
    const index = buildOpenRouterPriceIndex(payload)!
    const free = matchOpenRouterModelPrice('free/model', index)!
    const freeDecision = resolveOpenRouterCostDecision({ price: free, usdToCny: 7.2 })
    expect(freeDecision?.source).toBe('free_quota')
    expect(freeDecision?.costInputPricePer1k).toBe(0)
    expect(freeDecision?.costOutputPricePer1k).toBe(0)
    const paid = matchOpenRouterModelPrice('openai/gpt-5', index)!
    expect(resolveOpenRouterCostDecision({ price: paid, usdToCny: 0 })).toBeNull()
  })
})

describe('provider-cost-sync xAI model interface pricing', () => {
  const payload = {
    data: [
      {
        id: 'grok-4.5',
        aliases: ['grok-4.5-latest'],
        prompt_text_token_price: 20000,
        completion_text_token_price: 60000,
      },
      { id: 'zero-model', prompt_text_token_price: 0, completion_text_token_price: 0 },
    ],
  }

  it('parses xAI model prices and matches aliases', () => {
    const index = buildXaiPriceIndex(payload)!
    expect(matchXaiModelPrice('grok-4.5', index)?.id).toBe('grok-4.5')
    expect(matchXaiModelPrice('grok-4.5-latest', index)?.id).toBe('grok-4.5')
    expect(matchXaiModelPrice('zero-model', index)).toBeNull()
    expect(buildXaiPriceIndex({})).toBeNull()
  })

  it('converts xAI 1/10000 USD per million prices into cents per 1k tokens', () => {
    const price = matchXaiModelPrice('grok-4.5', buildXaiPriceIndex(payload)!)!
    const decision = resolveXaiCostDecision({ price, usdToCny: 7.2 })
    expect(decision?.source).toBe('verified_purchase')
    expect(decision?.costInputPricePer1k).toBe(1.44)
    expect(decision?.costOutputPricePer1k).toBe(4.32)
    expect(decision?.evidenceRef).toContain('api.x.ai/v1/models#grok-4.5')
  })
})

describe('provider-cost-sync CodeArts model catalog pricing', () => {
  const index = buildCodeArtsPriceIndex([
    {
      id: 'GLM-5.3',
      rawMetadata: {
        credit: [{ input_price: '8', output_price: '28', ratio_display: '0.79x' }],
      },
    },
    {
      id: 'DeepSeek-V4.1-Flash-1017',
      rawMetadata: {
        credit: [
          { input_price: '2', output_price: '8', ratio_display: '0.18x' },
          { input_price: '1', output_price: '4', ratio_display: '0.12x' },
        ],
      },
    },
    { id: 'empty', rawMetadata: { credit: [] } },
  ])

  it('extracts input/output prices and conservatively takes the highest tier', () => {
    expect(index.get('glm-5.3')?.inputYuanPerMillion).toBe(8)
    expect(index.get('deepseek-v4.1-flash-1017')?.inputYuanPerMillion).toBe(2)
    expect(index.get('deepseek-v4.1-flash-1017')?.outputYuanPerMillion).toBe(8)
    expect(index.has('empty')).toBe(false)
  })

  it('converts yuan per million into cents per 1k tokens', () => {
    const decision = resolveCodeArtsCostDecision(index.get('glm-5.3')!)
    expect(decision?.source).toBe('verified_purchase')
    expect(decision?.costInputPricePer1k).toBe(0.8)
    expect(decision?.costOutputPricePer1k).toBe(2.8)
    expect(decision?.evidenceRef).toContain('builtinModels.credit')
    expect(decision?.evidenceRef).toContain('消耗系数 0.79x')
  })
})

describe('provider-cost-sync OpenCode model catalog pricing', () => {
  const index = buildOpenCodePriceIndex([
    {
      id: 'claude-sonnet-5',
      rawMetadata: { cost: { text: { input: { price: 2 }, output: { price: 10 } } } },
    },
    {
      id: 'big-pickle',
      rawMetadata: { cost: { text: { input: { price: 0 }, output: { price: 0 } } } },
    },
    { id: 'missing-price', rawMetadata: { cost: { text: {} } } },
  ])

  it('parses OpenCode model prices and normalizes provider prefix', () => {
    expect(matchOpenCodeModelPrice('claude-sonnet-5', index)?.inputUsdPerMillion).toBe(2)
    expect(matchOpenCodeModelPrice('opencode/claude-sonnet-5', index)?.outputUsdPerMillion).toBe(10)
    expect(matchOpenCodeModelPrice('missing-price', index)).toBeNull()
  })

  it('converts USD per million into cents per 1k and treats zero pricing as free quota', () => {
    const paid = resolveOpenCodeCostDecision({
      price: matchOpenCodeModelPrice('claude-sonnet-5', index)!,
      usdToCny: 7.2,
    })
    expect(paid?.source).toBe('verified_purchase')
    expect(paid?.costInputPricePer1k).toBe(1.44)
    expect(paid?.costOutputPricePer1k).toBe(7.2)
    expect(paid?.evidenceRef).toContain('opencode.ai/zen/v1/models#claude-sonnet-5')
    const free = resolveOpenCodeCostDecision({
      price: matchOpenCodeModelPrice('big-pickle', index)!,
      usdToCny: 7.2,
    })
    expect(free?.source).toBe('free_quota')
    expect(free?.costInputPricePer1k).toBe(0)
    expect(free?.costOutputPricePer1k).toBe(0)
  })
})

describe('provider-cost-sync SwiftAPI published welfare pricing', () => {
  const html = `
<tr class="token-model" data-model="claude-sonnet-5" data-group="【福利】Claude 0.05分组 / 外模按量（0.3分组）" data-group-id="93 78">
  <th scope="row" class="token-name" title="claude-sonnet-5">claude-sonnet-5</th>
  <td class="price-block"><div class="pb"><div class="pb-ref"><span class="pb-ref-t">官网参考</span><div class="pb-ref-vals"><span class="pv" data-k="输入"><i>输入</i><b>$3</b></span><span class="pv" data-k="输出"><i>输出</i><b>$15</b></span></div></div><div class="pb-chips"><div class="pb-row pchip gp-t11" data-gid="93" title="【福利】Claude 0.05分组 倍率 ×0.05"><div class="pchip-name">福利 Claude 0.05分组<em>×0.05</em></div><div class="pchip-vals"><span class="pv" data-k="输入"><i>输入</i><b>¥0.15</b></span><span class="pv" data-k="输出"><i>输出</i><b>¥0.75</b></span></div></div></div></div></td>
</tr>
<tr class="token-model" data-model="gpt-6-astra" data-group="【福利】GPT 0.05分组 / 外模按量（0.3分组）" data-group-id="90 78">
  <th scope="row" class="token-name" title="gpt-6-astra">gpt-6-astra</th>
  <td class="price-block"><div class="pb"><div class="pb-ref"><span class="pb-ref-t">官网参考</span><div class="pb-ref-vals"><span class="pv" data-k="输入"><i>输入</i><b>$10</b></span><span class="pv" data-k="输出"><i>输出</i><b>$50</b></span></div></div><div class="pb-chips"><div class="pb-row pchip gp-t10" data-gid="90" title="【福利】GPT 0.05分组 倍率 ×0.05"><div class="pchip-name">福利 GPT 0.05分组<em>×0.05</em></div><div class="pchip-vals"><span class="pv" data-k="输入"><i>输入</i><b>¥0.5</b></span><span class="pv" data-k="输出"><i>输出</i><b>¥2.5</b></span></div><div class="pb-row pchip gp-t7" data-gid="78" title="外模按量（0.3分组） 倍率 ×0.3"><div class="pchip-name">外模按量 0.3分组<em>×0.3</em></div><div class="pchip-vals"><span class="pv" data-k="输入"><i>输入</i><b>¥3</b></span><span class="pv" data-k="输出"><i>输出</i><b>¥15</b></span></div></div></div></div></td>
</tr>`

  it('parses model pricing by welfare group with official currency', () => {
    const index = buildSwiftPublishedPriceIndex(html)
    const claude = matchSwiftPublishedPrice('Claude-Sonnet-5', 'claude_welfare', index)
    expect(claude?.inputValue).toBe(0.15)
    expect(claude?.outputValue).toBe(0.75)
    expect(claude?.currency).toBe('USD')
    expect(claude?.groupRatio).toBe(0.05)
    const gpt = matchSwiftPublishedPrice('gpt-6-astra', 'gpt_welfare', index)
    expect(gpt?.inputValue).toBe(0.5)
    expect(gpt?.outputValue).toBe(2.5)
    expect(matchSwiftPublishedPrice('gpt-6-astra', 'claude_welfare', index)).toBeNull()
  })

  it('parses published per-image prices into cents per image', () => {
    const imageHtml = `<section id="sec-img"><div class="m-rows">
      <div class="m-row" data-provider="OpenAI" data-group="生图分组（稳定版）" data-group-id="40"><span class="m-name" title="gpt-image-2">gpt-image-2</span><span class="m-price">¥0.0030<span class="m-unit">/张</span></span></div>
      <div class="m-row" data-provider="OpenAI" data-group="生图分组（稳定版）" data-group-id="40"><span class="m-name" title="gpt-image-2.5-flare">gpt-image-2.5-flare</span><span class="m-price">¥0.0030<span class="m-unit">/张</span></span></div>
    </div></section>`
    const index = buildSwiftPublishedImagePriceIndex(imageHtml)
    expect(index.get('gpt-image-2')?.costCentsPerImage).toBe(0.3)
    expect(index.get('gpt-image-2.5-flare')?.priceYuanPerImage).toBe(0.003)
    expect(index.get('gpt-image-2.5-flare')?.groupLabel).toBe('生图分组（稳定版）')
  })

  it('converts USD official-currency group prices into cents per 1k tokens', () => {
    const index = buildSwiftPublishedPriceIndex(html)
    const decision = resolveSwiftPublishedCostDecision({
      price: matchSwiftPublishedPrice('claude-sonnet-5', 'claude_welfare', index)!,
      usdToCny: 7.2,
    })
    expect(decision?.source).toBe('verified_purchase')
    expect(decision?.costInputPricePer1k).toBe(0.108)
    expect(decision?.costOutputPricePer1k).toBe(0.54)
    expect(decision?.evidenceRef).toContain('api.x6m6x.com/pricing/')
  })
})

describe('provider-cost-sync Cursor free plan verification', () => {
  it('recognizes free-plan quota payload with zero prepaid and usage balance', () => {
    const billing = parseCursorPlanBilling({
      cursorPlanName: 'Free',
      includedLimitZero: true,
      prepaidAvailableCents: '0',
      additionalUsageLimit: { state: 'STATE_NONE', spentCents: '0' },
    })
    expect(billing).not.toBeNull()
    expect(isCursorFreePlanBilling(billing!)).toBe(true)
  })

  it('does not treat paid plans or prepaid balances as zero cost', () => {
    const paid = parseCursorPlanBilling({
      cursorPlanName: 'Pro',
      includedLimitZero: false,
      prepaidAvailableCents: '100',
      additionalUsageLimit: { spentCents: '0' },
    })
    expect(isCursorFreePlanBilling(paid!)).toBe(false)
    const freeWithPrepaid = parseCursorPlanBilling({
      cursorPlanName: 'Free',
      includedLimitZero: true,
      prepaidAvailableCents: '50',
      additionalUsageLimit: { spentCents: '0' },
    })
    expect(isCursorFreePlanBilling(freeWithPrepaid!)).toBe(false)
    expect(parseCursorPlanBilling(null)).toBeNull()
  })
})

describe('provider-cost-sync free quota channels', () => {
  it('recognizes explicit free-tier channel names and descriptions only', () => {
    expect(isFreeQuotaChannel({ name: '阿里通义千问(免费额度)' })).toBe(true)
    expect(isFreeQuotaChannel({ name: 'Hugging Face Inference(免费层)' })).toBe(true)
    expect(isFreeQuotaChannel({ name: 'LLM7(免费镜像,5M tokens/天)' })).toBe(true)
    expect(
      isFreeQuotaChannel({
        name: 'Agnes AI',
        description: 'Agnes AI 免费 plan(agnes-2.5-flash)',
      }),
    ).toBe(true)
    expect(isFreeQuotaChannel({ name: 'AI Horde(众包 GPU,完全免费)' })).toBe(true)
    expect(isFreeQuotaChannel({ name: 'DeepSeek(体验额度)' })).toBe(true)
    expect(isFreeQuotaChannel({ name: 'MiniMax(免费额度)' })).toBe(true)
    expect(isFreeQuotaChannel({ name: 'Pollinations(无 key 免费)' })).toBe(true)
    expect(isFreeQuotaChannel({ name: 'Google Gemini' })).toBe(false)
    expect(isFreeQuotaChannel({ name: 'OpenRouter(:free 模型)' })).toBe(false)
  })

  it('returns free_quota verification only for enabled free-tier channels', () => {
    const decision = resolveFreeQuotaVerification({
      enabled: true,
      channel: { name: 'NVIDIA NIM(免费层)' },
    })
    expect(decision?.source).toBe('free_quota')
    expect(decision?.evidenceRef).toContain('NVIDIA NIM(免费层)')
    expect(
      resolveFreeQuotaVerification({
        enabled: false,
        channel: { name: 'NVIDIA NIM(免费层)' },
      }),
    ).toBeNull()
    expect(
      resolveFreeQuotaVerification({
        enabled: true,
        channel: { name: 'Google Gemini' },
      }),
    ).toBeNull()
  })

  it('recognizes Loomy daily free credits only when recent usage is all from daily source', () => {
    const snapshot = parseLoomyDailyQuotaPayload({
      code: '000000',
      data: {
        dailyBalance: 5000,
        availableBalance: 6000,
        list: [{ consumeSource: 'daily' }, { consumeSource: 'daily' }],
      },
    })
    expect(snapshot?.dailyBalance).toBe(5000)
    expect(snapshot && isLoomyDailyFreeSnapshot(snapshot)).toBe(true)
    expect(
      snapshot &&
        isLoomyDailyFreeSnapshot({
          ...snapshot,
          recentSources: ['daily', 'balance'],
        }),
    ).toBe(false)
    expect(parseLoomyDailyQuotaPayload({ data: { dailyBalance: 0 } })).toBeNull()
  })

  it('verifies Google Gemini free-tier key as zero-cost only when enabled', () => {
    const decision = resolveGeminiFreeTierVerification({ enabled: true })
    expect(decision?.source).toBe('free_quota')
    expect(decision?.evidenceRef).toContain('免费层')
    expect(resolveGeminiFreeTierVerification({ enabled: false })).toBeNull()
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
