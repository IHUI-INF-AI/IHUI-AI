// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 用户设置 /settings/*(17 个端点:通知/隐私/偏好/设备/安全日志/会话/导出/清数据/注销)。
 */
import type { FastifyPluginAsync } from 'fastify'
import { z } from 'zod'
import { eq, and } from 'drizzle-orm'
import { success, error } from '../../utils/response.js'
import { db } from '../../db/index.js'
import { users, exportTasks, notificationPreferences } from '@ihui/database'
import { DEFAULT_NOTIFICATION_PREFERENCE_TYPES } from '@ihui/types'
import { isSystemAdminUser, findUserById } from '../../db/queries.js'
import { purgeUserPii } from '../../services/purge-user-pii.js'
import { sendNoticeSmsToPhone } from '../../services/sms-notify.js'
import { setRawRetentionOptOut } from '../../services/raw-retention-optout.js'
import { setCodeIndexEgressOptOut } from '../../services/code-index-egress-consent.js'
import {
  findUserPreferences,
  upsertUserPreference,
  mergeUserPreferenceJson,
  deleteUserPreferencesByGroup,
  deleteUserPreference,
  USER_PREFERENCE_GROUPS,
  type UserPreferenceGroup,
} from '../../db/user-preferences-queries.js'
import { findSecurityLogs } from '../../db/security-logs-queries.js'
import { findActiveSessions, revokeSession } from '../../db/authorizations-queries.js'
import {
  createExportTask,
  findLatestExportTask,
  completeExportTask,
} from '../../db/export-tasks-queries.js'
import { findMyLessons } from '../../db/learn-queries.js'
import { parsePagination } from './_shared.js'
import { isUuidString } from '../../utils/uuid.js'
import { rnGeometry } from '@ihui/design-tokens'

/** 内存导出内容缓存(taskId → content + 过期时间),进程重启后失效。 */
export const exportContentStore = new Map<
  string,
  { content: string; contentType: string; filename: string; expiresAt: Date }
>()

/** F-41: 清理已过期且未被下载的导出正文。 */
function sweepExpiredExportContent(now = Date.now()): void {
  for (const [taskId, entry] of exportContentStore) {
    if (entry.expiresAt.getTime() <= now) exportContentStore.delete(taskId)
  }
}

/** CSV 单元格转义:逗号/引号/换行必须用双引号包住,内部引号翻倍。 */
function csvCell(value: unknown): string {
  const text = value === null || value === undefined ? '' : String(value)
  return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text
}

/** 学习记录 CSV:带 BOM + CRLF,Excel 双击打开不乱码。 */
function buildStudyRecordsCsv(
  rows: {
    lessonId: unknown
    title: unknown
    status: unknown
    progress: unknown
    enrolledAt: unknown
  }[],
): string {
  const header = ['课程ID', '课程名称', '状态', '进度', '报名时间']
  const lines = [header.join(',')]
  for (const row of rows) {
    lines.push(
      [row.lessonId, row.title, row.status, row.progress ?? '', row.enrolledAt ?? '']
        .map(csvCell)
        .join(','),
    )
  }
  return `\uFEFF${lines.join('\r\n')}`
}

/**
 * 通知渠道开关的真正生效表是 notification_preferences（站内信/邮件/短信/移动推送派发时读它），
 * 旧 /settings/notifications 只写 user_preferences 通用键值表，导致界面开关与真实派发脱节。
 * 这里让两个读端写端共用同一份表值：GET 以表为准合并展示，PUT 同步落表；ringtone/soundEnabled
 * 等客户端偏好仍留在通用键值表。
 */
function parseBooleanLike(value: unknown): boolean | undefined {
  if (typeof value === 'boolean') return value
  if (typeof value === 'string') {
    const v = value.trim().toLowerCase()
    if (v === 'true' || v === '1') return true
    if (v === 'false' || v === '0') return false
  }
  return undefined
}

function parseNotificationTypes(value: unknown): string[] | undefined {
  if (Array.isArray(value)) {
    const strings = value.filter((item): item is string => typeof item === 'string')
    return strings.length > 0 ? strings : undefined
  }
  if (typeof value === 'string' && value.trim()) {
    try {
      const parsed: unknown = JSON.parse(value)
      if (Array.isArray(parsed)) {
        const strings = parsed.filter((item): item is string => typeof item === 'string')
        return strings.length > 0 ? strings : undefined
      }
    } catch {
      return undefined
    }
  }
  return undefined
}

const QUIET_HOURS_RE = /^([01]\d|2[0-3]):[0-5]\d$/

