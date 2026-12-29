// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { useTranslations } from 'next-intl'
import { CheckCircle2, Check, X } from 'lucide-react'
import { Button, StatusPill } from '@ihui/ui-react'
import { DataTable, type Column } from '@/components/data/DataTable'
import { cn } from '@/lib/utils'
import { monitorAlertSeverityMeta, monitorAlertStatusMeta } from './helpers'
import type { Alert } from './types'
import { formatDate } from '@/lib/date-utils'

interface Props {
  list: Alert[]
  isLoading: boolean
  ackPending: boolean
  resolvePending: boolean
  onAck: (id: string) => void
  onResolve: (id: string) => void
}

export function AlertTable({
  list,
  isLoading,
  ackPending,
  resolvePending,
  onAck,
  onResolve,
}: Props) {
  const t = useTranslations('admin.monitorAlerts')
  const columns: Column<(typeof list)[number]>[] = [
    {
      key: 'c1',
      title: t('colSeverity'),
      render: (a) => {
        const sev = monitorAlertSeverityMeta(a.severity)
        const Icon = sev.icon
        return (
          <>
            <span
              className={cn(
                'inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-label',
                sev.bg,
                sev.text,
              )}
            >
              <Icon className="h-3 w-3" />
              {sev.label}
            </span>
          </>
        )
      },
    },
    {
      key: 'c2',
      title: t('colTitle'),
      render: (a) => (
        <>
          <div className="font-medium">{a.name}</div>
          <div className="max-w-[300px] break-words text-label text-muted-foreground">
            {a.message ?? ''}
          </div>
        </>
      ),
    },
    {
      key: 'c3',
      title: t('colSource'),
      render: (a) => <>{a.source}</>,
    },
    {
      key: 'c4',
      title: t('colStatus'),
      render: (a) => {
        const st = monitorAlertStatusMeta(a.status)
        return (
          <>
            <StatusPill
              className={cn(
                'inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-label',
                st.bg,
                st.text,
              )}
            >
              <span className="h-1.5 w-1.5 rounded-full bg-current" />
              {st.label}
            </StatusPill>
          </>
        )
      },
    },
    {
      key: 'c5',
      title: t('colTime'),
      render: (a) => <>{formatDate(a.firedAt)}</>,
    },
    {
      key: 'c6',
      title: t('colActions'),
      align: 'right',
      render: (a) => (
        <>
          <div className="flex flex-nowrap justify-end gap-1">
            {a.status === 'firing' && (
              <Button
                size="sm"
                variant="ghost"
                disabled={ackPending}
                onClick={() => onAck(a.id)}
                className="shrink-0 whitespace-nowrap"
              >
                <Check className="h-3.5 w-3.5" />
                {t('ack')}
              </Button>
            )}
            {a.status !== 'resolved' && (
              <Button
                size="sm"
                variant="ghost"
                disabled={resolvePending}
                onClick={() => onResolve(a.id)}
                className="shrink-0 whitespace-nowrap"
              >
                <X className="h-3.5 w-3.5" />
                {t('resolve')}
              </Button>
            )}
          </div>
        </>
      ),
    },
  ]

  return (
    <DataTable<(typeof list)[number]>
      columns={columns}
      data={list}
      rowKey={(a, index) => String(a.id ?? index)}
      loading={isLoading}
      emptyState={
        <>
          <CheckCircle2 className="mx-auto mb-2 h-8 w-8 text-success-deep-text" />
          {t('empty')}
        </>
      }
      rowClassName="hover:bg-muted/30"
    />
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
