// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { toFriendlyOr } from '@ihui/shared/utils'
import { formatDateYmd } from '@/lib/format'
import * as React from 'react'
import Link from 'next/link'
import { useInfiniteQuery } from '@tanstack/react-query'
import { useLocale, useTranslations } from 'next-intl'
import { Loader2, ArrowLeft, Sparkles, Plus } from 'lucide-react'

import { apiOrThrow } from '@/lib/api'
import { formatYuan } from '@/lib/display-currency'
import { Button, Card, CardContent, TapTarget } from '@ihui/ui-react'
import { cn } from '@/lib/utils'
import { AuthGatePrompt, Empty } from '@/components/common'
import { ErrorState } from '@/components/common/ErrorState'
import { Avatar } from '@/components/data/Avatar'
import { useAuthGate } from '@/hooks/use-auth-gate'

interface Agent {
  agentId: string
  name: string
  description: string | null
  avatar: string | null
  status: string
  price: number
  isFree: boolean
  createdAt: string
  updatedAt: string
}

interface AgentsData {
  list: Agent[]
  total: number
}

const STATUS_FILTERS = [
  { value: 'all' },
  { value: 'pending' },
  { value: 'published' },
  { value: 'rejected' },
  { value: 'offline' },
]

/** i18n 静态映射表 — 用于消除 `t(\`statusFilters.${var}\`)` 动态拼接 */
const STATUS_FILTER_KEY: Record<string, string> = {
  all: 'statusFilters.all',
  pending: 'statusFilters.pending',
  published: 'statusFilters.published',
  rejected: 'statusFilters.rejected',
  offline: 'statusFilters.offline',
}

const STATUS_CLASS: Record<string, string> = {
  pending: 'bg-amber-500/10 text-amber-600 dark:text-amber-500',
  published: 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-500',
  rejected: 'bg-destructive/10 text-destructive',
  offline: 'bg-muted text-muted-foreground',
}

const MY_AGENTS_PAGE_SIZE = 100

