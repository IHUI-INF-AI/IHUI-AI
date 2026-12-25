'use client'

import { useEffect, useRef, useState } from 'react'
import { Check, Copy } from 'lucide-react'
import { copyTextToClipboard } from '@/lib/clipboard'
import { cn } from '@/lib/utils'
import { Button } from '@ihui/ui-react'

/** 模型详情页复制按钮：支持直接传值或点击时读取（如当前页面链接）。 */
export function NewsModelCopyButton({
  value,
  getValue,
  label,
  copiedLabel,
  tone = 'light',
  compact = false,
  className,
}: {
  value?: string
  getValue?: () => string
  label: string
  copiedLabel: string
  tone?: 'light' | 'dark'
  compact?: boolean
  className?: string
}) {
  const [copied, setCopied] = useState(false)
  const timerRef = useRef<number | null>(null)

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) window.clearTimeout(timerRef.current)
    }
  }, [])

  const handleCopy = async () => {
    const text = getValue ? getValue() : (value ?? '')
    if (!text) return
    const ok = await copyTextToClipboard(text)
    if (!ok) return
    setCopied(true)
    if (timerRef.current !== null) window.clearTimeout(timerRef.current)
    timerRef.current = window.setTimeout(() => setCopied(false), 1600)
  }

  return (
    <Button
      variant="bare"
      type="button"
      onClick={() => void handleCopy()}
      aria-label={copied ? copiedLabel : label}
      data-tooltip={copied ? copiedLabel : label}
      className={cn(
        'inline-flex shrink-0 items-center justify-center gap-1.5 rounded-md text-size-badge font-medium transition-colors',
        compact ? 'h-6 w-6' : 'px-2.5 py-1.5',
        tone === 'dark'
          ? 'bg-white/[0.06] text-slate-300 hover:bg-white/[0.12] hover:text-white'
          : 'bg-muted text-muted-foreground hover:bg-accent hover:text-foreground',
        className,
      )}
    >
      {copied ? (
        <Check
          className={cn('h-3.5 w-3.5', tone === 'dark' ? 'text-emerald-300' : 'text-emerald-600')}
          aria-hidden
        />
      ) : (
        <Copy className="h-3.5 w-3.5" aria-hidden />
      )}
      {compact ? null : <span>{copied ? copiedLabel : label}</span>}
    </Button>
  )
}
