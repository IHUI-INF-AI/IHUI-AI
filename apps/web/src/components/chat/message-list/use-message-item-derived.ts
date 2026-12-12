// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import * as React from 'react'
import { useTranslations } from 'next-intl'
import type { ChatMessage } from '@/stores/chat'
import type { FileMention } from '@/components/ai/markdown-stream'
import { extractRefs } from './file-chips'
import { resolveFileMention } from '@/lib/file-mention'
import { openWorkspaceFileInIde } from '@/lib/workspace-file-open'
import {
  describeToolCall,
  humanizeToolText,
  summarizeToolActivity,
} from '@ihui/shared/chat'
import { ACTIVITY_WINDOW_LIMIT, windowActivities } from '@/lib/activity-window'
import { buildFoldRows, foldSummaryText, foldedAwayIds } from '@/lib/fold-policy'
import {
  readFoldPolicyMode,
  resolveInitialStepsOpen,
  resolveProcessTextInitialOpen,
  FOLD_POLICY_EVENT,
  type FoldPolicyMode,
} from './fold-policy'
import { toolActivitySummaryText } from '@/lib/tool-activity-summary-text'

interface Params {
  message: ChatMessage
  isUser: boolean
  streamingThis: boolean
  isProcessText: boolean
  turnFinalTextConfirmed: boolean
}

/**
 * O76b-9:MessageItem 的折叠/活动窗口/组头/批量 diff/文件引用派生。
 * 只做派生与折叠态,不回写消息数据;父件保留渲染消费面。
 */
