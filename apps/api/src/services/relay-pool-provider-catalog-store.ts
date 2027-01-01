// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​‌‍​‌​‌​​‌​‍​‌​​‌‌‍​‌​‌‌‌‌‍‌‌​‌​‌‍‍​​‌​​‌​​​‌‍​‍‌‌​​‌​​‍‌‌‍​​‌‌‍​​‌​​​​‍​‌‌‌‍​⁠

/**
 * 号池上游模型目录快照的 Redis 共享存储(2027-01-01 立)。
 *
 * 立因:模型选择器 fast 档只读「已验证上游清单」,缓存若只在进程内,蓝绿切换或重启后
 * 新实例预热完成前会把号池模型整块隐藏(生产实测曾出现约 5 分钟空窗)。把每个平台的
 * 成功快照写入一枚 Redis Hash,新实例首屏即可从共享态恢复;每个字段独立 HSET,
 * 不覆盖其他平台。Redis 不可用时读返回 undefined,上层继续用进程内缓存兜底。
 */
import type { Redis } from 'ioredis'
import { createRedisClient, FAST_FAIL_REDIS_OPTIONS } from '../plugins/redis.js'
import { logger } from '../utils/logger.js'
import { registerRedisShutdown } from '../utils/redis-shutdown.js'
import { poolKeyPrefix } from './relay-account-shared-state.js'

/** 与号池其他共享态共用 relay:pool: 前缀,独立评测/多环境可通过既有环境变量隔离。 */
export const POOL_PROVIDER_CATALOG_REDIS_KEY = `${poolKeyPrefix()}provider-catalog:states`
/** 每个平台字段最近一次写入快照的 fetchedAt(毫秒),供 Lua 原子比较,防旧实例晚到覆盖新清单。 */
export const POOL_PROVIDER_CATALOG_REDIS_FETCHED_AT_KEY = `${POOL_PROVIDER_CATALOG_REDIS_KEY}:fetched-at`
const REDIS_READY_WAIT_MS = 1200
const REDIS_WARN_INTERVAL_MS = 60_000

/**
 * 原子比较并写入:ARGV[1]=field, ARGV[2]=raw, ARGV[3]=fetchedAt。
 * KEYS[1]=快照 Hash, KEYS[2]=fetchedAt Hash。旧快照(fetchedAt <= 已记录值)直接忽略。
 */
const APPLY_IF_NEWER_LUA = `
-- IHUI_POOL_PROVIDER_CATALOG_APPLY_IF_NEWER
local current = redis.call('HGET', KEYS[2], ARGV[1])
if current and tonumber(current) >= tonumber(ARGV[3]) then
  return 0
end
redis.call('HSET', KEYS[1], ARGV[1], ARGV[2])
redis.call('HSET', KEYS[2], ARGV[1], ARGV[3])
return 1
`

let redisClient: Redis | null = null
let lastWarnAt = 0
let initialReadyWaitAttempted = false

function warnRedis(message: string, err: unknown): void {
  const now = Date.now()
  if (now - lastWarnAt < REDIS_WARN_INTERVAL_MS) return
  lastWarnAt = now
  logger.warn(message, { error: String((err as Error)?.message ?? err) })
}

function getClient(): Redis | null {
  if (redisClient) return redisClient
  try {
    redisClient = createRedisClient(
      (err) => {
        warnRedis('[relay-pool-provider-catalog-store] redis 连接异常,共享目录缓存不可用', err)
      },
      { ...FAST_FAIL_REDIS_OPTIONS, commandTimeout: 2000 },
    )
    registerRedisShutdown(() => redisClient)
  } catch (err) {
    warnRedis('[relay-pool-provider-catalog-store] redis 客户端初始化失败,仅用进程内缓存', err)
    redisClient = null
  }
  return redisClient
}

function waitForReady(client: Redis, timeoutMs: number): Promise<boolean> {
  if (client.status === 'ready') return Promise.resolve(true)
  return new Promise((resolve) => {
    const timer = setTimeout(() => finish(client.status === 'ready'), timeoutMs)
    timer.unref?.()
    const onReady = (): void => finish(true)
    const onError = (): void => finish(false)
    function finish(ok: boolean): void {
      clearTimeout(timer)
      client.removeListener('ready', onReady)
      client.removeListener('error', onError)
      resolve(ok)
    }
    client.once('ready', onReady)
    client.once('error', onError)
  })
}

async function clientReady(client: Redis): Promise<boolean> {
  if (client.status === 'ready') return true
  if (initialReadyWaitAttempted) return false
  initialReadyWaitAttempted = true
  return waitForReady(client, REDIS_READY_WAIT_MS)
}

export interface PoolProviderCatalogPersistence {
  loadAll(): Promise<Record<string, string> | null | undefined>
  save(field: string, raw: string): Promise<void>
  saveIfNewer(field: string, raw: string, fetchedAt: number): Promise<void>
}

export function createRedisPoolProviderCatalogPersistence(): PoolProviderCatalogPersistence {
  return {
    async loadAll(): Promise<Record<string, string> | null | undefined> {
      const client = getClient()
      if (!client) return undefined
      if (!(await clientReady(client))) return undefined
      try {
        const all = await client.hgetall(POOL_PROVIDER_CATALOG_REDIS_KEY)
        return all && typeof all === 'object' ? all : undefined
      } catch (err) {
        warnRedis('[relay-pool-provider-catalog-store] 读取共享目录缓存失败,本轮回退内存', err)
        return undefined
      }
    },
    async save(field: string, raw: string): Promise<void> {
      const client = getClient()
      if (!client) throw new Error('redis client unavailable')
      if (!(await clientReady(client))) throw new Error('redis not ready')
      await client.hset(POOL_PROVIDER_CATALOG_REDIS_KEY, field, raw)
    },
    async saveIfNewer(field: string, raw: string, fetchedAt: number): Promise<void> {
      const client = getClient()
      if (!client) throw new Error('redis client unavailable')
      if (!(await clientReady(client))) throw new Error('redis not ready')
      const at = Number.isFinite(fetchedAt) ? Math.floor(fetchedAt) : Date.now()
      await client.eval(
        APPLY_IF_NEWER_LUA,
        2,
        POOL_PROVIDER_CATALOG_REDIS_KEY,
        POOL_PROVIDER_CATALOG_REDIS_FETCHED_AT_KEY,
        field,
        raw,
        String(at),
      )
    },
  }
}
