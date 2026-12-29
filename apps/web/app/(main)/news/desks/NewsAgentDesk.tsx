// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

'use client'

import { Button, StatusPill } from '@ihui/ui-react'
import { ArrowUpRight } from '@/components/icons/lucide-safe'
import * as React from 'react'
import { useTranslations } from 'next-intl'
import { Bot, Braces, Rss, Server, ShieldCheck } from 'lucide-react'
import { useNewsFeeds } from '@ihui/shared/hooks/use-news-feeds'
import {
  NEWS_AGENT_API_VERSION,
  NEWS_AGENT_MCP_TOOL_COUNT,
  NEWS_AGENT_SKILL_DEFAULT_ORIGIN,
} from '@ihui/shared/news'
import { PageShell } from '@/components/common'
import { cn } from '@/lib/utils'
import { NewsDeskActions, NewsDeskNav } from '../NewsDeskNav'
import { NewsAgentApiPanel, NewsAgentMcpPanel, NewsAgentRssPanel } from './NewsAgentConnectPanels'
import { NewsAgentPlayground } from './NewsAgentPlayground'
import { NewsAgentSkillPanel } from './NewsAgentSkillPanel'

type AgentTab = 'skill' | 'mcp' | 'rss' | 'api'

const TABS: Array<{ id: AgentTab; icon: React.ReactNode; descKey: string }> = [
  { id: 'skill', icon: <Bot className="h-4 w-4" aria-hidden />, descKey: 'cardSkill' },
  { id: 'mcp', icon: <Server className="h-4 w-4" aria-hidden />, descKey: 'cardMcp' },
  { id: 'rss', icon: <Rss className="h-4 w-4" aria-hidden />, descKey: 'cardRss' },
  { id: 'api', icon: <Braces className="h-4 w-4" aria-hidden />, descKey: 'cardApi' },
]

const RESOURCE_LINKS = [
  { href: '/api/news/agent/guide', titleKey: 'resGuide', descKey: 'resGuideDesc' },
  { href: '/api/news/agent/openapi', titleKey: 'resOpenApi', descKey: 'resOpenApiDesc' },
  { href: '/api/news/mcp', titleKey: 'resMcpCard', descKey: 'resMcpCardDesc' },
  { href: '/api/news/agent/skill', titleKey: 'resSkill', descKey: 'resSkillDesc' },
  { href: '/news/subscriptions', titleKey: 'resFeeds', descKey: 'resFeedsDesc' },
  { href: '/news/latest.md', titleKey: 'resMarkdown', descKey: 'resMarkdownDesc' },
  { href: '/news/free-tokens.md', titleKey: 'resFreeTokens', descKey: 'resFreeTokensDesc' },
  { href: '/news/leaderboard/prices.md', titleKey: 'resPrices', descKey: 'resPricesDesc' },
  {
    href: '/news/leaderboard/category/coding.md',
    titleKey: 'resCategory',
    descKey: 'resCategoryDesc',
  },
] as const

/**
 * 资讯 Agent 接入中心（/news/agent）：Skill / MCP / RSS / API 四种接入方式同源，
 * 附在线试跑、安装脚本与 Markdown 短地址；全部匿名只读、零付费。
 */
