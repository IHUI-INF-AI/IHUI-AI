// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { Eye } from '@/components/icons/lucide-safe'
import Link from 'next/link'
import { useLocale, useTranslations } from 'next-intl'
import { Heart, MessageSquare } from 'lucide-react'
import { Loading, Card, CardContent } from '@ihui/ui-react'
import { toUserFriendlyMessage } from '@ihui/shared/utils'
import { Empty } from '@/components/common'
import { ErrorState } from '@/components/common/ErrorState'
import { excerptOf, formatCommunityDate, normalizeImages } from '../../_shared/format'
import { CommunityCover, CommunityPager } from '../../_shared/ui'
import type { CommunityPost } from '../../_shared/types'

export function CirclePostList({
  posts,
  isLoading,
  error,
  page,
  totalPages,
  onPageChange,
  onRetry,
}: {
  posts: CommunityPost[]
  isLoading: boolean
  error: unknown
  page: number
  totalPages: number
  onPageChange: (page: number) => void
  onRetry: () => void
}) {
  const t = useTranslations('circleDetail')
  const tCircles = useTranslations('circles')
  const tc = useTranslations('common')
  const locale = useLocale()
  return (
    <div className="space-y-3">
      <h2 className="section-title">{tCircles('postAction')}</h2>
      {isLoading ? (
        <div className="empty-state-center">
          <Loading iconOnly size="md" className="mr-2 h-4 w-4" />
          {tc('loading')}
        </div>
      ) : error ? (
        <ErrorState
          dense
          message={toUserFriendlyMessage(error)}
          onRetry={onRetry}
          retryLabel={tc('retry')}
        />
      ) : posts.length === 0 ? (
        <Empty icon={MessageSquare} title={t('emptyPosts')} />
      ) : (
        <>
          <div className="space-y-2">
            {posts.map((p: CommunityPost) => {
              const cover = normalizeImages(p.images)[0]
              return (
                <Link
                  key={p.id}
                  href={`/community/circles/posts/${p.id}`}
                  className="block rounded-lg bg-card transition-colors hover:bg-accent/40"
                >
                  <Card className="border-0 shadow-elevation-sm">
                    <CardContent className="flex gap-3 p-3 min-[640px]:p-4">
                      <div className="min-w-0 flex-1">
                        <p className="break-words text-body font-medium">{p.title}</p>
                        {p.content ? (
                          <p className="mt-1 line-clamp-2 text-label text-muted-foreground">
                            {excerptOf(p.content, 120)}
                          </p>
                        ) : null}
                        <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-label text-muted-foreground">
                          {p.authorName ? <span>{p.authorName}</span> : null}
                          <span>{formatCommunityDate(p.createdAt, locale)}</span>
                          <span className="flex items-center gap-0.5">
                            <MessageSquare className="h-3 w-3" aria-hidden="true" />
                            {p.replyCount ?? 0}
                          </span>
                          <span className="flex items-center gap-0.5">
                            <Heart className="h-3 w-3" aria-hidden="true" />
                            {p.likeCount ?? 0}
                          </span>
                          <span className="flex items-center gap-0.5">
                            <Eye className="h-3 w-3" aria-hidden="true" />
                            {p.viewCount ?? 0}
                          </span>
                        </div>
                      </div>
                      {cover ? (
                        <CommunityCover
                          src={cover}
                          alt={p.title}
                          className="h-20 w-20 shrink-0 rounded-md"
                          fallbackClassName="h-20 w-20 shrink-0 rounded-md"
                        />
                      ) : null}
                    </CardContent>
                  </Card>
                </Link>
              )
            })}
          </div>
          <CommunityPager
            page={page}
            totalPages={totalPages}
            onPageChange={onPageChange}
            labels={{
              prev: tc('prevPage'),
              next: tc('nextPage'),
              info: tc('pageOf', { page, total: totalPages }),
            }}
          />
        </>
      )}
    </div>
  )
}
