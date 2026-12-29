// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
// 应用广场：搜索、分类、推荐/排行/最新、收藏、作者主页、分页加载。

'use client'

import { Flame } from '@/components/icons/lucide-safe'
import { toFriendlyOr } from '@ihui/shared/utils/error-messages'
import * as React from 'react'
import Link from 'next/link'
import { useTranslations } from 'next-intl'
import { Compass, Sparkles, TrendingUp } from 'lucide-react'

import { cn } from '@/lib/utils'
import { getSquare, reportSquareApp, toggleFavorite } from '@/gen-app/client'
import type { GenAppSquareItem } from '@/gen-app/types'
import { SquareAppCard } from '@/gen-app/square-app-card'
import { AiAssistButton } from '@/components/ai/ai-assist'
import { usePrompt } from '@/hooks/use-confirm'
import { Loading, Button, SelectableChip } from '@ihui/ui-react'
import { SearchInput } from '@ihui/ui-react/search-input'
import { toast } from '@/components/common/Toaster'

const PAGE_SIZE = 48

const SORTS = [
  { key: 'recommend', labelKey: 'sortRecommend', icon: Sparkles },
  { key: 'rank', labelKey: 'sortRank', icon: TrendingUp },
  { key: 'new', labelKey: 'sortNew', icon: Flame },
] as const

export default function AppSquarePage() {
  // 2026-12-24 全站页面体检:与应用广场互通的「我的应用」入口文案复用 nav 词条。
  const tn = useTranslations('nav')
  const t = useTranslations('appSquare')
  const [items, setItems] = React.useState<GenAppSquareItem[]>([])
  const [total, setTotal] = React.useState(0)
  const [categories, setCategories] = React.useState<string[]>([])
  const [page, setPage] = React.useState(1)
  const [loading, setLoading] = React.useState(true)
  const [loadingMore, setLoadingMore] = React.useState(false)
  const [error, setError] = React.useState<string | null>(null)
  const [query, setQuery] = React.useState('')
  const [category, setCategory] = React.useState('')
  const [sort, setSort] = React.useState<'recommend' | 'rank' | 'new'>('recommend')
  const requestSeq = React.useRef(0)
  const { prompt, PromptDialogRenderer } = usePrompt()

  const load = React.useCallback(
    async (targetPage: number) => {
      const seq = ++requestSeq.current
      if (targetPage <= 1) {
        setLoading(true)
        setError(null)
      } else {
        setLoadingMore(true)
      }
      try {
        const result = await getSquare({
          q: query || undefined,
          category: category || undefined,
          sort,
          page: targetPage,
          pageSize: PAGE_SIZE,
        })
        if (seq !== requestSeq.current) return
        setPage(result.page || targetPage)
        setTotal(result.total)
        if (result.categories) setCategories(result.categories)
        setItems((current) => {
          if (targetPage <= 1) return result.items
          const next = [...current]
          for (const entry of result.items) {
            if (!next.some((item) => item.id === entry.id)) next.push(entry)
          }
          return next
        })
      } catch (err) {
        if (seq !== requestSeq.current) return
        if (targetPage <= 1) setError(toFriendlyOr(err, t('loadFailed')))
        else toast.error(toFriendlyOr(err, t('loadMoreFailed')))
      } finally {
        if (seq === requestSeq.current) {
          setLoading(false)
          setLoadingMore(false)
        }
      }
    },
    [category, query, sort, t],
  )

  React.useEffect(() => {
    const timer = window.setTimeout(() => void load(1), query ? 280 : 0)
    return () => window.clearTimeout(timer)
  }, [load, query])

  const favorite = async (item: GenAppSquareItem) => {
    try {
      const result = await toggleFavorite(item.id)
      setItems((current) =>
        current.map((entry) =>
          entry.id === item.id
            ? { ...entry, favorited: result.favorited, favoritesCount: result.favoritesCount }
            : entry,
        ),
      )
    } catch (err) {
      toast.error(toFriendlyOr(err, t('favoriteFailed')))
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
      toast.error(toFriendlyOr(err, t('reportFailed')))
    }
  }

  const hasMore = items.length < total

  return (
    <div className="mx-auto max-w-7xl space-y-6 p-4 sm:p-6 lg:p-8">
      <PromptDialogRenderer />
      <header className="overflow-hidden rounded-2xl bg-gradient-to-br from-slate-900 via-slate-800 to-emerald-900 p-6 text-white shadow-elevation-sm sm:p-9">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-label font-medium text-emerald-200">
            <Compass className="h-4 w-4" />
            {t('badgeTitle')}
          </div>
          <Link
            href="/apps"
            className="inline-flex shrink-0 items-center rounded-lg border border-line-inverse bg-white/10 px-3 py-1.5 text-label font-medium text-white transition hover:bg-white/20"
          >
            {tn('myApps')}
          </Link>
        </div>
        <h1 className="mt-3 text-3xl font-bold tracking-tight sm:text-4xl">{t('heroTitle')}</h1>
        <p className="font-[weight:inherit] mt-2 max-w-2xl text-body leading-6 text-white/70">
          {t('heroDesc')}
        </p>
        <div className="mt-6 flex max-w-2xl items-center gap-2">
          <SearchInput
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder={t('searchPlaceholder')}
            onSubmit={() => void load(1)}
            wrapperClassName="min-w-0 flex-1"
          />
          <Button
            onClick={() => void load(1)}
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
          {t('appCount', { total })}
        </span>
      </div>

      {loading ? (
        <div className="font-[weight:inherit] flex items-center justify-center gap-2 py-[calc(var(--spacing-6xl)_+_var(--spacing-lg))] text-body text-slate-500">
          <Loading iconOnly size="md" className="h-5 w-5" />
          {t('loadingSquare')}
        </div>
      ) : error ? (
        <div className="font-[weight:inherit] rounded-2xl border border-line-danger bg-rose-50 p-6 text-body text-rose-700">
          <p>{error}</p>
          <Button variant="outline" className="mt-3" onClick={() => void load(1)}>
            {t('reload')}
          </Button>
        </div>
      ) : items.length === 0 ? (
        <div className="font-[weight:inherit] rounded-2xl bg-white py-[calc(var(--spacing-6xl)_+_var(--spacing-lg))] text-center text-body text-slate-500">
          <p>{t('empty')}</p>
          <div className="mt-3 flex justify-center">
            <AiAssistButton ctx={{ channel: 'list', errorCode: 'app_square.empty' }} />
          </div>
        </div>
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {items.map((item) => (
              <SquareAppCard key={item.id} item={item} onFavorite={favorite} onReport={report} />
            ))}
          </div>
          {hasMore && (
            <div className="flex justify-center pt-2">
              <Button
                variant="outline"
                disabled={loadingMore}
                onClick={() => void load(page + 1)}
                className="inline-flex items-center gap-2"
              >
                {loadingMore && <Loading iconOnly size="md" className="h-4 w-4" />}
                {loadingMore ? t('loadingMore') : t('loadMore')}
              </Button>
            </div>
          )}
        </>
      )}
    </div>
  )
}
