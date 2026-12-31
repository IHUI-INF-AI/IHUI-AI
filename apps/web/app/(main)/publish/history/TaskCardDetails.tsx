// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { ExternalLink } from '@/components/icons/lucide-safe'
import { toUserFriendlyMessage } from '@ihui/shared/utils'
import * as React from 'react'
import { useTranslations } from 'next-intl'

import { Loading, Button, Input, SelectableChip, Textarea } from '@ihui/ui-react'
import { cn } from '@/lib/utils'
import { fetchApi } from '@/lib/api'
import { useToast } from '@/hooks/use-toast'
import { useConfirm } from '@/hooks/use-confirm'
import { PLATFORM_KEY } from '../helpers'
import { TaskProgressBar } from '@/components/publish/TaskProgressBar'
import { buildConfirmBody, toLocalDateTimeInputValue } from './confirm-helpers'
import { STATUS_LABEL, STATUS_STYLE, type TaskCardTask } from './task-card-shared'

interface TaskCardDetailsProps {
  readonly task: TaskCardTask
  readonly onChanged?: () => void
}

interface DraftDetail {
  readonly title?: string | null
  readonly format?: string | null
  readonly content?: {
    readonly text?: string | null
    readonly file_path?: string | null
  }
}

const TERMINAL_STATUSES = new Set(['success', 'failed', 'skipped'])

function fmtDuration(ms?: number): string {
  if (!ms) return '-'
  if (ms < 1000) return `${ms}ms`
  if (ms < 60000) return `${(ms / 1000).toFixed(1)}s`
  return `${(ms / 60000).toFixed(1)}min`
}

