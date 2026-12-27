// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 移动端统计聚合查询(2026-08-06 立)。
 *
 * 数据源(均为项目真实表):
 * - visit_logs:页面访问日志(user_id/session_id/url/user_agent/created_at)
 * - analytics_events:行为埋点事件(user_id/created_at)
 * - llm_call_logs:LLM 调用流水(user_id/created_at)
 * - users:用户表(created_at)
 *
 * DAU/会话/趋势等口径:
 * - 活跃用户 = visit_logs + analytics_events + llm_call_logs 三者 user_id 去重
 * - 会话数 = visit_logs 当日 distinct session_id
 * - "今日"按 Asia/Shanghai 日界(与 relay-stats 一致),避免 UTC 漏算
 */
import { toRows } from '../utils/sql-rows.js'
import { sql } from 'drizzle-orm'
import { dbRead } from './index.js'
import { bizDayStartUtc, bizDayKey } from '../utils/biz-day.js'
import {
  externalLlmCallCondition,
  notInternalUserSql,
} from '../services/external-business-scope.js'

/** 安全提取 db.execute 结果为数组(兼容 postgres.js 数组 / {rows} 两种形态)。 */

function num(v: unknown): number {
  if (typeof v === 'number') return v
  if (typeof v === 'string') {
    const n = Number(v)
    return Number.isFinite(n) ? n : 0
  }
  return 0
}

// ===== 时区工具:Asia/Shanghai 日界(UTC 表示)=====
// 日界算法唯一出口 = utils/biz-day.ts(守门 246);此处只留名字转发,不再复算。

/** 把 Date 转成 Shanghai 本地 YYYY-MM-DD(供趋势填充使用)。 */
function shanghaiDateKey(d: Date): string {
  return bizDayKey(d)
}

interface DauPoint {
  date: string
  dau: number
}

interface DeviceSlice {
  name: string
  percent: number
}

interface TopPage {
  path: string
  visits: number
}

/** 最近 24h 活跃用户数(visit_logs/analytics_events/llm_call_logs 的 user_id 去重)。 */
export async function getActiveUsers(since: Date): Promise<number> {
  const rows = await dbRead.execute(sql`
    SELECT COUNT(*)::int AS count FROM (
      SELECT user_id FROM visit_logs
      WHERE user_id IS NOT NULL AND created_at >= ${since} AND ${notInternalUserSql(sql`visit_logs.user_id`)}
      UNION
      SELECT user_id FROM analytics_events
      WHERE user_id IS NOT NULL AND created_at >= ${since} AND ${notInternalUserSql(sql`analytics_events.user_id`)}
      UNION
      SELECT user_id FROM llm_call_logs
      WHERE user_id IS NOT NULL AND created_at >= ${since}
        AND ${externalLlmCallCondition(sql`metadata`, sql`llm_call_logs.user_id`)}
    ) t
  `)
  return num(toRows(rows)[0]?.count)
}

/** 当日新增注册用户数(users.created_at 落在当日 Shanghai 日界内)。 */
export async function getNewUsers(dayStart: Date, nextDayStart: Date): Promise<number> {
  const rows = await dbRead.execute(sql`
    SELECT COUNT(*)::int AS count FROM users
    WHERE created_at >= ${dayStart} AND created_at < ${nextDayStart}
      AND ${notInternalUserSql(sql`users.id`)}
  `)
  return num(toRows(rows)[0]?.count)
}

/** 当日会话数(visit_logs 当日 distinct session_id)。 */
export async function getSessions(dayStart: Date, nextDayStart: Date): Promise<number> {
  const rows = await dbRead.execute(sql`
    SELECT COUNT(DISTINCT session_id)::int AS count FROM visit_logs
    WHERE session_id IS NOT NULL AND session_id <> ''
      AND created_at >= ${dayStart} AND created_at < ${nextDayStart}
      AND ${notInternalUserSql(sql`visit_logs.user_id`)}
  `)
  return num(toRows(rows)[0]?.count)
}

/** 近 N 日 DAU 趋势(按 Shanghai 日界分组去重,缺日期补 0,保证折线图连续)。 */
export async function getDauTrend(days: number): Promise<DauPoint[]> {
  const since = bizDayStartUtc(days - 1)
  const rows = await dbRead.execute(sql`
    SELECT day, COUNT(DISTINCT user_id)::int AS dau FROM (
      SELECT to_char(created_at AT TIME ZONE 'Asia/Shanghai', 'YYYY-MM-DD') AS day, user_id
      FROM visit_logs
      WHERE user_id IS NOT NULL AND created_at >= ${since}
        AND ${notInternalUserSql(sql`visit_logs.user_id`)}
      UNION ALL
      SELECT to_char(created_at AT TIME ZONE 'Asia/Shanghai', 'YYYY-MM-DD') AS day, user_id
      FROM analytics_events
      WHERE user_id IS NOT NULL AND created_at >= ${since}
        AND ${notInternalUserSql(sql`analytics_events.user_id`)}
      UNION ALL
      SELECT to_char(created_at AT TIME ZONE 'Asia/Shanghai', 'YYYY-MM-DD') AS day, user_id
      FROM llm_call_logs
      WHERE user_id IS NOT NULL AND created_at >= ${since}
        AND ${externalLlmCallCondition(sql`metadata`, sql`llm_call_logs.user_id`)}
    ) t
    GROUP BY day ORDER BY day
  `)

  const byDate = new Map<string, number>()
  for (const r of toRows(rows)) {
    byDate.set(String(r['day'] ?? ''), num(r['dau']))
  }

  const result: DauPoint[] = []
  for (let i = days - 1; i >= 0; i--) {
    const key = shanghaiDateKey(bizDayStartUtc(i))
    result.push({ date: key, dau: byDate.get(key) ?? 0 })
  }
  return result
}

