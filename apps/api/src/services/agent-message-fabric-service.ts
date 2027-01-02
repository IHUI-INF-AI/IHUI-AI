// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​‌‌​‌​‍‌​‌‌​‌‌‌‍​‌​‌​​‌‌‍​‌‌​‌‌‍​‌​​‌​‌‍​‌‌​‌‌‌‍​‌​‌​​‌‍​‌​​‌‌‌‍​‌‌‌​‌​‍⁠

import { randomUUID } from 'node:crypto'
import type {
  AgentMessage,
  AgentMessageStatus,
  AgentTeamInboxEntry,
  AgentTeamInboxPayload,
} from '@ihui/database'
import type {
  AgentMessageRepository,
  InsertAgentMessageInput,
} from '../db/agent-message-queries.js'
import { postgresAgentMessageRepository } from '../db/agent-message-queries.js'
import type { AgentTeamRepository } from '../db/agent-team-queries.js'
import { postgresAgentTeamRepository } from '../db/agent-team-queries.js'
import {
  AgentTeamError,
  type AgentInboxBatchPublisher,
  type AgentInboxBatchPublishInput,
} from './agent-team-service.js'
import type {
  AgentMessageStream,
  AgentMessageStreamEntry,
  AgentMessageStreamStats,
} from './agent-message-stream.js'

/** AT6-P2-02 消息投递最大尝试次数：超过后标 dead 并进入死信流 */
export const AGENT_MESSAGE_MAX_ATTEMPTS = 5
/** 消息转发跳数上限（与路线图 hop 深度 ≤3 一致，防智能体之间无限回环） */
export const AGENT_MESSAGE_MAX_HOP_DEPTH = 3
/** 单批收件箱落库分片（与收件箱批处理上限一致） */
const DELIVER_CHUNK = 500
const PUBLISH_INSERT_CHUNK = 500

export interface AgentMessageFabricLogger {
  info?(payload: Record<string, unknown>, message: string): void
  warn?(payload: Record<string, unknown>, message: string): void
  error?(payload: Record<string, unknown>, message: string): void
}

export interface AgentMessageFabricOptions {
  stream: AgentMessageStream
  repo?: AgentMessageRepository
  inboxRepo?: AgentTeamRepository
  maxAttempts?: number
  log?: AgentMessageFabricLogger
}

export interface AgentMessageDeliverResult {
  /** 处理完毕（成功投递 / 已处理跳过 / 已转死信）可 XACK 的流条目 id */
  ackStreamIds: string[]
  delivered: number
  failed: number
  dead: number
}

export interface AgentMessageFabricStats {
  messages: Record<AgentMessageStatus, number>
  streams: AgentMessageStreamStats
  config: { maxAttempts: number; maxHopDepth: number }
}

export interface AgentMessageFabricService extends AgentInboxBatchPublisher {
  readonly maxAttempts: number
  publishInboxBatch(
    inputs: AgentInboxBatchPublishInput[],
  ): Promise<Array<{ entry: AgentTeamInboxEntry; duplicated: boolean }>>
  /** 背压：某团队各收件人仍在排队（pending/failed）的消息数 */
  countQueuedByRecipient(teamId: string): Promise<Map<string, number>>
  /** 消费组 worker 调用：把流条目对应的 pending 消息落进收件箱并标 delivered */
  deliverEntries(entries: AgentMessageStreamEntry[]): Promise<AgentMessageDeliverResult>
  /** 回收扫描：把早于 olderThanMs 仍 pending/failed 的消息重新唤醒到流（Redis 丢数据自愈） */
  recoverPending(options?: {
    olderThanMs?: number
    limit?: number
    /** 分片池：只回收归当前 worker 槽位的团队消息（按 teamId 路由到分片后判定） */
    shardFilter?: (teamId: string) => boolean
    /** 分片池放大扫描窗口：过滤前从 PG 多取一些候选，减少跨分片饥饿 */
    scanLimit?: number
  }): Promise<number>
  stats(): Promise<AgentMessageFabricStats>
}

function messageToInboxEntry(row: AgentMessage, readAt: Date | null): AgentTeamInboxEntry {
  return {
    id: row.id,
    teamId: row.teamId,
    fromMemberKind: row.fromMemberKind,
    fromMemberId: row.fromMemberId,
    toMemberKind: row.toMemberKind,
    toMemberId: row.toMemberId,
    kind: row.kind,
    idempotencyKey: row.idempotencyKey,
    payload: row.payload as AgentTeamInboxPayload,
    readAt,
    createdAt: row.createdAt,
  }
}

