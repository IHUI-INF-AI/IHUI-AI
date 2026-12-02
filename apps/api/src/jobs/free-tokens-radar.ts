// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 免费额度雷达（第一层：采集 + 预筛 + 模型判定）。
 *
 * 链路：
 *   到期信源 → 抓 HTML → cheerio 抽条目 → 去重落线索表
 *   → 关键词撒网预筛（命中才继续） → 模型列出活动并给判定
 *   → 规则库二次过滤（模型漏掉的返利/中转/老模型在这里拦住）
 *
 * 三条刻意设计：
 * 1. 抓取走独立直连 dispatcher。生产 API 把全局 fetch 挂在出站代理上，代理一抖
 *    国内厂商页面会一起黑掉；这里不依赖进程级代理配置。
 * 2. 预筛故意宽。多放一条只多花一次很短的模型调用；漏掉一条活动就再也找不回来。
 * 3. 模型只负责「列活动 + 给判定」，不联网核实。核实是下一层 watch 的事，
 *    两层分开才能各自重试，核实失败不会把线索一起丢掉。
 *
 * 调度：每小时第 5 分钟跑一轮；ENABLE_FREE_TOKEN_RADAR=false 可禁。
 */

import cron, { type ScheduledTask } from 'node-cron'
import { and, asc, eq, or, sql } from 'drizzle-orm'

import { freeTokenCandidates, freeTokenSources, type FreeTokenCandidate } from '@ihui/database'

import { db } from '../db/index.js'
import { logger } from '../utils/logger.js'
import { aiServiceSystemFetch } from '../utils/ai-service-fetch.js'
import {
  extractPageItems,
  fetchHtmlDirect,
  fetchViaJina,
  isFeedUrl,
  isMarkdownUrl,
  isSingleDocUrl,
  parseMarkdownItems,
  parseRssItems,
  readablePageText,
} from '../services/free-tokens/http.js'
import { DEFAULT_FREE_TOKEN_SOURCES } from '../services/free-tokens/sources.js'
import {
  fetchHtmlRendered,
  RENDER_DIRECT_SLUGS,
  RENDER_SOURCE_SLUGS,
} from '../services/free-tokens/render.js'
import {
  classifyReject,
  hashText,
  onlyOldModels,
  prefilter,
  type Cadence,
  type Category,
} from '../services/free-tokens/rules.js'
import { judgeByRules } from '../services/free-tokens/fallback-judge.js'
import { syncOffersToToolLibrary } from '../services/free-tokens/sync-tools.js'
import { promoteWoolCandidates } from './free-tokens-watch.js'

/** 单轮最多调多少次模型，防止某轮信源集中刷新把预算打穿。 */
const MAX_LLM_CALLS_PER_RUN = 30
/**
 * 单条候选送进模型的正文上限（字符）。
 * 2026-12-03 从 1800 提到 6000：官方 llms.txt 类说明文档动辄三千字，
 * 免费政策常写在两千字之后，1800 的窗口让模型也看不见（不只是上架器抽不到）。
 * 每轮最多 30 次调用，6000 字仍在便宜小模型的上下文内。
 */
const MAX_PROMPT_TEXT = 6000
/**
 * 单条候选【落库】的正文上限（字符）。
 *
 * 2026-12-03 拆分：此前落库和喂模型共用 MAX_PROMPT_TEXT=1800，WorkBuddy 的 llms.txt
 * 有 3268 字、免费政策写在 2000 字之后，Trae 定价页的免费段落也靠后——正文一截，
 * 上架器（pickQuote 找含 free/免费 的句子）就永远抽不到原话，产品明明免费也上不了架。
 * 落库存全量，喂模型仍按 MAX_PROMPT_TEXT 截，两个用途别再用同一个常量。
 */
const MAX_STORE_TEXT = 12000
/** 每轮最多抓几个信源。 */
const MAX_SOURCES_PER_RUN = 8
/** 同一信源连续失败多少次自动停抓。每轮只抓 8 个，恒失败的源会一直占名额。 */
const MAX_SOURCE_FAILS = 8

