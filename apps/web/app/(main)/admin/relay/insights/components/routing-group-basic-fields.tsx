// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

/** 路由组基础字段（2026-12-21）：slug / 展示名 / 选路策略 / 会话保持。 */
import { useTranslations } from 'next-intl'
import { Input, Label, NativeSelect } from '@ihui/ui-react'
import {
  ROUTING_STAYS_OPTIONS,
  ROUTING_STRATEGY_OPTIONS,
  type RoutingStays,
  type RoutingStrategy,
} from './routing-group-types'

type TFn = (key: string, values?: Record<string, string | number>) => string
const SELECT_CLS =
  'h-9 w-full rounded-md bg-background px-2 text-label outline-none ring-1 ring-line-container focus:ring-2 focus:ring-line-focus'

export function RoutingGroupBasicFields({
  slug,
  onSlugChange,
  slugDisabled,
  displayName,
  onDisplayNameChange,
  strategy,
  onStrategyChange,
  stays,
  onStaysChange,
}: {
  slug: string
  onSlugChange: (value: string) => void
  slugDisabled: boolean
  displayName: string
  onDisplayNameChange: (value: string) => void
  strategy: RoutingStrategy
  onStrategyChange: (value: RoutingStrategy) => void
  stays: RoutingStays
  onStaysChange: (value: RoutingStays) => void
}) {
  const t = useTranslations('admin.routingGroupBasicFields') as unknown as TFn
  return (
    <div className="grid gap-2 md:grid-cols-2">
      <div className="space-y-1">
        <Label htmlFor="rg-slug">{t('slugLabel')}</Label>
        <Input
          id="rg-slug"
          value={slug}
          disabled={slugDisabled}
          onChange={(e) => onSlugChange(e.target.value)}
          placeholder="coder"
        />
      </div>
      <div className="space-y-1">
        <Label htmlFor="rg-name">{t('displayName')}</Label>
        <Input
          id="rg-name"
          value={displayName}
          onChange={(e) => onDisplayNameChange(e.target.value)}
          placeholder={t('displayPlaceholder')}
        />
      </div>
      <div className="space-y-1">
        <Label htmlFor="rg-strategy">{t('strategyLabel')}</Label>
        <NativeSelect
          id="rg-strategy"
          value={strategy}
          onChange={(e) => onStrategyChange(e.target.value as RoutingStrategy)}
          className={SELECT_CLS}
        >
          {ROUTING_STRATEGY_OPTIONS.map((o) => (
            <option key={o.value} value={o.value}>
              {t(o.labelKey)}
            </option>
          ))}
        </NativeSelect>
      </div>
      <div className="space-y-1">
        <Label htmlFor="rg-stays">{t('staysLabel')}</Label>
        <NativeSelect
          id="rg-stays"
          value={stays}
          onChange={(e) => onStaysChange(e.target.value as RoutingStays)}
          className={SELECT_CLS}
        >
          {ROUTING_STAYS_OPTIONS.map((o) => (
            <option key={o.value} value={o.value}>
              {t(o.labelKey)}
            </option>
          ))}
        </NativeSelect>
      </div>
    </div>
  )
}
