// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 免费额度雷达 —— 领域规则库（纯函数，不碰 IO，全部可单测）。
 *
 * 这一层决定了整个功能的可信度：抓取只是体力活，判定才是护城河。
 * 规则分四组：
 *   1. 预筛词网(prefilter)      —— 故意撒宽，宁可多放进一条便宜的模型调用，也不漏掉活动
 *   2. 硬毙规则(classifyReject) —— 返利/中转/二手/接码/仅付费/先充值/营销合并，一律不进池
 *   3. 门槛标记(detectFlags)    —— 不毙，但必须写在条目上，让用户自己判断值不值得折腾
 *   4. 折算与等级(parseAmountCny / levelFor) —— 金额一律折算到整数分，等级按累计领取次数算
 *
 * 折价口径（对外必须能复述，否则用户会怀疑数字是编的）：
 *   - 赠金、代金券按面值折算，1 美元约 6.65 元
 *   - 积分按厂商自己的积分单独售价折算；找不到单价的，标注不折价，不硬猜
 *   - 赠送 Token 需要模型官方价才能折算，暂不折算，留给人工补 basis
 *   - 多个模型各送一份的只计一份，绝不把「各送 100 万」相加写成「送 7000 万」
 */

import { createHash } from 'node:crypto'
import { toZone } from '../../utils/timezone-utils.js'

/** 业务时区：所有「今天」「本周」「本月」的边界都按北京时间算。 */
export const BIZ_TZ = 'Asia/Shanghai'

/** 1 美元折人民币。厂商改价或汇率大动时改这里一处即可。 */
export const USD_TO_CNY = 6.65

/** 免费额度的领取节奏。 */
export type Cadence = 'daily' | 'weekly' | 'monthly' | 'once'

/** 一次性福利的分类。 */
export type Category = 'newcomer' | 'limited_free' | 'long_free' | 'other'

/** 卡牌等级。paper=未点亮（只用于展示，不落库），lit=点亮未变色。 */
export type CardLevel = 'paper' | 'lit' | 'blue' | 'gold' | 'rainbow'

// =============================================================================
// 1. 预筛词网
// =============================================================================

/**
 * 撒网关键词。命中任意一个就送进模型判定，不做二次筛选。
 * 故意收得不精确：多放进一条只多花一次极短的模型调用，漏掉一条活动就再也找不回来。
 */
export const PREFILTER_TERMS: readonly string[] = [
  // 中文
  '免费',
  '白嫖',
  '薅',
  '羊毛',
  '额度',
  '赠金',
  '签到',
  '限免',
  '赠送',
  '新人',
  '礼包',
  '代金券',
  '体验金',
  '试用',
  '福利',
  '送',
  '积分',
  '优惠',
  '限时',
  // 英文（大小写不敏感）
  'free',
  'credits',
  'credit',
  'trial',
  'bonus',
  'coupon',
  'voucher',
  'gift',
  'giveaway',
  'promo',
  'quota',
]

/**
 * 强词（动作类）：只有出现了「能领」的动作，才值得送模型。
 *
 * 2026-12-01 加：新闻源与社区源改用强词闸门。实测抓 IT之家/量子位/什么值得买
 * 首页，44 条线索里 34 条判 not_wool（理由是「原文没有可领的活动」）——那些标题
 * 只是正文里凑巧出现「免费」「限时」，并没有任何可领取的动作，白烧模型配额，
 * 真活动反而排不上队。官方源不走这道闸。
 */
export const STRONG_ACTIVITY_TERMS: readonly string[] = [
  '领取',
  '领券',
  '免费领',
  '开通',
  '注册即',
  '注册送',
  '新用户',
  '新客',
  '首月',
  '试用',
  '申请',
  '活动',
  '公测',
  '内测',
  '邀请',
  '兑换',
  '充值',
  'api',
  'token',
  '密钥',
  '额度',
  'claim',
  'redeem',
  'signup',
  'get started',
]

/** 预筛结果。terms 用于回溯误判，落库到 prefilter_terms。 */
export interface PrefilterResult {
  hit: boolean
  terms: string[]
}