/** 判定模型，可留空走服务端默认；建议在环境里指定便宜的小模型。 */
const JUDGE_MODEL = process.env.FREE_TOKEN_JUDGE_MODEL?.trim() || undefined
const JUDGE_MAX_TOKENS = 900

/** 一轮采集的结果，便于日志与治理页观测。 */
export interface RadarResult {
  sources: number
  fetched: number
  failed: number
  /** 本轮新落库的线索数 */
  candidates: number
  /** 命中预筛的条数 */
  prefiltered: number
  /** 真正调了模型的条数 */
  judged: number
  /** 其中模型调用/解析失败（不是"判为不是羊毛"）的条数 */
  judgeErrors: number
  /** 判定为羊毛的条数 */
  wool: number
  /** 本轮真正上架（写进 offers）的条目数 */
  promoted: number
  /** 本轮同步进 AIGC 工具库的行数（新增 + 刷新 + 补空） */
  toolsSynced: number
}

/** 待落库的模型输出结构。 */
interface JudgedOffer {
  provider: string
  title: string
  cadence: Cadence
  category: Category
  amountText: string | null
  amountBasis: string | null
  howToClaim: string | null
  whereUsable: string | null
  threshold: string | null
  deadline: string | null
  claimUrl: string | null
  quote: string | null
  verdict: 'wool' | 'not_wool'
  rejectCode: string | null
  rejectLabel: string | null
}

/**
 * 幂等灌入默认信源，并同步「同 slug 但 URL 已改」的行。
 *
 * 为什么连已有行也要改：信源名单是本文件维护的 KnowHow，实测校准会不断换页
 * （官网首页是空壳、定价页才有「免费额度」这种事实只有跑过才知道）。如果只插不改，
 * 代码里改了 URL 线上仍旧抓旧页面，雷达会一直空转而且没人看得出来。
 * 代价是运营在库里手改同一 slug 的 url 会被覆盖 —— 要改就改代码，别在库里改。
 */
export async function ensureSeedSources(): Promise<number> {
  const existing = await db
    .select({
      slug: freeTokenSources.slug,
      name: freeTokenSources.name,
      url: freeTokenSources.url,
    })
    .from(freeTokenSources)
  const bySlug = new Map(existing.map((r) => [r.slug, r]))

  const missing = DEFAULT_FREE_TOKEN_SOURCES.filter((s) => !bySlug.has(s.slug))
  const changed = DEFAULT_FREE_TOKEN_SOURCES.filter((s) => {
    const row = bySlug.get(s.slug)
    return Boolean(row && (row.url !== s.url || row.name !== s.name))
  })

  if (missing.length > 0) {
    await db.insert(freeTokenSources).values(
      missing.map((s) => ({
        slug: s.slug,
        name: s.name,
        sourceType: s.sourceType,
        url: s.url,
        homepageUrl: s.homepageUrl,
        vendorName: s.vendorName,
        tier: s.tier,
        fetchIntervalMinutes: s.fetchIntervalMinutes,
      })),
    )
  }

  for (const s of changed) {
    await db
      .update(freeTokenSources)
      .set({
        name: s.name,
        sourceType: s.sourceType,
        url: s.url,
        homepageUrl: s.homepageUrl,
        vendorName: s.vendorName,
        tier: s.tier,
        fetchIntervalMinutes: s.fetchIntervalMinutes,
        updatedAt: new Date(),
      })
      .where(eq(freeTokenSources.slug, s.slug))
  }

  return missing.length + changed.length
}

/**
 * 抓一页：静态直连 → 反爬兜底（jina）。
 *
 * 分工：静态直连最快（一般 <1 秒，8 秒拿不到就放弃）；被 TLS 阻断或 Cloudflare 403
 * 的站交给 r.jina.ai（约 16 秒返回渲染后的正文）。内置无头 Edge 只在
 * IHUI_RENDER_ENABLED=1 时启用——实测过 Cloudflare 挑战要 70+ 秒、单站最坏拖到
 * 449 秒（cursor），放默认路径上会把「每小时一轮」直接拖穿。
 */
