// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 商用须遵守 LICENSE（源码开放；生产使用与对外服务需商业授权）。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 服务端号池模型判定(2026-12-02 立,2026-12-03 扩成「通道快照」)。
 *
 * 回答两件事:
 * 1. 「这个 model 值是否真的在当前用户可用的号池目录里」(isPoolChatModel);
 * 2. 「这个裸模型名背后有哪些接入端口」(poolProvidersForBareModel)—— 同一模型名
 *    在 trae/workbuddy/... 都有号时,一次选号就能跨端口调度,而不是一端口一模型名。
 *
 * 目录 = `/api/chat/models` 同一份号池清单:本人池 ∪ 运营池 ∪ 他人共享到运营池。
 * 必须逐字命中清单;清单取不到/异常 ⇒ fail-closed,不猜通道。
 */
import { listUserPoolModels } from './relay-account-pool-service.js'
import { poolModelIdentity, type PoolScope } from './pool-model-identity.js'

/** 目录回填的一条号池通道;bareModel 已剥平台前缀,仍是请求侧的真实上游名 */
export interface PoolChatRouteSnapshot {
  id: string
  provider: string
  bareModel: string
  poolScope: PoolScope
}

interface ScopedRoute {
  provider: string
  scope: PoolScope
  /** 该端口自己的真实上游模型名:同一模型在不同平台可能大小写/命名空间不同 */
  upstreamModel: string
}

interface PoolCatalogCacheEntry {
  expiresAt: number
  /** 所有可发送句柄(平台前缀 id 与裸名都登记,后者用于跨端口选号) */
  ids: Set<string>
  /** 精确句柄(带平台前缀的 id)→ 该句柄自己的归属档,避免拿裸名键误判 */
  byId: Map<string, ScopedRoute[]>
  /** 归一模型键/小写裸名 → 可接入端口 */
  byModel: Map<string, ScopedRoute[]>
  /** 原始通道行:auto 决策要在不重跑号池清单的前提下拿到候选面 */
  routes: PoolChatRouteSnapshot[]
}

/** 目录接口刚下发的号池通道快照;发送时优先命中,避免每条消息都重跑一遍号池清单。 */
const poolCatalogCache = new Map<string, PoolCatalogCacheEntry>()
const POOL_CATALOG_CACHE_TTL_MS = 5 * 60_000
const POOL_CATALOG_CACHE_MAX = 1000

function normalizeInputs(
  input: ReadonlyArray<string> | ReadonlyArray<PoolChatRouteSnapshot>,
): PoolChatRouteSnapshot[] {
  const rows: PoolChatRouteSnapshot[] = []
  for (const item of input) {
    if (typeof item === 'string') {
      if (!item) continue
      rows.push({ id: item, provider: '', bareModel: item, poolScope: 'ops' })
      continue
    }
    if (!item || typeof item.id !== 'string' || !item.id) continue
    rows.push({
      id: item.id,
      provider: item.provider ?? '',
      bareModel: item.bareModel || item.id,
      poolScope: item.poolScope === 'personal' ? 'personal' : 'ops',
    })
  }
  return rows
}

/** 目录接口成功后回填。兼容旧调用:传 string[] 时按运营池、无端口处理(只做 id 判定)。 */
export function rememberPoolChatModels(
  userId: string,
  input: ReadonlyArray<string> | ReadonlyArray<PoolChatRouteSnapshot>,
): void {
  if (!userId) return
  if (poolCatalogCache.size >= POOL_CATALOG_CACHE_MAX && !poolCatalogCache.has(userId)) {
    const oldest = poolCatalogCache.keys().next().value
    if (oldest !== undefined) poolCatalogCache.delete(oldest)
  }
  const rows = normalizeInputs(input)
  const ids = new Set<string>()
  const byId = new Map<string, ScopedRoute[]>()
  const byModel = new Map<string, ScopedRoute[]>()
  for (const route of rows) {
    ids.add(route.id)
    const upstreamModel = route.bareModel || route.id
    const own = { provider: route.provider, scope: route.poolScope, upstreamModel }
    const idRows = byId.get(route.id) ?? []
    if (
      !idRows.some(
        (row) =>
          row.provider === own.provider &&
          row.scope === own.scope &&
          row.upstreamModel === own.upstreamModel,
      )
    ) {
      idRows.push(own)
    }
    byId.set(route.id, idRows)
    const identity = poolModelIdentity(route.provider, route.id)
    const keys = new Set<string>([
      identity.key,
      route.id.trim().toLowerCase(),
      upstreamModel.trim().toLowerCase(),
    ])
    for (const key of keys) {
      if (!key) continue
      const list = byModel.get(key) ?? []
      if (
        !list.some(
          (row) =>
            row.provider === route.provider &&
            row.scope === route.poolScope &&
            row.upstreamModel === upstreamModel,
        )
      ) {
        list.push({ provider: route.provider, scope: route.poolScope, upstreamModel })
      }
      byModel.set(key, list)
    }
  }
  poolCatalogCache.set(userId, {
    expiresAt: Date.now() + POOL_CATALOG_CACHE_TTL_MS,
    ids,
    byId,
    byModel,
    routes: rows,
  })
}

