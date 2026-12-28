// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import Link from 'next/link'
import { useLocale, useTranslations } from 'next-intl'
import { Check, ClipboardCopy, Clock, FileText, Link2, Sparkles } from 'lucide-react'
import { ArrowUpRight, ChevronDown } from '@/components/icons/lucide-safe'
import { useNewsReport } from '@ihui/shared/hooks/use-news-intelligence'
import {
  groupNewsReportArchive,
  isNewsFirstPartySource,
  newsReportSharePath,
  newsReportToMarkdown,
  pickExternalNewsUrl,
  type NewsReportKind,
} from '@ihui/shared/news'
import { PageShell } from '@/components/common'
import { NewsDeskTop } from './NewsDeskTop'
import { NewsRichDigest } from '../NewsRichDigest'
import { cn } from '@/lib/utils'
import { createDateFormatter } from '@/lib/date-format'
import { Button } from '@ihui/ui-react'

const KINDS: NewsReportKind[] = ['daily', 'weekly', 'monthly']

function formatDate(iso: string | null | undefined, locale: string): string {
  if (!iso) return ''
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return iso
  try {
    return createDateFormatter(locale, 'yearMonthLongDayTime24').format(d)
  } catch {
    return iso
  }
}

/** 收录时间窗端点:紧凑「月-日 时:分」,与归档列表时间同档 */
function formatWindowPoint(iso: string | null | undefined, locale: string): string {
  if (!iso) return ''
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return ''
  try {
    return createDateFormatter(locale, 'monthDayTime24').format(d)
  } catch {
    return ''
  }
}

