// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import type { FastifyPluginAsync } from 'fastify'
import { z } from 'zod'
import { env } from 'node:process'
import { sql, and, eq, inArray } from 'drizzle-orm'
import { authenticate } from '../plugins/auth.js'
import { requireAdmin } from '../plugins/require-permission.js'
import { success, error, emptyToUndefined } from '../utils/response.js'
import { db } from '../db/index.js'
import { deviceTokens, userPreferences } from '@ihui/database'
import {
  sendPushBatch,
  detectPushProvider,
  isHuaweiPushConfigured,
  isHuaweiHarmonyPushConfigured,
  type PushMessage,
  type PushResult,
} from '../services/push-provider.js'
import { resolveTruncation } from '../services/agent-runtime/session-store.js'
import { USER_PREFERENCE_GROUPS } from '../db/user-preferences-queries.js'
import {
  resolveAndroidNotificationTarget,
  ANDROID_DEFAULT_CHANNEL_ID,
} from '@ihui/shared/notifications/ringtone'

/** 通知偏好键(与设置页/端侧同步:铃声 id 与声音开关,同落 group=notifications)。 */
const NOTIFICATION_PREF_KEYS = ['ringtone', 'soundEnabled'] as const

// =============================================================================
// Zod schemas
// =============================================================================

const registerDeviceSchema = z.object({
  deviceToken: z.string().min(1).max(500),
  deviceType: z.string().max(50).optional(),
  /** 推送厂商通道：huawei / huawei-harmony / fcm / expo；旧客户端不传，保持原有自动分流。 */
  pushProvider: z.enum(['huawei', 'huawei-harmony', 'fcm', 'expo', 'getui']).optional(),
  /** 国产 ROM 可达性统计用；客户端从 expo-device 读取，服务端只存不推断。 */
  manufacturer: z.string().max(50).optional(),
  deviceModel: z.string().max(100).optional(),
  osVersion: z.string().max(50).optional(),
  appVersion: z.string().max(50).optional(),
})

const sendPushBodySchema = z.object({
  title: z.string().min(1).max(100),
  body: z.string().min(1).max(500),
  clickUrl: z.url().optional(),
  data: z.record(z.string(), z.unknown()).optional(),
  /**
   * 华为自分类 category（可选，仅管理端显式指定时下发）。
   * 只能按消息真实内容填写已获批的类型：WORK=工作事项提醒，IM=即时聊天；其余不传。
   */
  category: z.enum(['IM', 'WORK', 'MARKETING']).optional(),
  /** 指定设备 token 列表；若不提供则按 memberId 推送 */
  tokens: z.array(z.string().min(1).max(500)).max(100).optional(),
  /** 按 memberId 推送（需配合 admin 鉴权） */
  memberIds: z.array(z.uuid()).max(100).optional(),
})

/** device_tokens 的 platform 列必填且长度 20:从 deviceType 归一,认不出时落 web。 */
function resolveDevicePlatform(
  deviceType: string | undefined,
): 'ios' | 'android' | 'harmony' | 'web' {
  const value = deviceType?.toLowerCase()
  if (value === 'ios' || value === 'android' || value === 'harmony' || value === 'web') return value
  return 'web'
}

/** F-682:单次群发收件人上限,超出部分截断并在响应中如实标注。 */
const PUSH_RECIPIENT_LIMIT = 10000

interface NotificationPrefs {
  ringtone: string | null
  soundEnabled: string | null
}

/**
 * 批量读取一批用户的通知偏好(ringtone / soundEnabled,group=notifications),一次
 * inArray 查询,禁止 N 次单查。查询抛错时 catch + warn 后返回空 map,调用方据此回落
 * 兜底渠道 —— 偏好缺失/读失败/未知铃声都绝不阻塞推送。
 */
