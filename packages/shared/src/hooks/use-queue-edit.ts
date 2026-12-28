import { useCallback, useState } from 'react'

/** 行内编辑队列项的状态机:开始/确认/取消共用一份,可选的开始前许可门拒绝时回调提示。 */
export function useQueueEdit(
  onEdit?: (itemId: string, text: string) => void,
  canStart?: () => boolean,
  onStartDenied?: () => void,
): {
  editingId: string | null
  editDraft: string
  setEditDraft: (text: string) => void
  startEdit: (itemId: string, currentText: string) => void
  confirmEdit: () => void
  cancelEdit: () => void
} {
  const [editingId, setEditingId] = useState<string | null>(null)
  const [editDraft, setEditDraft] = useState('')

  const startEdit = useCallback((itemId: string, currentText: string): void => {
    if (canStart && !canStart()) {
      onStartDenied?.()
      return
    }
    setEditingId(itemId)
    setEditDraft(currentText)
  }, [canStart, onStartDenied])

  const confirmEdit = useCallback((): void => {
    if (editingId === null) return
    const text = editDraft.trim()
    setEditingId(null)
    setEditDraft('')
    if (!text) return
    onEdit?.(editingId, text)
  }, [editingId, editDraft, onEdit])

  const cancelEdit = useCallback((): void => {
    setEditingId(null)
    setEditDraft('')
  }, [])

  return { editingId, editDraft, setEditDraft, startEdit, confirmEdit, cancelEdit }
}
