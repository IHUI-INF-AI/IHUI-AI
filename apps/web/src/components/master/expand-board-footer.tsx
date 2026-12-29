// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

/**
 * 扩编面板 · 底部动作区（2026-12-18 从 MasterExpandBoard.tsx 拆出）。
 * 三件事：给刚建好的岗位派第一单、一键 7×24 常驻开工、让总管按目标定制班子。
 */

import { toUserFriendlyMessage } from '@ihui/shared/utils'
import { ChevronRight, CircleCheck, RefreshCw, Sparkles } from 'lucide-react'
import { useTranslations } from 'next-intl'

import { Button } from '@ihui/ui-react'
import { cn } from '@/lib/utils'
import { buildExpandPrompt, firstOrderPrompt } from './master-expand-kits'
import type { ExpandAlwaysOnState, ExpandBatch } from './expand-board-state'

export function ExpandBoardFooter({
  createdAll,
  lastBatch,
  alwaysOnState,
  onAskMaster,
  onStartAlwaysOn,
}: {
  createdAll: string[]
  lastBatch: ExpandBatch | null
  alwaysOnState: ExpandAlwaysOnState
  onAskMaster: (text: string) => void
  onStartAlwaysOn: () => void
}) {
  const t = useTranslations('masterExpand')
  const rootT = useTranslations()
  return (
    <div className="shrink-0 bg-master-soft px-2 py-2">
      {createdAll.length > 0 ? (
        <Button
          variant="ghost"
          size="xs"
          onClick={() => onAskMaster(firstOrderPrompt(createdAll, rootT))}
          className="w-full justify-between gap-1 px-2 py-1.5 text-size-caption text-master-green hover:bg-master-soft hover:text-master-ink"
          aria-label={t('firstOrderAria')}
        >
          <span className="inline-flex items-center gap-1.5">
            <Sparkles className="h-3 w-3" aria-hidden />
            {t('firstOrderBtn', { count: createdAll.length })}
          </span>
          <ChevronRight className="h-3 w-3" aria-hidden />
        </Button>
      ) : null}
      {lastBatch && lastBatch.members.length > 0 ? (
        <div className="rounded-md bg-master-surface px-2 py-1.5">
          <Button
            variant="ghost"
            size="xs"
            disabled={alwaysOnState.status === 'saving' || alwaysOnState.status === 'ok'}
            onClick={() => void onStartAlwaysOn()}
            className={cn(
              'w-full justify-between gap-1 px-0 py-1 text-size-caption',
              alwaysOnState.status === 'ok'
                ? 'text-master-green'
                : 'text-master-ink-muted hover:text-master-ink',
            )}
            aria-label={t('alwaysOnAria', {
              name: lastBatch.teamName,
              count: lastBatch.members.length,
            })}
          >
            <span className="inline-flex items-center gap-1.5">
              {alwaysOnState.status === 'saving' ? (
                <RefreshCw className="h-3 w-3 animate-spin" aria-hidden />
              ) : alwaysOnState.status === 'ok' ? (
                <CircleCheck className="h-3 w-3" aria-hidden />
              ) : (
                <Sparkles className="h-3 w-3" aria-hidden />
              )}
              {alwaysOnState.status === 'saving'
                ? t('alwaysOnSaving')
                : alwaysOnState.status === 'ok'
                  ? t('alwaysOnOn')
                  : t('alwaysOnBtn', { count: lastBatch.members.length })}
            </span>
            <ChevronRight className="h-3 w-3" aria-hidden />
          </Button>
          {alwaysOnState.message ? (
            <p
              role="status"
              className={cn(
                'mt-1 text-size-badge leading-4',
                alwaysOnState.status === 'error' ? 'text-master-gold' : 'text-master-ink-subtle',
              )}
            >
              {alwaysOnState.status === 'error'
                ? toUserFriendlyMessage(alwaysOnState.message)
                : alwaysOnState.message}
            </p>
          ) : null}
        </div>
      ) : null}
      <Button
        variant="ghost"
        size="xs"
        onClick={() => onAskMaster(buildExpandPrompt(rootT))}
        className="w-full justify-between gap-1 px-2 py-1.5 text-size-caption text-master-ink-muted hover:bg-master-soft hover:text-master-ink"
        aria-label={t('customAria')}
      >
        <span className="inline-flex items-center gap-1.5">
          <Sparkles className="h-3 w-3" aria-hidden />
          {t('customBtn')}
        </span>
        <ChevronRight className="h-3 w-3" aria-hidden />
      </Button>
    </div>
  )
}
