// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { isUniqueViolation } from '../utils/db-errors.js'
import { createHash, randomUUID } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import { isAbsolute, relative, resolve } from 'node:path'
import type {
  AgentTeam,
  AgentTeamInboxEntry,
  AgentTeamInboxKind,
  AgentTeamMember,
  AgentTeamMemberKind,
  AgentTeamRole,
} from '@ihui/database'
import {
  clampAgentTeamPageSize,
  decodeAgentTeamCursor,
  encodeAgentTeamCursor,
  postgresAgentTeamRepository,
  type AgentTeamMemberRef,
  type AgentTeamPage,
  type AgentTeamPageCursor,
  type AgentTeamRepository,
  type InsertInboxInput,
} from '../db/agent-team-queries.js'
import { createAgentTeamInboxGuard, type AgentTeamInboxGuard } from './agent-team-inbox-guard.js'

/** 生产默认产物根:只允许转交该目录内的文件,避免 API 变成任意路径读取器 */
const DEFAULT_ARTIFACT_ROOT = resolve(process.cwd(), '.ihui-agent', 'team-artifacts')

type AgentTeamErrorCode =
  | 'TEAM_NOT_FOUND'
  | 'NOT_TEAM_MEMBER'
  | 'NOT_TEAM_LEAD'
  | 'MEMBER_ALREADY_IN_ACTIVE_TEAM'
  | 'MEMBER_ALREADY_IN_TEAM'
  | 'LAST_LEAD_REQUIRED'
  | 'HANDOFF_REQUIRES_ENDPOINT'
  | 'ARTIFACT_NOT_FOUND'
  | 'ARTIFACT_PATH_OUT_OF_SCOPE'
  | 'ARTIFACT_SHA256_MISMATCH'
  | 'INBOX_ENTRY_NOT_FOUND'
  | 'INBOX_RECIPIENT_NOT_SELF'
  | 'TEAM_NAME_INVALID'
  /** 动作入参缺字段 / 非法组合(路由层老早就抛这个码,联合里一直没登记 ⇒ TS2345)。 */
  | 'TEAM_ACTION_INVALID'
  /** 分页游标解不开(AT6-P1-01):宁可 400,也不能静默退回第一页让人以为看完了 */
  | 'PAGE_CURSOR_INVALID'
  /** 同一批投递里两条消息用了同一个幂等键(AT6-P1-04):整批拒绝,不做半对半错 */
  | 'INBOX_BATCH_DUPLICATE_KEY'
  /** 发送者在本团队的投递频率超过令牌桶配额(AT6-P1-05):429 + retryAfterMs */
  | 'INBOX_SENDER_RATE_LIMITED'
  /** 收件人未读队列已达上限(AT6-P1-05 背压):429,等对方消化后按幂等键重试 */
  | 'INBOX_RECIPIENT_BACKPRESSURED'
  /** 发送者身份不合法(AT6-P1-06):禁止以其他人类成员身份冒名发送 */
  | 'INBOX_SENDER_FORBIDDEN'
  /** 单个团队直连成员数超过上限(AT6-P2-01 团队树):请把成员放进下级团队 */
  | 'TEAM_MEMBER_LIMIT_EXCEEDED'
  /** 团队树层级超过上限(AT6-P2-01 团队树) */
  | 'TEAM_TREE_DEPTH_EXCEEDED'
  /** 整棵子树广播收件人数超过单次上限(AT6-P2-01 广播树) */
  | 'TEAM_BROADCAST_TOO_LARGE'
  /** 消息转发跳数超过上限 3(AT6-P2-02 消息传输层) */
  | 'MESSAGE_HOP_DEPTH_EXCEEDED'

export class AgentTeamError extends Error {
  constructor(
    readonly statusCode: number,
    readonly code: AgentTeamErrorCode,
    message: string,
    readonly details?: Record<string, unknown>,
  ) {
    super(message)
    this.name = 'AgentTeamError'
  }
}

interface AgentTeamServiceOptions {
  repo?: AgentTeamRepository
  /** 产物根目录;缺省取 env IHUI_TEAM_ARTIFACT_ROOT,再退到 .ihui-agent/team-artifacts */
  artifactRoot?: string
  /** 收件箱发送限流 + 收件人背压守卫(AT6-P1-05);缺省新建一份进程内令牌桶 */
  inboxGuard?: AgentTeamInboxGuard
}

export interface TeamView {
  team: AgentTeam
  /** 当前页成员(默认 50、最多 200,游标翻页);不是全量成员 */
  members: AgentTeamMember[]
  /** 成员还有下一页时的游标(AT6-P1-01);已到末页为 null。建队返回值不带此字段 */
  membersNextCursor?: string | null
  /** 在队成员总数(SQL count);getTeam 返回,不随分页缩小 */
  memberCount?: number
}

/** 读面分页入参:limit 缺省 50、硬上限 200;cursor 取上一页返回的 nextCursor */
export interface AgentTeamPageOptions {
  limit?: number
  cursor?: string
}

interface SendInboxInput {
  fromMember: AgentTeamMemberRef
  toMember: AgentTeamMemberRef
  kind: AgentTeamInboxKind
  payload: Record<string, unknown>
  idempotencyKey: string
}

interface HandoffInput {
  artifactPath: string
  /** 省略时由服务端对同一文件现算 sha256（UI 无法读服务器本机文件，不能强迫手填）。 */
  sha256?: string
  fromMember: AgentTeamMemberRef
  toMember: AgentTeamMemberRef
  idempotencyKey: string
}

interface InboxSendResult {
  entry: AgentTeamInboxEntry
  duplicated: boolean
}

/** 收件箱批量投递单批上限(AT6-P1-04)：单条 SQL 多行写入，500 条一事务足够 6 万席位扇出分片用 */
export const AGENT_TEAM_INBOX_BATCH_MAX = 500

/** AT6-P2-01 团队树：单个团队直连成员上限（验收口径：任一团队直连成员 ≤500） */
export const AGENT_TEAM_MAX_DIRECT_MEMBERS = 500
/** AT6-P2-01 团队树：层级上限（总部 0 → 部门 1 → 小组 2，留足余量到 8） */
export const AGENT_TEAM_TREE_MAX_DEPTH = 8
/** AT6-P2-01 广播树：单次全树广播收件人上限（100,000，覆盖 6 万席位并留余量） */
export const AGENT_TEAM_TREE_BROADCAST_MAX = 100_000
/** AT6-P2-01 广播树落库分片大小（每条 INSERT 1,000 行，避免单条 SQL 参数过多） */
const TREE_BROADCAST_INSERT_CHUNK = 1000
/** 全树广播正文最大长度（与单条收件箱消息口径一致） */
const TREE_BROADCAST_TEXT_MAX = 4000

