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

import { and, eq, inArray } from 'drizzle-orm'
import {
  deviceTokens,
  notificationPreferences,
  type Notification,
} from '@ihui/database'
import { db } from '../db/index.js'
import { findUserPreferences, USER_PREFERENCE_GROUPS } from '../db/user-preferences-queries.js'
import { sendPushBatch, type PushMessage, type PushResult } from './push-provider.js'
import {
  resolveAndroidNotificationTarget,
  type AndroidNotificationTarget,
} from '@ihui/shared/notifications/ringtone'
import { logger } from '../utils/logger.js'

export interface MobilePushInput {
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
}

export interface MobilePushResult {
  /** 至少一条发到上游 */
  sent: boolean
  /** 没有可发目标（未注册/推送关闭） */
  skipped: boolean
  reason?: string
  /** 上游逐 token 结果 */
  results: PushResult[]
  /** 本次被判定失效并停用的 token 数 */
  deactivated: number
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
 * 进程内滑动窗口频控（只记录真正发出成功的推送）。
 * 不用 notifications.push_sent_at 统计：该字段对"无 token/用户关推/静默时段"同样落戳，
 * 把它们算进额度会让一次静默直接把额度吃光，反而制造新的漏推。
 * 蓝绿双实例同时在线时额度最多按实例数放宽，属于可接受的近似上限。
 */
const pushRateBuckets = new Map<string, number[]>()

function isOverPushRateLimit(userId: string, maxPerHour: number, maxPerDay: number): boolean {
  if (maxPerHour <= 0 && maxPerDay <= 0) return false
  const now = Date.now()
  const dayWindow = 24 * 60 * 60 * 1000
  const hourWindow = 60 * 60 * 1000
  const stamps = (pushRateBuckets.get(userId) ?? []).filter((t) => now - t < dayWindow)
  if (stamps.length === 0) {
    pushRateBuckets.delete(userId)
  } else {
    pushRateBuckets.set(userId, stamps)
  }
  if (maxPerDay > 0 && stamps.length >= maxPerDay) return true
  if (maxPerHour > 0 && stamps.filter((t) => now - t < hourWindow).length >= maxPerHour) {
    return true
  }
  return false
}

function recordPushSent(userId: string): void {
  const now = Date.now()
  const stamps = pushRateBuckets.get(userId) ?? []
  stamps.push(now)
  pushRateBuckets.set(userId, stamps)
}

/**
 * 给一个用户的所有激活设备发系统推送。
 * 绝不抛错：返回结构化结果，调用方按业务需要决定是否重试。
 */
export async function sendMobilePushToUser(
  input: MobilePushInput,
): Promise<MobilePushResult> {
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
    if (isOverPushRateLimit(input.userId, prefs.maxPerHour, prefs.maxPerDay)) {
      return { sent: false, skipped: true, reason: 'rate_limited', results: [], deactivated: 0 }
    }

    const tokens = await db
      .select({ id: deviceTokens.id, token: deviceTokens.token, platform: deviceTokens.platform })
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

    const message: PushMessage = {
      title: input.title,
      body: input.body,
      ...(input.clickUrl ? { clickUrl: input.clickUrl } : {}),
      ...(input.data ? { data: { ...input.data, ...(input.type ? { type: input.type } : {}) } } : {}),
      ...(android.channelId ? { channelId: android.channelId } : {}),
      /**
       * Android 声音由 channel 决定（自定义铃声/静音渠道）；
       * iOS 没有 channel，这里只在非静音时请求系统默认提示音，不能把 Android 的
       * ringtone_xxx 资源名透传给 iOS（iOS 会因找不到同名 caf 而静音）。
       */
      ...(android.sound ? { sound: 'default' } : {}),
    }

    const results = await sendPushBatch(
      tokens.map((t) => ({ token: t.token })),
      message,
    )

    const deadTokenIds: string[] = []
    let transientError: string | undefined
    let permanentNoChannel = false
    results.forEach((result, index) => {
      if (result.success) return
      const err = result.error ?? ''
      if (
        result.provider === 'stub' ||
        err.includes('push_not_configured') ||
        err.includes('FCM_PROJECT_ID 未配置') ||
        err.includes('GETUI_APP_ID 未配置')
      ) {
        permanentNoChannel = true
        return
      }
      if (
        err.includes('DeviceNotRegistered') ||
        err.includes('UNREGISTERED') ||
        err.includes('registration-token-not-registered') ||
        err.toLowerCase().includes('device not exist')
      ) {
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
    if (sent > 0) recordPushSent(input.userId)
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
      reason: err instanceof Error ? err.message : String(err),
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
  return {
    userId: notification.userId,
    title: notification.title || '新通知',
    body: notification.content || notification.title || '你有一条新通知',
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
