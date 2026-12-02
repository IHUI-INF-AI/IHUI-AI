// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 免费额度雷达 —— 第三层：上架、核实、巡查。
 *
 * 三件事分开跑，但共用一套抓取与比对口径：
 *   1. promote  把模型判成羊毛的线索转成对外可见的上架条目，并抓一次厂商页留原话快照
 *   2. check    每天两次拿原话回页面比对；连续两次对不上才降级，防厂商改版误杀
 *   3. expire   到截止时间的自动下架，并把用户卡册盖章「绝版」（等级保留，只是排到最后）
 *
 * 为什么原话快照是核心：额度活动不是新闻，它会悄无声息地改规则、提前结束、被领完。
 * 只存一个链接的话，等用户点进去发现没了，信任就没了。存原话才能自动发现「页面变了」。
 *
 * 调度：每天 09:05 与 21:05 各一次；ENABLE_FREE_TOKEN_WATCH=false 可禁。
 */

import cron, { type ScheduledTask } from 'node-cron'
import { spawn } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { and, asc, eq, gte, lt, lte, or, sql } from 'drizzle-orm'

import {
  freeTokenCandidates,
  freeTokenCards,
  freeTokenOffers,
  freeTokenReports,
  freeTokenSources,
} from '@ihui/database'

import { db } from '../db/index.js'
import { logger } from '../utils/logger.js'
import { aiServiceSystemFetch } from '../utils/ai-service-fetch.js'
import {
  extractDeepLink,
  extractDownloadUrl,
  fetchHtmlDirect,
  readablePageText,
} from '../services/free-tokens/http.js'
import { CLAIM_RECIPES } from '../services/free-tokens/claim-recipes.js'
import { pickQuoteForAmount } from '../services/free-tokens/fallback-judge.js'
import {
  activityFingerprint,
  amountKey,
  baseLevelFor,
  hashText,
  hasOfficialLink,
  isOfficialHost,
  normalizeProvider,
  normalizeText,
  offerSlug,
  parseAmountCny,
  prefilter,
} from '../services/free-tokens/rules.js'

/** 单轮上架最多处理多少条线索。 */
const MAX_PROMOTE_PER_RUN = 20
/** 单轮巡查最多比对多少条在架条目。 */
const MAX_CHECK_PER_RUN = 24
/** 原话连续对不上多少次才降级。 */
const MISS_THRESHOLD = 2

/** 页面上明说结束的字眼，命中后不再等第二次比对。 */
const END_WORDS = [
  '活动结束',
  '活动已结束',
  '已结束',
  '已下线',
  '暂停发放',
  '名额已领完',
  '已被领完',
  '停止发放',
  '活动暂停',
]

/**
 * 原话是否还在页面里。
 *
 * 判定口径：把原话按句拆开，去掉标点与空白后逐句在页面正文里找，
 * 命中一半以上就算还在。厂商改版常改排版但不改措辞，这个宽容度够用。
 *
 * 分号也算分句：定价页常把「每次任务前 5 张免费」和「超出部分按张计费」放在两个
 * div 里，readablePageText 拼接后会多出空白，整句连续匹配反而找不到——拆开各判各的，
 * 才不会把排版差异当成活动结束。
 */
export function quoteStillPresent(quote: string, pageText: string): boolean {
  if (!quote || !pageText) return false
  const page = normalizeText(pageText)
  const sentences = quote
    .split(/[。！？!?；;\n]/)
    .map((s) => normalizeText(s))
    .filter((s) => s.length >= 8)
  if (sentences.length === 0) {
    const q = normalizeText(quote)
    return q.length > 0 && page.includes(q)
  }
  const hit = sentences.filter((s) => page.includes(s)).length
  return hit >= Math.ceil(sentences.length / 2)
}

/**
 * 从页面正文里挑 1-2 句原话作为快照。
 * 优先挑含额度数字的句子——额度是最容易变的部分，用它当判据最灵敏。
 *
 * 数字必须带边界（不能 `includes('5')` 就命中 `1.5`）：否则「前 5 张图片免费」这种
 * 额度会被配上一句「按标准价格的 1.5 倍计费」，巡查拿这句无关原话去比对，改版必误判。
 * 数字都对不上时再退一步找「免费 + 额度单位」的句子；还是没有就返回 null，
 * 让调用方退回模型摘录并标成未核实——宁可不核实，也别伪造一句原话。
 */
export function pickQuoteFromPage(pageText: string, amountText: string | null): string | null {
  // 2026-12-03：委托给 fallback-judge 的统一切句器。
  // 原先这里自己按 `[。！？\n]` 切句并卡 10–120 字，Trae 那种「免费 Free / ¥0 / 每月 500 积分」
  // 一行只有 2–14 字的页面会把整张免费卡全部过滤掉，最后拿「包含免费版功能与积分，以及」当原话。
  return pickQuoteForAmount(pageText, amountText)
}

/**
 * 把空白归一再比子串（2026-12-03 立）。
 *
 * 判定阶段的行是用空格拼起来的（「免费 Free ¥0 每月 500 积分」），
 * 而落库快照 rawText 里这些行之间是换行 —— 直接 includes 永远不命中，
 * 但去掉空白之后它们逐字相同，说明确实是同一段原文。
 */
function normalizeSpace(s: string): string {
  return s.replace(/\s+/g, ' ').trim()
}

/**
 * 在抓取快照里逐字找这句原话。
 * 找到返回原文里的写法（保持原文换行，供页面展示），找不到返回 null ——
 * 找不到就说明这句不是这段正文里的，宁可标未核实也不拿它充数。
 */
