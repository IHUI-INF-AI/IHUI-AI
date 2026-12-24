// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

/**
 * 变现面板 · 第②步「让总管写变现方案」（2026-12-18 从 MasterMonetizeBoard.tsx 拆出）。
 */

import { useTranslations } from 'next-intl'
import { Loader2, Sparkles } from 'lucide-react'

import type { DraftState, ListingDraft } from '@ihui/shared/master'
import { Button } from '@ihui/ui-react'
import { MasterMonetizeDraftCard } from './MasterMonetizeDraftCard'

export function MasterMonetizeDraftStep({
  draftState,
  focusName,
  onGenerate,
  onCopy,
}: {
  draftState: DraftState
  focusName: string
  onGenerate: () => void
  onCopy: (draft: ListingDraft) => void
}) {
  const t = useTranslations('masterMonetize')
  return (
    <li className="rounded-lg border border-line-divider bg-master-surface px-3 py-2.5">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <h3 className="text-size-label font-medium text-master-ink">{t('draftStepTitle')}</h3>
          <p className="mt-0.5 text-size-badge leading-4 text-master-ink-subtle">
            {t('draftStepDesc')}
          </p>
          {focusName ? (
            <p className="mt-0.5 text-size-badge leading-4 text-master-ink-faint">
              {t('focusNameNote', { name: focusName })}
            </p>
          ) : null}
        </div>
        <Button
          variant="ghost"
          size="xs"
          disabled={draftState.status === 'loading'}
          onClick={onGenerate}
          aria-label={t('generateAria')}
          className="shrink-0 gap-1 px-2 text-size-caption text-master-ink-muted hover:bg-master-soft hover:text-master-ink"
        >
          {draftState.status === 'loading' ? (
            <Loader2 className="h-3 w-3 animate-spin" aria-hidden />
          ) : (
            <Sparkles className="h-3 w-3" aria-hidden />
          )}
          {draftState.status === 'loading' ? t('generating') : t('generateBtn')}
        </Button>
      </div>

      {draftState.status === 'empty' || draftState.status === 'error' ? (
        <p className="mt-1.5 text-size-badge leading-4 text-master-gold" role="status">
          {draftState.status === 'empty'
            ? t('draftEmpty')
            : t('draftError')}
        </p>
      ) : null}

      {draftState.status === 'ok' ? (
        <MasterMonetizeDraftCard draft={draftState.data} onCopy={onCopy} />
      ) : null}
    </li>
  )
}