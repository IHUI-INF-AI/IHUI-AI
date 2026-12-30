// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// Agent 计划任务进度(Plan Mode 审批门控闭环可视化,遵循统一工程规范)。
// 后端未提供 plan 列表端点(GET /api/agent-plan/{id} 需已知 plan_id),故本页以
// "最近查看(浏览器 localStorage)"作伪列表 + 手动输入 plan_id 打开:
//   GET /api/agent-plan/{id}                      计划详情(状态/内容/结果)
//   GET /api/agent-plan/{id}/versions             版本历史(可切换版本)
//   GET /api/agent-plan/{id}/tasks                任务勾选态 + done/total 进度摘要
//   GET /api/agent-plan/{id}/versions/diff        版本差异
// 后端:ai-service routers/agent_plan.py。

'use client'

import { toFriendlyOr } from '@ihui/shared/utils/error-messages'
import * as React from 'react'
import Link from 'next/link'
import { useTranslations } from 'next-intl'
import { Loading, Button, TapTarget, Input, StatusPill } from '@ihui/ui-react'
import {
  CheckCircle2,
  ChevronLeft,
  CircleX,
  FileText,
  Layers,
  ListChecks,
  Search,
} from 'lucide-react'

import {
  fetchPlanDetail,
  fetchPlanTasks,
  fetchPlanVersionDiff,
  fetchPlanVersions,
  type PlanDetail,
  type PlanTasksResult,
  type PlanVersionsResult,
} from '@/api/agent-plan-api'
import {
  loadRecentPlans,
  recordRecentPlan,
  type RecentPlanEntry as RecentPlan,
} from '@/lib/agent-plan-recent'
import { AiAssistButton } from '@/components/ai/ai-assist'

const STATUS_KEYS: Record<string, string> = {
  draft: 'statusDraft',
  pending_approval: 'statusPendingApproval',
  approved: 'statusApproved',
  rejected: 'statusRejected',
  executing: 'statusExecuting',
  done: 'statusDone',
  failed: 'statusFailed',
}

const TASK_STATUS_KEYS: Record<string, string> = {
  pending: 'taskPending',
  done: 'statusDone',
  blocked: 'taskBlocked',
}

