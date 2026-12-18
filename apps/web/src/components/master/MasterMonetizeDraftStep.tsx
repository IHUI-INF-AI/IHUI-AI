// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

/**
 * 变现面板 · 第②步「让总管写变现方案」（2026-12-18 从 MasterMonetizeBoard.tsx 拆出）。
 */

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
  return (
    <li className="rounded-lg border border-stroke-subtle bg-master-surface px-3 py-2.5">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <h3 className="text-size-label font-medium text-master-ink">② 让总管写变现方案</h3>
          <p className="mt-0.5 text-size-badge leading-4 text-master-ink-subtle">
            把产物、在编员工和账本数字一起交给总管：卖点、定价区间与依据、交付清单、发布文案、
            收款与交付步骤，一次写全。
          </p>
          {focusName ? (
            <p className="mt-0.5 text-size-badge leading-4 text-master-ink-faint">
              当前主推：《{focusName}》—— 生成草案和递话都会带上这一份。
            </p>
          ) : null}
        </div>
        <Button
          variant="ghost"
          size="xs"
          disabled={draftState.status === 'loading'}
          onClick={onGenerate}
          aria-label="一键生成上架草案"
          className="shrink-0 gap-1 px-2 text-size-caption text-master-ink-muted hover:bg-master-soft hover:text-master-ink"
        >
          {draftState.status === 'loading' ? (
            <Loader2 className="h-3 w-3 animate-spin" aria-hidden />
          ) : (
            <Sparkles className="h-3 w-3" aria-hidden />
          )}
          {draftState.status === 'loading' ? '生成中…' : '生成上架草案'}
        </Button>
      </div>

      {draftState.status === 'empty' || draftState.status === 'error' ? (
        <p className="mt-1.5 text-size-badge leading-4 text-master-gold" role="status">
          {draftState.status === 'empty'
            ? '这次没生成出可用的草案（模型可能正忙或超时），再点一次「生成上架草案」就行。'
            : '草案没生成出来：网络或服务暂时连不上，稍后再点一次。'}
        </p>
      ) : null}

      {draftState.status === 'ok' ? (
        <MasterMonetizeDraftCard draft={draftState.data} onCopy={onCopy} />
      ) : null}
    </li>
  )
}
