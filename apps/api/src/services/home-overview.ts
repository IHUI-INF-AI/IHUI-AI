// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { and, eq, isNull, sql } from 'drizzle-orm'
import { agents, aiModelConfig, aiModelConfigModels, aiRelayKeyPool } from '@ihui/database'
import { normalizeModelId } from '@ihui/shared'
import { dbRead } from '../db/index.js'
import {
  aggregateRelayChannelStatus,
  type RelayChannelKeyState,
  type RelayChannelStatus,
} from './relay-channel-status.js'

/**
 * 官网首页实时数据概览(2026-12-20 立)。
 *
 * 首页各分页里的大模型数量、API 端点数、智能体数量过去都是写死在文案里的旧数字。
 * 这里直接从业务库与 Fastify 真实路由表现算,前端每 60 秒自动轮询刷新。
 *
 * 2026-12-20 二次纠偏:
 * - API 端点数改读 Fastify printRoutes() 的真实注册路径(排除自动 HEAD 与
 *   WebSocket 升级端点)。Swagger paths 的 base 是 /api,会把内部
 *   /api/v1/ai/* 误报成 /v1/*,不能再作为对外 API 计数依据。
 * - 新增 availableModels(实测通过 + 运营正常通道 + 对话模型,与 /v1/models 默认目录同口径)
 *   与渠道健康汇总，首页稳定性文案只在核心通道实测可用时显示「稳定运行」。
 */

type HomeOverviewHealthStatus = Extract<
  RelayChannelStatus,
  'operational' | 'degraded' | 'maintenance'
>

interface HomeOverviewStats {
  /** 网关公开上架去重后的模型数（接入目录） */
  models: number
  /** 实测通过且运行在正常通道上的对话模型数（可调用口径） */
  availableModels: number
  /** 对外开放的开发者 API 操作数（/v1、/v1beta 真实注册路由） */
  apis: number
  /** 已发布的智能体数量 */
  agents: number
  /** 核心通道健康汇总（与公开渠道监控同一聚合函数） */
  status: HomeOverviewHealthStatus
  /** 巡检状态为 operational 的通道数 */
  operationalChannels: number
  /** 纳入巡检的通道总数 */
  totalChannels: number
  updatedAt: string
}

interface HomeOverviewCacheEntry {
  value: HomeOverviewStats
  expiresAt: number
}

const CACHE_TTL_MS = 60 * 1000

let cache: HomeOverviewCacheEntry | null = null
let inFlight: Promise<HomeOverviewStats> | null = null

const OPENAPI_HTTP_METHODS = new Set(['get', 'put', 'post', 'delete', 'options', 'patch', 'trace'])

/** 非 HTTP 的 WebSocket 升级端点（不走 API Key HTTP 调用，不计入开放 API 操作数） */
const NON_HTTP_ROUTE_PATHS = new Set(['/v1/ai/capabilities/ws/stream', '/v1/realtime'])

/** 与 /v1/models 同口径：多模态/向量类模型不进入对话模型目录 */
const NON_CHAT_MODEL_PATTERN =
  /(image|audio|asr|ocr|tts|speech|embed|whisper|video|wan2|moss-image)/i

/** 是否是对外开放的开发者 API 路径（只认真实注册的 /v1 与 /v1beta，不含 /api/v1 内部面） */
export function isDeveloperApiPath(path: string): boolean {
  return (
    path === '/v1' || path.startsWith('/v1/') || path === '/v1beta' || path.startsWith('/v1beta/')
  )
}

/**
 * 从 Fastify printRoutes({ commonPrefix: false }) 的路由树统计对外 API 操作数。
 * 每行形如 `├── /v1/models (GET, HEAD)`；排除 Fastify 自动补的 HEAD（避免一次 GET 算两次）。
 */
export function countDeveloperApiOperationsFromRoutes(routesTree: string | undefined): number {
  if (!routesTree) return 0
  const operations = new Set<string>()
  for (const line of routesTree.split('\n')) {
    const match = line.match(/(\/[^\s]+)\s+\(([^)]+)\)\s*$/)
    if (!match) continue
    const path = match[1] ?? ''
    const methods = match[2] ?? ''
    if (!isDeveloperApiPath(path) || NON_HTTP_ROUTE_PATHS.has(path)) continue
    for (const rawMethod of methods.split(',')) {
      const method = rawMethod.trim().toLowerCase()
      if (!OPENAPI_HTTP_METHODS.has(method) || method === 'head') continue
      operations.add(`${method.toUpperCase()} ${path}`)
    }
  }
  return operations.size
}

type RouteTreeProvider = {
  printRoutes?: (opts?: { commonPrefix?: boolean }) => string
}

type HomeOverviewServerWithLog = RouteTreeProvider & {
  log?: { info: (obj: Record<string, unknown>, msg: string) => void }
}

