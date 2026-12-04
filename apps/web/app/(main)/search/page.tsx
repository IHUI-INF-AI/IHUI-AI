// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'
import { useQuery } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import { Loader2, Package } from 'lucide-react'

import { SearchBar } from '@/components/business'
import { AuthGatePrompt, BackButton } from '@/components/common'
import { DOMAIN_HUB_GROUPS, NAV_GROUPS, flattenNavItems } from '@/components/sidebar/nav-data'
import { useNavVisibilityFilter } from '@/components/sidebar/use-nav-visibility'
import { useAuthGate } from '@/hooks/use-auth-gate'
import { useAnalytics } from '@/hooks/use-analytics'
import { SearchControls } from './SearchControls'
import { SearchResultGroups } from './SearchResultGroups'
import { fetchSearch, sortResults } from './helpers'
import type { TabKey, SortKey } from './types'

function SearchContent() {
  const t = useTranslations('search')
  const tc = useTranslations('common')
  const tart = useTranslations('artifacts')
  const router = useRouter()
  const searchParams = useSearchParams()
  const q = searchParams.get('q') ?? ''
  const { track } = useAnalytics()
  const { allow } = useAuthGate()
  const tNav = useTranslations('nav')
  const filterNav = useNavVisibilityFilter()
  const [history, setHistory] = React.useState<string[]>([])

  // 2026-12-04 修(报告 P0-2/P2-8):功能索引只建一次,搜索匹配与空页「常用功能」
  // 共用同一份可见性过滤结果,避免两处各抄一遍 nav 清单后慢慢漂开。
  const navIndex = React.useMemo(() => {
    const seen = new Set<string>()
    const all = [
      ...NAV_GROUPS.flatMap((g) => flattenNavItems(g.items)),
      ...DOMAIN_HUB_GROUPS.flatMap((g) => flattenNavItems(g.items)),
    ]
    return filterNav(all).filter((item) => {
      if (seen.has(item.href)) return false
      seen.add(item.href)
      return true
    })
  }, [filterNav])

  const functionMatches = React.useMemo(() => {
    const query = q.trim().toLowerCase()
    if (!query) return []
    return navIndex
      .filter((item) => {
        const haystack =
          `${tNav(item.labelKey)} ${item.dynamicLabel ?? ''} ${item.href}`.toLowerCase()
        return haystack.includes(query)
      })
      .slice(0, 24)
  }, [q, navIndex, tNav])

  /** 空查询时的六个高频入口:钱包/产物/通知/订单/设置/全部功能。 */
  const quickFunctions = React.useMemo(() => {
    const byHref = new Map(navIndex.map((item) => [item.href, item]))
    const wallet = byHref.get('/wallet')
    const notifications = byHref.get('/notifications')
    const orders = byHref.get('/orders')
    const settings = byHref.get('/settings')
    const allFeatures = byHref.get('/all')
    return [
      wallet,
      { href: '/artifacts', label: tart('title'), icon: Package },
      notifications,
      orders,
      settings,
      allFeatures,
    ].flatMap((item) => {
      if (!item) return []
      const href = item.href
      const label = 'label' in item ? item.label : tNav(item.labelKey)
      const Icon = item.icon
      return [{ href, label, Icon }]
    })
  }, [navIndex, tNav, tart])
  const validTabs: TabKey[] = ['all', 'user', 'project', 'file']
  const validSorts: SortKey[] = ['relevance', 'time', 'name', 'size']
  const initTab = searchParams.get('tab') as TabKey
  const initSort = searchParams.get('sort') as SortKey
  const [tab, setTab] = React.useState<TabKey>(validTabs.includes(initTab) ? initTab : 'all')
  const [sort, setSort] = React.useState<SortKey>(
    validSorts.includes(initSort) ? initSort : 'relevance',
  )

  React.useEffect(() => {
    try {
      const stored = localStorage.getItem('searchHistory')
      if (stored) setHistory(JSON.parse(stored))
    } catch {
      /* ignore */
    }
  }, [])

  const handleSearch = (kw: string) => {
    // 埋点:站内搜索(handleSearch 非原生 form submit 回调,避免与表单自动采集重复)
    track({ name: 'search', category: 'search', label: kw })
    const next = [kw, ...history.filter((h) => h !== kw)].slice(0, 10)
    setHistory(next)
    try {
      localStorage.setItem('searchHistory', JSON.stringify(next))
    } catch {
      /* ignore */
    }
    router.push(`/search?q=${encodeURIComponent(kw)}`)
  }

  const handleClearHistory = () => {
    setHistory([])
    try {
      localStorage.removeItem('searchHistory')
    } catch {
      /* ignore */
    }
  }

  // tab/sort 变化时同步到 URL(保留 q,去掉默认值参数)
  React.useEffect(() => {
    const params = new URLSearchParams()
    if (q) params.set('q', q)
    if (tab !== 'all') params.set('tab', tab)
    if (sort !== 'relevance') params.set('sort', sort)
    const qs = params.toString()
    router.replace(qs ? `/search?${qs}` : '/search', { scroll: false })
  }, [tab, sort, q, router])

  const { data, isLoading, error } = useQuery({
    queryKey: ['search', q, tab],
    queryFn: () => fetchSearch(q, tab),
    // 未登录不再发注定 401 的整页请求(原先会把整页替换成英文鉴权错误 + 问题诊断卡)
    enabled: q.trim().length > 0 && allow,
  })

  const { users, projects, files } = React.useMemo(() => sortResults(data, sort), [data, sort])
  const total = users.length + projects.length + files.length

  return (
    <div className="px-4 py-4 mx-auto w-full max-w-5xl space-y-5">
      <BackButton />
      <h1 className="text-display font-semibold tracking-tight">{t('title')}</h1>
      <SearchBar
        placeholder={tc('search')}
        onSearch={handleSearch}
        history={history}
        onHistoryClick={handleSearch}
        onClearHistory={handleClearHistory}
      />

      {!q.trim() && quickFunctions.length > 0 && (
        <section className="space-y-2">
          <h2 className="text-body font-semibold">{t('popular')}</h2>
          <div className="flex flex-wrap gap-2">
            {quickFunctions.map((item) => {
              const Icon = item.Icon
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className="border-border hover:bg-muted/40 text-body flex items-center gap-2 rounded-lg border px-3 py-2 transition-colors"
                >
                  <Icon className="text-muted-foreground h-4 w-4 shrink-0" />
                  <span>{item.label}</span>
                </Link>
              )
            })}
          </div>
        </section>
      )}

      {functionMatches.length > 0 && (
        <section className="space-y-2">
          <h2 className="text-body font-semibold">功能入口</h2>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {functionMatches.map((item) => {
              const Icon = item.icon
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className="border-border hover:bg-muted/40 flex items-start gap-2.5 rounded-lg border p-3 transition-colors"
                >
                  <Icon className="text-muted-foreground mt-0.5 h-4 w-4 shrink-0" />
                  <span className="min-w-0">
                    <span className="block truncate text-body font-medium">
                      {item.dynamicLabel ?? tNav(item.labelKey)}
                    </span>
                    <span className="font-[weight:inherit] text-muted-foreground block truncate text-label">
                      {item.href}
                    </span>
                  </span>
                </Link>
              )
            })}
          </div>
        </section>
      )}

      {allow ? (
        <>
          {data && total > 0 && (
            <p className="text-label text-muted-foreground">
              {t('resultsCount', {
                total,
                users: users.length,
                projects: projects.length,
                files: files.length,
              })}
            </p>
          )}

          <SearchControls tab={tab} setTab={setTab} sort={sort} setSort={setSort} />

          <SearchResultGroups
            q={q}
            tab={tab}
            isLoading={isLoading}
            error={error}
            users={users}
            projects={projects}
            files={files}
          />
        </>
      ) : (
        <AuthGatePrompt
          message="登录后可搜索用户、项目和文件"
          actionLabel={tc('login')}
          className="py-10"
        />
      )}
    </div>
  )
}

export default function SearchPage() {
  return (
    <React.Suspense
      fallback={
        <div className="py-10 text-center text-muted-foreground">
          <Loader2 className="inline h-4 w-4 animate-spin" />
        </div>
      }
    >
      <SearchContent />
    </React.Suspense>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
