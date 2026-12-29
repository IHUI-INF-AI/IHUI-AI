// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import dynamic from 'next/dynamic'
import { useLocale, useTranslations } from 'next-intl'
import { useRouter, useSearchParams } from 'next/navigation'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { ArrowLeft, Ban, Play } from 'lucide-react'
import { Loading, Button, Card, CardContent, CardHeader, CardTitle } from '@ihui/ui-react'
import { Tooltip } from '@/components/feedback'
import { getAllSubagentDispatches } from '@ihui/api-client'
import {
  fetchDispatchDag,
  fetchDispatchQuotas,
  fetchDispatchMessages,
  cancelDispatch,
  resumeDispatch,
} from '@/lib/subagents-api'
import { useAuthGate } from '@/hooks/use-auth-gate'
import { AgentMessageList } from '@/components/subagents/AgentMessageList'
import { QuotaBar as QuotaBarShared } from '@/components/subagents/QuotaBar'
import type { AgentRole, DispatchPriority } from '@ihui/shared/subagents/index'
import { dispatchStatusLabel } from '@ihui/shared/subagents/index'
import { createDateFormatter } from '@/lib/date-format'

/** DAG 拓扑依赖 @xyflow/react:仅在派单 DAG 数据就绪渲染时加载,不进入详情页首屏入口。 */
const DagGraph = dynamic(() => import('@/components/subagents/DagGraph').then((m) => m.DagGraph), {
  loading: () => null,
})

// /subagents/all 会带扩展状态(queued/interrupted/preempted/quota_exceeded),
// 用 string 键兜住,查到不认识的扩展态按原字面量直显,不落成 "undefined"(2026-11-08 P2)。
const STATUS_BADGE: Record<string, string> = {
  pending: 'bg-slate-100 text-slate-700 dark:bg-slate-900 dark:text-slate-300',
  running: 'bg-blue-100 text-blue-700 dark:bg-blue-950 dark:text-blue-300',
  completed: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300',
  failed: 'bg-rose-100 text-rose-700 dark:bg-rose-950 dark:text-rose-300',
  cancelled: 'bg-slate-100 text-slate-700 dark:bg-slate-900 dark:text-slate-300',
  paused: 'bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-300',
  queued: 'bg-sky-100 text-sky-700 dark:bg-sky-950 dark:text-sky-300',
  interrupted: 'bg-slate-100 text-slate-700 dark:bg-slate-900 dark:text-slate-300',
  preempted: 'bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-300',
  quota_exceeded: 'bg-rose-100 text-rose-700 dark:bg-rose-950 dark:text-rose-300',
}
const STATUS_BADGE_FALLBACK = 'bg-slate-100 text-slate-700 dark:bg-slate-900 dark:text-slate-300'
const ROLE_KEY: Record<AgentRole, string> = {
  researcher: 'roleResearcher',
  coder: 'roleCoder',
  reviewer: 'roleReviewer',
  architect: 'roleArchitect',
  debugger: 'roleDebugger',
}
const PRIORITY_KEY: Record<DispatchPriority, string> = {
  low: 'priorityLow',
  normal: 'priorityNormal',
  high: 'priorityHigh',
  urgent: 'priorityUrgent',
}

function QuotaBar({
  label,
  used,
  total,
  unit,
}: {
  label: string
  used: number
  total: number
  unit: string
}) {
  return <QuotaBarShared label={label} used={used} total={total} unit={unit} />
}

