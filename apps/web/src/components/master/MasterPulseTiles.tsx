// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

/**
 * 总管动态栏 · 三格数字卡（在跑 / 待确认 / 失败），2026-12-18 从 MasterPulseRail.tsx 拆出。
 */

import { Activity, AlertTriangle, ChevronRight, ShieldCheck } from 'lucide-react'
import { useTranslations } from 'next-intl'

import { cn } from '@/lib/utils'
import { openLoginDialogOnce } from '@/lib/login-dialog-trigger'
import { TapTarget } from '@ihui/ui-react'
import type { MasterPulseRailProps } from './use-master-pulse-rail'

export function MasterPulseTiles({
  loading,
  guest,
  activeCount,
  pending,
  failedCount,
  onOpen,
}: {
  loading: boolean
  guest: boolean
  activeCount: number | null
  pending: number | null
  failedCount: number | null
  onOpen: MasterPulseRailProps['onOpen']
}) {
  const t = useTranslations('masterPulse')
  const tiles = [
    {
      key: 'active',
      label: t('active'),
      value: activeCount,
      icon: Activity,
      tone: 'text-master-green',
      bg: 'bg-master-green-soft',
      onClick: guest
        ? () => openLoginDialogOnce('/master')
        : () => onOpen?.('tasks', { statusGroup: 'running' }),
    },
    {
      key: 'pending',
      label: t('pending'),
      value: pending,
      icon: ShieldCheck,
      tone: 'text-master-gold',
      bg: 'bg-master-gold-soft',
      onClick: guest ? () => openLoginDialogOnce('/master') : () => onOpen?.('approvals'),
    },
    {
      key: 'failed',
      label: t('failed'),
      value: failedCount,
      icon: AlertTriangle,
      tone: 'text-master-red',
      bg: 'bg-master-red-soft',
      onClick: guest
        ? () => openLoginDialogOnce('/master')
        : () => onOpen?.('tasks', { statusGroup: 'failed' }),
    },
  ] as const

  // 三个数字都能点，但读屏只能听到「在跑」「3」两段文字：把去向和条数一起说清楚，
  // 也不拿「—」冒充 0（取不到时说「暂未取到」）。
  const tileLabel = (tile: (typeof tiles)[number]): string => {
    const n = tile.value
    const has = typeof n === 'number'
    if (guest) return t('tileGuestAria', { label: tile.label })
    if (tile.key === 'pending') {
      return has ? t('tilePendingAria', { count: n }) : t('tilePendingUnknownAria')
    }
    if (tile.key === 'failed') {
      return has ? t('tileFailedAria', { count: n }) : t('tileFailedUnknownAria')
    }
    return has ? t('tileActiveAria', { count: n }) : t('tileActiveUnknownAria')
  }

  return (
    <div className="mt-2 grid shrink-0 grid-cols-3 gap-1.5 px-3">
      {tiles.map((tile) => {
        const Icon = tile.icon
        return (
          <TapTarget
            key={tile.key}
            type="button"
            onClick={tile.onClick}
            aria-label={tileLabel(tile)}
            className={cn(
              'group relative flex flex-col items-start gap-0.5 rounded-lg px-2 py-1.5 text-left transition hover:opacity-90',
              tile.bg,
            )}
          >
            <span className={cn('inline-flex items-center gap-1 text-size-caption', tile.tone)}>
              <Icon className="h-3 w-3" aria-hidden />
              {tile.label}
            </span>
            <span className={cn('text-base font-semibold tabular-nums', tile.tone)}>
              {tile.value === null ? (loading ? '…' : '—') : tile.value}
            </span>
            {/* 数字卡能点开对应工作区：给一枚只在悬浮时出现的箭头，别让"能点"靠猜。 */}
            <ChevronRight
              className="pointer-events-none absolute right-1 top-1 h-3 w-3 opacity-0 transition group-hover:opacity-60"
              aria-hidden
            />
          </TapTarget>
        )
      })}
    </div>
  )
}