/**
 * 注册路由在进程生命周期内固定不变，但 printRoutes() 会同步遍历整棵路由树并拼接文本。
 * 2027-01-02 生产实测：每次 60 秒缓存过期重算都要 ~0.8–1.0 秒，整段时间 Node 事件循环被占满，
 * 同进程承载的远程控制 WS 中继随之出现 ~950ms 收包停顿。这里按 server 实例只算一次，
 * 并由路由插件在 onReady 阶段预热，把一次性启动成本移出请求路径。
 */
let routeOperationCountByServer = new WeakMap<object, number>()

function readRouteOperationCount(server: RouteTreeProvider): number {
  const key = server as object
  const cached = routeOperationCountByServer.get(key)
  if (cached !== undefined) return cached
  let count = 0
  try {
    count = countDeveloperApiOperationsFromRoutes(server.printRoutes?.({ commonPrefix: false }))
  } catch {
    // 路由表读不到时保持 0，前端会把 0 当作暂不可用
  }
  routeOperationCountByServer.set(key, count)
  return count
}

/** 启动就绪时调用：把 printRoutes 的一次性开销提前到监听公网流量之前，并留下耗时证据。 */
export function warmHomeOverviewRouteCount(server: HomeOverviewServerWithLog): number {
  const startedAt = Date.now()
  const count = readRouteOperationCount(server)
  const ms = Date.now() - startedAt
  try {
    server.log?.info(
      { ms, operations: count },
      '[home-overview] 路由统计预热完成（一次性，后续缓存复用）',
    )
  } catch {
    // 日志失败不影响预热结果
  }
  return count
}

async function computeHomeOverview(
  server: RouteTreeProvider,
  now: number,
): Promise<HomeOverviewStats> {
  const [modelRows, agentCountRows, keyRows] = await Promise.all([
    dbRead
      .select({
        modelId: aiModelConfigModels.modelId,
        providerCode: aiModelConfig.providerCode,
        lastTestStatus: aiModelConfigModels.lastTestStatus,
        lastTestedAt: aiModelConfigModels.lastTestedAt,
      })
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
    dbRead
      .select({
        providerCode: aiRelayKeyPool.providerCode,
        isEnabled: aiRelayKeyPool.isEnabled,
        healthStatus: aiRelayKeyPool.healthStatus,
      })
      .from(aiRelayKeyPool),
  ])

  const modelIds = new Set<string>()
  for (const row of modelRows) {
    if (row.modelId) modelIds.add(normalizeModelId(row.modelId))
  }

  const keysByProvider = new Map<string, RelayChannelKeyState[]>()
  for (const row of keyRows) {
    const provider = row.providerCode || ''
    const list = keysByProvider.get(provider) ?? []
    list.push({ isEnabled: row.isEnabled, healthStatus: row.healthStatus })
    keysByProvider.set(provider, list)
  }
  // 渠道“运行正常”必须同时满足:key 池健康 + 该渠道至少有一个公开且实测通过的对话模型。
  // 旧口径只看 key 池 GET /models 的健康态,会把余额不足/密钥失效的渠道仍算作正常,
  // 导致首页“稳定运行/正常渠道数”虚高。
  const publicPassProviders = new Set<string>()
  for (const row of modelRows) {
    if (!row.modelId || !row.providerCode) continue
    if (row.lastTestStatus !== 'PASS' || !row.lastTestedAt) continue
    if (NON_CHAT_MODEL_PATTERN.test(row.modelId)) continue
    publicPassProviders.add(row.providerCode)
  }
  const operationalProviders = new Set<string>()
  let operationalChannels = 0
  for (const [provider, keys] of keysByProvider) {
    if (
      publicPassProviders.has(provider) &&
      aggregateRelayChannelStatus(keys) === 'operational'
    ) {
      operationalChannels += 1
      operationalProviders.add(provider)
    }
  }
  const totalChannels = keysByProvider.size

  const availableIds = new Set<string>()
  for (const row of modelRows) {
    if (!row.modelId) continue
    if (!operationalProviders.has(row.providerCode || '')) continue
    if (row.lastTestStatus !== 'PASS' || !row.lastTestedAt) continue
    if (NON_CHAT_MODEL_PATTERN.test(row.modelId)) continue
    availableIds.add(normalizeModelId(row.modelId))
  }
  const availableModels = availableIds.size

  let status: HomeOverviewHealthStatus = 'maintenance'
  if (operationalChannels > 0 && availableModels > 0) status = 'operational'
  else if (operationalChannels > 0) status = 'degraded'

  const apis = readRouteOperationCount(server)

  return {
    models: modelIds.size,
    availableModels,
    apis,
    agents: Number(agentCountRows[0]?.count ?? 0),
    status,
    operationalChannels,
    totalChannels,
    updatedAt: new Date(now).toISOString(),
  }
}

/** 读取首页实时概览(60 秒缓存 + 并发请求合并) */
export async function loadHomeOverview(
  server: RouteTreeProvider,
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
  routeOperationCountByServer = new WeakMap<object, number>()
}