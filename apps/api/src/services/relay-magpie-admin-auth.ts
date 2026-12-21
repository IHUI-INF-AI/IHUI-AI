// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‌​​​​‌‍‍​‌​​‌​​​‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌‌​‌‌‌‍‌‍​‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌​​​‌​​‍‌​‌‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌‌‍‍‍‌‌‌​​‍​‌‌‌​​​‍‌‌​‌‌‌​‍‌‍‌​‌‌​‌‍‌‍‍‌‌​‌‌‌‍‌‍​‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌‌‍‌​‌‌‌​‌‍‌​⁠

/**
 * Magpie Management API 鉴权（对标 Magpie `/v1/magpie/admin/*`，2026-12-21）。
 *
 * 规则（与参考行为一致）：
 * - 只接受用户自建网关 Key（developer_api_keys）且 permissions 含 `magpie:admin:local|any`；
 * - 无 Key 401；非管理 Key 403 `gateway_key_not_admin`；禁用/过期/密钥不符 401；
 * - 任何带 `Origin` 或 `Sec-Fetch-*` 头的请求一律 403（浏览器永不可调用，含同源页面）；
 * - 本机回环访问使用非回环 Host（域名重绑定）一律 403；
 * - `local` 仅允许回环 IP，`any` 允许网络访问（共享开启与否由部署层网关决定）。
 */
import type { FastifyRequest } from 'fastify'
import { eq } from 'drizzle-orm'
import { developerApiKeys } from '@ihui/database'
import { dbRead } from '../db/index.js'
import { verifySecret } from '../utils/api-key-hash.js'
import { parseApiCredential } from '../utils/api-key-credential.js'

export const MAGPIE_ADMIN_LOCAL = 'magpie:admin:local'
export const MAGPIE_ADMIN_ANY = 'magpie:admin:any'
export const MAGPIE_LIBRARY_LOCAL = 'magpie:library:local'
export const MAGPIE_LIBRARY_ANY = 'magpie:library:any'

export type MagpieAdminScope = 'local' | 'any'

export class MagpieAdminError extends Error {
  statusCode: number
  code: string
  constructor(message: string, statusCode: number, code: string) {
    super(message)
    this.name = 'MagpieAdminError'
    this.statusCode = statusCode
    this.code = code
  }
}

export interface MagpieAdminCaller {
  keyId: string
  userId: string
  keyName: string
  keyPrefix: string
  scope: MagpieAdminScope
  permissions: string[]
}

export function permissionsOf(raw: unknown): string[] {
  if (Array.isArray(raw)) return raw.filter((v): v is string => typeof v === 'string')
  if (typeof raw === 'string') {
    try {
      return permissionsOf(JSON.parse(raw))
    } catch {
      return []
    }
  }
  return []
}

export function adminScopeOf(permissions: string[]): MagpieAdminScope | null {
  if (permissions.includes(MAGPIE_ADMIN_ANY)) return 'any'
  if (permissions.includes(MAGPIE_ADMIN_LOCAL)) return 'local'
  return null
}

export function libraryScopeOf(permissions: string[]): MagpieAdminScope | null {
  if (permissions.includes(MAGPIE_LIBRARY_ANY)) return 'any'
  if (permissions.includes(MAGPIE_LIBRARY_LOCAL)) return 'local'
  return null
}

export function isLoopbackIp(ip: string | undefined | null): boolean {
  const text = String(ip ?? '')
    .trim()
    .toLowerCase()
  if (!text) return false
  return (
    text === '127.0.0.1' || text === '::1' || text === '::ffff:127.0.0.1' || text.startsWith('127.')
  )
}

export function isLoopbackHost(hostHeader: string | undefined | null): boolean {
  let host = String(hostHeader ?? '')
    .trim()
    .toLowerCase()
  if (!host) return false
  if (host.startsWith('[')) {
    const end = host.indexOf(']')
    if (end === -1) return false
    host = host.slice(1, end)
  } else {
    const colon = host.lastIndexOf(':')
    if (colon > 0 && host.indexOf(':') === colon) host = host.slice(0, colon)
  }
  return (
    host === 'localhost' || host === '127.0.0.1' || host === '::1' || host.endsWith('.localhost')
  )
}

