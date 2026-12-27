// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { useTranslations } from 'next-intl'
import { toUserFriendlyMessage } from '@ihui/shared/utils'
import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Loader2 } from 'lucide-react'
import { Button } from '@ihui/ui-react'
import { apiOrThrow } from '@/lib/api'
import { Card, CardContent, CardHeader, CardTitle } from '@ihui/ui-react'
import { formatYuan } from '@/lib/display-currency'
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

const STAGE_KEY: Record<string, string> = {
  exposure: 'stageExposure',
  detail: 'stageDetail',
  order: 'stageOrder',
  paid: 'stagePaid',
  activated: 'stageActivated',
}

/**
 * 转化漏斗看板（管理员）。
 * 只读：层间转化率与金额全部由后端算，端内不做二次归一，
 * 否则看板和接口会各说一套。
 */
export default function AdminVipFunnelPage() {
  const t = useTranslations('admin.vipFunnel') as unknown as (key: string, values?: Record<string, string | number>) => string
  const labelOf = (stage: string) => {
    const key = STAGE_KEY[stage]
    return key ? t(key) : stage
  }
  const [days, setDays] = useState(7)

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['vip-funnel-summary', days],
    queryFn: () => apiOrThrow<FunnelSummary>(`/api/admin/vip/funnel/summary?days=${days}`),
  })

  const maxEvents = Math.max(1, ...(data?.stages.map((s) => s.events) ?? [1]))

  return (
    <PageShell className="space-y-sm">
      <Card>
        <CardHeader className="flex flex-row items-center justify-between gap-2">
          <CardTitle>{t('title')}</CardTitle>
          <div className="flex items-center gap-2">
            {[7, 30].map((d) => (
              <Button
                key={d}
                size="sm"
                variant={days === d ? 'default' : 'outline'}
                onClick={() => setDays(d)}
              >
                {t('daysCount', { days: d })}
              </Button>
            ))}
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          {isLoading ? (
            <div className="font-[weight:inherit] flex items-center gap-2 text-body text-text-secondary">
              <Loader2 className="h-4 w-4 animate-spin" />
              {t('loading')}
            </div>
          ) : error ? (
            <ErrorState
              dense
              message={t('loadFailed')}
              hint={toUserFriendlyMessage(error)}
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
                          {t('eventsCount', { count: row.events })}
                          {row.amountCents > 0 ? ` · ${formatYuan(row.amountCents)}` : ''}
                        </span>
                      </div>
                      <div className="h-2 w-full overflow-hidden rounded-md bg-muted">
                        <div className="h-2 rounded-md bg-brand" style={{ width: `${pct}%` }} />
                      </div>
                    </div>
                  )
                })}
              </div>

              <div className="space-y-2">{renderConversions(data, labelOf)}</div>

              <div className="font-[weight:inherit] rounded-lg bg-muted/30 p-3 text-body text-text-secondary">
                {t('summaryNote', { days, amount: formatYuan(data?.totalAmountCents ?? 0) })}
              </div>
            </>
          )}
        </CardContent>
      </Card>
    </PageShell>
  )
}

/** 层间转化率由接口给出，这里只做展示，不重算。 */
function renderConversions(data: FunnelSummary | undefined, labelOf: (stage: string) => string) {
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