/**
 * 关键词预筛。大小写不敏感；返回命中的词（原样，便于人工核对）。
 *
 * strict=true 时要求撒网词与强词同时命中，用于 tier>=2 的新闻/社区源。
 */
export function prefilter(text: string, opts: { strict?: boolean } = {}): PrefilterResult {
  const haystack = (text ?? '').toLowerCase()
  if (!haystack) return { hit: false, terms: [] }
  const terms: string[] = []
  for (const term of PREFILTER_TERMS) {
    if (haystack.includes(term.toLowerCase())) terms.push(term)
  }
  if (terms.length === 0) return { hit: false, terms: [] }
  if (opts.strict) {
    const strongHit = STRONG_ACTIVITY_TERMS.some((t) => haystack.includes(t.toLowerCase()))
    if (!strongHit) return { hit: false, terms }
  }
  return { hit: true, terms }
}

// =============================================================================
// 2. 硬毙规则
// =========================================================================

/**
 * 硬毙规则。命中任意一条，这条线索永远不上架。
 * 每一条都是踩过坑写下来的，改之前先想清楚：它挡住的是「领不到」还是「不值得领」。
 */
export const REJECT_RULES: readonly { code: string; label: string; pattern: RegExp }[] = [
  {
    // 中转站：把别人的 API 转一手卖钱，额度随时跑路
    code: 'relay_station',
    label: 'API 中转站',
    pattern: /中转站|中轉站|api\s*中转|one-?api|new-?api|接口站|代理站点|转发站/i,
  },
  {
    // 返利与邀请：本质是拉人头，用户领不到真额度
    code: 'referral',
    label: '返利或邀请链接',
    pattern: /返利|返佣|邀请码|邀请链接|\breferral\b|\baffiliate\b|\baff\s*code\b/i,
  },
  {
    // 二手与共享：账号安全说不清，随时被封
    code: 'resale_shared',
    label: '二手积分或共享账号',
    pattern: /二手|共享账号|拼车|合租|接码|多开|号商|卡商|养号/i,
  },
  {
    // 只给付费用户：要已经掏钱的人才领得到，对「省下第一笔钱」的人没意义
    code: 'paid_only',
    label: '仅限付费用户',
    pattern:
      /仅限付费|付费用户专享|会员专享|订阅专享|付费套餐内|需开通\s*(pro|plus|会员)|pro\s*会员专享/i,
  },
  {
    // 先充值才送：羊毛在羊身上，不是福利
    code: 'prepay',
    label: '需先充值才赠送',
    pattern: /首充|充值送|充值后赠|充\s*\d+\s*送|满\s*\d+\s*元\s*送|消费满\s*\d+/i,
  },
  {
    // 营销合并：把各模型各送的额度相加，写成一个大数字
    code: 'bundle_math',
    label: '多份额度相加夸大总额',
    pattern: /合计赠送|累计送|共送|加起来送|叠加赠送|总价值\s*[¥￥]?\s*\d|最高可领\s*\d/i,
  },
  {
    // 高门槛实名：企业认证、绑卡、海外银行卡，绝大多数人走不到最后一步
    code: 'kyc_heavy',
    label: '需企业认证或绑卡',
    pattern: /需企业认证|需营业执照|需绑定银行卡|需信用卡|需海外银行卡|需海外手机号|需美国手机号/i,
  },
]

/** 硬毙判定结果。 */
export interface RejectVerdict {
  code: string
  label: string
}

/** 命中的第一条硬毙规则；都不命中返回 null。 */
export function classifyReject(text: string): RejectVerdict | null {
  const haystack = text ?? ''
  if (!haystack) return null
  for (const rule of REJECT_RULES) {
    if (rule.pattern.test(haystack)) {
      return { code: rule.code, label: rule.label }
    }
  }
  return null
}

/**
 * 老模型名单。只能用在很老的模型上的额度，等于没有价值。
 * 判定口径：提到了老模型，且全文没有任何新模型名，才判定「只有老模型」。
 */
export const OLD_MODEL_PATTERN =
  /glm-?4(?:\.\d+)?|deepseek[- ]?v3(?!\.\d)|deepseek[- ]?r1|gpt-3\.5|qwen[- ]?2(?:\.\d+)?|claude[- ]?2(?:\.\d+)?|llama[- ]?2|gemini[- ]?1\.5|文心一言|通义千问\s*2/i

