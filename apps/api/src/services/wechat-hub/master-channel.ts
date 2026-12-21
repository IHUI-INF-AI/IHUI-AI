// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * AI 总管 · 微信智联通道（2026-12-20 立）。
 *
 * 把「微信智联（iLink / ClawBot）账号」接成 AI 总管的微信入口——老板的私人秘书：
 *  1. 账号设置 metadata.master.enabled=true 后，该账号收到的私聊文本自动接管：
 *     写入 im:inbound:<userId>:wechat_hub 队列，交给 ai-service im_bridge 的总管对话链路
 *     （固定总管人格 + 总管工具面，session 按会话隔离）。
 *  2. 绑定关系沿用 im-gateway 的总管绑定键 `im:master:bind:<userId>:wechat_hub:<accountId>:<chatId>`，
 *     因此 master_notify 的所有通知会自动推到同一个微信会话（零第二套通知绑定）。
 *  3. 微信里发「/master off」退出接管（静音本会话），「/master on」恢复。
 *  4. 微信里回复「确认 <审批号>」「拒绝 <审批号>」可处理总管的待确认审批
 *     （编号 = 审批 UUID 前 8 位；只认本人 pending 的审批，10 分钟有效）。
 *
 * 本模块不直接引用 manager（避免循环依赖）：发消息用调用方传入的 send 回调。
 */

import { and, desc, eq } from 'drizzle-orm'
import { agentManagementApprovals, users, wechatHubAccounts } from '@ihui/database'
import type { WechatSendInput, WechatSendResult } from '@ihui/types'
import { db, dbRead } from '../../db/index.js'
import { logger } from '../../utils/logger.js'
import { enqueueImInbound } from '../im-inbound-queue.js'
import { approveApproval, rejectApproval } from '../agent-registry-approval-service.js'
import {
  broadcastAgentRegistryChange,
  snapshotVersionFromUpdatedAt,
} from '../agent-registry-invalidation.js'
import type { WechatInboundEvent } from './types.js'
import { asRecord } from './views.js'
import {
  isHhMm,
  MASTER_REPORT_CATEGORIES,
  readMasterReportingPrefs,
  writeMasterReportingPrefs,
} from './master-reporting.js'
import type { WechatMasterReportCategory, WechatMasterReportingPrefs } from '@ihui/types'

/** wechat-hub 在 IM 出站口(/api/im-gateway/send)使用的内部平台名。 */
export const WECHAT_HUB_IM_PLATFORM = 'wechat_hub'

/** 本机小助手自动续约心跳：只用来到达平台刷新 iLink 上下文令牌与主动推送额度，不回复、不转给总管。 */
export const WECHAT_MASTER_KEEPALIVE_TEXT = '[IHUI自动续约]'

/** 总管绑定键前缀（与 ai-service master_notify.py 的 MASTER_BINDING_PREFIX 同值）。 */
export const MASTER_BINDING_PREFIX = 'im:master:bind:'

/** 微信里可用的总管开关口令（大小写不敏感）。 */
const MASTER_ON_COMMANDS = new Set(['/master', '/master on', 'master on', '绑定总管'])
const MASTER_OFF_COMMANDS = new Set(['/master off', 'master off', '解绑总管'])
const HELP_COMMANDS = new Set(['/help', '/帮助'])

const MASTER_HELP_TEXT = [
  '【AI 总管微信指令】',
  '直接发文字：派活、查运行、要交付物',
  '/汇报：查看汇报设置',
  '/汇报 开/关 资讯｜/汇报 时间 21:00｜/汇报 免打扰 22:00-08:00',
  '确认 <编号>｜拒绝 <编号>：处理待审批事项',
  '/master off：本会话退出总管（换绑时先在这里发）',
  '/master：重新接入总管',
].join('\n')

/** 审批快捷回复：确认/拒绝 + 审批号（UUID 前 8 位起，至少 4 位十六进制，防误伤日常聊天）。 */
const APPROVAL_APPROVE_RE = /^(?:确认|批准|同意|approve)\s+([0-9a-f]{4,36})$/i
const APPROVAL_REJECT_RE = /^(?:拒绝|驳回|reject)\s+([0-9a-f]{4,36})$/i

