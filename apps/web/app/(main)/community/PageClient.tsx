// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

/**
 * 社区首页 —— 共享屏 CommunityHomeScreen 的 Web 承载器。
 *
 * 2026-12-08 收编：屏本身已有 isWide 判断（700px 以上卡片走 32% 三列），
 * 与 Web 的多列排布对得上，不需要给屏加列数能力。
 * Web 侧只保留取数、分类筛选、路由跳转与两个只做提示的输入入口。
 */

import * as React from 'react'
import { useRouter } from 'next/navigation'
import { useQuery } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import { toast } from 'sonner'

import {
  CommunityHomeScreen,
  type CommunityHomeAgent,
  type CommunityHomeBanner,
  type CommunityHomeCategory,
  type CommunityHomeLabels,
} from '@ihui/rn-app/pilot'

import { fetchAgents, fetchCategories } from '../agents/helpers'
import { useAgent } from '@/hooks/use-agent'
import { apiOrThrow as api } from '@/lib/api'
import { toMediaImageUrl } from '@/lib/media-proxy'
import { resolveAgentAvatarPath } from '@ihui/shared/constants'
import { useTheme } from '@/hooks/use-theme'
import { ErrorState } from '@/components/common/ErrorState'

interface BannerRow {
  id?: string | number
  title?: string
  description?: string
  image?: string
  imageUrl?: string
  cover?: string
  link?: string
  linkUrl?: string
  url?: string
}

interface RecentRow {
  agentId?: string
  id?: string
  name?: string
  avatar?: string
}

/** 运营侧历史 banner 仍带着已下线路径，这里做一次只读归一 */
const LEGACY_BANNER_HREFS: Record<string, string> = {
  '/recharge': '/purchase?tab=topup',
  '/activity/sd': '/activities',
  '/course/agent': '/learn',
}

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
  const router = useRouter()
  const { resolvedTheme } = useTheme()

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

  const { agents: myAgents, fetchAgents: fetchMyAgents } = useAgent()
  React.useEffect(() => {
    void fetchMyAgents()
  }, [fetchMyAgents])

  const labels = React.useMemo<CommunityHomeLabels>(
    () => ({
      title: t('title'),
      subtitle: t('subtitle'),
      posts: t('posts'),
      searchPlaceholder: t('searchPlaceholder'),
      banners: t('banners'),
      categories: t('categories'),
      recent: t('recent'),
      recentHint: t('recentHint'),
      recentEmpty: t('recentEmpty'),
      myAgents: t('myAgents'),
      recommended: t('recommended'),
      recommendedEmpty: t('recommendedEmpty'),
      more: tc('more'),
      unknownAgent: t('unknownAgent'),
      voiceHint: t('voiceHint'),
      imageHint: t('imageHint'),
    }),
    [t, tc],
  )

  const banners = React.useMemo<CommunityHomeBanner[]>(
    () =>
      (bannerQuery.data ?? []).slice(0, 6).map((b, i) => ({
        id: String(b.id ?? i),
        title: b.title ?? undefined,
        description: b.description ?? undefined,
        image: toMediaImageUrl(b.image || b.imageUrl || b.cover || ''),
      })),
    [bannerQuery.data],
  )

  const categories = React.useMemo<CommunityHomeCategory[]>(
    () =>
      (categoriesQuery.data?.list ?? []).slice(0, 12).map((c) => ({
        id: c.categoryId,
        name: c.name,
        icon: c.icon ?? undefined,
      })),
    [categoriesQuery.data],
  )

  const recent = React.useMemo<CommunityHomeAgent[]>(
    () =>
      (recentQuery.data ?? []).map((r, i) => ({
        id: String(r.agentId || r.id || i),
        name: r.name ?? t('unknownAgent'),
        avatar: resolveAgentAvatarPath(r.avatar),
      })),
    [recentQuery.data, t],
  )

  const myAgentItems = React.useMemo<CommunityHomeAgent[]>(
    () =>
      (myAgents ?? [])
        .slice(0, 8)
        .map((a) => ({ id: a.id, name: a.name, avatar: resolveAgentAvatarPath(a.avatar) })),
    [myAgents],
  )

  const recommended = React.useMemo<CommunityHomeAgent[]>(
    () =>
      (agentsQuery.data?.list ?? []).map((a) => ({
        id: a.agentId,
        name: a.name,
        description: a.description ?? undefined,
        avatar: resolveAgentAvatarPath(a.avatar),
        cover: a.cover ?? undefined,
        isFree: a.isFree,
        price: a.price,
        isVipExclusive: a.isVipExclusive ?? undefined,
      })),
    [agentsQuery.data],
  )

  const discoveryError = agentsQuery.error ?? categoriesQuery.error

  return (
    <div>
      {/* 社区频道页签条(社区/广场/社区问答/学习圈)由 community/layout.tsx 统一承载。 */}
      {discoveryError ? (
        <div className="px-4 pt-4">
          <ErrorState
            dense
            message="社区内容加载失败"
            hint={(discoveryError as Error).message}
            onRetry={() => {
              void agentsQuery.refetch()
              void categoriesQuery.refetch()
            }}
          />
        </div>
      ) : null}
      <CommunityHomeScreen
        labels={labels}
        colorScheme={resolvedTheme === 'dark' ? 'dark' : 'light'}
        keyword={keyword}
        onKeywordChange={setKeyword}
        onSearch={() => setDebounced(keyword.trim())}
        banners={banners}
        categories={categories}
        activeCategoryId={activeCategoryId ?? undefined}
        recent={recent}
        myAgents={myAgentItems}
        recommended={recommended}
        recommendedLoading={agentsQuery.isLoading}
        onPressBanner={(banner) => {
          const row = (bannerQuery.data ?? []).find((b) => String(b.id) === banner.id)
          const raw = row?.linkUrl || row?.link || row?.url || '/agents'
          router.push(LEGACY_BANNER_HREFS[raw] ?? raw)
        }}
        onPressCategory={(c) => {
          setActiveCategoryId((prev) => (prev === c.id ? null : c.id))
        }}
        onPressRecent={(agent) => router.push(`/agents/${agent.id}`)}
        onPressMyAgent={(agent) => router.push(`/agents/${agent.id}`)}
        onPressRecommended={(agent) => router.push(`/agents/${agent.id}`)}
        onPressPosts={() => router.push('/community/plaza/new')}
        onPressMore={() => router.push('/agents')}
        onPressMoreMyAgents={() => router.push('/agents/my')}
        onVoiceHint={() => toast.info(t('voiceHint'))}
        onImageHint={() => toast.info(t('imageHint'))}
      />
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
