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

import {
  freeTokenCandidates,
  freeTokenOffers,
  freeTokenSources,
  type FreeTokenCandidate,
} from '@ihui/database'

import { db } from '../db/index.js'
import { logger } from '../utils/logger.js'
import { aiServiceSystemFetch } from '../utils/ai-service-fetch.js'
import { extractPageItems, fetchHtmlDirect } from '../services/free-tokens/http.js'
import { DEFAULT_FREE_TOKEN_SOURCES } from '../services/free-tokens/sources.js'
import {
  amountKey,
  baseLevelFor,
  classifyReject,
  hashText,
  normalizeText,
  offerSlug,
  onlyOldModels,
  parseAmountCny,
  prefilter,
  type Cadence,
  type Category,
} from '../services/free-tokens/rules.js'

/** 单轮最多调多少次模型，防止某轮信源集中刷新把预算打穿。 */
const MAX_LLM_CALLS_PER_RUN = 30
/** 单条候选送进模型的正文上限（字符）。 */
const MAX_PROMPT_TEXT = 1800
/** 每轮最多抓几个信源。 */
const MAX_SOURCES_PER_RUN = 8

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

/** 选出到期信源：启用且（从未抓过 或 距上次抓取超过间隔）。 */
async function dueSources(limit = MAX_SOURCES_PER_RUN) {
  const now = new Date()
  const rows = await db
    .select()
    .from(freeTokenSources)
    .where(eq(freeTokenSources.enabled, true))
    .orderBy(asc(freeTokenSources.lastFetchedAt))
    .limit(200)

  return rows
    .filter((row) => {
      if (!row.lastFetchedAt) return true
      return now.getTime() - row.lastFetchedAt.getTime() >= row.fetchIntervalMinutes * 60_000
    })
    .slice(0, limit)
}