/** 账号 metadata.master 的读后视图。 */
export interface WechatMasterSettings {
  enabled: boolean
  /** 收件会话（该账号下最近一次私聊的 platformChatId）；业务通知/审批提醒按它推送。 */
  notifyChatId?: string
  /** 在微信里发过 /master off 的会话，不再自动接管（/master on 可恢复）。 */
  mutedChats: string[]
}

/** 只依赖 get/set/del 三个命令，Fastify 的 server.redis(IORedis) 与测试替身都满足。 */
export interface WechatMasterRedis {
  get: (key: string) => Promise<string | null>
  set: (key: string, value: string) => Promise<unknown>
  del: (key: string) => Promise<unknown>
  /** 可选批量找键（ioredis 的 scan；测试替身可省略，此时只清已知的收件会话绑定）。 */
  scan?: (
    cursor: string,
    matchToken: 'MATCH',
    pattern: string,
    countToken: 'COUNT',
    count: number,
  ) => Promise<[string, string[]]>
}

export interface WechatMasterInboundDeps {
  redis: WechatMasterRedis | null
  send: (userId: string, input: WechatSendInput) => Promise<WechatSendResult>
}

/** 从账号 metadata 里读总管设置；缺省一律按「未开启」处理（fail-closed）。 */
export function readWechatMasterSettings(metadata: unknown): WechatMasterSettings {
  const root = asRecord(metadata)
  const master = asRecord(root.master)
  const muted = Array.isArray(master.mutedChats)
    ? master.mutedChats.filter(
        (item): item is string => typeof item === 'string' && item.length > 0,
      )
    : []
  const notifyChatId =
    typeof master.notifyChatId === 'string' && master.notifyChatId ? master.notifyChatId : undefined
  return {
    enabled: master.enabled === true,
    mutedChats: [...new Set(muted)].slice(0, 30),
    ...(notifyChatId ? { notifyChatId } : {}),
  }
}

/** 出站 chatId 约定：`<accountId>:<platformChatId>`（与 im-gateway/send 的 wechat_hub 分支同源）。 */
export function wechatHubChatId(accountId: string, platformChatId: string): string {
  return `${accountId}:${platformChatId}`
}

/** 拆回 accountId 与平台会话 ID；形状不合法返回 null。 */
export function parseWechatHubChatId(chatId: string): { accountId: string; target: string } | null {
  const split = chatId.indexOf(':')
  if (split <= 0 || split === chatId.length - 1) return null
  return { accountId: chatId.slice(0, split), target: chatId.slice(split + 1) }
}

/** 总管绑定键：与 im-gateway / im_bridge / master_notify 共用同一份约定。 */
export function wechatHubMasterBindingKey(
  userId: string,
  accountId: string,
  platformChatId: string,
): string {
  return `${MASTER_BINDING_PREFIX}${userId}:${WECHAT_HUB_IM_PLATFORM}:${wechatHubChatId(accountId, platformChatId)}`
}

/** 解析「确认 <编号>」「拒绝 <编号>」。 */
export function parseWechatApprovalCommand(
  text: string,
): { decision: 'approve' | 'reject'; code: string } | null {
  const trimmed = text.trim()
  const approve = APPROVAL_APPROVE_RE.exec(trimmed)
  if (approve) return { decision: 'approve', code: (approve[1] ?? '').toLowerCase() }
  const reject = APPROVAL_REJECT_RE.exec(trimmed)
  if (reject) return { decision: 'reject', code: (reject[1] ?? '').toLowerCase() }
  return null
}

interface MasterSettingsPatch {
  /** 账号级总开关；不传 = 保持原值。 */
  enabled?: boolean
  mutedChats?: string[]
  /** undefined = 不改；null = 清空；字符串 = 设为该会话。 */
  notifyChatId?: string | null
  /** 把总管接管/收件的会话补进发送白名单，否则开启白名单时总管回复与推送会被拒。 */
  addAllowedTarget?: string
}

