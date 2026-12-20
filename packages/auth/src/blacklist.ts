// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * Token 黑名单（Redis 实现）。
 *
 * 设计对齐 legacy `app/core/jwt_blacklist.py`:
 *  - key TTL = token 剩余有效期，过期自动清理（无需手动 GC）
 *  - 失败模式可配置:默认 fail-closed(认证/吊销检查面,Redis 故障拒绝放行,见 DBG-26)
 *    非认证类调用面可显式传 failClosed=false 走 fail-open
 *  - 用 set 跟踪单个用户的所有 token 摘要,便于"踢下线"场景(revokeUserTokens)
 *  - 不写完整 JWT 进 Redis,仅存 token 摘要(SHA256)减少泄露面
 *
 * 2026-07-22 鲁棒性加固:
 *  - trackUserToken 改存 fingerprint(token),修复"原始 JWT 入 Redis"安全漏洞
 *    (修复前 line 78: await this.redis.sadd(key, token),原始 JWT 进 Redis)
 *  - has() 添加 failClosed 参数:认证场景传 true,Redis 故障时返回 true(拒绝放行)
 *    避免已吊销 token(踢下线/登出)在 Redis 全宕机时复活
 *
 * key 命名:
 *  - 单 token 黑名单:  bl:<sha256(token)>
 *  - 用户 token 集合:  user_tokens:<userId>(存 fingerprint 列表)
 */
import { createHash } from 'node:crypto'
import type IORedis from 'ioredis'

const BLACKLIST_PREFIX = 'bl:'
const USER_TOKENS_PREFIX = 'user_tokens:'
/** 跨实例吊销广播频道：任一实例 add/revoke 后，其余实例立即清掉本地未吊销缓存。 */
const BLACKLIST_INVALIDATION_CHANNEL = 'ihui:auth:bl:invalidate'
/** 未吊销结果本地缓存时长：稳态请求免掉每请求一次 Redis RTT（实测本机抖动可达 45ms）。 */
const DEFAULT_NEGATIVE_CACHE_TTL_MS = 5000
/** 本地未吊销缓存容量上限，超出按插入序淘汰最旧条目。 */
const NEGATIVE_CACHE_MAX = 20000

/** 用户被吊销时的兜底 TTL（当原 token 已过期，仍保留 1 天用于防御重放） */
const REVOKED_USER_TOKEN_TTL_SECONDS = 86400

export interface TokenBlacklistOptions {
  /** 未吊销结果本地缓存毫秒数；0 关闭本地缓存（测试默认关闭，生产默认 5000）。 */
  negativeCacheTtlMs?: number
}

function fingerprint(token: string): string {
  return createHash('sha256').update(token, 'utf8').digest('hex')
}

function resolveNegativeCacheTtl(options: TokenBlacklistOptions): number {
  if (options.negativeCacheTtlMs !== undefined) {
    return Number.isFinite(options.negativeCacheTtlMs) && options.negativeCacheTtlMs > 0
      ? Math.floor(options.negativeCacheTtlMs)
      : 0
  }
  const raw = process.env.IHUI_AUTH_BLACKLIST_NEGATIVE_TTL_MS
  if (raw !== undefined && raw !== '') {
    const n = Number(raw)
    return Number.isFinite(n) && n > 0 ? Math.floor(n) : 0
  }
  // 单测环境默认关闭：既有用例通过注入 Redis exists 故障验证 fail-closed，
  // 缓存会让同一 token 的第二次调用绕过故障注入，必须在测试环境保持原语义。
  if (process.env.NODE_ENV === 'test' || process.env.VITEST) return 0
  return DEFAULT_NEGATIVE_CACHE_TTL_MS
}

export class TokenBlacklist {
  private readonly negativeCacheTtlMs: number
  /** token 摘要 -> 未吊销结论到期时刻（毫秒）。 */
  private readonly negativeCache = new Map<string, number>()
  /** 同一摘要的并发 has 合并为一次 Redis EXISTS，避免页面并发首屏重复 RTT。 */
  private readonly inflightChecks = new Map<string, Promise<boolean>>()
  /** 任一吊销动作发生时递增；在途检查发现 epoch 变化就不写负缓存，避免与吊销竞态。 */
  private invalidationEpoch = 0
  private remoteInvalidationStarted = false

  constructor(
    private readonly redis: IORedis,
    options: TokenBlacklistOptions = {},
  ) {
    this.negativeCacheTtlMs = resolveNegativeCacheTtl(options)
  }

  /** 本机吊销后清本地未吊销缓存并广播给其它实例（尽力而为，失败由缓存 TTL 兜底）。 */
  private invalidateFingerprint(fp: string): void {
    this.invalidationEpoch += 1
    this.negativeCache.delete(fp)
    this.inflightChecks.delete(fp)
  }

