// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { useEffect, useState, type MouseEvent } from 'react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useTranslations } from 'next-intl'
import { cn } from '@/lib/utils'
import { NewsReadingBackupDialog } from './NewsReadingBackupDialog'
import { NewsSearchCommand } from './NewsSearchCommand'
import { NewsAlertCenter } from './NewsAlertCenter'

const ITEMS: ReadonlyArray<{
  href: string
  labelKey: string
  exact?: boolean
  prefixes?: string[]
  requiresHash?: string
}> = [
  { href: '/news', labelKey: 'featured', exact: true },
  { href: '/news/hot', labelKey: 'hot', prefixes: ['/news/hot', '/news/story'] },
  { href: '/news/stories', labelKey: 'stories', prefixes: ['/news/stories'] },
  { href: '/news/topics', labelKey: 'topics', prefixes: ['/news/topics'] },
  { href: '/news/subscriptions', labelKey: 'subscriptions', prefixes: ['/news/subscriptions'] },
  { href: '/news/sources', labelKey: 'sources', prefixes: ['/news/sources'] },
  { href: '/news/daily', labelKey: 'daily', prefixes: ['/news/daily', '/news/weekly', '/news/monthly'] },
  { href: '/news/reset', labelKey: 'reset', prefixes: ['/news/reset'] },
  { href: '/news/agent', labelKey: 'agent', prefixes: ['/news/agent'] },
  { href: '/news/ai-news#leaderboard', labelKey: 'leaderboard', requiresHash: '#leaderboard' },
  { href: '/news/ai-news', labelKey: 'desk', exact: true },
]

/** AI 资讯子产品导航：精选 / 热点 / 事件库 / 主题 / 订阅 / 信源 / 日报 / 重置 / 模型榜 / 情报台。 */
export function NewsDeskNav() {
  const t = useTranslations('aiNews')
  const pathname = usePathname() || ''
  const [hash, setHash] = useState('')

  const handleItemClick = (event: MouseEvent<HTMLAnchorElement>, targetHash?: string) => {
    if (!targetHash || pathname !== '/news/ai-news') return
    event.preventDefault()
    if (window.location.hash === targetHash) {
      document
        .getElementById(targetHash.slice(1))
        ?.scrollIntoView({ behavior: 'smooth', block: 'start' })
      return
    }
    window.location.hash = targetHash
  }

  useEffect(() => {
    const sync = () => setHash(window.location.hash)
    sync()
    window.addEventListener('hashchange', sync)
    return () => window.removeEventListener('hashchange', sync)
  }, [pathname])

  return (
    <div className="flex min-w-0 items-center gap-1.5">
      <nav aria-label={t('newsDeskNav.aria')} className="flex items-center gap-1 overflow-x-auto">
        {ITEMS.map((item) => {
          const leaderboardActive =
            pathname === '/news/leaderboard' ||
            pathname.startsWith('/news/models/') ||
            (pathname === '/news/ai-news' && hash === '#leaderboard')
          const active = item.requiresHash
            ? leaderboardActive
            : item.href === '/news/ai-news'
              ? pathname === '/news/ai-news' && !leaderboardActive
              : item.exact
                ? pathname === item.href
                : (item.prefixes ?? [item.href]).some(
                    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`),
                  )
          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={(event) => handleItemClick(event, item.requiresHash)}
              aria-current={active ? 'page' : undefined}
              className={cn(
                'shrink-0 rounded-lg px-3 py-1.5 text-body-sm font-medium transition-colors',
                active
                  ? 'bg-foreground text-background shadow-elevation-sm'
                  : 'text-muted-foreground hover:bg-accent hover:text-foreground',
              )}
            >
              {t(`newsDeskNav.${item.labelKey}`)}
            </Link>
          )
        })}
      </nav>
      <NewsSearchCommand />
      <NewsAlertCenter />
      <NewsReadingBackupDialog />
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