async function loadNotificationPreferences(
  userIds: string[],
): Promise<Map<string, NotificationPrefs>> {
  const map = new Map<string, NotificationPrefs>()
  const uniqueIds = [...new Set(userIds)]
  if (uniqueIds.length === 0) return map
  try {
    const prefRows = await db
      .select({
        userId: userPreferences.userId,
        key: userPreferences.key,
        value: userPreferences.value,
      })
      .from(userPreferences)
      .where(
        and(
          eq(userPreferences.group, USER_PREFERENCE_GROUPS.notifications),
          inArray(userPreferences.userId, uniqueIds),
          inArray(userPreferences.key, [...NOTIFICATION_PREF_KEYS]),
        ),
      )
    for (const row of prefRows) {
      let entry = map.get(row.userId)
      if (!entry) {
        entry = { ringtone: null, soundEnabled: null }
        map.set(row.userId, entry)
      }
      if (row.key === 'ringtone') entry.ringtone = row.value
      else if (row.key === 'soundEnabled') entry.soundEnabled = row.value
    }
  } catch (e) {
    console.warn(`[push] 读取通知偏好失败,回落默认渠道: ${(e as Error).message}`)
    return new Map()
  }
  return map
}

// =============================================================================
// 用户端路由（注册/注销设备 token）
// =============================================================================

export const pushRoutes: FastifyPluginAsync = async (server) => {
  // POST /push/devices/register - 用户注册设备 token
  // 2026-11-08 修 F-680:改用 device_tokens(user_id uuid + token 唯一索引)。
  // 旧实现把 users.id(UUID)写进教育域通知设备表的 member_id(integer) ⇒ 100% 22P02,
  // 且 ON CONFLICT (device_token) 无唯一索引可匹配。
  server.post('/push/devices/register', async (request, reply) => {
    await authenticate(request)
    const parsed = registerDeviceSchema.safeParse(request.body)
    if (!parsed.success) {
      return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
    }
    const userId = request.userId!
    const {
      deviceToken,
      deviceType,
      pushProvider,
      manufacturer,
      deviceModel,
      osVersion,
      appVersion,
    } = parsed.data
    const now = new Date()
    const platform = resolveDevicePlatform(deviceType)
    // upsert：同 token 已存在（device_tokens.token 唯一索引）则刷新归属与状态
    await db
      .insert(deviceTokens)
      .values({
        userId,
        token: deviceToken,
        platform,
        pushProvider: pushProvider ?? null,
        deviceType: deviceType ?? null,
        manufacturer: manufacturer ?? null,
        deviceModel: deviceModel ?? null,
        osVersion: osVersion ?? null,
        appVersion: appVersion ?? null,
        isActive: true,
        lastUsedAt: now,
        updatedAt: now,
      })
      .onConflictDoUpdate({
        target: deviceTokens.token,
        set: {
          userId,
          platform,
          pushProvider: pushProvider ?? null,
          deviceType: deviceType ?? null,
          manufacturer: manufacturer ?? null,
          deviceModel: deviceModel ?? null,
          osVersion: osVersion ?? null,
          appVersion: appVersion ?? null,
          isActive: true,
          lastUsedAt: now,
          updatedAt: now,
        },
      })
    return reply.send(success({ registered: true }))
  })

  // POST /push/devices/unregister - 用户注销设备 token
  server.post('/push/devices/unregister', async (request, reply) => {
    await authenticate(request)
    const { deviceToken } = z
      .object({ deviceToken: z.string().min(1).max(500) })
      .parse(request.body)
    // 归属校验:WHERE 必须同时带 token 与 user_id,否则知道他人 device token 即可静默停掉对方推送。
    // 先取现值、按键比较:已停用的行不重复推进 updatedAt(它是增量读的消费源)。
    const existing = await db
      .select({ isActive: deviceTokens.isActive })
      .from(deviceTokens)
      .where(and(eq(deviceTokens.token, deviceToken), eq(deviceTokens.userId, request.userId!)))
      .limit(1)
    if (existing.length === 0) {
      return reply.status(404).send(error(404, '设备不存在或不属于当前用户'))
    }
    if (existing[0]?.isActive) {
      const changed: { isActive: boolean; updatedAt?: Date } = { isActive: false }
      changed.updatedAt = new Date()
      await db
        .update(deviceTokens)
        .set(changed)
        .where(and(eq(deviceTokens.token, deviceToken), eq(deviceTokens.userId, request.userId!)))
    }
    return reply.send(success({ unregistered: true, removed: 1 }))
  })

  // GET /push/provider - 查询当前推送 provider 与各通道配置状态
  server.get('/push/provider', async (_request, reply) => {
    // expo 不占 provider 名：它按 **token 形态**（ExponentPushToken[...]）分流，无需自持
    // FCM 私钥即可用。单独给出 expo=true，否则只注册了 Expo token 的管理端会看到
    // provider=stub 而误判"没有通道"（SDB-47 的 fail-closed 口径不能被误读成没配置）。
    const env = process.env
    return reply.send(
      success({
        provider: detectPushProvider(),
        expo: true,
        fcm: Boolean(env.FCM_PROJECT_ID && env.FCM_SERVICE_ACCOUNT_KEY),
        getui: Boolean(env.GETUI_APP_ID && env.GETUI_APP_KEY && env.GETUI_MASTER_SECRET),
        // 厂商通道需要"服务端凭据 + 手机端 SDK/CID"两件齐备才算真可达。
        // 2026-12-23 修:华为是否可用必须读真实配置,不能写死 false —— 客户端按它
        // 决定发 HMS token 还是回落 FCM,写死会导致配置了华为却永远收不到。
        vendor: {
          huawei: isHuaweiPushConfigured(),
          huaweiHarmony: isHuaweiHarmonyPushConfigured(),
          xiaomi: false,
          oppo: false,
          vivo: false,
          unipush: false,
        },
      }),
    )
  })

  // GET /push/templates - 客户端可订阅的微信小程序订阅消息模板列表
  // 返回真实微信模板 ID(环境变量配置,如 WX_MINI_REMIND_TMPL_ID),
  // 客户端直接把 id 传给 requestSubscribeMessage(tmplIds);未配置任何模板时返回空列表。
  server.get('/push/templates', async (_request, reply) => {
    const list: Array<{ id: string; code: string; title: string; variables: null }> = []
    if (env.WX_MINI_REMIND_TMPL_ID) {
      list.push({
        id: env.WX_MINI_REMIND_TMPL_ID,
        code: 'edu_fee_reminder',
        title: '待付款提醒',
        variables: null,
      })
    }
    return reply.send(success({ list, total: list.length }))
  })
}

