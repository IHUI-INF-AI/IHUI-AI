// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 商用须遵守 LICENSE（源码开放；生产使用与对外服务需商业授权）。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/* eslint-disable @next/next/no-img-element */
'use client'

import * as React from 'react'
import Link from 'next/link'
import { useInfiniteQuery, useQuery } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import {
  ArrowRight,
  CalendarDays,
  Loader2,
  MessageCircle,
  Plus,
  Search,
  UserRound,
} from 'lucide-react'

import { Button, Card, CardContent, Input } from '@ihui/ui-react'
import { BackButton } from '@/components/common'
import { apiFailureToError, toUserFriendlyMessage } from '@ihui/shared/utils'
import { getAgentCategories, getPlazaList, type PlazaItem } from '@ihui/api-client'
import { useAuthStore } from '@/stores/auth'

type StatusFilter = 'waiting' | 'developing' | 'completed' | 'mine'

const PAGE_SIZE = 20

const STATUS_TABS: ReadonlyArray<{ id: StatusFilter; labelKey: string }> = [
  { id: 'waiting', labelKey: 'statusWaiting' },
  { id: 'developing', labelKey: 'statusDeveloping' },
  { id: 'completed', labelKey: 'statusCompleted' },
  { id: 'mine', labelKey: 'statusMine' },
]

const CYCLE_UNIT_KEYS: Readonly<Record<string, string>> = {
  '0': 'unitDay',
  '1': 'unitWeek',
  '2': 'unitMonth',
  '3': 'unitYear',
  day: 'unitDay',
  week: 'unitWeek',
  month: 'unitMonth',
  year: 'unitYear',
}

function coverOf(item: PlazaItem): string | undefined {
  const rawImgs = item['imgs']
  if (typeof rawImgs === 'string' && rawImgs.trim()) {
    const first = rawImgs.split(',')[0]?.trim()
    if (first) return first
  }
  if (Array.isArray(rawImgs) && rawImgs.length > 0) {
    const first = String(rawImgs[0] ?? '').trim()
    if (first) return first
  }
  const rawCover = item['cover']
  if (typeof rawCover === 'string' && rawCover.trim()) return rawCover.trim()
  return undefined
}

function avatarText(name: string): string {
  const clean = name.trim()
  if (!clean) return '?'
  return clean.slice(0, 1).toUpperCase()
}

function formatDay(value?: string | null): string {
  if (!value) return '-'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return value.slice(0, 10)
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, '0')
  const d = String(date.getDate()).padStart(2, '0')
  return `${y}.${m}.${d}`
}

function formatPrice(value: number | string | null | undefined): string {
  const n = Number(value)
  if (!Number.isFinite(n) || n <= 0) return '0'
  return n.toLocaleString('zh-CN', { maximumFractionDigits: 2 })
}

function statusOf(item: PlazaItem): string {
  return String(item.taskStatus || item.status || '')
}

function statusTone(status: string): string {
  if (status === 'completed' || status === '2')
    return 'bg-emerald-500/10 text-emerald-600 border-emerald-500/20'
  if (status === 'developing' || status === '1')
    return 'bg-sky-500/10 text-sky-600 border-sky-500/20'
  return 'bg-amber-500/10 text-amber-600 border-amber-500/20'
}

