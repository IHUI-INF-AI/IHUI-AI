// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { Eye } from '@/components/icons/lucide-safe'
import { toUserFriendlyMessage } from '@ihui/shared/utils'
import * as React from 'react'
import dynamic from 'next/dynamic'
import { useLocale, useTranslations } from 'next-intl'
import { useRouter } from 'next/navigation'
import { useQuery } from '@tanstack/react-query'
import { Plus, Network } from 'lucide-react'
import { Loading, Button, Card, CardContent, CardHeader, CardTitle } from '@ihui/ui-react'
import { fetchActiveDispatches, fetchStats, fetchQueue } from '@/lib/subagents-api'
import { useAuthGate } from '@/hooks/use-auth-gate'
import { StatsCards } from '@/components/subagents/StatsCards'
import { QueueList, PRIORITY_BADGE, PRIORITY_KEYS } from '@/components/subagents/QueueList'
import type { DispatchStatus, AgentRole } from '@ihui/shared/subagents/index'
import { PageShell } from '@/components/common'
import { ErrorState } from '@/components/common/ErrorState'
import { createDateFormatter } from '@/lib/date-format'

/** 下方回看面板内含活动流 Markdown 与拓扑依赖,按需异步加载,不进入页面首屏入口包。 */
const DispatchHistoryPanel = dynamic(() => import('@/components/subagents/DispatchHistoryPanel'), {
  loading: () => null,
})

const STATUS_BADGE: Record<DispatchStatus, string> = {
  pending: 'bg-slate-100 text-slate-700 dark:bg-slate-900 dark:text-slate-300',
  running: 'bg-blue-100 text-blue-700 dark:bg-blue-950 dark:text-blue-300',
  completed: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300',
  failed: 'bg-rose-100 text-rose-700 dark:bg-rose-950 dark:text-rose-300',
  cancelled: 'bg-slate-100 text-slate-700 dark:bg-slate-900 dark:text-slate-300',
  paused: 'bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-300',
}
const STATUS_KEY: Record<DispatchStatus, string> = {
  pending: 'pending',
  running: 'running',
  completed: 'completed',
  failed: 'failed',
  cancelled: 'cancelled',
  paused: 'paused',
}

const ROLE_BADGE: Record<AgentRole, string> = {
  researcher: 'bg-indigo-100 text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300',
  coder: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300',
  reviewer: 'bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-300',
  architect: 'bg-purple-100 text-purple-700 dark:bg-purple-950 dark:text-purple-300',
  debugger: 'bg-rose-100 text-rose-700 dark:bg-rose-950 dark:text-rose-300',
}
const ROLE_KEY: Record<AgentRole, string> = {
  researcher: 'roleResearcher',
  coder: 'roleCoder',
  reviewer: 'roleReviewer',
  architect: 'roleArchitect',
  debugger: 'roleDebugger',
}

