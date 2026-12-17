// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { cn } from '@/lib/utils'
import { TapTarget } from '@ihui/ui-react'
import type { SymbolResult } from '@ihui/shared/context/index'

interface SymbolSearchResultProps {
  symbol: SymbolResult
  selected?: boolean
  onSelect?: (s: SymbolResult) => void
}

const KIND_BADGE: Record<SymbolResult['kind'], string> = {
  function: 'bg-indigo-100 text-indigo-700 dark:bg-indigo-900/40 dark:text-indigo-300',
  class: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300',
  interface: 'bg-blue-100 text-blue-700 dark:bg-blue-900/40 dark:text-blue-300',
  type: 'bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-300',
  variable: 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300',
  constant: 'bg-pink-100 text-pink-700 dark:bg-pink-900/40 dark:text-pink-300',
}

const KIND_LABEL: Record<SymbolResult['kind'], string> = {
  function: 'fn',
  class: 'class',
  interface: 'iface',
  type: 'type',
  variable: 'var',
  constant: 'const',
}

export function SymbolSearchResult({ symbol, selected, onSelect }: SymbolSearchResultProps) {
  return (
    <TapTarget
      type="button"
      onClick={() => onSelect?.(symbol)}
      className={cn(
        'flex w-full items-start gap-2 rounded-md border border-stroke-default bg-card px-3 py-2 text-left transition-colors hover:bg-accent/60',
        selected && 'border-stroke-selected bg-accent',
      )}
    >
      <span
        className={cn(
          'mt-0.5 shrink-0 rounded-md px-1.5 py-0.5 text-size-badge font-semibold uppercase',
          KIND_BADGE[symbol.kind],
        )}
      >
        {KIND_LABEL[symbol.kind]}
      </span>
      <div className="min-w-0 flex-1">
        <p className="truncate text-body font-medium">{symbol.name}</p>
        <p className="truncate text-label text-muted-foreground">
          {symbol.filePath}:{symbol.line}
        </p>
        {symbol.detail && (
          <p className="mt-1 line-clamp-2 text-label text-muted-foreground">{symbol.detail}</p>
        )}
      </div>
    </TapTarget>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
