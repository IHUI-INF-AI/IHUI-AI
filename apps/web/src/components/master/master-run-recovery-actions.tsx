// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

/**
 * 失败任务三选一按钮组（原样重试 / 换人重跑 / 我接手；2026-12-27 抽公共）。
 *
 * 对话内任务坞（MasterSessionTaskRow）与驾驶舱动态栏「最近运行」（MasterPulseRecentRuns）
 * 摆同一组按钮、同一份文案键（masterSessionTasks.retry / reassign / takeover）；
 * 点哪一枚都由调用方走同一条路：buildRunFollowupText 生成那句人话，交给总管队列去办。
 */

import { useTranslations } from 'next-intl'
import { Button } from '@ihui/ui-react'

/** 与 RunFollowupKind 里三种恢复动作同口径（复盘 recap 不进这排按钮）。 */
export type MasterRunRecoveryKind = 'retry' | 'reassign' | 'takeover'

// 与任务坞里原三枚按钮逐字同款：改样式只改这一处，两处入口不再各写一份。
const RECOVERY_BUTTON_CLASS =
  'inline-flex items-center gap-0.5 rounded-md border border-line-container text-size-badge leading-none text-master-ink-subtle transition-colors hover:bg-master-soft-2'

export function MasterRunRecoveryActions({
  onFollowup,
}: {
  onFollowup: (kind: MasterRunRecoveryKind) => void
}) {
  const t = useTranslations('masterSessionTasks')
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
        onClick={() => onFollowup('takeover')}
        padX="1.5"
        padY="0.5"
        className={RECOVERY_BUTTON_CLASS}
      >
        {t('takeover')}
      </Button>
    </>
  )
}
