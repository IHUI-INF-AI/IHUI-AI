// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// 应用广场作者主页。

'use client'

import * as React from 'react'
import Link from 'next/link'
import { useParams } from 'next/navigation'
import { ArrowLeft, Heart, Loader2, UserRound } from 'lucide-react'

import { cn } from '@/lib/utils'
import { getSquareAuthor, toggleFavorite } from './client'
import type { GenAppSquareAuthor, GenAppSquareItem } from './types'

function AuthorAppCard({
  item,
  onToggleFavorite,
}: {
  item: GenAppSquareItem
  onToggleFavorite: (item: GenAppSquareItem) => void
}) {
  return (
    <article className="flex flex-col overflow-hidden rounded-lg border border-stroke-default bg-white shadow-elevation-sm">
      <Link
        href={`/s/${item.shortCode}`}
        className="block h-28 overflow-hidden bg-gradient-to-br from-slate-800 to-slate-900"
      >
        {item.cover ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={item.cover}
            alt=""
            className="h-full w-full object-cover opacity-80"
            loading="lazy"
          />
        ) : (
          <div className="flex h-full items-center justify-center text-white/30">应用</div>
        )}
      </Link>
      <div className="flex flex-1 flex-col p-4">
        <div className="flex items-start justify-between gap-2">
          <Link
            href={`/s/${item.shortCode}`}
            className="font-semibold text-slate-900 hover:text-emerald-700"
          >
            {item.name}
          </Link>
          <button
            type="button"
            onClick={() => onToggleFavorite(item)}
            className={cn(
              'shrink-0 rounded-md p-1.5 transition',
              item.favorited ? 'text-rose-500' : 'text-slate-300 hover:text-rose-400',
            )}
            title={item.favorited ? '取消收藏' : '收藏'}
          >
            <Heart className={cn('h-4 w-4', item.favorited && 'fill-current')} />
          </button>
        </div>
        {item.shortDescription && (
          <p className="font-[weight:inherit] mt-2 line-clamp-2 text-body text-slate-500">
            {item.shortDescription}
          </p>
        )}
        <div className="font-[weight:inherit] mt-3 text-label text-slate-400">
          {item.favoritesCount} 收藏 · {item.submissionsCount} 提交
        </div>
      </div>
    </article>
  )
}

export function AppSquareAuthorPage() {
  const params = useParams<{ userId?: string }>()
  const userId = typeof params?.userId === 'string' ? params.userId : ''
  const [data, setData] = React.useState<GenAppSquareAuthor | null>(null)
  const [loading, setLoading] = React.useState(true)
  const [error, setError] = React.useState<string | null>(null)

  React.useEffect(() => {
    if (!userId) return
    let cancelled = false
    setLoading(true)
    getSquareAuthor(userId)
      .then((result) => {
        if (!cancelled) setData(result)
      })
      .catch((err: unknown) => {
        if (!cancelled) setError(err instanceof Error ? err.message : '作者主页加载失败')
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [userId])

  const handleToggleFavorite = async (item: GenAppSquareItem) => {
    try {
      const result = await toggleFavorite(item.id)
      setData((current) =>
        current
          ? {
              ...current,
              items: current.items.map((entry) =>
                entry.id === item.id
                  ? { ...entry, favorited: result.favorited, favoritesCount: result.favoritesCount }
                  : entry,
              ),
            }
          : current,
      )
    } catch {
      // 收藏失败不打断浏览;列表态以服务端为准,下次进入回刷
    }
  }

  return (
    <div className="mx-auto max-w-6xl space-y-5 p-4 sm:p-6 lg:p-8">
      <Link
        href="/app-square"
        className="inline-flex items-center gap-1 text-label font-medium text-slate-500 hover:text-slate-900"
      >
        <ArrowLeft className="h-3.5 w-3.5" />
        生成应用广场
      </Link>
      {loading ? (
        <div className="font-[weight:inherit] flex items-center justify-center gap-2 py-20 text-body text-slate-500">
          <Loader2 className="h-5 w-5 animate-spin" />
          加载中…
        </div>
      ) : error ? (
        <div className="font-[weight:inherit] rounded-2xl border border-stroke-danger bg-rose-50 p-6 text-body text-rose-700">
          {error}
        </div>
      ) : data ? (
        <>
          <header className="flex items-center gap-4 rounded-2xl border border-stroke-default bg-white p-6">
            {data.user.avatar ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={data.user.avatar}
                alt={data.user.name || '应用作者头像'}
                className="h-16 w-16 rounded-2xl object-cover"
              />
            ) : (
              <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-slate-100 text-slate-500">
                <UserRound className="h-8 w-8" />
              </div>
            )}
            <div>
              <h1 className="text-heading font-bold text-slate-900">
                {data.user.name || '应用作者'}
              </h1>
              <p className="font-[weight:inherit] mt-1 text-body text-slate-500">
                {data.total} 个公开应用
              </p>
            </div>
          </header>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {data.items.map((item) => (
              <AuthorAppCard
                key={item.id}
                item={item}
                onToggleFavorite={(entry) => void handleToggleFavorite(entry)}
              />
            ))}
          </div>
        </>
      ) : null}
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
