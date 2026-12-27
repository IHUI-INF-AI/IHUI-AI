/**
 * 官方牌价状态分型码(跨端单一真相源,2026-12-27 立)。
 *
 * 后端根据模型名/计费模式/是否命中官方牌价得出状态码;
 * Web 与 RN 只消费这些状态码并映射成各自语言文案,不自行猜测原因。
 */
export const OFFICIAL_PRICE_STATUSES = [
  'verified',
  'non_token_billing',
  'dynamic_or_free',
  'specialized_capability',
  'batch_no_official_price',
  'retired_or_unlisted',
  'open_weight',
  'proprietary_unpublished',
  'pending_verification',
] as const

export type OfficialPriceStatus = (typeof OFFICIAL_PRICE_STATUSES)[number]
