// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { useIsFetching, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import { Archive, ArrowUp, Bell, CheckCheck, RefreshCw, RotateCcw } from 'lucide-react'
import { getUnreadCount, markAllNotificationsRead } from '@ihui/api-client'
import type { NotificationPartition } from '@ihui/types'
import { Loading, Button, SearchInput } from '@ihui/ui-react'
import { formatUnreadBadgeText } from '@ihui/shared/ui/unread-badge-spec'
import { cn } from '@/lib/utils'
import { AuthGatePrompt, PageShell } from '@/components/common'
import { useAuthGate } from '@/hooks/use-auth-gate'
import { useDebounce } from '@/hooks/use-debounce'
import {
  NotificationFeed,
  type NotificationTabType,
  type NotificationView,
} from '@/components/business/NotificationFeed'

const TABS: {
  value: 'all' | NotificationTabType
  labelKey: 'all' | 'system' | 'order' | 'project' | 'comment' | 'follow'
}[] = [
  { value: 'all', labelKey: 'all' },
  { value: 'follow', labelKey: 'follow' },
  { value: 'system', labelKey: 'system' },
  { value: 'order', labelKey: 'order' },
  { value: 'project', labelKey: 'project' },
  { value: 'comment', labelKey: 'comment' },
]

const TAB_KEY: Record<string, string> = {
  all: 'tab.all',
  follow: 'tab.follow',
  system: 'tab.system',
  order: 'tab.order',
  project: 'tab.project',
  comment: 'tab.comment',
}

async function unwrap<T>(p: Promise<{ success: boolean; data?: T; error?: string }>): Promise<T> {
  const r = await p
  if (!r.success) throw new Error(r.error)
  return r.data as T
}

const VALID_TABS = new Set(['all', 'follow', 'system', 'order', 'project', 'comment'])

/** 在内部滚动容器(main)中查找最近的纵向滚动祖先,供回到顶部复用。 */
function findScrollParent(start: HTMLElement | null): HTMLElement | null {
  let el = start?.parentElement ?? null
  while (el) {
    const overflowY = window.getComputedStyle(el).overflowY
    if (overflowY === 'auto' || overflowY === 'scroll') return el
    el = el.parentElement
  }
  return (document.scrollingElement as HTMLElement | null) ?? null
}

