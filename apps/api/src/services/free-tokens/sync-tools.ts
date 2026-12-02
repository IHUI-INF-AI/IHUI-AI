// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 免费额度雷达 → AIGC 工具库 同源同步（2026-12-03 立）。
 *
 * 用户口径：「雷达里有的产品，AI 工具推荐/排行里也要看得到，两套数据共用」。
 * 落法不是再维护一份工具清单，而是以雷达（free_token_offers，实测抓来的活数据）
 * 为唯一数据源，按厂商聚合派生工具库行：
 *
 *   - 已有人工行（source='manual'）→ 只补空字段，绝不覆盖手写的评测/优缺点；
 *   - 雷达派生行（source='free-token-sync'）→ 按最新额度整行刷新；
 *   - 雷达里查不到的老派生行 → 不删，标 offline（活动全下架不代表产品不存在）。
 *
 * 幂等键是 source_ref（normalizeProvider 之后的小写 provider）：改显示名不会多出一行。
 */
import { and, eq, inArray, sql } from 'drizzle-orm'
import { aigcToolDetail, freeTokenOffers } from '@ihui/database'
import { db } from '../../db/index.js'
import { logger } from '../../utils/logger.js'
import { normalizeProvider } from './rules.js'

/** 工具库页面认的产品品类（page.tsx 的 ToolCategory）。 */
export type ToolCategory = 'text' | 'image' | 'video' | 'audio' | 'code' | 'agent' | '3d'

/**
 * 厂商品类推断：先命中 code / video / audio 这类强特征，再退 text。
 * 顺序有意为之——codebuddy 含 buddy，不能先被 agent 截走；
 * 可灵/即梦是字节的视频/图像产品，不能被「Kling AI」里的 AI 带回 text。
 */
const CATEGORY_RULES: readonly { re: RegExp; category: ToolCategory }[] = [
  // 编程 / IDE / 代码助手
  {
    re: /trae|windsurf|cursor|zed|codeium|lingma|灵码|comate|codebuddy|tabnine|vscode|vs code|jetbrains|replit|github|copilot|qoder|kiro|cline|sourcegraph|编程|代码/i,
    category: 'code',
  },
  // 视频
  { re: /runway|kling|可灵|sora|pika|video|视频|剪映|capcut|heygen|synthesia/i, category: 'video' },
  // 音频 / 语音
  {
    re: /elevenlabs|assemblyai|deepgram|whisper|otter|fireflies|fathom|audio|voice|语音|音频|转写|会议记录/i,
    category: 'audio',
  },
  // 图像 / 设计
  {
    re: /jimeng|即梦|midjourney|canva|可画|figma|adobe|firefly|replicate|图像|image|draw|设计|稿定/i,
    category: 'image',
  },
  // 3D
  { re: /\b3d\b|three\.?js|tripo|meshy/i, category: '3d' },
  // 办公 / 智能体工作台
  {
    re: /workbuddy|notion|slack|zoom|wps|microsoft 365|office|grammarly|飞书|钉钉|腾讯文档|石墨|语雀|办公|文档协作/i,
    category: 'agent',
  },
]

/** 按名字与主页推断品类，认不出按 text（对话类）处理。 */
export function inferProductCategory(name: string, url: string | null): ToolCategory {
  const text = `${name} ${url ?? ''}`
  for (const rule of CATEGORY_RULES) {
    if (rule.re.test(text)) return rule.category
  }
  return 'text'
}

/** 额度文案里第一个数字（「2300 积分」→ 2300）。用于同厂商多条额度时排先后。 */
function amountNumber(amountText: string | null): number {
  const m = (amountText ?? '').match(/\d[\d,]*(?:\.\d+)?/)
  if (!m) return 0
  const n = Number(m[0].replace(/,/g, ''))
  return Number.isFinite(n) ? n : 0
}

/** 一条 offer 的展示摘要：额度 + 节奏。 */
function offerSummary(amountText: string | null, cadence: string, category: string): string {
  const amt = (amountText ?? '').trim()
  if (amt && amt !== '免费版') return amt
  if (category === 'newcomer') return '新用户赠送'
  if (category === 'limited_free') return '限时免费'
  if (cadence === 'daily') return '每日免费额度'
  if (cadence === 'monthly') return '每月免费额度'
  return '免费版'
}

/**
 * 确定性评分：用户看排行榜第一眼要能分辨「哪家给得多」。
 * 不引入随机、不引入点赞（工具库没有真实互动数据），只按雷达能证实的事实打分：
 * 有明确金额/额度数字 > 只有定性「免费版」；多档活动 > 单档；新人礼额外加成。
 */
