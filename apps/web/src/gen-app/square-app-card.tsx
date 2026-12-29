// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import Link from 'next/link'
import { Bookmark, Compass, Flag, Heart, Star, UserRound } from 'lucide-react'

import { cn } from '@/lib/utils'
import { Tooltip } from '@/components/feedback'
import type { GenAppSquareItem } from './types'
import { Button, StatusPill } from '@ihui/ui-react'

export interface SquareAppCardProps {
  item: GenAppSquareItem
  onFavorite: (item: GenAppSquareItem) => void
  onReport?: (item: GenAppSquareItem) => void
  showAuthor?: boolean
}

/**
 * 应用广场统一卡片。
 * 2026-12-26 页面治理：合并 /app-square 列表与作者主页各自维护的卡片实现，
 * 统一封面失败兜底、无 ownerId 时不生成空作者链接、收藏/举报无障碍标签。
 */
export function SquareAppCard({
  item,
  onFavorite,
  onReport,
  showAuthor = true,
}: SquareAppCardProps) {
  const [coverFailed, setCoverFailed] = React.useState(false)

  React.useEffect(() => {
    setCoverFailed(false)
  }, [item.id, item.cover])

  const showCover = Boolean(item.cover) && !coverFailed
  const tags = item.tags ?? []

  return (
    <article className="group ui-lift flex flex-col overflow-hidden rounded-lg border border-line-container bg-white shadow-elevation-sm">
      <Link href={`/s/${item.shortCode}`} className="block">
        <div className="relative h-32 overflow-hidden bg-gradient-to-br from-slate-800 via-slate-700 to-slate-900">
          {showCover && item.cover ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={item.cover}
              alt=""
              className="h-full w-full object-cover opacity-80 transition group-hover:scale-[1.03]"
              loading="lazy"
              onError={() => setCoverFailed(true)}
            />
          ) : (
            <div
              data-testid="square-card-cover-fallback"
              className="flex h-full items-center justify-center text-white/30"
            >
              <Compass className="h-10 w-10" />
            </div>
          )}
          {item.category && (
            <span className="absolute left-3 top-3 rounded-md bg-white/90 px-2 py-0.5 text-caption font-medium text-slate-700">
              {item.category}
            </span>
          )}
        </div>
      </Link>
      <div className="flex flex-1 flex-col p-4">
        <div className="flex items-start justify-between gap-2">
          <Link
            href={`/s/${item.shortCode}`}
            className="line-clamp-1 font-semibold text-slate-900 hover:text-[var(--gen-primary,#0f766e)]"
          >
            {item.name}
          </Link>
          <Tooltip content={item.favorited ? '取消收藏' : '收藏'}>
            <Button
              variant="bare"
              size="icon-2xs"
              type="button"
              onClick={() => onFavorite(item)}
              aria-label={item.favorited ? '取消收藏' : '收藏'}
              className={cn(
                'shrink-0 transition',
                item.favorited ? 'text-rose-500' : 'text-slate-300 hover:text-rose-400',
              )}
            >
              <Heart className={cn('h-4 w-4', item.favorited && 'fill-current')} />
            </Button>
          </Tooltip>
          {onReport && (
            <Tooltip content="举报应用">
              <Button
                variant="bare"
                size="icon-2xs"
                type="button"
                onClick={() => onReport(item)}
                aria-label="举报应用"
                className="shrink-0 text-slate-300 transition hover:text-amber-500"
              >
                <Flag className="h-4 w-4" />
              </Button>
            </Tooltip>
          )}
        </div>
        {item.shortDescription && (
          <p className="font-[weight:inherit] mt-2 line-clamp-2 text-body leading-6 text-slate-500">
            {item.shortDescription}
          </p>
        )}
        {tags.length > 0 && (
          <div className="mt-3 flex flex-wrap gap-1">
            {tags.slice(0, 3).map((tag) => (
              <StatusPill
                key={tag}
                className="rounded-md bg-slate-100 px-2 py-0.5 text-badge text-slate-500"
              >
                {tag}
              </StatusPill>
            ))}
          </div>
        )}
        <div
          className={cn(
            'mt-auto flex items-center justify-between pt-4 text-caption text-slate-400',
            !showAuthor && 'justify-end',
          )}
        >
          {showAuthor &&
            (item.ownerId ? (
              <Link
                href={`/app-square/authors/${encodeURIComponent(item.ownerId)}`}
                className="inline-flex items-center gap-1 hover:text-slate-700"
              >
                <UserRound className="h-3 w-3" />
                {item.ownerName || '作者'}
              </Link>
            ) : (
              <span className="inline-flex items-center gap-1">
                <UserRound className="h-3 w-3" />
                {item.ownerName || '作者'}
              </span>
            ))}
          <span className="inline-flex items-center gap-2">
            <span className="inline-flex items-center gap-0.5">
              <Star className="h-3 w-3" />
              {item.favoritesCount}
            </span>
            <span className="inline-flex items-center gap-0.5">
              <Bookmark className="h-3 w-3" />
              {item.submissionsCount}
            </span>
          </span>
        </div>
      </div>
    </article>
  )
}