export default function SubagentsListPage() {
  const t = useTranslations('subagentsPage')
  const tq = useTranslations('subagentQueue')
  const locale = useLocale()
  const dateFmt = React.useMemo(() => createDateFormatter(locale, 'monthDayTime'), [locale])
  const router = useRouter()
  // 登录态门(与签到助手同型):未就绪/未登录不发注定 401 的挂载请求
  const { allow } = useAuthGate()
  const statsQ = useQuery({ queryKey: ['subagents', 'stats'], queryFn: fetchStats, enabled: allow })
  const queueQ = useQuery({ queryKey: ['subagents', 'queue'], queryFn: fetchQueue, enabled: allow })
  const activeQ = useQuery({
    queryKey: ['subagents', 'active'],
    queryFn: fetchActiveDispatches,
    refetchInterval: 5000,
    enabled: allow,
  })

  const dispatches = activeQ.data?.dispatches ?? []

  return (
    <PageShell className="mx-auto w-full max-w-6xl space-y-4">
      <div className="flex items-start justify-between">
        <div>
          <h1 className="page-title">{t('title')}</h1>
          <p className="page-subtitle">{t('subtitle')}</p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" onClick={() => router.push('/subagents/topology')}>
            <Network className="h-4 w-4" />
            {t('swarmTopology')}
          </Button>
          <Button size="sm" onClick={() => router.push('/subagents/dispatch')}>
            <Plus className="h-4 w-4" />
            {t('newDispatch')}
          </Button>
        </div>
      </div>

      {statsQ.error ? (
        <ErrorState
          dense
          message={t('statsLoadFailed')}
          hint={toUserFriendlyMessage(statsQ.error)}
          onRetry={() => void statsQ.refetch()}
        />
      ) : (
        <StatsCards stats={statsQ.data} isLoading={statsQ.isLoading} />
      )}

      <div className="grid grid-cols-1 gap-4 min-[1024px]:grid-cols-[1fr_320px]">
        <Card>
          <CardHeader className="p-3">
            <CardTitle className="text-body">
              {t('activeDispatches', { count: dispatches.length })}
            </CardTitle>
          </CardHeader>
          <CardContent className="min-[640px]:p-3 p-3 pt-0">
            {activeQ.isLoading ? (
              <div className="flex items-center justify-center py-10 text-muted-foreground">
                <Loading iconOnly size="md" className="mr-2 h-4 w-4" />
                {t('loading')}
              </div>
            ) : activeQ.error ? (
              <ErrorState
                dense
                message={t('activeLoadFailed')}
                hint={toUserFriendlyMessage(activeQ.error)}
                onRetry={() => void activeQ.refetch()}
              />
            ) : dispatches.length === 0 ? (
              <p className="py-10 text-center text-body text-muted-foreground">{t('noActive')}</p>
            ) : (
              <ul className="space-y-1.5">
                {dispatches.map((d) => (
                  <li
                    key={d.id}
                    className="flex items-center gap-3 rounded-md px-2 py-2 transition-colors hover:bg-accent"
                  >
                    <span
                      className={`shrink-0 rounded px-1.5 py-0.5 text-label font-medium ${STATUS_BADGE[d.status]}`}
                    >
                      {t(STATUS_KEY[d.status])}
                    </span>
                    {d.priority && (
                      <span
                        className={`shrink-0 rounded px-1.5 py-0.5 text-label font-medium ${PRIORITY_BADGE[d.priority]}`}
                      >
                        {tq(PRIORITY_KEYS[d.priority])}
                      </span>
                    )}
                    {d.agentRole && (
                      <span
                        className={`shrink-0 rounded px-1.5 py-0.5 text-label font-medium ${ROLE_BADGE[d.agentRole]}`}
                      >
                        {t(ROLE_KEY[d.agentRole])}
                      </span>
                    )}
                    <span className="flex-1 truncate text-body">{d.goal}</span>
                    <span className="shrink-0 text-label text-muted-foreground">
                      {dateFmt.format(new Date(d.createdAt))}
                    </span>
                    <Button
                      aria-label={t('viewDispatchDetail')}
                      variant="ghost"
                      size="icon-sm"
                      className="shrink-0"
                      onClick={() => router.push(`/subagents/detail?id=${d.id}`)}
                    >
                      <Eye className="h-3.5 w-3.5" />
                    </Button>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>

        {queueQ.error ? (
          <Card>
            <CardContent>
              <ErrorState
                dense
                message={t('queueLoadFailed')}
                hint={toUserFriendlyMessage(queueQ.error)}
                onRetry={() => void queueQ.refetch()}
              />
            </CardContent>
          </Card>
        ) : (
          <QueueList
            queue={queueQ.data?.queue}
            isLoading={queueQ.isLoading}
            onItemClick={(id) => router.push(`/subagents/detail?id=${id}`)}
          />
        )}
      </div>

      <DispatchHistoryPanel />
    </PageShell>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
