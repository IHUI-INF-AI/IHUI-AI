// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { toUserFriendlyMessage } from '@ihui/shared/utils'
import * as React from 'react'
import { useQuery } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import { toast } from '@/components/common/Toaster'
import { Download, RefreshCw } from 'lucide-react'
import {
  Loading,
  Badge,
  Button,
  Card,
  CardContent,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@ihui/ui-react'
import { exportToExcel, type ExportColumn } from '@/lib/export-utils'
import { apiOrThrow } from '@/lib/api'
import {
  BASE,
  CATEGORY_LABEL_KEYS,
  LOG_STATUS,
  PROVIDER_LABEL_KEYS,
  TEMPLATE_LABEL_KEYS,
  codeLabel,
  fmtTime,
  logStatus,
} from './helpers'
import type { SmsDeliveryLog, SmsLogsResponse } from './types'
import { DataTable, type Column } from '@/components/data/DataTable'
import { Tooltip } from '@/components/feedback'

const PAGE_SIZE = 20
const EXPORT_LIMIT = 200

/** 导出列的表头是给用户看的文案,故按 i18n 键存;实际取词在组件内做。
 *  RequestId / SerialNo 是云侧字段本名,不属于待译文案,保留 `title` 直填。 */
const EXPORT_COLS: {
  key: string
  labelKey?: string
  title?: string
  withTime?: boolean
}[] = [
  { key: 'created_at', labelKey: 'log.colSendTime', withTime: true },
  { key: 'provider', labelKey: 'field.channel' },
  { key: 'category', labelKey: 'field.category' },
  { key: 'template_key', labelKey: 'field.template' },
  { key: 'template_id', labelKey: 'field.templateId' },
  { key: 'phone', labelKey: 'field.phone' },
  { key: 'status', labelKey: 'field.status' },
  { key: 'reason', labelKey: 'field.reason' },
  { key: 'request_id', title: 'RequestId' },
  { key: 'serial_no', title: 'SerialNo' },
  { key: 'biz_type', labelKey: 'field.bizType' },
  { key: 'biz_id', labelKey: 'field.bizId' },
]

function buildQuery(status: string, limit: number, offset: number): string {
  const p = new URLSearchParams({ limit: String(limit), offset: String(offset) })
  if (status !== 'all') p.set('status', status)
  return p.toString()
}

export function LogPanel() {
  const t = useTranslations('admin.smsOperations')
  const tc = useTranslations('common')
  const [status, setStatus] = React.useState('all')
  const [offset, setOffset] = React.useState(0)
  const [exporting, setExporting] = React.useState(false)

  const exportCols: ExportColumn[] = EXPORT_COLS.map(({ key, labelKey, title, withTime }) => ({
    key,
    title: labelKey ? t(labelKey) : (title ?? key),
    ...(withTime ? { formatter: (v: unknown) => fmtTime(v) } : {}),
  }))

  const params = buildQuery(status, PAGE_SIZE, offset)
  const { data, isLoading, isError, isFetching, refetch } = useQuery({
    queryKey: ['admin', 'sms-operations', 'logs', params],
    queryFn: () => apiOrThrow<SmsLogsResponse>(`${BASE}/logs?${params}`),
  })
  const items = data?.items ?? []
  const total = data?.total ?? 0
  const counts = data?.counts ?? {}
  const page = Math.floor(offset / PAGE_SIZE) + 1

  const columns: Column<SmsDeliveryLog>[] = [
    {
      key: 'created_at',
      title: t('field.time'),
      render: (row) => <span className="whitespace-nowrap">{fmtTime(row.created_at)}</span>,
    },
    {
      key: 'provider',
      title: t('field.channel'),
      render: (row) => codeLabel(PROVIDER_LABEL_KEYS, row.provider, t),
    },
    {
      key: 'category',
      title: t('field.category'),
      render: (row) => codeLabel(CATEGORY_LABEL_KEYS, row.category, t),
    },
    {
      key: 'template_key',
      title: t('field.template'),
      render: (row) => codeLabel(TEMPLATE_LABEL_KEYS, row.template_key, t),
    },
    {
      key: 'phone',
      title: t('field.number'),
      render: (row) => <span className="font-mono">{row.phone}</span>,
    },
    {
      key: 'status',
      title: t('field.status'),
      render: (row) => {
        const s = logStatus(row.status)
        return <Badge variant={s.tone}>{t(s.key, s.values)}</Badge>
      },
    },
    {
      key: 'reason',
      title: t('field.reason'),
      render: (row) => (
        <Tooltip content={row.reason ?? ''}>
          <span className="block max-w-56 truncate">{row.reason ?? '-'}</span>
        </Tooltip>
      ),
    },
    {
      key: 'request_id',
      title: 'RequestId',
      render: (row) => (
        <Tooltip content={row.request_id ?? ''}>
          <span className="block max-w-40 truncate font-mono text-label">
            {row.request_id ?? '-'}
          </span>
        </Tooltip>
      ),
    },
  ]

  async function handleExport() {
    setExporting(true)
    try {
      const all = await apiOrThrow<SmsLogsResponse>(
        `${BASE}/logs?${buildQuery(status, EXPORT_LIMIT, 0)}`,
      )
      exportToExcel(
        t('log.exportFileName'),
        exportCols,
        all.items as unknown as Record<string, unknown>[],
      )
      toast.success(t('log.exported', { count: all.items.length }))
    } catch (e) {
      toast.error(toUserFriendlyMessage(e))
    } finally {
      setExporting(false)
    }
  }

  return (
    <Card>
      <CardContent className="space-y-3 pt-4">
        <div className="flex flex-wrap items-center gap-2">
          <Select
            value={status}
            onValueChange={(v) => {
              setStatus(v)
              setOffset(0)
            }}
          >
            <SelectTrigger className="w-40">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">{t('log.allStatuses')}</SelectItem>
              {Object.entries(LOG_STATUS).map(([key, v]) => (
                <SelectItem key={key} value={key}>
                  {t(v.key)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Button variant="outline" size="sm" onClick={() => void refetch()}>
            <RefreshCw className={isFetching ? 'h-4 w-4 animate-spin' : 'h-4 w-4'} />
            {tc('refresh')}
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => void handleExport()}
            disabled={exporting}
          >
            {exporting ? (
              <Loading iconOnly size="md" className="h-4 w-4" />
            ) : (
              <Download className="h-4 w-4" />
            )}
            {tc('export')}
          </Button>
          <span className="ml-auto text-label text-muted-foreground">
            {t('log.exportLimitHint', { limit: EXPORT_LIMIT })}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-label text-muted-foreground">
          <span>{t('log.totalCount', { count: isError ? '—' : total })}</span>
          {Object.keys(LOG_STATUS)
            .filter((k) => (counts[k] ?? 0) > 0)
            .map((k) => {
              const meta = LOG_STATUS[k]
              if (!meta) return null
              return (
                <Badge key={k} variant={meta.tone}>
                  {t(meta.key)} {counts[k]}
                </Badge>
              )
            })}
        </div>

        <DataTable<SmsDeliveryLog>
          columns={columns}
          data={items}
          rowKey={(row) => row.id}
          loading={isLoading}
          errorState={
            isError ? (
              <span className="inline-flex flex-col items-center gap-2">
                <span>{t('log.loadFailed')}</span>
                <Button variant="outline" size="sm" onClick={() => void refetch()}>
                  <RefreshCw className="h-4 w-4" />
                  {tc('retry')}
                </Button>
              </span>
            ) : undefined
          }
          emptyState={t('log.empty')}
          rowClassName="even:bg-muted-soft"
          pagination={{ page, pageSize: PAGE_SIZE, total }}
          onPageChange={(p) => setOffset((p - 1) * PAGE_SIZE)}
        />
      </CardContent>
    </Card>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
