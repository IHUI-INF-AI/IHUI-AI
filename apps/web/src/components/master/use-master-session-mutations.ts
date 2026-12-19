// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
'use client'

import { useCallback, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'

import { apiOrThrow } from '@ihui/api-client'
import { toast } from '@/components/common/Toaster'
import { describeMasterError } from './master-error-text'
import { logMasterOperation } from './master-audit-log'

/**
 * 总管会话的改名 / 删除两个写动作（2026-12-19 拆分自 master-session-bar）：
 * 成功后失效 `master-chat-sessions` 列表；删的正是当前会话时通知面板清屏。
 */
export function useMasterSessionMutations({
  sessionId,
  busy,
  onCurrentDeleted,
  onPendingDeleteChange,
  onRenamed,
}: {
  sessionId?: string
  busy: boolean
  onCurrentDeleted: () => void
  onPendingDeleteChange: (id: string | null) => void
  onRenamed: () => void
}) {
  const [renameBusy, setRenameBusy] = useState(false)
  const queryClient = useQueryClient()

  /** O74 改一段总管会话的标题：PATCH 成功后失效列表；空标题不发，失败保持原样。 */
  const renameSession = useCallback(
    async (sid: string, title: string) => {
      const text = title.trim()
      if (!text || renameBusy) return
      setRenameBusy(true)
      try {
        await apiOrThrow<unknown>(`/api/master/chat/sessions/${encodeURIComponent(sid)}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ title: text }),
        })
        await queryClient.invalidateQueries({ queryKey: ['master-chat-sessions'] })
        onRenamed()
      } catch (err) {
        // 失败保留行内输入让用户重试，同时明确告诉他没改成，不要静默吞掉。
        toast.error('名称没改成', { description: describeMasterError(err, '稍后再试一次') })
      } finally {
        setRenameBusy(false)
      }
    },
    [queryClient, renameBusy, onRenamed],
  )

  /** 删一段总管会话：成功后失效列表；正删的是当前会话就通知面板清屏。 */
  const deleteSession = useCallback(
    async (sid: string) => {
      if (busy) {
        toast.info('总管正在回答，等它说完再删这段对话')
        onPendingDeleteChange(null)
        return
      }
      try {
        await apiOrThrow<unknown>(`/api/master/chat/sessions/${encodeURIComponent(sid)}`, {
          method: 'DELETE',
        })
        if (sid === sessionId) onCurrentDeleted()
        logMasterOperation({
          action: '删除会话',
          detail: `会话 ${sid.slice(0, 12)}`,
          tone: 'danger',
        })
        await queryClient.invalidateQueries({ queryKey: ['master-chat-sessions'] })
      } catch (err) {
        // 失败保持列表原样，并给一句明确反馈。
        toast.error('没删掉这段对话', { description: describeMasterError(err, '稍后再试一次') })
      } finally {
        onPendingDeleteChange(null)
      }
    },
    [busy, onCurrentDeleted, onPendingDeleteChange, queryClient, sessionId],
  )

  return { renameBusy, renameSession, deleteSession }
}