export default function SubagentDetailClient() {
  const t = useTranslations('subagentDetail')
  const locale = useLocale()
  const dateFmt = React.useMemo(() => createDateFormatter(locale, 'yearMonthDayTime'), [locale])
  const searchParams = useSearchParams()
  const id = searchParams.get('id') ?? ''
  const router = useRouter()
  const qc = useQueryClient()
  // 登录态门(与签到助手同型):未就绪/未登录不发注定 401 的挂载请求
  const { allow } = useAuthGate()

  // 详情页必须能打开终态派单:数据源改 /subagents/all(active 只是 pending/running 子集),
  // 否则 completed 单恒落到「不存在或已结束」分支(2026-11-08 P2)。
  const allQ = useQuery({
    queryKey: ['subagents', 'detail', id],
    queryFn: () => getAllSubagentDispatches({ limit: 1, id }),
    refetchInterval: 5000,
    enabled: allow && !!id,
  })
  const dagQ = useQuery({
    queryKey: ['subagents', id, 'dag'],
    queryFn: () => fetchDispatchDag(id),
    enabled: allow && !!id,
  })
  const quotasQ = useQuery({
    queryKey: ['subagents', id, 'quotas'],
    queryFn: () => fetchDispatchQuotas(id),
    enabled: allow && !!id,
  })
  const msgsQ = useQuery({
    queryKey: ['subagents', id, 'messages'],
    queryFn: () => fetchDispatchMessages(id),
    enabled: allow && !!id,
    refetchInterval: 3000,
  })

  const dispatch = allQ.data?.dispatches.find((d) => d.id === id)

  const cancelMut = useMutation({
    mutationFn: () => cancelDispatch(id),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['subagents'] }),
  })
  const resumeMut = useMutation({
    mutationFn: () => resumeDispatch(id),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['subagents'] }),
  })

  if (!id) {
    return <div className="py-10 text-center text-body text-muted-foreground">{t('missingId')}</div>
  }

  return (
    <div className="px-4 py-4 mx-auto w-full max-w-5xl space-y-4">
      <Button
        variant="bare"
        size="auto"
        type="button"
        onClick={() => router.push('/subagents')}
        className="inline-flex items-center gap-1 text-body text-muted-foreground transition-colors hover:text-foreground"
      >
        <ArrowLeft className="h-4 w-4" />
        {t('backList')}
      </Button>

      <Card>
        <CardHeader className="p-3">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0 flex-1 space-y-1">
              <Tooltip content={dispatch?.goal ?? t('dispatchTitle', { id })}>
                <CardTitle className="truncate text-base">
                  {dispatch?.goal ?? t('dispatchTitle', { id })}
                </CardTitle>
              </Tooltip>
              <p className="text-label text-muted-foreground">ID: {id}</p>
            </div>
            {dispatch && (
              <div className="flex gap-2">
                {dispatch.status === 'paused' && (
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={resumeMut.isPending}
                    onClick={() => resumeMut.mutate()}
                  >
                    {resumeMut.isPending ? (
                      <Loading iconOnly size="md" className="h-3.5 w-3.5" />
                    ) : (
                      <Play className="h-3.5 w-3.5" />
                    )}
                    {t('resume')}
                  </Button>
                )}
                {(dispatch.status === 'pending' ||
                  dispatch.status === 'running' ||
                  dispatch.status === 'paused') && (
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={cancelMut.isPending}
                    onClick={() => cancelMut.mutate()}
                  >
                    {cancelMut.isPending ? (
                      <Loading iconOnly size="md" className="h-3.5 w-3.5" />
                    ) : (
                      <Ban className="h-3.5 w-3.5" />
                    )}
                    {t('cancel')}
                  </Button>
                )}
              </div>
            )}
          </div>
        </CardHeader>
        <CardContent className="min-[640px]:p-3 p-3 pt-0">
          {!dispatch ? (
            <p className="py-6 text-center text-body text-muted-foreground">
              {allQ.isLoading ? t('loading') : t('notFound')}
            </p>
          ) : (
            <div className="grid grid-cols-1 gap-3 min-[640px]:grid-cols-2 min-[768px]:grid-cols-4">
              <div>
                <p className="text-label text-muted-foreground">{t('status')}</p>
                <span
                  className={`mt-1 inline-block rounded px-1.5 py-0.5 text-label font-medium ${STATUS_BADGE[dispatch.status] ?? STATUS_BADGE_FALLBACK}`}
                >
                  {dispatchStatusLabel(dispatch.status)}
                </span>
              </div>
              {dispatch.metrics && (
                <div>
                  <p className="text-label text-muted-foreground">{t('toolCalls')}</p>
                  <p
                    className={`mt-1 text-body tabular-nums ${
                      typeof dispatch.metrics.toolCalls === 'number' &&
                      dispatch.metrics.toolCalls > 0
                        ? ''
                        : 'text-amber-600 dark:text-amber-400'
                    }`}
                  >
                    {typeof dispatch.metrics.toolCalls === 'number'
                      ? t('toolCallsCount', { count: dispatch.metrics.toolCalls })
                      : t('undetermined')}
                  </p>
                </div>
              )}
              {dispatch.agentRole && (
                <div>
                  <p className="text-label text-muted-foreground">{t('role')}</p>
                  <p className="mt-1 text-body">{t(ROLE_KEY[dispatch.agentRole])}</p>
                </div>
              )}
              {dispatch.priority && (
                <div>
                  <p className="text-label text-muted-foreground">{t('priority')}</p>
                  <p className="mt-1 text-body">{t(PRIORITY_KEY[dispatch.priority])}</p>
                </div>
              )}
              <div>
                <p className="text-label text-muted-foreground">{t('createdAt')}</p>
                <p className="mt-1 text-body tabular-nums">
                  {dateFmt.format(new Date(dispatch.createdAt))}
                </p>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {dispatch && (dispatch.result || dispatch.errorMessage) && (
        <Card>
          <CardHeader className="p-3">
            <CardTitle className="text-body">{t('execResult')}</CardTitle>
          </CardHeader>
          <CardContent className="min-[640px]:p-3 p-3 pt-0">
            {dispatch.result ? (
              <pre className="max-h-96 overflow-auto whitespace-pre-wrap break-words text-body">
                {dispatch.result}
              </pre>
            ) : (
              <p className="text-body text-rose-600 dark:text-rose-400">{dispatch.errorMessage}</p>
            )}
          </CardContent>
        </Card>
      )}

      <div className="grid grid-cols-1 gap-4 min-[1024px]:grid-cols-2">
        <Card>
          <CardHeader className="p-3">
            <CardTitle className="text-body">{t('dag')}</CardTitle>
          </CardHeader>
          <CardContent className="min-[640px]:p-3 p-3 pt-0">
            {dagQ.isLoading ? (
              <div className="flex items-center justify-center py-10 text-muted-foreground">
                <Loading iconOnly size="md" className="mr-2 h-4 w-4" />
                {t('loading')}
              </div>
            ) : (
              <DagGraph dag={dagQ.data} />
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="p-3">
            <CardTitle className="text-body">{t('quotas')}</CardTitle>
          </CardHeader>
          <CardContent className="min-[640px]:p-3 p-3 pt-0">
            {quotasQ.isLoading || !quotasQ.data ? (
              <p className="py-6 text-center text-body text-muted-foreground">
                {quotasQ.isLoading ? t('loading') : t('noQuota')}
              </p>
            ) : (
              <div className="space-y-3">
                <QuotaBar
                  label={t('quotaTime')}
                  used={quotasQ.data.used.elapsedMs}
                  total={quotasQ.data.quota.timeoutMs}
                  unit="ms"
                />
                <QuotaBar
                  label="Token"
                  used={quotasQ.data.used.tokensUsed}
                  total={quotasQ.data.quota.tokenQuota}
                  unit=""
                />
                <QuotaBar
                  label={t('quotaRetry')}
                  used={quotasQ.data.used.retriesUsed}
                  total={quotasQ.data.quota.maxRetries}
                  unit={t('quotaUnitTimes')}
                />
                {quotasQ.data.exceeded && (
                  <p className="text-label font-medium text-rose-600 dark:text-rose-400">
                    {t('quotaExceeded')}
                  </p>
                )}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      <AgentMessageList messages={msgsQ.data?.messages} isLoading={msgsQ.isLoading} />
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
