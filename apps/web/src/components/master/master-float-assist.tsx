// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

/**
 * 桌面悬浮窗 2.0 · 最近结果卡 + 快速追问（Y1-Q4-02，2027-01-01）。
 *
 * 420×640 的悬浮窗里，用户常常刚听完总管的一段长回答就要马上接着问。
 * 这里只做两件轻量的事，不另造会话、不复制主窗口导航：
 *   1. 把最近一条总管回答压成一张「最近结果」卡：两行摘要，可展开、可复制、可收起；
 *   2. 卡片下方给三枚一键追问：继续展开 / 下一步怎么做 / 整理成三条要点。
 * 点追问直接走 MasterChatPanel 的 sendMessage（同一条会话上下文），不等输入框。
 */

import * as React from 'react'
import { useTranslations } from 'next-intl'
import { Check, ChevronDown, ChevronUp, Copy, Sparkles, X } from 'lucide-react'

import { Button } from '@ihui/ui-react'
import { useClipboard } from '@/hooks/use-clipboard'
import type { ChatMessage } from '@/stores/chat'

export const MASTER_FLOAT_QUICK_PROMPTS = [
  { key: 'floatQuickContinue', testId: 'master-float-quick-continue' },
  { key: 'floatQuickNext', testId: 'master-float-quick-next' },
  { key: 'floatQuickSummarize', testId: 'master-float-quick-summarize' },
] as const

/** 找出最近一条有正文的总管回答；最后一条不是总管回答或正文为空时返回 null。 */
export function latestMasterResult(messages: readonly ChatMessage[]): ChatMessage | null {
  const last = messages[messages.length - 1]
  if (!last || last.role !== 'assistant') return null
  if (typeof last.content !== 'string' || !last.content.trim()) return null
  return last
}

/** 去掉常见 Markdown 记号，保留正文，供结果卡摘要与展开阅读复用。 */
export function plainMasterResult(text: string): string {
  return text
    .replace(/```[a-zA-Z0-9_-]*\n?/g, '')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/^#{1,6}\s+/gm, '')
    .replace(/^[>\-*+]\s+/gm, '')
    .replace(/[*_~]+/g, '')
    .trim()
}

/** 一行摘要：压平空白并截断，超出补省略号。 */
export function summarizeMasterResult(text: string, limit = 120): string {
  const plain = plainMasterResult(text).replace(/\s+/g, ' ').trim()
  if (plain.length <= limit) return plain
  return `${plain.slice(0, limit).trimEnd()}…`
}

interface MasterFloatAssistProps {
  messages: readonly ChatMessage[]
  sending: boolean
  onSend: (text: string) => void
}

export function MasterFloatAssist({ messages, sending, onSend }: MasterFloatAssistProps) {
  const t = useTranslations('masterChat')
  const result = React.useMemo(() => latestMasterResult(messages), [messages])
  const [dismissedId, setDismissedId] = React.useState<string | null>(null)
  const [expanded, setExpanded] = React.useState(false)
  const { copy, copied } = useClipboard()

  const resultId = result?.id ?? null
  React.useEffect(() => {
    setExpanded(false)
  }, [resultId])

  if (!result || sending) return null

  const content = result.content.trim()
  const plain = plainMasterResult(content)
  const summary = summarizeMasterResult(content)
  const canExpand = plain.replace(/\s+/g, ' ').length > 120
  const cardVisible = dismissedId !== result.id

  return (
    <section
      data-testid="master-float-assist"
      aria-label={t('floatResultTitle')}
      className="px-4 pb-1.5"
    >
      {cardVisible ? (
        <div
          data-testid="master-float-result-card"
          className="rounded-lg bg-master-canvas px-2.5 py-2"
        >
          <div className="flex items-center gap-1.5">
            <Sparkles className="h-3 w-3 shrink-0 text-master-ink-muted" aria-hidden />
            <span className="min-w-0 flex-1 truncate text-size-caption font-medium text-master-ink">
              {t('floatResultTitle')}
            </span>
            {copied ? (
              <span
                role="status"
                data-testid="master-float-result-copied"
                className="shrink-0 text-size-badge text-master-ink-subtle"
              >
                {t('floatResultCopied')}
              </span>
            ) : null}
            <Button
              variant="icon-muted"
              size="icon-xs"
              type="button"
              data-testid="master-float-result-copy"
              aria-label={copied ? t('floatResultCopied') : t('floatResultCopy')}
              onClick={() => void copy(content)}
              className="inline-flex shrink-0 items-center justify-center rounded-md text-master-ink-faint transition-colors hover:bg-master-soft hover:text-master-gold"
            >
              {copied ? (
                <Check className="h-3 w-3" aria-hidden />
              ) : (
                <Copy className="h-3 w-3" aria-hidden />
              )}
            </Button>
            {canExpand ? (
              <Button
                variant="icon-muted"
                size="icon-xs"
                type="button"
                data-testid="master-float-result-toggle"
                aria-label={expanded ? t('floatResultCollapse') : t('floatResultExpand')}
                aria-expanded={expanded}
                onClick={() => setExpanded((value) => !value)}
                className="inline-flex shrink-0 items-center justify-center rounded-md text-master-ink-faint transition-colors hover:bg-master-soft hover:text-master-ink"
              >
                {expanded ? (
                  <ChevronUp className="h-3 w-3" aria-hidden />
                ) : (
                  <ChevronDown className="h-3 w-3" aria-hidden />
                )}
              </Button>
            ) : null}
            <Button
              variant="icon-muted"
              size="icon-xs"
              type="button"
              data-testid="master-float-result-dismiss"
              aria-label={t('floatResultDismiss')}
              onClick={() => setDismissedId(result.id)}
              className="inline-flex shrink-0 items-center justify-center rounded-md text-master-ink-faint transition-colors hover:bg-master-soft hover:text-master-ink"
            >
              <X className="h-3 w-3" aria-hidden />
            </Button>
          </div>
          <p
            data-testid="master-float-result-summary"
            className={`mt-1 whitespace-pre-wrap break-words text-size-caption leading-5 text-master-ink-muted ${
              expanded ? '' : 'line-clamp-2'
            }`}
          >
            {expanded ? plain : summary}
          </p>
        </div>
      ) : null}
      <div
        role="group"
        aria-label={t('floatQuickAria')}
        className="mt-1.5 flex flex-wrap gap-1.5"
      >
        {MASTER_FLOAT_QUICK_PROMPTS.map((item) => (
          <Button
            key={item.key}
            variant="tertiary"
            size="xs"
            type="button"
            data-testid={item.testId}
            onClick={() => onSend(t(item.key))}
            className="rounded-md bg-master-canvas text-size-caption text-master-ink-muted transition-colors hover:bg-master-soft hover:text-master-gold"
          >
            {t(item.key)}
          </Button>
        ))}
      </div>
    </section>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
