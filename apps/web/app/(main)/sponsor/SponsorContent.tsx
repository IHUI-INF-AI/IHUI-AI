// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { Check, Heart, Coffee, Wallet } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { Button, Card } from '@ihui/ui-react'
import {
  MARKETING_KOFI_URL,
  MARKETING_PAYPAL_URL,
  MARKETING_SPONSOR_REASONS,
  MARKETING_SPONSOR_TIERS,
} from '@ihui/shared/data/marketing'
import { marketingIcon } from '@/lib/marketing-icons'
import { CryptoDonation } from './CryptoDonation'
import { PageShell } from '@/components/common'

const KOFI_LINK = MARKETING_KOFI_URL
const PAYPAL_LINK = MARKETING_PAYPAL_URL

const TIERS = MARKETING_SPONSOR_TIERS

const SPONSOR_LINK = KOFI_LINK

const REASONS = MARKETING_SPONSOR_REASONS

export function SponsorContent(): React.JSX.Element {
  const t = useTranslations('sponsor')

  return (
    <PageShell as="main" className="mx-auto w-full max-w-6xl">
      {/* Hero */}
      <section className="space-y-4 text-center">
        <div className="inline-flex items-center gap-2 rounded border border-stroke-default bg-card px-3 py-1 text-label font-medium text-muted-foreground">
          <Heart className="h-3.5 w-3.5 text-primary" />
          {t('heroBadge')}
        </div>
        <h1 className="text-display min-[768px]:text-3xl min-[1024px]:text-5xl font-bold tracking-tight">
          {t('heroTitle')}
        </h1>
        <p className="mx-auto max-w-2xl text-base text-muted-foreground min-[768px]:text-lg">
          {t('heroSubtitle')}
        </p>
        <div className="pt-2">
          <Button size="lg" asChild>
            <a href={SPONSOR_LINK} target="_blank" rel="noopener noreferrer">
              {t('heroButton')}
            </a>
          </Button>
        </div>
      </section>

      {/* Why sponsor */}
      <section className="mt-16">
        <h2 className="text-center page-heading">{t('whyTitle')}</h2>
        <div className="mt-8 grid grid-cols-1 gap-6 min-[640px]:grid-cols-2 min-[1024px]:grid-cols-4">
          {REASONS.map(({ iconName, key }) => {
            const Icon = marketingIcon(iconName)
            return (
              <div
                key={key}
                className="rounded-lg border border-stroke-default bg-card p-3 text-center"
              >
                <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10">
                  <Icon className="h-5 w-5 text-primary" />
                </div>
                <h3 className="mt-4 section-title-sm">{t(`${key}Title`)}</h3>
                <p className="mt-2 text-label leading-relaxed text-muted-foreground">
                  {t(`${key}Desc`)}
                </p>
              </div>
            )
          })}
        </div>
      </section>

      {/* Tiers */}
      <section className="mt-16">
        <h2 className="text-center page-heading">{t('tiersTitle')}</h2>
        <div className="mt-8 grid grid-cols-1 gap-6 min-[768px]:grid-cols-2 min-[1024px]:grid-cols-3">
          {TIERS.map(({ id, iconName, accent }) => {
            const Icon = marketingIcon(iconName)
            return (
              <Card
                key={id}
                className={`flex flex-col p-3 ${accent ? 'border-stroke-selected shadow-elevation-md' : ''}`}
              >
                <div className="text-display font-normal min-[768px]:text-3xl">
                  <Icon className="h-8 w-8" />
                </div>
                <h3 className="mt-3 section-title">{t(`tiers.${id}.name`)}</h3>
                <div className="mt-2 text-display font-bold text-primary">
                  {t(`tiers.${id}.price`)}
                </div>
                <ul className="mt-4 space-y-2">
                  {[1, 2, 3].map((n) => (
                    <li key={n} className="flex items-start gap-2 text-body">
                      <Check className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                      <span>{t(`tiers.${id}.feature${n}`)}</span>
                    </li>
                  ))}
                </ul>
                <div className="mt-6 flex flex-1 items-end">
                  <Button asChild className="w-full" variant={accent ? 'default' : 'outline'}>
                    <a href={SPONSOR_LINK} target="_blank" rel="noopener noreferrer">
                      {t('becomeSponsor')}
                    </a>
                  </Button>
                </div>
              </Card>
            )
          })}
        </div>
      </section>

      {/* Existing sponsors */}
      <section className="mt-16 ui-hero rounded-2xl border border-stroke-default bg-card p-3 text-center">
        <h2 className="page-heading">{t('sponsorsTitle')}</h2>
        <p className="mx-auto mt-2 max-w-xl text-body text-muted-foreground min-[768px]:text-base">
          {t('sponsorsDesc')}
        </p>
        <div className="mt-8 flex flex-wrap items-center justify-center gap-4">
          {['A', 'B', 'C', 'D'].map((initial) => (
            <div
              key={initial}
              className="flex h-12 w-12 items-center justify-center rounded-lg bg-primary/10 section-title-sm text-primary"
            >
              {initial}
            </div>
          ))}
        </div>
        <p className="mt-6 text-label text-muted-foreground">{t('sponsorsEmpty')}</p>
      </section>

      {/* Online donations: PayPal + Ko-fi */}
      <section className="mt-16 ui-hero rounded-2xl border border-stroke-default bg-card p-3 text-center">
        <h2 className="page-heading">{t('onlineTitle')}</h2>
        <p className="mx-auto mt-2 max-w-xl text-body text-muted-foreground min-[768px]:text-base">
          {t('onlineDesc')}
        </p>
        <div className="mt-8 flex flex-wrap items-center justify-center gap-4">
          <Button size="lg" asChild>
            <a href={KOFI_LINK} target="_blank" rel="noopener noreferrer">
              <Coffee className="mr-2 h-5 w-5" />
              Ko-fi
            </a>
          </Button>
          <Button size="lg" variant="outline" asChild>
            <a href={PAYPAL_LINK} target="_blank" rel="noopener noreferrer">
              <Wallet className="mr-2 h-5 w-5" />
              PayPal
            </a>
          </Button>
        </div>
      </section>

      {/* Crypto donations */}
      <CryptoDonation />
    </PageShell>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
