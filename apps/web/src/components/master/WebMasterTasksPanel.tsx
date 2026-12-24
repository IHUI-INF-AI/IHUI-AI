// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { toUserFriendlyMessage } from '@ihui/shared/utils'
import { useCallback, useMemo, useState, useSyncExternalStore } from 'react'
import {
  Activity,
  ChevronDown,
  ChevronRight,
  GitBranchPlus,
  MessageSquarePlus,
  Pause,
  Play,
  RefreshCw,
  Square,
} from 'lucide-react'

import { Button, Card, Input } from '@ihui/ui-react'
import { SearchInput } from '@ihui/ui-react/search-input'
import { ErrorState } from '@/components/common/ErrorState'
import {
  agentDisplayName,
  cleanRunErrorText,
  isMasterRunActive,
  masterStatusLabel,
  masterStatusTone,
  readableAgentName,
  stripInternalIds,
  type MasterHierarchyView,
  type MasterRunStep,
  type MasterRunView,
  type MasterStatusTone,
  type RunFollowupKind,
} from '@ihui/shared'
import { hasAiAskOpener, openAiAsk, subscribeAiAsk } from '@ihui/shared/utils/ai-ask-bridge'

export type WebMasterTaskStatusGroup = 'running' | 'blocked' | 'failed' | 'succeeded' | 'endedOther'

const RUNNING = new Set(['queued', 'running', 'paused'])
const BLOCKED = 'blocked'
const ENDED_OTHER = new Set(['canceled', 'timeout'])

const GROUP_MATCH: Record<WebMasterTaskStatusGroup, (status: string) => boolean> = {
  running: (status) => RUNNING.has(status),
  blocked: (status) => status === BLOCKED,
  failed: (status) => status === 'failed',
  succeeded: (status) => status === 'succeeded',
  endedOther: (status) => ENDED_OTHER.has(status),
}

const TONE_TEXT: Record<MasterStatusTone, string> = {
  active: 'text-primary',
  success: 'text-emerald-600',
  warn: 'text-amber-600',
  danger: 'text-red-600',
  muted: 'text-muted-foreground',
  neutral: 'text-muted-foreground',
}

type TasksTranslator = (key: string, values?: Record<string, unknown>) => string

function shortTime(iso: string | null | undefined, t: TasksTranslator): string {
  if (!iso) return ''
  const at = new Date(iso)
  if (Number.isNaN(at.getTime())) return ''
  const min = Math.floor((Date.now() - at.getTime()) / 60000)
  if (min < 1) return t('masterTasks.justNow')
  if (min < 60) return t('masterTasks.minutesAgo', { count: min })
  const hour = Math.floor(min / 60)
  if (hour < 24) return t('masterTasks.hoursAgo', { count: hour })
  const day = Math.floor(hour / 24)
  if (day < 30) return t('masterTasks.daysAgo', { count: day })
  return at.toLocaleDateString()
}

function taskTitle(goal: string | null | undefined, fallback: string | null | undefined): string {
  const raw = (goal || fallback || '').trim().split('\n')[0] ?? ''
  return raw.length > 42 ? `${raw.slice(0, 42)}…` : raw
}

function runAgentName(run: MasterRunView, fallback: string): string {
  return (
    agentDisplayName(run.metadata?.leadAgent, '') ||
    agentDisplayName(run.definitionName, '') ||
    fallback
  )
}

function StatusBadge({ status }: { status: string }) {
  const tone = masterStatusTone(status)
  return (
    <span className="inline-flex items-center gap-1.5 rounded-md bg-muted px-2 py-0.5 text-label">
      <span className={`h-1.5 w-1.5 rounded-full bg-current ${TONE_TEXT[tone]}`} />
      <span className={TONE_TEXT[tone]}>{masterStatusLabel(status)}</span>
    </span>
  )
}

