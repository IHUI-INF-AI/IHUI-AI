// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'


import { useTranslations } from 'next-intl'
import { Pencil } from 'lucide-react'
import { Button } from '@ihui/ui-react'
import type { ChatMessage } from '@/stores/chat'
import { useOptionalPaneId, usePaneChatStore } from '@/stores/chat-pane-context'
import { Tooltip } from '@/components/feedback'
import { ACTION_BTN_CLASS } from '@/components/chat/message-shared/message-item-parts'
import { useMessageItemActions } from '@/components/chat/message-shared/use-message-item-actions'
import { MessageEditDialog } from '@/components/chat/message-shared/message-edit-dialog'

/**
 * 画布用户气泡的「编辑」动作（P1B-2）。
 * 复用经典消息流的 useMessageItemActions + MessageEditDialog，保存后派发同一个
 * `ihui:edit-message` 事件，由 ChatFlowCanvas 挂载的 useMessageActionBridge 执行重跑闭环。
 */
export function FlowEditAction({
  message,
  isStreaming,
}: {
  message: ChatMessage
  isStreaming: boolean
}) {
  const t = useTranslations('chat')
  const chatStore = usePaneChatStore()
  const paneId = useOptionalPaneId()
  const conversationId = chatStore((s) => s.conversationId)
  const a = useMessageItemActions({
    message,
    isUser: true,
    isSystem: false,
    isStreaming,
    paneId,
    conversationId,
    turnOrdinal: undefined,
    chatStore,
  })
  return (
    <>
      <Tooltip content={t('message.edit')} side="top">
        <Button
          type="button"
          size="icon-xs"
          variant="icon-muted"
          className={ACTION_BTN_CLASS}
          aria-label={t('message.edit')}
          disabled={isStreaming}
          onClick={a.handleEdit}
        >
          <Pencil className="h-4 w-4" aria-hidden />
        </Button>
      </Tooltip>
      {a.editDialogOpen ? (
        <MessageEditDialog
          open={a.editDialogOpen}
          onOpenChange={(open) => {
            a.setEditDialogOpen(open)
            if (!open) a.setEditDraft('')
          }}
          draft={a.editDraft}
          onDraftChange={a.setEditDraft}
          rollbackFiles={a.editRollbackFiles}
          onRollbackChange={a.setEditRollbackFiles}
          onSave={a.handleEditSave}
          canSave={!!a.editDraft.trim() && a.editDraft.trim() !== message.content && !isStreaming}
          hasFileChangesAfter={a.hasFileChangesAfter}
          messageId={message.id}
          t={t}
        />
      ) : null}
    </>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
