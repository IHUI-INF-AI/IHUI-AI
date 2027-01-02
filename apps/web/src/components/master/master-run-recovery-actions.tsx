// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

/**
 * 失败任务三选一按钮组（原样重试 / 换人重跑 / 改要求；2026-12-27 抽公共，2027-01-01 Y1-Q2-04 统一改要求）。
 *
 * 对话内任务坞（MasterSessionTaskRow，悬浮窗同源）与驾驶舱动态栏「最近运行」
 * （MasterPulseRecentRuns）摆同一组按钮、同一份文案键（masterSessionTasks.retry / reassign / modify）；
 * 直接模式（传入 runId）：原样重试 / 换人重跑直接 POST `/api/master/runs/{id}/retry`，
 * 成功后回调宿主刷新列表；「改要求」与未传 runId 的旧调用仍走 followup 交给总管。
 */

import { useState } from 'react'
import { Button, Input } from '@ihui/ui-react'
import { retryMasterRun } from './master-run-control'

/** 与 RunFollowupKind 里三种恢复动作同口径（复盘 recap 不进这排按钮）。 */
export type MasterRunRecoveryKind = 'retry' | 'reassign' | 'modify'

export interface MasterRunRecoveryLabels {
  retry: string
  reassign: string
  modify: string
  modifyPlaceholder: string
  modifySubmit: string
  modifyCancel: string
  retrying?: string
  retrySuccess?: string
  retryFailed?: string
  reassignPlaceholder?: string
  reassignSubmit?: string
  reassignCancel?: string
}

// 与任务坞里原三枚按钮逐字同款：改样式只改这一处，两处入口不再各写一份。
const RECOVERY_BUTTON_CLASS =
  'inline-flex items-center gap-0.5 rounded-md border border-line-container text-size-badge leading-none text-master-ink-subtle transition-colors hover:bg-master-soft-2'

