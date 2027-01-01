// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 用户级移动端系统推送服务（2026-11-29 立）。
 *
 * 为什么单独一层：
 * - 业务事件（任务完成/失败/提问/审批/站内通知）只需要说"给这个人弹一条"，
 *   不应该各自去查 token、偏好、渠道、死 token 清理；
 * - Expo token 与 FCM token 形态不同，sendPush 已按 token 形态分流，本层只负责收件人集合；
 * - 用户偏好（push_enabled、soundEnabled、ringtone）只在**下发前**读一次，避免各调用点漂移。
 *
 * 边界：本层只发移动端系统推送，不写 notifications 表、不发 WS —— 站内信与实时同步
 * 仍由 business-notify / notification-worker 负责；本层失败不会让站内信失败。
 */

import { errorMessage } from '@ihui/shared/utils/error-messages'
import { and, eq, inArray } from 'drizzle-orm'
import { deviceTokens, notificationPreferences, type Notification } from '@ihui/database'
import { db } from '../db/index.js'
import { findUserPreferences, USER_PREFERENCE_GROUPS } from '../db/user-preferences-queries.js'
import {
  isHuaweiPushConfigured,
  isHuaweiHarmonyPushConfigured,
  sendPushBatch,
  type HuaweiPushCategory,
  type PushMessage,
  type PushResult,
} from './push-provider.js'
import { isDeadPushTokenError } from './push-token-error.js'
import {
  resolveAndroidNotificationTarget,
  type AndroidNotificationTarget,
} from '@ihui/shared/notifications/ringtone'
import { logger } from '../utils/logger.js'
import { createRedisClient, FAST_FAIL_REDIS_OPTIONS } from '../plugins/redis.js'
import type { Redis } from 'ioredis'
import { randomUUID } from 'node:crypto'

interface MobilePushInput {
  userId: string
  title: string
  body: string
  /** 业务载荷；会与通知 id/type 合并后原样进 Expo/FCM data */
  data?: Record<string, unknown>
  /** 仅用于日志和偏好判断；不进入通知正文 */
  type?: string
  /** 深链 URL（Web Push / FCM webpush 用；移动端点击优先读 data.kind） */
  clickUrl?: string
  /** 指定 Android 渠道；不传则按用户铃声偏好解析 */
  channelId?: string
  /** 强制静音（系统公告/低优先级事件） */
  silent?: boolean
  /** 锁屏隐私：正文换成通用文案，FCM 再带 visibility=PRIVATE。 */
  sensitive?: boolean
}

interface MobilePushResult {
  /** 至少一条发到上游 */
  sent: boolean
  /** 没有可发目标（未注册/推送关闭） */
  skipped: boolean
  reason?: string
  /** 上游逐 token 结果 */
  results: PushResult[]
  /** 本次被判定失效并停用的 token 数 */
  deactivated: number
  /** 上游瞬时故障的原始错误（用于写库/看板；成功或规则抑制时为空） */
  error?: string
}

/** 读取用户推送偏好；表不存在行时按"开启"处理（与 preferences 默认一致）。 */
async function loadPushPreference(userId: string): Promise<{
  pushEnabled: boolean
  types: string[] | null
  quietHoursEnabled: boolean
  quietHoursStart: string | null
  quietHoursEnd: string | null
  maxPerHour: number
  maxPerDay: number
  ringtone: string | undefined
  soundEnabled: string | undefined
}> {
  const [prefsRows, userPrefs] = await Promise.all([
    db
      .select({
        pushEnabled: notificationPreferences.pushEnabled,
        types: notificationPreferences.types,
        quietHoursEnabled: notificationPreferences.quietHoursEnabled,
        quietHoursStart: notificationPreferences.quietHoursStart,
        quietHoursEnd: notificationPreferences.quietHoursEnd,
        maxPerHour: notificationPreferences.maxPerHour,
        maxPerDay: notificationPreferences.maxPerDay,
      })
      .from(notificationPreferences)
      .where(eq(notificationPreferences.userId, userId))
      .limit(1),
    findUserPreferences(userId, USER_PREFERENCE_GROUPS.notifications).catch(() => ({
      list: [],
      total: 0,
    })),
  ])
  const prefs = prefsRows[0]
  const byKey = new Map(userPrefs.list.map((p) => [p.key, p.value]))
  return {
    pushEnabled: prefs?.pushEnabled ?? true,
    types: prefs?.types ?? null,
    quietHoursEnabled: prefs?.quietHoursEnabled ?? false,
    quietHoursStart: prefs?.quietHoursStart ?? null,
    quietHoursEnd: prefs?.quietHoursEnd ?? null,
    maxPerHour: prefs?.maxPerHour ?? 20,
    maxPerDay: prefs?.maxPerDay ?? 100,
    ringtone: byKey.get('ringtone') ?? undefined,
    soundEnabled: byKey.get('soundEnabled') ?? undefined,
  }
}

