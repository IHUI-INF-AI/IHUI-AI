// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‌​​​​‌‍‍​‌​​‌​​​‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌‌​‌‌‌‍‌‍​‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌​​​‌​​‍‌​‌‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌‌‍‍‍‌‌‌​​‍​‌‌‌​​​‍‌‌​‌‌‌​‍‌‍‌​‌‌​‌‍‌‍‍‌‌​‌‌‌‍‌‍​‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌‌‍‌​‌‌‌​‌‍‌​⁠

/**
 * Magpie Management API「Gateway keys」服务（2026-12-21）。
 *
 * 直接管理平台 `developer_api_keys` 表：把 Magpie 的 models-key / accounts-key / mcp-key /
 * access-key / add-key / rename-key / on / off / rotate-key / remove-key / limit-key
 * 映射到现有网关 Key 体系（不新建第二套 Key 存储）。
 * - 管理列表永远不回传 secret（仅新增/轮换的一次性应答返回组合凭据 `ihui_xxx.sk_yyy`）；
 * - 管理 API 自身不能给任意 Key 提升 admin/library 级别，admin 级别只由管理员 JWT 接口授予；
 * - models 白名单复用 allowedModels（all = null，none = 专用禁止哨兵）。
 */
import { readFileSync } from 'node:fs'
import { and, desc, eq } from 'drizzle-orm'
import { z } from 'zod'
import {
  aiModelConfig,
  aiModelConfigModels,
  developerApiKeys,
  type DeveloperApiKey,
} from '@ihui/database'
import { db, dbRead } from '../db/index.js'
import { generateApiKey, hashSecret } from '../utils/api-key-hash.js'
import { composeApiCredential } from '../utils/api-key-credential.js'
import { libraryConfigPath } from './relay-library-paths.js'
import {
  MagpieAdminError,
  adminScopeOf,
  libraryScopeOf,
  permissionsOf,
  type MagpieAdminCaller,
} from './relay-magpie-admin-auth.js'
import {
  cleanKeyMcpList,
  MAGPIE_MODELS_NONE,
  MAGPIE_MODELS_NONE_PERMISSION as TOKEN_MODELS_NONE,
} from './relay-magpie-key-mcp.js'

const PREFIX_ACCOUNTS = 'magpie:accounts:'
const PREFIX_MCP = 'magpie:mcp:'
const PREFIX_ACCESS = 'magpie:access:'
const PREFIX_KINDS = 'magpie:kinds:'

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i

function maskGatewayKey(key: string): string {
  if (key.length <= 14) return `${key.slice(0, 4)}***`
  return `${key.slice(0, 10)}…${key.slice(-4)}`
}

function encodeMeta(value: unknown): string {
  return encodeURIComponent(JSON.stringify(value ?? null))
}

function decodeMeta<T>(raw: string): T | undefined {
  try {
    return JSON.parse(decodeURIComponent(raw)) as T
  } catch {
    return undefined
  }
}

function setPrefixedPermission(perms: string[], prefix: string, value: unknown): string[] {
  const next = perms.filter((p) => !p.startsWith(prefix))
  if (value !== undefined && value !== null) next.push(`${prefix}${encodeMeta(value)}`)
  return next
}

function readPrefixedPermission<T>(perms: string[], prefix: string): T | undefined {
  const hit = perms.find((p) => p.startsWith(prefix))
  return hit ? decodeMeta<T>(hit.slice(prefix.length)) : undefined
}

function normalizeModelsValue(raw: unknown): unknown {
  if (typeof raw === 'string') {
    const trimmed = raw.trim()
    if (!trimmed || trimmed.toLowerCase() === 'all' || trimmed === '*') return 'all'
    if (trimmed.toLowerCase() === 'none') return 'none'
    return trimmed
      .split(/[\s,]+/)
      .map((s) => s.trim())
      .filter(Boolean)
  }
  if (Array.isArray(raw)) {
    return raw.map((v) => String(v ?? '').trim()).filter(Boolean)
  }
  return raw
}

