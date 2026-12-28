// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { Layers } from 'lucide-react'
import { ExternalLink } from '@/components/icons/lucide-safe'
import {
  NEWS_FEED_FORMAT_OPTIONS,
  newsFeedFormatLabel,
  newsFeedLinkFor,
  type NewsFeedChannelDescriptor,
  type NewsFeedFormat,
} from '@ihui/shared/news'
import { cn } from '@/lib/utils'
import { SubscriptionCopyIcon } from './NewsSubscriptionCards'
import { Button } from '@ihui/ui-react'

interface Props {
  channels: NewsFeedChannelDescriptor[]
  format: NewsFeedFormat
  copiedKey: string
  onCopy: (value: string, key: string) => void
  resolveUrl: (path: string) => string
}

/** 频道订阅卡片：普通版与全文版各支持一键复制和预览，并保留三种格式直达。 */
export function NewsSubscriptionChannels({
  channels,
  format,
  copiedKey,
  onCopy,
  resolveUrl,
}: Props) {
  if (channels.length === 0) return null
  const formatLabel = newsFeedFormatLabel(format)
  return (
    <section aria-label="频道订阅流" className="space-y-2.5">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <div>
          <h2 className="section-title-sm tracking-tight text-foreground">频道流</h2>
          <p className="text-caption text-muted-foreground">
            与站内频道条同一份筛选口径，每个频道同时提供普通版与带正文、推荐理由的全文版。
          </p>
        </div>
        <span className="text-caption tabular-nums text-muted-foreground">
          {channels.length} 个频道 · {channels.length * 2} 条流
        </span>
      </div>
      <div className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,270px),1fr))] gap-2.5">
        {channels.map((channel) => {
          const primary = newsFeedLinkFor(channel, format)
          const full = newsFeedLinkFor(channel.full, format)
          const copyKey = `channel-${channel.id}`
          const fullCopyKey = `channel-full-${channel.id}`
          return (
            <article
              key={channel.id}
              className="flex flex-col gap-2.5 rounded-xl bg-card p-3.5 shadow-elevation-sm"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <Layers className="h-3.5 w-3.5 text-sky-600 dark:text-sky-300" aria-hidden />
                    <h3 className="text-body-sm font-semibold text-foreground">{channel.label}</h3>
                    <span className="rounded-md bg-sky-500/10 px-1.5 py-0.5 text-badge font-medium text-sky-700 dark:text-sky-300">
                      {channel.id}
                    </span>
                  </div>
                  <p className="mt-1 line-clamp-2 text-caption leading-relaxed text-muted-foreground">
                    {channel.caption}
                  </p>
                </div>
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
                  {copiedKey === copyKey ? '已复制' : `复制${formatLabel}`}
                </Button>
                <Button
                  size="sm"
                  variant="bare"
                  type="button"
                  onClick={() => onCopy(full.url || resolveUrl(full.path), fullCopyKey)}
                  className="inline-flex items-center gap-1.5 rounded-md bg-muted px-2.5 text-caption font-medium text-foreground transition-colors hover:bg-accent"
                >
                  <SubscriptionCopyIcon active={copiedKey === fullCopyKey} />
                  {copiedKey === fullCopyKey ? '已复制' : '复制全文版'}
                </Button>
                <a
                  href={full.path}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex h-8 items-center gap-1 rounded-lg px-2 text-caption font-medium text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
                >
                  全文预览
                  <ExternalLink className="h-3 w-3" aria-hidden />
                </a>
              </div>
              <div className="flex items-center gap-0.5">
                {NEWS_FEED_FORMAT_OPTIONS.map((option) => {
                  const link = newsFeedLinkFor(channel, option.id)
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
            </article>
          )
        })}
      </div>
    </section>
  )
}