async function fetchWithFallback(url: string, slug: string): Promise<string> {
  if (process.env.IHUI_RENDER_ENABLED === '1' && RENDER_SOURCE_SLUGS.has(slug)) {
    const rendered = await fetchHtmlRendered(url, { direct: RENDER_DIRECT_SLUGS.has(slug) })
    if (rendered && readablePageText(rendered).length > 300) return rendered
  }
  try {
    const direct = await fetchHtmlDirect(url, { timeoutMs: 8_000, retries: 1 })
    if (readablePageText(direct).length > 300) return direct
  } catch {
    /* 静态拿不到（403 / TLS 阻断 / 空壳）→ 走 jina */
  }
  return await fetchViaJina(url)
}

/** 选出到期信源：启用且（从未抓过 或 距上次抓取超过间隔）。 */
async function dueSources(limit = MAX_SOURCES_PER_RUN) {
  const now = new Date()
  const rows = await db
    .select()
    .from(freeTokenSources)
    .where(eq(freeTokenSources.enabled, true))
    .orderBy(asc(freeTokenSources.lastFetchedAt))
    .limit(200)

  return (
    rows
      .filter((row) => {
        if (!row.lastFetchedAt) return true
        return now.getTime() - row.lastFetchedAt.getTime() >= row.fetchIntervalMinutes * 60_000
      })
      // 这里必须显式把「从没抓过」的信源排到最前。PostgreSQL 的 ASC 默认 NULLS LAST，
      // 新入库的信源 last_fetched_at 是 NULL，会一直排在队尾，永远轮不到——新加的
      // 信源（Figma、Notion、WPS 这些）连续几轮都抓不到，就是这么来的。
      .sort((a, b) => (a.lastFetchedAt?.getTime() ?? 0) - (b.lastFetchedAt?.getTime() ?? 0))
      .slice(0, limit)
  )
}

/** 模型判定 prompt。这段话就是这门生意的 KnowHow，改之前先想清楚代价。 */
export function buildJudgePrompt(input: {
  sourceName: string
  vendorName: string | null
  title: string
  text: string
}): string {
  return [
    '你是免费福利审核员。下面是一条来自厂商官方页面或活动资讯站的内容，请列出其中提到的每一个「用户不花钱就能拿到的东西」，逐个判定算不算羊毛。',
    '',
    '可以不花钱拿到的东西，四类都算：额度类（API token、调用次数、赠金、代金券）、试用类（7/14/30 天免费试用、免费试用版）、功能类（长期免费版、免费模型、免费额度内可用功能）、权益类（注册送积分、签到送时长、学生/教育免费、限时免费会员）。',
    '',
    '算羊毛的定义：普通人（不是付费用户、不先充值、不做返利推广）能真实领到，且对使用这件产品/服务有实际价值——不限于 AI，软件、SaaS、云资源、设计/视频/办公工具同样算。',
    '',
    '不算羊毛的判定代码（命中就填对应代码，并写一句为什么不算）：',
    '- relay_station：API 中转站、接口站',
    '- referral：返利、邀请码、拉人头',
    '- resale：二手积分、共享账号、拼车、接码、多开',
    '- paid_only：只给付费用户、会员、订阅者',
    '- prepay：要先充值才送',
    '- bundle_math：把多份额度相加写成一个大数字',
    '- old_model：只能用在过时模型上（如 GLM-4、DeepSeek v3、gpt-3.5）',
    '- no_value：不可用于实际使用（仅宣传、仅抽奖且无实体额度）',
    '',
    '严格要求：',
    '1. 只依据原文，不要补充原文没有的信息，不要编造链接。',
    '2. 一条内容可能含多个活动，全部列出；一个都没有就返回空数组。',
    '3. amountText 写原文的额度说法（如「100 积分」「$5 赠金」「30 天免费试用」「每月 10 小时免费」）；有单价依据时写进 amountBasis（如「官方 10 元买 2000 积分」）。',
    '4. quote 从原文里原样摘 1-3 句，作为以后巡查的判据，不要改写。',
    '5. deadline 只在原文明确写了日期时填 YYYY-MM-DD，没写就 null。',
    '6. cadence 只能是 daily / weekly / monthly / once。',
    '7. category 只能是 newcomer（新人礼）/ limited_free（限时免费）/ long_free（长期免费）/ other。',
    '',
    '只输出 JSON，不要解释。格式：',
    '{"offers":[{"provider":"厂商名","title":"条目标题","cadence":"daily","category":"other","amountText":"100 积分","amountBasis":null,"howToClaim":"怎么领","whereUsable":"能用在什么","threshold":"门槛","deadline":null,"claimUrl":null,"quote":"原文原话","verdict":"wool","rejectCode":null,"rejectLabel":null}]}',
    '',
    `信源：${input.sourceName}${input.vendorName ? `（${input.vendorName}）` : ''}`,
    `标题：${input.title}`,
    '正文：',
    input.text.slice(0, MAX_PROMPT_TEXT),
  ].join('\n')
}

