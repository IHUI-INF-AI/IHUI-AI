// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍​‌​​‌​​​‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​‌​​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​‌​​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍​​‌‌​‌‌​⁠

/**
 * 号池模型健康态的 Redis 共享存储(2027-01-01 立)。
 *
 * 立因:模型 down 结论若只在进程内 Map,API 重启或蓝绿切换后状态清零,
 * 坏模型会重新出现在选择器里,直到下一条真实 404 再次累计到阈值。
 * 这里用一枚 Redis Hash 承载「模型键 → 状态快照」,每个字段独立 HSET/HDEL,
 * 多实例不会互相覆盖;Redis 不可用时返回 undefined,由上层回退进程内 Map。
 */
import type { Redis } from 'ioredis'
import { createRedisClient, FAST_FAIL_REDIS_OPTIONS } from '../plugins/redis.js'
import { logger } from '../utils/logger.js'
import { registerRedisShutdown } from '../utils/redis-shutdown.js'
import { poolKeyPrefix } from './relay-account-shared-state.js'

/** 与号池其他共享态共用 relay:pool: 前缀,独立评测/多环境可通过既有环境变量隔离。 */
export const POOL_MODEL_HEALTH_REDIS_KEY = `${poolKeyPrefix()}model-health:states`
/** 每个字段最近一次写入/清除的事件时间(毫秒),供 Lua 原子比较新旧,防止旧写入晚到复活 down。 */
export const POOL_MODEL_HEALTH_REDIS_UPDATED_AT_KEY = `${POOL_MODEL_HEALTH_REDIS_KEY}:updated-at`
const REDIS_READY_WAIT_MS = 1200
const REDIS_WARN_INTERVAL_MS = 60_000

/**
 * 原子比较并生效:ARGV[1]=field, ARGV[2]=raw(空串表示清除), ARGV[3]=事件时间。
 * KEYS[1]=状态 Hash, KEYS[2]=事件时间 Hash。旧事件(时间 <= 已记录时间)直接忽略。
 */
const APPLY_IF_NEWER_LUA = `
-- IHUI_POOL_MODEL_HEALTH_APPLY_IF_NEWER
local current = redis.call('HGET', KEYS[2], ARGV[1])
if current and tonumber(current) >= tonumber(ARGV[3]) then
  return 0
end
if ARGV[2] == '' then
  redis.call('HDEL', KEYS[1], ARGV[1])
else
  redis.call('HSET', KEYS[1], ARGV[1], ARGV[2])
end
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
        warnRedis('[relay-pool-model-health-store] redis 连接异常,健康态使用进程内兜底', err)
      },
      { ...FAST_FAIL_REDIS_OPTIONS, commandTimeout: 2000 },
    )
    registerRedisShutdown(() => redisClient)
  } catch (err) {
    warnRedis('[relay-pool-model-health-store] redis 客户端初始化失败,继续用进程内兜底', err)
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
  // 只为首次连接留一次短等待窗口;之后 Redis 故障直接快速失败,不阻塞每个清单请求。
  if (initialReadyWaitAttempted) return false
  initialReadyWaitAttempted = true
  return waitForReady(client, REDIS_READY_WAIT_MS)
}

export interface PoolModelHealthRedisStore {
  loadAll(): Promise<Record<string, string> | null | undefined>
  save(field: string, raw: string): Promise<void>
  delete(field: string): Promise<void>
  applyIfNewer(field: string, raw: string | null, updatedAt: number): Promise<void>
}

export function createRedisPoolModelHealthPersistence(): PoolModelHealthRedisStore {
  return {
    async loadAll(): Promise<Record<string, string> | null | undefined> {
      const client = getClient()
      if (!client) return undefined
      if (!(await clientReady(client))) return undefined
      try {
        const all = await client.hgetall(POOL_MODEL_HEALTH_REDIS_KEY)
        return all && typeof all === 'object' ? all : undefined
      } catch (err) {
        warnRedis('[relay-pool-model-health-store] 读取共享健康态失败,本轮回退内存', err)
        return undefined
      }
    },
    async save(field: string, raw: string): Promise<void> {
      const client = getClient()
      if (!client) throw new Error('redis client unavailable')
      if (!(await clientReady(client))) throw new Error('redis not ready')
      await client.hset(POOL_MODEL_HEALTH_REDIS_KEY, field, raw)
    },
    async delete(field: string): Promise<void> {
      const client = getClient()
      if (!client) throw new Error('redis client unavailable')
      if (!(await clientReady(client))) throw new Error('redis not ready')
      await client.hdel(POOL_MODEL_HEALTH_REDIS_KEY, field)
    },
    async applyIfNewer(field: string, raw: string | null, updatedAt: number): Promise<void> {
      const client = getClient()
      if (!client) throw new Error('redis client unavailable')
      if (!(await clientReady(client))) throw new Error('redis not ready')
      const at = Number.isFinite(updatedAt) ? Math.floor(updatedAt) : Date.now()
      await client.eval(
        APPLY_IF_NEWER_LUA,
        2,
        POOL_MODEL_HEALTH_REDIS_KEY,
        POOL_MODEL_HEALTH_REDIS_UPDATED_AT_KEY,
        field,
        raw ?? '',
        String(at),
      )
    },
  }
}
