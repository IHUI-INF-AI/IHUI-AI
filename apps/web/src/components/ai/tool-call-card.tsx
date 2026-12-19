// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { useTranslations } from 'next-intl'
import { Loader2, ExternalLink } from 'lucide-react'
import { fetchApi } from '@/lib/api'
import { useWorkPanelStore } from '@/stores/work-panel'
import {
  describeToolActivityByStatus,
  describeToolCall,
  describeMcpToolActivity,
  FILE_WRITE_TOOLS,
  toolActivityState,
  toolDisplayKey,
} from '@ihui/shared/chat'
import {
  ActivityCanceledLabel,
  ActivityCodeBlock,
  ActivityConnectorGroupLabel,
} from './tool-activity-line'
import {
  StreamDetail,
  StreamLabel,
  StreamCode,
  StreamRow,
  StreamTag,
  useLiveElapsed,
} from '@/components/chat/stream/stream-ui'
import { JsonCode } from '@/components/chat/stream/json-code'
import { InlineDiffCard } from './inline-diff-card'
import { ToolDiffJumpButton } from './open-tool-diff'
import { streamKindForTool } from './progress-sections/tool-category'
import type { InlineDiffInfo } from './types'
import { Button } from '@ihui/ui-react'
import type { ToolCallCardProps } from './tool-call-card-core'
import {
  STREAM_STATUS,
  ERROR_TYPE_KEYS,
  DIFF_TOOL_NAMES,
  IMAGE_TOOL_NAMES,
  AUDIO_TOOL_NAMES,
  VIDEO_TOOL_NAMES,
  SUMMARY_TOOL_NAMES,
  resolveRollbackPreviewState,
  RollbackPreviewBadge,
  extractCitations,
  extractChartArtifact,
  extractToolArtifact,
  ToolArtifactMountBlock,
} from './tool-call-card-core'
import {
  CitationsBlock,
  ChartArtifactBlock,
  pickStr,
  extractEffectSummary,
  deriveDiffInfo,
  parsePresentedFiles,
  PresentedFilesBlock,
  extractUrl,
  ImageResultBlock,
  AudioResultBlock,
  VideoResultBlock,
} from './tool-call-card-media'

export {
  STREAM_STATUS,
  ERROR_TYPE_KEYS,
  DIFF_TOOL_NAMES,
  IMAGE_TOOL_NAMES,
  AUDIO_TOOL_NAMES,
  VIDEO_TOOL_NAMES,
  SUMMARY_TOOL_NAMES,
  COMMAND_TOOL_NAMES,
  DELETE_TOOL_NAMES,
  DELETE_PATH_KEYS,
  MAX_CITATIONS,
  resolveRollbackPreviewState,
  ROLLBACK_BADGE_STYLE,
  ROLLBACK_BADGE_ICON,
  RollbackPreviewBadge,
  extractCitations,
  extractChartArtifact,
  extractToolArtifact,
  ToolArtifactMountBlock,
} from './tool-call-card-core'
export type { RollbackPreviewState } from './tool-call-card-core'
export {
  CITATION_URL_RE,
  CitationsBlock,
  ArtifactPathCard,
  ChartArtifactBlock,
  pickStr,
  extractEffectSummary,
  deriveDiffInfo,
  parsePresentedFiles,
  safeJsonParse,
  PresentedFilesBlock,
  extractUrl,
  ImageResultBlock,
  AudioResultBlock,
  VideoResultBlock,
} from './tool-call-card-media'
export type { ToolEffectSummary, PresentedFileEntry } from './tool-call-card-media'

/* ==================== 长任务自动轮询取件(2026-09-09 立) ====================
 * 媒体工具(video/music/tts/image)提交成功、有 task_id 但产物未就绪时,
 * 卡片自动轮询 GET /api/media/tasks/{task_id}(带鉴权 fetchApi,后端在途任务
 * 会查询任务状态),任务 succeeded 且有公网产物 URL 后自动切换为
 * 产物渲染,无需用户再次提问取件。轮询间隔 10s,上限 36 次(≈6 分钟),
 * 期间保留手动"刷新状态"按钮兜底。 */
const MEDIA_POLL_INTERVAL_MS = 10_000
const MEDIA_POLL_MAX = 36

interface MediaTaskRow {
  status?: string
  result?: {
    image_url?: string | null
    audio_url?: string | null
    video_url?: string | null
  }
}

type MediaPollStatus = 'idle' | 'checking' | 'succeeded' | 'failed' | 'stopped'

