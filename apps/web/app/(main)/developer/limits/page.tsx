// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import Link from 'next/link'
import { useQuery } from '@tanstack/react-query'
import { useLocale } from 'next-intl'
import { Gauge, Loader2, ArrowUp } from 'lucide-react'

import { apiOrThrow } from '@/lib/api'
import { Card, CardContent, Button } from '@ihui/ui-react'

import { cn } from '@/lib/utils'
import { AuthGatePrompt, Empty, PageShell } from '@/components/common'
import { ErrorState } from '@/components/common/ErrorState'
import { useAuthGate } from '@/hooks/use-auth-gate'
import { AiAlert } from '@/components/ai/ai-assist'

interface LimitItem {
  key: string
  label: string
  used: number
  total: number
  unit?: string
}

interface LimitsData {
  planName?: string
  items: LimitItem[]
}

function UsageBar({ used, total }: { used: number; total: number }) {
  const pct = total > 0 ? Math.min(100, (used / total) * 100) : 0
  const color = pct >= 90 ? 'bg-rose-500' : pct >= 70 ? 'bg-amber-500' : 'bg-emerald-500'
  return (
    <div className="h-1.5 w-full overflow-hidden rounded-xs bg-muted">
      <div className={cn('h-full transition-all', color)} style={{ width: `${pct}%` }} />
    </div>
  )
}

export default function LimitsPage() {
  const locale = useLocale()
  const numFmt = new Intl.NumberFormat(locale)

  // 2026-09-30 登录态门:未登录不发注定 401 的请求
  const { allow } = useAuthGate()

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['developer', 'limits'],
    queryFn: () => apiOrThrow<LimitsData>('/api/developer/limits'),
    enabled: allow,
  })

  const items = data?.items ?? []

  return (
    <PageShell className="space-y-4">
      <div className="flex items-start justify-between">
        <div>
          <h1 className="flex items-center gap-2 text-heading font-bold tracking-tight">
            <Gauge className="h-5 w-5 text-primary" />
            限额管理
          </h1>
          <p className="mt-0.5 text-body text-muted-foreground">查看当前配额与用量</p>
        </div>
        <Button size="sm" asChild>
          <Link href="/developer/subscription">
            <ArrowUp className="h-4 w-4" />
            升级套餐
          </Link>
        </Button>
      </div>

      {error && (
        <AiAlert
          ctx={{ channel: 'list', errorCode: 'page.developer.limits.error' }}
          variant="danger"
          description={(error as Error).message}
        />
      )}

      {/* 2026-09-30 登录态门:未登录时用登录引导替换数据区 */}
      {allow ? (
        <>
          {data?.planName && (
            <Card>
              <CardContent className="min-[640px]:p-3 flex items-center justify-between p-3">
                <div>
                  <p className="text-label text-muted-foreground">当前套餐</p>
                  <p className="mt-0.5 section-title">{data.planName}</p>
                </div>
                <Link
                  href="/developer/subscription"
                  className="text-body text-primary hover:underline"
                >
                  管理订阅
                </Link>
              </CardContent>
            </Card>
          )}

          {isLoading ? (
            <div className="empty-state-center">
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              加载中...
            </div>
          ) : error ? (
            <ErrorState
              message="限额数据加载失败"
              hint={(error as Error).message}
              onRetry={() => void refetch()}
              retryLabel="重试"
            />
          ) : items.length === 0 ? (
            <Empty title="暂无限额数据" variant="dense" />
          ) : (
            <div className="grid grid-cols-1 gap-3 min-[640px]:grid-cols-2">
              {items.map((item) => {
                const pct = item.total > 0 ? (item.used / item.total) * 100 : 0
                return (
                  <Card key={item.key}>
                    <CardContent className="min-[640px]:p-3 space-y-2 p-3">
                      <div className="flex items-center justify-between">
                        <p className="text-body font-medium">{item.label}</p>
                        <span
                          className={cn(
                            'text-label font-medium',
                            pct >= 90
                              ? 'text-rose-600 dark:text-rose-400'
                              : pct >= 70
                                ? 'text-amber-600 dark:text-amber-400'
                                : 'text-muted-foreground',
                          )}
                        >
                          {pct.toFixed(0)}%
                        </span>
                      </div>
                      <UsageBar used={item.used} total={item.total} />
                      <p className="text-label text-muted-foreground">
                        {numFmt.format(item.used)} / {numFmt.format(item.total)}
                        {item.unit ? ` ${item.unit}` : ''}
                      </p>
                    </CardContent>
                  </Card>
                )
              })}
            </div>
          )}
        </>
      ) : (
        <AuthGatePrompt message="请先登录后查看限额与配额用量" />
      )}
    </PageShell>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
