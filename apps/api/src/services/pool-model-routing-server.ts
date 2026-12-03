// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 服务端号池模型判定(2026-12-02 立,替代前端 sessionStorage 登记集)。
 *
 * 只回答一件事:「这个 model 值,是否真的在当前用户名下的统一号池目录里」。
 * - 目录 = `/api/chat/models` 同一份号池清单:本人池 ∪ 运营池 ∪ 他人共享到运营池;
 * - 必须 id 逐字命中清单行。不能只凭 `<平台>/<上游模型>` 前缀 + 有账号就放行 ——
 *   那会让客户端拿一个当前目录根本没有的上游模型名走号池腿(上游 404 是小事,
 *   更坏的是把号池账号当成任意模型的代理);
 * - 清单取不到/异常 ⇒ fail-closed,不认号池,避免把通道判定变成猜。
 *
 * 注意:本函数只做「通道归属」判定;模型是否可用由清单的 verified/fail-closed 保证。
 */
import { listUserPoolModels } from './relay-account-pool-service.js'

interface PoolCatalogCacheEntry {
  expiresAt: number
  ids: Set<string>
}

/** 目录接口刚下发的号池 id 快照;发送时优先命中,避免每条消息都重跑一遍号池清单。 */
const poolCatalogCache = new Map<string, PoolCatalogCacheEntry>()
const POOL_CATALOG_CACHE_TTL_MS = 5 * 60_000
const POOL_CATALOG_CACHE_MAX = 1000

/** 目录接口成功后回填(只存 id;模型详情仍由 `/api/chat/models` 唯一提供)。 */
export function rememberPoolChatModels(userId: string, ids: ReadonlyArray<string>): void {
  if (!userId) return
  if (poolCatalogCache.size >= POOL_CATALOG_CACHE_MAX && !poolCatalogCache.has(userId)) {
    const oldest = poolCatalogCache.keys().next().value
    if (oldest !== undefined) poolCatalogCache.delete(oldest)
  }
  poolCatalogCache.set(userId, {
    expiresAt: Date.now() + POOL_CATALOG_CACHE_TTL_MS,
    ids: new Set(ids.filter((id) => typeof id === 'string' && id.length > 0)),
  })
}

/** 号池目录每次发送前复核;上游清单/分类结果在 relay-account-pool-service 内有 10 分钟缓存。 */
export async function isPoolChatModel(userId: string, model: string): Promise<boolean> {
  if (!userId || !model || model === 'auto') return false
  const cached = poolCatalogCache.get(userId)
  if (cached && cached.expiresAt > Date.now()) return cached.ids.has(model)
  try {
    const rows = await listUserPoolModels(userId, { includeOpsPool: true })
    rememberPoolChatModels(
      userId,
      rows.map((row) => row.id),
    )
    return rows.some((row) => row.id === model)
  } catch {
    // 目录异常一律不认号池:宁可 409 让用户刷新,也不把请求送进可能不属于他的通道。
    return false
  }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
