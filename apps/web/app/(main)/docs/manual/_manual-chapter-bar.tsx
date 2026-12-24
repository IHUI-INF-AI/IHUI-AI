'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useTranslations } from 'next-intl'
import { BookOpen } from 'lucide-react'
import { MANUAL_CHAPTERS, manualChapterOf, manualTitleKey } from './_manual-chapters'

/** 章首目录条：进入任一章节后可在顶部直接跳到其他章，不必滚到页尾或退回总览 */
export function ManualChapterBar() {
  const pathname = usePathname()
  const t = useTranslations('docs')
  const active = manualChapterOf(pathname)
  if (!active) return null

  return (
    <nav
      aria-label={t('navManual')}
      className="mb-6 rounded-lg border border-line-container bg-card px-3 py-3"
    >
      <div className="mb-2 flex items-center gap-2 text-label font-medium text-muted-foreground">
        <BookOpen className="h-3.5 w-3.5" aria-hidden />
        <span>{t('navManual')}</span>
      </div>
      <ul className="flex flex-wrap gap-1.5">
        {MANUAL_CHAPTERS.map((ch) => {
          const isCurrent = ch.href === active.href
          return (
            <li key={ch.href}>
              <Link
                href={ch.href}
                aria-current={isCurrent ? 'page' : undefined}
                className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-label transition-colors ${
                  isCurrent
                    ? 'bg-cta text-cta-foreground font-medium'
                    : 'bg-muted/40 text-muted-foreground hover:bg-accent hover:text-foreground'
                }`}
              >
                <span className="font-mono">{ch.num}</span>
                <span>{t(manualTitleKey(ch))}</span>
              </Link>
            </li>
          )
        })}
      </ul>
    </nav>
  )
}