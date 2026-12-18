// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

/**
 * 总管记忆面板 · 单条记忆行（2026-12-18 从 MasterMemoryPanel.tsx 拆出）。
 * 含「来自哪次对话」来源入口与忘记按钮；删除确认仍由外层统一处理。
 */

import { FlaskConical, MessageSquare, Trash2 } from 'lucide-react'
import { useTranslations } from 'next-intl'

import type { MemoryLayerItem } from '@ihui/api-client'
import { TapTarget } from '@ihui/ui-react'
import { memoryCreatedLabel } from './master-memory-model'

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
}: {
  item: MemoryLayerItem
  onForget: () => void
}) {
  const t = useTranslations('masterMemory')
  return (
    <li className="group flex items-start gap-1.5 text-size-caption leading-relaxed text-master-ink-muted">
      <span className="min-w-0 flex-1 break-words">
        {item.text}
        {item.createdAt && memoryCreatedLabel(item.createdAt) ? (
          <time
            dateTime={item.createdAt}
            title={t('rememberedTitle', { time: item.createdAt })}
            suppressHydrationWarning
            className="ml-1 whitespace-nowrap text-size-badge tabular-nums text-master-ink-subtle"
          >
            {t('rememberedAt', { time: memoryCreatedLabel(item.createdAt) })}
          </time>
        ) : null}
        {item.toolName ? (
          <span className="text-master-ink-subtle"> · {item.toolName}</span>
        ) : null}
        {typeof item.successCount === 'number' || typeof item.failureCount === 'number' ? (
          <span className="ml-1 tabular-nums text-master-ink-subtle">
            {t('stats', { success: item.successCount ?? 0, failure: item.failureCount ?? 0 })}
          </span>
        ) : null}
        {item.noise ? (
          <span className="ml-1 rounded-md border border-stroke-default px-1 text-[10px] leading-4 text-master-ink-subtle">
            {t('noiseBadge')}
          </span>
        ) : null}
        {item.source?.kind === 'internal' ? (
          <span className="ml-1 inline-flex items-center gap-0.5 rounded-md border border-stroke-default px-1 text-[10px] leading-4 text-master-ink-subtle">
            <FlaskConical className="h-2.5 w-2.5" aria-hidden />
            {t('internalBadge')}
          </span>
        ) : null}
        {item.source?.kind === 'conversation' ? (
          <MemorySourceLink conversationId={item.source.conversationId} title={item.source.title} />
        ) : null}
      </span>
      <TapTarget
        type="button"
        className="shrink-0 rounded-md p-1 text-master-ink-subtle opacity-40 transition-opacity duration-150 hover:opacity-100 focus-visible:opacity-100"
        aria-label={t('forgetAria', { text: item.text.slice(0, 24) })}
        onClick={onForget}
      >
        <Trash2 className="h-3 w-3" aria-hidden />
      </TapTarget>
    </li>
  )
}
