// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import Link from 'next/link'
import { useTranslations } from 'next-intl'
import { Layers, Sparkles } from 'lucide-react'

import { BrandIcon } from '@/components/ai/brand-icon'
import { cn } from '@/lib/utils'
import { PROVIDER_GROUPS, PROVIDER_GROUP_LABEL } from './helpers'
import { resolveVendorDisplayName } from '@/components/chat/fallback-models'
import type { Provider, ProviderGroup } from './types'

interface Props {
  active: Provider | 'all'
  /** 目录里出现、但未登记进静态分组的 provider(兜底成「其他」组,保证有模型必有入口) */
  extraProviders?: string[]
  /** 各厂商当前可用模型数(2026-12-16 立):只给有模型的厂商挂数字,避免 94 个厂商盲点 */
  providerCounts?: Record<string, number>
  /** 全站当前可用模型总数(挂在「全部」上) */
  totalCount?: number
}

const GROUP_ORDER: ProviderGroup[] = [
  'international',
  'domestic',
  'inference',
  'cloud',
  'aggregator',
  'local',
]

/**
 * 模型市场厂商 nav:
 * - 紧凑 pill 风格(对齐 FilterChip)+ BrandIcon(厂商真实矢量 SVG)
 * - 6 个分组 inline label 分组(国际/国内/推理/云/聚合/本地),降低 80+ 厂商认知负担
 * - active 态:bg-primary + text-primary-foreground(主色填充,无下划线)
 * - hover 态:bg-accent + text-accent-foreground(subtle 容器色变化,无蓝光描边)
 * - 顶层"全部"独立一行(Layers icon),与分组厂商视觉区分
 * - 整体容器:bg-muted/30 浅灰底,subtle 容器边界,符合"不要单边 border 分割线"规则
 */
export function ModelsNav({
  active,
  extraProviders = [],
  providerCounts = {},
  totalCount,
}: Props) {
  const t = useTranslations('models')
  const tChat = useTranslations('chat')

  return (
    <nav aria-label={t('navAriaLabel')} className="flex flex-col gap-3 rounded-lg bg-muted/30 p-3">
      {/* 顶部"全部"速选 */}
      <div className="flex flex-wrap items-center gap-1.5">
        <ProviderPill
          href="/models"
          label={t('all')}
          icon={<Layers className="h-3.5 w-3.5" aria-hidden="true" />}
          active={active === 'all'}
          count={totalCount}
        />
      </div>

      {/* 6 个分组:每组 inline label + 该组厂商 pills */}
      {GROUP_ORDER.map((groupKey) => {
        const group = PROVIDER_GROUPS.find((g) => g.key === groupKey)
        if (!group) return null
        return (
          <div key={groupKey} className="flex flex-wrap items-center gap-1.5">
            <span
              className="inline-flex h-7 items-center rounded-md bg-background px-2 text-size-badge font-semibold uppercase tracking-wider text-muted-foreground"
              data-group-label={groupKey}
            >
              {PROVIDER_GROUP_LABEL[groupKey]}
            </span>
            {group.providers.map((p) => (
              <ProviderPill
                key={p}
                href={`/models?provider=${p}`}
                label={resolveVendorDisplayName(p, tChat)}
                icon={<BrandIcon vendor={p} size={14} fallbackIcon={Sparkles} />}
                active={active === p}
                count={providerCounts[p] ?? 0}
              />
            ))}
          </div>
        )
      })}

      {/* 未登记进静态分组的上游(目录新增 provider):随时兜底,不掉入口 */}
      {extraProviders.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5">
          <span
            className="inline-flex h-7 items-center rounded-md bg-background px-2 text-size-badge font-semibold uppercase tracking-wider text-muted-foreground"
            data-group-label="other"
          >
            其他
          </span>
          {extraProviders.map((p) => (
            <ProviderPill
              key={p}
              href={`/models?provider=${p}`}
              label={resolveVendorDisplayName(p, tChat)}
              icon={<BrandIcon vendor={p} size={14} fallbackIcon={Sparkles} />}
              active={active === p}
              count={providerCounts[p] ?? 0}
            />
          ))}
        </div>
      )}
    </nav>
  )
}

function ProviderPill({
  href,
  label,
  icon,
  active,
  count,
}: {
  href: string
  label: string
  icon: React.ReactNode
  active: boolean
  /** 可用模型数;0 / 未传时不显示数字,让有模型的厂商一眼可辨 */
  count?: number
}) {
  return (
    <Link
      href={href}
      aria-current={active ? 'page' : undefined}
      className={cn(
        'inline-flex h-7 items-center gap-1 rounded-md border px-2 text-label font-medium transition-colors',
        active
          ? 'border-brand-accent-deep bg-cta text-cta-foreground shadow-elevation-sm'
          : 'border-transparent bg-background text-muted-foreground hover:bg-accent hover:text-accent-foreground',
      )}
    >
      {icon}
      <span>{label}</span>
      {typeof count === 'number' && count > 0 && (
        <span className="text-size-badge tabular-nums opacity-70">{count}</span>
      )}
    </Link>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
