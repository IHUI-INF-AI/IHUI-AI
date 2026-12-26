// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

/**
 * 期间状态(2026-11-23 补):/ledgers/:id/periods 此前没有界面 ——
 * 页面只能"点结账",看不到哪些期间已结、每期结出多少利润。
 */
import * as React from 'react'
import { NativeSelect } from '@ihui/ui-react'

import { useQuery } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'

import { api, FIN_RESOURCE, type FinLedger } from './types'
import { formatMoney } from '@ihui/shared/utils/format'
import { Card, Empty, StatusBadge, field } from './tabs'
import { DataTable, type Column } from '@/components/data/DataTable'

interface PeriodStatus {
  currentPeriod: string
  startPeriod: string
  periods: Array<{
    period: string
    status: string
    profitAmount: string | null
    closedAt: string | null
  }>
}

type PeriodRow = PeriodStatus['periods'][number]

export function PeriodStatusCard({
  ledgers,
  initialLedgerId,
}: {
  ledgers: FinLedger[]
  initialLedgerId?: string
}) {
  const t = useTranslations('finAccounting')
  const [ledgerId, setLedgerId] = React.useState(initialLedgerId ?? '')

  const q = useQuery({
    queryKey: ['fin', 'periods', ledgerId],
    enabled: Boolean(ledgerId),
    queryFn: () => api<PeriodStatus>(FIN_RESOURCE + '/ledgers/' + ledgerId + '/periods'),
  })
  const d = q.data
  const money2 = (v: string | null) => (v === null ? '-' : formatMoney(Number(v)))

  const columns: Column<PeriodRow>[] = [
    {
      key: 'period',
      title: t('period'),
      render: (p) => <span className="tabular-nums">{p.period}</span>,
    },
    { key: 'status', title: t('status'), render: (p) => <StatusBadge status={p.status} /> },
    {
      key: 'profitAmount',
      title: t('profitAmount'),
      align: 'right',
      render: (p) => <span className="tabular-nums">{money2(p.profitAmount)}</span>,
    },
    {
      key: 'closedAt',
      title: t('closedAt'),
      render: (p) => <span className="tabular-nums">{p.closedAt ?? '-'}</span>,
    },
  ]

  return (
    <Card title={t('periodStatusTitle')}>
      <div className="mb-2 flex flex-wrap items-center gap-2">
        <NativeSelect
          className={field}
          value={ledgerId}
          onChange={(e) => setLedgerId(e.target.value)}
        >
          <option value="">{t('selectLedger')}</option>
          {ledgers.map((l) => (
            <option key={l.id} value={l.id}>
              {l.name}
            </option>
          ))}
        </NativeSelect>
        {d && (
          <span className="text-size-caption text-muted-foreground tabular-nums">
            {t('currentPeriodLabel')} {d.currentPeriod} · {t('startPeriodLabel')} {d.startPeriod}
          </span>
        )}
      </div>
      {!ledgerId ? (
        <Empty text={t('periodPickHint')} />
      ) : !d ? (
        <Empty text={t('loading')} />
      ) : (
        <DataTable
          columns={columns}
          data={d.periods}
          rowKey={(p) => p.period}
          loading={q.isLoading}
          emptyState={t('noClosedPeriods')}
        />
      )}
    </Card>
  )
}

// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
