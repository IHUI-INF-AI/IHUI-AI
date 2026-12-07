// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { useCallback, useMemo } from 'react'
import { useRouter } from 'next/navigation'
import { useQuery } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'

import { apiOrThrow } from '@/lib/api'
import { AiAssistButton } from '@/components/ai/ai-assist'
import { useAuthGate } from '@/hooks/use-auth-gate'
import { useTheme } from '@/hooks/use-theme'
import { AiWorldCollectionScreen } from '@ihui/rn-app/pilot'

interface AiWorldItem {
  id: string
  title: string
  coverImage: string | null
  viewCount: number
  createdAt: string
}
interface ListData {
  list: AiWorldItem[]
}

const messageOf = (e: unknown) => (e instanceof Error ? e.message : e ? String(e) : '')

/**
 * AI 世界「我的收藏」承载器:登录门 + 取数 + 导航注入,渲染体走共享屏
 * AiWorldCollectionScreen(variant=favorites)。
 * 文案沿用旧页的中文字面量(该页从未走 i18n,收编不新增 i18n 债务);
 * 空态里的 AiAssistButton(问 AI 为什么空)经共享屏 renderEmptyExtra 槽恢复(2026-12-07 补槽)。
 */
export default function AiWorldFavoritesPage() {
  const router = useRouter()
  const t = useTranslations()
  const { allow } = useAuthGate()
  const { resolvedTheme } = useTheme()

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['ai-world', 'favorites'],
    queryFn: () => apiOrThrow<ListData>('/api/ai-world/favorites'),
    enabled: allow,
  })

  const items = useMemo(
    () =>
      (data?.list ?? []).map((item) => ({
        id: item.id,
        title: item.title,
        coverImage: item.coverImage,
        viewCount: item.viewCount,
        date: item.createdAt,
      })),
    [data],
  )

  const onBack = useCallback(() => router.push('/ai-world'), [router])
  const onLogin = useCallback(() => router.push('/login'), [router])
  const onPressItem = useCallback((id: string) => router.push(`/ai-world/${id}`), [router])
  const onRefresh = useCallback(() => void refetch(), [refetch])

  return (
    <AiWorldCollectionScreen
      t={t}
      onBack={onBack}
      variant="favorites"
      title="收藏的项目"
      subtitle="你收藏的 AI 世界项目"
      emptyText="暂无收藏"
      renderEmptyExtra={() => (
        <div style={{ marginTop: 12, display: 'flex', justifyContent: 'center' }}>
          <AiAssistButton ctx={{ channel: 'list' }} />
        </div>
      )}
      loginRequiredText={allow ? '' : '请先登录后查看收藏的项目'}
      loginLabel="去登录"
      onLogin={onLogin}
      loading={allow && isLoading}
      refreshing={false}
      error={allow && error ? messageOf(error) : ''}
      onRetry={onRefresh}
      onRefresh={onRefresh}
      items={items}
      onPressItem={onPressItem}
      colorScheme={resolvedTheme === 'dark' ? 'dark' : 'light'}
    />
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
