// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { Coins } from 'lucide-react'
import { Button } from '@ihui/ui-react'
import { useTranslations } from 'next-intl'
import { useCostGuardStore } from '@/stores/cost-guard'
import { formatUsd } from '@/lib/display-currency'

/**
 * CostEstimateBar — 成本预检/对比条(P3 #43 v1,2026-09-16 立)。
 *
 * 发送前:显示预检估算(tokens + 费用;priced=false 时标注兜底价仅供参考);
 * 费用字段 estimatedCostUsd* 是 USD,必须走 formatUsd 按实时汇率换算;直接 formatCny
 * 会把 USD 数值当人民币标注(2026-12-05 修正)。
 * 流结束后:实际 tokens vs 预估对比。竞品全部只有事后账单——这里是**事前知情**。
 * 阻塞式协商(超预算弹确认)为阶段2。
 */
export function CostEstimateBar() {
  const t = useTranslations('costGuard')
  const estimate = useCostGuardStore((s) => s.estimate)
  const actualTokens = useCostGuardStore((s) => s.actualTokens)
  // P3 #43 阶段2:阻塞协商确认条(pendingConfirm 非 null 时渲染发送/取消)
  const pendingConfirm = useCostGuardStore((s) => s.pendingConfirm)
  const setPendingConfirm = useCostGuardStore((s) => s.setPendingConfirm)

  if (!estimate && !pendingConfirm) return null

  if (pendingConfirm) {
    return (
      <div
        className="mx-2 mb-1 flex items-center gap-2 ui-card rounded-lg border border-stroke-warning-soft bg-amber-500/10 px-2 py-1.5 text-size-caption text-foreground"
        data-testid="cost-negotiation-bar"
      >
        <Coins className="h-3 w-3 shrink-0 text-amber-500" aria-hidden />
        <span className="min-w-0 flex-1">
          {estimate
            ? t('negotiationLine', {
                tokens: (estimate.estimatedTokensIn + estimate.estimatedTokensOut).toLocaleString(),
                cost: formatUsd(estimate.estimatedCostUsd, { digits: 6 }),
              })
            : t('negotiationFallback')}
        </span>
        <Button
          type="button"
          onClick={() => {
            pendingConfirm(true)
            setPendingConfirm(null)
          }}
          data-testid="cost-confirm-send"
          className="shrink-0 rounded-md bg-cta px-2.5 py-1 text-size-caption font-medium text-cta-foreground transition-colors hover:bg-cta/90"
        >
          {t('confirmSend')}
        </Button>
        <Button
          variant="outline"
          type="button"
          onClick={() => {
            pendingConfirm(false)
            setPendingConfirm(null)
          }}
          data-testid="cost-confirm-cancel"
          className="shrink-0 rounded-md border border-stroke-default bg-card px-2.5 py-1 text-size-caption text-muted-foreground transition-colors hover:text-foreground"
        >
          {t('confirmCancel')}
        </Button>
      </div>
    )
  }

  if (!estimate) return null
  const estTotal = estimate.estimatedTokensIn + estimate.estimatedTokensOut
  const lowOut = estimate.estimatedTokensOutLow
  const lowCost = estimate.estimatedCostUsdLow
  const hasRange =
    typeof lowOut === 'number' &&
    Number.isFinite(lowOut) &&
    lowOut >= 0 &&
    lowOut < estimate.estimatedTokensOut &&
    typeof lowCost === 'number' &&
    Number.isFinite(lowCost) &&
    lowCost >= 0 &&
    lowCost < estimate.estimatedCostUsd
  const estTotalLow = hasRange ? estimate.estimatedTokensIn + lowOut : estTotal
  const estimateText = hasRange
    ? `${estTotalLow.toLocaleString()}–${estTotal.toLocaleString()}`
    : estTotal.toLocaleString()

  return (
    <div
      className="mx-2 mb-1 flex items-center gap-1.5 text-size-caption text-muted-foreground"
      data-testid="cost-estimate-bar"
    >
      <Coins className="h-3 w-3 shrink-0 opacity-60" aria-hidden />
      <span>
        {hasRange
          ? t('estimateRangeLine', {
              tokensLow: estTotalLow.toLocaleString(),
              tokensHigh: estTotal.toLocaleString(),
              costLow: formatUsd(lowCost, { digits: 6 }),
              costHigh: formatUsd(estimate.estimatedCostUsd, { digits: 6 }),
            })
          : t('estimateLine', {
              tokens: estTotal.toLocaleString(),
              cost: formatUsd(estimate.estimatedCostUsd, { digits: 6 }),
            })}
        {!estimate.priced && <span className="ml-1 opacity-60">({t('fallbackPrice')})</span>}
      </span>
      {actualTokens !== null && (
        <span className="tabular-nums" data-testid="cost-actual">
          {t('actualLine', {
            actual: actualTokens.toLocaleString(),
            estimate: estimateText,
          })}
        </span>
      )}
    </div>
  )
}

export default CostEstimateBar