// =============================================================================
// 失效 token 清理（2026-11-26）
// =============================================================================

/**
 * 上游明确表示"这个 token 已经不存在"的错误判定——只有命中才允许置 isActive=false。
 *
 * 反例必须留在射程外：超时、限流、鉴权失败、网络不可达都是"这次没发成"，
 * 不是"设备没了"；按后者处理会把好设备永久打成静音，且用户不会自己回来开启。
 */
const DEAD_TOKEN_ERROR_PATTERNS: readonly RegExp[] = [
  /DeviceNotRegistered/i,
  /InvalidRegistration/i,
  /NotRegistered/i,
  /invalid registration token/i,
  /unregistered/i,
]

export function isDeadTokenError(err: string | undefined): boolean {
  return typeof err === 'string' && DEAD_TOKEN_ERROR_PATTERNS.some((re) => re.test(err))
}

/** 按投递序对齐取失效 token（sendPushBatch 保序；长度不等只取可靠前缀，不瞎猜）。 */
export function collectDeadTokens(
  targets: readonly string[],
  results: readonly PushResult[],
): string[] {
  const limit = Math.min(targets.length, results.length)
  const dead: string[] = []
  for (let i = 0; i < limit; i += 1) {
    const result = results[i]
    if (result && !result.success && isDeadTokenError(result.error)) {
      dead.push(targets[i] as string)
    }
  }
  return dead
}

/** 管理员发送时从 device_tokens.push_provider 还原的显式厂商路由。 */
type HuaweiTargetProvider = 'huawei' | 'huawei-harmony'

function huaweiProviderOf(
  pushProvider: string | null | undefined,
): HuaweiTargetProvider | undefined {
  return pushProvider === 'huawei' || pushProvider === 'huawei-harmony' ? pushProvider : undefined
}

/** 按 token 批量查注册时记录的厂商；查询失败时降级为旧自动分流，不阻断投递。 */
async function loadHuaweiTokenProviders(
  tokens: readonly string[],
): Promise<Map<string, HuaweiTargetProvider>> {
  const providers = new Map<string, HuaweiTargetProvider>()
  if (tokens.length === 0) return providers
  try {
    const rows = await db
      .select({ token: deviceTokens.token, pushProvider: deviceTokens.pushProvider })
      .from(deviceTokens)
      .where(inArray(deviceTokens.token, [...tokens]))
    for (const row of rows) {
      const provider = huaweiProviderOf(row.pushProvider)
      if (provider) providers.set(row.token, provider)
    }
  } catch (e) {
    console.warn(`[push] 管理端发送读取设备厂商失败，按旧逻辑自动分流: ${(e as Error).message}`)
  }
  return providers
}