export function matchQuoteInSnapshot(
  quote: string | null | undefined,
  snapshot: string | null | undefined,
): string | null {
  const q = normalizeSpace(quote ?? '')
  if (!q) return null
  const raw = snapshot ?? ''
  if (!raw) return null
  if (normalizeSpace(raw).includes(q)) return q
  return null
}

/** 页面是否出现结束字眼。 */
export function pageSaysEnded(pageText: string): boolean {
  const text = pageText ?? ''
  return END_WORDS.some((w) => text.includes(w))
}

/**
 * 连续两次对不上原话时，让模型读页面正文再判一次。
 * 只在少数条目上调用，成本可控；判不准就退回 UNKNOWN，按「暂停」处理而不是直接结束。
 */
async function agentRecheck(
  quote: string,
  pageText: string,
): Promise<'alive' | 'ended' | 'unknown'> {
  const model = process.env.FREE_TOKEN_JUDGE_MODEL?.trim() || undefined
  try {
    const res = await aiServiceSystemFetch(
      // 同 radar：ai-service 的 LLM 内部调用面是 /api/llm/complete。
      '/api/llm/complete',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...(model ? { model } : {}),
          messages: [
            {
              role: 'user',
              content: [
                '下面是一份厂商活动页的正文片段。请判断这条免费额度活动现在是否仍然有效。',
                `当初记录的活动原话：${quote || '（无）'}`,
                '只看正文里的证据；没把握就答 UNKNOWN。',
                '只回答一个词：ALIVE / ENDED / UNKNOWN。',
                '正文：',
                pageText.slice(0, 1500),
              ].join('\n'),
            },
          ],
          temperature: 0,
          max_tokens: 8,
        }),
      },
      60_000,
    )
    if (!res.ok) return 'unknown'
    const payload: unknown = await res.json()
    const text = JSON.stringify(payload)
    if (/ENDED/i.test(text)) return 'ended'
    if (/ALIVE/i.test(text)) return 'alive'
    return 'unknown'
  } catch {
    return 'unknown'
  }
}

/** 下架并给卡册盖章绝版（等级保留，排序垫底由查询侧处理）。 */
export async function endOffer(offerId: string, now = new Date()): Promise<void> {
  await db
    .update(freeTokenOffers)
    .set({ status: 'ended', endedAt: now, lastCheckedAt: now, updatedAt: now })
    .where(eq(freeTokenOffers.id, offerId))
  await db
    .update(freeTokenCards)
    .set({ endedAt: now, updatedAt: now })
    .where(eq(freeTokenCards.offerId, offerId))
}

/** 模型输出里的一条羊毛。 */
interface WoolPayload {
  provider: string
  title: string
  cadence: 'daily' | 'weekly' | 'monthly' | 'once'
  category: 'newcomer' | 'limited_free' | 'long_free' | 'other'
  amountText: string | null
  amountBasis: string | null
  howToClaim: string | null
  whereUsable: string | null
  threshold: string | null
  deadline: string | null
  claimUrl: string | null
  quote: string | null
}

/** 从线索的 llmPayload 里取羊毛条目。 */
function woolOffersOf(payload: unknown): WoolPayload[] {
  if (!payload || typeof payload !== 'object') return []
  const offers = (payload as { offers?: unknown }).offers
  if (!Array.isArray(offers)) return []
  const out: WoolPayload[] = []
  for (const item of offers) {
    if (!item || typeof item !== 'object') continue
    const o = item as Record<string, unknown>
    if (o.verdict !== 'wool') continue
    if (typeof o.provider !== 'string' || typeof o.title !== 'string') continue
    const str = (v: unknown): string | null => (typeof v === 'string' && v.trim() ? v.trim() : null)
    out.push({
      provider: o.provider.trim(),
      title: o.title.trim(),
      cadence: (['daily', 'weekly', 'monthly', 'once'] as const).includes(
        o.cadence as 'daily' | 'weekly' | 'monthly' | 'once',
      )
        ? (o.cadence as 'daily' | 'weekly' | 'monthly' | 'once')
        : 'once',
      category: (['newcomer', 'limited_free', 'long_free', 'other'] as const).includes(
        o.category as 'newcomer' | 'limited_free' | 'long_free' | 'other',
      )
        ? (o.category as 'newcomer' | 'limited_free' | 'long_free' | 'other')
        : 'other',
      amountText: str(o.amountText),
      amountBasis: str(o.amountBasis),
      howToClaim: str(o.howToClaim),
      whereUsable: str(o.whereUsable),
      threshold: str(o.threshold),
      deadline:
        str(o.deadline) && /^\d{4}-\d{2}-\d{2}$/.test(str(o.deadline) as string)
          ? (str(o.deadline) as string)
          : null,
      claimUrl: str(o.claimUrl),
      quote: str(o.quote),
    })
  }
  return out
}

/** 交叉验证的回看窗口：两周内的线索参与「是否被第二个独立来源提到过」。 */
const CROSS_SOURCE_WINDOW_DAYS = 14

/**
 * 算出「每个额度指纹被多少个不同信源提到过」。
 *
 * 社区源（tier>=2）的证据强度不够，一条博客转述不能当结论；但两个互不相干的源
 * 都指向同一个额度（指纹相同）就够了。所以按指纹聚合，统计触达的 sourceId 数量。
 * 只取两周窗口：再久远的线索，活动本身多半已经换了一轮。
 */
