// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { useQuery } from '@tanstack/react-query'
import { useLocale } from 'next-intl'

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
import { AdminTable } from '@/components/common'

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
  const locale = useLocale()
  const fmt = React.useMemo(
    () => new Intl.DateTimeFormat(locale, { dateStyle: 'short', timeStyle: 'short' }),
    [locale],
  )

  const usageQuery = useQuery({
    queryKey: ['admin', 'relay', 'account-pool', 'usage', account?.id ?? ''],
    enabled: account !== null,
    queryFn: async () => {
      const r = await fetchApi<UsageData>(
        `/api/admin/relay/account-pool/usage/${account?.id}?days=7`,
      )
      if (!r.success) throw new Error(r.error)
      return r.data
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

  return (
    <Sheet open={account !== null} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="w-full gap-4 sm:max-w-xl">
        <SheetHeader>
          <SheetTitle>调用日志{account?.name ? `:${account.name}` : ''}</SheetTitle>
          <SheetDescription>近 7 天调用用量与明细</SheetDescription>
        </SheetHeader>
        <div className="flex-1 space-y-3 overflow-auto pb-2">
          {usageQuery.isLoading ? (
            <Skeleton className="h-12 w-full" />
          ) : usageQuery.isError ? (
            <p className="text-body text-red-500">
              加载失败:{usageQuery.error instanceof Error ? usageQuery.error.message : '未知错误'}
            </p>
          ) : (
            <>
              <div className="flex flex-wrap items-center gap-2 text-label">
                <span className="rounded-md bg-muted px-2 py-1 tabular-nums text-muted-foreground">
                  调用 {fmtNum(usageQuery.data?.summary?.calls24h)} 次
                </span>
                <span className="rounded-md bg-muted px-2 py-1 tabular-nums text-muted-foreground">
                  Tokens {fmtNum(usageQuery.data?.summary?.tokens24h)}
                </span>
                <span
                  className={`whitespace-nowrap rounded-md px-2 py-1 tabular-nums ${
                    failRate !== null && failRate > 30
                      ? 'bg-red-500/10 font-medium text-red-600 dark:text-red-400'
                      : 'bg-muted text-muted-foreground'
                  }`}
                >
                  失败率 {failRate === null ? '-' : `${failRate.toFixed(1)}%`}
                </span>
              </div>
              {detailRows.length === 0 ? (
                <p className="py-8 text-center text-body text-muted-foreground">暂无调用明细</p>
              ) : (
                <div className="overflow-x-auto rounded-md border border-border">
                  <AdminTable className="w-full text-label">
                    <thead className="bg-muted/50 text-muted-foreground [&>tr>th]:whitespace-nowrap">
                      <tr>
                        {detailCols.map((c) => (
                          <th key={c} className="px-2 py-1 text-left">
                            {c}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {detailRows.map((row, i) => (
                        <tr key={i}>
                          {detailCols.map((c) => {
                            const text = fmtDetailValue(row[c], fmt)
                            return (
                              <td key={c} className="max-w-[12rem] truncate px-2 py-1" title={text}>
                                {text}
                              </td>
                            )
                          })}
                        </tr>
                      ))}
                    </tbody>
                  </AdminTable>
                </div>
              )}
            </>
          )}
        </div>
      </SheetContent>
    </Sheet>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