/** 从模型回复里稳健地抠出 JSON 对象。 */
export function extractJsonObject(text: string): unknown {
  const fence = text.match(/```(?:json)?\s*([\s\S]*?)```/i)
  const raw = (fence ? fence[1] : text) ?? text
  const start = raw.indexOf('{')
  const end = raw.lastIndexOf('}')
  if (start < 0 || end <= start) return null
  try {
    return JSON.parse(raw.slice(start, end + 1))
  } catch {
    return null
  }
}

/** 把模型输出里的活动列表收敛成合法结构，非法条目丢弃。 */
export function normalizeJudgedOffers(payload: unknown): JudgedOffer[] {
  if (!payload || typeof payload !== 'object') return []
  const raw = (payload as { offers?: unknown }).offers
  if (!Array.isArray(raw)) return []
  const cadences: Cadence[] = ['daily', 'weekly', 'monthly', 'once']
  const categories: Category[] = ['newcomer', 'limited_free', 'long_free', 'other']
  const str = (v: unknown): string | null => (typeof v === 'string' && v.trim() ? v.trim() : null)
  const out: JudgedOffer[] = []
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue
    const o = item as Record<string, unknown>
    const title = typeof o.title === 'string' ? o.title.trim() : ''
    const provider = typeof o.provider === 'string' ? o.provider.trim() : ''
    if (!title || !provider) continue
    const cadence = cadences.includes(o.cadence as Cadence) ? (o.cadence as Cadence) : 'once'
    const category = categories.includes(o.category as Category)
      ? (o.category as Category)
      : 'other'
    const deadline = str(o.deadline)
    out.push({
      provider: provider.slice(0, 120),
      title: title.slice(0, 240),
      cadence,
      category,
      amountText: str(o.amountText)?.slice(0, 200) ?? null,
      amountBasis: str(o.amountBasis),
      howToClaim: str(o.howToClaim),
      whereUsable: str(o.whereUsable),
      threshold: str(o.threshold),
      deadline: deadline && /^\d{4}-\d{2}-\d{2}$/.test(deadline) ? deadline : null,
      claimUrl: str(o.claimUrl),
      quote: str(o.quote),
      verdict: o.verdict === 'wool' ? 'wool' : 'not_wool',
      rejectCode: str(o.rejectCode),
      rejectLabel: str(o.rejectLabel),
    })
  }
  return out
}

/**
 * 规则库二次过滤：模型说羊毛的，再过一遍硬毙规则与老模型判定。
 * 模型会漏（尤其营销话术包装得很像福利），规则是最后一道闸。
 */
