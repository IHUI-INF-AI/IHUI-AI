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
import { getCurrentLevel, zhihuiValueDetailLabel } from '@ihui/api-client'
import { api } from './helpers'
import { zhihuiSourceLabel } from './format'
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

  // 深链 /assets?tab=zhihui-value&view=signin：首屏后读取一次，避免 useSearchParams 触发静态化 Suspense 约束。
  React.useEffect(() => {
    if (typeof window === 'undefined') return
    const q = new URLSearchParams(window.location.search).get('view')
    if (isTabKey(q)) setTab(q)
  }, [])

  const changeTab = React.useCallback((next: TabKey) => {
    setTab(next)
    if (typeof window === 'undefined') return
    const url = next === 'tx' ? '/assets?tab=zhihui-value' : `/assets?tab=zhihui-value&view=${next}`
    window.history.replaceState(null, '', url)
  }, [])

  const pointsQ = useQuery({
    queryKey: ['zhihui-value', 'account'],
    enabled: allow,
    queryFn: () =>
      api<{
        balanceCents: number
        dailyCents: number
        dailyCredit?: {
          date: string
          granted: number
          used: number
          remaining: number
          expiresAt?: string
        }
        reservedCents: number
        availableCents: number
        totalEarnedCents: number
        totalSpentCents: number
      }>('/api/zhihui-value/account').then((d) => {
        const daily = d.dailyCredit
        return {
          current: d.availableCents,
          totalEarned: d.totalEarnedCents,
          totalSpent: d.totalSpentCents,
          dailyRemaining: daily ? daily.remaining : d.dailyCents,
          dailyGranted: daily ? daily.granted : d.dailyCents,
          dailyExpiresAt: daily?.expiresAt ?? null,
          permanentBalance: d.balanceCents,
          reserved: d.reservedCents,
        }
      }),
  })
  const txQ = useQuery({
    queryKey: ['zhihui-value', 'tx'],
    enabled: allow,
    queryFn: () =>
      api<{
        list: Array<{
          id: string
          type: string
          source: string
          amountCents: number
          balanceAfterCents: number
          description: string | null
          createdAt: string
        }>
      }>('/api/zhihui-value/transactions?page=1&pageSize=50').then((d) =>
        (d.list ?? []).map((f) => ({
          id: f.id,
          type: (f.amountCents >= 0 ? (f.type === 'adjust' ? 'admin' : 'earn') : 'spend') as Transaction['type'],
          source: zhihuiSourceLabel(f.source),
          amount: f.amountCents,
          balanceAfter: f.balanceAfterCents,
          description: zhihuiValueDetailLabel(f.source, f.description),
          createdAt: f.createdAt,
        })),
      ),
  })
  const lbQ = useQuery({
    queryKey: ['zhihui-value', 'leaderboard'],
    enabled: allow,
    queryFn: () => api<{ list: LeaderboardUser[] }>('/api/zhihui-value/leaderboard').then((d) => d.list ?? []),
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
        <TabsList variant="bar" className="flex-nowrap overflow-x-auto">
          {TAB_META.map((item) => (
            <TabsTrigger key={item.key} value={item.key}>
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
