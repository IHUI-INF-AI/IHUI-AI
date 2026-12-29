// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { ExternalLink } from '@/components/icons/lucide-safe'
import { useLocale, useTranslations } from 'next-intl'
import { Quote } from 'lucide-react'
import { cn } from '@/lib/utils'
import type { NewsResetEvent, NewsResetPost } from '@ihui/shared/news'
import { formatNewsDateTime } from './helpers'
import { StatusPill } from '@ihui/ui-react'

function formatDay(day: string | null, locale: string, fallback: string): string {
  if (!day) return fallback
  const [y, m, d] = day.split('-').map((part) => Number(part))
  return new Date(Date.UTC(y ?? 1970, (m || 1) - 1, d || 1)).toLocaleDateString(locale, {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    timeZone: 'UTC',
  })
}

function PostBlock({ post }: { post: NewsResetPost }) {
  const t = useTranslations('aiNews')
  const text = post.text ?? post.originalText ?? ''
  const showOriginal =
    post.originalText && post.originalText.trim() && post.originalText.trim() !== text.trim()
  return (
    <div className="rounded-xl bg-muted/60 px-3 py-2.5">
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-caption text-muted-foreground">
        {post.author ? <span className="font-medium text-foreground">@{post.author}</span> : null}
        {post.stage ? (
          <span className="rounded-md bg-background px-1.5 py-0.5 text-foreground">
            {post.stage}
          </span>
        ) : null}
        {post.publishedAt ? (
          <span className="tabular-nums">{formatNewsDateTime(post.publishedAt)}</span>
        ) : null}
        {post.url ? (
          <a
            href={post.url}
            target="_blank"
            rel="noreferrer noopener"
            className="ml-auto inline-flex items-center gap-1 text-foreground transition-colors hover:text-primary"
          >
            {t('resetMonitor.viewOriginal')}
            <ExternalLink className="h-3 w-3" aria-hidden />
          </a>
        ) : null}
      </div>
      <p className="mt-1.5 whitespace-pre-wrap text-body-sm leading-relaxed text-foreground">
        {text}
      </p>
      {showOriginal ? (
        <p className="mt-1 whitespace-pre-wrap text-caption leading-relaxed text-muted-foreground">
          {post.originalText}
        </p>
      ) : null}
      {post.context.map((ctx, index) => (
        <div
          key={`${ctx.url ?? ctx.author ?? 'ctx'}-${index}`}
          className="mt-1.5 rounded-lg bg-background/70 px-2.5 py-1.5 text-caption text-muted-foreground"
        >
          <span className="font-medium text-foreground">
            {t(ctx.relation === 'reply' ? 'resetMonitor.reply' : 'resetMonitor.quote')} @
            {ctx.author ?? t('resetMonitor.unknownAuthor')}
          </span>
          : {ctx.text ?? ctx.originalText ?? ''}
        </div>
      ))}
    </div>
  )
}

export function NewsResetEventCard({ event }: { event: NewsResetEvent }) {
  const t = useTranslations('aiNews')
  const locale = useLocale()
  const kindLabel = t(
    event.kind === 'credit' ? 'resetMonitor.kindCredit' : 'resetMonitor.kindReset',
  )
  const statusLabel =
    event.statusKey === 'confirmed'
      ? t('resetMonitor.statusConfirmed')
      : event.statusKey === 'scheduled'
        ? t('resetMonitor.statusScheduled')
        : event.statusKey === 'rumored'
          ? t('resetMonitor.statusRumored')
          : event.statusKey === 'expired'
            ? t('resetMonitor.statusExpired')
            : t('resetMonitor.statusUnknown')
  const title = event.displayLabel ?? event.title ?? kindLabel
  const statusTone =
    event.statusKey === 'confirmed'
      ? 'bg-emerald-500/12 text-emerald-700 dark:text-emerald-300'
      : event.statusKey === 'expired'
        ? 'bg-muted text-muted-foreground'
        : 'bg-orange-500/12 text-orange-700 dark:text-orange-300'
  return (
    <article className="rounded-lg bg-card px-4 py-3">
      <header className="flex flex-wrap items-center gap-2">
        <StatusPill
          className={cn(
            '   text-caption ',
            event.kind === 'credit'
              ? 'bg-amber-500/12 text-amber-700 dark:text-amber-300'
              : 'bg-sky-500/12 text-sky-700 dark:text-sky-300',
          )}
        >
          {kindLabel}
        </StatusPill>
        <StatusPill className={cn('   text-caption ', statusTone)}>
          {statusLabel}
        </StatusPill>
        <span className="text-caption tabular-nums text-muted-foreground">
          {formatDay(event.day, locale, t('resetMonitor.timeTbd'))}
        </span>
        {event.label && event.label !== title ? (
          <span className="rounded-md bg-muted px-1.5 py-0.5 text-caption text-muted-foreground">
            {event.label}
          </span>
        ) : null}
        {event.url ? (
          <a
            href={event.url}
            target="_blank"
            rel="noreferrer noopener"
            className="ml-auto inline-flex items-center gap-1 text-caption text-muted-foreground transition-colors hover:text-foreground"
          >
            {t('resetMonitor.recordPage')}
            <ExternalLink className="h-3 w-3" aria-hidden />
          </a>
        ) : null}
      </header>

      <h3 className="mt-2 section-title-sm text-foreground">{title}</h3>
      {event.scope ? (
        <p className="mt-0.5 text-caption text-muted-foreground">
          {t('resetMonitor.scope', { scope: event.scope })}
        </p>
      ) : null}
      {event.schedule?.label ? (
        <p className="mt-0.5 flex items-center gap-1 text-caption text-muted-foreground">
          <Quote className="h-3 w-3" aria-hidden />
          {event.schedule.label}
        </p>
      ) : null}

      {event.posts.length > 0 ? (
        <div className="mt-2.5 space-y-2">
          {event.posts.slice(0, 3).map((post, index) => (
            <PostBlock key={post.id ?? `${event.id}-post-${index}`} post={post} />
          ))}
        </div>
      ) : event.title ? (
        <p className="mt-2 text-body-sm leading-relaxed text-muted-foreground">{event.title}</p>
      ) : null}
    </article>
  )
}
