// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
'use client'

import { useTranslations } from 'next-intl'
import type { Ref } from 'react'
import { Button } from '@ihui/ui-react'
import { SearchInput } from '@ihui/ui-react/search-input'

import type { UnifiedStatusFilter } from './created-agents-unified-label'

/** 「全部（三套）」的清单 / 组织两种看法切换。 */
export function UnifiedLayoutToggle({
  layout,
  onLayout,
}: {
  layout: 'list' | 'org'
  onLayout: (layout: 'list' | 'org') => void
}) {
  const t = useTranslations('createdAgentsAll')
  return (
    <div className="mb-3 flex justify-end">
      <div className="inline-flex rounded-md bg-master-surface p-0.5">
        {(
          [
            { key: 'list', label: t('layoutList') },
            { key: 'org', label: t('layoutOrg') },
          ] as const
        ).map((option) => (
          <Button variant="ghost" size="auto" padX="2.5" padY="0.5"
            key={option.key}
            type="button"
            onClick={() => onLayout(option.key)}
            aria-pressed={layout === option.key}
            className={'hover:bg-transparent hover:text-current text-inherit gap-0 justify-start whitespace-normal font-normal ' + (`rounded .5 text-size-caption transition ${ layout === option.key ? 'bg-master-soft-3 text-master-ink' : 'text-master-ink-muted hover:text-master-ink' }`)}
          >
            {option.label}
          </Button>
        ))}
      </div>
    </div>
  )
}

/** 状态档：一份清单三种看法（2026-12-14）。计数按全量给，不随关键字变。 */
export function UnifiedStatusFilters({
  value,
  onChange,
  counts,
}: {
  value: UnifiedStatusFilter
  onChange: (next: UnifiedStatusFilter) => void
  counts: Record<UnifiedStatusFilter, number>
}) {
  const t = useTranslations('createdAgentsAll')
  return (
    <div className="mb-3 flex flex-wrap items-center gap-1">
      {(
        [
          { key: 'all', label: t('filterAll') },
          { key: 'dispatchable', label: t('filterDispatchable') },
          { key: 'stopped', label: t('filterStopped') },
          { key: 'failed', label: t('filterFailed') },
        ] as const
      ).map((option) => (
        <Button variant="ghost" size="auto" padX="2" padY="0.5"
          key={option.key}
          type="button"
          onClick={() => onChange(option.key)}
          aria-pressed={value === option.key}
          className={'hover:bg-transparent hover:text-current text-inherit gap-0 justify-start whitespace-normal font-normal ' + (`rounded-md border .5 text-size-caption transition ${ value === option.key ? 'border-line-selected bg-master-soft-3 text-master-ink' : 'border-line-container bg-master-surface text-master-ink-muted hover:text-master-ink' }`)}
        >
          {option.label}
          <span className="ml-1 text-master-ink-faint tabular-nums">{counts[option.key]}</span>
        </Button>
      ))}
    </div>
  )
}

/** 清单 / 组织两种看法共用的搜索条：搜索词与「在用的 / 回收站」共用 ctx.keyword（2026-12-16）。 */
export function UnifiedSearchRow({
  keyword,
  onChangeKeyword,
  shownCount,
  totalCount,
  inputRef,
}: {
  keyword: string
  onChangeKeyword: (value: string) => void
  shownCount: number
  totalCount: number
  inputRef?: Ref<HTMLInputElement>
}) {
  const t = useTranslations('createdAgentsAll')
  const keywordLc = keyword.trim().toLowerCase()
  return (
    <div className="mb-3 flex flex-wrap items-center gap-2">
      <SearchInput
        ref={inputRef}
        value={keyword}
        onChange={(event) => onChangeKeyword(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === 'Escape' && keyword) {
            event.stopPropagation()
            onChangeKeyword('')
          }
        }}
        placeholder={t('searchPlaceholder')}
        aria-label={t('searchAria')}
        wrapperClassName="w-full max-w-[260px]"
      />
      {keywordLc && (
        <span className="text-size-caption text-master-ink-faint">
          {t('hitCount', { shown: shownCount, total: totalCount })}
        </span>
      )}
    </div>
  )
}
