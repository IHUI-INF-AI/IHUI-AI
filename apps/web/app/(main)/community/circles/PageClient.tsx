// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import Link from 'next/link'
import { useQuery } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import { Circle, Loader2, Plus, Search, Users } from 'lucide-react'

import { FeaturePageShell } from '@/components/layout'
import { Button, Card, CardContent, Input } from '@ihui/ui-react'
import { Empty } from '@/components/common'
import { ErrorState } from '@/components/common/ErrorState'
import { toUserFriendlyMessage } from '@ihui/shared/utils'
import { resolveCircleCover } from '@ihui/shared/constants'
import { CIRCLE_GRID_PAGE_SIZE, fetchCircles } from '../_shared/api'
import { totalPagesOf } from '../_shared/format'
import { CommunityCover, CommunityPager } from '../_shared/ui'

/** 圈子广场（Web 原生版）：搜索、分页、已加入标识、创建入口。 */
export default function CirclesPageClient() {
  const tCircles = useTranslations('circles')
  const tc = useTranslations('common')

  const [searchInput, setSearchInput] = React.useState('')
  const [search, setSearch] = React.useState('')
  const [page, setPage] = React.useState(1)

  React.useEffect(() => {
    const timer = window.setTimeout(() => {
      setSearch(searchInput.trim())
      setPage(1)
    }, 300)
    return () => window.clearTimeout(timer)
  }, [searchInput])

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['circles', page, search],
    queryFn: () => fetchCircles({ page, pageSize: CIRCLE_GRID_PAGE_SIZE, search: search || undefined }),
    placeholderData: (prev) => prev,
  })

  const circles = data?.list ?? []
  const totalPages = totalPagesOf(data?.total ?? 0, CIRCLE_GRID_PAGE_SIZE)

  return (
    <FeaturePageShell
      title={tCircles('title')}
      description={tCircles('subtitle')}
      icon={Circle}
      domain="edu"
      actions={
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="outline" asChild>
            <Link href="/community/circles/create">
              <Plus className="h-4 w-4" aria-hidden="true" />
              {tCircles('create')}
            </Link>
          </Button>
          <Button asChild>
            <Link href="/community/circles/post">
              <Plus className="h-4 w-4" aria-hidden="true" />
              {tCircles('postAction')}
            </Link>
          </Button>
        </div>
      }
    >
      <div className="relative max-w-md">
        <Search
          className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
          aria-hidden="true"
        />
        <Input
          value={searchInput}
          onChange={(e) => setSearchInput(e.target.value)}
          placeholder={tCircles('searchPlaceholder')}
          className="pl-9"
          aria-label={tCircles('searchPlaceholder')}
        />
      </div>

      {isLoading ? (
        <div className="flex items-center justify-center py-12 text-muted-foreground">
          <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden="true" />
          {tCircles('loading')}
        </div>
      ) : error ? (
        <ErrorState
          message={toUserFriendlyMessage(error)}
          onRetry={() => void refetch()}
          retryLabel={tc('retry')}
        />
      ) : circles.length === 0 ? (
        <Empty icon={Circle} title={search ? tc('noResults') : tCircles('empty')} />
      ) : (
        <>
          <div className="grid grid-cols-1 gap-3 min-[640px]:grid-cols-2 min-[1024px]:grid-cols-3">
            {circles.map((c) => (
              <Link key={c.id} href={`/community/circles/${c.id}`} className="group block">
                <Card className="h-full overflow-hidden transition-colors hover:bg-accent/40">
                  <CommunityCover
                    src={resolveCircleCover(c.coverImage)}
                    alt={c.name}
                    className="h-28 w-full"
                    fallbackClassName="h-28 w-full"
                  />
                  <CardContent className="space-y-2 p-4">
                    <div className="flex items-start justify-between gap-2">
                      <h2 className="line-clamp-1 text-title font-semibold group-hover:text-primary">
                        {c.name}
                      </h2>
                      {c.isJoined ? (
                        <span className="shrink-0 rounded-md bg-emerald-500/10 px-1.5 py-0.5 text-label font-medium text-emerald-600">
                          {tCircles('joined')}
                        </span>
                      ) : null}
                    </div>
                    {c.description ? (
                      <p className="line-clamp-2 text-label text-muted-foreground">{c.description}</p>
                    ) : null}
                    <div className="flex flex-wrap items-center gap-3 pt-1 text-label text-muted-foreground">
                      <span className="inline-flex items-center gap-1">
                        <Users className="h-3.5 w-3.5" aria-hidden="true" />
                        {tCircles('memberCount', { count: c.memberCount })}
                      </span>
                      <span>{tCircles('postCount', { count: c.postCount })}</span>
                    </div>
                  </CardContent>
                </Card>
              </Link>
            ))}
          </div>
          <CommunityPager
            page={page}
            totalPages={totalPages}
            onPageChange={setPage}
            labels={{
              prev: tc('prevPage'),
              next: tc('nextPage'),
              info: tc('pageOf', { page, total: totalPages }),
            }}
          />
        </>
      )}
    </FeaturePageShell>
  )
}