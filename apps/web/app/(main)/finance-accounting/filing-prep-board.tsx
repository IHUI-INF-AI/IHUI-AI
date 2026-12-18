// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

/**
 * 申报准备看板(2026-12-17 补):回答「什么时候该报、现在该准备什么材料」。
 * 数据来自 GET /api/fin-accounting/filing/prep-board;提醒(站内信)由后端定时扫描发出。
 */
import * as React from 'react'
import { useTranslations } from 'next-intl'
import { useQuery } from '@tanstack/react-query'
import { NativeSelect, Button } from '@ihui/ui-react'
import { RefreshCw, ClipboardList } from 'lucide-react'

import { api, FIN_RESOURCE, type FinClient } from './types'
import { Card, Empty, field } from './tabs'

interface PrepItem {
  taskId: string
  clientId: string
  clientName: string
  taxType: string
  taxName: string
  period: string
  dueDate: string
  status: string
  daysLeft: number
  urgency: 'overdue' | 'urgent' | 'soon' | 'normal'
  prepareStartDate: string
  inPrepareWindow: boolean
  prepareLeadDays: number
  materials: string[]
}

interface PrepBoardData {
  today: string
  horizon: string
  items: PrepItem[]
}

const URGENCY_KEYS: Record<PrepItem['urgency'], string> = {
  overdue: 'overdue',
  urgent: 'urgent',
  soon: 'soon',
  normal: 'normal',
}

const URGENCY_CLASS: Record<PrepItem['urgency'], string> = {
  overdue: 'text-destructive',
  urgent: 'text-destructive',
  soon: 'text-warning',
  normal: 'text-muted-foreground',
}

/** 申报准备看板:按截止日列出未完成申报任务 + 提前备料清单 */
export function FilingPrepBoard({ clients }: { clients: FinClient[] }) {
  const t = useTranslations('filingPrep')
  const [clientId, setClientId] = React.useState('')

  const qs = new URLSearchParams({ horizonDays: '30' })
  if (clientId) qs.set('clientId', clientId)

  const q = useQuery({
    queryKey: ['fin', 'filing-prep-board', clientId],
    queryFn: () => api<PrepBoardData>(`${FIN_RESOURCE}/filing/prep-board?${qs.toString()}`),
  })

  const data = q.data
  const items = data?.items ?? []

  return (
    <Card
      title={t('title')}
      actions={
        <div className="flex items-center gap-2">
          {data ? (
            <span className="text-size-caption text-muted-foreground tabular-nums">
              {t('summary', { today: data.today, count: items.length })}
            </span>
          ) : null}
          <Button size="sm" variant="outline" onClick={() => q.refetch()}>
            <RefreshCw className="h-3.5 w-3.5" />
            {t('refresh')}
          </Button>
        </div>
      }
    >
      <div className="space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          <NativeSelect className={field} value={clientId} onChange={(e) => setClientId(e.target.value)}>
            <option value="">{t('allClients')}</option>
            {clients.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </NativeSelect>
          <span className="text-size-caption text-muted-foreground">
            {t('rule')}
          </span>
        </div>

        {q.isLoading ? (
          <Empty text={t('loading')} />
        ) : items.length === 0 ? (
          <Empty text={t('empty')} />
        ) : (
          <div className="space-y-3">
            {items.map((it) => (
              <div key={it.taskId} className="rounded-md bg-muted/20 p-2.5">
                <div className="flex flex-wrap items-center gap-2 text-label">
                  <ClipboardList className="h-3.5 w-3.5 text-muted-foreground" />
                  <span className="font-medium">{it.clientName}</span>
                  <span className="font-medium">{it.taxName}</span>
                  <span className="text-muted-foreground tabular-nums">{t('period', { period: it.period })}</span>
                  <span className="tabular-nums">{t('due', { date: it.dueDate })}</span>
                  <span className={`font-semibold tabular-nums ${URGENCY_CLASS[it.urgency]}`}>
                    {it.daysLeft < 0
                      ? t('overdueDays', { days: Math.abs(it.daysLeft) })
                      : it.daysLeft === 0
                        ? t('dueToday')
                        : t('daysLeft', { days: it.daysLeft })}
                    {' · '}
                    {t(URGENCY_KEYS[it.urgency])}
                  </span>
                </div>
                <div className="mt-1 text-size-caption text-muted-foreground">
                  {it.inPrepareWindow
                    ? t('prepareNow', {
                        date: it.prepareStartDate,
                        lead: it.prepareLeadDays,
                      })
                    : t('prepareLater', {
                        date: it.prepareStartDate,
                        lead: it.prepareLeadDays,
                      })}
                </div>
                <ul className="mt-1.5 list-disc space-y-0.5 pl-5 text-size-caption">
                  {it.materials.map((m) => (
                    <li key={m}>{m}</li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        )}
      </div>
    </Card>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
