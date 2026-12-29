// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { useQuery } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import { DataTable, type Column } from '@/components/data/DataTable'
import {
  Card,
  CardContent,
  Label,
  Select,
  SelectTrigger,
  SelectContent,
  SelectItem,
  SelectValue,
  StatusPill,
} from '@ihui/ui-react'
import { imChannelsApi } from './im-channels-api'
import type {
  ImMessageDirection,
  ImMessageHistoryItem,
  ImPlatform,
  ImPlatformMeta,
} from '@ihui/types'
import type { MessageHistoryFilter } from './types'
import { createDateFormatter } from '@/lib/date-format'

interface MessageHistoryProps {
  platforms: ImPlatformMeta[]
}

const PAGE_SIZE = 20
const TIME_FMT = createDateFormatter('zh-CN', 'yearMonthDayTimeSeconds24')

const DIRECTION_BADGE: Record<
  ImMessageDirection,
  { labelKey: 'inbound' | 'outbound'; className: string }
> = {
  inbound: {
    labelKey: 'inbound',
    className: 'bg-sky-500/10 text-sky-700 dark:text-sky-400',
  },
  outbound: {
    labelKey: 'outbound',
    className: 'bg-violet-500/10 text-violet-700 dark:text-violet-400',
  },
}

/** 从 rawPayload 安全提取出站消息 status(契约里 ImMessageHistoryItem 无 status 字段,部分平台 rawPayload 携带) */
function extractOutboundStatus(raw: unknown): 'sent' | 'failed' | undefined {
  if (typeof raw !== 'object' || raw === null) return undefined
  const obj = raw as Record<string, unknown>
  const s = obj.status
  if (typeof s !== 'string') return undefined
  if (s === 'sent' || s === 'success' || s === 'ok') return 'sent'
  if (s === 'failed' || s === 'error') return 'failed'
  return undefined
}

const DEFAULT_FILTER: MessageHistoryFilter = {
  platform: 'all',
  direction: 'all',
  page: 1,
}

export default function MessageHistory({ platforms }: MessageHistoryProps) {
  const t = useTranslations('admin.messageHistory')
  const [filter, setFilter] = React.useState<MessageHistoryFilter>(DEFAULT_FILTER)

  const offset = (filter.page - 1) * PAGE_SIZE
  const { data, isLoading } = useQuery({
    queryKey: ['im-channels', 'messages', filter],
    queryFn: () =>
      imChannelsApi.fetchMessages({
        platform: filter.platform === 'all' ? undefined : (filter.platform as ImPlatform),
        direction: filter.direction === 'all' ? undefined : filter.direction,
        limit: PAGE_SIZE,
        offset,
      }),
    placeholderData: (prev) => prev,
  })

  const items: ImMessageHistoryItem[] = data?.items ?? []
  const total: number = data?.total ?? 0
  const totalPages: number = Math.max(1, Math.ceil(total / PAGE_SIZE))
  const currentPage: number = Math.min(filter.page, totalPages)
  const platformLabelMap = React.useMemo(
    () => new Map<string, string>(platforms.map((p) => [p.platform, p.displayName])),
    [platforms],
  )

  const updateFilter = (patch: Partial<MessageHistoryFilter>): void => {
    setFilter((prev) => ({ ...prev, ...patch, page: patch.page ?? 1 }))
  }

  const columns: Column<ImMessageHistoryItem>[] = [
    {
      key: 'createdAt',
      title: t('colTime'),
      width: '170px',
      render: (m) => (
        <span className="tabular-nums text-label text-muted-foreground">
          {TIME_FMT.format(new Date(m.createdAt))}
        </span>
      ),
    },
    {
      key: 'platform',
      title: t('colPlatform'),
      render: (m) => (
        <span className="whitespace-nowrap">{platformLabelMap.get(m.platform) ?? m.platform}</span>
      ),
    },
    {
      key: 'direction',
      title: t('colDirection'),
      render: (m) => {
        const dir = DIRECTION_BADGE[m.direction]
        return (
          <StatusPill
            className={`inline-flex items-center rounded-md px-2 py-0.5 text-label ${dir.className}`}
          >
            {t(dir.labelKey)}
          </StatusPill>
        )
      },
    },
    {
      key: 'status',
      title: t('colStatus'),
      render: (m) => {
        const outStatus =
          m.direction === 'outbound' ? extractOutboundStatus(m.rawPayload) : undefined
        if (!outStatus) return <span className="text-label text-muted-foreground">—</span>
        return (
          <StatusPill
            className={`inline-flex items-center rounded-md px-2 py-0.5 text-label ${
              outStatus === 'sent'
                ? 'bg-green-500/10 text-green-700 dark:text-green-400'
                : 'bg-red-500/10 text-red-700 dark:text-red-400'
            }`}
          >
            {outStatus === 'sent' ? t('sent') : t('failed')}
          </StatusPill>
        )
      },
    },
    {
      key: 'content',
      title: t('colContent'),
      render: (m) => <span className="line-clamp-2 max-w-md text-label">{m.content}</span>,
    },
  ]

  return (
    <Card>
      <CardContent className="min-[640px]:p-3 space-y-3 p-3">
        {/* 筛选行 */}
        <div className="flex flex-wrap items-end gap-3">
          <div className="space-y-1">
            <Label className="text-label text-muted-foreground">{t('platform')}</Label>
            <Select value={filter.platform} onValueChange={(v) => updateFilter({ platform: v })}>
              <SelectTrigger className="h-8 w-40">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">{t('allPlatforms')}</SelectItem>
                {platforms.map((p) => (
                  <SelectItem key={p.platform} value={p.platform}>
                    {p.displayName}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1">
            <Label className="text-label text-muted-foreground">{t('direction')}</Label>
            <Select
              value={filter.direction}
              onValueChange={(v) =>
                updateFilter({ direction: v as MessageHistoryFilter['direction'] })
              }
            >
              <SelectTrigger className="h-8 w-32">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">{t('all')}</SelectItem>
                <SelectItem value="inbound">{t('inbound')}</SelectItem>
                <SelectItem value="outbound">{t('outbound')}</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="ml-auto text-label text-muted-foreground">
            {t('total', { count: total })}
          </div>
        </div>

        {/* 表格(统一 DataTable 引擎：描边、骨架、空态、分页均内置) */}
        <DataTable<ImMessageHistoryItem>
          columns={columns}
          data={items}
          rowKey={(m) => m.id}
          loading={isLoading}
          emptyState={t('empty')}
          pagination={{ page: currentPage, pageSize: PAGE_SIZE, total }}
          onPageChange={(p) => updateFilter({ page: p })}
        />
      </CardContent>
    </Card>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