interface WebMasterTasksPanelProps {
  t: (key: string, values?: Record<string, unknown>) => string
  runs: MasterRunView[]
  loading?: boolean
  error?: string | null
  statusGroup?: WebMasterTaskStatusGroup | null
  filteredHint?: string
  hierarchy?: MasterHierarchyView | null
  clearBusy?: boolean
  emptyAskAiLabel?: string | false
  emptyAskAiPrompt?: string | false
  showStats?: boolean
  searchable?: boolean
  grouped?: boolean
  onRefresh?: () => void
  onInspect?: (run: MasterRunView) => void
  onSelectRun?: (run: MasterRunView) => void
  onClearHierarchy?: () => void
  onLoadSteps?: (runId: string) => Promise<MasterRunStep[]>
  onControlRun?: (runId: string, action: 'pause' | 'resume' | 'stop') => Promise<void> | void
  onTalkRun?: (runId: string, message: string) => Promise<void> | void
  onFollowupRun?: (run: MasterRunView, kind: RunFollowupKind) => void
  testID?: string
}

/** Web 原生「我的任务」列表（替代经 react-native-web 转出的 MasterTasksScreen）。 */
export function WebMasterTasksPanel({
  t,
  runs,
  loading = false,
  error = null,
  statusGroup = null,
  filteredHint,
  hierarchy = null,
  clearBusy = false,
  emptyAskAiLabel,
  emptyAskAiPrompt,
  showStats = true,
  searchable = false,
  grouped = false,
  onRefresh,
  onInspect,
  onSelectRun,
  onClearHierarchy,
  onLoadSteps,
  onControlRun,
  onTalkRun,
  onFollowupRun,
  testID,
}: WebMasterTasksPanelProps) {
  const [query, setQuery] = useState('')
  const [expandedId, setExpandedId] = useState<string | null>(null)
  const [steps, setSteps] = useState<Record<string, MasterRunStep[]>>({})
  const [stepsLoading, setStepsLoading] = useState<string | null>(null)
  const [controlBusy, setControlBusy] = useState('')
  const [controlError, setControlError] = useState<{ runId: string; message: string } | null>(null)
  const [talkBusy, setTalkBusy] = useState('')
  const [talkError, setTalkError] = useState<{ runId: string; message: string } | null>(null)
  const [talkingId, setTalkingId] = useState('')
  const [talkText, setTalkText] = useState('')
  const aiReady = useSyncExternalStore(subscribeAiAsk, hasAiAskOpener, () => false)

  const sorted = useMemo(() => {
    return [...runs].sort((a, b) => {
      const activeDiff = Number(isMasterRunActive(b.status)) - Number(isMasterRunActive(a.status))
      if (activeDiff !== 0) return activeDiff
      return (
        (new Date(b.createdAt ?? 0).getTime() || 0) - (new Date(a.createdAt ?? 0).getTime() || 0)
      )
    })
  }, [runs])

  const stats = useMemo(() => {
    const count = (fn: (status: string) => boolean) => runs.filter((run) => fn(run.status)).length
    return {
      running: count((status) => RUNNING.has(status)),
      blocked: count((status) => status === BLOCKED),
      succeeded: count((status) => status === 'succeeded'),
      failed: count((status) => status === 'failed'),
      endedOther: count((status) => ENDED_OTHER.has(status)),
      total: runs.length,
    }
  }, [runs])

  const hierarchyIds = useMemo(() => {
    const ids = new Set<string>()
    if (!hierarchy) return ids
    ids.add(hierarchy.parent.id)
    for (const child of hierarchy.children) ids.add(child.run.id)
    return ids
  }, [hierarchy])

  const trimmedQuery = query.trim().toLowerCase()
  const visible = useMemo(() => {
    const match = statusGroup ? GROUP_MATCH[statusGroup] : null
    return sorted.filter((run) => {
      if (hierarchyIds.has(run.id)) return false
      if (match && !match(run.status)) return false
      if (!trimmedQuery) return true
      const haystack = [
        stripInternalIds(run.goal || ''),
        run.definitionName,
        readableAgentName(run.metadata?.leadAgent),
      ]
        .join(' ')
        .toLowerCase()
      return haystack.includes(trimmedQuery)
    })
  }, [hierarchyIds, sorted, statusGroup, trimmedQuery])

  const groups = useMemo(
    () => [
      {
        key: 'blocked',
        title: t('masterTasks.groupBlocked'),
        runs: visible.filter((r) => r.status === BLOCKED),
      },
      {
        key: 'running',
        title: t('masterTasks.groupRunning'),
        runs: visible.filter((r) => RUNNING.has(r.status)),
      },
      {
        key: 'failed',
        title: t('masterTasks.groupFailed'),
        runs: visible.filter((r) => r.status === 'failed'),
      },
      {
        key: 'succeeded',
        title: t('masterTasks.groupSucceeded'),
        runs: visible.filter((r) => r.status === 'succeeded'),
      },
      {
        key: 'endedOther',
        title: t('masterTasks.groupEndedOther'),
        runs: visible.filter((r) => ENDED_OTHER.has(r.status)),
      },
    ],
    [visible, t],
  )

  const control = useCallback(
    async (runId: string, action: 'pause' | 'resume' | 'stop') => {
      if (!onControlRun || controlBusy) return
      setControlBusy(runId)
      setControlError(null)
      try {
        await onControlRun(runId, action)
      } catch {
        setControlError({ runId, message: t('masterTasks.controlFailed') })
      } finally {
        setControlBusy('')
      }
    },
    [controlBusy, onControlRun, t],
  )

  const talk = useCallback(
    async (runId: string, message: string): Promise<boolean> => {
      if (!onTalkRun || talkBusy) return false
      setTalkBusy(runId)
      setTalkError(null)
      try {
        await onTalkRun(runId, message)
        return true
      } catch {
        setTalkError({ runId, message: t('masterTasks.talkFailed') })
        return false
      } finally {
        setTalkBusy('')
      }
    },
    [onTalkRun, talkBusy, t],
  )

  const toggle = useCallback(
    async (run: MasterRunView) => {
      if (expandedId === run.id) {
        setExpandedId(null)
        return
      }
      setExpandedId(run.id)
      if (!onLoadSteps || steps[run.id]) return
      setStepsLoading(run.id)
      try {
        const list = await onLoadSteps(run.id)
        setSteps((prev) => ({ ...prev, [run.id]: list }))
      } catch {
        setSteps((prev) => ({ ...prev, [run.id]: [] }))
      } finally {
        setStepsLoading((current) => (current === run.id ? null : current))
      }
    },
    [expandedId, onLoadSteps, steps],
  )

  const empty = sorted.length === 0 && !statusGroup
  const groupEmpty = !empty && !trimmedQuery && visible.length === 0

  const renderCard = (run: MasterRunView) => {
    const active = isMasterRunActive(run.status)
    const expanded = expandedId === run.id
    const goal = stripInternalIds(run.goal || run.definitionName || '')
    const mine = steps[run.id] ?? []
    return (
      <Card key={run.id} className="p-4">
        <div className="space-y-2.5">
          <div className="flex items-center gap-2">
            <StatusBadge status={run.status} />
            {active ? <Activity className="h-3.5 w-3.5 text-primary" aria-hidden="true" /> : null}
            <span className="ml-auto text-label text-muted-foreground">
              {shortTime(run.createdAt, t)}
            </span>
          </div>

          <p className="whitespace-pre-wrap text-body font-medium">{goal}</p>

          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-label text-muted-foreground">
            <span>{runAgentName(run, t('masterTasks.agentFallback'))}</span>
            {run.artifactCount > 0 ? (
              <span>{t('masterTasks.artifacts', { count: run.artifactCount })}</span>
            ) : null}
            {run.metadata?.conversationTaskIndex !== null &&
            run.metadata?.conversationTaskIndex !== undefined ? (
              <span>#{run.metadata.conversationTaskIndex}</span>
            ) : null}
          </div>

          {run.errorMessage ? (
            <p className="text-label text-destructive">{cleanRunErrorText(run.errorMessage)}</p>
          ) : null}
          {controlError?.runId === run.id ? (
            <p className="text-label text-destructive">{toUserFriendlyMessage(controlError)}</p>
          ) : null}
          {talkError?.runId === run.id ? (
            <p className="text-label text-destructive">{toUserFriendlyMessage(talkError)}</p>
          ) : null}

          {active && onTalkRun && talkingId === run.id ? (
            <div className="flex items-center gap-2">
              <Input
                value={talkText}
                onChange={(e) => setTalkText(e.target.value)}
                placeholder={t('masterTasks.talkPlaceholder')}
                aria-label={t('masterTasks.talkPlaceholder')}
                disabled={talkBusy !== ''}
              />
              <Button
                variant="outline"
                size="sm"
                disabled={talkBusy !== '' || talkText.trim() === ''}
                onClick={() => {
                  const message = talkText.trim()
                  if (!message) return
                  void talk(run.id, message).then((ok) => {
                    if (ok) {
                      setTalkText('')
                      setTalkingId('')
                    }
                  })
                }}
              >
                {talkBusy === run.id ? '…' : t('masterTasks.talkSend')}
              </Button>
            </div>
          ) : null}

          {expanded ? (
            <div className="space-y-1.5 rounded-lg bg-muted/50 p-3">
              <div className="flex items-center gap-1.5 text-label text-muted-foreground">
                <GitBranchPlus className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{t('masterTasks.steps')}</span>
              </div>
              {stepsLoading === run.id ? (
                <p className="text-label text-muted-foreground">{t('masterTasks.loadingSteps')}</p>
              ) : mine.length === 0 ? (
                <p className="text-label text-muted-foreground">{t('masterTasks.noSteps')}</p>
              ) : (
                mine.slice(0, 24).map((step, idx) => (
                  <div key={`${run.id}-${idx}`} className="flex items-center gap-1.5 text-label">
                    <ChevronRight className="h-3 w-3 text-muted-foreground" aria-hidden="true" />
                    <span>{readableAgentName(step.agent) || t('masterTasks.agentFallback')}</span>
                    {step.status ? (
                      <span className="text-muted-foreground">
                        {masterStatusLabel(step.status)}
                      </span>
                    ) : null}
                    {step.durationMs ? (
                      <span className="text-muted-foreground">
                        {Math.round(step.durationMs / 1000)}s
                      </span>
                    ) : null}
                  </div>
                ))
              )}
            </div>
          ) : null}

          {run.status === 'failed' && onFollowupRun ? (
            <div className="flex flex-wrap gap-2">
              {(
                [
                  ['retry', 'masterTasks.retry'],
                  ['reassign', 'masterTasks.reassign'],
                  ['takeover', 'masterTasks.takeover'],
                ] as const
              ).map(([kind, key]) => (
                <Button
                  key={kind}
                  variant="outline"
                  size="sm"
                  onClick={() => onFollowupRun(run, kind)}
                >
                  {t(key)}
                </Button>
              ))}
            </div>
          ) : null}

          <div className="flex flex-wrap items-center gap-2 pt-1">
            {onControlRun && active ? (
              <>
                {run.status === 'paused' ? (
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={controlBusy !== ''}
                    onClick={() => void control(run.id, 'resume')}
                  >
                    <Play className="h-3.5 w-3.5" aria-hidden="true" />
                    {t('masterTasks.resume')}
                  </Button>
                ) : (
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={controlBusy !== ''}
                    onClick={() => void control(run.id, 'pause')}
                  >
                    <Pause className="h-3.5 w-3.5" aria-hidden="true" />
                    {t('masterTasks.pause')}
                  </Button>
                )}
                <Button
                  variant="outline"
                  size="sm"
                  disabled={controlBusy !== ''}
                  onClick={() => void control(run.id, 'stop')}
                >
                  <Square className="h-3.5 w-3.5" aria-hidden="true" />
                  {t('masterTasks.stop')}
                </Button>
              </>
            ) : null}
            {onControlRun && active && onTalkRun ? (
              <Button
                variant="outline"
                size="sm"
                disabled={controlBusy !== ''}
                onClick={() => setTalkingId((prev) => (prev === run.id ? '' : run.id))}
              >
                <MessageSquarePlus className="h-3.5 w-3.5" aria-hidden="true" />
                {t('masterTasks.talk')}
              </Button>
            ) : null}
            {!active && run.status !== BLOCKED && onFollowupRun ? (
              <Button variant="outline" size="sm" onClick={() => onFollowupRun(run, 'recap')}>
                {t('masterTasks.recap')}
              </Button>
            ) : null}
            {onInspect ? (
              <Button variant="outline" size="sm" onClick={() => onInspect(run)}>
                {t('masterTasks.inspect')}
              </Button>
            ) : null}
            {onSelectRun ? (
              <span className="ml-auto text-label text-muted-foreground">
                {t('masterTasks.open')}
              </span>
            ) : (
              <Button
                variant="ghost"
                size="sm"
                className="ml-auto"
                onClick={() => void toggle(run)}
              >
                <ChevronDown
                  className={expanded ? 'h-3.5 w-3.5 rotate-180' : 'h-3.5 w-3.5'}
                  aria-hidden="true"
                />
                {expanded ? t('masterTasks.collapse') : t('masterTasks.expand')}
              </Button>
            )}
          </div>
        </div>
      </Card>
    )
  }

  return (
    <div className="h-full min-h-0 overflow-y-auto" data-testid={testID}>
      <div className="space-y-4 px-5 py-4">
        {loading && runs.length === 0 ? (
          <div className="space-y-3" aria-busy="true">
            {[0, 1, 2, 3].map((i) => (
              <div key={i} className="h-24 animate-pulse rounded-xl bg-muted" />
            ))}
          </div>
        ) : error && runs.length === 0 ? (
          <ErrorState message={error} onRetry={() => onRefresh?.()} />
        ) : empty ? (
          <div className="flex flex-col items-center gap-3 py-12 text-center">
            <p className="text-body font-medium">{t('masterTasks.empty')}</p>
            <p className="max-w-lg text-label text-muted-foreground">
              {t('masterTasks.emptyHint')}
            </p>
            {emptyAskAiLabel !== false && aiReady ? (
              <Button
                variant="outline"
                size="sm"
                onClick={() =>
                  openAiAsk(
                    typeof emptyAskAiPrompt === 'string'
                      ? emptyAskAiPrompt
                      : t('masterTasks.emptyHint'),
                  )
                }
              >
                {emptyAskAiLabel || t('emptyAskAiLabel')}
              </Button>
            ) : null}
          </div>
        ) : (
          <>
            {searchable || showStats ? (
              <div className="space-y-3">
                {searchable ? (
                  <SearchInput
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder={t('masterTasks.searchPlaceholder')}
                    aria-label={t('masterTasks.searchPlaceholder')}
                    wrapperClassName="max-w-sm"
                  />
                ) : null}
                {showStats ? (
                  <div className="flex flex-wrap gap-2 text-label">
                    {(
                      [
                        ['running', 'statsRunning'],
                        ['blocked', 'statsBlocked'],
                        ['succeeded', 'statsSucceeded'],
                        ['failed', 'statsFailed'],
                        ['endedOther', 'statsEndedOther'],
                      ] as const
                    ).map(([key, labelKey]) => (
                      <span
                        key={key}
                        className="inline-flex items-center gap-1.5 rounded-md bg-muted px-2.5 py-1"
                      >
                        <span className="text-muted-foreground">
                          {t(`masterTasks.${labelKey}`)}
                        </span>
                        <span className="font-medium">{stats[key]}</span>
                      </span>
                    ))}
                    <span className="inline-flex items-center gap-1.5 rounded-md bg-muted px-2.5 py-1">
                      <span className="text-muted-foreground">{t('masterTasks.statsTotal')}</span>
                      <span className="font-medium">{stats.total}</span>
                    </span>
                  </div>
                ) : null}
              </div>
            ) : null}

            {hierarchy ? (
              <Card className="space-y-3 p-4">
                <div className="flex flex-wrap items-center gap-2">
                  <GitBranchPlus className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
                  <h2 className="section-title-sm">{t('masterTasks.hierarchyTitle')}</h2>
                  <span className="text-label text-muted-foreground">
                    {t('masterTasks.taskCount', { count: hierarchy.children.length })}
                  </span>
                  {onClearHierarchy ? (
                    <Button
                      variant="ghost"
                      size="sm"
                      className="ml-auto"
                      disabled={clearBusy}
                      onClick={onClearHierarchy}
                    >
                      {clearBusy ? t('masterTasks.clearBusy') : t('masterTasks.hierarchyClear')}
                    </Button>
                  ) : null}
                </div>
                <div className="flex flex-wrap items-center gap-2 rounded-lg bg-muted/50 p-3">
                  <StatusBadge status={hierarchy.parent.status} />
                  <span className="text-body font-medium">
                    {taskTitle(hierarchy.parent.goal, hierarchy.parent.definitionName)}
                  </span>
                  <span className="ml-auto text-label text-muted-foreground">
                    {shortTime(hierarchy.parent.createdAt, t)}
                  </span>
                </div>
                {hierarchy.children.length === 0 ? (
                  <p className="text-label text-muted-foreground">
                    {isMasterRunActive(hierarchy.parent.status)
                      ? t('masterTasks.hierarchyWaiting')
                      : t(
                          hierarchy.parent.status === 'succeeded'
                            ? 'masterTasks.hierarchySelfDone'
                            : 'masterTasks.hierarchyNoChildren',
                        )}
                  </p>
                ) : (
                  <div className="space-y-2">
                    {hierarchy.children.map((child, index) => (
                      <div
                        key={child.run.id}
                        className="flex items-start gap-3 rounded-lg bg-muted/50 p-3"
                      >
                        <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-background text-label font-medium">
                          {child.run.metadata?.conversationTaskIndex ?? index + 1}
                        </span>
                        <div className="min-w-0 flex-1 space-y-1">
                          <p className="truncate text-body font-medium">
                            {taskTitle(child.run.goal, child.run.definitionName)}
                          </p>
                          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-label text-muted-foreground">
                            <span>{runAgentName(child.run, t('masterTasks.agentFallback'))}</span>
                            {child.steps.length > 0 ? (
                              <span>
                                {t('masterTasks.stepCount', { count: child.steps.length })}
                              </span>
                            ) : child.stepsError ? (
                              <span>{child.stepsError}</span>
                            ) : null}
                            <span className={TONE_TEXT[masterStatusTone(child.run.status)]}>
                              {masterStatusLabel(child.run.status)}
                            </span>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </Card>
            ) : null}

            {trimmedQuery && visible.length === 0 ? (
              <p className="py-6 text-center text-body text-muted-foreground">
                {t('masterTasks.noMatch')}
              </p>
            ) : null}
            {groupEmpty && filteredHint ? (
              <p className="py-6 text-center text-body text-muted-foreground">{filteredHint}</p>
            ) : null}

            {grouped ? (
              <div className="space-y-5">
                {groups.map((group) =>
                  group.runs.length === 0 ? null : (
                    <section key={group.key} className="space-y-2">
                      <div className="flex items-center gap-2">
                        <h3 className="text-label font-semibold text-muted-foreground">
                          {group.title}
                        </h3>
                        <span className="rounded-md bg-muted px-1.5 text-label text-muted-foreground">
                          {group.runs.length}
                        </span>
                      </div>
                      <div className="space-y-2">{group.runs.map(renderCard)}</div>
                    </section>
                  ),
                )}
              </div>
            ) : (
              <div className="space-y-2">{visible.map(renderCard)}</div>
            )}

            {loading ? (
              <div className="flex items-center justify-center text-label text-muted-foreground">
                <RefreshCw className="mr-1.5 h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                {t('masterTasks.refresh')}
              </div>
            ) : null}
          </>
        )}
      </div>
    </div>
  )
}