/** 批量置失效。失败只 warn：清理是卫生动作，绝不因它让推送响应失败或 500。 */
async function deactivateDeadTokens(tokens: readonly string[]): Promise<number> {
  if (tokens.length === 0) return 0
  try {
    const changed = { isActive: false }
    await db
      .update(deviceTokens)
      .set({ ...changed, updatedAt: new Date() })
      .where(and(inArray(deviceTokens.token, [...tokens]), eq(deviceTokens.isActive, true)))
    return tokens.length
  } catch (e) {
    console.warn(`[push] 失效 token 清理失败（不影响本次投递结果）: ${(e as Error).message}`)
    return 0
  }
}

// =============================================================================
// 管理员路由（发送推送）
// =============================================================================

export const adminPushRoutes: FastifyPluginAsync = async (server) => {
  server.addHook('preHandler', requireAdmin)

  // POST /push/send - 发送推送（支持按 tokens 或 memberIds）
  server.post('/push/send', async (request, reply) => {
    const parsed = sendPushBodySchema.safeParse(request.body)
    if (!parsed.success) {
      return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
    }
    const { title, body: msgBody, clickUrl, data, category, tokens, memberIds } = parsed.data

    const message: PushMessage = {
      title,
      body: msgBody,
      clickUrl,
      data,
      ...(category ? { category } : {}),
    }
    // SDB-47:未配置通道时每条结果都是 success:false(failed=total),但管理端仅看 failed
    // 无法区分「全部投递失败」与「根本没配通道」,故在响应顶层带出 provider(=stub 即桩)。
    const provider = detectPushProvider()

    // 1. 优先使用显式 tokens。该分支没有用户上下文,读不到个人偏好 ⇒ 落兜底渠道
    //    `default`(等价历史行为),不带 sound;不按铃声分渠道。
    if (tokens && tokens.length > 0) {
      const defaultMessage: PushMessage = { ...message, channelId: ANDROID_DEFAULT_CHANNEL_ID }
      // 注册时写入的厂商必须带回目标：HMS token 与 FCM token 都是长随机串，
      // 缺 provider 会把华为 token 送进 FCM 并被拒收（O51 真机验收实测）。
      const providersByToken = await loadHuaweiTokenProviders(tokens)
      const results = await sendPushBatch(
        tokens.map((t) => {
          const provider = providersByToken.get(t)
          return provider ? { token: t, provider } : { token: t }
        }),
        defaultMessage,
      )
      const deactivated = await deactivateDeadTokens(collectDeadTokens(tokens, results))
      const successCount = results.filter((r) => r.success).length
      return reply.send(
        success({
          provider,
          total: results.length,
          success: successCount,
          failed: results.length - successCount,
          results,
          ...(deactivated > 0 ? { deactivated } : {}),
        }),
      )
    }

    // 2. 按 memberIds(user uuid)查询激活的设备 token
    if (memberIds && memberIds.length > 0) {
      // F-682:收件人查询必须有上限,避免超大群发把结果集与内存一次打满;
      // 多取 1 条用于判断是否被截断,并在响应中如实标注(不静默截断)。
      const rows = await db
        .select({
          token: deviceTokens.token,
          userId: deviceTokens.userId,
          pushProvider: deviceTokens.pushProvider,
        })
        .from(deviceTokens)
        .where(and(inArray(deviceTokens.userId, memberIds), eq(deviceTokens.isActive, true)))
        .limit(PUSH_RECIPIENT_LIMIT + 1)
      const { truncated } = resolveTruncation(rows, PUSH_RECIPIENT_LIMIT, 'probed')
      if (truncated) {
        console.warn(
          `[push] 收件人超过上限 ${PUSH_RECIPIENT_LIMIT},已截断: memberIds=${memberIds.length}`,
        )
      }
      const activeRows = rows.slice(0, PUSH_RECIPIENT_LIMIT)
      if (activeRows.length === 0) {
        return reply.send(
          success({
            provider,
            total: 0,
            success: 0,
            failed: 0,
            results: [],
            note: '指定用户无激活设备',
          }),
        )
      }

      // 一次 inArray 批量读这批判用户的铃声/声音偏好(禁止 N 次单查)。
      // 失败安全:偏好查询抛错必须 catch + warn 后整体回落兜底渠道,绝不因偏好读不到
      // 让推送失败或返回 500;用户在偏好表无任何行 ⇒ 同样回落 `default`(历史行为)。
      const prefByUser = await loadNotificationPreferences(activeRows.map((r) => r.userId))

      // 按 Android 投递目标(channelId)分组:同一渠道的 token 合成一批投递,消息带上
      // 渠道与音源;静音渠道不带 sound。结果合并回原响应形状,条数不丢。
      const groups = new Map<
        string,
        {
          targets: Array<{ token: string; provider?: HuaweiTargetProvider }>
          channelId: string
          sound?: string
        }
      >()
      for (const row of activeRows) {
        const prefs = prefByUser.get(row.userId)
        const target = prefs
          ? resolveAndroidNotificationTarget({
              ringtone: prefs.ringtone,
              soundEnabled: prefs.soundEnabled,
            })
          : { channelId: ANDROID_DEFAULT_CHANNEL_ID }
        let group = groups.get(target.channelId)
        if (!group) {
          group = { targets: [], channelId: target.channelId, sound: target.sound }
          groups.set(target.channelId, group)
        }
        const provider = huaweiProviderOf(row.pushProvider)
        group.targets.push({ token: row.token, ...(provider ? { provider } : {}) })
      }

      const results: PushResult[] = []
      const deadTokens: string[] = []
      for (const group of groups.values()) {
        const groupMessage: PushMessage = {
          ...message,
          channelId: group.channelId,
          ...(group.sound ? { sound: group.sound } : {}),
        }
        const batch = await sendPushBatch(group.targets, groupMessage)
        results.push(...batch)
        // sendPushBatch 保序 ⇒ 用同组 targets 对齐取失效 token（结果被分组重排，
        // 不能拿全量 activeRows 的下标去对）。
        deadTokens.push(
          ...collectDeadTokens(
            group.targets.map((t) => t.token),
            batch,
          ),
        )
      }
      const deactivated = await deactivateDeadTokens(deadTokens)
      const successCount = results.filter((r) => r.success).length
      return reply.send(
        success({
          provider,
          total: results.length,
          success: successCount,
          failed: results.length - successCount,
          results,
          ...(deactivated > 0 ? { deactivated } : {}),
          ...(truncated ? { truncated: true, note: '收件人超过上限,已截断' } : {}),
        }),
      )
    }

    return reply.status(400).send(error(400, '必须提供 tokens 或 memberIds'))
  })

  // GET /push/devices - 设备列表（分页 + 筛选）
  // 2026-11-08 修 F-680:读取路径同样接到 device_tokens;member_id 作为兼容别名保留,
  // 实际过滤列为 user_id(uuid)。
  server.get('/push/devices', async (request, reply) => {
    const { page, pageSize, memberId, isActive } = z
      .object({
        page: z.coerce.number().int().min(1).default(1),
        pageSize: z.coerce.number().int().min(1).max(100).default(20),
        memberId: z.transform(emptyToUndefined).pipe(z.uuid().optional()),
        isActive: z.transform(emptyToUndefined).pipe(z.enum(['true', 'false']).optional()),
      })
      .parse(request.query)

    const conds = []
    if (memberId !== undefined) conds.push(sql`user_id = ${memberId}::uuid`)
    if (isActive !== undefined) conds.push(sql`is_active = ${isActive === 'true'}`)
    const where =
      conds.length > 0 ? sql.join(['WHERE', sql.join(conds, sql` AND `)], sql` `) : sql``

    const offset = (page - 1) * pageSize
    const listRows = await db.execute(sql`
      SELECT id, user_id AS member_id, device_type, token AS device_token,
             is_active, created_at, updated_at
      FROM device_tokens
      ${where}
      ORDER BY updated_at DESC
      LIMIT ${pageSize} OFFSET ${offset}
    `)
    const countRows = await db.execute(sql`
      SELECT count(*)::int AS count FROM device_tokens ${where}
    `)
    const total = (countRows as unknown as Array<{ count: number }>)[0]?.count ?? 0
    return reply.send(success({ list: listRows, total, page, pageSize }))
  })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
