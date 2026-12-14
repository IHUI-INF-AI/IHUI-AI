// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { useQuery } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import { useAuthStore } from '@/stores/auth'

import { PointsSummary } from './PointsSummary'
import { PointsTransactionList } from './PointsTransactionList'
import { PointsLeaderboard } from './PointsLeaderboard'
import { PointsMallTab } from './tabs/PointsMallTab'
import { PointsTasksTab } from './tabs/PointsTasksTab'
import { PointsSignInTab } from './tabs/PointsSignInTab'
import { getCurrentLevel } from '@ihui/api-client'
import { api } from './helpers'
import type { Transaction, LeaderboardUser } from './types'
import { AuthGatePrompt, PageShell } from '@/components/common'
import { useAuthGate } from '@/hooks/use-auth-gate'
import { Tabs, TabsList, TabsTrigger } from '@ihui/ui-react'

type TabKey = 'tx' | 'lb' | 'redeem' | 'tasks' | 'signin'

const TAB_META: { key: TabKey; labelKey: string }[] = [
  { key: 'tx', labelKey: 'tab.tx' },
  { key: 'lb', labelKey: 'tab.lb' },
  { key: 'redeem', labelKey: 'tab.redeem' },
  { key: 'tasks', labelKey: 'taskCenterLink' },
  { key: 'signin', labelKey: 'signInLink' },
]

const TAB_KEYS = new Set<TabKey>(TAB_META.map((x) => x.key))

function isTabKey(v: string | null): v is TabKey {
  return v !== null && TAB_KEYS.has(v as TabKey)
}

export default function PointsPage() {
  const t = useTranslations('points')
  const tGate = useTranslations('chatHistory')
  const { allow } = useAuthGate()
  const [tab, setTab] = React.useState<TabKey>('tx')
  const currentUserId = useAuthStore((s) => s.user?.id)

  // 深链 /assets?tab=points&view=signin：首屏后读取一次，避免 useSearchParams 触发静态化 Suspense 约束。
  React.useEffect(() => {
    if (typeof window === 'undefined') return
    const q = new URLSearchParams(window.location.search).get('view')
    if (isTabKey(q)) setTab(q)
  }, [])

  const changeTab = React.useCallback((next: TabKey) => {
    setTab(next)
    if (typeof window === 'undefined') return
    const url = next === 'tx' ? '/assets?tab=points' : `/assets?tab=points&view=${next}`
    window.history.replaceState(null, '', url)
  }, [])

  const pointsQ = useQuery({
    queryKey: ['points'],
    enabled: allow,
    queryFn: () =>
      api<{
        points: { points: number; totalEarned: number; totalSpent: number }
        dailyCredit?: { granted: number; remaining: number; date: string }
      }>('/api/points').then((d) => ({
        current: (d.points.points ?? 0) + (d.dailyCredit?.remaining ?? 0),
        totalEarned: d.points.totalEarned,
        totalSpent: d.points.totalSpent,
        dailyRemaining: d.dailyCredit?.remaining ?? 0,
        dailyGranted: d.dailyCredit?.granted ?? 0,
      })),
  })
  const txQ = useQuery({
    queryKey: ['points', 'tx'],
    enabled: allow,
    queryFn: () =>
      api<{ list: Transaction[] }>('/api/points/transactions').then((d) => d.list ?? []),
  })
  const lbQ = useQuery({
    queryKey: ['leaderboard'],
    enabled: allow,
    queryFn: () => api<{ list: LeaderboardUser[] }>('/api/leaderboard').then((d) => d.list ?? []),
    select: (list) => list.map((u) => ({ ...u, isMe: u.userId === currentUserId })),
  })
  const levelQ = useQuery({
    queryKey: ['levels', 'current'],
    enabled: allow,
    queryFn: () =>
      getCurrentLevel().then((r) => {
        if (!r.success) throw new Error(r.error)
        return {
          level: r.data.current.level,
          name: r.data.current.name,
          currentPoints: r.data.experience,
          nextLevelPoints: r.data.next?.minExperience,
          nextLevelName: r.data.next?.name,
        }
      }),
  })

  const points = pointsQ.data
  const level = levelQ.data

  return (
    <PageShell className="mx-auto w-full max-w-5xl space-y-4">
      <PointsSummary
        points={points}
        level={level}
        pointsLoading={pointsQ.isLoading}
        levelLoading={levelQ.isLoading}
        onOpenSignIn={() => changeTab('signin')}
      />

      <Tabs value={tab} onValueChange={(v) => changeTab(v as TabKey)}>
        <TabsList variant="underline" className="flex-nowrap overflow-x-auto border-b-0">
          {TAB_META.map((item) => (
            <TabsTrigger
              key={item.key}
              value={item.key}
              className="shrink-0 px-4 data-[state=active]:border-brand-accent-deep data-[state=active]:text-primary"
            >
              {t(item.labelKey)}
            </TabsTrigger>
          ))}
        </TabsList>
      </Tabs>

      <div key={tab} className="animate-in fade-in-0 duration-(--duration-unified) ease-unified">
        {!allow ? (
          <AuthGatePrompt message={tGate('loginRequired')} />
        ) : tab === 'tx' ? (
          <PointsTransactionList isLoading={txQ.isLoading} error={txQ.error} data={txQ.data} />
        ) : tab === 'lb' ? (
          <PointsLeaderboard isLoading={lbQ.isLoading} error={lbQ.error} data={lbQ.data} />
        ) : tab === 'redeem' ? (
          <PointsMallTab active />
        ) : tab === 'tasks' ? (
          <PointsTasksTab active />
        ) : (
          <PointsSignInTab active />
        )}
      </div>
    </PageShell>
  )
}