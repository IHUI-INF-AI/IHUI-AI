'use client'

import { toFriendlyOr } from '@ihui/shared/utils/error-messages'
import { formatDateYmd } from '@/lib/format'

import { Empty, ListPager } from '@/components/common'
import { ErrorState } from '@/components/common/ErrorState'
// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import Link from 'next/link'
import Image from 'next/image'
import { useEffect, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useLocale, useTranslations } from 'next-intl'
import { ArrowLeft, Sparkles, Star } from 'lucide-react'

import { apiOrThrow } from '@/lib/api'
import { formatYuan } from '@/lib/display-currency'
import { Loading, Card, CardContent, StatusPill } from '@ihui/ui-react'
import { resolveAgentAvatarPath } from '@ihui/shared/constants'
import { cn } from '@/lib/utils'
import { AiAssistButton } from '@/components/ai/ai-assist'
import { Avatar } from '@/components/data/Avatar'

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

const PAGE_SIZE = 24

export default function FeaturedAgentsPage() {
  const locale = useLocale()
  const tc = useTranslations('common')
  const tdt = useTranslations('dataTable')
  const [page, setPage] = useState(1)

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['agents', 'featured', page],
    // 原请求 pageSize=200 会被后端单页上限 100 静默截断,改为正常分页拉取。
    queryFn: () =>
      apiOrThrow<AgentsData>(
        `/api/agents/list?status=published&page=${page}&pageSize=${PAGE_SIZE}`,
      ),
    placeholderData: (prev) => prev,
  })

  const agents = data?.list ?? []
  const total = data?.total ?? agents.length
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE))
  useEffect(() => {
    if (data && page > totalPages) setPage(totalPages)
  }, [data, page, totalPages])

  return (
    <div className="mx-auto w-full max-w-4xl space-y-4 px-4 py-4">
      <Link
        href="/agents"
        className="inline-flex items-center gap-1 text-body text-muted-foreground transition-colors hover:text-foreground"
      >
        <ArrowLeft className="h-4 w-4" />
        返回
      </Link>

      <div>
        <h1 className="flex items-center gap-2 page-title">
          <Star className="h-6 w-6 text-primary" />
          精选智能体
        </h1>
        <p className="page-subtitle">编辑推荐的优质智能体</p>
      </div>

      {isLoading ? (
        <div className="empty-state-center">
          <Loading iconOnly size="md" className="mr-2 h-5 w-5" />
          {tc('loading')}
        </div>
      ) : error ? (
        <ErrorState
          message={tc('loadFailed')}
          hint={toFriendlyOr(error, '')}
          onRetry={() => void refetch()}
          retryLabel={tc('retry')}
        />
      ) : agents.length === 0 ? (
        <Empty
          icon={Star}
          title="暂无精选智能体"
          action={<AiAssistButton ctx={{ channel: 'list', errorCode: 'agents.featured_empty' }} />}
          className="rounded-lg border border-line-container border-dashed"
        />
      ) : (
        <>
          <div className="grid grid-cols-1 gap-3 min-[640px]:grid-cols-2 min-[1024px]:grid-cols-3">
            {agents.map((agent) => (
              <Link key={agent.agentId} href={`/agents/${agent.agentId}`}>
                <Card className="overflow-hidden transition-colors hover:bg-accent/40">
                  <div className="relative h-24 w-full bg-muted">
                    {agent.cover ? (
                      <Image
                        fill
                        src={agent.cover}
                        alt={agent.name}
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <div className="flex h-full items-center justify-center">
                        <Sparkles className="h-8 w-8 text-muted-foreground/40" />
                      </div>
                    )}
                    <StatusPill className="absolute right-2 top-2 z-10 inline-flex items-center gap-1 rounded-md bg-amber-500/90 px-2 py-0.5 text-label font-medium text-white">
                      <Star className="h-3 w-3" />
                      精选
                    </StatusPill>
                  </div>
                  <CardContent className="min-[640px]:p-3 space-y-2 p-3">
                    <div className="flex items-start gap-2">
                      <Avatar
                        src={resolveAgentAvatarPath(agent.avatar)}
                        name={agent.name}
                        size="sm"
                        fallback={<Sparkles className="h-4 w-4 text-muted-foreground" />}
                      />
                      <h3 className="line-clamp-2 pt-1 text-body font-medium">{agent.name}</h3>
                    </div>
                    <p className="line-clamp-2 text-label text-muted-foreground">
                      {agent.description ?? '暂无描述'}
                    </p>
                    <div className="flex items-center justify-between text-label text-muted-foreground">
                      <span
                        className={cn(
                          'font-semibold',
                          agent.isFree ? 'text-emerald-600 dark:text-emerald-500' : 'text-primary',
                        )}
                      >
                        {agent.isFree ? '免费' : formatYuan(agent.price)}
                      </span>
                      <span>{formatDateYmd(agent.createdAt, locale)}</span>
                    </div>
                  </CardContent>
                </Card>
              </Link>
            ))}
          </div>
          {totalPages > 1 && (
            <ListPager
              summary={tdt('paginationSummary', { total, page, pageCount: totalPages })}
              page={page}
              totalPages={totalPages}
              onPrev={() => setPage((p) => Math.max(1, p - 1))}
              onNext={() => setPage((p) => Math.min(totalPages, p + 1))}
              prevLabel={tdt('prevPageAriaLabel')}
              nextLabel={tdt('nextPageAriaLabel')}
            />
          )}
        </>
      )}
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
