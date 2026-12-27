// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { cn } from '@/lib/utils'
import { type InlineSegments } from '@/lib/document-revision'
import type { DiffHunk } from '@/lib/hunk-diff'

/**
 * button-exempt-file: 本文件是**紫色语义域**（AI 修订专属视觉身份）——
 *   预设 chip 用 `bg-violet-50/60`（浅底色，无描边）、导出按钮用 `bg-violet-600`、
 *   保存按钮用 `text-violet-700`，三处都带 `dark:` 对应暗档。
 *   通用 Button 的 primary/outline 是主站品牌档，迁入会把「AI 修订」染成主站主色，
 *   丢掉这个功能自己的识别色。复核期限 @2027-06-30。
 */

interface HighlightedLineProps {
  text: string
  segments?: InlineSegments
  side: 'old' | 'new'
  tone: 'rose' | 'emerald'
}

/**
 * 行内高亮渲染(2026-11-28 二轮):只在真正改动的那一截加一层深底色,
 * 公共前缀/后缀保持原样。拼回去与整行不逐字一致时(配对错位/含制表符折叠)
 * 直接回落整行文本 —— 高亮可以少,绝不能标错位置。
 */
export function HighlightedLine({ text, segments, side, tone }: HighlightedLineProps) {
  if (!segments || !text) return <>{text}</>
  const changed = side === 'old' ? segments.oldChanged : segments.newChanged
  if (!changed) return <>{text}</>
  const rebuilt = `${segments.prefix}${changed}${segments.suffix}`
  if (rebuilt !== text) return <>{text}</>
  return (
    <>
      {segments.prefix}
      <span
        data-inline-change={side}
        className={cn(
          'rounded-sm px-0.5',
          tone === 'rose'
            ? 'bg-rose-200/90 text-rose-900 dark:bg-rose-500/35 dark:text-rose-50'
            : 'bg-emerald-200/90 text-emerald-900 dark:bg-emerald-500/35 dark:text-emerald-50',
        )}
      >
        {changed}
      </span>
      {segments.suffix}
    </>
  )
}

interface HunkBarProps {
  hunk: DiffHunk
  accepted: boolean
  onAccept: () => void
  onReject: () => void
  label: string
  acceptLabel: string
  rejectLabel: string
  compact?: boolean
  /** 当前"上一处/下一处"定位到的那一处:加一圈描边,方便在长文里一眼找到。 */
  active?: boolean
}

export function HunkBar({
  hunk,
  accepted,
  onAccept,
  onReject,
  label,
  acceptLabel,
  rejectLabel,
  compact = false,
  active = false,
}: HunkBarProps) {
  return (
    <div
      data-hunk-id={hunk.id}
      data-accepted={accepted ? 'true' : 'false'}
      data-active={active ? 'true' : 'false'}
      className={cn(
        'flex flex-wrap items-center justify-between gap-2 border-y bg-violet-50/70 px-3 py-1.5 text-size-caption dark:bg-violet-950/25',
        compact && 'pl-[calc(var(--spacing-3xl)_+_var(--spacing-xs))]',
        active && 'ring-2 ring-inset ring-line-selected',
      )}
    >
      <span className="text-violet-700 dark:text-violet-300">
        {label} · <span className="text-emerald-700 dark:text-emerald-400">+{hunk.added}</span>{' '}
        <span className="text-rose-600 dark:text-rose-400">−{hunk.removed}</span>
      </span>
      <span className="flex items-center gap-1">
        <button
          type="button"
          aria-pressed={accepted}
          onClick={onAccept}
          className={cn(
            'rounded-md border border-line-container px-2 py-0.5 transition-colors',
            accepted
              ? 'bg-emerald-600 text-white'
              : 'border-line-container bg-background text-muted-foreground',
          )}
        >
          {acceptLabel}
        </button>
        <button
          type="button"
          aria-pressed={!accepted}
          onClick={onReject}
          className={cn(
            'rounded-md border border-line-container px-2 py-0.5 transition-colors',
            !accepted
              ? 'border-line-danger bg-rose-600 text-white'
              : 'border-line-container bg-background text-muted-foreground hover:border-line-danger',
          )}
        >
          {rejectLabel}
        </button>
      </span>
    </div>
  )
}