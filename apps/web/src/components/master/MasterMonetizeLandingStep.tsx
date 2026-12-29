// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

/**
 * 变现面板 · 第③步「去对应页面确认落地」+ 每天跟进提醒（2026-12-18 从 MasterMonetizeBoard.tsx 拆出）。
 */

import Link from 'next/link'
import { useTranslations } from 'next-intl'
import { ChevronRight, Coins, FileText, Sparkles, Store, Timer } from 'lucide-react'

import {
  buildFollowupPrompt,
  marketCaption,
  type LoadState,
  type MarketSummary,
  type MonetizeDraftTranslate,
} from '@ihui/shared/master'
import { Button } from '@ihui/ui-react'

/** 落地入口：四条现成页面，文案写清「这条是干什么去的」，不堆空话。 */
interface LandingLink {
  href: string
  labelKey: string
  caption?: string
  captionKey?: string
  icon: typeof Coins
}

function landingLinks(
  market: LoadState<MarketSummary>,
  translate: MonetizeDraftTranslate,
): LandingLink[] {
  const caption = marketCaption(market, translate)
  return [
    { href: '/agents/my', labelKey: 'landingMarket', caption, icon: Store },
    {
      href: '/publish/new',
      labelKey: 'landingPublish',
      captionKey: 'landingPublishCaption',
      icon: FileText,
    },
    {
      href: '/earnings',
      labelKey: 'landingEarnings',
      captionKey: 'landingEarningsCaption',
      icon: Coins,
    },
    {
      href: '/distribution',
      labelKey: 'landingDistribution',
      captionKey: 'landingDistributionCaption',
      icon: Sparkles,
    },
  ]
}

export function MasterMonetizeLandingStep({
  market,
  followupTitle,
  onAskMaster,
}: {
  market: LoadState<MarketSummary>
  followupTitle: string
  onAskMaster: (text: string) => void
}) {
  const t = useTranslations('masterMonetize')
  const rootT = useTranslations()
  const links = landingLinks(market, rootT)
  return (
    <li className="rounded-lg border border-line-divider bg-master-surface px-3 py-2.5">
      <h3 className="text-size-label font-medium text-master-ink">{t('landingTitle')}</h3>
      <ul className="mt-1.5 space-y-1">
        {links.map((link) => {
          const Icon = link.icon
          return (
            <li key={link.href}>
              <Link
                href={link.href}
                className="flex items-center gap-2 rounded-lg px-2 py-1.5 transition hover:bg-master-soft"
              >
                <Icon className="h-3.5 w-3.5 shrink-0 text-master-ink-muted" aria-hidden />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-size-label text-master-ink">
                    {t(link.labelKey)}
                  </span>
                  <span className="block truncate text-size-badge leading-4 text-master-ink-faint">
                    {link.captionKey ? t(link.captionKey) : link.caption}
                  </span>
                </span>
                <ChevronRight className="h-3 w-3 shrink-0 text-master-ink-faint" aria-hidden />
              </Link>
            </li>
          )
        })}
      </ul>
      <div className="mt-2 rounded-md bg-master-soft px-2 py-1.5">
        <p className="text-size-badge font-medium text-master-ink-subtle">{t('followupTitle')}</p>
        <p className="mt-0.5 text-size-badge leading-4 text-master-ink-faint">
          {t('followupDesc')}
        </p>
        <Button
          variant="ghost"
          size="2xs"
          type="button"
          onClick={() => onAskMaster(buildFollowupPrompt(followupTitle, rootT))}
          aria-label={t('followupAria')}
          className="mt-1 gap-1 px-1.5 text-size-caption text-master-ink-muted hover:bg-master-surface hover:text-master-ink"
        >
          <Timer className="h-3 w-3" aria-hidden />
          {t('followupBtn')}
        </Button>
      </div>
    </li>
  )
}
