// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { useTranslations } from 'next-intl'
import { MessageSquare } from 'lucide-react'
import { Badge, TapTarget } from '@ihui/ui-react'
import { cn } from '@/lib/utils'
import type { ImAdapterConfig, ImGatewayStatus, ImPlatformMeta } from '@ihui/types'
import type { PlatformStatusView } from './types'

type TFn = (key: string, values?: Record<string, string | number>) => string

interface PlatformListProps {
  platforms: ImPlatformMeta[]
  adapters: ImAdapterConfig[]
  statuses: ImGatewayStatus[]
  selected: string | undefined
  onSelect: (platform: string) => void
}

/** 计算每个平台的展示状态(configured / enabled / none) */
function buildStatusViews(
  platforms: ImPlatformMeta[],
  adapters: ImAdapterConfig[],
  statuses: ImGatewayStatus[],
): PlatformStatusView[] {
  const adapterMap = new Map<string, ImAdapterConfig>(adapters.map((a) => [a.platform, a]))
  const statusMap = new Map<string, ImGatewayStatus>(statuses.map((s) => [s.platform, s]))
  return platforms.map<PlatformStatusView>((p) => {
    const adapter = adapterMap.get(p.platform)
    const status = statusMap.get(p.platform)
    const state: PlatformStatusView['state'] = adapter
      ? adapter.enabled
        ? 'enabled'
        : 'configured'
      : 'none'
    return {
      platform: p.platform,
      displayName: p.displayName,
      icon: p.icon,
      state,
      connected: status?.connected ?? false,
      messageCount: status?.messageCount ?? 0,
      lastMessageAt: status?.lastMessageAt,
      error: status?.error,
    }
  })
}

const STATE_BADGE: Record<PlatformStatusView['state'], { labelKey: string; className: string }> = {
  enabled: {
    labelKey: 'enabled',
    className: 'bg-green-500/10 text-green-700 dark:text-green-400',
  },
  configured: {
    labelKey: 'configured',
    className: 'bg-amber-500/10 text-amber-700 dark:text-amber-400',
  },
  none: {
    labelKey: 'none',
    className: 'bg-muted text-muted-foreground',
  },
}

export default function PlatformList({
  platforms,
  adapters,
  statuses,
  selected,
  onSelect,
}: PlatformListProps) {
  const t = useTranslations('admin.imPlatformList') as unknown as TFn
  const views = React.useMemo(
    () => buildStatusViews(platforms, adapters, statuses),
    [platforms, adapters, statuses],
  )

  if (platforms.length === 0) {
    return (
      <div className="rounded-lg bg-card p-3 text-center text-body text-muted-foreground">
        {t('empty')}
      </div>
    )
  }

  return (
    <nav className="space-y-1" aria-label={t('ariaList')}>
      {views.map((v) => {
        const isSelected = selected === v.platform
        const badge = STATE_BADGE[v.state]
        return (
          <TapTarget
            key={v.platform}
            type="button"
            onClick={() => onSelect(v.platform)}
            aria-current={isSelected ? 'true' : undefined}
            className={cn(
              'flex w-full items-center gap-2 rounded-md px-3 py-2 text-left text-body transition-colors',
              'hover:bg-muted/60 focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-line-focus',
              isSelected && 'bg-muted',
            )}
          >
            <span
              className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-muted text-label font-medium"
              aria-hidden
            >
              {v.icon ?? v.displayName.slice(0, 1)}
            </span>
            <span className="min-w-0 flex-1">
              <span className="block truncate font-medium">{v.displayName}</span>
              <span className="flex items-center gap-1 text-label text-muted-foreground">
                <MessageSquare className="h-3 w-3" aria-hidden />
                <span className="tabular-nums">{v.messageCount}</span>
                <span aria-hidden>·</span>
                <span>{v.connected ? t('connected') : t('disconnected')}</span>
              </span>
            </span>
            <Badge variant="outline" className={cn('text-label', badge.className)}>
              {t(badge.labelKey)}
            </Badge>
          </TapTarget>
        )
      })}
    </nav>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