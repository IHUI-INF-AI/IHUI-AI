// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { Eye } from '@/components/icons/lucide-safe'
import { useLocale, useTranslations } from 'next-intl'
import { Heart, MessageSquare, ThumbsUp } from 'lucide-react'
import { Button, Card, CardContent } from '@ihui/ui-react'
import { formatCommunityDate } from '../../../_shared/format'
import { CommunityCover } from '../../../_shared/ui'
import type { CommunityPost } from '../../../_shared/types'

export function CirclePostCard({
  post,
  images,
  liked,
  totalComments,
  likePending,
  onLike,
}: {
  post: CommunityPost
  images: string[]
  liked: boolean
  totalComments: number
  likePending: boolean
  onLike: () => void
}) {
  const t = useTranslations('circlePostDetail')
  const locale = useLocale()
  return (
    <Card>
      <CardContent className="space-y-3 p-4">
        <h1 className="text-heading font-semibold">{post.title}</h1>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-label text-muted-foreground">
          <span>
            {t('author')}: {post.authorName || t('anonymous')}
          </span>
          <span>{formatCommunityDate(post.createdAt, locale)}</span>
          <span className="flex items-center gap-1">
            <Eye className="h-3.5 w-3.5" aria-hidden="true" />
            {t('views', { count: post.viewCount ?? 0 })}
          </span>
        </div>
        {post.content ? <p className="whitespace-pre-wrap text-body">{post.content}</p> : null}
        {images.length > 0 ? (
          <div className="grid grid-cols-2 gap-2 min-[640px]:grid-cols-3">
            {images.map((src) => (
              <CommunityCover
                key={src}
                src={src}
                alt={post.title}
                className="aspect-square w-full rounded-md"
                fallbackClassName="aspect-square w-full rounded-md"
              />
            ))}
          </div>
        ) : null}
        <div className="flex flex-wrap items-center gap-3 pt-3">
          <Button
            variant={liked ? 'default' : 'outline'}
            size="sm"
            onClick={onLike}
            disabled={likePending}
            aria-pressed={liked}
          >
            <ThumbsUp className="mr-1.5 h-3.5 w-3.5" aria-hidden="true" />
            {liked ? t('liked') : t('like')}
            <span className="ml-1 opacity-80">{post.likeCount ?? 0}</span>
          </Button>
          <span className="flex items-center gap-1 text-label text-muted-foreground">
            <MessageSquare className="h-3.5 w-3.5" aria-hidden="true" />
            {t('replies', { count: totalComments })}
          </span>
          <span className="flex items-center gap-1 text-label text-muted-foreground">
            <Heart className="h-3.5 w-3.5" aria-hidden="true" />
            {t('likes', { count: post.likeCount ?? 0 })}
          </span>
        </div>
      </CardContent>
    </Card>
  )
}
