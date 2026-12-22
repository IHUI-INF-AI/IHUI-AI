// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 用量账本 › 筛选条（周期 / 关键词 / 仅失败 / 仅重试）。
 */
import { Search } from 'lucide-react'
import { Button, Input, Label } from '@ihui/ui-react'

const PERIODS = [
  { value: 'today', label: '今天' },
  { value: '7d', label: '近 7 天' },
  { value: '30d', label: '近 30 天' },
  { value: 'all', label: '全部' },
] as const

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
  return (
    <div className="flex flex-wrap items-end gap-2">
      <div className="space-y-1">
        <Label htmlFor="magpie-usage-period" className="text-label text-muted-foreground">
          统计周期
        </Label>
        <select
          id="magpie-usage-period"
          value={props.period}
          onChange={(e) => props.onPeriodChange(e.target.value)}
          className="h-9 rounded-md bg-background px-2 text-label outline-none ring-1 ring-line-container focus:ring-2 focus:ring-line-focus"
        >
          {PERIODS.map((p) => (
            <option key={p.value} value={p.value}>
              {p.label}
            </option>
          ))}
        </select>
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
            关键词（模型 / 来源 / Agent / 账号 / 用途）
          </Label>
          <Input
            id="magpie-usage-q"
            value={props.qInput}
            onChange={(e) => props.onQInputChange(e.target.value)}
            placeholder="例如 claude / codex / pool"
            aria-label="搜索用量请求"
          />
        </div>
        <Button size="sm" variant="outline" type="submit">
          <Search className="h-4 w-4" aria-hidden />
          搜索
        </Button>
      </form>
      <label className="flex h-9 items-center gap-1.5 text-label">
        <input
          type="checkbox"
          checked={props.failedOnly}
          onChange={(e) => props.onFailedOnlyChange(e.target.checked)}
        />
        仅失败
      </label>
      <label className="flex h-9 items-center gap-1.5 text-label">
        <input
          type="checkbox"
          checked={props.retriedOnly}
          onChange={(e) => props.onRetriedOnlyChange(e.target.checked)}
        />
        仅重试
      </label>
    </div>
  )
}
