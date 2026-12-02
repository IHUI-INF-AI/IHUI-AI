// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 免费额度雷达 —— 确定性判定器（2026-12-03 立）。
 *
 * 为什么需要它：判定原本只有一条腿 —— 把正文喂给 ai-service 的 /api/llm/complete。
 * 模型不通（没配 key、服务 5xx、超时）时 judgeCandidate 返回 'error'，候选就停在
 * pending 永远不前进；整条雷达看起来每小时都在跑，实际一条都上不了架。
 *
 * 这一层用规则做同一件事：找含「免费/赠送/试用」的句子 → 抽额度数字 → 判刷新节奏
 * 与活动类型 → 产出与模型同构的 offer。规则判不准的一律 not_wool 或交给下一轮，
 * 绝不编造原话（quote 必须是从正文原样切出来的子串）。
 *
 * 与模型判定的关系：模型可用时以模型为准，模型失败才降级到这里；两者都过
 * applyRuleGate（硬毙规则 + 老模型判定），口径不分叉。
 */
import type { Cadence, Category } from './rules.js'

/** 与 jobs/free-tokens-radar.ts 的 JudgedOffer 字段完全一致（结构化类型兼容）。 */
export interface RuleJudgedOffer {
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

export interface FallbackJudgeInput {
  /** 厂商显示名，优先 vendorName，回退信源名。 */
  vendorName: string | null
  sourceName: string
  sourceUrl: string
  title: string
  text: string
  /** tier=1 官方源可放宽到 3 条；2/3 级只取 1 条，避免二手页面刷屏。 */
  tier: 1 | 2 | 3
}

/**
 * 严档「免费」：必须明确不要钱。
 *
 * 2026-12-03：原先用宽词表（含「积分」）做候选过滤，结果「会员签到多得 3000 积分」
 * 这种只提积分、没有免费承诺的句子被当成免费额度上架；收紧到 0 元 / 免费 / 赠送 / 试用。
 * 窄词表漏掉的场景由 markdownFreeLines 的「免费小节作用域」补位。
 */
const FREE_ONLY_RE = /免费|free|¥\s*0|￥\s*0|\$\s*0|0\s*元|赠送|白拿|试用|trial/i
/** 额度单位。 */
const AMOUNT_UNIT_RE = /积分|credits?|tokens?|token|元|美元|￥|¥|\$/i
/** 页面里明显是「已结束」的说法，直接不判羊毛。 */
const ENDED_RE = /活动已结束|已结束|已下线|已过期|停止发放/

/**
 * 「这是付费套餐在介绍自己，不是免费额度」（2026-12-03 立）。
 *
 * Trae 定价页的会员卡写着「会员 Lite 首月优惠 低至¥39/月 … 包含免费版功能与积分，
 * 以及 2,000 积分/月」——含「免费」二字，但说的是付费档比免费档多了什么。
 * 不拦掉就会上架「Trae 2,000 积分」这种用户实际要掏 39 块才能拿到的条目。
 */
const PAID_TIER_RE =
  /首月优惠|立即升级|升级会员|会员\s*(lite|pro|plus|ultra|max)|会员\s*(签到|权益|专享|额外|折扣)|低至\s*[¥￥$]|[¥￥]\s*\d+\s*\/\s*月|包月|订阅价|按年计费/i

/**
 * 套餐卡的分界点（2026-12-03 立）。Trae 定价页把每张卡拆成十几个短行：
 * 「免费 Free」「¥0」「每月 500 积分」「所有功能均可免费使用」…单行只有 2–14 字，
 * 短到进不了任何句子候选。必须按卡名把短行接回去，才能读到「免费 ¥0 每月 500 积分」。
 * 判界用不带 g 的版本，`test` 才不会因为 lastIndex 漂移。
 */
const TIER_BLOCK_SPLIT_RE = /会员\s*(?:lite|pro\+?|plus|ultra|max|专业版|标准版|团队版|旗舰版)/i

/**
 * 行级套餐分块：把连续短行合成「一张卡」，遇到会员卡名就开新块。
 * 返回的块内部用单个空格连接，仍然是原文顺序，可被引用校验。
 */
function mergeTierBlocks(text: string): string[] {
  const blocks: string[] = []
  let cur: string[] = []
  const flush = () => {
    // 卡头上方常挂着导航行（「个人方案与定价」「企业版选型与咨询，前往火山引擎 ↗」），
    // 从第一个「含免费词或数字」的行起算，避免引用里带一串站点导航
    let from = 0
    while (from < cur.length && !FREE_ONLY_RE.test(cur[from]!) && !/\d/.test(cur[from]!)) from++
    const s = cur.slice(from).join(' ').replace(/\s+/g, ' ').trim()
    if (s.length >= 6) blocks.push(s)
    cur = []
  }
  for (const raw of text.split('\n')) {
    const line = raw.replace(/[ \t\u3000]+/g, ' ').trim()
    if (!line) continue
    if (TIER_BLOCK_SPLIT_RE.test(line)) {
      flush()
      cur.push(line)
      continue
    }
    cur.push(line)
  }
  flush()
  return blocks
}

/** 单页最多产出的 offer 条数。 */
const MAX_OFFERS = 3

/**
 * 句子切分：先按行切，再按中英文标点切。
 *
 * 2026-12-03 修：原来先 `.replace(/\s+/g,' ')` 压掉换行，导致
 * ① 定价页三张套餐卡连成一整串，滑窗跨卡把「会员 39 元」混进「免费 ¥0」那句；
 * ② llms.txt 的 bullet 列表粘成一段。行是页面天然的语义边界，不能先抹掉。
 */
function splitSentences(text: string): string[] {
  const out: string[] = []
  for (const line of text.split('\n')) {
    const flat = line.replace(/[ \t\u3000]+/g, ' ').trim()
    if (!flat) continue
    for (const piece of flat.split(/(?<=[。！？!?；;])/)) {
      const s = piece.trim()
      if (s.length >= 8) out.push(s)
    }
  }
  return out
}

/** 页面结构噪音：markdown 标题/引用/表格/链接行，不是「额度说明」。 */
const STRUCTURE_NOISE_RE = /^(#{1,6}\s|>\s|\|)|https?:\/\//i

/**
 * 超长文本按关键词滑窗切句（2026-12-03 立）。
 *
 * 为什么需要：中文定价页的卡片文字没有句末标点，`text()` 之后是
 * 「…免费 Free ¥0每月 500 积分所有功能均可免费使用支持 2 个云端任务…」一整串几百字，
 * 按标点切只有一句、长度超出上限被整句丢弃 —— Trae 明明写着免费却判成「没有免费」。
 * 这里以免费/额度关键词为锚点，向前后各取一段，边界尽量落在空格与标点上。
 */
function sliceAroundKeywords(text: string, maxLen = 90): string[] {
  const anchors: number[] = []
  const re = /免费|free|赠送|试用|trial|积分|credits?/gi
  let m: RegExpExecArray | null
  while ((m = re.exec(text)) !== null) {
    anchors.push(m.index)
    if (anchors.length >= 40) break
  }
  const out: string[] = []
  const seen = new Set<string>()
  for (const at of anchors) {
    let start = Math.max(0, at - 30)
    let end = Math.min(text.length, at + maxLen - 30)
    // 边界尽量贴合已有的分隔符，避免半截词
    const leftSpace = text.lastIndexOf(' ', start)
    if (leftSpace >= 0 && at - leftSpace < 40) start = leftSpace + 1
    const rightSpace = text.indexOf(' ', end)
    if (rightSpace >= 0 && rightSpace - end < 30) end = rightSpace
    const piece = text.slice(start, end).trim()
    if (piece.length < 10) continue
    const key = piece.slice(0, 40)
    if (seen.has(key)) continue
    seen.add(key)
    out.push(piece)
  }
  return out
}

/**
 * Markdown 小节的免费政策（2026-12-03 立）。
 *
 * WorkBuddy 的 llms.txt 是典型形态：小节标题「## 免费额度政策」含「免费」，
 * 下面的每条 bullet（「新用户首登：2300 积分（90 天有效）」）本身一个「免费」字都没有。
 * 只看单句永远抓不到，必须把小节标题的作用域传下去。
 */
function markdownFreeLines(text: string): string[] {
  const lines = text.split('\n')
  const out: string[] = []
  let inFreeSection = false
  for (const raw of lines) {
    const line = raw.trim()
    if (!line) continue
    if (/^#{1,6}\s/.test(line)) {
      inFreeSection = /免费|赠送|额度|试用|福利|优惠/.test(line)
      continue
    }
    if (!inFreeSection) continue
    const cleaned = line
      .replace(/^[-*+]\s*/, '')
      .replace(/\*\*/g, '')
      .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
      .trim()
    if (cleaned.length >= 6 && cleaned.length <= 200 && /\d/.test(cleaned)) out.push(cleaned)
  }
  return out
}

/** 从句子抽额度说法，抽不到返回 null。 */
export function extractAmountText(sentence: string): string | null {
  const s = sentence.replace(/\s+/g, ' ')
  // 1) 积分 / credits（WorkBuddy、Trae、即梦这类都按积分发）
  const credits = s.match(/(\d[\d,]*(?:\.\d+)?)\s*(万)?\s*(积分|credits?)/i)
  if (credits) {
    const unit = /credits?/i.test(credits[3] ?? '') ? 'credits' : '积分'
    return `${credits[1]}${credits[2] ?? ''} ${unit}`
  }
  // 2) token（API 厂商惯用）
  const tokens = s.match(/(\d[\d,]*(?:\.\d+)?)\s*(万|百万|M|K)?\s*(tokens?)/i)
  if (tokens) {
    const num = /K$/i.test(tokens[2] ?? '')
      ? `${tokens[1]}K`
      : tokens[2]
        ? `${tokens[1]}${tokens[2]}`
        : tokens[1]
    return `${num} tokens`
  }
  // 3) 钱（代金券 / 赠金 / 试用余额）
  const money = s.match(
    /(?:[$¥￥]\s*(\d[\d,]*(?:\.\d+)?))|(?:(\d[\d,]*(?:\.\d+)?)\s*(元|美元|人民币))/,
  )
  if (money) {
    if (money[1]) return `$${money[1]}`
    return `${money[2]}${money[3] ?? '元'}`
  }
  // 4) 只要有「免费版」这种定性说法也认，额度标不出金额就按 0 记
  if (/免费版|免费使用|永久免费|长期免费|免费提供/.test(s)) return '免费版'
  return null
}

/**
 * 判刷新节奏：只看这句自己写了什么。
 * 2026-12-03 收窄：此前会把整页文本拼进来兜底，结果「新用户首登 2300 积分」
 * 被同页「每日签到」带成 daily —— 一条一次性新人礼被当成每天能领。
 */
export function inferCadence(sentence: string): Cadence {
  // 「会员签到多得 3000 积分」是付费权益的一部分，不能把整页判成每天可领
  const signIn = /签到/.test(sentence) && !/会员.{0,3}签到|签到.{0,6}多得/.test(sentence)
  if (/(每日|每天)/.test(sentence) || signIn) return 'daily'
  if (/(每周|每星期)/.test(sentence)) return 'weekly'
  if (/(每月|按月发放|月发放|每月 1 号)/.test(sentence)) return 'monthly'
  return 'once'
}

/** 判活动类型：句子自己的特征优先，整页只做「长期免费」兜底。 */
export function inferCategory(sentence: string, pageText: string): Category {
  if (/(新用户|新人|新手|首登|首次登录|注册送|首充|首单)/.test(sentence)) return 'newcomer'
  if (/(限时|截止|活动期间|限时免费|限时活动)/.test(sentence)) return 'limited_free'
  if (/(免费版|永久免费|长期免费|一直免费|长期有效)/.test(sentence)) return 'long_free'
  if (/(每周|每周|每日|每天|签到|每月)/.test(sentence)) return 'long_free'
  if (/(免费版|永久免费|长期免费)/.test(pageText)) return 'long_free'
  return 'other'
}

/**
 * 摘原话：必须是从正文原样切出来的连续子串。
 * 优先「含免费词 + 带数字 + 带额度单位」的短句（12–200 字）。
 */
export function pickQuote(text: string): string | null {
  const sentences = collectCandidateSentences(text)
  if (sentences.length === 0) return null
  const scored = sentences
    .map((s) => {
      let score = 0
      if (AMOUNT_UNIT_RE.test(s)) score += 4
      if (/\d/.test(s)) score += 3
      if (/(新用户|首登|注册|签到|每月|每日|限时)/.test(s)) score += 2
      // 越短越像「额度说明」，越长越像营销段
      if (s.length <= 60) score += 1
      return { s, score }
    })
    .sort((a, b) => b.score - a.score)
  return scored[0]!.s
}

/** 从正文里摘出所有值得上架的额度句（按分数排序、去重、限量）。 */
export function pickOfferSentences(text: string): string[] {
  const sentences = collectCandidateSentences(text)
  const withAmount = sentences.filter((s) => extractAmountText(s) !== null)
  const pool = withAmount.length > 0 ? withAmount : sentences
  const scored = pool
    .map((s) => {
      let score = 0
      if (/\d/.test(s)) score += 5
      if (AMOUNT_UNIT_RE.test(s)) score += 3
      if (/(新用户|首登|注册|签到)/.test(s)) score += 2
      if (/(限时|截止)/.test(s)) score += 2
      return { s, score }
    })
    .sort((a, b) => b.score - a.score)
  const out: string[] = []
  const seenAmount = new Set<string>()
  for (const { s } of scored) {
    const amount = extractAmountText(s) ?? ''
    // 同一额度说法只要一句（「注册送 2300 积分」出现两次是页面重复，不是两个活动）
    const key = `${amount}|${inferCadence(s)}`
    if (seenAmount.has(key)) continue
    seenAmount.add(key)
    out.push(s)
    if (out.length >= MAX_OFFERS) break
  }
  return out
}

/**
 * 候选句全集：正常句 + Markdown 免费小节条目 + 超长串的滑窗切片。
 * 三路合并后统一过滤「结构噪音」与超长句，保证 quote 始终是原文子串。
 */
function collectCandidateSentences(text: string): string[] {
  // 普通句必须自带「不要钱」的证据 + 具体数字，否则「2,000 积分/月」「包含免费版功能与积分，以及」
  // 这类付费卡碎片会被当成额度句
  const plain = splitSentences(text).filter(
    (s) =>
      s.length >= 10 &&
      s.length <= 200 &&
      !STRUCTURE_NOISE_RE.test(s) &&
      FREE_ONLY_RE.test(s) &&
      /\d/.test(s),
  )
  const mdLines = markdownFreeLines(text).filter((s) => !STRUCTURE_NOISE_RE.test(s))
  // 定价页专用：短行先接成套餐卡，再判这块是不是「免费档」
  const windows: string[] = []
  for (const block of mergeTierBlocks(text)) {
    if (PAID_TIER_RE.test(block)) continue
    if (!FREE_ONLY_RE.test(block)) continue
    // 没有数字的块摘不出额度（「包含免费版功能与积分，以及」就是付费卡被切剩下的半句）
    if (!/\d/.test(block)) continue
    if (STRUCTURE_NOISE_RE.test(block)) continue
    if (block.length <= 200) {
      windows.push(block)
      continue
    }
    for (const piece of sliceAroundKeywords(block)) {
      if (FREE_ONLY_RE.test(piece) && !STRUCTURE_NOISE_RE.test(piece)) windows.push(piece)
    }
  }
  const all = [...mdLines, ...plain, ...windows]
  const seen = new Set<string>()
  const out: string[] = []
  for (const s of all) {
    const key = s.replace(/\s+/g, '').slice(0, 30)
    if (seen.has(key)) continue
    seen.add(key)
    out.push(s)
  }
  return out
}

/**
 * 只讲折扣、不讲额度的句子（2026-12-03 立）。
 *
 * 「模型折扣：Seed 2.1 模型 2.5 折、Deepseek-V4.1 模型闲时 5 折」是免费方案附带的
 * 打折权益，不是能领到手的东西。当成额度上架会让「今日可折算 ¥」算歪，
 * 用户点进去也领不到任何 token。
 */
function isDiscountOnly(sentence: string): boolean {
  const hasUnit = /积分|tokens?|credits?|元|美元|￥|¥|\$|次|条|张|分钟|天/i.test(sentence)
  const hasDiscount = /\d+(?:\.\d+)?\s*折/.test(sentence)
  return hasDiscount && !hasUnit
}

/**
 * 上架/巡查时定位「金额对得上的那句原话」。
 *
 * 单源在这里而不是在上架流程里另写一份：Trae 定价页每行只有 2–14 字，
 * 上架流程自己按 `[。！？\n]` 切句、要求 10–120 字，会把这些行全部过滤掉，
 * 最后退到「包含免费版功能与积分，以及」这种残句当原话。
 *
 * 2026-12-03 再加打分：WorkBuddy 一页里「500 积分」出现在绑定企微、每月固定、
 * 社区发文三个条目上，只按数字取第一句会把三条的原话全写成「绑定企业微信 +500 积分」。
 * 现在整串金额优先，其次按「数字 + 金额里的词」共同命中数取最高分。
 */
export function pickQuoteForAmount(pageText: string, amountText: string | null): string | null {
  const candidates = collectCandidateSentences(pageText)
  if (candidates.length === 0) return null
  const amount = (amountText ?? '').replace(/\s+/g, ' ').trim()
  const flatten = (s: string) => s.replace(/\s+/g, ' ')
  if (amount) {
    const exact = candidates.find((s) => flatten(s).includes(amount))
    if (exact) return exact
  }
  const nums = amount.match(/\d+(?:\.\d+)?/g) ?? []
  const words = amount
    .split(/[\s,，、/+]+/)
    .map((t) => t.trim())
    .filter((t) => t.length >= 2 && !/^[\d.]+$/.test(t))
  let best: { s: string; score: number } | null = null
  for (const s of candidates) {
    if (!AMOUNT_UNIT_RE.test(s)) continue
    let score = 0
    for (const n of nums) {
      if (new RegExp(`(?<![\\d.])${n.replace(/\./g, '\\.')}(?![\\d.])`).test(s)) score += 2
    }
    for (const w of words) if (s.includes(w)) score += 1
    if (score > 0 && (!best || score > best.score)) best = { s, score }
  }
  return best?.s ?? null
}

/**
 * 主入口：用规则判一个候选。
 *
 * 纪律：
 * - 没有含免费词的句子 → not_wool（原文确实没写免费，不是我们没找到）
 * - 页面写着已结束 → not_wool
 * - quote 必须来自原文（调用方还会再对 quoteHash 校验一次）
 */
export function judgeByRules(input: FallbackJudgeInput): {
  verdict: 'wool' | 'not_wool'
  reason: string | null
  offers: RuleJudgedOffer[]
} {
  const text = `${input.title}\n${input.text}`.trim()
  if (!text) return { verdict: 'not_wool', reason: '正文为空', offers: [] }
  if (ENDED_RE.test(text)) return { verdict: 'not_wool', reason: '页面写着活动已结束', offers: [] }

  const providerRaw = (input.vendorName ?? '').trim() || deriveProviderFromName(input.sourceName)
  if (!providerRaw) return { verdict: 'not_wool', reason: '认不出厂商名', offers: [] }

  const picked = pickOfferSentences(text)
  if (picked.length === 0)
    return { verdict: 'not_wool', reason: '原文没有含「免费」的额度句', offers: [] }

  // 付费档的自我描述不进去（2026-12-03）：含价格符号 + 会员/升级词的一律跳过，
  // 否则「会员 Lite 首月 39 元含 2,000 积分」会被上架成「免费领 2,000 积分」。
  // 纯折扣权益同样跳过：折扣不是能领的额度。
  const freeSentences = picked.filter((s) => !PAID_TIER_RE.test(s) && !isDiscountOnly(s))
  if (freeSentences.length === 0) {
    return { verdict: 'not_wool', reason: '页面只有付费套餐说明，没有真正的免费额度', offers: [] }
  }

  const limit = input.tier === 1 ? MAX_OFFERS : 1
  const offers: RuleJudgedOffer[] = []
  for (const sentence of freeSentences.slice(0, limit)) {
    const amountText = extractAmountText(sentence)
    const cadence = inferCadence(sentence)
    const category = inferCategory(sentence, text)
    const quote = sentence.trim()
    if (!quote) continue
    offers.push({
      provider: providerRaw.slice(0, 120),
      title: buildOfferTitle(providerRaw, amountText, category, sentence).slice(0, 240),
      cadence,
      category,
      amountText,
      amountBasis: null,
      howToClaim: input.sourceUrl ? '打开官方页面按说明领取' : null,
      whereUsable: providerRaw,
      threshold: category === 'newcomer' ? '需新用户注册' : null,
      deadline: null,
      claimUrl: input.sourceUrl || null,
      quote: quote.slice(0, 200),
      verdict: 'wool',
      rejectCode: null,
      rejectLabel: null,
    })
  }
  if (offers.length === 0) return { verdict: 'not_wool', reason: '摘不到可用的原话', offers: [] }
  return { verdict: 'wool', reason: null, offers }
}

/** 从信源名推厂商名（去掉「官方」「定价」「免费额度」这类后缀）。 */
export function deriveProviderFromName(name: string): string {
  return name
    .replace(
      /(官方|官网|定价|价格|免费额度|免费政策|免费版|额度与定价|国内版|国际版|活动页|文档|说明)/g,
      '',
    )
    .replace(/[（(].*?[)）]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
}

/**
 * 标题：厂商 + 额度 + 领取场景，读起来像人写的条目名。
 *
 * 2026-12-03：原来只按 category 给后缀，WorkBuddy 的「新手任务 +900 积分」和
 * 「每日签到 100 积分」都落成「免费版额度」，用户分不清是天天能领还是一次性的。
 * 句子自己写了场景就以场景为准。
 */
function buildOfferTitle(
  provider: string,
  amountText: string | null,
  category: Category,
  sentence = '',
): string {
  const scene = /签到/.test(sentence)
    ? '每日签到'
    : /新手任务|成长引导/.test(sentence)
      ? '新手任务'
      : /邀请|好友/.test(sentence)
        ? '邀请奖励'
        : /绑定|企业微信/.test(sentence)
          ? '绑定奖励'
          : null
  const suffix =
    scene ??
    (category === 'newcomer'
      ? '新用户免费额度'
      : category === 'limited_free'
        ? '限时免费额度'
        : category === 'long_free'
          ? '免费版额度'
          : '免费额度')
  return amountText && amountText !== '免费版'
    ? `${provider} ${amountText}（${suffix}）`
    : `${provider} ${suffix}`
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