/** "HH:mm" 解析成当天分钟数；非法值返回 null（坏配置不得误伤全量推送）。 */
function parseClockMinutes(value: string | null | undefined): number | null {
  if (!value) return null
  const match = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(value.trim())
  if (!match) return null
  return Number(match[1]) * 60 + Number(match[2])
}

/**
 * 用户所在产品时区（中国）的当前分钟数。
 * 服务端可能部署在任意时区，不能拿进程本地时间直接和用户设置的 "HH:mm" 比。
 */
function currentProductMinutes(): number {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Shanghai',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(new Date())
  const hour = Number(parts.find((p) => p.type === 'hour')?.value ?? '0')
  const minute = Number(parts.find((p) => p.type === 'minute')?.value ?? '0')
  return hour * 60 + minute
}

/** 静默时段支持跨午夜（22:00-07:00）；配置缺一端/非法即不启用。 */
function isQuietHours(
  prefs: Pick<
    Awaited<ReturnType<typeof loadPushPreference>>,
    'quietHoursEnabled' | 'quietHoursStart' | 'quietHoursEnd'
  >,
): boolean {
  if (!prefs.quietHoursEnabled) return false
  const start = parseClockMinutes(prefs.quietHoursStart)
  const end = parseClockMinutes(prefs.quietHoursEnd)
  if (start === null || end === null || start === end) return false
  const now = currentProductMinutes()
  return start < end ? now >= start && now < end : now >= start || now < end
}

/**
 * 跨实例频控（2026-11-30 起）：Redis ZSET 滑动窗口。
 *
 * 不用 notifications.push_sent_at 统计：该字段对"无 token/用户关推/静默时段"同样落戳，
 * 把它们算进额度会让一次静默直接把额度吃光，反而制造新的漏推。
 * 蓝绿双实例共用 Redis，额度按用户全局收敛；Redis 不可用时才回退进程内窗口，
 * 宁可短时按实例放宽，也不能让频控故障阻断推送。
 */
const PUSH_RATE_KEY_PREFIX = 'ihui:pushrate:'
const PUSH_RATE_KEY_TTL_SEC = 2 * 24 * 60 * 60

const PUSH_RATE_LIMIT_LUA = `
local key = KEYS[1]
local now = tonumber(ARGV[1])
local dayWindow = tonumber(ARGV[2])
local hourWindow = tonumber(ARGV[3])
local maxPerDay = tonumber(ARGV[4])
local maxPerHour = tonumber(ARGV[5])
redis.call('ZREMRANGEBYSCORE', key, 0, now - dayWindow)
local dayCount = redis.call('ZCARD', key)
local hourCount = redis.call('ZCOUNT', key, now - hourWindow, '+inf')
if maxPerDay > 0 and dayCount >= maxPerDay then return 1 end
if maxPerHour > 0 and hourCount >= maxPerHour then return 1 end
return 0
`

let pushRateRedis: Redis | null | undefined
let pushRateRedisDisabled = false

/** 测试注入：传 null 强制走进程内窗口，避免单测去连真 Redis。 */

function getPushRateRedis(): Redis | null {
  if (pushRateRedisDisabled) return pushRateRedis ?? null
  if (pushRateRedis !== undefined) return pushRateRedis
  // vitest 环境不进真实网络；其余环境惰性建立一条 fail-fast 连接。
  if (process.env.VITEST || process.env.NODE_ENV === 'test') {
    pushRateRedis = null
    return null
  }
  try {
    pushRateRedis = createRedisClient(
      (err) => logger.warn('mobile-push: 频控 Redis 异常，回退进程内窗口', { err: err.message }),
      FAST_FAIL_REDIS_OPTIONS,
    )
  } catch (err) {
    logger.warn('mobile-push: 频控 Redis 建立失败，回退进程内窗口', { err })
    pushRateRedis = null
  }
  return pushRateRedis
}