function normalizeMcpSetting(raw: unknown): string[] | null {
  if (raw === null) return null
  try {
    if (typeof raw === 'string') {
      const trimmed = raw.trim()
      if (!trimmed || trimmed.toLowerCase() === 'all' || trimmed === '*') return null
      const list = trimmed
        .split(/[\s,]+/)
        .map((s) => s.trim())
        .filter(Boolean)
      const cleaned = cleanKeyMcpList(list)
      return cleaned.length > 0 ? cleaned : null
    }
    if (Array.isArray(raw)) {
      const cleaned = cleanKeyMcpList(raw)
      return cleaned.length > 0 ? cleaned : null
    }
  } catch (e) {
    throw new MagpieAdminError(
      e instanceof Error ? e.message : 'mcp 白名单格式不正确',
      400,
      'invalid_mcp_list',
    )
  }
  throw new MagpieAdminError(
    'mcp 必须是数组、all、- 或 null（例如 ["ihui-magpie-search"] 或 ["ihui-magpie-artifacts/publish_artifact"]）',
    400,
    'invalid_mcp_list',
  )
}

function modelListOf(row: DeveloperApiKey): string[] | null {
  const raw = row.allowedModels
  if (!Array.isArray(raw)) return null
  const list = raw.filter((v): v is string => typeof v === 'string')
  if (list.length === 1 && list[0] === MAGPIE_MODELS_NONE) return []
  return list
}

export interface SerializedGatewayKey {
  id: string
  name: string
  key: string
  keyMasked: string
  enabled: boolean
  status: string
  createdAt: Date
  updatedAt: Date
  lastUsedAt: Date | null
  expiresAt: Date | null
  rateLimit: number
  rateLimit5h: number | null
  rateLimit1d: number | null
  rateLimit7d: number | null
  tokenBalance: number
  costBalanceCents: number
  admin: string | null
  library: string | null
  models: string[] | null
  modelsUnrestricted: boolean
  accounts: unknown
  mcp: string[]
  mcpAll: boolean
  access: unknown
  kinds: unknown
  permissions: string[]
}

/** 从 permissions 解析 MCP 白名单；空列表/未配置统一为「全部允许」。 */
export function gatewayKeyMcpSettings(rawPermissions: unknown): {
  mcp: string[]
  mcpAll: boolean
} {
  const permissions = permissionsOf(rawPermissions)
  const raw = readPrefixedPermission<unknown>(permissions, PREFIX_MCP)
  const mcp = Array.isArray(raw) ? raw.filter((x): x is string => typeof x === 'string') : []
  return { mcp, mcpAll: mcp.length === 0 }
}

/** 管理端与用户自助端共用的 MCP 白名单请求体校验。 */
export const gatewayKeyMcpBodySchema = z
  .object({
    mcp: z.union([z.array(z.string()), z.string(), z.null()]),
  })
  .strict()

export interface AdminGatewayKeyView {
  id: string
  name: string
  keyMasked: string
  enabled: boolean
  modelsUnrestricted: boolean
  modelCount: number
  mcp: string[]
  mcpAll: boolean
}

/** 列表脱敏：只保留后台表单需要的字段，不暴露 permissions 原文与 secret。 */
export function sanitizeGatewayKeyForAdmin(row: SerializedGatewayKey): AdminGatewayKeyView {
  const mcp = Array.isArray(row.mcp)
    ? row.mcp.filter((x): x is string => typeof x === 'string')
    : []
  return {
    id: row.id,
    name: row.name,
    keyMasked: row.keyMasked,
    enabled: row.enabled,
    modelsUnrestricted: row.modelsUnrestricted,
    modelCount: row.models?.length ?? 0,
    mcp,
    mcpAll: mcp.length === 0,
  }
}

function serializeGatewayKey(row: DeveloperApiKey): SerializedGatewayKey {
  const permissions = permissionsOf(row.permissions)
  const models = modelListOf(row)
  const mcpSettings = gatewayKeyMcpSettings(permissions)
  return {
    id: row.id,
    name: row.name,
    key: maskGatewayKey(row.key),
    keyMasked: maskGatewayKey(row.key),
    enabled: row.status === 'active',
    status: row.status,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
    lastUsedAt: row.lastUsedAt,
    expiresAt: row.expiresAt,
    rateLimit: row.rateLimit,
    rateLimit5h: row.rateLimit5h,
    rateLimit1d: row.rateLimit1d,
    rateLimit7d: row.rateLimit7d,
    tokenBalance: Number(row.tokenBalance),
    costBalanceCents: Number(row.costBalanceCents),
    admin: adminScopeOf(permissions),
    library: libraryScopeOf(permissions),
    models,
    modelsUnrestricted: models === null,
    accounts: readPrefixedPermission(permissions, PREFIX_ACCOUNTS),
    mcp: mcpSettings.mcp,
    mcpAll: mcpSettings.mcpAll,
    access: readPrefixedPermission(permissions, PREFIX_ACCESS),
    kinds: readPrefixedPermission(permissions, PREFIX_KINDS),
    permissions,
  }
}

