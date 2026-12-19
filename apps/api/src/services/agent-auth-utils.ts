// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * Agent OAuth 认证工具。
 * 迁移自 v1.0.2-sealed: server/app/utils/agent_auth_utils.py
 *
 * 提供:
 * - loadAgentOAuthConfig: 加载 OAuth 配置（环境变量优先）
 * - getAgentAccessToken: 获取 access_token（带内存缓存, RS256 JWT 签发）
 *
 * 环境变量:
 * - AGENT_OAUTH_APP_ID / AGENT_PUBLIC_KEY_ID / AGENT_PRIVATE_KEY(_PATH)
 * - AGENT_OAUTH_APP_AUD (默认 api.agent.cn，不能带 https://)
 * - AGENT_API_BASE (默认由 AGENT_PLATFORM_HOST 推导)
 * - AGENT_OAUTH_TOKEN_URL (默认 ${AGENT_API_BASE}/api/permission/oauth2/token)
 */

import { errorMessage } from '@ihui/shared/utils/error-messages'
import { env } from 'node:process'
import { readFileSync } from 'node:fs'
import { createPrivateKey, randomUUID, type KeyObject } from 'node:crypto'
import { SignJWT } from 'jose'
import { AGENT_PLATFORM_INTEGRATION_ENABLED } from '../lib/agent-platform.js'
import { UPSTREAM_API_BASE, UPSTREAM_OAUTH_AUD, UPSTREAM_WWW_BASE } from '../lib/upstream-config.js'

const TOKEN_TTL = 86399 // 24h - 1s, 与原平台 JWT 流程一致


/**
 * JWT 的 aud 必须是 `api.agent.cn`（不带协议）。
 * 官方文档示例与实测均如此；带 `https://` 会被 Agent 以 invalid_client 拒绝。
 */


/** 缓存分槽上限:每个 (clientId, userUuid, scope) 一套 token,防止无界增长。 */
const MAX_CACHED_TOKENS = 200

interface CachedToken {
  token: string
  expireTime: number
}

/**
 * 内存缓存(F-270):**按 `clientId|userUuid|scope` 分槽**,不是全局单槽。
 *
 * access_token 是按 JWT 里的 `session_name=userUuid`(以及申请 scope)签发的,
 * 把它放在一个模块级单槽里意味着"A 的 token 会被当 B 的返回"—— 越权/身份错配,
 * 而响应上完全同形。分槽后每个主体各自命中自己的缓存。
 */
const tokenCache = new Map<string, CachedToken>()

function cacheKeyOf(clientId: string, userUuid: string | null, scope: string | null): string {
  // `app` 占位符与真实 userUuid 不会撞:uuid 不含该字面形态且段间有 `|` 分隔。
  return `${clientId}|${userUuid ?? 'app'}|${scope ?? ''}`
}

function readCachedToken(key: string, now: number): string | null {
  const hit = tokenCache.get(key)
  if (!hit) return null
  if (hit.expireTime <= now) {
    tokenCache.delete(key)
    return null
  }
  // 命中后重插:Map 迭代序即淘汰序,让最近使用的槽排到队尾。
  tokenCache.delete(key)
  tokenCache.set(key, hit)
  return hit.token
}

function writeCachedToken(key: string, token: string, expireTime: number): void {
  tokenCache.delete(key)
  tokenCache.set(key, { token, expireTime })
  while (tokenCache.size > MAX_CACHED_TOKENS) {
    const oldest = tokenCache.keys().next().value
    if (oldest === undefined) break
    tokenCache.delete(oldest)
  }
}

export interface AgentOAuthConfig {
  clientType: 'jwt'
  clientId: string
  agentWwwBase: string
  agentApiBase: string
  privateKey: string
  publicKeyId: string
}

function strToPrivateKey(pem: string): KeyObject {
  // jose v6 不再接受 Uint8Array，必须先解析成 Node KeyObject。
  return createPrivateKey(pem)
}

/** .env 里的 PEM 常用 `\n` 转义；也兼容真实换行与文件路径。 */
function normalizePrivateKey(pem: string): string {
  return pem.replace(/\\n/g, '\n').trim()
}

function resolveAgentPrivateKey(): string | null {
  const inline = env.AGENT_PRIVATE_KEY?.trim()
  if (inline) return normalizePrivateKey(inline)
  const filePath = env.AGENT_PRIVATE_KEY_PATH?.trim()
  if (!filePath) return null
  try {
    return normalizePrivateKey(readFileSync(filePath, 'utf8'))
  } catch (e) {
    console.error(
      '[agent-auth-utils] 读取 AGENT_PRIVATE_KEY_PATH 失败:',
      errorMessage(e),
    )
    return null
  }
}

/** JWT aud 规范化：由 AGENT_PLATFORM_HOST 推导，兼容带协议的误配值。 */
function normalizeAgentAud(value: string | undefined): string {
  return (value ?? UPSTREAM_OAUTH_AUD)
    .replace(/^https?:\/\//, '')
    .replace(/\/$/, '')
}

/** 加载 Agent OAuth 配置（环境变量优先） */
export function loadAgentOAuthConfig(): AgentOAuthConfig | null {
  if (!AGENT_PLATFORM_INTEGRATION_ENABLED) return null
  const clientId = env.AGENT_OAUTH_APP_ID
  const publicKeyId = env.AGENT_PUBLIC_KEY_ID
  const privateKey = resolveAgentPrivateKey()
  if (!clientId || !publicKeyId || !privateKey) return null
  return {
    clientType: 'jwt',
    clientId,
    agentWwwBase: UPSTREAM_WWW_BASE,
    agentApiBase: env.AGENT_API_BASE ?? UPSTREAM_API_BASE,
    privateKey,
    publicKeyId,
  }
}

/** 从环境变量/私钥文件获取私钥 */
export function getPrivateKey(): string | null {
  return resolveAgentPrivateKey()
}

/** 生成 RS256 签名的 JWT token */
async function buildJwtToken(userUuid: string | null, privateKey: string): Promise<string> {
  const clientId = env.AGENT_OAUTH_APP_ID
  const publicKeyId = env.AGENT_PUBLIC_KEY_ID
  if (!clientId || !publicKeyId) throw new Error('AGENT_OAUTH_APP_ID/AGENT_PUBLIC_KEY_ID 未配置')

  const now = Math.floor(Date.now() / 1000)
  const payload: Record<string, string | number> = {
    iss: clientId,
    aud: normalizeAgentAud(env.AGENT_OAUTH_APP_AUD),
    iat: now,
    exp: now + TOKEN_TTL,
    jti: randomUUID().replace(/-/g, ''),
  }
  if (userUuid) payload.session_name = userUuid

  return await new SignJWT(payload)
    .setProtectedHeader({ alg: 'RS256', kid: publicKeyId, typ: 'JWT' })
    .sign(strToPrivateKey(privateKey))
}

/**
 * 获取 Agent 访问令牌（异步, 带内存缓存）。
 * 流程:
 * 1. 检查缓存中的 token 是否有效（未过期且非强制刷新）
 * 2. 生成 JWT token（RS256）
 * 3. 调用 Agent 授权接口换取 access_token
 * 4. 缓存 token 以便后续使用
 */
export async function getAgentAccessToken(
  options: {
    userUuid?: string | null
    privateKey?: string | null
    forceRefresh?: boolean
    /** 申请的最小权限范围;参与缓存分槽 —— 不同 scope 不得复用同一 token。 */
    scope?: string | null
  } = {},
): Promise<string | null> {
  if (!AGENT_PLATFORM_INTEGRATION_ENABLED) return null
  const {
    userUuid = null,
    privateKey: pkOverride = null,
    forceRefresh = false,
    scope = null,
  } = options
  try {
    const now = Math.floor(Date.now() / 1000)

    const clientId = env.AGENT_OAUTH_APP_ID
    const publicKeyId = env.AGENT_PUBLIC_KEY_ID
    const privateKey = pkOverride ?? getPrivateKey()
    if (!clientId || !publicKeyId || !privateKey) {
      throw new Error(
        'JWT 配置不完整 (AGENT_OAUTH_APP_ID/AGENT_PUBLIC_KEY_ID/AGENT_PRIVATE_KEY(_PATH))',
      )
    }

    const cacheKey = cacheKeyOf(clientId, userUuid, scope)
    if (!forceRefresh) {
      const cached = readCachedToken(cacheKey, now)
      if (cached) return cached
    }

    const jwtToken = await buildJwtToken(userUuid, privateKey)
    const tokenUrl =
      env.AGENT_OAUTH_TOKEN_URL ??
      `${env.AGENT_API_BASE ?? UPSTREAM_API_BASE}/api/permission/oauth2/token`
    const resp = await fetch(tokenUrl, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${jwtToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
        duration_seconds: TOKEN_TTL,
      }),
    })
    if (!resp.ok) {
      throw new Error(`Agent 授权接口 HTTP ${resp.status}`)
    }
    const result = (await resp.json()) as { access_token?: string; expires_in?: number }
    if (!result.access_token) {
      throw new Error('Agent 授权响应缺少 access_token')
    }
    // Agent 的 expires_in 实测是「绝对过期 Unix 时间戳」，不是 duration；
    // 兼容少量返回 duration 的旧响应，避免把 24h token 缓存成几十年。
    const nowAfter = Math.floor(Date.now() / 1000)
    const rawExpires = Number(result.expires_in)
    const expiresAt =
      Number.isFinite(rawExpires) && rawExpires > 1_000_000_000
        ? rawExpires - 60
        : nowAfter + (Number.isFinite(rawExpires) && rawExpires > 0 ? rawExpires : TOKEN_TTL) - 60
    writeCachedToken(cacheKey, result.access_token, Math.max(nowAfter + 60, expiresAt))
    return result.access_token
  } catch (e) {
    console.error(
      '[agent-auth-utils] getAgentAccessToken 失败:',
      errorMessage(e),
    )
    return null
  }
}

/** 清除内存中的 token 缓存（供强制刷新或测试使用） */
export function clearTokenCache(): void {
  tokenCache.clear()
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
