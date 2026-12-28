// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import type { ReactNode } from 'react'
import { useTranslations } from 'next-intl'
import { Code, Copy, Filter } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { ExternalLink } from '@/components/icons/lucide-safe'

import { Badge } from '@/components/data'
import { Button, NativeSelect } from '@ihui/ui-react'
import { SearchInput } from '@ihui/ui-react/search-input'
import { copyTextToClipboard } from '@/lib/clipboard'

interface CapabilityDirectoryItem {
  id: string
  name: string
  category: string
  icon: LucideIcon
  summary: string
  maturity: 'A' | 'B' | 'C'
  target: string
  view?: { src?: string; title: string }
}

export interface CapabilityFilterOption {
  value: string
  label: string
}

interface CapabilityFilterConfig {
  value: string
  onChange: (value: string) => void
  allLabel: string
  ariaLabel: string
  options: CapabilityFilterOption[]
}

interface CapabilityDirectoryProps<T extends CapabilityDirectoryItem> {
  items: T[]
  query: string
  onQueryChange: (value: string) => void
  placeholder: string
  filters: CapabilityFilterConfig[]
  maturityMeta: Record<
    CapabilityDirectoryItem['maturity'],
    { label: string; variant: 'primary' | 'warning' | 'default' }
  >
  categoryLabel: Record<string, string>
  cardTestId: string
  listAriaLabel: string
  renderTitleBadges?: (item: T) => ReactNode
  renderMetaBeforeTarget?: (item: T) => ReactNode
  footerLead: string
}

/** 能力目录共享视图：筛选栏 + 卡片列表 + 空态 + 页脚说明。 */
export function CapabilityDirectory<T extends CapabilityDirectoryItem>({
  items,
  query,
  onQueryChange,
  placeholder,
  filters,
  maturityMeta,
  categoryLabel,
  cardTestId,
  listAriaLabel,
  renderTitleBadges,
  renderMetaBeforeTarget,
  footerLead,
}: CapabilityDirectoryProps<T>) {
  const t = useTranslations('common')
  const copyTarget = (target: string) => {
    void copyTextToClipboard(target)
  }

  return (
    <>
      {/* 过滤栏 */}
      <div className="flex flex-col gap-2 min-[640px]:flex-row min-[640px]:items-center">
        <SearchInput
          size="lg"
          wrapperClassName="flex-1"
          value={query}
          onChange={(e) => onQueryChange(e.target.value)}
          placeholder={placeholder}
          autoComplete="off"
        />
        <div className="flex items-center gap-1">
          <Filter className="h-4 w-4 text-muted-foreground" />
          {filters.map((filter) => (
            <NativeSelect
              key={filter.ariaLabel}
              value={filter.value}
              onChange={(e) => filter.onChange(e.target.value)}
              className="rounded-md bg-card px-3 py-2 text-body text-foreground"
              aria-label={filter.ariaLabel}
            >
              <option value="">{filter.allLabel}</option>
              {filter.options.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </NativeSelect>
          ))}
        </div>
      </div>

      {/* 卡片列表 */}
      <ul className="space-y-3" aria-label={listAriaLabel}>
        {items.map((c) => {
          const Icon = c.icon
          const mat = maturityMeta[c.maturity]
          return (
            <li
              key={c.id}
              data-testid={cardTestId}
              data-category={c.category}
              className="group rounded-lg border bg-card p-4 transition-colors hover:border-line-container-strong"
            >
              <div className="flex items-start gap-3">
                <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-primary/10">
                  <Icon className="h-5 w-5 text-primary" />
                </div>
                <div className="min-w-0 flex-1 space-y-2">
                  {/* 标题行 */}
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-medium text-foreground">{c.name}</span>
                    <Badge variant={mat.variant}>{mat.label}</Badge>
                    {renderTitleBadges?.(c)}
                    <Badge variant="default">{categoryLabel[c.category]}</Badge>
                  </div>

                  {/* 摘要 */}
                  <p className="font-[weight:inherit] text-body text-muted-foreground [overflow-wrap:anywhere]">
                    {c.summary}
                  </p>

                  {/* 附加证据与落位 */}
                  <div className="font-[weight:inherit] space-y-1 text-label text-muted-foreground">
                    {renderMetaBeforeTarget?.(c)}
                    <div className="flex flex-wrap items-center gap-1.5">
                      <Code className="h-3 w-3 shrink-0" />
                      <code className="font-[weight:inherit] min-w-0 max-w-full rounded-md bg-muted px-1.5 py-0.5 font-mono text-label [overflow-wrap:anywhere]">
                        {c.target}
                      </code>
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        aria-label={t('capabilityCopyPathAria', { target: c.target })}
                        onClick={() => copyTarget(c.target)}
                      >
                        <Copy className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  </div>

                  {/* 挂载视图(若有) */}
                  {c.view && (
                    <div className="font-[weight:inherit] flex items-center gap-1.5 text-label">
                      <ExternalLink className="h-3 w-3 text-primary" />
                      <span className="text-muted-foreground">
                        {t('capabilityMountedView')}
                        <a
                          href={c.view.src}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-primary underline-offset-2 hover:underline"
                        >
                          {c.view.title}
                        </a>
                        <span className="ml-2 font-mono text-muted-foreground">
                          sandbox=allow-scripts
                        </span>
                      </span>
                    </div>
                  )}
                </div>
              </div>
            </li>
          )
        })}
        {items.length === 0 && (
          <li className="font-[weight:inherit] rounded-md border border-line-container border-dashed p-8 text-center text-body text-muted-foreground">
            {t('capabilityEmpty')}
          </li>
        )}
      </ul>

      <footer className="font-[weight:inherit] pt-2 text-label text-muted-foreground">
        <p>
          {t('capabilityFooterPrefix', { lead: footerLead })}
          <code className="mx-1 font-mono">PROJECT_PLAN.md</code>
          {t('capabilityFooterSuffix')}
        </p>
      </footer>
    </>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
