// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

/**
 * 变现面板 · 第①步「挑一份卖得动的产出」（2026-12-18 从 MasterMonetizeBoard.tsx 拆出）。
 */

import { useTranslations } from 'next-intl'
import { ChevronRight, FileText } from 'lucide-react'

import type { ArtifactSummary, LoadState } from '@ihui/shared/master'
import { Button } from '@ihui/ui-react'
import { cn } from '@/lib/utils'

export function MasterMonetizeArtifactStep({
  artifacts,
  artifactItems,
  focusIndex,
  onPin,
  onOpenArtifacts,
}: {
  artifacts: LoadState<ArtifactSummary>
  artifactItems: ArtifactSummary['items']
  focusIndex: number
  onPin: (index: number) => void
  onOpenArtifacts: () => void
}) {
  const t = useTranslations('masterMonetize')
  return (
    <li className="rounded-lg border border-line-divider bg-master-surface px-3 py-2.5">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <h3 className="text-size-label font-medium text-master-ink">{t('artifactTitle')}</h3>
          <p className="mt-0.5 text-size-badge leading-4 text-master-ink-subtle">
            {t('artifactSubtitle')}
            {artifactItems.length > 1
              ? t('artifactSubtitleHint')
              : ''}
          </p>
        </div>
        <Button
          variant="ghost"
          size="xs"
          onClick={onOpenArtifacts}
          aria-label={t('openArtifactsAria')}
          className="shrink-0 gap-1 px-2 text-size-caption text-master-ink-muted hover:bg-master-soft hover:text-master-ink"
        >
          {t('openArtifacts')}
          <ChevronRight className="h-3 w-3" aria-hidden />
        </Button>
      </div>
      {artifacts.status === 'ok' && artifactItems.length > 0 ? (
        <ul className="mt-1.5 space-y-1" aria-label={t('recentArtifactsAria')}>
          {artifactItems.map((item, index) => {
            const focused = index === focusIndex
            return (
              <li key={`${item.name}-${index}`}>
                <Button
                  variant="ghost"
                  size="2xs"
                  type="button"
                  onClick={() => onPin(index)}
                  aria-pressed={focused}
                  aria-label={t('pinAria', { name: item.name })}
                  className={cn(
                    'w-full justify-between gap-2 rounded-md px-2 py-1 hover:bg-master-surface',
                    focused ? 'bg-master-surface' : 'bg-master-soft',
                  )}
                >
                  <span className="inline-flex min-w-0 items-center gap-1">
                    <FileText className="h-3 w-3 shrink-0 text-master-ink-faint" aria-hidden />
                    <span className="truncate text-size-badge text-master-ink">{item.name}</span>
                    {focused ? (
                      <span className="inline-flex shrink-0 items-center rounded-md bg-master-green-soft px-1.5 py-0.5 text-size-badge leading-none text-master-green">
                        {t('pinnedBadge')}
                      </span>
                    ) : null}
                  </span>
                  <span className="shrink-0 text-size-badge tabular-nums text-master-ink-faint">
                    {item.createdAt ? item.createdAt.slice(0, 10) : ''}
                  </span>
                </Button>
              </li>
            )
          })}
        </ul>
      ) : null}
    </li>
  )
}