function requireKeyId(raw: unknown): string {
  const id = String(raw ?? '').trim()
  if (!id || !UUID_RE.test(id)) {
    throw new MagpieAdminError('网关 Key 不存在', 404, 'gateway_key_not_found')
  }
  return id
}

async function findKeyRow(id: string): Promise<DeveloperApiKey> {
  const [row] = await dbRead
    .select()
    .from(developerApiKeys)
    .where(eq(developerApiKeys.id, id))
    .limit(1)
  if (!row) throw new MagpieAdminError('网关 Key 不存在', 404, 'gateway_key_not_found')
  return row
}

function requireOwnedRow(
  row: DeveloperApiKey | undefined,
  caller: MagpieAdminCaller,
): DeveloperApiKey {
  if (!row || row.userId !== caller.userId) {
    throw new MagpieAdminError('网关 Key 不存在', 404, 'gateway_key_not_found')
  }
  return row
}

export async function listMagpieGatewayKeys(
  caller: MagpieAdminCaller,
): Promise<SerializedGatewayKey[]> {
  const rows = await dbRead
    .select()
    .from(developerApiKeys)
    .where(eq(developerApiKeys.userId, caller.userId))
    .orderBy(desc(developerApiKeys.createdAt))
    .limit(500)
  return rows.map(serializeGatewayKey)
}

export async function getMagpieGatewayKey(
  caller: MagpieAdminCaller,
  rawId: unknown,
): Promise<SerializedGatewayKey> {
  const row = requireOwnedRow(await findKeyRow(requireKeyId(rawId)), caller)
  return serializeGatewayKey(row)
}

export async function addMagpieGatewayKey(
  caller: MagpieAdminCaller,
  body: Record<string, unknown>,
): Promise<{ gatewayKey: SerializedGatewayKey; credential: string }> {
  if (
    body.admin !== undefined ||
    body.adminAccess !== undefined ||
    body.library !== undefined ||
    body.libraryAccess !== undefined ||
    body.permissions !== undefined
  ) {
    throw new MagpieAdminError(
      '管理 API 不能设置 admin 或 library 权限',
      403,
      'admin_permission_forbidden',
    )
  }
  const name = String(body.name ?? '').trim()
  if (!name) throw new MagpieAdminError('Key 名称不能为空', 400, 'invalid_key_name')
  if (name.length > 100) throw new MagpieAdminError('Key 名称最长 100 字', 400, 'invalid_key_name')

  const rawRate = body.rateLimit ?? body.rpm
  const rateLimit =
    rawRate === undefined || rawRate === null
      ? 60
      : Math.max(1, Math.min(100000, Math.trunc(Number(rawRate) || 60)))

  const generated = generateApiKey()
  let permissions: string[] = []
  let allowedModels: string[] | null = null

  if (body.models !== undefined) {
    const normalized = normalizeModelsValue(body.models)
    if (normalized === 'all') {
      allowedModels = null
    } else if (normalized === 'none') {
      allowedModels = [MAGPIE_MODELS_NONE]
      permissions.push(TOKEN_MODELS_NONE)
    } else if (Array.isArray(normalized) && normalized.length > 0) {
      allowedModels = normalized as string[]
    }
  }
  if (body.accounts !== undefined)
    permissions = setPrefixedPermission(permissions, PREFIX_ACCOUNTS, body.accounts)
  if (body.mcp !== undefined)
    permissions = setPrefixedPermission(permissions, PREFIX_MCP, normalizeMcpSetting(body.mcp))
  if (body.access !== undefined)
    permissions = setPrefixedPermission(permissions, PREFIX_ACCESS, body.access)
  if (body.kinds !== undefined)
    permissions = setPrefixedPermission(permissions, PREFIX_KINDS, body.kinds)

  const [row] = await db
    .insert(developerApiKeys)
    .values({
      userId: caller.userId,
      name,
      key: generated.key,
      secret: hashSecret(generated.secret),
      permissions,
      status: 'active',
      rateLimit,
      allowedModels,
    })
    .returning()
  if (!row) throw new MagpieAdminError('创建网关 Key 失败', 500, 'gateway_key_create_failed')
  return {
    gatewayKey: serializeGatewayKey(row),
    credential: composeApiCredential(generated.key, generated.secret),
  }
}

