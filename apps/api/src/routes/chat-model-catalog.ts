// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 聊天模型统一目录(2026-12-02 立)。
 *
 * 背景:此前选择器并行拉两条腿 —— 平台目录走 ai-service `/llm/models`,个人号池走
 * `/api/account-pool/models`,前端用 sessionStorage 记「哪些 id 属于号池」再分流发送。
 * 同一份模型清单被拆成两个接口、两套健康判定和一套客户端路由记忆,任何一端漏登记就会
 * 把号池模型误送平台腿。
 *
 * 本端点把两腿在服务端合并成一份清单:每条模型带 `channel`(platform|pool),
 * 选择器只认这一个接口;发送时 `/api/ai/chat/stream` 按同一个 channel 在服务端分流。
 * 号池行 = 本人池 ∪ 运营池 ∪ 他人共享到运营池(与转发器选号面一致)。
 * 平台行优先,号池独有的才追加 —— 与旧前端合并顺序一致,避免同名模型被号池覆盖。
 */
import type { FastifyPluginAsync, FastifyRequest } from 'fastify'
import { checkAuth } from '../plugins/auth.js'
import { isSystemAdminUser } from '../db/queries.js'
import { success, error } from '../utils/response.js'
import { aiServiceFetch } from '../utils/ai-service-fetch.js'
import {
  listUserPoolModels,
  type UserPoolModelItem,
} from '../services/relay-account-pool-service.js'
import { attachPoolReasoningEfforts } from '../services/pool-reasoning-efforts.js'
import { rememberPoolChatModels } from '../services/pool-model-routing-server.js'
import { attachPointsMultiplier, isRestrictedModel } from './llm-models.js'

export type ChatModelChannel = 'platform' | 'pool'

export interface ChatModelCatalogItem {
  id: string
  name: string
  provider: string
  channel: ChatModelChannel
  context_length: number
  input_price: number
  points_multiplier?: number
  category?: string
  model_tier?: string
  capabilities?: Record<string, unknown>
  caps_verified?: unknown
  health_status?: string
  health_error?: string
  health_reason?: string
  verified?: boolean
  verifiedAt?: number
  reasoning_efforts?: string[]
  inputPricePerMillion?: number
  outputPricePerMillion?: number
  /** 号池行才有:可调度账号数(平台行不带) */
  account_count?: number
  /** 号池行来源:preset=登记行,upstream=上游清单现拉 */
  source?: 'preset' | 'upstream'
  [key: string]: unknown
}

function asRecord(value: unknown): Record<string, unknown> | null {
  return typeof value === 'object' && value !== null ? (value as Record<string, unknown>) : null
}

function asString(value: unknown): string | undefined {
  return typeof value === 'string' && value.trim() ? value : undefined
}

function asNumber(value: unknown): number | undefined {
  return typeof value === 'number' && Number.isFinite(value) ? value : undefined
}

function mapPlatformModel(raw: Record<string, unknown>): ChatModelCatalogItem | null {
  const id = asString(raw.id) ?? asString(raw.model) ?? asString(raw.name)
  if (!id) return null
  return {
    ...raw,
    id,
    name: asString(raw.name) ?? id,
    provider: asString(raw.provider) ?? 'unknown',
    channel: 'platform',
    context_length: asNumber(raw.context_length) ?? 0,
    input_price: asNumber(raw.input_price) ?? 0,
  }
}

function mapPoolModel(
  item: UserPoolModelItem & { reasoning_efforts?: string[] },
): ChatModelCatalogItem {
  return {
    id: item.id,
    name: item.name,
    provider: item.provider,
    channel: 'pool',
    // 2026-12-03:号池登记行已有 context_length 和真实价;上游补缺行没有登记值时
    // 才回落 0/缺省,前端据 undefined 不显示价格,不再把全表当"免费/无窗口"。
    context_length: item.contextLength ?? 0,
    input_price: 0,
    ...(item.inputPricePerMillion !== undefined
      ? { inputPricePerMillion: item.inputPricePerMillion }
      : {}),
    ...(item.outputPricePerMillion !== undefined
      ? { outputPricePerMillion: item.outputPricePerMillion }
      : {}),
    ...(item.pointsMultiplier !== undefined ? { points_multiplier: item.pointsMultiplier } : {}),
    ...(item.category ? { category: item.category } : {}),
    ...(item.modelTier ? { model_tier: item.modelTier } : {}),
    ...(item.reasoning_efforts?.length ? { reasoning_efforts: item.reasoning_efforts } : {}),
    // 号池清单本身已按「上游清单现拉成功且在册」fail-closed,能出现的行即已验证。
    health_status: 'healthy',
    health_reason: '',
    verified: item.verified === true,
    verifiedAt: item.verifiedAt,
    account_count: item.accountCount,
    source: item.source,
  }
}

