// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 模型成本来源单一真相源（2026-12-27 立）。
 *
 * 口径红线：
 * - 官方指导价只是公开牌价对照基准，不是上游采购成本；
 * - 只有「真实采购账单价」「号池套餐折算价」与「明确免费额度零成本」可计入真实成本/真实毛利；
 * - 没有凭证的历史成本一律标 unverified，不得默认当作真实成本；
 * - 动态上游实传仅在调用时按上游实际回传费用入账，不预填固定成本。
 */
export const MODEL_COST_SOURCE_VALUES = [
  'verified_purchase',
  'account_pool_package',
  'free_quota',
  'dynamic_upstream',
  'official_reference',
  'sale_derived_estimate',
  'unverified',
  'missing',
] as const

export type ModelCostSource = (typeof MODEL_COST_SOURCE_VALUES)[number]

export const MODEL_COST_SOURCE_LABELS: Record<ModelCostSource, string> = {
  verified_purchase: '真实采购账单',
  account_pool_package: '号池套餐折算',
  free_quota: '免费额度（零成本）',
  dynamic_upstream: '上游动态实传',
  official_reference: '官方指导价参考',
  sale_derived_estimate: '售价倒推估算',
  unverified: '历史未核验',
  missing: '未配置成本',
}

export const MODEL_COST_SOURCE_DESCRIPTIONS: Record<ModelCostSource, string> = {
  verified_purchase: '来自渠道账单、发票或采购合同价，可作为真实采购成本入账',
  account_pool_package: '按号池/套餐实际购买价格与额度折算，需保留折算依据与有效期',
  free_quota:
    '渠道配置明确为免费额度/免费层/免费镜像或上游接口定价为零，未发生采购支出，按零成本入账',
  dynamic_upstream: '不预填固定成本，按调用时上游实际回传费用入账',
  official_reference: '厂商对外公开指导价，仅作市场对照，不计入真实成本',
  sale_derived_estimate: '按我方售价倒推的估算值，仅作参考，不计入真实毛利',
  unverified: '历史填写的成本数值，缺少采购凭证或来源记录，待核验',
  missing: '尚未配置成本或当前无固定成本口径',
}

export const MODEL_COST_SOURCE_OPTIONS: ReadonlyArray<{
  value: ModelCostSource
  label: string
  description: string
}> = [
  {
    value: 'verified_purchase',
    label: MODEL_COST_SOURCE_LABELS.verified_purchase,
    description: MODEL_COST_SOURCE_DESCRIPTIONS.verified_purchase,
  },
  {
    value: 'account_pool_package',
    label: MODEL_COST_SOURCE_LABELS.account_pool_package,
    description: MODEL_COST_SOURCE_DESCRIPTIONS.account_pool_package,
  },
  {
    value: 'free_quota',
    label: MODEL_COST_SOURCE_LABELS.free_quota,
    description: MODEL_COST_SOURCE_DESCRIPTIONS.free_quota,
  },
  {
    value: 'sale_derived_estimate',
    label: MODEL_COST_SOURCE_LABELS.sale_derived_estimate,
    description: MODEL_COST_SOURCE_DESCRIPTIONS.sale_derived_estimate,
  },
  {
    value: 'official_reference',
    label: MODEL_COST_SOURCE_LABELS.official_reference,
    description: MODEL_COST_SOURCE_DESCRIPTIONS.official_reference,
  },
  {
    value: 'unverified',
    label: MODEL_COST_SOURCE_LABELS.unverified,
    description: MODEL_COST_SOURCE_DESCRIPTIONS.unverified,
  },
  {
    value: 'dynamic_upstream',
    label: MODEL_COST_SOURCE_LABELS.dynamic_upstream,
    description: MODEL_COST_SOURCE_DESCRIPTIONS.dynamic_upstream,
  },
] as const

/** 可作为固定真实采购成本计入真实毛利的来源（含明确零成本免费额度）。 */
export function isVerifiedModelCostSource(source: string | null | undefined): boolean {
  return (
    source === 'verified_purchase' || source === 'account_pool_package' || source === 'free_quota'
  )
}

/** 调用级真实成本口径：固定采购/号池套餐之外，上游动态实传也属于实际发生成本。 */
export function isRealCostAccountingSource(source: string | null | undefined): boolean {
  return isVerifiedModelCostSource(source) || source === 'dynamic_upstream'
}

export function normalizeModelCostSource(value: unknown): ModelCostSource {
  const raw = typeof value === 'string' ? value.trim() : ''
  return (MODEL_COST_SOURCE_VALUES as readonly string[]).includes(raw)
    ? (raw as ModelCostSource)
    : 'unverified'
}

export function modelCostSourceLabel(source: string | null | undefined): string {
  return MODEL_COST_SOURCE_LABELS[normalizeModelCostSource(source)]
}

export function modelCostSourceDescription(source: string | null | undefined): string {
  return MODEL_COST_SOURCE_DESCRIPTIONS[normalizeModelCostSource(source)]
}

/** 后台登记时允许人工选择的来源（未配置/动态/缺失由系统判定，不靠手选冒充）。 */
export const MODEL_COST_SOURCE_MANUAL_VALUES: ReadonlyArray<ModelCostSource> = [
  'verified_purchase',
  'account_pool_package',
  'sale_derived_estimate',
  'official_reference',
  'unverified',
] as const
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