export function MasterRunRecoveryActions({
  initialGoal = '',
  labels,
  onFollowup,
  runId,
  onRetried,
  describeRetryError,
}: {
  /** 「改要求」编辑器的初始内容（原任务目标）。 */
  initialGoal?: string
  /** 由宿主按各自词表传入，避免组件依赖 next-intl 上下文（Web 任务卡用紧凑词表）。 */
  labels: MasterRunRecoveryLabels
  onFollowup: (kind: MasterRunRecoveryKind, revisedGoal?: string) => void
  /** 传入后原样重试 / 换人重跑直接调控制面，不再只预填总管输入框。 */
  runId?: string
  onRetried?: () => void | Promise<void>
  describeRetryError?: (error: unknown) => string
}) {
  const t = (key: keyof MasterRunRecoveryLabels) => labels[key] ?? ''
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState(initialGoal)
  const [reassigning, setReassigning] = useState(false)
  const [reassignTo, setReassignTo] = useState('')
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState('')
  const [errorText, setErrorText] = useState('')

  const openModify = () => {
    setDraft(initialGoal)
    setEditing(true)
  }

  const submitModify = () => {
    const revised = draft.trim()
    if (!revised) return
    onFollowup('modify', revised)
    setEditing(false)
  }

  const executeRetry = async (reassignTarget?: string) => {
    if (!runId || busy) return
    setBusy(true)
    setNotice('')
    setErrorText('')
    try {
      await retryMasterRun(runId, reassignTarget)
      setReassigning(false)
      setReassignTo('')
      setNotice(t('retrySuccess') || '已重新派出')
      try {
        await onRetried?.()
      } catch {
        // 重试请求已经成功；宿主刷新失败只影响列表刷新，不能倒过来误报“重试失败”。
      }
    } catch (error) {
      setErrorText(describeRetryError?.(error) || t('retryFailed') || '重试失败')
    } finally {
      setBusy(false)
    }
  }

  const clickRetry = () => {
    if (runId) {
      void executeRetry()
      return
    }
    onFollowup('retry')
  }

  const clickReassign = () => {
    if (!runId) {
      onFollowup('reassign')
      return
    }
    setErrorText('')
    setNotice('')
    setReassigning((value) => !value)
  }

  const submitReassign = () => {
    const target = reassignTo.trim()
    if (!target) return
    void executeRetry(target)
  }

  return (
    <>
      <Button
        variant="outline"
        padX="1.5"
        padY="0.5"
        type="button"
        data-testid="master-recovery-retry"
        disabled={busy}
        onClick={clickRetry}
        className={RECOVERY_BUTTON_CLASS}
      >
        {busy && runId ? t('retrying') || t('retry') : t('retry')}
      </Button>
      <Button
        variant="outline"
        padX="1.5"
        padY="0.5"
        type="button"
        data-testid="master-recovery-reassign"
        disabled={busy}
        aria-expanded={reassigning}
        onClick={clickReassign}
        className={RECOVERY_BUTTON_CLASS}
      >
        {t('reassign')}
      </Button>
      <Button
        variant="outline"
        padX="1.5"
        padY="0.5"
        type="button"
        data-testid="master-recovery-modify"
        aria-expanded={editing}
        onClick={openModify}
        className={RECOVERY_BUTTON_CLASS}
      >
        {t('modify')}
      </Button>
      {reassigning && runId ? (
        <form
          className="flex w-full items-center gap-1 pt-1"
          onSubmit={(event) => {
            event.preventDefault()
            submitReassign()
          }}
        >
          <Input
            value={reassignTo}
            onChange={(event) => setReassignTo(event.target.value)}
            disabled={busy}
            placeholder={t('reassignPlaceholder') || '填写接手智能体名称或 ID'}
            aria-label={t('reassignPlaceholder') || '接手智能体'}
            data-testid="master-recovery-reassign-input"
            className="min-w-0 flex-1"
          />
          <Button
            variant="outline"
            padX="1.5"
            padY="0.5"
            type="submit"
            disabled={busy || reassignTo.trim() === ''}
            data-testid="master-recovery-reassign-submit"
            className={RECOVERY_BUTTON_CLASS}
          >
            {t('reassignSubmit') || '换人重跑'}
          </Button>
          <Button
            variant="outline"
            padX="1.5"
            padY="0.5"
            type="button"
            data-testid="master-recovery-reassign-cancel"
            disabled={busy}
            onClick={() => {
              setReassigning(false)
              setReassignTo('')
            }}
            className={RECOVERY_BUTTON_CLASS}
          >
            {t('reassignCancel') || '取消'}
          </Button>
        </form>
      ) : null}
      {notice ? (
        <span
          role="status"
          data-testid="master-recovery-notice"
          className="text-size-badge text-master-ink-muted"
        >
          {notice}
        </span>
      ) : null}
      {errorText ? (
        <span
          role="alert"
          data-testid="master-recovery-error"
          className="text-size-badge text-master-red"
        >
          {errorText}
        </span>
      ) : null}
      {editing ? (
        <form
          className="flex w-full items-center gap-1 pt-1"
          onSubmit={(event) => {
            event.preventDefault()
            submitModify()
          }}
        >
          <Input
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            placeholder={t('modifyPlaceholder')}
            aria-label={t('modifyPlaceholder')}
            data-testid="master-recovery-modify-input"
            className="min-w-0 flex-1"
          />
          <Button
            variant="outline"
            padX="1.5"
            padY="0.5"
            type="submit"
            disabled={draft.trim() === ''}
            data-testid="master-recovery-modify-submit"
            className={RECOVERY_BUTTON_CLASS}
          >
            {t('modifySubmit')}
          </Button>
          <Button
            variant="outline"
            padX="1.5"
            padY="0.5"
            type="button"
            data-testid="master-recovery-modify-cancel"
            onClick={() => setEditing(false)}
            className={RECOVERY_BUTTON_CLASS}
          >
            {t('modifyCancel')}
          </Button>
        </form>
      ) : null}
    </>
  )
}
