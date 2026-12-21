// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

'use client'

import * as React from 'react'
import { useTranslations } from 'next-intl'
import { ArrowUpRight, Braces, Code2, Rss, Server } from 'lucide-react'
import {
  NEWS_AGENT_SKILL_DEFAULT_ORIGIN,
  newsFeedFormatLabel,
  type NewsFeedFormat,
  type NewsFeedsDirectory,
} from '@ihui/shared/news'
import { cn } from '@/lib/utils'
import { NewsAgentCopyBlock } from './NewsAgentCopyBlock'

const MCP_TOOLS = [
  'news_latest',
  'news_hot',
  'news_story',
  'news_ask',
  'news_search',
  'news_topics',
  'news_trends',
  'news_daily',
  'news_weekly',
  'news_monthly',
  'news_reports',
  'news_issues',
  'news_issue',
  'news_snapshot',
  'news_ledger',
  'news_changes',
  'news_feeds',
  'news_overview',
] as const

const API_ROWS = [
  { path: '/api/news/agent', key: 'overview' },
  { path: '/api/news/agent/latest', key: 'latest' },
  { path: '/api/news/agent/hot', key: 'hot' },
  { path: '/api/news/agent/search?q=OpenAI', key: 'search' },
  { path: '/api/news/agent/stories/{id}', key: 'story' },
  { path: '/api/news/agent/daily · /weekly · /monthly', key: 'reports' },
  { path: '/api/news/agent/topics', key: 'topics' },
  { path: '/api/news/agent/reports', key: 'archive' },
  { path: '/api/news/agent/snapshot · /ledger', key: 'sync' },
  { path: '/api/news/engine/issues', key: 'issues' },
] as const

const MD_LINKS = [
  '/news/latest.md',
  '/news/hot.md',
  '/news/daily.md',
  '/news/weekly.md',
  '/news/monthly.md',
  '/news/agent.md',
  '/news/reset.md',
  '/news/leaderboard.md',
] as const

function PanelHeader({
  icon,
  title,
  desc,
  badge,
}: {
  icon: React.ReactNode
  title: string
  desc: string
  badge?: string
}) {
  return (
    <div className="flex items-start gap-3">
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-muted text-foreground">
        {icon}
      </span>
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="text-title font-semibold tracking-tight text-foreground">{title}</h2>
          {badge ? (
            <span className="rounded-md bg-muted px-1.5 py-0.5 text-badge font-medium text-muted-foreground">
              {badge}
            </span>
          ) : null}
        </div>
        <p className="mt-1 text-body-sm leading-relaxed text-muted-foreground">{desc}</p>
      </div>
    </div>
  )
}

export function NewsAgentMcpPanel() {
  const t = useTranslations('newsAgentHub')
  const origin = NEWS_AGENT_SKILL_DEFAULT_ORIGIN
  const mcpUrl = `${origin}/api/news/mcp`
  const config = JSON.stringify({ mcpServers: { 'ihui-news': { url: mcpUrl } } }, null, 2)
  const cli = `claude mcp add --transport http ihui-news ${mcpUrl}`
  const curl = `curl -sS -X POST ${mcpUrl} -H "Content-Type: application/json" -d '{"jsonrpc":"2.0","id":1,"method":"tools/list","params":{}}'`

  return (
    <section className="space-y-4 rounded-2xl bg-card p-5 shadow-elevation-sm">
      <PanelHeader
        icon={<Server className="h-4.5 w-4.5" aria-hidden />}
        title={t('mcpTitle')}
        desc={t('mcpDesc')}
        badge={t('mcpBadge', { count: MCP_TOOLS.length })}
      />
      <div className="space-y-2">
        <p className="text-caption font-semibold text-muted-foreground">{t('mcpEndpointLabel')}</p>
        <NewsAgentCopyBlock value={mcpUrl} dense />
      </div>
      <div className="grid gap-3 lg:grid-cols-2">
        <div className="space-y-2">
          <p className="text-caption font-semibold text-muted-foreground">
            {t('mcpConfigLabel')}
          </p>
          <NewsAgentCopyBlock value={config} dense />
        </div>
        <div className="space-y-2">
          <p className="text-caption font-semibold text-muted-foreground">{t('mcpCliLabel')}</p>
          <NewsAgentCopyBlock value={cli} dense />
          <p className="text-caption text-muted-foreground">{t('mcpCliHint')}</p>
        </div>
      </div>
      <div className="space-y-2">
        <p className="text-caption font-semibold text-muted-foreground">
          {t('mcpToolsTitle', { count: MCP_TOOLS.length })}
        </p>
        <p className="text-caption leading-relaxed text-muted-foreground">{t('mcpToolsDesc')}</p>
        <div className="flex flex-wrap gap-1.5">
          {MCP_TOOLS.map((tool) => (
            <code
              key={tool}
              className="rounded-md bg-muted/55 px-1.5 py-0.5 font-mono text-badge text-foreground/85"
            >
              {tool}
            </code>
          ))}
        </div>
      </div>
      <details className="rounded-xl bg-muted/35 px-3 py-2.5">
        <summary className="cursor-pointer text-body-sm font-medium text-foreground">
          {t('mcpCurlLabel')}
        </summary>
        <NewsAgentCopyBlock value={curl} className="mt-2.5 bg-card/70" dense />
      </details>
    </section>
  )
}