export async function rotateMagpieGatewayKey(
  caller: MagpieAdminCaller,
  body: Record<string, unknown>,
): Promise<{ gatewayKey: SerializedGatewayKey; credential: string }> {
  const existing = requireOwnedRow(await findKeyRow(requireKeyId(body.id)), caller)
  const nextSecret = generateApiKey().secret
  const [row] = await db
    .update(developerApiKeys)
    .set({ secret: hashSecret(nextSecret), updatedAt: new Date() })
    .where(eq(developerApiKeys.id, existing.id))
    .returning()
  if (!row) throw new MagpieAdminError('轮换网关 Key 失败', 500, 'gateway_key_rotate_failed')
  return {
    gatewayKey: serializeGatewayKey(row),
    credential: composeApiCredential(row.key, nextSecret),
  }
}

async function updateMagpieGatewayKey(
  caller: MagpieAdminCaller,
  idRaw: unknown,
  patch: Partial<typeof developerApiKeys.$inferInsert>,
): Promise<SerializedGatewayKey> {
  const existing = requireOwnedRow(await findKeyRow(requireKeyId(idRaw)), caller)
  const [row] = await db
    .update(developerApiKeys)
    .set({ ...patch, updatedAt: new Date() })
    .where(eq(developerApiKeys.id, existing.id))
    .returning()
  if (!row) throw new MagpieAdminError('网关 Key 不存在', 404, 'gateway_key_not_found')
  return serializeGatewayKey(row)
}

export async function renameMagpieGatewayKey(
  caller: MagpieAdminCaller,
  body: Record<string, unknown>,
): Promise<SerializedGatewayKey> {
  const name = String(body.name ?? '').trim()
  if (!name) throw new MagpieAdminError('Key 名称不能为空', 400, 'invalid_key_name')
  if (name.length > 100) throw new MagpieAdminError('Key 名称最长 100 字', 400, 'invalid_key_name')
  return updateMagpieGatewayKey(caller, body.id, { name })
}

export async function setMagpieGatewayKeyEnabled(
  caller: MagpieAdminCaller,
  body: Record<string, unknown>,
  enabled: boolean,
): Promise<SerializedGatewayKey> {
  return updateMagpieGatewayKey(caller, body.id, { status: enabled ? 'active' : 'revoked' })
}

export async function removeMagpieGatewayKey(
  caller: MagpieAdminCaller,
  body: Record<string, unknown>,
): Promise<{ id: string; removed: true }> {
  const existing = requireOwnedRow(await findKeyRow(requireKeyId(body.id)), caller)
  await db.delete(developerApiKeys).where(eq(developerApiKeys.id, existing.id))
  return { id: existing.id, removed: true }
}

export async function setMagpieGatewayKeyModels(
  caller: MagpieAdminCaller,
  body: Record<string, unknown>,
): Promise<SerializedGatewayKey> {
  const existing = requireOwnedRow(await findKeyRow(requireKeyId(body.id)), caller)
  const raw = body.models ?? body.value ?? body.mode
  const normalized = normalizeModelsValue(raw)
  const permissions = permissionsOf(existing.permissions).filter((p) => p !== TOKEN_MODELS_NONE)
  let allowedModels: string[] | null = null
  if (normalized === 'all') {
    allowedModels = null
  } else if (normalized === 'none') {
    allowedModels = [MAGPIE_MODELS_NONE]
    permissions.push(TOKEN_MODELS_NONE)
  } else if (Array.isArray(normalized)) {
    const list = normalized as string[]
    if (list.length === 0) throw new MagpieAdminError('models 列表不能为空', 400, 'invalid_models')
    allowedModels = list
  } else {
    throw new MagpieAdminError('models 必须是 all、none 或模型列表', 400, 'invalid_models')
  }
  return updateMagpieGatewayKey(caller, existing.id, { allowedModels, permissions })
}

