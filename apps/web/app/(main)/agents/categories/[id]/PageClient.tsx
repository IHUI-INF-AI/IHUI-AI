// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { toUserFriendlyMessage } from '@ihui/shared/utils'
import { useParams } from 'next/navigation'
import Link from 'next/link'
import { useQuery } from '@tanstack/react-query'
import { useLocale, useTranslations } from 'next-intl'
import { ArrowLeft, Sparkles } from 'lucide-react'

import { apiOrThrow } from '@/lib/api'
import { formatYuan } from '@/lib/display-currency'
import * as React from 'react'
import { Loading, Avatar, Badge, Card, CardContent } from '@ihui/ui-react'
import { ListPager, PageShell } from '@/components/common'
import { ErrorState } from '@/components/common/ErrorState'
import { cn } from '@/lib/utils'
import { createDateFormatter, formatWithDateFormatter } from '@/lib/date-format'

interface Category {
  categoryId: string
  name: string
  description: string | null
  icon: string | null
  sort: number
  status: string
  isPaid: boolean
  createdAt: string
  updatedAt: string
}

interface Agent {
  agentId: string
  name: string
  description: string | null
  avatar: string | null
  cover: string | null
  status: string
  price: number
  isFree: boolean
  sort: number
  createdAt: string
}

interface AgentsData {
  list: Agent[]
  total: number
}

const AGENTS_PAGE_SIZE = 24

