// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

/**
 * 失败任务三选一按钮组（原样重试 / 换人重跑 / 改要求；2026-12-27 抽公共，2027-01-01 Y1-Q2-04 统一改要求）。
 *
 * 对话内任务坞（MasterSessionTaskRow，悬浮窗同源）与驾驶舱动态栏「最近运行」
 * （MasterPulseRecentRuns）摆同一组按钮、同一份文案键（masterSessionTasks.retry / reassign / modify）；
 * 点哪一枚都由调用方走同一条路：buildRunFollowupText 生成那句人话，交给总管队列去办。
 * 「改要求」不另开弹窗：原地把原目标变成可编辑输入框，提交时把新要求一并交给总管。
 */

import { useState } from 'react'
import { Button, Input } from '@ihui/ui-react'

/** 与 RunFollowupKind 里三种恢复动作同口径（复盘 recap 不进这排按钮）。 */
export type MasterRunRecoveryKind = 'retry' | 'reassign' | 'modify'

export interface MasterRunRecoveryLabels {
  retry: string
  reassign: string
  modify: string
  modifyPlaceholder: string
  modifySubmit: string
  modifyCancel: string
}

// 与任务坞里原三枚按钮逐字同款：改样式只改这一处，两处入口不再各写一份。
const RECOVERY_BUTTON_CLASS =
  'inline-flex items-center gap-0.5 rounded-md border border-line-container text-size-badge leading-none text-master-ink-subtle transition-colors hover:bg-master-soft-2'

export function MasterRunRecoveryActions({
  initialGoal = '',
  labels,
  onFollowup,
}: {
  /** 「改要求」编辑器的初始内容（原任务目标）。 */
  initialGoal?: string
  /** 由宿主按各自词表传入，避免组件依赖 next-intl 上下文（Web 任务卡用紧凑词表）。 */
  labels: MasterRunRecoveryLabels
  onFollowup: (kind: MasterRunRecoveryKind, revisedGoal?: string) => void
}) {
  const t = (key: keyof MasterRunRecoveryLabels) => labels[key]
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState(initialGoal)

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

  return (
    <>
      <Button
        variant="outline"
        type="button"
        onClick={() => onFollowup('retry')}
        padX="1.5"
        padY="0.5"
        className={RECOVERY_BUTTON_CLASS}
      >
        {t('retry')}
      </Button>
      <Button
        variant="outline"
        type="button"
        onClick={() => onFollowup('reassign')}
        padX="1.5"
        padY="0.5"
        className={RECOVERY_BUTTON_CLASS}
      >
        {t('reassign')}
      </Button>
      <Button
        variant="outline"
        type="button"
        data-testid="master-recovery-modify"
        aria-expanded={editing}
        onClick={openModify}
        padX="1.5"
        padY="0.5"
        className={RECOVERY_BUTTON_CLASS}
      >
        {t('modify')}
      </Button>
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
            type="submit"
            disabled={draft.trim() === ''}
            data-testid="master-recovery-modify-submit"
            padX="1.5"
            padY="0.5"
            className={RECOVERY_BUTTON_CLASS}
          >
            {t('modifySubmit')}
          </Button>
          <Button
            variant="outline"
            type="button"
            data-testid="master-recovery-modify-cancel"
            onClick={() => setEditing(false)}
            padX="1.5"
            padY="0.5"
            className={RECOVERY_BUTTON_CLASS}
          >
            {t('modifyCancel')}
          </Button>
        </form>
      ) : null}
    </>
  )
}
