// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { ExternalLink } from '@/components/icons/lucide-safe'
import { useTranslations } from 'next-intl'
import { Rss } from 'lucide-react'
import {
  NEWS_FEED_FORMAT_OPTIONS,
  newsFeedFormatLabel,
  newsFeedLinkFor,
  type NewsFeedFormat,
  type NewsFeedStreamDescriptor,
  type NewsFeedTopicDescriptor,
} from '@ihui/shared/news'
import { cn } from '@/lib/utils'
import { SubscriptionCopyIcon } from './NewsSubscriptionCards'
import { Button } from '@ihui/ui-react'

interface CopyProps {
  copiedKey: string
  onCopy: (value: string, key: string) => void
  resolveUrl: (path: string) => string
}

interface StreamCardProps extends CopyProps {
  stream: NewsFeedStreamDescriptor
  format: NewsFeedFormat
}

/** 内容流卡片：主格式复制 + 预览 + 三种格式直达。 */
export function NewsFeedStreamCard({
  stream,
  format,
  copiedKey,
  onCopy,
  resolveUrl,
}: StreamCardProps) {
  const t = useTranslations('aiNews')
  const primary = newsFeedLinkFor(stream, format)
  const copyKey = `stream-${stream.id}`
  const formatLabel = newsFeedFormatLabel(format)
  return (
    <article className="flex flex-col gap-2.5 rounded-xl bg-card p-3.5 shadow-elevation-sm">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-1.5">
            <Rss className="h-3.5 w-3.5 text-sky-600 dark:text-sky-300" aria-hidden />
            <h3 className="text-body-sm font-semibold text-foreground">{stream.label}</h3>
            <span className="rounded-md bg-muted px-1.5 py-0.5 text-badge text-muted-foreground">
              {stream.cadence}
            </span>
            <span className="rounded-md bg-sky-500/10 px-1.5 py-0.5 text-badge font-medium text-sky-700 dark:text-sky-300">
              {stream.id}
            </span>
          </div>
          <p className="mt-1 line-clamp-2 text-caption leading-relaxed text-muted-foreground">
            {stream.description}
          </p>
        </div>
        <span className="shrink-0 text-badge tabular-nums text-muted-foreground">
          {t('feedStream.limit', { count: stream.limit.max })}
        </span>
      </div>
      <div className="flex flex-wrap items-center gap-1.5">
        <Button
          size="sm"
          variant="bare"
          type="button"
          onClick={() => onCopy(primary.url || resolveUrl(primary.path), copyKey)}
          className="inline-flex items-center gap-1.5 rounded-md bg-foreground px-2.5 text-caption font-medium text-background transition-opacity hover:opacity-90"
        >
          <SubscriptionCopyIcon active={copiedKey === copyKey} />
          {copiedKey === copyKey
            ? t('feedStream.copied')
            : t('feedStream.copy', { format: formatLabel })}
        </Button>
        <a
          href={primary.path}
          target="_blank"
          rel="noreferrer"
          className="inline-flex h-8 items-center gap-1 rounded-lg bg-muted px-2.5 text-caption font-medium text-foreground transition-colors hover:bg-accent"
        >
          {t('feedStream.preview')}
          <ExternalLink className="h-3 w-3" aria-hidden />
        </a>
        <div className="ml-auto flex items-center gap-0.5">
          {NEWS_FEED_FORMAT_OPTIONS.map((option) => {
            const link = newsFeedLinkFor(stream, option.id)
            const active = option.id === format
            return (
              <a
                key={option.id}
                href={link.path}
                target="_blank"
                rel="noreferrer"
                data-tooltip={`${option.label} · ${link.path}`}
                className={cn(
                  'rounded-md px-1.5 py-1 text-badge font-medium transition-colors',
                  active
                    ? 'bg-muted text-foreground'
                    : 'text-muted-foreground hover:bg-accent hover:text-foreground',
                )}
              >
                {option.shortLabel}
              </a>
            )
          })}
        </div>
      </div>
    </article>
  )
}

interface TopicCardProps extends CopyProps {
  topic: NewsFeedTopicDescriptor
  format: NewsFeedFormat
}

/** 主题流卡片：三种格式直达 + 一键复制当前格式地址。 */
export function NewsFeedTopicCard({
  topic,
  format,
  copiedKey,
  onCopy,
  resolveUrl,
}: TopicCardProps) {
  const t = useTranslations('aiNews')
  const primary = newsFeedLinkFor(topic, format)
  const copyKey = `topic-${topic.slug}`
  const formatLabel = newsFeedFormatLabel(format)
  return (
    <article className="flex items-center justify-between gap-2 rounded-lg bg-card px-3 py-2 shadow-elevation-sm">
      <div className="min-w-0">
        <h3 className="truncate text-body-sm font-medium text-foreground">{topic.label}</h3>
        <p className="truncate text-badge text-muted-foreground">
          {topic.group} · {topic.slug}
        </p>
      </div>
      <div className="flex shrink-0 items-center gap-0.5">
        {NEWS_FEED_FORMAT_OPTIONS.map((option) => (
          <a
            key={option.id}
            href={newsFeedLinkFor(topic, option.id).path}
            target="_blank"
            rel="noreferrer"
            data-tooltip={`${option.label} · ${topic.label}`}
            className={cn(
              'rounded-md px-1.5 py-1 text-badge font-medium transition-colors',
              option.id === format
                ? 'bg-muted text-foreground'
                : 'text-muted-foreground hover:bg-accent hover:text-foreground',
            )}
          >
            {option.shortLabel}
          </a>
        ))}
        <Button
          size="icon-2xs"
          variant="bare"
          type="button"
          aria-label={t('feedTopic.copyAria', { topic: topic.label, format: formatLabel })}
          onClick={() => onCopy(primary.url || resolveUrl(primary.path), copyKey)}
          className="ml-0.5 inline-flex items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
        >
          <SubscriptionCopyIcon active={copiedKey === copyKey} />
        </Button>
      </div>
    </article>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
