// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { RotateCcw } from 'lucide-react'
import { useTranslations } from 'next-intl'

import { cn } from '@/lib/utils'
import { Button, Input, Label } from '@ihui/ui-react'
import { TYPE_TABS, STATUS_TABS, inputSm } from './helpers'
import type { SearchState } from './types'

interface FeedbackFilterProps {
  type: string
  status: string
  search: SearchState
  onTypeChange: (v: string) => void
  onStatusChange: (v: string) => void
  onSearchChange: (s: SearchState) => void
  onReset: () => void
}

function renderTabs(
  tabs: { value: string; labelKey: string }[],
  value: string,
  onChange: (v: string) => void,
  prefix: 'type' | 'status',
  tf: (k: string) => string,
) {
  return (
    <div className="flex flex-wrap items-center gap-1 rounded-lg bg-muted-soft p-1">
      {tabs.map((tab) => (
        <Button variant="ghost" size="auto" padX="3" padY="1.5"
          key={tab.value}
          type="button"
          onClick={() => onChange(tab.value)}
          className={cn(
            'text-body font-medium shadow-none hover:bg-transparent',
            value === tab.value
              ? 'bg-background text-foreground shadow-elevation-sm hover:bg-background'
              : 'text-muted-foreground hover:text-foreground',
          )}
        >
          {tf(`${prefix}_${tab.labelKey}`)}
        </Button>
      ))}
    </div>
  )
}

export function FeedbackFilter({
  type,
  status,
  search,
  onTypeChange,
  onStatusChange,
  onSearchChange,
  onReset,
}: FeedbackFilterProps) {
  const t = useTranslations('admin.feedbacks')
  const tf = useTranslations('feedback')
  const tc = useTranslations('common')

  return (
    <>
      <div className="flex flex-col gap-2 min-[768px]:flex-row min-[768px]:items-center min-[768px]:justify-between">
        {renderTabs(TYPE_TABS, type, onTypeChange, 'type', tf)}
        {renderTabs(STATUS_TABS, status, onStatusChange, 'status', tf)}
      </div>

      <div className="flex flex-wrap items-end gap-2">
        <div className="space-y-1.5">
          <Label className="text-label">{t('title_col')}</Label>
          <Input
            className={inputSm}
            value={search.title}
            onChange={(e) => onSearchChange({ ...search, title: e.target.value })}
            placeholder={t('title_col')}
          />
        </div>
        <div className="space-y-1.5">
          <Label className="text-label">{t('creator')}</Label>
          <Input
            className={inputSm}
            value={search.creator}
            onChange={(e) => onSearchChange({ ...search, creator: e.target.value })}
            placeholder={t('creator')}
          />
        </div>
        <div className="space-y-1.5">
          <Label className="text-label">{t('createdAt')}</Label>
          <Input
            type="date"
            className={inputSm}
            value={search.createdAt}
            onChange={(e) => onSearchChange({ ...search, createdAt: e.target.value })}
          />
        </div>
        <Button variant="outline" size="sm" onClick={onReset}>
          <RotateCcw className="h-4 w-4" />
          {tc('reset')}
        </Button>
      </div>
    </>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
