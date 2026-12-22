// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import type { Metadata } from 'next'
import { getTranslations } from 'next-intl/server'
import { NewsFeed } from '../ai-world/NewsFeed'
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
import { NewsDeskActions, NewsDeskNav } from '../NewsDeskNav'
import { NewsHotDesk } from '../desks/NewsHotDesk'
import { NewsTopicsDesk } from '../desks/NewsTopicsDesk'
import { NewsDailyDesk } from '../desks/NewsDailyDesk'
import { NewsSubscriptionsDesk } from '../desks/NewsSubscriptionsDesk'
import { NewsStoriesDesk } from '../desks/NewsStoriesDesk'
import { NewsEngineDesk } from '../desks/NewsEngineDesk'
import { NewsResetDesk } from '../desks/NewsResetDesk'
import { NewsAgentDesk } from '../desks/NewsAgentDesk'
import { NewsFreeTokensDesk } from '../desks/NewsFreeTokensDesk'
import { NewsModelDesk, resolveNewsModelEntry } from '../desks/NewsModelDesk'
import { NewsModelCenter } from '../desks/NewsModelCenter'
import { StoryClient } from '../StoryClient'
import { NewsHashScroll } from './NewsHashScroll'

export async function generateMetadata({
  searchParams,
}: {
  searchParams: Promise<{
    desk?: string | string[]
    storyId?: string | string[]
    kind?: string | string[]
    period?: string | string[]
    modelId?: string | string[]
    view?: string | string[]
  }>
}): Promise<Metadata> {
  const sp = await searchParams
  const desk = Array.isArray(sp.desk) ? sp.desk[0] : sp.desk
  const modelId = Array.isArray(sp.modelId) ? sp.modelId[0] : sp.modelId
  const locale = await readPreferredLocale()
  if (desk === 'agent') {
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
  if (desk === 'model') {
    const entry = modelId ? await resolveNewsModelEntry(modelId) : null
    if (!entry) {
      const NOT_FOUND = {
        zh: {
          title: '没有找到这个模型 | 智汇 AI',
          desc: '模型可能已下架或链接有误，返回模型榜查看当前完整排行。',
        },
        'zh-TW': {
          title: '找不到這個模型 | 智匯 AI',
          desc: '模型可能已下架或連結有誤，返回模型榜查看目前完整排行。',
        },
        en: {
          title: 'Model not found | IHUI AI',
          desc: 'This model may have been removed or the link is incorrect. Return to the leaderboard to see the current rankings.',
        },
        ja: {
          title: 'モデルが見つかりません | IHUI AI',
          desc: 'モデルが削除されたか、リンクが正しくない可能性があります。ランキングに戻って現在の一覧を確認してください。',
        },
        ko: {
          title: '모델을 찾을 수 없습니다 | IHUI AI',
          desc: '모델이 내려졌거나 링크가 잘못되었을 수 있습니다. 순위표로 돌아가 현재 전체 순위를 확인하세요.',
        },
      } as const
      return {
        title: { absolute: NOT_FOUND[locale].title },
        description: NOT_FOUND[locale].desc,
        robots: { index: false, follow: false },
      }
    }
    const score = entry.arenaScore ? String(entry.arenaScore) : '-'
    const input = entry.inputPrice ?? '-'
    const output = entry.outputPrice ?? '-'
    const context = entry.contextWindow ?? '-'
    const MODEL_META = {
      zh: {
        title: `${entry.modelName} — Arena 评分、价格与能力画像 | 智汇 AI`,
        desc: `${entry.modelName}（${entry.vendor}）：Arena 评分 ${score}，输入价 ${input}，输出价 ${output}，上下文 ${context}。查看五维能力、同类模型排行并一键导入配置。`,
      },
      'zh-TW': {
        title: `${entry.modelName} — Arena 評分、價格與能力畫像 | 智匯 AI`,
        desc: `${entry.modelName}（${entry.vendor}）：Arena 評分 ${score}，輸入價 ${input}，輸出價 ${output}，上下文 ${context}。查看五維能力、同類模型排行並一鍵匯入設定。`,
      },
      en: {
        title: `${entry.modelName} — Arena Score, Pricing & Capabilities | IHUI AI`,
        desc: `${entry.modelName} by ${entry.vendor}: Arena score ${score}, input ${input}, output ${output}, context ${context}. Explore capability profile, peers and one-click import.`,
      },
      ja: {
        title: `${entry.modelName} — Arena スコア・料金・能力プロファイル | IHUI AI`,
        desc: `${entry.modelName}（${entry.vendor}）：Arena スコア ${score}、入力 ${input}、出力 ${output}、コンテキスト ${context}。5 軸の能力、同カテゴリ順位、ワンクリック取り込みを確認。`,
      },
      ko: {
        title: `${entry.modelName} — Arena 점수, 가격 및 역량 프로필 | IHUI AI`,
        desc: `${entry.modelName}(${entry.vendor}): Arena 점수 ${score}, 입력 ${input}, 출력 ${output}, 컨텍스트 ${context}. 5개 차원 역량, 동일 순위 비교, 원클릭 가져오기를 확인하세요.`,
      },
    } as const
    return {
      title: { absolute: MODEL_META[locale].title },
      description: MODEL_META[locale].desc,
      alternates: { canonical: `/news/models/${encodeURIComponent(entry.modelId)}` },
      openGraph: {
        title: MODEL_META[locale].title,
        description: MODEL_META[locale].desc,
        type: 'website',
        images: [
          {
            url: '/images/logo.png?v=20261213c',
            width: 1200,
            height: 630,
            alt: MODEL_META[locale].title,
          },
        ],
      },
    }
  }
  // /news/hot、/news/daily、/news/leaderboard、/news/story/:id 通过 rewrite 复用本页，标题必须随 desk 切换，
  // 不能所有子频道都继承情报台标题；服务端 i18n 固定 zh-CN，子频道标题按 cookie 语言直出。
  if (desk === 'free-tokens') {
    const FREE_META = {
      zh: {
        title: 'Token 羊毛 — 每日免费额度与赠金雷达 | 智汇 AI',
        description: '汇总每日可领的 AI 免费额度、赠金与代领进度，全部来自官方信源并附原话快照。',
      },
      'zh-TW': {
        title: 'Token 羊毛 — 每日免費額度與贈金雷達 | 智匯 AI',
        description: '彙總每日可領的 AI 免費額度、贈金與代領進度，全部來自官方信源並附原話快照。',
      },
      en: {
        title: 'Free Credits Radar — Daily AI Free Tiers & Grants | IHUI AI',
        description: 'Track daily AI free tiers, credits and grants from official sources, with original quotes and claim progress.',
      },
      ja: {
        title: 'Token 特典 — 毎日の無料枠・特典レーダー | IHUI AI',
        description: '公式情報源から毎日取得できる AI の無料枠・特典・受取進捗をまとめて表示します。',
      },
      ko: {
        title: 'Token 혜택 — 매일 무료 한도·지원금 레이더 | IHUI AI',
        description: '공식 출처에서 매일 받을 수 있는 AI 무료 한도, 지원금, 수령 진행 상황을 한눈에 확인하세요.',
      },
    } as const
    return {
      title: { absolute: FREE_META[locale].title },
      description: FREE_META[locale].description,
      alternates: { canonical: '/news/free-tokens' },
    }
  }
  const deskMeta = desk ? getNewsDeskMeta(locale, desk) : null
  if (deskMeta) {
    return {
      title: { absolute: deskMeta.title },
      description: deskMeta.description,
      ...(desk === 'leaderboard' ? { alternates: { canonical: '/news/leaderboard' } } : {}),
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
  searchParams: Promise<{
    desk?: string | string[]
    storyId?: string | string[]
    kind?: string | string[]
    period?: string | string[]
    modelId?: string | string[]
    view?: string | string[]
  }>
}) {
  const sp = await searchParams
  const desk = Array.isArray(sp.desk) ? sp.desk[0] : sp.desk
  const storyId = Array.isArray(sp.storyId) ? sp.storyId[0] : sp.storyId
  const kindParam = Array.isArray(sp.kind) ? sp.kind[0] : sp.kind
  const periodParam = Array.isArray(sp.period) ? sp.period[0] : sp.period
  const modelId = Array.isArray(sp.modelId) ? sp.modelId[0] : sp.modelId
  // /news/hot、/news/daily、/news/story/:id 由 next.config rewrites 复用本页承载，
  // 不额外新增 Web 页与 RN 屏(维持单一真相源与同屏契约)。
  if (desk === 'hot') return <NewsHotDesk />
  if (desk === 'topics') return <NewsTopicsDesk />
  if (desk === 'daily') {
    return (
      <NewsDailyDesk
        initialKind={kindParam === 'weekly' || kindParam === 'monthly' ? kindParam : 'daily'}
        initialPeriod={
          typeof periodParam === 'string' && periodParam.trim() ? periodParam.trim() : undefined
        }
      />
    )
  }
  if (desk === 'subscriptions') return <NewsSubscriptionsDesk />
  if (desk === 'stories') return <NewsStoriesDesk />
  if (desk === 'sources') return <NewsEngineDesk />
  if (desk === 'reset') return <NewsResetDesk locale={await readPreferredLocale()} />
  if (desk === 'agent') return <NewsAgentDesk />
  if (desk === 'free-tokens') return <NewsFreeTokensDesk />
  if (desk === 'leaderboard') {
    const entries = await fetchAllLeaderboardEntries()
    const view = Array.isArray(sp.view) ? sp.view[0] : sp.view
    return (
      <NewsModelCenter
        entries={entries}
        initialView={view === 'authoritative' ? 'authoritative' : 'overall'}
      />
    )
  }
  if (desk === 'model') return <NewsModelDesk modelId={modelId ?? ''} />
  if (desk === 'story' && storyId) return <StoryClient storyId={storyId} />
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
  const [channels, funding] = await Promise.allSettled([
    fetchAiLiveChannels(4, pageLocale),
    Promise.resolve(getFundingItems(pageLocale)),
  ])

  const channelsData = channels.status === 'fulfilled' ? channels.value : []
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
        <div className="flex items-center justify-between gap-2">
          <h1 className="sr-only">{homeTitle}</h1>
          <NewsDeskActions />
        </div>
        <NewsDeskNav />
        <NewsHashScroll />
        <NewsFeed />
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