async function patchMasterSettings(
  accountId: string,
  currentMetadata: unknown,
  patch: MasterSettingsPatch,
): Promise<void> {
  const base = asRecord(currentMetadata)
  const current = readWechatMasterSettings(currentMetadata)
  const master: Record<string, unknown> = { enabled: patch.enabled ?? current.enabled }
  const notifyChatId =
    patch.notifyChatId === undefined ? current.notifyChatId : (patch.notifyChatId ?? undefined)
  if (notifyChatId) master.notifyChatId = notifyChatId
  const muted = (patch.mutedChats ?? current.mutedChats).slice(0, 30)
  if (muted.length > 0) master.mutedChats = muted
  const metadata: Record<string, unknown> = { ...base, master }
  if (patch.addAllowedTarget) {
    const existing = Array.isArray(base.allowedTargets)
      ? base.allowedTargets.filter(
          (item): item is string => typeof item === 'string' && item.length > 0,
        )
      : []
    if (!existing.includes(patch.addAllowedTarget)) {
      metadata.allowedTargets = [...existing, patch.addAllowedTarget]
    }
  }
  await db
    .update(wechatHubAccounts)
    .set({ metadata, updatedAt: new Date() })
    .where(eq(wechatHubAccounts.id, accountId))
}

/** 审批动作的中文名（与 Web「待你确认」页同义）。 */
function approvalActionLabel(action: string): string {
  if (action === 'purge') return '彻底删除'
  if (action === 'rollback') return '回滚'
  if (action === 'delete') return '删除'
  return '审批'
}

async function resolveApprovalByWechat(
  userId: string,
  command: { decision: 'approve' | 'reject'; code: string },
): Promise<string> {
  try {
    const rows = await dbRead
      .select()
      .from(agentManagementApprovals)
      .where(
        and(
          eq(agentManagementApprovals.actorUserId, userId),
          eq(agentManagementApprovals.status, 'pending'),
        ),
      )
      .orderBy(desc(agentManagementApprovals.requestedAt))
      .limit(30)
    const match = rows.find((row) => row.id.toLowerCase().startsWith(command.code))
    if (!match) {
      return `没找到编号 ${command.code} 的待确认审批（可能已过期或已处理）。`
    }
    if (match.expiresAt.getTime() <= Date.now()) {
      return `审批 ${command.code} 已过期（审批 10 分钟内有效），请在 Web 端重新发起。`
    }
    const [userRow] = await dbRead
      .select({ roleId: users.roleId })
      .from(users)
      .where(eq(users.id, userId))
      .limit(1)
    const actor = { userId, roleId: userRow?.roleId ?? 0 }
    const label = approvalActionLabel(match.action)
    if (command.decision === 'approve') {
      const result = await approveApproval(actor, match.id, match.definitionName, '微信确认')
      void broadcastAgentRegistryChange({
        version: snapshotVersionFromUpdatedAt(result.definition?.updatedAt ?? Date.now()),
        ids: result.definition ? [result.definition.id] : [],
        action: 'approval.approved',
      })
      return `已批准：智能体「${match.definitionName}」的${label}已执行。`
    }
    await rejectApproval(actor, match.id, '微信驳回')
    void broadcastAgentRegistryChange({
      version: Date.now(),
      ids: match.definitionId ? [match.definitionId] : [],
      action: 'approval.rejected',
    })
    return `已驳回：智能体「${match.definitionName}」的${label}审批已取消。`
  } catch (e) {
    return `审批处理失败：${e instanceof Error ? e.message : String(e)}`
  }
}

/**
 * 微信智联入站消息的总管接管入口。
 *
 * 返回 true = 这条消息已被总管通道消费（调用方不得再走账号原有的自动回复，避免一条消息回两遍）；
 * 返回 false = 不归总管管，交回原来的斜杠指令/关键词/AI 自动回复。
 */
