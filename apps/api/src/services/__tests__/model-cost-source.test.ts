// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { describe, expect, it } from 'vitest'
import {
  COST_EVIDENCE_TTL_DAYS,
  describeCostSourceHint,
  effectiveRowCostSource,
  looksLikeSaleDerivedCost,
  resolveConfigGroupCostSource,
  resolveMediaCostSource,
} from '../model-cost-source.js'
import { isVerifiedModelCostSource } from '@ihui/shared/constants/model-cost-source'

const verifiedAt = new Date('2026-12-27T10:00:00Z')

describe('model-cost-source', () => {
  it('只把带凭证和核验时间的真实采购/号池套餐视为已核验', () => {
    expect(isVerifiedModelCostSource('verified_purchase')).toBe(true)
    expect(isVerifiedModelCostSource('account_pool_package')).toBe(true)
    expect(isVerifiedModelCostSource('free_quota')).toBe(true)
    expect(isVerifiedModelCostSource('official_reference')).toBe(false)
    expect(isVerifiedModelCostSource('sale_derived_estimate')).toBe(false)
    expect(isVerifiedModelCostSource('unverified')).toBe(false)
    expect(effectiveRowCostSource({ costSource: 'verified_purchase' })).toBe('unverified')
    expect(
      effectiveRowCostSource({
        costSource: 'verified_purchase',
        costEvidenceRef: '账单 2026-12',
        costVerifiedAt: verifiedAt,
      }),
    ).toBe('verified_purchase')
  })

  it('成本证据超过有效期后自动降级为未核验', () => {
    const verifiedMs = new Date('2026-12-27T10:00:00Z').getTime()
    const expiredAt = verifiedMs + (COST_EVIDENCE_TTL_DAYS + 1) * 86_400_000
    expect(
      effectiveRowCostSource(
        {
          costSource: 'verified_purchase',
          costEvidenceRef: '账单 2026-12',
          costVerifiedAt: new Date(verifiedMs),
        },
        verifiedMs + 86_400_000,
      ),
    ).toBe('verified_purchase')
    expect(
      effectiveRowCostSource(
        {
          costSource: 'verified_purchase',
          costEvidenceRef: '账单 2026-12',
          costVerifiedAt: new Date(verifiedMs),
        },
        expiredAt,
      ),
    ).toBe('unverified')
  })

  it('配置组成本来源取最低可信口径，混合真实与估算时不得算真实成本', () => {
    expect(
      resolveConfigGroupCostSource([
        {
          enabled: true,
          costInputPricePer1k: 1,
          costOutputPricePer1k: 2,
          costSource: 'unverified',
        },
      ]),
    ).toBe('unverified')
    expect(resolveConfigGroupCostSource([{ enabled: true }])).toBe('missing')
    expect(
      resolveConfigGroupCostSource([
        {
          enabled: true,
          costInputPricePer1k: 1,
          costOutputPricePer1k: 2,
          costSource: 'verified_purchase',
          costEvidenceRef: '账单 A',
          costVerifiedAt: verifiedAt,
        },
        {
          enabled: true,
          costInputPricePer1k: 1,
          costOutputPricePer1k: 2,
          costSource: 'sale_derived_estimate',
        },
      ]),
    ).toBe('unverified')
    expect(
      resolveConfigGroupCostSource([
        {
          enabled: true,
          costInputPricePer1k: 1,
          costOutputPricePer1k: 2,
          costSource: 'account_pool_package',
          costEvidenceRef: '套餐 2026-12',
          costVerifiedAt: verifiedAt,
        },
      ]),
    ).toBe('account_pool_package')
    expect(
      resolveConfigGroupCostSource([
        {
          enabled: true,
          costInputPricePer1k: 0,
          costOutputPricePer1k: 0,
          costSource: 'free_quota',
          costEvidenceRef: '渠道配置：阿里通义千问(免费额度)',
          costVerifiedAt: verifiedAt,
        },
      ]),
    ).toBe('free_quota')
    expect(
      resolveConfigGroupCostSource([
        {
          enabled: true,
          costInputPricePer1k: 0,
          costOutputPricePer1k: 0,
          costSource: 'unverified',
        },
      ]),
    ).toBe('missing')
  })

  it('媒体成本来源只有已核验配置才算真实成本', () => {
    expect(resolveMediaCostSource(null)).toBe('missing')
    expect(resolveMediaCostSource({ costUnitPrice: 14.4, costSource: 'unverified' })).toBe(
      'unverified',
    )
    expect(
      resolveMediaCostSource({
        costUnitPrice: 14.4,
        costSource: 'verified_purchase',
        costEvidenceRef: '发票',
        costVerifiedAt: verifiedAt,
      }),
    ).toBe('verified_purchase')
    expect(
      resolveMediaCostSource({
        costUnitPrice: 0,
        costSource: 'free_quota',
        costEvidenceRef: '官方免费层说明',
        costVerifiedAt: verifiedAt,
      }),
    ).toBe('free_quota')
    expect(
      resolveMediaCostSource({
        costUnitPrice: 0,
        costSource: 'free_quota',
        costEvidenceRef: '',
        costVerifiedAt: verifiedAt,
      }),
    ).toBe('missing')
  })

  it('数值等于售价÷3只作为疑似倒推提示，不自动认定真实成本', () => {
    expect(
      looksLikeSaleDerivedCost({
        costInput: 1,
        costOutput: 2,
        priceInput: 3,
        priceOutput: 6,
      }),
    ).toBe(true)
    expect(
      describeCostSourceHint({
        source: 'unverified',
        costInput: 1,
        costOutput: 2,
        priceInput: 3,
        priceOutput: 6,
      }),
    ).toContain('售价÷3')
    expect(
      describeCostSourceHint({
        source: 'verified_purchase',
        costInput: 1,
        costOutput: 2,
        priceInput: 3,
        priceOutput: 6,
      }),
    ).toBeNull()
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
