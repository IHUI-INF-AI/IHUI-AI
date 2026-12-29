// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/** 总管 · 产物卡片与空态（2026-12-10 O76 第十五刀）：从面板原样抽出，预览/下载入口不变。 */
'use client'

import { Download, FileText, PackageOpen } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { MasterButton } from './master-button'

import { Tooltip, TooltipProvider } from '@/components/feedback'
import {
  KIND_CLASSES,
  KIND_ICONS,
  KIND_LABEL_KEYS,
  timeText,
  type ConversationArtifact,
} from './conversation-artifacts-meta'
import { StatusPill } from '@ihui/ui-react'

export function ArtifactCard({
  item,
  onPreview,
}: {
  item: ConversationArtifact
  onPreview: () => void
}) {
  const t = useTranslations('conversationArtifacts')
  const Icon = KIND_ICONS[item.kind] ?? FileText
  const previewable = item.kind === 'html_report' || item.kind === 'slides'
  return (
    <li
      data-testid={`master-artifact-row-${item.id}`}
      className="rounded-lg border border-line-divider bg-master-canvas p-4 transition hover:border-line-container hover:bg-master-surface"
    >
      <div className="flex items-start gap-3">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-master-soft-3">
          <Icon className="h-5 w-5 text-master-gold" />
        </span>
        <div className="min-w-0 flex-1">
          <TooltipProvider>
            <Tooltip content={item.name}>
              <h3 className="truncate text-size-body font-semibold text-master-ink">{item.name}</h3>
            </Tooltip>
          </TooltipProvider>
          <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
            <StatusPill
              className={`rounded-md px-2 py-0.5 text-size-caption ${KIND_CLASSES[item.kind] ?? 'bg-master-soft-3 text-master-ink-muted'}`}
            >
              {KIND_LABEL_KEYS[item.kind] ? t(KIND_LABEL_KEYS[item.kind]) : item.kind}
            </StatusPill>
            <span className="rounded-md bg-master-soft-3 px-1.5 py-0.5 text-size-caption tabular-nums text-master-ink-muted">
              v{item.version}
            </span>
            <span
              className={`rounded-md px-1.5 py-0.5 text-size-caption ${
                item.status === 'final'
                  ? 'bg-master-green-soft text-master-green'
                  : 'bg-master-gold-soft text-master-gold'
              }`}
            >
              {item.status === 'final' ? t('final') : t('draft')}
            </span>
            <span className="text-size-caption text-master-ink-faint">
              {timeText(item.updated_at ?? item.created_at)}
            </span>
          </div>
          <TooltipProvider>
            <Tooltip content={item.agent_name}>
              <p className="mt-2 truncate text-size-caption text-master-ink-subtle">
                {t('producedBy', { name: item.agent_name })}
                {item.parent_run_id ? t('chatTask') : ''}
              </p>
            </Tooltip>
          </TooltipProvider>
        </div>
      </div>
      <div className="mt-3 flex items-center gap-2 pt-3">
        {previewable && <MasterButton onClick={onPreview}>{t('preview')}</MasterButton>}
        <a
          href={`/api/artifacts/${item.id}/download`}
          className="inline-flex items-center gap-1.5 rounded-md border border-line-container bg-master-surface px-2.5 py-1.5 text-size-caption text-master-ink-muted transition hover:bg-master-soft-2"
        >
          <Download className="h-3.5 w-3.5" />
          {t('download')}
        </a>
        {item.run_id ? (
          <TooltipProvider>
            <Tooltip content={item.run_id}>
              <span className="ml-auto truncate text-size-badge text-master-ink-faint">
                {t('runTag', { id: item.run_id.slice(0, 8) })}
              </span>
            </Tooltip>
          </TooltipProvider>
        ) : (
          <span className="ml-auto truncate text-size-badge text-master-ink-faint">
            {t('direct')}
          </span>
        )}
      </div>
    </li>
  )
}

export function EmptyState({ title, body }: { title: string; body: string }) {
  return (
    <div
      data-testid="master-artifact-empty"
      className="flex flex-col items-center justify-center py-[calc(var(--spacing-6xl)_+_var(--spacing-lg))] text-center"
    >
      <span className="flex h-12 w-12 items-center justify-center rounded-lg bg-master-soft-2">
        <PackageOpen className="h-5 w-5 text-master-gold" />
      </span>
      <h3 className="mt-4 text-size-strong font-semibold text-master-ink">{title}</h3>
      <p className="mt-1.5 max-w-[420px] text-size-label leading-5 text-master-ink-subtle">
        {body}
      </p>
    </div>
  )
}
