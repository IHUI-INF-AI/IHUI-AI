// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 按用户的请求限流(认证后调用)。
 *
 * 立因(2026-10-30):全局限流只按 IP 计一个桶(`server.ts` 的 rateLimit,100/min)。
 * 两种真实失真:
 *   · 同出口 IP 的多个用户(公司 NAT / 家庭多设备)互相挤占;
 *   · 本机回环流量共用一个桶 —— 实测 256 条只读探测就把 `/health` 打到 429。
 * 这里在认证成功后按 userId 再计一层,阈值远高于正常使用(默认 600/min),
 * 只拦真正按用户维度的滥用,不与 IP 层重复收紧。
 *
 * 失败方向:**放行**(Redis 不可用返回 true)。IP 层仍在兜底,而为了"限流"把
 * 已认证用户挡在门外,代价大于收益(与 account-lockout 的降级同口径)。
 */
import IORedis from 'ioredis'
import { config } from '../config/index.js'
import { FAST_FAIL_REDIS_OPTIONS } from '../plugins/redis.js'
import { logger } from '../utils/logger.js'

const WINDOW_SECONDS = 60
const DEFAULT_MAX_PER_MINUTE = 600

/**
 * 免限流账号(2026-11-15 立):逗号分隔 userId,大小写不敏感。
 * 用途与 AUTH_LOCKOUT_EXEMPT_ACCOUNTS 同一条纪律 —— 本机开发/自测时把机主自己的账号
 * 排出按用户限流,避免自己调试时被自己的安全策略挡住。生产留空即保持原有严格限流。
 */
const EXEMPT_USER_IDS = new Set(
  (process.env.USER_RATE_LIMIT_EXEMPT_USER_IDS ?? '')
    .split(',')
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean),
)

let redis: IORedis | null = null
let initFailed = false

/**
 * 本地额度预约（2026-12-21 立）：一次 Redis INCRBY 预领一批额度，随后同批请求本地扣减。
 *
 * 立因：本机 Redis 单命令抖动可达 40~60ms，已登录请求每个都串一次 Redis 等于把每个
 * 接口都挂上 45ms 起步的地板；首屏并发 6~10 个请求会一起卡。改为一次预领 10 个额度
 * （阈值 600/min 下最多多放行 19 个/进程，不足 3.2%），常态请求零 Redis RTT。
 * 测试环境默认 1（保持逐次精确语义），可用 IHUI_USER_RATE_LIMIT_BATCH 覆盖。
 */
const DEFAULT_RESERVE_BATCH = 10
const LOCAL_QUOTA_MAX_USERS = 10_000
interface LocalQuotaEntry {
  bucket: number
  remaining: number
}
const localQuota = new Map<string, LocalQuotaEntry>()
interface ReserveOutcome {
  allowed: boolean
}
interface InflightReserve {
  bucket: number
  token: object
  promise: Promise<ReserveOutcome>
}
const inflightReserves = new Map<string, InflightReserve>()

/** 测试隔离：清掉进程内预约额度与在途合并表。 */
export function resetUserRateLimitLocalCacheForTests(): void {
  localQuota.clear()
  inflightReserves.clear()
}

function reserveBatchSize(max: number): number {
  const raw = Number(process.env.IHUI_USER_RATE_LIMIT_BATCH)
  const configured =
    Number.isFinite(raw) && raw > 0
      ? Math.floor(raw)
      : process.env.NODE_ENV === 'test' || process.env.VITEST
        ? 1
        : DEFAULT_RESERVE_BATCH
  return Math.max(1, Math.min(configured, max))
}

function bucketOf(now: number): number {
  return Math.floor(now / (WINDOW_SECONDS * 1000))
}

function rememberLocalQuota(userId: string, entry: LocalQuotaEntry): void {
  if (localQuota.size >= LOCAL_QUOTA_MAX_USERS && !localQuota.has(userId)) {
    const oldest = localQuota.keys().next().value
    if (oldest !== undefined) localQuota.delete(oldest)
  }
  localQuota.set(userId, entry)
}

/** true = 本地额度已扣减放行；null = 本桶无可用本地额度，需要向 Redis 预领。 */
function consumeLocalQuota(userId: string, bucket: number): true | null {
  const entry = localQuota.get(userId)
  if (!entry || entry.bucket !== bucket) {
    if (entry) localQuota.delete(userId)
    return null
  }
  if (entry.remaining <= 0) {
    localQuota.delete(userId)
    return null
  }
  entry.remaining -= 1
  if (entry.remaining <= 0) localQuota.delete(userId)
  return true
}

/**
 * 等连接真正就绪(2026-12-01 立,与 packages/auth 的 token 黑名单同根因)。
 *
 * 这里的连接是懒创建 + `enableOfflineQueue:false`(见 FAST_FAIL_REDIS_OPTIONS):
 * 冷启动后第一个带登录态的请求到达时,ioredis 还停在 CONNECTING,`incr` 立刻抛
 * "Stream isn't writeable",被 checkUserRateLimit 的 catch 读成「计数失败」并放行 ——
 * 冷启动头一分钟的按用户限流实际失效,还白刷一条 error 日志。
 * 给一小段就绪窗口(默认 800ms,不影响连接超时 2000ms 的判定),等不到仍按原语义放行。
 */
