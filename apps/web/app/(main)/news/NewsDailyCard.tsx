// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

'use client'

import { useLocale, useTranslations } from 'next-intl'
import { Sparkles } from 'lucide-react'
import { ArrowUpRight } from '@/components/icons/lucide-safe'
import type { NewsIntelligencePayload } from '@ihui/shared/news'
import { createDateFormatter } from '@/lib/date-format'
import { Button } from '@ihui/ui-react'

function formatPeriod(period: string | null | undefined, locale: string): string {
  if (!period) return ''
  const parsed = new Date(period)
  if (Number.isNaN(parsed.getTime())) return period
  try {
    return createDateFormatter(locale, 'monthLongDay').format(parsed)
  } catch {
    return period
  }
}

interface Props {
  intelligence: NewsIntelligencePayload
  onOpenDaily: () => void
}

/** 首页右栏的 AI 日报导语卡：只保留标题、摘要与查看入口，完整内容在 /news/daily。 */
export function NewsDailyCard({ intelligence, onOpenDaily }: Props) {
  const t = useTranslations('newsDesk')
  const feedT = useTranslations('aiNewsFeed')
  const locale = useLocale()
  const daily = intelligence.reports.daily

  return (
    <article className="relative overflow-hidden rounded-lg bg-gradient-to-br from-slate-950 via-slate-900 to-indigo-950 p-4 text-slate-100 shadow-elevation-sm">
      <div
        aria-hidden
        className="pointer-events-none absolute -right-12 -top-16 h-44 w-44 rounded-2xl bg-indigo-500/20 blur-2xl"
      />
      <div className="relative flex items-center justify-between gap-2 text-caption text-slate-400">
        <span className="inline-flex items-center gap-1.5 font-medium text-slate-200">
          <Sparkles className="h-3.5 w-3.5 text-amber-300" aria-hidden />
          {t('viewDaily')}
        </span>
        <span>{daily ? formatPeriod(daily.period, locale) : feedT('briefNotReady')}</span>
      </div>
      {daily ? (
        <>
          <h3 className="relative mt-2.5 line-clamp-2 section-title-sm leading-snug text-white">
            {daily.title || feedT('briefTitle')}
          </h3>
          {daily.summary && (
            <p className="relative mt-1.5 line-clamp-3 text-caption leading-relaxed text-slate-300">
              {daily.summary}
            </p>
          )}
          <Button
            variant="bare"
            type="button"
            onClick={onOpenDaily}
            className="relative mt-3 inline-flex items-center gap-1 rounded-lg bg-white/10 px-3 py-1.5 text-caption font-medium text-white transition-colors hover:bg-white/20"
          >
            {t('viewDailyReport')}
            <ArrowUpRight className="h-3.5 w-3.5" aria-hidden />
          </Button>
        </>
      ) : (
        <div className="relative mt-3">
          <p className="text-caption text-slate-300">{feedT('briefEmpty')}</p>
          <Button
            variant="bare"
            type="button"
            onClick={onOpenDaily}
            className="mt-3 inline-flex items-center gap-1 rounded-lg bg-white/10 px-3 py-1.5 text-caption font-medium text-white transition-colors hover:bg-white/20"
          >
            {t('viewDaily')}
            <ArrowUpRight className="h-3.5 w-3.5" aria-hidden />
          </Button>
        </div>
      )}
    </article>
  )
}