function useMediaTaskPolling(
  taskId: string | undefined,
  enabled: boolean,
): {
  polled: MediaTaskRow['result'] | null
  pollStatus: MediaPollStatus
  checkedAt: number | null
  refreshNow: () => void
} {
  const [polled, setPolled] = React.useState<MediaTaskRow['result'] | null>(null)
  const [pollStatus, setPollStatus] = React.useState<MediaPollStatus>('idle')
  const [checkedAt, setCheckedAt] = React.useState<number | null>(null)
  const doneRef = React.useRef(false)

  const stopPolling = React.useCallback(() => {
    doneRef.current = true
  }, [])

  const pollOnce = React.useCallback(async () => {
    if (doneRef.current || !taskId) return
    try {
      const res = await fetchApi<{ ok: boolean; data: MediaTaskRow }>(
        `/media/tasks/${encodeURIComponent(taskId)}`,
        { timeoutMs: 10_000 },
      )
      if (!res.success) return
      const row = res.data?.data
      if (!row) return
      setCheckedAt(Date.now())
      if (row.status === 'succeeded') {
        const urls = row.result ?? {}
        if (urls.video_url || urls.audio_url || urls.image_url) {
          setPolled(urls)
          setPollStatus('succeeded')
          stopPolling()
          return
        }
      }
      if (row.status === 'failed' || row.status === 'cancelled') {
        setPollStatus('failed')
        stopPolling()
        return
      }
      setPollStatus('idle')
    } catch {
      // 网络瞬断/401 等忽略,下一轮重试
    }
  }, [taskId, stopPolling])

  React.useEffect(() => {
    if (!enabled || !taskId) return
    doneRef.current = false
    setPolled(null)
    setPollStatus('checking')
    void pollOnce()
    const intervalId = window.setInterval(() => {
      if (doneRef.current) {
        window.clearInterval(intervalId)
        return
      }
      void pollOnce()
    }, MEDIA_POLL_INTERVAL_MS)
    // 达到最大轮询次数仍无结果:停止自动轮询,保留手动刷新兜底
    const timeoutId = window.setTimeout(() => {
      if (!doneRef.current) {
        doneRef.current = true
        setPollStatus('stopped')
      }
    }, MEDIA_POLL_INTERVAL_MS * MEDIA_POLL_MAX)
    return () => {
      window.clearInterval(intervalId)
      window.clearTimeout(timeoutId)
    }
  }, [enabled, taskId, pollOnce])

  const refreshNow = React.useCallback(() => {
    if (!taskId) return
    doneRef.current = false
    setPollStatus('checking')
    void pollOnce()
  }, [taskId, pollOnce])

  return { polled, pollStatus, checkedAt, refreshNow }
}

/** 长任务进行中渲染(2026-09-09 立):媒体工具提交成功、有 task_id 但产物未就绪。
 *  视频/音乐官方耗时数分钟级,对话内仅提交返回 task_id;卡片自动轮询取件,
 *  并保留手动"刷新状态"按钮兜底。 */
function PendingTaskBlock({
  taskId,
  toolLabel,
  pollStatus,
  checkedAt,
  onRefresh,
}: {
  taskId: string
  /** 已本地化的工具功能名(禁止把 read_file 这类码名甩给用户) */
  toolLabel: string
  pollStatus: MediaPollStatus
  checkedAt: number | null
  onRefresh: () => void
}) {
  const t = useTranslations('ai.toolCall')
  const checking = pollStatus === 'checking'
  return (
    <div className="space-y-1.5">
      <div className="flex items-center gap-1.5 text-label">
        <Loader2 className="h-3.5 w-3.5 animate-spin text-primary" />
        <span className="font-medium text-muted-foreground">{t('pendingTaskTitle')}</span>
        {checkedAt && (
          <span className="text-size-caption text-muted-foreground/50">
            {checking ? t('pendingAutoChecking') : t('pendingAutoChecked')}
          </span>
        )}
      </div>
      <p className="text-label text-muted-foreground">
        {t('pendingTaskSubmitted', { tool: toolLabel })}
      </p>
      <div className="flex items-center gap-1.5">
        <code className="block min-w-0 flex-1 truncate rounded-md bg-muted/40 px-1.5 py-0.5 font-mono text-size-caption text-muted-foreground">
          {taskId}
        </code>
        <Button
          variant="outline"
          type="button"
          onClick={onRefresh}
          disabled={checking}
          className="inline-flex shrink-0 items-center gap-1 rounded-md border border-line-divider px-1.5 py-0.5 text-size-caption text-primary hover:bg-muted/40 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {checking ? (
            <>
              <Loader2 className="h-3 w-3 animate-spin" />
              <span>{t('pendingCheckingShort')}</span>
            </>
          ) : (
            <span>{t('pendingRefresh')}</span>
          )}
        </Button>
      </div>
      {pollStatus === 'stopped' && (
        <p className="text-size-caption text-muted-foreground/60">{t('pendingStopped')}</p>
      )}
      {pollStatus === 'failed' && (
        <p className="text-size-caption text-amber-600">{t('pendingFailed')}</p>
      )}
    </div>
  )
}