async function waitReady(client: IORedis, timeoutMs = 800): Promise<boolean> {
  // 用函数读状态:直接两次比较 client.status 会被 TS 控制流收窄成不可能分支
  const probe = client as unknown as {
    status?: string
    once?: (...args: unknown[]) => unknown
    off?: (...args: unknown[]) => unknown
  }
  // 测试替身 / 非 ioredis 实现没有 status 或事件口:不做就绪等待,行为与改造前一致
  if (typeof probe.status !== 'string' || typeof probe.once !== 'function') return true
  const isReady = (): boolean => probe.status === 'ready'
  if (isReady()) return true
  await new Promise<void>((resolve) => {
    let settled = false
    const finish = () => {
      if (settled) return
      settled = true
      clearTimeout(timer)
      client.off('ready', finish)
      client.off('error', finish)
      resolve()
    }
    const timer = setTimeout(finish, timeoutMs)
    client.once('ready', finish)
    client.once('error', finish)
  })
  return isReady()
}

function getRedis(): IORedis | null {
  if (redis) return redis
  if (initFailed) return null
  try {
    // 每请求一次:Redis 不可用时必须立刻失败(见文件头注「失败方向:放行」)。
    // 默认 enableOfflineQueue 会把 incr 排到重连退避耗尽,单请求拖到秒级(选项单源 §0.6)。
    redis = new IORedis(config.REDIS_URL, FAST_FAIL_REDIS_OPTIONS)
    redis.on('error', (err) => {
      logger.error('[user-rate-limit] redis error', { err: (err as Error).message })
    })
    return redis
  } catch (e) {
    initFailed = true
    logger.error('[user-rate-limit] 初始化失败,按用户限流停用', { err: (e as Error).message })
    return null
  }
}

function maxPerMinute(): number {
  const raw = Number((config as { USER_RATE_LIMIT_PER_MINUTE?: number }).USER_RATE_LIMIT_PER_MINUTE)
  return Number.isFinite(raw) && raw > 0 ? Math.floor(raw) : DEFAULT_MAX_PER_MINUTE
}

/** true = 放行;false = 该用户本分钟已超阈值(调用方回 429)。 */
export async function checkUserRateLimit(userId: string): Promise<boolean> {
  if (!userId) return true
  if (EXEMPT_USER_IDS.has(userId.trim().toLowerCase())) return true
  const max = maxPerMinute()
  const bucket = bucketOf(Date.now())

  for (;;) {
    if (consumeLocalQuota(userId, bucket)) return true

    const inflight = inflightReserves.get(userId)
    if (inflight && inflight.bucket === bucket) {
      let outcome: ReserveOutcome
      try {
        outcome = await inflight.promise
      } catch {
        outcome = { allowed: true }
      }
      if (!outcome.allowed) return false
      continue
    }

    const client = getRedis()
    if (!client) return true
    // 冷启动首个请求先等连接就绪,别把「还在连」当成「计数失败」放行
    if (!(await waitReady(client))) return true
    // 等待连接期间可能已有并发请求完成预约，先再取一次本地额度
    if (consumeLocalQuota(userId, bucket)) return true

    const key = `ihui:url:${userId}:${bucket}`
    const batch = reserveBatchSize(max)
    const token = {}
    const promise: Promise<ReserveOutcome> = (async (): Promise<ReserveOutcome> => {
      try {
        const n = await client.incrby(key, batch)
        if (n === batch) {
          // TTL 只在首次预领时设置；不阻塞本次响应，失败只记日志（键按分钟桶切换，不会误伤额度）
          try {
            const expireResult = client.expire(key, WINDOW_SECONDS * 2)
            if (expireResult && typeof (expireResult as Promise<unknown>).catch === 'function') {
              void (expireResult as Promise<unknown>).catch((e: unknown) => {
                logger.warn('[user-rate-limit] 设置窗口 TTL 失败', {
                  err: (e as Error).message,
                })
              })
            }
          } catch (e) {
            logger.warn('[user-rate-limit] 设置窗口 TTL 失败', { err: (e as Error).message })
          }
        }
        const usedBefore = n - batch
        const allowedFromBatch = Math.min(batch, Math.max(0, max - usedBefore))
        if (allowedFromBatch <= 0) {
          localQuota.delete(userId)
          return { allowed: false }
        }
        const remaining = allowedFromBatch - 1
        if (remaining > 0) rememberLocalQuota(userId, { bucket, remaining })
        return { allowed: true }
      } catch (e) {
        logger.error('[user-rate-limit] 计数失败(放行)', { err: (e as Error).message })
        return { allowed: true }
      } finally {
        const current = inflightReserves.get(userId)
        if (current && current.token === token) inflightReserves.delete(userId)
      }
    })()
    inflightReserves.set(userId, { bucket, token, promise })
    const outcome = await promise
    return outcome.allowed
  }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
