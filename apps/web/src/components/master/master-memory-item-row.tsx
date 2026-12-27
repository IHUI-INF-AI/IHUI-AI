// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

/**
 * 总管记忆面板 · 单条记忆行（2026-12-18 从 MasterMemoryPanel.tsx 拆出）。
 * 含「来自哪次对话」来源入口与忘记按钮；删除确认仍由外层统一处理。
 */

import { useEffect, useState } from 'react'
import { FlaskConical, MessageSquare, Pencil } from 'lucide-react'
import { useTranslations } from 'next-intl'

import type { MemoryLayerItem } from '@ihui/api-client'
import { TapTarget, Textarea, Button } from '@ihui/ui-react'
import { memoryCreatedLabel } from './master-memory-model'
import { Tooltip } from '@/components/feedback'
import { IconDeleteButton } from '@/components/common/row-delete-button'

/**
 * 一条记忆的「来自哪次对话」入口（2026-12-13 立）。
 *
 * 为什么值得做：总管说「我记得你偏好中文」，用户第一反应是「我什么时候说的」。
 * 能看到原对话，记忆才可信；看不到就只是黑箱。
 *
 * 跳转用 /chat?conversationId=（该页有深链支持），新标签打开，不砸掉驾驶舱现场。
 * 拿不到对话 id 就只显示文字，不臆造链接（点了没反应比没有更糟）。
 */
function MemorySourceLink({ conversationId, title }: { conversationId?: string; title?: string }) {
  const t = useTranslations('masterMemory')
  const label = title ? t('fromTitle', { title }) : t('fromConversation')
  const base = 'ml-1 inline-flex items-center gap-0.5 text-master-ink-subtle'
  if (!conversationId) {
    return (
      <span className={base}>
        <MessageSquare className="h-2.5 w-2.5" aria-hidden />
        {label}
      </span>
    )
  }
  return (
    <a
      href={`/chat?conversationId=${encodeURIComponent(conversationId)}`}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={t('openSourceAria', { label: title ?? conversationId })}
      className={`${base} underline-offset-2 hover:text-master-ink hover:underline`}
    >
      <MessageSquare className="h-2.5 w-2.5" aria-hidden />
      {label}
    </a>
  )
}

export function MasterMemoryItemRow({
  item,
  onForget,
  onEdit,
  editing = false,
  editBusy = false,
  editError = null,
  onCancelEdit,
  onSaveEdit,
}: {
  item: MemoryLayerItem
  onForget: () => void
  onEdit?: () => void
  editing?: boolean
  editBusy?: boolean
  editError?: string | null
  onCancelEdit?: () => void
  onSaveEdit?: (text: string) => void
}) {
  const t = useTranslations('masterMemory')
  const [draft, setDraft] = useState(item.text)
  useEffect(() => {
    if (editing) setDraft(item.text)
  }, [editing, item.text])

  if (editing) {
    return (
      <li>
        <form
          className="space-y-1.5 rounded-lg bg-master-soft/80 p-1.5"
          onSubmit={(event) => {
            event.preventDefault()
            onSaveEdit?.(draft)
          }}
        >
          <Textarea
            autoFocus
            rows={3}
            maxLength={2000}
            value={draft}
            disabled={editBusy}
            aria-label={t('editFieldAria')}
            onChange={(event) => setDraft(event.target.value)}
            className="w-full resize-y rounded-md border border-line-container bg-master-card px-2 py-1.5 text-size-caption leading-relaxed text-master-ink shadow-none outline-none focus:border-line-focus"
          />
          {editError ? (
            <p role="alert" className="text-size-badge leading-4 text-master-red">
              {editError}
            </p>
          ) : null}
          <div className="flex justify-end gap-1.5">
            <TapTarget
              type="button"
              disabled={editBusy}
              onClick={onCancelEdit}
              className="rounded-md border border-line-container px-2 py-0.5 text-size-badge text-master-ink-muted"
            >
              {t('editCancel')}
            </TapTarget>
            <TapTarget
              type="submit"
              disabled={editBusy || !draft.trim()}
              className="ui-control rounded-md bg-master-ink px-2 py-0.5 text-size-badge font-medium text-master-card disabled:opacity-50"
            >
              {editBusy ? t('editSaving') : t('editSave')}
            </TapTarget>
          </div>
        </form>
      </li>
    )
  }

  return (
    <li className="group flex items-start gap-1.5 text-size-caption leading-relaxed text-master-ink-muted">
      <span className="min-w-0 flex-1 break-words">
        {item.text}
        {item.createdAt && memoryCreatedLabel(item.createdAt) ? (
          <Tooltip content={t('rememberedTitle', { time: item.createdAt })}>
            <time
              dateTime={item.createdAt}
              suppressHydrationWarning
              className="ml-1 whitespace-nowrap text-size-badge tabular-nums text-master-ink-subtle"
            >
              {t('rememberedAt', { time: memoryCreatedLabel(item.createdAt) })}
            </time>
          </Tooltip>
        ) : null}
        {item.toolName ? <span className="text-master-ink-subtle"> · {item.toolName}</span> : null}
        {typeof item.successCount === 'number' || typeof item.failureCount === 'number' ? (
          <span className="ml-1 tabular-nums text-master-ink-subtle">
            {t('stats', { success: item.successCount ?? 0, failure: item.failureCount ?? 0 })}
          </span>
        ) : null}
        {item.noise ? (
          <span className="ml-1 rounded-md border border-line-container px-1 text-size-badge leading-4 text-master-ink-subtle">
            {t('noiseBadge')}
          </span>
        ) : null}
        {item.source?.kind === 'internal' ? (
          <span className="ml-1 inline-flex items-center gap-0.5 rounded-md border border-line-container px-1 text-size-badge leading-4 text-master-ink-subtle">
            <FlaskConical className="h-2.5 w-2.5" aria-hidden />
            {t('internalBadge')}
          </span>
        ) : null}
        {item.source?.kind === 'conversation' ? (
          <MemorySourceLink conversationId={item.source.conversationId} title={item.source.title} />
        ) : null}
      </span>
      {onEdit ? (
        <Button
          variant="bare"
          size="icon-3xs"
          type="button"
          className="shrink-0 text-master-ink-subtle opacity-40 transition-opacity duration-150 hover:opacity-100 focus-visible:opacity-100"
          aria-label={t('editAria', { text: item.text.slice(0, 24) })}
          onClick={onEdit}
        >
          <Pencil className="h-3 w-3" aria-hidden />
        </Button>
      ) : null}
      <IconDeleteButton
        size="3xs"
        as="tap"
        type="button"
        className="shrink-0 text-master-ink-subtle opacity-40 transition-opacity duration-150 hover:opacity-100 focus-visible:opacity-100"
        aria-label={t('forgetAria', { text: item.text.slice(0, 24) })}
        onClick={onForget}
        iconClassName={'h-3 w-3'}
        iconProps={{ 'aria-hidden': true }}
      />
    </li>
  )
}
