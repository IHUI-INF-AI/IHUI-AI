// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 网关 Key 管理端与用户端共用的视图脱敏、MCP 白名单入参校验与调用者构造。
 * 仅暴露后台表单需要的字段，绝不返回 secret 或 permissions 原文；归属校验仍由
 * `relay-magpie-gateway-keys.ts` 的 `requireOwnedRow` 统一完成。
 */
import type { FastifyRequest } from 'fastify'
import { z } from 'zod'
import { MagpieAdminError, type MagpieAdminCaller } from './relay-magpie-admin-auth.js'

export interface GatewayKeyView {
  id: string
  name: string
  keyMasked: string
  enabled: boolean
  modelsUnrestricted: boolean
  modelCount: number
  mcp: string[]
  mcpAll: boolean
}

interface GatewayKeyViewRow {
  id: string
  name: string
  keyMasked: string
  enabled: boolean
  modelsUnrestricted: boolean
  models?: unknown
  mcp?: unknown
}

/** 列表脱敏：只保留后台表单需要的字段，不暴露 permissions 原文与 secret。 */
export function sanitizeGatewayKeyView(row: GatewayKeyViewRow): GatewayKeyView {
  const mcpRaw = row.mcp
  const mcp = Array.isArray(mcpRaw) ? mcpRaw.filter((x): x is string => typeof x === 'string') : []
  const modelCount = Array.isArray(row.models) ? row.models.length : 0
  return {
    id: row.id,
    name: row.name,
    keyMasked: row.keyMasked,
    enabled: row.enabled,
    modelsUnrestricted: row.modelsUnrestricted,
    modelCount,
    mcp,
    mcpAll: mcp.length === 0,
  }
}

export const gatewayKeyMcpBodySchema = z
  .object({
    mcp: z.union([z.array(z.string()), z.string(), z.null()]),
  })
  .strict()

/** 网页管理端 / 开发者自助端共用调用者构造；只用于当前登录用户自己的 Key。 */
export function buildGatewayKeyWebCaller(
  userId: string,
  source: 'admin-web' | 'developer-web',
): MagpieAdminCaller {
  return {
    keyId: source,
    userId,
    keyName: source,
    keyPrefix: '',
    scope: 'any',
    permissions: source === 'admin-web' ? ['magpie:admin:any'] : ['magpie:gateway:user'],
  }
}

export function gatewayKeyCallerFromRequest(
  request: FastifyRequest,
  source: 'admin-web' | 'developer-web' = 'admin-web',
): MagpieAdminCaller {
  const userId = request.jwtPayload?.userId
  if (!userId) throw new MagpieAdminError('需要管理员登录', 401, 'admin_login_required')
  return buildGatewayKeyWebCaller(userId, source)
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
