// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { toFriendlyOr } from '@ihui/shared/utils/error-messages'
import Link from 'next/link'
import { formatLocalDateTime } from '@/lib/date-utils'
import { useQuery } from '@tanstack/react-query'
import { useLocale, useTranslations } from 'next-intl'
import { RotateCcw, Clock, CheckCircle, XCircle, Wallet } from 'lucide-react'

import { fetchApi } from '@/lib/api'
import { Loading, Badge, Card, CardContent, Button } from '@ihui/ui-react'
import { AuthGatePrompt, Empty, PageShell } from '@/components/common'
import { ErrorState } from '@/components/common/ErrorState'
import { useAuthGate } from '@/hooks/use-auth-gate'
import { cn } from '@/lib/utils'
import { createCurrencyFormatter } from '@/lib/format'

type RefundStatus = 'pending' | 'approved' | 'rejected' | 'completed'

interface RefundItem {
  id: string
  orderNo: string
  refundAmount: string
  status: RefundStatus
  createdAt: string
  reason?: string | null
}

const STATUS_CONFIG: Record<RefundStatus, { icon: typeof Clock; cls: string; labelKey: string }> = {
  pending: {
    icon: Clock,
    cls: 'bg-amber-500/10 text-amber-600 dark:text-amber-500',
    labelKey: 'listStatusPending',
  },
  approved: {
    icon: CheckCircle,
    cls: 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-500',
    labelKey: 'listStatusApproved',
  },
  rejected: {
    icon: XCircle,
    cls: 'bg-red-500/10 text-red-600 dark:text-red-500',
    labelKey: 'listStatusRejected',
  },
  completed: {
    icon: Wallet,
    cls: 'bg-primary/10 text-primary',
    labelKey: 'listStatusCompleted',
  },
}

export default function RefundPage() {
  const t = useTranslations('refund')
  const tc = useTranslations('common')
  const tGate = useTranslations('chatHistory')
  const locale = useLocale()
  // 2026-09-30 登录态门
  const { ready, allow } = useAuthGate()
  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['refund'],
    queryFn: async () => {
      const r = await fetchApi<{ list: RefundItem[] }>('/api/refunds/me')
      if (!r.success) throw new Error(r.error || tc('loadFailed'))
      return r.data?.list ?? []
    },
    enabled: allow,
  })

  const items = data ?? []
  const currencyFmt = createCurrencyFormatter()

  return (
    <PageShell className="mx-auto w-full max-w-4xl space-y-4">
      <header className="flex items-center justify-between">
        <div className="space-y-1">
          <h1 className="flex items-center gap-2 page-title">
            <RotateCcw className="h-6 w-6 text-primary" />
            {t('listTitle')}
          </h1>
          <p className="text-label text-muted-foreground">{t('listSubtitle')}</p>
        </div>
        <Button asChild>
          <Link href="/orders">
            <RotateCcw className="h-4 w-4" />
            {t('listApply')}
          </Link>
        </Button>
      </header>

      {!ready ? (
        <div className="empty-state-center">
          <Loading iconOnly size="md" className="mr-2 h-5 w-5" />
          {tc('loading')}
        </div>
      ) : !allow ? (
        <AuthGatePrompt message={tGate('loginRequired')} />
      ) : isLoading ? (
        <div className="empty-state-center">
          <Loading iconOnly size="md" className="mr-2 h-5 w-5" />
          {t('listLoading')}
        </div>
      ) : error ? (
        <ErrorState
          message={tc('loadFailed')}
          hint={toFriendlyOr(error, undefined)}
          onRetry={() => void refetch()}
          retryLabel={tc('retry')}
        />
      ) : items.length === 0 ? (
        <Empty icon={Wallet} title={t('listEmpty')} />
      ) : (
        <div className="space-y-2">
          {items.map((item) => {
            const sc = STATUS_CONFIG[item.status] ?? STATUS_CONFIG.pending
            const StatusIcon = sc.icon
            return (
              <Link key={item.id} href={`/refund/${item.id}`} className="block">
                <Card className="transition-colors hover:bg-accent">
                  <CardContent className="min-[640px]:p-3 space-y-2 p-3">
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-label text-muted-foreground">
                        {item.orderNo}
                      </span>
                      <Badge
                        variant="outline"
                        className={cn(
                          'h-auto border-transparent hover:bg-transparent',
                          cn(
                            'inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-label font-medium',
                            sc.cls,
                          ),
                        )}
                      >
                        <StatusIcon className="h-3 w-3" />
                        {t(sc.labelKey)}
                      </Badge>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="section-title text-primary">
                        {currencyFmt.format(Number(item.refundAmount))}
                      </span>
                      <span className="text-label text-muted-foreground">
                        {formatLocalDateTime(item.createdAt, locale)}
                      </span>
                    </div>
                    {item.reason && (
                      <p className="truncate text-label text-muted-foreground">
                        {t('listReason', { reason: item.reason })}
                      </p>
                    )}
                  </CardContent>
                </Card>
              </Link>
            )
          })}
        </div>
      )}
    </PageShell>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
