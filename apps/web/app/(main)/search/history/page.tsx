// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useLocale, useTranslations } from 'next-intl'
import { useRouter } from 'next/navigation'

import { HistoryScreen } from '@ihui/rn-app/pilot'
import type { HistoryItem } from '@ihui/types'

import { fetchApi } from '@/lib/api'
import { ErrorState } from '@/components/common/ErrorState'
import { AuthGatePrompt } from '@/components/common'
import { useAuthGate } from '@/hooks/use-auth-gate'
import { useTheme } from '@/hooks/use-theme'
import { useAiPanelStore } from '@/stores/ai-panel'

/**
 * 搜索历史(web 承载器):渲染体 100% 复用 HistoryScreen。
 * 本文件只做:取数 / 清空 / 单条删除 mutation、locale 时间格式化、登录态门、AI 接手。
 * 共享屏 2026-12-06 补了 subtitle / onDeleteItem / meta 槽位,该页才具备收编条件。
 */

interface SearchHistoryItem {
  id: string
  query: string
  resultsCount: number
  createdAt: string
}

async function fetchHistory(): Promise<SearchHistoryItem[]> {
  const res = await fetchApi<{ list: SearchHistoryItem[] }>('/api/search/history')
  if (!res.success) throw new Error(res.error)
  return res.data.list
}

export default function SearchHistoryPage() {
  const t = useTranslations('searchHistory')
  const tRoot = useTranslations()
  const locale = useLocale()
  const router = useRouter()
  const queryClient = useQueryClient()
  const { resolvedTheme } = useTheme()
  const openAiPanel = useAiPanelStore((s) => s.openPanel)

  // 2026-09-30 登录态门:未登录不发注定 401 的请求
  const { allow } = useAuthGate()

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['search', 'history'],
    queryFn: fetchHistory,
    enabled: allow,
  })

  const dateFmt = new Intl.DateTimeFormat(locale, {
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  })

  const clearAllMutation = useMutation({
    mutationFn: async () => {
      const res = await fetchApi('/api/search/history', { method: 'DELETE' })
      if (!res.success) throw new Error(res.error)
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['search', 'history'] }),
  })

  const deleteOneMutation = useMutation({
    mutationFn: async (id: string) => {
      const res = await fetchApi(`/api/search/history/${encodeURIComponent(id)}`, {
        method: 'DELETE',
      })
      if (!res.success) throw new Error(res.error)
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['search', 'history'] }),
  })

  const items: HistoryItem[] = (data ?? []).map((item) => ({
    id: item.id,
    targetId: item.id,
    targetType: 'search',
    title: item.query,
    // 共享屏只排版不格式化时间
    visitedAt: Number.isNaN(new Date(item.createdAt).getTime())
      ? item.createdAt
      : dateFmt.format(new Date(item.createdAt)),
    meta: t('resultCount', { count: item.resultsCount }),
  }))

  if (!allow) {
    return (
      <div className="px-4 py-4">
        <AuthGatePrompt message="请先登录后查看搜索历史" />
      </div>
    )
  }

  return (
    <div className="mx-auto max-w-3xl space-y-3 px-4 py-3">
      {error && (
        <ErrorState
          message="搜索历史加载失败"
          hint={(error as Error).message}
          onRetry={() => void refetch()}
          retryLabel="重试"
          dense
        />
      )}
      <HistoryScreen
        t={tRoot}
        items={items}
        loading={isLoading}
        refreshing={false}
        error={error ? (error as Error).message : ''}
        onRefresh={() => void refetch()}
        onPressItem={(item) => router.push(`/search?q=${encodeURIComponent(String(item.title ?? ''))}`)}
        onBack={() => router.back()}
        subtitle={t('subtitle')}
        onClear={() => clearAllMutation.mutate()}
        clearing={clearAllMutation.isPending}
        onDeleteItem={(item) => deleteOneMutation.mutate(item.id)}
        deletingId={deleteOneMutation.isPending ? deleteOneMutation.variables : undefined}
        emptyTitle={t('empty')}
        askAiLabel={tRoot('history.askAi')}
        onAskAi={openAiPanel}
        colorScheme={resolvedTheme === 'dark' ? 'dark' : 'light'}
      />
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