/** summarize_artifacts 工具结果渲染:计划/引用/工具调用统计聚合视图 */
function SummaryResultBlock({ data }: { data: NonNullable<ToolCallCardProps['summaryData']> }) {
  const t = useTranslations('ai.toolCall')
  const tStatus = useTranslations('taskStatus')
  const PLAN_TONE: Record<string, 'neutral' | 'running' | 'success' | 'danger'> = {
    in_progress: 'running',
    completed: 'success',
    failed: 'danger',
  }
  const PLAN_LABEL: Record<string, string> = {
    in_progress: t('planStepInProgress'),
    completed: t('planStepCompleted'),
    failed: t('planStepFailed'),
  }
  return (
    <div className="space-y-3">
      {data.plans && data.plans.length > 0 && (
        <div>
          <StreamLabel>{t('plan', { count: data.plans.length })}</StreamLabel>
          <ul className="space-y-1 text-label">
            {data.plans.map((p, i) => (
              <li key={p.id || i} className="flex items-center gap-2">
                <StreamTag tone={PLAN_TONE[p.status] ?? 'neutral'}>
                  {PLAN_LABEL[p.status] ?? p.status}
                </StreamTag>
                <span className="break-words">{p.title}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
      {data.sources && data.sources.length > 0 && (
        <div>
          <StreamLabel>{t('reference', { count: data.sources.length })}</StreamLabel>
          <ul className="space-y-0.5 text-label">
            {data.sources.slice(0, 5).map((s, i) => (
              <li key={i} className="truncate font-mono text-muted-foreground">
                <StreamTag>{s.type}</StreamTag> {s.ref}
              </li>
            ))}
            {data.sources.length > 5 && (
              <li className="text-size-caption text-muted-foreground">
                {t('moreItems', { count: data.sources.length - 5 })}
              </li>
            )}
          </ul>
        </div>
      )}
      {data.tool_calls_summary && data.tool_calls_summary.total > 0 && (
        <div>
          <StreamLabel>{t('toolCallStats', { count: data.tool_calls_summary.total })}</StreamLabel>
          <div className="flex flex-wrap gap-1">
            {Object.entries(data.tool_calls_summary.by_tool).map(([tool, count]) => {
              // 统计徽章同样禁止直显英文工具码名
              const key = toolDisplayKey(tool)
              return (
                <StreamTag key={tool}>
                  {key ? tStatus(key) : tool} × {count}
                </StreamTag>
              )
            })}
          </div>
        </div>
      )}
    </div>
  )
}

/** D134 命令族结构化摘要:将执行的命令文本以等宽块突出(此前混在 JSON 裸 dump 里不可快读) */
function CommandSummaryBlock({ command }: { command: string }) {
  const t = useTranslations('ai.toolCall')
  return (
    <div data-testid="tool-call-command-summary">
      <StreamLabel>{t('commandSummaryLabel')}</StreamLabel>
      <StreamCode text={command} testId="tool-call-command-text" className="text-foreground/90" />
    </div>
  )
}

/** D134 删除族结构化摘要:删除目标路径逐条等宽列出;递归删除补红色警示徽章 */
function DeleteSummaryBlock({ paths, recursive }: { paths: string[]; recursive: boolean }) {
  const t = useTranslations('ai.toolCall')
  return (
    <div data-testid="tool-call-delete-summary">
      <StreamLabel>{t('deleteSummaryLabel')}</StreamLabel>
      <ul className="space-y-0.5">
        {paths.map((p) => (
          <li
            key={p}
            data-testid="tool-call-delete-path"
            className="truncate rounded-md bg-background px-1.5 py-0.5 font-mono text-label leading-relaxed text-foreground/80"
          >
            {p}
          </li>
        ))}
      </ul>
      {recursive && <StreamTag tone="danger">{t('deleteRecursiveTag')}</StreamTag>}
    </div>
  )
}

/**
 * 2026-12-12：总管看完某个智能体的配置后，消息下方给一个「打开完整配置」。
 * 真实对话里用户说「打开前端开发专家的配置」，总管把字段念了一遍却没有可点的入口；
 * 这里只认 inspect 成功回执里的 definition，点一下由智能体库的抽屉接管。
 */
export function resolveRegistryInspectTarget(
  toolName: string,
  status: 'running' | 'success' | 'error' | 'cancelled',
  result: unknown,
): { id: string } | null {
  if (toolName !== 'agent_registry' || status !== 'success') return null
  let payload = result
  if (typeof payload === 'string') {
    try {
      payload = JSON.parse(payload)
    } catch {
      return null
    }
  }
  if (!payload || typeof payload !== 'object') return null
  const envelope = payload as Record<string, unknown>
  const rawData = envelope.data
  if (!rawData || typeof rawData !== 'object') return null
  const data = rawData as Record<string, unknown>
  const definition =
    data.definition && typeof data.definition === 'object'
      ? (data.definition as Record<string, unknown>)
      : data
  const meta =
    data.meta && typeof data.meta === 'object' ? (data.meta as Record<string, unknown>) : undefined
  const id =
    typeof definition.id === 'string' ? definition.id : typeof meta?.id === 'string' ? meta.id : ''
  if (!id || (envelope.action !== 'inspect' && !('definition' in data))) return null
  return { id }
}

const REGISTRY_MUTATION_ACTIONS = new Set([
  'create',
  'update',
  'clone',
  'disable',
  'enable',
  'restore',
  'rollback',
])
const REGISTRY_MUTATION_SEEN_KEY = 'master:registry-mutation-seen'

/**
 * 对话里的注册表写操作成功后，通知同页的智能体库立刻重拉。
 * 2026-12-13：真实页面出现「总管已启用成功、左侧卡片仍显示已停用」，
 * 因为列表靠 5 秒轮询，标签页节流时根本不补拍。事件只带动作与 requestId，
 * requestId 落 sessionStorage 去重，历史消息重放不会反复触发。
 */
export function resolveRegistryMutation(
  toolName: string,
  status: 'running' | 'success' | 'error' | 'cancelled',
  result: unknown,
): { action: string; requestId: string } | null {
  if (toolName !== 'agent_registry' || status !== 'success') return null
  let payload = result
  if (typeof payload === 'string') {
    try {
      payload = JSON.parse(payload)
    } catch {
      return null
    }
  }
  if (!payload || typeof payload !== 'object') return null
  const envelope = payload as Record<string, unknown>
  if (envelope.ok === false) return null
  const action = typeof envelope.action === 'string' ? envelope.action : ''
  if (!REGISTRY_MUTATION_ACTIONS.has(action)) return null
  const meta =
    envelope.meta && typeof envelope.meta === 'object'
      ? (envelope.meta as Record<string, unknown>)
      : undefined
  const requestId = typeof meta?.requestId === 'string' ? meta.requestId : ''
  return requestId ? { action, requestId } : null
}

export const ToolCallCard = React.memo(function ToolCallCard({
  toolName,
  args,
  result,
  status,
  duration,
  error,
  iteration,
  diffInfo: diffInfoProp,
  applyStatus,
  applyError,
  repeated,
  retryCount,
  /** D113:文件写类工具流中 diff 预览(tool-delta 帧;仅 running 态渲染) */
  partialDiff,
  partialArgs,
  argsStreaming,
  errorType,
  imageUrl,
  gallery,
  galleryIndex,
  onGalleryIndexChange,
  audioUrl,
  videoUrl,
  taskId,
  imagePreview,
  summaryData,
  serverSource,
  serverId,
  serverName,
  onApply,
  onReject,
  onApplyPartial,
  toolCallId,
  rollbackState,
}: ToolCallCardProps) {
  const [expanded, setExpanded] = React.useState(false)
  const t = useTranslations('ai.toolCall')
  const tDiff = useTranslations('chat.sessionDiff')
  // 取不到文件路径时的占位由文案层给出(组件不产硬编码文案)
  const unknownFileLabel = t('toolUnknownFile')
  // 工具行禁止直显英文工具码名:映射命中的内置工具显示本地化功能名
  const tStatus = useTranslations('taskStatus')

  // 2026-09-01 立,工具调用过程流式可视化:running 状态实时耗时 tick。
  // tool-call-start 到达后卡片即挂载,间隔 250ms 自增一次,让用户看到"执行中"的实时进度;
  // status 变为 success/error 后停止,由后端算出的 durationMs(duration prop)接管显示。
  const liveElapsed = useLiveElapsed(status === 'running', duration ?? null)
  const streamStatus = STREAM_STATUS[status]
  // D81 第⑤项:连接器来源名称(仅 mcp / plugin 两类有来源),空串表示本条不属任何连接器分组
  const connectorName =
    serverSource === 'mcp' || serverSource === 'plugin' ? (serverName ?? serverId ?? '') : ''

  // 一行话的素材:功能名 + 对象 + 结果度量(单一真相源在 @ihui/shared/chat,各端同一口径)
  const view = React.useMemo(
    () => describeToolCall({ toolName, args, result, status }),
    [toolName, args, result, status],
  )
  const registryMutation = React.useMemo(
    () => resolveRegistryMutation(toolName, status, result),
    [toolName, status, result],
  )
  // 智能体类工具的入参/历史快照可能只有英文机器名，回执也没有中文名（失败态）。
  // 中文界面宁可只留功能名，也不把 `meeting-minutes-assistant` 这种内部标识丢给用户。
  const rowSubject =
    (toolName === 'agent_registry' || toolName === 'agent_ops') &&
    view.subject !== '' &&
    !/\p{Script=Han}/u.test(view.subject)
      ? ''
      : view.subject
  React.useEffect(() => {
    if (!registryMutation) return
    try {
      const raw = window.sessionStorage.getItem(REGISTRY_MUTATION_SEEN_KEY)
      const seen: unknown = raw ? JSON.parse(raw) : []
      if (Array.isArray(seen) && seen.includes(registryMutation.requestId)) return
      const next = [...(Array.isArray(seen) ? seen : []), registryMutation.requestId].slice(-60)
      window.sessionStorage.setItem(REGISTRY_MUTATION_SEEN_KEY, JSON.stringify(next))
    } catch {
      // 隐私模式禁用 sessionStorage 时仍然通知；最多多刷一次列表，不影响正确性。
    }
    window.dispatchEvent(new CustomEvent('master:registry-changed', { detail: registryMutation }))
  }, [registryMutation])
  // 双时态活动措辞(D98/D102):running "正在读取文件" / success "已读取文件"。
  // 此前本行只有图标承载状态(状态文字仅进 aria-label),对屏幕外的用户等于没有状态;
  // error / cancelled 仍只出功能名 —— 对失败或被撤回的调用声称"已完成 X"是假陈述。
  // D83 接线:MCP 调用(serverSource='mcp')先走共享层 server×tool 定制措辞
  // (describeMcpToolActivity 内含同一条双时态回落链),未定制的工具行为与旧链等价。
  const activityState = toolActivityState(status)
  const rowTitle = activityState
    ? describeMcpToolActivity({
        serverName: serverSource === 'mcp' ? (serverName ?? serverId ?? null) : null,
        toolName,
        state: activityState,
        translate: (key, params) => tStatus(key, params),
      })
    : describeToolActivityByStatus({
        toolName,
        status,
        translate: (key, params) => tStatus(key, params),
      })
  const rowTags: string[] = []
  if (serverSource === 'plugin') rowTags.push(serverName || tStatus('sourcePlugin'))
  if (serverSource === 'mcp')
    rowTags.push(
      `${tStatus('sourceMcp')}${serverName || serverId ? ` · ${serverName ?? serverId}` : ''}`,
    )
  if (iteration !== undefined && iteration > 1)
    rowTags.push(tStatus('roundNumber', { n: iteration }))
  if (repeated) rowTags.push(tStatus('statusSkipped'))
  // #23 撤回未执行工具(2026-09-13 立):流中断时残留的 running 调用,行内以文字态保留原因
  if (status === 'cancelled') rowTags.push(t('statusRevoked'))
  if (retryCount !== undefined && retryCount > 0)
    rowTags.push(tStatus('retriedTimes', { n: retryCount }))
  if (status === 'error' && errorType) {
    rowTags.push(ERROR_TYPE_KEYS[errorType] ? tStatus(ERROR_TYPE_KEYS[errorType]) : errorType)
  }
  const rowAriaLabel = [
    rowTitle,
    rowSubject,
    tStatus(
      status === 'running'
        ? 'statusRunning'
        : status === 'error'
          ? 'statusFailed'
          : status === 'cancelled'
            ? 'errorCancelled'
            : 'statusSuccess',
    ),
    ...rowTags,
  ]
    .filter((part): part is string => typeof part === 'string' && part !== '')
    .join(' · ')

  // 提取 URL(P2 联动 WorkPanel)
  const extractedUrl = React.useMemo(
    () => extractUrl(toolName, args, result),
    [toolName, args, result],
  )
  const canOpenInWorkPanel = !!extractedUrl && status === 'success'

  // edit_file/write_file:优先用显式 diffInfo prop,否则从 args 推导
  const diffInfo = React.useMemo<InlineDiffInfo | null>(() => {
    if (diffInfoProp) return diffInfoProp
    if (DIFF_TOOL_NAMES.has(toolName)) return deriveDiffInfo(toolName, args, unknownFileLabel)
    return null
  }, [diffInfoProp, toolName, args, unknownFileLabel])

  // edit_file/write_file 且有 diffInfo:展开时渲染 InlineDiffCard 替代 <pre>
  const showInlineDiff = !!diffInfo

  // G-68 回退预判三态:显式传入优先,否则从 diffInfo 推导(新建→added,有旧内容→modified)
  const rollbackPreview = resolveRollbackPreviewState({
    rollbackState,
    isNewFile: diffInfo?.is_new_file,
    hasDiff: showInlineDiff,
  })

  // image_generation / music_generation / video_generation / summarize_artifacts:优先于 result 渲染专用视图
  const isImageTool = IMAGE_TOOL_NAMES.has(toolName)
  const isAudioTool = AUDIO_TOOL_NAMES.has(toolName)
  const isVideoTool = VIDEO_TOOL_NAMES.has(toolName)
  const isSummaryTool = SUMMARY_TOOL_NAMES.has(toolName)
  const showImage = isImageTool && !!imageUrl
  const showAudio = isAudioTool && !!audioUrl
  const showVideo = isVideoTool && !!videoUrl
  const showSummary = isSummaryTool && !!summaryData
  // 2026-09-09 长任务进行中:媒体工具提交成功、已有 task_id 但产物未就绪
  // (视频/音乐 p90 55~75 分钟与 1~5 分钟,对话内仅提交返回 task_id)
  const showPendingTask =
    !!taskId &&
    status === 'success' &&
    (isImageTool || isAudioTool || isVideoTool) &&
    !showImage &&
    !showAudio &&
    !showVideo

  // 长任务自动轮询取件(2026-09-09):产物未就绪时后台轮询 /api/media/tasks/{task_id},
  // succeeded 且有公网 URL 后自动切换为产物渲染,无需用户再次提问
  // 2026-09-09 修复:补取 checkedAt(此前未解构,下方 PendingTaskBlock 恒传 null,
  // "已自动检查过"提示永不显示),并透传给进行中卡片
  const {
    polled,
    pollStatus: pollStatusForPending,
    checkedAt,
    refreshNow,
  } = useMediaTaskPolling(showPendingTask ? taskId : undefined, showPendingTask)
  const polledImageUrl = showPendingTask ? polled?.image_url || undefined : undefined
  const polledAudioUrl = showPendingTask ? polled?.audio_url || undefined : undefined
  const polledVideoUrl = showPendingTask ? polled?.video_url || undefined : undefined

  // 引用溯源 + 图表 Artifact:从 result 中解析(knowledge_lookup / generate_chart)
  // 不依赖 toolName 判断,纯字段驱动,保证任何携带 citations/file_path 的工具都兼容
  const citations = React.useMemo(() => extractCitations(result), [result])
  const chartArtifact = React.useMemo(() => extractChartArtifact(result), [result])
  // 工具输出工件:大输出被裁剪时后端带 artifactId,渲染"查看完整输出"挂载块
  const toolArtifact = React.useMemo(() => extractToolArtifact(result), [result])
  // 图表 Artifact 命中时替代原始 result pre 渲染(与 image/summary 处理方式一致)
  const showChartArtifact = !!chartArtifact && status === 'success'
  // 2026-11-14(遵循统一工程规范):present_files 成功且解析出条目时,用交付清单替代原始 JSON。
  const presentedFiles = React.useMemo(
    () =>
      toolName === 'present_files' && status === 'success' ? parsePresentedFiles(args, result) : [],
    [toolName, status, args, result],
  )
  const showPresented = presentedFiles.length > 0

  // D134(2026-09-29):命令族/删除族按副作用分类的结构化摘要;其余工具为 null 走原 JSON 路径
  const effectSummary = React.useMemo(() => extractEffectSummary(toolName, args), [toolName, args])

  const handleOpenInWorkPanel = React.useCallback(() => {
    if (!extractedUrl) return
    useWorkPanelStore.getState().openPanel({ url: extractedUrl, source: 'ai-tool' })
  }, [extractedUrl])

  return (
    <div>
      <StreamRow
        status={streamStatus}
        kind={streamKindForTool(toolName)}
        title={rowTitle}
        subject={rowSubject}
        subjectKind={view.subjectKind}
        metricKind={view.metricKind}
        metricValue={view.metricValue}
        added={status === 'success' ? view.added : undefined}
        removed={status === 'success' ? view.removed : undefined}
        tags={rowTags}
        elapsedMs={liveElapsed}
        onClick={() => setExpanded((v) => !v)}
        expanded={expanded}
        ariaLabel={rowAriaLabel}
        testId={`tool-call-row-${toolCallId ?? toolName}`}
      />
      {/* D81 第⑥项 + 第⑤项:活动条下方常驻一行(不随展开消失)。
          - 取消态:行内的「已撤回」徽章只交代状态,这里补上"被取消的是哪一个动作",
            保证被取消的调用在流里留下可辨识条目而非静默消失;
          - 连接器读写方向:方向判定取共享层 FILE_WRITE_TOOLS 白名单,不在端内另立第二套判据。 */}
      {status === 'cancelled' || connectorName !== '' ? (
        <div className="flex flex-wrap items-center gap-1.5 pl-1">
          {status === 'cancelled' ? <ActivityCanceledLabel name={rowTitle} /> : null}
          {connectorName !== '' ? (
            <ActivityConnectorGroupLabel
              connector={connectorName}
              direction={FILE_WRITE_TOOLS.has(toolName) ? 'write' : 'read'}
            />
          ) : null}
        </div>
      ) : null}
      {showInlineDiff && diffInfo && diffInfo.file_path ? (
        <div className="pl-1">
          <ToolDiffJumpButton
            label={tDiff('title')}
            source={{
              filePath: diffInfo.file_path,
              toolName,
              oldContent: diffInfo.old_content,
              newContent: diffInfo.new_content,
              isNewFile: diffInfo.is_new_file,
              applyStatus: diffInfo.applyStatus,
            }}
          />
        </div>
      ) : null}
      {expanded && (
        <StreamDetail className="animate-in fade-in-0 slide-in-from-top-1 duration-150">
          {/* G-68 回退预判三态徽章:diff 卡顶部一行交代回退影响面 */}
          {rollbackPreview && (
            <div className="flex items-center gap-1.5">
              <RollbackPreviewBadge state={rollbackPreview} />
            </div>
          )}
          {/* edit_file/write_file:InlineDiffCard 替代 <pre> 渲染 */}
          {showInlineDiff && diffInfo && (
            <InlineDiffCard
              diffInfo={diffInfo}
              applyStatus={applyStatus}
              applyError={applyError}
              onApply={onApply}
              onReject={onReject}
              onApplyPartial={onApplyPartial}
              toolCallId={toolCallId}
            />
          )}
          {/* D113(2026-09-27):文件写类工具流中 diff 预览——tool-delta 增量帧按 seq 收敛后的累计文本,
              仅 running 态渲染;tool-result 到达后 partialDiff 被清,由 diffInfo/result 接管 */}
          {status === 'running' && partialDiff && (
            <div>
              <StreamLabel>
                {/* 2026-11-21 定档:进行中只由文字扫光表达,不叠 opacity 呼吸 */}
                <span className="text-sweep">{t('streamingPreviewLabel')}</span>
              </StreamLabel>
              {/* 增量帧增长时贴底看最新段(容器级跟底由 use-message-list-scroll test7/8 纪律负责) */}
              <StreamCode
                text={partialDiff}
                testId="tool-call-partial-diff"
                autoScrollToBottom
                streaming
              />
            </div>
          )}
          {/* 2026-11-05 立:工具入参逐分片渐进渲染。与 diff 预览并列的独立块 ——
              partialDiff 是工具执行期的 diff 正文,partialArgs 是工具入参的构建过程。
              仅 running + argsStreaming 时显示;complete/tool-result 到达即被清空,
              正式 args 的 JSON.stringify 渲染(下方展开区)一行不动。 */}
          {status === 'running' && argsStreaming && partialArgs && (
            <div>
              <StreamLabel>
                {/* 2026-11-21 定档:进行中只由文字扫光表达,不叠 opacity 呼吸 */}
                <span className="text-sweep">{t('streamingPreviewLabel')}</span>
              </StreamLabel>
              <JsonCode
                text={JSON.stringify(partialArgs, null, 2)}
                testId="tool-call-partial-args"
                streaming
              />
            </div>
          )}
          {/* image_generation:渲染生成的图片(优先于 result) */}
          {showImage && imageUrl && (
            <ImageResultBlock
              imageUrl={imageUrl}
              prompt={pickStr(args, ['prompt', 'description'])}
              gallery={gallery}
              galleryIndex={galleryIndex}
              onGalleryIndexChange={onGalleryIndexChange}
            />
          )}
          {/* music_generation:渲染音频播放器(优先于 result) */}
          {showAudio && audioUrl && (
            <AudioResultBlock
              audioUrl={audioUrl}
              prompt={pickStr(args, ['prompt', 'description'])}
            />
          )}
          {/* video_generation:渲染视频播放器(优先于 result) */}
          {showVideo && videoUrl && (
            <VideoResultBlock
              videoUrl={videoUrl}
              prompt={pickStr(args, ['prompt', 'description'])}
            />
          )}
          {/* summarize_artifacts:渲染聚合视图(优先于 result) */}
          {showSummary && summaryData && <SummaryResultBlock data={summaryData} />}
          {/* 长任务进行中:媒体工具已提交、task_id 已记录、产物未就绪。
              自动轮询取件:轮询到公网产物 URL 后自动切换为对应播放器渲染 */}
          {showPendingTask &&
            taskId &&
            (polledVideoUrl ? (
              <VideoResultBlock
                videoUrl={polledVideoUrl}
                prompt={pickStr(args, ['prompt', 'description'])}
              />
            ) : polledAudioUrl ? (
              <AudioResultBlock
                audioUrl={polledAudioUrl}
                prompt={pickStr(args, ['prompt', 'description'])}
              />
            ) : polledImageUrl ? (
              <ImageResultBlock
                imageUrl={polledImageUrl}
                prompt={pickStr(args, ['prompt', 'description'])}
                gallery={gallery}
                galleryIndex={galleryIndex}
                onGalleryIndexChange={onGalleryIndexChange}
              />
            ) : (
              <PendingTaskBlock
                taskId={taskId}
                toolLabel={rowTitle}
                pollStatus={pollStatusForPending}
                checkedAt={checkedAt}
                onRefresh={refreshNow}
              />
            ))}
          {/* present_files:交付清单卡(成功且解析出条目时替代原始 JSON) */}
          {showPresented && <PresentedFilesBlock files={presentedFiles} />}
          {/* 非 diff/image/audio/video/summary/pending 工具时显示原始 args/result */}
          {!showInlineDiff &&
            !showImage &&
            !showAudio &&
            !showVideo &&
            !showSummary &&
            !showPendingTask &&
            !showPresented && (
              <>
                {/* D134(2026-09-29):两族结构化摘要置顶 —— 命令族突出将执行的命令文本,
                    删除族突出目标路径;JSON 裸 dump 保留在其下方作为展开详情,其余工具不渲染 */}
                {effectSummary?.kind === 'command' && (
                  <CommandSummaryBlock command={effectSummary.command} />
                )}
                {effectSummary?.kind === 'delete' && (
                  <DeleteSummaryBlock
                    paths={effectSummary.paths}
                    recursive={effectSummary.recursive}
                  />
                )}
                {/* 引用溯源:knowledge_lookup 等返回 citations 时渲染标签组 */}
                {citations.length > 0 && <CitationsBlock citations={citations} />}
                {/* 工具输出工件:result 带 artifactId 时给"查看完整输出"入口(10 分钟有效期) */}
                {toolArtifact && status === 'success' && (
                  <ToolArtifactMountBlock
                    artifactId={toolArtifact.artifactId}
                    originalChars={toolArtifact.originalChars}
                  />
                )}
                {/* 图表 Artifact:generate_chart 等返回本地 .html 时渲染产物卡片 */}
                {showChartArtifact && chartArtifact ? (
                  <ChartArtifactBlock
                    filePath={chartArtifact.filePath}
                    fileName={chartArtifact.fileName}
                    relativePath={chartArtifact.relativePath}
                  />
                ) : (
                  <>
                    <div>
                      <StreamLabel>{tStatus('argsLabel')}</StreamLabel>
                      <StreamCode text={JSON.stringify(args, null, 2)} testId="tool-call-args" />
                    </div>
                    {error && (
                      <div>
                        <StreamLabel>
                          <span className="text-red-500/80">{tStatus('errorLabel')}</span>
                        </StreamLabel>
                        <StreamCode
                          text={error}
                          className="bg-red-500/8 text-red-500/80"
                          testId="tool-call-error"
                        />
                      </div>
                    )}
                    {/* g12(2026-11-15):read_image 缩略图(仅成功且有预览),置于结果 JSON 上方。
                        Chrome 禁止顶层导航到 data: URL,点击时先转 blob URL 再开新窗(用完释放)。 */}
                    {status === 'success' && imagePreview && (
                      <button
                        type="button"
                        aria-label={rowTitle}
                        data-testid="tool-call-image-preview"
                        className="w-fit overflow-hidden rounded-md"
                        onClick={() => {
                          try {
                            const base64 = imagePreview.slice(imagePreview.indexOf(',') + 1)
                            const binary = atob(base64)
                            const bytes = new Uint8Array(binary.length)
                            for (let i = 0; i < binary.length; i += 1) {
                              bytes[i] = binary.charCodeAt(i)
                            }
                            const url = URL.createObjectURL(
                              new Blob([bytes], { type: 'image/jpeg' }),
                            )
                            window.open(url, '_blank', 'noopener')
                            window.setTimeout(() => URL.revokeObjectURL(url), 60_000)
                          } catch {
                            window.open(imagePreview, '_blank', 'noopener')
                          }
                        }}
                      >
                        {/* eslint-disable-next-line @next/next/no-img-element -- 工具结果缩略图来源不定,保留原图比例 */}
                        <img src={imagePreview} alt="" className="max-h-40 max-w-full" />
                      </button>
                    )}
                    {result !== undefined && (
                      <div>
                        <StreamLabel>{tStatus('resultLabel')}</StreamLabel>
                        {/* D81 第④项:长输出以「展开全部 / 收起」显式收口,完整内容可达 */}
                        <ActivityCodeBlock
                          content={
                            typeof result === 'string' ? result : JSON.stringify(result, null, 2)
                          }
                          testId="tool-call-result"
                        />
                      </div>
                    )}
                  </>
                )}
              </>
            )}
          {/* P2 联动:成功执行 + 含 URL → "在工作展示区打开" 按钮 */}
          {canOpenInWorkPanel && (
            <Button
              variant="outline"
              type="button"
              onClick={handleOpenInWorkPanel}
              className="inline-flex items-center gap-1 rounded-md border border-line-divider bg-background px-2 py-1 text-size-badge hover:bg-muted/40"
            >
              <ExternalLink className="h-3 w-3" />
              <span>{t('openInWorkPanel')}</span>
            </Button>
          )}
        </StreamDetail>
      )}
    </div>
  )
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
