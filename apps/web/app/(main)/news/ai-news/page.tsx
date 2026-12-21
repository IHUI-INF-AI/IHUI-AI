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
import { PageShell } from '@/components/common'
import { NewsDeskNav } from '../NewsDeskNav'
import { NewsHotDesk } from '../desks/NewsHotDesk'
import { NewsTopicsDesk } from '../desks/NewsTopicsDesk'
import { NewsDailyDesk } from '../desks/NewsDailyDesk'
import { NewsSubscriptionsDesk } from '../desks/NewsSubscriptionsDesk'
import { NewsStoriesDesk } from '../desks/NewsStoriesDesk'
import { NewsEngineDesk } from '../desks/NewsEngineDesk'
import { NewsResetDesk } from '../desks/NewsResetDesk'
import { NewsAgentDesk } from '../desks/NewsAgentDesk'
import { StoryClient } from '../StoryClient'
import { NewsHashScroll } from './NewsHashScroll'

export async function generateMetadata({
  searchParams,
}: {
  searchParams: Promise<{ desk?: string | string[]; storyId?: string | string[]; kind?: string | string[] }>
}): Promise<Metadata> {
  const sp = await searchParams
  const desk = Array.isArray(sp.desk) ? sp.desk[0] : sp.desk
  // /news/hot、/news/daily、/news/leaderboard、/news/story/:id 通过 rewrite 复用本页，标题必须随 desk 切换，
  // 不能所有子频道都继承情报台标题。
  if (desk === 'hot') {
    return {
      title: 'AI 热点事件榜 — 智汇 AI',
      description: '过去 48 小时 AI 圈讨论最多的事件排行、多源报道与完整事件脉络。',
    }
  }
  if (desk === 'topics') {
    return {
      title: 'AI 主题总览 — 智汇 AI',
      description:
        '按 AI 公司、技术方向与内容类型浏览 26 个主题，查看近 30 天资讯量、升温趋势与最新文章。',
    }
  }
  if (desk === 'daily') {
    return {
      title: 'AI 日报 · 周报 · 月报 — 智汇 AI',
      description: 'AI 自动汇总每日、每周、每月重要情报，支持往期归档查阅与全文复制。',
    }
  }
  if (desk === 'subscriptions') {
    return {
      title: 'AI 订阅中心 — 多格式订阅与 OPML 2.0 一键导入 | 智汇 AI',
      description:
        '6 个内容流与 26 个主题流全部支持 Atom、RSS 与 JSON Feed，附 OPML 2.0 全量包一次导入任意阅读器。',
    }
  }
  if (desk === 'sources') {
    return {
      title: '自有信源雷达 — 透明评分与事件聚簇 | 智汇 AI',
      description:
        '公开信源直连采集、透明规则评分、事件聚簇与独立来源热度，全部由自有引擎实时计算。',
    }
  }
  if (desk === 'stories') {
    return {
      title: 'AI 事件库 — 全量事件档案检索 | 智汇 AI',
      description:
        '全量 AI 事件档案，支持按发酵中/观察中/已平息、主题与关键词检索，按报道量与信源量排序。',
    }
  }
  if (desk === 'story') {
    return {
      title: 'AI 热点事件脉络 — 智汇 AI',
      description: '同一事件的 AI 综述、多源报道时间线与站内相关文章。',
    }
  }
  if (desk === 'leaderboard') {
    return {
      title: 'AI 模型榜 — 大模型 Arena 评分与性价比排行 | 智汇 AI',
      description:
        '主流大模型 Arena 综合评分、API 价格与能力对比，按性价比和能力维度查看当前排行榜。',
    }
  }
  if (desk === 'reset') {
    return {
      title: 'AI 额度重置监控 — Codex / Antigravity / Claude / Grok Bot / MiniMax 日历 | 智汇 AI',
      description:
        '五家 AI 编程与对话服务的额度重置与重置卡动态：90 天统计、月历、待生效预告、按历史间隔推算的下次窗口、原帖与 Agent 接口 / Atom 订阅。',
    }
  }
  if (desk === 'agent') {
    const locale = await readPreferredLocale()
    const AGENT_META = {
      zh: {
        title: 'Agent 接入中心 — Skill · MCP · RSS · REST API | 智汇 AI',
        description:
          '把智汇 AI 情报接入你的 Agent：Agent Skill、18 工具 MCP、6+44 路 RSS 与匿名 REST API，附在线试跑与 Markdown 短地址。',
      },
      'zh-TW': {
        title: 'Agent 接入中心 — Skill · MCP · RSS · REST API | 智匯 AI',
        description:
          '把智匯 AI 情報接入你的 Agent：Agent Skill、18 工具 MCP、6+44 路 RSS 與匿名 REST API，附線上試跑與 Markdown 短址。',
      },
      en: {
        title: 'Agent Hub — Skill · MCP · RSS · REST API | IHUI AI',
        description:
          'Connect IHUI AI intelligence to your agent: Agent Skill, an 18-tool MCP server, 6+44 RSS streams and an anonymous REST API, with a live playground and Markdown shortcuts.',
      },
      ja: {
        title: 'Agent 接続ハブ — Skill · MCP · RSS · REST API | IHUI AI',
        description:
          'IHUI AI の情報を Agent へ：Agent Skill、18 ツールの MCP、6+44 本の RSS、匿名 REST API に加え、オンライン試行と Markdown ショート URL。',
      },
      ko: {
        title: 'Agent 연결 허브 — Skill · MCP · RSS · REST API | IHUI AI',
        description:
          'IHUI AI 인텔리전스를 에이전트에 연결하세요. Agent Skill, 도구 18개 MCP, 6+44 RSS 스트림, 익명 REST API와 온라인 시험 실행, Markdown 단축 주소를 제공합니다.',
      },
    } as const
    return AGENT_META[locale]
  }
  const t = await getTranslations('aiNews')
  // 2026-12-11: 五语言 metadata（ja/ko/zh-TW 不再回落英文）；内容数据本身不翻译。
  const locale = await readPreferredLocale()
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
  searchParams: Promise<{ desk?: string | string[]; storyId?: string | string[]; kind?: string | string[] }>
}) {
  const sp = await searchParams
  const desk = Array.isArray(sp.desk) ? sp.desk[0] : sp.desk
  const storyId = Array.isArray(sp.storyId) ? sp.storyId[0] : sp.storyId
  const kindParam = Array.isArray(sp.kind) ? sp.kind[0] : sp.kind
  // /news/hot、/news/daily、/news/story/:id 由 next.config rewrites 复用本页承载，
  // 不额外新增 Web 页与 RN 屏(维持单一真相源与同屏契约)。
  if (desk === 'hot') return <NewsHotDesk />
  if (desk === 'topics') return <NewsTopicsDesk />
  if (desk === 'daily') {
    return (
      <NewsDailyDesk
        initialKind={kindParam === 'weekly' || kindParam === 'monthly' ? kindParam : 'daily'}
      />
    )
  }
  if (desk === 'subscriptions') return <NewsSubscriptionsDesk />
  if (desk === 'stories') return <NewsStoriesDesk />
  if (desk === 'sources') return <NewsEngineDesk />
  if (desk === 'reset') return <NewsResetDesk locale={await readPreferredLocale()} />
  if (desk === 'agent') return <NewsAgentDesk />
  if (desk === 'story' && storyId) return <StoryClient storyId={storyId} />
  const t = await getTranslations('aiNews')
  // allSettled 降级:任一 fetch 失败不阻塞整页,用空数组/默认值降级
  const [channels, leaderboard, funding] = await Promise.allSettled([
    fetchAiLiveChannels(4),
    fetchAllLeaderboardEntries(),
    Promise.resolve(getFundingItems()),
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
        <h1 className="sr-only">{t('title')}</h1>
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