const REPORT_CATEGORY_LABELS: Record<WechatMasterReportCategory, string> = {
  dailyNews: '每日 AI 资讯',
  approval: '审批提醒',
  publish: '发布完成',
  keepalive: '保活与系统告警',
  scheduled: '定时任务与 7×24 值班',
  automation: '自动化规则',
  execution: '总管执行与后台任务',
  siteNotice: '站内业务通知',
  wechatTransfer: '个人微信转账日报',
  wechatGroupDigest: '个人微信群聊精选',
}

/** 中文别名 → 分类 key（微信里少打字也能开关；分类 key 本身也认）。 */
const REPORT_CATEGORY_ALIASES: Record<string, WechatMasterReportCategory> = {
  资讯: 'dailyNews',
  每日资讯: 'dailyNews',
  每日ai资讯: 'dailyNews',
  新闻: 'dailyNews',
  审批: 'approval',
  审批提醒: 'approval',
  发布: 'publish',
  发布完成: 'publish',
  保活: 'keepalive',
  告警: 'keepalive',
  系统告警: 'keepalive',
  定时: 'scheduled',
  定时任务: 'scheduled',
  值班: 'scheduled',
  自动化: 'automation',
  自动化规则: 'automation',
  执行: 'execution',
  后台: 'execution',
  后台任务: 'execution',
  总管执行: 'execution',
  站内: 'siteNotice',
  站内通知: 'siteNotice',
  业务通知: 'siteNotice',
  转账: 'wechatTransfer',
  收款: 'wechatTransfer',
  转账日报: 'wechatTransfer',
  微信转账: 'wechatTransfer',
  个人微信转账: 'wechatTransfer',
  群聊: 'wechatGroupDigest',
  群消息: 'wechatGroupDigest',
  群精选: 'wechatGroupDigest',
  群聊精选: 'wechatGroupDigest',
  微信群: 'wechatGroupDigest',
  微信群聊: 'wechatGroupDigest',
}

function resolveReportCategory(token: string): WechatMasterReportCategory | null {
  const key = token.trim().toLowerCase().replace(/\s+/g, '')
  if (!key) return null
  const byKey = MASTER_REPORT_CATEGORIES.find(
    (category) => category.toLowerCase() === key.replace(/_/g, ''),
  )
  if (byKey) return byKey
  const byAlias = REPORT_CATEGORY_ALIASES[key]
  if (byAlias) return byAlias
  for (const [category, label] of Object.entries(REPORT_CATEGORY_LABELS)) {
    if (label.toLowerCase().replace(/\s+/g, '') === key) {
      return category as WechatMasterReportCategory
    }
  }
  return null
}

function formatReportingSummary(prefs: WechatMasterReportingPrefs): string {
  const lines = MASTER_REPORT_CATEGORIES.map((key) => {
    const mark = prefs.categories[key] === false ? '关闭' : '开启'
    return `${prefs.categories[key] === false ? '⚪' : '🟢'} ${REPORT_CATEGORY_LABELS[key]}：${mark}`
  })
  const quiet = prefs.quietHoursEnabled
    ? `开启（${prefs.quietStart}–${prefs.quietEnd}，审批与保活告警仍送达）`
    : '关闭'
  return [
    '【总管汇报设置】',
    ...lines,
    `个人微信日报时间：${prefs.personalWechatTime}（转账统计 + 群聊精选）`,
    `免打扰：${quiet}`,
    '',
    '调整：/汇报 关 资讯 ｜ /汇报 开 审批 ｜ /汇报 时间 21:00 ｜ /汇报 免打扰 22:00-08:00 ｜ /汇报 免打扰 关',
  ].join('\n')
}

function normalizeHhMm(raw: string): string | null {
  const match = /^(\d{1,2})[:：](\d{2})$/.exec(raw.trim())
  if (!match) return null
  const hour = Number(match[1])
  const minute = Number(match[2])
  if (hour < 0 || hour > 23 || minute < 0 || minute > 59) return null
  const value = `${String(hour).padStart(2, '0')}:${match[2]}`
  return isHhMm(value) ? value : null
}

