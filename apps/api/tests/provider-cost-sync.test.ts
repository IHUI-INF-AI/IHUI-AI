import { describe, expect, it } from 'vitest'
import {
  matchSwiftApiGroupRatio,
  parseSwiftApiGroupRatios,
  resolvePackageCostVerification,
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