/** 新模型名单，只要出现一个，就不再判定「只有老模型」。 */
export const NEW_MODEL_PATTERN =
  /glm-?5|deepseek[- ]?v4|gpt-?5|gpt-?4\.\d|claude[- ]?(?:3|4|sonnet|opus)|qwen[- ]?3|kimi[- ]?k\d|gemini[- ]?(?:2|3)|doubao|豆包|seedance|seedream/i

/** 是否「只有老模型可用」——是则毙掉，理由是领了也没意义。 */
export function onlyOldModels(text: string): boolean {
  const haystack = text ?? ''
  return OLD_MODEL_PATTERN.test(haystack) && !NEW_MODEL_PATTERN.test(haystack)
}

// =============================================================================
// 3. 门槛标记（不毙，但要写清楚）
// =============================================================================

/** 门槛标记。落库到 threshold 字段，展示在条目上。 */
export const FLAG_RULES: readonly { code: string; label: string; pattern: RegExp }[] = [
  {
    code: 'product_only',
    label: '限产品内使用',
    pattern: /限产品内|产品内使用|仅可在.{0,12}内使用|不能当通用/i,
  },
  { code: 'manual_claim', label: '需手动签到领取', pattern: /手动签到|手动领取|需签到|每日签到/i },
  { code: 'registration', label: '需报名或参赛', pattern: /需报名|需参赛|报名后|赛事/i },
  { code: 'app_only', label: '需客户端操作', pattern: /客户端|需下载|App 内|App内/i },
  { code: 'region', label: '有地区限制', pattern: /仅限海外|仅限美国|仅限欧洲|需美国/i },
  { code: 'new_user', label: '仅限新用户', pattern: /仅限新用户|新用户专享|首次注册|新人专享/i },
]

/** 提取门槛标签（去重，保序）。 */
export function detectFlags(text: string): string[] {
  const haystack = text ?? ''
  const labels: string[] = []
  for (const rule of FLAG_RULES) {
    if (rule.pattern.test(haystack) && !labels.includes(rule.label)) labels.push(rule.label)
  }
  return labels
}

// =============================================================================
// 4. 折价
// =============================================================================

/** 折价结果。cents=0 且 basis 为 null 表示「算不出来」，页面要显示原文额度而不是乱折。 */
export interface AmountParsed {
  cents: number
  basis: string | null
}

/** 提取第一个数字（容忍千分位逗号）。 */
function firstNumber(text: string): number | null {
  const m = text.match(/(\d{1,3}(?:,\d{3})+|\d+(?:\.\d+)?)/)
  if (!m) return null
  const n = Number((m[1] ?? '').replace(/,/g, ''))
  return Number.isFinite(n) ? n : null
}

/**
 * 把额度文案折成人民币整数分。
 *
 * 优先级：人民币面值 > 美元面值 > 积分（需能从 basis 推出单价）> 算不出（0 分）。
 * 绝不为了「看起来数字大」而硬折：算不出就老实返回 0，让前端展示原文额度。
 */
