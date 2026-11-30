// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import * as React from 'react'
import type { Metadata } from 'next'
import Link from 'next/link'
import { getTranslations } from 'next-intl/server'
import { Hero } from './components/Hero'
import { Leaderboard } from './components/Leaderboard'
import { ApiRelaysSection } from './components/ApiRelaysSection'
import { LiveChannelsBlock } from './components/LiveChannelsBlock'
import { AiFeedTimeline } from './components/AiFeedTimeline'
import { HotRanking } from './components/HotRanking'
import { FundingSection } from './components/FundingSection'
import { CtaSection } from './components/CtaSection'
import {
  fetchAiFeedItems,
  fetchAiFeedSources,
  fetchAiFeedHot,
  fetchAiLiveChannels,
  fetchAllLeaderboardEntries,
  getFundingItems,
} from '@/lib/ai-news-api'
import { BackButton } from '@/components/common'
import { generateArticleSchema, type ArticleSchema } from '@/lib/seo/schema-article'
import { jsonLdHtml } from '@/lib/seo/json-ld'

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('aiNews')
  return {
    title: t('metaTitle'),
    description: t('metaDescription'),
  }
}

export default async function AiNewsPage() {
  // allSettled 降级:任一 fetch 失败不阻塞整页,用空数组/默认值降级
  const [feed, sources, hotRanking, channels, leaderboard, funding] = await Promise.allSettled([
    fetchAiFeedItems(50),
    fetchAiFeedSources(),
    fetchAiFeedHot(10),
    fetchAiLiveChannels(4),
    fetchAllLeaderboardEntries(),
    Promise.resolve(getFundingItems()),
  ])

  const feedData = feed.status === 'fulfilled' ? feed.value : { items: [], total: 0 }
  const sourcesData = sources.status === 'fulfilled' ? sources.value : []
  const hotData = hotRanking.status === 'fulfilled' ? hotRanking.value : []
  const channelsData = channels.status === 'fulfilled' ? channels.value : []
  const leaderboardData = leaderboard.status === 'fulfilled' ? leaderboard.value : []
  const fundingData = funding.status === 'fulfilled' ? funding.value : []

  // 2026-07-26 GEO 强化:Article schema(适配 AI 引擎对"AI 资讯流"页面的结构化抓取)
  // 翻译加载失败不阻塞渲染,降级为无 schema(SEO 仍可用基础 meta)
  let articleJsonLd: ArticleSchema | null = null
  try {
    const articleT = await getTranslations('aiNews.articleSchema')
    const keywords = (articleT.raw('keywords') as string[] | undefined) ?? []
    articleJsonLd = generateArticleSchema({
      headline: articleT('headline'),
      description: articleT('description'),
      url: 'https://aizhs.top/ai-news',
      datePublished: articleT('datePublished'),
      authorName: articleT('author'),
      keywords,
      articleBody: articleT('articleBody'),
      articleSection: articleT('articleSection'),
      inLanguage: 'zh-CN',
    })
  } catch {
    articleJsonLd = null
  }

  return (
    <>
      {articleJsonLd ? (
        <script
          type="application/ld+json"
          // 安全转义:走唯一出口 jsonLdHtml(`<` → \u003c);裸 JSON.stringify 不转义 `<`,含 `</script>` 的用户输入会提前闭合脚本导致 XSS
          dangerouslySetInnerHTML={{
            __html: jsonLdHtml(articleJsonLd),
          }}
        />
      ) : null}
      <div className="py-4 mx-auto w-full max-w-[1240px] space-y-4 px-4">
        <BackButton />
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border bg-card p-4">
          <div>
            <div className="text-label font-medium text-muted-foreground">新版 AI 情报台</div>
            <div className="mt-1 text-title font-semibold tracking-tight">
              AIHOT 日报 · 今日热点 · 24 小时实时 · 全网搜索
            </div>
          </div>
          <Link
            href="/ai-world?tab=news"
            className="inline-flex shrink-0 items-center rounded-lg bg-cta px-3.5 py-2 text-body font-medium text-cta-foreground transition-colors hover:bg-cta/90"
          >
            进入情报台 →
          </Link>
        </div>
        <Hero />
        <Leaderboard entries={leaderboardData} />
        <ApiRelaysSection />
        <LiveChannelsBlock channels={channelsData} />
        <AiFeedTimeline items={feedData.items} sources={sourcesData} total={feedData.total} />
        {hotData.length > 0 ? <HotRanking items={hotData} sources={sourcesData} /> : null}
        <FundingSection items={fundingData} />
        <CtaSection />
      </div>
    </>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
