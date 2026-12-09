// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * Web 侧「我的任务」宿主（2026-12-09 立）。
 *
 * 为什么有这一层：任务列表的**画**已经上收到 `@ihui/rn-app` 的 `MasterTasksScreen`（RN 源码，
 * 经 react-native-web 在 web 承载），三端同一份。Web 不再自己画一套列表，只做宿主该做的事：
 * 取数、5 秒轮询、本地隐藏集、父子层级与步骤拉取、详情弹窗、清除确认、精确控制入口。
 *
 * 这样 Web 的能力没丢（控制面板/派单实况/详情/清除原样保留），多端维护面只剩一份列表 UI。
 */
'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { ChevronDown, Loader2, Network, Activity, X } from 'lucide-react'
import { MasterTasksScreen } from '@ihui/rn-app'
import {
  isTestDefinition,
  masterStatusLabel,
  stripInternalIds,
  toMasterRunSteps,
  toMasterRunView,
  type MasterHierarchyView,
  type MasterRunStep,
  type MasterRunView,
} from '@ihui/shared'

import { masterApi as api } from './master-api'
import { Tooltip, TooltipProvider } from '@/components/feedback'
import { MasterRunControlPanel } from './MasterRunControlPanel'
import { MasterDispatchInspector } from './MasterDispatchInspector'

const HIDDEN_RUNS_KEY = 'ihui.master.hiddenRunIds'
const TERMINAL = new Set(['succeeded', 'failed', 'canceled', 'timeout'])

/** 界面文案与共享屏同源：直接取 shared 语言包，避免 Web 再手写一份中文。 */
const TEXTS: Record<string, string> = {
  'masterTasks.title': '我的任务',
  'masterTasks.refresh': '刷新',
  'masterTasks.empty': '还没有任务',
  'masterTasks.emptyHint':
    '在 AI 面板跟总管说一句要做什么，派单后这里会按当前账号全部列出来，不再按某一次对话裁剪。',
  'masterTasks.loadingSteps': '正在读取执行明细…',
  'masterTasks.noSteps': '这条任务没有留下分步明细',
  'masterTasks.steps': '执行明细',
  'masterTasks.agentFallback': '智能体',
  'masterTasks.artifacts': '{count} 个产物',
  'masterTasks.open': '打开',
  'masterTasks.expand': '展开步骤',
  'masterTasks.collapse': '收起步骤',
  'masterTasks.locale': 'zh',
  'masterTasks.loadFailed': '任务列表没取回来，检查网络后重试',
  'masterTasks.searchPlaceholder': '搜索任务',
  'masterTasks.groupBlocked': '等你确认',
  'masterTasks.groupRunning': '进行中',
  'masterTasks.groupFailed': '失败',
  'masterTasks.groupSucceeded': '已成功',
  'masterTasks.groupEndedOther': '已取消 / 超时',
  'masterTasks.statsRunning': '进行中',
  'masterTasks.statsBlocked': '等你确认',
  'masterTasks.statsSucceeded': '已成功',
  'masterTasks.statsFailed': '失败',
  'masterTasks.statsEndedOther': '取消/超时',
  'masterTasks.statsTotal': '共',
  'masterTasks.hierarchyTitle': '总管派发 · 任务分解',
  'masterTasks.hierarchyClear': '清除记录',
  'masterTasks.clearBusy': '正在清除…',
  'masterTasks.hierarchyWaiting': '总管任务已建立，等待拆出任务…',
  'masterTasks.inspect': '详情',
  'masterTasks.noMatch': '没有匹配的任务',
  'masterTasks.stepCount': '已回报 {count} 步',
}

function t(key: string, values?: Record<string, unknown>): string {
  const template = TEXTS[key] ?? key
  if (!values) return template
  return template.replace(/\{(\w+)\}/g, (match, name: string) =>
    values[name] === undefined ? match : String(values[name]),
  )
}

function readHidden(): Set<string> {
  if (typeof window === 'undefined') return new Set()
  try {
    const raw = window.localStorage.getItem(HIDDEN_RUNS_KEY)
    if (!raw) return new Set()
    const parsed = JSON.parse(raw) as unknown
    return Array.isArray(parsed) ? new Set(parsed.map(String)) : new Set()
  } catch {
    return new Set()
  }
}