export function parseAmountCny(amountText: string, basisText?: string | null): AmountParsed {
  const amount = amountText ?? ''
  const basis = basisText ?? ''

  // —— 正文面值优先：正文里的「元 / $」才是这项额度本身值多少 ——

  const cny = amount.match(/(?:[¥￥]\s*)(\d{1,3}(?:,\d{3})+|\d+(?:\.\d+)?)/)
  if (cny) {
    const n = Number((cny[1] ?? '').replace(/,/g, ''))
    if (Number.isFinite(n) && n > 0) {
      return { cents: Math.round(n * 100), basis: `按面值 ${n} 元折算` }
    }
  }
  const cnyUnit = amount.match(/(\d{1,3}(?:,\d{3})+|\d+(?:\.\d+)?)\s*(?:元|块钱)/)
  if (cnyUnit) {
    const n = Number((cnyUnit[1] ?? '').replace(/,/g, ''))
    if (Number.isFinite(n) && n > 0) {
      return { cents: Math.round(n * 100), basis: `按面值 ${n} 元折算` }
    }
  }

  // 美元面值
  const usd =
    amount.match(/(?:\$\s*)(\d+(?:\.\d+)?)/) ?? amount.match(/(\d+(?:\.\d+)?)\s*(?:美元|美金|USD)/i)
  if (usd) {
    const n = Number(usd[1])
    if (Number.isFinite(n) && n > 0) {
      const yuan = n * USD_TO_CNY
      return {
        cents: Math.round(yuan * 100),
        basis: `按 ${n} 美元面值、1 美元约 ${USD_TO_CNY} 元折算`,
      }
    }
  }

  // —— 积分：正文说数量，basis 说单价；读不到单价就不硬折 ——

  const points = amount.match(/(\d{1,3}(?:,\d{3})+|\d+(?:\.\d+)?)\s*积分/)
  if (points) {
    const qty = Number((points[1] ?? '').replace(/,/g, ''))
    const unit = basis.match(/(\d+(?:\.\d+)?)\s*元\s*(?:买|购|兑换|充值)\s*(\d+(?:\.\d+)?)\s*积分/)
    if (unit) {
      const yuan = Number(unit[1])
      const buyQty = Number(unit[2])
      if (buyQty > 0 && yuan > 0) {
        const cents = (qty / buyQty) * yuan * 100
        return {
          cents: Math.round(cents),
          basis: `按官方 ${yuan} 元买 ${buyQty} 积分折算`,
        }
      }
    }
    return { cents: 0, basis: null }
  }

  // —— 正文压根没写金额，才回退看 basis；否则「10 元买 2000 积分」会被误当额度面值 ——

  const basisCny =
    basis.match(/(?:[¥￥]\s*)(\d{1,3}(?:,\d{3})+|\d+(?:\.\d+)?)/) ??
    basis.match(/(\d{1,3}(?:,\d{3})+|\d+(?:\.\d+)?)\s*(?:元|块钱)/)
  if (basisCny) {
    const n = Number((basisCny[1] ?? '').replace(/,/g, ''))
    if (Number.isFinite(n) && n > 0) {
      return { cents: Math.round(n * 100), basis: `按依据里的面值 ${n} 元折算` }
    }
  }
  const basisUsd =
    basis.match(/(?:\$\s*)(\d+(?:\.\d+)?)/) ?? basis.match(/(\d+(?:\.\d+)?)\s*(?:美元|美金|USD)/i)
  if (basisUsd) {
    const n = Number(basisUsd[1])
    if (Number.isFinite(n) && n > 0) {
      return {
        cents: Math.round(n * USD_TO_CNY * 100),
        basis: `按依据里 ${n} 美元面值、1 美元约 ${USD_TO_CNY} 元折算`,
      }
    }
  }

  return { cents: 0, basis: null }
}

/** 额度文案里有数量但折不出来时，提醒运营补折价依据。 */
export function needsManualBasis(amountText: string, parsed: AmountParsed): boolean {
  if (parsed.cents > 0) return false
  if (!firstNumber(amountText ?? '')) return false
  return /积分|token|tokens|次|条|张/i.test(amountText ?? '')
}

// =============================================================================
// 5. 卡牌等级
// =============================================================================

/** 升级门槛：累计有效领取次数达到第 1 档变蓝、第 2 档变金、第 3 档变闪。 */
export const LEVEL_THRESHOLDS: Readonly<Record<Cadence, readonly [number, number, number]>> = {
  daily: [7, 15, 30],
  weekly: [2, 4, 8],
  monthly: [1, 2, 3],
  once: [1, 1, 1],
}

/** 一次性卡按领取当时的金额定级：10 元起蓝、50 元起金、100 元起闪。 */
export const ONCE_AMOUNT_THRESHOLDS = {
  blue: 1000,
  gold: 5000,
  rainbow: 10000,
} as const

/** levelFor 入参。 */
export interface LevelInput {
  cadence: Cadence
  /** 累计有效领取次数（撤销会回退，所以用「当前有效」而不是历史峰值） */
  streakCount: number
  /** 一次性卡按金额定级时用，整数分 */
  amountCents?: number
  /** 是否已经领过至少一次 */
  claimed: boolean
  /** 活动是否已结束（绝版不降级，等级由 bestLevel 决定） */
  ended?: boolean
}

