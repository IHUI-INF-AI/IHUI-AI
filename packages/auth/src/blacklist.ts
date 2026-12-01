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

/** 用户被吊销时的兜底 TTL（当原 token 已过期，仍保留 1 天用于防御重放） */
const REVOKED_USER_TOKEN_TTL_SECONDS = 86400

function fingerprint(token: string): string {
  return createHash('sha256').update(token, 'utf8').digest('hex')
}

export class TokenBlacklist {
  constructor(private readonly redis: IORedis) {}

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
      let timer: ReturnType<typeof setTimeout> | undefined
      const finish = () => {
        if (settled) return
        settled = true
        if (timer) clearTimeout(timer)
        this.redis.off('ready', finish)
        this.redis.off('error', finish)
        resolve()
      }
      timer = setTimeout(finish, timeoutMs)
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
    await this.redis.setex(`${BLACKLIST_PREFIX}${fingerprint(token)}`, ttl, '1')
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
    // 连接尚未就绪时先等（最多 800ms）；等不到就按 failClosed 走，不放行。
    if (!(await this.waitReady())) return failClosed
    try {
      return (await this.redis.exists(`${BLACKLIST_PREFIX}${fingerprint(token)}`)) === 1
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
