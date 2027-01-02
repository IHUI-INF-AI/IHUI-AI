// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { useTranslations } from 'next-intl'
import { Button, Loading, TapTarget } from '@ihui/ui-react'
import { SearchInput } from '@ihui/ui-react/search-input'
import { cn } from '@/lib/utils'
import { ErrorState } from '@/components/common/ErrorState'
import type { ContextType, Mention } from '@ihui/shared/context/index'

interface MentionSearchProps {
  /** 当前激活的 type tab */
  activeType: ContextType
  onTypeChange: (t: ContextType) => void
  /** 搜索关键字 */
  query: string
  onQueryChange: (q: string) => void
  /** 结果列表 */
  results: Mention[]
  isLoading?: boolean
  /** 搜索失败说明;非空时错误态覆盖结果区并提供重试 */
  error?: string | null
  onRetry?: () => void
  total?: number
  /** 选中某个结果 */
  onSelect?: (m: Mention) => void
  selectedId?: string
  className?: string
}

const TYPE_TABS = [
  { value: 'file', labelKey: 'typeFile' },
  { value: 'folder', labelKey: 'typeFolder' },
  { value: 'symbol', labelKey: 'typeSymbol' },
  { value: 'database', labelKey: 'typeDatabase' },
  { value: 'web', labelKey: 'typeWeb' },
] as const

const TYPE_BADGE: Record<ContextType, string> = {
  file: 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300',
  folder: 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300',
  symbol: 'bg-indigo-100 text-indigo-700 dark:bg-muted-soft dark:text-indigo-300',
  database: 'bg-emerald-100 text-emerald-700 dark:bg-success-tint dark:text-emerald-300',
  web: 'bg-blue-100 text-blue-700 dark:bg-info-tint dark:text-blue-300',
}

export function MentionSearch({
  activeType,
  onTypeChange,
  query,
  onQueryChange,
  results,
  isLoading,
  error,
  onRetry,
  total,
  onSelect,
  selectedId,
  className,
}: MentionSearchProps) {
  const t = useTranslations('mentionSearch')
  const tc = useTranslations('contextHub')
  return (
    <div className={cn('flex flex-col gap-3', className)}>
      {/* 全项目统一搜索框(共享 SearchInput 圆角输入井) */}
      <div className="relative">
        <SearchInput
          value={query}
          onChange={(e) => onQueryChange(e.target.value)}
          placeholder={tc('searchPlaceholder', {
            type: tc(TYPE_TABS.find((tab) => tab.value === activeType)?.labelKey ?? 'typeFile'),
          })}
          aria-label={t('keywordAriaLabel')}
        />
        {isLoading && (
          <Loading iconOnly size="md" className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        )}
      </div>

      <div
        className="flex flex-nowrap gap-1 overflow-x-auto"
        role="tablist"
        aria-label={t('mentionTypeAriaLabel')}
      >
        {TYPE_TABS.map((tab) => (
          <Button variant="ghost" size="auto" padX="2.5" padY="1"
            key={tab.value}
            type="button"
            role="tab"
            aria-selected={activeType === tab.value}
            onClick={() => onTypeChange(tab.value)}
            className={'hover:bg-transparent hover:text-current text-inherit gap-0 justify-start whitespace-normal font-normal ' + (cn( 'whitespace-nowrap min-[768px]:shrink-0 rounded-md text-label font-medium transition-colors', activeType === tab.value ? 'bg-cta text-cta-foreground' : 'bg-muted text-muted-foreground hover:bg-accent hover:text-accent-foreground', ))}
          >
            {tc(tab.labelKey)}
          </Button>
        ))}
      </div>

      <div className="flex items-center justify-between px-1 text-label text-muted-foreground">
        <span>{tc('resultCount', { count: total ?? results.length })}</span>
      </div>

      <div className="max-h-[420px] space-y-1 overflow-y-auto rounded-lg bg-card p-1.5">
        {error ? (
          <ErrorState dense message={t('searchFailed')} hint={error} onRetry={onRetry} />
        ) : results.length === 0 ? (
          <div className="py-6 text-center text-body text-muted-foreground">
            {isLoading ? tc('searching') : tc('noResultHint')}
          </div>
        ) : (
          results.map((m) => (
            <TapTarget
              key={m.id}
              type="button"
              onClick={() => onSelect?.(m)}
              className={cn(
                'flex w-full items-start gap-2 rounded-md px-2.5 py-2 text-left transition-colors hover:bg-accent',
                selectedId === m.id && 'bg-accent',
              )}
            >
              <span
                className={cn(
                  'mt-0.5 shrink-0 rounded-md px-1.5 py-0.5 text-size-badge font-medium',
                  TYPE_BADGE[m.type],
                )}
              >
                {m.type}
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-body font-medium">{m.label}</p>
                {m.detail && (
                  <p className="truncate text-label text-muted-foreground">{m.detail}</p>
                )}
                {m.insertText && (
                  <code className="mt-1 inline-block max-w-full truncate rounded-md bg-muted px-1.5 py-0.5 text-size-badge text-muted-foreground">
                    {m.insertText}
                  </code>
                )}
              </div>
            </TapTarget>
          ))
        )}
      </div>
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