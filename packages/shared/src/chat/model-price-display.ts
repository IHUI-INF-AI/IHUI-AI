/**
 * 模型价格展示纯函数(Web ModelTierTags 与 RN PickerRow 共用)。
 *
 * 2026-12-23 从 apps/web/src/components/chat/model-price-display.ts 上收共享层,
 * 两端只消费同一份格式化口径:媒体模型按张/秒/次、倍率模型按 x 直显。
 */

/** 智汇值金额:43.2 → "43.2",12.96 → "12.96",整数不带小数。 */
export function formatPointsAmount(value: number): string {
  if (!Number.isFinite(value)) return ''
  return Number.isInteger(value) ? String(value) : value.toFixed(4).replace(/\.?0+$/, '')
}

function mediaUnitOf(billingMode: string | undefined, videoUnit?: string | null): string {
  if (billingMode === 'per_image') return '张'
  if (billingMode === 'per_video') return videoUnit === 'second' ? '秒' : '次'
  if (billingMode === 'per_call') return '次'
  return ''
}

function hasValidUnitPrice(value: number | undefined): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value > 0
}

/** 媒体模型按单位计费的紧凑文案(选择器行内展示):43.2/张、12.96/秒、12.96/次。缺价返回 null。 */
export function formatMediaUnitPrice(
  perUnitPrice: number | undefined,
  billingMode: string | undefined,
  videoUnit?: string | null,
): string | null {
  if (!hasValidUnitPrice(perUnitPrice)) return null
  const unit = mediaUnitOf(billingMode, videoUnit)
  if (!unit) return null
  return `${formatPointsAmount(perUnitPrice)}/${unit}`
}

/** 媒体单位价完整说明(悬停提示/读屏):43.2 智汇值/张、12.96 智汇值/秒、12.96 智汇值/次。 */
export function formatMediaUnitPriceLabel(
  perUnitPrice: number | undefined,
  billingMode: string | undefined,
  videoUnit?: string | null,
): string | null {
  if (!hasValidUnitPrice(perUnitPrice)) return null
  const unit = mediaUnitOf(billingMode, videoUnit)
  if (!unit) return null
  return `${formatPointsAmount(perUnitPrice)} 智汇值/${unit}`
}

/** 倍率展示格式化(与 Web `formatMultiplier` 同口径;返回 null 表示免费,由调用方走 i18n)。 */
export function formatPointsMultiplier(value: number): string | null {
  if (value === 0) return null
  if (value > 0 && value < 0.01) {
    return value.toFixed(4).replace(/0+$/, '').replace(/\.$/, '')
  }
  return Number.isInteger(value) ? String(value) : value.toFixed(2)
}