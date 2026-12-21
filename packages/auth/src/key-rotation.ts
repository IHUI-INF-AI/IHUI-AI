// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * JWT 签名密钥周期轮换。
 *
 * 等价自旧架构 server/app/utils/secret_rotation.py。
 *
 * 设计要点：
 * 1. 多版本共存：轮换时旧密钥进入宽限期 (grace period)，仍可验证旧 token。
 * 2. 灰度切换：advanceRollout 推进比例，complete 完成切换并回收旧密钥。
 * 3. rotateKey(newKey) / getActiveKey() / verifyWithGracePeriod(token)。
 * 4. 回滚：rollback 回到上一版本。
 * 5. 复用 jwt.ts 的签发/验证逻辑与 JWTPayload 结构。
 *
 * 2026-07-22 P1 鲁棒性加固:
 * - 状态持久化到 Redis,防进程重启丢失轮换状态(current/previous/phase/advanceRatio)
 * - 重启后从 Redis 恢复,避免 V2 签发的 token 全部失效
 * - 多实例共享同一 Redis 即可同步轮换状态(发布订阅模式留作后续扩展)
 * - Redis 故障降级到内存模式(不阻塞签发/验证)
 */

import { createHash } from 'node:crypto'
import { SignJWT, jwtVerify } from 'jose'
import type IORedis from 'ioredis'
import { getJwtSecret, AUDIENCE, type JWTPayload, ACCESS_TOKEN_TTL_SECONDS } from './jwt'

/** 密钥版本 */
export interface KeyVersion {
  version: number
  /** 签名密钥 (Uint8Array) */
  key: Uint8Array
  createdAt: number
  /** 过期时间戳 (毫秒)；超过此时间不再用于验证 */
  expiresAt: number
  /** 密钥指纹 (sha256 前 16 位)，用于审计 */
  fingerprint: string
}

/** 轮换阶段 */
export type RotationPhase =
  | 'stable' // 仅 current
  | 'canary' // 双版本共存 (灰度)
  | 'rollout' // 灰度推广中
  | 'deprecating' // 旧版本宽限期
  | 'rotated' // 已完成
  | 'rolled_back' // 已回滚

const ISSUER = 'ihui-ai'
const ALG = 'HS256'
/** 旧密钥宽限期，默认 1 天 (覆盖 access token 短期重叠) */
const DEFAULT_GRACE_PERIOD_SEC = 24 * 3600
/** 灰度比例 */
const DEFAULT_CANARY_RATIO = 0.1

/** Redis 持久化 key */
const REDIS_STATE_KEY = 'jwt:key-rotation:state'
/** Redis state TTL = gracePeriodSec * 2(确保宽限期结束后状态自然过期) */

/** 序列化用接口(Uint8Array 转 base64 便于 JSON) */
interface SerializedKeyVersion {
  version: number
  keyB64: string
  createdAt: number
  expiresAt: number
  fingerprint: string
}
interface SerializedState {
  current: SerializedKeyVersion
  previous: SerializedKeyVersion | null
  phase: RotationPhase
  advanceRatio: number
  gracePeriodSec: number
}

/** Uint8Array → base64 字符串 */
function bytesToB64(bytes: Uint8Array): string {
  return Buffer.from(bytes).toString('base64')
}
/** base64 字符串 → Uint8Array */
function b64ToBytes(b64: string): Uint8Array {
  return new Uint8Array(Buffer.from(b64, 'base64'))
}
/** KeyVersion → SerializedKeyVersion */
function serializeKeyVersion(kv: KeyVersion): SerializedKeyVersion {
  return {
    version: kv.version,
    keyB64: bytesToB64(kv.key),
    createdAt: kv.createdAt,
    expiresAt: kv.expiresAt,
    fingerprint: kv.fingerprint,
  }
}
/** SerializedKeyVersion → KeyVersion */
function deserializeKeyVersion(skv: SerializedKeyVersion): KeyVersion {
  return {
    version: skv.version,
    key: b64ToBytes(skv.keyB64),
    createdAt: skv.createdAt,
    expiresAt: skv.expiresAt,
    fingerprint: skv.fingerprint,
  }
}

