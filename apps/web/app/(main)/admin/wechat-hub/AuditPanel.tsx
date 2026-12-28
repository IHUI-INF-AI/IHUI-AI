// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { toFriendlyOr } from '@ihui/shared/utils/error-messages'
import { useTranslations } from 'next-intl'
import { useQuery } from '@tanstack/react-query'
import { RefreshCw, ShieldCheck } from 'lucide-react'
import { Loading, Button, Card, CardContent, CardHeader, CardTitle } from '@ihui/ui-react'
import type { WechatActionLogView } from '@ihui/types'
import { DataTable, type Column } from '@/components/data/DataTable'
import { Badge } from '@/components/data'

import { cn } from '@/lib/utils'
import { wechatHubApi } from './wechat-hub-api'
import { formatWechatMonthDayTime } from './format-time'
type TFn = (key: string, values?: Record<string, string | number>) => string
import { ErrorState } from '@/components/common/ErrorState'

export default function AuditPanel({ accountId }: { accountId: string }) {
  const t = useTranslations('admin.wechatHubUi') as unknown as TFn
  const actionsQuery = useQuery({
    queryKey: ['wechat-hub', 'actions', accountId],
    queryFn: () => wechatHubApi.actions(accountId, 200),
    refetchInterval: 20_000,
  })

  const columns: Column<WechatActionLogView>[] = [
    {
      key: 'c1',
      title: t('time'),
      render: (item) => <>{formatWechatMonthDayTime(item.createdAt)}</>,
    },
    {
      key: 'c2',
      title: t('action'),
      render: (item) => <>{item.action}</>,
    },
    {
      key: 'c3',
      title: t('target'),
      render: (item) => <>{item.target ?? '—'}</>,
    },
    {
      key: 'c4',
      title: t('status'),
      render: (item) => (
        <Badge variant={item.status === 'success' ? 'success' : 'danger'}>{item.status}</Badge>
      ),
    },
    {
      key: 'c5',
      title: t('error'),
      render: (item) => <>{item.error ?? '—'}</>,
    },
  ]

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between pb-2">
        <CardTitle className="flex items-center gap-2 text-body">
          <ShieldCheck className="h-4 w-4 text-primary" />
          {t('actionAuditTitle')}
        </CardTitle>
        <Button
          aria-label={t('refreshAudit')}
          size="icon-sm"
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
            message={t('loadAuditFailed')}
            hint={toFriendlyOr(actionsQuery.error, t('unknownError'))}
            onRetry={() => void actionsQuery.refetch()}
            retryLabel={t('retry')}
            dense
          />
        ) : actionsQuery.isLoading ? (
          <div className="font-[weight:inherit] flex items-center gap-2 py-6 text-body text-muted-foreground">
            <Loading iconOnly size="md" className="h-4 w-4" />
            {t('loadingAudit')}
          </div>
        ) : (actionsQuery.data ?? []).length === 0 ? (
          <p className="font-[weight:inherit] py-6 text-center text-body text-muted-foreground">
            {t('auditEmpty')}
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
