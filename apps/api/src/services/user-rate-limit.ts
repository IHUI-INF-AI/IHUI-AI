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
    let timer: ReturnType<typeof setTimeout> | undefined
    const finish = () => {
      if (settled) return
      settled = true
      if (timer) clearTimeout(timer)
      client.off('ready', finish)
      client.off('error', finish)
      resolve()
    }
    timer = setTimeout(finish, timeoutMs)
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
  const client = getRedis()
  if (!client) return true
  // 冷启动首个请求先等连接就绪,别把「还在连」当成「计数失败」放行
  if (!(await waitReady(client))) return true
  const bucket = Math.floor(Date.now() / (WINDOW_SECONDS * 1000))
  const key = `ihui:url:${userId}:${bucket}`
  try {
    const n = await client.incr(key)
    if (n === 1) await client.expire(key, WINDOW_SECONDS * 2)
    return n <= maxPerMinute()
  } catch (e) {
    logger.error('[user-rate-limit] 计数失败(放行)', { err: (e as Error).message })
    return true
  }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