const settingsRoutes: FastifyPluginAsync = async (server) => {
  server.get('/settings/notifications', async (request, reply) => {
    const [kv, prefRows] = await Promise.all([
      findUserPreferences(request.userId!, USER_PREFERENCE_GROUPS.notifications),
      db
        .select()
        .from(notificationPreferences)
        .where(eq(notificationPreferences.userId, request.userId!))
        .limit(1),
    ])
    const settings: Record<string, string | null> = Object.fromEntries(
      kv.list.map((r) => [r.key, r.value]),
    )
    const pref = prefRows[0]
    if (pref) {
      settings.emailEnabled = String(pref.emailEnabled)
      settings.smsEnabled = String(pref.smsEnabled)
      settings.inAppEnabled = String(pref.inAppEnabled)
      // 旧端把移动推送叫 pushEnabled，新端叫 mobilePushEnabled，两个名字都回填
      settings.pushEnabled = String(pref.pushEnabled)
      settings.mobilePushEnabled = String(pref.pushEnabled)
      settings.types = JSON.stringify(pref.types ?? [])
      settings.quietHoursEnabled = String(pref.quietHoursEnabled)
      settings.quietHoursStart = pref.quietHoursStart ?? ''
      settings.quietHoursEnd = pref.quietHoursEnd ?? ''
      settings.maxPerHour = String(pref.maxPerHour)
      settings.maxPerDay = String(pref.maxPerDay)
    } else {
      // 表里还没有行（新用户或从未改过）：用表默认值补齐展示，但保留旧键值表里已保存过的开关。
      settings.emailEnabled = settings.emailEnabled ?? 'true'
      settings.smsEnabled = settings.smsEnabled ?? 'false'
      settings.inAppEnabled = settings.inAppEnabled ?? 'true'
      settings.mobilePushEnabled = settings.mobilePushEnabled ?? settings.pushEnabled ?? 'true'
      settings.pushEnabled = settings.mobilePushEnabled
      settings.types = settings.types ?? JSON.stringify(DEFAULT_NOTIFICATION_PREFERENCE_TYPES)
      settings.quietHoursEnabled = settings.quietHoursEnabled ?? 'false'
      settings.quietHoursStart = settings.quietHoursStart ?? ''
      settings.quietHoursEnd = settings.quietHoursEnd ?? ''
      settings.maxPerHour = settings.maxPerHour ?? '20'
      settings.maxPerDay = settings.maxPerDay ?? '100'
    }
    return reply.send(success({ settings }))
  })

  server.get('/settings/privacy', async (request, reply) => {
    const { list } = await findUserPreferences(request.userId!, USER_PREFERENCE_GROUPS.privacy)
    const settings = Object.fromEntries(list.map((r) => [r.key, r.value]))
    return reply.send(success({ settings }))
  })

  /**
   * 部署方全局开关的**只读镜像**(2026-10-03 数据出域合规整改)。
   *
   * 为什么需要它:`IHUI_AUTO_MEMORY` 不是 `NEXT_PUBLIC_` 前缀,不会下发到浏览器,
   * 所以部署方设了 `IHUI_AUTO_MEMORY=0` 之后,隐私页与记忆页仍显示"自动记忆 开启",
   * 而后端**实际不提取** —— 界面与事实相反,比没有这个开关更坏。
   * 本端点把这个布尔补上前端缺的那一半,让界面显示"全局 + 用户"的合取。
   *
   * 极性(两处,别搞反):
   * - env 侧:`IHUI_AUTO_MEMORY` 是"是否**全局开启**",**只有明确的否定字面量
   *   才算关闭**,缺省 = 开启(= 整改前行为)。判定口径与
   *   `apps/ai-service/app/services/auto_memory_optout.py` 的 `_env_global_default()`
   *   逐条对齐 —— 两边必须一致,否则界面显示"开"而后端按"关"跑。
   * - 界面侧:开关是"自动记忆 开/关"(**opt-in**)。合取 `全局 && 用户` 之后
   *   仍然是 opt-in 显示。前端**不要**把这个值当成 opt-out 用。
   *
   * ⚠ 只返回这一个布尔,**不返回任何其它 env 值**。本端点只需回答"全局是否强制关闭
   * 自动记忆",多返回一个键就多泄露一处部署配置(密钥/DSN 之类经手的风险)。
   * 因此这里刻意不写成"把 config 挑几个字段发出去",而是显式列出唯一那个布尔。
   *
   * 无需 body、无副作用,因此是 GET;登录即可见(它只反映部署方的开关,不含用户数据)。
   */
  server.get('/settings/runtime-flags', async (_request, reply) => {
    const raw = (process.env.IHUI_AUTO_MEMORY ?? '').trim().toLowerCase()
    // 只有明确的否定字面量视为关闭;其余(含未设置/空串)一律开启。
    // 与 auto_memory_optout._env_global_default 同一口径 —— 两边若分叉,
    // 界面就会显示与后端相反的状态,那正是本次要消除的缺陷。
    const autoMemoryGloballyEnabled = !(raw === '0' || raw === 'false' || raw === 'off')
    return reply.send(success({ autoMemoryGloballyEnabled }))
  })

  server.get('/settings/preferences', async (request, reply) => {
    const { list } = await findUserPreferences(request.userId!, USER_PREFERENCE_GROUPS.preferences)
    const settings = Object.fromEntries(list.map((r) => [r.key, r.value]))
    return reply.send(success({ settings }))
  })

  const settingsBodySchema = z.record(z.string(), z.unknown())

  server.put('/settings/notifications', async (request, reply) => {
    const parsed = settingsBodySchema.safeParse(request.body ?? {})
    if (!parsed.success) return reply.status(400).send(error(400, '参数错误'))
    const body = parsed.data
    const userId = request.userId!
    const has = (key: string) => Object.prototype.hasOwnProperty.call(body, key)

    // 先把真正决定派发的字段解析出来，非法值在写任何表之前就拒绝。
    const patch: Partial<typeof notificationPreferences.$inferInsert> = {}
    const boolValue = (key: string) => {
      const parsedValue = parseBooleanLike(body[key])
      return parsedValue
    }
    if (has('emailEnabled')) {
      const value = boolValue('emailEnabled')
      if (value === undefined) return reply.status(400).send(error(400, 'emailEnabled 参数错误'))
      patch.emailEnabled = value
    }
    if (has('smsEnabled')) {
      const value = boolValue('smsEnabled')
      if (value === undefined) return reply.status(400).send(error(400, 'smsEnabled 参数错误'))
      patch.smsEnabled = value
    }
    if (has('inAppEnabled')) {
      const value = boolValue('inAppEnabled')
      if (value === undefined) return reply.status(400).send(error(400, '站内通知参数错误'))
      patch.inAppEnabled = value
    }
    if (has('quietHoursEnabled')) {
      const value = boolValue('quietHoursEnabled')
      if (value === undefined) return reply.status(400).send(error(400, '免打扰开关参数错误'))
      patch.quietHoursEnabled = value
    }
    // 移动推送：新端叫 mobilePushEnabled，旧端（RN/小程序）叫 pushEnabled，同落 push_enabled 列
    if (has('mobilePushEnabled') || has('pushEnabled')) {
      const raw = has('mobilePushEnabled') ? body.mobilePushEnabled : body.pushEnabled
      const value = parseBooleanLike(raw)
      if (value === undefined) return reply.status(400).send(error(400, '移动推送参数错误'))
      patch.pushEnabled = value
    }
    if (has('types')) {
      if (body.types === null || body.types === '') {
        patch.types = [...DEFAULT_NOTIFICATION_PREFERENCE_TYPES]
      } else {
        const types = parseNotificationTypes(body.types)
        if (!types) return reply.status(400).send(error(400, '通知类型参数错误'))
        patch.types = types
      }
    }
    const parseQuietTime = (key: 'quietHoursStart' | 'quietHoursEnd') => {
      const raw = body[key] === null || body[key] === undefined ? '' : String(body[key]).trim()
      if (raw === '') return ''
      return QUIET_HOURS_RE.test(raw) ? raw : null
    }
    if (has('quietHoursStart')) {
      const value = parseQuietTime('quietHoursStart')
      if (value === null) return reply.status(400).send(error(400, '静默时段格式应为 HH:mm'))
      patch.quietHoursStart = value === '' ? null : value
    }
    if (has('quietHoursEnd')) {
      const value = parseQuietTime('quietHoursEnd')
      if (value === null) return reply.status(400).send(error(400, '静默时段格式应为 HH:mm'))
      patch.quietHoursEnd = value === '' ? null : value
    }
    const parseLimit = (key: 'maxPerHour' | 'maxPerDay', max: number): number | null => {
      const value = Number(body[key])
      if (!Number.isFinite(value) || value < 0 || value > max) return null
      return Math.floor(value)
    }
    if (has('maxPerHour')) {
      const value = parseLimit('maxPerHour', 1000)
      if (value === null) return reply.status(400).send(error(400, 'maxPerHour 参数错误'))
      patch.maxPerHour = value
    }
    if (has('maxPerDay')) {
      const value = parseLimit('maxPerDay', 10000)
      if (value === null) return reply.status(400).send(error(400, 'maxPerDay 参数错误'))
      patch.maxPerDay = value
    }

    await Promise.all([
      ...Object.entries(body).map(([key, value]) =>
        upsertUserPreference(
          userId,
          USER_PREFERENCE_GROUPS.notifications,
          key,
          value === null || value === undefined ? null : String(value),
        ),
      ),
      ...(Object.keys(patch).length > 0
        ? [
            db
              .insert(notificationPreferences)
              .values({ userId, ...patch })
              .onConflictDoUpdate({
                target: notificationPreferences.userId,
                set: { ...patch, updatedAt: new Date() },
              }),
          ]
        : []),
    ])
    return reply.send(success({ success: true }))
  })

  server.put('/settings/privacy', async (request, reply) => {
    const parsed = settingsBodySchema.safeParse(request.body ?? {})
    if (!parsed.success) return reply.status(400).send(error(400, '参数错误'))
    const body = parsed.data
    const userId = request.userId!
    await Promise.all(
      Object.entries(body).map(([key, value]) =>
        upsertUserPreference(
          userId,
          USER_PREFERENCE_GROUPS.privacy,
          key,
          value === null || value === undefined ? null : String(value),
        ),
      ),
    )
    // 2026-10-03 数据出域合规整改:「不落 LLM 调用原文」这个键不只是存进偏好表,
    // 还要同步进计费热路径读的那份内存缓存(setRawRetentionOptOut 内部会再落库,
    // 所以上面那次 upsert 对这个键其实是重复的 —— 保留它是为了让本路由的
    // "通用 KV"语义对所有键一致,不因某一个键有副作用就让调用方区别对待)。
    // 不同步的后果:用户点了"不留存",库里有记录,但计费路径读的是另一个缓存,
    // 于是**开关看起来生效了、实际仍在留存** —— 这类"装饰性开关"比没有更糟。
    if ('llmRawRetentionOptOut' in body) {
      await setRawRetentionOptOut(userId, String(body.llmRawRetentionOptOut) === 'true')
    }
    // 2026-10-03 数据出域合规整改:「不建代码语义索引」与上面那个键是**同一类**问题,
    // 但坏得更彻底 —— 它之前连一次 setXxxOptOut 都没有,纯粹只写进偏好表,
    // 而闸门在另一个进程(ai-service)读它自己那份 .data,于是**全仓零引用**。
    // 现在 setCodeIndexEgressOptOut 内部会 (a) 落库 (b) 经内部服务通道推给 ai-service,
    // 推完闸门才真的读得到。不同步的后果与上面那条注释同型:开关看起来生效了、
    // 实际仍在出域。
    //
    // 极性:这个键是 **opt-out**(`'true'` = 阻止),与 `llmRawRetentionOptOut` 同向。
    // 注意它与 ai-service 同意表的 `granted`(opt-in)极性相反,转换在
    // setCodeIndexEgressOptOut 内部单点收口,这里只按 opt-out 语义传值。
    if ('codeIndexEgressOptOut' in body) {
      await setCodeIndexEgressOptOut(request, userId, String(body.codeIndexEgressOptOut) === 'true')
    }
    return reply.send(success({ success: true }))
  })

  server.put('/settings/preferences', async (request, reply) => {
    const parsed = settingsBodySchema.safeParse(request.body ?? {})
    if (!parsed.success) return reply.status(400).send(error(400, '参数错误'))
    const body = parsed.data
    const userId = request.userId!
    await Promise.all(
      Object.entries(body).map(([key, value]) =>
        upsertUserPreference(
          userId,
          USER_PREFERENCE_GROUPS.preferences,
          key,
          value === null || value === undefined ? null : String(value),
        ),
      ),
    )
    return reply.send(success({ success: true }))
  })

  // ── 外观与排版云同步(2026-11-15 立)────────────────────────────────────────
  // 单行 JSON 快照:全局配置 + 工作区覆盖 + 单条消息覆盖 + updatedAt。
  // 冲突策略由前端按 updatedAt 比较(新者胜),服务端只做"整包原子读写"。
  // 上限 512KB:足够 1000 条消息覆盖 + 全量配置,同时挡住恶意超长写入
  // (value 是 text 列,不设界等于开放无界存储)。
  const APPEARANCE_GROUP = USER_PREFERENCE_GROUPS.appearance
  const APPEARANCE_KEY = 'state'
  const APPEARANCE_STATE_MAX = 512_000

  const appearanceBodySchema = z.object({
    state: z.string().min(2).max(APPEARANCE_STATE_MAX),
  })

  server.get('/settings/appearance', async (request, reply) => {
    const { list } = await findUserPreferences(request.userId!, APPEARANCE_GROUP)
    const row = list.find((item) => item.key === APPEARANCE_KEY)
    return reply.send(
      success({
        state: row?.value ?? null,
        // 毫秒时间戳交给前端直接比较,避免时区/序列化差异
        updatedAt: row?.updatedAt ? new Date(row.updatedAt).getTime() : null,
      }),
    )
  })

  server.put('/settings/appearance', async (request, reply) => {
    const parsed = appearanceBodySchema.safeParse(request.body ?? {})
    if (!parsed.success) return reply.status(400).send(error(400, '参数错误'))
    await upsertUserPreference(request.userId!, APPEARANCE_GROUP, APPEARANCE_KEY, parsed.data.state)
    return reply.send(success({ success: true }))
  })

  server.delete('/settings/appearance', async (request, reply) => {
    await deleteUserPreferencesByGroup(request.userId!, APPEARANCE_GROUP)
    return reply.send(success({ success: true }))
  })

  // ── 停靠浏览器账号同步(2026-12-20 立)──────────────────────────────────────
  // 整包 JSON 快照(书签/历史/偏好)存 user_preferences 独立 group，零迁移；
  // 客户端先拉远端在本地做条目级合并，再带 baseUpdatedAt 做乐观并发写，
  // 服务端发现云端已被其他设备改过就返回 409，让客户端重拉并重新合并，避免静默覆盖。
  const BROWSER_SYNC_GROUP = USER_PREFERENCE_GROUPS.browserSync
  const BROWSER_SYNC_KEY = 'state'
  const BROWSER_SYNC_STATE_MAX = 2_000_000
  const browserSyncBodySchema = z.object({
    state: z.string().min(2).max(BROWSER_SYNC_STATE_MAX),
    baseUpdatedAt: z.number().int().nullable().optional(),
  })
  const browserSyncBookmarkSchema = z.object({
    id: z.string().min(1).max(200),
    url: z
      .string()
      .min(1)
      .max(4096)
      .refine((v) => /^https?:\/\//i.test(v), 'invalid url'),
    title: z.string().max(2000),
    createdAt: z.number().finite(),
    updatedAt: z.number().finite(),
  })
  const browserSyncHistorySchema = z.object({
    url: z
      .string()
      .min(1)
      .max(4096)
      .refine((v) => /^https?:\/\//i.test(v), 'invalid url'),
    title: z.string().max(2000),
    visitedAt: z.number().finite(),
  })
  const browserSyncTombstonesSchema = z
    .record(z.string().max(4096), z.number().finite())
    .refine((value) => Object.keys(value).length <= 5000, 'too many tombstones')
  const browserSyncStateSchema = z.object({
    version: z.literal(1),
    updatedAt: z.number().finite(),
    bookmarks: z.array(browserSyncBookmarkSchema).max(2000),
    history: z.array(browserSyncHistorySchema).max(500),
    preferences: z.object({
      homePage: z.string().max(4096),
      searchEngine: z.string().max(64),
      blockAds: z.boolean(),
      autofillEnabled: z.boolean(),
      passwordSaveEnabled: z.boolean(),
      // 旧客户端/旧快照没有这一项时按默认值接收，保证向前兼容。
      preferredColorScheme: z.enum(['system', 'light', 'dark']).default('system'),
    }),
    preferencesUpdatedAt: z.number().finite(),
    bookmarkTombstones: browserSyncTombstonesSchema,
    historyTombstones: browserSyncTombstonesSchema,
    historyClearedAt: z.number().finite(),
  })

  server.get('/settings/browser-sync', async (request, reply) => {
    const { list } = await findUserPreferences(request.userId!, BROWSER_SYNC_GROUP)
    const row = list.find((item) => item.key === BROWSER_SYNC_KEY)
    return reply.send(
      success({
        state: row?.value ?? null,
        updatedAt: row?.updatedAt ? new Date(row.updatedAt).getTime() : null,
      }),
    )
  })

  server.put('/settings/browser-sync', async (request, reply) => {
    const parsed = browserSyncBodySchema.safeParse(request.body ?? {})
    if (!parsed.success) return reply.status(400).send(error(400, '参数错误'))
    let stateObject: unknown
    try {
      stateObject = JSON.parse(parsed.data.state)
    } catch {
      return reply.status(400).send(error(400, '同步数据格式错误', 'BROWSER_SYNC_INVALID_STATE'))
    }
    if (!browserSyncStateSchema.safeParse(stateObject).success) {
      return reply.status(400).send(error(400, '同步数据格式错误', 'BROWSER_SYNC_INVALID_STATE'))
    }
    const userId = request.userId!
    const { list } = await findUserPreferences(userId, BROWSER_SYNC_GROUP)
    const current = list.find((item) => item.key === BROWSER_SYNC_KEY)
    const currentUpdatedAt = current?.updatedAt ? new Date(current.updatedAt).getTime() : null
    if (parsed.data.baseUpdatedAt !== undefined && parsed.data.baseUpdatedAt !== currentUpdatedAt) {
      return reply
        .status(409)
        .send(error(409, '云端浏览器数据已更新，请重新同步', 'BROWSER_SYNC_CONFLICT'))
    }
    const row = await upsertUserPreference(
      userId,
      BROWSER_SYNC_GROUP,
      BROWSER_SYNC_KEY,
      parsed.data.state,
    )
    return reply.send(
      success({
        success: true,
        updatedAt: row?.updatedAt ? new Date(row.updatedAt).getTime() : Date.now(),
      }),
    )
  })

  server.delete('/settings/browser-sync', async (request, reply) => {
    await deleteUserPreferencesByGroup(request.userId!, BROWSER_SYNC_GROUP)
    return reply.send(success({ success: true }))
  })

  // ── 侧边栏「自定义」栏(2026-10-16 立)────────────────────────────────────────
  // 用户自选的常用侧边栏功能键,有序。存 user_preferences 的独立 group 'sidebar',
  // 与 'preferences'(主题/语言/时区)分开:两者生命周期与消费方完全不同 ——
  // 混进 preferences 会让「设置页读偏好」把侧边栏配置一并带出,且键名空间互相挤占。
  // 复用同一张表 + 同一组查询函数 ⇒ 零迁移、零新表。
  // 上限 50:自定义栏是"常用"而非"全量",给个上界防止单行 value 无限增长
  // (value 是 text 列,不设限时恶意客户端可写进任意长度)。
  const SIDEBAR_NAV_GROUP = USER_PREFERENCE_GROUPS.sidebar
  const SIDEBAR_NAV_KEY = 'customNav'
  const SIDEBAR_NAV_MAX = 50

  const sidebarNavBodySchema = z.object({
    hrefs: z.array(z.string().min(1).max(200)).max(SIDEBAR_NAV_MAX),
  })

  // 2026-12-30:侧栏宽度/折叠偏好跨设备同步。单独占同一 sidebar 偏好组下的 layout 键，
  // 与 customNav 互不覆盖。2026-12-31 起写入边界直接引用设计令牌（160..220），
  // 客户端用 PATCH 只提交变化字段，服务端合并后回传完整布局，避免两台设备整包互相覆盖。
  const SIDEBAR_LAYOUT_KEY = 'layout'
  const SIDEBAR_LAYOUT_WIDTH_MIN = rnGeometry.sidebarMinWidth
  const SIDEBAR_LAYOUT_WIDTH_MAX = rnGeometry.sidebarMaxWidth
  // 读取侧兼容历史脏值（旧安全边界 100..400），交给前端按当前 UI 档位归一后回写修复。
  const SIDEBAR_LAYOUT_LEGACY_WIDTH_MIN = 100
  const SIDEBAR_LAYOUT_LEGACY_WIDTH_MAX = 400
  const sidebarLayoutSchema = z.object({
    width: z.number().int().min(SIDEBAR_LAYOUT_WIDTH_MIN).max(SIDEBAR_LAYOUT_WIDTH_MAX),
    collapsed: z.boolean(),
  })
  const sidebarLayoutStoredSchema = z.object({
    width: z
      .number()
      .int()
      .min(SIDEBAR_LAYOUT_LEGACY_WIDTH_MIN)
      .max(SIDEBAR_LAYOUT_LEGACY_WIDTH_MAX),
    collapsed: z.boolean(),
  })
  const sidebarLayoutPatchSchema = z
    .object({
      width: z
        .number()
        .int()
        .min(SIDEBAR_LAYOUT_WIDTH_MIN)
        .max(SIDEBAR_LAYOUT_WIDTH_MAX)
        .optional(),
      collapsed: z.boolean().optional(),
    })
    .refine((v) => v.width !== undefined || v.collapsed !== undefined, {
      message: '至少提供一个要更新的字段',
    })

  server.get('/settings/sidebar-nav', async (request, reply) => {
    const { list } = await findUserPreferences(request.userId!, SIDEBAR_NAV_GROUP)
    const row = list.find((r) => r.key === SIDEBAR_NAV_KEY)
    // 解析失败(脏数据/历史格式)按空处理:宁可回到默认态,也不把半个数组喂给前端渲染。
    let hrefs: string[] = []
    if (row?.value) {
      try {
        const parsed: unknown = JSON.parse(row.value)
        if (Array.isArray(parsed)) {
          // 读取侧**不截断**(2026-10-25):上限只管"能写进来多少",不管"能读出去多少"。
          // 在 GET 上 slice 是有损动作 —— 客户端每次改动都把整表 PUT 回来覆盖(见
          // apps/web/src/components/sidebar/use-custom-nav.ts 的"变更上推"),被截掉的尾部
          // 会在用户改任意一项的那一刻永久消失,而且他从头到尾没收到任何提示。
          // 收口点只有 PUT 一处(schema 的 max(SIDEBAR_NAV_MAX)),那才是"拒绝写入"的正解。
          hrefs = parsed.filter((h): h is string => typeof h === 'string')
        }
      } catch {
        hrefs = []
      }
    }
    // exists 必须回:客户端要靠它区分「服务端被显式清空(exists=true, hrefs=[])」与
    // 「从未设置过(exists=false)」。少了这个标记,两者在响应上完全同形,客户端只能把
    // 「读到空」一律当成"没设过"从而把本地旧数据推上去 —— 用户在 A 设备删空的项
    // 会被 B 设备的陈旧缓存原地复活。这是本仓"没判绝不写成判过"的同一型问题。
    return reply.send(success({ hrefs, exists: row !== undefined }))
  })

  server.put('/settings/sidebar-nav', async (request, reply) => {
    const parsed = sidebarNavBodySchema.safeParse(request.body ?? {})
    if (!parsed.success) return reply.status(400).send(error(400, '参数错误'))
    // 去重但保序:同一 href 出现两次会让 React key 冲突,而顺序本身是本接口的语义。
    const seen = new Set<string>()
    const hrefs = parsed.data.hrefs.filter((h) => {
      if (seen.has(h)) return false
      seen.add(h)
      return true
    })
    await upsertUserPreference(
      request.userId!,
      SIDEBAR_NAV_GROUP,
      SIDEBAR_NAV_KEY,
      JSON.stringify(hrefs),
    )
    // 回写成功即 exists=true,与 GET 同形 —— 前端两处解析结果用同一套类型,
    // 少一个字段就会让"写完后本地状态推断"分叉成两套判据。
    return reply.send(success({ hrefs, exists: true }))
  })

  server.get('/settings/sidebar-layout', async (request, reply) => {
    const { list } = await findUserPreferences(request.userId!, SIDEBAR_NAV_GROUP)
    const row = list.find((r) => r.key === SIDEBAR_LAYOUT_KEY)
    let layout: { width: number; collapsed: boolean } | null = null
    if (row?.value) {
      try {
        const parsed = sidebarLayoutStoredSchema.safeParse(JSON.parse(row.value))
        if (parsed.success) layout = parsed.data
      } catch {
        layout = null
      }
    }
    return reply.send(success({ layout, exists: row !== undefined }))
  })

  server.put('/settings/sidebar-layout', async (request, reply) => {
    const parsed = sidebarLayoutSchema.safeParse(request.body ?? {})
    if (!parsed.success) return reply.status(400).send(error(400, '参数错误'))
    await upsertUserPreference(
      request.userId!,
      SIDEBAR_NAV_GROUP,
      SIDEBAR_LAYOUT_KEY,
      JSON.stringify(parsed.data),
    )
    return reply.send(success({ layout: parsed.data, exists: true }))
  })

  server.patch('/settings/sidebar-layout', async (request, reply) => {
    const parsed = sidebarLayoutPatchSchema.safeParse(request.body ?? {})
    if (!parsed.success) return reply.status(400).send(error(400, '参数错误'))
    // 读旧值→合并→落库放在带 advisory lock 的同一事务里，跨实例并发 PATCH 不丢字段。
    const merged = await mergeUserPreferenceJson<{
      width: number
      collapsed: boolean
    }>(request.userId!, SIDEBAR_NAV_GROUP, SIDEBAR_LAYOUT_KEY, (currentValue) => {
      let stored: { width: number; collapsed: boolean } | null = null
      if (currentValue) {
        try {
          const existing = sidebarLayoutStoredSchema.safeParse(JSON.parse(currentValue))
          if (existing.success) stored = existing.data
        } catch {
          stored = null
        }
      }
      // 历史脏宽度在合并时按当前写入边界收口；只改一个字段时另一个字段保留服务端现值。
      const baseWidth = Math.min(
        SIDEBAR_LAYOUT_WIDTH_MAX,
        Math.max(SIDEBAR_LAYOUT_WIDTH_MIN, stored?.width ?? SIDEBAR_LAYOUT_WIDTH_MIN),
      )
      return {
        width: parsed.data.width ?? baseWidth,
        collapsed: parsed.data.collapsed ?? stored?.collapsed ?? false,
      }
    })
    return reply.send(success({ layout: merged, exists: true }))
  })

  server.get('/settings/devices', async (request, reply) => {
    const { list, total } = await findUserPreferences(
      request.userId!,
      USER_PREFERENCE_GROUPS.devices,
    )
    return reply.send(success({ list, total }))
  })

  server.get('/settings/security-logs', async (request, reply) => {
    const q = parsePagination(request, reply)
    if (!q) return
    const result = await findSecurityLogs(request.userId!, q.page, q.pageSize)
    return reply.send(
      success({ list: result.list, total: result.total, page: q.page, pageSize: q.pageSize }),
    )
  })

  server.get('/settings/authorizations', async (request, reply) => {
    const q = parsePagination(request, reply)
    if (!q) return
    const result = await findActiveSessions(request.userId!, q.page, q.pageSize)
    return reply.send(
      success({ list: result.list, total: result.total, page: q.page, pageSize: q.pageSize }),
    )
  })

  server.delete('/settings/authorizations/:id', async (request, reply) => {
    const { id } = request.params as { id: string }
    // 形状闸(2026-09-28 普查收口):下面这些 :id 最终会被喂进 uuid 列,非 uuid 字面量让 Postgres
    // 抛 22P02 invalid input syntax for type uuid,而未被兜住就是 500 —— 于是"这条不存在"与
    // "服务坏了"在响应上完全同形。判据只有一份(utils/uuid.ts 的 isUuidString),闸必须在进 SQL 之前。
    if (!isUuidString(id)) return reply.status(400).send(error(400, 'id 格式不正确'))
    // ok 本身就是 revokeSession 那条 UPDATE 的 RETURNING 命中集(rows.length > 0),
    // 闸后常量 true 与它同值 —— 2026-09-27 改为直接回派生态,消灭"键位上是常量"这一形状。
    const ok = await revokeSession(request.userId!, id)
    if (!ok) return reply.code(404).send(error(404, 'Session not found'))
    return reply.send(success({ revoked: ok }))
  })

  server.get('/settings/export', async (request, reply) => {
    const latest = await findLatestExportTask(request.userId!)
    return reply.send(
      success({
        taskId: latest?.id ?? null,
        status: latest?.status ?? null,
        url: latest?.fileUrl ?? null,
        exportedAt: latest?.completedAt?.toISOString() ?? null,
      }),
    )
  })

  server.post<{ Body?: { format?: string } }>('/settings/export', async (request, reply) => {
    const userId = request.userId!
    const format = request.body?.format === 'csv' ? 'csv' : 'json'
    const task = await createExportTask(userId, 'user_data')

    const [userRow] = await db.select().from(users).where(eq(users.id, userId)).limit(1)
    const [notifPrefs, privacyPrefs, prefPrefs] = await Promise.all([
      findUserPreferences(userId, USER_PREFERENCE_GROUPS.notifications),
      findUserPreferences(userId, USER_PREFERENCE_GROUPS.privacy),
      findUserPreferences(userId, USER_PREFERENCE_GROUPS.preferences),
    ])
    const signups = await findMyLessons(userId, { page: 1, pageSize: 1000 })

    const studyRecords = signups.list.map((s) => ({
      lessonId: s.id,
      title: s.title,
      status: s.signupStatus,
      progress: s.progress,
      enrolledAt: s.signupCreatedAt,
    }))

    const exportData = {
      exportedAt: new Date().toISOString(),
      user: userRow
        ? {
            id: userRow.id,
            nickname: userRow.nickname,
            email: userRow.email,
            phone: userRow.phone,
            avatar: userRow.avatar,
            createdAt: userRow.createdAt,
          }
        : null,
      preferences: {
        notifications: notifPrefs.list,
        privacy: privacyPrefs.list,
        preferences: prefPrefs.list,
      },
      studyRecords,
    }
    const content =
      format === 'csv' ? buildStudyRecordsCsv(studyRecords) : JSON.stringify(exportData, null, 2)
    const contentType =
      format === 'csv' ? 'text/csv; charset=utf-8' : 'application/json; charset=utf-8'
    const filename = `user-data-${userId}-${Date.now()}.${format}`
    const expiresAt = new Date(Date.now() + 60 * 60 * 1000)
    // F-41: 下载端点只会删「被下载的那一条」,未下载的过期正文会一直占内存;
    // 写入前顺手清扫,避免导出正文无界驻留。
    sweepExpiredExportContent()
    exportContentStore.set(task.id, { content, contentType, filename, expiresAt })

    const downloadUrl = `/api/settings/export/${task.id}/download`
    await completeExportTask(task.id, downloadUrl)

    return reply.send(
      success({
        url: downloadUrl,
        filename,
        format,
        expiresAt: expiresAt.toISOString(),
        taskId: task.id,
      }),
    )
  })

  server.get('/settings/export/:taskId/download', async (request, reply) => {
    const taskId = (request.params as { taskId: string }).taskId
    const entry = exportContentStore.get(taskId)
    if (!entry) return reply.status(404).send(error(404, '导出文件不存在或已过期'))
    if (entry.expiresAt < new Date()) {
      exportContentStore.delete(taskId)
      return reply.status(410).send(error(410, '导出文件已过期'))
    }
    const [task] = await db.select().from(exportTasks).where(eq(exportTasks.id, taskId)).limit(1)
    if (!task || task.userId !== request.userId!) {
      return reply.status(403).send(error(403, '无权访问'))
    }
    reply.header('Content-Type', entry.contentType)
    reply.header('Content-Disposition', `attachment; filename="${entry.filename}"`)
    return reply.send(entry.content)
  })

  server.post('/settings/clear-data', async (request, reply) => {
    const userId = request.userId!
    // 2026-10-16 补齐:原清单漏了 'preferences'(主题/语言等)与本次新增的 'sidebar'
    // (侧边栏自定义栏)。漏掉的表现是"清理数据"点完,偏好与侧边栏配置仍在 ——
    // 用户以为清了、实际没清,是本仓明令禁止的"装饰性开关"形态。
    await Promise.all([
      deleteUserPreferencesByGroup(userId, USER_PREFERENCE_GROUPS.notifications),
      deleteUserPreferencesByGroup(userId, USER_PREFERENCE_GROUPS.privacy),
      deleteUserPreferencesByGroup(userId, USER_PREFERENCE_GROUPS.devices),
      deleteUserPreferencesByGroup(userId, USER_PREFERENCE_GROUPS.preferences),
      deleteUserPreferencesByGroup(userId, SIDEBAR_NAV_GROUP),
    ])
    return reply.send(success({ success: true }))
  })

  // 注销前二次校验：短信验证码 或 登录密码，二者必填其一（<code>/<password>）。
  const deleteAccountSchema = z
    .object({
      code: z.string().min(4).max(8).optional(),
      password: z.string().min(1).max(200).optional(),
    })
    .superRefine((v, ctx) => {
      if (!v.code && !v.password) {
        ctx.addIssue({ code: 'custom', message: '请提供短信验证码或登录密码' })
      }
    })

  server.post('/settings/delete-account', async (request, reply) => {
    if (await isSystemAdminUser(request.userId!)) {
      return reply.status(403).send(error(403, '系统内置管理员账户不可注销'))
    }
    const userId = request.userId!

    const parsed = deleteAccountSchema.safeParse(request.body ?? {})
    if (!parsed.success) {
      return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
    }
    const { code, password } = parsed.data

    const user = await findUserById(userId)
    if (!user) return reply.status(404).send(error(404, '用户不存在'))

    // 后端强校验：短信验证码（绑定手机号）或密码，必须通过其一，杜绝「仅前端校验」绕过。
    if (code) {
      if (!user.phone) {
        return reply.status(400).send(error(400, '该账户未绑定手机号，请改用密码验证'))
      }
      const { verifyCode } = await import('../../utils/code-store.js')
      if (!(await verifyCode(user.phone, code))) {
        return reply.status(400).send(error(400, '短信验证码错误或已过期'))
      }
    } else if (password) {
      if (!user.passwordHash) {
        return reply.status(400).send(error(400, '该账户未设置密码，请使用短信验证码'))
      }
      const { verifyPassword } = await import('../../utils/password-crypto.js')
      if (!(await verifyPassword(password, user.passwordHash))) {
        return reply.status(400).send(error(400, '登录密码错误'))
      }
    }

    // 注销 = 立即清除全部 PII（含 KYC/地址/设备/对话/记忆/笔记/推送 token 等）+ 彻底匿名化 + 吊销 token。
    // 幂等：重复调用不报错。
    // 2026-09-27 布尔删除 ack 清账:deleted 由 purgeUserPii 的库侧 RETURNING 证据
    // (users 主行匿名化 UPDATE 的命中集)派生,不再是路由层常量;键名与语义逐字不变。
    const purgeResult = await purgeUserPii(userId)
    // 注销会清空手机号,用注销前捕获的号码发确认短信(安全类,不受通知偏好约束)
    if (user.phone) {
      void sendNoticeSmsToPhone(user.phone, 'account-cancel', {
        bizType: 'auth',
        bizId: `cancel:${userId}`,
      })
    }
    return reply.send(success({ success: true, deleted: purgeResult.userRowAnonymized, userId }))
  })

  server.put('/settings', async (request, reply) => {
    const userId = request.userId!
    const body = z
      .object({
        notifications: z.record(z.string(), z.unknown()).optional(),
        privacy: z.record(z.string(), z.unknown()).optional(),
        preferences: z.record(z.string(), z.unknown()).optional(),
      })
      .safeParse(request.body ?? {})
    if (!body.success) return reply.status(400).send(error(400, '参数错误'))
    const groups: Array<[UserPreferenceGroup, Record<string, unknown> | undefined]> = [
      [USER_PREFERENCE_GROUPS.notifications, body.data.notifications],
      [USER_PREFERENCE_GROUPS.privacy, body.data.privacy],
      [USER_PREFERENCE_GROUPS.preferences, body.data.preferences],
    ]
    for (const [group, obj] of groups) {
      if (!obj) continue
      await Promise.all(
        Object.entries(obj).map(([key, value]) =>
          upsertUserPreference(userId, group, key, value === null ? null : String(value)),
        ),
      )
    }
    return reply.send(success({ success: true }))
  })

  server.delete<{ Params: { deviceId: string } }>(
    '/settings/devices/:deviceId',
    async (request, reply) => {
      const { deviceId } = request.params
      if (!deviceId) return reply.status(400).send(error(400, '缺少 deviceId'))
      // removed 由 deleteUserPreference 的 RETURNING 命中集派生(2026-09-27):
      // 旧形态丢弃委托回报、无条件回 true —— "没有这条设备偏好"与"删除成功"同形。
      const removed = await deleteUserPreference(
        request.userId!,
        USER_PREFERENCE_GROUPS.devices,
        deviceId,
      )
      return reply.send(success({ success: true, deviceId, removed }))
    },
  )

  server.get('/settings/delete-account/status', async (request, reply) => {
    const [row] = await db
      .select({ status: users.status, updatedAt: users.updatedAt })
      .from(users)
      .where(eq(users.id, request.userId!))
      .limit(1)
    if (!row) return reply.status(404).send(error(404, '用户不存在'))
    const isScheduled = row.status === 0
    return reply.send(
      success({
        isScheduled,
        scheduledDate: isScheduled ? (row.updatedAt?.toISOString() ?? null) : null,
        canCancel: isScheduled,
      }),
    )
  })

  server.post('/settings/delete-account/cancel', async (request, reply) => {
    await db
      .update(users)
      .set({ status: 1, updatedAt: new Date() })
      .where(and(eq(users.id, request.userId!), eq(users.status, 0)))
    return reply.send(success({ success: true, cancelled: true }))
  })
}

export default settingsRoutes
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