export function applyRuleGate(offers: JudgedOffer[]): JudgedOffer[] {
  return offers.map((offer) => {
    if (offer.verdict !== 'wool') return offer
    const text = [
      offer.title,
      offer.amountText ?? '',
      offer.howToClaim ?? '',
      offer.whereUsable ?? '',
      offer.threshold ?? '',
    ].join(' ')
    const reject = classifyReject(text)
    if (reject) {
      return { ...offer, verdict: 'not_wool', rejectCode: reject.code, rejectLabel: reject.label }
    }
    if (onlyOldModels(text)) {
      return {
        ...offer,
        verdict: 'not_wool',
        rejectCode: 'old_model',
        rejectLabel: '只能用在上代模型上',
      }
    }
    return offer
  })
}

/** 抽 assistant 文本，兼容几种响应形态。 */
export function extractAssistantText(payload: unknown): string {
  if (typeof payload === 'string') return payload
  if (!payload || typeof payload !== 'object') return ''
  const p = payload as Record<string, unknown>
  if (typeof p.text === 'string') return p.text
  if (typeof p.content === 'string') return p.content
  const choices = p.choices
  if (Array.isArray(choices) && choices.length > 0) {
    const first = choices[0] as Record<string, unknown>
    const message = first.message as Record<string, unknown> | undefined
    if (message && typeof message.content === 'string') return message.content
    if (typeof first.text === 'string') return first.text
  }
  const message = p.message as Record<string, unknown> | undefined
  if (message && typeof message.content === 'string') return message.content
  return ''
}

/** 调模型判定一条候选。失败只标记，不抛（导出供单测直接打桩，别在业务里另写一份调用）。 */
export async function judgeCandidate(
  candidate: FreeTokenCandidate,
  sourceName: string,
  vendorName: string | null,
  sourceTier: 1 | 2 | 3 = 1,
): Promise<{ verdict: string; reason: string | null; offers: JudgedOffer[] }> {
  const prompt = buildJudgePrompt({
    sourceName,
    vendorName,
    title: candidate.rawTitle ?? '',
    text: candidate.rawText ?? '',
  })
  try {
    const res = await aiServiceSystemFetch(
      // ai-service 的 LLM 路由挂在 /api 前缀下，真实路径是 /api/llm/complete。
      // 写成 /api/v1/ai/llm/complete 会 404（/v1 是 OpenAI 兼容网关，不是内部调用面）。
      '/api/llm/complete',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...(JUDGE_MODEL ? { model: JUDGE_MODEL } : {}),
          messages: [{ role: 'user', content: prompt }],
          temperature: 0.1,
          max_tokens: JUDGE_MAX_TOKENS,
        }),
      },
      90_000,
    )
    if (!res.ok) {
      // 模型挂了不等于这条不是羊毛 —— 降级到确定性规则，别让候选永远停在 pending。
      return judgeByRulesFallback(
        candidate,
        sourceName,
        vendorName,
        sourceTier,
        `模型调用失败 HTTP ${res.status}`,
      )
    }
    const payload: unknown = await res.json()
    const text = extractAssistantText(payload)
    const json = extractJsonObject(text)
    if (!json) {
      return judgeByRulesFallback(
        candidate,
        sourceName,
        vendorName,
        sourceTier,
        '模型输出不是合法 JSON',
      )
    }
    const offers = applyRuleGate(normalizeJudgedOffers(json))
    const wool = offers.filter((o) => o.verdict === 'wool')
    if (wool.length === 0) {
      const firstReject = offers.find((o) => o.rejectLabel)
      return {
        verdict: 'not_wool',
        reason:
          firstReject?.rejectLabel ??
          (offers.length === 0 ? '原文没有可领的活动' : '全部判定为不值得领'),
        offers,
      }
    }
    return { verdict: 'wool', reason: null, offers }
  } catch (err) {
    return judgeByRulesFallback(
      candidate,
      sourceName,
      vendorName,
      sourceTier,
      err instanceof Error ? err.message : String(err),
    )
  }
}

