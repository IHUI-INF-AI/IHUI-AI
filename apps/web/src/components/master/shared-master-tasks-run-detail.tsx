// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/** Web「我的任务」· 任务详情弹层（2026-12-10 O76 第十四刀）：步骤明细与「控制这条任务」入口，从宿主原样抽出。 */
'use client'

import { useEffect, useRef, useState } from 'react'
import { Loader2, X } from 'lucide-react'
import { stripInternalIds, type MasterRunStep, type MasterRunView } from '@ihui/shared'

import { useMasterOverlayTrap } from './use-master-overlay-trap'
import { loadRunSteps } from './shared-master-tasks-store'
import { MasterButton } from './master-button'
import { MasterReviewFailureButton } from './master-review-failure-button'
import { useTranslations } from 'next-intl'
import { masterStatusLabelKey } from './master-run-label-keys'
import { agentDisplayName } from '@ihui/shared'
import { MasterRunErrorNotice } from './master-run-error'
import { MasterInlineNotice } from './master-inline-notice'
import { durationText, whenText } from './master-failure-brief'
import { Button } from '@ihui/ui-react'

/**
 * 这一层的栈身份（2026-12-14）。
 * 和「我的任务」那份 `RUN_DETAIL_OVERLAY_ID` 分开：两份弹层可能同时存在，
 * 共用一个 id 会让「关掉上面那份」把栈顶判给下一个同名项，Esc 就落到别人身上。
 */
export const SHARED_RUN_DETAIL_OVERLAY_ID = 'shared-run-detail'

