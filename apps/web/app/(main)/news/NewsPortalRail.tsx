// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

'use client'

import Link from 'next/link'
import { useTranslations } from 'next-intl'
import { Bot, Gift, RefreshCw, Trophy } from 'lucide-react'
import { ArrowUpRight } from '@/components/icons/lucide-safe'

const LINKS = [
  { href: '/news/leaderboard', labelKey: 'leaderboard', hintKey: 'leaderboardHint', Icon: Trophy },
  { href: '/news/reset', labelKey: 'reset', hintKey: 'resetHint', Icon: RefreshCw },
  { href: '/news/free-tokens', labelKey: 'freeTokens', hintKey: 'freeTokensHint', Icon: Gift },
  { href: '/news/agent', labelKey: 'agent', hintKey: 'agentHint', Icon: Bot },
] as const

/** 首页右栏的资讯子产品快捷入口：模型榜、额度重置、Token 羊毛、Agent 接入。 */
export function NewsPortalRail() {
  const navT = useTranslations('aiNews.newsDeskNav')
  const t = useTranslations('newsDesk')

  return (
    <section
      aria-label={t('home.quickTitle')}
      className="rounded-lg bg-card p-3.5 shadow-elevation-sm"
    >
      <h3 className="px-0.5 text-caption font-medium text-muted-foreground">
        {t('home.quickTitle')}
      </h3>
      <div className="mt-2 grid grid-cols-2 gap-2">
        {LINKS.map(({ href, labelKey, hintKey, Icon }) => (
          <Link
            key={href}
            href={href}
            className="group flex min-w-0 flex-col gap-1 rounded-xl bg-muted-soft p-2.5 transition-colors hover:bg-accent"
          >
            <span className="flex items-center justify-between gap-1">
              <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-card text-foreground shadow-elevation-sm">
                <Icon className="h-3.5 w-3.5" aria-hidden />
              </span>
              <ArrowUpRight
                className="h-3.5 w-3.5 text-muted-foreground/50 transition-all group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-primary"
                aria-hidden
              />
            </span>
            <span className="text-body-sm font-medium text-foreground group-hover:text-primary">
              {navT(labelKey)}
            </span>
            <span className="line-clamp-2 text-badge leading-snug text-muted-foreground">
              {hintKey === 'leaderboardHint'
                ? t('home.leaderboardHint')
                : hintKey === 'resetHint'
                  ? t('home.resetHint')
                  : hintKey === 'freeTokensHint'
                    ? t('home.freeTokensHint')
                    : t('home.agentHint')}
            </span>
          </Link>
        ))}
      </div>
    </section>
  )
}
