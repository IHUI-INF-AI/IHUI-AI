// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import type { Metadata } from 'next'
import fs from 'node:fs'
import path from 'node:path'
import {
  AlertTriangle,
  CheckCircle2,
  Clock3,
  RefreshCw,
  Rocket,
  ShieldCheck,
  Wrench,
} from 'lucide-react'
import { BootStatusFullscreenButton } from './fullscreen-button'
import { BootStatusLiveRefresh } from './live-refresh'
import { BootStatusPanelGate } from './panel-gate'

export const metadata: Metadata = {
  title: { absolute: '生产启动进度 — IHUI AI' },
}

export const dynamic = 'force-dynamic'
export const revalidate = 0

type StepStatus = 'ok' | 'warn' | 'fail'

interface BootStep {
  key: string
  name: string
  status: StepStatus
  detail: string
  action?: string
  checkedAt?: string
}

interface StateFile {
  phase?: 'starting' | 'ready' | 'degraded' | 'failed'
  bootAt?: string
  lastCheckAt?: string
  uptimeSec?: number
  steps?: BootStep[]
  checks?: BootStep[]
  summary?: { total?: number; ok?: number; warn?: number; fail?: number; healed?: number }
  problems?: Array<{ level: 'warn' | 'fail'; text: string }>
}

interface DeployWindow {
  runId?: string
  phase?: string
  startedAt?: string
  heartbeatAt?: string
  expectedEndAt?: string
  closedAt?: string | null
  result?: string
  head?: string
  reason?: string
}

