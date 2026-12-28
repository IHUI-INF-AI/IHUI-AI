// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { toUserFriendlyMessage } from '@ihui/shared/utils/error-messages'
import * as React from 'react'
import { useTranslations } from 'next-intl'
import { toast } from '@/components/common'

import { usePaneChatStore } from '@/stores/chat-pane-context'
import { useAiPanelStore } from '@/stores/ai-panel'
import { fetchApi } from '@/lib/api'
import { isUnchangedPartial } from '@/lib/hunk-diff'
import { isTauri } from '@/lib/tauri-bridge'
import { getBrowserWorkspaceHandle } from '@/lib/workspace-context-loader'
import { executeWorkspaceTool } from '@/lib/workspace-tool-executor'
import type { InlineDiffInfo } from '@/components/ai/types'

/**
 * Apply Diff 工作流 hook(2026-07-22 立,P3 Inline Diff 卡片)。
 *
 * 职责:
 *  - 调 POST /api/v1/ai/apply-diff 把 newContent 写入文件系统
 *  - 通过 chat store 的 setToolCallApplyStatus 同步 UI 状态
 *  - 暴露 applyDiff(messageId, toolCallId, diffInfo) 给 InlineDiffCard 的 Accept 按钮
 *
 * 设计:
 *  - Reject 不走 API(纯前端标记),仅 applyDiff 走 API
 *  - workspacePath 从 useAiPanelStore.activeWorkspace.path 取,缺失时 toast 提示
 *  - 失败时 applyStatus 置 'error' + applyError 填充,UI 显示重试
 */

interface ApplyDiffResponseBody {
  applied: boolean
  path: string
}

/** 调 /api/v1/ai/apply-diff 把 newContent 写入文件系统 */
async function callApplyDiffApi(
  payload: {
    path: string
    oldContent: string
    newContent: string
    workspacePath?: string
  },
  translate: (key: 'contentChanged' | 'serverNotApplied') => string,
): Promise<{ ok: boolean; error?: string }> {
  // 2026-11-16:浏览器句柄型工作区的文件在用户本机,服务端 /apply-diff 看不到。
  // 有句柄时改用与 tool-delegate 同一条执行器写盘(写前核对 oldContent,防止覆盖新改动)。
  if (!isTauri() && payload.workspacePath) {
    const handle = getBrowserWorkspaceHandle(payload.workspacePath)
    if (handle) {
      if (payload.oldContent) {
        const read = await executeWorkspaceTool('read_file', { path: payload.path }, handle)
        if (read.error) return { ok: false, error: read.error }
        if (typeof read.result === 'string' && read.result !== payload.oldContent) {
          return { ok: false, error: translate('contentChanged') }
        }
      }
      const write = await executeWorkspaceTool(
        'write_file',
        { path: payload.path, content: payload.newContent },
        handle,
      )
      if (write.error) return { ok: false, error: write.error }
      return { ok: true }
    }
  }
  const r = await fetchApi<ApplyDiffResponseBody>('/api/v1/ai/apply-diff', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  })
  if (!r.success) return { ok: false, error: r.error }
  if (!r.data?.applied) return { ok: false, error: translate('serverNotApplied') }
  return { ok: true }
}

interface UseApplyDiffReturn {
  /** Accept:调 API 写入文件,更新 applyStatus */
  applyDiff: (messageId: string, toolCallId: string, diffInfo: InlineDiffInfo) => Promise<void>
  /** Reject:纯前端标记为 rejected,无 API 调用 */
  rejectDiff: (messageId: string, toolCallId: string) => void
  /** #14 全部接受(2026-09-13 立):消息内所有待决 diff 卡逐个调 API(best-effort),汇总 toast */
  applyAllDiffs: (messageId: string) => Promise<void>
  /** #14 全部拒绝:纯前端批量标记 rejected,无 API 调用 */
  rejectAllDiffs: (messageId: string) => void
  /**
   * W5(2026-09-18 立):hunk 级部分应用 —— `newContent` 由调用方用 `buildPartialContent`
   * 以原文为基线重组(只含已接受 hunk)。若重组结果与原文逐字节一致(全拒绝),则退化为
   * **纯前端标记 rejected,不写盘**,避免写出空内容文件。
   */
  applyDiffSelection: (
    messageId: string,
    toolCallId: string,
    diffInfo: InlineDiffInfo,
    newContent: string,
  ) => Promise<void>
}