/** 智能体分类详情（Web 原生版，2026-12-20 收口）。 */
export default function AgentCategoryDetailPage() {
  const params = useParams<{ id: string }>()
  const locale = useLocale()
  const t = useTranslations('agentsCategoriesPage')
  const tc = useTranslations('common')
  const tdt = useTranslations('dataTable')
  const [page, setPage] = React.useState(1)

  const {
    data: category,
    isLoading,
    error,
  } = useQuery({
    queryKey: ['agents', 'category', params.id],
    queryFn: () => apiOrThrow<Category>(`/api/categories/${params.id}`),
    enabled: !!params.id,
  })

  const {
    data: agentsData,
    isError: agentsError,
    error: agentsErrorObj,
    refetch: refetchAgents,
  } = useQuery({
    queryKey: ['agents', 'list', params.id, page],
    queryFn: () =>
      apiOrThrow<AgentsData>(
        `/api/agents/list?categoryId=${params.id}&status=published&page=${page}&pageSize=${AGENTS_PAGE_SIZE}`,
      ),
    enabled: !!params.id,
  })

  const dateFmt = createDateFormatter(locale, 'yearMonthDay')

  const agents = agentsData?.list ?? []
  const total = agentsData?.total ?? 0
  const totalPages = Math.max(1, Math.ceil(total / AGENTS_PAGE_SIZE))

  if (isLoading) {
    return (
      <div className="empty-state-center">
        <Loading iconOnly size="md" className="mr-2 h-5 w-5" />
        {t('loading')}
      </div>
    )
  }

  if (error || !category) {
    return (
      <PageShell backFallbackHref="/agents" className="mx-auto w-full max-w-4xl space-y-4">
        <Link
          href="/agents"
          className="inline-flex items-center gap-1 text-body text-muted-foreground transition-colors hover:text-foreground"
        >
          <ArrowLeft className="h-4 w-4" />
          {t('back')}
        </Link>
        <div className="rounded-xl bg-destructive-soft p-3 text-body text-destructive">
          {toUserFriendlyMessage(error) ?? t('notExists')}
        </div>
      </PageShell>
    )
  }

  const statusEnabled = category.status === '1'

  return (
    <PageShell backFallbackHref="/agents" className="mx-auto w-full max-w-4xl space-y-5">
      <Link
        href="/agents"
        className="inline-flex items-center gap-1 text-body text-muted-foreground transition-colors hover:text-foreground"
      >
        <ArrowLeft className="h-4 w-4" />
        {t('back')}
      </Link>

      <Card>
        <CardContent className="space-y-4 p-4 min-[640px]:p-5">
          <div className="flex items-start gap-3">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-muted-soft">
              {category.icon ? (
                <span
                  className="font-[weight:inherit] text-display leading-none"
                  aria-hidden="true"
                >
                  {category.icon}
                </span>
              ) : (
                <Sparkles className="h-5 w-5 text-muted-foreground" aria-hidden="true" />
              )}
            </div>
            <div className="min-w-0 flex-1 space-y-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-display font-semibold tracking-tight">{category.name}</h1>
                <Badge variant={statusEnabled ? 'default' : 'secondary'}>
                  {t(statusEnabled ? 'status.enabled' : 'status.disabled')}
                </Badge>
                {category.isPaid ? <Badge variant="secondary">{t('paidCategory')}</Badge> : null}
              </div>
              {category.description ? (
                <p className="text-body leading-relaxed text-muted-foreground">
                  {category.description}
                </p>
              ) : null}
              <p className="text-label text-muted-foreground">
                {formatWithDateFormatter(category.createdAt, dateFmt)}
              </p>
            </div>
          </div>
        </CardContent>
      </Card>

      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="section-title">{t('agentsTitle')}</h2>
          <span className="text-body text-muted-foreground">
            {t('total', { count: agentsData?.total ?? 0 })}
          </span>
        </div>

        {agentsError ? (
          <ErrorState
            message={tc('loadFailed')}
            hint={toUserFriendlyMessage(agentsErrorObj)}
            onRetry={() => void refetchAgents()}
            retryLabel={tc('retry')}
          />
        ) : agentsData ? (
          agents.length === 0 ? (
            <div className="flex flex-col items-center justify-center gap-2 rounded-xl py-8">
              <Sparkles className="h-8 w-8 text-muted-foreground/40" />
              <p className="text-body text-muted-foreground">{t('emptyAgents')}</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-3 min-[640px]:grid-cols-2 min-[1024px]:grid-cols-3">
              {agents.map((agent: Agent) => (
                <Link key={agent.agentId} href={`/agents/${agent.agentId}`} className="group block">
                  <Card className="h-full transition-colors hover:bg-accent/40">
                    <CardContent className="p-3 min-[640px]:p-4">
                      <div className="flex items-start gap-3">
                        <Avatar
                          src={agent.avatar ?? undefined}
                          name={agent.name}
                          className="h-10 w-10 shrink-0"
                        />
                        <div className="min-w-0 flex-1 space-y-1">
                          <h3 className="line-clamp-2 text-body font-medium group-hover:text-primary">
                            {agent.name}
                          </h3>
                          <p className="line-clamp-2 text-label text-muted-foreground">
                            {agent.description ?? t('noDescription')}
                          </p>
                          <div className="flex items-center gap-2 pt-1">
                            <span
                              className={cn(
                                'text-label font-semibold',
                                agent.isFree
                                  ? 'text-emerald-600 dark:text-emerald-500'
                                  : 'text-primary',
                              )}
                            >
                              {agent.isFree ? t('free') : formatYuan(agent.price)}
                            </span>
                          </div>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                </Link>
              ))}
            </div>
          )
        ) : (
          <div className="flex items-center justify-center py-10 text-muted-foreground">
            <Loading iconOnly size="md" className="mr-2 h-4 w-4" />
            {t('loadingAgents')}
          </div>
        )}
        {!agentsError && total > AGENTS_PAGE_SIZE ? (
          <ListPager
            summary={tdt('paginationSummary', { total, page, pageCount: totalPages })}
            page={page}
            totalPages={totalPages}
            onPrev={() => setPage((p) => Math.max(1, p - 1))}
            onNext={() => setPage((p) => Math.min(totalPages, p + 1))}
            prevLabel={tdt('prevPageAriaLabel')}
            nextLabel={tdt('nextPageAriaLabel')}
          />
        ) : null}
      </div>
    </PageShell>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
