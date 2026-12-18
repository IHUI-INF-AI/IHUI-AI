// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// 应用广场：搜索、分类、推荐/排行/最新、收藏、作者主页。

'use client'

import * as React from 'react'
import Link from 'next/link'
import { useTranslations } from 'next-intl'
import {
  Bookmark,
  Compass,
  Flag,
  Flame,
  Heart,
  Loader2,
  Sparkles,
  Star,
  TrendingUp,
  UserRound,
} from 'lucide-react'

import { cn } from '@/lib/utils'
import { getSquare, reportSquareApp, toggleFavorite } from '@/gen-app/client'
import type { GenAppSquareItem, GenAppSquareList } from '@/gen-app/types'
import { AiAssistButton } from '@/components/ai/ai-assist'
import { Empty } from '@/components/common'
import { ErrorState } from '@/components/common/ErrorState'
import { usePrompt } from '@/hooks/use-confirm'
import { Button, SearchInput, SelectableChip } from '@ihui/ui-react'
import { toast } from 'sonner'

const SORTS = [
  { key: 'recommend', labelKey: 'sortRecommend', icon: Sparkles },
  { key: 'rank', labelKey: 'sortRank', icon: TrendingUp },
  { key: 'new', labelKey: 'sortNew', icon: Flame },
] as const

