// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { ArrowUpRight } from '@/components/icons/lucide-safe'
import { useState } from 'react'
import { useLocale, useTranslations } from 'next-intl'
import { Check, ClipboardCopy, FileText, Sparkles } from 'lucide-react'
import { useNewsReport } from '@ihui/shared/hooks/use-news-intelligence'
import {
  newsReportToMarkdown,
  pickExternalNewsUrl,
  type NewsReportKind,
  type NewsReportItem,
} from '@ihui/shared/news'
import { copyTextToClipboard } from '@/lib/clipboard'
import { cn } from '@/lib/utils'
import { formatNewsDateTime as formatDateTime } from './helpers'
import { Button } from '@ihui/ui-react'

const REPORT_KIND_KEYS: Record<NewsReportKind, string> = {
  daily: 'kindDaily',
  weekly: 'kindWeekly',
  monthly: 'kindMonthly',
}

function ReportItemRow({ item, viewOriginal }: { item: NewsReportItem; viewOriginal: string }) {
  const href = pickExternalNewsUrl(item.originalUrl, item.aihotUrl)
  return (
    <li className="rounded-xl bg-muted/40 p-3">
      <div className="min-w-0">
        <h4 className="text-body-sm font-semibold leading-snug text-foreground">
          {href ? (
            <a
              href={href}
              target="_blank"
              rel="noopener noreferrer"
              className="hover:text-primary hover:underline"
            >
              {item.title}
            </a>
          ) : (
            item.title
          )}
        </h4>
        {item.summary && (
          <p className="mt-1 line-clamp-3 text-body-sm leading-relaxed text-muted-foreground">
            {item.summary}
          </p>
        )}
        <div className="mt-1.5 flex flex-wrap items-center gap-2 text-caption text-muted-foreground">
          <span>{item.sourceName}</span>
          {href && (
            <a
              href={href}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-0.5 hover:text-foreground"
            >
              {viewOriginal}
              <ArrowUpRight className="h-3 w-3" />
            </a>
          )}
        </div>
      </div>
    </li>
  )
}

