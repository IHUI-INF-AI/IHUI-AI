// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

/**
 * 数据大屏「部署与启动进度」面板(2026-11-29 立)。
 *
 * 解决的问题:生产机重启后,NSSM 逐个拉起服务、自动部署环可能在同一时间做取源/构建/换流,
 * 这个过程原来只写在各服务的日志里 —— 人看不到"现在卡在哪一步、是不是已经恢复、要不要处理"。
 * 本面板把三份运行态合成一屏:
 *   开机自检(boot-progress.json)、巡检与自愈(production-guard.json)、
 *   当前/最近一次部署窗口 + 最近部署事件(ihui-deploy-window.json / deploy-loop.log)。
 *
 * 判据口径:
 *   - 任何一块读不出 → 只把该块标为"读取失败",其余块照常显示(与后端单路降级一致);
 *   - 没有部署窗口 ≠ 部署失败:文案分开;
 *   - 自愈次数来自服务端实测,不由前端推断。
 */
import * as React from 'react'
import { useQuery } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import {
  AlertTriangle,
  CheckCircle2,
  CircleDashed,
  Clock3,
  Rocket,
  ShieldCheck,
  Wrench,
} from 'lucide-react'

import { fetchApi } from '@/lib/api'
import { cn } from '@/lib/utils'

type StepStatus = 'ok' | 'warn' | 'fail'

interface BootStep {
  key: string
  name: string
  status: StepStatus
  detail: string
  action?: string
  checkedAt?: string
}

interface BootProgress {
  schema?: number
  mode?: string
  bootAt?: string
  updatedAt?: string
  phase?: 'starting' | 'ready' | 'degraded' | 'failed'
  uptimeSec?: number
  steps?: BootStep[]
  problems?: Array<{ level: 'warn' | 'fail'; text: string }>
  summary?: { total: number; ok: number; warn: number; fail: number; healed: number }
  lastCheckAt?: string
  lastCheckProblems?: Array<{ level: 'warn' | 'fail'; text: string }>
}

interface GuardState {
  updatedAt?: string
  phase?: string
  checks?: BootStep[]
  problems?: Array<{ level: 'warn' | 'fail'; text: string }>
  summary?: { total: number; ok: number; warn: number; fail: number; healed: number }
  lastHeal?: Record<string, string>
}

interface DeployWindow {
  runId?: string
  phase?: string
  startedAt?: string
  heartbeatAt?: string
  expectedEndAt?: string
  closedAt?: string
  result?: string
  head?: string
  reason?: string
}

interface DeployBlock {
  window: DeployWindow | null
  readError: string | null
  active: boolean
  phase: string | null
  phaseLabel: string | null
  result: string | null
  reason: string | null
  runId: string | null
  head: string | null
  startedAt: string | null
  heartbeatAt: string | null
  expectedEndAt: string | null
  closedAt: string | null
}

interface DeployProgressPayload {
  generatedAt: string
  boot: BootProgress | null
  bootError: string | null
  guard: GuardState | null
  guardError: string | null
  deploy: DeployBlock
  buildFail: { head?: string; ts?: string } | null
  buildFailError: string | null
  recentDeployEvents: Array<{ at: string; text: string; tone: 'ok' | 'warn' | 'bad' }>
}

async function fetchJson<T>(url: string): Promise<T> {
  const r = await fetchApi<T>(url)
  if (!r.success) throw new Error(r.error)
  return r.data
}

function fmtClock(iso: string | null | undefined): string {
  if (!iso) return '—'
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return '—'
  return d.toLocaleTimeString('zh-CN', {
    hour12: false,
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  })
}

function fmtDateTime(iso: string | null | undefined): string {
  if (!iso) return '—'
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return '—'
  return d.toLocaleString('zh-CN', { hour12: false })
}

function fmtDuration(sec: number | null | undefined): string {
  if (typeof sec !== 'number' || !Number.isFinite(sec) || sec <= 0) return '—'
  const d = Math.floor(sec / 86400)
  const h = Math.floor((sec % 86400) / 3600)
  const m = Math.floor((sec % 3600) / 60)
  if (d > 0) return `${d}天${h}小时`
  if (h > 0) return `${h}小时${m}分`
  return `${m}分`
}