function AppCard({
  item,
  onFavorite,
  onReport,
}: {
  item: GenAppSquareItem
  onFavorite: (item: GenAppSquareItem) => void
  onReport: (item: GenAppSquareItem) => void
}) {
  const t = useTranslations('appSquare')
  return (
    <article className="group ui-lift flex flex-col overflow-hidden rounded-lg bg-white shadow-elevation-sm">
      <Link href={`/s/${item.shortCode}`} className="block">
        <div className="relative h-32 overflow-hidden bg-gradient-to-br from-slate-800 via-slate-700 to-slate-900">
          {item.cover ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={item.cover}
              alt=""
              className="h-full w-full object-cover opacity-80 transition group-hover:scale-[1.03]"
              loading="lazy"
            />
          ) : (
            <div className="flex h-full items-center justify-center text-white/30">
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
          <button
            type="button"
            onClick={() => onFavorite(item)}
            className={cn(
              'shrink-0 rounded-md p-1.5 transition',
              item.favorited ? 'text-rose-500' : 'text-slate-300 hover:text-rose-400',
            )}
            title={item.favorited ? t('unfavorite') : t('favorite')}
          >
            <Heart className={cn('h-4 w-4', item.favorited && 'fill-current')} />
          </button>
          <button
            type="button"
            onClick={() => onReport(item)}
            className="shrink-0 rounded-md p-1.5 text-slate-300 transition hover:text-amber-500"
            title={t('reportApp')}
          >
            <Flag className="h-4 w-4" />
          </button>
        </div>
        {item.shortDescription && (
          <p className="font-[weight:inherit] mt-2 line-clamp-2 text-body leading-6 text-slate-500">
            {item.shortDescription}
          </p>
        )}
        <div className="mt-3 flex flex-wrap gap-1">
          {item.tags.slice(0, 3).map((tag) => (
            <span
              key={tag}
              className="rounded-md bg-slate-100 px-2 py-0.5 text-badge text-slate-500"
            >
              {tag}
            </span>
          ))}
        </div>
        <div className="mt-auto flex items-center justify-between pt-4 text-caption text-slate-400">
          <Link
            href={`/app-square/authors/${item.ownerId ?? ''}`}
            className="inline-flex items-center gap-1 hover:text-slate-700"
          >
            <UserRound className="h-3 w-3" />
            {item.ownerName || t('author')}
          </Link>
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

export default function AppSquarePage() {
  const t = useTranslations('appSquare')
  const [data, setData] = React.useState<GenAppSquareList | null>(null)
  const [loading, setLoading] = React.useState(true)
  const [error, setError] = React.useState<string | null>(null)
  const [query, setQuery] = React.useState('')
  const [category, setCategory] = React.useState('')
  const [sort, setSort] = React.useState<'recommend' | 'rank' | 'new'>('recommend')
  const { prompt, PromptDialogRenderer } = usePrompt()

  const load = React.useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      setData(
        await getSquare({
          q: query || undefined,
          category: category || undefined,
          sort,
          pageSize: 48,
        }),
      )
    } catch (err) {
      setError(err instanceof Error ? err.message : t('loadFailed'))
    } finally {
      setLoading(false)
    }
  }, [category, query, sort, t])

  React.useEffect(() => {
    const timer = window.setTimeout(() => void load(), query ? 280 : 0)
    return () => window.clearTimeout(timer)
  }, [load, query])

  const favorite = async (item: GenAppSquareItem) => {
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
    } catch (err) {
      toast.error(err instanceof Error ? err.message : t('favoriteFailed'))
    }
  }

  const report = async (item: GenAppSquareItem) => {
    const reason = await prompt({
      title: t('reportTitle', { name: item.name }),
      description: t('reportDesc'),
      placeholder: t('reportPlaceholder'),
      confirmText: t('reportConfirm'),
    })
    if (!reason?.trim()) return
    try {
      await reportSquareApp(item.id, reason.trim())
      toast.success(t('reportSuccess'))
    } catch (err) {
      toast.error(err instanceof Error ? err.message : t('reportFailed'))
    }
  }

  const categories = data?.categories ?? []

  return (
    <div className="mx-auto max-w-7xl space-y-6 p-4 sm:p-6 lg:p-8">
      <PromptDialogRenderer />
      <header className="overflow-hidden rounded-2xl bg-gradient-to-br from-slate-900 via-slate-800 to-emerald-900 p-6 text-white shadow-elevation-sm sm:p-9">
        <div className="flex items-center gap-2 text-label font-medium text-emerald-200">
          <Compass className="h-4 w-4" />
          {t('heroEyebrow')}
        </div>
        <h1 className="mt-3 text-3xl font-bold tracking-tight sm:text-4xl">
          {t('heroTitle')}
        </h1>
        <p className="font-[weight:inherit] mt-2 max-w-2xl text-body leading-6 text-white/70">
          {t('heroDesc')}
        </p>
        <div className="mt-6 flex max-w-2xl items-center gap-2">
          <SearchInput
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder={t('searchPlaceholder')}
            onSubmit={() => void load()}
            wrapperClassName="min-w-0 flex-1"
          />
          <Button
            onClick={() => void load()}
            className="bg-slate-900 px-4 py-2 text-body font-medium text-white shadow-none hover:bg-slate-900/90 hover:text-white"
          >
            {t('search')}
          </Button>
        </div>
      </header>

      <div className="flex flex-wrap items-center gap-2">
        <div className="flex rounded-xl bg-white p-1">
          {SORTS.map((item) => {
            const Icon = item.icon
            return (
              <Button
                variant="bare"
                key={item.key}
                type="button"
                onClick={() => setSort(item.key)}
                className={cn(
                  'h-auto',
                  'inline-flex items-center gap-1 rounded-md px-3 py-1.5 text-label font-medium transition',
                  sort === item.key
                    ? 'bg-slate-900 text-white'
                    : 'text-slate-500 hover:bg-slate-50',
                )}
              >
                <Icon className="h-3.5 w-3.5" />
                {t(item.labelKey)}
              </Button>
            )
          })}
        </div>
        <SelectableChip
          variant="cta"
          selected={!category}
          onClick={() => setCategory('')}
          className="rounded-md text-label"
        >
          {t('all')}
        </SelectableChip>
        {categories.map((item) => (
          <SelectableChip
            key={item}
            variant="cta"
            selected={category === item}
            onClick={() => setCategory(item)}
            className="rounded-md text-label"
          >
            {item}
          </SelectableChip>
        ))}
        <span className="font-[weight:inherit] ml-auto text-label text-slate-400">
          {t('appCount', { count: data?.total ?? 0 })}
        </span>
      </div>

      {loading ? (
        <div className="font-[weight:inherit] flex items-center justify-center gap-2 py-20 text-body text-slate-500">
          <Loader2 className="h-5 w-5 animate-spin" />
          {t('loading')}
        </div>
      ) : error ? (
        <ErrorState
          message={t('loadError')}
          hint={error}
          onRetry={() => void load()}
          retryLabel={t('retry')}
        />
      ) : (data?.items.length ?? 0) === 0 ? (
        <Empty
          icon={Compass}
          title={t('emptyTitle')}
          description={t('emptyDesc')}
          action={<AiAssistButton ctx={{ channel: 'list', errorCode: 'app_square.empty' }} />}
        />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {data?.items.map((item) => (
            <AppCard key={item.id} item={item} onFavorite={favorite} onReport={report} />
          ))}
        </div>
      )}
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
