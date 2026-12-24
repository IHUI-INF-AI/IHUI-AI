// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import {
  Activity,
  CheckCircle2,
  Clock3,
  Download,
  History,
  Play,
  RefreshCw,
  Search,
  Square,
  Trash2,
  Workflow,
  X,
  XCircle,
} from 'lucide-react'
import { toast } from 'sonner'
import { Button, Input, InputShell } from '@ihui/ui-react'
import { Empty } from '@/components/common/Empty'
import { cn } from '@/lib/utils'
import { embeddedBrowserAgent, isTauri } from '@/lib/tauri-bridge'
import { useDockDialogFocus } from './use-dock-dialog-focus'
import { saveDockJsonFile } from './dock-export'
import {
  DockNetworkDebugPanel,
  type DockAgentRequester,
  type DockNetworkSummary,
} from './dock-network-debug-panel'

type Translate = (key: string, values?: Record<string, string | number>) => string

export interface DockAiTimelineEntry {
  seq?: number
  ts?: number
  action?: string
  ok?: boolean
  durationMs?: number
  target?: string
  code?: string
  error?: string
}

export interface DockAiControlState {
  owner?: string
  phase?: string
  message?: string | null
  lastAction?: string | null
  seq?: number
}

export interface DockAiHistorySnapshot {
  actions: DockAiTimelineEntry[]
  control: DockAiControlState | null
}

export type DockAiHistoryLoader = () => Promise<DockAiHistorySnapshot>

export interface DockAiWorkflowSummary {
  id: string
  name: string
  description?: string
  createdAt?: number
  updatedAt?: number
  stepCount?: number
}

export interface DockAiWorkflowsSnapshot {
  recording: boolean
  draftSteps: number
  draftName?: string | null
  draftTruncated?: boolean
  running: boolean
  workflows: DockAiWorkflowSummary[]
}

export type DockAiWorkflowRequester = (
  operation: string,
  params?: Record<string, unknown>,
) => Promise<Record<string, unknown>>

const EMPTY_WORKFLOWS: DockAiWorkflowsSnapshot = {
  recording: false,
  draftSteps: 0,
  draftName: null,
  draftTruncated: false,
  running: false,
  workflows: [],
}

function parseWorkflowSummary(value: unknown): DockAiWorkflowSummary | null {
  if (!isRecord(value)) return null
  if (typeof value.id !== 'string' || !value.id) return null
  const summary: DockAiWorkflowSummary = {
    id: value.id,
    name: typeof value.name === 'string' && value.name ? value.name : value.id,
  }
  if (typeof value.description === 'string') summary.description = value.description
  if (typeof value.createdAt === 'number') summary.createdAt = value.createdAt
  if (typeof value.updatedAt === 'number') summary.updatedAt = value.updatedAt
  if (typeof value.stepCount === 'number') summary.stepCount = value.stepCount
  return summary
}

async function defaultWorkflowAction(
  operation: string,
  params: Record<string, unknown> = {},
): Promise<Record<string, unknown>> {
  return await embeddedBrowserAgent('workflow', { ...params, operation })
}

async function defaultLoadWorkflows(): Promise<DockAiWorkflowsSnapshot> {
  if (!isTauri()) return EMPTY_WORKFLOWS
  const res = await embeddedBrowserAgent('workflow', { operation: 'status' })
  if (res.ok === false) {
    throw new Error(typeof res.error === 'string' ? res.error : 'workflow status failed')
  }
  const workflows = Array.isArray(res.workflows)
    ? res.workflows
        .map(parseWorkflowSummary)
        .filter((item): item is DockAiWorkflowSummary => item !== null)
    : []
  return {
    recording: res.recording === true,
    draftSteps: typeof res.draftSteps === 'number' ? res.draftSteps : 0,
    draftName: typeof res.draftName === 'string' ? res.draftName : null,
    draftTruncated: res.draftTruncated === true,
    running: res.running === true,
    workflows,
  }
}

