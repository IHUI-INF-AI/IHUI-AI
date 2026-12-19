// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

import { and, eq, isNull, sql } from 'drizzle-orm'
import { agents, aiModelConfig, aiModelConfigModels } from '@ihui/database'
import { normalizeModelId } from '@ihui/shared'
import { dbRead } from '../db/index.js'

/**
 * 官网首页实时数据概览(2026-12-20 立)。
 *
 * 首页各分页里的大模型数量、API 端点数、智能体数量过去都是写死在文案里的旧数字,
 * 模型上架半年后首页还挂着「100+」。这里直接从业务库与运行时 OpenAPI 路由表现算,
 * 前端每 60 秒自动轮询刷新,无需再手工改文案;60 秒服务端缓存避免首页流量打穿数据库。
 */

export interface HomeOverviewStats {
  /** 网关公开上架去重后的模型数 */
  models: number
  /** 运行时 OpenAPI 登记的接口端点数 */
  apis: number
  /** 已发布的智能体数量 */
  agents: number
  updatedAt: string
}

export interface HomeOverviewCacheEntry {
  value: HomeOverviewStats
  expiresAt: number
}

const CACHE_TTL_MS = 60 * 1000

let cache: HomeOverviewCacheEntry | null = null
let inFlight: Promise<HomeOverviewStats> | null = null

const OPENAPI_HTTP_METHODS = new Set([
  'get',
  'put',
  'post',
  'delete',
  'options',
  'head',
  'patch',
  'trace',
])

/** 统计 OpenAPI paths 中真实登记的 HTTP 操作数(排除 parameters/summary 等非操作键) */
export function countOpenApiOperations(paths: Record<string, unknown> | undefined): number {
  if (!paths) return 0
  let total = 0
  for (const pathItem of Object.values(paths)) {
    if (!pathItem || typeof pathItem !== 'object') continue
    for (const key of Object.keys(pathItem as Record<string, unknown>)) {
      if (OPENAPI_HTTP_METHODS.has(key.toLowerCase())) total += 1
    }
  }
  return total
}

type SwaggerProvider = {
  swagger?: () => { paths?: Record<string, unknown> }
}

async function computeHomeOverview(server: SwaggerProvider, now: number): Promise<HomeOverviewStats> {
  const [modelRows, agentCountRows] = await Promise.all([
    dbRead
      .select({ modelId: aiModelConfigModels.modelId })
      .from(aiModelConfigModels)
      .innerJoin(aiModelConfig, eq(aiModelConfigModels.configId, aiModelConfig.id))
      .where(
        and(
          eq(aiModelConfigModels.isRelayPublic, true),
          eq(aiModelConfigModels.enabled, true),
          eq(aiModelConfig.enabled, true),
          isNull(aiModelConfig.ownerUuid),
        ),
      ),
    dbRead
      .select({ count: sql<number>`count(*)::int` })
      .from(agents)
      .where(eq(agents.status, 'published')),
  ])

  const modelIds = new Set<string>()
  for (const row of modelRows) {
    if (row.modelId) modelIds.add(normalizeModelId(row.modelId))
  }

  let apis = 0
  try {
    apis = countOpenApiOperations(server.swagger?.()?.paths)
  } catch {
    // Swagger 插件未启用的环境不影响其它统计,前端会把 0 当作暂不可用
  }

  return {
    models: modelIds.size,
    apis,
    agents: Number(agentCountRows[0]?.count ?? 0),
    updatedAt: new Date(now).toISOString(),
  }
}

/** 读取首页实时概览(60 秒缓存 + 并发请求合并) */
export async function loadHomeOverview(
  server: SwaggerProvider,
  now = Date.now(),
): Promise<HomeOverviewStats> {
  if (cache && cache.expiresAt > now) return cache.value
  if (inFlight) return inFlight
  inFlight = computeHomeOverview(server, now)
    .then((value) => {
      cache = { value, expiresAt: now + CACHE_TTL_MS }
      return value
    })
    .finally(() => {
      inFlight = null
    })
  return inFlight
}

/** 仅测试使用:清空模块级缓存,避免用例之间互相污染 */
export function resetHomeOverviewCacheForTest(): void {
  cache = null
  inFlight = null
}