const memoryPushRateBuckets = new Map<string, number[]>()

function isOverMemoryPushRateLimit(userId: string, maxPerHour: number, maxPerDay: number): boolean {
  if (maxPerHour <= 0 && maxPerDay <= 0) return false
  const now = Date.now()
  const dayWindow = 24 * 60 * 60 * 1000
  const hourWindow = 60 * 60 * 1000
  const stamps = (memoryPushRateBuckets.get(userId) ?? []).filter((t) => now - t < dayWindow)
  if (stamps.length === 0) {
    memoryPushRateBuckets.delete(userId)
  } else {
    memoryPushRateBuckets.set(userId, stamps)
  }
  if (maxPerDay > 0 && stamps.length >= maxPerDay) return true
  if (maxPerHour > 0 && stamps.filter((t) => now - t < hourWindow).length >= maxPerHour) {
    return true
  }
  return false
}

function recordMemoryPushSent(userId: string): void {
  const now = Date.now()
  const stamps = memoryPushRateBuckets.get(userId) ?? []
  stamps.push(now)
  memoryPushRateBuckets.set(userId, stamps)
}

async function isOverPushRateLimit(
  userId: string,
  maxPerHour: number,
  maxPerDay: number,
): Promise<boolean> {
  if (maxPerHour <= 0 && maxPerDay <= 0) return false
  const redis = getPushRateRedis()
  if (!redis) return isOverMemoryPushRateLimit(userId, maxPerHour, maxPerDay)
  try {
    const result = (await redis.eval(
      PUSH_RATE_LIMIT_LUA,
      1,
      `${PUSH_RATE_KEY_PREFIX}${userId}`,
      Date.now(),
      24 * 60 * 60 * 1000,
      60 * 60 * 1000,
      maxPerDay,
      maxPerHour,
    )) as number
    return Number(result) === 1
  } catch (err) {
    logger.warn('mobile-push: 频控 Redis 查询失败，回退进程内窗口', { err, userId })
    return isOverMemoryPushRateLimit(userId, maxPerHour, maxPerDay)
  }
}

async function recordPushSent(userId: string): Promise<void> {
  const redis = getPushRateRedis()
  if (!redis) {
    recordMemoryPushSent(userId)
    return
  }
  const key = `${PUSH_RATE_KEY_PREFIX}${userId}`
  try {
    await redis
      .multi()
      .zadd(key, Date.now(), `${Date.now()}:${randomUUID()}`)
      .expire(key, PUSH_RATE_KEY_TTL_SEC)
      .exec()
  } catch (err) {
    logger.warn('mobile-push: 频控 Redis 记失败，回退进程内窗口', { err, userId })
    recordMemoryPushSent(userId)
  }
}

/** 敏感业务前缀：命中后锁屏只展示通用文案，避免工资/财务/安全信息在锁屏泄露。 */
const SENSITIVE_TYPE_PREFIXES = [
  'hr_',
  'fin_',
  'finance_',
  'salary_',
  'withdrawal_',
  'payment_',
  'security_',
  'contract_',
  'invoice_',
] as const

/** 判断一条通知是否属于锁屏隐私面；data.sensitive=true 可显式覆盖。 */
export function isSensitiveNotification(
  type: string | null | undefined,
  data?: Record<string, unknown> | null,
): boolean {
  if (data?.sensitive === true) return true
  const kind = typeof data?.kind === 'string' ? data.kind.toLowerCase() : ''
  const normalized = kind || (type ?? '').toLowerCase()
  return SENSITIVE_TYPE_PREFIXES.some((prefix) => normalized.startsWith(prefix))
}

/** 锁屏可见的通用正文；完整内容仍在站内信/通知中心。 */
export const SENSITIVE_PUSH_BODY = '你有一条新通知，解锁后查看'

/**
 * 已通过华为 AGC 自分类权益审批的业务类型（Android 与 Harmony 应用均已激活）：
 * - WORK：用户主动发起的 AI/委派任务、审批待办与进度、自动化任务结果；
 * - IM：点对点/群聊天消息（预留，当前后端尚无聊天离线推送调用点）。
 * 未列出的类型（营销、账单、学费、社保、社交关注等）一律不传 category，
 * 由华为归入资讯营销类，避免把非工作消息错标成高优先级触发违规处罚。
 */
