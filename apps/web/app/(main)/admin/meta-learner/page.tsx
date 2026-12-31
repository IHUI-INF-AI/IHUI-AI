// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { toUserFriendlyMessage } from '@ihui/shared/utils'
import * as React from 'react'
import { useLocale, useTranslations } from 'next-intl'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Activity, Brain, Clock, RefreshCw, Zap } from 'lucide-react'

import { apiOrThrow } from '@/lib/api'
import { formatShortDateTime } from '@/lib/date-utils'
import { Loading, Badge, Button, Card, CardContent, CardHeader, CardTitle } from '@ihui/ui-react'
import { Alert } from '@/components/feedback'
import { AdminPageContainer, AdminPageTitle } from '@/components/common'
import { DataTable, type Column } from '@/components/data/DataTable'
import { AiAssistButton, AiDiagnosisCard } from '@/components/ai/ai-assist'
import { ErrorState } from '@/components/common/ErrorState'
import { type RefreshMemoryResult, refreshMemory } from '@ihui/api-client/endpoints/control-frames'

type LessonType = 'failure_pattern' | 'improvement_tip' | 'best_practice'
type RunStatus = 'running' | 'success' | 'failed' | 'skipped'

interface StatusData {
  learner: { totalLessons: number; byType: Record<string, number>; avgConfidence: number }
  scheduler: {
    enabled: boolean
    intervalSeconds: number
    minFailures: number
    running: boolean
    historyCount: number
  }
  skillEvolution: {
    enabled: boolean
    intervalSeconds: number
    minFailures: number
    maxSkillsPerRun: number
    running: boolean
    historyCount: number
  }
}

interface MetaLesson {
  lessonId: string
  lessonType: LessonType
  title: string
  content: string
  sourceSkills: string[]
  occurrenceCount: number
  confidence: number
}

interface HistoryEntry {
  triggered_at: string
  status: RunStatus
  duration_ms: number
  lessons_extracted: number
  error: string | null
}

interface AgentFailuresData {
  agentErrors: { total: number; byType: Record<string, number> }
  toolFailures: { total: number; byType: Record<string, number> }
  failedCheckpoints: number
  recent: Array<{ kind: string; errorType: string; error: string; time: string }>
}

const LESSON_BADGE: Record<LessonType, string> = {
  failure_pattern: 'border-transparent bg-danger-tint text-red-600',
  improvement_tip: 'border-transparent bg-warning-tint text-amber-600',
  best_practice: 'border-transparent bg-success-tint text-emerald-600',
}

const LESSON_I18N: Record<LessonType, string> = {
  failure_pattern: 'failurePattern',
  improvement_tip: 'improvementTip',
  best_practice: 'bestPractice',
}

const FAILURE_TYPE_BADGE: Record<string, string> = {
  timeout: 'border-transparent bg-warning-tint text-amber-600',
  connection: 'border-transparent bg-danger-tint text-red-600',
  http_5xx: 'border-transparent bg-danger-tint text-red-600',
  http_4xx: 'border-transparent bg-warning-tint text-amber-600',
  cancelled: 'border-transparent bg-muted-soft text-muted-foreground',
  unknown: 'border-transparent bg-muted text-muted-foreground',
}

const RUN_BADGE: Record<RunStatus, string> = {
  success: 'border-transparent bg-success-tint text-emerald-600',
  failed: 'border-transparent bg-danger-tint text-red-600',
  running: 'border-transparent bg-info-tint text-sky-600',
  skipped: 'border-transparent bg-muted text-muted-foreground',
}

const RUN_I18N: Record<RunStatus, string> = {
  success: 'success',
  failed: 'failed',
  running: 'running',
  skipped: 'skipped',
}

function EmptyState({
  icon,
  label,
  action,
}: {
  icon: React.ReactNode
  label: string
  action?: React.ReactNode
}) {
  return (
    <div className="flex flex-col items-center justify-center gap-2 rounded-lg py-10">
      {icon}
      <p className="text-body text-muted-foreground">{label}</p>
      {action ? <div className="pt-1">{action}</div> : null}
    </div>
  )
}

function LoadingRow({ label }: { label: string }) {
  return (
    <div className="empty-state-center">
      <Loading iconOnly size="md" className="mr-2 h-5 w-5" />
      {label}
    </div>
  )
}