export async function countSourcesBySlug(now = new Date()): Promise<Map<string, Set<string>>> {
  const cutoff = new Date(now.getTime() - CROSS_SOURCE_WINDOW_DAYS * 24 * 3600_000)
  const rows = await db
    .select({ sourceId: freeTokenCandidates.sourceId, payload: freeTokenCandidates.llmPayload })
    .from(freeTokenCandidates)
    .where(
      and(
        eq(freeTokenCandidates.llmVerdict, 'wool'),
        or(eq(freeTokenCandidates.status, 'promoted'), eq(freeTokenCandidates.status, 'published')),
        gte(freeTokenCandidates.discoveredAt, cutoff),
      ),
    )
    .limit(2000)

  const map = new Map<string, Set<string>>()
  for (const row of rows) {
    const key = row.sourceId ?? 'unknown'
    for (const wool of woolOffersOf(row.payload)) {
      const slug = offerSlug(wool.provider, wool.cadence, amountKey(wool.amountText) ?? wool.title)
      const set = map.get(slug) ?? new Set<string>()
      set.add(key)
      map.set(slug, set)
    }
  }
  return map
}

/**
 * 上架：把判成羊毛的线索转成对外条目。
 *
 * 只认官方源上架的纪律：tier=1 的候选才允许 promote；社区线索（tier>=2）永远停在
 * 「已判羊毛」状态，等运营人工确认或等第二个官方源出现。这样页面上不会出现
 * 「某社区帖子说有活动」这种没法负责的条目。
 */