/**
 * 按规则算卡牌等级。
 * 未领取 → paper；领过一次但没到升级门槛 → lit；之后按门槛升蓝/金/闪。
 */
export function levelFor(input: LevelInput): CardLevel {
  const { cadence, streakCount, amountCents = 0, claimed } = input
  if (!claimed || streakCount <= 0) return 'paper'

  if (cadence === 'once') {
    if (amountCents >= ONCE_AMOUNT_THRESHOLDS.rainbow) return 'rainbow'
    if (amountCents >= ONCE_AMOUNT_THRESHOLDS.gold) return 'gold'
    if (amountCents >= ONCE_AMOUNT_THRESHOLDS.blue) return 'blue'
    return 'lit'
  }

  const [blueAt, goldAt, rainbowAt] = LEVEL_THRESHOLDS[cadence]
  if (streakCount >= rainbowAt) return 'rainbow'
  if (streakCount >= goldAt) return 'gold'
  if (streakCount >= blueAt) return 'blue'
  return 'lit'
}

/** 未领状态的展示等级：一次性按金额预判能亮到什么色，其余一律纸卡。 */
export function baseLevelFor(cadence: Cadence, amountCents: number): CardLevel {
  if (cadence !== 'once') return 'paper'
  if (amountCents >= ONCE_AMOUNT_THRESHOLDS.rainbow) return 'rainbow'
  if (amountCents >= ONCE_AMOUNT_THRESHOLDS.gold) return 'gold'
  if (amountCents >= ONCE_AMOUNT_THRESHOLDS.blue) return 'blue'
  return 'paper'
}

/** 等级权重，用于卡册排序（越亮越靠前）。 */
export const LEVEL_WEIGHT: Readonly<Record<CardLevel, number>> = {
  rainbow: 1000,
  gold: 500,
  blue: 200,
  lit: 100,
  paper: 0,
}

/**
 * 卡册排序键：闪 > 金 > 蓝 > 点亮 > 未领 > 绝版。
 * 绝版统一垫底（卡兹克那套是「活动没了，但是卡还会在」，所以绝版保留等级但不参与高位排序）。
 */
export function cardSortKey(level: CardLevel, ended: boolean, amountCents = 0): number {
  if (ended) return -1000 + LEVEL_WEIGHT[level] / 10000
  return LEVEL_WEIGHT[level] * 10000 + Math.min(amountCents, 999999)
}

// =============================================================================
// 6. 周期键与标识
// =============================================================================

/** 两位补零。 */
function pad2(n: number): string {
  return String(n).padStart(2, '0')
}

/** 按北京时间取 ISO 周（周一为一周开始），返回 2026-W48 形式。 */
export function isoWeekKey(now: Date = new Date()): string {
  const zoned = toZone(now, BIZ_TZ)
  // 用北京墙钟日期构造 UTC 日期，再做 ISO 周换算，避免本地时区干扰
  const t = new Date(Date.UTC(zoned.year, zoned.month - 1, zoned.day))
  const day = t.getUTCDay() || 7
  t.setUTCDate(t.getUTCDate() + 4 - day)
  const yearStart = new Date(Date.UTC(t.getUTCFullYear(), 0, 1))
  const week = Math.ceil(((t.getTime() - yearStart.getTime()) / 86400000 + 1) / 7)
  return `${t.getUTCFullYear()}-W${pad2(week)}`
}

/**
 * 周期键。决定「今天已领」的幂等边界：
 *   daily → 2026-11-30 / weekly → 2026-W48 / monthly → 2026-11 / once → once
 */
export function cycleKeyFor(cadence: Cadence, now: Date = new Date()): string {
  if (cadence === 'once') return 'once'
  const zoned = toZone(now, BIZ_TZ)
  if (cadence === 'daily') {
    return `${zoned.year}-${pad2(zoned.month)}-${pad2(zoned.day)}`
  }
  if (cadence === 'monthly') {
    return `${zoned.year}-${pad2(zoned.month)}`
  }
  return isoWeekKey(now)
}

