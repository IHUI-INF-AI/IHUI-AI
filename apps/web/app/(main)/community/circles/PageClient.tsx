// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import Link from 'next/link'
import { useQuery } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import { Circle, Loader2, Plus, Users } from 'lucide-react'

import { apiOrThrow } from '@/lib/api'
import { FeaturePageShell } from '@/components/layout'
import { Button, Card, CardContent } from '@ihui/ui-react'
import { Empty } from '@/components/common'
import { ErrorState } from '@/components/common/ErrorState'

interface CircleRow {
  id: string
  name: string
  description?: string
  coverImage?: string | null
  memberCount: number
  postCount: number
}
interface CirclesData {
  list: CircleRow[]
  total: number
  page: number
  pageSize: number
}

const PAGE_SIZE = 20

/** 圈子广场（Web 原生版，2026-12-20 收口）。 */
export default function CirclesPageClient() {
  const tCircles = useTranslations('circles')

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['circles', 1],
    queryFn: () => apiOrThrow<CirclesData>(`/api/circles?page=1&pageSize=${PAGE_SIZE}`),
  })

  const circles = data?.list ?? []

  return (
    <FeaturePageShell
      title={tCircles('title')}
      description={tCircles('subtitle')}
      icon={Circle}
      domain="edu"
      actions={
        <Button asChild>
          <Link href="/community/circles/post">
            <Plus className="h-4 w-4" />
            {tCircles('post.title')}
          </Link>
        </Button>
      }
    >
      {isLoading ? (
        <div className="flex items-center justify-center py-12 text-muted-foreground">
          <Loader2 className="mr-2 h-4 w-4 animate-spin" />
          {tCircles('loading')}
        </div>
      ) : error ? (
        <ErrorState
          message={(error as Error).message}
          onRetry={() => void refetch()}
        />
      ) : circles.length === 0 ? (
        <Empty icon={Circle} title={tCircles('empty')} />
      ) : (
        <div className="grid grid-cols-1 gap-3 min-[640px]:grid-cols-2 min-[1024px]:grid-cols-3">
          {circles.map((c) => (
            <Link key={c.id} href={`/community/circles/${c.id}`} className="group block">
              <Card className="h-full overflow-hidden transition-colors hover:bg-accent/40">
                <div
                  className="h-28 w-full bg-muted bg-cover bg-center"
                  style={
                    c.coverImage ? { backgroundImage: `url(${c.coverImage})` } : undefined
                  }
                  aria-hidden="true"
                />
                <CardContent className="space-y-2 p-4">
                  <h2 className="line-clamp-1 text-title font-semibold group-hover:text-primary">
                    {c.name}
                  </h2>
                  {c.description ? (
                    <p className="line-clamp-2 text-label text-muted-foreground">
                      {c.description}
                    </p>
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
      )}
    </FeaturePageShell>
  )
}