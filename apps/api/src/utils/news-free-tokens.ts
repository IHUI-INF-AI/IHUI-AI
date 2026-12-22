// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​‌‍‍‌​‌​​‌‍‌​‌‍‌​​‌‍‍‌‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​‌​​‌‌‍​‌​‍​‌‌‍‌‌​​‌‍​‌‌​‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌​‌‌‌‍‍​‌‌‌‌​‌​‍‍‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​​‌‌‌‌‍‍​‌​​​‌​‌‍‍​​‌​‍‌‌‌​‍‍‌‌‌‌​‌‌​⁠

/**
 * Token 羊毛（免费额度雷达）的公开机器可读输出：
 * 同一份在架条目同时服务 /api/news/free-tokens（JSON）与 /api/news/agent/free-tokens（Markdown / JSON），
 * 以及网页 /news/free-tokens.md。页面与 Agent 读同一口径，不维护第二套文案。
 */
export type FreeTokenCadence = 'daily' | 'weekly' | 'monthly' | 'once'

export interface PublicFreeTokenOffer {
  id: string
  slug: string
  provider: string
  title: string
  cadence: FreeTokenCadence
  category: string
  amountText: string | null
  amountCents: number
  amountBasis: string | null
  howToClaim: string
  whereUsable: string | null
  threshold: string | null
  validUntil: string | null
  deadline: string | null
  claimUrl: string | null
  claimMode: string | null
  deepLink: string | null
  downloadUrl: string | null
  verifyStatus: string
  verifyUrl: string | null
  verifiedAt: string | null
}

export interface PublicFreeTokensPayload {
  type: 'free-tokens'
  generatedAt: string
  webUrl: string
  summary: {
    activeCount: number
    pricedCount: number
    unpricedCount: number
    totalCents: number
    byCadence: Record<FreeTokenCadence, number>
  }
  groups: Record<FreeTokenCadence, PublicFreeTokenOffer[]>
  offers: PublicFreeTokenOffer[]
}

const CADENCE_ORDER: readonly FreeTokenCadence[] = ['daily', 'weekly', 'monthly', 'once']

const CADENCE_TITLES: Record<FreeTokenCadence, string> = {
  daily: '每天都能领',
  weekly: '每周都能领',
  monthly: '每月都能领',
  once: '一次性 · 新人 / 限时福利',
}

const CADENCE_UNITS: Record<FreeTokenCadence, string> = {
  daily: '每天',
  weekly: '每周',
  monthly: '每月',
  once: '一次性',
}

const VERIFY_LABELS: Record<string, string> = {
  verified: '官方页已核实',
  cross_only: '双源交叉核对',
  unverified: '待核实',
}

export function normalizeFreeTokenCadence(value: unknown): FreeTokenCadence {
  return value === 'daily' || value === 'weekly' || value === 'monthly' || value === 'once'
    ? value
    : 'once'
}

export function toIsoOrNull(value: unknown): string | null {
  if (value instanceof Date) return Number.isNaN(value.getTime()) ? null : value.toISOString()
  if (typeof value === 'string' && value.trim()) {
    const parsed = new Date(value)
    return Number.isNaN(parsed.getTime()) ? null : parsed.toISOString()
  }
  return null
}