/** 设备分布(基于 visit_logs.user_agent 分桶: iOS / Android / 其他),无记录返回空数组。 */
export async function getDeviceDistribution(since: Date): Promise<DeviceSlice[]> {
  // F-697: 分桶下推到 SQL,只回 3 行;不再把全部 distinct user_agent 拉回进程
  // 后逐行正则归并(数万行全量传输 + 无 LIMIT 遍历)。
  const rows = await dbRead.execute(sql`
    SELECT
      CASE
        WHEN lower(user_agent) LIKE '%iphone%' OR lower(user_agent) LIKE '%ipad%' OR lower(user_agent) LIKE '%ipod%' THEN 'iOS'
        WHEN lower(user_agent) LIKE '%android%' THEN 'Android'
        ELSE 'others'
      END AS device,
      COUNT(*)::int AS visits
    FROM visit_logs
    WHERE user_agent IS NOT NULL AND user_agent <> '' AND created_at >= ${since}
      AND ${notInternalUserSql(sql`visit_logs.user_id`)}
    GROUP BY 1
  `)
  const raw = toRows(rows)
  if (raw.length === 0) return []

  let ios = 0
  let android = 0
  let other = 0
  for (const r of raw) {
    const device = String(r['device'] ?? '')
    const visits = num(r['visits'])
    if (device === 'iOS') ios += visits
    else if (device === 'Android') android += visits
    else other += visits
  }
  const total = ios + android + other
  if (total <= 0) return []
  const round = (n: number): number => Math.round((n / total) * 1000) / 10
  return [
    { name: 'iOS', percent: round(ios) },
    { name: 'Android', percent: round(android) },
    { name: 'others', percent: round(other) },
  ]
}

interface TopPagesResult {
  pages: TopPage[]
  /** 统计窗口内全部页面访问量(供前端计算真实占比,分母)。 */
  totalVisits: number
}

/** Top 页面(基于 visit_logs.url 聚合,截取 pathname),无记录返回空数组。 */
export async function getTopPages(since: Date, limit: number): Promise<TopPagesResult> {
  const rows = await dbRead.execute(sql`
    SELECT url, COUNT(*)::int AS visits FROM visit_logs
    WHERE url IS NOT NULL AND url <> '' AND created_at >= ${since}
      AND ${notInternalUserSql(sql`visit_logs.user_id`)}
    GROUP BY url ORDER BY visits DESC LIMIT ${limit}
  `)
  const totalRows = await dbRead.execute(sql`
    SELECT COUNT(*)::int AS count FROM visit_logs
    WHERE url IS NOT NULL AND url <> '' AND created_at >= ${since}
      AND ${notInternalUserSql(sql`visit_logs.user_id`)}
  `)
  return {
    pages: toRows(rows).map((r) => ({
      path: extractPath(String(r['url'] ?? '')),
      visits: num(r['visits']),
    })),
    totalVisits: num(toRows(totalRows)[0]?.count),
  }
}

/**
 * 崩溃率(窗口内崩溃数 / 会话数,百分比,2 位小数)。
 * 崩溃数来自 crash_reports(各端全局错误捕获上报,2026-08-06 起);
 * 会话数来自 visit_logs distinct session_id,与 sessions 口径一致。
 * 窗口内无会话数据返回 null(前端显示"暂无数据",避免 0/0 造假)。
 */
export async function getCrashRate(since: Date): Promise<number | null> {
  const [crashRows, sessionRows] = await Promise.all([
    dbRead.execute(sql`
      SELECT COUNT(*)::int AS count FROM crash_reports
      WHERE created_at >= ${since}
    `),
    dbRead.execute(sql`
      SELECT COUNT(DISTINCT session_id)::int AS count FROM visit_logs
      WHERE session_id IS NOT NULL AND session_id <> '' AND created_at >= ${since}
        AND ${notInternalUserSql(sql`visit_logs.user_id`)}
    `),
  ])
  const crashes = num(toRows(crashRows)[0]?.count)
  const sessions = num(toRows(sessionRows)[0]?.count)
  if (sessions <= 0) return null
  return Math.round((crashes / sessions) * 10000) / 100
}

/** 从 URL 提取 pathname(非法/相对路径兜底原样返回)。 */
function extractPath(url: string): string {
  if (!url) return '-'
  try {
    const u = new URL(url)
    const path = u.pathname || '/'
    return path.length > 1 ? path.replace(/\/+$/, '') : path
  } catch {
    const idx = url.indexOf('?')
    const path = idx >= 0 ? url.slice(0, idx) : url
    return path.length > 1 ? path.replace(/\/+$/, '') : '/'
  }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
