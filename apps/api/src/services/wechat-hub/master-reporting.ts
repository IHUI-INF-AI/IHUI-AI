// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 总管秘书 · 汇报设置（2026-12-20 立）。
 *
 * 单一真相源：`user_preferences(group='master_reporting', key='state')` 一行 JSON。
 * API 进程写，api 进程（站内通知/审批提醒）与 ai-service（master_notify）都读同一行；
 * 缺省（没有行）按「8 类全开、免打扰关闭」生效，失效方向是不丢通知。
 *
 * 分类开关只影响微信/IM 推送；站内通知、值班汇报会话照常留痕。
 * 免打扰时段（东八区 HH:mm）只静音普通汇报，审批与保活告警属于紧急类仍送达。
 */

import type {
  WechatMasterReportCategory,
  WechatMasterReportingPatch,
  WechatMasterReportingPrefs,
} from '@ihui/types'
import {
  findUserPreferences,
  upsertUserPreference,
  USER_PREFERENCE_GROUPS,
} from '../../db/user-preferences-queries.js'
import { logger } from '../../utils/logger.js'

export const MASTER_REPORT_CATEGORIES: readonly WechatMasterReportCategory[] = [
  'dailyNews',
  'approval',
  'publish',
  'keepalive',
  'scheduled',
  'automation',
  'execution',
  'siteNotice',
  'wechatTransfer',
  'wechatGroupDigest',
] as const

/** 紧急类：免打扰时段内仍推送 */
export const MASTER_REPORT_URGENT_CATEGORIES: ReadonlySet<WechatMasterReportCategory> = new Set([
  'approval',
  'keepalive',
])

const PREF_KEY = 'state'
const CACHE_TTL_MS = 5_000
const cache = new Map<string, { expiresAt: number; value: WechatMasterReportingPrefs }>()

export function defaultMasterReportingPrefs(): WechatMasterReportingPrefs {
  return {
    categories: {
      dailyNews: true,
      approval: true,
      publish: true,
      keepalive: true,
      scheduled: true,
      automation: true,
      execution: true,
      siteNotice: true,
      wechatTransfer: true,
      wechatGroupDigest: true,
    },
    quietHoursEnabled: false,
    quietStart: '22:00',
    quietEnd: '08:00',
    personalWechatTime: '21:00',
  }
}

const HH_MM_RE = /^([01]\d|2[0-3]):[0-5]\d$/

export function isHhMm(value: unknown): value is string {
  return typeof value === 'string' && HH_MM_RE.test(value)
}

/** 把库里的 JSON / 外部输入归一为完整偏好；任何脏字段回落默认值。 */
export function normalizeMasterReporting(raw: unknown): WechatMasterReportingPrefs {
  const base = defaultMasterReportingPrefs()
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return base
  const record = raw as Record<string, unknown>
  const rawCats =
    record.categories && typeof record.categories === 'object' && !Array.isArray(record.categories)
      ? (record.categories as Record<string, unknown>)
      : {}
  for (const category of MASTER_REPORT_CATEGORIES) {
    if (typeof rawCats[category] === 'boolean') base.categories[category] = rawCats[category]
  }
  if (typeof record.quietHoursEnabled === 'boolean')
    base.quietHoursEnabled = record.quietHoursEnabled
  if (isHhMm(record.quietStart)) base.quietStart = record.quietStart
  if (isHhMm(record.quietEnd)) base.quietEnd = record.quietEnd
  if (isHhMm(record.personalWechatTime)) base.personalWechatTime = record.personalWechatTime
  return base
}

export function clearMasterReportingCache(userId?: string): void {
  if (userId) cache.delete(userId)
  else cache.clear()
}