export function NewsAgentRssPanel({ directory }: { directory: NewsFeedsDirectory | null }) {
  const t = useTranslations('newsAgentHub')
  const origin = NEWS_AGENT_SKILL_DEFAULT_ORIGIN
  const [format, setFormat] = React.useState<NewsFeedFormat>('atom')
  const streams = directory?.streams ?? []
  const opml = `${origin}/api/news/feeds.opml`
  const topicDir = `${origin}/api/news/feeds`

  return (
    <section className="space-y-4 rounded-2xl bg-card p-5 shadow-elevation-sm">
      <PanelHeader
        icon={<Rss className="h-4.5 w-4.5" aria-hidden />}
        title={t('rssTitle')}
        desc={t('rssDesc')}
      />
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-0.5 rounded-xl bg-muted/55 p-0.5">
          {(['atom', 'rss', 'json'] as const).map((item) => (
            <button
              key={item}
              type="button"
              aria-pressed={format === item}
              onClick={() => setFormat(item)}
              className={cn(
                'rounded-md px-2.5 py-1 text-caption font-medium transition-colors',
                format === item
                  ? 'bg-card text-foreground shadow-elevation-sm'
                  : 'text-muted-foreground hover:text-foreground',
              )}
            >
              {newsFeedFormatLabel(item)}
            </button>
          ))}
        </div>
        <a
          href="/news/subscriptions"
          className="inline-flex items-center gap-1 text-caption font-medium text-muted-foreground hover:text-foreground"
        >
          {t('rssAllStreams')}
          <ArrowUpRight className="h-3.5 w-3.5" aria-hidden />
        </a>
      </div>
      {streams.length > 0 ? (
        <div className="grid gap-2 md:grid-cols-2">
          {streams.map((stream) => {
            const url = stream[format]?.url ?? stream.atom.url
            return (
              <div key={stream.id} className="rounded-xl bg-muted/35 p-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-body-sm font-semibold text-foreground">
                    {stream.label}
                  </span>
                  <span className="text-badge text-muted-foreground">{stream.cadence}</span>
                </div>
                <p className="mt-0.5 line-clamp-2 text-caption leading-relaxed text-muted-foreground">
                  {stream.description}
                </p>
                <NewsAgentCopyBlock value={url} className="mt-2 bg-card/70" dense />
              </div>
            )
          })}
        </div>
      ) : (
        <p className="rounded-xl bg-muted/35 px-3 py-4 text-caption text-muted-foreground">
          {t('rssLoading')}
        </p>
      )}
      <div className="grid gap-2 sm:grid-cols-2">
        <div className="rounded-xl bg-muted/35 p-3">
          <p className="text-caption font-semibold text-foreground">{t('rssOpmlTitle')}</p>
          <p className="mt-0.5 text-caption text-muted-foreground">{t('rssOpmlDesc')}</p>
          <NewsAgentCopyBlock value={opml} className="mt-2 bg-card/70" dense />
        </div>
        <div className="rounded-xl bg-muted/35 p-3">
          <p className="text-caption font-semibold text-foreground">{t('rssTopicTitle')}</p>
          <p className="mt-0.5 text-caption text-muted-foreground">{t('rssTopicDesc')}</p>
          <NewsAgentCopyBlock value={topicDir} className="mt-2 bg-card/70" dense />
        </div>
      </div>
    </section>
  )
}

export function NewsAgentApiPanel() {
  const t = useTranslations('newsAgentHub')
  const origin = NEWS_AGENT_SKILL_DEFAULT_ORIGIN
  return (
    <section className="space-y-4 rounded-2xl bg-card p-5 shadow-elevation-sm">
      <PanelHeader
        icon={<Braces className="h-4.5 w-4.5" aria-hidden />}
        title={t('apiTitle')}
        desc={t('apiDesc')}
      />
      <div className="overflow-hidden rounded-xl bg-muted/35">
        {API_ROWS.map((row, index) => (
          <div
            key={row.key}
            className={cn(
              'flex flex-col gap-1 px-3 py-2 sm:flex-row sm:items-center sm:gap-3',
              index > 0 && 'border-t border-line-divider',
            )}
          >
            <code className="min-w-0 flex-1 overflow-x-auto whitespace-nowrap font-mono text-caption text-foreground">
              {row.path}
            </code>
            <span className="shrink-0 text-caption text-muted-foreground">
              {t(`apiRow_${row.key}`)}
            </span>
          </div>
        ))}
      </div>
      <NewsAgentCopyBlock
        value={`curl -sS ${origin}/api/news/agent/latest?limit=5`}
        label={t('apiCurlLabel')}
        dense
      />
      <div>
        <p className="mb-2 flex items-center gap-1.5 text-caption font-semibold text-muted-foreground">
          <Code2 className="h-3.5 w-3.5" aria-hidden />
          {t('apiMarkdownTitle')}
        </p>
        <div className="flex flex-wrap gap-1.5">
          {MD_LINKS.map((path) => (
            <a
              key={path}
              href={path}
              target="_blank"
              rel="noreferrer"
              className="rounded-md bg-muted/55 px-2 py-1 font-mono text-badge text-foreground/85 transition-colors hover:bg-accent hover:text-foreground"
            >
              {path}
            </a>
          ))}
        </div>
      </div>
    </section>
  )
}