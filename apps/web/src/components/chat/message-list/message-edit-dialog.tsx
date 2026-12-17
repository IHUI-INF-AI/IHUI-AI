// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { Dialog, DialogContent, DialogHeader, DialogTitle, Button, Textarea } from '@ihui/ui-react'
import { cn } from '@/lib/utils'

export interface MessageEditDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  draft: string
  onDraftChange: (value: string) => void
  rollbackFiles: boolean
  onRollbackChange: (value: boolean) => void
  onSave: () => void
  canSave: boolean
  hasFileChangesAfter: boolean
  messageId: string
  t: (key: string) => string
}

/**
 * 用户消息编辑弹窗（保存并重跑）。
 * 2026-09-12 立(四竞品对齐 P0-1)：保存并重跑 → 派发 ihui:edit-message →
 * MessageList → editMessageAndRerun：后端事务更新用户消息内容 + 删除其后消息，
 * 前端截断后以新内容流式重跑。
 * W16(2026-09-13)：编辑重跑可选文件回滚(对齐统一规范)，仅当该消息之后存在
 * 已成功的文件修改工具调用时展示，默认勾选。
 */
export function MessageEditDialog(props: MessageEditDialogProps) {
  const {
    open,
    onOpenChange,
    draft,
    onDraftChange,
    rollbackFiles,
    onRollbackChange,
    onSave,
    canSave,
    hasFileChangesAfter,
    messageId,
    t,
  } = props

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>{t('message.edit')}</DialogTitle>
        </DialogHeader>
        <Textarea
          value={draft}
          onChange={(e) => onDraftChange(e.target.value)}
          onKeyDown={(e) => {
            // Ctrl/Cmd+Enter 快捷保存;Escape 由 Dialog 默认关闭行为处理
            if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
              e.preventDefault()
              onSave()
            }
          }}
          rows={5}
          data-testid={`message-edit-textarea-${messageId}`}
          className={cn(
            'w-full resize-y rounded-md border border-stroke-default bg-background px-3 py-2 text-body',
            'text-foreground placeholder:text-muted-foreground',
            ' focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-stroke-focus',
          )}
          placeholder={t('message.edit')}
        />
        {hasFileChangesAfter && (
          <label
            className="flex cursor-pointer items-center gap-2 text-body text-foreground"
            data-testid={`message-edit-rollback-${messageId}`}
          >
            <input
              type="checkbox"
              checked={rollbackFiles}
              onChange={(e) => onRollbackChange(e.target.checked)}
              className="h-4 w-4 accent-primary"
              data-testid={`message-edit-rollback-checkbox-${messageId}`}
            />
            {t('message.editRollbackFiles')}
          </label>
        )}
        <div className="flex items-center justify-end gap-2">
          <Button
            size="sm"
            variant="outline"
            onClick={() => onOpenChange(false)}
            data-testid={`message-edit-cancel-${messageId}`}
          >
            {t('cancel')}
          </Button>
          <Button
            size="sm"
            disabled={!canSave}
            onClick={onSave}
            data-testid={`message-edit-save-${messageId}`}
          >
            {t('message.editAndRerun')}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
