// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { toFriendlyOr } from '@ihui/shared/utils/error-messages'
import { formatDurationCompactMs } from '@ihui/shared/utils/format-duration'

import { isRecord } from '@ihui/shared/utils/record-guard'

import * as React from 'react'
import { useTranslations } from 'next-intl'
import {
  CheckCircle2,
  Clock,
  Gauge,
  Play,
  RefreshCw,
  RotateCcw,
  Workflow,
  XCircle,
} from 'lucide-react'
import {
  Loading,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  TapTarget,
  Textarea,
  NativeSelect,
  Input,
  StatusPill,
} from '@ihui/ui-react'
import { Alert } from '@/components/feedback/Alert'
import { fetchAiServiceJson } from '@/lib/api'
import { formatPercent } from '@/lib/format'
import { cn } from '@/lib/utils'
import { AiAlert } from '@/components/ai/ai-assist'
import { PageShell } from '@/components/common'

// 未显式配置 ai-service 地址时走同源 /api/forge，由 next.config.ts 白名单反代到 8803；
// 避免生产 CSP 禁止浏览器直连本机端口，也避免云用户访问到自己设备上的 8803。
const AI_SERVICE_URL = process.env.NEXT_PUBLIC_AI_SERVICE_URL ?? ''

interface RunProgress {
  total: number
  done: number
  percent: number
}

interface RunSummary {
  run_id: string
  title: string
  template: string
  status: string
  current_stage: string
  round: number
  progress: RunProgress
  team_id: string
  created_at: string
  updated_at: string
}

interface StageState {
  key: string
  name: string
  agent: string
  gate: string
  rework_to: string
  instruction: string
  status: string
  output: string
  verdict: string
  round: number
  started_at: string
  ended_at: string
  duration_ms: number
}

interface RunEvent {
  type: string
  at: string
  round: number
  stage?: string
  from_stage?: string
  to_stage?: string
  verdict?: string
  reason?: string
  duration_ms?: number
}

interface RunDetail extends RunSummary {
  objective: string
  max_rounds: number
  stages: StageState[]
  events: RunEvent[]
  workspaces: Record<string, string>
  error: string
  completed_at: string
  total_duration_ms: number
}

interface Metrics {
  total: number
  finished: number
  completed: number
  delivery_rate: number
  avg_rounds: number
  rework_count: number
  avg_duration_ms: number
  stage_failures: Record<string, number>
  definition: string
}

const STATUS_TONE: Record<string, string> = {
  pending: 'bg-slate-500/10 text-slate-600',
  running: 'bg-sky-500/10 text-sky-600',
  completed: 'bg-emerald-500/10 text-emerald-600',
  blocked: 'bg-amber-500/10 text-amber-600',
  failed: 'bg-rose-500/10 text-rose-600',
  interrupted: 'bg-orange-500/10 text-orange-600',
  cancelled: 'bg-slate-500/10 text-slate-500',
}

const STAGE_TONE: Record<string, string> = {
  pending: 'bg-slate-500/10 text-slate-500',
  running: 'bg-sky-500/10 text-sky-600',
  done: 'bg-emerald-500/10 text-emerald-600',
  failed: 'bg-rose-500/10 text-rose-600',
  rework: 'bg-amber-500/10 text-amber-600',
}

const RUN_STATUS_KEY: Record<string, string> = {
  pending: 'statusPending',
  running: 'statusRunning',
  completed: 'statusCompleted',
  blocked: 'statusBlocked',
  failed: 'statusFailed',
  interrupted: 'statusInterrupted',
  cancelled: 'statusCancelled',
}

const STAGE_STATUS_KEY: Record<string, string> = {
  pending: 'stagePending',
  running: 'stageRunning',
  done: 'stageDone',
  failed: 'stageFailed',
  rework: 'stageRework',
}

const STAGE_NAME_KEY: Record<string, string> = {
  plan: 'stagePlan',
  design: 'stageDesign',
  implement: 'stageImplement',
  test: 'stageTest',
  review: 'stageReview',
  merge: 'stageMerge',
}