function writeHidden(value: Set<string>) {
  try {
    window.localStorage.setItem(HIDDEN_RUNS_KEY, JSON.stringify([...value]))
  } catch {
    /* 存不进去不影响本次会话 */
  }
}

/** 最新一个「总管派发」父任务：带 masterSessionId 且不在终点态，或最近创建的那个。 */
function latestHierarchyParent(runs: MasterRunView[]): MasterRunView | null {
  const candidates = runs.filter(
    (run) => run.metadata?.hierarchy === 'master' || run.metadata?.masterSessionId,
  )
  if (candidates.length === 0) return null
  const active = candidates.filter((run) => !TERMINAL.has(run.status))
  if (active.length > 0) return active[0] ?? null
  return candidates[0] ?? null
}

async function loadRunSteps(runId: string): Promise<{ steps: MasterRunStep[]; error?: string }> {
  try {
    const result = await api<{ items?: Array<{ type?: string; payload?: MasterRunStep }> }>(
      `/api/agent-registry/runs/${runId}/logs`,
    )
    // 日志→步骤的口径已上收到 @ihui/shared（2026-12-09）：三端共用一份过滤与字段守卫。
    return { steps: toMasterRunSteps(result.items) }
  } catch (err) {
    return { steps: [], error: err instanceof Error ? err.message : '执行明细没取回来' }
  }
}

async function hideTaskRuns(runIds: string[]): Promise<number> {
  const body = await api<{ hidden?: number }>('/api/agent-registry/runs/hide', {
    method: 'POST',
    body: JSON.stringify({ runIds }),
  })
  return body.hidden ?? 0
}

async function clearMasterSession(sessionId: string): Promise<void> {
  await api(`/api/agent-registry/sessions/${encodeURIComponent(sessionId)}/clear-memory`, {
    method: 'POST',
  })
}

export interface SharedMasterTasksViewProps {
  masterName?: string
  className?: string
}

