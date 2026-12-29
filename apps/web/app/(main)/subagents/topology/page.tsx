// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { toUserFriendlyMessage } from '@ihui/shared/utils'
import * as React from 'react'
import { useTranslations } from 'next-intl'
import { useRouter } from 'next/navigation'
import { useQuery } from '@tanstack/react-query'
import { ArrowLeft, Network } from 'lucide-react'
import { Button, Loading, Card, CardContent, CardHeader, CardTitle } from '@ihui/ui-react'
import { fetchTopology } from '@/lib/subagents-api'
import { useAuthGate } from '@/hooks/use-auth-gate'
import {
  SwarmTopologyView,
  SWARM_ROLE_LABEL,
  SWARM_STATUS_LABEL,
} from '@/components/subagents/SwarmTopologyView'
import { ErrorState } from '@/components/common/ErrorState'
import type { AgentRole, DispatchStatus } from '@ihui/shared/subagents/index'

const ROLE_DOT: Record<AgentRole, string> = {
  researcher: 'bg-indigo-500',
  coder: 'bg-emerald-500',
  reviewer: 'bg-amber-500',
  architect: 'bg-purple-500',
  debugger: 'bg-rose-500',
}
const STATUS_DOT: Record<DispatchStatus, string> = {
  pending: 'bg-slate-400',
  running: 'bg-blue-500',
  completed: 'bg-emerald-500',
  failed: 'bg-rose-500',
  cancelled: 'bg-slate-400',
  paused: 'bg-amber-500',
}

export default function SubagentTopologyPage() {
  const t = useTranslations('subagentTopology')
  const router = useRouter()
  // 登录态门(与签到助手同型):未就绪/未登录不发注定 401 的挂载请求
  const { allow } = useAuthGate()
  const topoQ = useQuery({
    queryKey: ['subagents', 'topology'],
    queryFn: fetchTopology,
    refetchInterval: 5000,
    enabled: allow,
  })

  const topology = topoQ.data?.topology
  const roles = React.useMemo(
    () => Array.from(new Set(topology?.nodes.map((n) => n.agentRole) ?? [])),
    [topology],
  )
  const statuses = React.useMemo(
    () => Array.from(new Set(topology?.nodes.map((n) => n.status) ?? [])),
    [topology],
  )

  return (
    <div className="px-4 py-4 mx-auto w-full max-w-6xl space-y-4">
      <Button
        variant="bare"
        size="auto"
        type="button"
        onClick={() => router.push('/subagents')}
        className="inline-flex items-center gap-1 text-body text-muted-foreground transition-colors hover:text-foreground"
      >
        <ArrowLeft className="h-4 w-4" />
        {t('pageBack')}
      </Button>

      <div className="flex items-start justify-between">
        <div>
          <h1 className="flex items-center gap-2 page-title">
            <Network className="h-6 w-6 text-primary" />
            {t('pageTitle')}
          </h1>
          <p className="page-subtitle">{t('pageSubtitle')}</p>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-label">
        {roles.map((r) => (
          <span key={r} className="inline-flex items-center gap-1.5">
            <span className={`h-2 w-2 rounded ${ROLE_DOT[r]}`} />
            {t(SWARM_ROLE_LABEL[r])}
          </span>
        ))}
        <span className="text-muted-foreground">·</span>
        {statuses.map((s) => (
          <span key={s} className="inline-flex items-center gap-1.5">
            <span className={`h-2 w-2 rounded ${STATUS_DOT[s]}`} />
            {t(SWARM_STATUS_LABEL[s])}
          </span>
        ))}
      </div>

      <Card>
        <CardHeader className="p-3">
          <CardTitle className="text-body">
            {t('pageCount', {
              nodes: topology?.nodes.length ?? 0,
              edges: topology?.edges.length ?? 0,
            })}
          </CardTitle>
        </CardHeader>
        <CardContent className="min-[640px]:p-3 p-3 pt-0">
          {topoQ.isLoading ? (
            <div className="empty-state-center">
              <Loading iconOnly size="md" className="mr-2 h-4 w-4" />
              {t('pageLoading')}
            </div>
          ) : topoQ.error ? (
            <ErrorState
              dense
              message={t('pageLoadFailed')}
              hint={toUserFriendlyMessage(topoQ.error)}
              onRetry={() => void topoQ.refetch()}
            />
          ) : (
            <SwarmTopologyView topology={topology} />
          )}
        </CardContent>
      </Card>
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
