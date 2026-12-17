// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { useTranslations } from 'next-intl'
import { Loader2, Radio } from 'lucide-react'
import { cn } from '@ihui/ui-react'
import { useDebounce } from '@/hooks/use-debounce'
import type { TokenEvent } from '@/hooks/use-agent-runtime'

interface Props {
  tokens: TokenEvent[]
  connected?: boolean
  running?: boolean
}

const MAX_TOKENS = 1000

const TYPE_COLOR: Record<TokenEvent['type'], string> = {
  content: 'text-foreground',
  tool_call: 'text-sky-600 dark:text-sky-400',
  tool_result: 'text-emerald-600 dark:text-emerald-500',
}

export function TokenStream({ tokens, connected, running }: Props) {
  const t = useTranslations('agentWorkbench.tokenStream')
  const scrollRef = React.useRef<HTMLDivElement>(null)
  const visible = tokens.length > MAX_TOKENS ? tokens.slice(tokens.length - MAX_TOKENS) : tokens

  // 2026-08-02 修复 Bug #11:对 token 计数做 200ms debounce,
  // 避免高频 token 到达时数字快速跳变干扰阅读
  const debouncedLength = useDebounce(tokens.length, 200)

  React.useEffect(() => {
    const el = scrollRef.current
    if (el) el.scrollTop = el.scrollHeight
  }, [visible.length])

  return (
    <div className="flex h-full flex-col rounded-lg border border-stroke-default bg-card">
      <div className="flex items-center gap-2 px-3 py-2 text-body">
        {connected ? (
          <span className="flex items-center gap-1 text-emerald-600 dark:text-emerald-500">
            <Radio className="h-3.5 w-3.5 animate-pulse" aria-hidden /> {t('realtimeStream')}
          </span>
        ) : running ? (
          <span className="flex items-center gap-1 text-muted-foreground">
            <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden /> {t('connecting')}
          </span>
        ) : (
          <span className="flex items-center gap-1 text-muted-foreground">
            <span className="h-1.5 w-1.5 rounded-md bg-muted-foreground/50" /> {t('notRunning')}
          </span>
        )}
        <span className="text-label text-muted-foreground tabular-nums">
          {debouncedLength} tokens
        </span>
      </div>
      <div ref={scrollRef} className="flex-1 overflow-auto px-3 py-2">
        {visible.length === 0 ? (
          <div className="py-8 text-center text-label text-muted-foreground">{t('empty')}</div>
        ) : (
          <div className="flex flex-wrap gap-x-1 gap-y-0.5 text-label leading-relaxed">
            {visible.map((token) => (
              <span
                key={token.id}
                className={cn('whitespace-pre-wrap break-words', TYPE_COLOR[token.type])}
              >
                {token.value}
              </span>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