export function SharedMasterTasksView({
  masterName = '总管',
  className = '',
}: SharedMasterTasksViewProps) {
  const [runs, setRuns] = useState<MasterRunView[]>([])
  const [hierarchy, setHierarchy] = useState<MasterHierarchyView | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [controlRunId, setControlRunId] = useState('')
  const [detailRun, setDetailRun] = useState<MasterRunView | null>(null)
  const [clearOpen, setClearOpen] = useState(false)
  const [clearBusy, setClearBusy] = useState(false)
  const [notice, setNotice] = useState('')
  const [dispatchOpen, setDispatchOpen] = useState(false)
  const [colorScheme, setColorScheme] = useState<'light' | 'dark'>('light')
  const hiddenRef = useRef<Set<string>>(new Set())
  const controlRef = useRef<HTMLDetailsElement>(null)

  useEffect(() => {
    hiddenRef.current = readHidden()
    // 主题跟站点一致：html.dark 由主题切换器维护。
    const sync = () =>
      setColorScheme(
        document.documentElement.classList.contains('dark') ||
          document.documentElement.dataset.theme === 'dark'
          ? 'dark'
          : 'light',
      )
    sync()
    const observer = new MutationObserver(sync)
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['class', 'data-theme'],
    })
    return () => observer.disconnect()
  }, [])

  const load = useCallback(async (silent = false) => {
    if (!silent) setLoading(true)
    try {
      const result = await api<{ items?: unknown[] }>(
        '/api/agent-registry/runs?limit=100&excludeHidden=1',
      )
      const mapped = (result.items ?? [])
        .map((row) => toMasterRunView(row as Parameters<typeof toMasterRunView>[0]))
        .filter(
          (run) =>
            !isTestDefinition(run.definitionName) &&
            !/\be2e[-_]/i.test(run.goal) &&
            !hiddenRef.current.has(run.id),
        )
      setRuns(mapped)
      setError(null)

      const parent = latestHierarchyParent(mapped)
      if (!parent) {
        setHierarchy(null)
      } else {
        const children = mapped
          .filter((run) => run.parentRunId === parent.id)
          .sort(
            (a, b) =>
              ((a.metadata?.conversationTaskIndex ?? 99) as number) -
                ((b.metadata?.conversationTaskIndex ?? 99) as number) ||
              a.createdAt.localeCompare(b.createdAt),
          )
        const loaded = await Promise.all(
          children.map(async (run) => {
            const result2 = await loadRunSteps(run.id)
            return { run, steps: result2.steps, stepsError: result2.error }
          }),
        )
        setHierarchy({ parent, children: loaded })
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : t('masterTasks.loadFailed'))
    } finally {
      if (!silent) setLoading(false)
    }
  }, [])

  useEffect(() => {
    void load(false)
    const timer = window.setInterval(() => void load(true), 5000)
    return () => window.clearInterval(timer)
  }, [load])

  const hierarchyFinished = useMemo(() => {
    if (!hierarchy) return false
    if (!TERMINAL.has(hierarchy.parent.status)) return false
    return hierarchy.children.every((child) => TERMINAL.has(child.run.status))
  }, [hierarchy])

  const openControl = useCallback((runId: string) => {
    setControlRunId(runId)
    window.requestAnimationFrame(() => {
      const element = controlRef.current
      if (!element) return
      element.open = true
      element.scrollIntoView?.({ behavior: 'smooth', block: 'center' })
    })
  }, [])

  const confirmClear = useCallback(async () => {
    if (!hierarchy || clearBusy) return
    const target = hierarchy
    const sessionId = target.parent.metadata?.masterSessionId
    const ids = [target.parent.id, ...target.children.map((child) => child.run.id)]
    setClearBusy(true)
    let memoryError = ''
    if (sessionId) {
      try {
        await clearMasterSession(sessionId)
      } catch (err) {
        memoryError = err instanceof Error ? err.message : '清空对话记录失败'
      }
    }
    let hideError = ''
    try {
      const hidden = await hideTaskRuns(ids)
      if (hidden !== ids.length) hideError = `服务器只收起了 ${hidden}/${ids.length} 条`
    } catch (err) {
      hideError = err instanceof Error ? err.message : '服务器隐藏失败'
    }
    for (const id of ids) hiddenRef.current.add(id)
    writeHidden(hiddenRef.current)
    setRuns((current) => current.filter((run) => !ids.includes(run.id)))
    setHierarchy(null)
    setClearOpen(false)
    setClearBusy(false)
    const notes = ['已从「我的任务」收起这组记录。']
    notes.push(
      hideError ? `服务器同步失败，本次只在本机收起：${hideError}` : '服务器也已同步收起。',
    )
    if (memoryError) notes.push(`对话记忆没清掉：${memoryError}`)
    else if (sessionId) notes.push('这次对话的上下文记忆已清空。')
    notes.push('已经生成的文件和审计记录都保留。')
    setNotice(notes.join(' '))
  }, [clearBusy, hierarchy])

  const onlyHierarchy =
    hierarchy !== null && runs.length > 0 && runs.every((run) => !run.parentRunId)

  return (
    <section className={`flex h-full min-h-0 flex-col bg-transparent ${className}`}>
      <div className="flex shrink-0 flex-wrap items-center justify-end gap-2 px-5 pt-2">
        <button
          type="button"
          onClick={() => setDispatchOpen(true)}
          data-testid="master-open-dispatch-inspector"
          className="inline-flex items-center gap-1.5 rounded-md border border-master-line bg-master-surface px-2.5 py-1.5 text-size-caption text-master-ink-muted transition hover:bg-master-soft-2"
        >
          <Network className="h-3.5 w-3.5" />
          <span>派单实况</span>
        </button>
      </div>

      {notice && (
        <div className="shrink-0 px-5 pt-2">
          <div className="flex items-center justify-between gap-3 rounded-md border border-master-green-soft bg-master-green-soft px-4 py-2 text-size-label text-master-green">
            <span>{notice}</span>
            <button
              type="button"
              onClick={() => setNotice('')}
              className="text-size-caption underline underline-offset-2"
            >
              知道了
            </button>
          </div>
        </div>
      )}

      <div className="min-h-0 flex-1">
        <MasterTasksScreen
          t={t}
          colorScheme={colorScheme}
          runs={runs}
          loading={loading}
          error={error}
          title={undefined}
          onRefresh={() => void load(false)}
          searchable
          grouped
          showStats
          hierarchy={hierarchy}
          onClearHierarchy={hierarchyFinished ? () => setClearOpen(true) : undefined}
          clearBusy={clearBusy}
          onInspect={(run) => setDetailRun(run)}
          onSelectRun={(run) => openControl(run.id)}
          onLoadSteps={async (runId) => (await loadRunSteps(runId)).steps}
          onControlRun={async (runId, action) => {
            // 与「精确控制」同一控制面；成功后静默刷新列表，按钮不用等用户手动点刷新。
            await api(`/api/master/runs/${encodeURIComponent(runId)}/${action}`, { method: 'POST' })
            await load(true)
          }}
          testID="shared-master-tasks"
        />
      </div>

      {!onlyHierarchy && (
        <details
          ref={controlRef}
          className="group mx-5 mb-5 shrink-0 rounded-xl border border-master-soft-4 bg-master-canvas"
        >
          <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-4 py-2.5 text-size-caption text-master-ink-muted [&::-webkit-details-marker]:hidden">
            <span className="inline-flex items-center gap-2">
              <Activity className="h-3.5 w-3.5 text-master-gold" />
              卡住的任务？按编号精确控制
            </span>
            <ChevronDown className="h-3.5 w-3.5 text-master-ink-faint transition group-open:rotate-180" />
          </summary>
          <div className="mt-2 px-4 pb-4 pt-3">
            <MasterRunControlPanel
              key={controlRunId || 'manual-control'}
              compact
              masterName={masterName}
              initialRunId={controlRunId}
            />
          </div>
        </details>
      )}

      {detailRun && (
        <RunDetailDialog
          run={detailRun}
          onClose={() => setDetailRun(null)}
          onControl={(runId) => {
            openControl(runId)
            setDetailRun(null)
          }}
        />
      )}

      {clearOpen && hierarchy && (
        <ClearConfirmDialog
          hierarchy={hierarchy}
          busy={clearBusy}
          onDismiss={() => setClearOpen(false)}
          onConfirm={() => void confirmClear()}
        />
      )}

      {dispatchOpen && <MasterDispatchInspector onClose={() => setDispatchOpen(false)} />}
    </section>
  )
}

