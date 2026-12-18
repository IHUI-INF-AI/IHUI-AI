// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { useRouter } from 'next/navigation'
import { useTranslations } from 'next-intl'
import { useQuery } from '@tanstack/react-query'

import { RankingScreen, type RankingItem, type RankingRange } from '@ihui/rn-app/pilot'
import { toRankingRows } from '@ihui/shared'
import { fetchApi } from '@/lib/api'
import { useTheme } from '@/hooks/use-theme'

type WebRange = 'week' | 'month' | 'total'

const TO_SCREEN: Record<WebRange, RankingRange> = {
  week: 'weekly',
  month: 'monthly',
  total: 'allTime',
}

const TO_WEB: Record<RankingRange, WebRange> = {
  weekly: 'week',
  monthly: 'month',
  allTime: 'total',
}

/**
 * 排行榜：共享屏 RankingScreen 的 Web 承载器。
 * 2026-12-07 收编：原 127 行 Web 版（Tabs + Table）改为共享屏，
 * 本文件只做 /api/ranking 取数、range 名词映射、score→points 字段映射。
 */
export default function RankingPageClient() {
  const t = useTranslations()
  const router = useRouter()
  const { resolvedTheme } = useTheme()
  const [range, setRange] = React.useState<WebRange>('week')

  const rankingQ = useQuery({
    queryKey: ['ranking', range],
    queryFn: async () => {
      // 2026-12-16 修正:接口是 `/api/ranking/users`(period 词表),响应是信封 `{ list }`。
      // 旧写法打 `/api/ranking?range=` 并把信封当数组取 ⇒ 榜单永远空。
      // 信封与字段兼容统一走 @ihui/shared toRankingRows(与 RN 端同一份实现)。
      const r = await fetchApi<unknown>(`/api/ranking/users?period=${range}&limit=50`)
      return r.success ? toRankingRows(r.data) : []
    },
  })

  const items = React.useMemo<RankingItem[]>(
    () =>
      (rankingQ.data ?? []).map((row) => ({
        id: row.id,
        rank: row.rank,
        nickname: row.nickname,
        avatar: row.avatar,
        points: row.points,
      })),
    [rankingQ.data],
  )

  const top3 = React.useMemo(() => items.filter((i) => i.rank <= 3), [items])
  const rest = React.useMemo(() => items.filter((i) => i.rank > 3), [items])

  return (
    <RankingScreen
      t={t}
      top3={top3}
      rest={rest}
      range={TO_SCREEN[range]}
      onSelectRange={(next) => setRange(TO_WEB[next] ?? 'week')}
      loading={rankingQ.isLoading}
      refreshing={rankingQ.isFetching && !rankingQ.isLoading}
      error={rankingQ.error instanceof Error ? rankingQ.error.message : ''}
      onRefresh={() => void rankingQ.refetch()}
      onRetry={() => void rankingQ.refetch()}
      onBack={() => router.back()}
      colorScheme={resolvedTheme === 'dark' ? 'dark' : 'light'}
      title={t('rankingPage.title')}
      subtitle={t('rankingPage.subtitle')}
      emptyText={t('rankingPage.empty')}
      showStudyHours={false}
    />
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