export function useApplyDiff(): UseApplyDiffReturn {
  // 票60 步序四:窗格寻址。根窗格无 Provider ⇒ 单例;非根窗格读各自实例。
  const chatStore = usePaneChatStore()
  const t = useTranslations('applyDiff')
  const tRef = React.useRef(t)
  tRef.current = t
  const translateError = React.useCallback(
    (key: 'contentChanged' | 'serverNotApplied') =>
      key === 'contentChanged' ? tRef.current('contentChanged') : tRef.current('serverNotApplied'),
    [],
  )
  const applyDiff = React.useCallback(
    async (messageId: string, toolCallId: string, diffInfo: InlineDiffInfo) => {
      const store = chatStore.getState()
      // 防止重复点击(已应用/已拒绝/应用中 不再触发)
      const tc = store.messages
        .find((m) => m.id === messageId)
        ?.toolCalls?.find((t) => t.id === toolCallId)
      if (!tc) return
      if (tc.applyStatus === 'applied' || tc.applyStatus === 'applying') return

      const workspacePath = useAiPanelStore.getState().activeWorkspace?.path
      if (!workspacePath) {
        toast.error(tRef.current('noWorkspaceTitle'), {
          description: tRef.current('noWorkspaceDesc'),
        })
        store.setToolCallApplyStatus(messageId, toolCallId, 'error', tRef.current('noWorkspaceTitle'))
        return
      }

      store.setToolCallApplyStatus(messageId, toolCallId, 'applying')

      try {
        const result = await callApplyDiffApi(
          {
            path: diffInfo.file_path,
            oldContent: diffInfo.old_content,
            newContent: diffInfo.new_content,
            workspacePath,
          },
          translateError,
        )
        if (result.ok) {
          store.setToolCallApplyStatus(messageId, toolCallId, 'applied')
          toast.success(tRef.current('applied'), {
            description: diffInfo.file_path,
          })
        } else {
          store.setToolCallApplyStatus(messageId, toolCallId, 'error', result.error)
          toast.error(tRef.current('applyFailed'), { description: result.error })
        }
      } catch (e) {
        const msg = toUserFriendlyMessage(e)
        store.setToolCallApplyStatus(messageId, toolCallId, 'error', msg)
        toast.error(tRef.current('applyFailed'), { description: msg })
      }
    },
    [chatStore, translateError],
  )

  const rejectDiff = React.useCallback(
    (messageId: string, toolCallId: string) => {
      chatStore.getState().setToolCallApplyStatus(messageId, toolCallId, 'rejected')
    },
    [chatStore, translateError],
  )

  // W5 hunk 级部分应用(2026-09-18 立):与整卡 applyDiff 走同一条 /api/v1/ai/apply-diff 通道,
  // 区别只在 newContent 已由 buildPartialContent 按「已接受 hunk」重组。全拒绝短路为纯前端标记,
  // 绝不把空内容写盘(那会清空用户文件)。
  const applyDiffSelection = React.useCallback(
    async (messageId: string, toolCallId: string, diffInfo: InlineDiffInfo, newContent: string) => {
      const store = chatStore.getState()
      const tc = store.messages
        .find((m) => m.id === messageId)
        ?.toolCalls?.find((t) => t.id === toolCallId)
      if (!tc) return
      if (tc.applyStatus === 'applied' || tc.applyStatus === 'applying') return

      if (isUnchangedPartial(diffInfo.old_content, newContent)) {
        store.setToolCallApplyStatus(messageId, toolCallId, 'rejected')
        toast.success(tRef.current('rejected'), { description: diffInfo.file_path })
        return
      }

      const workspacePath = useAiPanelStore.getState().activeWorkspace?.path
      if (!workspacePath) {
        toast.error(tRef.current('noWorkspaceTitle'), {
          description: tRef.current('noWorkspaceDesc'),
        })
        store.setToolCallApplyStatus(messageId, toolCallId, 'error', tRef.current('noWorkspaceTitle'))
        return
      }

      store.setToolCallApplyStatus(messageId, toolCallId, 'applying')
      try {
        const result = await callApplyDiffApi(
          {
            path: diffInfo.file_path,
            oldContent: diffInfo.old_content,
            newContent,
            workspacePath,
          },
          translateError,
        )
        if (result.ok) {
          store.setToolCallApplyStatus(messageId, toolCallId, 'applied')
          toast.success(tRef.current('appliedSelection'), { description: diffInfo.file_path })
        } else {
          store.setToolCallApplyStatus(messageId, toolCallId, 'error', result.error)
          toast.error(tRef.current('applyFailed'), { description: result.error })
        }
      } catch (e) {
        const msg = toUserFriendlyMessage(e)
        store.setToolCallApplyStatus(messageId, toolCallId, 'error', msg)
        toast.error(tRef.current('applyFailed'), { description: msg })
      }
    },
    [chatStore, translateError],
  )

  // #14 全部接受(2026-09-13 立):收集消息内所有待决 diff 卡,逐个调 API(best-effort),
  // 后端 /api/v1/ai/apply-diff 为单文件原子写,批量语义=逐文件顺序应用,失败不回滚已成功项。
  const applyAllDiffs = React.useCallback(
    async (messageId: string) => {
      const store = chatStore.getState()
      const target = store.messages.find((m) => m.id === messageId)
      if (!target?.toolCalls) return
      const workspacePath = useAiPanelStore.getState().activeWorkspace?.path
      if (!workspacePath) {
        toast.error(tRef.current('noWorkspaceTitle'), {
          description: tRef.current('noWorkspaceDesc'),
        })
        return
      }
      const pending = target.toolCalls.filter(
        (tc) =>
          (!!tc.diffInfo || (tc.applyStatus !== undefined && tc.applyStatus !== null)) &&
          tc.applyStatus !== 'applied' &&
          tc.applyStatus !== 'rejected' &&
          tc.applyStatus !== 'applying',
      )
      if (pending.length === 0) return
      let okCount = 0
      let failCount = 0
      for (const tc of pending) {
        const diffInfo = tc.diffInfo
        if (!diffInfo) continue
        store.setToolCallApplyStatus(messageId, tc.id, 'applying')
        try {
          const result = await callApplyDiffApi(
            {
              path: diffInfo.file_path,
              oldContent: diffInfo.old_content,
              newContent: diffInfo.new_content,
              workspacePath,
            },
            translateError,
          )
          if (result.ok) {
            chatStore.getState().setToolCallApplyStatus(messageId, tc.id, 'applied')
            okCount++
          } else {
            chatStore.getState().setToolCallApplyStatus(messageId, tc.id, 'error', result.error)
            failCount++
          }
        } catch (e) {
          const msg = toUserFriendlyMessage(e)
          chatStore.getState().setToolCallApplyStatus(messageId, tc.id, 'error', msg)
          failCount++
        }
      }
      if (failCount === 0) {
        toast.success(tRef.current('allApplied', { count: okCount }))
      } else if (okCount === 0) {
        toast.error(tRef.current('allFailed'))
      } else {
        toast.warning(tRef.current('partial', { ok: okCount, fail: failCount }))
      }
    },
    [chatStore],
  )

  // #14 全部拒绝(2026-09-13 立):与单卡 Reject 一致,纯前端标记,无 API 调用。
  const rejectAllDiffs = React.useCallback(
    (messageId: string) => {
      chatStore.getState().setAllDiffApplyStatus(messageId, 'rejected')
    },
    [chatStore],
  )

  return { applyDiff, rejectDiff, applyAllDiffs, rejectAllDiffs, applyDiffSelection }
}

export default useApplyDiff
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