/**
 * 微信内「/汇报」指令：查看/临时切换汇报分类与免打扰，不走总管大模型。
 * 返回 null 表示不是 /汇报 指令。
 */
export async function handleWechatReportCommand(
  userId: string,
  rawText: string,
): Promise<string | null> {
  const match = /^\/汇报(?:设置)?(?:\s+([\s\S]*))?$/.exec(rawText.trim())
  if (!match) return null
  const rest = (match[1] ?? '').trim()
  const prefs = await readMasterReportingPrefs(userId, { fresh: true })
  if (!rest || rest === '查看') return formatReportingSummary(prefs)

  if (rest === '全部开' || rest === '全部开启') {
    const next = await writeMasterReportingPrefs(userId, {
      categories: Object.fromEntries(MASTER_REPORT_CATEGORIES.map((key) => [key, true])),
    })
    return `已把 ${MASTER_REPORT_CATEGORIES.length} 类汇报全部打开。\n\n${formatReportingSummary(next)}`
  }
  if (rest === '全部关' || rest === '全部关闭') {
    const next = await writeMasterReportingPrefs(userId, {
      categories: Object.fromEntries(MASTER_REPORT_CATEGORIES.map((key) => [key, false])),
    })
    return `已把 ${MASTER_REPORT_CATEGORIES.length} 类汇报全部关闭（站内记录仍保留）。\n\n${formatReportingSummary(next)}`
  }

  const timeMatch = /^时间(?:\s+([\s\S]*))?$/.exec(rest)
  if (timeMatch) {
    const arg = (timeMatch[1] ?? '').trim()
    if (!arg) {
      return `个人微信日报当前时间：${prefs.personalWechatTime}（东八区）\n设置：/汇报 时间 21:00`
    }
    const time = normalizeHhMm(arg)
    if (!time) return '时间格式不对，示例：/汇报 时间 21:00'
    const next = await writeMasterReportingPrefs(userId, { personalWechatTime: time })
    return `个人微信日报时间已设为 ${next.personalWechatTime}（东八区）；转账统计和群聊精选会在这个时间通过微信总管推送。`
  }

  const quietMatch = /^免打扰(?:\s+([\s\S]*))?$/.exec(rest)
  if (quietMatch) {
    const arg = (quietMatch[1] ?? '').trim()
    if (!arg) {
      return `免打扰当前：${
        prefs.quietHoursEnabled ? `${prefs.quietStart}–${prefs.quietEnd}（开启）` : '关闭'
      }\n设置：/汇报 免打扰 22:00-08:00 或 /汇报 免打扰 关`
    }
    if (['关', '关闭', 'off'].includes(arg.toLowerCase())) {
      await writeMasterReportingPrefs(userId, { quietHoursEnabled: false })
      return '免打扰已关闭，所有开启的汇报恢复正常推送。'
    }
    if (['开', '开启', 'on'].includes(arg.toLowerCase())) {
      const next = await writeMasterReportingPrefs(userId, { quietHoursEnabled: true })
      return `免打扰已开启：${next.quietStart}–${next.quietEnd}（东八区），审批与保活告警仍送达。`
    }
    const range = /^(\S+)\s*(?:-|~|–|—|到|至)\s*(\S+)$/.exec(arg)
    const start = range?.[1] ? normalizeHhMm(range[1]) : null
    const end = range?.[2] ? normalizeHhMm(range[2]) : null
    if (!start || !end) {
      return '时间格式不对，示例：/汇报 免打扰 22:00-08:00'
    }
    if (start === end) return '开始和结束时间不能相同，示例：/汇报 免打扰 22:00-08:00'
    await writeMasterReportingPrefs(userId, {
      quietHoursEnabled: true,
      quietStart: start,
      quietEnd: end,
    })
    return `免打扰已设为 ${start}–${end}（东八区）；这段时间普通汇报静音，审批与保活告警仍送达。`
  }

  const toggle = /^(开|开启|关|关闭)\s+([\s\S]+)$/.exec(rest)
  if (toggle) {
    const enabled = (toggle[1] ?? '').startsWith('开')
    const category = resolveReportCategory(toggle[2] ?? '')
    if (!category) {
      return `没认出这一类：${toggle[2] ?? ''}\n可用的有：${MASTER_REPORT_CATEGORIES.map(
        (key) => REPORT_CATEGORY_LABELS[key],
      ).join('、')}`
    }
    await writeMasterReportingPrefs(userId, { categories: { [category]: enabled } })
    const label = REPORT_CATEGORY_LABELS[category]
    return enabled
      ? `已开启「${label}」的微信汇报。`
      : `已关闭「${label}」的微信汇报：站内/值班记录仍保留，只是不再推微信。`
  }

  return '没看懂这条汇报指令。用法：\n/汇报（查看当前）\n/汇报 关 资讯 ｜ /汇报 开 审批\n/汇报 时间 21:00 ｜ /汇报 免打扰 22:00-08:00 ｜ /汇报 免打扰 关'
}