export function NewsDailyBoard() {
  const t = useTranslations('newsDesk')
  const ts = useTranslations('newsSearch')
  const ui = useTranslations('newsFeedUi')
  const locale = useLocale()
  const [kind, setKind] = useState<NewsReportKind>('daily')
  const { data, isLoading, error } = useNewsReport(kind)
  const [copied, setCopied] = useState(false)
  const report = data.report

  const handleCopy = async () => {
    if (!report) return
    const ok = await copyTextToClipboard(newsReportToMarkdown(report))
    if (!ok) {
      setCopied(false)
      return
    }
    setCopied(true)
    window.setTimeout(() => setCopied(false), 1600)
  }

  return (
    <section className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2 px-1">
        <div className="flex items-center gap-1">
          {(['daily', 'weekly', 'monthly'] as const).map((item) => (
            <Button
              variant="bare"
              key={item}
              type="button"
              onClick={() => setKind(item)}
              className={cn(
                'rounded-md px-3 py-1.5 text-body-sm font-medium transition-colors',
                kind === item
                  ? 'bg-foreground text-background shadow-elevation-sm'
                  : 'text-muted-foreground hover:bg-accent hover:text-foreground',
              )}
            >
              {ts(REPORT_KIND_KEYS[item])}
            </Button>
          ))}
        </div>
        {report && (
          <Button
            variant="bare"
            type="button"
            onClick={() => void handleCopy()}
            className="inline-flex items-center gap-1.5 rounded-lg bg-card px-3 py-1.5 text-caption font-medium text-foreground shadow-elevation-sm transition-colors hover:bg-accent"
          >
            {copied ? <Check className="h-3.5 w-3.5" /> : <ClipboardCopy className="h-3.5 w-3.5" />}
            {copied ? t('reportCopied') : t('reportCopy')}
          </Button>
        )}
      </div>

      {isLoading ? (
        <div className="space-y-3" role="status" aria-label={t('loadingReport')}>
          <div className="h-36 animate-pulse rounded-2xl bg-muted" />
          <div className="h-48 animate-pulse rounded-2xl bg-muted" />
        </div>
      ) : error ? (
        <p className="rounded-lg bg-card p-5 text-body-sm text-muted-foreground">{error}</p>
      ) : !report ? (
        <div className="flex flex-col items-center gap-2 rounded-2xl bg-card px-5 py-12 text-center shadow-elevation-sm">
          <FileText className="h-6 w-6 text-muted-foreground" />
          <p className="text-body-sm text-muted-foreground">{t('reportEmpty')}</p>
        </div>
      ) : (
        <article className="space-y-3">
          <div className="rounded-2xl bg-card p-5 shadow-elevation-sm">
            <div className="flex flex-wrap items-center justify-between gap-2 text-caption text-muted-foreground">
              <span className="inline-flex items-center gap-1.5 font-medium text-foreground">
                <Sparkles className="h-3.5 w-3.5 text-amber-500" />
                {ts(REPORT_KIND_KEYS[report.kind])} · {report.period}
              </span>
              {report.generatedAt && (
                <span suppressHydrationWarning>{formatDateTime(report.generatedAt, locale)}</span>
              )}
            </div>
            {report.leadTitle && (
              <h2 className="mt-3 text-heading font-semibold leading-snug tracking-tight text-foreground">
                {report.leadTitle}
              </h2>
            )}
            {(report.leadParagraph || report.headline) && (
              <p className="mt-2 text-body leading-relaxed text-muted-foreground">
                {report.leadParagraph || report.headline}
              </p>
            )}
            {report.overview && (
              <p className="mt-2 text-body-sm leading-relaxed text-muted-foreground">
                {report.overview}
              </p>
            )}
            {report.highlights.length > 0 && (
              <div className="mt-4 space-y-1.5">
                <h3 className="text-caption font-medium text-muted-foreground">
                  {t('highlights')}
                </h3>
                <ul className="space-y-1.5">
                  {report.highlights.map((item, index) => (
                    <li
                      key={item.id || `${item.title}-${index}`}
                      className="flex items-start gap-2 text-body-sm"
                    >
                      <span className="mt-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-md bg-muted text-caption font-semibold text-muted-foreground">
                        {index + 1}
                      </span>
                      <span className="min-w-0 flex-1 text-foreground">{item.title}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>

          {report.sections.map((section) => (
            <div key={section.label} className="rounded-lg bg-card p-5 shadow-elevation-sm">
              <h3 className="text-title font-semibold text-foreground">{section.label}</h3>
              <ul className="mt-3 space-y-2">
                {section.items.map((item, index) => (
                  <ReportItemRow
                    key={item.id || `${item.title}-${index}`}
                    item={item}
                    viewOriginal={ui('viewOriginal')}
                  />
                ))}
              </ul>
            </div>
          ))}

          {report.flashes.length > 0 && (
            <div className="rounded-lg bg-card p-5 shadow-elevation-sm">
              <h3 className="text-title font-semibold text-foreground">{t('flashes')}</h3>
              <ul className="mt-3 space-y-2">
                {report.flashes.map((flash, index) => {
                  const href = pickExternalNewsUrl(flash.originalUrl, flash.aihotUrl)
                  return (
                    <li
                      key={`${flash.title}-${index}`}
                      className="text-body-sm text-muted-foreground"
                    >
                      {href ? (
                        <a
                          href={href}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="font-medium text-foreground hover:text-primary hover:underline"
                        >
                          {flash.title}
                        </a>
                      ) : (
                        <span className="font-medium text-foreground">{flash.title}</span>
                      )}
                      {flash.summary && <span>: {flash.summary}</span>}
                    </li>
                  )
                })}
              </ul>
            </div>
          )}
        </article>
      )}
    </section>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
