// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { useMemo } from 'react'
import { useRouter } from 'next/navigation'
import { useQuery } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'

import { apiOrThrow } from '@/lib/api'
import { useTheme } from '@/hooks/use-theme'
import { KnowledgePlanetScreen } from '@ihui/rn-app/pilot'
import type { TFunction } from '@ihui/types'

/**
 * 知识星球 · web 消费共享屏(2026-12-06)。
 *
 * 取数契约不变:`GET /knowledge-planet/info` + `/knowledge-planet/news?page=1&pageSize=20`。
 * 数据层留在本页(React Query),渲染全部交给 RN 同源共享屏 —— 与手机端是同一份页面结构、
 * 同一套卡片密度、同一套空态/错误态。收编前共享屏缺三样,先补后接(见 pilot.ts 注释):
 * 真实封面图、可翻译标题、列表滚动容器。
 */
interface PlanetInfo {
  name: string
  memberCount: number
  description: string
}
interface PlanetNews {
  id: string
  title: string
  summary: string | null
  coverImage: string | null
  publishedAt: string | null
}

export default function KnowledgePlanetPage() {
  const t = useTranslations() as unknown as TFunction
  const tn = useTranslations('knowledgePlanet')
  const router = useRouter()
  const { resolvedTheme } = useTheme()

  const infoQ = useQuery({
    queryKey: ['knowledge-planet', 'info'],
    queryFn: () => apiOrThrow<PlanetInfo>('/knowledge-planet/info'),
  })
  const newsQ = useQuery({
    queryKey: ['knowledge-planet', 'news'],
    queryFn: () =>
      apiOrThrow<{ list: PlanetNews[]; total: number }>(
        '/knowledge-planet/news?page=1&pageSize=20',
      ),
  })

  const items = useMemo(
    () =>
      (newsQ.data?.list ?? []).map((item) => {
        const ts = item.publishedAt ? Date.parse(item.publishedAt) : Number.NaN
        return {
          id: item.id,
          title: item.title,
          cover: item.coverImage ?? undefined,
          summary: item.summary ?? undefined,
          createdAt: Number.isNaN(ts) ? Date.now() : ts,
        }
      }),
    [newsQ.data],
  )

  return (
    <div className="mx-auto flex h-[calc(100dvh-8rem)] min-h-[480px] w-full max-w-3xl flex-col overflow-hidden px-4 py-4">
      <KnowledgePlanetScreen
        t={t}
        items={items}
        planet={infoQ.data ?? null}
        loading={newsQ.isLoading}
        refreshing={newsQ.isFetching && !newsQ.isLoading}
        error={newsQ.isError ? tn('loadFailed') : ''}
        onRefresh={() => void newsQ.refetch()}
        onItemClick={(id) => router.push(`/news/${id}`)}
        onBack={() => router.back()}
        onRetry={() => void newsQ.refetch()}
        colorScheme={resolvedTheme === 'dark' ? 'dark' : 'light'}
      />
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
