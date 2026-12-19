// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// 模型定价控制台共享类型与小组件(2026-12-19 页面治理：自 page.tsx 拆出)
import * as React from 'react'
import { Card, CardContent } from '@ihui/ui-react'
import { formatPrice } from '@ihui/shared/utils'

export const BASE = '/api/admin/ai-pricing'

export interface Overview {
  totalModels: number
  enabledModels: number
  zeroPriced: number
  fallbackPriced: number
  untraced: number
  byTier: Record<string, number>
  byProvider: Array<{ providerCode: string; total: number; zero: number; fallback: number }>
}

export interface ProfitBucket {
  bucket: string
  calls: number
  costedCalls: number
  revenueCents: number
  costedRevenueCents: number
  costCents: number
  profitCents: number
  margin: number
}

export interface ProfitReport {
  from: string
  to: string
  groupBy: 'day' | 'model' | 'provider'
  totals: Omit<ProfitBucket, 'bucket'> & { costCoverage: number }
  rows: ProfitBucket[]
}

export interface ChannelCostRow {
  bucket: string
  calls: number
  errorCalls: number
  costedCalls: number
  zeroRevenueCalls: number
  zeroRevenueCostCents: number
  missedRevenueCents: number
  revenueCents: number
  costedRevenueCents: number
  costCents: number
  profitCents: number
  margin: number
  costCoverage: number
}

export interface UnpricedAlertRow {
  modelId: string
  configId: number
  isRelayPublic: boolean
  calls: number
  estimatedCostCents: number
}

export interface UnpricedAlertReport {
  days: number
  publishedUnpriced: number
  callingUnpriced: number
  estimatedCostCents: number
  rows: UnpricedAlertRow[]
}

export interface ChannelCostReport {
  from: string
  to: string
  groupBy: 'provider' | 'keypool'
  totals: Omit<ChannelCostRow, 'bucket'>
  rows: ChannelCostRow[]
  reconciliation: {
    scope: 'lifetime'
    logsRevenueCents: number
    keysUsedTotalCents: number
    diffCents: number
  }
}

export interface MissingCostQuarantineResult {
  dryRun: boolean
  scannedRows: number
  distinctModels: number
  publicBefore: number
  publicAfter: number
  unpublished: number
  disabled: number
  byKind: Record<string, number>
  pendingPricingChat: number
}

export interface PointHoldHealth {
  asOf: string
  held: { count: number; points: number; oldestAgeMinutes: number }
  staleHeld: { count: number; points: number }
  last24h: {
    expired: { count: number; points: number }
    settled: { count: number; points: number }
    released: { count: number; points: number }
  }
  bySource: Array<{ source: string; status: string; count: number; points: number }>
  reservedMismatch: { users: number; points: number }
}

export interface Item {
  id: number
  configId: number
  modelId: string
  displayName: string | null
  providerCode: string
  enabled: boolean
  isRelayPublic: boolean
  inputPricePer1k: number
  outputPricePer1k: number
  inputPerMillion: number
  outputPerMillion: number
  tier: string | null
  source: string | null
  refModel: string | null
  isZeroPriced: boolean
  isFallback: boolean
  hasPriceSource: boolean
}

export interface AuditRow {
  id: number
  model_id: string
  old_input_per_1k: string | null
  old_output_per_1k: string | null
  new_input_per_1k: string
  new_output_per_1k: string
  change_source: string
  change_tier: string | null
  ref_model: string | null
  operator_id: string | null
  note: string | null
  created_at: string
}

export const fmt = (v: number) => (v >= 100 ? v.toFixed(0) : v >= 1 ? v.toFixed(2) : v.toFixed(4))
export const tierLabel: Record<string, string> = {
  exact: '精确命中',
  alias: '别名归一',
  family: '家族插值',
  'provider-fallback': '渠道中位',
  'global-fallback': '全局中位',
  manual: '人工设定',
}

/**
 * 分 → 元展示(利润看板统一口径:后端全部按分返回)。
 * 2026-11-19:分元换算走唯一出口 `formatPrice`(守门 248);本函数只负责补币种符号,
 * 不再自己 `cents / 100`。
 */
export function fmtYuan(cents: number): string {
  return `¥${formatPrice(cents)}`
}

/** 0~1 → 百分比。 */
export function fmtPct(v: number): string {
  return `${(v * 100).toFixed(1)}%`
}

export function StatCard(props: {
  icon: React.ReactNode
  label: string
  value: React.ReactNode
  hint?: string
  tone?: 'ok' | 'warn' | 'bad'
}) {
  const tone =
    props.tone === 'bad'
      ? 'text-red-600 dark:text-red-400'
      : props.tone === 'warn'
        ? 'text-amber-600 dark:text-amber-500'
        : 'text-emerald-600 dark:text-emerald-400'
  return (
    <Card>
      <CardContent className="flex items-center gap-3 p-4">
        <div className={`${tone} shrink-0`}>{props.icon}</div>
        <div className="min-w-0">
          <div className={`text-heading font-semibold ${tone}`}>{props.value}</div>
          <div className="font-[weight:inherit] truncate text-label text-muted-foreground">
            {props.label}
          </div>
          {props.hint ? (
            <div className="truncate text-size-badge text-muted-foreground/70">{props.hint}</div>
          ) : null}
        </div>
      </CardContent>
    </Card>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
