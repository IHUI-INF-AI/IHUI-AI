// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌​‍‌​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍‌‌‌​​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​‌‌‌‍‍​‌‌‌​‌‌‌‍‍‌​‌‌‌‌​‍‍​​‌‌​‌‌​⁠

/**
 * 6 万席位专项 AT6-P1-02（2026-12-31）：席位心跳内部操作面 `/api/internal/agent-instances/*`。
 *
 * 只认内部服务票（scope = agent-instances），对外不可达。四个动作：
 * - heartbeat：批量上报心跳（1..1000 条/批），单条 SQL upsert 进 agent_instances；
 * - list：席位检索（online/tier/parentKey/teamId/agentId 过滤 + keyset 游标，单页 ≤200）；
 * - sweep_offline：离线清扫（超过 90s 没心跳的在线席位标 offline）；
 * - stats：总数 + 当前在线数。
 */
import type { AgentInstance } from '@ihui/database'
import type { FastifyInstance } from 'fastify'
import { z } from 'zod'

import { checkInternalServiceToken } from '../plugins/internal-service-token.js'
import {
  AGENT_HEARTBEAT_MAX_BATCH,
  AgentInstanceError,
  agentInstanceService,
} from '../services/agent-instance-service.js'
import { parseOrThrow, success } from '../utils/response.js'

const beatSchema = z.object({
  instanceKey: z.string().min(1).max(160),
  agentId: z.string().min(1).max(128),
  teamId: z.uuid().nullable().optional(),
  parentKey: z.string().min(1).max(160).nullable().optional(),
  tier: z.enum(['hq', 'dept', 'group', 'seat']).optional(),
  status: z.enum(['online', 'offline', 'draining']).optional(),
  capabilities: z.array(z.string().min(1).max(64)).max(32).optional(),
  metadata: z.record(z.string(), z.unknown()).optional(),
  heartbeatSeq: z.number().int().min(0).optional(),
})

const opsSchema = z.object({
  action: z.enum(['heartbeat', 'list', 'sweep_offline', 'stats']),
  beats: z.array(beatSchema).min(1).max(AGENT_HEARTBEAT_MAX_BATCH).optional(),
  online: z.boolean().optional(),
  tier: z.enum(['hq', 'dept', 'group', 'seat']).optional(),
  parentKey: z.string().min(1).max(160).optional(),
  teamId: z.uuid().optional(),
  agentId: z.string().min(1).max(128).optional(),
  limit: z.number().int().min(1).max(200).optional(),
  cursor: z.string().min(1).max(160).optional(),
})

/** 席位 → 操作面形状：只回模型/管理面需要的字段，metadata 不进上下文 */
function presentSeat(row: AgentInstance) {
  return {
    id: row.id,
    instanceKey: row.instanceKey,
    agentId: row.agentId,
    teamId: row.teamId,
    parentKey: row.parentKey,
    tier: row.tier,
    status: row.status,
    capabilities: row.capabilities,
    heartbeatSeq: row.heartbeatSeq,
    lastHeartbeatAt: row.lastHeartbeatAt,
  }
}

export async function agentInstancesInternalRoutes(server: FastifyInstance): Promise<void> {
  server.addHook('preHandler', async (request, reply) => {
    const ok = await checkInternalServiceToken(request, reply, { scope: 'agent-instances' })
    if (!ok) return reply
  })

  server.post('/ops', async (request, reply) => {
    const body = parseOrThrow(opsSchema, request.body)
    try {
      if (body.action === 'heartbeat') {
        if (!body.beats) {
          throw new AgentInstanceError(400, 'HEARTBEAT_BATCH_INVALID', 'heartbeat 动作必须带 beats')
        }
        const result = await agentInstanceService.heartbeat(body.beats)
        return reply.send(success({ action: 'heartbeat', result }))
      }

      if (body.action === 'list') {
        const page = await agentInstanceService.list({
          ...(body.online !== undefined ? { online: body.online } : {}),
          ...(body.tier ? { tier: body.tier } : {}),
          ...(body.parentKey ? { parentKey: body.parentKey } : {}),
          ...(body.teamId ? { teamId: body.teamId } : {}),
          ...(body.agentId ? { agentId: body.agentId } : {}),
          ...(body.limit !== undefined ? { limit: body.limit } : {}),
          ...(body.cursor !== undefined ? { cursor: body.cursor } : {}),
        })
        return reply.send(
          success({
            action: 'list',
            result: {
              total: page.items.length,
              items: page.items.map(presentSeat),
              nextCursor: page.nextCursor,
            },
          }),
        )
      }

      if (body.action === 'sweep_offline') {
        const result = await agentInstanceService.sweepOffline()
        return reply.send(success({ action: 'sweep_offline', result }))
      }

      const result = await agentInstanceService.stats()
      return reply.send(success({ action: 'stats', result }))
    } catch (e) {
      if (e instanceof AgentInstanceError) {
        return reply.status(e.statusCode).send({
          code: e.statusCode,
          message: e.message,
          errorCode: e.code,
          details: e.details,
        })
      }
      throw e
    }
  })
}
