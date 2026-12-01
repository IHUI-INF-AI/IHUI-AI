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
import { and, asc, eq, lt, lte, or, sql } from 'drizzle-orm'

import {
  freeTokenCandidates,
  freeTokenCards,
  freeTokenOffers,
  freeTokenSources,
} from '@ihui/database'

import { db } from '../db/index.js'
import { logger } from '../utils/logger.js'
import { aiServiceSystemFetch } from '../utils/ai-service-fetch.js'
import { fetchHtmlDirect, readablePageText } from '../services/free-tokens/http.js'
import {
  amountKey,
  baseLevelFor,
  hashText,
  normalizeText,
  offerSlug,
  parseAmountCny,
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
  const sentences = pageText
    .split(/[。！？!?\n]/)
    .map((s) => s.trim())
    .filter((s) => s.length >= 10 && s.length <= 120)
  const nums = (amountText ?? '').match(/\d+(?:\.\d+)?/g) ?? []
  for (const n of nums) {
    const pattern = new RegExp(`(?<![\\d.])${n.replace(/\./g, '\\.')}(?![\\d.])`)
    const hit = sentences.find((s) => pattern.test(s))
    if (hit) return hit
  }
  const unit = /(tokens?|token|积分|额度|元|美元|\$)/i
  const free = /(免费|赠送|白拿|领)/
  const semantic = sentences.find((s) => unit.test(s) && free.test(s))
  return semantic ?? null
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

  for (const candidate of pending) {
    const src = candidate.sourceId ? sourceById.get(candidate.sourceId) : undefined
    if (!src || src.tier !== 1) {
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

    // 抓一次页面，供这批条目共用原话快照
    let pageText = ''
    let fetchOk = false
    try {
      pageText = readablePageText(await fetchHtmlDirect(candidate.sourceUrl))
      fetchOk = true
    } catch (err) {
      logger.warn('free-token: 上架时抓取原话失败，退回模型摘录', {
        candidateId: candidate.id,
        err: String(err),
      })
    }

    for (const offer of wool) {
      const amount = parseAmountCny(offer.amountText ?? '', offer.amountBasis)
      // 去重键用额度指纹：模型对同一个活动每次措辞都不同，拿标题当键会把它繁殖成多行。
      const slug = offerSlug(offer.provider, offer.cadence, amountKey(offer.amountText) ?? offer.title)
      if (knownSlugs.has(slug)) merged++
      else knownSlugs.add(slug)
      // 抓不到页面时不拿模型摘录顶替：页面标注的是「官方原话」，就必须真的来自官方页。
      // 模型复述再像也是二手转述，被用户抓到一次，整个入口的可信度就没了。
      const quote = fetchOk ? pickQuoteFromPage(pageText, offer.amountText) : null
      const verifyStatus =
        fetchOk && quote && pageText && quoteStillPresent(quote, pageText)
          ? 'verified'
          : 'unverified'
      const now = new Date()

      await db
        .insert(freeTokenOffers)
        .values({
          slug,
          provider: offer.provider.slice(0, 120),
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
          claimMode: 'web',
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
            amountText: offer.amountText,
            amountCents: amount.cents,
            amountBasis: amount.basis ?? offer.amountBasis,
            howToClaim: offer.howToClaim ?? '按厂商页面说明领取',
            whereUsable: offer.whereUsable,
            threshold: offer.threshold,
            deadline: offer.deadline ? new Date(`${offer.deadline}T15:59:59Z`) : null,
            verifyUrl: candidate.sourceUrl,
            claimUrl: offer.claimUrl ?? candidate.sourceUrl,
            // 只有这次真抓到原话才覆盖。抓取失败或抽不到对应句子时把旧原话写成空，
            // 巡查就失去唯一判据，下一次页面出现「活动结束」字样便把好条目误杀。
            ...(quote
              ? { quoteSnapshot: quote, quoteHash: hashText(quote), verifyStatus }
              : {}),
            baseLevel: baseLevelFor(offer.cadence, amount.cents),
            lastSeenAt: now,
            missCount: 0,
            updatedAt: now,
          },
        })
      published++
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
      // 上架时没抓到原话，就没有可比对的判据。页面出现「活动结束」字眼也只记一次存疑，
      // 攒到阈值才下架：定价页常年挂着「活动结束后恢复原价」这类说明，一次就盖章等于误杀。
      const missCount = offer.missCount + (saidEnded ? 1 : 0)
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

/** 候选保留 30 天。rejected 的噪音逐小时累积，留着只让待判队列越来越慢，追溯价值有限。 */
const CANDIDATE_KEEP_DAYS = 30

/** 清掉超期的已否候选。published 不删：它要能反查到「这条羊毛是从哪页哪条线索来的」。 */
export async function pruneOldCandidates(now = new Date()): Promise<number> {
  const cutoff = new Date(now.getTime() - CANDIDATE_KEEP_DAYS * 24 * 3600_000)
  const deleted = await db
    .delete(freeTokenCandidates)
    .where(
      and(
        eq(freeTokenCandidates.status, 'rejected'),
        lt(freeTokenCandidates.discoveredAt, cutoff),
      ),
    )
    .returning({ id: freeTokenCandidates.id })
  if (deleted.length > 0) logger.info('free-token: 候选清理', { pruned: deleted.length })
  return deleted.length
}

/** 跑一整轮维护：先上架，再巡查，处理到期，最后清超期候选。 */
export async function runFreeTokenWatch(): Promise<{
  promote: { published: number; skipped: number; merged: number }
  check: { checked: number; missing: number; ended: number; paused: number }
  expired: number
  pruned: number
}> {
  const promote = await promoteWoolCandidates()
  const check = await checkOfferQuotes()
  const expired = await expireOffersByDeadline()
  const pruned = await pruneOldCandidates()
  return { promote, check, expired, pruned }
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