export default function NotificationsPage() {
  const t = useTranslations('user.notifications')
  const tc = useTranslations('common')
  const qc = useQueryClient()
  const [tab, setTab] = React.useState<'all' | NotificationTabType>('all')
  const [view, setView] = React.useState<NotificationView>('list')
  const [partition, setPartition] = React.useState<NotificationPartition>('active')
  const [unreadOnly, setUnreadOnly] = React.useState(false)
  const [searchInput, setSearchInput] = React.useState('')
  const [q, setQ] = React.useState('')
  const debouncedSearch = useDebounce(searchInput.trim().slice(0, 100), 300)
  const [readAllFailed, setReadAllFailed] = React.useState(false)
  const [filtersReady, setFiltersReady] = React.useState(false)
  const [showBackTop, setShowBackTop] = React.useState(false)
  const rootRef = React.useRef<HTMLDivElement>(null)

  // URL → 初始筛选态:刷新/收藏/分享链接后仍保留当前分类、视图、分区与只看未读。
  React.useEffect(function readFiltersFromUrl() {
    const sp = new URLSearchParams(window.location.search)
    const urlTab = sp.get('tab')
    if (urlTab && VALID_TABS.has(urlTab)) setTab(urlTab as 'all' | NotificationTabType)
    if (sp.get('view') === 'timeline') setView('timeline')
    else if (sp.get('view') === 'list') setView('list')
    if (sp.get('partition') === 'archived') setPartition('archived')
    else if (sp.get('partition') === 'active') setPartition('active')
    if (sp.get('unread') === '1') setUnreadOnly(true)
    const urlQ = (sp.get('q') ?? '').trim().slice(0, 100)
    if (urlQ) {
      setSearchInput(urlQ)
      setQ(urlQ)
    }
    setFiltersReady(true)
  }, [])

  // 输入即搜但防抖 300ms:复用共享 useDebounce,不在页面里再手写定时器。
  // 清空/重置筛选时 searchInput 与 q 已同时归零,这里跳过滞后一拍的空防抖值。
  React.useEffect(
    function commitDebouncedSearch() {
      if (searchInput.trim().slice(0, 100) === q) return
      if (debouncedSearch !== q) setQ(debouncedSearch)
    },
    [debouncedSearch, q, searchInput],
  )

  // 筛选态 → URL:默认态不写多余参数,保持链接干净;其余就地 replaceState 不堆历史记录。
  React.useEffect(
    function syncFiltersToUrl() {
      if (!filtersReady) return
      const sp = new URLSearchParams(window.location.search)
      const values: Record<string, string | null> = {
        tab: tab === 'all' ? null : tab,
        view: view === 'list' ? null : view,
        partition: partition === 'active' ? null : partition,
        unread: unreadOnly ? '1' : null,
        q: q || null,
      }
      for (const [key, value] of Object.entries(values)) {
        if (value === null) sp.delete(key)
        else sp.set(key, value)
      }
      const qs = sp.toString()
      try {
        window.history.replaceState(
          null,
          '',
          `${window.location.pathname}${qs ? `?${qs}` : ''}${window.location.hash}`,
        )
      } catch {
        // 内嵌 WebView 等环境可能禁止改写地址栏,筛选本身照常工作。
      }
    },
    [tab, view, partition, unreadOnly, q, filtersReady],
  )

  // 记录内部滚动容器的滚动位置,决定是否显示「回到顶部」。
  React.useEffect(function watchScrollForBackTop() {
    const scroller = findScrollParent(rootRef.current)
    if (!scroller) return
    const onScroll = () => setShowBackTop(scroller.scrollTop > 420)
    onScroll()
    scroller.addEventListener('scroll', onScroll, { passive: true })
    window.addEventListener('resize', onScroll)
    return () => {
      scroller.removeEventListener('scroll', onScroll)
      window.removeEventListener('resize', onScroll)
    }
  }, [])

  // 2026-09-30 登录态门:未登录不发注定 401 的请求
  const { ready, allow } = useAuthGate()

  // 红点只数"未归档且未读"(与后端 countUnread 同口径):隐藏一条动态后角标必须随之退掉,
  // 否则"隐藏"只挪走了列表里的一行,该消失的红点还亮着。
  const { data: unreadData } = useQuery({
    queryKey: ['notifications', 'unread-count'],
    queryFn: () => unwrap(getUnreadCount()),
    enabled: allow,
  })

  const readAllMut = useMutation({
    mutationFn: () => unwrap(markAllNotificationsRead()),
    onSuccess: () => {
      setReadAllFailed(false)
      qc.invalidateQueries({ queryKey: ['notifications'] })
    },
    onError: () => setReadAllFailed(true),
  })

  const unread = unreadData?.count ?? 0
  const refreshing = useIsFetching({ queryKey: ['notifications'] }) > 0
  const hasActiveFilter =
    tab !== 'all' || view !== 'list' || partition !== 'active' || unreadOnly || q !== ''

  const resetFilters = () => {
    setTab('all')
    setView('list')
    setPartition('active')
    setUnreadOnly(false)
    setSearchInput('')
    setQ('')
  }

  const scrollToTop = () => {
    const scroller = findScrollParent(rootRef.current)
    if (scroller) scroller.scrollTop = 0
    else window.scrollTo(0, 0)
  }

  return (
    <PageShell className="mx-auto w-full max-w-5xl space-y-3">
      <div ref={rootRef} className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1">
          <h1 className="flex min-w-0 items-center gap-2 page-title">
            <Bell className="h-6 w-6 shrink-0 text-primary" />
            <span className="truncate">{t('title')}</span>
          </h1>
          {allow && (
            <p className="whitespace-nowrap text-body tabular-nums text-muted-foreground">
              {unread > 0
                ? t('unreadCount', { count: formatUnreadBadgeText(unread) })
                : t('allRead')}
            </p>
          )}
        </div>
        {allow && (
          <div className="flex shrink-0 items-center gap-1.5">
            <Button
              variant="ghost"
              size="icon-sm"
              onClick={() => void qc.invalidateQueries({ queryKey: ['notifications'] })}
              disabled={refreshing}
              aria-label={t('refresh')}
            >
              <RefreshCw className={cn(refreshing && 'animate-spin')} />
            </Button>
            <Button
              variant={unreadOnly ? 'default' : 'outline'}
              size="sm"
              aria-pressed={unreadOnly}
              onClick={() => setUnreadOnly((v) => !v)}
              className="shrink-0 whitespace-nowrap"
            >
              <span
                className={cn(
                  'h-2 w-2 shrink-0 rounded-full transition-colors',
                  unreadOnly ? 'bg-primary-foreground' : 'bg-muted-foreground/40',
                )}
              />
              {t('unreadOnly')}
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => readAllMut.mutate()}
              disabled={unread === 0 || readAllMut.isPending}
              className="shrink-0 whitespace-nowrap"
            >
              {readAllMut.isPending ? (
                <Loading iconOnly size="md" className="mr-1.5 h-4 w-4 shrink-0" />
              ) : (
                <CheckCheck className="mr-1.5 h-4 w-4 shrink-0" />
              )}
              {t('markAllRead')}
            </Button>
          </div>
        )}
      </div>
      {readAllFailed && <p className="text-label text-destructive">{t('markAllReadFailed')}</p>}

      {allow && (
        <div className="flex flex-wrap items-center gap-1.5">
          <SearchInput
            data-testid="notification-search"
            value={searchInput}
            onChange={(event) => {
              const value = event.target.value
              setSearchInput(value)
              if (!value.trim()) setQ('')
            }}
            placeholder={t('searchPlaceholder')}
            aria-label={t('searchPlaceholder')}
            clearAriaLabel={tc('clear')}
            clearTestId="notification-search-clear"
            maxLength={100}
            wrapperClassName="w-full sm:w-72"
          />
          {/* D195 分区开关:动态流 ↔ 已归档。归档不是删除,撤销入口必须和入口常驻在同一个门面上。 */}
          <div className="flex shrink-0 flex-nowrap gap-0.5 rounded-lg border bg-muted/30 p-0.5">
            {(['active', 'archived'] as const).map((p) => (
              <Button
                variant="bare"
                key={p}
                type="button"
                aria-pressed={partition === p}
                onClick={() => setPartition(p)}
                className={cn(
                  'inline-flex shrink-0 items-center whitespace-nowrap rounded-md px-2.5 py-1 text-body font-medium transition-colors',
                  partition === p
                    ? 'bg-background text-foreground shadow-elevation-sm'
                    : 'text-muted-foreground hover:text-foreground',
                )}
              >
                {p === 'archived' && <Archive className="mr-1.5 h-4 w-4 shrink-0" />}
                <span>{p === 'archived' ? t('archived') : t('viewActive')}</span>
              </Button>
            ))}
          </div>
          <div className="flex min-w-0 flex-1 flex-nowrap gap-0.5 overflow-x-auto table-shell border bg-muted/30 p-0.5">
            {TABS.map((tabItem) => (
              <Button
                variant="bare"
                key={tabItem.value}
                type="button"
                aria-pressed={tab === tabItem.value}
                onClick={() => setTab(tabItem.value)}
                className={cn(
                  'inline-flex shrink-0 items-center whitespace-nowrap rounded-md px-2.5 py-1 text-body font-medium transition-colors',
                  tab === tabItem.value
                    ? 'bg-background text-foreground shadow-elevation-sm'
                    : 'text-muted-foreground hover:text-foreground',
                )}
              >
                {t(TAB_KEY[tabItem.labelKey] ?? `tab.${tabItem.labelKey}`)}
              </Button>
            ))}
          </div>
          <div className="ml-auto flex shrink-0 flex-nowrap gap-0.5 rounded-lg border bg-muted/30 p-0.5">
            <Button
              variant="bare"
              type="button"
              aria-pressed={view === 'list'}
              onClick={() => setView('list')}
              className={cn(
                'inline-flex items-center rounded-md px-2.5 py-1 text-body font-medium transition-colors',
                view === 'list'
                  ? 'bg-background text-foreground shadow-elevation-sm'
                  : 'text-muted-foreground hover:text-foreground',
              )}
            >
              {t('viewList')}
            </Button>
            <Button
              variant="bare"
              type="button"
              aria-pressed={view === 'timeline'}
              onClick={() => setView('timeline')}
              className={cn(
                'inline-flex items-center rounded-md px-2.5 py-1 text-body font-medium transition-colors',
                view === 'timeline'
                  ? 'bg-background text-foreground shadow-elevation-sm'
                  : 'text-muted-foreground hover:text-foreground',
              )}
            >
              {t('viewTimeline')}
            </Button>
          </div>
          {hasActiveFilter && (
            <Button
              variant="ghost"
              size="sm"
              onClick={resetFilters}
              aria-label={t('resetFilters')}
              className="shrink-0 whitespace-nowrap text-muted-foreground"
            >
              <RotateCcw className="mr-1.5 h-3.5 w-3.5 shrink-0" />
              {t('resetFilters')}
            </Button>
          )}
        </div>
      )}

      {!ready ? (
        <div className="py-10 text-center text-muted-foreground">
          <Loading iconOnly size="md" className="inline h-4 w-4" />
        </div>
      ) : !allow ? (
        <AuthGatePrompt message={t('loginRequired')} />
      ) : (
        <NotificationFeed
          tab={tab}
          partition={partition}
          view={view}
          unreadOnly={unreadOnly}
          q={q}
        />
      )}

      {showBackTop && (
        <div className="pointer-events-none sticky bottom-3 z-sticky flex justify-end">
          <Button
            variant="outline"
            size="sm"
            onClick={scrollToTop}
            aria-label={t('backToTop')}
            className="pointer-events-auto"
          >
            <ArrowUp />
            {t('backToTop')}
          </Button>
        </div>
      )}
    </PageShell>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
