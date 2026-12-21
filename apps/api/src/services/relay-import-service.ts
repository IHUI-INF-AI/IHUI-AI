// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‌​​​​‌‍‍​‌​​‌​​​‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌‌​‌‌‌‍‌‍​‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌​​​‌​​‍‌​‌‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌‌‍‍‍‌‌‌​​‍​‌‌‌​​​‍‌‌​‌‌‌​‍‌‍‌​‌‌​‌‍‌‍‍‌‌​‌‌‌‍‌‍​‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌‌‍‌​‌‌‌​‌‍‌​⁠

/**
 * Magpie 导入链接（Import links）服务端实现（2026-12-21，第 159 批）。
 *
 * 解析/校验全部复用 scripts/lib/relay-import-link.mjs 单一实现；
 * 本文件负责：预览（不回显密钥）、确认添加（写 ai_model_config +
 * ai_model_config_models + ai_relay_key_pool）与图标确认后的安全下载。
 */
import { existsSync, readFileSync } from 'node:fs'
import { mkdir, writeFile } from 'node:fs/promises'
import { homedir } from 'node:os'
import { dirname, extname, join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { and, desc, eq, isNull } from 'drizzle-orm'
import { db, dbRead } from '../db/index.js'
import { aiModelConfig, aiModelConfigModels, aiRelayKeyPool } from '@ihui/database'
import { decryptJSON, encryptJSON, type EncryptedPayload } from '../utils/crypto.js'
import { ensureSafeFetchUrl, safeFetch } from '../utils/ssrf-guard.js'
import { FALLBACK_MODEL_PRICE_PER_1K } from './relay-model-price-fallback.js'

export interface ImportEndpoints {
  chat?: string
  responses?: string
  anthropic?: string
  gemini?: string
}

export interface ImportPreview {
  source: string
  preset?: string
  region?: string
  id: string
  name: string
  endpoints: ImportEndpoints
  primary: { endpoint: string; baseUrl: string; apiFormat: string }
  models: string[]
  catalog?: string
  website?: string
  keys?: string
  icon?: string
  balance?: { url: string; method: string; path?: string }
  hasKey: boolean
  keyMasked?: string
  warnings: string[]
  needsKey: boolean
}

export interface ResolvedImport extends Omit<ImportPreview, 'hasKey' | 'keyMasked' | 'needsKey'> {
  key: string
}

interface ImportLinkModule {
  listImportPresets: () => Array<{ id: string; name: string; regions?: string[] }>
  previewImportLink: (link: string, overrides?: { key?: string }) => ImportPreview
  resolveImportLink: (link: string, overrides?: { key?: string }) => ResolvedImport
  buildImportLink: (
    params?: Record<string, unknown>,
    options?: { scheme?: string; base?: string },
  ) => string
}

let importLinkModulePromise: Promise<ImportLinkModule> | null = null

function resolveImportLinkModulePath(): string {
  const here = dirname(fileURLToPath(import.meta.url))
  const candidates = [
    join(process.cwd(), 'scripts', 'lib', 'relay-import-link.mjs'),
    resolve(here, '../../../../scripts/lib/relay-import-link.mjs'),
    resolve(here, '../../../../../scripts/lib/relay-import-link.mjs'),
    resolve(here, '../../../../../../scripts/lib/relay-import-link.mjs'),
  ]
  const found = candidates.find((p) => existsSync(p))
  if (!found) throw new Error('找不到 scripts/lib/relay-import-link.mjs')
  return found
}

export function loadImportLinkModule(): Promise<ImportLinkModule> {
  if (!importLinkModulePromise) {
    importLinkModulePromise = import(
      /* @vite-ignore */ pathToFileURL(resolveImportLinkModulePath()).href
    ) as Promise<ImportLinkModule>
  }
  return importLinkModulePromise
}

export class RelayImportError extends Error {
  statusCode: number
  code: string
  constructor(message: string, statusCode = 400, code = 'RELAY_IMPORT_INVALID') {
    super(message)
    this.name = 'RelayImportError'
    this.statusCode = statusCode
    this.code = code
  }
}

function asNonEmptyString(value: unknown, label: string, max = 16384): string {
  if (typeof value !== 'string') throw new RelayImportError(`${label}必须是字符串`)
  const trimmed = value.trim()
  if (!trimmed) throw new RelayImportError(`${label}不能为空`)
  if (trimmed.length > max) throw new RelayImportError(`${label}过长（最多 ${max} 字符）`)
  return trimmed
}

function normalizeKeyOverride(value: unknown): string | undefined {
  if (value === undefined || value === null) return undefined
  if (typeof value !== 'string') throw new RelayImportError('key 必须是字符串')
  const trimmed = value.trim()
  if (!trimmed) return undefined
  if (trimmed.length > 4096) throw new RelayImportError('key 过长（最多 4096 字符）')
  return trimmed
}

export async function listImportPresetsRequest() {
  const mod = await loadImportLinkModule()
  return mod.listImportPresets()
}

export async function previewImportLinkRequest(input: {
  link?: unknown
  key?: unknown
}): Promise<ImportPreview> {
  const link = asNonEmptyString(input?.link, 'link')
  const key = normalizeKeyOverride(input?.key)
  const mod = await loadImportLinkModule()
  try {
    return mod.previewImportLink(link, key !== undefined ? { key } : {})
  } catch (e) {
    if (e instanceof RelayImportError) throw e
    throw new RelayImportError(e instanceof Error ? e.message : String(e))
  }
}

export interface BuildImportLinkResult {
  link: string
  preview: ImportPreview
}

/**
 * 生成规范导入链接（Web 导入链接构建器 / 测试用）。
 * 解析、参数白名单与校验全部复用 scripts/lib/relay-import-link.mjs，不另写第二套。
 */
export async function buildImportLinkRequest(input: {
  params?: unknown
  scheme?: unknown
  base?: unknown
}): Promise<BuildImportLinkResult> {
  if (!input?.params || typeof input.params !== 'object' || Array.isArray(input.params)) {
    throw new RelayImportError('params 必须是对象')
  }
  const schemeRaw = input.scheme === undefined ? 'magpie' : input.scheme
  if (schemeRaw !== 'magpie' && schemeRaw !== 'https') {
    throw new RelayImportError('scheme 只支持 magpie 或 https')
  }
  let base: string | undefined
  if (input.base !== undefined) {
    if (typeof input.base !== 'string') throw new RelayImportError('base 必须是字符串')
    const trimmed = input.base.trim()
    if (!/^https:\/\/[^\s]+$/i.test(trimmed) || trimmed.length > 2048) {
      throw new RelayImportError('base 必须是 https:// 开头的地址')
    }
    base = trimmed
  }
  const params: Record<string, string | string[]> = {}
  for (const [key, value] of Object.entries(input.params as Record<string, unknown>)) {
    if (value === undefined || value === null) continue
    if (typeof value === 'string') {
      if (value.trim() !== '') params[key] = value.trim()
      continue
    }
    if (Array.isArray(value) && value.every((item) => typeof item === 'string')) {
      const list = value.map((item) => item.trim()).filter(Boolean)
      if (list.length > 0) params[key] = list
      continue
    }
    throw new RelayImportError(`参数 ${key} 必须是字符串或字符串数组`)
  }
  const mod = await loadImportLinkModule()
  try {
    const link = mod.buildImportLink(
      params,
      schemeRaw === 'https' ? { scheme: 'https', ...(base ? { base } : {}) } : {},
    )
    return { link, preview: mod.previewImportLink(link) }
  } catch (e) {
    throw new RelayImportError(e instanceof Error ? e.message : String(e), 400)
  }
}

export interface RelayImportStore {
  findGlobalProviderByCode(providerCode: string): Promise<{ id: number; name: string } | null>
  createImportedProvider(input: {
    name: string
    providerCode: string
    baseUrl: string
    apiFormat: string
    apiKey: string
    modelIds: string[]
    description: string
    extraConfig: string
    keyName: string
  }): Promise<{ configId: number; keyPoolId: string; modelIds: number[] }>
}

function makeKeyPrefix(key: string): string {
  if (key.length <= 8) return '***'
  return `${key.slice(0, 4)}***${key.slice(-4)}`
}

export function createRelayImportStore(): RelayImportStore {
  return {
    async findGlobalProviderByCode(providerCode) {
      const [row] = await dbRead
        .select({ id: aiModelConfig.id, name: aiModelConfig.name })
        .from(aiModelConfig)
        .where(and(eq(aiModelConfig.providerCode, providerCode), isNull(aiModelConfig.ownerUuid)))
        .limit(1)
      return row ?? null
    },
    async createImportedProvider(input) {
      return db.transaction(async (tx) => {
        const [configRow] = await tx
          .insert(aiModelConfig)
          .values({
            name: input.name,
            providerCode: input.providerCode,
            isBuiltin: false,
            baseUrl: input.baseUrl,
            apiFormat: input.apiFormat,
            apiKeyEnc: JSON.stringify(encryptJSON(input.apiKey)),
            modelIdForTest: input.modelIds[0] ?? null,
            enabled: true,
            description: input.description,
            sortOrder: 0,
            ownerUuid: null,
            extraConfig: input.extraConfig,
            providerGroup: 'imported',
            groupLabel: '导入链接',
            healthStatus: 'unknown',
          })
          .returning({ id: aiModelConfig.id })
        if (!configRow) throw new Error('创建导入 provider 失败')
        const insertedModelIds: number[] = []
        for (let i = 0; i < input.modelIds.length; i += 1) {
          const modelId = input.modelIds[i]!
          const [modelRow] = await tx
            .insert(aiModelConfigModels)
            .values({
              configId: configRow.id,
              modelId,
              displayName: modelId,
              enabled: true,
              /** 平台全收费闸门：导入只登记模型与 provider，不自动公开上架；补齐价格后再上架。 */
              isRelayPublic: false,
              /** 全收费闸门要求模型必须有正价才能入库，先落最小正数兜底价，后续可在定价里改。 */
              inputPricePer1k: FALLBACK_MODEL_PRICE_PER_1K,
              outputPricePer1k: FALLBACK_MODEL_PRICE_PER_1K,
              sortOrder: i,
            })
            .returning({ id: aiModelConfigModels.id })
          if (modelRow) insertedModelIds.push(modelRow.id)
        }
        const [keyRow] = await tx
          .insert(aiRelayKeyPool)
          .values({
            providerCode: input.providerCode,
            name: input.keyName.slice(0, 128),
            apiKeyEnc: JSON.stringify(encryptJSON(input.apiKey)),
            keyPrefix: makeKeyPrefix(input.apiKey),
            priority: 0,
            weight: 1,
            isEnabled: true,
            remark: '由 Magpie 导入链接添加',
          })
          .returning({ id: aiRelayKeyPool.id })
        if (!keyRow) throw new Error('创建导入 Key 失败')
        return {
          configId: configRow.id,
          keyPoolId: keyRow.id,
          modelIds: insertedModelIds,
        }
      })
    },
  }
}

export interface DownloadedIcon {
  saved: boolean
  path?: string
  error?: string
}

const MAX_ICON_BYTES = 1024 * 1024

function resolveIconDir(): string {
  return process.env.RELAY_IMPORT_ICON_DIR?.trim() || join(homedir(), '.ihui-relay', 'icons')
}

function sniffImageExtension(bytes: Uint8Array): string | null {
  const startsWith = (sig: number[], offset = 0) =>
    sig.every((value, index) => bytes[offset + index] === value)
  if (startsWith([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) return '.png'
  if (startsWith([0xff, 0xd8, 0xff])) return '.jpg'
  if (startsWith([0x47, 0x49, 0x46, 0x38])) return '.gif'
  if (startsWith([0x52, 0x49, 0x46, 0x46]) && startsWith([0x57, 0x45, 0x42, 0x50], 8)) {
    return '.webp'
  }
  if (startsWith([0x00, 0x00, 0x01, 0x00])) return '.ico'
  const head = Buffer.from(bytes.subarray(0, Math.min(bytes.length, 256)))
    .toString('utf8')
    .trimStart()
  if (/^(<\?xml[^>]*>\s*)?<svg[\s>]/i.test(head)) return '.svg'
  return null
}

/** 确认添加后下载图标一次（https + SSRF 守卫 + ≤1MB + 按文件魔数识别格式）。 */
export async function downloadImportIcon(iconUrl: string, id: string): Promise<DownloadedIcon> {
  try {
    await ensureSafeFetchUrl(iconUrl, { allowCustomPort: false })
    const response = await safeFetch(
      iconUrl,
      {
        method: 'GET',
        headers: {
          accept: 'image/png,image/jpeg,image/gif,image/webp,image/x-icon,image/svg+xml,*/*;q=0.1',
        },
        signal: AbortSignal.timeout(8000),
      },
      { allowCustomPort: false },
    )
    if (!response.ok) return { saved: false, error: `HTTP ${response.status}` }
    const declaredLength = Number(response.headers.get('content-length') || '0')
    if (declaredLength > MAX_ICON_BYTES) return { saved: false, error: '图标超过 1MB 上限' }
    const bytes = new Uint8Array(await response.arrayBuffer())
    if (bytes.byteLength > MAX_ICON_BYTES) return { saved: false, error: '图标超过 1MB 上限' }
    if (bytes.byteLength === 0) return { saved: false, error: '图标内容为空' }
    const ext = sniffImageExtension(bytes)
    if (!ext) return { saved: false, error: '图标不是受支持的图片格式' }
    const dir = resolveIconDir()
    await mkdir(dir, { recursive: true })
    const filePath = join(dir, `${id}${ext}`)
    await writeFile(filePath, bytes)
    return { saved: true, path: filePath }
  } catch (e) {
    return { saved: false, error: e instanceof Error ? e.message : String(e) }
  }
}

export interface CommitImportResult {
  provider: {
    id: number
    code: string
    name: string
    baseUrl: string
    apiFormat: string
    enabled: boolean
    providerGroup: string
  }
  keyPool: { id: string; keyPrefix: string }
  models: { requested: number; inserted: number; ids: number[]; publishRequired: boolean }
  icon?: { saved: boolean; error?: string }
  warnings: string[]
}

export interface CommitImportDeps {
  store?: RelayImportStore
  downloadIcon?: (iconUrl: string, id: string) => Promise<DownloadedIcon>
}

export async function commitImportLinkRequest(
  input: { link?: unknown; key?: unknown; confirm?: unknown },
  deps: CommitImportDeps = {},
): Promise<CommitImportResult> {
  if (input?.confirm !== true) {
    throw new RelayImportError('添加 provider 需要 confirm=true 明确确认', 400, 'CONFIRM_REQUIRED')
  }
  const link = asNonEmptyString(input?.link, 'link')
  const keyOverride = normalizeKeyOverride(input?.key)
  const mod = await loadImportLinkModule()
  let resolved: ResolvedImport
  try {
    resolved = mod.resolveImportLink(link, keyOverride !== undefined ? { key: keyOverride } : {})
  } catch (e) {
    throw new RelayImportError(e instanceof Error ? e.message : String(e))
  }
  if (!resolved.key) {
    throw new RelayImportError('缺少 API Key：请在链接里提供 key，或在添加请求里传 key', 400)
  }

  const store = deps.store ?? createRelayImportStore()
  const existing = await store.findGlobalProviderByCode(resolved.id)
  if (existing) {
    throw new RelayImportError(
      `provider id 「${resolved.id}」已存在（${existing.name}），请换一个 id 再导入`,
      409,
      'PROVIDER_ID_EXISTS',
    )
  }

  const download = deps.downloadIcon ?? downloadImportIcon
  const iconResult = resolved.icon
    ? await download(resolved.icon, resolved.id)
    : { saved: false as const }
  const now = new Date().toISOString()
  const extraConfig = JSON.stringify({
    importLink: {
      version: 1,
      source: resolved.source,
      preset: resolved.preset ?? null,
      region: resolved.region ?? null,
      endpoints: resolved.endpoints,
      catalog: resolved.catalog ?? null,
      website: resolved.website ?? null,
      keys: resolved.keys ?? null,
      icon: resolved.icon ?? null,
      iconPath: iconResult.saved ? iconResult.path : null,
      balance: resolved.balance ?? null,
      importedAt: now,
      publishRequired: resolved.models.length > 0,
    },
  })

  let created: { configId: number; keyPoolId: string; modelIds: number[] }
  try {
    created = await store.createImportedProvider({
      name: resolved.name,
      providerCode: resolved.id,
      baseUrl: resolved.primary.baseUrl,
      apiFormat: resolved.primary.apiFormat,
      apiKey: resolved.key,
      modelIds: resolved.models,
      description: `由 Magpie 导入链接添加（${resolved.source}）`,
      extraConfig,
      keyName: `${resolved.name} · 导入 Key`,
    })
  } catch (e) {
    const message = e instanceof Error ? e.message : String(e)
    if (/duplicate key|unique constraint|23505/i.test(message)) {
      throw new RelayImportError(
        `provider id 「${resolved.id}」已存在，请换一个 id 再导入`,
        409,
        'PROVIDER_ID_EXISTS',
      )
    }
    throw e
  }

  return {
    provider: {
      id: created.configId,
      code: resolved.id,
      name: resolved.name,
      baseUrl: resolved.primary.baseUrl,
      apiFormat: resolved.primary.apiFormat,
      enabled: true,
      providerGroup: 'imported',
    },
    keyPool: { id: created.keyPoolId, keyPrefix: makeKeyPrefix(resolved.key) },
    models: {
      requested: resolved.models.length,
      inserted: created.modelIds.length,
      ids: created.modelIds,
      publishRequired: created.modelIds.length > 0,
    },
    ...(resolved.icon ? { icon: iconResult } : {}),
    warnings: resolved.warnings,
  }
}

type ImportLinkMeta = {
  website?: unknown
  keys?: unknown
  iconPath?: unknown
  balance?: { url?: unknown; method?: unknown; path?: unknown } | null
}

function parseImportLinkMeta(extraConfig: string | null): ImportLinkMeta | null {
  if (!extraConfig) return null
  try {
    const parsed = JSON.parse(extraConfig) as { importLink?: ImportLinkMeta }
    return parsed.importLink && typeof parsed.importLink === 'object' ? parsed.importLink : null
  } catch {
    return null
  }
}

function iconMimeOfExt(ext: string): string | null {
  switch (ext.toLowerCase()) {
    case '.png':
      return 'image/png'
    case '.jpg':
    case '.jpeg':
      return 'image/jpeg'
    case '.gif':
      return 'image/gif'
    case '.webp':
      return 'image/webp'
    case '.ico':
      return 'image/x-icon'
    case '.svg':
      return 'image/svg+xml'
    default:
      return null
  }
}

export interface ImportedProviderView {
  configId: number
  code: string
  name: string
  baseUrl: string
  apiFormat: string
  website: string | null
  keysUrl: string | null
  iconDataUrl: string | null
  balanceConfigured: boolean
}

/** 列出由导入链接添加的 provider，并把已确认下载的本地图标以 data URL 返回给管理页展示。 */
export async function listImportedProviders(): Promise<ImportedProviderView[]> {
  const rows = await dbRead
    .select({
      id: aiModelConfig.id,
      name: aiModelConfig.name,
      providerCode: aiModelConfig.providerCode,
      baseUrl: aiModelConfig.baseUrl,
      apiFormat: aiModelConfig.apiFormat,
      extraConfig: aiModelConfig.extraConfig,
    })
    .from(aiModelConfig)
    .where(and(eq(aiModelConfig.providerGroup, 'imported'), isNull(aiModelConfig.ownerUuid)))
    .orderBy(desc(aiModelConfig.id))
    .limit(100)
  const iconDir = resolve(resolveIconDir())
  return rows.map((row) => {
    const meta = parseImportLinkMeta(row.extraConfig)
    let iconDataUrl: string | null = null
    if (typeof meta?.iconPath === 'string' && meta.iconPath) {
      const full = resolve(meta.iconPath)
      const mime = iconMimeOfExt(extname(full))
      if (mime && full.startsWith(iconDir) && existsSync(full)) {
        try {
          const bytes = readFileSync(full)
          if (bytes.byteLength > 0 && bytes.byteLength <= MAX_ICON_BYTES) {
            iconDataUrl = `data:${mime};base64,${bytes.toString('base64')}`
          }
        } catch {
          iconDataUrl = null
        }
      }
    }
    return {
      configId: row.id,
      code: row.providerCode,
      name: row.name,
      baseUrl: row.baseUrl,
      apiFormat: row.apiFormat,
      website: typeof meta?.website === 'string' ? meta.website : null,
      keysUrl: typeof meta?.keys === 'string' ? meta.keys : null,
      iconDataUrl,
      balanceConfigured: Boolean(meta?.balance?.url),
    }
  })
}

function decryptStoredString(raw: string | null): string | null {
  if (!raw) return null
  try {
    const value = decryptJSON(JSON.parse(raw) as EncryptedPayload)
    return typeof value === 'string' ? value : String(value)
  } catch {
    return null
  }
}

function tokenizeBalancePath(path: string): string[] {
  return path
    .replace(/\[(\d+)\]/g, '.$1')
    .split('.')
    .map((s) => s.trim())
    .filter(Boolean)
}

function readJsonPath(root: unknown, path: string): unknown {
  let cur: unknown = root
  for (const token of tokenizeBalancePath(path)) {
    if (cur && typeof cur === 'object' && token in (cur as Record<string, unknown>)) {
      cur = (cur as Record<string, unknown>)[token]
    } else if (Array.isArray(cur) && /^\d+$/.test(token)) {
      cur = cur[Number(token)]
    } else {
      return undefined
    }
  }
  return cur
}

type BalanceExprToken =
  { type: 'num'; value: number } | { type: 'ref'; value: string } | { type: 'op'; value: string }

function tokenizeBalanceExpr(raw: string): BalanceExprToken[] | null {
  const tokens: BalanceExprToken[] = []
  const re = /\s*(\d+(?:\.\d+)?|[A-Za-z_][\w$]*(?:\.[A-Za-z0-9_$]+|\[\d+\])*|[()+\-*/])/g
  let index = 0
  while (index < raw.length) {
    if (/^\s*$/.test(raw.slice(index))) break
    re.lastIndex = index
    const match = re.exec(raw)
    if (!match || match.index !== index) return null
    const token = match[1]!
    if (/^\d/.test(token)) tokens.push({ type: 'num', value: Number(token) })
    else if (/^[A-Za-z_]/.test(token)) tokens.push({ type: 'ref', value: token })
    else tokens.push({ type: 'op', value: token })
    index = re.lastIndex
  }
  return tokens.length > 0 ? tokens : null
}

/** 安全解释 `$ data.quota / 500000` 这类余额四则运算，不执行任意脚本。 */
function evaluateBalanceExpr(root: unknown, raw: string): number | undefined {
  const tokens = tokenizeBalanceExpr(raw)
  if (!tokens) return undefined
  let pos = 0
  const peek = (): BalanceExprToken | undefined => tokens[pos]
  const takeOp = (op: string): boolean => {
    const t = peek()
    if (t?.type === 'op' && t.value === op) {
      pos += 1
      return true
    }
    return false
  }
  const factor = (): number | undefined => {
    if (takeOp('-')) {
      const v = factor()
      return v === undefined ? undefined : -v
    }
    if (takeOp('+')) return factor()
    if (takeOp('(')) {
      const v = expr()
      return v !== undefined && takeOp(')') ? v : undefined
    }
    const t = peek()
    if (!t) return undefined
    if (t.type === 'num') {
      pos += 1
      return t.value
    }
    if (t.type === 'ref') {
      pos += 1
      const rawValue = readJsonPath(root, t.value)
      const num = typeof rawValue === 'number' ? rawValue : Number(rawValue)
      return Number.isFinite(num) ? num : undefined
    }
    return undefined
  }
  const term = (): number | undefined => {
    let v = factor()
    if (v === undefined) return undefined
    for (;;) {
      if (takeOp('*')) {
        const rhs = factor()
        if (rhs === undefined) return undefined
        v *= rhs
      } else if (takeOp('/')) {
        const rhs = factor()
        if (rhs === undefined || rhs === 0) return undefined
        v /= rhs
      } else {
        return v
      }
    }
  }
  const expr = (): number | undefined => {
    let v = term()
    if (v === undefined) return undefined
    for (;;) {
      if (takeOp('+')) {
        const rhs = term()
        if (rhs === undefined) return undefined
        v += rhs
      } else if (takeOp('-')) {
        const rhs = term()
        if (rhs === undefined) return undefined
        v -= rhs
      } else {
        return v
      }
    }
  }
  const result = expr()
  if (result === undefined || pos !== tokens.length || !Number.isFinite(result)) return undefined
  return Number(result.toFixed(10))
}

function evaluateBalanceValue(root: unknown, expr: string): unknown {
  const text = expr.trim()
  if (text.startsWith('$')) return evaluateBalanceExpr(root, text.slice(1))
  return readJsonPath(root, text)
}

/** 把 Unix 秒/毫秒或日期文本统一显示为 YYYY-MM-DD。 */
function formatBalanceTime(value: unknown): string | undefined {
  if (
    typeof value === 'number' ||
    (typeof value === 'string' && /^\d{10,13}$/.test(value.trim()))
  ) {
    const num = Number(value)
    if (!Number.isFinite(num)) return undefined
    const ms = num >= 1e12 ? num : num * 1000
    const date = new Date(ms)
    return Number.isNaN(date.getTime()) ? undefined : date.toISOString().slice(0, 10)
  }
  if (typeof value === 'string' && value.trim()) {
    const date = new Date(value.trim())
    return Number.isNaN(date.getTime()) ? undefined : date.toISOString().slice(0, 10)
  }
  return undefined
}

interface ParsedBalanceSegment {
  raw: string
  label?: string
  kind: 'value' | 'time'
  expr: string
}

function parseBalanceSegment(segment: string): ParsedBalanceSegment {
  let rest = segment.trim()
  let label: string | undefined
  const labelled = /^([^:$.\[\]/]+):\s*(.+)$/.exec(rest)
  if (labelled) {
    label = labelled[1]!.trim()
    rest = labelled[2]!.trim()
  }
  let kind: 'value' | 'time' = 'value'
  if (rest.endsWith('@')) {
    kind = 'time'
    rest = rest.slice(0, -1).trim()
  }
  return { raw: segment.trim(), ...(label ? { label } : {}), kind, expr: rest }
}

export interface ImportBalanceMatch {
  path: string
  value: unknown
  label?: string
  kind?: 'value' | 'time'
}

export interface ImportBalanceResult {
  code: string
  ok: boolean
  status: number
  value?: unknown
  matches?: ImportBalanceMatch[]
  error?: string
}

export interface ImportBalanceDeps {
  loadSource?: (code: string) => Promise<{
    url: string
    method: 'GET' | 'POST'
    path?: string
    apiKey: string
  }>
  fetcher?: typeof safeFetch
  ensureSafe?: typeof ensureSafeFetchUrl
}

async function loadBalanceSource(code: string): Promise<{
  url: string
  method: 'GET' | 'POST'
  path?: string
  apiKey: string
}> {
  const [config] = await dbRead
    .select({ extraConfig: aiModelConfig.extraConfig, apiKeyEnc: aiModelConfig.apiKeyEnc })
    .from(aiModelConfig)
    .where(
      and(
        eq(aiModelConfig.providerCode, code),
        eq(aiModelConfig.providerGroup, 'imported'),
        isNull(aiModelConfig.ownerUuid),
      ),
    )
    .limit(1)
  const balance = parseImportLinkMeta(config?.extraConfig ?? null)?.balance
  if (!config || !balance || typeof balance.url !== 'string' || !balance.url) {
    throw new RelayImportError(
      `provider「${code}」没有配置余额查询地址`,
      404,
      'BALANCE_NOT_CONFIGURED',
    )
  }
  const [keyRow] = await dbRead
    .select({ apiKeyEnc: aiRelayKeyPool.apiKeyEnc })
    .from(aiRelayKeyPool)
    .where(and(eq(aiRelayKeyPool.providerCode, code), eq(aiRelayKeyPool.isEnabled, true)))
    .orderBy(aiRelayKeyPool.priority)
    .limit(1)
  const apiKey =
    decryptStoredString(keyRow?.apiKeyEnc ?? null) ?? decryptStoredString(config.apiKeyEnc)
  if (!apiKey) {
    throw new RelayImportError(`provider「${code}」没有可用 Key，无法查询余额`, 400, 'KEY_REQUIRED')
  }
  return {
    url: balance.url,
    method: String(balance.method ?? 'GET').toUpperCase() === 'POST' ? 'POST' : 'GET',
    path: typeof balance.path === 'string' && balance.path ? balance.path : undefined,
    apiKey,
  }
}

/** 按导入链接登记的余额地址实时查询一次（密钥只发给登记的同主机，不回显给前端）。 */
export async function queryImportBalanceRequest(
  input: { code?: unknown },
  deps: ImportBalanceDeps = {},
): Promise<ImportBalanceResult> {
  const code = typeof input?.code === 'string' ? input.code.trim() : ''
  if (!code) throw new RelayImportError('code 不能为空')
  const source = await (deps.loadSource ?? loadBalanceSource)(code)
  const ensureSafe = deps.ensureSafe ?? ensureSafeFetchUrl
  const fetcher = deps.fetcher ?? safeFetch
  const url = source.url.replaceAll('{key}', encodeURIComponent(source.apiKey))
  try {
    await ensureSafe(url, { allowCustomPort: false })
    const response = await fetcher(
      url,
      {
        method: source.method,
        headers: {
          accept: 'application/json, text/plain;q=0.9, */*;q=0.1',
          authorization: `Bearer ${source.apiKey}`,
          ...(source.method === 'POST' ? { 'content-type': 'application/json' } : {}),
        },
        ...(source.method === 'POST' ? { body: '{}' } : {}),
        signal: AbortSignal.timeout(8000),
      },
      { allowCustomPort: false },
    )
    const status = response.status
    const text = (await response.text()).slice(0, 65536)
    if (!response.ok) {
      return { code, ok: false, status, error: `余额接口返回 HTTP ${status}` }
    }
    let parsed: unknown = text
    try {
      parsed = JSON.parse(text)
    } catch {
      parsed = text
    }
    if (!source.path) return { code, ok: true, status, value: parsed }
    const segments = source.path
      .split(';')
      .map((s) => s.trim())
      .filter(Boolean)
    const matches: ImportBalanceMatch[] = []
    for (const segment of segments) {
      const seg = parseBalanceSegment(segment)
      if (!seg.expr) continue
      let value = evaluateBalanceValue(parsed, seg.expr)
      if (seg.kind === 'time') value = formatBalanceTime(value)
      if (value === undefined) continue
      matches.push({
        path: seg.raw,
        value,
        ...(seg.label ? { label: seg.label } : {}),
        ...(seg.kind === 'time' ? { kind: 'time' as const } : {}),
      })
    }
    if (matches.length === 0) {
      return { code, ok: false, status, error: `余额响应中没有找到路径：${source.path}` }
    }
    return {
      code,
      ok: true,
      status,
      value: matches.length === 1 ? matches[0]!.value : matches,
      matches,
    }
  } catch (e) {
    return {
      code,
      ok: false,
      status: 0,
      error: e instanceof Error ? e.message : String(e),
    }
  }
}
