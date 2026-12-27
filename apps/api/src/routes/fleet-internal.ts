// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 总管 · 全局只读汇总（T-FLEET-01，2026-12-04）。
 *
 * 解决的不是"再做一个面板"，而是"总管答不上来"：注册表、子智能体、工作台智能体
 * 三套体系各自记账，问它"现在一共几个在跑""别处有没有失败"时它只能看见自己派的那批。
 *
 * 三条边界写死在这里，避免以后被顺手扩成写入口：
 * - 只读：不合并表、不改归属、不代任何一套做状态判定；
 * - 按当前账号口径：只统计「本人可见」的记录，团队共享定义不计入（没有 team 关系就不猜）；
 * - 分段降级：一套取数失败只标 unavailable + 原因，另外两套照常返回，不整体 500。
 */

import type { FastifyInstance } from 'fastify'
import { eq, or, sql } from 'drizzle-orm'

import { agentDefinitions, agentRuns, agents } from '@ihui/database'
import { db } from '../db/index.js'
import { checkInternalServiceToken } from '../plugins/internal-service-token.js'
import { subagentDispatchService } from '../services/subagent-dispatch-service.js'
import { isDispatchVisibleTo } from '../utils/dispatch-ownership.js'
import { success } from '../utils/response.js'

type Bucket = Record<string, number>

interface GroupedRow {
  status: string
  count: number | string
}

/** 分组行 → 平铺计数；总数由计数求和，不另外查一次库（两次查询会漂）。 */
function toBucket(rows: GroupedRow[]): Bucket & { total: number } {
  const out: Bucket & { total: number } = { total: 0 }
  for (const row of rows) {
    const key = String(row.status || 'unknown')
    const value = Number(row.count) || 0
    out[key] = (out[key] ?? 0) + value
    out.total += value
  }
  return out
}

function unavailable(reason: string): { unavailable: string } {
  return { unavailable: reason }
}

function reasonOf(error: unknown): string {
  return error instanceof Error ? error.message : '取数失败'
}

export async function fleetInternalRoutes(server: FastifyInstance): Promise<void> {
  server.addHook('preHandler', async (request, reply) => {
    const ok = await checkInternalServiceToken(request, reply, { scope: 'fleet-overview' })
    if (!ok) return reply
  })

  server.get('/overview', async (request, reply) => {
    const userId = request.userId ?? ''

    // 三套各自兜住异常：一段坏了不把整份汇总拖成 500。
    const [registry, subagents, workbenchAgents] = await Promise.all([
      (async () => {
        try {
          const [definitionRows, runRows] = await Promise.all([
            db
              .select({ status: agentDefinitions.status, count: sql<number>`count(*)::int` })
              .from(agentDefinitions)
              .where(
                or(eq(agentDefinitions.ownerUserId, userId), eq(agentDefinitions.scope, 'system')),
              )
              .groupBy(agentDefinitions.status),
            db
              .select({ status: agentRuns.status, count: sql<number>`count(*)::int` })
              .from(agentRuns)
              .where(eq(agentRuns.ownerUserId, userId))
              .groupBy(agentRuns.status),
          ])
          return {
            definitions: toBucket(definitionRows),
            runs: toBucket(runRows),
          }
        } catch (error) {
          return unavailable(reasonOf(error))
        }
      })(),
      (async () => {
        try {
          const visible = subagentDispatchService
            .listAll()
            .filter((item) => isDispatchVisibleTo(item, userId, false))
          const counts: Bucket & { total: number } = { total: visible.length }
          for (const item of visible) {
            const key = String(item.status || 'unknown')
            counts[key] = (counts[key] ?? 0) + 1
          }
          const recentFailures = visible
            .filter((item) => item.status === 'failed')
            .sort((a, b) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt))
            .slice(0, 5)
            .map((item) => ({
              id: item.id,
              goal: (item.goal ?? '').slice(0, 120),
              updatedAt: item.updatedAt,
              error: (item.errorMessage ?? '').slice(0, 160),
            }))
          return { ...counts, recentFailures }
        } catch (error) {
          return unavailable(reasonOf(error))
        }
      })(),
      (async () => {
        try {
          const rows = await db
            .select({ status: agents.status, count: sql<number>`count(*)::int` })
            .from(agents)
            .where(eq(agents.userId, userId))
            .groupBy(agents.status)
          return toBucket(rows)
        } catch (error) {
          return unavailable(reasonOf(error))
        }
      })(),
    ])

    return reply.send(
      success({
        // 口径写进数据里，避免前端或总管把"本人可见"误读成"全平台"。
        scope: 'self',
        note: '按当前账号可见范围统计；团队共享定义与管理员全局视图不计入。',
        registry,
        subagents,
        workbenchAgents,
        generatedAt: new Date().toISOString(),
      }),
    )
  })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