  private publishInvalidation(fp: string): void {
    const client = this.redis as unknown as {
      publish?: (...args: unknown[]) => unknown
    }
    if (typeof client.publish !== 'function') return
    try {
      const result = client.publish.call(this.redis, BLACKLIST_INVALIDATION_CHANNEL, fp)
      if (result && typeof (result as Promise<unknown>).catch === 'function') {
        void (result as Promise<unknown>).catch(() => undefined)
      }
    } catch {
      /* 广播失败不影响本地吊销；其它实例最多等到负缓存 TTL 到期 */
    }
  }

  /**
   * 订阅跨实例吊销广播：Blue/Green 两个 API 进程任一侧登出/踢下线，另一侧立即失效。
   * 只在真实 ioredis 且启用负缓存时接线；单测替身没有 duplicate/subscribe 自动跳过。
   */
  enableRemoteInvalidation(): void {
    if (this.remoteInvalidationStarted || this.negativeCacheTtlMs <= 0) return
    this.remoteInvalidationStarted = true
    const client = this.redis as unknown as {
      duplicate?: (override?: Record<string, unknown>) => unknown
    }
    if (typeof client.duplicate !== 'function') return
    try {
      // 主连接是 FAST_FAIL 档（enableOfflineQueue:false），刚建连时 subscribe 会被拒。
      // 订阅连接必须允许离线排队，并等 ready 后再订阅（ioredis 重连后会自动重订阅）。
      const sub = client.duplicate({ enableOfflineQueue: true }) as {
        status?: string
        on?: (event: string, cb: (...args: string[]) => void) => unknown
        once?: (event: string, cb: (...args: string[]) => void) => unknown
        subscribe?: (channel: string) => Promise<unknown>
        disconnect?: () => void
      } | null
      if (!sub || typeof sub.on !== 'function' || typeof sub.subscribe !== 'function') return
      sub.on('error', () => undefined)
      sub.on('message', (channel: string, payload: string) => {
        if (channel === BLACKLIST_INVALIDATION_CHANNEL && payload) {
          this.invalidateFingerprint(payload)
        }
      })
      const beginSubscribe = (): void => {
        void Promise.resolve(sub.subscribe?.(BLACKLIST_INVALIDATION_CHANNEL)).catch(() => undefined)
      }
      if (sub.status === 'ready') {
        beginSubscribe()
      } else {
        sub.once?.('ready', beginSubscribe)
      }
    } catch {
      /* 订阅失败退回 TTL 口径，不影响主认证链路 */
    }
  }

  private cachedNotRevoked(fp: string, now: number): boolean {
    if (this.negativeCacheTtlMs <= 0) return false
    const until = this.negativeCache.get(fp)
    if (until === undefined) return false
    if (until > now) return true
    this.negativeCache.delete(fp)
    return false
  }

  private rememberNotRevoked(fp: string, now: number): void {
    if (this.negativeCacheTtlMs <= 0) return
    if (this.negativeCache.size >= NEGATIVE_CACHE_MAX && !this.negativeCache.has(fp)) {
      const oldest = this.negativeCache.keys().next().value
      if (oldest !== undefined) this.negativeCache.delete(oldest)
    }
    this.negativeCache.set(fp, now + this.negativeCacheTtlMs)
  }

  /**
   * 等连接就绪（上限 800ms），仅用于把「首条命令撞上 connecting」这一种假阳性消掉。
   *
   * 背景（2026-12-01 实测）：黑名单是懒建的，而 api 侧给这条连接用的是
   * FAST_FAIL 档（`enableOfflineQueue: false`）。冷启动后第一个带 token 的请求到达时，
   * ioredis 还在 'connecting'，命令直接抛 "Stream isn't writeable and enableOfflineQueue
   * options is false"，`has()` 的 fail-closed 就把它读成「token 已吊销」⇒ 用户看到假 401，
   * 点两次才正常。真故障的安全口径不变：等不到 ready 依旧按 failClosed 返回。
   */
  private async waitReady(timeoutMs = 800): Promise<boolean> {
    // 用函数读状态：直接两次比较 this.redis.status 会被 TS 控制流分析收窄成不可能分支
    const client = this.redis as unknown as {
      status?: string
      once?: (...args: unknown[]) => unknown
      off?: (...args: unknown[]) => unknown
    }
    // 测试替身 / 非 ioredis 实现没有 status 或事件口：不做就绪等待，行为与改造前一致
    if (typeof client.status !== 'string' || typeof client.once !== 'function') return true
    const isReady = (): boolean => client.status === 'ready'
    if (isReady()) return true
    await new Promise<void>((resolve) => {
      let settled = false
      const finish = () => {
        if (settled) return
        settled = true
        if (timer) clearTimeout(timer)
        this.redis.off('ready', finish)
        this.redis.off('error', finish)
        resolve()
      }
      const timer = setTimeout(finish, timeoutMs)
      this.redis.once('ready', finish)
      this.redis.once('error', finish)
    })
    return isReady()
  }

