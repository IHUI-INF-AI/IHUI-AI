// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { useLocale, useTranslations } from 'next-intl'

import { Card, CardContent, CardFooter, CardHeader, Button, Badge } from '@ihui/ui-react'
import { cn } from '@/lib/utils'
import { Tooltip } from '@/components/feedback'
import { formatCompact } from '@ihui/shared/utils/number-format'
import type {
  RegistryItem,
  RegistryInstallStatus,
  RegistryUpstreamSource,
  RegistrySourceType,
} from '@ihui/types'

const SOURCE_BADGE: Record<
  RegistryUpstreamSource,
  { label: string; labelKey?: string; cls: string }
> = {
  github: {
    label: 'GitHub',
    cls: 'bg-slate-100 text-slate-700 dark:bg-slate-900 dark:text-slate-300',
  },
  npm: { label: 'npm', cls: 'bg-rose-100 text-rose-700 dark:bg-rose-950 dark:text-rose-300' },
  mcp_marketplace: {
    label: 'Marketplace',
    cls: 'bg-purple-100 text-purple-700 dark:bg-purple-950 dark:text-purple-300',
  },
  custom: {
    label: '',
    labelKey: 'sourceCustom',
    cls: 'bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-300',
  },
}

const STATUS_BADGE: Record<RegistryInstallStatus, { labelKey: string; cls: string }> = {
  not_installed: {
    labelKey: 'statusNotInstalled',
    cls: 'bg-slate-100 text-slate-600 dark:bg-slate-900 dark:text-slate-400',
  },
  installed: {
    labelKey: 'statusInstalled',
    cls: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300',
  },
  upgradable: {
    labelKey: 'statusUpgradable',
    cls: 'bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-300',
  },
  failed: {
    labelKey: 'statusFailed',
    cls: 'bg-rose-100 text-rose-700 dark:bg-rose-950 dark:text-rose-300',
  },
}

const TYPE_LABEL: Record<RegistrySourceType, string> = {
  mcp: 'MCP',
  skill: 'Skill',
  plugin: 'Plugin',
}

interface RegistryItemCardProps {
  item: RegistryItem
  installStatus: RegistryInstallStatus
  installing?: boolean
  onInstall?: (item: RegistryItem) => void
}

export function RegistryItemCard({
  item,
  installStatus,
  installing,
  onInstall,
}: RegistryItemCardProps) {
  const t = useTranslations('registryCard')
  const locale = useLocale()
  const src = SOURCE_BADGE[item.source]
  const st = STATUS_BADGE[installStatus]
  const canInstall = installStatus === 'not_installed' || installStatus === 'failed'
  const canUpgrade = installStatus === 'upgradable'

  return (
    <Card className="flex flex-col transition-colors hover:bg-accent/30">
      <CardHeader className="pb-3">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0 space-y-1">
            <div className="flex items-center gap-2">
              <Badge
                variant="outline"
                className="shrink-0 text-label font-medium text-muted-foreground"
              >
                {TYPE_LABEL[item.sourceType]}
              </Badge>
              <Tooltip content={item.name}>
                <h3 className="truncate font-semibold leading-tight">{item.name}</h3>
              </Tooltip>
            </div>
            {item.description && (
              <p className="font-[weight:inherit] line-clamp-2 text-body text-muted-foreground">
                {item.description}
              </p>
            )}
          </div>
          <Badge
            variant="outline"
            className={cn(
              'h-auto border-transparent hover:bg-transparent',
              cn('shrink-0 rounded-md px-2 py-0.5 text-label font-medium', st.cls),
            )}
          >
            {t(st.labelKey)}
          </Badge>
        </div>
      </CardHeader>

      <CardContent className="flex-1 min-w-0 space-y-3 pb-3">
        <div className="font-[weight:inherit] flex flex-wrap items-center gap-2 text-label text-muted-foreground">
          <span className={cn('rounded-md px-1.5 py-0.5 font-medium', src.cls)}>
            {src.labelKey ? t(src.labelKey) : src.label}
          </span>
          {item.version && <span>v{item.version}</span>}
          {item.author && <span className="truncate">· {item.author}</span>}
        </div>

        <div className="font-[weight:inherit] flex items-center gap-4 text-label text-muted-foreground">
          <span>{t('downloads', { count: formatCompact(item.installCount, locale) })}</span>
          <span>{t('heat', { count: formatCompact(item.heatScore, locale) })}</span>
          <span>
            {t('quality', { score: item.qualityScore > 0 ? item.qualityScore.toFixed(1) : '-' })}
          </span>
        </div>

        {item.tags.length > 0 && (
          <div className="flex flex-wrap gap-1">
            {item.tags.slice(0, 5).map((tag) => (
              <span
                key={tag}
                className="font-[weight:inherit] rounded-md bg-muted px-1.5 py-0.5 text-label text-muted-foreground"
              >
                {tag}
              </span>
            ))}
          </div>
        )}
      </CardContent>

      <CardFooter className="pt-0">
        {canInstall && (
          <Button
            size="sm"
            className="w-full"
            disabled={installing}
            onClick={() => onInstall?.(item)}
          >
            {installing ? t('installing') : t('install')}
          </Button>
        )}
        {canUpgrade && (
          <Button
            size="sm"
            variant="tertiary"
            className="w-full"
            disabled={installing}
            onClick={() => onInstall?.(item)}
          >
            {installing ? t('upgrading') : t('upgrade')}
          </Button>
        )}
        {installStatus === 'installed' && (
          <span className="font-[weight:inherit] w-full text-center text-label text-muted-foreground">
            {t('upToDate')}
          </span>
        )}
      </CardFooter>
    </Card>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
