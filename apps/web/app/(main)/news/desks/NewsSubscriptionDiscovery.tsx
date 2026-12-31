// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { ExternalLink } from '@/components/icons/lucide-safe'
import { useTranslations } from 'next-intl'

import {
  newsFeedFormatLabel,
  type NewsFeedFormat,
  type NewsFeedsDirectory,
} from '@ihui/shared/news'

function pathFromUrl(value: string): string {
  if (!value) return ''
  if (value.startsWith('/')) return value
  try {
    const parsed = new URL(value)
    return `${parsed.pathname}${parsed.search}`
  } catch {
    return value
  }
}

function discoveryLinks(directory: NewsFeedsDirectory, t: (key: string) => string) {
  return [
    {
      href: pathFromUrl(directory.discovery.guideUrl) || '/api/news/agent/guide',
      label: t('subscriptionDiscovery.guide'),
      desc: t('subscriptionDiscovery.guideDesc'),
    },
    {
      href: pathFromUrl(directory.discovery.openApiUrl) || '/api/news/agent/openapi',
      label: t('subscriptionDiscovery.openapi'),
      desc: t('subscriptionDiscovery.openapiDesc'),
    },
    {
      href: pathFromUrl(directory.discovery.mcpUrl) || '/api/news/mcp',
      label: t('subscriptionDiscovery.mcp'),
      desc: t('subscriptionDiscovery.mcpDesc'),
    },
    {
      href: '/api/news/agent/skill',
      label: t('subscriptionDiscovery.skill'),
      desc: t('subscriptionDiscovery.skillDesc'),
    },
    {
      href: pathFromUrl(directory.legacyFeed.url) || '/api/news/feed.xml',
      label: t('subscriptionDiscovery.legacy'),
      desc: t('subscriptionDiscovery.legacyDesc'),
    },
  ]
}

/** 订阅页底部：Agent 接入入口与使用边界说明。 */
export function NewsSubscriptionDiscovery({
  directory,
  format,
}: {
  directory: NewsFeedsDirectory
  format: NewsFeedFormat
}) {
  const t = useTranslations('aiNews')
  return (
    <section
      aria-label={t('subscriptionDiscovery.aria')}
      className="rounded-lg bg-card p-4 shadow-elevation-sm"
    >
      <h2 className="section-title-sm tracking-tight text-foreground">
        {t('subscriptionDiscovery.title')}
      </h2>
      <p className="mt-0.5 text-caption text-muted-foreground">{t('subscriptionDiscovery.desc')}</p>
      <div className="mt-3 grid grid-cols-[repeat(auto-fill,minmax(min(100%,180px),1fr))] gap-2">
        {discoveryLinks(directory, t).map((item) => (
          <a
            key={item.label}
            href={item.href}
            target="_blank"
            rel="noreferrer"
            className="group rounded-xl bg-muted-soft px-3 py-2.5 transition-colors hover:bg-accent"
          >
            <span className="flex items-center justify-between gap-2 text-body-sm font-medium text-foreground">
              {item.label}
              <ExternalLink
                className="h-3.5 w-3.5 text-muted-foreground transition-transform group-hover:translate-x-0.5"
                aria-hidden
              />
            </span>
            <span className="mt-0.5 block text-caption text-muted-foreground">{item.desc}</span>
          </a>
        ))}
      </div>
      <p className="mt-3 text-badge leading-relaxed text-muted-foreground">
        {t('subscriptionDiscovery.footnote', { format: newsFeedFormatLabel(format) })}
      </p>
    </section>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
