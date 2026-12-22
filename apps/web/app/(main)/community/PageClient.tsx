// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 商用须遵守 LICENSE（源码开放；生产使用与对外服务需商业授权）。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import Link from 'next/link'
import { useQuery } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import { ChevronRight } from 'lucide-react'
import { getAsks } from '@ihui/api-client'
import { apiFailureToError } from '@ihui/shared/utils'

import { AgentGrid } from '../agents/AgentGrid'
import { fetchAgents, fetchCategories } from '../agents/helpers'
import type { Agent } from '../agents/types'
import { useAgent } from '@/hooks/use-agent'
import { useAuth } from '@/hooks/use-auth'
import { apiOrThrow as api } from '@/lib/api'
import { fetchCircles } from './_shared/api'
import type { CommunityAsk, Paged } from './_shared/types'
import { CommunityBannerCard, type BannerRow } from './HomeBannerCard'
import {
  HomeDynamicsSection,
  HomeEntryNav,
  HomeCategoryChips,
  type HomeCategory,
} from './HomeDynamics'
import { HomeMyAgentsSection, HomeRecentSection, type RecentRow } from './HomeAgentStrips'
import { HomeHeader } from './HomeHeader'

function normalizeList<T>(payload: unknown, key: string): T[] {
  if (Array.isArray(payload)) return payload as T[]
  if (payload && typeof payload === 'object') {
    const bag = payload as Record<string, unknown>
    if (Array.isArray(bag[key])) return bag[key] as T[]
    if (Array.isArray(bag.list)) return bag.list as T[]
    if (Array.isArray(bag.banner)) return bag.banner as T[]
  }
  return []
}

export default function CommunityPageClient() {
  const t = useTranslations('community')
  const tc = useTranslations('common')
  const { isAuthenticated } = useAuth()

  const [keyword, setKeyword] = React.useState('')
  const [debounced, setDebounced] = React.useState('')
  const [activeCategoryId, setActiveCategoryId] = React.useState<string | null>(null)

  React.useEffect(() => {
    const tm = setTimeout(() => setDebounced(keyword.trim()), 300)
    return () => clearTimeout(tm)
  }, [keyword])

  const categoriesQuery = useQuery({
    queryKey: ['community', 'categories'],
    queryFn: fetchCategories,
  })

  const agentsQuery = useQuery({
    queryKey: ['community', 'agents', debounced, activeCategoryId],
    queryFn: () =>
      fetchAgents({ page: 1, keyword: debounced, categoryId: activeCategoryId ?? 'all' }),
  })

  const bannerQuery = useQuery({
    queryKey: ['community', 'banners'],
    queryFn: async () => {
      const raw = await api<unknown>('/api/content/banner/list?position=home&status=1')
      return normalizeList<BannerRow>(raw, 'list').filter((b) => b.image || b.imageUrl || b.cover)
    },
  })

  const recentQuery = useQuery({
    queryKey: ['community', 'recent'],
    queryFn: async () => {
      const raw = await api<unknown>('/api/agents/use-history')
      return normalizeList<RecentRow>(raw, 'list').slice(0, 8)
    },
    retry: false,
  })

  const { agents: myAgents, loading: myLoading, fetchAgents: fetchMyAgents } = useAgent()

  React.useEffect(() => {
    void fetchMyAgents()
  }, [fetchMyAgents])

  const circlesQuery = useQuery({
    queryKey: ['community', 'circles-preview'],
    queryFn: () => fetchCircles({ page: 1, pageSize: 4 }),
  })

  // 问答列表接口对游客是 401(与圈子公开列表不同口径):未登录不请求,直接给登录引导。
  const asksQuery = useQuery({
    queryKey: ['community', 'asks-preview'],
    queryFn: async (): Promise<Paged<CommunityAsk>> => {
      const r = await getAsks({ page: 1, pageSize: 5 })
      if (!r.success) throw apiFailureToError(r)
      return r.data as unknown as Paged<CommunityAsk>
    },
    enabled: isAuthenticated,
    retry: false,
  })

  const categories: HomeCategory[] = categoriesQuery.data?.list ?? []
  const agents: Agent[] = agentsQuery.data?.list ?? []
  const banners = bannerQuery.data ?? []
  const recent = recentQuery.data ?? []
  const hotCircles = circlesQuery.data?.list ?? []
  const latestAsks = asksQuery.data?.list ?? []

  return (
    <div className="mx-auto w-full max-w-6xl space-y-6 px-4 py-4">
      <HomeHeader
        keyword={keyword}
        onKeywordChange={setKeyword}
        onSearchSubmit={() => setKeyword((k) => k.trim())}
      />

      <HomeEntryNav />

      <HomeDynamicsSection
        hotCircles={hotCircles}
        circlesLoading={circlesQuery.isLoading}
        circlesError={circlesQuery.error}
        latestAsks={latestAsks}
        asksLoading={asksQuery.isLoading}
        asksError={asksQuery.error}
        isAuthenticated={isAuthenticated}
      />

      {banners.length > 0 ? (
        <section aria-label={t('banners')} className="flex gap-3 overflow-x-auto pb-1">
          {banners.slice(0, 6).map((b, i) => (
            <CommunityBannerCard
              key={b.id ?? i}
              banner={b}
              fallbackLabel={t('banners')}
              index={i}
            />
          ))}
        </section>
      ) : null}

      <HomeCategoryChips
        categories={categories}
        activeCategoryId={activeCategoryId}
        onToggleCategory={(id) => setActiveCategoryId((prev) => (prev === id ? null : id))}
      />

      <HomeRecentSection recent={recent} isLoading={recentQuery.isLoading} />

      <HomeMyAgentsSection agents={myAgents} loading={myLoading} />

      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-heading font-semibold text-foreground">{t('recommended')}</h2>
          <Link
            href="/agents"
            className="inline-flex items-center gap-1 text-body text-muted-foreground hover:text-foreground"
          >
            {tc('more')}
            <ChevronRight className="h-4 w-4" />
          </Link>
        </div>
        <AgentGrid agents={agents} isLoading={agentsQuery.isLoading} error={agentsQuery.error} />
      </section>
    </div>
  )
}
