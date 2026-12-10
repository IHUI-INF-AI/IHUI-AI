// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
import { useEffect, useRef } from 'react'
import { CheckCircle2, Loader2 } from 'lucide-react'

import { isTopOverlay, popOverlay, pushOverlay } from '@/lib/overlay-stack'
import { HierarchyView, TASK_DIALOG_OVERLAY_ID, taskName } from './my-tasks-shared'

export function ClearTaskGroupDialog({
  hierarchy,
  busy,
  onDismiss,
  onConfirm,
}: {
  hierarchy: HierarchyView
  busy: boolean
  onDismiss: () => void
  onConfirm: () => void
}) {
  const { parent, children } = hierarchy
  const requestedSubTasks = parent.metadata?.dispatchPayload?.maxSubTasks ?? 2
  const totalSubAgents = children.reduce(
    (total, child) => total + Math.max(child.steps.length, requestedSubTasks),
    0,
  )
  const succeeded = children.filter((child) => child.run.status === 'succeeded').length
  const failed = children.filter((child) => child.run.status === 'failed').length
  const endedOther = children.length - succeeded - failed
  const canClearMemory = Boolean(parent.metadata?.masterSessionId)
  const dialogRef = useRef<HTMLDivElement>(null)
  const dismissRef = useRef(onDismiss)
  const busyRef = useRef(busy)
  dismissRef.current = onDismiss
  busyRef.current = busy

  useEffect(() => {
    const previousFocus =
      document.activeElement instanceof HTMLElement ? document.activeElement : null
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const focusables = () =>
      Array.from(dialogRef.current?.querySelectorAll<HTMLElement>('button:not([disabled])') ?? [])
    const focusTimer = window.setTimeout(() => focusables()[0]?.focus(), 0)
    pushOverlay(TASK_DIALOG_OVERLAY_ID)
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        if (!isTopOverlay(TASK_DIALOG_OVERLAY_ID)) return
        if (busyRef.current) return
        event.preventDefault()
        dismissRef.current()
        return
      }
      if (event.key !== 'Tab') return
      const items = focusables()
      if (items.length === 0) return
      const first = items[0]
      const last = items[items.length - 1]
      if (!first || !last) return
      const active = document.activeElement
      if (!dialogRef.current?.contains(active)) {
        event.preventDefault()
        ;(event.shiftKey ? last : first).focus()
        return
      }
      if (event.shiftKey && active === first) {
        event.preventDefault()
        last.focus()
      } else if (!event.shiftKey && active === last) {
        event.preventDefault()
        first.focus()
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => {
      popOverlay(TASK_DIALOG_OVERLAY_ID)
      window.clearTimeout(focusTimer)
      window.removeEventListener('keydown', onKeyDown)
      document.body.style.overflow = previousOverflow
      if (previousFocus?.isConnected) previousFocus.focus()
    }
  }, [])

  return (
    <div className="fixed inset-0 z-modal flex items-center justify-center bg-master-ink/45 px-4 py-8">
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="clear-task-group-title"
        className="max-h-[calc(100vh-4rem)] w-full max-w-[520px] overflow-y-auto rounded-2xl border border-master-line-2 bg-master-surface p-5 shadow-elevation-xl"
      >
        <div className="flex items-start gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-master-green-soft">
            <CheckCircle2 className="h-5 w-5 text-master-green" />
          </span>
          <div className="min-w-0">
            <h2
              id="clear-task-group-title"
              className="text-size-subtitle font-semibold text-master-ink"
            >
              这组任务已经全部收尾
            </h2>
            <p className="mt-1 text-size-label leading-5 text-master-ink-subtle">
              「{taskName(parent.goal)}」下的 {children.length} 个任务、{totalSubAgents}{' '}
              个子智能体都已结束。
            </p>
          </div>
        </div>

        <div className="mt-4 rounded-xl border border-master-line-2 bg-master-surface px-4 py-3 text-size-label leading-6 text-master-ink-muted">
          <p>
            成功 <strong className="font-medium text-master-green">{succeeded}</strong> 个
            {failed > 0 ? (
              <>
                ，失败 <strong className="font-medium text-master-red">{failed}</strong> 个
              </>
            ) : null}
            {endedOther > 0 ? (
              <>
                ，取消/超时{' '}
                <strong className="font-medium text-master-ink-muted">{endedOther}</strong> 个
              </>
            ) : null}
            。继续留在列表里只会越积越多，后面再找任务就容易乱。
          </p>
          <p className="mt-1 text-master-ink-subtle">
            清除后，这组任务会从「我的任务」收起，不再反复出现
            {canClearMemory ? '，这次对话的上下文记忆也会一起清空' : ''}
            ；已经生成的文件和审计记录不会被删除。
          </p>
        </div>

        <div className="mt-5 flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onDismiss}
            disabled={busy}
            className="rounded-md border border-master-line bg-master-surface px-4 py-2 text-size-label text-master-ink-muted transition hover:bg-master-soft-2 disabled:cursor-not-allowed disabled:opacity-50"
          >
            先保留
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={busy}
            className="inline-flex items-center gap-2 rounded-lg bg-master-green px-4 py-2 text-size-label font-medium text-master-green-foreground transition hover:bg-master-green disabled:cursor-not-allowed disabled:opacity-60"
          >
            {busy && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
            {busy ? '正在清除…' : '清除这组记录'}
          </button>
        </div>
      </div>
    </div>
  )
}