export function hasBrowserHeaders(rawHeaders: Record<string, unknown>): boolean {
  if ('origin' in rawHeaders && rawHeaders.origin !== undefined) return true
  for (const name of Object.keys(rawHeaders)) {
    if (name.toLowerCase().startsWith('sec-fetch-')) return true
  }
  return false
}

/** 浏览器头与域名重绑定闸（在查库前执行）。 */
export function assertMagpieAdminRequestAllowed(request: FastifyRequest): void {
  const headers = (request.headers ?? {}) as Record<string, unknown>
  if (hasBrowserHeaders(headers)) {
    throw new MagpieAdminError('Management API 不接受浏览器请求', 403, 'browser_forbidden')
  }
  if (isLoopbackIp(request.ip) && !isLoopbackHost(String(headers.host ?? ''))) {
    throw new MagpieAdminError('回环访问必须使用本机 Host', 403, 'gateway_key_rebind')
  }
}

export function credentialAndSecretOf(request: FastifyRequest): {
  credential: string | null
  secret: string | null
} {
  const auth = request.headers.authorization
  const bearer = typeof auth === 'string' && auth.startsWith('Bearer ') ? auth.slice(7).trim() : ''
  const xKey = request.headers['x-api-key']
  const raw = bearer || (typeof xKey === 'string' ? xKey.trim() : '')
  const xSecret = request.headers['x-api-secret']
  const headerSecret = typeof xSecret === 'string' && xSecret.trim() ? xSecret.trim() : null
  if (!raw) return { credential: null, secret: null }
  const parsed = parseApiCredential(raw)
  return {
    credential: parsed.looksLikeApiKey ? parsed.key : raw,
    secret: parsed.secret || headerSecret,
  }
}

export interface AdminKeyRecord {
  id: string
  userId: string
  name: string
  key: string
  secret: string
  status: string
  permissions: unknown
  expiresAt?: Date | string | null
}

/** 纯判定：对已读出的一行网关 Key 校验密文/状态/过期/管理级别与 local 作用域。 */
export function verifyGatewayAdminRecord(
  row: AdminKeyRecord | undefined | null,
  secret: string | null,
  requestIp: string | undefined | null,
): MagpieAdminCaller {
  if (!row) throw new MagpieAdminError('网关 Key 无效或已删除', 401, 'gateway_key_invalid')
  if (row.status !== 'active') {
    throw new MagpieAdminError('网关 Key 已停用', 401, 'gateway_key_disabled')
  }
  if (row.expiresAt) {
    const expiry = row.expiresAt instanceof Date ? row.expiresAt : new Date(String(row.expiresAt))
    if (!Number.isNaN(expiry.getTime()) && expiry.getTime() <= Date.now()) {
      throw new MagpieAdminError('网关 Key 已过期', 401, 'gateway_key_expired')
    }
  }
  if (!secret || !verifySecret(secret, row.secret)) {
    throw new MagpieAdminError('网关 Key 密钥不正确', 401, 'gateway_key_invalid')
  }
  const permissions = permissionsOf(row.permissions)
  const scope = adminScopeOf(permissions)
  if (!scope) {
    throw new MagpieAdminError('该网关 Key 没有管理权限', 403, 'gateway_key_not_admin')
  }
  if (scope === 'local' && !isLoopbackIp(requestIp)) {
    throw new MagpieAdminError('该管理 Key 仅允许本机访问', 403, 'gateway_key_local_only')
  }
  return {
    keyId: row.id,
    userId: row.userId,
    keyName: row.name,
    keyPrefix: row.key,
    scope,
    permissions,
  }
}

export async function authenticateMagpieAdmin(request: FastifyRequest): Promise<MagpieAdminCaller> {
  assertMagpieAdminRequestAllowed(request)
  const { credential, secret } = credentialAndSecretOf(request)
  if (!credential) {
    throw new MagpieAdminError('需要网关 Key', 401, 'gateway_key_required')
  }
  const [row] = await dbRead
    .select({
      id: developerApiKeys.id,
      userId: developerApiKeys.userId,
      name: developerApiKeys.name,
      key: developerApiKeys.key,
      secret: developerApiKeys.secret,
      status: developerApiKeys.status,
      permissions: developerApiKeys.permissions,
      expiresAt: developerApiKeys.expiresAt,
    })
    .from(developerApiKeys)
    .where(eq(developerApiKeys.key, credential))
    .limit(1)
  return verifyGatewayAdminRecord(row as AdminKeyRecord | undefined, secret, request.ip)
}
