// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

/**
 * 总管「交付对账卡」（2026-12-30）。
 *
 * 异步派发写回时，服务端会把按用户原话逐条对账的结果落进消息 metadata.acceptance
 * （verdict/checklist/summary/next）。此前这份结构只在文字里出现；现在在对话页
 * 输入框上方渲染成结构化卡片：一眼看清「达成 / 部分达成 / 未达成 / 无法验证」、
 * 哪条要求达成、哪条还缺什么。
 *
 * 纯展示，不新增接口：数据来自 `/api/master/chat/history` 的 acceptance 字段。
 */

import { useTranslations } from 'next-intl'

import { cn } from '@/lib/utils'

import type { MasterAcceptance } from './master-chat-panel-types'

const VERDICT_KEY: Record<string, string> = {
  met: 'acceptance.verdictMet',
  partial: 'acceptance.verdictPartial',
  unmet: 'acceptance.verdictUnmet',
  unverified: 'acceptance.verdictUnverified',
}

function checklistMark(status: string | undefined): string {
  if (status === 'met') return '✓'
  if (status === 'missing') return '⚠'
  return '·'
}

export function MasterAcceptanceCard({
  acceptance,
  className,
}: {
  acceptance?: MasterAcceptance | null
  className?: string
}) {
  const t = useTranslations('masterChat')
  if (!acceptance || typeof acceptance !== 'object') return null

  const verdictKey = acceptance.verdict ? VERDICT_KEY[acceptance.verdict] : undefined
  const verdictLabel = verdictKey
    ? t(verdictKey)
    : acceptance.verdictLabel || t('acceptance.verdictUnverified')
  const checklist = Array.isArray(acceptance.checklist) ? acceptance.checklist : []

  return (
    <section
      data-testid="master-acceptance-card"
      aria-label={t('acceptance.title')}
      className={cn('px-4 pb-1.5', className)}
    >
      <div className="rounded-lg border border-line-container bg-master-canvas px-2.5 py-2">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-size-caption font-medium text-master-ink">
            {t('acceptance.title')}
          </span>
          <span
            data-testid="master-acceptance-verdict"
            className="rounded-md bg-master-soft px-1.5 py-0.5 text-size-badge font-medium text-master-ink-muted"
          >
            {verdictLabel}
          </span>
        </div>
        {checklist.length > 0 ? (
          <ul className="mt-1.5 space-y-1">
            {checklist.map((item, index) => (
              <li
                key={`${item.item ?? 'item'}-${index}`}
                className="flex items-start gap-1.5 text-size-caption text-master-ink-muted"
              >
                <span aria-hidden className="shrink-0">
                  {checklistMark(item.status)}
                </span>
                <span className="min-w-0 break-words">
                  {item.item}
                  {item.note ? (
                    <span className="text-master-ink-subtle"> — {item.note}</span>
                  ) : null}
                </span>
              </li>
            ))}
          </ul>
        ) : null}
        {acceptance.summary ? (
          <p className="mt-1.5 break-words text-size-caption text-master-ink-muted">
            {acceptance.summary}
          </p>
        ) : null}
        {acceptance.next ? (
          <p className="mt-1 break-words text-size-caption text-master-ink-subtle">
            {t('acceptance.next')}
            {acceptance.next}
          </p>
        ) : null}
      </div>
    </section>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