export default function PlazaPageClient() {
  const t = useTranslations('plazaMarket')
  const user = useAuthStore((s) => s.user)
  const [status, setStatus] = React.useState<StatusFilter>('waiting')
  const [searchInput, setSearchInput] = React.useState('')
  const [search, setSearch] = React.useState('')
  const [selectedCategory, setSelectedCategory] = React.useState('')

  const categoriesQuery = useQuery({
    queryKey: ['plaza-agent-categories'],
    queryFn: async () => {
      const res = await getAgentCategories()
      if (!res.success) throw apiFailureToError(res)
      return res.data.agentCategory ?? []
    },
    staleTime: 10 * 60 * 1000,
    retry: false,
  })

  const listQuery = useInfiniteQuery({
    queryKey: ['plaza-market', status, search, selectedCategory, user?.id],
    initialPageParam: 1,
    queryFn: async ({ pageParam }) => {
      const isMyTask = status === 'mine'
      const res = await getPlazaList({
        page: pageParam,
        pageSize: PAGE_SIZE,
        taskStatus: isMyTask ? undefined : status,
        search: search.trim() || undefined,
        creator: isMyTask && user?.id ? String(user.id) : undefined,
        categories: selectedCategory ? [selectedCategory] : undefined,
      })
      if (!res.success) throw apiFailureToError(res)
      return res.data
    },
    getNextPageParam: (lastPage, allPages) => {
      const loaded = allPages.reduce((sum, page) => sum + page.list.length, 0)
      return loaded < lastPage.total ? allPages.length + 1 : undefined
    },
    enabled: status !== 'mine' || Boolean(user?.id),
    retry: false,
  })

  const items = React.useMemo(
    () => (listQuery.data?.pages ?? []).flatMap((page) => page.list),
    [listQuery.data],
  )
  const errorText = listQuery.error ? toUserFriendlyMessage(listQuery.error) || t('loadFailed') : ''

  const onSubmitSearch = (event: React.FormEvent) => {
    event.preventDefault()
    setSearch(searchInput.trim())
  }

  const selectStatus = (next: StatusFilter) => {
    setStatus(next)
  }

  const categories = React.useMemo(() => {
    if (categoriesQuery.data?.length) {
      return categoriesQuery.data.filter((category) => category.id)
    }
    if (!categoriesQuery.isError && !categoriesQuery.isSuccess) return []
    return [
      { id: 'tech', name: t('trackTech') },
      { id: 'design', name: t('trackDesign') },
      { id: 'market', name: t('trackMarket') },
      { id: 'operation', name: t('trackOperation') },
    ]
  }, [categoriesQuery.data, categoriesQuery.isError, categoriesQuery.isSuccess, t])

  return (
    <div className="mx-auto w-full max-w-6xl space-y-5 px-4 py-4">
      <div className="flex items-center justify-between gap-3">
        <BackButton />
        <div className="flex items-center gap-2">
          <Link
            href="/circles"
            className="hidden ui-control rounded-md px-2.5 py-1.5 text-body text-muted-foreground transition-colors hover:bg-secondary/60 hover:text-foreground sm:inline-flex"
          >
            {t('circles')}
          </Link>
          <Link
            href="/asks"
            className="hidden ui-control rounded-md px-2.5 py-1.5 text-body text-muted-foreground transition-colors hover:bg-secondary/60 hover:text-foreground sm:inline-flex"
          >
            {t('asks')}
          </Link>
          <Button asChild size="sm">
            <Link href="/plaza/new">
              <Plus className="mr-1.5 h-4 w-4" />
              {t('publish')}
            </Link>
          </Button>
        </div>
      </div>

      <header className="space-y-1">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div>
            <h1 className="text-heading font-semibold text-foreground">{t('title')}</h1>
            <p className="mt-1 text-body text-muted-foreground">{t('subtitle')}</p>
          </div>
        </div>
      </header>

      <div className="flex flex-wrap items-center gap-2">
        {STATUS_TABS.map((tab) => {
          const active = status === tab.id
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => selectStatus(tab.id)}
              className={[
                'ui-control rounded-full border px-3 py-1.5 text-body transition-colors',
                active
                  ? 'border-primary bg-primary text-primary-foreground'
                  : 'border-border bg-card text-muted-foreground hover:bg-secondary/60 hover:text-foreground',
              ].join(' ')}
              aria-pressed={active}
            >
              {t(tab.labelKey)}
            </button>
          )
        })}
      </div>

      {categories.length > 0 ? (
        <div className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1">
          <button
            type="button"
            onClick={() => setSelectedCategory('')}
            className={[
              'ui-control shrink-0 rounded-full border px-3 py-1 text-caption transition-colors',
              selectedCategory === ''
                ? 'border-primary/40 bg-primary/10 text-primary'
                : 'border-border bg-card text-muted-foreground hover:bg-secondary/60',
            ].join(' ')}
          >
            {t('trackAll')}
          </button>
          {categories.map((category) => {
            const active = selectedCategory === category.id
            return (
              <button
                key={category.id}
                type="button"
                onClick={() => setSelectedCategory(active ? '' : category.id)}
                className={[
                  'ui-control shrink-0 rounded-full border px-3 py-1 text-caption transition-colors',
                  active
                    ? 'border-primary/40 bg-primary/10 text-primary'
                    : 'border-border bg-card text-muted-foreground hover:bg-secondary/60',
                ].join(' ')}
              >
                {category.name}
              </button>
            )
          })}
        </div>
      ) : null}

      <form onSubmit={onSubmitSearch} className="flex items-center gap-2">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={searchInput}
            onChange={(event) => setSearchInput(event.target.value)}
            placeholder={t('searchPlaceholder')}
            className="pl-9"
            aria-label={t('searchPlaceholder')}
          />
        </div>
        <Button type="submit" variant="outline" size="sm">
          {t('search')}
        </Button>
      </form>

      {status === 'mine' && !user ? (
        <Card>
          <CardContent className="flex flex-col items-center gap-3 p-4 min-[640px]:p-8 text-center">
            <p className="text-body text-muted-foreground">{t('loginRequired')}</p>
            <Button asChild size="sm">
              <Link href="/login">{t('login')}</Link>
            </Button>
          </CardContent>
        </Card>
      ) : listQuery.isLoading ? (
        <div className="flex min-h-40 items-center justify-center">
          <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
        </div>
      ) : listQuery.isError ? (
        <Card>
          <CardContent className="flex flex-col items-center gap-3 p-4 min-[640px]:p-8 text-center">
            <p className="text-body text-muted-foreground">{errorText}</p>
            <Button variant="outline" size="sm" onClick={() => void listQuery.refetch()}>
              {t('retry')}
            </Button>
          </CardContent>
        </Card>
      ) : items.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center gap-2 p-4 min-[640px]:p-10 text-center">
            <p className="text-body font-medium text-foreground">
              {status === 'mine' ? t('emptyMine') : t('empty')}
            </p>
            {status === 'mine' ? (
              <Button asChild size="sm" variant="outline">
                <Link href="/plaza/new">{t('publish')}</Link>
              </Button>
            ) : null}
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {items.map((item) => (
            <PlazaCard key={String(item.id)} item={item} />
          ))}
        </div>
      )}

      {listQuery.hasNextPage ? (
        <div className="flex justify-center">
          <Button
            variant="outline"
            size="sm"
            disabled={listQuery.isFetchingNextPage}
            onClick={() => void listQuery.fetchNextPage()}
          >
            {listQuery.isFetchingNextPage ? (
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            ) : null}
            {t('loadMore')}
          </Button>
        </div>
      ) : items.length > 0 ? (
        <p className="text-center text-caption text-muted-foreground">{t('noMore')}</p>
      ) : null}
    </div>
  )
}