export async function promoteWoolCandidates(
  opts: { limit?: number } = {},
): Promise<{ published: number; skipped: number; merged: number }> {
  let published = 0
  let skipped = 0
  // 额度指纹去重会把「同一厂商同一额度」的不同措辞并到一行，这是有意的；
  // 但要能把「新增几条 / 并进已有几条」分开记账，否则 published 数字会虚高，
  // 运营看着上架了 7 条，页面只有 2 行。
  let merged = 0

  const pending = await db
    .select()
    .from(freeTokenCandidates)
    .where(
      and(eq(freeTokenCandidates.llmVerdict, 'wool'), eq(freeTokenCandidates.status, 'promoted')),
    )
    .orderBy(asc(freeTokenCandidates.processedAt))
    .limit(opts.limit ?? MAX_PROMOTE_PER_RUN)

  const sources = await db
    .select({ id: freeTokenSources.id, tier: freeTokenSources.tier, name: freeTokenSources.name })
    .from(freeTokenSources)
  const sourceById = new Map(sources.map((s) => [s.id, s]))

  // 已存在的 slug 一次性取好：用来区分「真新增」与「并进已有行」，也避免逐条回查。
  const knownSlugs = new Set(
    (await db.select({ slug: freeTokenOffers.slug }).from(freeTokenOffers)).map((r) => r.slug),
  )

  // 「同一个活动」按核实页 + 厂商 + 额度数字认，不按标题认。
  // 实测踩过：用户提报同一张定价页，模型这次把额度写成「前 5 张图片免费」（上次是
  // 「前 5 张图片输入免费」），标题不同 → slug 不同 → 页面凭空多出一条一模一样的羊毛。
  const existingRows = await db
    .select({
      slug: freeTokenOffers.slug,
      provider: freeTokenOffers.provider,
      verifyUrl: freeTokenOffers.verifyUrl,
      amountText: freeTokenOffers.amountText,
      title: freeTokenOffers.title,
    })
    .from(freeTokenOffers)
  const existingByActivity = new Map<string, { slug: string }>()
  for (const row of existingRows) {
    if (!row.verifyUrl) continue
    const key = activityFingerprint(row.provider, row.verifyUrl, row.amountText, row.title)
    if (!existingByActivity.has(key)) existingByActivity.set(key, { slug: row.slug })
  }

  // 一次性算好「每个指纹被几个独立来源提到」，用于社区源的交叉验证。
  const slugSources = await countSourcesBySlug()

  for (const candidate of pending) {
    const src = candidate.sourceId ? sourceById.get(candidate.sourceId) : undefined
    if (!src) {
      skipped++
      continue
    }
    const wool = woolOffersOf(candidate.llmPayload)
    if (wool.length === 0) {
      await db
        .update(freeTokenCandidates)
        .set({ status: 'rejected', llmReason: '规则过滤后无有效羊毛', processedAt: new Date() })
        .where(eq(freeTokenCandidates.id, candidate.id))
      skipped++
      continue
    }

    // 三条准入路径，满足其一才上架：
    //   a) tier=1 官方源；
    //   b) 线索指向的页面本身就是厂商官方域名（用户提报官方活动页走这条）；
    //   c) 社区源里出现了第二个独立来源，或帖子里直链了官方活动页。
    // 都不满足就停在 promoted 等下一轮——不放过，也不硬上。
    const officialPage = isOfficialHost(candidate.sourceUrl)
    const crossOk = wool.some((w) => {
      const slug = offerSlug(w.provider, w.cadence, amountKey(w.amountText) ?? w.title)
      return (slugSources.get(slug)?.size ?? 0) >= 2
    })
    const linkedOfficial = hasOfficialLink(candidate.rawText ?? '')
    // 准入：以前这里卡「tier=1 或官方页或双来源或直链官方」四条，社区单来源一律跳过，
    // 结果大量官方定价页因为域名不在白名单里被误判成社区源，永远停在 promoted——
    // 用户看到的就是「判出 27 条，架上只有 11 条」。现在的纪律是：不拦，但标等级。
    //   官方域名页 + 原话仍在        → verified
    //   社区源但有交叉或直链官方页    → cross_only
    //   社区单来源 / 抽不到原话       → unverified（页面显式标注，不冒充已核实）
    // 只有两种情况仍然拒收：链接本身不是 http(s)（没法核实也没法跳转），
    // 以及一页刷出超过 6 条（多半是把整张价目表当成了活动，会污染列表）。
    const shapeOk = /^https?:\/\//i.test(candidate.sourceUrl ?? '')
    const tooMany = wool.length > 6
    if (!shapeOk || tooMany) {
      skipped++
      continue
    }

    // 抓一次页面，供这批条目共用原话快照与唤起信息
    let pageHtml = ''
    let pageText = ''
    let fetchOk = false
    try {
      pageHtml = await fetchHtmlDirect(candidate.sourceUrl)
      pageText = readablePageText(pageHtml)
      fetchOk = true
    } catch (err) {
      logger.warn('free-token: 上架时抓取原话失败，本条按未核实处理', {
        candidateId: candidate.id,
        err: String(err),
      })
    }

    // 客户端唤起信息只在候选级抽一次：同一页面上的多条活动共用一个客户端。
    // 抽不到就是 null，前端不会显示点了没反应的按钮。
    const deepLink = pageHtml ? extractDeepLink(pageHtml) : null
    const downloadUrl = pageHtml ? extractDownloadUrl(pageHtml, candidate.sourceUrl) : null

    for (const offer of wool) {
      const amount = parseAmountCny(offer.amountText ?? '', offer.amountBasis)
      // 先认「同一个活动」：核实页 + 厂商 + 额度数字一致，就并进已有那条，不新建行。
      const activityKey = activityFingerprint(
        normalizeProvider(offer.provider),
        candidate.sourceUrl,
        offer.amountText,
        offer.title,
      )
      const existingSame = existingByActivity.get(activityKey)
      // 再去重键用额度指纹：模型对同一个活动每次措辞都不同，拿标题当键会把它繁殖成多行。
      const slug =
        existingSame?.slug ??
        offerSlug(
          normalizeProvider(offer.provider),
          offer.cadence,
          amountKey(offer.amountText) ?? offer.title,
        )
      // published 只记「真新增」，merged 记「并进已有」；两个数加起来才是本轮写入条数。
      const isNew = !existingSame && !knownSlugs.has(slug)
      if (isNew) knownSlugs.add(slug)
      else merged++
      // 抓不到页面时不拿模型摘录顶替：页面标注的是「官方原话」，就必须真的来自官方页。
      // 模型复述再像也是二手转述，被用户抓到一次，整个入口的可信度就没了。
      //
      // 2026-12-03 补一条：判定阶段已经从同一份页面正文里切出过原话（payload.quote），
      // 只要这句能在落库的 rawText 里逐字找到，它就是真原文、不是模型编的。
      // 上架时二次抓页偶发失败（Trae 这次就是），用它可以避免把好条目的原话写空。
      const quoteFromSnapshot = matchQuoteInSnapshot(offer.quote, candidate.rawText)
      const quote = fetchOk ? pickQuoteFromPage(pageText, offer.amountText) : quoteFromSnapshot
      // 校验面：这次抓到页面就用实时正文，没抓到就退回判定时的正文快照。
      const checkText = fetchOk ? pageText : (candidate.rawText ?? '')
      const quoteAlive = Boolean(quote && checkText && quoteStillPresent(quote, checkText))
      // 核实等级三档：官方域名页 + 原话仍在 = verified；页面不是官方域名、但有第二来源
      // 或直链官方页 = cross_only；其余一律 unverified，页面会显式标「未核实」。
      const verifyStatus = !quoteAlive
        ? 'unverified'
        : officialPage
          ? 'verified'
          : crossOk || linkedOfficial
            ? 'cross_only'
            : 'unverified'
      const now = new Date()

      await db
        .insert(freeTokenOffers)
        .values({
          slug,
          provider: normalizeProvider(offer.provider).slice(0, 120),
          title: offer.title.slice(0, 240),
          cadence: offer.cadence,
          category: offer.category,
          amountText: offer.amountText,
          amountCents: amount.cents,
          amountBasis: amount.basis ?? offer.amountBasis,
          howToClaim: offer.howToClaim ?? '按厂商页面说明领取',
          whereUsable: offer.whereUsable,
          threshold: offer.threshold,
          deadline: offer.deadline ? new Date(`${offer.deadline}T15:59:59Z`) : null,
          verifyUrl: candidate.sourceUrl,
          verifySourceId: candidate.sourceId,
          claimUrl: offer.claimUrl ?? candidate.sourceUrl,
          claimMode: deepLink ? 'client' : 'web',
          deepLink,
          downloadUrl,
          quoteSnapshot: quote,
          quoteHash: quote ? hashText(quote) : null,
          verifyStatus,
          status: 'active',
          baseLevel: baseLevelFor(offer.cadence, amount.cents),
          lastCheckedAt: now,
        })
        .onConflictDoUpdate({
          target: freeTokenOffers.slug,
          set: {
            // 2026-12-03：标题/类型/节奏是判定的产物，重判之后要跟着改。
            // 原先只更新金额，导致「新手任务 +900 积分」一直挂着旧标题「免费版额度」、
            // 类型也停在 long_free，页面上看起来像长期白送的额度。
            title: offer.title.slice(0, 240),
            category: offer.category,
            cadence: offer.cadence,
            amountText: offer.amountText,
            amountCents: amount.cents,
            amountBasis: amount.basis ?? offer.amountBasis,
            howToClaim: offer.howToClaim ?? '按厂商页面说明领取',
            whereUsable: offer.whereUsable,
            threshold: offer.threshold,
            deadline: offer.deadline ? new Date(`${offer.deadline}T15:59:59Z`) : null,
            verifyUrl: candidate.sourceUrl,
            claimUrl: offer.claimUrl ?? candidate.sourceUrl,
            claimMode: deepLink ? 'client' : 'web',
            // 唤起信息与其它字段同纪律：抽到了才覆盖，抽不到别把上一轮抽到的抹掉。
            ...(deepLink ? { deepLink } : {}),
            ...(downloadUrl ? { downloadUrl } : {}),
            // 只有这次真抓到原话才覆盖。抓取失败或抽不到对应句子时把旧原话写成空，
            // 巡查就失去唯一判据，下一次页面出现「活动结束」字样便把好条目误杀。
            ...(quote ? { quoteSnapshot: quote, quoteHash: hashText(quote), verifyStatus } : {}),
            baseLevel: baseLevelFor(offer.cadence, amount.cents),
            lastSeenAt: now,
            missCount: 0,
            updatedAt: now,
          },
        })
      if (isNew) published++
    }

    await db
      .update(freeTokenCandidates)
      .set({ status: 'published', offerCount: wool.length, processedAt: new Date() })
      .where(eq(freeTokenCandidates.id, candidate.id))
  }

  logger.info('free-token: 上架一轮结束', { published, skipped, merged })
  return { published, skipped, merged }
}

