// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useTranslations } from 'next-intl'
import { ChevronDown } from '@/components/icons/lucide-safe'
import { RefreshCw } from 'lucide-react'
import { cn } from '@/lib/utils'
import { NewsReadingBackupDialog } from './NewsReadingBackupDialog'
import { NewsSearchCommand } from './NewsSearchCommand'
import { NewsAlertCenter } from './NewsAlertCenter'
import { Button } from '@ihui/ui-react'

const ITEMS: ReadonlyArray<{
  href: string
  labelKey: string
  exact?: boolean
  prefixes?: string[]
}> = [
  { href: '/news', labelKey: 'featured', exact: true },
  { href: '/news/hot', labelKey: 'hot', prefixes: ['/news/hot', '/news/story'] },
  { href: '/news/stories', labelKey: 'stories', prefixes: ['/news/stories'] },
  { href: '/news/topics', labelKey: 'topics', prefixes: ['/news/topics'] },
  { href: '/news/subscriptions', labelKey: 'subscriptions', prefixes: ['/news/subscriptions'] },
  { href: '/news/sources', labelKey: 'sources', prefixes: ['/news/sources'] },
  {
    href: '/news/daily',
    labelKey: 'daily',
    prefixes: ['/news/daily', '/news/weekly', '/news/monthly'],
  },
  { href: '/news/free-tokens', labelKey: 'freeTokens', prefixes: ['/news/free-tokens'] },
  { href: '/news/reset', labelKey: 'reset', prefixes: ['/news/reset'] },
  { href: '/news/agent', labelKey: 'agent', prefixes: ['/news/agent'] },
  {
    href: '/news/leaderboard',
    labelKey: 'leaderboard',
    prefixes: ['/news/leaderboard', '/news/models'],
  },
  { href: '/news/ai-news', labelKey: 'desk', exact: true },
]

const EXTRA_CHANNELS = [
  { href: '/news/articles', labelKey: 'aiArticles' },
  { href: '/news/blog', labelKey: 'techBlog' },
  { href: '/news/ai-world', labelKey: 'aiWorld' },
  { href: '/news/announcements', labelKey: 'announcements' },
] as const

interface ActionsProps {
  onRefresh?: () => void
  isRefreshing?: boolean
}

/** 资讯头部右侧动作：更多频道 + 刷新 + 全局搜索/提醒/阅读档案。 */
export function NewsDeskActions({ onRefresh, isRefreshing = false }: ActionsProps) {
  const t = useTranslations('aiNews')
  const tc = useTranslations('nav')
  const tf = useTranslations('aiNewsFeed')

  return (
    <div className="flex max-w-full shrink-0 flex-wrap items-center gap-0.5">
      <details className="group relative shrink-0">
        <summary className="inline-flex h-8 cursor-pointer list-none items-center gap-0.5 rounded-lg px-2 text-caption font-medium text-muted-foreground transition-colors hover:bg-accent hover:text-foreground [&::-webkit-details-marker]:hidden">
          {t('newsDeskNav.channels')}
          <ChevronDown className="h-3 w-3 transition-transform group-open:rotate-180" aria-hidden />
        </summary>
        <div className="absolute right-0 top-9 z-popover w-44 rounded-lg bg-card p-1.5 shadow-elevation-lg ring-1 ring-line-container">
          {EXTRA_CHANNELS.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className="block rounded-lg px-2.5 py-1.5 text-caption font-medium text-foreground transition-colors hover:bg-accent"
            >
              {tc(item.labelKey)}
            </Link>
          ))}
        </div>
      </details>
      {onRefresh ? (
        <Button
          size="icon-sm"
          variant="bare"
          type="button"
          onClick={onRefresh}
          disabled={isRefreshing}
          aria-label={tf('refresh')}
          data-tooltip={tf('refresh')}
          className="inline-flex items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-accent hover:text-foreground disabled:opacity-50"
        >
          <RefreshCw
            className={'h-3.5 w-3.5' + (isRefreshing ? ' animate-spin' : '')}
            aria-hidden
          />
        </Button>
      ) : null}
      <NewsSearchCommand />
      <NewsAlertCenter />
      <NewsReadingBackupDialog />
    </div>
  )
}

/** AI 资讯子产品导航：全量入口单行/换行展示，窄栏不再把日报/模型榜等藏在横向滚屏里。 */
export function NewsDeskNav() {
  const t = useTranslations('aiNews')
  const pathname = usePathname() || ''
  const navLabel = (labelKey: string) => {
    switch (labelKey) {
      case 'featured':
        return t('newsDeskNav.featured')
      case 'hot':
        return t('newsDeskNav.hot')
      case 'stories':
        return t('newsDeskNav.stories')
      case 'topics':
        return t('newsDeskNav.topics')
      case 'subscriptions':
        return t('newsDeskNav.subscriptions')
      case 'sources':
        return t('newsDeskNav.sources')
      case 'daily':
        return t('newsDeskNav.daily')
      case 'freeTokens':
        return t('newsDeskNav.freeTokens')
      case 'reset':
        return t('newsDeskNav.reset')
      case 'agent':
        return t('newsDeskNav.agent')
      case 'leaderboard':
        return t('newsDeskNav.leaderboard')
      case 'desk':
        return t('newsDeskNav.desk')
      default:
        return labelKey
    }
  }

  return (
    <nav aria-label={t('newsDeskNav.aria')} className="flex min-w-0 flex-wrap items-center gap-0.5">
      {ITEMS.map((item) => {
        const active = item.exact
          ? pathname === item.href
          : (item.prefixes ?? [item.href]).some(
              (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`),
            )
        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={active ? 'page' : undefined}
            className={cn(
              'shrink-0 whitespace-nowrap rounded-lg px-1.5 py-1 text-caption font-medium transition-colors',
              active
                ? 'bg-foreground text-background shadow-elevation-sm'
                : 'text-muted-foreground hover:bg-accent hover:text-foreground',
            )}
          >
            {navLabel(item.labelKey)}
          </Link>
        )
      })}
    </nav>
  )
}
