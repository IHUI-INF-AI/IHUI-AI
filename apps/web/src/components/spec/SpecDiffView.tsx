// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import type { SpecDiff, SpecDiffSection } from '@ihui/shared/spec/index'
import { useTranslations } from 'next-intl'
import { StatusPill } from '@ihui/ui-react'

interface SpecDiffViewProps {
  diff: SpecDiff | null
  loading?: boolean
}

function changeStyle(
  ct: SpecDiffSection['changeType'],
  translate: (key: string) => string,
): { label: string; cls: string } {
  switch (ct) {
    case 'added':
      return {
        label: translate('diffAdded'),
        cls: 'bg-emerald-50 text-emerald-700 border-l-2',
      }
    case 'removed':
      return {
        label: translate('diffRemoved'),
        cls: 'bg-rose-50 text-rose-700 border-l-2 border-line-danger',
      }
    case 'modified':
      return {
        label: translate('diffModified'),
        cls: 'bg-amber-50 text-amber-700 border-l-2',
      }
    case 'unchanged':
      return { label: translate('diffUnchanged'), cls: 'bg-slate-50 text-slate-500' }
  }
}

/** Spec Diff 可视化组件:按 sections 显示变更类型 */
export function SpecDiffView({ diff, loading }: SpecDiffViewProps) {
  const t = useTranslations('specUi')
  if (loading) {
    return (
      <div className="font-[weight:inherit] text-body text-muted-foreground">{t('generatingDiff')}</div>
    )
  }
  if (!diff) {
    return (
      <div className="font-[weight:inherit] text-body text-muted-foreground">
        {t('compareHint')}
      </div>
    )
  }

  const { summary } = diff

  return (
    <div className="space-y-3">
      <div className="font-[weight:inherit] flex flex-wrap gap-2 text-label">
        <StatusPill toneClassName="bg-emerald-100 text-emerald-700 font-normal whitespace-normal">
          {t('summaryAdded', { count: summary.added })}
        </StatusPill>
        <StatusPill toneClassName="bg-rose-100 text-rose-700 font-normal whitespace-normal">
          {t('summaryRemoved', { count: summary.removed })}
        </StatusPill>
        <StatusPill toneClassName="bg-amber-100 text-amber-700 font-normal whitespace-normal">
          {t('summaryModified', { count: summary.modified })}
        </StatusPill>
        <StatusPill toneClassName="bg-slate-100 text-slate-500 font-normal whitespace-normal">
          {t('summaryUnchanged', { count: summary.unchanged })}
        </StatusPill>
      </div>

      {diff.sections.map((section, i) => {
        const style = changeStyle(section.changeType, t)
        return (
          <div key={i} className={`rounded-md p-3 ${style.cls}`}>
            <div className="mb-1.5 flex items-center justify-between">
              <span className="text-body font-medium">{section.title}</span>
              <span className="font-[weight:inherit] text-label opacity-80">{style.label}</span>
            </div>
            {section.before !== undefined && (
              <pre className="font-[weight:inherit] mb-1 overflow-x-auto rounded bg-background p-2 text-label whitespace-pre-wrap break-words">
                <code>- {section.before}</code>
              </pre>
            )}
            {section.after !== undefined && (
              <pre className="font-[weight:inherit] overflow-x-auto rounded bg-background p-2 text-label whitespace-pre-wrap break-words">
                <code>+ {section.after}</code>
              </pre>
            )}
          </div>
        )
      })}
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