/**
 * JWT 密钥轮换协调器。
 *
 * @example
 * const rotator = getJwtKeyRotator();
 * // 轮换: 旧密钥进入宽限期，新密钥用于签发
 * rotator.rotateKey(new TextEncoder().encode(process.env.JWT_SECRET_V2));
 * // 验证: 自动尝试 current 与 previous (宽限期内)
 * const payload = await rotator.verifyWithGracePeriod(token);
 */
export class JwtKeyRotator {
  private current: KeyVersion
  private previous: KeyVersion | null = null
  private phase: RotationPhase = 'stable'
  private readonly gracePeriodSec: number
  private advanceRatio = 1.0
  private readonly redis: IORedis | null
  /** Redis 状态加载完成 promise；状态变更方法需 await 此 promise */
  private readonly readyPromise: Promise<void>

  constructor(
    options: {
      initialKey?: Uint8Array
      gracePeriodSec?: number
      /** Redis 客户端(可选),用于持久化轮换状态 */
      redis?: IORedis
    } = {},
  ) {
    this.gracePeriodSec = options.gracePeriodSec ?? DEFAULT_GRACE_PERIOD_SEC
    this.redis = options.redis ?? null
    const key = options.initialKey ?? getJwtSecret()
    const now = Date.now()
    this.current = {
      version: 1,
      key,
      createdAt: now,
      expiresAt: now + this.gracePeriodSec * 1000,
      fingerprint: fingerprint(key),
    }
    // 尝试从 Redis 恢复状态(异步,不阻塞构造;恢复成功会覆盖默认 current)
    this.readyPromise = this._loadStateFromRedis()
  }

  /** 等待 Redis 状态加载完成 */
  get ready(): Promise<void> {
    return this.readyPromise
  }

  /**
   * 从 Redis 加载持久化的轮换状态。
   * Redis 故障 / key 不存在 → 保持构造函数默认值(降级到 env JWT_SECRET)。
   */
  private async _loadStateFromRedis(): Promise<void> {
    if (!this.redis) return
    try {
      const raw = await this.redis.get(REDIS_STATE_KEY)
      if (!raw) return
      const state = JSON.parse(raw) as SerializedState
      // 校验基本字段
      if (!state.current || typeof state.current.keyB64 !== 'string') return
      if (
        state.phase &&
        !['stable', 'canary', 'rollout', 'deprecating', 'rotated', 'rolled_back'].includes(
          state.phase,
        )
      )
        return
      this.current = deserializeKeyVersion(state.current)
      this.previous = state.previous ? deserializeKeyVersion(state.previous) : null
      this.phase = state.phase
      this.advanceRatio = typeof state.advanceRatio === 'number' ? state.advanceRatio : 1.0
    } catch (err) {
      // 降级:Redis 异常或 JSON 解析失败,保持构造函数默认值
      console.warn('[jwt-rotation] 从 Redis 加载状态失败,使用 env 默认密钥:', err)
    }
  }

  /**
   * 持久化当前状态到 Redis。
   * Redis 故障 → 仅 warn,不抛错(不阻塞业务)。
   */
  private async _persistStateToRedis(): Promise<void> {
    if (!this.redis) return
    try {
      const state: SerializedState = {
        current: serializeKeyVersion(this.current),
        previous: this.previous ? serializeKeyVersion(this.previous) : null,
        phase: this.phase,
        advanceRatio: this.advanceRatio,
        gracePeriodSec: this.gracePeriodSec,
      }
      // TTL = gracePeriodSec * 2,确保宽限期结束后状态自然过期
      await this.redis.set(REDIS_STATE_KEY, JSON.stringify(state), 'EX', this.gracePeriodSec * 2)
    } catch (err) {
      console.warn('[jwt-rotation] 持久化状态到 Redis 失败(仅内存模式):', err)
    }
  }