/** 读取偏好；读库失败时按默认全开返回（绝不让设置面故障把通知静音）。 */
export async function readMasterReportingPrefs(
  userId: string,
  opts: { fresh?: boolean } = {},
): Promise<WechatMasterReportingPrefs> {
  if (!userId) return defaultMasterReportingPrefs()
  const now = Date.now()
  const hit = cache.get(userId)
  if (!opts.fresh && hit && hit.expiresAt > now) return hit.value
  try {
    const { list } = await findUserPreferences(userId, USER_PREFERENCE_GROUPS.masterReporting)
    const row = list.find((item) => item.key === PREF_KEY)
    const parsed = row?.value ? JSON.parse(row.value) : null
    const value = normalizeMasterReporting(parsed)
    cache.set(userId, { expiresAt: now + CACHE_TTL_MS, value })
    return value
  } catch (error) {
    logger.warn('[master-reporting] 读取汇报设置失败，按默认全开处理', {
      userId,
      error: error instanceof Error ? error.message : String(error),
    })
    return defaultMasterReportingPrefs()
  }
}

/** 合并补丁并落库；校验由路由 schema 负责，这里再做一次归一防脏写。 */
export async function writeMasterReportingPrefs(
  userId: string,
  patch: WechatMasterReportingPatch,
): Promise<WechatMasterReportingPrefs> {
  const current = await readMasterReportingPrefs(userId, { fresh: true })
  const merged: WechatMasterReportingPrefs = {
    categories: { ...current.categories, ...(patch.categories ?? {}) },
    quietHoursEnabled:
      typeof patch.quietHoursEnabled === 'boolean'
        ? patch.quietHoursEnabled
        : current.quietHoursEnabled,
    quietStart: isHhMm(patch.quietStart) ? patch.quietStart : current.quietStart,
    quietEnd: isHhMm(patch.quietEnd) ? patch.quietEnd : current.quietEnd,
    personalWechatTime: isHhMm(patch.personalWechatTime)
      ? patch.personalWechatTime
      : current.personalWechatTime,
  }
  const normalized = normalizeMasterReporting(merged)
  await upsertUserPreference(
    userId,
    USER_PREFERENCE_GROUPS.masterReporting,
    PREF_KEY,
    JSON.stringify(normalized),
  )
  cache.set(userId, { expiresAt: Date.now() + CACHE_TTL_MS, value: normalized })
  return normalized
}

/** 东八区当天分钟数（中国无夏令时，固定 +480 分钟）。 */
function shanghaiMinutes(now: Date): number {
  const utcMinutes = now.getUTCHours() * 60 + now.getUTCMinutes()
  return (utcMinutes + 8 * 60) % (24 * 60)
}

function parseMinutes(hhmm: string): number {
  const [hourRaw, minuteRaw] = hhmm.split(':')
  return Number(hourRaw ?? 0) * 60 + Number(minuteRaw ?? 0)
}

/** 当前是否落在免打扰时段；起止相等视为未设置，跨午夜时段（22:00–08:00）正确覆盖。 */
export function isQuietHoursNow(
  prefs: Pick<WechatMasterReportingPrefs, 'quietHoursEnabled' | 'quietStart' | 'quietEnd'>,
  now: Date = new Date(),
): boolean {
  if (!prefs.quietHoursEnabled || !isHhMm(prefs.quietStart) || !isHhMm(prefs.quietEnd)) {
    return false
  }
  const start = parseMinutes(prefs.quietStart)
  const end = parseMinutes(prefs.quietEnd)
  if (start === end) return false
  const current = shanghaiMinutes(now)
  return start < end ? current >= start && current < end : current >= start || current < end
}

/** 某类汇报此刻是否允许推微信。 */
export async function isMasterReportEnabled(
  userId: string,
  category: WechatMasterReportCategory,
  now: Date = new Date(),
): Promise<boolean> {
  const prefs = await readMasterReportingPrefs(userId)
  if (prefs.categories[category] === false) return false
  if (isQuietHoursNow(prefs, now) && !MASTER_REPORT_URGENT_CATEGORIES.has(category)) return false
  return true
}