function StepDot({ status }: { status: StepStatus }) {
  return (
    <span
      aria-hidden
      className={cn(
        'inline-block h-1.5 w-1.5 shrink-0 rounded-full',
        status === 'ok'
          ? 'bg-success shadow-[0_0_6px_color-mix(in_srgb,var(--color-success)_90%,transparent)]'
          : status === 'warn'
            ? 'bg-warning shadow-[0_0_6px_color-mix(in_srgb,var(--color-warning)_90%,transparent)]'
            : 'bg-destructive shadow-[0_0_6px_color-mix(in_srgb,var(--color-destructive)_90%,transparent)]',
      )}
    />
  )
}

export function DeployProgressCard() {
  const t = useTranslations('admin.wallboard')
  const { data, isError, dataUpdatedAt, refetch, isFetching } = useQuery({
    queryKey: ['admin', 'ops-wallboard', 'deploy'],
    queryFn: () => fetchJson<DeployProgressPayload>('/api/admin/ops-wallboard/deploy'),
    refetchInterval: 5000,
    refetchOnWindowFocus: true,
  })

  const boot = data?.boot ?? null
  const guard = data?.guard ?? null
  const deploy = data?.deploy ?? null
  // 左栏展示**当前巡检**的服务状态(guard 每 2 分钟更新);没有巡检文件时才回退到
  // 开机那一刻的 boot 快照。否则开机时 AI 尚未起、WEB 还是 BLUE,会一直挂在面板上误导人。
  const bootSteps = guard?.checks ?? boot?.steps ?? []
  const problems = React.useMemo(() => {
    // 顶部总体状态取**当前巡检**优先:boot-progress.json 是开机那一刻的快照,
    // 开机时 AI 未起、WEB 还在 BLUE,若一直拿它当总体状态,页面会永远显示"部分注意"。
    // 只有巡检文件缺失时才回退到开机快照。
    const raw = guard
      ? [...(guard.problems ?? [])]
      : [...(boot?.problems ?? []), ...(boot?.lastCheckProblems ?? [])]
    const seen = new Set<string>()
    return raw.filter((p) => {
      const key = `${p.level}:${p.text}`
      if (seen.has(key)) return false
      seen.add(key)
      return true
    })
  }, [boot, guard])

  const healed = (boot?.summary?.healed ?? 0) + (guard?.summary?.healed ?? 0)
  const phase = guard?.phase ?? boot?.phase ?? null
  const overall = !data
    ? 'unknown'
    : phase === 'failed'
      ? 'failed'
      : phase === 'ready'
        ? 'ready'
        : phase === 'degraded'
          ? 'degraded'
          : 'starting'

  const overallText =
    overall === 'ready'
      ? t('deployStatusReady')
      : overall === 'failed'
        ? t('deployStatusFailed')
        : overall === 'degraded'
          ? t('deployStatusDegraded')
          : overall === 'unknown'
            ? t('deployStatusUnknown')
            : t('deployStatusStarting')

  const overallClass =
    overall === 'ready'
      ? 'border-success/40 bg-success/10 text-success-text'
      : overall === 'failed'
        ? 'border-destructive/40 bg-destructive/10 text-danger-text'
        : overall === 'degraded'
          ? 'border-warning/40 bg-warning/10 text-warning-text'
          : 'border-border bg-muted/60 text-muted-foreground'

  const lastResult = deploy?.window?.result ?? null
  const resultOk = lastResult ? /ok|success|done|成功/i.test(lastResult) : null
  const resultText =
    lastResult === null || lastResult === ''
      ? t('deployNoResult')
      : resultOk
        ? t('deployResultOk')
        : t('deployResultFail')

  const shownSteps = bootSteps.slice(0, 9)

  return (
    <section className="ui-lift wb-panel rounded-xl border border-border bg-card/80">
      <header className="flex items-center gap-2 px-3 pt-2 pb-1">
        <span className="h-3 w-[3px] rounded-full bg-info shadow-[0_0_8px_color-mix(in_srgb,var(--color-info)_80%,transparent)]" />
        <Rocket className="h-3.5 w-3.5 text-info-text/70" />
        <h2 className="wb-display text-size-body-sm font-semibold tracking-[0.18em] text-foreground uppercase">
          {t('deployPanelTitle')}
        </h2>
        <span
          className={cn(
            'ml-2 flex items-center gap-1.5 rounded-md border px-2 py-0.5 text-size-badge',
            overallClass,
          )}
        >
          <StepDot status={overall === 'ready' ? 'ok' : overall === 'failed' ? 'fail' : 'warn'} />
          {overallText}
        </span>
        {healed > 0 ? (
          <span className="flex items-center gap-1 rounded-md border border-info/40 bg-info/10 px-2 py-0.5 text-size-badge text-info-text">
            <Wrench className="h-3 w-3" />
            {t('deploySelfHealed', { count: healed })}
          </span>
        ) : null}
        <span className="ml-auto flex items-center gap-2 text-size-badge text-muted-foreground">
          {isFetching ? (
            <CircleDashed className="h-3 w-3 animate-spin" />
          ) : (
            <Clock3 className="h-3 w-3" />
          )}
          {t('deployRefreshedAt', {
            time: dataUpdatedAt ? fmtClock(new Date(dataUpdatedAt).toISOString()) : '—',
          })}
          <button
            type="button"
            onClick={() => void refetch()}
            className="rounded-md border border-border bg-muted/60 px-1.5 py-0.5 text-size-badge text-foreground transition-colors hover:bg-muted"
          >
            {t('deployRetry')}
          </button>
        </span>
      </header>

      {isError || (data && !boot && !guard && deploy?.readError) ? (
        <div className="mx-3 mb-2 flex items-center gap-2 rounded-md border border-destructive/30 bg-destructive/[0.08] px-2.5 py-1.5 text-size-caption text-danger-text">
          <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
          {t('deployReadFailed')}
        </div>
      ) : null}

      <div className="grid gap-2.5 p-3 pt-1 xl:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
        {/* 左:开机自检 */}
        <div className="min-w-0">
          <div className="mb-1.5 flex items-center gap-2 text-size-badge text-muted-foreground">
            <ShieldCheck className="h-3 w-3" />
            {t('deployBootSection')}
            <span className="wb-num text-foreground">{fmtDateTime(boot?.bootAt)}</span>
            <span className="text-muted-foreground/70">
              {t('deployUptime', { duration: fmtDuration(boot?.uptimeSec) })}
            </span>
          </div>
          {shownSteps.length === 0 ? (
            <div className="text-size-caption text-muted-foreground">{t('deployNoBootRecord')}</div>
          ) : (
            <div className="grid gap-1.5 sm:grid-cols-2">
              {shownSteps.map((s) => (
                <div
                  key={s.key}
                  className={cn(
                    'flex min-w-0 items-start gap-1.5 rounded-md border px-2 py-1.5',
                    s.status === 'ok'
                      ? 'border-border bg-muted/30'
                      : s.status === 'warn'
                        ? 'border-warning/30 bg-warning/[0.06]'
                        : 'border-destructive/30 bg-destructive/[0.06]',
                  )}
                >
                  <span className="mt-0.5">
                    <StepDot status={s.status} />
                  </span>
                  <div className="min-w-0">
                    <div className="truncate text-size-caption font-medium text-foreground">
                      {s.name}
                    </div>
                    <div className="truncate text-size-badge text-muted-foreground">
                      {s.detail || '—'}
                    </div>
                    {s.action ? (
                      <div className="truncate text-size-badge text-info-text">
                        {t('deployAction', { action: s.action })}
                      </div>
                    ) : null}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* 右:当前部署 */}
        <div className="min-w-0">
          <div className="mb-1.5 flex items-center gap-2 text-size-badge text-muted-foreground">
            <Rocket className="h-3 w-3" />
            {t('deployCurrentSection')}
          </div>
          {deploy?.active ? (
            <div className="rounded-md border border-info/30 bg-info/[0.06] px-2.5 py-2">
              <div className="flex items-baseline gap-2">
                <span className="wb-num text-size-strong font-semibold text-info-text">
                  {deploy.phaseLabel ?? '—'}
                </span>
                <span className="truncate text-size-badge text-muted-foreground">
                  {deploy.runId ?? ''}
                </span>
              </div>
              <div className="mt-1 grid grid-cols-2 gap-x-3 gap-y-0.5 text-size-badge text-muted-foreground">
                <span>
                  {t('deployStartedLabel')}: {fmtClock(deploy.startedAt)}
                </span>
                <span>
                  {t('deployExpectedLabel')}: {fmtClock(deploy.expectedEndAt)}
                </span>
              </div>
              {deploy.reason ? (
                <div className="mt-1 text-size-badge text-warning-text">{deploy.reason}</div>
              ) : null}
            </div>
          ) : (
            <div className="rounded-md border border-border bg-muted/30 px-2.5 py-2 text-size-caption text-muted-foreground">
              {t('deployNoActive')}
            </div>
          )}
          {deploy?.window && !deploy.active ? (
            <div className="mt-1.5 flex items-start gap-1.5 rounded-md border border-border bg-muted/30 px-2 py-1.5 text-size-badge">
              {resultOk ? (
                <CheckCircle2 className="mt-0.5 h-3 w-3 shrink-0 text-success-text" />
              ) : (
                <AlertTriangle className="mt-0.5 h-3 w-3 shrink-0 text-danger-text" />
              )}
              <div className="min-w-0">
                <div className="truncate text-foreground">
                  {t('deployLastResult')}: {resultText} ·{' '}
                  {fmtDateTime(deploy.window.closedAt ?? deploy.window.heartbeatAt)}
                </div>
                {deploy.reason ? (
                  <div className="truncate text-muted-foreground">{deploy.reason}</div>
                ) : null}
              </div>
            </div>
          ) : null}
          {data?.buildFail?.ts ? (
            <div className="mt-1.5 flex items-center gap-1.5 text-size-badge text-warning-text">
              <AlertTriangle className="h-3 w-3 shrink-0" />
              <span className="truncate">
                {t('deployBuildFail', {
                  time: fmtDateTime(data.buildFail.ts),
                  head: (data.buildFail.head ?? '').slice(0, 8),
                })}
              </span>
            </div>
          ) : null}
        </div>
      </div>

      {/* 底部:问题清单 + 最近部署事件 */}
      <div className="grid gap-2.5 border-t border-border/60 p-3 pt-2 xl:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
        <div className="min-w-0">
          <div className="mb-1 flex items-center gap-2 text-size-badge text-muted-foreground">
            <AlertTriangle className="h-3 w-3" />
            {t('deployProblemsTitle')}
          </div>
          {problems.length === 0 ? (
            <div className="flex items-center gap-1.5 text-size-badge text-success-text">
              <CheckCircle2 className="h-3 w-3" />
              {t('deployNoProblems')}
            </div>
          ) : (
            <ul className="space-y-1">
              {problems.slice(0, 4).map((p, i) => (
                <li
                  key={`${p.text}-${i}`}
                  className={cn(
                    'truncate rounded-md border px-2 py-1 text-size-badge',
                    p.level === 'fail'
                      ? 'border-destructive/30 bg-destructive/[0.06] text-danger-text'
                      : 'border-warning/30 bg-warning/[0.06] text-warning-text',
                  )}
                >
                  {p.text}
                </li>
              ))}
            </ul>
          )}
        </div>
        <div className="min-w-0">
          <div className="mb-1 flex items-center gap-2 text-size-badge text-muted-foreground">
            <Clock3 className="h-3 w-3" />
            {t('deployRecentTitle')}
          </div>
          {data?.recentDeployEvents?.length ? (
            <ul className="space-y-0.5">
              {data.recentDeployEvents.slice(-4).map((e, i) => (
                <li
                  key={`${e.at}-${i}`}
                  className="flex min-w-0 items-baseline gap-1.5 text-size-badge"
                >
                  <span className="wb-num shrink-0 text-muted-foreground">{fmtClock(e.at)}</span>
                  <span
                    className={cn(
                      'truncate',
                      e.tone === 'bad'
                        ? 'text-danger-text'
                        : e.tone === 'warn'
                          ? 'text-warning-text'
                          : 'text-foreground',
                    )}
                  >
                    {e.text}
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <div className="text-size-badge text-muted-foreground">{t('deployNoRecent')}</div>
          )}
        </div>
      </div>
    </section>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