/**
 * 巡查：拿原话回页面比对。
 * 抓取失败不算「活动没了」——网络问题不能当成厂商结束，宁可不判也不误杀。
 */
export async function checkOfferQuotes(
  opts: { limit?: number } = {},
): Promise<{ checked: number; missing: number; ended: number; paused: number }> {
  let checked = 0
  let missing = 0
  let ended = 0
  let paused = 0

  const rows = await db
    .select()
    .from(freeTokenOffers)
    .where(and(eq(freeTokenOffers.status, 'active'), sql`${freeTokenOffers.verifyUrl} IS NOT NULL`))
    .orderBy(asc(freeTokenOffers.lastCheckedAt))
    .limit(opts.limit ?? MAX_CHECK_PER_RUN)

  for (const offer of rows) {
    if (!offer.verifyUrl) continue
    const now = new Date()
    let pageText: string
    try {
      pageText = readablePageText(await fetchHtmlDirect(offer.verifyUrl))
    } catch (err) {
      await db
        .update(freeTokenOffers)
        .set({ lastCheckedAt: now })
        .where(eq(freeTokenOffers.id, offer.id))
      logger.warn('free-token: 巡查抓取失败，本轮不判', { offerId: offer.id, err: String(err) })
      continue
    }

    checked++
    const quote = offer.quoteSnapshot ?? ''
    let saidEnded = pageSaysEnded(pageText)

    // 上架时没取到原话的条目，无法用原话比对，只靠页面是否明说结束来判
    if (!quote) {
      // 上架时没抓到原话，就没有整句可比。这里退一步用额度里的数字当弱判据：
      // 「2000 次」「100 万 token」这类数字若还在页面上，说明条目至少没整段消失。
      // 2026-12-01 加这条是因为实测 11 条无原话条目全部 miss_count=0、永远挂不动，
      // 等于失效清理对它们完全失灵。
      // 短数字（0、1）在页面上遍地都是，当不了判据，只认两位及以上的量级数字。
      const digits = (String(offer.amountText ?? '').match(/\d[\d,]*/g) ?? []).filter(
        (d) => d.replace(/,/g, '').length >= 2,
      )
      const flatPage = pageText.replace(/,/g, '')
      const digitsAlive =
        digits.length === 0 ? true : digits.some((d) => flatPage.includes(d.replace(/,/g, '')))
      const missCount = offer.missCount + (!digitsAlive || saidEnded ? 1 : 0)
      if (missCount >= MISS_THRESHOLD) {
        await endOffer(offer.id, now)
        ended++
      } else {
        await db
          .update(freeTokenOffers)
          .set({ missCount, lastCheckedAt: now, lastSeenAt: now, updatedAt: now })
          .where(eq(freeTokenOffers.id, offer.id))
        if (saidEnded) missing++
      }
      continue
    }

    let alive = quoteStillPresent(quote, pageText)
    if (!alive && !saidEnded) {
      // 同一 URL 两次抓回来的正文长度能差一倍（CDN 偶尔给空壳/残页），
      // 这时直接记 miss 就是误杀。再抓一次确认：两次都找不到才算真的没了。
      try {
        const second = readablePageText(await fetchHtmlDirect(offer.verifyUrl))
        alive = quoteStillPresent(quote, second)
        saidEnded = pageSaysEnded(second)
      } catch {
        await db
          .update(freeTokenOffers)
          .set({ lastCheckedAt: now })
          .where(eq(freeTokenOffers.id, offer.id))
        logger.warn('free-token: 巡查二次抓取失败，本轮不判', { offerId: offer.id })
        continue
      }
    }

    // 原话还在就是还在。定价页常出现「活动结束后恢复原价」这类说明，
    // 拿页面别处的结束字眼去推翻一条原话仍在的条目，只会把好条目误杀。
    if (alive) {
      await db
        .update(freeTokenOffers)
        .set({ missCount: 0, lastCheckedAt: now, lastSeenAt: now, updatedAt: now })
        .where(eq(freeTokenOffers.id, offer.id))
      continue
    }

    missing++
    const missCount = offer.missCount + 1

    // 原文明确说结束，直接盖章；否则等到连续第二次再降级
    if (saidEnded && quote === '') {
      await endOffer(offer.id, now)
      ended++
      continue
    }

    if (missCount < MISS_THRESHOLD) {
      await db
        .update(freeTokenOffers)
        .set({ missCount, lastCheckedAt: now, updatedAt: now })
        .where(eq(freeTokenOffers.id, offer.id))
      continue
    }

    // 连续两次对不上：派模型复查一次，判准才结束，判不准退回暂停
    const verdict = await agentRecheck(quote, pageText)
    if (verdict === 'ended' || (saidEnded && verdict !== 'alive')) {
      await endOffer(offer.id, now)
      ended++
    } else {
      await db
        .update(freeTokenOffers)
        .set({ status: 'paused', missCount, lastCheckedAt: now, updatedAt: now })
        .where(eq(freeTokenOffers.id, offer.id))
      paused++
      logger.info('free-token: 原话连续两次丢失，已暂停待人工复核', { offerId: offer.id, verdict })
    }
  }

  logger.info('free-token: 巡查一轮结束', { checked, missing, ended, paused })
  return { checked, missing, ended, paused }
}

