// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { useQuery } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import { cn } from '@/lib/utils'
import { useAuthStore } from '@/stores/auth'

import { PointsSummary } from './PointsSummary'
import { PointsTransactionList } from './PointsTransactionList'
import { PointsLeaderboard } from './PointsLeaderboard'
import { PointsRedeemList } from './PointsRedeemList'
import { getCurrentLevel } from '@ihui/api-client'
import { api } from './helpers'
import type { Transaction, LeaderboardUser } from './types'
import { BackButton, AuthGatePrompt } from '@/components/common'
import { useAuthGate } from '@/hooks/use-auth-gate'
import Link from 'next/link'
import { ListChecks, ShoppingBag } from 'lucide-react'
import { Tabs, TabsList, TabsTrigger } from '@ihui/ui-react'

export default function PointsPage() {
  const t = useTranslations('points')
  // 登录态门:未就绪/未登录不发注定 401 的请求,改显登录引导
  const tGate = useTranslations('chatHistory')
  const { allow } = useAuthGate()
  const [tab, setTab] = React.useState<'tx' | 'lb' | 'redeem'>('tx')
  const currentUserId = useAuthStore((s) => s.user?.id)

  /** i18n 静态映射表 — 用于消除 tab.{k} 形式的动态拼接 */
  const TAB_KEY: Record<'tx' | 'lb' | 'redeem', string> = {
    tx: 'tab.tx',
    lb: 'tab.lb',
    redeem: 'tab.redeem',
  }

  const pointsQ = useQuery({
    queryKey: ['points'],
    enabled: allow,
    queryFn: () =>
      api<{
        points: { points: number; totalEarned: number; totalSpent: number }
        dailyCredit?: { granted: number; remaining: number; date: string }
      }>('/api/points').then((d) => ({
        // 当前积分 = 永久余额 + 今日赠送剩余:后者是当天可花额度,只显示 points 会让
        // “账上 0 但今天能用 100”看起来像坏了。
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
    <div className="px-4 py-4 mx-auto w-full max-w-5xl space-y-4">
      <div className="flex items-center justify-between">
        <BackButton />
        <div className="flex items-center gap-2">
          <Link
            href="/points/mall"
            className="inline-flex items-center gap-1.5 ui-control rounded-md border border-border bg-card px-3 py-1.5 text-body text-foreground transition-colors hover:bg-secondary/60"
          >
            <ShoppingBag className="h-4 w-4" />
            {t('mallLink')}
          </Link>
          <Link
            href="/points/tasks"
            className="inline-flex items-center gap-1.5 ui-control rounded-md border border-border bg-card px-3 py-1.5 text-body text-foreground transition-colors hover:bg-secondary/60"
          >
            <ListChecks className="h-4 w-4" />
            {t('taskCenterLink')}
          </Link>
        </div>
      </div>
      <PointsSummary
        points={points}
        level={level}
        pointsLoading={pointsQ.isLoading}
        levelLoading={levelQ.isLoading}
      />

      {/* 2026-12-13 收编:三个积分快筛原本是手写 <button> 的下划线 Tab。
          选中底边取的是品牌深档(border-brand-accent-deep),不是默认的 stroke-selected,
          所以这里显式覆盖那一档,保住原来的品牌色语义。 */}
      <Tabs value={tab} onValueChange={(v) => setTab(v as 'tx' | 'lb' | 'redeem')}>
        <TabsList variant="underline" className="flex-nowrap overflow-x-auto border-b-0">
          {(['tx', 'lb', 'redeem'] as const).map((k) => (
            <TabsTrigger
              key={k}
              value={k}
              className="shrink-0 px-4 data-[state=active]:border-brand-accent-deep data-[state=active]:text-primary"
            >
              {t(TAB_KEY[k] ?? 'tab.unknown')}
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
        ) : (
          <PointsRedeemList />
        )}
      </div>
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
