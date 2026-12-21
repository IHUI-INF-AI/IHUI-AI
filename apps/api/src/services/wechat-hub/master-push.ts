// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 总管微信通道 · 主动推送（2026-12-20 立）。
 *
 * api 进程内的「主动通知」走这里：各类站内通知（统一由 notification-queries 创建出口调用）与总管审批提醒。
 * 收件范围 = 该用户所有「开启 AI 总管接管」且记录过收件会话（metadata.master.notifyChatId）的
 * 微信智联账号；发送复用 wechatHubManager.send（账号归属、发送策略、审计都在那一处）。
 *
 * 说明：ai-service 的 master_notify 不经过这里——它按总管绑定键走 /api/im-gateway/send 的
 * wechat_hub 分支；两边的绑定会话由 master-channel 在接管时保持一致。
 */

import { eq } from 'drizzle-orm'
import type { WechatMasterReportCategory } from '@ihui/types'
import { wechatHubAccounts } from '@ihui/database'
import { dbRead } from '../../db/index.js'
import { logger } from '../../utils/logger.js'
import { wechatHubManager } from './manager.js'
import { readWechatMasterSettings } from './master-channel.js'
import { isMasterReportEnabled } from './master-reporting.js'

export interface WechatMasterTarget {
  accountId: string
  /** 平台会话 ID（即 wechat_hub_accounts.metadata.master.notifyChatId） */
  chatId: string
}

/** 列出该用户当前可收总管微信消息的会话（账号开启接管 + 有收件会话 + 未静音）。 */
export async function listWechatMasterTargets(userId: string): Promise<WechatMasterTarget[]> {
  const rows = await dbRead
    .select({ id: wechatHubAccounts.id, metadata: wechatHubAccounts.metadata })
    .from(wechatHubAccounts)
    .where(eq(wechatHubAccounts.userId, userId))
    .limit(20)
  const targets: WechatMasterTarget[] = []
  for (const row of rows) {
    const settings = readWechatMasterSettings(row.metadata)
    if (!settings.enabled) continue
    const chatId = settings.notifyChatId
    if (!chatId || settings.mutedChats.includes(chatId)) continue
    targets.push({ accountId: row.id, chatId })
  }
  return targets
}

export interface WechatMasterPushResult {
  attempted: number
  sent: number
  /** 命中用户的汇报设置关闭或免打扰，本次主动推送被有意跳过 */
  suppressed?: boolean
}

/** 任意站内通知的最小形态（notifications 表行满足）。 */
export interface WechatMasterNotificationInput {
  userId: string
  title?: string | null
  content?: string | null
}

/** 微信单条消息上限 4000 字；超长时保留开头并明确告知去站内看全文，避免正文被无声截断。 */
export const WECHAT_MASTER_TEXT_LIMIT = 4000
const WECHAT_MASTER_TRUNCATED_SUFFIX = '\n\n…（内容较长，已截断；完整内容请到站内查看）'

export function clipWechatMasterText(text: string): string {
  const body = text.trim()
  if (body.length <= WECHAT_MASTER_TEXT_LIMIT) return body
  return `${body.slice(0, WECHAT_MASTER_TEXT_LIMIT - WECHAT_MASTER_TRUNCATED_SUFFIX.length)}${WECHAT_MASTER_TRUNCATED_SUFFIX}`
}

/** 同一用户一次批量创建多条通知时合并成一条，减少刷屏和 iLink 主动消息额度消耗。 */
export function mergeWechatMasterNotifications(texts: readonly string[]): string {
  const items = texts.map((item) => item.trim()).filter((item) => item.length > 0)
  if (items.length === 0) return ''
  if (items.length === 1) return clipWechatMasterText(items[0])
  const merged = [
    `【合并通知】共 ${items.length} 条`,
    ...items.map((text, index) => `${index + 1}. ${text}`),
  ].join('\n\n')
  return clipWechatMasterText(merged)
}

/** 站内通知的微信文案：标题 + 正文（空行/空白项省略）。 */
export function wechatMasterNotificationText(
  input: Pick<WechatMasterNotificationInput, 'title' | 'content'>,
): string {
  return [input.title, input.content]
    .filter((part): part is string => typeof part === 'string' && part.trim().length > 0)
    .join('\n')
    .trim()
}