export function RunDetailDialog({
  run,
  onClose,
  onControl,
}: {
  run: MasterRunView
  onClose: () => void
  onControl: (runId: string) => void
}) {
  const t = useTranslations('sharedTaskDetail')
  const statusT = useTranslations('masterRunLabels')
  const panelRef = useRef<HTMLDivElement>(null)
  // 只取加载失败文案这个稳定字符串进依赖：某些场景下 t 每次渲染都是新函数，
  // 直接依赖 t 会让「加载中 → 完成 → 再加载」无限循环（测试里直接卡死）。
  const stepsLoadFailedText = t('stepsLoadFailed')
  const [steps, setSteps] = useState<MasterRunStep[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    let alive = true
    setLoading(true)
    setError('')
    setSteps([])
    void loadRunSteps(run.id, stepsLoadFailedText).then((result) => {
      if (!alive) return
      setSteps(result.steps)
      setError(result.error ?? '')
      setLoading(false)
    })
    return () => {
      alive = false
    }
  }, [run.id, stepsLoadFailedText])

  // Esc 关闭（2026-12-14）：与「我的任务」那份同一口径 —— 此前只有那份能按 Esc 退，
  // 从共享任务视图打开的这一份按了没反应。
  // 2026-12-20：改走共享焦点陷阱，一次 Esc 只退这一层、Tab 圈在弹层内、关闭后焦点归还触发按钮。
  useMasterOverlayTrap(SHARED_RUN_DETAIL_OVERLAY_ID, panelRef, onClose)

  return (
    <div
      className="fixed inset-0 z-modal flex items-center justify-center bg-black/60 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="shared-run-detail-title"
    >
      <div
        ref={panelRef}
        className="max-h-[88vh] w-full max-w-lg overflow-y-auto rounded-lg bg-master-surface p-5 shadow-elevation-xl"
      >
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-size-caption text-master-ink-faint">{t('title')}</p>
            <h2
              id="shared-run-detail-title"
              className="mt-1 break-words text-size-subtitle font-semibold leading-7 text-master-ink"
            >
              {stripInternalIds(run.goal || run.definitionName)}
            </h2>
            <div className="mt-1.5 flex flex-wrap items-center gap-2 text-size-caption text-master-ink-subtle">
              <span className="rounded bg-master-soft-3 px-1.5 py-0.5 text-size-badge">
                {statusT(masterStatusLabelKey(run.status))}
              </span>
              <span>
                {agentDisplayName(run.metadata?.leadAgent || run.definitionName, t('executor'))}
              </span>
              <span>· {run.mode}</span>
            </div>
          </div>
          <Button
            size="icon-3xs"
            onClick={onClose}
            className="border border-line-container bg-master-surface text-master-ink-muted hover:bg-master-soft-2 hover:text-master-ink-muted"
            aria-label={t('closeAria')}
            variant="icon-muted"
          >
            <X className="h-4 w-4" />
          </Button>
        </div>

        <div className="mt-4 grid grid-cols-2 gap-x-4 gap-y-2 rounded-md px-3 py-2.5 text-size-caption">
          {/* 2026-12-15：时间不再印 ISO 原文（2026-12-14T04:44:54.414Z），
              与列表行同一套说法；「任务编号」那行裸 UUID 对用户没用，换成用时。 */}
          <span className="text-master-ink-faint">{t('created')}</span>
          <span className="text-right text-master-ink-muted">{whenText(run.createdAt)}</span>
          <span className="text-master-ink-faint">{t('ended')}</span>
          <span className="text-right text-master-ink-muted">
            {run.endedAt ? whenText(run.endedAt) : '—'}
          </span>
          <span className="text-master-ink-faint">{t('duration')}</span>
          <span className="text-right text-master-ink-muted">
            {durationText({ startedAt: run.startedAt, endedAt: run.endedAt }, t) || '—'}
          </span>
          <span className="text-master-ink-faint">{t('artifacts')}</span>
          <span className="text-right text-master-ink-muted">
            {t('artifactCount', { count: run.artifactCount })}
          </span>
        </div>

        {run.errorMessage && <MasterRunErrorNotice message={run.errorMessage} className="mt-3" />}

        {/* 与 Web 站内那一份同一出口：报错旁边就地给「让总管查原因」。 */}
        <MasterReviewFailureButton run={run} onDone={onClose} className="mt-1.5" />

        <div className="mt-4">
          <p className="text-size-label font-medium text-master-ink-muted">{t('detailsTitle')}</p>
          {loading ? (
            <p className="mt-2 flex items-center gap-1.5 text-size-caption text-master-ink-faint">
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
              {t('loading')}
            </p>
          ) : error ? (
            <MasterInlineNotice tone="error" className="mt-2">
              {error}
            </MasterInlineNotice>
          ) : steps.length === 0 ? (
            <p className="mt-2 text-size-caption text-master-ink-faint">{t('noSteps')}</p>
          ) : (
            <ul className="mt-2 space-y-1">
              {steps.map((step, index) => (
                <li
                  key={`${step.agent ?? 'step'}-${index}`}
                  className="flex items-center gap-2 rounded border border-line-divider bg-master-surface px-2 py-1 text-size-caption"
                >
                  <span className="min-w-0 flex-1 truncate text-master-ink-muted">
                    {step.agent || t('stepFallback', { index: index + 1 })}
                  </span>
                  <span className="text-master-ink-subtle">
                    {step.status ? statusT(masterStatusLabelKey(step.status)) : '—'}
                  </span>
                  {step.durationMs ? (
                    <span className="text-master-ink-faint">
                      {t('millis', { ms: step.durationMs })}
                    </span>
                  ) : null}
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="mt-5 flex flex-wrap justify-end gap-2">
          <MasterButton size="caption" type="button" onClick={onClose} className="h-7 px-3 py-0">
            {t('dismiss')}
          </MasterButton>
          <Button
            variant="bare"
            size="xs"
            type="button"
            onClick={() => onControl(run.id)}
            className=" inline-flex items-center gap-1.5 rounded-md bg-master-gold px-3 text-size-caption font-medium text-master-gold-foreground hover:bg-master-gold"
          >
            {t('control')}
          </Button>
        </div>
      </div>
    </div>
  )
}
