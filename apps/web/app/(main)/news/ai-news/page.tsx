// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import type { Metadata } from 'next'
import { getTranslations } from 'next-intl/server'
import { NewsFeed } from '../ai-world/NewsFeed'
import { Leaderboard } from './components/Leaderboard'
import { ApiRelaysSection } from './components/ApiRelaysSection'
import { LiveChannelsBlock } from './components/LiveChannelsBlock'
import { FundingSection } from './components/FundingSection'
import { CtaSection } from './components/CtaSection'
import { fetchAiLiveChannels, fetchAllLeaderboardEntries, getFundingItems } from '@/lib/ai-news-api'
import { generateArticleSchema, type ArticleSchema } from '@/lib/seo/schema-article'
import { jsonLdHtml } from '@/lib/seo/json-ld'
import { readPreferredLocale } from '@/lib/localized-meta'
import { getNewsDeskMeta } from '../desk-meta'
import { PageShell } from '@/components/common'
import { NewsDeskNav } from '../NewsDeskNav'
import { NewsHotDesk } from '../desks/NewsHotDesk'
import { NewsTopicsDesk } from '../desks/NewsTopicsDesk'
import { NewsDailyDesk } from '../desks/NewsDailyDesk'
import { NewsSubscriptionsDesk } from '../desks/NewsSubscriptionsDesk'
import { NewsStoriesDesk } from '../desks/NewsStoriesDesk'
import { NewsEngineDesk } from '../desks/NewsEngineDesk'
import { NewsResetDesk } from '../desks/NewsResetDesk'
import { StoryClient } from '../StoryClient'
import { NewsHashScroll } from './NewsHashScroll'

export async function generateMetadata({
  searchParams,
}: {
  searchParams: Promise<{ desk?: string | string[]; storyId?: string | string[] }>
}): Promise<Metadata> {
  const sp = await searchParams
  const desk = Array.isArray(sp.desk) ? sp.desk[0] : sp.desk
  const locale = await readPreferredLocale()
  // /news/hot、/news/daily、/news/leaderboard、/news/story/:id 通过 rewrite 复用本页，标题必须随 desk 切换，
  // 不能所有子频道都继承情报台标题；服务端 i18n 固定 zh-CN，子频道标题按 cookie 语言直出。
  const deskMeta = desk ? getNewsDeskMeta(locale, desk) : null
  if (deskMeta) {
    return {
      title: { absolute: deskMeta.title },
      description: deskMeta.description,
    }
  }
  const t = await getTranslations('aiNews')
  // 2026-12-11: 五语言 metadata（ja/ko/zh-TW 不再回落英文）；内容数据本身不翻译。
  if (locale !== 'zh') {
    const AIR_NEWS_META = {
      'zh-TW': {
        title: 'AI 情報台 — 每日 AI 日報 · 24 小時即時 · 全網聚合 | 智匯 AI',
        description:
          '即時 AI 產業新聞、每日日報、模型排行榜、熱點事件與原文直達——由 IHUI AI 聚合。',
      },
      en: {
        title: 'AI Intelligence Hub — Daily AI Briefing · 24h Live · Aggregated | IHUI AI',
        description:
          'Real-time AI industry news, daily briefings, model leaderboards, hot stories and original sources — aggregated by IHUI AI.',
      },
      ja: {
        title: 'AI 情報台 — 毎日 AI デイリー · 24時間ライブ · 全網集約 | IHUI AI',
        description:
          'リアルタイムの AI 業界ニュース、デイリーブリーフ、モデルランキング、ホットな話題、原文リンクを IHUI AI が集約。',
      },
      ko: {
        title: 'AI 인텔리전스 허브 — 매일 AI 데일리 · 24시간 라이브 · 전체 웹 집계 | IHUI AI',
        description:
          '실시간 AI 업계 뉴스, 데일리 브리핑, 모델 리더보드, 핫 이슈, 원문 링크를 IHUI AI가 집계합니다.',
      },
    } as const
    return AIR_NEWS_META[locale]
  }
  return {
    title: t('metaTitle'),
    description: t('metaDescription'),
  }
}

export default async function AiNewsPage({
  searchParams,
}: {
  searchParams: Promise<{ desk?: string | string[]; storyId?: string | string[] }>
}) {
  const sp = await searchParams
  const desk = Array.isArray(sp.desk) ? sp.desk[0] : sp.desk
  const storyId = Array.isArray(sp.storyId) ? sp.storyId[0] : sp.storyId
  // /news/hot、/news/daily、/news/story/:id 由 next.config rewrites 复用本页承载，
  // 不额外新增 Web 页与 RN 屏(维持单一真相源与同屏契约)。
  if (desk === 'hot') return <NewsHotDesk />
  if (desk === 'topics') return <NewsTopicsDesk />
  if (desk === 'daily') return <NewsDailyDesk />
  if (desk === 'subscriptions') return <NewsSubscriptionsDesk />
  if (desk === 'stories') return <NewsStoriesDesk />
  if (desk === 'sources') return <NewsEngineDesk />
  if (desk === 'reset') return <NewsResetDesk locale={await readPreferredLocale()} />
  if (desk === 'story' && storyId) return <StoryClient storyId={storyId} />
  const t = await getTranslations('aiNews')
  const pageLocale = await readPreferredLocale()
  const homeTitle =
    pageLocale === 'zh-TW'
      ? 'AI 資訊'
      : pageLocale === 'en'
        ? 'AI News'
        : pageLocale === 'ja'
          ? 'AI ニュース'
          : pageLocale === 'ko'
            ? 'AI 뉴스'
            : 'AI 资讯'
  // allSettled 降级:任一 fetch 失败不阻塞整页,用空数组/默认值降级
  const [channels, leaderboard, funding] = await Promise.allSettled([
    fetchAiLiveChannels(4, pageLocale),
    fetchAllLeaderboardEntries(),
    Promise.resolve(getFundingItems(pageLocale)),
  ])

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
      url: 'https://www.aizhs.top/ai-news',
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
      <PageShell
        back={false}
        padded={false}
        className="mx-auto w-full max-w-[1180px] space-y-4 px-4 py-4 sm:px-6"
      >
        <h1 className="sr-only">{homeTitle}</h1>
        <NewsDeskNav />
        <NewsHashScroll initialAnchorId={desk === 'leaderboard' ? 'leaderboard' : undefined} />
        <NewsFeed />
        <section id="leaderboard" className="scroll-mt-4">
          <Leaderboard entries={leaderboardData} />
        </section>
        <section id="api-relays" className="scroll-mt-4">
          <ApiRelaysSection />
        </section>
        <section id="live" className="scroll-mt-4">
          <LiveChannelsBlock channels={channelsData} />
        </section>
        <section id="funding" className="scroll-mt-4">
          <FundingSection items={fundingData} />
        </section>
        <CtaSection />
      </PageShell>
    </>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