export function TaskCardDetails({ task, onChanged }: TaskCardDetailsProps) {
  const t = useTranslations('publish')
  const toast = useToast()
  // 2026-11-28:window.confirm → 项目标准 useConfirm(§4 禁原生提示窗;scope-card 同型)
  const { confirm, ConfirmDialogRenderer } = useConfirm()
  const [acting, setActing] = React.useState<'cancel' | 'retry' | 'confirm' | 'reschedule' | null>(
    null,
  )
  const [confirmMode, setConfirmMode] = React.useState<'now' | 'later'>('now')
  const [confirmAt, setConfirmAt] = React.useState('')
  const [confirmError, setConfirmError] = React.useState<string | null>(null)
  const [rescheduling, setRescheduling] = React.useState(false)
  const [rescheduleAt, setRescheduleAt] = React.useState('')
  const [rescheduleError, setRescheduleError] = React.useState<string | null>(null)
  const [draftPreview, setDraftPreview] = React.useState<string | null>(null)
  const [previewLoading, setPreviewLoading] = React.useState(false)
  const [editing, setEditing] = React.useState(false)
  const [editTitle, setEditTitle] = React.useState(task.title)
  const [editText, setEditText] = React.useState('')
  const [editError, setEditError] = React.useState<string | null>(null)
  const [saving, setSaving] = React.useState(false)
  const targets = task.targets ?? []
  const platforms = task.platforms ?? []
  const editTextEnabled = task.format === 'md' || task.format === 'html' || !task.format
  // 草稿展开时拉一次详情,让确认前能看到正文;展开详情组件仅在展开时挂载。
  React.useEffect(() => {
    if (task.status !== 'draft' || !task.taskId) return
    let cancelled = false
    setPreviewLoading(true)
    void fetchApi<DraftDetail>(`/api/publish/tasks/${task.taskId}`)
      .then((r) => {
        if (cancelled || !r.success) return
        const text = r.data?.content?.text?.trim()
        const file = r.data?.content?.file_path
        setDraftPreview(text || (file ? `文件: ${file}` : null))
        setEditTitle(r.data?.title?.trim() || task.title)
        setEditText(text ?? '')
      })
      .catch(() => {
        if (!cancelled) setDraftPreview(null)
      })
      .finally(() => {
        if (!cancelled) setPreviewLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [task.status, task.taskId, task.title])

  // 2026-08-17:有真实单平台结果(platforms)时优先用它统计/渲染,否则回退 targets
  const usePlatforms = platforms.length > 0
  const completed = usePlatforms
    ? platforms.filter((p) => p.success).length
    : targets.filter((tg) => TERMINAL_STATUSES.has(tg.status ?? '')).length
  const failed = usePlatforms
    ? platforms.filter((p) => !p.success).length
    : targets.filter((tg) => tg.status === 'failed').length
  const total = usePlatforms ? platforms.length : targets.length
  const running = task.status === 'running' || task.status === 'pending'
  const canCancel =
    task.status === 'running' || task.status === 'pending' || task.status === 'scheduled'
  const canReschedule = task.status === 'scheduled' || task.status === 'pending'
  const canRetry = task.status === 'failed' || task.status === 'partial'
  const canConfirm = task.status === 'draft'

  async function handleAction(action: 'cancel' | 'retry') {
    if (!task.taskId) return
    if (action === 'cancel') {
      const ok = await confirm({
        title: t('history.cancel'),
        description: t('history.cancelPrompt'),
        variant: 'destructive',
      })
      if (!ok) return
    }
    setActing(action)
    const label = action === 'cancel' ? t('history.cancel') : t('history.retry')
    try {
      const r = await fetchApi<unknown>(`/api/publish/tasks/${task.taskId}/${action}`, {
        method: 'POST',
      })
      if (!r.success) {
        toast.error(r.error || label)
        return
      }
      toast.success(action === 'cancel' ? t('history.cancelled') : label)
      onChanged?.()
    } catch (e) {
      toast.error(toUserFriendlyMessage(e))
    } finally {
      setActing(null)
    }
  }

  async function handleConfirm() {
    if (!task.taskId) return
    const built = buildConfirmBody({ mode: confirmMode, localDateTime: confirmAt })
    if (!built.ok) {
      setConfirmError(
        built.errorCode === 'MISSING_TIME'
          ? t('history.confirmTimeRequired')
          : built.errorCode === 'INVALID_TIME'
            ? t('history.confirmTimeInvalid')
            : t('history.confirmTimePast'),
      )
      return
    }
    setConfirmError(null)
    const prompt =
      confirmMode === 'later'
        ? t('history.confirmLaterPrompt', { time: confirmAt.replace('T', ' ') })
        : t('history.confirmPrompt')
    const ok = await confirm({
      title: t('history.confirm'),
      description: prompt,
    })
    if (!ok) return

    setActing('confirm')
    try {
      const r = await fetchApi<unknown>(`/api/publish/tasks/${task.taskId}/confirm`, {
        method: 'POST',
        body: JSON.stringify(built.body),
      })
      if (!r.success) {
        toast.error(r.error || t('history.confirm'))
        return
      }
      toast.success(
        confirmMode === 'later' ? t('history.confirmScheduled') : t('history.confirmed'),
      )
      onChanged?.()
    } catch (e) {
      toast.error(toUserFriendlyMessage(e))
    } finally {
      setActing(null)
    }
  }

  function openReschedule() {
    const base = task.scheduledAt
      ? new Date(task.scheduledAt)
      : new Date(Date.now() + 60 * 60 * 1000)
    setRescheduleAt(toLocalDateTimeInputValue(base))
    setRescheduleError(null)
    setRescheduling(true)
  }

  async function handleReschedule() {
    if (!task.taskId) return
    const built = buildConfirmBody({ mode: 'later', localDateTime: rescheduleAt })
    if (!built.ok) {
      setRescheduleError(
        built.errorCode === 'MISSING_TIME'
          ? t('history.confirmTimeRequired')
          : built.errorCode === 'INVALID_TIME'
            ? t('history.confirmTimeInvalid')
            : t('history.confirmTimePast'),
      )
      return
    }
    setRescheduleError(null)
    setActing('reschedule')
    try {
      const r = await fetchApi<unknown>(`/api/publish/tasks/${task.taskId}/reschedule`, {
        method: 'POST',
        body: JSON.stringify(built.body),
      })
      if (!r.success) {
        setRescheduleError(r.error || t('history.confirmTimeInvalid'))
        return
      }
      toast.success(t('history.rescheduled', { time: rescheduleAt.replace('T', ' ') }))
      setRescheduling(false)
      onChanged?.()
    } catch (e) {
      setRescheduleError(toUserFriendlyMessage(e))
    } finally {
      setActing(null)
    }
  }

  async function handleSaveDraft() {
    if (!task.taskId || saving) return
    const nextTitle = editTitle.trim()
    if (!nextTitle) {
      setEditError(t('history.titleRequired'))
      return
    }
    setSaving(true)
    setEditError(null)
    try {
      const payload: { title: string; text?: string } = { title: nextTitle }
      if (editTextEnabled) payload.text = editText
      const r = await fetchApi<unknown>(`/api/publish/tasks/${task.taskId}/draft`, {
        method: 'PATCH',
        body: JSON.stringify(payload),
      })
      if (!r.success) {
        setEditError(r.error || t('history.saveFailed'))
        return
      }
      if (editTextEnabled) setDraftPreview(editText.trim() || null)
      setEditTitle(nextTitle)
      setEditing(false)
      toast.success(t('history.saved'))
      onChanged?.()
    } catch (e) {
      setEditError(toUserFriendlyMessage(e))
    } finally {
      setSaving(false)
    }
  }

  return (
    <>
      <div className="mt-3 space-y-2 rounded-md bg-muted-soft p-3 text-label">
        {total > 0 && (
          <>
            <TaskProgressBar
              completed={completed}
              total={total}
              failed={failed}
              running={running}
            />
            <div className="space-y-1">
              {usePlatforms
                ? platforms.map((p, i) => (
                    <div key={`${p.platform}-${i}`} className="flex flex-wrap items-center gap-2">
                      <span className="font-medium">
                        {t(PLATFORM_KEY[p.platform] ?? 'platforms.unknown')}
                      </span>
                      <span
                        className={cn(
                          'rounded px-1.5 py-0.5 text-size-badge',
                          p.success ? STATUS_STYLE.success : STATUS_STYLE.failed,
                        )}
                      >
                        {p.success ? STATUS_LABEL.success : STATUS_LABEL.failed}
                      </span>
                      {p.durationMs !== undefined && p.durationMs !== null && (
                        <span className="text-muted-foreground">{fmtDuration(p.durationMs)}</span>
                      )}
                      {p.publishedUrl && (
                        <a
                          href={p.publishedUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-0.5 text-primary hover:underline"
                        >
                          <ExternalLink className="h-3 w-3" />
                          {t('history.openUrl')}
                        </a>
                      )}
                      {p.errorMessage && (
                        <span className="text-rose-600 dark:text-rose-400">{p.errorMessage}</span>
                      )}
                    </div>
                  ))
                : targets.map((tg, i) => (
                    <div
                      key={`${tg.accountId ?? tg.platform}-${i}`}
                      className="flex flex-wrap items-center gap-2"
                    >
                      <span className="font-medium">
                        {t(PLATFORM_KEY[tg.platform] ?? 'platforms.unknown')}
                      </span>
                      <span
                        className={cn(
                          'rounded px-1.5 py-0.5 text-size-badge',
                          STATUS_STYLE[tg.status ?? 'pending'] ?? STATUS_STYLE.pending,
                        )}
                      >
                        {STATUS_LABEL[tg.status ?? 'pending'] ?? tg.status}
                      </span>
                      {tg.durationMs !== undefined && tg.durationMs !== null && (
                        <span className="text-muted-foreground">{fmtDuration(tg.durationMs)}</span>
                      )}
                      {tg.url && (
                        <a
                          href={tg.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-0.5 text-primary hover:underline"
                        >
                          <ExternalLink className="h-3 w-3" />
                          {t('history.openUrl')}
                        </a>
                      )}
                      {tg.error && (
                        <span className="text-rose-600 dark:text-rose-400">{tg.error}</span>
                      )}
                    </div>
                  ))}
            </div>
          </>
        )}
        {task.status === 'draft' && (
          <div className="space-y-1">
            <div className="text-muted-foreground">{t('history.draftPreview')}</div>
            {previewLoading ? (
              <Loading iconOnly size="md" className="h-3 w-3 text-muted-foreground" />
            ) : (
              <pre className="thin-scroll max-h-40 overflow-auto whitespace-pre-wrap rounded-md bg-background p-2 text-size-badge">
                {draftPreview || t('history.draftNoText')}
              </pre>
            )}
          </div>
        )}
        {task.status === 'draft' && editing && (
          <div className="space-y-2 rounded-md bg-background p-3">
            <label
              className="block text-label text-muted-foreground"
              htmlFor={`draft-title-${task.id}`}
            >
              {t('history.editTitle')}
            </label>
            <Input
              id={`draft-title-${task.id}`}
              value={editTitle}
              maxLength={500}
              disabled={saving}
              onChange={(e) => setEditTitle(e.target.value)}
            />
            {editTextEnabled ? (
              <>
                <label
                  className="block text-label text-muted-foreground"
                  htmlFor={`draft-text-${task.id}`}
                >
                  {t('history.editText')}
                </label>
                <Textarea
                  id={`draft-text-${task.id}`}
                  value={editText}
                  disabled={saving}
                  rows={5}
                  onChange={(e) => setEditText(e.target.value)}
                  className="thin-scroll flex w-full rounded-md border border-line-container bg-transparent px-3 py-2 text-body shadow-elevation-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-line-focus"
                />
              </>
            ) : (
              <p className="text-label text-muted-foreground">{t('history.fileEditHint')}</p>
            )}
            {editError && (
              <p role="alert" className="text-label text-rose-600 dark:text-rose-400">
                {editError}
              </p>
            )}
            <div className="flex items-center gap-2">
              <Button size="sm" disabled={saving} onClick={() => void handleSaveDraft()}>
                {saving ? <Loading iconOnly size="md" className="h-3 w-3" /> : null}
                {saving ? t('history.saving') : t('history.saveDraft')}
              </Button>
              <Button
                size="sm"
                variant="outline"
                disabled={saving}
                onClick={() => {
                  setEditing(false)
                  setEditError(null)
                }}
              >
                {t('history.cancelEdit')}
              </Button>
            </div>
          </div>
        )}
        {task.error && (
          <pre className="thin-scroll max-h-32 overflow-auto rounded-md bg-rose-50 p-2 text-size-badge text-rose-700 dark:bg-danger-tint dark:text-rose-300">
            {task.error}
          </pre>
        )}
        {canReschedule && rescheduling && (
          <div className="space-y-2 rounded-md bg-background p-3">
            <label className="flex flex-wrap items-center gap-2" htmlFor={`reschedule-${task.id}`}>
              <span className="text-label text-muted-foreground">{t('history.rescheduleAt')}</span>
              <Input
                id={`reschedule-${task.id}`}
                type="datetime-local"
                value={rescheduleAt}
                min={toLocalDateTimeInputValue(new Date(Date.now() + 60_000))}
                disabled={acting === 'reschedule'}
                onChange={(e) => {
                  setRescheduleAt(e.target.value)
                  setRescheduleError(null)
                }}
                className="rounded-md border border-line-container bg-transparent px-2 py-1 text-body h-auto w-auto focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-line-focus"
              />
            </label>
            {rescheduleError && (
              <p role="alert" className="text-label text-rose-600 dark:text-rose-400">
                {rescheduleError}
              </p>
            )}
            <div className="flex items-center gap-2">
              <Button
                size="sm"
                disabled={!task.taskId || acting !== null}
                onClick={() => void handleReschedule()}
              >
                {acting === 'reschedule' ? <Loading iconOnly size="md" className="h-3 w-3" /> : null}
                {t('history.rescheduleSave')}
              </Button>
              <Button
                size="sm"
                variant="tertiary"
                disabled={acting !== null}
                onClick={() => {
                  setRescheduling(false)
                  setRescheduleError(null)
                }}
              >
                {t('history.cancelEdit')}
              </Button>
            </div>
          </div>
        )}
        {canConfirm && !editing && (
          <div className="space-y-2 rounded-md bg-background p-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-muted-foreground">{t('history.confirmWhen')}</span>
              <SelectableChip
                size="sm"
                className="px-2 py-1"
                selected={confirmMode === 'now'}
                onClick={() => {
                  setConfirmMode('now')
                  setConfirmError(null)
                }}
              >
                {t('history.confirmNow')}
              </SelectableChip>
              <SelectableChip
                size="sm"
                className="px-2 py-1"
                selected={confirmMode === 'later'}
                onClick={() => {
                  setConfirmMode('later')
                  setConfirmError(null)
                }}
              >
                {t('history.confirmLater')}
              </SelectableChip>
              {confirmMode === 'later' && (
                <label className="flex flex-wrap items-center gap-2">
                  <span className="text-muted-foreground">{t('history.confirmAt')}</span>
                  <Input
                    type="datetime-local"
                    value={confirmAt}
                    min={toLocalDateTimeInputValue(new Date(Date.now() + 60_000))}
                    onChange={(e) => {
                      setConfirmAt(e.target.value)
                      setConfirmError(null)
                    }}
                    className="rounded-md border border-line-container bg-transparent px-2 py-1 text-body h-auto w-auto focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-line-focus"
                  />
                </label>
              )}
            </div>
            {confirmError && (
              <p role="alert" className="text-label text-rose-600 dark:text-rose-400">
                {confirmError}
              </p>
            )}
          </div>
        )}
        {(canCancel || canRetry || canConfirm || canReschedule) && (
          <div className="flex items-center gap-2 pt-1">
            {canConfirm && !editing && (
              <Button
                size="sm"
                variant="outline"
                disabled={!task.taskId || acting !== null || saving}
                onClick={() => {
                  setEditing(true)
                  setEditError(null)
                }}
              >
                {t('history.editDraft')}
              </Button>
            )}
            {canConfirm && (
              <Button
                size="sm"
                disabled={!task.taskId || acting !== null}
                onClick={() => void handleConfirm()}
              >
                {acting === 'confirm' ? (
                  <Loading iconOnly size="md" className="h-3 w-3" />
                ) : (
                  <Loading iconOnly size="md" className="h-3 w-3 opacity-0" />
                )}
                {confirmMode === 'later' ? t('history.confirmLater') : t('history.confirm')}
              </Button>
            )}
            {canReschedule && !rescheduling && (
              <Button
                size="sm"
                variant="outline"
                disabled={!task.taskId || acting !== null}
                onClick={openReschedule}
              >
                {t('history.reschedule')}
              </Button>
            )}
            {canCancel && (
              <Button
                size="sm"
                variant="outline"
                disabled={!task.taskId || acting !== null}
                onClick={() => void handleAction('cancel')}
              >
                {acting === 'cancel' ? (
                  <Loading iconOnly size="md" className="h-3 w-3" />
                ) : (
                  <Loading iconOnly size="md" className="h-3 w-3 opacity-0" />
                )}
                {t('history.cancel')}
              </Button>
            )}
            {canRetry && (
              <Button
                size="sm"
                variant="outline"
                disabled={!task.taskId || acting !== null}
                onClick={() => void handleAction('retry')}
              >
                {acting === 'retry' ? (
                  <Loading iconOnly size="md" className="h-3 w-3" />
                ) : (
                  <Loading iconOnly size="md" className="h-3 w-3 opacity-0" />
                )}
                {t('history.retry')}
              </Button>
            )}
          </div>
        )}
      </div>
      <ConfirmDialogRenderer />
    </>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
