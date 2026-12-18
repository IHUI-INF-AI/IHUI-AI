// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

/**
 * 变现面板 · 上架草案卡与上架前检查清单（2026-12-18 从 MasterMonetizeBoard.tsx 拆出）。
 */

import Link from 'next/link'
import { Check, ChevronRight, Copy, Info } from 'lucide-react'

import {
  draftPriceRangeText as priceRangeText,
  type ListingDraft,
} from '@ihui/shared/master'
import { checkListingDraft, saveListingDraftPrefill } from '@/lib/listing-draft-prefill'
import { Button } from '@ihui/ui-react'

export function MasterMonetizeDraftCard({
  draft,
  onCopy,
}: {
  draft: ListingDraft
  onCopy: (draft: ListingDraft) => void
}) {
  return (
    <div aria-label="上架草案" className="mt-2 rounded-md bg-master-soft px-2.5 py-2">
      <div className="flex items-center justify-between gap-2">
        <span className="text-size-badge text-master-ink-subtle">
          上架草案（模型建议，上架前请核对）
        </span>
        <div className="flex shrink-0 items-center gap-1">
          <Button
            variant="ghost"
            size="2xs"
            onClick={() => onCopy(draft)}
            aria-label="复制上架草案"
            className="gap-1 px-1.5 text-size-caption text-master-ink-muted hover:bg-master-surface hover:text-master-ink"
          >
            <Copy className="h-3 w-3" aria-hidden />
            复制草案
          </Button>
          <Link
            href="/agents/create"
            onClick={() => saveListingDraftPrefill(draft)}
            aria-label="带上草案去上架页"
            className="inline-flex items-center gap-0.5 rounded-md px-1.5 py-0.5 text-size-caption text-master-ink-muted transition hover:bg-master-surface hover:text-master-ink"
          >
            去上架页
            <ChevronRight className="h-3 w-3" aria-hidden />
          </Link>
        </div>
      </div>
      <div className="mt-1.5 space-y-1 text-size-badge leading-4">
        {draft.title ? (
          <p className="text-master-ink">
            <span className="text-master-ink-faint">名称：</span>
            {draft.title}
          </p>
        ) : null}
        {draft.summary ? (
          <p className="text-master-ink">
            <span className="text-master-ink-faint">一句话简介：</span>
            {draft.summary}
          </p>
        ) : null}
        {priceRangeText(draft) || draft.priceBasis ? (
          <p className="text-master-ink">
            {priceRangeText(draft) ? (
              <>
                <span className="text-master-ink-faint">建议定价：</span>
                <span className="tabular-nums">{priceRangeText(draft)}</span>
              </>
            ) : null}
            {draft.priceBasis ? (
              <>
                {priceRangeText(draft) ? ' · ' : null}
                <span className="text-master-ink-subtle">{draft.priceBasis}</span>
              </>
            ) : null}
          </p>
        ) : null}
        {draft.tags.length > 0 ? (
          <p className="flex flex-wrap items-center gap-1 text-master-ink-subtle">
            <span className="text-master-ink-faint">标签：</span>
            {draft.tags.map((tag) => (
              <span
                key={tag}
                className="inline-flex items-center rounded-md bg-master-surface px-1.5 py-0.5 text-size-badge text-master-ink-muted"
              >
                {tag}
              </span>
            ))}
          </p>
        ) : null}
        {draft.copy ? (
          <p className="text-master-ink">
            <span className="text-master-ink-faint">发布文案：</span>
            {draft.copy}
          </p>
        ) : null}
        {draft.delivery.length > 0 ? (
          <div className="text-master-ink">
            <span className="text-master-ink-faint">交付清单：</span>
            <ol className="mt-0.5 list-inside list-decimal space-y-0.5 text-master-ink-muted">
              {draft.delivery.map((item, index) => (
                <li key={`${item}-${index}`}>{item}</li>
              ))}
            </ol>
          </div>
        ) : null}
      </div>
      <div aria-label="上架前检查清单" className="mt-2 rounded-md bg-master-surface px-2 py-1.5">
        <p className="text-size-badge font-medium text-master-ink-subtle">上架前检查清单</p>
        <ul className="mt-1 space-y-0.5">
          {checkListingDraft(draft).map((item) => (
            <li key={item.key} className="flex items-start gap-1 text-size-badge leading-4">
              {item.ok ? (
                <Check className="mt-0.5 h-3 w-3 shrink-0 text-master-green" aria-hidden />
              ) : (
                <Info className="mt-0.5 h-3 w-3 shrink-0 text-master-gold" aria-hidden />
              )}
              <span className="min-w-0">
                <span className={item.ok ? 'text-master-ink-muted' : 'text-master-gold'}>
                  {item.label}
                </span>
                {item.hint ? (
                  <span className="block text-master-ink-faint">建议：{item.hint}</span>
                ) : null}
              </span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  )
}