function errorMessage(err: unknown): string {
  return err instanceof Error ? err.message : String(err)
}

export function createAgentMessageFabricService(
  options: AgentMessageFabricOptions,
): AgentMessageFabricService {
  const repo = options.repo ?? postgresAgentMessageRepository
  const inboxRepo = options.inboxRepo ?? postgresAgentTeamRepository
  const stream = options.stream
  const maxAttempts = Math.max(1, Math.trunc(options.maxAttempts ?? AGENT_MESSAGE_MAX_ATTEMPTS))
  const log = options.log

  async function resolveExistingEntries(
    teamId: string,
    rows: AgentMessage[],
  ): Promise<Map<string, AgentTeamInboxEntry>> {
    const entries = new Map<string, AgentTeamInboxEntry>()
    for (const row of rows) {
      if (entries.has(row.idempotencyKey)) continue
      // 重放：优先回真实的收件箱行（可能已读），查不到再按消息行合成未读条目
      const inboxRow = await inboxRepo.findInboxByKey(teamId, row.idempotencyKey)
      entries.set(row.idempotencyKey, inboxRow ?? messageToInboxEntry(row, null))
    }
    return entries
  }

  async function publishInboxBatch(
    inputs: AgentInboxBatchPublishInput[],
  ): Promise<Array<{ entry: AgentTeamInboxEntry; duplicated: boolean }>> {
    if (inputs.length === 0) return []
    const teamId = inputs[0]!.teamId
    if (inputs.some((input) => input.teamId !== teamId)) {
      throw new AgentTeamError(400, 'TEAM_ACTION_INVALID', '同一批异步消息必须属于同一团队')
    }
    for (const [index, input] of inputs.entries()) {
      const hopDepth = input.hopDepth ?? 0
      if (!Number.isInteger(hopDepth) || hopDepth < 0 || hopDepth > AGENT_MESSAGE_MAX_HOP_DEPTH) {
        throw new AgentTeamError(
          400,
          'MESSAGE_HOP_DEPTH_EXCEEDED',
          `消息转发跳数必须在 0-${AGENT_MESSAGE_MAX_HOP_DEPTH} 之间`,
          { index, hopDepth },
        )
      }
      if ((input.topic ?? '').length > 128) {
        throw new AgentTeamError(400, 'TEAM_ACTION_INVALID', 'topic 长度不能超过 128', { index })
      }
    }

    const existingRows = await repo.findByKeys(
      teamId,
      inputs.map((input) => input.idempotencyKey),
    )
    const existingByKey = new Map<string, AgentMessage>()
    for (const row of existingRows) {
      if (!existingByKey.has(row.idempotencyKey)) existingByKey.set(row.idempotencyKey, row)
    }
    const existingEntries = await resolveExistingEntries(teamId, existingRows)

    const now = new Date()
    const toInsert: InsertAgentMessageInput[] = []
    const freshByKey = new Map<string, AgentMessage>()
    const outcomes: Array<{ entry: AgentTeamInboxEntry; duplicated: boolean } | null> = inputs.map(
      () => null,
    )

    for (const [index, input] of inputs.entries()) {
      const existing = existingByKey.get(input.idempotencyKey)
      if (existing) {
        const entry =
          existingEntries.get(input.idempotencyKey) ?? messageToInboxEntry(existing, null)
        outcomes[index] = { entry, duplicated: true }
        continue
      }
      const fresh = freshByKey.get(input.idempotencyKey)
      if (fresh) {
        // 同批内重复幂等键（服务层已拦，这里仍幂等处理，不重复入传输表）
        outcomes[index] = { entry: messageToInboxEntry(fresh, null), duplicated: true }
        continue
      }
      const row: AgentMessage = {
        id: randomUUID(),
        teamId,
        fromMemberKind: input.fromMemberKind,
        fromMemberId: input.fromMemberId,
        toMemberKind: input.toMemberKind,
        toMemberId: input.toMemberId,
        topic: input.topic ?? '',
        kind: input.kind,
        payload: input.payload,
        status: 'pending',
        idempotencyKey: input.idempotencyKey,
        attempts: 0,
        hopDepth: input.hopDepth ?? 0,
        lastError: null,
        createdAt: now,
        deliveredAt: null,
      }
      freshByKey.set(input.idempotencyKey, row)
      toInsert.push({
        id: row.id,
        teamId: row.teamId,
        fromMemberKind: row.fromMemberKind,
        fromMemberId: row.fromMemberId,
        toMemberKind: row.toMemberKind,
        toMemberId: row.toMemberId,
        topic: row.topic,
        kind: row.kind,
        payload: row.payload,
        idempotencyKey: row.idempotencyKey,
        hopDepth: row.hopDepth,
        createdAt: row.createdAt,
      })
    }

    const insertedRows: AgentMessage[] = []
    for (let offset = 0; offset < toInsert.length; offset += PUBLISH_INSERT_CHUNK) {
      const chunk = toInsert.slice(offset, offset + PUBLISH_INSERT_CHUNK)
      const inserted = await repo.insertBatch(chunk)
      insertedRows.push(...inserted)
    }
    const insertedIds = new Set(insertedRows.map((row) => row.id))
    const insertedByKey = new Map(insertedRows.map((row) => [row.idempotencyKey, row]))

    for (const [index, input] of inputs.entries()) {
      if (outcomes[index]) continue
      const fresh = freshByKey.get(input.idempotencyKey)
      if (!fresh) continue
      if (insertedIds.has(fresh.id)) {
        outcomes[index] = { entry: messageToInboxEntry(fresh, null), duplicated: false }
      } else {
        // 极小概率主键冲突：按重放处理
        const stored = insertedByKey.get(input.idempotencyKey) ?? fresh
        outcomes[index] = { entry: messageToInboxEntry(stored, null), duplicated: true }
      }
    }

    if (insertedRows.length > 0) {
      try {
        await stream.enqueue(
          insertedRows.map((row) => ({
            id: row.id,
            teamId: row.teamId,
            createdAt: row.createdAt,
          })),
        )
      } catch (err) {
        // PG 已落盘（真相源），Redis 唤醒失败由回收扫描补发，不影响本次受理
        log?.warn?.(
          { err: errorMessage(err), count: insertedRows.length },
          'agent-message stream enqueue failed; pending rows will be recovered by sweeper',
        )
      }
    }

    return outcomes.map((outcome, index) => {
      if (outcome) return outcome
      // 理论不可达：保证返回顺序与入参一一对应
      throw new Error(`agent-message publish outcome missing at index ${index}`)
    })
  }

  async function deliverEntries(
    entries: AgentMessageStreamEntry[],
  ): Promise<AgentMessageDeliverResult> {
    const result: AgentMessageDeliverResult = {
      ackStreamIds: [],
      delivered: 0,
      failed: 0,
      dead: 0,
    }
    if (entries.length === 0) return result

    const valid: AgentMessageStreamEntry[] = []
    for (const entry of entries) {
      if (!entry.messageId || !entry.teamId || !entry.createdAt) {
        try {
          await stream.deadLetter({
            streamId: entry.streamId,
            messageId: entry.messageId,
            teamId: entry.teamId,
            reason: 'invalid_stream_entry',
          })
        } catch (err) {
          log?.warn?.(
            { err: errorMessage(err), streamId: entry.streamId },
            'dead-letter write failed',
          )
        }
        result.ackStreamIds.push(entry.streamId)
        result.dead += 1
        continue
      }
      valid.push(entry)
    }
    if (valid.length === 0) return result

    const times = valid.map((entry) => entry.createdAt!.getTime())
    const window = {
      from: new Date(Math.min(...times) - 1000),
      to: new Date(Math.max(...times) + 1000),
    }
    // DB 异常直接抛出：worker 不 ACK，条目留在待确认列表里稍后重领
    const rows = await repo.findByIds(
      valid.map((entry) => entry.messageId),
      window,
    )
    const rowById = new Map(rows.map((row) => [row.id, row]))

    type Pending = { row: AgentMessage; streamIds: string[] }
    const pendingById = new Map<string, Pending>()

    for (const entry of valid) {
      const row = rowById.get(entry.messageId)
      if (!row) {
        // 真相源里查无此消息（伪造/脏流条目）：直接死信并确认，避免无限重试
        try {
          await stream.deadLetter({
            streamId: entry.streamId,
            messageId: entry.messageId,
            teamId: entry.teamId,
            reason: 'message_not_found',
          })
        } catch (err) {
          log?.warn?.(
            { err: errorMessage(err), messageId: entry.messageId },
            'dead-letter write failed',
          )
        }
        result.ackStreamIds.push(entry.streamId)
        result.dead += 1
        continue
      }
      if (row.status === 'delivered' || row.status === 'dead') {
        result.ackStreamIds.push(entry.streamId)
        continue
      }
      const pending = pendingById.get(row.id)
      if (pending) pending.streamIds.push(entry.streamId)
      else pendingById.set(row.id, { row, streamIds: [entry.streamId] })
    }

    const byTeam = new Map<string, Pending[]>()
    for (const pending of pendingById.values()) {
      const list = byTeam.get(pending.row.teamId) ?? []
      list.push(pending)
      byTeam.set(pending.row.teamId, list)
    }

    for (const [teamId, teamPending] of byTeam) {
      for (let offset = 0; offset < teamPending.length; offset += DELIVER_CHUNK) {
        const chunk = teamPending.slice(offset, offset + DELIVER_CHUNK)
        try {
          await inboxRepo.insertInboxBatch(
            chunk.map(({ row }) => ({
              id: row.id,
              createdAt: row.createdAt,
              teamId: row.teamId,
              fromMemberKind: row.fromMemberKind,
              fromMemberId: row.fromMemberId,
              toMemberKind: row.toMemberKind,
              toMemberId: row.toMemberId,
              kind: row.kind,
              idempotencyKey: row.idempotencyKey,
              payload: row.payload as AgentTeamInboxPayload,
            })),
          )
          await repo.markDelivered(
            chunk.map(({ row }) => ({ id: row.id, createdAt: row.createdAt })),
            new Date(),
          )
          for (const pending of chunk) {
            result.ackStreamIds.push(...pending.streamIds)
            result.delivered += 1
          }
        } catch (err) {
          const reason = errorMessage(err)
          log?.warn?.({ err: reason, teamId, count: chunk.length }, 'agent-message delivery failed')
          for (const pending of chunk) {
            try {
              const outcome = await repo.markFailed(
                { id: pending.row.id, createdAt: pending.row.createdAt },
                reason,
                maxAttempts,
              )
              if (outcome.dead) {
                for (const streamId of pending.streamIds) {
                  try {
                    await stream.deadLetter({
                      streamId,
                      messageId: pending.row.id,
                      teamId: pending.row.teamId,
                      reason,
                      attempts: outcome.attempts,
                    })
                  } catch (deadErr) {
                    log?.warn?.(
                      { err: errorMessage(deadErr), messageId: pending.row.id },
                      'dead-letter write failed',
                    )
                  }
                  result.ackStreamIds.push(streamId)
                }
                result.dead += 1
              } else {
                result.failed += 1
              }
            } catch (markErr) {
              // 连失败状态都写不进去：留待确认列表，等下一轮重领
              log?.warn?.(
                { err: errorMessage(markErr), messageId: pending.row.id },
                'agent-message markFailed failed; leave entry pending',
              )
            }
          }
        }
      }
    }

    return result
  }

  async function recoverPending(options?: {
    olderThanMs?: number
    limit?: number
    shardFilter?: (teamId: string) => boolean
    scanLimit?: number
  }): Promise<number> {
    const olderThanMs = Math.max(0, options?.olderThanMs ?? 30_000)
    const limit = Math.max(1, Math.min(Math.trunc(options?.limit ?? 1000), 5000))
    const scanLimit = options?.scanLimit
      ? Math.min(Math.max(limit, Math.trunc(options.scanLimit)), 5000)
      : limit
    const rows = await repo.findRetryable(new Date(Date.now() - olderThanMs), scanLimit)
    if (rows.length === 0) return 0
    const owned = options?.shardFilter
      ? rows.filter((row) => options.shardFilter!(row.teamId))
      : rows
    const target = owned.slice(0, limit)
    if (target.length === 0) return 0
    return stream.enqueue(
      target.map((row) => ({ id: row.id, teamId: row.teamId, createdAt: row.createdAt })),
    )
  }

  return {
    maxAttempts,
    publishInboxBatch,
    countQueuedByRecipient: (teamId) => repo.countPendingByRecipient(teamId),
    deliverEntries,
    recoverPending,
    async stats() {
      const [messages, streams] = await Promise.all([repo.countByStatus(), stream.stats()])
      return {
        messages,
        streams,
        config: { maxAttempts, maxHopDepth: AGENT_MESSAGE_MAX_HOP_DEPTH },
      }
    },
  }
}