  /**
   * 把单个 token 加入黑名单。
   * TTL 自动取 expiresAt 距现在的秒数；已过期则跳过。
   * 只存 token 摘要(SHA256),不存原始 JWT。
   */
  async add(token: string, expiresAt: Date): Promise<void> {
    if (!token) return
    const ttl = Math.max(0, Math.floor((expiresAt.getTime() - Date.now()) / 1000))
    if (ttl <= 0) return
    const fp = fingerprint(token)
    await this.redis.setex(`${BLACKLIST_PREFIX}${fp}`, ttl, '1')
    this.invalidateFingerprint(fp)
    this.publishInvalidation(fp)
  }

  /**
   * 检查 token 是否已吊销。
   *
   * 2026-11-11 DBG-26:默认改 fail-closed —— 原默认 false 时 Redis 抖动/宕机把
   * 已吊销 token(登出/踢下线)视为未吊销而"复活"。本方法的全部调用面都是
   * 认证/吊销检查(packages/auth 消费端),拒绝放行优于误放行。
   * @param failClosed 默认 true(Redis 异常返回 true = 视为已吊销,拒绝放行);
   *                   仅非认证类、可容忍误放行的调用面显式传 false(fail-open)。
   */
  async has(token: string, failClosed = true): Promise<boolean> {
    if (!token) return false
    const fp = fingerprint(token)
    if (this.cachedNotRevoked(fp, Date.now())) return false
    if (this.negativeCacheTtlMs > 0) {
      const inflight = this.inflightChecks.get(fp)
      if (inflight) return inflight
      const epoch = this.invalidationEpoch
      const check = this.checkRevoked(fp, failClosed, epoch).finally(() => {
        if (this.inflightChecks.get(fp) === check) this.inflightChecks.delete(fp)
      })
      this.inflightChecks.set(fp, check)
      return check
    }
    return this.checkRevoked(fp, failClosed, this.invalidationEpoch)
  }

  private async checkRevoked(
    fp: string,
    failClosed: boolean,
    epoch: number,
  ): Promise<boolean> {
    // 连接尚未就绪时先等（最多 800ms）；等不到就按 failClosed 走，不放行。
    if (!(await this.waitReady())) return failClosed
    try {
      const revoked = (await this.redis.exists(`${BLACKLIST_PREFIX}${fp}`)) === 1
      // 在途检查期间发生过本地/广播吊销 ⇒ 本次 0 结果可能读在吊销写入之前，不写负缓存。
      if (!revoked && epoch === this.invalidationEpoch) {
        this.rememberNotRevoked(fp, Date.now())
      }
      return revoked
    } catch {
      // fail-closed(默认): Redis 异常时假设 token 已吊销(拒绝放行),防止已吊销 token 复活
      // fail-open(显式传 false): Redis 抖动不阻塞业务,由调用方结合签名校验决定
      return failClosed
    }
  }

  /**
   * 吊销某用户的所有已跟踪 token（"踢下线"场景）。
   * 从 user_tokens:<userId> set 取出全部 token 摘要,逐个加入黑名单（兜底 TTL 1 天）。
   * 完成后清理 set。
   */
  async revokeUserTokens(userId: string): Promise<void> {
    if (!userId) return
    const key = `${USER_TOKENS_PREFIX}${userId}`
    const fingerprints = await this.redis.smembers(key)
    for (const fp of fingerprints) {
      // fp 已是摘要,直接用作 key
      await this.redis.setex(`${BLACKLIST_PREFIX}${fp}`, REVOKED_USER_TOKEN_TTL_SECONDS, '1')
      this.invalidateFingerprint(fp)
      this.publishInvalidation(fp)
    }
    await this.redis.del(key)
  }

  /**
   * 跟踪用户的 token（用于 revokeUserTokens 能找到全部 token）。
   * set 的 TTL 与 token 同步，token 过期后自动清理引用。
   *
   * 2026-07-22 修复:改存 fingerprint(token),避免原始 JWT 进 Redis。
   * 修复前:await this.redis.sadd(key, token) —— 原始 JWT 写入 Redis,
   * Redis 内存 dump / 备份文件 / 缓存穿透攻击均可导致 JWT 全文泄露。
   */
  async trackUserToken(userId: string, token: string, expiresAt: Date): Promise<void> {
    if (!userId || !token) return
    const ttl = Math.max(0, Math.floor((expiresAt.getTime() - Date.now()) / 1000))
    if (ttl <= 0) return
    const key = `${USER_TOKENS_PREFIX}${userId}`
    await this.redis.sadd(key, fingerprint(token))
    await this.redis.expire(key, ttl)
  }
}

export function createBlacklist(redis: IORedis): TokenBlacklist {
  return new TokenBlacklist(redis)
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