export default function AgentPlanProgressPage() {
  const t = useTranslations('agentPlan')
  const statusText = (s: string) => {
    const key = STATUS_KEYS[s]
    return key ? t(key) : s
  }
  const taskStatusText = (s: string) => {
    const key = TASK_STATUS_KEYS[s]
    return key ? t(key) : s
  }
  const [planId, setPlanId] = React.useState('')
  const [recent, setRecent] = React.useState<RecentPlan[]>([])
  const [loading, setLoading] = React.useState(false)
  const [error, setError] = React.useState('')

  const [detail, setDetail] = React.useState<PlanDetail | null>(null)
  const [tasksData, setTasksData] = React.useState<PlanTasksResult | null>(null)
  const [versionsData, setVersionsData] = React.useState<PlanVersionsResult | null>(null)
  const [selectedVersion, setSelectedVersion] = React.useState(1)
  const [diff, setDiff] = React.useState('')
  const [diffLoading, setDiffLoading] = React.useState(false)
  const [diffError, setDiffError] = React.useState('')

  const loadPlan = React.useCallback(
    async (id: string) => {
      const pid = id.trim()
      if (!pid) return
      setLoading(true)
      setError('')
      setDiff('')
      setDiffError('')
      try {
        const [d, t, v] = await Promise.all([
          fetchPlanDetail(pid),
          fetchPlanTasks(pid),
          fetchPlanVersions(pid),
        ])
        setDetail(d)
        setTasksData(t)
        setVersionsData(v)
        setSelectedVersion(v.current_version ?? 1)
        setRecent(
          recordRecentPlan({
            plan_id: d.plan_id,
            goal: d.goal,
            status: d.status,
            done: t.summary?.done ?? 0,
            total: t.summary?.total ?? 0,
            at: new Date().toISOString(),
          }),
        )
        // 把当前计划写进地址栏，刷新/分享可回到同一份计划
        try {
          const url = new URL(window.location.href)
          url.searchParams.set('planId', pid)
          window.history.replaceState(null, '', url.toString())
        } catch {
          /* 忽略地址栏更新失败 */
        }
      } catch (e) {
        setDetail(null)
        setTasksData(null)
        setVersionsData(null)
        setError(toFriendlyOr(e, t('loadPlanFailed')))
      } finally {
        setLoading(false)
      }
    },
    [t],
  )

  // 进入页面：读取最近记录；带 ?planId= 时直接打开对应计划
  React.useEffect(() => {
    setRecent(loadRecentPlans())
    const pid = new URLSearchParams(window.location.search).get('planId')?.trim()
    if (pid) {
      setPlanId(pid)
      void loadPlan(pid)
    }
  }, [loadPlan])

  const openRecent = (p: RecentPlan) => {
    setPlanId(p.plan_id)
    void loadPlan(p.plan_id)
  }

  const selectVersion = async (v: number) => {
    if (!detail || v === selectedVersion) return
    setSelectedVersion(v)
    setDiff('')
    setDiffError('')
    setDiffLoading(true)
    try {
      const d = await fetchPlanVersionDiff(detail.plan_id, 1, v)
      setDiff(d.diff || t('diffSame'))
    } catch (e) {
      setDiff('')
      setDiffError(toFriendlyOr(e, t('loadDiffFailed')))
    } finally {
      setDiffLoading(false)
    }
  }

  const backToList = () => {
    setDetail(null)
    setTasksData(null)
    setVersionsData(null)
    setDiff('')
    setDiffError('')
    setError('')
    try {
      const url = new URL(window.location.href)
      url.searchParams.delete('planId')
      window.history.replaceState(null, '', url.toString())
    } catch {
      /* 忽略地址栏更新失败 */
    }
  }

  const done = tasksData?.summary?.done ?? 0
  const total = tasksData?.summary?.total ?? 0
  const blocked = tasksData?.summary?.blocked ?? 0
  const pct = total > 0 ? Math.round((done / total) * 100) : 0

  // 详情视图
  if (detail) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-4">
        <Button
          type="button"
          variant="bare"
          size="auto"
          onClick={backToList}
          className="mb-4 inline-flex items-center gap-1.5 text-body text-muted-foreground transition hover:text-foreground"
        >
          <ChevronLeft className="h-4 w-4" /> {t('backToList')}
        </Button>
        <div className="mb-6 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <FileText className="h-5 w-5 text-primary" />
            <h1 className="text-display font-bold">{t('progressTitle')}</h1>
          </div>
          <div className="flex flex-wrap items-center gap-3 text-body">
            {detail.session_id && (
              <Link
                href={`/agent-timeline?sessionId=${encodeURIComponent(detail.session_id)}`}
                className="inline-flex items-center gap-1.5 text-muted-foreground transition hover:text-foreground"
              >
                <Search className="h-4 w-4" /> {t('timelineLink')}
              </Link>
            )}
            <Link
              href="/agent-plan"
              className="inline-flex items-center gap-1.5 text-muted-foreground transition hover:text-foreground"
            >
              <ChevronLeft className="h-4 w-4" /> {t('goWorkbench')}
            </Link>
          </div>
        </div>

        {error && (
          <p className="mb-4 flex items-center gap-1.5 rounded-lg bg-destructive/10 p-3 text-body text-destructive">
            <CircleX className="h-4 w-4" /> {error}
          </p>
        )}

        {/* 计划元信息 */}
        <div className="rounded-xl p-3">
          <div className="mb-2 flex items-center justify-between gap-3">
            <span className="section-title-sm">{detail.goal}</span>
            <StatusPill className="shrink-0 gap-1.5 bg-muted px-2.5">
              <span
                className={`h-2 w-2 rounded-full ${
                  detail.status === 'failed' || detail.status === 'rejected'
                    ? 'bg-destructive'
                    : detail.status === 'executing'
                      ? 'animate-pulse bg-primary'
                      : detail.status === 'done'
                        ? 'bg-emerald-500'
                        : 'bg-muted-foreground'
                }`}
              />
              {statusText(detail.status)}
            </StatusPill>
          </div>
          <dl className="space-y-2 text-body">
            <div className="flex gap-3">
              <dt className="w-24 shrink-0 text-muted-foreground">plan_id</dt>
              <dd className="break-all">
                <code className="rounded bg-muted px-1">{detail.plan_id}</code>
              </dd>
            </div>
            <div className="flex gap-3">
              <dt className="w-24 shrink-0 text-muted-foreground">{t('currentVersion')}</dt>
              <dd>v{detail.version}</dd>
            </div>
            <div className="flex gap-3">
              <dt className="w-24 shrink-0 text-muted-foreground">{t('createdAt')}</dt>
              <dd>{detail.created_at || '-'}</dd>
            </div>
            {detail.updated_at && (
              <div className="flex gap-3">
                <dt className="w-24 shrink-0 text-muted-foreground">{t('updatedAt')}</dt>
                <dd>{detail.updated_at}</dd>
              </div>
            )}
            {detail.result && (
              <div className="flex gap-3">
                <dt className="w-24 shrink-0 text-muted-foreground">{t('execResult')}</dt>
                <dd className="whitespace-pre-wrap break-all text-muted-foreground">
                  {JSON.stringify(detail.result, null, 2)}
                </dd>
              </div>
            )}
          </dl>
        </div>

        {/* 任务进度 */}
        <div className="mt-4 rounded-xl p-3">
          <h2 className="mb-3 flex items-center gap-2 section-title-sm">
            <ListChecks className="h-4 w-4" /> {t('taskProgress')}
          </h2>
          <div className="mb-3 flex items-center gap-3 text-body">
            <span className="font-medium">
              {done}/{total}
            </span>
            <div className="h-2 flex-1 overflow-hidden rounded-md bg-muted">
              <div
                className="h-full rounded-md bg-cta transition-all"
                style={{ width: `${pct}%` }}
              />
            </div>
            <span className="text-label text-muted-foreground">{pct}%</span>
          </div>
          {total > 0 && blocked > 0 && (
            <p className="mb-2 text-label text-muted-foreground">
              {t('blockedCount', { count: blocked })}
            </p>
          )}
          {tasksData && tasksData.tasks.length === 0 ? (
            <div className="flex flex-col items-start gap-2">
              <p className="text-body text-muted-foreground">{t('noTasks')}</p>
              <AiAssistButton ctx={{ channel: 'list', errorCode: 'agent_plan.no_tasks' }} />
            </div>
          ) : (
            <ul className="space-y-1.5">
              {tasksData?.tasks.map((task) => (
                <li
                  key={task.task_id}
                  className="flex items-center gap-2.5 rounded-lg border border-line-container px-3 py-2 text-body"
                >
                  <span
                    className={`flex h-5 w-5 shrink-0 items-center justify-center rounded border border-line-container ${
                      task.status === 'done'
                        ? 'bg-emerald-500 text-white'
                        : 'border-line-container-strong text-transparent'
                    }`}
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" />
                  </span>
                  <span
                    className={task.status === 'done' ? 'text-muted-foreground line-through' : ''}
                  >
                    {task.order}. {task.title}
                  </span>
                  <span
                    className={`ml-auto shrink-0 rounded px-1.5 py-0.5 text-label ${
                      task.status === 'done'
                        ? 'bg-emerald-500/10 text-emerald-600'
                        : task.status === 'blocked'
                          ? 'bg-destructive/10 text-destructive'
                          : 'bg-muted text-muted-foreground'
                    }`}
                  >
                    {taskStatusText(task.status)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>

        {/* 版本历史 */}
        <div className="mt-4 rounded-xl p-3">
          <h2 className="mb-3 flex items-center gap-2 section-title-sm">
            <Layers className="h-4 w-4" /> {t('versionHistory')}
          </h2>
          {versionsData && versionsData.versions.length === 0 ? (
            <p className="text-body text-muted-foreground">{t('noVersions')}</p>
          ) : (
            <div className="flex flex-wrap gap-2">
              {versionsData?.versions.map((v) => (
                <Button size="auto"
                  variant="bare"
                  key={v.version}
                  onClick={() => void selectVersion(v.version)}
                  className={`inline-flex items-center gap-1.5 rounded-md border border-line-container px-3 py-1.5 text-body transition hover:bg-muted ${
                    v.version === selectedVersion ? 'border-line-selected bg-primary/10' : ''
                  }`}
                >
                  v{v.version}
                  {v.version === versionsData.current_version && (
                    <span className="rounded-md bg-primary/10 px-1 text-size-badge text-primary">
                      {t('currentBadge')}
                    </span>
                  )}
                </Button>
              ))}
            </div>
          )}
          {versionsData && versionsData.versions.length > 0 && (
            <div className="mt-3 pt-2 text-label">
              <p className="mb-1 text-muted-foreground">
                {t('diffHeader', { selected: selectedVersion })}
                {selectedVersion === 1 ? t('diffSelf') : ''}:
              </p>
              {diffLoading ? (
                <div className="flex items-center gap-2 text-muted-foreground">
                  <Loading iconOnly size="md" className="h-4 w-4" /> {t('diffLoading')}
                </div>
              ) : diffError ? (
                <p className="text-destructive">{diffError}</p>
              ) : diff ? (
                <pre className="max-h-64 overflow-auto whitespace-pre-wrap rounded-lg bg-muted/50 p-3 leading-relaxed">
                  {diff}
                </pre>
              ) : (
                <p className="text-muted-foreground">{t('diffEmpty')}</p>
              )}
            </div>
          )}
          {versionsData && (
            <ul className="mt-3 space-y-1 pt-2 text-label text-muted-foreground">
              {versionsData.versions.map((v) => (
                <li key={v.version}>
                  v{v.version} · {v.channel} · {v.reason || '-'} · {v.created_at}
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    )
  }

  // 列表/输入视图
  return (
    <div className="mx-auto max-w-4xl px-4 py-4">
      <div className="mb-4 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <FileText className="h-5 w-5 text-primary" />
          <h1 className="text-display font-bold">{t('progressTitle')}</h1>
        </div>
        <Link
          href="/agent-plan"
          className="inline-flex items-center gap-1.5 rounded-md border border-line-container px-3 py-1.5 text-body text-muted-foreground transition hover:bg-muted hover:text-foreground"
        >
          <ChevronLeft className="h-4 w-4" /> {t('goWorkbench')}
        </Link>
      </div>
      <p className="mb-4 text-body text-muted-foreground">{t('intro')}</p>

      <div className="mb-6 flex items-center gap-2">
        <Input
          value={planId}
          onChange={(e) => setPlanId(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && void loadPlan(planId)}
          placeholder={t('planIdPlaceholder')}
          className="flex-1 rounded-md border border-line-container bg-background px-3 py-2 text-body outline-none focus:outline focus:outline-2 focus:outline-offset-0 focus:outline-line-focus h-auto"
        />
        <Button
          onClick={() => void loadPlan(planId)}
          disabled={loading || !planId.trim()}
          className="inline-flex items-center gap-2 rounded-md bg-cta px-4 py-2 text-body font-medium text-cta-foreground transition hover:opacity-90 disabled:opacity-40"
        >
          {loading ? (
            <Loading iconOnly size="md" className="h-4 w-4" />
          ) : (
            <Search className="h-4 w-4" />
          )}
          {t('open')}
        </Button>
      </div>

      {error && (
        <p className="mb-4 flex items-center gap-1.5 rounded-lg bg-destructive/10 p-3 text-body text-destructive">
          <CircleX className="h-4 w-4" /> {error}
        </p>
      )}

      <div className="rounded-xl p-3">
        <h2 className="mb-3 flex items-center gap-2 section-title-sm">
          <ListChecks className="h-4 w-4" /> {t('recentTitle', { count: recent.length })}
        </h2>
        {recent.length === 0 ? (
          <div className="flex flex-col items-center justify-center gap-3 py-10 text-center">
            <p className="flex items-center gap-2 text-body text-muted-foreground">
              <FileText className="h-5 w-5" /> {t('recentEmpty')}
            </p>
            <Link
              href="/agent-plan"
              className="inline-flex items-center gap-1.5 rounded-md border border-line-container px-3 py-1.5 text-body transition hover:bg-muted"
            >
              {t('goWorkbench')}
            </Link>
          </div>
        ) : (
          <ul className="space-y-2">
            {recent.map((p) => (
              <li key={p.plan_id}>
                <TapTarget
                  onClick={() => openRecent(p)}
                  className="w-full rounded-md border border-line-container p-3 text-left transition hover:border-line-container-strong hover:bg-muted/30"
                >
                  <div className="mb-1 flex items-center justify-between gap-3">
                    <code className="truncate rounded bg-muted px-1.5 py-0.5 text-label text-muted-foreground">
                      {p.plan_id.slice(0, 24)}
                    </code>
                    <span className="inline-flex shrink-0 items-center gap-1.5 text-label font-medium">
                      <span
                        className={`h-2 w-2 rounded-full ${p.status === 'done' ? 'bg-emerald-500' : p.status === 'executing' ? 'animate-pulse bg-primary' : 'bg-muted-foreground'}`}
                      />
                      {statusText(p.status)}
                    </span>
                  </div>
                  <p className="line-clamp-1 text-body font-medium">{p.goal || t('noGoal')}</p>
                  <div className="mt-1 flex items-center gap-3 text-label text-muted-foreground">
                    {p.total > 0 && <span>{t('taskCount', { done: p.done, total: p.total })}</span>}
                    <span>{p.at}</span>
                  </div>
                </TapTarget>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
