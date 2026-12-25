// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { toFriendlyOr } from '@ihui/shared/utils/error-messages'
import { unwrapApiResult } from '@/lib/api-result'
import * as React from 'react'
import { useQuery } from '@tanstack/react-query'
import { useLocale, useTranslations } from 'next-intl'

import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@ihui/ui-react'
import { Skeleton } from '@/components/ui/skeleton'
import { fetchApi } from '@/lib/api'

import {
  failRatePct,
  fmtDetailValue,
  fmtNum,
  type AccountRow,
  type UsageData,
} from '../account-pool-shared'
import { DataTable, type Column } from '@/components/data/DataTable'
import { Tooltip } from '@/components/feedback'
import { createDateFormatter } from '@/lib/date-format'

type TFn = (key: string, values?: Record<string, string | number>) => string

/**
 * 调用日志侧滑(2026-12-12 从 3000 行页面抽出)
 *
 * 自己按 account.id 取近 7 天用量,父页面只传当前账号;明细列由数据动态推导,
 * 不再让页面同时维护 query、列集合与渲染三套状态。
 */
export function UsageDetailSheet({
  account,
  onOpenChange,
}: {
  account: AccountRow | null
  onOpenChange: (open: boolean) => void
}) {
  const t = useTranslations('admin.usageDetailSheet') as unknown as TFn
  const locale = useLocale()
  const fmt = React.useMemo(() => createDateFormatter(locale, 'shortDateTime'), [locale])

  const usageQuery = useQuery({
    queryKey: ['admin', 'relay', 'account-pool', 'usage', account?.id ?? ''],
    enabled: account !== null,
    queryFn: async () => {
      const r = await fetchApi<UsageData>(
        `/api/admin/relay/account-pool/usage/${account?.id}?days=7`,
      )
      return unwrapApiResult(r)
    },
  })

  const detailRows = React.useMemo(() => usageQuery.data?.details ?? [], [usageQuery.data])
  const detailCols = React.useMemo(() => {
    const cols: string[] = []
    const seen = new Set<string>()
    for (const row of detailRows.slice(0, 50)) {
      for (const key of Object.keys(row)) {
        if (!seen.has(key)) {
          seen.add(key)
          cols.push(key)
        }
      }
    }
    return cols
  }, [detailRows])

  const failRate = failRatePct(usageQuery.data?.summary?.failRate24h)

  // 明细列由数据动态推导：列定义随 detailCols 一起生成，单元格渲染复用 fmtDetailValue
  const detailColumns = React.useMemo<Column<Record<string, unknown>>[]>(
    () =>
      detailCols.map((c) => ({
        key: c,
        title: c,
        render: (row) => {
          const text = fmtDetailValue(row[c], fmt, { yes: t('boolYes'), no: t('boolNo') })
          return (
            <Tooltip content={text}>
              <span className="block max-w-[12rem] truncate">{text}</span>
            </Tooltip>
          )
        },
      })),
    [detailCols, fmt, t],
  )

  return (
    <Sheet open={account !== null} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="w-full gap-4 sm:max-w-xl">
        <SheetHeader>
          <SheetTitle>{t('title')}{account?.name ? `:${account.name}` : ''}</SheetTitle>
          <SheetDescription>{t('subtitle')}</SheetDescription>
        </SheetHeader>
        <div className="flex-1 space-y-3 overflow-auto pb-2">
          {usageQuery.isLoading ? (
            <Skeleton className="h-12 w-full" />
          ) : usageQuery.isError ? (
            <p className="text-body text-red-500">
              {t('loadFailed', { message: toFriendlyOr(usageQuery.error, t('unknownError')) })}
            </p>
          ) : (
            <>
              <div className="flex flex-wrap items-center gap-2 text-label">
                <span className="rounded-md bg-muted px-2 py-1 tabular-nums text-muted-foreground">
                  {t('calls', { count: fmtNum(usageQuery.data?.summary?.calls24h) })}
                </span>
                <span className="rounded-md bg-muted px-2 py-1 tabular-nums text-muted-foreground">
                  {t('tokens', { count: fmtNum(usageQuery.data?.summary?.tokens24h) })}
                </span>
                <span
                  className={`whitespace-nowrap rounded-md px-2 py-1 tabular-nums ${
                    failRate !== null && failRate > 30
                      ? 'bg-red-500/10 font-medium text-red-600 dark:text-red-400'
                      : 'bg-muted text-muted-foreground'
                  }`}
                >
                  {t('failRate', { rate: failRate === null ? '-' : `${failRate.toFixed(1)}%` })}
                </span>
              </div>
              <DataTable
                className="text-label"
                columns={detailColumns}
                data={detailRows}
                rowKey={(_, i) => i}
                emptyState={t('empty')}
              />
            </>
          )}
        </div>
      </SheetContent>
    </Sheet>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