export function NewsAgentDesk() {
  const t = useTranslations('newsAgentHub')
  const { data } = useNewsFeeds()
  const [tab, setTab] = React.useState<AgentTab>('skill')
  const origin = NEWS_AGENT_SKILL_DEFAULT_ORIGIN
  const streamCount = data?.streams.length ?? 6
  const topicCount = data?.topics.items.length ?? 44
  const tabLabel: Record<AgentTab, string> = {
    skill: t('tabSkill'),
    mcp: t('tabMcp'),
    rss: t('tabRss'),
    api: t('tabApi'),
  }

  return (
    <PageShell
      back={false}
      padded={false}
      className="news-desk mx-auto w-full max-w-[1120px] space-y-4 px-4 py-4 sm:px-6"
    >
      <div className="flex items-center justify-between gap-2">
        <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-sky-500/12 text-sky-600 dark:text-sky-300">
          <Bot className="h-4 w-4" aria-hidden />
        </span>
        <NewsDeskActions />
      </div>
      <NewsDeskNav />

      <header className="rounded-lg bg-card p-5 shadow-elevation-sm">
        <div className="flex flex-wrap items-center gap-2">
          <StatusPill className="rounded-md bg-foreground px-2 py-0.5 text-badge font-semibold tracking-wider text-background">
            {t('eyebrow')}
          </StatusPill>
          <StatusPill className="inline-flex items-center gap-1 rounded-md bg-emerald-500/12 px-2 py-0.5 text-badge font-medium text-emerald-700 dark:text-emerald-300">
            <ShieldCheck className="h-3 w-3" aria-hidden />
            {t('badgeReadOnly')}
          </StatusPill>
          <StatusPill className="rounded-md bg-muted px-2 py-0.5 text-badge text-muted-foreground">
            {t('badgeNoKey')}
          </StatusPill>
        </div>
        <h1 className="mt-3 text-heading font-semibold leading-snug tracking-tight text-foreground">
          {t('title')}
        </h1>
        <p className="mt-2 max-w-3xl text-body leading-relaxed text-muted-foreground">
          {t('subtitle')}
        </p>
        <div className="mt-4 flex flex-wrap gap-1.5 text-badge text-muted-foreground">
          <span className="rounded-md bg-muted/55 px-2 py-1">
            {t('badgeVersion', { version: NEWS_AGENT_API_VERSION })}
          </span>
          <span className="rounded-md bg-muted/55 px-2 py-1">
            {t('badgeMcp', { count: NEWS_AGENT_MCP_TOOL_COUNT })}
          </span>
          <span className="rounded-md bg-muted/55 px-2 py-1">
            {t('badgeFeeds', { streams: streamCount, topics: topicCount })}
          </span>
          <span className="rounded-md bg-muted/55 px-2 py-1">{origin}</span>
        </div>
      </header>

      <div
        role="tablist"
        aria-label={t('tabsAria')}
        className="grid grid-cols-2 gap-2 lg:grid-cols-4"
      >
        {TABS.map((item) => {
          const active = tab === item.id
          return (
            <Button
              variant="bare"
              size="auto"
              key={item.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setTab(item.id)}
              className={cn(
                'rounded-md p-3 text-left transition-colors',
                active
                  ? 'bg-foreground text-background shadow-elevation-sm'
                  : 'bg-card text-foreground hover:bg-accent',
              )}
            >
              <span
                className={cn(
                  'flex h-7 w-7 items-center justify-center rounded-lg',
                  active ? 'bg-background/12 text-background' : 'bg-muted text-foreground',
                )}
              >
                {item.icon}
              </span>
              <span className="mt-2 block text-body-sm font-semibold">{tabLabel[item.id]}</span>
              <span
                className={cn(
                  'mt-0.5 block text-caption leading-snug',
                  active ? 'text-background/70' : 'text-muted-foreground',
                )}
              >
                {item.id === 'mcp'
                  ? t(item.descKey, { count: NEWS_AGENT_MCP_TOOL_COUNT })
                  : t(item.descKey)}
              </span>
            </Button>
          )
        })}
      </div>

      <div role="tabpanel">
        {tab === 'skill' ? <NewsAgentSkillPanel onOpenMcp={() => setTab('mcp')} /> : null}
        {tab === 'mcp' ? <NewsAgentMcpPanel /> : null}
        {tab === 'rss' ? <NewsAgentRssPanel directory={data ?? null} /> : null}
        {tab === 'api' ? <NewsAgentApiPanel /> : null}
      </div>

      <NewsAgentPlayground />

      <section className="rounded-lg bg-card p-5 shadow-elevation-sm">
        <h2 className="text-title font-semibold tracking-tight text-foreground">
          {t('resourcesTitle')}
        </h2>
        <p className="mt-0.5 text-caption text-muted-foreground">{t('resourcesDesc')}</p>
        <div className="mt-3 grid grid-cols-[repeat(auto-fill,minmax(min(100%,210px),1fr))] gap-2">
          {RESOURCE_LINKS.map((item) => (
            <a
              key={item.href}
              href={item.href}
              target="_blank"
              rel="noreferrer"
              className="group rounded-xl bg-muted/40 px-3 py-2.5 transition-colors hover:bg-accent"
            >
              <span className="flex items-center justify-between gap-2 text-body-sm font-medium text-foreground">
                {t(item.titleKey)}
                <ArrowUpRight
                  className="h-3.5 w-3.5 text-muted-foreground transition-transform group-hover:translate-x-0.5"
                  aria-hidden
                />
              </span>
              <span className="mt-0.5 block text-caption leading-relaxed text-muted-foreground">
                {t(item.descKey)}
              </span>
            </a>
          ))}
        </div>
        <ul className="mt-4 space-y-1 pt-3 text-caption leading-relaxed text-muted-foreground">
          <li>· {t('boundary1')}</li>
          <li>· {t('boundary2')}</li>
          <li>· {t('boundary3')}</li>
        </ul>
      </section>
    </PageShell>
  )
}
