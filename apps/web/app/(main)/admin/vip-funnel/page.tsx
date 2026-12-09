// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// i18n-content-exempt-file: 管理员内部看板单语言交付(中文),豁免至 2027-06-30

'use client'

import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Loader2 } from 'lucide-react'
import { Button } from '@ihui/ui-react'
import { apiOrThrow } from '@/lib/api'
import { BackButton } from '@/components/common'
import { Card, CardContent, CardHeader, CardTitle } from '@ihui/ui-react'
import { formatCnyCents } from '@/lib/display-currency'

interface StageStat {
  stage: string
  events: number
  amountCents: number
}

interface Conversion {
  from: string
  to: string
  fromEvents: number
  toEvents: number
  rate: number
}

interface FunnelSummary {
  from: string
  to: string
  stages: StageStat[]
  conversions: Conversion[]
  totalAmountCents: number
}

interface BreakdownRow {
  key: string
  stages: StageStat[]
  totalAmountCents: number
}

interface BreakdownData {
  dimension: string
  days: number
  rows: BreakdownRow[]
}

const STAGE_LABEL: Record<string, string> = {
  exposure: '曝光',
  detail: '详情',
  order: '下单',
  paid: '支付',
  activated: '激活',
}

const labelOf = (stage: string) => STAGE_LABEL[stage] ?? stage

/**
 * 转化漏斗看板（管理员）。
 * 只读：层间转化率与金额全部由后端算，端内不做二次归一，
 * 否则看板和接口会各说一套。
 */
export default function AdminVipFunnelPage() {
  const [days, setDays] = useState(7)

  const { data, isLoading, error } = useQuery({
    queryKey: ['vip-funnel-summary', days],
    queryFn: () => apiOrThrow<FunnelSummary>(`/api/vip/funnel/summary?days=${days}`),
  })

  const { data: byProduct } = useQuery({
    queryKey: ['vip-funnel-breakdown', 'productId', days],
    queryFn: () =>
      apiOrThrow<BreakdownData>(`/api/vip/funnel/breakdown?dimension=productId&days=${days}`),
  })

  const { data: byChannel } = useQuery({
    queryKey: ['vip-funnel-breakdown', 'channel', days],
    queryFn: () =>
      apiOrThrow<BreakdownData>(`/api/vip/funnel/breakdown?dimension=channel&days=${days}`),
  })

  const maxEvents = Math.max(1, ...(data?.stages.map((s) => s.events) ?? [1]))

  return (
    <div className="mx-auto w-full max-w-3xl space-y-4 p-4">
      <BackButton />

      <Card>
        <CardHeader className="flex flex-row items-center justify-between gap-2">
          <CardTitle>会员转化漏斗</CardTitle>
          <div className="flex items-center gap-2">
            {[7, 30].map((d) => (
              <Button
                key={d}
                size="sm"
                variant={days === d ? 'default' : 'outline'}
                onClick={() => setDays(d)}
              >
                {d} 天
              </Button>
            ))}
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          {isLoading ? (
            <div className="flex items-center gap-2 text-sm text-text-secondary">
              <Loader2 className="h-4 w-4 animate-spin" />
              读取中
            </div>
          ) : error ? (
            <div className="text-sm text-danger">{(error as Error).message}</div>
          ) : (
            <>
              <div className="space-y-3">
                {data?.stages.map((row) => {
                  const pct = Math.max(2, Math.round((row.events / maxEvents) * 100))
                  return (
                    <div key={row.stage} className="space-y-1">
                      <div className="flex items-center justify-between text-sm">
                        <span className="font-medium">{labelOf(row.stage)}</span>
                        <span className="tabular-nums text-text-secondary">
                          {row.events} 次
                          {row.amountCents > 0 ? ` · ${formatCnyCents(row.amountCents, { digits: 2 })}` : ''}
                        </span>
                      </div>
                      <div className="h-2 w-full overflow-hidden rounded-md bg-muted">
                        <div className="h-2 rounded-md bg-brand" style={{ width: `${pct}%` }} />
                      </div>
                    </div>
                  )
                })}
              </div>

              <div className="space-y-2">
                {renderConversions(data)}
              </div>

              <BreakdownTable title="按档位看" rows={byProduct?.rows} />
              <BreakdownTable title="按渠道看" rows={byChannel?.rows} />

              <div className="rounded-lg border border-stroke-default bg-muted/30 p-3 text-sm text-text-secondary">
                {days} 天内共收 {formatCnyCents(data?.totalAmountCents ?? 0, { digits: 2 })}
                。曝光与详情由 Web 端上报，下单/支付/激活由后端在真实链路里写，
                所以后三层不会因前端漏点而失真。
              </div>
            </>
          )}
        </CardContent>
      </Card>
    </div>
  )
}

/** 层间转化率由接口给出，这里只做展示，不重算。 */
function renderConversions(data?: FunnelSummary) {
  if (!data) return null
  return data.conversions.map((row) => (
    <div key={`${row.from}-${row.to}`} className="flex items-center justify-between text-sm">
      <span className="text-text-secondary">
        {labelOf(row.from)} → {labelOf(row.to)}
      </span>
      <span className="tabular-nums font-medium">
        {row.toEvents} / {row.fromEvents} · {row.rate}%
      </span>
    </div>
  ))
}

/** 拆分表：一行一个档位/渠道，只展示曝光、支付与整体转化率，避免横向铺开五根条。 */
function BreakdownTable({ title, rows }: { title: string; rows?: BreakdownRow[] }) {
  return (
    <div className="space-y-2">
      <div className="text-sm font-semibold">{title}</div>
      {!rows || rows.length === 0 ? (
        <div className="text-sm text-text-secondary">
          这段时间没有带该维度的数据；会员页与详情页埋点带上渠道、档位后才会出现在这里。
        </div>
      ) : (
        <div className="space-y-1">
          {rows.map((row) => {
            const exposure = row.stages.find((s) => s.stage === 'exposure')?.events ?? 0
            const paid = row.stages.find((s) => s.stage === 'paid')?.events ?? 0
            const rate = exposure > 0 ? Math.round((paid / exposure) * 1000) / 10 : 0
            return (
              <div
                key={row.key}
                className="flex items-center justify-between gap-2 rounded-md border border-stroke-subtle px-3 py-2 text-sm"
              >
                <span className="truncate font-medium">{row.key}</span>
                <span className="shrink-0 tabular-nums text-text-secondary">
                  曝光 {exposure} · 支付 {paid} · {rate}%
                  {row.totalAmountCents > 0
                    ? ` · ${formatCnyCents(row.totalAmountCents, { digits: 2 })}`
                    : ''}
                </span>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
