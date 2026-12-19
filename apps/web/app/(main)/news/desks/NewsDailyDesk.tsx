// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import Link from 'next/link'
import { Check, ClipboardCopy, FileText, Sparkles } from 'lucide-react'
import { ArrowUpRight } from '@/components/icons/lucide-safe'
import { useNewsReport } from '@ihui/shared/hooks/use-news-intelligence'
import {
  NEWS_REPORT_KIND_LABELS,
  type NewsReportKind,
  type NewsReportResponse,
} from '@ihui/shared/news'
import { PageShell } from '@/components/common'
import { NewsDeskNav } from '../NewsDeskNav'
import { NewsRichDigest } from '../NewsRichDigest'
import { cn } from '@/lib/utils'

const KINDS: NewsReportKind[] = ['daily', 'weekly', 'monthly']

function formatDate(iso: string | null | undefined): string {
  if (!iso) return ''
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return iso
  try {
    return new Intl.DateTimeFormat('zh-CN', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    }).format(d)
  } catch {
    return iso
  }
}

function reportToMarkdown(report: NonNullable<NewsReportResponse['report']>): string {
  const lines: string[] = [`# ${NEWS_REPORT_KIND_LABELS[report.kind]} · ${report.period}`, '']
  if (report.leadTitle) lines.push(`## ${report.leadTitle}`, '', report.leadParagraph || '')
  if (report.overview) lines.push('', report.overview)
  for (const section of report.sections) {
    lines.push('', `## ${section.label}`)
    for (const item of section.items)
      lines.push(`- ${item.title}（${item.sourceName}）${item.summary ? `：${item.summary}` : ''}`)
  }
  if (report.flashes.length) {
    lines.push('', '## 快讯')
    for (const flash of report.flashes) lines.push(`- ${flash.title}：${flash.summary}`)
  }
  return lines.join('\n').trim()
}

