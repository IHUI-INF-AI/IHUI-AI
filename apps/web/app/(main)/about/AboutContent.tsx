// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import Link from 'next/link'
import {
  Blocks,
  BookOpen,
  CircleDollarSign,
  Cpu,
  Database,
  Globe,
  Plug,
  Rocket,
  ShieldCheck,
  Sparkles,
  Users,
  Workflow,
} from 'lucide-react'
import { useTranslations } from 'next-intl'

import {
  ABOUT_PLATFORMS,
  ABOUT_STATS,
  ABOUT_VALUES,
  type AboutFeatureEntry,
} from '@ihui/shared/constants'
import { Button, Card, CardContent } from '@ihui/ui-react'
import { PageShell } from '@/components/common'

const ICON_MAP: Record<string, React.ComponentType<{ className?: string }>> = {
  blocks: Blocks,
  database: Database,
  cpu: Cpu,
  plug: Plug,
  workflow: Workflow,
  users: Users,
  globe: Globe,
  'shield-check': ShieldCheck,
  rocket: Rocket,
  sparkles: Sparkles,
  book: BookOpen,
  'circle-dollar-sign': CircleDollarSign,
}

function FeatureCard({
  feature,
  title,
  desc,
}: {
  feature: AboutFeatureEntry
  title: string
  desc: string
}) {
  const Icon = ICON_MAP[feature.icon] ?? Sparkles
  return (
    <Card className="h-full">
      <CardContent className="p-4 min-[640px]:p-5">
        <div className="flex items-center gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary/10">
            <Icon className="h-5 w-5 text-primary" />
          </span>
          <h3 className="text-title font-semibold">{title}</h3>
        </div>
        <p className="mt-3 text-body leading-relaxed text-muted-foreground">{desc}</p>
      </CardContent>
    </Card>
  )
}

/**
 * 关于我们（Web 原生版，2026-12-20 收口）。
 * 段落构成、顺序与 i18n 键来自 @ihui/shared/constants，渲染全部使用 Web 设计系统组件。
 */
export function AboutContent(): React.JSX.Element {
  const t = useTranslations()

  return (
    <PageShell back className="mx-auto w-full max-w-6xl space-y-10 pb-10">
      <header className="space-y-5 text-center" data-testid="about-hero">
        <div className="inline-flex items-center gap-2 rounded-md bg-muted px-3 py-1 text-label font-medium text-muted-foreground">
          <Sparkles className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
          {t('about.heroBadge')}
        </div>
        <h1 className="text-display font-bold tracking-tight min-[768px]:text-4xl min-[1024px]:text-6xl">
          {t('about.heroTitle')}
        </h1>
        <p className="mx-auto max-w-3xl text-base text-muted-foreground min-[768px]:text-lg">
          {t('about.heroSubtitle')}
        </p>
      </header>

      <Card>
        <CardContent className="space-y-4 p-4 min-[640px]:p-5">
          <div className="inline-flex items-center gap-2 rounded-md bg-primary/10 px-3 py-1 text-label font-medium text-primary">
            <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
            {t('about.storyBadge')}
          </div>
          <h2 className="text-heading font-bold tracking-tight min-[768px]:text-display">
            {t('about.storyTitle')}
          </h2>
          <div className="space-y-4 text-body leading-relaxed text-muted-foreground">
            <p>{t('about.storyP1')}</p>
            <p>{t('about.storyP2')}</p>
          </div>
        </CardContent>
      </Card>

      <section className="space-y-4">
        <div className="grid grid-cols-1 gap-4 min-[640px]:grid-cols-2">
          {ABOUT_VALUES.map((feature) => (
            <FeatureCard
              key={feature.titleKey}
              feature={feature}
              title={t(feature.titleKey)}
              desc={t(feature.descKey)}
            />
          ))}
        </div>
      </section>

      <section className="space-y-5">
        <h2 className="text-center text-heading font-bold tracking-tight min-[768px]:text-display">
          {t('about.platformTitle')}
        </h2>
        <div className="grid grid-cols-1 gap-4 min-[768px]:grid-cols-2 min-[1024px]:grid-cols-3">
          {ABOUT_PLATFORMS.map((feature) => (
            <FeatureCard
              key={feature.titleKey}
              feature={feature}
              title={t(feature.titleKey)}
              desc={t(feature.descKey)}
            />
          ))}
        </div>
      </section>

      <Card>
        <CardContent className="space-y-6 p-4 min-[640px]:p-5">
          <h2 className="text-center text-heading font-bold tracking-tight min-[768px]:text-display">
            {t('about.numbersTitle')}
          </h2>
          <div className="grid grid-cols-1 gap-6 min-[640px]:grid-cols-2 min-[1024px]:grid-cols-4">
            {ABOUT_STATS.map((stat) => (
              <div key={stat.valueKey} className="text-center">
                <div className="text-display font-bold tracking-tight text-primary min-[768px]:text-4xl min-[1024px]:text-5xl">
                  {t(stat.valueKey)}
                </div>
                <div className="mt-2 text-body text-muted-foreground">{t(stat.descKey)}</div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="flex flex-col items-center space-y-4 p-4 text-center min-[640px]:p-5">
          <Rocket className="h-10 w-10 text-primary" aria-hidden="true" />
          <h2 className="text-heading font-bold tracking-tight min-[768px]:text-display">
            {t('about.ctaTitle')}
          </h2>
          <p className="max-w-xl text-body text-muted-foreground">{t('about.ctaDesc')}</p>
          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            <Button asChild>
              <Link href="/sso/register">{t('about.ctaPrimary')}</Link>
            </Button>
            <Button variant="outline" asChild>
              <Link href="/developer">{t('about.ctaSecondary')}</Link>
            </Button>
          </div>
        </CardContent>
      </Card>
    </PageShell>
  )
}
export default AboutContent
