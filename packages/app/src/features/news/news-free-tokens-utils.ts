// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]: news-free-tokens-utils-20261222

import type {
  FreeTokenCadence,
  FreeTokenCard,
  FreeTokenCardLevel,
  FreeTokenOffer,
} from '@ihui/api-client'
import { makeDateTimePartTextReader } from '@ihui/shared/utils/date-utils'

export type FreeTokenFilter = 'all' | FreeTokenCadence

export const FREE_TOKEN_FILTERS: Array<{ value: FreeTokenFilter; label: string }> = [
  { value: 'all', label: '全部' },
  { value: 'once', label: '一次性' },
  { value: 'daily', label: '每日' },
  { value: 'weekly', label: '每周' },
  { value: 'monthly', label: '每月' },
]

export const FREE_TOKEN_CADENCES: FreeTokenCadence[] = ['once', 'daily', 'weekly', 'monthly']

export const FREE_TOKEN_CADENCE_LABELS: Record<FreeTokenCadence, string> = {
  once: '一次性新人福利',
  daily: '每日可领',
  weekly: '每周可领',
  monthly: '每月可领',
}

export const FREE_TOKEN_LEVEL_LABELS: Record<FreeTokenCardLevel, string> = {
  paper: '未点亮',
  lit: '已点亮',
  blue: '蓝卡',
  gold: '金卡',
  rainbow: '闪卡',
}

/** 分 → 元展示：整数不带小数，其余最多两位并去掉尾随 0。与 Web 免费额度雷达同一口径。 */
export function formatFreeTokenYuan(cents: number): string {
  const yuan = cents / 100
  if (Number.isInteger(yuan)) return String(yuan)
  return yuan.toFixed(2).replace(/0+$/, '').replace(/\.$/, '')
}

/** ISO → 北京日期（只到日）。截止日期按北京时区取，避免 UTC 跨日差一天。 */
export function formatFreeTokenDay(value: string | null | undefined): string {
  if (!value) return ''
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return ''
  try {
    const parts = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Shanghai',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).formatToParts(date)
    const pick = makeDateTimePartTextReader(parts)
    return `${pick('year')}-${pick('month')}-${pick('day')}`
  } catch {
    return ''
  }
}

/** 距下次刷新还有多久，写成「x 小时 y 分」。 */
export function formatFreeTokenUntil(iso: string | null | undefined, now = Date.now()): string {
  if (!iso) return '—'
  const ms = new Date(iso).getTime() - now
  if (!Number.isFinite(ms) || ms <= 0) return '—'
  const mins = Math.floor(ms / 60_000)
  const h = Math.floor(mins / 60)
  const m = mins % 60
  return h > 0 ? `${h} 小时 ${m} 分` : `${m} 分钟`
}

export interface FreeTokenCardStats {
  total: number
  rainbow: number
  gold: number
  blue: number
  ended: number
}

/** 卡册统计：口径与 Web `FreeTokenCards` 相同，只数真实卡片列表。 */
export function summarizeFreeTokenCards(cards: readonly FreeTokenCard[]): FreeTokenCardStats {
  return {
    total: cards.length,
    rainbow: cards.filter((card) => card.level === 'rainbow').length,
    gold: cards.filter((card) => card.level === 'gold').length,
    blue: cards.filter((card) => card.level === 'blue').length,
    ended: cards.filter((card) => card.ended).length,
  }
}

export interface FreeTokenOfferGroup {
  cadence: FreeTokenCadence
  items: FreeTokenOffer[]
}

/** 只切在架条目；已结束的单独成组，不重复出现在在架分组里。 */
export function groupFreeTokenOffers(
  offers: readonly FreeTokenOffer[],
  filter: FreeTokenFilter,
): { active: FreeTokenOfferGroup[]; ended: FreeTokenOffer[] } {
  const visible = filter === 'all' ? offers : offers.filter((offer) => offer.cadence === filter)
  const active = FREE_TOKEN_CADENCES.map((cadence) => ({
    cadence,
    items: visible.filter((offer) => offer.cadence === cadence && offer.status === 'active'),
  })).filter((group) => group.items.length > 0)
  const ended = visible.filter((offer) => offer.status !== 'active')
  return { active, ended }
}