export const chatModelCatalogRoutes: FastifyPluginAsync = async (server) => {
  server.addHook('preHandler', checkAuth)

  server.get('/models', async (request: FastifyRequest, reply) => {
    if (!request.userId) {
      return reply.status(401).send(error(401, '请先登录', 'UNAUTHORIZED'))
    }
    const userId = request.userId
    const auth = request.headers.authorization
    let payload: Record<string, unknown> = {}
    let platformOk = true
    try {
      const upstream = await aiServiceFetch(request, '/api/llm/models', {
        method: 'GET',
        headers: auth ? { Authorization: auth } : {},
        timeoutMs: 20_000,
      })
      if (!upstream.ok) {
        platformOk = false
        request.log.warn(
          { status: upstream.status },
          '[chat-model-catalog] 平台模型目录返回非 2xx,本次只返回号池行',
        )
      } else {
        payload = (await upstream.json()) as Record<string, unknown>
      }
    } catch (e) {
      platformOk = false
      request.log.warn(e, '[chat-model-catalog] 拉取平台模型目录失败,本次只返回号池行')
    }

    const rawModels =
      platformOk && Array.isArray(payload.models) ? (payload.models as unknown[]) : []
    // 管理员判定失败按非管理员处理(fail-closed):目录可以降级,受限模型不能放出去。
    let admin = false
    try {
      admin = await isSystemAdminUser(userId)
    } catch {
      admin = false
    }
    const withPoints = await attachPointsMultiplier(rawModels)
    const platformRows = Array.isArray(withPoints) ? withPoints : []

    const models: ChatModelCatalogItem[] = []
    const seen = new Set<string>()
    for (const row of platformRows) {
      const obj = asRecord(row)
      if (!obj) continue
      const id = asString(obj.id) ?? asString(obj.model) ?? asString(obj.name)
      if (!id) continue
      if (!admin && isRestrictedModel(id)) continue
      const mapped = mapPlatformModel(obj)
      if (!mapped || seen.has(mapped.id)) continue
      seen.add(mapped.id)
      models.push(mapped)
    }

    try {
      // 2026-12-03:目录可见面 = 执行面。转发器对任何登录用户都开放运营池/共享池,
      // 不能只给管理员开;否则普通用户看得到平台行、看不到自己实际能用的号池行。
      // 管理员差异只在平台受限模型过滤,不在号池归属。
      const poolRows = await listUserPoolModels(userId, { includeOpsPool: true })
      const enriched = attachPoolReasoningEfforts(poolRows)
      for (const item of enriched) {
        if (!item?.id || seen.has(item.id)) continue
        seen.add(item.id)
        models.push(mapPoolModel(item))
      }
      // 目录响应与发送判定共用这份 id 快照:用户选中后立刻发送时不必再跑一遍号池清单。
      // 只记最终标成 pool 的行(平台优先去重后,同 id 的平台行不应把号池通道带出去)。
      rememberPoolChatModels(
        userId,
        models.filter((model) => model.channel === 'pool').map((model) => model.id),
      )
    } catch (e) {
      // 号池清单失败不拖垮平台目录:选择器至少还能用平台模型;错误只记日志。
      request.log.warn(e, '[chat-model-catalog] 拉取号池模型失败,本次只返回平台模型')
    }

    if (!platformOk && models.length === 0) {
      return reply.status(502).send(error(502, '模型目录暂时不可用'))
    }

    // 平台判死清单只约束平台行:号池与平台可能同 id 但走的是用户自己的 key,
    // 平台的 quota/auth 结论不能跨通道把号池行也标死。平台行优先去重后,同 id
    // 仍在 poolIds 里的就是「平台没有、号池独有」的行,必须从 unavailable 摘掉。
    const poolIds = new Set(models.filter((m) => m.channel === 'pool').map((m) => m.id))
    const rawUnavailable = Array.isArray(payload.unavailable) ? payload.unavailable : []
    const unavailable = rawUnavailable.filter((row) => {
      const obj = asRecord(row)
      const id = obj ? asString(obj.id) : undefined
      return !(id && poolIds.has(id))
    })

    // 平台目录失败时 default 不能继续指向 'auto'(auto 仍要平台路由),否则降级态
    // 选中的默认项一点发送就失败;有号池行就落到第一条号池模型,没有才退回 auto。
    const platformDefault = asString(payload.default)
    const poolDefault = models.find((m) => m.channel === 'pool')?.id
    const defaultModel = platformOk ? (platformDefault ?? 'auto') : (poolDefault ?? 'auto')

    return reply.send(
      success({
        models,
        unavailable,
        default: defaultModel,
        stub_mode: payload.stub_mode === true,
      }),
    )
  })
}

export default chatModelCatalogRoutes
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