function RunDetailDialog({
  run,
  onClose,
  onControl,
}: {
  run: MasterRunView
  onClose: () => void
  onControl: (runId: string) => void
}) {
  const [steps, setSteps] = useState<MasterRunStep[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    let alive = true
    setLoading(true)
    setError('')
    setSteps([])
    void loadRunSteps(run.id).then((result) => {
      if (!alive) return
      setSteps(result.steps)
      setError(result.error ?? '')
      setLoading(false)
    })
    return () => {
      alive = false
    }
  }, [run.id])

  return (
    <div
      className="fixed inset-0 z-modal flex items-center justify-center bg-black/60 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="shared-run-detail-title"
    >
      <div className="max-h-[88vh] w-full max-w-lg overflow-y-auto rounded-lg border border-master-soft-4 bg-master-surface p-5 shadow-elevation-xl">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-size-caption text-master-ink-faint">任务详情</p>
            <h2
              id="shared-run-detail-title"
              className="mt-1 break-words text-size-subtitle font-semibold leading-7 text-master-ink"
            >
              {stripInternalIds(run.goal || run.definitionName)}
            </h2>
            <div className="mt-1.5 flex flex-wrap items-center gap-2 text-size-caption text-master-ink-subtle">
              <span className="rounded bg-master-soft-3 px-1.5 py-0.5 text-size-badge">
                {masterStatusLabel(run.status)}
              </span>
              <span>{run.metadata?.leadAgent || run.definitionName || '智能体'}</span>
              <span>· {run.mode}</span>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="shrink-0 rounded-md border border-master-line bg-master-surface p-1.5 text-master-ink-muted hover:bg-master-soft-2"
            aria-label="关闭"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-4 grid grid-cols-2 gap-x-4 gap-y-2 rounded-md border border-master-soft-4 px-3 py-2.5 text-size-caption">
          <span className="text-master-ink-faint">创建时间</span>
          <span className="text-right text-master-ink-muted">{run.createdAt || '—'}</span>
          <span className="text-master-ink-faint">结束时间</span>
          <span className="text-right text-master-ink-muted">{run.endedAt || '—'}</span>
          <span className="text-master-ink-faint">产物</span>
          <span className="text-right text-master-ink-muted">{run.artifactCount} 个</span>
          <span className="text-master-ink-faint">任务编号</span>
          <TooltipProvider>
            <Tooltip content={run.id}>
              <span className="truncate text-right font-mono text-size-badge text-master-ink-subtle">
                {run.id}
              </span>
            </Tooltip>
          </TooltipProvider>
        </div>

        {run.errorMessage && (
          <div className="mt-3 rounded-md border border-master-red-soft bg-master-red-soft px-3 py-2 text-size-label leading-5 text-master-red">
            {stripInternalIds(run.errorMessage)}
          </div>
        )}

        <div className="mt-4">
          <p className="text-size-label font-medium text-master-ink-muted">执行明细</p>
          {loading ? (
            <p className="mt-2 flex items-center gap-1.5 text-size-caption text-master-ink-faint">
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
              正在读取…
            </p>
          ) : error ? (
            <p className="mt-2 text-size-caption text-master-red">{error}</p>
          ) : steps.length === 0 ? (
            <p className="mt-2 text-size-caption text-master-ink-faint">
              这条任务没有留下分步明细。
            </p>
          ) : (
            <ul className="mt-2 space-y-1">
              {steps.map((step, index) => (
                <li
                  key={`${step.agent ?? 'step'}-${index}`}
                  className="flex items-center gap-2 rounded border border-master-soft-4 bg-master-surface px-2 py-1 text-size-caption"
                >
                  <span className="min-w-0 flex-1 truncate text-master-ink-muted">
                    {step.agent || `步骤 ${index + 1}`}
                  </span>
                  <span className="text-master-ink-subtle">
                    {step.status ? masterStatusLabel(step.status) : '—'}
                  </span>
                  {step.durationMs ? (
                    <span className="text-master-ink-faint">{step.durationMs} 毫秒</span>
                  ) : null}
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="mt-5 flex flex-wrap justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="h-7 rounded-md border border-master-line bg-master-surface px-3 text-size-caption text-master-ink-muted hover:bg-master-soft-2"
          >
            先不处理
          </button>
          <button
            type="button"
            onClick={() => onControl(run.id)}
            className="inline-flex h-7 items-center gap-1.5 rounded-md bg-master-gold px-3 text-size-caption font-medium text-master-gold-foreground hover:bg-master-gold"
          >
            控制这条任务
          </button>
        </div>
      </div>
    </div>
  )
}

function ClearConfirmDialog({
  hierarchy,
  busy,
  onDismiss,
  onConfirm,
}: {
  hierarchy: MasterHierarchyView
  busy: boolean
  onDismiss: () => void
  onConfirm: () => void
}) {
  const { parent, children } = hierarchy
  const succeeded = children.filter((child) => child.run.status === 'succeeded').length
  const failed = children.filter((child) => child.run.status === 'failed').length
  return (
    <div
      className="fixed inset-0 z-modal flex items-center justify-center bg-master-ink/45 px-4 py-8"
      role="dialog"
      aria-modal="true"
      aria-labelledby="shared-clear-title"
    >
      <div className="max-h-[calc(100vh-4rem)] w-full max-w-[520px] overflow-y-auto rounded-2xl border border-master-line-2 bg-master-surface p-5 shadow-elevation-xl">
        <h2 id="shared-clear-title" className="text-size-subtitle font-semibold text-master-ink">
          这组任务已经全部收尾
        </h2>
        <p className="mt-2 text-size-label leading-6 text-master-ink-subtle">
          总管任务「{stripInternalIds(parent.goal).slice(0, 40)}」下的 {children.length}{' '}
          个任务都已结束
          {succeeded > 0 ? `，成功 ${succeeded} 个` : ''}
          {failed > 0 ? `，失败 ${failed} 个` : ''}。清除后这组记录会从列表收起，对话上下文记忆
          一并清空；已生成的文件和审计记录不会被删除。
        </p>
        <div className="mt-5 flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onDismiss}
            disabled={busy}
            className="rounded-md border border-master-line bg-master-surface px-4 py-2 text-size-label text-master-ink-muted hover:bg-master-soft-2 disabled:opacity-50"
          >
            先保留
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={busy}
            className="inline-flex items-center gap-2 rounded-lg bg-master-green px-4 py-2 text-size-label font-medium text-master-green-foreground hover:bg-master-green disabled:opacity-60"
          >
            {busy && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
            {busy ? '正在清除…' : '清除这组记录'}
          </button>
        </div>
      </div>
    </div>
  )
}

export default SharedMasterTasksView
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