export function NewsDailyDesk() {
  const [kind, setKind] = React.useState<NewsReportKind>('daily')
  const [period, setPeriod] = React.useState<string | undefined>(undefined)
  const [copied, setCopied] = React.useState(false)
  const { data, isLoading, error } = useNewsReport(kind, period)
  const report = data.report
  const archive = data.archive ?? []

  const handleCopy = async () => {
    if (!report) return
    try {
      await navigator.clipboard.writeText(reportToMarkdown(report))
      setCopied(true)
      window.setTimeout(() => setCopied(false), 1600)
    } catch {
      setCopied(false)
    }
  }

  return (
    <PageShell
      back={false}
      padded={false}
      className="news-desk mx-auto w-full max-w-[1120px] space-y-4 px-4 py-4 sm:px-6"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-amber-500/12 text-amber-600 dark:text-amber-300">
            <FileText className="h-4 w-4" aria-hidden />
          </span>
          <div>
            <h1 className="text-title font-semibold tracking-tight">
              {NEWS_REPORT_KIND_LABELS[kind]}
            </h1>
            <p className="text-caption text-muted-foreground">
              AI 自动汇总每日重要情报，支持日报 / 周报 / 月报往期查阅
            </p>
          </div>
        </div>
        <NewsDeskNav />
      </div>

      <div className="news-split news-split-daily">
        <div className="min-w-0 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-0.5 rounded-xl bg-muted/60 p-0.5">
              {KINDS.map((item) => (
                <button
                  key={item}
                  type="button"
                  aria-pressed={kind === item}
                  onClick={() => {
                    setKind(item)
                    setPeriod(undefined)
                  }}
                  className={cn(
                    'rounded-lg px-3 py-1.5 text-caption font-medium transition-colors',
                    kind === item
                      ? 'bg-card text-foreground shadow-sm'
                      : 'text-muted-foreground hover:text-foreground',
                  )}
                >
                  {NEWS_REPORT_KIND_LABELS[item]}
                </button>
              ))}
            </div>
            <div className="flex items-center gap-2">
              {report && (
                <button
                  type="button"
                  onClick={() => void handleCopy()}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-card px-3 py-1.5 text-caption font-medium text-foreground shadow-sm transition-colors hover:bg-accent"
                >
                  {copied ? (
                    <Check className="h-3.5 w-3.5" aria-hidden />
                  ) : (
                    <ClipboardCopy className="h-3.5 w-3.5" aria-hidden />
                  )}
                  {copied ? '已复制' : '复制全文'}
                </button>
              )}
              {period && (
                <button
                  type="button"
                  onClick={() => setPeriod(undefined)}
                  className="rounded-lg px-2.5 py-1.5 text-caption font-medium text-muted-foreground hover:bg-accent hover:text-foreground"
                >
                  回到最新一期
                </button>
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
            <div className="flex flex-col items-center gap-2 rounded-2xl bg-card px-5 py-14 text-center shadow-sm">
              <FileText className="h-6 w-6 text-muted-foreground" aria-hidden />
              <p className="text-body-sm text-muted-foreground">这一期还没有生成报告</p>
            </div>
          ) : (
            <article className="space-y-3">
              <header className="rounded-2xl bg-card p-5 shadow-sm">
                <div className="flex flex-wrap items-center justify-between gap-2 text-caption text-muted-foreground">
                  <span className="inline-flex items-center gap-1.5 font-medium text-foreground">
                    <Sparkles className="h-3.5 w-3.5 text-amber-500" aria-hidden />
                    {NEWS_REPORT_KIND_LABELS[report.kind]} · {report.period}
                  </span>
                  {report.generatedAt && (
                    <span suppressHydrationWarning>{formatDate(report.generatedAt)}</span>
                  )}
                </div>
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
                    {report.highlights.map((item, index) => (
                      <li
                        key={item.id || `${item.title}-${index}`}
                        className="flex items-start gap-2 rounded-xl bg-muted/45 p-2.5 text-body-sm"
                      >
                        <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-md bg-card text-caption font-semibold text-muted-foreground">
                          {index + 1}
                        </span>
                        <span className="min-w-0 flex-1 font-medium leading-snug text-foreground">
                          {item.title}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </header>

              {report.overview && (
                <section className="rounded-2xl bg-card p-5 shadow-sm">
                  <h2 className="mb-3 text-title font-semibold tracking-tight">总览</h2>
                  <NewsRichDigest content={report.overview} />
                </section>
              )}

              {report.sections.map((section) => (
                <section key={section.label} className="rounded-2xl bg-card p-5 shadow-sm">
                  <h2 className="text-title font-semibold tracking-tight">{section.label}</h2>
                  <ul className="mt-3 space-y-2">
                    {section.items.map((item, index) => {
                      const href = item.originalUrl || item.aihotUrl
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
                            {href && (
                              <a
                                href={href}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-0.5 hover:text-foreground"
                              >
                                查看原文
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
                <section className="rounded-2xl bg-card p-5 shadow-sm">
                  <h2 className="text-title font-semibold tracking-tight">快讯</h2>
                  <ul className="mt-3 space-y-2">
                    {report.flashes.map((flash, index) => {
                      const href = flash.originalUrl || flash.aihotUrl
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
                          {flash.summary && <span>：{flash.summary}</span>}
                        </li>
                      )
                    })}
                  </ul>
                </section>
              )}
            </article>
          )}
        </div>

        <aside className="space-y-2 rounded-2xl bg-card p-3 shadow-sm lg:sticky lg:top-4">
          <div className="px-1 text-caption font-semibold text-muted-foreground">
            往期{data.kind ? NEWS_REPORT_KIND_LABELS[data.kind] : ''}
          </div>
          {archive.length === 0 ? (
            <p className="px-1 py-3 text-caption text-muted-foreground">暂无往期归档</p>
          ) : (
            <ul className="max-h-[70vh] space-y-0.5 overflow-y-auto">
              {archive.map((entry) => {
                const active = report
                  ? entry.period === report.period
                  : !period && entry.period === archive[0]?.period
                return (
                  <li key={entry.reportKey || entry.period}>
                    <button
                      type="button"
                      onClick={() => setPeriod(entry.period)}
                      aria-current={active ? 'true' : undefined}
                      className={cn(
                        'w-full rounded-lg px-2.5 py-2 text-left transition-colors',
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
                          {formatDate(entry.generatedAt).slice(0, 16)}
                        </span>
                      )}
                    </button>
                  </li>
                )
              })}
            </ul>
          )}
          <div className="border-t border-line-divider px-1 pt-2">
            <Link
              href="/news/ai-news"
              className="text-caption text-muted-foreground hover:text-primary"
            >
              ← 回到情报台
            </Link>
          </div>
        </aside>
      </div>
    </PageShell>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
