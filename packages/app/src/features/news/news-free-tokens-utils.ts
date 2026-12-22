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
import type { TFunction } from '../../types'

export type FreeTokenFilter = 'all' | FreeTokenCadence

export const FREE_TOKEN_FILTERS: Array<{ value: FreeTokenFilter; labelKey: string }> = [
  { value: 'all', labelKey: 'aiNews.freeTokens.filters.all' },
  { value: 'once', labelKey: 'aiNews.freeTokens.filters.once' },
  { value: 'daily', labelKey: 'aiNews.freeTokens.filters.daily' },
  { value: 'weekly', labelKey: 'aiNews.freeTokens.filters.weekly' },
  { value: 'monthly', labelKey: 'aiNews.freeTokens.filters.monthly' },
]

export const FREE_TOKEN_CADENCES: FreeTokenCadence[] = ['once', 'daily', 'weekly', 'monthly']

export const FREE_TOKEN_CADENCE_LABEL_KEYS: Record<FreeTokenCadence, string> = {
  once: 'aiNews.freeTokens.cadences.once',
  daily: 'aiNews.freeTokens.cadences.daily',
  weekly: 'aiNews.freeTokens.cadences.weekly',
  monthly: 'aiNews.freeTokens.cadences.monthly',
}

export const FREE_TOKEN_LEVEL_LABEL_KEYS: Record<FreeTokenCardLevel, string> = {
  paper: 'aiNews.freeTokens.levels.paper',
  lit: 'aiNews.freeTokens.levels.lit',
  blue: 'aiNews.freeTokens.levels.blue',
  gold: 'aiNews.freeTokens.levels.gold',
  rainbow: 'aiNews.freeTokens.levels.rainbow',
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

/** 距下次刷新还有多久，按当前语言写成「x 小时 y 分」。 */
export function formatFreeTokenUntil(
  iso: string | null | undefined,
  t: TFunction,
  now = Date.now(),
): string {
  if (!iso) return '—'
  const ms = new Date(iso).getTime() - now
  if (!Number.isFinite(ms) || ms <= 0) return '—'
  const mins = Math.floor(ms / 60_000)
  const h = Math.floor(mins / 60)
  const m = mins % 60
  return h > 0
    ? t('aiNews.freeTokens.until.hoursMinutes', { h, m })
    : t('aiNews.freeTokens.until.minutes', { m })
}

interface FreeTokenCardStats {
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

interface FreeTokenOfferGroup {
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