export function NewsDailyDesk({
  initialKind = 'daily',
  initialPeriod,
}: {
  initialKind?: NewsReportKind
  initialPeriod?: string
} = {}) {
  const t = useTranslations('aiNews')
  const dialogT = useTranslations('newsDialog')
  const locale = useLocale()
  const kindLabel = (kind: NewsReportKind) =>
    kind === 'daily'
      ? t('newsDaily.kindDaily')
      : kind === 'weekly'
        ? t('newsDaily.kindWeekly')
        : t('newsDaily.kindMonthly')
  const [kind, setKind] = React.useState<NewsReportKind>(initialKind)
  const [period, setPeriod] = React.useState<string | undefined>(
    () => initialPeriod?.trim() || undefined,
  )
  const [copied, setCopied] = React.useState(false)
  const [linkCopied, setLinkCopied] = React.useState(false)
  const { data, isLoading, error } = useNewsReport(kind, period)
  const report = data.report
  const archive = data.archive ?? []
  const [openMonths, setOpenMonths] = React.useState<Record<string, boolean>>({})
  const archiveGroups = React.useMemo(
    () => groupNewsReportArchive(data.kind, archive),
    [archive, data.kind],
  )
  const reportPath = (nextKind: NewsReportKind, nextPeriod?: string) =>
    newsReportSharePath(nextKind, nextPeriod)

  const selectReport = (nextKind: NewsReportKind, nextPeriod?: string) => {
    setKind(nextKind)
    setPeriod(nextPeriod)
    if (typeof window === 'undefined') return
    const nextPath = reportPath(nextKind, nextPeriod)
    if (window.location.pathname !== nextPath) {
      window.history.replaceState(null, '', nextPath)
    }
  }

  const reportIndex = report ? archive.findIndex((entry) => entry.period === report.period) : -1
  const olderEntry = reportIndex >= 0 ? (archive[reportIndex + 1] ?? null) : null
  const newerEntry = reportIndex > 0 ? archive[reportIndex - 1] : null

  const renderArchiveEntry = (entry: (typeof archive)[number]) => {
    const active = report
      ? entry.period === report.period
      : !period && entry.period === archive[0]?.period
    return (
      <li key={entry.reportKey || entry.period}>
        <Button
          variant="bare"
          type="button"
          onClick={() => selectReport(kind, entry.period)}
          aria-current={active ? 'true' : undefined}
          className={cn(
            'w-full rounded-md px-2.5 py-2 text-left transition-colors',
            active ? 'bg-foreground text-background' : 'hover:bg-accent',
          )}
        >
          <span className="block truncate text-caption font-medium">
            {entry.title || entry.period}
          </span>
          {entry.generatedAt && (
            <span
              className={cn(
                'mt-0.5 block text-badge',
                active ? 'text-background/65' : 'text-muted-foreground',
              )}
            >
              {formatDate(entry.generatedAt, locale).slice(0, 16)}
            </span>
          )}
        </Button>
      </li>
    )
  }

  const handleCopy = async () => {
    if (!report) return
    try {
      await navigator.clipboard.writeText(newsReportToMarkdown(report))
      setCopied(true)
      window.setTimeout(() => setCopied(false), 1600)
    } catch {
      setCopied(false)
    }
  }

  const handleCopyLink = async () => {
    if (!report) return
    try {
      const url = new URL(reportPath(kind, report.period), window.location.origin).toString()
      await navigator.clipboard.writeText(url)
      setLinkCopied(true)
      window.setTimeout(() => setLinkCopied(false), 1600)
    } catch {
      setLinkCopied(false)
    }
  }

  return (
    <PageShell
      back={false}
      padded={false}
      className="news-desk mx-auto w-full max-w-[1120px] space-y-4 px-4 py-4 sm:px-6"
    >
      <NewsDeskTop
        icon={<FileText className="h-4 w-4" aria-hidden />}
        iconClassName="bg-amber-500/12 text-amber-600 dark:text-amber-300"
        title={kindLabel(kind)}
        subtitle={t('newsDaily.subtitle')}
      />

      <div className="news-split news-split-daily">
        <div className="min-w-0 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-0.5 rounded-xl bg-muted/60 p-0.5">
              {KINDS.map((item) => (
                <Button
                  variant="bare"
                  key={item}
                  type="button"
                  aria-pressed={kind === item}
                  onClick={() => selectReport(item, undefined)}
                  className={cn(
                    'rounded-md px-3 py-1.5 text-caption font-medium transition-colors',
                    kind === item
                      ? 'bg-card text-foreground shadow-elevation-sm'
                      : 'text-muted-foreground hover:text-foreground',
                  )}
                >
                  {kindLabel(item)}
                </Button>
              ))}
            </div>
            <div className="flex items-center gap-2">
              {report && (
                <Button
                  variant="bare"
                  type="button"
                  onClick={() => void handleCopy()}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-card px-3 py-1.5 text-caption font-medium text-foreground shadow-elevation-sm transition-colors hover:bg-accent"
                >
                  {copied ? (
                    <Check className="h-3.5 w-3.5" aria-hidden />
                  ) : (
                    <ClipboardCopy className="h-3.5 w-3.5" aria-hidden />
                  )}
                  {copied ? t('newsDaily.copied') : t('newsDaily.copyAll')}
                </Button>
              )}
              {report && (
                <Button
                  variant="bare"
                  type="button"
                  onClick={() => void handleCopyLink()}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-card px-3 py-1.5 text-caption font-medium text-foreground shadow-elevation-sm transition-colors hover:bg-accent"
                >
                  {linkCopied ? (
                    <Check className="h-3.5 w-3.5" aria-hidden />
                  ) : (
                    <Link2 className="h-3.5 w-3.5" aria-hidden />
                  )}
                  {linkCopied ? t('newsDaily.copiedLink') : t('newsDaily.copyLink')}
                </Button>
              )}
              {period && (
                <Button
                  variant="bare"
                  type="button"
                  onClick={() => selectReport(kind, undefined)}
                  className="rounded-md px-2.5 py-1.5 text-caption font-medium text-muted-foreground hover:bg-accent hover:text-foreground"
                >
                  {t('newsDaily.backLatest')}
                </Button>
              )}
            </div>
          </div>

          {isLoading ? (
            <div className="space-y-3">
              <div className="h-40 animate-pulse rounded-2xl bg-muted" />
              <div className="h-56 animate-pulse rounded-2xl bg-muted" />
            </div>
          ) : error ? (
            <div className="rounded-2xl bg-card p-5 text-body-sm text-muted-foreground">
              {error}
            </div>
          ) : !report ? (
            <div className="flex flex-col items-center gap-2 rounded-2xl bg-card px-5 py-[calc(var(--spacing-4xl)_+_var(--spacing-lg))] text-center shadow-elevation-sm">
              <FileText className="h-6 w-6 text-muted-foreground" aria-hidden />
              <p className="text-body-sm text-muted-foreground">{t('newsDaily.empty')}</p>
            </div>
          ) : (
            <article className="space-y-3">
              <header className="rounded-2xl bg-card p-5 shadow-elevation-sm">
                <div className="flex flex-wrap items-center justify-between gap-2 text-caption text-muted-foreground">
                  <span className="inline-flex items-center gap-1.5 font-medium text-foreground">
                    <Sparkles className="h-3.5 w-3.5 text-amber-500" aria-hidden />
                    {kindLabel(report.kind)} · {report.period}
                  </span>
                  {report.generatedAt && (
                    <span suppressHydrationWarning>{formatDate(report.generatedAt, locale)}</span>
                  )}
                </div>
                {report.stats && (
                  <dl className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-caption text-muted-foreground">
                    <div className="flex items-center gap-1.5">
                      <dt>{dialogT('event.reports')}</dt>
                      <dd className="font-semibold text-foreground">
                        {dialogT('event.reportValue', { count: report.stats.articleCount })}
                      </dd>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <dt>{dialogT('event.coverage')}</dt>
                      <dd className="font-semibold text-foreground">
                        {dialogT('event.coverageValue', {
                          sources: report.stats.sourceCount,
                          items: report.stats.articleCount,
                        })}
                      </dd>
                    </div>
                    {report.stats.firstPartyCount > 0 && (
                      <div className="flex items-center gap-1.5">
                        <dd>
                          {t('newsDaily.firstPartyCount', {
                            count: report.stats.firstPartyCount,
                          })}
                        </dd>
                      </div>
                    )}
                    {report.stats.readMinutes > 0 && (
                      <div className="flex items-center gap-1.5">
                        <dd>{t('newsDaily.readTime', { count: report.stats.readMinutes })}</dd>
                      </div>
                    )}
                    {report.windowStart && report.windowEnd && (
                      <div className="flex items-center gap-1.5 tabular-nums">
                        <Clock className="h-3.5 w-3.5" aria-hidden />
                        <dd>
                          {formatWindowPoint(report.windowStart, locale)} –{' '}
                          {formatWindowPoint(report.windowEnd, locale)}
                        </dd>
                      </div>
                    )}
                  </dl>
                )}
                {report.leadTitle && (
                  <h2 className="mt-3 text-heading font-semibold leading-snug tracking-tight">
                    {report.leadTitle}
                  </h2>
                )}
                {report.leadParagraph && (
                  <p className="mt-2 text-body leading-relaxed text-foreground/85">
                    {report.leadParagraph}
                  </p>
                )}
                {report.highlights.length > 0 && (
                  <ul className="mt-4 grid gap-2 sm:grid-cols-2">
                    {report.highlights.map((item, index) => {
                      const href = pickExternalNewsUrl(item.originalUrl, item.aihotUrl)
                      return (
                        <li
                          key={item.id || `${item.title}-${index}`}
                          className="flex items-start gap-2 rounded-xl bg-muted/45 p-2.5 text-body-sm"
                        >
                          <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-lg bg-card text-caption font-semibold text-muted-foreground">
                            {index + 1}
                          </span>
                          <span className="min-w-0 flex-1 font-medium leading-snug text-foreground">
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
                          </span>
                        </li>
                      )
                    })}
                  </ul>
                )}
              </header>

              {report.sections.length > 1 && (
                <nav
                  className="rounded-lg bg-card p-4 shadow-elevation-sm"
                  aria-label={t('newsDaily.tocTitle')}
                >
                  <div className="text-caption font-semibold text-muted-foreground">
                    {t('newsDaily.tocTitle')}
                  </div>
                  <ol className="mt-2 grid gap-1 sm:grid-cols-2">
                    {report.sections.map((section, sectionIndex) => (
                      <li key={`toc-${sectionIndex}-${section.label}`}>
                        <a
                          href={`#daily-section-${sectionIndex + 1}`}
                          className="flex items-center gap-2 rounded-lg px-2 py-1.5 text-body-sm transition-colors hover:bg-accent"
                        >
                          <span className="text-caption font-semibold tabular-nums text-muted-foreground/70">
                            {String(sectionIndex + 1).padStart(2, '0')}
                          </span>
                          <span className="min-w-0 flex-1 truncate font-medium text-foreground">
                            {section.label}
                          </span>
                          <span className="text-caption tabular-nums text-muted-foreground">
                            {t('newsDaily.sectionItems', { count: section.items.length })}
                          </span>
                        </a>
                      </li>
                    ))}
                  </ol>
                </nav>
              )}

              {report.overview && (
                <section className="rounded-lg bg-card p-5 shadow-elevation-sm">
                  <h2 className="mb-3 text-title font-semibold tracking-tight">
                    {t('newsDaily.overview')}
                  </h2>
                  <NewsRichDigest content={report.overview} />
                </section>
              )}

              {report.sections.map((section, sectionIndex) => (
                <section
                  key={section.label}
                  id={`daily-section-${sectionIndex + 1}`}
                  className="scroll-mt-4 rounded-lg bg-card p-5 shadow-elevation-sm"
                >
                  <div className="flex items-baseline gap-2">
                    <span className="text-caption font-semibold tabular-nums text-muted-foreground/70">
                      {String(sectionIndex + 1).padStart(2, '0')}
                    </span>
                    <h2 className="text-title font-semibold tracking-tight">{section.label}</h2>
                    <span className="ml-auto text-caption tabular-nums text-muted-foreground">
                      {t('newsDaily.sectionItems', { count: section.items.length })}
                    </span>
                  </div>
                  <ul className="mt-3 space-y-2">
                    {section.items.map((item, index) => {
                      const href = pickExternalNewsUrl(item.originalUrl, item.aihotUrl)
                      return (
                        <li
                          key={item.id || `${item.title}-${index}`}
                          className="rounded-xl bg-muted/40 p-3"
                        >
                          <h3 className="text-body-sm font-semibold leading-snug">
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
                          </h3>
                          {item.summary && (
                            <p className="mt-1 line-clamp-3 text-body-sm leading-relaxed text-muted-foreground">
                              {item.summary}
                            </p>
                          )}
                          <div className="mt-1.5 flex items-center gap-2 text-caption text-muted-foreground">
                            <span>{item.sourceName}</span>
                            {isNewsFirstPartySource({
                              sourceName: item.sourceName,
                              sourceUrl: item.originalUrl,
                            }) && (
                              <span className="rounded-md bg-emerald-500/12 px-1.5 py-0.5 text-badge font-medium text-emerald-700 dark:text-emerald-300">
                                {t('newsDaily.firstPartyBadge')}
                              </span>
                            )}
                            {href && (
                              <a
                                href={href}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-0.5 hover:text-foreground"
                              >
                                {t('newsDaily.viewOriginal')}
                                <ArrowUpRight className="h-3 w-3" aria-hidden />
                              </a>
                            )}
                          </div>
                        </li>
                      )
                    })}
                  </ul>
                </section>
              ))}

              {report.flashes.length > 0 && (
                <section className="rounded-lg bg-card p-5 shadow-elevation-sm">
                  <h2 className="text-title font-semibold tracking-tight">
                    {t('newsDaily.flashes')}
                  </h2>
                  <ul className="mt-3 space-y-2">
                    {report.flashes.map((flash, index) => {
                      const href = pickExternalNewsUrl(flash.originalUrl, flash.aihotUrl)
                      return (
                        <li
                          key={`${flash.title}-${index}`}
                          className="text-body-sm leading-relaxed text-muted-foreground"
                        >
                          <span
                            aria-hidden
                            className="mr-1.5 inline-block h-1.5 w-1.5 rounded-full bg-amber-500 align-middle"
                          />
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
                </section>
              )}

              {(olderEntry || newerEntry) && (
                <nav
                  className="grid grid-cols-2 gap-2"
                  aria-label={t('newsDaily.archiveTitlePlain')}
                >
                  {olderEntry ? (
                    <Button
                      variant="bare"
                      type="button"
                      onClick={() => selectReport(kind, olderEntry.period)}
                      className="rounded-md bg-card p-3 text-left shadow-elevation-sm transition-colors hover:bg-accent"
                    >
                      <span className="block text-caption font-medium text-muted-foreground">
                        ← {olderEntry.period}
                      </span>
                      {olderEntry.title && (
                        <span className="mt-0.5 block truncate text-body-sm font-medium text-foreground">
                          {olderEntry.title}
                        </span>
                      )}
                    </Button>
                  ) : (
                    <span />
                  )}
                  {newerEntry ? (
                    <Button
                      variant="bare"
                      type="button"
                      onClick={() => selectReport(kind, newerEntry.period)}
                      className="rounded-md bg-card p-3 text-right shadow-elevation-sm transition-colors hover:bg-accent"
                    >
                      <span className="block text-caption font-medium text-muted-foreground">
                        {newerEntry.period} →
                      </span>
                      {newerEntry.title && (
                        <span className="mt-0.5 block truncate text-body-sm font-medium text-foreground">
                          {newerEntry.title}
                        </span>
                      )}
                    </Button>
                  ) : (
                    <span />
                  )}
                </nav>
              )}
            </article>
          )}
        </div>

        <aside className="space-y-2 rounded-lg bg-card p-3 shadow-elevation-sm lg:sticky lg:top-4">
          <div className="px-1 text-caption font-semibold text-muted-foreground">
            {data.kind
              ? t('newsDaily.archiveTitle', { kind: kindLabel(data.kind) })
              : t('newsDaily.archiveTitlePlain')}
          </div>
          {archive.length === 0 ? (
            <p className="px-1 py-3 text-caption text-muted-foreground">
              {t('newsDaily.archiveEmpty')}
            </p>
          ) : data.kind === 'daily' ? (
            <div className="max-h-[70vh] space-y-1 overflow-y-auto pr-0.5">
              {archiveGroups.map((group, index) => {
                const open = openMonths[group.key] ?? index === 0
                return (
                  <div key={group.key}>
                    <Button
                      variant="bare"
                      type="button"
                      onClick={() => setOpenMonths((prev) => ({ ...prev, [group.key]: !open }))}
                      aria-expanded={open}
                      className="flex w-full items-center justify-between rounded-md px-2.5 py-1.5 text-caption font-semibold text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
                    >
                      <span>{group.key}</span>
                      <span className="flex items-center gap-1 text-badge font-normal">
                        {group.entries.length}
                        <ChevronDown
                          className={cn('h-3.5 w-3.5 transition-transform', !open && '-rotate-90')}
                        />
                      </span>
                    </Button>
                    {open && (
                      <ul className="space-y-0.5">
                        {group.entries.map((entry) => renderArchiveEntry(entry))}
                      </ul>
                    )}
                  </div>
                )
              })}
            </div>
          ) : (
            <ul className="max-h-[70vh] space-y-0.5 overflow-y-auto">
              {archive.map((entry) => renderArchiveEntry(entry))}
            </ul>
          )}
          <div className="px-1 pt-2">
            <Link
              href="/news/ai-news"
              className="text-caption text-muted-foreground hover:text-primary"
            >
              {t('newsDaily.backToDesk')}
            </Link>
          </div>
        </aside>
      </div>
    </PageShell>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