/** 下一次刷新的时间点（北京时间次日 0 点），前端倒计时用。 */
export function nextRefreshAt(now: Date = new Date()): Date {
  const zoned = toZone(now, BIZ_TZ)
  const nextMidnightUtc = Date.UTC(zoned.year, zoned.month - 1, zoned.day + 1, 0, 0, 0)
  // 北京 0 点 = UTC 前一日 16 点，用偏移量回推
  return new Date(nextMidnightUtc - zoned.offsetMinutes * 60_000)
}

/** 文本归一化：压空白、去零宽字符，便于 hash 比对与去重。 */
export function normalizeText(text: string): string {
  return (text ?? '')
    .replace(/[\u200b-\u200f\u2028-\u202f\ufeff]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase()
}

/** 稳定 hash（sha256 前 32 位十六进制），用于线索去重与原话比对。 */
export function hashText(text: string): string {
  return createHash('sha256').update(normalizeText(text)).digest('hex').slice(0, 32)
}

/**
 * 额度指纹：从原文额度里抽「数字 + 单位」，作为上架去重键的主料。
 *
 * 为什么不能用标题：模型对同一个活动每次的措辞都不一样（「首次开通获赠 100 万 tokens」
 * 与「共 100 万 tokens，共享消耗」是同一件事），拿标题当键会让同一个活动在库里繁殖
 * 成好几行，页面上一眼就是重复。用额度指纹天然收敛：同额度、同节奏、同厂商即同一行。
 * 抽不出额度就返回 null，调用方退回标题（宁可不合并，也别把不同活动误并）。
 */
export function amountKey(amountText: string | null | undefined): string | null {
  const text = (amountText ?? '')
    .replace(/,/g, '')
    .replace(/（[^）]*）/g, '')
    .replace(/\([^)]*\)/g, '')
  const m = text.match(/(\d+(?:\.\d+)?)\s*(万|亿)?\s*(tokens?|token|积分|点|元|美元|usd|\$|次)/i)
  if (!m) return null
  const n = Number(m[1])
  if (!Number.isFinite(n) || n <= 0) return null
  const unit = (m[2] ?? '') + (m[3] ?? '').toLowerCase().replace(/s$/, '')
  return `${n}${unit}`
}

/**
 * 条目稳定标识：同一家厂商、同一节奏、同一标题摘要，跨抓取命中同一行。
 * 不加时间戳，避免每次抓取都生成新行把库撑爆。
 */
export function offerSlug(provider: string, cadence: Cadence, title: string): string {
  const base = normalizeText(`${provider}|${cadence}|${title}`)
    .replace(/[^a-z0-9\u4e00-\u9fa5]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 80)
  return `${base}-${hashText(base).slice(0, 8)}`
}

/**
 * 已知厂商的官方域名白名单。
 *
 * 用途：核实「这条页面真是厂商自己的吗」。假官网上的活动页不少，光看页面长得像不算数，
 * 至少 host 得落在厂商自己的域名上（含其子域）。
 *
 * 收录纪律：只收实测确认过的域名，宁缺勿错。表里没有的厂商不阻断上架，
 * 但核实等级降一档（cross_only / unverified），页面会如实标出来。
 */
