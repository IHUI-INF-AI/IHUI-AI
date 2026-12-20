// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 业务通知统一出口（2026-11-29 立）。
 *
 * 目标：业务代码不再各自拼 `createNotification + pushNotification + 发推送`——
 * 一次调用同时完成：
 *   1) notifications 落库（可带幂等键，队列重投/多端重复请求只落一行）
 *   2) WebSocket 站内信实时帧（created=true 才发，避免重投重复弹）
 *   3) 移动端系统推送（DB claim 保证跨实例只弹一次）
 *
 * 业务事件目录与去重键见 `business-notification-catalog.ts`。这里只实现机制，
 * 事件文案/深链由调用点按目录填。
 */

import type { FastifyInstance } from 'fastify'
import type { Notification } from '@ihui/database'
import {
  claimNotificationPush,
  createNotification,
  createNotificationIdempotent,
  markNotificationPushSent,
  recordNotificationPushFailure,
} from '../db/notification-queries.js'
import { notificationToMobilePush, sendMobilePushToUser } from './mobile-push-service.js'
import { pushWechatMasterText } from './wechat-hub/master-push.js'
import { logger } from '../utils/logger.js'

export interface BusinessNotifyInput {
  userId: string
  type: string
  title: string
  content?: string
  data?: Record<string, unknown>
  /** 同一业务事件的重投/多端重复请求必须同键；不传则每次新建。 */
  idempotencyKey?: string
}

export interface BusinessNotifyResult {
  notification: Notification
  created: boolean
  push: { attempted: boolean; sent: boolean; reason?: string }
}

type PushCapableServer = Pick<FastifyInstance, 'pushNotification'>

/**
 * 发送一条业务通知。默认**等待**移动推送结果（调用方若要低延迟可自行 void），
 * 但推送失败不会抛错，也不影响站内信；队列 Worker 需要重试时用 deliverNotificationPush。
 */
export async function notifyUser(
  server: PushCapableServer | null,
  input: BusinessNotifyInput,
): Promise<BusinessNotifyResult> {
  const inserted = input.idempotencyKey
    ? await createNotificationIdempotent({
        userId: input.userId,
        type: input.type,
        title: input.title,
        content: input.content ?? '',
        data: input.data,
        idempotencyKey: input.idempotencyKey.slice(0, 128),
      })
    : {
        notification: await createNotification({
          userId: input.userId,
          type: input.type,
          title: input.title,
          content: input.content ?? '',
          data: input.data,
        }),
        created: true,
      }

  const { notification, created } = inserted
  // 微信总管通道（2026-12-20 立）：同一条业务通知也推到用户开启「总管接管」的微信会话，
  // 让老板在微信里像收到秘书消息一样收到全部业务通知。只在新落库时推（幂等重投不重复推）；
  // 不 await，推送失败只记日志，不影响站内信与移动推送。
  if (created) {
    const text = [notification.title, notification.content].filter(Boolean).join('\n')
    void pushWechatMasterText(input.userId, text).catch((err) => {
      logger.warn('business-notify: 总管微信推送失败', {
        err,
        userId: input.userId,
        notificationId: notification.id,
        type: input.type,
      })
    })
  }
  if (created && server) {
    try {
      server.pushNotification(input.userId, notification)
    } catch (err) {
      logger.warn('business-notify: 站内信 WS 推送失败', {
        err,
        userId: input.userId,
        notificationId: notification.id,
        type: input.type,
      })
    }
  }

  const delivery = await deliverNotificationPush(notification)
  return {
    notification,
    created,
    push: {
      attempted: delivery.attempted,
      sent: delivery.sent,
      ...(delivery.reason ? { reason: delivery.reason } : {}),
    },
  }
}

export interface NotificationPushDelivery {
  attempted: boolean
  sent: boolean
  reason?: string
  /** 可重试的上游故障（网络/5xx）；队列 Worker 据此抛错重投 */
  transient: boolean
}

/** 最多尝试 5 次；退避 1/5/15/60/180 分钟，超过后落终态并留错误供看板排查。 */
const PUSH_RETRY_MAX_ATTEMPTS = 5
const PUSH_RETRY_BACKOFF_MINUTES = [1, 5, 15, 60, 180] as const

function nextPushRetryAt(attempt: number, now = Date.now()): Date {
  const index = Math.max(0, Math.min(PUSH_RETRY_BACKOFF_MINUTES.length - 1, attempt - 1))
  const minutes = PUSH_RETRY_BACKOFF_MINUTES[index] ?? 180
  return new Date(now + minutes * 60_000)
}

/**
 * 对一条已落库通知执行移动推送。DB 条件更新抢占出口：
 * - 已送达/别的实例在飞 ⇒ attempted=false，零副作用；
 * - 无 token / 推送关闭 ⇒ 标记已尝试，避免队列无限重试；
 * - 上游瞬时失败 ⇒ 释放 claim，transient=true 交给调用方重试。
 */
export async function deliverNotificationPush(
  notification: Notification,
): Promise<NotificationPushDelivery> {
  const claimed = await claimNotificationPush(notification.id)
  if (!claimed) {
    return { attempted: false, sent: false, reason: 'already_sent_or_in_flight', transient: false }
  }

  const attempt = Math.max(0, notification.pushAttempts ?? 0) + 1
  const result = await sendMobilePushToUser(notificationToMobilePush(notification))
  if (result.skipped) {
    // 无 token / 用户关闭推送 / 免打扰 / 频控：标记已尝试，避免每次重投都重新扫一遍。
    await markNotificationPushSent(notification.id, { reason: result.reason }).catch(() => {})
    return {
      attempted: true,
      sent: false,
      reason: result.reason,
      transient: false,
    }
  }

  if (result.reason === 'push_not_configured' || result.reason === 'all_tokens_unregistered') {
    // 上游通道没配置 / 所有 token 已被上游判定失效：重试不会变好，
    // 和邮件 stub 同口径标记已尝试，不制造无限重试。
    await markNotificationPushSent(notification.id, { reason: result.reason }).catch(() => {})
    return { attempted: true, sent: false, reason: result.reason, transient: false }
  }

  if (!result.sent) {
    const error = result.error ?? result.reason ?? 'all_targets_failed'
    if (attempt >= PUSH_RETRY_MAX_ATTEMPTS) {
      await markNotificationPushSent(notification.id, {
        reason: `retry_exhausted: ${error}`,
      }).catch(() => {})
      return {
        attempted: true,
        sent: false,
        reason: 'retry_exhausted',
        transient: false,
      }
    }
    // 失败不再只留在内存：写最后错误 + 下次可重试时间，进程重启/蓝绿切换后仍能补发。
    await recordNotificationPushFailure(notification.id, error, nextPushRetryAt(attempt)).catch(
      () => {},
    )
    return {
      attempted: true,
      sent: false,
      reason: result.reason ?? 'all_targets_failed',
      transient: true,
    }
  }

  await markNotificationPushSent(notification.id, { delivered: true }).catch(() => {})
  return { attempted: true, sent: true, transient: false }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