  /**
   * 获取当前活跃密钥 (用于签发新 token)。
   *
   * 2026-11-11 DBG-22:改 async 并先 await readyPromise —— 同步版从不等待 Redis
   * 状态恢复,轮换窗口内会返回过期的 env 默认密钥/版本。
   */
  async getActiveKey(): Promise<Uint8Array> {
    await this.readyPromise
    return this.current.key
  }

  /** 获取当前版本号(见 DBG-22:须等待 Redis 状态恢复后才可信)。 */
  async getActiveVersion(): Promise<number> {
    await this.readyPromise
    return this.current.version
  }

  /** 获取当前阶段。 */
  getPhase(): RotationPhase {
    return this.phase
  }

  /** 获取灰度比例 (0~1)。 */
  getAdvanceRatio(): number {
    return this.advanceRatio
  }

  /** 获取可用于验证的密钥列表 (current + 宽限期内的 previous)。 */
  getVerificationKeys(): KeyVersion[] {
    const keys: KeyVersion[] = [this.current]
    if (this.previous && this.previous.expiresAt > Date.now()) {
      keys.push(this.previous)
    }
    return keys
  }

  /**
   * 开始一次轮换：生成新版本，旧版本进入宽限期 (canary 阶段)。
   * 此后签发使用新密钥，验证同时接受新旧密钥。
   */
  async rotateKey(newKey: Uint8Array): Promise<KeyVersion> {
    await this.readyPromise
    const now = Date.now()
    // 旧密钥进入宽限期
    this.previous = {
      version: this.current.version,
      key: this.current.key,
      createdAt: this.current.createdAt,
      expiresAt: now + this.gracePeriodSec * 1000,
      fingerprint: this.current.fingerprint,
    }
    const newVersion: KeyVersion = {
      version: this.current.version + 1,
      key: newKey,
      createdAt: now,
      expiresAt: now + this.gracePeriodSec * 1000,
      fingerprint: fingerprint(newKey),
    }
    this.current = newVersion
    this.phase = 'canary'
    this.advanceRatio = DEFAULT_CANARY_RATIO
    void this._persistStateToRedis()
    return newVersion
  }

  /**
   * 推进灰度比例。ratio >= 1 时进入 stable 阶段。
   * @returns 实际生效的比例 (0~1)
   */
  async advanceRollout(ratio: number): Promise<number> {
    await this.readyPromise
    const r = Math.max(0, Math.min(1, ratio))
    this.advanceRatio = r
    if (r >= 1) {
      this.phase = 'stable'
    } else if (r > DEFAULT_CANARY_RATIO) {
      this.phase = 'rollout'
    }
    void this._persistStateToRedis()
    return r
  }

  /**
   * 完成轮换：清除旧密钥 (不再接受 previous 验证)。
   */
  async complete(): Promise<void> {
    await this.readyPromise
    this.previous = null
    this.phase = 'rotated'
    this.advanceRatio = 1.0
    void this._persistStateToRedis()
  }

  /**
   * 回滚到上一版本。
   * @returns 回滚后的密钥版本；无上一版本时返回 null
   */
  async rollback(): Promise<KeyVersion | null> {
    await this.readyPromise
    if (!this.previous) return null
    const rolledBack = this.previous
    this.current = rolledBack
    this.previous = null
    this.phase = 'rolled_back'
    this.advanceRatio = 1.0
    void this._persistStateToRedis()
    return rolledBack
  }

  /**
   * 使用当前活跃密钥签发 access token。
   */
  async signAccessToken(payload: JWTPayload): Promise<string> {
    // DBG-21 同根因:未 await readyPromise 时签发也会用内存默认(env)密钥,
    // Redis 恢复后该密钥不在验证集合内 ⇒ 轮换窗口签发的 token 批量 401。
    await this.readyPromise
    return new SignJWT({
      phone: payload.phone,
      familyId: payload.familyId,
      roleId: payload.roleId,
    })
      .setProtectedHeader({ alg: ALG })
      .setSubject(payload.userId)
      .setIssuer(ISSUER)
      .setAudience(AUDIENCE)
      .setIssuedAt()
      .setExpirationTime(`${ACCESS_TOKEN_TTL_SECONDS}s`)
      .sign(this.current.key)
  }