export const OFFICIAL_VENDOR_HOSTS: readonly string[] = [
  // 国内
  'siliconflow.cn',
  'siliconflow.com',
  'cloud.tencent.com',
  'hunyuan.tencent.com',
  'tencent.com',
  'moonshot.cn',
  'moonshot.ai',
  'kimi.com',
  'minimaxi.com',
  'minimax.io',
  // 国内控制台 platform.minimax.cn：代领配方（claim-recipes）就是用这个入口，
  // 之前漏收，导致 MiniMax 那条 offer 的官方链接验真会判假、配方自检不过。
  'minimax.cn',
  'bigmodel.cn',
  'zhipuai.cn',
  'z.ai',
  'volcengine.com',
  'volces.com',
  'aliyun.com',
  'alibabacloud.com',
  'dashscope.aliyuncs.com',
  'baidubce.com',
  'qianfan.baidubce.com',
  'xfyun.cn',
  'iflytek.com',
  'modelscope.cn',
  'deepseek.com',
  // 海外
  'openai.com',
  'anthropic.com',
  'claude.ai',
  'openrouter.ai',
  'mistral.ai',
  'groq.com',
  'together.ai',
  'fireworks.ai',
  'perplexity.ai',
  'x.ai',
  'google.com',
  // 软件 / 工具 / 创作平台：这些站的 pricing 页本身就是官方活动页，
  // 之前不在名单里 → isOfficialHost 判假 → 候选只能等「第二个来源」→ 永远卡在 promoted。
  'figma.com',
  'notion.so',
  'notion.site',
  'jetbrains.com',
  'github.com',
  'githubusercontent.com',
  'canva.cn',
  'canva.com',
  'wps.cn',
  'wps.com',
  'jianying.com',
  'capcut.com',
  'capcut.cn',
  'runway.com',
  'runwayml.com',
  'appsumo.com',
  'klingai.com',
  'kling.ai',
  'elevenlabs.io',
  'deepgram.com',
  'assemblyai.com',
  'replicate.com',
  'cloudflare.com',
  'huggingface.co',
  'cohere.com',
  'cerebras.ai',
  'luma.ai',
  'lumalabs.ai',
  'ideogram.ai',
  'suno.com',
  'suno.ai',
  'cursor.com',
  'cursor.sh',
  'midjourney.com',
  'stability.ai',
  'leonardo.ai',
  'pika.art',
  'heygen.com',
  'synthesia.io',
  'descript.com',
  'otter.ai',
  'grammarly.com',
  'jasper.ai',
  'copy.ai',
  'writesonic.com',
  'zapier.com',
  'make.com',
  'airtable.com',
  'miro.com',
  'linear.app',
  'clickup.com',
  // 国内补充
  'huaweicloud.com',
  'stepfun.com',
  '01.ai',
  'baichuan-ai.com',
  'sensetime.com',
  'sensecore.com',
  'lingyiwanwu.com',
  'tencentcloud.com',
  'jdcloud.com',
  'baidu.com',
  'kuaishou.com',
  'klingai.com.cn',
  'doubao.com',
  'volcengine.cn',
  // 编程 Agent 与办公 Agent（2026-12-03 补）：Trae 与 WorkBuddy 的定价页
  // 就是免费额度的官方出处，漏登记会让它们只拿到 unverified。
  'trae.com.cn',
  'trae.ai',
  'trae.cn',
  'workbuddy.cn',
  'workbuddy.com',
  'codebuddy.cn',
  'codebuddy.ai',
] as const

/** URL 的 host 是否落在某个已知厂商的官方域名上（含子域）。 */
export function isOfficialHost(url: string): boolean {
  try {
    const host = new URL(url).hostname.replace(/^www\./, '').toLowerCase()
    if (!host) return false
    return OFFICIAL_VENDOR_HOSTS.some((h) => host === h || host.endsWith(`.${h}`))
  } catch {
    return false
  }
}

/**
 * 厂商名归一：同一家被不同信源写成不同名字时，统一成唯一写法。
 *
 * 这是去重的第一道闸。实测踩过：freellmapi 写「Cloudflare Workers AI」、
 * 官方页写「Cloudflare」，两条记录在库里算两家，页面上同一家免费额度出现两次；
 * 「Moonshot AI」「月之暗面」「Kimi (Moonshot)」是同一家被三种写法切开。
 * 归一放在落库那一刻做，比事后 SQL 清洗可靠——新条目一进来就是标准名。
 */