export interface DockAiTimelineModalProps {
  t: Translate
  onClose: () => void
  /** 测试/宿主注入；默认走桌面端 embedded_browser_agent('history')。 */
  loadHistory?: DockAiHistoryLoader
  /** 测试/宿主注入；默认走桌面端 embedded_browser_agent('workflow', operation=status)。 */
  loadWorkflows?: () => Promise<DockAiWorkflowsSnapshot>
  /** 测试/宿主注入；默认走桌面端 embedded_browser_agent('workflow', ...)。 */
  workflowAction?: DockAiWorkflowRequester
  /** 测试/宿主注入；默认弹保存对话框写入 JSON 文件（网页端回退为浏览器下载）。 */
  saveExport?: (fileName: string, json: string) => Promise<string | null>
  /** 测试/宿主注入；网络调试面板的桌面端请求入口与网络缓冲统计。 */
  networkAgentRequest?: DockAgentRequester
  loadNetworkSummary?: () => Promise<DockNetworkSummary>
  /** 打开期间自动刷新间隔（毫秒）；<=0 关闭轮询。 */
  pollMs?: number
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function parseEntry(value: unknown): DockAiTimelineEntry | null {
  if (!isRecord(value)) return null
  const entry: DockAiTimelineEntry = {}
  if (typeof value.seq === 'number') entry.seq = value.seq
  if (typeof value.ts === 'number') entry.ts = value.ts
  if (typeof value.action === 'string') entry.action = value.action
  if (typeof value.ok === 'boolean') entry.ok = value.ok
  if (typeof value.durationMs === 'number') entry.durationMs = value.durationMs
  if (typeof value.target === 'string') entry.target = value.target
  if (typeof value.code === 'string') entry.code = value.code
  if (typeof value.error === 'string') entry.error = value.error
  return entry
}

function parseControl(value: unknown): DockAiControlState | null {
  if (!isRecord(value)) return null
  const control: DockAiControlState = {}
  if (typeof value.owner === 'string') control.owner = value.owner
  if (typeof value.phase === 'string') control.phase = value.phase
  if (typeof value.message === 'string' || value.message === null) control.message = value.message
  if (typeof value.lastAction === 'string' || value.lastAction === null) {
    control.lastAction = value.lastAction
  }
  if (typeof value.seq === 'number') control.seq = value.seq
  return control
}

async function defaultLoadHistory(): Promise<DockAiHistorySnapshot> {
  const res = await embeddedBrowserAgent('history', { limit: 50 })
  if (res.ok === false) {
    const rawError = typeof res.error === 'string' ? res.error : ''
    throw new Error(rawError || 'history failed')
  }
  const actions = Array.isArray(res.actions)
    ? res.actions.map(parseEntry).filter((item): item is DockAiTimelineEntry => item !== null)
    : []
  return { actions, control: parseControl(res.control) }
}

function formatTime(ts: number | undefined): string {
  if (!ts || !Number.isFinite(ts)) return ''
  try {
    return new Intl.DateTimeFormat(undefined, {
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    }).format(new Date(ts))
  } catch {
    return ''
  }
}

function actionLabel(action: string | undefined, t: Translate): string {
  if (!action) return t('aiTimelineUnknownAction')
  const key = `aiAction.${action}`
  const label = t(key)
  return label === key ? action : label
}

function phaseTone(phase: string | undefined): string {
  if (phase === 'operating') return 'bg-brand'
  if (phase === 'waiting_user') return 'bg-amber-500'
  if (phase === 'user_taken') return 'bg-muted-foreground'
  return 'bg-emerald-500'
}

function phaseLabel(phase: string | undefined, t: Translate): string {
  if (phase === 'operating') return t('aiPhaseOperating')
  if (phase === 'waiting_user') return t('aiPhaseWaitingUser')
  if (phase === 'user_taken') return t('aiPhaseUserTaken')
  if (phase === 'idle' || !phase) return t('aiPhaseIdle')
  return phase
}

export type TimelineRange = 'all' | '1h' | '24h' | '7d'

const RANGE_MS: Record<Exclude<TimelineRange, 'all'>, number> = {
  '1h': 60 * 60 * 1000,
  '24h': 24 * 60 * 60 * 1000,
  '7d': 7 * 24 * 60 * 60 * 1000,
}

function matchesTimelineQuery(
  item: DockAiTimelineEntry,
  query: string,
  t: Translate,
): boolean {
  const q = query.trim().toLowerCase()
  if (!q) return true
  const haystack = [
    item.action ?? '',
    item.action ? actionLabel(item.action, t) : '',
    item.target ?? '',
    item.code ?? '',
    item.error ?? '',
  ]
    .join(' ')
    .toLowerCase()
  return haystack.includes(q)
}

function withinTimelineRange(item: DockAiTimelineEntry, range: TimelineRange, now: number): boolean {
  if (range === 'all') return true
  if (typeof item.ts !== 'number' || !Number.isFinite(item.ts)) return false
  return item.ts >= now - RANGE_MS[range]
}

/** 停靠浏览器 AI 操作记录：控制态 + 最近动作时间线 + 失败筛选 + 自动刷新。 */
export function DockAiTimelineModal({
  t,
  onClose,
  loadHistory,
  loadWorkflows,
  workflowAction,
  saveExport,
  networkAgentRequest,
  loadNetworkSummary,
  pollMs = 2000,
}: DockAiTimelineModalProps) {
  const loader = React.useMemo<DockAiHistoryLoader>(
    () => loadHistory ?? defaultLoadHistory,
    [loadHistory],
  )
  const panelRef = React.useRef<HTMLDivElement>(null)
  const requestSeqRef = React.useRef(0)
  const inFlightRef = React.useRef(false)
  const mountedRef = React.useRef(true)
  const [entries, setEntries] = React.useState<DockAiTimelineEntry[]>([])
  const [control, setControl] = React.useState<DockAiControlState | null>(null)
  const [loading, setLoading] = React.useState(true)
  const [refreshing, setRefreshing] = React.useState(false)
  const [loadError, setLoadError] = React.useState<string | null>(null)
  const [onlyFailed, setOnlyFailed] = React.useState(false)
  const [query, setQuery] = React.useState('')
  const [range, setRange] = React.useState<TimelineRange>('all')
  const [exporting, setExporting] = React.useState(false)
  const [workflows, setWorkflows] = React.useState<DockAiWorkflowSummary[]>([])
  const [wfRecording, setWfRecording] = React.useState(false)
  const [wfDraftSteps, setWfDraftSteps] = React.useState(0)
  const [wfDraftTruncated, setWfDraftTruncated] = React.useState(false)
  const [wfRunning, setWfRunning] = React.useState(false)
  const [wfBusy, setWfBusy] = React.useState<string | null>(null)

  const wfLoader = React.useMemo(() => loadWorkflows ?? defaultLoadWorkflows, [loadWorkflows])
  const wfRequest = React.useMemo<DockAiWorkflowRequester>(
    () => workflowAction ?? defaultWorkflowAction,
    [workflowAction],
  )

  useDockDialogFocus(panelRef)

  const refresh = React.useCallback(
    async (manual = false) => {
      if (inFlightRef.current) return
      inFlightRef.current = true
      const seq = ++requestSeqRef.current
      if (manual) setRefreshing(true)
      try {
        const snapshot = await loader()
        if (!mountedRef.current || seq !== requestSeqRef.current) return
        setEntries(snapshot.actions)
        setControl(snapshot.control)
        setLoadError(null)
      } catch (err) {
        if (!mountedRef.current || seq !== requestSeqRef.current) return
        setLoadError(err instanceof Error ? err.message : String(err))
      } finally {
        if (seq === requestSeqRef.current) {
          inFlightRef.current = false
          if (mountedRef.current) {
            setLoading(false)
            setRefreshing(false)
          }
        }
      }
    },
    [loader],
  )

  const refreshWorkflows = React.useCallback(async () => {
    try {
      const snapshot = await wfLoader()
      if (!mountedRef.current) return
      setWorkflows(snapshot.workflows)
      setWfRecording(snapshot.recording)
      setWfDraftSteps(snapshot.draftSteps)
      setWfDraftTruncated(snapshot.draftTruncated === true)
      setWfRunning(snapshot.running)
    } catch {
      // 工作流面板是时间线的附加能力：读取失败不打断时间线本身。
    }
  }, [wfLoader])

  React.useEffect(() => {
    mountedRef.current = true
    void refresh()
    void refreshWorkflows()
    return () => {
      mountedRef.current = false
    }
  }, [refresh, refreshWorkflows])

  React.useEffect(() => {
    if (pollMs <= 0) return
    const timer = window.setInterval(() => {
      void refresh()
      void refreshWorkflows()
    }, pollMs)
    return () => window.clearInterval(timer)
  }, [pollMs, refresh, refreshWorkflows])

  const refreshAll = React.useCallback(
    async (manual = false) => {
      await refresh(manual)
      await refreshWorkflows()
    },
    [refresh, refreshWorkflows],
  )

  const workflowErrorMessage = (res: Record<string, unknown>): string => {
    const error = typeof res.error === 'string' ? res.error : ''
    const code = typeof res.code === 'string' ? res.code : ''
    return error || code || t('aiWorkflowUnknownError')
  }

  const handleRecordToggle = async () => {
    if (wfBusy) return
    setWfBusy('record')
    try {
      if (wfRecording) {
        const res = await wfRequest('record_stop', {})
        if (res.ok === false) {
          toast.error(t('aiWorkflowRecordFailed', { error: workflowErrorMessage(res) }))
        } else if (res.saved === false) {
          toast.error(t('aiWorkflowRecordEmpty'))
        } else {
          const saved = parseWorkflowSummary(res.summary ?? res.workflow)
          const count = typeof res.steps === 'number' ? res.steps : (saved?.stepCount ?? 0)
          toast.success(
            t('aiWorkflowRecordSaved', { name: saved?.name ?? '', count }),
          )
        }
      } else {
        const res = await wfRequest('record_start', {})
        if (res.ok === false) {
          toast.error(t('aiWorkflowRecordFailed', { error: workflowErrorMessage(res) }))
        } else {
          toast.success(t('aiWorkflowRecordStarted'))
        }
      }
      await Promise.all([refreshWorkflows(), refresh()])
    } catch (err) {
      toast.error(
        t('aiWorkflowRecordFailed', {
          error: err instanceof Error ? err.message : String(err),
        }),
      )
    } finally {
      setWfBusy(null)
    }
  }

  const handleRunWorkflow = async (workflow: DockAiWorkflowSummary) => {
    if (wfBusy) return
    setWfBusy(`run:${workflow.id}`)
    try {
      const res = await wfRequest('run', { id: workflow.id })
      if (res.ok === false) {
        const step = typeof res.failedStep === 'number' ? res.failedStep : 0
        toast.error(t('aiWorkflowRunFailed', { step, error: workflowErrorMessage(res) }))
      } else {
        const total = typeof res.total === 'number' ? res.total : (workflow.stepCount ?? 0)
        const succeeded = typeof res.succeeded === 'number' ? res.succeeded : total
        toast.success(t('aiWorkflowRunDone', { succeeded, total }))
      }
      await Promise.all([refreshWorkflows(), refresh()])
    } catch (err) {
      toast.error(
        t('aiWorkflowRunFailed', {
          step: 0,
          error: err instanceof Error ? err.message : String(err),
        }),
      )
    } finally {
      setWfBusy(null)
    }
  }

  const handleDeleteWorkflow = async (workflow: DockAiWorkflowSummary) => {
    if (wfBusy) return
    setWfBusy(`delete:${workflow.id}`)
    try {
      const res = await wfRequest('delete', { id: workflow.id })
      if (res.ok === false) {
        toast.error(t('aiWorkflowDeleteFailed', { error: workflowErrorMessage(res) }))
      } else {
        toast.success(t('aiWorkflowDeleted'))
      }
      await refreshWorkflows()
    } catch (err) {
      toast.error(
        t('aiWorkflowDeleteFailed', {
          error: err instanceof Error ? err.message : String(err),
        }),
      )
    } finally {
      setWfBusy(null)
    }
  }

  // 新到最新动作且用户没有翻看历史时，无需额外处理；列表按最新在前展示。
  const newestFirst = React.useMemo(() => [...entries].reverse(), [entries])
  const baseVisible = React.useMemo(() => {
    const now = Date.now()
    return newestFirst.filter(
      (item) => withinTimelineRange(item, range, now) && matchesTimelineQuery(item, query, t),
    )
  }, [newestFirst, query, range, t])
  const failedCount = baseVisible.filter((item) => item.ok === false).length
  const visible = onlyFailed ? baseVisible.filter((item) => item.ok === false) : baseVisible
  const hasActiveFilter = onlyFailed || query.trim() !== '' || range !== 'all'
  const emptyTitle =
    onlyFailed && query.trim() === '' && range === 'all'
      ? t('aiTimelineNoFailed')
      : hasActiveFilter
        ? t('aiTimelineNoMatch')
        : t('aiTimelineEmpty')
  const phase = control?.phase ?? 'idle'

  const handleExport = async () => {
    if (exporting) return
    setExporting(true)
    try {
      const stamp = new Date().toISOString().replace(/[:T]/g, '-').slice(0, 19)
      const payload = {
        exportedAt: new Date().toISOString(),
        count: newestFirst.length,
        control,
        actions: newestFirst,
      }
      const fileName = `ihui-ai-timeline-${stamp}.json`
      const saver = saveExport ?? saveDockJsonFile
      const err = await saver(fileName, JSON.stringify(payload, null, 2))
      if (err === 'canceled') return
      if (err) {
        toast.error(t('aiTimelineExportFailed', { error: err }))
      } else {
        toast.success(t('aiTimelineExported', { count: newestFirst.length }))
      }
    } finally {
      setExporting(false)
    }
  }

  return (
    // eslint-disable-next-line jsx-a11y/no-static-element-interactions -- 遮罩点击关闭的鼠标辅助层；面板内已有键盘可达的关闭按钮
    <div
      className="absolute inset-0 z-[1200] flex items-start justify-center bg-black/25 p-4 pt-10"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
    >
      <div
        ref={panelRef}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-label={t('aiTimelineTitle')}
        data-testid="dock-ai-timeline-modal"
        className="flex max-h-[76vh] w-[min(680px,95%)] flex-col overflow-y-auto rounded-xl border border-line-container bg-shell-panel shadow-elevation-lg"
      >
        <div className="sticky top-0 z-20 flex items-center justify-between gap-2 border-b border-line-container bg-shell-panel px-4 py-3">
          <div className="flex min-w-0 items-center gap-2 text-label font-medium text-foreground">
            <Activity aria-hidden="true" className="h-4 w-4 shrink-0" />
            <span className="truncate">{t('aiTimelineTitle')}</span>
            <span className="shrink-0 text-[10px] font-normal text-muted-foreground">
              {t('aiTimelineCount', { count: newestFirst.length })}
            </span>
          </div>
          <div className="flex shrink-0 items-center gap-1">
            <Button
              type="button"
              size="icon-2xs"
              variant="icon-muted"
              aria-label={t('aiTimelineExport')}
              disabled={exporting || newestFirst.length === 0}
              onClick={() => void handleExport()}
            >
              <Download aria-hidden="true" />
            </Button>
            <Button
              type="button"
              size="icon-2xs"
              variant="icon-muted"
              aria-label={t('aiTimelineRefresh')}
              disabled={refreshing}
              onClick={() => void refreshAll(true)}
            >
              <RefreshCw aria-hidden="true" className={cn(refreshing && 'animate-spin')} />
            </Button>
            <Button
              type="button"
              size="icon-2xs"
              variant="icon-muted"
              aria-label={t('aiTimelineClose')}
              data-dock-autofocus=""
              onClick={onClose}
            >
              <X aria-hidden="true" />
            </Button>
          </div>
        </div>

        <div className="border-b border-line-container px-4 py-3">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
            <span className="inline-flex items-center gap-1.5 rounded-md bg-background/70 px-2 py-1 text-[10px] text-foreground">
              <span
                aria-hidden="true"
                className={cn('h-1.5 w-1.5 shrink-0 rounded-full', phaseTone(phase))}
              />
              {phaseLabel(phase, t)}
            </span>
            {control?.owner ? (
              <span className="text-[10px] text-muted-foreground">
                {t('aiTimelineOwner', {
                  owner:
                    control.owner === 'agent'
                      ? t('aiOwnerAgent')
                      : control.owner === 'user'
                        ? t('aiOwnerUser')
                        : control.owner,
                })}
              </span>
            ) : null}
            {control?.lastAction ? (
              <span className="text-[10px] text-muted-foreground">
                {t('aiTimelineLastAction', { action: actionLabel(control.lastAction, t) })}
              </span>
            ) : null}
            {control?.message ? (
              <span className="truncate text-[10px] text-foreground">{control.message}</span>
            ) : null}
          </div>
          <div className="mt-2 flex flex-col gap-2">
            <div className="flex items-center gap-2">
              <InputShell className="flex h-8 min-w-0 flex-1 items-center rounded-md bg-background px-0">
                <Search
                  aria-hidden="true"
                  className="ml-2.5 h-3.5 w-3.5 shrink-0 text-muted-foreground"
                />
                <Input
                  type="search"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder={t('aiTimelineSearchPlaceholder')}
                  aria-label={t('aiTimelineSearchAria')}
                  data-testid="dock-ai-timeline-search"
                  className="h-full min-w-0 flex-1 px-0 text-label"
                />
              </InputShell>
              <span className="inline-flex shrink-0 items-center gap-1 text-[10px] text-muted-foreground">
                <Clock3 aria-hidden="true" className="h-3 w-3" />
                {t('aiTimelineNewestFirst')}
              </span>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1" role="group" aria-label={t('aiTimelineFilter')}>
                <Button
                  type="button"
                  size="2xs"
                  variant={onlyFailed ? 'ghost' : 'secondary'}
                  aria-pressed={!onlyFailed}
                  onClick={() => setOnlyFailed(false)}
                >
                  {t('aiTimelineFilterAll', { count: baseVisible.length })}
                </Button>
                <Button
                  type="button"
                  size="2xs"
                  variant={onlyFailed ? 'secondary' : 'ghost'}
                  aria-pressed={onlyFailed}
                  onClick={() => setOnlyFailed(true)}
                >
                  {t('aiTimelineFilterFailed', { count: failedCount })}
                </Button>
              </div>
              <div
                className="flex items-center gap-1"
                role="group"
                aria-label={t('aiTimelineTimeRange')}
              >
                {(
                  [
                    ['all', 'aiTimelineRangeAll'],
                    ['1h', 'aiTimelineRange1h'],
                    ['24h', 'aiTimelineRange24h'],
                    ['7d', 'aiTimelineRange7d'],
                  ] as const
                ).map(([value, labelKey]) => (
                  <Button
                    key={value}
                    type="button"
                    size="2xs"
                    variant={range === value ? 'secondary' : 'ghost'}
                    aria-pressed={range === value}
                    onClick={() => setRange(value)}
                  >
                    {t(labelKey)}
                  </Button>
                ))}
              </div>
            </div>
          </div>
        </div>

        <div
          className="border-b border-line-container px-4 py-2.5"
          data-testid="dock-ai-workflows"
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex min-w-0 items-center gap-1.5 text-label font-medium text-foreground">
              <Workflow aria-hidden="true" className="h-3.5 w-3.5 shrink-0" />
              <span className="truncate">{t('aiWorkflowTitle')}</span>
              <span className="shrink-0 text-[10px] font-normal text-muted-foreground">
                {t('aiWorkflowCount', { count: workflows.length })}
              </span>
            </div>
            <Button
              type="button"
              size="2xs"
              variant={wfRecording ? 'secondary' : 'tertiary'}
              disabled={wfBusy === 'record' || wfRunning}
              aria-label={wfRecording ? t('aiWorkflowRecordStop') : t('aiWorkflowRecordStart')}
              data-testid="dock-ai-workflow-record"
              onClick={() => void handleRecordToggle()}
            >
              {wfRecording ? (
                <Square aria-hidden="true" className="h-3 w-3" />
              ) : (
                <span
                  aria-hidden="true"
                  className="h-2 w-2 shrink-0 rounded-full bg-danger"
                />
              )}
              {wfRecording ? t('aiWorkflowRecordStop') : t('aiWorkflowRecordStart')}
            </Button>
          </div>
          {wfRecording ? (
            <div
              role="status"
              className="mt-1.5 text-[10px] text-amber-600"
              data-testid="dock-ai-workflow-recording"
            >
              {t('aiWorkflowRecording', { count: wfDraftSteps })}
              {wfDraftTruncated ? ` · ${t('aiWorkflowTruncated')}` : ''}
            </div>
          ) : null}
          {wfRunning ? (
            <div role="status" className="mt-1.5 text-[10px] text-muted-foreground">
              {t('aiWorkflowRunningStatus')}
            </div>
          ) : null}
          {workflows.length === 0 ? (
            <div className="mt-1.5 text-[10px] text-muted-foreground">{t('aiWorkflowEmpty')}</div>
          ) : (
            <div className="mt-1.5 space-y-1" data-testid="dock-ai-workflow-list">
              {workflows.map((workflow) => {
                const runningThis = wfBusy === `run:${workflow.id}`
                const deletingThis = wfBusy === `delete:${workflow.id}`
                return (
                  <div
                    key={workflow.id}
                    className="flex items-center gap-2 rounded-md bg-background/60 px-2 py-1"
                  >
                    <div className="min-w-0 flex-1">
                      <div
                        className="truncate text-[11px] font-medium text-foreground"
                        title={workflow.name}
                      >
                        {workflow.name}
                      </div>
                      <div className="text-[10px] text-muted-foreground">
                        {t('aiWorkflowStepCount', { count: workflow.stepCount ?? 0 })}
                      </div>
                    </div>
                    <Button
                      type="button"
                      size="icon-2xs"
                      variant="icon-muted"
                      aria-label={t('aiWorkflowRunAria', { name: workflow.name })}
                      disabled={!!wfBusy || wfRecording || wfRunning}
                      onClick={() => void handleRunWorkflow(workflow)}
                    >
                      {runningThis ? (
                        <RefreshCw aria-hidden="true" className="animate-spin" />
                      ) : (
                        <Play aria-hidden="true" />
                      )}
                    </Button>
                    <Button
                      type="button"
                      size="icon-2xs"
                      variant="icon-muted"
                      aria-label={t('aiWorkflowDeleteAria', { name: workflow.name })}
                      disabled={!!wfBusy || wfRunning}
                      onClick={() => void handleDeleteWorkflow(workflow)}
                    >
                      {deletingThis ? (
                        <RefreshCw aria-hidden="true" className="animate-spin" />
                      ) : (
                        <Trash2 aria-hidden="true" />
                      )}
                    </Button>
                  </div>
                )
              })}
            </div>
          )}
          <div className="mt-1.5 text-[10px] text-muted-foreground">{t('aiWorkflowHint')}</div>
        </div>

        <DockNetworkDebugPanel
          t={t}
          agentRequest={networkAgentRequest}
          loadNetworkSummary={loadNetworkSummary}
          saveExport={saveExport}
        />

        <div className="p-3">
          {loading ? (
            <div className="py-8 text-center text-[10px] text-muted-foreground">
              {t('aiTimelineLoading')}
            </div>
          ) : loadError ? (
            <div
              role="alert"
              className="flex flex-col items-center gap-2 rounded-lg bg-danger/5 px-4 py-6 text-center"
            >
              <div className="text-label text-danger">
                {t('aiTimelineLoadFailed', { error: loadError })}
              </div>
              <Button type="button" size="2xs" variant="tertiary" onClick={() => void refresh(true)}>
                {t('aiTimelineRetry')}
              </Button>
            </div>
          ) : visible.length === 0 ? (
            <Empty
              variant="dense"
              icon={hasActiveFilter ? Search : History}
              title={emptyTitle}
            />
          ) : (
            <ol className="space-y-1.5" data-testid="dock-ai-timeline-list">
              {visible.map((item, index) => {
                const failed = item.ok === false
                return (
                  <li
                    key={`${item.seq ?? 'no-seq'}-${item.ts ?? index}-${item.action ?? 'unknown'}`}
                    className={cn(
                      'flex items-start gap-2.5 rounded-lg px-2.5 py-2',
                      failed ? 'bg-danger/5' : 'bg-card',
                    )}
                  >
                    <span className="mt-0.5 shrink-0" aria-hidden="true">
                      {failed ? (
                        <XCircle className="h-3.5 w-3.5 text-danger" />
                      ) : (
                        <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" />
                      )}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                        <span className="text-label font-medium text-foreground">
                          {actionLabel(item.action, t)}
                        </span>
                        <span
                          className={cn(
                            'text-[10px]',
                            failed ? 'text-danger' : 'text-muted-foreground',
                          )}
                        >
                          {failed ? t('aiTimelineFailed') : t('aiTimelineOk')}
                        </span>
                        {item.seq !== undefined ? (
                          <span className="text-[10px] tabular-nums text-muted-foreground">
                            #{item.seq}
                          </span>
                        ) : null}
                        <span className="ml-auto flex shrink-0 items-center gap-1.5 text-[10px] tabular-nums text-muted-foreground">
                          {typeof item.durationMs === 'number' ? (
                            <span>
                              {item.durationMs < 1000
                                ? t('aiTimelineMs', { ms: item.durationMs })
                                : t('aiTimelineSeconds', {
                                    seconds: (item.durationMs / 1000).toFixed(1),
                                  })}
                            </span>
                          ) : null}
                          {item.ts ? <span>{formatTime(item.ts)}</span> : null}
                        </span>
                      </div>
                      {item.target ? (
                        <div
                          className="mt-0.5 truncate text-[10px] text-muted-foreground"
                          title={item.target}
                        >
                          {item.target}
                        </div>
                      ) : null}
                      {failed && (item.code || item.error) ? (
                        <div className="mt-1 flex flex-wrap items-center gap-1 text-[10px] text-danger">
                          {item.code ? (
                            <span className="rounded-xs bg-danger/10 px-1 py-0.5 font-medium">
                              {item.code}
                            </span>
                          ) : null}
                          {item.error ? <span>{item.error}</span> : null}
                        </div>
                      ) : null}
                    </div>
                  </li>
                )
              })}
            </ol>
          )}
        </div>

        <div className="border-t border-line-container px-4 py-2 text-[10px] text-muted-foreground">
          {t('aiTimelineHint')}
        </div>
      </div>
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
