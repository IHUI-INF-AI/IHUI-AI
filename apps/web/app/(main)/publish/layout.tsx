// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useTranslations } from 'next-intl'
import { Users, Plus, History, Calendar, BarChart3, Activity, Library } from 'lucide-react'

import { cn } from '@/lib/utils'

const TABS = [
  { href: '/publish/accounts', labelKey: 'accounts', icon: Users },
  { href: '/publish/new', labelKey: 'new', icon: Plus },
  { href: '/publish/history', labelKey: 'history', icon: History },
  { href: '/publish/calendar', labelKey: 'calendar', icon: Calendar },
  { href: '/publish/analytics', labelKey: 'analytics', icon: BarChart3 },
  { href: '/publish/workspace', labelKey: 'workspace', icon: Library },
  { href: '/publish/monitor', labelKey: 'monitor', icon: Activity },
] as const

/**
 * 发布页 tab i18n key 静态映射表:tabs.${labelKey} — 用于消除 `t(\`tabs.${var}\`)` 动态拼接
 */
const TAB_KEY: Record<string, string> = Object.fromEntries(
  TABS.map((tab) => [tab.labelKey, `tabs.${tab.labelKey}`]),
)

export default function PublishLayout({ children }: { children: React.ReactNode }) {
  const t = useTranslations('publish')
  const pathname = usePathname()
  const activeRef = React.useRef<HTMLAnchorElement | null>(null)
  const navRef = React.useRef<HTMLElement | null>(null)

  React.useEffect(() => {
    const nav = navRef.current
    const el = activeRef.current
    if (!nav || !el) return
    const raf = requestAnimationFrame(() => {
      const navRect = nav.getBoundingClientRect()
      const elRect = el.getBoundingClientRect()
      const delta = elRect.left - navRect.left - (navRect.width - elRect.width) / 2
      nav.scrollTo({ left: Math.max(0, nav.scrollLeft + delta) })
    })
    return () => cancelAnimationFrame(raf)
  }, [pathname])

  return (
    <div className="mx-auto w-full max-w-6xl space-y-4 px-4 py-4">
      <header className="space-y-1">
        <h1 className="text-display font-bold tracking-tight">{t('title')}</h1>
        <p className="text-label text-muted-foreground">{t('subtitle')}</p>
      </header>
      <nav
        ref={navRef}
        className="flex items-center gap-1 overflow-x-auto rounded-md bg-muted/30 p-1"
      >
        {TABS.map((tab) => {
          const active = pathname.startsWith(tab.href)
          const Icon = tab.icon
          return (
            <Link
              key={tab.href}
              href={tab.href}
              ref={active ? activeRef : undefined}
              className={cn(
                'inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-md px-3 py-1.5 text-body transition-colors',
                active
                  ? 'bg-card font-medium text-foreground shadow-elevation-sm'
                  : 'text-muted-foreground hover:bg-accent/50 hover:text-foreground',
              )}
            >
              <Icon className="h-4 w-4" />
              <span>{t(TAB_KEY[tab.labelKey] ?? 'tabs.unknown')}</span>
            </Link>
          )
        })}
      </nav>
      {children}
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
