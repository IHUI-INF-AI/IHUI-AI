// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'
import { useQuery } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import { Loader2 } from 'lucide-react'

import { SearchBar } from '@/components/business'
import { AiDiagnosisCard } from '@/components/ai/ai-assist'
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
  const router = useRouter()
  const searchParams = useSearchParams()
  const q = searchParams.get('q') ?? ''
  const { track } = useAnalytics()
  const { allow } = useAuthGate()
  const tNav = useTranslations('nav')
  const filterNav = useNavVisibilityFilter()
  const [history, setHistory] = React.useState<string[]>([])

  // 2026-12-04 修(报告 P0-2):顶栏搜索「钱包」原先只查用户/项目/文件且匿名 401,
  // 功能入口一个都不出。这里把侧栏同一份 nav 清单(NAV_GROUPS + DOMAIN_HUB_GROUPS)
  // 按同一可见性过滤后做本地匹配,结果独立于登录态,永远先于内容搜索结果出现。
  const functionMatches = React.useMemo(() => {
    const query = q.trim().toLowerCase()
    if (!query) return []
    const seen = new Set<string>()
    const all = [
      ...NAV_GROUPS.flatMap((g) => flattenNavItems(g.items)),
      ...DOMAIN_HUB_GROUPS.flatMap((g) => flattenNavItems(g.items)),
    ]
    return filterNav(all)
      .filter((item) => {
        if (seen.has(item.href)) return false
        seen.add(item.href)
        const haystack =
          `${tNav(item.labelKey)} ${item.dynamicLabel ?? ''} ${item.href}`.toLowerCase()
        return haystack.includes(query)
      })
      .slice(0, 24)
  }, [q, filterNav, tNav])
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
      <SearchBar
        placeholder={tc('search')}
        onSearch={handleSearch}
        history={history}
        onHistoryClick={handleSearch}
        onClearHistory={handleClearHistory}
      />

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
        <div className="space-y-3">
          {/* 未登录不是死胡同：诊断卡自带「登录续接」与「交给 AI」，与已登录错误态同一副脸 */}
          <AiDiagnosisCard
            ctx={{
              channel: 'search',
              errorCode: 'unauthorized',
              errorText: '未登录：搜索用户、项目和文件需要先登录',
            }}
          />
          <AuthGatePrompt
            message="登录后可搜索用户、项目和文件"
            actionLabel={tc('login')}
            className="py-10"
          />
        </div>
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