const HUAWEI_WORK_NOTIFICATION_KEYS = new Set([
  'ai_task',
  'ai_question',
  'ai_error',
  'task_dispatch',
  'task_approval',
  'subagent_task',
  'automation',
  'hr_leave_approval',
])
const HUAWEI_IM_NOTIFICATION_KEYS = new Set(['chat_message', 'im_message'])

/** 按通知真实业务类型解析华为自分类 category；不匹配时返回 undefined（默认资讯营销）。 */
export function resolveHuaweiPushCategory(
  type: string | null | undefined,
  data?: Record<string, unknown> | null,
): HuaweiPushCategory | undefined {
  const kind = typeof data?.kind === 'string' ? data.kind.toLowerCase() : ''
  const normalizedType = (type ?? '').toLowerCase()
  const key = kind || normalizedType
  if (HUAWEI_WORK_NOTIFICATION_KEYS.has(key) || HUAWEI_WORK_NOTIFICATION_KEYS.has(normalizedType)) {
    return 'WORK'
  }
  if (HUAWEI_IM_NOTIFICATION_KEYS.has(key) || HUAWEI_IM_NOTIFICATION_KEYS.has(normalizedType)) {
    return 'IM'
  }
  return undefined
}

/**
 * 给一个用户的所有激活设备发系统推送。
 * 绝不抛错：返回结构化结果，调用方按业务需要决定是否重试。
 */
/** 组装最终推送给系统通道的消息；锁屏隐私在这一层统一替换标题/正文。 */
export function buildMobilePushMessage(
  input: MobilePushInput,
  android: AndroidNotificationTarget,
): PushMessage {
  const category = resolveHuaweiPushCategory(input.type, input.data)
  return {
    title: input.sensitive ? '新通知' : input.title,
    body: input.sensitive ? SENSITIVE_PUSH_BODY : input.body,
    ...(category ? { category } : {}),
    ...(input.clickUrl ? { clickUrl: input.clickUrl } : {}),
    ...(input.data
      ? {
          data: {
            ...input.data,
            ...(input.type ? { type: input.type } : {}),
            ...(input.sensitive ? { sensitive: true } : {}),
          },
        }
      : {}),
    ...(android.channelId ? { channelId: android.channelId } : {}),
    ...(input.sensitive ? { visibility: 'private' as const } : {}),
    /**
     * Android 声音由 channel 决定（自定义铃声/静音渠道）；
     * iOS 没有 channel，这里只在非静音时请求系统默认提示音，不能把 Android 的
     * ringtone_xxx 资源名透传给 iOS（iOS 会因找不到同名 caf 而静音）。
     */
    ...(android.sound ? { sound: 'default' } : {}),
  }
}

/** 服务端缺凭据/鉴权失败属于永久无通道，不应按瞬时故障重试或计入退回率。 */
export function isPermanentPushChannelError(
  result: Pick<PushResult, 'provider' | 'error'>,
): boolean {
  if (result.provider === 'stub') return true
  const err = result.error ?? ''
  return [
    'push_not_configured',
    'FCM_PROJECT_ID 未配置',
    'GETUI_APP_ID 未配置',
    'HUAWEI_PUSH_APP_ID/SECRET 未配置',
    'HUAWEI_HARMONY_PUSH_PROJECT_ID 未配置',
    'Huawei Harmony access token 获取失败',
    'Huawei Harmony JWT 生成失败',
  ].some((marker) => err.includes(marker))
}

