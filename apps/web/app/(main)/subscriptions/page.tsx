// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { unwrapApiResult } from '@/lib/api-result'
import * as React from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useLocale, useTranslations } from 'next-intl'
import { useRouter } from 'next/navigation'

import { cancelSubscription, getSubscriptions } from '@ihui/api-client'
import { SubscriptionsScreen } from '@ihui/rn-app/pilot'
import type { SubscriptionsItem } from '@ihui/types'

import { ErrorState } from '@/components/common/ErrorState'
import { AuthGatePrompt } from '@/components/common'
import { useAuthGate } from '@/hooks/use-auth-gate'
import { useTheme } from '@/hooks/use-theme'
import { useAiPanelStore } from '@/stores/ai-panel'

/**
 * 我的订阅(web 承载器):渲染体复用 SubscriptionsScreen。
 * 本文件只做:取数/取消 mutation、四种筛选与本地化类型名注入、时间格式化、登录态门、AI 接手。
 * 共享屏 2026-12-06 补 tabs/typeLabelOf/subtitle/askAi 四槽后,Web 的筛选条不再端内自绘。
 */

type TargetType = 'user' | 'project' | 'tag' | 'category'

interface Subscription {
  id: string
  targetType: TargetType
  targetId: string
  createdAt: string
}

/** 订阅 tab i18n key 静态映射表:tabs.${value} — 用于消除动态拼接 */
const TAB_KEY: Record<string, string> = {
  all: 'tabs.all',
  user: 'tabs.user',
  project: 'tabs.project',
  tag: 'tabs.tag',
  category: 'tabs.category',
}

/** 类型 i18n key 静态映射表:types.${targetType} */
const TYPE_KEY: Record<TargetType, string> = {
  user: 'types.user',
  project: 'types.project',
  tag: 'types.tag',
  category: 'types.category',
}

const TABS: { value: 'all' | TargetType }[] = [
  { value: 'all' },
  { value: 'user' },
  { value: 'project' },
  { value: 'tag' },
]

export default function SubscriptionsPage() {
  const t = useTranslations('subscriptions')
  const tRoot = useTranslations()
  const locale = useLocale()
  const router = useRouter()
  const qc = useQueryClient()
  const { resolvedTheme } = useTheme()
  const openAiPanel = useAiPanelStore((s) => s.openPanel)
  const [tab, setTab] = React.useState<'all' | TargetType>('all')

  // 2026-09-30 登录态门
  const { allow } = useAuthGate()

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['subscriptions', tab],
    queryFn: async (): Promise<Subscription[]> => {
      const r = await getSubscriptions({
        pageSize: 100,
        ...(tab !== 'all' ? { targetType: tab } : {}),
      })
      if (!r.success) throw new Error(r.error)
      return (r.data.list ?? []) as unknown as Subscription[]
    },
    enabled: allow,
  })

  const cancelMut = useMutation({
    mutationFn: async (s: { targetType: TargetType; targetId: string }) => {
      const r = await cancelSubscription(s.targetType, s.targetId)
      return unwrapApiResult(r)
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['subscriptions'] }),
  })

  const dateFmt = new Intl.DateTimeFormat(locale, { month: '2-digit', day: '2-digit' })
  const items: SubscriptionsItem[] = (data ?? []).map((s) => ({
    id: s.id,
    targetType: s.targetType,
    targetId: s.targetId,
    createdAt: Number.isNaN(new Date(s.createdAt).getTime())
      ? s.createdAt
      : dateFmt.format(new Date(s.createdAt)),
  }))

  if (!allow) {
    return (
      <div className="px-4 py-4">
        <AuthGatePrompt message="请先登录后查看我的订阅" />
      </div>
    )
  }

  return (
    <div className="mx-auto max-w-3xl space-y-3 px-4 py-3">
      {error && (
        <ErrorState
          message="订阅列表加载失败"
          hint={(error as Error).message}
          onRetry={() => void refetch()}
          retryLabel="重试"
          dense
        />
      )}
      <SubscriptionsScreen
        t={tRoot}
        items={items}
        loading={isLoading}
        refreshing={false}
        loadingMore={false}
        error={error ? (error as Error).message : ''}
        onRefresh={() => void refetch()}
        onLoadMore={() => {}}
        onCancel={(item) =>
          cancelMut.mutate({
            targetType: item.targetType as TargetType,
            targetId: item.targetId,
          })
        }
        onBack={() => router.back()}
        subtitle={t('subtitle')}
        tabs={TABS.map((x) => ({
          key: x.value,
          label: t(TAB_KEY[x.value] ?? 'tabs.unknown'),
        }))}
        activeTab={tab}
        onTabChange={(key) => setTab(key as 'all' | TargetType)}
        typeLabelOf={(item) => t(TYPE_KEY[item.targetType as TargetType] ?? 'types.user')}
        askAiLabel={tRoot('history.askAi')}
        onAskAi={openAiPanel}
        colorScheme={resolvedTheme === 'dark' ? 'dark' : 'light'}
      />
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
