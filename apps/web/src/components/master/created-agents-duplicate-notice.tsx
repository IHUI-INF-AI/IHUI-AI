// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

/**
 * 同名智能体整理提示（2026-12-24）：
 *
 * 只在「在用的」且未搜索时出现；不复用在别处的选择态，直接走已有批量条：
 * 点「选中多余的 N 个」→ 现有批量条亮起 → 由人决定批量停用，不自动替用户做破坏性动作。
 * 删除永远逐个走审批（预检 → 审批单 → 批准），这里不提供批量删除。
 */
import { Copy } from 'lucide-react'
import { useTranslations } from 'next-intl'

import { MasterButton } from './master-button'
import type { CreatedAgentsCtx } from './created-agents-data'
import { findDuplicateAgentSummary } from './created-agents-duplicates'

export function CreatedAgentsDuplicateNotice({ ctx }: { ctx: CreatedAgentsCtx }) {
  const t = useTranslations('createdAgents')
  if (ctx.view !== 'active' || ctx.keyword.trim()) return null

  const summary = findDuplicateAgentSummary(ctx.selectableDefinitions)
  if (summary.groupCount === 0 || summary.extraIds.length === 0) return null

  const selectedExtras = summary.extraIds.filter((id) => ctx.selected.has(id)).length
  const allSelected = selectedExtras === summary.extraIds.length

  return (
    <div
      data-testid="created-agents-duplicate-notice"
      className="mt-2.5 flex flex-wrap items-center gap-2 rounded-md bg-master-soft-2 px-3 py-2 text-size-caption text-master-ink-subtle"
    >
      <Copy className="h-3.5 w-3.5 shrink-0 text-master-ink-muted" aria-hidden />
      <span className="min-w-0 flex-1 basis-[200px] leading-5">
        <strong className="font-semibold text-master-ink">
          {t('duplicateTitle', { count: summary.groupCount })}
        </strong>
        <span aria-hidden className="mx-1 text-master-ink-faint">·</span>
        <span>{t('duplicateHint', { count: summary.extraIds.length })}</span>
      </span>
      <MasterButton
        data-testid="created-agents-duplicate-select"
        size="caption"
        type="button"
        disabled={allSelected}
        onClick={() => ctx.selectMany(summary.extraIds, true)}
      >
        {allSelected
          ? t('duplicateSelected', { count: summary.extraIds.length })
          : t('duplicateSelect', { count: summary.extraIds.length })}
      </MasterButton>
    </div>
  )
}