const EVENT_LABEL_KEY: Record<string, string> = {
  created: 'eventCreated',
  started: 'eventStarted',
  stage_done: 'eventStageDone',
  stage_failed: 'eventStageFailed',
  gate_rejected: 'eventGateRejected',
  rework: 'eventRework',
  completed: 'eventCompleted',
  blocked: 'eventBlocked',
  exception: 'eventException',
  cancelled: 'eventCancelled',
}

const AGENT_NAME_KEY: Record<string, string> = {
  architect: 'roleArchitect',
  coder: 'roleCoder',
  'test-engineer': 'roleTestEngineer',
  reviewer: 'roleReviewer',
  devops: 'roleDevops',
}

const VERDICT_LABEL_KEY: Record<string, string> = {
  approve: 'verdictApprove',
  revise: 'verdictRevise',
  pass: 'verdictPass',
  fail: 'verdictFail',
}

async function apiFetch<T>(
  path: string,
  fallback: string,
  init?: { method?: string; body?: string },
): Promise<T> {
  const res = await fetchAiServiceJson<unknown>(`${AI_SERVICE_URL}${path}`, init)
  if (!res.success) throw new Error(res.error ?? fallback)
  const json = res.data
  if (!isRecord(json)) throw new Error(fallback)
  if (json.code !== 0) {
    throw new Error(typeof json.message === 'string' ? json.message : fallback)
  }
  return json.data as T
}

function formatTime(ts?: string): string {
  if (!ts) return '-'
  const date = new Date(ts)
  if (Number.isNaN(date.getTime())) return ts
  return date.toLocaleString()
}

function formatDuration(ms: number): string {
  return formatDurationCompactMs(ms, { empty: '-', emptyOnZero: true, roundSubMs: true })
}

