// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { useTranslations } from 'next-intl'
import {
  BarChart3,
  BookOpen,
  Brain,
  Rocket,
  ShieldCheck,
  TrendingUp,
  Users,
  type LucideIcon,
} from 'lucide-react'
import { Card } from '@ihui/ui-react'
import { overviewValue, useHomeOverview } from '@/hooks/use-home-overview'
import { DOWNLOADS } from '@/lib/downloads'

/**
 * 第 4 页:8 项可量化 ROI + 计算公式
 *
 * 2026-12-21 统一版式：与能力全景/身份场景/对比表共用头部样式；
 * 去掉入场观察器、超大叠字与彩色渐变，静态数值直达，跳屏即见内容。
 */

interface RoiItem {
  icon: LucideIcon
  title: string
  value: string
  description: string
  calculation: string
}

const ROI_KEYS = [
  { key: 'cost', icon: TrendingUp },
  { key: 'speed', icon: Rocket },
  { key: 'cache', icon: BarChart3 },
  { key: 'quality', icon: ShieldCheck },
  { key: 'sla', icon: ShieldCheck },
  { key: 'learning', icon: BookOpen },
  { key: 'models', icon: Brain },
  { key: 'seats', icon: Users },
] as const

const ROI_I18N_KEY: Record<
  string,
  { title: string; value: string; description: string; calculation: string }
> = {
  cost: {
    title: 'cost.title',
    value: 'cost.value',
    description: 'cost.description',
    calculation: 'cost.calculation',
  },
  speed: {
    title: 'speed.title',
    value: 'speed.value',
    description: 'speed.description',
    calculation: 'speed.calculation',
  },
  cache: {
    title: 'cache.title',
    value: 'cache.value',
    description: 'cache.description',
    calculation: 'cache.calculation',
  },
  quality: {
    title: 'quality.title',
    value: 'quality.value',
    description: 'quality.description',
    calculation: 'quality.calculation',
  },
  sla: {
    title: 'sla.title',
    value: 'sla.value',
    description: 'sla.description',
    calculation: 'sla.calculation',
  },
  learning: {
    title: 'learning.title',
    value: 'learning.value',
    description: 'learning.description',
    calculation: 'learning.calculation',
  },
  models: {
    title: 'models.title',
    value: 'models.value',
    description: 'models.description',
    calculation: 'models.calculation',
  },
  seats: {
    title: 'seats.title',
    value: 'seats.value',
    description: 'seats.description',
    calculation: 'seats.calculation',
  },
}

export function HomeRoi() {
  const t = useTranslations('marketing.roi')
  const tm = useTranslations('marketing')
  const overview = useHomeOverview()
  const healthLabel =
    overview?.status === 'operational'
      ? tm('status.operational')
      : overview?.status === 'degraded'
        ? tm('status.degraded')
        : overview?.status === 'maintenance'
          ? tm('status.maintenance')
          : '…'
  const liveValues = {
    platforms: DOWNLOADS.length,
    models: overviewValue(overview?.models),
    available: overviewValue(overview?.availableModels),
    apis: overviewValue(overview?.apis),
    agents: overviewValue(overview?.agents),
    health: healthLabel,
  }

  const rois: RoiItem[] = ROI_KEYS.map(({ key, icon }) => {
    const i18nKey = ROI_I18N_KEY[key]
    return {
      icon,
      title: t(i18nKey?.title ?? 'unknown.title'),
      value: t(i18nKey?.value ?? 'unknown.value', liveValues),
      description: t(i18nKey?.description ?? 'unknown.description', liveValues),
      calculation: t(i18nKey?.calculation ?? 'unknown.calculation', liveValues),
    }
  })

  return (
    <section aria-label={t('title')} className="relative mx-auto w-full max-w-6xl space-y-4">
      <div className="text-center">
        <p className="font-edix text-size-badge font-semibold uppercase tracking-[0.25em] text-muted-foreground">
          {t('titleEn')}
        </p>
        <h2 className="page-title mt-1 justify-center min-[640px]:text-3xl">{t('title')}</h2>
        <p className="mx-auto mt-2 max-w-3xl text-label leading-relaxed text-muted-foreground min-[768px]:text-body">
          {t('subtitle')}
        </p>
      </div>

      <div className="grid grid-cols-1 gap-3 min-[560px]:grid-cols-2 min-[1024px]:grid-cols-4">
        {rois.map(({ icon: Icon, title, value, description, calculation }, i) => (
          <Card key={title} className="group flex h-full flex-col rounded-lg bg-card p-4">
            <div className="flex items-center justify-between gap-2">
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-muted text-foreground">
                <Icon className="h-4 w-4" aria-hidden="true" />
              </span>
              <span
                className="font-edix text-size-badge font-semibold tracking-wider text-muted-foreground/60"
                aria-hidden="true"
              >
                {String(i + 1).padStart(2, '0')}
              </span>
            </div>
            <p className="mt-3 text-heading font-bold leading-tight tracking-tight text-foreground">
              {value}
            </p>
            <h3 className="mt-1 text-label font-semibold text-foreground">{title}</h3>
            <p className="mt-1.5 text-size-caption leading-relaxed text-muted-foreground">
              {description}
            </p>
            <p className="mt-auto pt-3 text-size-badge leading-relaxed text-muted-foreground/70">
              {calculation}
            </p>
          </Card>
        ))}
      </div>
    </section>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
