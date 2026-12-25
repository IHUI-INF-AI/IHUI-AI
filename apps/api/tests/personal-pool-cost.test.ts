// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { describe, expect, it } from 'vitest'
import {
  computePersonalPoolCostCents,
  normalizePersonalPoolProvider,
  personalPoolCostPer1kTokensCents,
  resolvePersonalPoolProvider,
} from '../src/services/personal-pool-cost.js'
import {
  isNonPublicZeroPriceModelRequest,
  resolveRequestedExternalModel,
  type ExternalModelAccessRow,
} from '../src/services/external-model-access.js'

describe('个人号池成本口径（2026-12-24 李总确认）', () => {
  it('WorkBuddy 按 0.25 分/积分：1000 token × 0.17 倍率 = 0.0425 分', () => {
    expect(
      computePersonalPoolCostCents({
        provider: 'workbuddy',
        promptTokens: 1000,
        completionTokens: 0,
        upstreamMultiplier: 0.17,
      }),
    ).toBe(0.0425)
  })

  it('Trae 按 2.5 分/积分：成本 = token × 上游积分率 × 2.5 分/积分', () => {
    expect(
      computePersonalPoolCostCents({
        provider: 'trae',
        promptTokens: 1200,
        completionTokens: 800,
        upstreamMultiplier: 9.51,
      }),
    ).toBe(47.55)
  })

  it('上游回传 credits 时优先按 credits × 0.25 记账', () => {
    expect(
      computePersonalPoolCostCents({
        provider: 'workbuddy',
        promptTokens: 5000,
        completionTokens: 5000,
        upstreamCredits: 100,
        upstreamMultiplier: 1,
      }),
    ).toBe(25)
  })

  it('Qoder 由自有订阅覆盖，成本恒为 0（用户侧仍照常计费）', () => {
    expect(
      computePersonalPoolCostCents({
        provider: 'qoder',
        promptTokens: 999999,
        completionTokens: 999999,
        upstreamCredits: 12345,
      }),
    ).toBe(0)
  })

  it('上游倍率缺失时返回 null（成本未知不伪造 0），倍率为 0 时成本为 0', () => {
    expect(
      computePersonalPoolCostCents({
        provider: 'workbuddy',
        promptTokens: 1000,
        upstreamMultiplier: null,
      }),
    ).toBeNull()
    expect(
      computePersonalPoolCostCents({
        provider: 'workbuddy',
        promptTokens: 1000,
        upstreamMultiplier: 0,
      }),
    ).toBe(0)
  })

  it('每千 token 保守成本口径：Trae 按 2.5 分/积分、WorkBuddy 按 0.25 分/积分，Qoder 为 0，缺失倍率为未知', () => {
    expect(personalPoolCostPer1kTokensCents('trae', 18.52)).toBe(46.3)
    expect(personalPoolCostPer1kTokensCents('workbuddy_relay', 0.11)).toBe(0.0275)
    expect(personalPoolCostPer1kTokensCents('qoder', 12)).toBe(0)
    expect(personalPoolCostPer1kTokensCents('trae', null)).toBeNull()
    expect(personalPoolCostPer1kTokensCents('openai', 12)).toBeNull()
  })

  it('平台识别兼容 _relay 后缀与模型前缀', () => {
    expect(normalizePersonalPoolProvider('workbuddy_relay')).toBe('workbuddy')
    expect(normalizePersonalPoolProvider('trae')).toBe('trae')
    expect(normalizePersonalPoolProvider('qoder')).toBe('qoder')
    expect(resolvePersonalPoolProvider(undefined, 'workbuddy/glm-5.4')).toBe('workbuddy')
    expect(resolvePersonalPoolProvider('openai', 'gpt-4o')).toBeNull()
  })
})

describe('非公开零价模型别名外部调用拦截', () => {
  const rows: ExternalModelAccessRow[] = [
    {
      modelId: 'auto',
      providerCode: 'workbuddy',
      isRelayPublic: false,
      inputPricePer1k: 0,
      outputPricePer1k: 0,
    },
    {
      modelId: 'auto',
      providerCode: 'qoder',
      isRelayPublic: false,
      inputPricePer1k: 0,
      outputPricePer1k: 0,
    },
    {
      modelId: 'qoder/auto',
      providerCode: 'qoder',
      isRelayPublic: true,
      inputPricePer1k: 1.836,
      outputPricePer1k: 3.348,
    },
    {
      modelId: 'deepseek-v4-flash',
      providerCode: 'workbuddy',
      isRelayPublic: true,
      inputPricePer1k: 0.4104,
      outputPricePer1k: 1.1016,
    },
    {
      modelId: 'glm-4-flash',
      providerCode: 'zhipu',
      isRelayPublic: true,
      inputPricePer1k: 0,
      outputPricePer1k: 0,
    },
    {
      modelId: 'default',
      providerCode: 'cursor',
      isRelayPublic: false,
      inputPricePer1k: 0,
      outputPricePer1k: 0,
    },
  ]

  it('拦截 workbuddy/auto、裸 auto、cursor/default 等非公开零价别名', () => {
    expect(isNonPublicZeroPriceModelRequest('workbuddy/auto', rows)).toBe(true)
    expect(isNonPublicZeroPriceModelRequest('auto', rows)).toBe(true)
    expect(isNonPublicZeroPriceModelRequest('cursor/default', rows)).toBe(true)
  })

  it('放行公开有价模型（含 qoder/auto、workbuddy/deepseek-v4-flash）与公开零价免费模型', () => {
    expect(isNonPublicZeroPriceModelRequest('qoder/auto', rows)).toBe(false)
    expect(isNonPublicZeroPriceModelRequest('workbuddy/deepseek-v4-flash', rows)).toBe(false)
    expect(isNonPublicZeroPriceModelRequest('glm-4-flash', rows)).toBe(false)
  })

  it('未知模型不在此规则内拦截（交给既有定价 fail-closed 链路）', () => {
    expect(isNonPublicZeroPriceModelRequest('not-exist-model', rows)).toBe(false)
  })
})

describe('请求模型解析覆盖 Gemini 路径参数（2026-12-24 补漏）', () => {
  it('优先取请求体 model，并去除首尾空白', () => {
    expect(resolveRequestedExternalModel({ model: ' workbuddy/auto ' }, {})).toBe('workbuddy/auto')
  })

  it('请求体无 model 时取路径 modelAction 并去掉 :generateContent 动作后缀', () => {
    expect(
      resolveRequestedExternalModel({}, { modelAction: 'workbuddy/auto:generateContent' }),
    ).toBe('workbuddy/auto')
    expect(
      resolveRequestedExternalModel({}, { modelAction: 'default:streamGenerateContent' }),
    ).toBe('default')
  })

  it('普通路径参数 model 同样可识别；无模型信息返回 null', () => {
    expect(resolveRequestedExternalModel(undefined, { model: 'balanced-model' })).toBe(
      'balanced-model',
    )
    expect(resolveRequestedExternalModel({}, {})).toBeNull()
    expect(resolveRequestedExternalModel(null, null)).toBeNull()
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