export async function handleWechatHubMasterInbound(
  accountId: string,
  event: WechatInboundEvent,
  deps: WechatMasterInboundDeps,
): Promise<boolean> {
  // 只管私聊文本：群聊/媒体不接总管，仍走账号原有自动化
  if (event.conversationKind !== 'private' || event.kind !== 'text') return false
  const text = event.content.trim()
  if (!text) return false
  // 本机小助手自动续约心跳：入站适配器已刷新 context_token / pushHealth，这里静默收下，不回复也不进总管对话。
  if (text === WECHAT_MASTER_KEEPALIVE_TEXT) {
    logger.info('[wechat-hub] 收到本机小助手自动续约心跳，主动推送上下文已刷新', {
      accountId,
      target: event.platformChatId,
    })
    return true
  }

  const rows = await dbRead
    .select({ userId: wechatHubAccounts.userId, metadata: wechatHubAccounts.metadata })
    .from(wechatHubAccounts)
    .where(eq(wechatHubAccounts.id, accountId))
    .limit(1)
  const row = rows[0]
  if (!row) return false
  const userId = row.userId
  const settings = readWechatMasterSettings(row.metadata)
  const bindingKey = wechatHubMasterBindingKey(userId, accountId, event.platformChatId)
  const command = text.toLowerCase()

  const reply = async (message: string): Promise<void> => {
    try {
      const result = await deps.send(userId, {
        accountId,
        target: event.platformChatId,
        kind: 'text',
        text: message,
      })
      if (!result.ok) {
        logger.warn('[wechat-hub] 总管通道回复未送达', {
          accountId,
          target: event.platformChatId,
          status: result.status,
        })
      }
    } catch (e) {
      logger.warn('[wechat-hub] 总管通道回复失败', {
        accountId,
        error: e instanceof Error ? e.message : String(e),
      })
    }
  }

  // 1) 单个微信总管只绑定一个收件会话：别的私聊不能抢绑、不能退出、也不能指挥总管。
  const boundToOtherChat = Boolean(
    settings.notifyChatId && settings.notifyChatId !== event.platformChatId,
  )
  if (MASTER_ON_COMMANDS.has(command)) {
    if (boundToOtherChat) {
      await reply(
        '这个微信总管已绑定到另一个微信会话，当前会话不能接管。换绑请先在原绑定会话发「/master off」，再在新会话发「/master」。',
      )
      return true
    }
    if (!deps.redis) {
      await reply('总管通道暂不可用（队列未就绪），稍后再试。')
      return true
    }
    try {
      await deps.redis.set(bindingKey, '1')
    } catch (e) {
      logger.warn('[wechat-hub] 写总管绑定失败', {
        accountId,
        error: e instanceof Error ? e.message : String(e),
      })
      await reply('接入总管没写成功，稍后再试。')
      return true
    }
    await patchMasterSettings(accountId, row.metadata, {
      // 在微信里发「/master」本身就是明确要接入总管：顺带把账号开关打开
      enabled: true,
      mutedChats: settings.mutedChats.filter((chat) => chat !== event.platformChatId),
      notifyChatId: event.platformChatId,
      addAllowedTarget: event.platformChatId,
    })
    await reply(
      '已接入 AI 总管：直接发消息就能派活、查运行、要交付物；项目通知和每日资讯也会推到这里。发「/master off」可退出。',
    )
    return true
  }
  if (MASTER_OFF_COMMANDS.has(command)) {
    if (boundToOtherChat) {
      await reply('当前会话不是这个微信总管绑定的收件会话，不能操作退出；请在原绑定会话里发「/master off」。')
      return true
    }
    if (deps.redis) {
      try {
        await deps.redis.del(bindingKey)
      } catch (e) {
        logger.warn('[wechat-hub] 删总管绑定失败', {
          accountId,
          error: e instanceof Error ? e.message : String(e),
        })
        await reply('退出总管没写成功，稍后再试。')
        return true
      }
    }
    await patchMasterSettings(accountId, row.metadata, {
      mutedChats: [...settings.mutedChats, event.platformChatId],
      notifyChatId: settings.notifyChatId === event.platformChatId ? null : undefined,
    })
    await reply('已退出 AI 总管：这个会话回到普通微信自动化。发「/master on」可重新接入。')
    return true
  }

  // 是否处于总管接管态：账号开关打开 + 本会话就是已绑定的收件会话 + 没被 /master off 静音。
  // 账号开关关闭时一律不接总管（后台关开关会同时清掉该账号的总管绑定，避免旧的绑定键继续生效）。
  const takeover =
    settings.enabled &&
    settings.notifyChatId === event.platformChatId &&
    !settings.mutedChats.includes(event.platformChatId)
  if (!takeover) return false

  let bound = false
  if (deps.redis) {
    try {
      bound = Boolean(await deps.redis.get(bindingKey))
    } catch {
      bound = false
    }
  }

  if (HELP_COMMANDS.has(command)) {
    await reply(MASTER_HELP_TEXT)
    return true
  }

  // 2) 审批快捷回复：确认 <编号> / 拒绝 <编号>
  const approvalCommand = parseWechatApprovalCommand(text)
  if (approvalCommand) {
    await reply(await resolveApprovalByWechat(userId, approvalCommand))
    return true
  }
  const reportReply = await handleWechatReportCommand(userId, text)
  if (reportReply) {
    await reply(reportReply)
    return true
  }
  if (!deps.redis) return false

  // 3) 接管中：补齐绑定键（通知路由依赖它）；收件会话只认已绑定的 notifyChatId，不再被其他会话改写。
  if (!bound) {
    try {
      await deps.redis.set(bindingKey, '1')
    } catch (e) {
      logger.warn('[wechat-hub] 自动绑定总管失败', {
        accountId,
        error: e instanceof Error ? e.message : String(e),
      })
      await reply('总管通道暂时不可用，稍后再试。')
      return true
    }
  }

  // 4) 入队 → im_bridge 消费 → 总管对话（工具/记忆/超时失败文案都在 im_bridge 一处）
  const queued = await enqueueImInbound(deps.redis, userId, WECHAT_HUB_IM_PLATFORM, {
    platform: WECHAT_HUB_IM_PLATFORM,
    platformMessageId: event.platformMessageId,
    fromUserId: event.senderId ?? event.platformChatId,
    ...(event.senderName ? { fromUserName: event.senderName } : {}),
    chatId: wechatHubChatId(accountId, event.platformChatId),
    messageType: 'text',
    text,
    isGroup: false,
    mentionedBot: false,
    rawPayload: { wechatHub: true },
    receivedAt: event.sentAt.toISOString(),
  })
  if (!queued.queued) {
    logger.warn('[wechat-hub] 总管入站队列写入失败', { accountId, reason: queued.reason })
    await reply('总管暂时没收到这条消息（队列不可用），稍后再试。')
  }
  return true
}