/** 团队树视图：本团队 + 直接子团队（带各自在队成员数） */
export interface TeamTreeView {
  team: AgentTeam
  memberCount: number
  childCount: number
  children: Array<{ team: AgentTeam; memberCount: number }>
}

/** 全树广播结果：total = 去重后的收件人数；inserted + duplicated = total */
export interface TreeBroadcastResult {
  rootTeamId: string
  teamCount: number
  total: number
  inserted: number
  duplicated: number
}

/** createTeam 可选参数：parentTeamId 给了就建成该团队的子团队（调用者须是父团队 lead） */
export interface CreateAgentTeamOptions {
  parentTeamId?: string
}

/** 批量投递的一条消息（幂等键每条必带，同一批内不得重复） */
export interface SendInboxBatchItem {
  toMember: AgentTeamMemberRef
  kind: AgentTeamInboxKind
  payload: Record<string, unknown>
  idempotencyKey: string
  /** AT6-P2-02 异步消息传输：可选主题（team:* / role:* / cap:*），仅异步面持久化 */
  topic?: string
  /** AT6-P2-02 异步消息传输：转发跳数 0..3（缺省 0），超限 400 */
  hopDepth?: number
}

/** 异步发布入参：在收件箱输入基础上多带传输层字段（topic / hopDepth） */
export interface AgentInboxBatchPublishInput extends InsertInboxInput {
  topic?: string
  hopDepth?: number
}

/**
 * 收件箱批量异步发布器（AT6-P2-02）：由消息传输层实现。
 * 先落 agent_messages 分区表（pending）再唤醒 Redis Streams，消费组 worker 写回收件箱。
 */
export interface AgentInboxBatchPublisher {
  publishInboxBatch(
    inputs: AgentInboxBatchPublishInput[],
  ): Promise<Array<{ entry: AgentTeamInboxEntry; duplicated: boolean }>>
  /** 可选：查询该团队各收件人还在排队（尚未落收件箱）的消息数，用于背压合并计算 */
  countQueuedByRecipient?(teamId: string): Promise<Map<string, number>>
}

/** 批量投递结果：逐条给出去向与是否命中幂等重放，外加三条汇总数 */
export interface SendInboxBatchResult {
  items: Array<{
    index: number
    idempotencyKey: string
    entry: AgentTeamInboxEntry
    duplicated: boolean
  }>
  total: number
  inserted: number
  duplicated: number
}

function memberLabel(ref: AgentTeamMemberRef): string {
  return `${ref.memberKind}:${ref.memberId}`
}

/** 登录用户在本团队的成员身份:authorizeTeamMember 只认 human 成员,故 actor 恒为 human:userId */
function actorMemberRef(actorUserId: string): AgentTeamMemberRef {
  return { memberKind: 'human', memberId: actorUserId }
}

/**
 * 出站发送者选项（AT6-P1-06 席位级发送身份）。
 *
 * 只给内部服务面（scope=agent-teams 的内部票）用：让团队里某个 **agent 席位** 以自己
 * 的身份发送消息。公共路由永远不传它 —— 外部调用方只能以当前登录人本人发送（F-350 冒名闸不放松）；
 * 传 `human` 且不是调用者本人时直接 403。
 */
export interface AgentTeamSenderOptions {
  sender?: AgentTeamMemberRef
}

/**
 * 发送者限流桶键（AT6-P1-06）：人类发送者沿用用户 id（与既有配额口径逐字一致）；
 * agent 席位用 `agent:<memberId>`，与人类桶及不同席位各自独立计费。
 */
export function senderBucketKey(sender: AgentTeamMemberRef): string {
  return sender.memberKind === 'human' ? sender.memberId : `agent:${sender.memberId}`
}

/** 条目是否落在 actor 本人的人类收件箱里 */
function isActorInboxEntry(entry: AgentTeamInboxEntry, actorUserId: string): boolean {
  return entry.toMemberKind === 'human' && entry.toMemberId === actorUserId
}

/**
 * 多 Agent 协作服务:团队 / 成员 / 持久收件箱 / 产物转交。
 *
 * 权限判据只在服务层落地(不靠 UI):
 * - 建队:调用者已在任一 active team → 409,保证成员同一时刻只归一个团队;
 * - 增删成员 / 解散:调用者必须是该团队的 lead,member 一律 403;
 * - 团队读写:调用者必须是该团队的 active human 成员,否则 404(不泄露团队是否存在)。
 *
 * 收件箱幂等由存储层唯一键兜底,服务层只负责把"已存在"翻译成 duplicated=true。
 */
