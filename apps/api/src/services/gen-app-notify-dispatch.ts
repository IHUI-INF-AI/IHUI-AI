// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// 生成式应用站内通知之外的邮件 / 短信 / IM 投递。
//
// 设计：
// - 事务里只写站内通知；本文件在事务返回后异步执行，外部渠道慢/挂不拖住提交。
// - 收件人 = 本次事件原本的站内收件人 ∩ 配置角色（owner/data_manager/visitor），
//   避免“审核结果通知”误发给并未参与该事件的创建者。
// - 配置里可用 to 覆盖收件地址（例如固定运营群邮箱/手机号）。

import { and, eq, inArray } from 'drizzle-orm'
import { genAppNotifyConfigs, genAppPermissions, genApps, users } from '@ihui/database'
import { db } from '../db/index.js'
import { decryptUserContact } from '../utils/user-contact.js'
import { logger } from '../utils/logger.js'
import { sendEmail } from './email-service.js'
import { sendSmsMessage } from './sms.js'
import { sendWebhookNotification } from './webhook-notifier.js'
import type { ChannelConfig } from '@ihui/types'

type NotifyRole = 'owner' | 'data_manager' | 'visitor'

export interface GenAppNotifyEvent {
  tenantId: string
  appId: string
  userIds: string[]
  type: string
  title: string
  body: string
  resourceId?: string
}

interface TargetUser {
  id: string
  name: string
  email: string | undefined
  phone: string | undefined
}

function toList(value: unknown): string[] {
  if (typeof value === 'string') return [value.trim()].filter(Boolean)
  if (Array.isArray(value)) {
    return value
      .filter((item): item is string => typeof item === 'string' && item.trim().length > 0)
      .map((s) => s.trim())
  }
  return []
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}

function normalizePhone(value: string): string {
  return value.replace(/[\s-]/g, '').replace(/^\+?86/, '')
}

function isEmail(value: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)
}

/** 异步投递，不抛出到事务；失败只记录日志。 */
export async function dispatchGenAppExternalNotifications(event: GenAppNotifyEvent): Promise<void> {
  const audience = [...new Set(event.userIds)].filter(Boolean)
  if (audience.length === 0) return

  const configs = await db
    .select()
    .from(genAppNotifyConfigs)
    .where(
      and(
        eq(genAppNotifyConfigs.appId, event.appId),
        eq(genAppNotifyConfigs.tenantId, event.tenantId),
        eq(genAppNotifyConfigs.enabled, true),
      ),
    )
  const external = configs.filter((config) => config.channel !== 'site')
  if (external.length === 0) return

  const [app] = await db
    .select({ ownerId: genApps.ownerId, name: genApps.name })
    .from(genApps)
    .where(and(eq(genApps.id, event.appId), eq(genApps.tenantId, event.tenantId)))
    .limit(1)
  if (!app) return

  const managerRows = await db
    .select({ userId: genAppPermissions.userId })
    .from(genAppPermissions)
    .where(
      and(
        eq(genAppPermissions.appId, event.appId),
        eq(genAppPermissions.tenantId, event.tenantId),
        eq(genAppPermissions.role, 'data_manager'),
        inArray(genAppPermissions.userId, audience),
      ),
    )
  const managers = new Set(managerRows.map((row) => row.userId))

  const userRows = await db
    .select({
      id: users.id,
      nickname: users.nickname,
      username: users.username,
      email: users.email,
      phone: users.phone,
    })
    .from(users)
    .where(inArray(users.id, audience))
  const byId = new Map(
    userRows.map((row) => [
      row.id,
      {
        id: row.id,
        name: row.nickname ?? row.username ?? '用户',
        email: decryptUserContact(row.email) ?? undefined,
        phone: decryptUserContact(row.phone) ?? undefined,
      } satisfies TargetUser,
    ]),
  )

  const groupFor = (role: NotifyRole): TargetUser[] => {
    if (role === 'owner') {
      const user = byId.get(app.ownerId)
      return user ? [user] : []
    }
    if (role === 'data_manager') {
      return audience
        .filter((id) => managers.has(id))
        .map((id) => byId.get(id))
        .filter((u): u is TargetUser => Boolean(u))
    }
    return audience
      .filter((id) => id !== app.ownerId && !managers.has(id))
      .map((id) => byId.get(id))
      .filter((u): u is TargetUser => Boolean(u))
  }

  const tasks = external.map(async (config) => {
    const role = config.role as NotifyRole
    const targets = groupFor(role)
    if (targets.length === 0) return
    const raw = (config.config ?? {}) as Record<string, unknown>

    if (config.channel === 'email') {
      const override = toList(raw.to).filter(isEmail)
      const recipients =
        override.length > 0
          ? override
          : targets.map((u) => u.email).filter((v): v is string => Boolean(v))
      for (const to of recipients) {
        const result = await sendEmail({
          to,
          subject: event.title,
          text: `${event.body}\n\n应用：${app.name}`,
          html: `<p>${escapeHtml(event.body)}</p><p style="color:#64748b">应用：${escapeHtml(app.name)}</p>`,
          scene: 'gen_app_notify',
          metadata: { appId: event.appId, type: event.type, resourceId: event.resourceId },
        }).catch((err: unknown) => ({ sent: false, stub: false, error: String(err) }))
        if (!result.sent) {
          logger.warn('生成式应用通知邮件未发出', {
            appId: event.appId,
            type: event.type,
            to,
            stub: 'stub' in result ? result.stub : false,
            error: 'error' in result ? result.error : undefined,
          })
        }
      }
      return
    }

    if (config.channel === 'sms') {
      const override = toList(raw.to).map(normalizePhone).filter(Boolean)
      const recipients =
        override.length > 0
          ? override
          : targets
              .map((u) => u.phone)
              .filter((v): v is string => Boolean(v))
              .map(normalizePhone)
      const content = `${event.title}\n${event.body}`.slice(0, 200)
      for (const phone of recipients) {
        const result = await sendSmsMessage(phone, content).catch((err: unknown) => ({
          success: false,
          error: String(err),
        }))
        if (!result.success) {
          logger.warn('生成式应用通知短信未发出', {
            appId: event.appId,
            type: event.type,
            phone: `${phone.slice(0, 3)}****${phone.slice(-2)}`,
            error: result.error,
          })
        }
      }
      return
    }

    if (config.channel === 'im') {
      const provider = String(raw.provider ?? 'dingtalk')
      const url = String(raw.url ?? raw.webhookUrl ?? '')
      if (!url || !['dingtalk', 'feishu', 'wechat'].includes(provider)) {
        logger.warn('生成式应用 IM 通知配置不完整，已跳过', { appId: event.appId, provider })
        return
      }
      const channelConfig: ChannelConfig = {
        channel: provider as 'dingtalk' | 'feishu' | 'wechat',
        webhookUrl: url,
        secret: typeof raw.secret === 'string' ? raw.secret : undefined,
      }
      const result = await sendWebhookNotification(
        channelConfig,
        `${event.title}\n${event.body}\n应用：${app.name}`,
        event.title,
      ).catch((err: unknown) => ({ ok: false, error: String(err) }))
      if (!result.ok) {
        logger.warn('生成式应用 IM 通知未发出', {
          appId: event.appId,
          type: event.type,
          provider,
          error: result.error,
        })
      }
    }
  })

  await Promise.allSettled(tasks)
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