/** 模型判定 prompt。这段话就是这门生意的 KnowHow，改之前先想清楚代价。 */
export function buildJudgePrompt(input: {
  sourceName: string
  vendorName: string | null
  title: string
  text: string
}): string {
  return [
    '你是免费额度审核员。下面是一条来自厂商官方页面的内容，请列出其中提到的每一个「用户不花钱就能拿到的额度」，逐个判定算不算羊毛。',
    '',
    '算羊毛的定义：普通人（不是付费用户、不先充值、不做返利推广）能真实领到，且对使用 AI 有实际价值。',
    '',
    '不算羊毛的判定代码（命中就填对应代码，并写一句为什么不算）：',
    '- relay_station：API 中转站、接口站',
    '- referral：返利、邀请码、拉人头',
    '- resale：二手积分、共享账号、拼车、接码、多开',
    '- paid_only：只给付费用户、会员、订阅者',
    '- prepay：要先充值才送',
    '- bundle_math：把多份额度相加写成一个大数字',
    '- old_model：只能用在过时模型上（如 GLM-4、DeepSeek v3、gpt-3.5）',
    '- no_value：额度不可用于实际使用（仅宣传、仅抽奖且无实体额度）',
    '',
    '严格要求：',
    '1. 只依据原文，不要补充原文没有的信息，不要编造链接。',
    '2. 一条内容可能含多个活动，全部列出；一个都没有就返回空数组。',
    '3. amountText 写原文的额度过法（如「100 积分」「$5 赠金」）；有单价依据时写进 amountBasis（如「官方 10 元买 2000 积分」）。',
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

/**
 * 把判定为羊毛的条目上架到 offers（幂等，slug 冲突就地更新）。
 *
 * 为什么单独一步、不塞进 judgeCandidate：判定要能被单测直接打桩且不碰库；
 * 上架是副作用，失败要能单独重跑，不该把判定结果一起回滚。
 *
 * 复活语义：同一 slug 之前被巡查降成 paused/expired，这次又从官方页抓到，
 * 说明活动回来了——直接置回 active 并清零 missCount，不必等人工干预。
 */
export async function promoteJudgedOffers(
  candidate: FreeTokenCandidate,
  offers: JudgedOffer[],
  sourceTier: number | null,
): Promise<number> {
  const wool = offers.filter((o) => o.verdict === 'wool')
  if (wool.length === 0) return 0

  const now = new Date()
  let written = 0
  for (const o of wool) {
    // 去重键优先用额度指纹，抽不出才退回标题：同一活动的不同措辞必须收敛成一行。
    const slug = offerSlug(o.provider, o.cadence, amountKey(o.amountText) ?? o.title)
    const parsed = parseAmountCny(o.amountText ?? '', o.amountBasis)
    const quote = (o.quote ?? '').trim()
    const row = {
      slug,
      provider: clip(o.provider, 120),
      title: clip(o.title, 240),
      cadence: o.cadence,
      category: o.category,
      amountText: o.amountText ? clip(o.amountText, 200) : null,
      amountCents: parsed.cents,
      amountBasis: o.amountBasis || parsed.basis,
      howToClaim: o.howToClaim ? o.howToClaim : '到厂商控制台的权益/兑换页领取',
      whereUsable: o.whereUsable,
      threshold: o.threshold,
      deadline: parseDeadline(o.deadline),
      verifyUrl: candidate.sourceUrl,
      verifySourceId: candidate.sourceId,
      claimUrl: o.claimUrl,
      claimMode: 'web',
      quoteSnapshot: quote || null,
      quoteHash: quote ? hashText(normalizeText(quote)) : null,
      verifyStatus: sourceTier === 1 ? 'verified' : 'cross_only',
      status: 'active',
      baseLevel: baseLevelFor(o.cadence, parsed.cents),
      lastSeenAt: now,
    }

    await db
      .insert(freeTokenOffers)
      .values({ ...row, firstSeenAt: now })
      .onConflictDoUpdate({
        target: freeTokenOffers.slug,
        set: { ...row, missCount: 0, updatedAt: now },
      })
    written++
  }
  return written
}

/** 模型给的截止时间只认 ISO 日期开头；其它一律当没有，宁可不展示也别写错日子。 */
function parseDeadline(raw: string | null): Date | null {
  const text = (raw ?? '').trim()
  if (!/^\d{4}-\d{2}-\d{2}/.test(text)) return null
  const d = new Date(text)
  return Number.isNaN(d.getTime()) ? null : d
}

/** 按列宽截断，防超长 varchar 让整条上架失败。 */
function clip(text: string, max: number): string {
  return text.length <= max ? text : text.slice(0, max)
}

/** 调模型判定一条候选。失败只标记，不抛（导出供单测直接打桩，别在业务里另写一份调用）。 */
export async function judgeCandidate(
  candidate: FreeTokenCandidate,
  sourceName: string,
  vendorName: string | null,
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
      return { verdict: 'error', reason: `模型调用失败 HTTP ${res.status}`, offers: [] }
    }
    const payload: unknown = await res.json()
    const text = extractAssistantText(payload)
    const json = extractJsonObject(text)
    if (!json) {
      return { verdict: 'error', reason: '模型输出不是合法 JSON', offers: [] }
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
    return {
      verdict: 'error',
      reason: err instanceof Error ? err.message : String(err),
      offers: [],
    }
  }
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
  }

  if (!opts.dry) {
    const seeded = await ensureSeedSources()
    if (seeded > 0) logger.info('free-token: 已灌入默认信源', { seeded })
  }

  const sources = await dueSources(opts.limit ?? MAX_SOURCES_PER_RUN)
  result.sources = sources.length

  for (const source of sources) {
    try {
      const html = await fetchHtmlDirect(source.url)
      result.fetched++
      const items = extractPageItems(html, source.url)

      for (const item of items) {
        const rawText = `${item.title}\n${item.text}`.slice(0, MAX_PROMPT_TEXT)
        const rawHash = hashText(`${source.id}|${rawText}`)
        const pf = prefilter(`${item.title} ${item.text}`)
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
            status: 'pending',
          })
          .onConflictDoNothing({ target: freeTokenCandidates.rawHash })
          .returning({ id: freeTokenCandidates.id })

        if (inserted.length > 0) result.candidates++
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
      await db
        .update(freeTokenSources)
        .set({
          lastFetchedAt: new Date(),
          lastStatus: 'fail',
          failCount: sql`${freeTokenSources.failCount} + 1`,
          lastError: (err instanceof Error ? err.message : String(err)).slice(0, 500),
          updatedAt: new Date(),
        })
        .where(eq(freeTokenSources.id, source.id))
      logger.warn('free-token: 信源抓取失败', { slug: source.slug, err: String(err) })
    }
  }

  if (opts.dry) return result

  // 判定阶段：优先旧线索，补判上次模型失败/未判的
  const pending = await db
    .select()
    .from(freeTokenCandidates)
    .where(
      and(
        eq(freeTokenCandidates.status, 'pending'),
        or(
          eq(freeTokenCandidates.llmVerdict, 'pending'),
          eq(freeTokenCandidates.llmVerdict, 'error'),
        ),
      ),
    )
    .orderBy(asc(freeTokenCandidates.discoveredAt))
    .limit(MAX_LLM_CALLS_PER_RUN)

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
    const judged = await judgeCandidate(candidate, meta.name, meta.vendor)
    result.judged++
    if (judged.verdict === 'error') result.judgeErrors++
    if (judged.verdict === 'wool') {
      result.wool++
      // 判定通过才上架。上架失败不该让整轮崩：记一条告警，下轮同一候选仍是 pending/error
      // 会再判一次，但只有当这次判定仍是 wool 才会重试写库。
      try {
        result.promoted += await promoteJudgedOffers(candidate, judged.offers, meta.tier)
      } catch (err) {
        logger.warn('free-token: 上架失败', {
          candidateId: candidate.id,
          err: err instanceof Error ? err.message : String(err),
        })
      }
    }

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
      .where(eq(freeTokenCandidates.id, candidate.id))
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