function PlazaCard({ item }: { item: PlazaItem }) {
  const t = useTranslations('plazaMarket')
  const [coverFailed, setCoverFailed] = React.useState(false)
  const cover = coverOf(item)
  const status = statusOf(item)
  const author = (item.creator || '').trim() || t('anonymous')
  const cycleUnitKey = CYCLE_UNIT_KEYS[String(item.cycleUnit ?? '')] ?? ''
  const cycle = item.cycle ? `${item.cycle}${cycleUnitKey ? t(cycleUnitKey) : ''}` : ''
  const statusLabel =
    status === 'completed' || status === '2'
      ? t('statusCompleted')
      : status === 'developing' || status === '1'
        ? t('statusDeveloping')
        : t('statusWaiting')

  return (
    <Card className="group flex h-full flex-col overflow-hidden transition-shadow hover:shadow-elevation-md">
      <Link href={`/plaza/${item.id}`} className="flex h-full flex-col">
        {cover && !coverFailed ? (
          <div className="aspect-video w-full overflow-hidden bg-secondary/40">
            <img
              src={cover}
              alt={item.title}
              loading="lazy"
              onError={() => setCoverFailed(true)}
              className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.02]"
            />
          </div>
        ) : null}
        <CardContent className="flex flex-1 flex-col gap-2 p-4">
          <div className="flex items-start justify-between gap-3">
            <h2 className="line-clamp-2 text-lg font-medium text-foreground">{item.title}</h2>
            <span
              className={[
                'shrink-0 rounded-full border px-2 py-0.5 text-caption',
                statusTone(status),
              ].join(' ')}
            >
              {statusLabel}
            </span>
          </div>
          {item.description ? (
            <p className="line-clamp-3 text-body text-muted-foreground">{item.description}</p>
          ) : null}

          <div className="mt-auto space-y-1.5 pt-1 text-caption text-muted-foreground">
            <div className="flex items-center gap-1.5">
              <CalendarDays className="h-3.5 w-3.5" />
              <span>
                {formatDay(item.createdAt)} - {formatDay(item.closingTime)}
              </span>
            </div>
            {cycle ? <div className="pl-5">{`${t('cycle')}: ${cycle}`}</div> : null}
            <div className="flex items-center gap-1.5">
              <UserRound className="h-3.5 w-3.5" />
              <div className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-secondary text-xs text-foreground">
                {avatarText(author)}
              </div>
              <span className="truncate">{author}</span>
            </div>
          </div>

          <div className="flex items-center justify-between gap-2 border-t border-border pt-2">
            <span className="inline-flex items-baseline gap-0.5 text-body font-semibold text-foreground">
              <span className="text-caption text-muted-foreground">￥</span>
              {formatPrice(item.lowestPrice)}-{formatPrice(item.peakPrice)}
            </span>
            {status === 'completed' || status === '2' ? (
              <span className="text-caption text-emerald-600">{t('statusCompleted')}</span>
            ) : status === 'developing' || status === '1' ? (
              <span className="text-caption text-sky-600">{t('statusDeveloping')}</span>
            ) : (
              <span className="inline-flex items-center gap-1 rounded-full bg-primary/10 px-2 py-0.5 text-caption text-primary">
                <MessageCircle className="h-3 w-3" />
                {t('chat')}
              </span>
            )}
          </div>

          <span className="inline-flex items-center gap-1 text-caption text-primary opacity-0 transition-opacity group-hover:opacity-100">
            {t('viewDetail')}
            <ArrowRight className="h-3 w-3" />
          </span>
        </CardContent>
      </Link>
    </Card>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