/** 到截止时间自动下架并盖章绝版。 */
export async function expireOffersByDeadline(now = new Date()): Promise<number> {
  const due = await db
    .select({ id: freeTokenOffers.id })
    .from(freeTokenOffers)
    .where(
      and(
        or(eq(freeTokenOffers.status, 'active'), eq(freeTokenOffers.status, 'paused')),
        lte(freeTokenOffers.deadline, now),
      ),
    )
    .limit(200)
  for (const row of due) {
    await endOffer(row.id, now)
  }
  if (due.length > 0) logger.info('free-token: 到期下架', { ended: due.length })
  return due.length
}

/** 用户提报走的内置信源 slug：提报本身只是线索，tier 3，单条不构成上架依据。 */
const USER_REPORT_SLUG = 'user-report'

/** 一条提报最多抓几次：临时故障不该立刻驳回，连试三次都打不开才收尾。 */
const MAX_REPORT_ATTEMPTS = 3

/** 确保「用户提报」这条内置信源存在。 */
async function ensureUserReportSource(): Promise<string> {
  const [existing] = await db
    .select({ id: freeTokenSources.id })
    .from(freeTokenSources)
    .where(eq(freeTokenSources.slug, USER_REPORT_SLUG))
    .limit(1)
  if (existing) return existing.id

  const [inserted] = await db
    .insert(freeTokenSources)
    .values({
      name: '用户提报',
      slug: USER_REPORT_SLUG,
      sourceType: 'community',
      url: 'https://aizhs.top/free-ai',
      tier: 3,
      enabled: true,
      fetchIntervalMinutes: 60,
    })
    .onConflictDoNothing({ target: freeTokenSources.slug })
    .returning({ id: freeTokenSources.id })
  if (inserted) return inserted.id

  // 并发插入被唯一索引挡下时回查一次，不要在这里抛错中断整轮
  const [again] = await db
    .select({ id: freeTokenSources.id })
    .from(freeTokenSources)
    .where(eq(freeTokenSources.slug, USER_REPORT_SLUG))
    .limit(1)
  if (!again) throw new Error('无法建立「用户提报」信源')
  return again.id
}

/**
 * 处理用户提报。
 *
 * 提报不绕过任何一关：预筛、七类硬毙、模型判定一个都不少；判成羊毛也要过 promote 的
 * 准入门（官方域名 / 双来源 / 直链官方页）。用户报的是线索，不是结论，不收「人情分」。
 */
