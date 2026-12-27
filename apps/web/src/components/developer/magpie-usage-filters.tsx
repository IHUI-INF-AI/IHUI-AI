// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 用量账本 › 筛选条（周期 / 关键词 / 仅失败 / 仅重试）。
 */
import { useTranslations } from 'next-intl'
import { Search } from 'lucide-react'
import { Button, Label, NativeSelect } from '@ihui/ui-react'
import { SearchInput } from '@ihui/ui-react/search-input'

const PERIODS = [
  { value: 'today', labelKey: 'periodToday' },
  { value: '7d', labelKey: 'period7d' },
  { value: '30d', labelKey: 'period30d' },
  { value: 'all', labelKey: 'periodAll' },
] as const

type TFn = (key: string, values?: Record<string, string | number>) => string

interface Props {
  period: string
  onPeriodChange: (period: string) => void
  qInput: string
  onQInputChange: (q: string) => void
  onApplyQ: () => void
  failedOnly: boolean
  onFailedOnlyChange: (value: boolean) => void
  retriedOnly: boolean
  onRetriedOnlyChange: (value: boolean) => void
}

export function MagpieUsageFilters(props: Props) {
  const t = useTranslations('admin.magpieUsageFilters') as unknown as TFn
  return (
    <div className="flex flex-wrap items-end gap-2">
      <div className="space-y-1">
        <Label htmlFor="magpie-usage-period" className="text-label text-muted-foreground">
          {t('periodLabel')}
        </Label>
        <NativeSelect
          id="magpie-usage-period"
          value={props.period}
          onChange={(e) => props.onPeriodChange(e.target.value)}
          className="h-9 rounded-md bg-background px-2 text-label outline-none ring-1 ring-line-container focus:ring-2 focus:ring-line-focus"
        >
          {PERIODS.map((p) => (
            <option key={p.value} value={p.value}>
              {t(p.labelKey)}
            </option>
          ))}
        </NativeSelect>
      </div>
      <form
        className="flex min-w-[220px] flex-1 flex-wrap items-end gap-2"
        onSubmit={(e) => {
          e.preventDefault()
          props.onApplyQ()
        }}
      >
        <div className="min-w-[180px] flex-1 space-y-1">
          <Label htmlFor="magpie-usage-q" className="text-label text-muted-foreground">
            {t('keywordLabel')}
          </Label>
          <SearchInput
            id="magpie-usage-q"
            value={props.qInput}
            onChange={(e) => props.onQInputChange(e.target.value)}
            placeholder={t('keywordPlaceholder')}
            aria-label={t('searchAria')}
            wrapperClassName="w-full"
          />
        </div>
        <Button size="sm" variant="outline" type="submit">
          <Search className="h-4 w-4" aria-hidden />
          {t('search')}
        </Button>
      </form>
      <label className="flex h-9 items-center gap-1.5 text-label">
        <input
          type="checkbox"
          checked={props.failedOnly}
          onChange={(e) => props.onFailedOnlyChange(e.target.checked)}
        />
        {t('failedOnly')}
      </label>
      <label className="flex h-9 items-center gap-1.5 text-label">
        <input
          type="checkbox"
          checked={props.retriedOnly}
          onChange={(e) => props.onRetriedOnlyChange(e.target.checked)}
        />
        {t('retriedOnly')}
      </label>
    </div>
  )
}