export function formatBeijingTime(value: string | null | undefined): string {
  if (!value) return '未知'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return '未知'
  const parts = new Intl.DateTimeFormat('zh-CN', {
    timeZone: 'Asia/Shanghai',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).formatToParts(date)
  const pick = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((part) => part.type === type)?.value ?? ''
  return `${pick('year')}-${pick('month')}-${pick('day')} ${pick('hour')}:${pick('minute')}`
}

function yuanText(cents: number): string {
  const value = cents / 100
  const fixed = Number.isInteger(value) ? String(value) : value.toFixed(2)
  return `¥${fixed}`
}

export function buildPublicFreeTokensPayload(
  offers: readonly PublicFreeTokenOffer[],
  input: { generatedAt: string; webUrl: string },
): PublicFreeTokensPayload {
  const byCadence: Record<FreeTokenCadence, number> = {
    daily: 0,
    weekly: 0,
    monthly: 0,
    once: 0,
  }
  const groups: Record<FreeTokenCadence, PublicFreeTokenOffer[]> = {
    daily: [],
    weekly: [],
    monthly: [],
    once: [],
  }
  for (const offer of offers) {
    const cadence = normalizeFreeTokenCadence(offer.cadence)
    groups[cadence].push({ ...offer, cadence })
    byCadence[cadence] += 1
  }
  const priced = offers.filter((offer) => offer.amountCents > 0)
  return {
    type: 'free-tokens',
    generatedAt: input.generatedAt,
    webUrl: input.webUrl,
    summary: {
      activeCount: offers.length,
      pricedCount: priced.length,
      unpricedCount: offers.length - priced.length,
      totalCents: offers.reduce((sum, offer) => sum + Math.max(0, offer.amountCents), 0),
      byCadence,
    },
    groups,
    offers: offers.map((offer) => ({
      ...offer,
      cadence: normalizeFreeTokenCadence(offer.cadence),
    })),
  }
}

export function buildFreeTokensMarkdown(
  payload: PublicFreeTokensPayload,
  options: { origin?: string } = {},
): string {
  const origin = (options.origin ?? '').replace(/\/+$/, '')
  const lines: string[] = [
    '# Token 羊毛：大模型免费额度雷达',
    '',
    '> 现在能免费领的大模型额度：每天、每周、每月与一次性新人 / 限时福利，写清能否折价、怎么领、门槛、有效期与核实时间。外部活动可能随时调整，领取前请以官方页面为准。',
    '',
    `- 网页版：${payload.webUrl}`,
    `- 数据更新：${formatBeijingTime(payload.generatedAt)}（北京时间）`,
    `- 在架：${payload.summary.activeCount} 项（${payload.summary.pricedCount} 项可折价，合计约 ${yuanText(payload.summary.totalCents)}；${payload.summary.unpricedCount} 项暂无适用单价，暂不折价）`,
  ]
  if (origin) {
    lines.push(`- JSON 接口：${origin}/api/news/free-tokens`)
    lines.push(`- Agent 接口：${origin}/api/news/agent/free-tokens（默认 Markdown，加 format=json 取结构化数据）`)
  }
  lines.push('')

  for (const cadence of CADENCE_ORDER) {
    const list = payload.groups[cadence]
    lines.push(`## ${CADENCE_TITLES[cadence]}（${list.length} 个）`, '')
    if (list.length === 0) {
      lines.push('- 暂无在架条目', '')
      continue
    }
    for (const offer of list) {
      lines.push(`### ${offer.title}`, '')
      lines.push(`- 提供方：${offer.provider}`)
      const amount = offer.amountText?.trim() || '见官方页面'
      const valueLine =
        offer.amountCents > 0
          ? `${amount}（${CADENCE_UNITS[cadence]} · 折合约 ${yuanText(offer.amountCents)}${offer.amountBasis ? `，${offer.amountBasis}` : ''}）`
          : `${amount}（${CADENCE_UNITS[cadence]} · 暂无适用单价，暂不折价）`
      lines.push(`- 能领多少：${valueLine}`)
      lines.push(`- 怎么领：${offer.howToClaim}`)
      if (offer.whereUsable) lines.push(`- 能用在：${offer.whereUsable}`)
      if (offer.threshold) lines.push(`- 门槛：${offer.threshold}`)
      if (offer.validUntil) lines.push(`- 有效期：${offer.validUntil}`)
      if (offer.deadline) lines.push(`- 截止：${formatBeijingTime(offer.deadline)}（北京时间）`)
      const verifyLabel = VERIFY_LABELS[offer.verifyStatus] ?? offer.verifyStatus
      lines.push(`- 核实：${verifyLabel} · ${formatBeijingTime(offer.verifiedAt)}（北京时间）`)
      if (offer.verifyUrl) lines.push(`- 官方页：${offer.verifyUrl}`)
      const claimUrl = offer.claimUrl || offer.downloadUrl || offer.verifyUrl
      if (claimUrl) lines.push(`- 去领：${claimUrl}`)
      lines.push('')
    }
  }
  return lines.join('\n').trim() + '\n'
}