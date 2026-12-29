// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

/**
 * 总管记忆面板 · 三个二次确认弹层（2026-12-18 从 MasterMemoryPanel.tsx 拆出）。
 * 忘记单条 / 清掉评测来源记忆 / 清掉空话；props 与 `useMasterMemory()` 返回值同形，可直接展开传入。
 */

import { useTranslations } from 'next-intl'

import type { ForgetTarget } from './master-memory-model'
import { MasterMemoryConfirmDialog } from './master-memory-confirm-dialog'

export function MasterMemoryDialogs({
  forgetTarget,
  setForgetTarget,
  forgetBusy,
  forgetError,
  confirmForget,
  purgeOpen,
  setPurgeOpen,
  purgeBusy,
  purgeError,
  internalCount,
  confirmPurge,
  sweepOpen,
  setSweepOpen,
  sweepBusy,
  sweepError,
  noiseCount,
  confirmSweep,
}: {
  forgetTarget: ForgetTarget | null
  setForgetTarget: (next: ForgetTarget | null) => void
  forgetBusy: boolean
  forgetError: string | null
  confirmForget: () => void
  purgeOpen: boolean
  setPurgeOpen: (open: boolean) => void
  purgeBusy: boolean
  purgeError: string | null
  internalCount: number
  confirmPurge: () => void
  sweepOpen: boolean
  setSweepOpen: (open: boolean) => void
  sweepBusy: boolean
  sweepError: string | null
  noiseCount: number
  confirmSweep: () => void
}) {
  const t = useTranslations('masterMemory')
  return (
    <>
      {/* 忘记确认（不直接删：DELETE 后无回收站，二次确认防误触） */}
      {forgetTarget ? (
        <MasterMemoryConfirmDialog
          titleId="master-memory-forget-title"
          title={t('forgetTitle', { label: forgetTarget.group.label })}
          width="max-w-xs"
          confirmBusy={forgetBusy}
          busyText={t('forgetting')}
          confirmText={t('confirmForget')}
          error={forgetError}
          onCancel={() => setForgetTarget(null)}
          onConfirm={confirmForget}
        >
          <p className="mt-2 truncate rounded-lg bg-master-canvas px-2 py-1 text-caption text-master-ink-muted">
            {forgetTarget.item.text.slice(0, 60)}
          </p>
          <p className="mt-1 text-caption text-master-ink-subtle">{t('forgetIrreversible')}</p>
        </MasterMemoryConfirmDialog>
      ) : null}

      {/* 评测来源清理确认（只删跑分/自检条目，真记忆不动） */}
      {purgeOpen ? (
        <MasterMemoryConfirmDialog
          titleId="master-memory-purge-title"
          title={t('purgeTitle', { count: internalCount })}
          confirmBusy={purgeBusy}
          error={purgeError}
          onCancel={() => setPurgeOpen(false)}
          onConfirm={confirmPurge}
        >
          <p className="mt-2 text-caption leading-relaxed text-master-ink-muted">
            {t('purgeBody')}
          </p>
        </MasterMemoryConfirmDialog>
      ) : null}

      {/* 空话批量清理确认 */}
      {sweepOpen ? (
        <MasterMemoryConfirmDialog
          titleId="master-memory-sweep-title"
          title={t('sweepTitle', { count: noiseCount })}
          confirmBusy={sweepBusy}
          error={sweepError}
          onCancel={() => setSweepOpen(false)}
          onConfirm={confirmSweep}
        >
          <p className="mt-2 text-caption leading-relaxed text-master-ink-muted">
            {t('sweepBody')}
          </p>
        </MasterMemoryConfirmDialog>
      ) : null}
    </>
  )
}