const PROVIDER_ALIASES: Record<string, string> = {
  'cloudflare workers ai': 'Cloudflare',
  cloudflare: 'Cloudflare',
  'moonshot ai': '月之暗面 Kimi',
  月之暗面: '月之暗面 Kimi',
  '月之暗面 kimi': '月之暗面 Kimi',
  'kimi (moonshot)': '月之暗面 Kimi',
  kimi: '月之暗面 Kimi',
  moonshot: '月之暗面 Kimi',
  百度千帆: '百度智能云',
  qianfan: '百度智能云',
  百度智能云: '百度智能云',
  智谱: '智谱 GLM',
  glm: '智谱 GLM',
  zhipuai: '智谱 GLM',
  '智谱 glm': '智谱 GLM',
  qwen: '通义千问 Qwen',
  通义千问: '通义千问 Qwen',
  '通义千问 qwen': '通义千问 Qwen',
  gemini: 'Google Gemini',
  'google gemini': 'Google Gemini',
  'google ai studio': 'Google Gemini',
  gpt: 'OpenAI GPT',
  'openai gpt': 'OpenAI GPT',
  openai: 'OpenAI GPT',
  'gpt-oss': 'GPT-OSS',
  'huggingface inference': 'Hugging Face Inference',
  'hugging face inference': 'Hugging Face Inference',
  huggingface: 'Hugging Face Inference',
  'nvidia nim': 'NVIDIA NIM',
  nvidia: 'NVIDIA NIM',
  'ovh ai endpoints': 'OVH AI Endpoints',
  'github models': 'GitHub Models',
  elevenlabs: 'ElevenLabs',
  minimax: 'MiniMax',
  'moonshot ai (kimi)': '月之暗面 Kimi',
  deepseek: 'DeepSeek',
  groq: 'Groq',
  cohere: 'Cohere',
  cerebras: 'Cerebras',
  mistral: 'Mistral',
  openrouter: 'OpenRouter',
  'together ai': 'Together AI',
  assemblyai: 'AssemblyAI',
  replit: 'Replit',
  trae: 'Trae',
  codeium: 'Codeium',
  windsurf: 'Windsurf',
  zed: 'Zed',
  cursor: 'Cursor',
  figma: 'Figma',
  notion: 'Notion',
  jetbrains: 'JetBrains',
  grammarly: 'Grammarly',
  'otter.ai': 'Otter.ai',
  'fireflies.ai': 'Fireflies.ai',
  fathom: 'Fathom',
  zoom: 'Zoom',
  slack: 'Slack',
  wps: 'WPS',
  runway: 'Runway',
  'adobe firefly': 'Adobe Firefly',
  'microsoft 365': 'Microsoft 365',
  tencent: '腾讯混元',
  腾讯混元: '腾讯混元',
  hunyuan: '腾讯混元',
  siliconflow: '硅基流动',
  硅基流动: '硅基流动',
  jimeng: '即梦 AI',
  '即梦 ai': '即梦 AI',
}

/** 把厂商名归一成唯一写法；没登记的别名原样返回（不去猜）。 */
export function normalizeProvider(name: string): string {
  const trimmed = name.trim().replace(/\s+/g, ' ')
  const key = trimmed.toLowerCase()
  return PROVIDER_ALIASES[key] ?? trimmed
}

/**
 * 一段文本里是否直接链到厂商官方页面。
 *
 * 这是「社区帖子直链厂商页面」这条放行规则的判据：博主转述不算证据，
 * 但他把厂商自己的活动页贴出来了，那条链接本身就是证据。
 */
export function hasOfficialLink(text: string): boolean {
  const urls = text.match(/https?:\/\/[^\s"'<>）)]+/gi) ?? []
  return urls.some((u) => isOfficialHost(u))
}

/**
 * 「同一个活动」的指纹：核实页 + 厂商 + 额度里的数字。
 *
 * 不能只按页面判：同一个厂商的定价页常同时挂着好几个活动（语音按字符、图片按张）。
 * 也不能只按标题判：模型对同一条活动每次措辞都不同——「前 5 张图片免费」和
 * 「前 5 张图片输入免费」会算出两个 slug，页面就凭空多出一行一模一样的羊毛（实测踩过）。
 * 取额度里的数字是有意为之：措辞可以变，5 张还是 5 张。一个数字都没有时退回标题前十字，
 * 避免所有「免费体验」被并成同一条。
 */
export function activityFingerprint(
  provider: string,
  verifyUrl: string,
  amountText: string | null,
  title: string,
): string {
  const nums = (amountText ?? '').match(/\d+(?:\.\d+)?/g) ?? []
  const numKey =
    nums.length > 0
      ? nums.join(',')
      : normalizeText(title)
          .replace(/[^a-z0-9\u4e00-\u9fa5]/g, '')
          .slice(0, 10)
  return `${normalizeText(provider)}|${verifyUrl}|${numKey}`
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
