// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { useTranslations } from 'next-intl'
import { Tooltip } from '@/components/feedback'
import { cn } from '@/lib/utils'
import type { TerminalSuggestion } from '@ihui/types'
import { Sparkles, RefreshCw, X } from 'lucide-react'
import { Button, TapTarget } from '@ihui/ui-react'

interface AiSuggestOverlayProps {
  loading: boolean
  error: string | null
  suggestions: TerminalSuggestion[]
  onRefresh: () => void
  onClose: () => void
  onInsert: (command: string) => void
}

/** AI 建议浮层(2026-07-23 立,仅活跃 pane) */
export function AiSuggestOverlay({
  loading,
  error,
  suggestions,
  onRefresh,
  onClose,
  onInsert,
}: AiSuggestOverlayProps) {
  const t = useTranslations('ide')
  return (
    <div className="absolute left-2 top-10 z-20 w-[min(20rem,calc(100%-1rem))] overflow-hidden ui-popover rounded-md border border-line-container-strong bg-popover shadow-elevation-md">
      <div className="flex items-center justify-between bg-muted/40 px-2.5 py-1.5">
        <div className="flex items-center gap-1.5">
          <Sparkles className="h-3 w-3 text-muted-foreground" />
          <span className="text-size-badge uppercase tracking-wide text-muted-foreground">
            {t('terminalPanel.aiSuggestTitle')}
          </span>
        </div>
        <div className="flex items-center gap-0.5">
          <Tooltip content={t('terminalPanel.refreshSuggest')}>
            <span className="inline-flex">
              <Button
                variant="bare"
                size="icon-3xs"
                type="button"
                className="flex text-muted-foreground transition-colors hover:bg-accent hover:text-foreground disabled:opacity-40"
                onClick={onRefresh}
                disabled={loading}
                aria-label={t('terminalPanel.refreshSuggest')}
              >
                <RefreshCw className={cn('h-3 w-3', loading && 'animate-spin')} />
              </Button>
            </span>
          </Tooltip>
          <Tooltip content={t('terminalPanel.close')}>
            <Button
              variant="bare"
              size="icon-3xs"
              type="button"
              className="flex text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
              onClick={onClose}
              aria-label={t('terminalPanel.close')}
            >
              <X className="h-3 w-3" />
            </Button>
          </Tooltip>
        </div>
      </div>
      <div className="max-h-60 overflow-y-auto">
        {error ? (
          <div className="px-2.5 py-3 text-center text-label text-destructive">
            {error}
            <div className="mt-1 text-size-badge text-muted-foreground">
              {t('terminalPanel.aiServiceUnavailable')}
            </div>
          </div>
        ) : loading ? (
          <div className="flex items-center gap-1.5 px-2.5 py-3 text-label text-muted-foreground">
            <RefreshCw className="h-3 w-3 animate-spin" />
            <span>{t('terminalPanel.generatingSuggest')}</span>
          </div>
        ) : suggestions.length === 0 ? (
          <div className="px-2.5 py-3 text-center text-label text-muted-foreground">
            {t('terminalPanel.noSuggestHint')}
          </div>
        ) : (
          suggestions.map((s, i) => (
            <Tooltip key={`${i}-${s.command}`} content={t('terminalPanel.insertSuggestTitle')}>
              <TapTarget
                type="button"
                className="flex w-full flex-col gap-0.5 px-2.5 py-1.5 text-left text-label transition-colors hover:bg-accent"
                onClick={() => onInsert(s.command)}
              >
                <div className="flex items-center justify-between gap-2">
                  <code className="truncate font-mono text-foreground">{s.command}</code>
                  <span className="shrink-0 text-size-badge text-muted-foreground">
                    {Math.round(s.confidence * 100)}%
                  </span>
                </div>
                {s.description && (
                  <span className="text-size-badge text-muted-foreground">{s.description}</span>
                )}
              </TapTarget>
            </Tooltip>
          ))
        )}
      </div>
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
