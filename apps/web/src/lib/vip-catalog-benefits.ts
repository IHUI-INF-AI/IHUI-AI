// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * VIP 权益行（catalog 单源）。
 *
 * 背景：`vip_levels.benefits` 里残留已下架 content_pack 的旧文案（"每月 30 条口播稿 /
 * 100 张配图 / 去水印导出"），与定价页的"算力点"口径互相矛盾，用户在下单页会当场困惑。
 * 下单页（/vip/details）与会员中心（/vip）都改走本函数：catalog 匹配成功就用 catalog
 * 口径，匹配不上（私有化/特殊 SKU）返回空数组，由调用方回落 DB benefits。
 */
import { MONETIZATION_PRODUCTS } from '@ihui/shared'

export interface CatalogBenefitLevel {
  price: number
  durationDays: number
}

export function buildCatalogBenefitLines(
  level: CatalogBenefitLevel | null | undefined,
  tPrice: (key: string, values?: Record<string, string>) => string,
): string[] {
  if (!level) return []
  const cp = MONETIZATION_PRODUCTS.find(
    (p) =>
      p.kind === 'subscription' &&
      p.priceCents === level.price &&
      p.durationDays === level.durationDays,
  )
  if (!cp) return []
  const lim = (cp.limits ?? {}) as Record<string, string | number | boolean | undefined>
  const points =
    cp.pointsIncluded ??
    (typeof lim.monthlyPoints === 'number' ? lim.monthlyPoints : undefined) ??
    (typeof lim.annualPoints === 'number' ? lim.annualPoints : undefined)
  const lines: string[] = []
  if (points) {
    lines.push(
      `${level.durationDays >= 365 ? tPrice('benefitPointsYear') : tPrice('benefitPointsMonth')} ${tPrice(
        'benefitPointsValue',
        { count: points.toLocaleString() },
      )}`,
    )
  }
  if (typeof lim.concurrency === 'number') {
    lines.push(`${tPrice('benefitConcurrency')} ${lim.concurrency}`)
  }
  if (typeof lim.customAgents === 'number') {
    lines.push(`${tPrice('benefitAgents')} ${lim.customAgents}`)
  }
  if (typeof lim.dailyPoints === 'number') {
    lines.push(
      `${tPrice('benefitDailyPoints')} ${tPrice('benefitPointsValue', {
        count: lim.dailyPoints.toLocaleString(),
      })}`,
    )
  }
  lines.push(`${tPrice('modelWhitelist')} ${tPrice('allModels')}`)
  return lines
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
