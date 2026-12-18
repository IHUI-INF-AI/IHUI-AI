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
import { Card, CardContent, CardHeader, CardTitle } from '@ihui/ui-react'
import { formatCnyCents } from '@/lib/display-currency'
import { PageShell } from '@/components/common'
import { ErrorState } from '@/components/common/ErrorState'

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

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['vip-funnel-summary', days],
    queryFn: () => apiOrThrow<FunnelSummary>(`/api/admin/vip/funnel/summary?days=${days}`),
  })

  const maxEvents = Math.max(1, ...(data?.stages.map((s) => s.events) ?? [1]))

  return (
    <PageShell className="mx-auto w-full max-w-3xl space-y-4">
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
            <div className="font-[weight:inherit] flex items-center gap-2 text-body text-text-secondary">
              <Loader2 className="h-4 w-4 animate-spin" />
              读取中
            </div>
          ) : error ? (
            <ErrorState
              dense
              message="会员转化漏斗加载失败"
              hint={(error as Error).message}
              onRetry={() => void refetch()}
            />
          ) : (
            <>
              <div className="space-y-3">
                {data?.stages.map((row) => {
                  const pct = Math.max(2, Math.round((row.events / maxEvents) * 100))
                  return (
                    <div key={row.stage} className="space-y-1">
                      <div className="font-[weight:inherit] flex items-center justify-between text-body">
                        <span className="font-medium">{labelOf(row.stage)}</span>
                        <span className="tabular-nums text-text-secondary">
                          {row.events} 次
                          {row.amountCents > 0
                            ? ` · ${formatCnyCents(row.amountCents, { digits: 2 })}`
                            : ''}
                        </span>
                      </div>
                      <div className="h-2 w-full overflow-hidden rounded-md bg-muted">
                        <div className="h-2 rounded-md bg-brand" style={{ width: `${pct}%` }} />
                      </div>
                    </div>
                  )
                })}
              </div>

              <div className="space-y-2">{renderConversions(data)}</div>

              <div className="font-[weight:inherit] rounded-lg bg-muted/30 p-3 text-body text-text-secondary">
                {days} 天内共收 {formatCnyCents(data?.totalAmountCents ?? 0, { digits: 2 })}
                。曝光与详情由 Web 端上报，下单/支付/激活由后端在真实链路里写，
                所以后三层不会因前端漏点而失真。
              </div>
            </>
          )}
        </CardContent>
      </Card>
    </PageShell>
  )
}

/** 层间转化率由接口给出，这里只做展示，不重算。 */
function renderConversions(data?: FunnelSummary) {
  if (!data) return null
  return data.conversions.map((row) => (
    <div
      key={`${row.from}-${row.to}`}
      className="font-[weight:inherit] flex items-center justify-between text-body"
    >
      <span className="text-text-secondary">
        {labelOf(row.from)} → {labelOf(row.to)}
      </span>
      <span className="tabular-nums font-medium">
        {row.toEvents} / {row.fromEvents} · {row.rate}%
      </span>
    </div>
  ))
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