export async function processUserReports(
  opts: { limit?: number } = {},
): Promise<{ accepted: number; rejected: number; failed: number }> {
  const rows = await db
    .select()
    .from(freeTokenReports)
    .where(eq(freeTokenReports.status, 'pending'))
    .orderBy(asc(freeTokenReports.createdAt))
    .limit(opts.limit ?? 8)

  if (rows.length === 0) return { accepted: 0, rejected: 0, failed: 0 }

  // 动态导入而不是顶层 import：radar 与 watch 互相依赖（radar 判完要上架、处理提报要判定），
  // 顶层互相 import 会形成初始化环，等真正用到再解析最稳。
  const { judgeCandidate, storeJudgement } = await import('./free-tokens-radar.js')
  const sourceId = await ensureUserReportSource()
  let accepted = 0
  let rejected = 0
  let failed = 0

  for (const report of rows) {
    const now = new Date()
    let html = ''
    let text = ''
    try {
      html = await fetchHtmlDirect(report.url)
      text = readablePageText(html)
    } catch (err) {
      const attempts = report.attemptCount + 1
      const giveUp = attempts >= MAX_REPORT_ATTEMPTS
      await db
        .update(freeTokenReports)
        .set({
          attemptCount: attempts,
          status: giveUp ? 'rejected' : 'pending',
          rejectReason: giveUp
            ? '链接打不开（HTTP 错误或超时），请确认是能公开访问的厂商活动页'
            : null,
          reviewedAt: giveUp ? now : null,
        })
        .where(eq(freeTokenReports.id, report.id))
      if (giveUp) rejected++
      else failed++
      logger.warn('free-token: 提报页面抓取失败', {
        reportId: report.id,
        attempts,
        err: String(err),
      })
      continue
    }

    // 纯前端渲染的页面 SSR 正文几乎是空的，这时给一个明确理由，而不是含糊地说「不是羊毛」：
    // 提报人看到理由才知道下次该报什么链接。
    if (text.trim().length < 40) {
      await db
        .update(freeTokenReports)
        .set({
          status: 'rejected',
          rejectReason: '页面正文几乎为空（多半是纯前端渲染），抓不到活动说明',
          reviewedAt: now,
        })
        .where(eq(freeTokenReports.id, report.id))
      rejected++
      continue
    }

    const title = (html.match(/<title[^>]*>([^<]*)<\/title>/i)?.[1] ?? report.url).trim()
    const rawText = `${report.note ?? ''}\n${text}`.slice(0, 1800).trim()
    // 同一条链接被同一个人或不同的人报多次：hash 相同，天然去重
    const rawHash = hashText(`${sourceId}|${report.url}`)

    const [candidate] = await db
      .insert(freeTokenCandidates)
      .values({
        sourceId,
        sourceUrl: report.url,
        rawTitle: title.slice(0, 500),
        rawText,
        rawHash,
        prefilterHit: false,
        offerCount: 0,
        status: 'pending',
      })
      .onConflictDoNothing({ target: freeTokenCandidates.rawHash })
      .returning()

    if (!candidate) {
      const [existing] = await db
        .select({ id: freeTokenCandidates.id })
        .from(freeTokenCandidates)
        .where(eq(freeTokenCandidates.rawHash, rawHash))
        .limit(1)
      await db
        .update(freeTokenReports)
        .set({
          status: 'accepted',
          candidateId: existing?.id ?? null,
          rejectReason: '这条链接之前已经进过流水线，已并入同一条线索',
          reviewedAt: now,
        })
        .where(eq(freeTokenReports.id, report.id))
      accepted++
      continue
    }

    const pf = prefilter(`${title} ${rawText}`)
    if (!pf.hit) {
      await db
        .update(freeTokenCandidates)
        .set({
          status: 'rejected',
          llmReason: '提报页面里没有出现额度类关键词',
          prefilterTerms: pf.terms.join(',').slice(0, 300),
          processedAt: now,
        })
        .where(eq(freeTokenCandidates.id, candidate.id))
      await db
        .update(freeTokenReports)
        .set({
          status: 'rejected',
          candidateId: candidate.id,
          rejectReason: '页面里没看出免费额度：没有出现免费/赠送/额度这类说法',
          reviewedAt: now,
        })
        .where(eq(freeTokenReports.id, report.id))
      rejected++
      continue
    }

    await db
      .update(freeTokenCandidates)
      .set({
        prefilterHit: true,
        prefilterTerms: pf.terms.join(',').slice(0, 300),
      })
      .where(eq(freeTokenCandidates.id, candidate.id))

    const judged = await judgeCandidate(candidate, '用户提报', report.providerHint)
    await storeJudgement(candidate.id, judged)

    if (judged.verdict === 'wool') {
      await db
        .update(freeTokenReports)
        .set({ status: 'accepted', candidateId: candidate.id, reviewedAt: now })
        .where(eq(freeTokenReports.id, report.id))
      accepted++
    } else if (judged.verdict === 'error') {
      // 模型这次没判出来，不等于不是羊毛：留在待处理，下一轮重判
      await db
        .update(freeTokenReports)
        .set({ status: 'pending', candidateId: candidate.id })
        .where(eq(freeTokenReports.id, report.id))
      failed++
    } else {
      await db
        .update(freeTokenReports)
        .set({
          status: 'rejected',
          candidateId: candidate.id,
          rejectReason: judged.reason ?? '判定不构成可领的免费额度',
          reviewedAt: now,
        })
        .where(eq(freeTokenReports.id, report.id))
      rejected++
    }
  }

  logger.info('free-token: 用户提报处理结束', { accepted, rejected, failed })
  return { accepted, rejected, failed }
}

/** 候选保留 30 天。rejected 的噪音逐小时累积，留着只让待判队列越来越慢，追溯价值有限。 */
const CANDIDATE_KEEP_DAYS = 30

/** 清掉超期的已否候选。published 不删：它要能反查到「这条羊毛是从哪页哪条线索来的」。 */
export async function pruneOldCandidates(now = new Date()): Promise<number> {
  const cutoff = new Date(now.getTime() - CANDIDATE_KEEP_DAYS * 24 * 3600_000)
  const deleted = await db
    .delete(freeTokenCandidates)
    .where(
      and(eq(freeTokenCandidates.status, 'rejected'), lt(freeTokenCandidates.discoveredAt, cutoff)),
    )
    .returning({ id: freeTokenCandidates.id })
  if (deleted.length > 0) logger.info('free-token: 候选清理', { pruned: deleted.length })
  return deleted.length
}

// 同目录：watch.ts 与 probe.mjs 都在 apps/api/src/jobs 下。
const PROBE_PATH = fileURLToPath(new URL('./free-token-claim-probe.mjs', import.meta.url))

/** 配方体检结论。字段与 free-token-claim-probe.mjs 写出的 report.json 一一对应。 */
export interface RecipeProbeSummary {
  at: string
  total: number
  reachable: number
  atLoginWall: number
  inconclusive: number
  unreachable: Array<{ key: string; provider: string; status: number; error: string | null }>
  notAtWall: Array<{ key: string; provider: string; finalUrl: string }>
  inconclusiveList: Array<{ key: string; provider: string; finalUrl: string }>
  reports: Array<Record<string, unknown>>
}