function readState<T>(name: string): T | null {
  const dir = process.env.IHUI_STATE_DIR || 'D:\\DevEnv\\state'
  try {
    return JSON.parse(
      fs.readFileSync(path.join(/* turbopackIgnore: true */ dir, name), 'utf8'),
    ) as T
  } catch {
    return null
  }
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

function fmtUptime(sec: number | null | undefined): string {
  if (typeof sec !== 'number' || !Number.isFinite(sec) || sec <= 0) return '—'
  const h = Math.floor(sec / 3600)
  const m = Math.floor((sec % 3600) / 60)
  return h > 0 ? `${h}小时${m}分` : `${m}分`
}

const STEP_NAMES: Record<string, string> = {
  postgres: '数据库',
  api: '接口服务',
  web: '网页服务',
  'api-router': '接口路由',
  'web-router': '网页路由',
  ai: '智能服务',
  tunnel: '公网隧道',
  'deploy-loop': '自动部署',
}

function businessStepName(step: BootStep): string {
  return STEP_NAMES[step.key] ?? step.name
}

function stripInternalNames(text: string): string {
  return text
    .replace(/IHUI-[A-Z]+-(?:BLUE|GREEN)\s*\/\s*\d+\s*/gi, '')
    .replace(/localhost:\d+\s*/gi, '')
    .trim()
}

function businessStepDetail(step: BootStep): string {
  if (step.status !== 'ok') return stripInternalNames(step.detail || '检查未通过') || '检查未通过'
  switch (step.key) {
    case 'postgres':
      return '连接正常'
    case 'api':
      return '健康检查通过'
    case 'web':
      return '当前生产实例响应正常'
    case 'api-router':
    case 'web-router':
      return '转发正常'
    case 'ai':
      return '服务运行正常'
    case 'tunnel':
      return '服务运行中'
    case 'deploy-loop':
      return '手动模式，不阻塞主站'
    default:
      return stripInternalNames(step.detail || '运行正常') || '运行正常'
  }
}

function businessDeployReason(reason: string | undefined): string {
  if (!reason) return ''
  return reason
    .replace(/web\s*蓝绿切换失败/gi, '网页服务切换未完成')
    .replace(/未切流/gi, '未切换')
    .replace(/任务分支/gi, '部署批次')
    .replace(/自动收敛在途/gi, '自动收敛进行中')
    .replace(/本轮不切流/gi, '本轮暂不切换')
    .replace(/旧实例仍在服务（线上无损）/gi, '旧实例继续服务，线上无损')
    .replace(/IHUI-[A-Z]+-(?:BLUE|GREEN)\s*\/\s*\d+/gi, '生产实例')
}

function phaseText(phase: string | undefined): string {
  switch (phase) {
    case 'ready':
      return '启动正常'
    case 'failed':
      return '启动异常'
    case 'degraded':
      return '部分注意'
    case 'starting':
      return '启动检查中'
    default:
      return '启动检查中'
  }
}

function deployPhaseText(phase: string | undefined): string {
  switch (phase) {
    case 'merge':
      return '合并代码'
    case 'prepare':
      return '准备部署'
    case 'install':
      return '安装依赖'
    case 'build':
      return '构建应用'
    case 'preflight':
      return '上线检查'
    case 'switch':
      return '切换服务'
    case 'verify':
      return '验证服务'
    case 'done':
      return '部署完成'
    case 'failed':
    case 'fail':
      return '部署失败'
    default:
      return '部署进行中'
  }
}

function StepDot({ status }: { status: StepStatus }) {
  return (
    <span
      // 豁免类别: 状态灯效果光(颜色取语义令牌,非层级投影)
      aria-hidden
      className={
        'inline-block h-1.5 w-1.5 shrink-0 rounded-full ' +
        // 豁免类别: 状态灯效果光(颜色取语义令牌,非层级投影)
        (status === 'ok'
          ? 'bg-success shadow-[0_0_6px_color-mix(in_srgb,var(--color-success)_90%,transparent)]'
          : status === 'warn'
            ? 'bg-warning shadow-[0_0_6px_color-mix(in_srgb,var(--color-warning)_90%,transparent)]'
            : /* 豁免类别: 状态灯效果光(颜色取语义令牌,非层级投影) */
              'bg-destructive shadow-[0_0_6px_color-mix(in_srgb,var(--color-destructive)_90%,transparent)]')
      }
    />
  )
}

export default function BootStatusPage() {
  const boot = readState<StateFile>('boot-progress.json')
  const guard = readState<StateFile>('production-guard.json')
  const deploy = readState<DeployWindow>('ihui-deploy-window.json')

  const steps = guard?.checks ?? boot?.steps ?? []
  const summary = guard?.summary ?? boot?.summary ?? {}
  const phase = guard?.phase ?? boot?.phase ?? 'starting'
  const bootAt = boot?.bootAt ?? null
  const lastCheckAt = guard?.lastCheckAt ?? boot?.lastCheckAt ?? null
  const uptimeSec = boot?.uptimeSec ?? null
  const healed = summary.healed ?? 0
  const problems = (guard?.problems ?? boot?.problems ?? []).slice(0, 4)

  const deployActive = Boolean(deploy && !deploy.closedAt && !deploy.result)
  const deployOk = deploy?.result ? /ok|success|done|成功/i.test(deploy.result) : null

  const overallClass =
    phase === 'ready'
      ? 'border-success/40 bg-success/10 text-success-text'
      : phase === 'failed'
        ? 'border-destructive/40 bg-destructive/10 text-danger-text'
        : phase === 'degraded'
          ? 'border-warning/40 bg-warning/10 text-warning-text'
          : 'border-border bg-muted/60 text-muted-foreground'

  return (
    <div
      id="boot-status-page"
      className="boot-status-page flex-1 min-h-0 overflow-y-auto bg-background px-4 lg:px-6"
    >
      <BootStatusPanelGate />
      <BootStatusLiveRefresh />
      <div className="boot-status-frame pt-3 pb-4">
        <section className="boot-status-card rounded-xl border border-border bg-card/80">
          <header className="boot-status-header flex flex-wrap items-center gap-2 px-3 pt-2 pb-1">
            {/* 豁免类别: 部署状态灯效果光(颜色取语义令牌,非层级投影) */}
            <span className="h-3 w-[3px] rounded-full bg-info shadow-[0_0_8px_color-mix(in_srgb,var(--color-info)_80%,transparent)]" />
            <Rocket className="h-3.5 w-3.5 text-info-text/70" />
            <h1 className="boot-status-title text-size-body-sm font-semibold tracking-[0.18em] text-foreground uppercase">
              部署与启动进度
            </h1>
            <span
              className={
                'ml-2 flex items-center gap-1.5 rounded-md border px-2 py-0.5 text-size-badge ' +
                overallClass
              }
            >
              <StepDot status={phase === 'ready' ? 'ok' : phase === 'failed' ? 'fail' : 'warn'} />
              {phaseText(phase)}
            </span>
            {healed > 0 ? (
              <span className="flex items-center gap-1 rounded-md border border-info/40 bg-info/10 px-2 py-0.5 text-size-badge text-info-text">
                <Wrench className="h-3 w-3" />
                已自愈 {healed} 次
              </span>
            ) : null}
            <span className="boot-status-actions ml-auto flex items-center gap-2 text-size-badge text-muted-foreground">
              <Clock3 className="h-3 w-3" />
              最近巡检 <span className="text-foreground">{fmtClock(lastCheckAt)}</span>
              <a
                href="/boot-status"
                className="inline-flex items-center gap-1 rounded-md border border-border bg-muted/60 px-1.5 py-0.5 text-foreground transition-colors hover:bg-muted"
              >
                <RefreshCw className="h-3 w-3" />
                刷新
              </a>
              <BootStatusFullscreenButton targetId="boot-status-page" />
            </span>
          </header>

          <div className="boot-status-body p-3 pt-1">
            <div className="mb-1.5 flex flex-wrap items-center gap-2 text-size-badge text-muted-foreground">
              <ShieldCheck className="h-3 w-3" />
              开机自检
              <span className="text-foreground">{fmtDateTime(bootAt)}</span>
              <span className="text-muted-foreground/70">已运行 {fmtUptime(uptimeSec)}</span>
            </div>
            {steps.length === 0 ? (
              <div className="rounded-md border border-dashed border-border px-2.5 py-2 text-size-caption text-muted-foreground">
                正在读取启动自检结果…
              </div>
            ) : (
              <div className="boot-status-services grid gap-1.5 sm:grid-cols-2">
                {steps.map((s) => (
                  <div
                    key={s.key}
                    className={
                      'boot-status-service flex min-w-0 items-start gap-1.5 rounded-md border px-2 py-1.5 ' +
                      (s.status === 'ok'
                        ? 'border-border bg-muted/30'
                        : s.status === 'warn'
                          ? 'border-warning/30 bg-warning/[0.06]'
                          : 'border-destructive/30 bg-destructive/[0.06]')
                    }
                  >
                    <span className="mt-0.5">
                      <StepDot status={s.status} />
                    </span>
                    <div className="min-w-0">
                      <div className="boot-status-service-name truncate text-size-caption font-medium text-foreground">
                        {businessStepName(s)}
                      </div>
                      <div className="boot-status-service-detail truncate text-size-badge text-muted-foreground">
                        {businessStepDetail(s)}
                      </div>
                      {s.action ? (
                        <div className="truncate text-size-badge text-info-text">{s.action}</div>
                      ) : null}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="boot-status-deploy border-t border-stroke-default p-3 pt-2">
            <div className="mb-1.5 flex items-center gap-2 text-size-badge text-muted-foreground">
              <Rocket className="h-3 w-3" />
              当前部署
            </div>
            {deployActive ? (
              <div className="rounded-md border border-info/30 bg-info/[0.06] px-2.5 py-2">
                <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
                  <span className="text-size-strong font-semibold text-info-text">
                    {deployPhaseText(deploy?.phase)}
                  </span>
                  <span className="truncate text-size-badge text-muted-foreground">
                    {deploy?.runId ?? ''}
                  </span>
                  {deploy?.head ? (
                    <span className="rounded border border-border bg-muted/50 px-1.5 py-0.5 text-size-badge text-muted-foreground">
                      {deploy.head.slice(0, 8)}
                    </span>
                  ) : null}
                </div>
                <div className="mt-1 flex flex-wrap gap-x-3 gap-y-0.5 text-size-badge text-muted-foreground">
                  <span>开始 {fmtClock(deploy?.startedAt)}</span>
                  <span>预计结束 {fmtClock(deploy?.expectedEndAt)}</span>
                  <span>心跳 {fmtClock(deploy?.heartbeatAt)}</span>
                </div>
                {deploy?.reason ? (
                  <div className="mt-1 truncate text-size-badge text-warning-text">
                    {businessDeployReason(deploy.reason)}
                  </div>
                ) : null}
              </div>
            ) : (
              <div className="rounded-md border border-border bg-muted/30 px-2.5 py-2 text-size-caption text-muted-foreground">
                当前没有进行中的部署，生产服务保持现有版本。
              </div>
            )}
            {deploy && !deployActive ? (
              <div className="mt-1.5 flex items-start gap-1.5 rounded-md border border-border bg-muted/30 px-2 py-1.5 text-size-badge">
                {deployOk ? (
                  <CheckCircle2 className="mt-0.5 h-3 w-3 shrink-0 text-success-text" />
                ) : (
                  <AlertTriangle className="mt-0.5 h-3 w-3 shrink-0 text-warning-text" />
                )}
                <div className="min-w-0">
                  <div className="truncate text-foreground">
                    上次部署：{deployOk ? '成功' : deploy?.result ? '未完成' : '已结束'} ·{' '}
                    {fmtDateTime(deploy?.closedAt ?? deploy?.heartbeatAt)}
                  </div>
                  {deploy?.reason ? (
                    <div className="truncate text-muted-foreground">
                      {businessDeployReason(deploy.reason)}
                    </div>
                  ) : null}
                </div>
              </div>
            ) : null}
          </div>

          <div className="boot-status-problems border-t border-stroke-default p-3 pt-2">
            <div className="mb-1 flex items-center gap-2 text-size-badge text-muted-foreground">
              <AlertTriangle className="h-3 w-3" />
              当前问题
            </div>
            {problems.length === 0 ? (
              <div className="flex items-center gap-1.5 text-size-badge text-success-text">
                <CheckCircle2 className="h-3 w-3" />
                暂无问题，全部检查项正常
              </div>
            ) : (
              <ul className="space-y-1">
                {problems.map((p, i) => (
                  <li
                    key={`${p.text}-${i}`}
                    className={
                      'truncate rounded-md border px-2 py-1 text-size-badge ' +
                      (p.level === 'fail'
                        ? 'border-destructive/30 bg-destructive/[0.06] text-danger-text'
                        : 'border-warning/30 bg-warning/[0.06] text-warning-text')
                    }
                  >
                    {p.text}
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>

        <div className="boot-status-footer mt-2 flex flex-wrap items-center justify-between gap-2 px-1 text-size-badge text-muted-foreground">
          <span>
            状态来自生产机开机自检与定期巡检；本页每 30 秒原地刷新，异常项会标红并说明原因。
          </span>
          <a href="/admin/monitor/wallboard" className="text-info-text hover:underline">
            进入完整监控大屏 →
          </a>
        </div>
      </div>
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
