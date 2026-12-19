// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]: news-daily-board-20261219

'use client'

import { useState } from 'react'
import { useTranslations } from 'next-intl'
import { ArrowUpRight, Check, ClipboardCopy, FileText, Sparkles } from 'lucide-react'
import { useNewsReport } from '@ihui/shared/hooks/use-news-intelligence'
import {
  NEWS_REPORT_KIND_LABELS,
  type NewsReportKind,
  type NewsReportItem,
  type NormalizedNewsReport,
} from '@ihui/shared/news'
import { copyTextToClipboard } from '@/lib/clipboard'
import { cn } from '@/lib/utils'

function formatDateTime(iso: string | null | undefined): string {
  if (!iso) return ''
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return iso
  try {
    return new Intl.DateTimeFormat('zh-CN', {
      month: 'long',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    }).format(date)
  } catch {
    return iso
  }
}

function reportToMarkdown(report: NormalizedNewsReport): string {
  const lines: string[] = [`# ${NEWS_REPORT_KIND_LABELS[report.kind]} · ${report.period}`, '']
  if (report.leadTitle) lines.push(`## ${report.leadTitle}`)
  if (report.leadParagraph) lines.push('', report.leadParagraph)
  if (report.headline) lines.push(`## ${report.headline}`)
  if (report.overview) lines.push('', report.overview)
  for (const section of report.sections) {
    lines.push('', `### ${section.label}`)
    for (const item of section.items) {
      lines.push(`- ${item.title}（${item.sourceName}）`)
      if (item.originalUrl) lines.push(`  原文：${item.originalUrl}`)
    }
  }
  return lines.join('\n').trim()
}

function ReportItemRow({ item }: { item: NewsReportItem }) {
  const href = item.originalUrl || item.aihotUrl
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
              查看原文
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
  const [kind, setKind] = useState<NewsReportKind>('daily')
  const { data, isLoading, error } = useNewsReport(kind)
  const [copied, setCopied] = useState(false)
  const report = data.report

  const handleCopy = async () => {
    if (!report) return
    const ok = await copyTextToClipboard(reportToMarkdown(report))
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
            <button
              key={item}
              type="button"
              onClick={() => setKind(item)}
              className={cn(
                'rounded-lg px-3 py-1.5 text-body-sm font-medium transition-colors',
                kind === item
                  ? 'bg-foreground text-background shadow-sm'
                  : 'text-muted-foreground hover:bg-accent hover:text-foreground',
              )}
            >
              {NEWS_REPORT_KIND_LABELS[item]}
            </button>
          ))}
        </div>
        {report && (
          <button
            type="button"
            onClick={() => void handleCopy()}
            className="inline-flex items-center gap-1.5 rounded-lg bg-card px-3 py-1.5 text-caption font-medium text-foreground shadow-sm transition-colors hover:bg-accent"
          >
            {copied ? <Check className="h-3.5 w-3.5" /> : <ClipboardCopy className="h-3.5 w-3.5" />}
            {copied ? t('reportCopied') : t('reportCopy')}
          </button>
        )}
      </div>

      {isLoading ? (
        <div className="space-y-3" role="status" aria-label={t('loadingReport')}>
          <div className="h-36 animate-pulse rounded-2xl bg-muted" />
          <div className="h-48 animate-pulse rounded-2xl bg-muted" />
        </div>
      ) : error ? (
        <p className="rounded-2xl bg-card p-5 text-body-sm text-muted-foreground">{error}</p>
      ) : !report ? (
        <div className="flex flex-col items-center gap-2 rounded-2xl bg-card px-5 py-12 text-center shadow-sm">
          <FileText className="h-6 w-6 text-muted-foreground" />
          <p className="text-body-sm text-muted-foreground">{t('reportEmpty')}</p>
        </div>
      ) : (
        <article className="space-y-3">
          <div className="rounded-2xl bg-card p-5 shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-2 text-caption text-muted-foreground">
              <span className="inline-flex items-center gap-1.5 font-medium text-foreground">
                <Sparkles className="h-3.5 w-3.5 text-amber-500" />
                {NEWS_REPORT_KIND_LABELS[report.kind]} · {report.period}
              </span>
              {report.generatedAt && (
                <span suppressHydrationWarning>{formatDateTime(report.generatedAt)}</span>
              )}
            </div>
            {report.leadTitle && (
              <h2 className="mt-3 text-xl font-semibold leading-snug tracking-tight text-foreground">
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
                    <li key={item.id || `${item.title}-${index}`} className="flex items-start gap-2 text-body-sm">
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
            <div key={section.label} className="rounded-2xl bg-card p-5 shadow-sm">
              <h3 className="text-title font-semibold text-foreground">{section.label}</h3>
              <ul className="mt-3 space-y-2">
                {section.items.map((item, index) => (
                  <ReportItemRow key={item.id || `${item.title}-${index}`} item={item} />
                ))}
              </ul>
            </div>
          ))}

          {report.flashes.length > 0 && (
            <div className="rounded-2xl bg-card p-5 shadow-sm">
              <h3 className="text-title font-semibold text-foreground">{t('flashes')}</h3>
              <ul className="mt-3 space-y-2">
                {report.flashes.map((flash, index) => {
                  const href = flash.originalUrl || flash.aihotUrl
                  return (
                    <li key={`${flash.title}-${index}`} className="text-body-sm text-muted-foreground">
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
                      {flash.summary && <span>：{flash.summary}</span>}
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