export function scoreTool(input: {
  amountCents: number
  offerCount: number
  hasNewcomer: boolean
  hasPricedAmount: boolean
}): number {
  let score = 3.6
  if (input.hasPricedAmount) score += 0.3
  if (input.amountCents > 0) score += 0.2
  if (input.hasNewcomer) score += 0.2
  score += Math.min(0.6, Math.max(0, input.offerCount - 1) * 0.2)
  return Math.round(Math.min(5, score) * 10) / 10
}

export interface SyncToolsResult {
  /** 新建的派生行数 */
  created: number
  /** 刷新的派生行数 */
  updated: number
  /** 只补了空字段的人工行数 */
  patched: number
  /** 雷达里已经没有、被标 offline 的派生行数 */
  offlined: number
  /** 参与聚合的厂商数 */
  providers: number
}

/**
 * 把在架额度聚合成工具库行。
 *
 * @param opts.limit 单轮最多处理多少个厂商（默认不限；手动触发全量）
 */
export async function syncOffersToToolLibrary(
  opts: { limit?: number } = {},
): Promise<SyncToolsResult> {
  const offers = await db
    .select({
      provider: freeTokenOffers.provider,
      title: freeTokenOffers.title,
      category: freeTokenOffers.category,
      cadence: freeTokenOffers.cadence,
      amountText: freeTokenOffers.amountText,
      amountCents: freeTokenOffers.amountCents,
      verifyUrl: freeTokenOffers.verifyUrl,
      claimUrl: freeTokenOffers.claimUrl,
      verifyStatus: freeTokenOffers.verifyStatus,
      status: freeTokenOffers.status,
    })
    .from(freeTokenOffers)
    // 2026-12-03：不再按核实等级过滤。
    // 原先排除 unverified，结果「刚上架还没跑巡查」的条目（几乎都是 unverified）
    // 会被同步逻辑判成「雷达里已经没有了」并整行下线 —— WorkBuddy 就这样上架即消失。
    // 核实等级是展示层的标签，不是「这条活动存不存在」的判据；下线只看 status。
    .where(eq(freeTokenOffers.status, 'active'))

  // 按归一后的厂商名分组
  const groups = new Map<string, typeof offers>()
  for (const offer of offers) {
    const key = normalizeProvider(offer.provider).toLowerCase()
    if (!key) continue
    const list = groups.get(key) ?? []
    list.push(offer)
    groups.set(key, list)
  }

  // 一次性拿全部派生行与人工行，避免逐条回查
  const existing = await db
    .select({
      id: aigcToolDetail.id,
      name: aigcToolDetail.name,
      source: aigcToolDetail.source,
      sourceRef: aigcToolDetail.sourceRef,
      freeTier: aigcToolDetail.freeTier,
      url: aigcToolDetail.url,
      description: aigcToolDetail.description,
      pricingModel: aigcToolDetail.pricingModel,
      category: aigcToolDetail.category,
      rating: aigcToolDetail.rating,
    })
    .from(aigcToolDetail)

  const manualByRef = new Map<string, (typeof existing)[number]>()
  const syncedByRef = new Map<string, (typeof existing)[number]>()
  for (const row of existing) {
    const ref = (row.sourceRef ?? '').toLowerCase()
    if (!ref) continue
    if (row.source === 'free-token-sync') syncedByRef.set(ref, row)
    else manualByRef.set(ref, row)
  }

  const keys = [...groups.keys()].slice(0, opts.limit ?? Number.POSITIVE_INFINITY)
  let created = 0
  let updated = 0
  let patched = 0
  const handledRefs = new Set<string>()

  for (const ref of keys) {
    const list = groups.get(ref)!
    handledRefs.add(ref)
    const displayName = pickDisplayName(list.map((o) => o.provider))
    const topAmount = [...list].sort((a, b) => b.amountCents - a.amountCents)[0]
    const url =
      list.find((o) => o.verifyUrl)?.verifyUrl ?? list.find((o) => o.claimUrl)?.claimUrl ?? null
    const hasNewcomer = list.some((o) => o.category === 'newcomer')
    const hasPricedAmount = list.some(
      (o) => (o.amountText ?? '').trim() && o.amountText !== '免费版',
    )
    // 摘要按「值钱程度」排，不按入库顺序：WorkBuddy 有几条 500 分的小额，
    // 不排序就会把「绑定企微 +500」写在最前面，而 2300 的首登礼反而看不见。
    const ranked = [...list].sort((a, b) => {
      const byAmount = b.amountCents - a.amountCents
      if (byAmount !== 0) return byAmount
      // 积分类额度折算不成钱（amountCents=0），直接比数字：
      // 2300 分的首登礼必须排在 +500 的绑定奖励前面。
      const byNumber = amountNumber(b.amountText) - amountNumber(a.amountText)
      if (byNumber !== 0) return byNumber
      // 数字也一样时，新人礼优先于长期小额
      const rank = (cat: string) => (cat === 'newcomer' ? 2 : cat === 'limited_free' ? 1 : 0)
      return rank(b.category) - rank(a.category)
    })
    const freeTier = ranked
      .slice(0, 3)
      .map((o) => offerSummary(o.amountText, o.cadence, o.category))
      .join('；')
      .slice(0, 100)
    const category = inferProductCategory(displayName, url)
    const rating = scoreTool({
      amountCents: topAmount?.amountCents ?? 0,
      offerCount: list.length,
      hasNewcomer,
      hasPricedAmount,
    })
    const description = `提供 ${list.length} 项免费额度：${ranked
      .slice(0, 3)
      .map((o) => offerSummary(o.amountText, o.cadence, o.category))
      .join('、')}`.slice(0, 500)

    const synced = syncedByRef.get(ref)
    if (synced) {
      await db
        .update(aigcToolDetail)
        .set({
          name: displayName.slice(0, 100),
          category,
          provider: displayName.slice(0, 200),
          url: url?.slice(0, 500) ?? null,
          description,
          freeTier,
          pricingModel: 'freemium',
          rating,
          userCount: `${list.length} 项免费额度`.slice(0, 100),
          sourceRef: ref,
          // 2026-12-03：雷达里重新出现就复活这一行。
          // 下线的行按纪律不物理删，只标 deletedAt；原来更新时不复位，
          // 一旦被误下线（旧过滤条件排除了 unverified）就再也回不来。
          deletedAt: null,
          updatedAt: new Date(),
        })
        .where(eq(aigcToolDetail.id, synced.id))
      updated++
      continue
    }

    const manual = manualByRef.get(ref)
    if (manual) {
      // 人工行：只补空字段，绝不覆盖手写内容
      const patch: Record<string, unknown> = {
        sourceRef: ref,
        deletedAt: null,
        updatedAt: new Date(),
      }
      let touched = false
      if (!manual.freeTier?.trim()) {
        patch.freeTier = freeTier
        touched = true
      }
      if (!manual.url?.trim() && url) {
        patch.url = url.slice(0, 500)
        touched = true
      }
      if (!manual.pricingModel?.trim()) {
        patch.pricingModel = 'freemium'
        touched = true
      }
      if (!manual.category?.trim() || manual.category === 'other') {
        patch.category = category
        touched = true
      }
      if (manual.rating === null || manual.rating === undefined) {
        patch.rating = rating
        touched = true
      }
      await db.update(aigcToolDetail).set(patch).where(eq(aigcToolDetail.id, manual.id))
      if (touched) patched++
      continue
    }

    await db.insert(aigcToolDetail).values({
      name: displayName.slice(0, 100),
      category,
      provider: displayName.slice(0, 200),
      url: url?.slice(0, 500) ?? null,
      description,
      freeTier,
      pricingModel: 'freemium',
      rating,
      userCount: `${list.length} 项免费额度`.slice(0, 100),
      source: 'free-token-sync',
      sourceRef: ref,
    })
    created++
  }

  // 雷达里已经一条都不剩的派生行：标下线，不物理删（产品还在，只是没免费活动了）
  const staleRefs = [...syncedByRef.keys()].filter((ref) => !handledRefs.has(ref))
  let offlined = 0
  if (staleRefs.length > 0) {
    const rows = await db
      .update(aigcToolDetail)
      .set({ deletedAt: new Date(), updatedAt: new Date() })
      .where(
        and(
          eq(aigcToolDetail.source, 'free-token-sync'),
          inArray(aigcToolDetail.sourceRef, staleRefs),
          sql`${aigcToolDetail.deletedAt} is null`,
        ),
      )
      .returning({ id: aigcToolDetail.id })
    offlined = rows.length
  }

  const result: SyncToolsResult = { created, updated, patched, offlined, providers: keys.length }
  logger.info('free-token: 工具库同源同步完成', result)
  return result
}

/** 同一厂商在雷达里可能有几种写法，取最长的那条（信息最全，通常是官方全名）。 */
function pickDisplayName(names: string[]): string {
  return [...names].sort((a, b) => b.length - a.length)[0] ?? names[0] ?? ''
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