export function createAgentTeamService(options: AgentTeamServiceOptions = {}) {
  const repo = options.repo ?? postgresAgentTeamRepository
  const artifactRoot = resolve(
    options.artifactRoot ?? process.env.IHUI_TEAM_ARTIFACT_ROOT ?? DEFAULT_ARTIFACT_ROOT,
  )
  const inboxGuard = options.inboxGuard ?? createAgentTeamInboxGuard()

  /**
   * 每发送者令牌桶预扣（AT6-P1-05）：扣不够就整次拒绝（429 + details.retryAfterMs），
   * 不做「扣多少算多少」。被拒时没有扣任何令牌，调用方无需退款。
   */
  function reserveSenderQuota(teamId: string, senderId: string, count: number): void {
    const decision = inboxGuard.consume(teamId, senderId, count)
    if (!decision.allowed) {
      throw new AgentTeamError(429, 'INBOX_SENDER_RATE_LIMITED', '发送太频繁，请稍后再试', {
        limit: decision.limit,
        windowMs: decision.windowMs,
        retryAfterMs: decision.retryAfterMs,
        requested: count,
      })
    }
  }

  /**
   * 收件人未读队列上限背压（AT6-P1-05）：同一批内发给同一收件人的条数合并计算，
   * 一次 GROUP BY 查回所有收件人未读数后再比对上限；任一收件人「已有未读 + 本次投递 > 上限」
   * 就整批拒绝（429 INBOX_RECIPIENT_BACKPRESSURED，details.index 点名首个触发条目）。
   * 不静默丢消息：调用方拿到 429 后等收件人消化，再带同一批幂等键重试即可。
   */
  async function assertRecipientBackpressure(
    teamId: string,
    requests: Array<{ ref: AgentTeamMemberRef; requested: number; index: number }>,
    extraPending?: Map<string, number>,
  ): Promise<void> {
    const limit = inboxGuard.recipientPendingLimit
    const pending = await repo.countUnreadInboxByRecipient(
      teamId,
      requests.map((request) => request.ref),
    )
    for (const request of requests) {
      const label = memberLabel(request.ref)
      // AT6-P2-02：异步面把「还在传输队列里没落收件箱」的条数一起算进积压，避免绕过未读上限
      const queued = (pending.get(label) ?? 0) + (extraPending?.get(label) ?? 0)
      if (queued + request.requested > limit) {
        throw new AgentTeamError(
          429,
          'INBOX_RECIPIENT_BACKPRESSURED',
          `收件人 ${label} 未读消息已积压 ${queued} 条，超过上限 ${limit}`,
          {
            recipient: label,
            pending: queued,
            requested: request.requested,
            limit,
            index: request.index,
          },
        )
      }
    }
  }

  /**
   * 团队存活 + 当前登录人确为在队成员(AT6-P1-01 起只查本人那一行)。
   *
   * 此前鉴权要走 `listMembers(teamId)` 拉全量成员再在数组里找人 —— 6 万席位团队
   * 每次读写都要回表几万行。现在鉴权只 `findMember` 单行,成员列表只在真正要展示时
   * 才分页读,权限判定与展示解耦。拒绝仍统一 404:跨租户不得通过状态码差异探测团队存在性。
   */
  async function authorizeTeamMember(
    actorUserId: string,
    teamId: string,
  ): Promise<{ team: AgentTeam; actor: AgentTeamMember }> {
    const team = await repo.findTeamById(teamId)
    if (!team || team.status !== 'active') {
      throw new AgentTeamError(404, 'TEAM_NOT_FOUND', '团队不存在或已解散')
    }
    const actor = await repo.findMember(teamId, actorMemberRef(actorUserId))
    if (!actor) throw new AgentTeamError(404, 'TEAM_NOT_FOUND', '团队不存在或无权访问')
    return { team, actor }
  }

  async function requireLead(actorUserId: string, teamId: string): Promise<AgentTeam> {
    const { team, actor } = await authorizeTeamMember(actorUserId, teamId)
    if (actor.role !== 'lead') {
      throw new AgentTeamError(403, 'NOT_TEAM_LEAD', '只有 lead 可以管理团队与成员')
    }
    return team
  }

  /** 解析游标:格式不对直接 400,绝不静默退回第一页 */
  function parsePageCursor(cursor: string | undefined): AgentTeamPageCursor | undefined {
    if (cursor === undefined || cursor === '') return undefined
    const decoded = decodeAgentTeamCursor(cursor)
    if (!decoded) throw new AgentTeamError(400, 'PAGE_CURSOR_INVALID', '分页游标无效或已损坏')
    return decoded
  }

  /** 取一页成员:多取 1 行判断有没有下一页;nextCursor 只指向真实返回的最后一行 */
  async function listMembersPage(
    teamId: string,
    options: AgentTeamPageOptions & { activeOnly?: boolean } = {},
  ): Promise<{ items: AgentTeamMember[]; nextCursor: string | null }> {
    const limit = clampAgentTeamPageSize(options.limit)
    const after = parsePageCursor(options.cursor)
    const rows = await repo.listMembers(teamId, {
      activeOnly: options.activeOnly ?? true,
      limit: limit + 1,
      ...(after ? { after } : {}),
    })
    const hasMore = rows.length > limit
    const items = hasMore ? rows.slice(0, limit) : rows
    const last = items[items.length - 1]
    return {
      items,
      nextCursor: hasMore && last ? encodeAgentTeamCursor(last.joinedAt, last.id) : null,
    }
  }

  async function requireActiveMember(
    teamId: string,
    ref: AgentTeamMemberRef,
  ): Promise<AgentTeamMember> {
    const member = await repo.findMember(teamId, ref)
    if (!member) {
      throw new AgentTeamError(403, 'NOT_TEAM_MEMBER', `成员 ${memberLabel(ref)} 不在该团队`)
    }
    return member
  }

  /**
   * 解析本次投递的发送者（AT6-P1-06）。
   * - 没传 sender（公共路由与所有旧调用）→ 调用者本人 human:userId，与改动前逐字等价；
   * - 传 agent 席位 → 必须是在队 active 成员，否则 403 NOT_TEAM_MEMBER（防冒用队外席位）；
   * - 传 human → 只允许本人（传别人 = 冒名，403 INBOX_SENDER_FORBIDDEN）。
   */
  async function resolveSender(
    actorUserId: string,
    teamId: string,
    sender?: AgentTeamMemberRef,
  ): Promise<AgentTeamMemberRef> {
    if (!sender) return actorMemberRef(actorUserId)
    if (sender.memberKind === 'human') {
      if (sender.memberId !== actorUserId) {
        throw new AgentTeamError(403, 'INBOX_SENDER_FORBIDDEN', '不能以其他人类成员的身份发送消息')
      }
      return actorMemberRef(actorUserId)
    }
    await requireActiveMember(teamId, sender)
    return sender
  }

  /**
   * 收件箱分页读(AT6-P1-01):固定按 teamId + toMember 过滤;越权在进入查询前已被 404 拦下。
   * 排在 `return {` 外面,是为了 listInbox 与 listInboxPage 共用同一份实现且不依赖 this 绑定。
   */
  async function queryInboxPage(
    actorUserId: string,
    teamId: string,
    to: AgentTeamMemberRef | undefined,
    options: AgentTeamPageOptions,
  ): Promise<AgentTeamPage<AgentTeamInboxEntry>> {
    const after = parsePageCursor(options.cursor)
    await authorizeTeamMember(actorUserId, teamId)
    if (to) {
      // F-350:人类收件箱只对本人可见,查他人收件箱按"不存在"返回空。
      if (to.memberKind === 'human' && to.memberId !== actorUserId) {
        return { items: [], nextCursor: null }
      }
      await requireActiveMember(teamId, to)
    }
    const limit = clampAgentTeamPageSize(options.limit)
    const rows = await repo.listInbox(teamId, to, {
      limit: limit + 1,
      ...(after ? { after } : {}),
    })
    const hasMore = rows.length > limit
    const items = hasMore ? rows.slice(0, limit) : rows
    const last = items[items.length - 1]
    return {
      items,
      nextCursor: hasMore && last ? encodeAgentTeamCursor(last.createdAt, last.id) : null,
    }
  }

  /**
   * 批量投递统一校验/预扣/背压准备（AT6-P1-04/P1-05/P1-06，AT6-P2-02 抽出复用）：
   * 同步 sendInboxBatch 与异步 enqueueInboxBatch 共用同一套归属、成员资格、令牌桶、
   * 收件人背压判据，避免两套口径漂移；返回已预扣配额的入库输入，失败由调用方退款。
   */
  async function prepareInboxBatch(
    actorUserId: string,
    teamId: string,
    items: SendInboxBatchItem[],
    options?: AgentTeamSenderOptions,
    extraPending?: Map<string, number>,
  ): Promise<{ inputs: AgentInboxBatchPublishInput[]; bucketKey: string; reserved: number }> {
    await authorizeTeamMember(actorUserId, teamId)
    if (items.length === 0 || items.length > AGENT_TEAM_INBOX_BATCH_MAX) {
      throw new AgentTeamError(
        400,
        'TEAM_ACTION_INVALID',
        `单批消息数量必须在 1-${AGENT_TEAM_INBOX_BATCH_MAX} 之间`,
      )
    }
    // AT6-P1-06:批量投递同样支持席位级发送身份,先解析(不合法当场 403,不扣令牌)
    const fromMember = await resolveSender(actorUserId, teamId, options?.sender)
    const bucketKey = senderBucketKey(fromMember)
    const seenKeys = new Map<string, number>()
    const recipients = new Map<
      string,
      { ref: AgentTeamMemberRef; firstIndex: number; requested: number }
    >()
    for (const [index, item] of items.entries()) {
      if (item.kind === 'handoff') {
        throw new AgentTeamError(400, 'HANDOFF_REQUIRES_ENDPOINT', '产物转交请走 handoff 端点', {
          index,
        })
      }
      // F-350 同规：人类收件箱只允许投递给自己
      if (item.toMember.memberKind === 'human' && item.toMember.memberId !== actorUserId) {
        throw new AgentTeamError(
          403,
          'INBOX_RECIPIENT_NOT_SELF',
          '人类收件箱只能发送给当前登录成员本人',
          { index },
        )
      }
      if (item.topic !== undefined && item.topic.length > 128) {
        throw new AgentTeamError(400, 'TEAM_ACTION_INVALID', 'topic 长度不能超过 128', { index })
      }
      if (
        item.hopDepth !== undefined &&
        (!Number.isInteger(item.hopDepth) || item.hopDepth < 0 || item.hopDepth > 3)
      ) {
        throw new AgentTeamError(400, 'MESSAGE_HOP_DEPTH_EXCEEDED', '消息转发跳数必须在 0-3 之间', {
          index,
          hopDepth: item.hopDepth,
        })
      }
      const firstIndex = seenKeys.get(item.idempotencyKey)
      if (firstIndex !== undefined) {
        throw new AgentTeamError(400, 'INBOX_BATCH_DUPLICATE_KEY', '同一批消息里幂等键不能重复', {
          index,
          firstIndex,
          idempotencyKey: item.idempotencyKey,
        })
      }
      seenKeys.set(item.idempotencyKey, index)
      const label = memberLabel(item.toMember)
      const existing = recipients.get(label)
      if (existing) existing.requested += 1
      else recipients.set(label, { ref: item.toMember, firstIndex: index, requested: 1 })
    }
    // 收件人资格一次查回（去重后），不再逐条回表
    const activeKeys = await repo.findActiveMemberKeys(
      teamId,
      [...recipients.values()].map((recipient) => recipient.ref),
    )
    for (const [label, recipient] of recipients) {
      if (!activeKeys.has(label)) {
        throw new AgentTeamError(403, 'NOT_TEAM_MEMBER', `成员 ${label} 不在该团队`, {
          index: recipient.firstIndex,
        })
      }
    }
    // AT6-P1-05 先整批预扣发送者配额、再一次性校验所有收件人未读队列余量；
    // 任一不过整批拒绝且把刚扣的令牌退回，后续插入/发布异常同样退款。
    reserveSenderQuota(teamId, bucketKey, items.length)
    try {
      await assertRecipientBackpressure(
        teamId,
        [...recipients.values()].map((recipient) => ({
          ref: recipient.ref,
          requested: recipient.requested,
          index: recipient.firstIndex,
        })),
        extraPending,
      )
    } catch (error) {
      inboxGuard.refund(teamId, bucketKey, items.length)
      throw error
    }
    const inputs: AgentInboxBatchPublishInput[] = items.map((item) => ({
      teamId,
      fromMemberKind: fromMember.memberKind,
      fromMemberId: fromMember.memberId,
      toMemberKind: item.toMember.memberKind,
      toMemberId: item.toMember.memberId,
      kind: item.kind,
      idempotencyKey: item.idempotencyKey,
      payload: item.payload,
      ...(item.topic !== undefined ? { topic: item.topic } : {}),
      ...(item.hopDepth !== undefined ? { hopDepth: item.hopDepth } : {}),
    }))
    return { inputs, bucketKey, reserved: items.length }
  }

  function shapeBatchResult(
    outcomes: Array<{ entry: AgentTeamInboxEntry; duplicated: boolean }>,
    items: SendInboxBatchItem[],
  ): SendInboxBatchResult {
    const resultItems = outcomes.map((outcome, index) => ({
      index,
      idempotencyKey: items[index]?.idempotencyKey ?? outcome.entry.idempotencyKey,
      entry: outcome.entry,
      duplicated: outcome.duplicated,
    }))
    const duplicated = resultItems.filter((item) => item.duplicated).length
    return {
      items: resultItems,
      total: resultItems.length,
      inserted: resultItems.length - duplicated,
      duplicated,
    }
  }

  return {
    /**
     * 我参与的团队与成员数(2026-12-08 补)。
     *
     * 这是 `GET /api/agent-teams` 与总管工具 `agent_teams(action='list')` 共用的读面:
     * 只有 human 成员身份能列出团队,不要求 lead;成员数只算在队的人/智能体。
     */
    async listTeams(
      actorUserId: string,
      options: { includeDissolved?: boolean; limit?: number } = {},
    ): Promise<Array<{ team: AgentTeam; memberCount: number }>> {
      if (!actorUserId) throw new AgentTeamError(401, 'TEAM_NOT_FOUND', '需要登录账号')
      const teams = await repo.listTeamsForMember(actorUserId, options)
      const rows: Array<{ team: AgentTeam; memberCount: number }> = []
      for (const team of teams) {
        // AT6-P1-01:成员数用 count 查,不再把整队成员拉进内存数数
        rows.push({ team, memberCount: await repo.countActiveMembers(team.id) })
      }
      return rows
    },

    /**
     * 创建团队并把 owner 落成 lead。
     * 2026-12-08：不再限制"一人只能有一个进行中团队" —— 库里 `agent_team_members_active_uq`
     * 已在 `20261208090000_agent_team_multi_membership` 删除，服务层若继续拦就与库相反，
     * 且总管要同时管多条生产线（内容组/研发组）本来就需要并存。
     */
    async createTeam(
      actorUserId: string,
      name: string,
      options: CreateAgentTeamOptions = {},
    ): Promise<TeamView> {
      const trimmed = name.trim()
      if (trimmed.length === 0 || trimmed.length > 128) {
        throw new AgentTeamError(400, 'TEAM_NAME_INVALID', '团队名称长度必须在 1-128 之间')
      }
      // AT6-P2-01 团队树：带 parentTeamId 时调用者必须是父团队 lead；depth 超限当场拒绝
      let parent: AgentTeam | null = null
      if (options.parentTeamId) {
        parent = await requireLead(actorUserId, options.parentTeamId)
        if (parent.depth + 1 > AGENT_TEAM_TREE_MAX_DEPTH) {
          throw new AgentTeamError(
            409,
            'TEAM_TREE_DEPTH_EXCEEDED',
            `团队树层级最多 ${AGENT_TEAM_TREE_MAX_DEPTH} 层，不能再建子团队`,
            { maxDepth: AGENT_TEAM_TREE_MAX_DEPTH, parentDepth: parent.depth },
          )
        }
      }
      // 预生成 id：path = 父路径 + '/' + 自己的 id，物化路径必须与 id 一致
      const id = randomUUID()
      const depth = parent ? parent.depth + 1 : 0
      const path = parent ? `${parent.path}/${id}` : `/${id}`
      try {
        const { team } = await repo.createTeamWithLead({
          id,
          ownerId: actorUserId,
          name: trimmed,
          parentTeamId: parent?.id ?? null,
          depth,
          path,
        })
        // 新建团队只有 owner 一名 lead,分页读第一页即可
        const page = await listMembersPage(team.id)
        return { team, members: page.items }
      } catch (error) {
        if (isUniqueViolation(error)) {
          throw new AgentTeamError(409, 'MEMBER_ALREADY_IN_ACTIVE_TEAM', '同一团队内重复成员')
        }
        throw error
      }
    },

    /** 团队详情 + 成员分页(AT6-P1-01:默认 50 条/页,上限 200;membersNextCursor 翻下一页) */
    async getTeam(
      actorUserId: string,
      teamId: string,
      options: AgentTeamPageOptions = {},
    ): Promise<TeamView> {
      const { team } = await authorizeTeamMember(actorUserId, teamId)
      const [page, memberCount] = await Promise.all([
        listMembersPage(team.id, options),
        repo.countActiveMembers(team.id),
      ])
      return { team, members: page.items, membersNextCursor: page.nextCursor, memberCount }
    },

    async addMember(
      actorUserId: string,
      teamId: string,
      input: { memberKind: AgentTeamMemberKind; memberId: string; role: AgentTeamRole },
    ): Promise<AgentTeamMember> {
      await requireLead(actorUserId, teamId)
      const ref: AgentTeamMemberRef = { memberKind: input.memberKind, memberId: input.memberId }
      // 2026-12-08：只拦"已在当前团队"。同一智能体可以同时服务多个团队（库里唯一索引已删），
      // 总管把同一个写手同时放进内容组和研发组是正常用法，不该被迫先退组。
      const existing = await repo.findActiveTeamByMember(ref)
      if (existing && existing.team.id === teamId) {
        throw new AgentTeamError(
          409,
          'MEMBER_ALREADY_IN_TEAM',
          `成员 ${memberLabel(ref)} 已在当前团队`,
          { teamId: existing.team.id },
        )
      }
      // AT6-P2-01 团队树：单个团队直连成员上限 500（超出请建下级团队分层承载）
      const currentMembers = await repo.countActiveMembers(teamId)
      if (currentMembers >= AGENT_TEAM_MAX_DIRECT_MEMBERS) {
        throw new AgentTeamError(
          409,
          'TEAM_MEMBER_LIMIT_EXCEEDED',
          `单个团队直连成员上限为 ${AGENT_TEAM_MAX_DIRECT_MEMBERS} 人，请把成员加入下级团队`,
          { limit: AGENT_TEAM_MAX_DIRECT_MEMBERS, current: currentMembers },
        )
      }
      try {
        return await repo.insertMember({ teamId, ...input })
      } catch (error) {
        if (isUniqueViolation(error)) {
          throw new AgentTeamError(
            409,
            'MEMBER_ALREADY_IN_TEAM',
            `成员 ${memberLabel(ref)} 已在当前团队`,
          )
        }
        throw error
      }
    },

    async removeMember(
      actorUserId: string,
      teamId: string,
      ref: AgentTeamMemberRef,
    ): Promise<AgentTeamMember> {
      await requireLead(actorUserId, teamId)
      const target = await repo.findMember(teamId, ref)
      if (!target) {
        throw new AgentTeamError(404, 'NOT_TEAM_MEMBER', `成员 ${memberLabel(ref)} 不在该团队`)
      }
      if (target.role === 'lead' && (await repo.countActiveLeads(teamId)) <= 1) {
        throw new AgentTeamError(409, 'LAST_LEAD_REQUIRED', '团队至少需要保留一名 lead')
      }
      const row = await repo.markMemberLeft(teamId, ref)
      if (!row)
        throw new AgentTeamError(404, 'NOT_TEAM_MEMBER', `成员 ${memberLabel(ref)} 不在该团队`)
      return row
    },

    async dissolveTeam(actorUserId: string, teamId: string): Promise<AgentTeam> {
      await requireLead(actorUserId, teamId)
      const team = await repo.dissolveTeam(teamId)
      if (!team) throw new AgentTeamError(404, 'TEAM_NOT_FOUND', '团队不存在或已解散')
      return team
    },

    /**
     * AT6-P2-01 团队树视图：本团队（含 parentTeamId / depth / path）+ 直接子团队列表。
     * 只读、要求调用者是本团队在队 human 成员（与 getTeam 同口径）。
     */
    async getTeamTree(actorUserId: string, teamId: string): Promise<TeamTreeView> {
      const { team } = await authorizeTeamMember(actorUserId, teamId)
      const [memberCount, children] = await Promise.all([
        repo.countActiveMembers(teamId),
        repo.listChildTeams(teamId),
      ])
      return { team, memberCount, childCount: children.length, children }
    },

    /**
     * AT6-P2-01 全树广播：沿团队树（物化路径前缀）把一条消息投到整棵子树所有在队成员的收件箱。
     * - 仅本团队 lead 可发；支持席位级发送身份（options.sender，须为本团队在队成员）；
     * - 同一成员出现在多个子树团队时只投最浅层那个团队（收件箱去重口径）；
     * - 不投给发送者自己；整棵子树任一收件人未读已满（inboxGuard.recipientPendingLimit）则整次 429，
     *   不静默漏投；每个收件人的幂等键由「广播幂等键 + 成员标签」哈希得到，重放只跳不重复写。
     */
    async broadcastTree(
      actorUserId: string,
      teamId: string,
      input: { text: string; idempotencyKey: string },
      options?: AgentTeamSenderOptions,
    ): Promise<TreeBroadcastResult> {
      const text = input.text.trim()
      if (text.length === 0) {
        throw new AgentTeamError(400, 'TEAM_ACTION_INVALID', '广播内容不能为空')
      }
      if (text.length > TREE_BROADCAST_TEXT_MAX) {
        throw new AgentTeamError(
          400,
          'TEAM_ACTION_INVALID',
          `广播内容长度不能超过 ${TREE_BROADCAST_TEXT_MAX}`,
        )
      }
      const broadcastKey = input.idempotencyKey.trim()
      if (broadcastKey.length === 0 || broadcastKey.length > 128) {
        throw new AgentTeamError(400, 'TEAM_ACTION_INVALID', '广播幂等键长度必须在 1-128 之间')
      }
      const team = await requireLead(actorUserId, teamId)
      const fromMember = await resolveSender(actorUserId, teamId, options?.sender)
      const limit = inboxGuard.recipientPendingLimit
      const saturated = await repo.countSubtreeRecipientsOverLimit(team.id, team.path, limit)
      if (saturated > 0) {
        throw new AgentTeamError(
          429,
          'INBOX_RECIPIENT_BACKPRESSURED',
          '子树中有收件人的未读收件箱已满，请等消化后再重试广播',
          { saturated, limit },
        )
      }
      const members = await repo.listSubtreeMembers(team.id, team.path)
      const senderLabel = memberLabel(fromMember)
      const recipients = members.filter((m) => memberLabel(m) !== senderLabel)
      if (recipients.length > AGENT_TEAM_TREE_BROADCAST_MAX) {
        throw new AgentTeamError(
          413,
          'TEAM_BROADCAST_TOO_LARGE',
          `单次全树广播收件人上限为 ${AGENT_TEAM_TREE_BROADCAST_MAX} 人`,
          { total: recipients.length, limit: AGENT_TEAM_TREE_BROADCAST_MAX },
        )
      }
      if (recipients.length === 0) {
        return { rootTeamId: team.id, teamCount: 0, total: 0, inserted: 0, duplicated: 0 }
      }
      const rows = recipients.map((r) => {
        const label = memberLabel(r)
        const keyHash = createHash('sha256').update(`${broadcastKey}|${label}`).digest('hex')
        return {
          teamId: r.teamId,
          fromMemberKind: fromMember.memberKind,
          fromMemberId: fromMember.memberId,
          toMemberKind: r.memberKind,
          toMemberId: r.memberId,
          kind: 'message' as const,
          idempotencyKey: `tb:${keyHash.slice(0, 48)}`,
          payload: { text },
        }
      })
      let inserted = 0
      let duplicated = 0
      for (let i = 0; i < rows.length; i += TREE_BROADCAST_INSERT_CHUNK) {
        const res = await repo.insertTreeBroadcastRows(
          rows.slice(i, i + TREE_BROADCAST_INSERT_CHUNK),
        )
        inserted += res.inserted
        duplicated += res.duplicated
      }
      return {
        rootTeamId: team.id,
        teamCount: new Set(recipients.map((r) => r.teamId)).size,
        total: rows.length,
        inserted,
        duplicated,
      }
    },

    /**
     * 发送收件箱消息(幂等)。from/to 都必须是当前 active 成员。
     * handoff 不允许走本入口:产物转交必须带 sha256 校验,只能走 handoff()。
     */
    async sendInbox(
      actorUserId: string,
      teamId: string,
      input: SendInboxInput,
      options?: AgentTeamSenderOptions,
    ): Promise<InboxSendResult> {
      await authorizeTeamMember(actorUserId, teamId)
      if (input.kind === 'handoff') {
        throw new AgentTeamError(400, 'HANDOFF_REQUIRES_ENDPOINT', '产物转交请走 handoff 端点')
      }
      // F-350:公共面发送人只能是当前登录成员,忽略客户端传入的 fromMember,杜绝冒名。
      // AT6-P1-06:内部服务面可经 options.sender 指定团队内在队 agent 席位(必须是在队 active 成员)。
      // AT6-P1-08 热路径合并回表:席位发送者与收件人的同队资格一次 findActiveMemberKeys 查回
      // （原来要串行两次 findMember）,校验顺序与原实现一致:先判发送席位在队,再判人类收件人
      // 只能是自己,最后判收件人在队。
      const sender = options?.sender
      let fromMember: AgentTeamMemberRef
      let activeMemberKeys: Set<string> | null = null
      if (sender?.memberKind === 'agent') {
        fromMember = sender
        activeMemberKeys = await repo.findActiveMemberKeys(teamId, [sender, input.toMember])
        if (!activeMemberKeys.has(memberLabel(sender))) {
          throw new AgentTeamError(403, 'NOT_TEAM_MEMBER', `成员 ${memberLabel(sender)} 不在该团队`)
        }
      } else {
        fromMember = await resolveSender(actorUserId, teamId, sender)
      }
      const bucketKey = senderBucketKey(fromMember)
      // 人类收件箱只允许投递给自己,防止向任意用户伪造/投递私信。
      if (input.toMember.memberKind === 'human' && input.toMember.memberId !== actorUserId) {
        throw new AgentTeamError(
          403,
          'INBOX_RECIPIENT_NOT_SELF',
          '人类收件箱只能发送给当前登录成员本人',
        )
      }
      if (activeMemberKeys) {
        if (!activeMemberKeys.has(memberLabel(input.toMember))) {
          throw new AgentTeamError(
            403,
            'NOT_TEAM_MEMBER',
            `成员 ${memberLabel(input.toMember)} 不在该团队`,
          )
        }
      } else {
        await requireActiveMember(teamId, input.toMember)
      }
      // AT6-P1-05:先预扣发送者配额,再查收件人未读队列是否有余量;落库失败/被背压拒就退令牌
      reserveSenderQuota(teamId, bucketKey, 1)
      try {
        await assertRecipientBackpressure(teamId, [{ ref: input.toMember, requested: 1, index: 0 }])
        return await repo.insertInbox({
          teamId,
          fromMemberKind: fromMember.memberKind,
          fromMemberId: fromMember.memberId,
          toMemberKind: input.toMember.memberKind,
          toMemberId: input.toMember.memberId,
          kind: input.kind,
          idempotencyKey: input.idempotencyKey,
          payload: input.payload,
        })
      } catch (error) {
        inboxGuard.refund(teamId, bucketKey, 1)
        throw error
      }
    },

    /**
     * 收件箱批量投递（6 万席位专项 AT6-P1-04）：一次请求投递 1..500 条消息。
     *
     * 语义与单条 sendInbox 完全一致（发送人只能是当前登录成员、人类收件箱只能发给自己、
     * 收件人必须是在队成员、handoff 必须走 handoff 端点），区别只在于：
     * - 先整批校验、再一次性落库：任一条不合法整批拒绝（400/403，details.index 点名第几条），
     *   不会出现「前面写进去了后面被拒」的半截状态；
     * - 收件人资格一次查回（findActiveMemberKeys），不再每条消息回表一次；
     * - 落库走单条多行 INSERT（insertInboxBatch），已存在的幂等键 ON CONFLICT DO NOTHING，
     *   由返回结果逐条标记 duplicated —— 重放同一批不会多写一行。
     * - AT6-P1-05：整批按条数预扣发送者令牌桶配额（不够整批 429 INBOX_SENDER_RATE_LIMITED），
     *   再一次性校验所有收件人未读上限（超限整批 429 INBOX_RECIPIENT_BACKPRESSURED），
     *   任一步拒绝或被插入异常都会把刚扣的令牌退回。
     */
    async sendInboxBatch(
      actorUserId: string,
      teamId: string,
      items: SendInboxBatchItem[],
      options?: AgentTeamSenderOptions,
    ): Promise<SendInboxBatchResult> {
      const prepared = await prepareInboxBatch(actorUserId, teamId, items, options)
      let outcomes: Array<{ entry: AgentTeamInboxEntry; duplicated: boolean }>
      try {
        outcomes = await repo.insertInboxBatch(prepared.inputs)
      } catch (error) {
        inboxGuard.refund(teamId, prepared.bucketKey, prepared.reserved)
        throw error
      }
      return shapeBatchResult(outcomes, items)
    },

    /**
     * 收件箱批量异步投递（AT6-P2-02 消息传输层）：校验/限流/背压与 sendInboxBatch 完全同源，
     * 只是把「同步写收件箱」换成「先写 agent_messages 分区表 pending + Redis Streams 唤醒」，
     * 由消费组 worker 异步落进 agent_team_inbox。返回的 entry 已带最终收件箱行 id 与 createdAt。
     */
    async enqueueInboxBatch(
      actorUserId: string,
      teamId: string,
      items: SendInboxBatchItem[],
      options: AgentTeamSenderOptions | undefined,
      publisher: AgentInboxBatchPublisher,
    ): Promise<SendInboxBatchResult> {
      // 传输队列里还没落收件箱的条数一起计入背压（异步面不能绕过未读上限）
      const queued = publisher.countQueuedByRecipient
        ? await publisher.countQueuedByRecipient(teamId)
        : undefined
      const prepared = await prepareInboxBatch(actorUserId, teamId, items, options, queued)
      let outcomes: Array<{ entry: AgentTeamInboxEntry; duplicated: boolean }>
      try {
        outcomes = await publisher.publishInboxBatch(prepared.inputs)
      } catch (error) {
        inboxGuard.refund(teamId, prepared.bucketKey, prepared.reserved)
        throw error
      }
      return shapeBatchResult(outcomes, items)
    },

    /**
     * 拉取收件箱一页(AT6-P1-01 游标分页):排序 (created_at, id) 升序,单页默认 50、上限 200。
     */
    async listInboxPage(
      actorUserId: string,
      teamId: string,
      to?: AgentTeamMemberRef,
      options: AgentTeamPageOptions = {},
    ): Promise<AgentTeamPage<AgentTeamInboxEntry>> {
      return queryInboxPage(actorUserId, teamId, to, options)
    },

    /** 兼容旧调用方:返回当前页条目数组;要游标请用 listInboxPage */
    async listInbox(
      actorUserId: string,
      teamId: string,
      to?: AgentTeamMemberRef,
    ): Promise<AgentTeamInboxEntry[]> {
      const page = await queryInboxPage(actorUserId, teamId, to, {})
      return page.items
    },

    async markInboxRead(
      actorUserId: string,
      teamId: string,
      entryId: string,
    ): Promise<AgentTeamInboxEntry> {
      const { actor } = await authorizeTeamMember(actorUserId, teamId)
      // F-350:本人人类收件箱可标记;agent 收件箱仅 lead 可代管;其余按不存在处理,不产生更新。
      const entry = await repo.findInboxById(teamId, entryId)
      const isOwnHumanInbox = entry ? isActorInboxEntry(entry, actorUserId) : false
      const isLeadOnAgentInbox = entry?.toMemberKind === 'agent' && actor.role === 'lead'
      if (!entry || (!isOwnHumanInbox && !isLeadOnAgentInbox)) {
        throw new AgentTeamError(404, 'INBOX_ENTRY_NOT_FOUND', '收件箱条目不存在')
      }
      // F-591:更新条件绑定已校验的接收人,归属不符时返回 null(不写库)。
      const row = await repo.markInboxRead(teamId, entryId, new Date(), {
        memberKind: entry.toMemberKind,
        memberId: entry.toMemberId,
      })
      if (!row) throw new AgentTeamError(404, 'INBOX_ENTRY_NOT_FOUND', '收件箱条目不存在')
      return row
    },

    /**
     * 一次把自己在这个团队里的未读清空（2026-12-08）。团队一多，逐条点「标记已读」太费手；
     * 只动投给本人的条目，别人的收件箱不受影响。
     */
    async markAllInboxRead(actorUserId: string, teamId: string): Promise<{ marked: number }> {
      await authorizeTeamMember(actorUserId, teamId)
      const marked = await repo.markAllInboxRead(teamId, new Date(), {
        memberKind: 'human',
        memberId: actorUserId,
      })
      return { marked }
    },

    /**
     * 服务端写一条全队研讨汇总（2026-12-17）。
     *
     * 汇总不是某个智能体的发言，也不是人类发的消息：以 kind='system' 落在当前用户收件箱，
     * 时间线里作为系统小结展示，便于总管用 list_inbox 一次看清全队结论。
     * 校验同 appendAgentReply：团队存活、收件人仍在队、幂等键去重。
     */
    async appendTeamSummary(
      teamId: string,
      input: {
        toUserId: string
        text: string
        idempotencyKey: string
        discussionOf: string
      },
    ): Promise<InboxSendResult> {
      const team = await repo.findTeamById(teamId)
      if (!team || team.status !== 'active') {
        throw new AgentTeamError(404, 'TEAM_NOT_FOUND', '团队不存在或已解散')
      }
      const to: AgentTeamMemberRef = { memberKind: 'human', memberId: input.toUserId }
      await requireActiveMember(teamId, to)
      return repo.insertInbox({
        teamId,
        fromMemberKind: 'human',
        fromMemberId: input.toUserId,
        toMemberKind: 'human',
        toMemberId: input.toUserId,
        kind: 'system',
        idempotencyKey: input.idempotencyKey,
        payload: {
          text: input.text,
          teamDiscussionSummary: true,
          discussionOf: input.discussionOf,
        },
      })
    },

    /**
     * 服务端代智能体写回一条消息(派单结果与失败告知)。
     *
     * 与 sendInbox 的差别只有一处且必须留在注释里:F-350 规定"发送人只能是当前登录成员",
     * 那条闸针对的是**外部调用方**,防止人类冒名;这里的调用方只能是服务端派单器
     * (`agent-team-dispatch.ts`),写回人恒为刚执行完的那个智能体。因此不复用 sendInbox,
     * 但仍逐项校验:团队存活、智能体在队、幂等键去重 —— 三者缺一即拒。
     */
    async appendAgentReply(
      teamId: string,
      input: {
        agentId: string
        toUserId: string
        text: string
        idempotencyKey: string
        dispatchOf?: string
        sessionId?: string
        failed?: boolean
      },
    ): Promise<InboxSendResult> {
      const team = await repo.findTeamById(teamId)
      if (!team || team.status !== 'active') {
        throw new AgentTeamError(404, 'TEAM_NOT_FOUND', '团队不存在或已解散')
      }
      const from: AgentTeamMemberRef = { memberKind: 'agent', memberId: input.agentId }
      await requireActiveMember(teamId, from)
      const to: AgentTeamMemberRef = { memberKind: 'human', memberId: input.toUserId }
      await requireActiveMember(teamId, to)
      return repo.insertInbox({
        teamId,
        fromMemberKind: from.memberKind,
        fromMemberId: from.memberId,
        toMemberKind: to.memberKind,
        toMemberId: to.memberId,
        kind: input.failed ? 'system' : 'message',
        idempotencyKey: input.idempotencyKey,
        payload: input.failed
          ? {
              text: input.text,
              dispatchFailed: true,
              dispatchOf: input.dispatchOf ?? null,
            }
          : {
              text: input.text,
              agentReply: true,
              dispatchOf: input.dispatchOf ?? null,
              sessionId: input.sessionId ?? null,
            },
      })
    },

    /**
     * 产物转交:先校验路径在允许根内,再重算文件 sha256;
     * 与请求声明不一致时拒绝,并把 expected/actual 两个值原样带回。
     */
    async handoff(
      actorUserId: string,
      teamId: string,
      input: HandoffInput,
    ): Promise<InboxSendResult> {
      await authorizeTeamMember(actorUserId, teamId)
      await requireActiveMember(teamId, input.fromMember)
      await requireActiveMember(teamId, input.toMember)

      const fullPath = isAbsolute(input.artifactPath)
        ? resolve(input.artifactPath)
        : resolve(artifactRoot, input.artifactPath)
      const rel = relative(artifactRoot, fullPath)
      if (rel.startsWith('..') || isAbsolute(rel)) {
        throw new AgentTeamError(
          403,
          'ARTIFACT_PATH_OUT_OF_SCOPE',
          '产物路径不在允许的转交根目录内',
          { artifactRoot },
        )
      }

      let content: Buffer
      try {
        content = await readFile(fullPath)
      } catch {
        throw new AgentTeamError(404, 'ARTIFACT_NOT_FOUND', '产物文件不存在或不可读', {
          artifactPath: input.artifactPath,
        })
      }
      const actualSha256 = createHash('sha256').update(content).digest('hex')
      const expectedSha256 = (input.sha256 ?? '').trim().toLowerCase()
      if (expectedSha256 && actualSha256 !== expectedSha256) {
        throw new AgentTeamError(409, 'ARTIFACT_SHA256_MISMATCH', '产物完整性校验失败', {
          expectedSha256,
          actualSha256,
        })
      }

      const transferredAt = new Date().toISOString()
      return repo.insertInbox({
        teamId,
        fromMemberKind: input.fromMember.memberKind,
        fromMemberId: input.fromMember.memberId,
        toMemberKind: input.toMember.memberKind,
        toMemberId: input.toMember.memberId,
        kind: 'handoff',
        idempotencyKey: input.idempotencyKey,
        payload: {
          artifactPath: input.artifactPath,
          sha256: actualSha256,
          fromMember: memberLabel(input.fromMember),
          toMember: memberLabel(input.toMember),
          transferredAt,
          sizeBytes: content.byteLength,
        },
      })
    },
  }
}

export type AgentTeamService = ReturnType<typeof createAgentTeamService>

/** 路由层默认实例(真实 PostgreSQL 仓库 + 环境产物根) */
export const agentTeamService = createAgentTeamService()
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