export function useMessageItemDerived({
  message: m,
  isUser,
  streamingThis,
  isProcessText,
  turnFinalTextConfirmed,
}: Params) {
  const t = useTranslations('chat')
  const tStream = useTranslations('taskStatus')

  const fileMention = React.useMemo<FileMention | undefined>(() => {
    if (isUser) return undefined
    const paths: string[] = []
    const successful = (m.toolCalls ?? []).filter((tc) => tc.status === 'success')
    for (const ref of extractRefs(successful)) {
      if (ref.action === 'changedFile' || ref.action === 'createdFile') paths.push(ref.path)
    }
    for (const tc of successful) {
      if (tc.toolName === 'present_files') {
        const files = tc.args?.files
        if (Array.isArray(files)) {
          for (const file of files) {
            const path =
              typeof file === 'string'
                ? file
                : file && typeof (file as { path?: unknown }).path === 'string'
                  ? String((file as { path: string }).path)
                  : ''
            if (path.trim()) paths.push(path.trim())
          }
        }
      }
      for (const artifact of tc.summary_data?.artifacts ?? []) {
        if (artifact && typeof artifact.path === 'string' && artifact.path.trim()) {
          paths.push(artifact.path.trim())
        }
      }
    }
    if (paths.length === 0) return undefined
    return {
      resolve: (value: string) => resolveFileMention(value, paths),
      open: (path: string) => openWorkspaceFileInIde(path),
    }
  }, [isUser, m.toolCalls])

  const stepsOverrideRef = React.useRef<boolean | null>(null)
  const [foldPolicyMode, setFoldPolicyMode] = React.useState<FoldPolicyMode>(() =>
    readFoldPolicyMode(),
  )
  const stepDims = React.useMemo(
    () => ({
      contentChars: isUser ? 0 : m.content.length || (m.reasoning?.length ?? 0),
      toolCallCount: m.toolCalls?.length ?? 0,
      durationMs: (m.toolCalls ?? []).reduce((sum, tc) => sum + (tc.durationMs ?? 0), 0),
      toolNames: (m.toolCalls ?? []).map((tc) => tc.toolName),
    }),
    [isUser, m.content.length, m.reasoning, m.toolCalls],
  )
  const [activityExpanded, setActivityExpanded] = React.useState(false)
  const toolCallWindow = React.useMemo(
    () => windowActivities(m.toolCalls ?? [], ACTIVITY_WINDOW_LIMIT, activityExpanded),
    [m.toolCalls, activityExpanded],
  )
  const foldRows = React.useMemo(() => buildFoldRows(m.toolCalls ?? []), [m.toolCalls])
  const foldedAway = React.useMemo(() => foldedAwayIds(foldRows), [foldRows])
  const foldSummaryLine = React.useMemo(
    () => foldSummaryText(foldRows, (key, values) => t(key, values)),
    [foldRows, t],
  )
  const [foldedView, setFoldedView] = React.useState(false)
  const canFold = foldedAway.size > 0
  const visibleToolCalls = React.useMemo(
    () =>
      foldedView && canFold
        ? toolCallWindow.visible.filter((tc) => !foldedAway.has(tc.id))
        : toolCallWindow.visible,
    [foldedView, canFold, foldedAway, toolCallWindow.visible],
  )
  const [showSteps, setShowStepsState] = React.useState<boolean>(() =>
    resolveInitialStepsOpen(foldPolicyMode, stepDims),
  )
  const setShowSteps = React.useCallback((action: boolean | ((prev: boolean) => boolean)) => {
    if (typeof action === 'function') {
      setShowStepsState((prev) => {
        const next = action(prev)
        stepsOverrideRef.current = next
        return next
      })
    } else {
      stepsOverrideRef.current = action
      setShowStepsState(action)
    }
  }, [])
  React.useEffect(() => {
    const sync = () => {
      const mode = readFoldPolicyMode()
      setFoldPolicyMode(mode)
      if (stepsOverrideRef.current === null) {
        setShowStepsState(resolveInitialStepsOpen(mode, stepDims))
      }
    }
    window.addEventListener(FOLD_POLICY_EVENT, sync)
    return () => window.removeEventListener(FOLD_POLICY_EVENT, sync)
  }, [stepDims])

  const processTextOverrideRef = React.useRef<boolean | null>(null)
  const [processTextOpen, setProcessTextOpenState] = React.useState<boolean>(() =>
    resolveProcessTextInitialOpen(foldPolicyMode, {
      isProcessText,
      finalTextConfirmed: turnFinalTextConfirmed,
    }),
  )
  const setProcessTextOpen = React.useCallback((action: boolean | ((prev: boolean) => boolean)) => {
    if (typeof action === 'function') {
      setProcessTextOpenState((prev) => {
        const next = action(prev)
        processTextOverrideRef.current = next
        return next
      })
    } else {
      processTextOverrideRef.current = action
      setProcessTextOpenState(action)
    }
  }, [])
  React.useEffect(() => {
    if (processTextOverrideRef.current === null) {
      setProcessTextOpenState(
        resolveProcessTextInitialOpen(foldPolicyMode, {
          isProcessText,
          finalTextConfirmed: turnFinalTextConfirmed,
        }),
      )
    }
  }, [foldPolicyMode, isProcessText, turnFinalTextConfirmed])

  const activeToolCall =
    m.toolCalls?.find((tc) => tc.status === 'running') ?? m.toolCalls?.[m.toolCalls.length - 1]
  const activeCallView = activeToolCall
    ? describeToolCall({
        toolName: activeToolCall.toolName,
        args: activeToolCall.args,
        status: activeToolCall.status,
      })
    : null
  const activeCallTitle = activeCallView
    ? activeCallView.nameKey
      ? tStream(activeCallView.nameKey)
      : tStream('activityTool', { tool: activeCallView.codeName })
    : ''
  const activeStepTitle = m.planSteps?.find((s) => s.status === 'in_progress')?.step
  const stepsHeadline = !streamingThis
    ? undefined
    : activeCallTitle !== ''
      ? `${activeCallTitle}${activeCallView?.subject ? ` ${activeCallView.subject}` : ''}`
      : activeStepTitle
        ? humanizeToolText(activeStepTitle, (key) => tStream(key))
        : tStream('statusRunning')

  const toolActivitySummary = React.useMemo(
    () =>
      summarizeToolActivity(
        (m.toolCalls ?? []).map((tc) => ({ toolName: tc.toolName, status: tc.status })),
      ),
    [m.toolCalls],
  )
  const idleActivityHeadline = React.useMemo(
    () =>
      streamingThis
        ? undefined
        : toolActivitySummaryText(toolActivitySummary, (key, values) => tStream(key, values)),
    [streamingThis, toolActivitySummary, tStream],
  )

  const diffStats = React.useMemo(() => {
    const cards = (m.toolCalls ?? []).filter(
      (tc) => !!tc.diffInfo || (tc.applyStatus !== undefined && tc.applyStatus !== null),
    )
    let pending = 0
    let applied = 0
    let rejected = 0
    let applying = false
    for (const tc of cards) {
      if (tc.applyStatus === 'applied') applied++
      else if (tc.applyStatus === 'rejected') rejected++
      else if (tc.applyStatus === 'applying') applying = true
      else pending++
    }
    return { total: cards.length, pending, applied, rejected, applying }
  }, [m.toolCalls])

  return {
    fileMention,
    foldPolicyMode,
    activityExpanded,
    setActivityExpanded,
    toolCallWindow,
    foldRows,
    foldedAway,
    foldSummaryLine,
    foldedView,
    setFoldedView,
    canFold,
    visibleToolCalls,
    showSteps,
    setShowSteps,
    processTextOpen,
    setProcessTextOpen,
    stepsHeadline,
    idleActivityHeadline,
    diffStats,
  }
}

export type MessageItemDerived = ReturnType<typeof useMessageItemDerived>
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
