// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 首页「最新动态」播报条数据装配(纯函数,无 React 依赖,单测直接打这里)。
 *
 * 2026-12-19 李总要求公告栏「自动更新、最吸睛」:应用更新/能力上新、活动、
 * 公告都要主动告知用户。数据面四条来源、全部来自后台实时接口:
 * 1) 自动动态 GET /api/home/highlights —— 应用最新版本(应用更新)+ 能力上新(feat 提交
 *    自动清洗),全自动无需人工发公告;应用更新打「更新」徽标并可点去下载页;
 * 2) 后台公告 GET /api/announcements?platform=web —— type=update 打「上新」徽标;
 * 3) 后台活动 GET /api/activities —— 按当前时间算「活动(进行中)」/「预告(即将开始)」,
 *    已结束或超过 UPCOMING_WINDOW_MS 的活动不上条(公开接口返回全部 published,含已结束);
 * 4) 都没数据时由 Marquee 回落 i18n 静态兜底(本模块只产出空数组)。
 *
 * 排序(越靠前越吸睛):置顶公告 → 进行中活动 → 自动动态(应用更新/能力上新) →
 * 上新类公告 → 其余公告 → 即将开始活动;同类内维持各自的时间序
 * (公告按发布时间倒序,活动按列表原序)。最多 TICKER_LIMIT 条。
 */

export type TickerKind =
  | 'update'
  | 'app-update'
  | 'activity-live'
  | 'activity-soon'
  | 'notice'
  | 'warning'
  | 'maintenance'

export interface TickerItem {
  /** 带来源前缀的唯一键(ann-/act-/auto-),防止不同来源 id 撞车 */
  id: string
  /** 播报正文:公告标题 / 活动标题 / 自动动态文案 */
  text: string
  kind: TickerKind
  /** 点击去向:公告详情 / 活动详情 / 应用下载页;能力上新无独立详情页时为空 */
  href?: string
  /** 7 天内新发布的条目打 NEW 标 */
  isNew: boolean
}

/** 后端 /api/home/highlights 自动动态条目(应用更新 + 能力上新) */
export interface TickerHighlight {
  id: string
  kind: 'app-update' | 'feature'
  text: string
  href?: string
  publishedAt?: string
  isNew?: boolean
  /** 后台置顶：排在普通自动动态之前、进行中活动之后 */
  pinned?: boolean
}

export interface TickerAnnouncement {
  id: string
  title: string
  type?: string
  isPinned?: boolean
  publishedAt?: string
  expiresAt?: string
}

export interface TickerActivity {
  id: string
  slug: string
  title: string
  startAt?: string
  endAt?: string
  status?: string
}

/** 播报条最多展示条数(条数太多会变成一条甩不完的流水) */
export const HOME_TICKER_LIMIT = 10
/** 新公告 NEW 标时效 */
export const TICKER_NEW_WINDOW_MS = 7 * 24 * 60 * 60 * 1000
/** 活动预告提前上条的窗口:只预告 14 天内开始的活动 */
export const TICKER_UPCOMING_WINDOW_MS = 14 * 24 * 60 * 60 * 1000

/** 无 expiresAt 时的自动保鲜期:过期的旧公告自动下条,避免「最新动态」长期挂着旧内容 */
const TICKER_UPDATE_MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000
const TICKER_MAINTENANCE_MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000
const TICKER_WARNING_MAX_AGE_MS = 30 * 24 * 60 * 60 * 1000
const TICKER_NOTICE_MAX_AGE_MS = 30 * 24 * 60 * 60 * 1000
const TICKER_CST_OFFSET_MS = 8 * 60 * 60 * 1000

/**
 * 维护通知标题里常写「12 月 10 日凌晨」:按北京时间取该日期次日零点为过期点,
 * 这样即使后台忘了填 expiresAt,过了维护日也会自动下条。
 */
function maintenanceTitleExpiryMs(title: string, now: number): number | null {
  const m = /(?:(\d{4})\s*年\s*)?(\d{1,2})\s*月\s*(\d{1,2})\s*日/.exec(title)
  if (!m) return null
  const month = Number(m[2])
  const day = Number(m[3])
  if (month < 1 || month > 12 || day < 1 || day > 31) return null
  const yearNow = new Date(now + TICKER_CST_OFFSET_MS).getUTCFullYear()
  let year = m[1] ? Number(m[1]) : yearNow
  let expiry = Date.UTC(year, month - 1, day + 1, 0, 0, 0) - TICKER_CST_OFFSET_MS
  // 未写年份且命中的日期在半年之后,视为上一年的旧维护通知(跨年期间仍能正确下条)
  if (!m[1] && expiry - now > 180 * 24 * 60 * 60 * 1000) {
    expiry = Date.UTC(year - 1, month - 1, day + 1, 0, 0, 0) - TICKER_CST_OFFSET_MS
  }
  return expiry
}

