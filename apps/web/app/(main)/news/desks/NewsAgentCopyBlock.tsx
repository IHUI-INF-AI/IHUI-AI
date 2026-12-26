// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

'use client'

import * as React from 'react'
import { useTranslations } from 'next-intl'
import { Check, Copy } from 'lucide-react'
import { copyTextToClipboard } from '@/lib/clipboard'
import { cn } from '@/lib/utils'
import { Button } from '@ihui/ui-react'

/** Agent 接入中心通用代码块：等宽可横向滚动，右上角一键复制。 */
export function NewsAgentCopyBlock({
  value,
  label,
  className,
  dense = false,
}: {
  value: string
  label?: string
  className?: string
  dense?: boolean
}) {
  const t = useTranslations('newsAgentHub')
  const [copied, setCopied] = React.useState(false)

  const handleCopy = async () => {
    const ok = await copyTextToClipboard(value)
    if (!ok) return
    setCopied(true)
    window.setTimeout(() => setCopied((prev) => (prev ? false : prev)), 1600)
  }

  return (
    <div className={cn('relative min-w-0 overflow-hidden rounded-xl bg-muted/55', className)}>
      {label ? (
        <div className="px-3 py-1.5 text-badge font-medium text-muted-foreground">{label}</div>
      ) : null}
      <pre
        className={cn(
          'overflow-x-auto whitespace-pre-wrap break-words font-mono text-caption leading-relaxed text-foreground',
          dense ? 'px-3 py-2' : 'px-3 py-2.5 pr-12',
        )}
      >
        <code>{value}</code>
      </pre>
      <Button
        size="xs"
        variant="bare"
        type="button"
        onClick={() => void handleCopy()}
        aria-label={copied ? t('copied') : t('copy')}
        className="absolute right-2 top-2 inline-flex items-center gap-1 rounded-md bg-card px-2 text-badge font-medium text-muted-foreground shadow-elevation-sm transition-colors hover:text-foreground"
      >
        {copied ? (
          <Check className="h-3.5 w-3.5 text-emerald-600" aria-hidden />
        ) : (
          <Copy className="h-3.5 w-3.5" aria-hidden />
        )}
        <span>{copied ? t('copied') : t('copy')}</span>
      </Button>
    </div>
  )
}