export async function setMagpieGatewayKeyLimit(
  caller: MagpieAdminCaller,
  body: Record<string, unknown>,
): Promise<SerializedGatewayKey> {
  const existing = requireOwnedRow(await findKeyRow(requireKeyId(body.id)), caller)
  const patch: Partial<typeof developerApiKeys.$inferInsert> = {}
  const readInt = (raw: unknown, min: number): number | undefined => {
    if (raw === undefined || raw === null || raw === '') return undefined
    const n = Number(raw)
    if (!Number.isFinite(n)) throw new MagpieAdminError('限额必须是数字', 400, 'invalid_limit')
    return Math.max(min, Math.trunc(n))
  }
  const tokenBalance = readInt(body.tokens ?? body.tokenBalance, -1)
  if (tokenBalance !== undefined) patch.tokenBalance = tokenBalance
  const cost = readInt(body.cost ?? body.costBalanceCents, -1)
  if (cost !== undefined) patch.costBalanceCents = cost
  const rateLimit = readInt(body.rateLimit ?? body.rpm, 1)
  if (rateLimit !== undefined) patch.rateLimit = rateLimit
  const rate5h = readInt(body.rateLimit5h, 0)
  if (rate5h !== undefined) patch.rateLimit5h = rate5h
  const rate1d = readInt(body.rateLimit1d, 0)
  if (rate1d !== undefined) patch.rateLimit1d = rate1d
  const rate7d = readInt(body.rateLimit7d, 0)
  if (rate7d !== undefined) patch.rateLimit7d = rate7d
  return updateMagpieGatewayKey(caller, existing.id, patch)
}

export async function setMagpieGatewayKeyListSetting(
  caller: MagpieAdminCaller,
  body: Record<string, unknown>,
  field: 'accounts' | 'mcp' | 'access' | 'kinds',
): Promise<SerializedGatewayKey> {
  const existing = requireOwnedRow(await findKeyRow(requireKeyId(body.id)), caller)
  const rawValue = body[field] ?? body.value
  if (rawValue === undefined) {
    throw new MagpieAdminError(`${field} 不能为空`, 400, 'invalid_key_setting')
  }
  const value = field === 'mcp' ? normalizeMcpSetting(rawValue) : rawValue
  const prefix =
    field === 'accounts'
      ? PREFIX_ACCOUNTS
      : field === 'mcp'
        ? PREFIX_MCP
        : field === 'access'
          ? PREFIX_ACCESS
          : PREFIX_KINDS
  const permissions =
    value === null
      ? permissionsOf(existing.permissions).filter((p) => !p.startsWith(prefix))
      : setPrefixedPermission(permissionsOf(existing.permissions), prefix, value)
  return updateMagpieGatewayKey(caller, existing.id, { permissions })
}

export async function listMagpieKeyModels(): Promise<
  Array<{ id: number; model: string; modelId: string; name: string; providerCode: string }>
> {
  const rows = await dbRead
    .select({
      id: aiModelConfigModels.id,
      modelId: aiModelConfigModels.modelId,
      displayName: aiModelConfigModels.displayName,
      providerCode: aiModelConfig.providerCode,
      name: aiModelConfig.name,
      enabled: aiModelConfigModels.enabled,
    })
    .from(aiModelConfigModels)
    .innerJoin(aiModelConfig, eq(aiModelConfig.id, aiModelConfigModels.configId))
    .where(and(eq(aiModelConfig.enabled, true), eq(aiModelConfigModels.enabled, true)))
    .limit(1000)
  return rows.map((r) => ({
    id: r.id,
    model: `${r.providerCode}/${r.modelId}`,
    modelId: r.modelId,
    name: r.displayName || r.modelId,
    providerCode: r.providerCode,
  }))
}

export async function listMagpieKeyMcp(): Promise<{
  servers: Array<{ name: string; title: string; tools: string[]; own: boolean }>
}> {
  // 与 Magpie caller-keys/mcp 对齐：列出 Library 中已配置的 MCP 服务器（不泄露 env/headers）。
  try {
    const raw = readFileSync(libraryConfigPath(), 'utf8')
    const parsed = JSON.parse(raw) as { mcpServers?: unknown }
    const list = Array.isArray(parsed.mcpServers) ? parsed.mcpServers : []
    const servers = list
      .filter((s): s is Record<string, unknown> => Boolean(s) && typeof s === 'object')
      .map((s) => {
        const name = typeof s.name === 'string' ? s.name.trim() : ''
        const title = typeof s.title === 'string' && s.title.trim() ? s.title.trim() : name
        const tools = Array.isArray(s.tools)
          ? s.tools.filter((t): t is string => typeof t === 'string')
          : []
        return { name, title, tools, own: false }
      })
      .filter((s) => s.name)
    return { servers }
  } catch {
    return { servers: [] }
  }
}