export default function MetaLearnerPage() {
  const t = useTranslations('eduAi.metaLearner')
  const tc = useTranslations('common')
  const locale = useLocale()
  const queryClient = useQueryClient()

  const statusQuery = useQuery({
    queryKey: ['meta-learner', 'status'],
    queryFn: () => apiOrThrow<StatusData>('/api/admin/meta-learner/status'),
  })
  const lessonsQuery = useQuery({
    queryKey: ['meta-learner', 'lessons'],
    queryFn: () => apiOrThrow<{ lessons: MetaLesson[] }>('/api/admin/meta-learner/lessons'),
  })
  const historyQuery = useQuery({
    queryKey: ['meta-learner', 'history'],
    queryFn: () =>
      apiOrThrow<{ history: HistoryEntry[] }>('/api/admin/meta-learner/history?limit=20'),
  })
  const failuresQuery = useQuery({
    queryKey: ['meta-learner', 'agent-failures'],
    queryFn: () => apiOrThrow<AgentFailuresData>('/api/admin/meta-learner/agent-failures'),
  })
  const triggerMutation = useMutation({
    mutationFn: () =>
      apiOrThrow<{ status: string }>('/api/admin/meta-learner/trigger', { method: 'POST' }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['meta-learner'] }),
  })

  /**
   * 控制帧 `refresh_memory` —— 强制重扫持久化记忆源。
   *
   * 与同页「手动触发」(trigger)的分工:trigger 跑一次**学习**;refresh 只是
   * **重读**记忆源并把差额算出来 —— 用户在服务端外面改了记忆文件,这一帧决定
   * agent 什么时候才看得到。
   *
   * 两条纪律:
   * ① **读失败 ≠ 空**:refreshed=false 时必须把 error 载荷显示出来,并保留刷新前
   *    的总数 —— 把「读不到」报成「没有记忆」是这一族最典型的谎报。
   * ② 差额必须可见:added/removed/changed 三个名单列出来,否则用户无从判断
   *    「改了到底生效没有」。
   */
  const refreshMutation = useMutation({
    mutationFn: async (): Promise<RefreshMemoryResult> => {
      const res = await refreshMemory()
      if (!res.success || !res.data) {
        throw new Error(res.error || t('refreshFailed'))
      }
      return res.data
    },
    onSuccess: () => {
      // 重扫后元知识条数可能变了 —— 状态面板与列表都要跟着刷新
      void queryClient.invalidateQueries({ queryKey: ['meta-learner'] })
    },
  })

  const lessons = lessonsQuery.data?.lessons ?? []
  const history = historyQuery.data?.history ?? []

  const recentFailureColumns: Column<AgentFailuresData['recent'][number]>[] = [
    {
      key: 'errorType',
      title: t('errorType'),
      render: (r) => (
        <Badge className={FAILURE_TYPE_BADGE[r.errorType] ?? FAILURE_TYPE_BADGE.unknown}>
          {r.errorType}
        </Badge>
      ),
    },
    {
      key: 'error',
      title: t('title'),
      render: (r) => <span className="block max-w-md truncate">{r.error || '-'}</span>,
    },
    {
      key: 'time',
      title: t('runAt'),
      render: (r) => (
        <span className="text-muted-foreground">{formatShortDateTime(r.time, locale)}</span>
      ),
    },
  ]

  const lessonColumns: Column<MetaLesson>[] = [
    {
      key: 'lessonType',
      title: t('lessonType'),
      render: (lesson) => (
        <Badge className={LESSON_BADGE[lesson.lessonType]}>
          {t(LESSON_I18N[lesson.lessonType])}
        </Badge>
      ),
    },
    {
      key: 'title',
      title: t('title'),
      render: (lesson) => (
        <div className="max-w-xs">
          <p className="truncate">{lesson.title}</p>
          {lesson.content && (
            <p className="line-clamp-1 text-label text-muted-foreground">{lesson.content}</p>
          )}
        </div>
      ),
    },
    {
      key: 'confidence',
      title: t('confidence'),
      align: 'right',
      render: (lesson) => `${(lesson.confidence * 100).toFixed(0)}%`,
    },
    {
      key: 'occurrenceCount',
      title: t('occurrenceCount'),
      align: 'right',
      render: (lesson) => lesson.occurrenceCount,
    },
    {
      key: 'sourceSkills',
      title: t('sourceSkills'),
      render: (lesson) => (
        <div className="flex flex-wrap gap-1">
          {lesson.sourceSkills.map((s, i) => (
            <span key={`${i}-${s}`} className="rounded bg-muted px-1.5 py-0.5 text-label">
              {s}
            </span>
          ))}
        </div>
      ),
    },
  ]
  const status = statusQuery.data

  return (
    <AdminPageContainer>
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-1">
          <AdminPageTitle className="flex items-center gap-2">
            <Brain className="h-7 w-7 text-primary" />
            {t('title')}
          </AdminPageTitle>
          <p className="text-label text-muted-foreground">{t('subtitle')}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {/* 控制帧 `refresh_memory`:强制重扫持久化记忆源(与「手动触发」分工:那个跑学习,这个只重读) */}
          <Button
            variant="outline"
            onClick={() => refreshMutation.mutate()}
            disabled={refreshMutation.isPending}
            data-testid="meta-learner-refresh"
          >
            {refreshMutation.isPending ? (
              <Loading iconOnly size="md" className="mr-1.5 h-4 w-4" />
            ) : (
              <RefreshCw className="mr-1.5 h-4 w-4" />
            )}
            {t('refresh')}
          </Button>
          <Button onClick={() => triggerMutation.mutate()} disabled={triggerMutation.isPending}>
            {triggerMutation.isPending ? (
              <Loading iconOnly size="md" className="mr-1.5 h-4 w-4" />
            ) : (
              <Zap className="mr-1.5 h-4 w-4" />
            )}
            {t('trigger')}
          </Button>
        </div>
      </header>

      {triggerMutation.isSuccess && <Alert variant="success" title={t('triggerSuccess')} />}
      {triggerMutation.isError && (
        <ErrorState
          message={t('triggerError')}
          hint={toUserFriendlyMessage(triggerMutation.error)}
          dense
        />
      )}

      {/* 控制帧 `refresh_memory` 的回执:差额必须可见;读失败必须给原因(读不到 ≠ 空) */}
      {refreshMutation.isSuccess && refreshMutation.data && (
        <div
          data-testid="meta-learner-refresh-result"
          className="space-y-2 rounded-lg bg-card px-3 py-2.5 text-label"
        >
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <span className="font-medium text-foreground">
              {refreshMutation.data.refreshed ? t('refreshSuccess') : t('refreshReadFailed')}
            </span>
            <span className="text-muted-foreground">
              {t('refreshTotal', {
                before: refreshMutation.data.before,
                after: refreshMutation.data.totalLessons,
              })}
            </span>
            <span className="text-muted-foreground">
              {t('refreshLoadState')}: {refreshMutation.data.loadState}
            </span>
          </div>
          {!refreshMutation.data.refreshed && refreshMutation.data.error && (
            <p data-testid="meta-learner-refresh-error" className="text-destructive">
              {refreshMutation.data.error}
            </p>
          )}
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-muted-foreground">
            <span>
              {t('refreshAdded')}: {refreshMutation.data.added.length}
            </span>
            <span>
              {t('refreshRemoved')}: {refreshMutation.data.removed.length}
            </span>
            <span>
              {t('refreshChanged')}: {refreshMutation.data.changed.length}
            </span>
            <span>
              {t('refreshUnchanged')}: {refreshMutation.data.unchanged}
            </span>
          </div>
          {refreshMutation.data.added.length > 0 && (
            <p className="break-all text-muted-foreground">
              + {refreshMutation.data.added.join(', ')}
            </p>
          )}
          {refreshMutation.data.changed.length > 0 && (
            <p className="break-all text-muted-foreground">
              ~ {refreshMutation.data.changed.join(', ')}
            </p>
          )}
          {refreshMutation.data.removed.length > 0 && (
            <p className="break-all text-muted-foreground">
              − {refreshMutation.data.removed.join(', ')}
            </p>
          )}
          {refreshMutation.data.refreshed &&
            refreshMutation.data.added.length === 0 &&
            refreshMutation.data.removed.length === 0 &&
            refreshMutation.data.changed.length === 0 && (
              <p className="text-muted-foreground">{t('refreshNoChange')}</p>
            )}
        </div>
      )}
      {refreshMutation.isError && (
        <ErrorState
          message={t('refreshFailed')}
          hint={toUserFriendlyMessage(refreshMutation.error)}
          dense
        />
      )}

      <section className="space-y-3">
        <h2 className="flex items-center gap-2 section-title tracking-tight">
          <Activity className="h-5 w-5 text-primary" />
          {t('systemStatus')}
        </h2>
        {statusQuery.isLoading ? (
          <LoadingRow label={tc('loading')} />
        ) : statusQuery.isError ? (
          <ErrorState
            message={t('statusLoadFailed')}
            hint={toUserFriendlyMessage(statusQuery.error)}
            onRetry={() => void statusQuery.refetch()}
            retryLabel={t('retry')}
            dense
          />
        ) : status ? (
          <div className="grid grid-cols-1 gap-4 min-[640px]:grid-cols-3">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-base">
                  <Brain className="h-4 w-4 text-primary" />
                  {t('learner')}
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-1 text-body">
                <p className="text-muted-foreground">
                  {t('lessons')}: {status.learner.totalLessons}
                </p>
                <p className="text-muted-foreground">
                  {t('confidence')}: {(status.learner.avgConfidence * 100).toFixed(0)}%
                </p>
              </CardContent>
            </Card>
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-base">
                  <Clock className="h-4 w-4 text-primary" />
                  {t('scheduler')}
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-1 text-body">
                <Badge className={status.scheduler.enabled ? RUN_BADGE.success : RUN_BADGE.skipped}>
                  {status.scheduler.enabled ? t('enabled') : t('disabled')}
                </Badge>
                <p className="text-muted-foreground">
                  {t('history')}: {status.scheduler.historyCount}
                </p>
              </CardContent>
            </Card>
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-base">
                  <Zap className="h-4 w-4 text-primary" />
                  {t('skillEvolution')}
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-1 text-body">
                <Badge
                  className={status.skillEvolution.enabled ? RUN_BADGE.success : RUN_BADGE.skipped}
                >
                  {status.skillEvolution.enabled ? t('enabled') : t('disabled')}
                </Badge>
                <p className="text-muted-foreground">
                  {t('history')}: {status.skillEvolution.historyCount}
                </p>
              </CardContent>
            </Card>
          </div>
        ) : null}
      </section>

      <section className="space-y-3">
        <h2 className="flex items-center gap-2 section-title tracking-tight">
          <Activity className="h-5 w-5 text-primary" />
          {t('agentFailures')}
        </h2>
        {failuresQuery.isLoading ? (
          <LoadingRow label={tc('loading')} />
        ) : failuresQuery.isError ? (
          <ErrorState
            message={t('failureSamplesLoadFailed')}
            hint={toUserFriendlyMessage(failuresQuery.error)}
            onRetry={() => void failuresQuery.refetch()}
            retryLabel={t('retry')}
            dense
          />
        ) : (
          (() => {
            const f = failuresQuery.data
            if (!f) return null
            const typeBadge = FAILURE_TYPE_BADGE
            const byTypeRows = (m: Record<string, number>) =>
              Object.entries(m).map(([k, v]) => (
                <span
                  key={k}
                  className="flex items-center gap-1.5 text-label text-muted-foreground"
                >
                  <Badge className={typeBadge[k] ?? typeBadge.unknown}>{k}</Badge>
                  {v}
                </span>
              ))
            return (
              <>
                <div className="grid grid-cols-1 gap-4 min-[640px]:grid-cols-3">
                  <Card>
                    <CardHeader>
                      <CardTitle className="flex items-center gap-2 text-base">
                        <Activity className="h-4 w-4 text-primary" />
                        {t('agentErrors')}
                      </CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-1 text-body">
                      <p className="text-display font-medium">{f.agentErrors.total}</p>
                      <div className="flex flex-wrap gap-2">{byTypeRows(f.agentErrors.byType)}</div>
                    </CardContent>
                  </Card>
                  <Card>
                    <CardHeader>
                      <CardTitle className="flex items-center gap-2 text-base">
                        <Zap className="h-4 w-4 text-primary" />
                        {t('toolFailures')}
                      </CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-1 text-body">
                      <p className="text-display font-medium">{f.toolFailures.total}</p>
                      <div className="flex flex-wrap gap-2">
                        {byTypeRows(f.toolFailures.byType)}
                      </div>
                    </CardContent>
                  </Card>
                  <Card>
                    <CardHeader>
                      <CardTitle className="flex items-center gap-2 text-base">
                        <Clock className="h-4 w-4 text-primary" />
                        {t('failedCheckpoints')}
                      </CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-1 text-body">
                      <p className="text-display font-medium">{f.failedCheckpoints}</p>
                      <p className="text-label text-muted-foreground">
                        {t('lessonsExtracted')}: {t('recentFailures')}
                      </p>
                    </CardContent>
                  </Card>
                </div>
                <div className="space-y-1">
                  <p className="text-body font-medium text-muted-foreground">
                    {t('recentFailures')}
                  </p>
                  {f.recent.length === 0 ? (
                    <EmptyState
                      icon={<Activity className="h-8 w-8 text-muted-foreground" />}
                      label={t('noFailures')}
                    />
                  ) : (
                    <DataTable
                      columns={recentFailureColumns}
                      data={f.recent}
                      rowKey={(r, i) => `${i}-${r.time}`}
                    />
                  )}
                </div>
              </>
            )
          })()
        )}
      </section>

      <section className="space-y-3">
        <h2 className="flex items-center gap-2 section-title tracking-tight">
          <Brain className="h-5 w-5 text-primary" />
          {t('lessons')}
        </h2>
        {lessonsQuery.isLoading ? (
          <LoadingRow label={tc('loading')} />
        ) : lessonsQuery.isError ? (
          <div className="space-y-2">
            <ErrorState
              message={t('lessonsLoadFailed')}
              hint={toUserFriendlyMessage(lessonsQuery.error)}
              onRetry={() => void lessonsQuery.refetch()}
              retryLabel={t('retry')}
              dense
            />
            <AiDiagnosisCard
              ctx={{
                channel: 'list',
                errorCode: 'metaLearner.lessons_failed',
                errorText: toUserFriendlyMessage(lessonsQuery.error),
              }}
              actions={[
                {
                  id: 'reload-lessons',
                  label: t('refresh'),
                  confirm: false,
                  run: () => void lessonsQuery.refetch(),
                },
              ]}
              // 跨页面动作编排示范:先重载状态(读),再重扫记忆源(写),最后重载经验列表(读)。
              // 重扫是服务端重算,不可逆且没有回滚语义,故第 2 步不提供 rollback;写步会先汇总确认。
              plan={{
                id: 'meta-learner-rescan',
                title: `${t('refresh')} · ${t('systemStatus')}`,
                steps: [
                  {
                    id: 'reload-status',
                    label: t('systemStatus'),
                    kind: 'read',
                    run: () => statusQuery.refetch().then(() => undefined),
                  },
                  {
                    id: 'rescan-memory',
                    label: t('refresh'),
                    kind: 'write',
                    run: () => refreshMutation.mutateAsync().then(() => undefined),
                  },
                  {
                    id: 'reload-lessons',
                    label: t('lessons'),
                    kind: 'read',
                    run: () => lessonsQuery.refetch().then(() => undefined),
                  },
                ],
              }}
            />
          </div>
        ) : lessons.length === 0 ? (
          <EmptyState
            icon={<Brain className="h-8 w-8 text-muted-foreground" />}
            label={t('noLessons')}
            action={
              <AiDiagnosisCard
                ctx={{ channel: 'list', errorCode: 'metaLearner.lessons_empty' }}
                actions={[
                  {
                    id: 'refresh-memory',
                    label: t('refresh'),
                    run: () => refreshMutation.mutate(),
                  },
                ]}
              />
            }
          />
        ) : (
          <DataTable columns={lessonColumns} data={lessons} rowKey={(lesson) => lesson.lessonId} />
        )}
      </section>

      <section className="space-y-3">
        <h2 className="flex items-center gap-2 section-title tracking-tight">
          <Clock className="h-5 w-5 text-primary" />
          {t('history')}
        </h2>
        {historyQuery.isLoading ? (
          <LoadingRow label={tc('loading')} />
        ) : historyQuery.isError ? (
          <div className="space-y-2">
            <ErrorState
              message={t('historyLoadFailed')}
              hint={toUserFriendlyMessage(historyQuery.error)}
              onRetry={() => void historyQuery.refetch()}
              retryLabel={t('retry')}
              dense
            />
            <AiDiagnosisCard
              ctx={{
                channel: 'list',
                errorCode: 'metaLearner.history_failed',
                errorText: toUserFriendlyMessage(historyQuery.error),
              }}
              actions={[
                {
                  id: 'reload-history',
                  label: t('refresh'),
                  confirm: false,
                  run: () => void historyQuery.refetch(),
                },
              ]}
            />
          </div>
        ) : history.length === 0 ? (
          <EmptyState
            icon={<Clock className="h-8 w-8 text-muted-foreground" />}
            label={t('noHistory')}
            action={
              <AiAssistButton ctx={{ channel: 'list', errorCode: 'metaLearner.history_empty' }} />
            }
          />
        ) : (
          <div className="space-y-2">
            {history.map((entry, i) => (
              <Card key={`${i}-${entry.triggered_at}`}>
                <CardContent className="min-[640px]:p-3 flex flex-wrap items-center gap-3 p-3 text-body">
                  <Badge className={RUN_BADGE[entry.status]}>{t(RUN_I18N[entry.status])}</Badge>
                  <span className="text-muted-foreground">
                    {t('runAt')}: {formatShortDateTime(entry.triggered_at, locale)}
                  </span>
                  <span className="text-muted-foreground">
                    {t('duration')}: {(entry.duration_ms / 1000).toFixed(1)}s
                  </span>
                  <span className="text-muted-foreground">
                    {t('lessonsExtracted')}: {entry.lessons_extracted}
                  </span>
                  {entry.error && <span className="text-red-600">{entry.error}</span>}
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </section>
    </AdminPageContainer>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