/**
 * 模型不可用时的降级判定（2026-12-03 立）。
 *
 * 走规则库的确定性判定，产出与模型同构的 offer，再过同一道 applyRuleGate。
 * reason 里要写明为什么走了降级 —— 治理页只看到「判出羊毛」不知道用的是规则，
 * 出了问题就无从复查。
 */
function judgeByRulesFallback(
  candidate: FreeTokenCandidate,
  sourceName: string,
  vendorName: string | null,
  sourceTier: 1 | 2 | 3,
  modelError: string,
): { verdict: string; reason: string | null; offers: JudgedOffer[] } {
  const ruled = judgeByRules({
    vendorName,
    sourceName,
    sourceUrl: candidate.sourceUrl ?? '',
    title: candidate.rawTitle ?? '',
    text: candidate.rawText ?? '',
    tier: sourceTier,
  })
  const offers = applyRuleGate(ruled.offers)
  const wool = offers.filter((o) => o.verdict === 'wool')
  logger.warn('free-token: 模型判定不可用，已降级为规则判定', {
    candidateId: candidate.id,
    modelError: modelError.slice(0, 200),
    ruledVerdict: ruled.verdict,
    woolCount: wool.length,
  })
  if (wool.length === 0) {
    return { verdict: 'not_wool', reason: `规则判定：${ruled.reason ?? '没有可领的活动'}`, offers }
  }
  return { verdict: 'wool', reason: null, offers }
}

/**
 * 把一次判定写回候选行。
 *
 * radar 与「用户提报」共用这一份口径：判定结果怎么写、状态怎么流转只能有一处定义，
 * 两处各写一份，迟早出现「同样的羊毛，雷达标 promoted、提报标 rejected」。
 */
export async function storeJudgement(
  candidateId: string,
  judged: { verdict: string; reason: string | null; offers: JudgedOffer[] },
): Promise<void> {
  await db
    .update(freeTokenCandidates)
    .set({
      llmVerdict: judged.verdict,
      llmReason: judged.reason,
      llmModel: JUDGE_MODEL ?? 'default',
      llmPayload: judged.offers.length > 0 ? { offers: judged.offers } : null,
      offerCount: judged.offers.length,
      status:
        judged.verdict === 'wool'
          ? 'promoted'
          : judged.verdict === 'not_wool'
            ? 'rejected'
            : 'pending',
      processedAt: new Date(),
    })
    .where(eq(freeTokenCandidates.id, candidateId))
}

/**
 * 跑一轮雷达。
 * @param opts.limit 本轮最多处理几个信源
 * @param opts.dry 只抓不写（排查信源可用性时用）
 */