export async function sendMobilePushToUser(input: MobilePushInput): Promise<MobilePushResult> {
  try {
    const prefs = await loadPushPreference(input.userId)
    if (!prefs.pushEnabled) {
      return { sent: false, skipped: true, reason: 'push_disabled', results: [], deactivated: 0 }
    }
    if (input.type && prefs.types && !prefs.types.includes(input.type)) {
      return { sent: false, skipped: true, reason: 'type_disabled', results: [], deactivated: 0 }
    }
    if (isQuietHours(prefs)) {
      return { sent: false, skipped: true, reason: 'quiet_hours', results: [], deactivated: 0 }
    }
    if (await isOverPushRateLimit(input.userId, prefs.maxPerHour, prefs.maxPerDay)) {
      return { sent: false, skipped: true, reason: 'rate_limited', results: [], deactivated: 0 }
    }

    const tokens = await db
      .select({
        id: deviceTokens.id,
        token: deviceTokens.token,
        platform: deviceTokens.platform,
        pushProvider: deviceTokens.pushProvider,
      })
      .from(deviceTokens)
      .where(and(eq(deviceTokens.userId, input.userId), eq(deviceTokens.isActive, true)))
    if (tokens.length === 0) {
      return { sent: false, skipped: true, reason: 'no_tokens', results: [], deactivated: 0 }
    }

    const android: AndroidNotificationTarget = input.silent
      ? { channelId: 'msg-silent' }
      : input.channelId
        ? { channelId: input.channelId }
        : resolveAndroidNotificationTarget({
            ringtone: prefs.ringtone,
            soundEnabled: prefs.soundEnabled,
          })

    const message = buildMobilePushMessage(input, android)

    const results = await sendPushBatch(
      tokens.map((t) => ({
        token: t.token,
        ...(t.pushProvider === 'huawei' && isHuaweiPushConfigured()
          ? { provider: 'huawei' as const }
          : {}),
        ...(t.pushProvider === 'huawei-harmony' && isHuaweiHarmonyPushConfigured()
          ? { provider: 'huawei-harmony' as const }
          : {}),
      })),
      message,
    )

    const deadTokenIds: string[] = []
    let transientError: string | undefined
    let permanentNoChannel = false
    results.forEach((result, index) => {
      if (result.success) return
      const err = result.error ?? ''
      if (isPermanentPushChannelError(result)) {
        permanentNoChannel = true
        return
      }
      if (isDeadPushTokenError(err)) {
        const token = tokens[index]
        if (token) deadTokenIds.push(token.id)
        return
      }
      transientError = err || 'push failed'
    })

    if (deadTokenIds.length > 0) {
      try {
        const changed = { isActive: false }
        await db
          .update(deviceTokens)
          .set({ ...changed, updatedAt: new Date() })
          .where(inArray(deviceTokens.id, deadTokenIds))
      } catch (err) {
        logger.warn('mobile-push: 停用死 token 失败', { err, userId: input.userId })
      }
    }

    const sent = results.filter((r) => r.success).length
    if (sent > 0) await recordPushSent(input.userId)
    const failed = results.length - sent
    if (failed > 0) {
      logger.warn('mobile-push: 部分/全部未送达', {
        userId: input.userId,
        type: input.type,
        title: input.title,
        sent,
        failed,
        permanentNoChannel,
        transientError,
      })
    }
    return {
      sent: sent > 0,
      skipped: false,
      ...(sent === 0 && permanentNoChannel ? { reason: 'push_not_configured' } : {}),
      ...(sent === 0 && deadTokenIds.length > 0 && deadTokenIds.length === results.length
        ? { reason: 'all_tokens_unregistered' }
        : {}),
      ...(sent === 0 && transientError ? { reason: transientError } : {}),
      ...(transientError ? { error: transientError } : {}),
      results,
      deactivated: deadTokenIds.length,
    }
  } catch (err) {
    logger.warn('mobile-push: 发送异常', {
      err,
      userId: input.userId,
      type: input.type,
    })
    return {
      sent: false,
      skipped: false,
      reason: errorMessage(err),
      error: errorMessage(err),
      results: [],
      deactivated: 0,
    }
  }
}

/** 把 notifications 表的一行转成移动推送；标题/正文为空时用兜底文案。 */
export function notificationToMobilePush(notification: Notification): MobilePushInput {
  const data =
    notification.data && typeof notification.data === 'object' && !Array.isArray(notification.data)
      ? (notification.data as Record<string, unknown>)
      : undefined
  const sensitive = isSensitiveNotification(notification.type, data)
  return {
    userId: notification.userId,
    title: notification.title || '新通知',
    body: notification.content || notification.title || '你有一条新通知',
    ...(sensitive ? { sensitive: true } : {}),
    data: {
      ...(data ?? {}),
      notificationId: notification.id,
      type: notification.type,
    },
    type: notification.type,
    clickUrl:
      typeof data?.clickUrl === 'string'
        ? data.clickUrl
        : typeof data?.url === 'string'
          ? data.url
          : undefined,
  }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