export function MyAgentsPanel({ embedded = false }: { embedded?: boolean }) {
  const locale = useLocale()
  const t = useTranslations('agentsMyPage')
  const tc = useTranslations('common')
  const [status, setStatus] = React.useState('all')

  // 2026-09-30 登录态门:未登录不发注定 401 的请求
  const { allow } = useAuthGate()

  const { data, isLoading, error, refetch, fetchNextPage, hasNextPage, isFetchingNextPage } =
    useInfiniteQuery({
      queryKey: ['agents', 'my', status],
      queryFn: ({ pageParam }) => {
        const qs = new URLSearchParams({
          page: String(pageParam),
          pageSize: String(MY_AGENTS_PAGE_SIZE),
        })
        if (status !== 'all') qs.set('status', status)
        return apiOrThrow<AgentsData>(`/api/agents/my?${qs.toString()}`)
      },
      initialPageParam: 1,
      getNextPageParam: (lastPage, allPages) => {
        const loaded = allPages.reduce((sum, page) => sum + (page.list?.length ?? 0), 0)
        return loaded < (lastPage.total ?? 0) ? allPages.length + 1 : undefined
      },
      enabled: allow,
    })

  const agents = React.useMemo(() => {
    const seen = new Set<string>()
    const list: Agent[] = []
    for (const page of data?.pages ?? []) {
      for (const agent of page.list ?? []) {
        if (seen.has(agent.agentId)) continue
        seen.add(agent.agentId)
        list.push(agent)
      }
    }
    return list
  }, [data])

  return (
    <div className={cn('space-y-4', !embedded && 'mx-auto w-full max-w-4xl px-4 py-4')}>
      {!embedded && (
        <Link
          href="/agents"
          className="inline-flex items-center gap-1 text-body text-muted-foreground transition-colors hover:text-foreground"
        >
          <ArrowLeft className="h-4 w-4" />
          {t('back')}
        </Link>
      )}

      <div className="flex flex-wrap items-center justify-between gap-4">
        {!embedded && (
          <div>
            <h1 className="page-heading">{t('title')}</h1>
            <p className="mt-0.5 text-label text-muted-foreground">{t('subtitle')}</p>
          </div>
        )}
        <Button size="sm" asChild className={cn(embedded && 'ml-auto')}>
          <Link href="/agents/create">
            <Plus className="mr-1.5 h-4 w-4" />
            {t('create')}
          </Link>
        </Button>
      </div>

      <div className="flex flex-wrap gap-2">
        {STATUS_FILTERS.map((f) => (
          <TapTarget
            key={f.value}
            onClick={() => setStatus(f.value)}
            className={cn(
              'rounded-md px-3 py-1 text-label font-medium transition-colors',
              status === f.value
                ? 'bg-cta text-cta-foreground'
                : 'bg-muted text-muted-foreground hover:bg-accent',
            )}
          >
            {t(STATUS_FILTER_KEY[f.value] ?? 'statusFilters.unknown')}
          </TapTarget>
        ))}
      </div>

      {!allow ? (
        <AuthGatePrompt message={t('loginRequired')} />
      ) : isLoading ? (
        <div className="empty-state-center">
          <Loader2 className="mr-2 h-5 w-5 animate-spin" />
          {t('loading')}
        </div>
      ) : error && agents.length === 0 ? (
        <ErrorState
          message={toFriendlyOr(error, tc('loadFailed'))}
          onRetry={() => void refetch()}
          retryLabel={tc('retry')}
        />
      ) : agents.length === 0 ? (
        <Empty icon={Sparkles} title={t('empty')} />
      ) : (
        <>
          {error ? (
            <div
              role="alert"
              className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-line-danger bg-destructive/10 px-3 py-2 text-label text-destructive"
            >
              <span>{toFriendlyOr(error, tc('loadFailed'))}</span>
              <Button
                size="sm"
                variant="outline"
                type="button"
                onClick={() => void (hasNextPage ? fetchNextPage() : refetch())}
              >
                {tc('retry')}
              </Button>
            </div>
          ) : null}
          <div className="grid grid-cols-1 gap-3 min-[640px]:grid-cols-2 min-[1024px]:grid-cols-3">
            {agents.map((agent) => (
              <Link key={agent.agentId} href={`/agents/${agent.agentId}`}>
                <Card className="transition-colors hover:bg-accent/40">
                  <CardContent className="min-[640px]:p-3 space-y-2 p-3">
                    <div className="flex items-start gap-3">
                      <Avatar
                        src={agent.avatar ?? undefined}
                        name={agent.name}
                        size="md"
                        fallback={<Sparkles className="h-5 w-5 text-muted-foreground" />}
                      />
                      <div className="min-w-0 flex-1 space-y-1">
                        <h3 className="line-clamp-2 text-body font-medium">{agent.name}</h3>
                        <span
                          className={cn(
                            'inline-flex items-center rounded-md px-2 py-0.5 text-label font-medium',
                            STATUS_CLASS[agent.status] ?? STATUS_CLASS.offline,
                          )}
                        >
                          {STATUS_FILTERS.some((f) => f.value === agent.status)
                            ? t(STATUS_FILTER_KEY[agent.status] ?? 'statusFilters.unknown')
                            : agent.status}
                        </span>
                      </div>
                    </div>
                    <p className="line-clamp-2 text-label text-muted-foreground">
                      {agent.description ?? t('noDescription')}
                    </p>
                    <div className="flex items-center justify-between text-label text-muted-foreground">
                      <span
                        className={cn(
                          'font-semibold',
                          agent.isFree
                            ? 'text-emerald-600 dark:text-emerald-500'
                            : 'text-primary',
                        )}
                      >
                        {agent.isFree ? t('free') : formatYuan(agent.price)}
                      </span>
                      <span>{formatDateYmd(agent.updatedAt, locale)}</span>
                    </div>
                  </CardContent>
                </Card>
              </Link>
            ))}
          </div>
          {hasNextPage ? (
            <div className="flex justify-center pt-2">
              <Button
                size="sm"
                variant="outline"
                type="button"
                disabled={isFetchingNextPage}
                onClick={() => void fetchNextPage()}
                className="inline-flex items-center gap-1.5"
              >
                {isFetchingNextPage ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
                {isFetchingNextPage ? tc('loading') : t('loadMore')}
              </Button>
            </div>
          ) : null}
        </>
      )}
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