/** 把一段文本推到该用户绑定的总管微信会话。失败只记日志、不抛：通知不能拖垮业务。 */
export async function pushWechatMasterText(
  userId: string,
  text: string,
  category: WechatMasterReportCategory = 'siteNotice',
): Promise<WechatMasterPushResult> {
  const body = (text || '').trim()
  if (!body) return { attempted: 0, sent: 0 }
  // 分类开关/免打扰只静音主动推送；站内通知与业务记录不受影响。
  if (!(await isMasterReportEnabled(userId, category))) {
    return { attempted: 0, sent: 0, suppressed: true }
  }
  let targets: WechatMasterTarget[]
  try {
    targets = await listWechatMasterTargets(userId)
  } catch (e) {
    logger.warn('[wechat-hub] 查询总管微信收件会话失败', {
      userId,
      error: e instanceof Error ? e.message : String(e),
    })
    return { attempted: 0, sent: 0 }
  }
  let sent = 0
  for (const target of targets) {
    try {
      const result = await wechatHubManager.send(userId, {
        accountId: target.accountId,
        target: target.chatId,
        kind: 'text',
        text: clipWechatMasterText(body),
      })
      if (result.ok) sent += 1
      else {
        logger.warn('[wechat-hub] 总管微信推送未送达', {
          accountId: target.accountId,
          status: result.status,
          reason: result.reason,
        })
      }
    } catch (e) {
      logger.warn('[wechat-hub] 总管微信推送失败', {
        accountId: target.accountId,
        error: e instanceof Error ? e.message : String(e),
      })
    }
  }
  return { attempted: targets.length, sent }
}

/**
 * 站内通知 → 微信总管（所有通知创建出口共用，保证「本项目的所有通知」都进微信）。
 * 文本为空时跳过；失败只记日志、不抛。
 */
export async function pushWechatMasterNotification(
  input: WechatMasterNotificationInput,
): Promise<WechatMasterPushResult> {
  const text = wechatMasterNotificationText(input)
  if (!text) return { attempted: 0, sent: 0 }
  return pushWechatMasterText(input.userId, text, 'siteNotice')
}

/**
 * 批量版（广播通知用）：一次查出所有已开启总管的微信账号，避免按收件人逐条查库。
 * 同一用户多条通知都会发送；未开启/静音/缺收件会话的账号自动跳过。
 */
export async function pushWechatMasterNotifications(
  inputs: readonly WechatMasterNotificationInput[],
): Promise<WechatMasterPushResult> {
  const textsByUser = new Map<string, string[]>()
  for (const input of inputs) {
    if (!input.userId) continue
    const text = wechatMasterNotificationText(input)
    if (!text) continue
    const list = textsByUser.get(input.userId)
    if (list) list.push(text)
    else textsByUser.set(input.userId, [text])
  }
  if (textsByUser.size === 0) return { attempted: 0, sent: 0 }

  const allowedUsers = new Set<string>()
  for (const userId of textsByUser.keys()) {
    if (await isMasterReportEnabled(userId, 'siteNotice')) allowedUsers.add(userId)
  }
  if (allowedUsers.size === 0) {
    return { attempted: 0, sent: 0, suppressed: true }
  }

  let rows: Array<{ id: string; userId: string; metadata: unknown }>
  try {
    rows = await dbRead
      .select({
        id: wechatHubAccounts.id,
        userId: wechatHubAccounts.userId,
        metadata: wechatHubAccounts.metadata,
      })
      .from(wechatHubAccounts)
  } catch (e) {
    logger.warn('[wechat-hub] 批量查询总管微信收件会话失败', {
      error: e instanceof Error ? e.message : String(e),
    })
    return { attempted: 0, sent: 0 }
  }

  let attempted = 0
  let sent = 0
  for (const row of rows) {
    const texts = textsByUser.get(row.userId)
    if (!texts || texts.length === 0) continue
    if (!allowedUsers.has(row.userId)) continue
    const settings = readWechatMasterSettings(row.metadata)
    if (!settings.enabled) continue
    const chatId = settings.notifyChatId
    if (!chatId || settings.mutedChats.includes(chatId)) continue
    const merged = mergeWechatMasterNotifications(texts)
    if (!merged) continue
    attempted += 1
    try {
      const result = await wechatHubManager.send(row.userId, {
        accountId: row.id,
        target: chatId,
        kind: 'text',
        text: merged,
      })
      if (result.ok) sent += 1
      else {
        logger.warn('[wechat-hub] 总管微信批量推送未送达', {
          accountId: row.id,
          status: result.status,
          reason: result.reason,
        })
      }
    } catch (e) {
      logger.warn('[wechat-hub] 总管微信批量推送失败', {
        accountId: row.id,
        error: e instanceof Error ? e.message : String(e),
      })
    }
  }
  return { attempted, sent }
}

/**
 * 总管审批待确认提醒：推给该用户的总管微信会话。
 * 编号 = 审批 UUID 前 8 位（10 分钟有效）；微信里回复「确认 <编号>」/「拒绝 <编号>」即可处理。
 */
export async function notifyWechatApprovalPending(
  userId: string,
  input: { approvalId: string; action: string; definitionName: string },
): Promise<WechatMasterPushResult> {
  const shortCode = input.approvalId.slice(0, 8).toLowerCase()
  const label =
    input.action === 'purge' ? '彻底删除' : input.action === 'rollback' ? '回滚' : '删除'
  const text =
    `【总管审批】要${label}智能体「${input.definitionName}」\n` +
    `编号：${shortCode}（10 分钟内有效）\n` +
    `回复「确认 ${shortCode}」批准，或「拒绝 ${shortCode}」驳回；也可以到 Web「待你确认」处理。`
  return pushWechatMasterText(userId, text, 'approval')
}
