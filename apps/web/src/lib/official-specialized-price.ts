// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

import type {
  OfficialSpecializedBillingUnit,
  OfficialSpecializedPrice,
} from '@ihui/shared/constants/official-specialized-price'
import { formatCny } from './display-currency'

export const OFFICIAL_SPECIALIZED_UNIT_KEYS: Record<OfficialSpecializedBillingUnit, string> = {
  input_token: 'relay.officialSpecializedUnitInputToken',
  image: 'relay.officialSpecializedUnitImage',
  second: 'relay.officialSpecializedUnitSecond',
  call: 'relay.officialSpecializedUnitCall',
  song: 'relay.officialSpecializedUnitSong',
  task: 'relay.officialSpecializedUnitTask',
}

function formatPrice(amount: number): string {
  return formatCny(amount, { digits: amount < 0.1 ? 4 : 2 })
}

/** 官方专用价：固定价显示单价，分档价显示区间。 */
export function formatOfficialSpecializedPriceText(
  quote: OfficialSpecializedPrice,
  unitLabel: string,
): string {
  if (quote.maxYuan !== null && quote.maxYuan > quote.minYuan + 0.0000001) {
    return `${formatPrice(quote.minYuan)}–${formatPrice(quote.maxYuan)}/${unitLabel}`
  }
  return `${formatPrice(quote.minYuan)}/${unitLabel}`
}

/** 官方价倍率：固定价显示 1.20x，分档价显示 0.50x–1.20x。 */
export function formatOfficialSpecializedMultiplier(
  quote: OfficialSpecializedPrice,
): string | null {
  if (quote.multiplierMin === null || quote.multiplierMax === null) return null
  const fmt = (v: number) => `${v.toFixed(v >= 0.1 ? 2 : 3)}x`
  if (Math.abs(quote.multiplierMax - quote.multiplierMin) < 0.005) return fmt(quote.multiplierMin)
  return `${fmt(quote.multiplierMin)}–${fmt(quote.multiplierMax)}`
}