/**
 * 拿真实配方去三家官方入口做一次无账号、无点击、无输入的只读探测。
 *
 * 为什么要定期跑：配方写的是选择器与入口地址，厂商改版一次就全废，而线上表现是
 * 「用户点了、窗口开了、就是点不到」，事后没有任何痕迹。提前体检才能在用户撞上之前发现。
 *
 * 探测本身是独立进程 + 真 Edge 无头，超时或崩掉都不该影响 api，所以这里 spawn 出去、
 * 只读回它写的报告文件。报告缺失一律返回 null，由调用方按「本轮没结论」处理。
 */
export async function runRecipeProbe(
  opts: { timeoutMs?: number } = {},
): Promise<RecipeProbeSummary | null> {
  const timeoutMs = opts.timeoutMs ?? 120_000
  const dir = mkdtempSync(join(tmpdir(), 'ihui-recipe-probe-'))
  const recipesPath = join(dir, 'recipes.json')
  const outPath = join(dir, 'report.json')
  writeFileSync(recipesPath, JSON.stringify(CLAIM_RECIPES), 'utf8')

  try {
    const result = await new Promise<{ code: number | null; stderr: string }>((resolve) => {
      const child = spawn(process.execPath, [PROBE_PATH, recipesPath, outPath], {
        stdio: ['ignore', 'ignore', 'pipe'],
        windowsHide: true,
      })
      let stderr = ''
      child.stderr?.on('data', (chunk: Buffer) => {
        // 只留尾部，probe 正常时 stderr 是空的，异常时这里就是唯一证据。
        stderr = (stderr + chunk.toString()).slice(-4000)
      })
      const timer = setTimeout(() => {
        child.kill('SIGKILL')
        resolve({ code: null, stderr: `${stderr}\n[超时 ${timeoutMs}ms 已强杀]` })
      }, timeoutMs)
      child.on('error', (err) => {
        clearTimeout(timer)
        logger.warn('free-token: 配方探测进程起不来', { err: String(err) })
        resolve({ code: null, stderr: String(err) })
      })
      child.on('close', (code) => {
        clearTimeout(timer)
        resolve({ code: code ?? null, stderr })
      })
    })

    if (!existsSync(outPath)) {
      logger.warn('free-token: 配方探测没写出报告，本轮无结论', {
        exitCode: result.code,
        stderrTail: result.stderr.slice(-1200),
      })
      return null
    }
    const summary = JSON.parse(readFileSync(outPath, 'utf8')) as RecipeProbeSummary
    // 落一份到磁盘：/recipe-health 接口靠它回答「配方还健康吗」。
    // 日志会轮转，磁盘这份不会；写失败只影响可观测性，不影响本轮结论。
    try {
      const root = process.env.IHUI_PROD_ROOT ?? process.cwd()
      const stateDir = join(root, '.tmp')
      mkdirSync(stateDir, { recursive: true })
      writeFileSync(
        join(stateDir, 'free-token-recipe-probe.json'),
        JSON.stringify(summary, null, 2),
        'utf8',
      )
    } catch (err) {
      logger.warn('free-token: 体检结论落盘失败（不影响本轮）', { err: String(err) })
    }
    if (summary.unreachable?.length) {
      logger.warn('free-token: 配方入口不可达', {
        list: summary.unreachable.map((r) => `${r.provider}(status=${r.status})`).join(','),
      })
    } else if (summary.notAtWall?.length) {
      logger.warn('free-token: 有配方没停在登录墙，可能已改版', {
        list: summary.notAtWall.map((r) => r.provider).join(','),
      })
    } else {
      logger.info('free-token: 配方体检通过', {
        total: summary.total,
        atLoginWall: summary.atLoginWall,
        inconclusive: summary.inconclusive,
      })
    }
    return summary
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
}

/** 跑一整轮维护：先上架，再巡查，处理到期，清超期候选，最后体检代领配方。 */
export async function runFreeTokenWatch(): Promise<{
  promote: { published: number; skipped: number; merged: number }
  reports: { accepted: number; rejected: number; failed: number }
  check: { checked: number; missing: number; ended: number; paused: number }
  expired: number
  pruned: number
  recipeProbe: RecipeProbeSummary | null
}> {
  // 顺序：先把用户提报处理成候选，再上架——提报的线索在同一轮就能走完判定与上架。
  const reports = await processUserReports()
  const promote = await promoteWoolCandidates()
  const check = await checkOfferQuotes()
  const expired = await expireOffersByDeadline()
  const pruned = await pruneOldCandidates()
  // 配方体检放最后：它是三家真站点的无账号只读探测，慢且可失败，绝不能影响前面的上架与巡查。
  let recipeProbe: RecipeProbeSummary | null = null
  try {
    recipeProbe = await runRecipeProbe()
  } catch (err) {
    logger.warn('free-token: 配方探测异常，本轮跳过', { err: String(err) })
  }
  return { promote, reports, check, expired, pruned, recipeProbe }
}

/** 每天 09:05 与 21:05 各一次。 */
let watchTask: ScheduledTask | null = null

export function startFreeTokenWatchScheduler(): ScheduledTask | null {
  if (process.env.ENABLE_FREE_TOKEN_WATCH === 'false') {
    logger.info('free-token: 巡查已通过 ENABLE_FREE_TOKEN_WATCH=false 禁用')
    return null
  }
  if (watchTask) return watchTask
  watchTask = cron.schedule('5 9,21 * * *', () => {
    void runFreeTokenWatch().catch((err) => {
      logger.error('free-token: 维护轮次异常', { err: String(err) })
    })
  })
  logger.info('free-token: 巡查已启动（每天 09:05 / 21:05）')
  return watchTask
}

export function stopFreeTokenWatchScheduler(): void {
  if (watchTask) {
    watchTask.stop()
    watchTask = null
  }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
