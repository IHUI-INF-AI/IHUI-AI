// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
'use client'

import { useTranslations } from 'next-intl'
import { PauseCircle, PlayCircle } from 'lucide-react'
import { Button } from '@ihui/ui-react'

import type { CreatedAgentsCtx } from './created-agents-data'

/** 批量启停勾选条（2026-12-14）：只对注册表定义生效，成功项摘勾、失败项保留。 */
export function UnifiedBulkBar({
  pickedIds,
  pickedActiveCount,
  pickedStoppedCount,
  ctx,
  onClear,
}: {
  pickedIds: string[]
  pickedActiveCount: number
  pickedStoppedCount: number
  ctx: CreatedAgentsCtx
  onClear: () => void
}) {
  const t = useTranslations('createdAgentsAll')
  const pickedCount = pickedIds.length
  if (pickedCount === 0) return null
  const activeIds = pickedIds.filter((id) => ctx.defById.get(id)?.status === 'active')
  const stoppedIds = pickedIds.filter((id) => {
    const def = ctx.defById.get(id)
    return Boolean(def) && def?.status !== 'active'
  })
  return (
    <div className="mb-3 flex flex-wrap items-center gap-x-2 gap-y-1.5 rounded-md bg-master-soft px-3 py-2">
      <span className="text-size-label font-semibold text-master-ink">
        {t('picked', { count: pickedCount })}
      </span>
      <span className="text-size-caption text-master-ink-subtle">{t('pickedHint')}</span>
      <div className="ml-auto flex items-center gap-1.5">
        {pickedStoppedCount > 0 && (
          <Button
            variant="ghost"
            size="2xs"
            disabled={ctx.bulkBusy}
            onClick={() => void ctx.bulkApplyByIds(stoppedIds, 'enable')}
            className="px-1.5 text-size-caption"
          >
            <PlayCircle className="h-3 w-3" aria-hidden />
            {t('enableAll', { count: pickedStoppedCount })}
          </Button>
        )}
        {pickedActiveCount > 0 && (
          <Button
            variant="ghost"
            size="2xs"
            disabled={ctx.bulkBusy}
            onClick={() => void ctx.bulkApplyByIds(activeIds, 'disable')}
            className="px-1.5 text-size-caption"
          >
            <PauseCircle className="h-3 w-3" aria-hidden />
            {t('disableAll', { count: pickedActiveCount })}
          </Button>
        )}
        <Button
          variant="ghost"
          size="2xs"
          disabled={ctx.bulkBusy}
          onClick={onClear}
          className="px-1.5 text-size-caption text-master-ink-subtle"
        >
          {ctx.bulkBusy
            ? t('processing', { done: ctx.bulkDone, total: pickedCount })
            : t('clearPick')}
        </Button>
      </div>
    </div>
  )
}