export default function ForgePage() {
  const t = useTranslations('eduAi.forge')
  const [metrics, setMetrics] = React.useState<Metrics | null>(null)
  const [runs, setRuns] = React.useState<RunSummary[]>([])
  const [detail, setDetail] = React.useState<RunDetail | null>(null)
  const [selectedId, setSelectedId] = React.useState<string>('')
  const [loading, setLoading] = React.useState(false)
  const [submitting, setSubmitting] = React.useState(false)
  const [error, setError] = React.useState<string | null>(null)

  const [objective, setObjective] = React.useState('')
  const [title, setTitle] = React.useState('')
  const [template, setTemplate] = React.useState('standard')
  const [maxRounds, setMaxRounds] = React.useState(3)

  const stageLabel = React.useCallback(
    (key: string): string => {
      const labelKey = STAGE_NAME_KEY[key]
      return labelKey ? t(labelKey as never) : key
    },
    [t],
  )

  const eventLabel = (type: string): string => {
    const labelKey = EVENT_LABEL_KEY[type]
    return labelKey ? t(labelKey as never) : type
  }

  const agentLabel = (agent: string): string => {
    const labelKey = AGENT_NAME_KEY[agent]
    return labelKey ? t(labelKey as never) : agent
  }

  const verdictLabel = (verdict: string): string => {
    const labelKey = VERDICT_LABEL_KEY[verdict]
    return labelKey ? t(labelKey as never) : verdict
  }

  const load = React.useCallback(
    async (focusId?: string) => {
      setLoading(true)
      setError(null)
      try {
        const [metricsData, runsData] = await Promise.all([
          apiFetch<Metrics>('/api/forge/metrics', t('errorFallback')),
          apiFetch<RunSummary[]>('/api/forge/runs?limit=20', t('errorFallback')),
        ])
        setMetrics(metricsData)
        setRuns(runsData)
        const targetId = focusId ?? selectedId
        if (targetId) {
          const run = await apiFetch<RunDetail>(`/api/forge/runs/${targetId}`, t('errorFallback'))
          setDetail(run)
        }
      } catch (e) {
        setError(toFriendlyOr(e, t('errorFallback')))
      } finally {
        setLoading(false)
      }
    },
    [selectedId, t],
  )

  React.useEffect(() => {
    void load()
  }, [load])

  React.useEffect(() => {
    const timer = window.setInterval(() => {
      void load()
    }, 5000)
    return () => window.clearInterval(timer)
  }, [load])

  const startRun = async () => {
    if (!objective.trim()) return
    setSubmitting(true)
    setError(null)
    try {
      const created = await apiFetch<RunDetail>('/api/forge/runs', t('errorFallback'), {
        method: 'POST',
        body: JSON.stringify({
          objective: objective.trim(),
          title: title.trim(),
          template,
          max_rounds: maxRounds,
        }),
      })
      setSelectedId(created.run_id)
      setObjective('')
      setTitle('')
      await apiFetch(`/api/forge/runs/${created.run_id}/execute`, t('errorFallback'), {
        method: 'POST',
        body: JSON.stringify({ wait: false }),
      })
      await load(created.run_id)
    } catch (e) {
      setError(toFriendlyOr(e, t('errorFallback')))
    } finally {
      setSubmitting(false)
    }
  }

  const resumeRun = async (runId: string) => {
    setError(null)
    try {
      await apiFetch(`/api/forge/runs/${runId}/execute`, t('errorFallback'), {
        method: 'POST',
        body: JSON.stringify({ wait: false }),
      })
      await load(runId)
    } catch (e) {
      setError(toFriendlyOr(e, t('errorFallback')))
    }
  }

  const selectRun = async (runId: string) => {
    setSelectedId(runId)
    setError(null)
    try {
      setDetail(await apiFetch<RunDetail>(`/api/forge/runs/${runId}`, t('errorFallback')))
    } catch (e) {
      setError(toFriendlyOr(e, t('errorFallback')))
    }
  }

  return (
    <PageShell className="space-y-6">
      <div className="flex items-center gap-3">
        <div className="flex-1">
          <h1 className="flex items-center gap-2 text-display font-semibold">
            <Workflow className="h-6 w-6 text-sky-500" />
            {t('title')}
          </h1>
          <p className="font-[weight:inherit] page-subtitle">{t('subtitle')}</p>
        </div>
        <Button variant="outline" size="sm" onClick={() => void load()} disabled={loading}>
          {loading ? (
            <Loading iconOnly size="md" className="mr-2 h-4 w-4" />
          ) : (
            <RefreshCw className="mr-2 h-4 w-4" />
          )}
          {t('refresh')}
        </Button>
      </div>

      {error ? (
        <AiAlert
          ctx={{ channel: 'list', errorCode: 'page.forge.error' }}
          variant="danger"
          description={error}
        />
      ) : null}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <MetricCard
          icon={<Gauge className="h-5 w-5 text-emerald-500" />}
          label={t('deliveryRate')}
          value={metrics ? formatPercent(metrics.delivery_rate) : '-'}
          hint={metrics ? `${metrics.completed} / ${metrics.finished}` : undefined}
        />
        <MetricCard
          icon={<CheckCircle2 className="h-5 w-5 text-sky-500" />}
          label={t('completedCount')}
          value={metrics ? String(metrics.completed) : '-'}
          hint={metrics ? `${t('runs')} ${metrics.total}` : undefined}
        />
        <MetricCard
          icon={<RotateCcw className="h-5 w-5 text-amber-500" />}
          label={t('avgRounds')}
          value={metrics ? String(metrics.avg_rounds) : '-'}
          hint={metrics ? `${t('reworkCount')} ${metrics.rework_count}` : undefined}
        />
        <MetricCard
          icon={<Clock className="h-5 w-5 text-violet-500" />}
          label={t('duration')}
          value={metrics ? formatDuration(metrics.avg_duration_ms) : '-'}
          hint={metrics?.definition}
        />
      </div>

      <div className="grid gap-6 lg:grid-cols-5">
        <div className="space-y-4 lg:col-span-2">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">{t('newRun')}</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="space-y-1">
                <label className="text-body font-medium" htmlFor="forge-objective">
                  {t('objective')}
                </label>
                <Textarea
                  id="forge-objective"
                  className="font-[weight:inherit] min-h-24 w-full rounded-md border border-line-container bg-background px-3 py-2 text-body focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-line-focus"
                  placeholder={t('objectivePlaceholder')}
                  value={objective}
                  onChange={(event) => setObjective(event.target.value)}
                />
              </div>
              <div className="space-y-1">
                <label className="text-body font-medium" htmlFor="forge-title">
                  {t('runTitle')}
                </label>
                <Input
                  id="forge-title"
                  className="font-[weight:inherit] h-9 w-full rounded-md border border-line-container bg-background px-3 text-body focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-line-focus"
                  placeholder={t('runTitlePlaceholder')}
                  value={title}
                  onChange={(event) => setTitle(event.target.value)}
                />
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1">
                  <label className="text-body font-medium" htmlFor="forge-template">
                    {t('template')}
                  </label>
                  <NativeSelect
                    id="forge-template"
                    className="font-[weight:inherit] h-9 w-full rounded-md border border-line-container bg-background px-2 text-body"
                    value={template}
                    onChange={(event) => setTemplate(event.target.value)}
                  >
                    <option value="standard">{t('templateStandard')}</option>
                    <option value="quick">{t('templateQuick')}</option>
                  </NativeSelect>
                </div>
                <div className="space-y-1">
                  <label className="text-body font-medium" htmlFor="forge-rounds">
                    {t('maxRounds')}
                  </label>
                  <NativeSelect
                    id="forge-rounds"
                    className="font-[weight:inherit] h-9 w-full rounded-md border border-line-container bg-background px-2 text-body"
                    value={maxRounds}
                    onChange={(event) => setMaxRounds(Number(event.target.value))}
                  >
                    {[1, 2, 3, 4, 5, 6].map((value) => (
                      <option key={value} value={value}>
                        {value}
                      </option>
                    ))}
                  </NativeSelect>
                </div>
              </div>
              <Button
                className="w-full"
                onClick={() => void startRun()}
                disabled={submitting || !objective.trim()}
              >
                {submitting ? (
                  <Loading iconOnly size="md" className="mr-2 h-4 w-4" />
                ) : (
                  <Play className="mr-2 h-4 w-4" />
                )}
                {submitting ? t('starting') : t('start')}
              </Button>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">{t('runs')}</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              {runs.length === 0 ? (
                <p className="font-[weight:inherit] text-body text-muted-foreground">
                  {loading ? t('loading') : t('noRuns')}
                </p>
              ) : (
                runs.map((run) => (
                  <TapTarget
                    key={run.run_id}
                    type="button"
                    onClick={() => void selectRun(run.run_id)}
                    className={cn(
                      'w-full rounded-md border border-line-container p-3 text-left transition hover:bg-muted/50',
                      selectedId === run.run_id && 'bg-sky-500/5',
                    )}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate text-body font-medium">{run.title}</span>
                      <StatusPill
                        className={cn(
                          'font-[weight:inherit] shrink-0 rounded-md px-2 py-0.5 text-label',
                          STATUS_TONE[run.status] ?? STATUS_TONE.pending,
                        )}
                      >
                        {t((RUN_STATUS_KEY[run.status] ?? 'statusPending') as never)}
                      </StatusPill>
                    </div>
                    <div className="font-[weight:inherit] mt-2 flex items-center gap-3 text-label text-muted-foreground">
                      <span>
                        {run.progress.done}/{run.progress.total} · {run.progress.percent}%
                      </span>
                      <span>
                        {t('round')} {run.round}
                      </span>
                      {run.current_stage ? <span>{stageLabel(run.current_stage)}</span> : null}
                    </div>
                  </TapTarget>
                ))
              )}
            </CardContent>
          </Card>
        </div>

        <div className="lg:col-span-3">
          {detail ? (
            <Card>
              <CardHeader>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <CardTitle className="text-base">{detail.title}</CardTitle>
                  <div className="flex items-center gap-2">
                    <StatusPill
                      className={cn(
                        'font-[weight:inherit] rounded-md px-2 py-0.5 text-label',
                        STATUS_TONE[detail.status] ?? STATUS_TONE.pending,
                      )}
                    >
                      {t((RUN_STATUS_KEY[detail.status] ?? 'statusPending') as never)}
                    </StatusPill>
                    {detail.status === 'interrupted' || detail.status === 'failed' ? (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => void resumeRun(detail.run_id)}
                      >
                        <Play className="mr-1 h-3.5 w-3.5" />
                        {t('execute')}
                      </Button>
                    ) : null}
                  </div>
                </div>
                <p className="font-[weight:inherit] mt-2 text-body text-muted-foreground">
                  {detail.objective}
                </p>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="font-[weight:inherit] grid gap-3 text-label text-muted-foreground sm:grid-cols-3">
                  <span>
                    {t('currentStage')}:
                    {detail.current_stage ? stageLabel(detail.current_stage) : '-'}
                  </span>
                  <span>
                    {t('round')}:{detail.round} / {detail.max_rounds}
                  </span>
                  <span>
                    {t('team')}:{detail.team_id || '-'}
                  </span>
                </div>

                {detail.error ? (
                  <Alert variant="warning" title={t('blockedReason')} description={detail.error} />
                ) : null}

                <div className="space-y-3">
                  {detail.stages.map((stage) => (
                    <div key={stage.key} className="rounded-lg p-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          {stage.status === 'done' ? (
                            <CheckCircle2 className="h-4 w-4 text-emerald-500" />
                          ) : stage.status === 'failed' || stage.status === 'rework' ? (
                            <XCircle className="h-4 w-4 text-amber-500" />
                          ) : stage.status === 'running' ? (
                            <Loading iconOnly size="md" className="h-4 w-4 text-sky-500" />
                          ) : (
                            <Clock className="h-4 w-4 text-muted-foreground" />
                          )}
                          <span className="text-body font-medium">
                            {stage.name || stageLabel(stage.key)} · {agentLabel(stage.agent)}
                          </span>
                        </div>
                        <div className="font-[weight:inherit] flex items-center gap-2 text-label text-muted-foreground">
                          <span
                            className={cn(
                              'rounded-md px-2 py-0.5',
                              STAGE_TONE[stage.status] ?? STAGE_TONE.pending,
                            )}
                          >
                            {t((STAGE_STATUS_KEY[stage.status] ?? 'stagePending') as never)}
                          </span>
                          {stage.verdict ? (
                            <span>
                              {t('verdict')}:{verdictLabel(stage.verdict)}
                            </span>
                          ) : null}
                          <span>{formatDuration(stage.duration_ms)}</span>
                        </div>
                      </div>
                      <p className="font-[weight:inherit] mt-1 text-label text-muted-foreground">
                        {stage.instruction}
                      </p>
                      {stage.output ? (
                        <details className="mt-2">
                          <summary className="font-[weight:inherit] cursor-pointer text-label text-sky-600">
                            {t('output')}
                          </summary>
                          <pre className="font-[weight:inherit] mt-2 max-h-56 overflow-auto whitespace-pre-wrap rounded bg-muted/50 p-2 text-label">
                            {stage.output}
                          </pre>
                        </details>
                      ) : null}
                    </div>
                  ))}
                </div>

                {detail.events.length > 0 ? (
                  <div>
                    <h3 className="mb-2 text-body font-medium">{t('events')}</h3>
                    <div className="font-[weight:inherit] space-y-1 text-label text-muted-foreground">
                      {detail.events.slice(-10).map((event, index) => (
                        <div key={`${event.at}-${index}`} className="flex flex-wrap gap-2">
                          <span className="font-medium text-foreground">
                            {eventLabel(event.type)}
                          </span>
                          {event.stage ? <span>{stageLabel(event.stage)}</span> : null}
                          {event.from_stage && event.to_stage ? (
                            <span>
                              {stageLabel(event.from_stage)} → {stageLabel(event.to_stage)}
                            </span>
                          ) : null}
                          <span>{formatTime(event.at)}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                ) : null}
              </CardContent>
            </Card>
          ) : (
            <Card>
              <CardContent className="font-[weight:inherit] flex min-h-48 flex-col items-center justify-center gap-2 text-body text-muted-foreground">
                <Workflow className="h-8 w-8" />
                {t('selectRun')}
              </CardContent>
            </Card>
          )}
        </div>
      </div>
    </PageShell>
  )
}

function MetricCard({
  icon,
  label,
  value,
  hint,
}: {
  icon: React.ReactNode
  label: string
  value: string
  hint?: string
}) {
  return (
    <Card>
      <CardContent className="flex items-center gap-3 py-4">
        {icon}
        <div className="min-w-0">
          <div className="font-[weight:inherit] text-label text-muted-foreground">{label}</div>
          <div className="truncate text-heading font-semibold">{value}</div>
          {hint ? (
            <div className="font-[weight:inherit] truncate text-label text-muted-foreground">
              {hint}
            </div>
          ) : null}
        </div>
      </CardContent>
    </Card>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