  /**
   * 验证 access token，支持宽限期：先尝试 current，失败再尝试 previous。
   * 拒绝 refresh token 被当作 access token。
   */
  async verifyWithGracePeriod(token: string): Promise<JWTPayload> {
    // DBG-21:先等 Redis 轮换状态载入完成,否则窗口内 getVerificationKeys() 只有
    // env 默认密钥,已轮换(V2)签发的 token 会批量 401。
    await this.readyPromise
    const keys = this.getVerificationKeys()
    let lastErr: unknown = null
    for (const kv of keys) {
      try {
        const { payload } = await jwtVerify(token, kv.key, {
          issuer: ISSUER,
          audience: AUDIENCE,
          algorithms: [ALG],
        })
        if (payload.type === 'refresh' || payload.type === 'ws' || payload.type === 'host') {
          // 2026-10-31 安全强化第 18 批(F3):ws ticket 与 refresh 一并拒 —— 单向
          // 隔离是半成品,ticket 泄漏后可在 TTL 内当 access 打全 REST
          throw new Error('refresh/ws ticket 不能用作 access token')
        }
        if (!payload.sub) {
          // 与 jwt.ts verifyAccessToken 同口径:缺 subject 即拒(key-rotation 链此前连这层都没有)
          throw new Error('invalid access token: missing subject')
        }
        return {
          userId: payload.sub ?? '',
          phone: String(payload.phone ?? ''),
          familyId: String(payload.familyId ?? ''),
          roleId: Number(payload.roleId ?? 0),
        }
      } catch (err) {
        lastErr = err
      }
    }
    throw lastErr instanceof Error ? lastErr : new Error('token 验证失败')
  }

  /**
   * 检查当前密钥是否即将过期 / 已过期。
   */
  checkExpiring(): {
    currentVersion: number
    fingerprint: string
    expiresAt: number
    remainingSec: number
    needsRotation: boolean
    expired: boolean
  } {
    const now = Date.now()
    const remainingSec = Math.floor((this.current.expiresAt - now) / 1000)
    const warningSec = Math.floor(this.gracePeriodSec / 3)
    return {
      currentVersion: this.current.version,
      fingerprint: this.current.fingerprint,
      expiresAt: this.current.expiresAt,
      remainingSec,
      needsRotation: remainingSec < warningSec,
      expired: remainingSec <= 0,
    }
  }

  /** 统计信息。 */
  getStats(): {
    currentVersion: number
    previousVersion: number | null
    phase: RotationPhase
    advanceRatio: number
    verificationKeyCount: number
  } {
    return {
      currentVersion: this.current.version,
      previousVersion: this.previous ? this.previous.version : null,
      phase: this.phase,
      advanceRatio: this.advanceRatio,
      verificationKeyCount: this.getVerificationKeys().length,
    }
  }
}

/** 计算密钥指纹 (sha256 前 16 位)。 */
function fingerprint(key: Uint8Array): string {
  return createHash('sha256').update(key).digest('hex').slice(0, 16)
}

// ---------------------------------------------------------------------------
// 默认单例 + 便捷函数
// ---------------------------------------------------------------------------

let defaultRotator: JwtKeyRotator | null = null

/** 获取默认轮换器单例。 */
export function getJwtKeyRotator(): JwtKeyRotator {
  if (!defaultRotator) defaultRotator = new JwtKeyRotator()
  return defaultRotator
}

/** 便捷：轮换密钥。 */
export async function rotateJwtKey(newKey: Uint8Array): Promise<KeyVersion> {
  return getJwtKeyRotator().rotateKey(newKey)
}

/** 便捷：获取当前活跃密钥(见 DBG-22:async,等待 Redis 状态恢复)。 */
export async function getActiveJwtKey(): Promise<Uint8Array> {
  return getJwtKeyRotator().getActiveKey()
}

/** 便捷：带宽限期验证 access token。 */
export async function verifyTokenWithGracePeriod(token: string): Promise<JWTPayload> {
  return getJwtKeyRotator().verifyWithGracePeriod(token)
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
