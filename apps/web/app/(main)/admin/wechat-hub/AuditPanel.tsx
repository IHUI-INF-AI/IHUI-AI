// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { useQuery } from '@tanstack/react-query'
import { Loader2, RefreshCw, ShieldCheck } from 'lucide-react'
import { Button, Card, CardContent, CardHeader, CardTitle } from '@ihui/ui-react'
import type { WechatActionLogView } from '@ihui/types'
import { DataTable, type Column } from '@/components/data/DataTable'

import { cn } from '@/lib/utils'
import { wechatHubApi } from './wechat-hub-api'
import { ErrorState } from '@/components/common/ErrorState'

function formatTime(value: string): string {
  return new Intl.DateTimeFormat('zh-CN', {
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  }).format(new Date(value))
}

export default function AuditPanel({ accountId }: { accountId: string }) {
  const actionsQuery = useQuery({
    queryKey: ['wechat-hub', 'actions', accountId],
    queryFn: () => wechatHubApi.actions(accountId, 200),
    refetchInterval: 20_000,
  })

  const columns: Column<WechatActionLogView>[] = [
    {
      key: 'c1',
      title: '时间',
      render: (item) => <>{formatTime(item.createdAt)}</>,
    },
    {
      key: 'c2',
      title: '动作',
      render: (item) => <>{item.action}</>,
    },
    {
      key: 'c3',
      title: '目标',
      render: (item) => <>{item.target ?? '—'}</>,
    },
    {
      key: 'c4',
      title: '状态',
      render: (item) => (
        <>
          <span
            className={cn(
              'ui-chip rounded-md px-1.5 py-0.5',
              item.status === 'success'
                ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                : 'bg-red-500/10 text-red-700 dark:text-red-300',
            )}
          >
            {item.status}
          </span>
        </>
      ),
    },
    {
      key: 'c5',
      title: '错误',
      render: (item) => <>{item.error ?? '—'}</>,
    },
  ]

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between pb-2">
        <CardTitle className="flex items-center gap-2 text-body">
          <ShieldCheck className="h-4 w-4 text-primary" />
          动作审计
        </CardTitle>
        <Button
          aria-label="刷新动作审计"
          size="sm"
          variant="ghost"
          onClick={() => void actionsQuery.refetch()}
          disabled={actionsQuery.isFetching}
        >
          <RefreshCw className={cn('h-3.5 w-3.5', actionsQuery.isFetching && 'animate-spin')} />
        </Button>
      </CardHeader>
      <CardContent className="space-y-2">
        {actionsQuery.isError ? (
          <ErrorState
            message="读取审计失败"
            hint={actionsQuery.error instanceof Error ? actionsQuery.error.message : '未知错误'}
            onRetry={() => void actionsQuery.refetch()}
            retryLabel="重试"
            dense
          />
        ) : actionsQuery.isLoading ? (
          <div className="font-[weight:inherit] flex items-center gap-2 py-6 text-body text-muted-foreground">
            <Loader2 className="h-4 w-4 animate-spin" />
            加载审计…
          </div>
        ) : (actionsQuery.data ?? []).length === 0 ? (
          <p className="font-[weight:inherit] py-6 text-center text-body text-muted-foreground">
            暂无动作。连接、发送、分析都会在这里留痕。
          </p>
        ) : (
          <div className="max-h-[560px] overflow-y-auto">
            <DataTable<WechatActionLogView>
              columns={columns}
              data={actionsQuery.data ?? []}
              rowKey={(item, index) => String(item.id ?? index)}
              rowClassName="hover:bg-muted/30"
            />
          </div>
        )}
      </CardContent>
    </Card>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