function isAnnouncementExpired(a: TickerAnnouncement, now: number): boolean {
  const explicit = toTime(a.expiresAt)
  if (Number.isFinite(explicit)) return explicit <= now
  const published = toTime(a.publishedAt)
  if (a.type === 'maintenance') {
    const parsed = maintenanceTitleExpiryMs(a.title, now)
    if (parsed !== null) return parsed <= now
    return Number.isFinite(published) && now - published > TICKER_MAINTENANCE_MAX_AGE_MS
  }
  if (!Number.isFinite(published)) return false
  const maxAge =
    a.type === 'warning'
      ? TICKER_WARNING_MAX_AGE_MS
      : a.type === 'update'
        ? TICKER_UPDATE_MAX_AGE_MS
        : TICKER_NOTICE_MAX_AGE_MS
  return now - published > maxAge
}

function kindOfAnnouncement(type: string | undefined): TickerKind {
  switch (type) {
    case 'update':
      return 'update'
    case 'warning':
      return 'warning'
    case 'maintenance':
      return 'maintenance'
    default:
      return 'notice'
  }
}

function toTime(value: string | undefined): number {
  const t = value ? Date.parse(value) : Number.NaN
  return Number.isFinite(t) ? t : Number.NaN
}

/** 把「公告 + 活动 + 全自动动态」装配成播报条列表(空数据返回空数组) */
export function buildHomeTickerItems(
  announcements: readonly TickerAnnouncement[],
  activities: readonly TickerActivity[],
  now: number = Date.now(),
  highlights: readonly TickerHighlight[] = [],
): TickerItem[] {
  // 防御性排序:后端已置顶+时间倒序,这里再排一次防数据源变化；过期公告先行剔除
  const sortedAnns = [...announcements]
    .filter((a) => !isAnnouncementExpired(a, now))
    .sort((a, b) => {
      if (!!a.isPinned !== !!b.isPinned) return a.isPinned ? -1 : 1
      const ta = toTime(a.publishedAt)
      const tb = toTime(b.publishedAt)
      return (Number.isFinite(tb) ? tb : 0) - (Number.isFinite(ta) ? ta : 0)
    })

  const toAnnItem = (a: TickerAnnouncement): TickerItem => {
    const published = toTime(a.publishedAt)
    const isNew =
      Number.isFinite(published) && now - published >= 0 && now - published <= TICKER_NEW_WINDOW_MS
    return {
      id: `ann-${a.id}`,
      text: a.title,
      kind: kindOfAnnouncement(a.type),
      href: `/news/announcements/${a.id}`,
      isNew,
    }
  }

  const pinned = sortedAnns.filter((a) => a.isPinned).map(toAnnItem)
  const normal = sortedAnns.filter((a) => !a.isPinned).map(toAnnItem)
  // 上新类公告优先于普通通知/提醒,仍保持各自发布时间序
  const updates = normal.filter((i) => i.kind === 'update')
  const others = normal.filter((i) => i.kind !== 'update')

  const live: TickerItem[] = []
  const soon: TickerItem[] = []
  for (const a of activities) {
    if (!a?.slug || !a?.title) continue
    // 公开接口按 status=published 过滤;非 published 的脏数据不上条
    if (a.status && a.status !== 'published') continue
    const start = toTime(a.startAt)
    const end = toTime(a.endAt)
    // 取不到结束时间无法判断是否仍在进行,不上条;已结束不上条
    if (!Number.isFinite(end) || end <= now) continue
    const item: TickerItem = {
      id: `act-${a.id}`,
      text: a.title,
      kind: 'activity-live',
      href: `/activities/${a.slug}`,
      isNew: false,
    }
    if (Number.isFinite(start) && start > now) {
      if (start - now > TICKER_UPCOMING_WINDOW_MS) continue
      soon.push({ ...item, kind: 'activity-soon' })
    } else {
      live.push(item)
    }
  }

  const pinnedAuto: TickerItem[] = []
  const auto: TickerItem[] = []
  for (const h of highlights) {
    if (!h?.id || !h?.text) continue
    const published = toTime(h.publishedAt)
    const isNew =
      h.isNew ??
      (Number.isFinite(published) &&
        now - published >= 0 &&
        now - published <= TICKER_NEW_WINDOW_MS)
    const item: TickerItem = {
      id: `auto-${h.id}`,
      text: h.text,
      kind: h.kind === 'app-update' ? 'app-update' : 'update',
      ...(h.href ? { href: h.href } : {}),
      isNew,
    }
    if (h.pinned) pinnedAuto.push(item)
    else auto.push(item)
  }

  const seen = new Set<string>()
  const merged = [...pinned, ...pinnedAuto, ...live, ...auto, ...updates, ...others, ...soon]
  return merged
    .filter((item) => {
      const key = item.text.trim()
      if (!key || seen.has(key)) return false
      seen.add(key)
      return true
    })
    .slice(0, HOME_TICKER_LIMIT)
}
