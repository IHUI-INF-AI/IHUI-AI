// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import * as React from 'react'
import { useTranslations } from 'next-intl'
import { Tooltip } from '@/components/feedback'
import { cn } from '@/lib/utils'
import type { TerminalHistoryEntry } from '@ihui/types'
import { X } from 'lucide-react'
import { Button, TapTarget } from '@ihui/ui-react'
import { SearchInput } from '@ihui/ui-react/search-input'
import { isTopOverlay, popOverlay, pushOverlay } from '@/lib/overlay-stack'

/** 层栈 id(见 @/lib/overlay-stack):Ctrl+R 历史搜索条(挂载即为一层) */
const TERMINAL_HISTORY_SEARCH_OVERLAY_ID = 'terminal-history-search'

interface TerminalHistorySearchProps {
  query: string
  setQuery: React.Dispatch<React.SetStateAction<string>>
  index: number
  setIndex: React.Dispatch<React.SetStateAction<number>>
  entries: TerminalHistoryEntry[]
  allEntries: TerminalHistoryEntry[]
  onSelect: (command: string) => void
  onClose: () => void
  inputRef: React.RefObject<HTMLInputElement | null>
}

/** Ctrl+R 智能历史搜索(2026-07-23 立,仅活跃 pane) */
export function TerminalHistorySearch({
  query,
  setQuery,
  index,
  setIndex,
  entries,
  allEntries,
  onSelect,
  onClose,
  inputRef,
}: TerminalHistorySearchProps) {
  const t = useTranslations('ide')

  // 层栈:本组件挂载即"历史搜索条"这一层(卸载即出栈),Esc 只在栈顶时消费
  React.useEffect(() => {
    pushOverlay(TERMINAL_HISTORY_SEARCH_OVERLAY_ID)
    return () => popOverlay(TERMINAL_HISTORY_SEARCH_OVERLAY_ID)
  }, [])

  return (
    <div className="absolute left-1/2 top-2 z-popover w-[min(24rem,calc(100%-1rem))] -translate-x-1/2 overflow-hidden rounded-md border border-line-container-strong bg-popover shadow-elevation-lg">
      <div className="flex items-center gap-1.5 px-2 py-1.5">
        <SearchInput
          ref={inputRef}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={(e) => {
            e.stopPropagation()
            if (e.key === 'Enter') {
              e.preventDefault()
              const item = entries[index]
              if (item) onSelect(item.command)
            } else if (e.key === 'ArrowDown') {
              e.preventDefault()
              setIndex((prev) => Math.min(prev + 1, Math.max(0, entries.length - 1)))
            } else if (e.key === 'ArrowUp') {
              e.preventDefault()
              setIndex((prev) => Math.max(prev - 1, 0))
            } else if (e.key === 'Escape') {
              if (!isTopOverlay(TERMINAL_HISTORY_SEARCH_OVERLAY_ID)) return
              e.preventDefault()
              onClose()
            }
          }}
          placeholder={t('terminalPanel.historySearchPlaceholder')}
          size="sm"
          aria-label={t('terminalPanel.historySearchAria')}
          wrapperClassName="min-w-0 flex-1"
        />
        <span className="shrink-0 text-size-badge text-muted-foreground">
          {entries.length > 0 ? `${index + 1}/${entries.length}` : '0/0'}
        </span>
        <Tooltip content={t('terminalPanel.closeSearchTitle')}>
          <Button
            variant="bare"
            size="icon-3xs"
            type="button"
            className="flex shrink-0 text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
            onClick={onClose}
            aria-label={t('terminalPanel.close')}
          >
            <X className="h-3 w-3" />
          </Button>
        </Tooltip>
      </div>
      <div className="max-h-60 overflow-y-auto">
        {entries.length === 0 ? (
          <div className="px-2.5 py-3 text-center text-label text-muted-foreground">
            {allEntries.length === 0
              ? t('terminalPanel.noHistoryHint')
              : t('terminalPanel.noMatchHistory')}
          </div>
        ) : (
          entries.map((entry, i) => (
            <TapTarget
              key={`${i}-${entry.command}`}
              type="button"
              className={cn(
                'flex w-full items-center gap-2 px-2.5 py-1 text-left text-label transition-colors',
                i === index ? 'bg-accent text-accent-foreground' : 'hover:bg-accent',
              )}
              onMouseEnter={() => setIndex(i)}
              onClick={() => onSelect(entry.command)}
            >
              <code className="flex-1 truncate font-mono">{entry.command}</code>
              {entry.exitCode !== 0 && (
                <span className="shrink-0 text-size-badge text-red-500">
                  {t('terminalPanel.exitCode', { code: entry.exitCode })}
                </span>
              )}
              {entry.frequency > 1 && (
                <span className="shrink-0 text-size-badge text-muted-foreground">
                  ×{entry.frequency}
                </span>
              )}
              {entry.gitBranch && (
                <span className="shrink-0 text-size-badge text-muted-foreground">
                  {entry.gitBranch}
                </span>
              )}
            </TapTarget>
          ))
        )}
      </div>
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