export async function syncFreeTokenRadar(
  opts: { limit?: number; dry?: boolean } = {},
): Promise<RadarResult> {
  const result: RadarResult = {
    sources: 0,
    fetched: 0,
    failed: 0,
    candidates: 0,
    prefiltered: 0,
    judged: 0,
    judgeErrors: 0,
    wool: 0,
    promoted: 0,
    toolsSynced: 0,
  }

  if (!opts.dry) {
    const seeded = await ensureSeedSources()
    if (seeded > 0) logger.info('free-token: 已灌入默认信源', { seeded })
  }

  const sources = await dueSources(opts.limit ?? MAX_SOURCES_PER_RUN)
  result.sources = sources.length

  for (const source of sources) {
    try {
      // SPA 空壳与 Cloudflare 拦截站走内置浏览器渲染，拿到渲染后的 DOM 再走同一套解析。
      // 渲染失败退回静态直连：宁可抓到空壳（会被预筛挡掉），也别让这个源整轮算失败。
      const html = await fetchWithFallback(source.url, source.slug)
      result.fetched++
      // 三种页面各走各的解析：清单类 markdown、RSS 订阅、普通 HTML 页面。
      // 媒体站 HTML 首页里全是栏目导航，同一条文章的标题与摘要只在 feed 里。
      // 例外：llms.txt 这类「整篇说明文档」不切条 —— 免费政策写在 `## 免费额度政策` 小节里，
      // 按 `##` 切开后每条 bullet 单独都不含「免费」，会被逐条判成没额度。
      const items = isSingleDocUrl(source.url)
        ? [{ title: source.name, text: readablePageText(html), url: source.url }]
        : isMarkdownUrl(source.url)
          ? parseMarkdownItems(html, source.url)
          : isFeedUrl(source.url)
            ? parseRssItems(html, source.url)
            : extractPageItems(html, source.url)

      // 社区源的首页一翻就是几十条，全放进来会把判定配额吃干，官方源的新活动反而排不上。
      // 每个非官方源每轮最多入 4 条，官方源不限。
      const perSourceCap = source.tier === 1 ? Number.POSITIVE_INFINITY : 4
      let insertedThisSource = 0

      for (const item of items) {
        if (insertedThisSource >= perSourceCap) break
        // 落库按 MAX_STORE_TEXT（全量、供抽原话与人工核对），哈希也按落库文本算，
        // 保证「同一条正文只入队一次」的判据与存下来的东西一致。
        const rawText = `${item.title}\n${item.text}`.slice(0, MAX_STORE_TEXT)
        const rawHash = hashText(`${source.id}|${rawText}`)
        // tier>=2 的新闻/社区源走强词闸门：只有「免费+能领」同时出现才进队。
        const pf = prefilter(`${item.title} ${item.text}`, { strict: source.tier !== 1 })
        if (!pf.hit) continue
        result.prefiltered++
        if (opts.dry) continue

        const inserted = await db
          .insert(freeTokenCandidates)
          .values({
            sourceId: source.id,
            sourceUrl: item.url,
            rawTitle: item.title,
            rawText,
            rawHash,
            prefilterHit: true,
            prefilterTerms: pf.terms.join(',').slice(0, 300),
            // 还没上架，产出数就是 0；默认值 1 会让台账在判定前就显示「已产出 1 条」。
            offerCount: 0,
            status: 'pending',
          })
          .onConflictDoNothing({ target: freeTokenCandidates.rawHash })
          .returning({ id: freeTokenCandidates.id })

        if (inserted.length > 0) {
          result.candidates++
          insertedThisSource++
        }
      }

      await db
        .update(freeTokenSources)
        .set({
          lastFetchedAt: new Date(),
          lastStatus: 'ok',
          failCount: 0,
          lastError: null,
          updatedAt: new Date(),
        })
        .where(eq(freeTokenSources.id, source.id))
    } catch (err) {
      result.failed++
      // 连续失败的源要能自己停下来：每轮只抓 8 个，一个恒 403 的源长期占着名额，
      // 别的源就轮不到。成功一次即清零（上面成功分支），所以这里的计数是「连续」。
      const failCount = (source.failCount ?? 0) + 1
      const shouldDisable = failCount >= MAX_SOURCE_FAILS
      await db
        .update(freeTokenSources)
        .set({
          lastFetchedAt: new Date(),
          lastStatus: 'fail',
          failCount,
          lastError: (err instanceof Error ? err.message : String(err)).slice(0, 500),
          ...(shouldDisable ? { enabled: false } : {}),
          updatedAt: new Date(),
        })
        .where(eq(freeTokenSources.id, source.id))
      logger.warn('free-token: 信源抓取失败', {
        slug: source.slug,
        failCount,
        disabled: shouldDisable,
        err: String(err),
      })
      if (shouldDisable) {
        logger.warn('free-token: 信源连续失败已自动停抓，修复后把 enabled 置回 true 即可', {
          slug: source.slug,
          failCount,
        })
      }
    }
  }

  if (opts.dry) return result

  // 判定阶段：优先旧线索，补判上次模型失败/未判的
  // 判定配额按「官方源优先」排：社区线索再多，也不能把官方新活动的判定挤掉。
  const pendingRows = await db
    .select({ candidate: freeTokenCandidates })
    .from(freeTokenCandidates)
    .leftJoin(freeTokenSources, eq(freeTokenCandidates.sourceId, freeTokenSources.id))
    .where(
      and(
        eq(freeTokenCandidates.status, 'pending'),
        or(
          eq(freeTokenCandidates.llmVerdict, 'pending'),
          eq(freeTokenCandidates.llmVerdict, 'error'),
        ),
      ),
    )
    .orderBy(sql`COALESCE(${freeTokenSources.tier}, 3) ASC`, asc(freeTokenCandidates.discoveredAt))
    .limit(MAX_LLM_CALLS_PER_RUN)
  const pending = pendingRows.map((r) => r.candidate)

  const allSources = await db
    .select({
      id: freeTokenSources.id,
      name: freeTokenSources.name,
      vendor: freeTokenSources.vendorName,
      tier: freeTokenSources.tier,
    })
    .from(freeTokenSources)
  const sourceById = new Map<string, { name: string; vendor: string | null; tier: number | null }>()
  for (const s of allSources) sourceById.set(s.id, { name: s.name, vendor: s.vendor, tier: s.tier })

  for (const candidate of pending) {
    const meta = (candidate.sourceId && sourceById.get(candidate.sourceId)) || {
      name: '未知信源',
      vendor: null,
      tier: null,
    }
    const judged = await judgeCandidate(
      candidate,
      meta.name,
      meta.vendor,
      (meta.tier === 2 || meta.tier === 3 ? meta.tier : 1) as 1 | 2 | 3,
    )
    result.judged++
    if (judged.verdict === 'error') result.judgeErrors++
    if (judged.verdict === 'wool') result.wool++

    await storeJudgement(candidate.id, judged)
  }

  // 判完立刻上架。上架实现只有 watch 里那一条（抓页面取原话、算核实状态、幂等 upsert），
  // 这里只负责触发——绝不在 radar 里再写一份，否则两套 slug/原话逻辑必然打架、同活动插两行。
  // 不按「本轮有没有新羊毛」开关：上一轮判出但因故没上架完的，也在这一轮补上。
  if (!opts.dry) {
    try {
      const promoted = await promoteWoolCandidates({ limit: MAX_LLM_CALLS_PER_RUN })
      result.promoted = promoted.published
    } catch (err) {
      logger.warn('free-token: 上架触发失败', {
        err: err instanceof Error ? err.message : String(err),
      })
    }
    // 上架之后把结果同步进 AIGC 工具库（2026-12-03 立）：用户要求雷达里的产品
    // 在「AI 工具推荐/排行」里也看得到，两套数据同源。同步失败不影响本轮采集，
    // 但要留日志——工具库空着而雷达满着，正是这次要根治的那种「两套各写一份」。
    try {
      const synced = await syncOffersToToolLibrary()
      result.toolsSynced = synced.created + synced.updated + synced.patched
    } catch (err) {
      logger.warn('free-token: 工具库同步失败（下轮会补）', {
        err: err instanceof Error ? err.message : String(err),
      })
    }
  }

  logger.info('free-token: 雷达一轮结束', result)
  return result
}

/** 每小时第 5 分钟跑一轮。 */
let radarTask: ScheduledTask | null = null

export function startFreeTokenRadarScheduler(): ScheduledTask | null {
  if (process.env.ENABLE_FREE_TOKEN_RADAR === 'false') {
    logger.info('free-token: 雷达已通过 ENABLE_FREE_TOKEN_RADAR=false 禁用')
    return null
  }
  if (radarTask) return radarTask
  radarTask = cron.schedule('5 * * * *', () => {
    void syncFreeTokenRadar().catch((err) => {
      logger.error('free-token: 雷达轮次异常', { err: String(err) })
    })
  })
  logger.info('free-token: 雷达已启动（每小时第 5 分钟）')
  return radarTask
}

export function stopFreeTokenRadarScheduler(): void {
  if (radarTask) {
    radarTask.stop()
    radarTask = null
  }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
