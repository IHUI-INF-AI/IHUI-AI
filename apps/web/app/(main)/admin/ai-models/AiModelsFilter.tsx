// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'
import { Plus, RotateCcw } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { Button, NativeSelect } from '@ihui/ui-react'
import { SearchInput } from '@ihui/ui-react/search-input'
import { AdminPageTitle } from '@/components/common'

export type StatusFilter = 'all' | 'enabled' | 'disabled'
export type PublicFilter = 'all' | 'true' | 'false'

interface Props {
  search: string
  onSearchChange: (v: string) => void
  provider: string
  providers: string[]
  onProviderChange: (v: string) => void
  status: StatusFilter
  onStatusChange: (v: StatusFilter) => void
  publicFilter: PublicFilter
  onPublicChange: (v: PublicFilter) => void
  onCreate: () => void
}

type TFn = (key: string, values?: Record<string, string | number>) => string
const SELECT_CLASS =
  'h-9 rounded-md border border-line-container bg-background px-2.5 text-label text-foreground outline-none focus-visible:ring-2 focus-visible:ring-line-focus'

export function AiModelsFilter({
  search,
  onSearchChange,
  provider,
  providers,
  onProviderChange,
  status,
  onStatusChange,
  publicFilter,
  onPublicChange,
  onCreate,
}: Props) {
  const t = useTranslations('adminAiModels') as unknown as TFn
  const hasFilter = provider !== '' || status !== 'all' || publicFilter !== 'all' || search !== ''

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <AdminPageTitle className="flex min-w-0 items-center gap-2">
          <span className="truncate">{t('pageTitle')}</span>
        </AdminPageTitle>
        <Button size="sm" className="shrink-0" onClick={onCreate}>
          <Plus className="h-4 w-4 shrink-0" />
          <span className="whitespace-nowrap">{t('add')}</span>
        </Button>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <SearchInput
          placeholder={t('searchPlaceholder')}
          value={search}
          onChange={(e) => onSearchChange(e.target.value)}
          wrapperClassName="w-full max-w-sm"
        />
        <NativeSelect
          className={SELECT_CLASS}
          value={provider}
          onChange={(e) => onProviderChange(e.target.value)}
          aria-label={t('filterByProvider')}
        >
          <option value="">{t('allProviders')}</option>
          {providers.map((item) => (
            <option key={item} value={item}>
              {item}
            </option>
          ))}
        </NativeSelect>
        <NativeSelect
          className={SELECT_CLASS}
          value={status}
          onChange={(e) => onStatusChange(e.target.value as StatusFilter)}
          aria-label={t('filterByStatus')}
        >
          <option value="all">{t('allStatuses')}</option>
          <option value="enabled">{t('statusEnabled')}</option>
          <option value="disabled">{t('statusDisabled')}</option>
        </NativeSelect>
        <NativeSelect
          className={SELECT_CLASS}
          value={publicFilter}
          onChange={(e) => onPublicChange(e.target.value as PublicFilter)}
          aria-label={t('filterByPublic')}
        >
          <option value="all">{t('allPublic')}</option>
          <option value="true">{t('publicYes')}</option>
          <option value="false">{t('publicNo')}</option>
        </NativeSelect>
        {hasFilter && (
          <Button
            variant="ghost"
            size="sm"
            onClick={() => {
              onSearchChange('')
              onProviderChange('')
              onStatusChange('all')
              onPublicChange('all')
            }}
          >
            <RotateCcw className="h-3.5 w-3.5" />
            {t('reset')}
          </Button>
        )}
      </div>
    </>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