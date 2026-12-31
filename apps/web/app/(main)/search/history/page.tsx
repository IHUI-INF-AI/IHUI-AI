// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { toUserFriendlyMessage } from '@ihui/shared/utils'
import { useRouter } from 'next/navigation'
import { RowDeleteButton } from '@/components/common/row-delete-button'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useTranslations, useLocale } from 'next-intl'
import { History, Clock, Search } from 'lucide-react'
import { Button, Loading } from '@ihui/ui-react'

import { fetchApi } from '@/lib/api'
import { AuthGatePrompt, PageShell } from '@/components/common'
import { ErrorState } from '@/components/common/ErrorState'
import { toast } from '@/components/common/Toaster'
import { useAuthGate } from '@/hooks/use-auth-gate'
import { useConfirm } from '@/hooks/use-confirm'
import { Tooltip } from '@/components/feedback'
import { createDateFormatter, formatWithDateFormatterOrRaw } from '@/lib/date-format'

interface HistoryItem {
  id: string
  query: string
  resultsCount: number
  createdAt: string
}

async function fetchHistory(): Promise<HistoryItem[]> {
  const res = await fetchApi<{ list: HistoryItem[] }>('/api/search/history')
  if (!res.success) throw new Error(res.error)
  return res.data.list
}

export default function HistoryPage() {
  const t = useTranslations('searchHistory')
  const tc = useTranslations('common')
  const locale = useLocale()
  const router = useRouter()
  const queryClient = useQueryClient()
  const { confirm, ConfirmDialogRenderer } = useConfirm()

  // 2026-09-30 登录态门:未登录不发注定 401 的请求
  const { ready, allow } = useAuthGate()

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['search', 'history'],
    queryFn: fetchHistory,
    enabled: allow,
  })

  const dateFmt = createDateFormatter(locale, 'monthDayTime')

  const clearAllMutation = useMutation({
    mutationFn: async () => {
      const res = await fetchApi('/api/search/history', { method: 'DELETE' })
      if (!res.success) throw new Error(res.error)
    },
    onSuccess: () => {
      toast.success(t('clearSuccess'))
      void queryClient.invalidateQueries({ queryKey: ['search', 'history'] })
    },
    onError: () => toast.error(t('clearFailed')),
  })

  const deleteOneMutation = useMutation({
    mutationFn: async (id: string) => {
      const res = await fetchApi(`/api/search/history/${encodeURIComponent(id)}`, {
        method: 'DELETE',
      })
      if (!res.success) throw new Error(res.error)
    },
    onSuccess: () => {
      toast.success(t('deleteSuccess'))
      void queryClient.invalidateQueries({ queryKey: ['search', 'history'] })
    },
    onError: () => toast.error(t('deleteFailed')),
  })

  const handleClearAll = async () => {
    const ok = await confirm({
      title: t('clearConfirmTitle'),
      description: t('clearConfirmDesc'),
      confirmText: t('clearAll'),
      variant: 'destructive',
    })
    if (ok) clearAllMutation.mutate()
  }

  const items = data ?? []
  const deletingId = deleteOneMutation.isPending ? deleteOneMutation.variables : null

  return (
    <PageShell className="mx-auto max-w-3xl">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h1 className="flex items-center gap-2 page-title">
            <History className="h-6 w-6 text-primary" />
            {t('title')}
          </h1>
          <p className="page-subtitle">{t('subtitle')}</p>
        </div>
        {allow && items.length > 0 && (
          <RowDeleteButton
            variant="outline"
            size="sm"
            onClick={() => void handleClearAll()}
            disabled={clearAllMutation.isPending}
            loading={clearAllMutation.isPending}
            tone="default"
            iconClassName="mr-1.5 h-4 w-4"
          >
            {t('clearAll')}
          </RowDeleteButton>
        )}
      </div>

      {!ready ? (
        <div className="py-10 text-center text-muted-foreground">
          <Loading iconOnly size="md" className="inline h-4 w-4" />
        </div>
      ) : !allow ? (
        <AuthGatePrompt message={t('loginRequired')} />
      ) : isLoading ? (
        <div className="py-10 text-center text-muted-foreground">
          <Loading iconOnly size="md" className="mr-2 inline h-4 w-4" />
          {t('loading')}
        </div>
      ) : error ? (
        <ErrorState
          message={t('loadFailed')}
          hint={toUserFriendlyMessage(error)}
          onRetry={() => void refetch()}
          retryLabel={tc('retry')}
        />
      ) : items.length === 0 ? (
        <div className="flex flex-col items-center justify-center gap-2 py-8 text-center text-muted-foreground">
          <Search className="h-8 w-8 opacity-40" />
          <p className="text-body">{t('empty')}</p>
        </div>
      ) : (
        <ul className="space-y-2 rounded-lg border p-2">
          {items.map((item) => (
            <li
              key={item.id}
              className="flex items-center gap-3 px-4 py-2.5 transition-colors hover:bg-muted/30"
            >
              <Clock className="h-4 w-4 shrink-0 text-muted-foreground" />
              <Button
                variant="ghost"
                size="auto"
                onClick={() => router.push(`/search?q=${encodeURIComponent(item.query)}`)}
                className="min-w-0 flex-1 text-left"
              >
                <p className="break-words text-body font-medium">{item.query}</p>
                <p className="text-label text-muted-foreground">
                  {formatWithDateFormatterOrRaw(item.createdAt, dateFmt)} ·{' '}
                  {t('resultCount', { count: item.resultsCount })}
                </p>
              </Button>
              <Tooltip content={t('delete')}>
                <span className="inline-flex">
                  <RowDeleteButton
                    variant="ghost"
                    size="icon-xs"
                    aria-label={t('delete')}
                    className="shrink-0"
                    onClick={() => deleteOneMutation.mutate(item.id)}
                    disabled={deleteOneMutation.isPending}
                    loading={deletingId === item.id}
                    tone="default"
                    iconClassName="h-3.5 w-3.5"
                  />
                </span>
              </Tooltip>
            </li>
          ))}
        </ul>
      )}
      <ConfirmDialogRenderer />
    </PageShell>
  )
}