function readSnapshot(userId: string): PoolCatalogCacheEntry | null {
  const cached = poolCatalogCache.get(userId)
  if (cached && cached.expiresAt > Date.now()) return cached
  return null
}

/** auto 决策用:目录刚下发的全部号池通道(个人/运营分档保留),不重跑上游清单。 */
export function poolRoutesForUser(userId: string): PoolChatRouteSnapshot[] {
  const snapshot = readSnapshot(userId)
  return snapshot ? [...snapshot.routes] : []
}

/**
 * 这个模型标识(裸名 / 真实句柄 / 目录 model_key)在指定归属档下,
 * 每个端口各自的真实上游模型名。
 *
 * 只读目录快照;没有快照返回空 Map(转发器会再走 DB 登记行兜底,绝不凭前缀猜端口)。
 * 同一 provider 有多条同名路线时保留先到的那条(候选顺序与目录一致)。
 */
export function poolUpstreamModelsForModel(
  userId: string,
  model: string,
  scope?: PoolScope,
): Map<string, string> {
  const snapshot = readSnapshot(userId)
  const out = new Map<string, string>()
  if (!snapshot) return out
  const key = model.trim().toLowerCase()
  if (!key) return out
  for (const row of snapshot.byModel.get(key) ?? []) {
    if (!row.provider) continue
    if (scope && row.scope !== scope) continue
    if (!out.has(row.provider)) out.set(row.provider, row.upstreamModel)
  }
  return out
}

/** 兼容旧调用面:只关心「哪些端口能接这个模型」,不关心每个端口自己的上游名。 */
export function poolProvidersForBareModel(
  userId: string,
  bareModel: string,
  scope?: PoolScope,
): string[] {
  return [...poolUpstreamModelsForModel(userId, bareModel, scope).keys()]
}

/**
 * 号池目录每次发送前复核。
 * - 传 scope:必须命中该归属档的通道;
 * - 不传(旧客户端):任一号池通道命中即可,语义与改动前一致。
 */
export async function isPoolChatModel(
  userId: string,
  model: string,
  scope?: PoolScope,
): Promise<boolean> {
  if (!userId || !model || model === 'auto') return false
  const cached = readSnapshot(userId)
  if (cached) {
    if (cached.ids.has(model)) {
      if (!scope) return true
      const ownRows = cached.byId.get(model) ?? []
      // 精确句柄必须命中自己的归属档;不能借同名模型的另一档通道放行,
      // 否则「个人档」可能拿到运营池句柄,发送时再被账号过滤成 404。
      return ownRows.some((row) => row.scope === scope)
    }
    // 聚合行发送的是裸模型名(不带端口前缀),也要认
    if (cached.byModel.has(model.trim().toLowerCase())) {
      const rows = cached.byModel.get(model.trim().toLowerCase()) ?? []
      return scope ? rows.some((row) => row.scope === scope) : rows.length > 0
    }
    return false
  }
  try {
    const rows = await listUserPoolModels(userId, {
      includeOpsPool: true,
      splitScopes: true,
      // 2026-12-13 修:此处原先传 `fast: true`,并注释「fast 让冷进程毫秒级回填快照,
      // 否则目录请求落在蓝实例、发送落在绿实例时,绿实例仍会走慢查询并 409」。
      // 但 listUserPoolModels 的选项类型 { refresh, includeOpsPool, splitScopes } 里
      // **从来没有 fast**,实现也没读过它 —— 参数被静默忽略,那段注释描述的优化从未生效。
      // 且它与 2026-11-18 的定档「所有模型必须实时验证(本轮拿不到上游清单的平台整块不出)」
      // 正面冲突:真跳过上游就等于 return 空清单,与 fail-closed 相悖。
      // 故按事实删掉该参数。如实记录本条的真实成本:冷实例(蓝/绿另一侧)首次复核会真的
      // 拉上游,慢查询与 409 风险由缓存预热承担 —— 它从来没有被这个参数挡掉过。
    })
    rememberPoolChatModels(
      userId,
      rows.map((row): PoolChatRouteSnapshot => ({
        id: row.id,
        provider: row.provider,
        bareModel: row.bareModel ?? row.id,
        poolScope: row.poolScope === 'personal' ? 'personal' : 'ops',
      })),
    )
    return isPoolChatModel(userId, model, scope)
  } catch (err) {
    // 目录异常一律不认号池:宁可 409 让用户刷新,也不把请求送进可能不属于他的通道。
    // 但必须留下异常原因,否则目录缓存过期后的 409 无从定位(静默吞错曾导致线上排查盲区)。
    console.warn(
      `[pool-model-routing] 号池目录冷路径复核失败,已按不认号池处理: user=${userId} model=${model} scope=${scope ?? '(any)'} err=${
        err instanceof Error ? `${err.name}: ${err.message}` : String(err)
      }`,
    )
    return false
  }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
