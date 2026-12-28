// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‌​​​​‌‍‍​‌​​‌​​​‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌‌​‌‌‌‍‌‍​‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌​​​‌​​‍‌​‌‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌‌‍‍‍‌‌‌​​‍​‌‌‌​​​‍‌‌​‌‌‌​‍‌‍‌​‌‌​‌‍‌‍‍‌‌​‌‌‌‍‌‍​‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌‌‍‌​‌‌‌​‌‍‌​⁠
import { and, asc, eq, inArray, isNull, sql } from 'drizzle-orm'
import {
  aiModelConfig,
  aiModelConfigModels,
  aiPricing,
  aiRelayAccountPool,
  aiRelayKeyPool,
  aiRelayModelCatalog,
} from '@ihui/database'
import { db } from '../db/index.js'
import { decryptJSON, encryptJSON, type EncryptedPayload } from '../utils/crypto.js'
import { MagpieAdminError } from './relay-magpie-admin-auth.js'
import { FALLBACK_MODEL_PRICE_PER_1K } from './relay-model-price-fallback.js'
import {
  RemoteMagpieError,
  discoverRemoteMagpieModels,
  discoverRemoteMagpieRoutingGroups,
  namespacedRemoteModelId,
  rediscoverRemoteMagpieOnLan,
  remoteMagpieSystemOneUrl,
  type RemoteMagpieRediscoverDeps,
  type RemoteMagpieRoutingGroup,
} from './relay-magpie-remote.js'
import { readModelWireConfig, setProviderWire } from './relay-model-wire.js'
import {
  detectDecisionModel,
  normalizeDecisionModelAlias,
  normalizeStoredModelKind,
  type StoredModelKind,
} from './relay-decision-models.js'
import {
  parseRoutingGroupModel,
  planRoutingGroupForRequest,
  resolveRoutingGroup,
} from './relay-routing-group.js'

type ConfigRow = typeof aiModelConfig.$inferSelect
type ModelRow = typeof aiModelConfigModels.$inferSelect
type KeyPoolRow = typeof aiRelayKeyPool.$inferSelect
type AccountPoolRow = typeof aiRelayAccountPool.$inferSelect
type CatalogRow = typeof aiRelayModelCatalog.$inferSelect
type JsonRecord = Record<string, unknown>

interface ModelPref {
  name?: string
  efforts?: string[] | null
  images?: boolean | null
  output?: number | null
  compact?: number | null
}

interface DefaultKeyMeta {
  name?: string
  weight?: number
  protocol?: string
  plan?: string
  offUntil?: string
  accessOnly?: boolean
  balanceUser?: string
  balanceTokenEnc?: string
  accessKeyID?: string
  accessKeySecretEnc?: string
  spend?: unknown
  expiring?: unknown
  clear?: boolean
}

interface MagpieAdminSettings {
  routing?: string
  affinity?: string
  sink?: boolean
  search?: boolean
  usefirst?: boolean
  noModels?: boolean
  bestInFamily?: boolean
  freeOnly?: boolean
  listOff?: boolean
  modelPrefs?: Record<string, ModelPref>
  modelKinds?: Record<string, StoredModelKind>
  defaultKey?: DefaultKeyMeta
  budget?: { period?: string; spend?: unknown }
  accountOrder?: string[]
  keyOrder?: string[]
  agentAccounts?: Record<string, string>
  remoteMagpie?: { rootUrl: string }
  systemOneUrl?: string
}

interface ProviderSnapshot {
  code: string
  configs: ConfigRow[]
  config: ConfigRow | null
  models: ModelRow[]
  keys: KeyPoolRow[]
  accounts: AccountPoolRow[]
  catalog: CatalogRow[]
}

interface ModelInput {
  id: string
  name?: string
  enabled?: boolean
  isRelayPublic?: boolean
  kind?: StoredModelKind
}

interface UpstreamModel {
  id: string
  name?: string
}

interface UpstreamListing {
  models: UpstreamModel[]
  embedIds: string[]
  rerankIds: string[]
  transcribeIds: string[]
  speechIds: string[]
  imageIds: string[]
  videoIds: string[]
  apiModels: boolean
}

interface MagpieKeyView {
  id: string
  name: string
  key: string
  masked: string
  protocol: string
  weight: number
  priority: number
  on: boolean
  off: boolean
  offUntil?: string
  plan?: string
  balance?: number
  accessKeyID?: string
  spend?: unknown
  expiring?: unknown
  createdAt?: string
}

interface MagpieAccountView {
  id: string
  uid: string
  name: string
  user: string
  agent: string
  provider: string
  enabled: boolean
  on: boolean
  off: boolean
  offUntil?: string
  weight: number
  priority: number
  healthStatus: string
  tokenExpiresAt?: string
  lastUsedAt?: string
  accessOnly?: boolean
  alias?: string
  windows?: unknown[]
  cap?: number
  windowCaps?: unknown
  concurrency?: number | null
  allowedModels?: string[]
  proxy?: string
}

export interface MagpieProviderView {
  id: string
  name: string
  icon: string
  preset: string
  host: string
  chat: string
  responses: string
  anthropic: string
  baseUrl: string
  apiFormat: string
  off: boolean
  offUntil?: string
  sortOrder: number
  exposed: number
  keyList: MagpieKeyView[]
  models: Array<Record<string, unknown>>
  accounts: MagpieAccountView[]
  routing?: string
  affinity?: string
  sink: boolean
  /** 供应商自带 web.run 搜索（search=yes）：`/v1/alpha/search` 原样转发给它，失败回落本仓搜索。 */
  search: boolean
  usefirst: boolean
  noModels: boolean
  bestInFamily: boolean
  freeOnly: boolean
  listOff: boolean
  remoteMagpie?: { rootUrl: string }
  systemOneUrl?: string
  createdAt?: string
  updatedAt?: string
}

interface MagpieProvidersState {
  providers: MagpieProviderView[]
  presets: unknown[]
  excluded: unknown[]
  gateway: Record<string, unknown>
}

function asRecord(value: unknown): JsonRecord {
  return value && typeof value === 'object' && !Array.isArray(value) ? (value as JsonRecord) : {}
}

function parseExtra(raw: string | null): JsonRecord {
  if (!raw) return {}
  try {
    return asRecord(JSON.parse(raw))
  } catch {
    return {}
  }
}

function readAdminSettings(raw: string | null): MagpieAdminSettings {
  const root = parseExtra(raw)
  return asRecord(root.magpieAdmin) as MagpieAdminSettings
}

function withAdminSettings(raw: string | null, next: MagpieAdminSettings): string {
  const root = parseExtra(raw)
  const merged: JsonRecord = { ...asRecord(root.magpieAdmin), ...(next as JsonRecord) }
  const out: JsonRecord = { ...root, magpieAdmin: merged }
  return JSON.stringify(out)
}

function encryptStored(plain: string): string {
  return JSON.stringify(encryptJSON(plain))
}

function decryptStored(raw: string | null): string | null {
  if (!raw) return null
  try {
    const payload = JSON.parse(raw) as EncryptedPayload
    const value = decryptJSON(payload)
    return typeof value === 'string' ? value : String(value)
  } catch {
    return null
  }
}

export function maskKeyValue(raw: string): string {
  if (!raw) return ''
  if (raw.length <= 8) return '***'
  return `${raw.slice(0, 4)}***${raw.slice(-4)}`
}

function maskStored(raw: string | null): string {
  const plain = decryptStored(raw)
  return plain ? maskKeyValue(plain) : raw ? '***' : ''
}

function slugifyProviderId(raw: unknown): string {
  const text = String(raw ?? '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9._-]+/g, '-')
    .replace(/^[^a-z0-9]+/, '')
    .replace(/-+$/g, '')
    .slice(0, 64)
  return text
}

function normalizeApiFormat(raw: unknown, fallback: string): string {
  const value = String(raw ?? '')
    .trim()
    .toLowerCase()
  if (!value) return fallback
  if (value === 'openai' || value === 'chat' || value === 'openai_chat') return 'openai_chat'
  if (value === 'anthropic' || value === 'anthropic_messages' || value === 'messages')
    return 'anthropic_messages'
  if (value === 'responses' || value === 'openai_responses') return 'openai_responses'
  return value
}

function hostOf(url: string): string {
  try {
    return new URL(url).host
  } catch {
    return ''
  }
}

function extraOfAccount(row: AccountPoolRow): JsonRecord {
  return asRecord(row.extraMetadata)
}

function extraOfKey(row: KeyPoolRow): JsonRecord {
  return asRecord(row.extraMetadata)
}

function isFuture(value: unknown): boolean {
  if (typeof value !== 'string') return false
  const ts = Date.parse(value)
  return Number.isFinite(ts) && ts > Date.now()
}

async function loadAll(): Promise<{
  configs: ConfigRow[]
  models: ModelRow[]
  keys: KeyPoolRow[]
  accounts: AccountPoolRow[]
  catalog: CatalogRow[]
}> {
  const [configs, keys, accounts, catalog] = await Promise.all([
    db
      .select()
      .from(aiModelConfig)
      .where(isNull(aiModelConfig.ownerUuid))
      .orderBy(asc(aiModelConfig.sortOrder), asc(aiModelConfig.id)),
    db
      .select()
      .from(aiRelayKeyPool)
      .orderBy(asc(aiRelayKeyPool.priority), asc(aiRelayKeyPool.createdAt)),
    db
      .select()
      .from(aiRelayAccountPool)
      .where(isNull(aiRelayAccountPool.ownerUserId))
      .orderBy(asc(aiRelayAccountPool.priority), asc(aiRelayAccountPool.createdAt)),
    db
      .select()
      .from(aiRelayModelCatalog)
      .orderBy(asc(aiRelayModelCatalog.providerCode), asc(aiRelayModelCatalog.alias)),
  ])
  const ids = configs.map((c) => c.id)
  const models = ids.length
    ? await db
        .select()
        .from(aiModelConfigModels)
        .where(inArray(aiModelConfigModels.configId, ids))
        .orderBy(asc(aiModelConfigModels.sortOrder), asc(aiModelConfigModels.id))
    : []
  return { configs, models, keys, accounts, catalog }
}

function snapshotOf(
  code: string,
  data: {
    configs: ConfigRow[]
    models: ModelRow[]
    keys: KeyPoolRow[]
    accounts: AccountPoolRow[]
    catalog: CatalogRow[]
  },
): ProviderSnapshot {
  const configs = data.configs.filter((c) => c.providerCode === code)
  const configIds = new Set(configs.map((c) => c.id))
  return {
    code,
    configs,
    config: configs[0] ?? null,
    models: data.models.filter((m) => configIds.has(m.configId)),
    keys: data.keys.filter((k) => k.providerCode === code),
    accounts: data.accounts.filter((a) => a.providerCode === code),
    catalog: data.catalog.filter((c) => c.providerCode === code),
  }
}

function keyViewDefault(config: ConfigRow): MagpieKeyView | null {
  if (!config.apiKeyEnc) return null
  const meta = readAdminSettings(config.extraConfig).defaultKey ?? {}
  const offUntil = meta.offUntil && isFuture(meta.offUntil) ? meta.offUntil : undefined
  const off = Boolean(offUntil) || meta.clear === true
  const masked = maskStored(config.apiKeyEnc)
  return {
    id: 'default',
    name: meta.name || '默认 Key',
    key: masked,
    masked,
    protocol: meta.protocol || (config.apiFormat === 'anthropic_messages' ? 'anthropic' : 'openai'),
    weight: Number.isFinite(meta.weight) ? Number(meta.weight) : 1,
    priority: -1,
    on: !off,
    off,
    offUntil,
    plan: meta.plan,
    accessKeyID: meta.accessKeyID,
    spend: meta.spend,
    expiring: meta.expiring,
  }
}

function keyViewPool(row: KeyPoolRow): MagpieKeyView {
  const meta = extraOfKey(row)
  const offUntil = isFuture(meta.offUntil) ? String(meta.offUntil) : undefined
  const off = !row.isEnabled || row.tempUnschedulable || Boolean(offUntil)
  const masked = row.keyPrefix || maskStored(row.apiKeyEnc)
  return {
    id: row.id,
    name: row.name,
    key: masked,
    masked,
    protocol: typeof meta.protocol === 'string' ? meta.protocol : '',
    weight: row.weight,
    priority: row.priority,
    on: !off,
    off,
    offUntil,
    plan: typeof meta.plan === 'string' ? meta.plan : undefined,
    accessKeyID: typeof meta.accessKeyID === 'string' ? meta.accessKeyID : undefined,
    spend: meta.spend,
    expiring: meta.expiring,
    createdAt: row.createdAt?.toISOString(),
  }
}

function accountView(row: AccountPoolRow): MagpieAccountView {
  const meta = extraOfAccount(row)
  const offUntil = isFuture(meta.offUntil) ? String(meta.offUntil) : undefined
  const off = !row.isEnabled || row.tempUnschedulable || Boolean(offUntil)
  const alias = typeof meta.alias === 'string' && meta.alias ? meta.alias : undefined
  return {
    id: row.id,
    uid: row.uid,
    name: alias || row.name,
    user: row.name,
    agent: row.providerCode,
    provider: row.providerCode,
    enabled: row.isEnabled,
    on: !off,
    off,
    offUntil,
    weight: row.weight,
    priority: row.priority,
    healthStatus: row.healthStatus,
    tokenExpiresAt: row.tokenExpiresAt?.toISOString(),
    lastUsedAt: row.lastUsedAt?.toISOString(),
    accessOnly: Boolean(meta.accessOnly),
    alias,
    windows: Array.isArray(meta.windows) ? meta.windows : [],
    cap: typeof meta.cap === 'number' ? meta.cap : undefined,
    windowCaps: meta.windowCaps,
    concurrency: typeof meta.concurrency === 'number' ? meta.concurrency : null,
    allowedModels: Array.isArray(meta.allowedModels)
      ? meta.allowedModels.filter((v): v is string => typeof v === 'string')
      : undefined,
    proxy: typeof meta.proxy === 'string' ? meta.proxy : undefined,
  }
}

function modelViews(snap: ProviderSnapshot): {
  models: Array<Record<string, unknown>>
  exposed: number
} {
  const admin = snap.config ? readAdminSettings(snap.config.extraConfig) : {}
  const prefs = asRecord(admin.modelPrefs)
  const models: Array<Record<string, unknown>> = []
  const pushModel = (
    modelId: string,
    displayName: string | null,
    enabled: boolean,
    isRelayPublic: boolean,
    extra: Record<string, unknown>,
  ) => {
    const pref = asRecord(prefs[modelId])
    models.push({
      id: modelId,
      name: typeof pref.name === 'string' && pref.name ? pref.name : displayName || modelId,
      displayName: displayName || modelId,
      enabled,
      isRelayPublic,
      exposed: isRelayPublic && enabled,
      efforts: pref.efforts,
      images: pref.images,
      output: pref.output,
      compact: pref.compact,
      ...(admin.modelKinds?.[modelId] ? { kind: admin.modelKinds[modelId] } : {}),
      ...extra,
    })
  }
  if (snap.config) {
    for (const row of snap.models) {
      pushModel(row.modelId, row.displayName, row.enabled !== false, row.isRelayPublic !== false, {
        contextLength: row.contextLength,
        sortOrder: row.sortOrder,
      })
    }
  } else {
    snap.catalog.forEach((row, index) => {
      pushModel(row.alias, row.displayName, row.enabled, row.enabled, {
        contextLength: null,
        upstreamModel: row.upstreamModel,
        sortOrder: index,
      })
    })
  }
  return { models, exposed: models.filter((m) => m.exposed).length }
}

function providerViewOf(snap: ProviderSnapshot): MagpieProviderView {
  const config = snap.config
  const admin = config ? readAdminSettings(config.extraConfig) : {}
  const baseUrl = config?.baseUrl ?? ''
  const apiFormat = config?.apiFormat ?? 'openai_chat'
  const keyList: MagpieKeyView[] = []
  const def = config ? keyViewDefault(config) : null
  if (def) keyList.push(def)
  for (const row of snap.keys) keyList.push(keyViewPool(row))
  const { models, exposed } = modelViews(snap)
  const accounts = snap.accounts.map(accountView)
  const offUntil =
    admin.defaultKey?.offUntil && isFuture(admin.defaultKey.offUntil)
      ? admin.defaultKey.offUntil
      : undefined
  const configOff = config ? !config.enabled : accounts.length > 0 && accounts.every((a) => !a.on)
  return {
    id: snap.code,
    name: config?.name ?? snap.code,
    icon: '',
    preset: snap.code,
    host: hostOf(baseUrl),
    chat: baseUrl,
    responses: apiFormat === 'openai_responses' ? baseUrl : '',
    anthropic: apiFormat === 'anthropic_messages' ? baseUrl : '',
    baseUrl,
    apiFormat,
    off: configOff,
    offUntil: configOff ? offUntil : undefined,
    sortOrder: config?.sortOrder ?? 1000,
    exposed,
    keyList,
    models,
    accounts,
    routing: admin.routing,
    affinity: admin.affinity,
    sink: Boolean(admin.sink),
    search: Boolean(admin.search),
    usefirst: Boolean(admin.usefirst),
    noModels: Boolean(admin.noModels),
    bestInFamily: Boolean(admin.bestInFamily),
    freeOnly: Boolean(admin.freeOnly),
    listOff: Boolean(admin.listOff),
    ...(admin.remoteMagpie ? { remoteMagpie: admin.remoteMagpie } : {}),
    ...(admin.systemOneUrl ? { systemOneUrl: admin.systemOneUrl } : {}),
    createdAt: config?.createdAt?.toISOString(),
    updatedAt: config?.updatedAt?.toISOString(),
  }
}

function allProviderCodes(data: { configs: ConfigRow[]; accounts: AccountPoolRow[] }): string[] {
  const set = new Set<string>()
  for (const c of data.configs) set.add(c.providerCode)
  for (const a of data.accounts) set.add(a.providerCode)
  return Array.from(set).sort((a, b) => a.localeCompare(b))
}

function providersStateFromData(data: Awaited<ReturnType<typeof loadAll>>): MagpieProvidersState {
  const providers = allProviderCodes(data)
    .map((code) => providerViewOf(snapshotOf(code, data)))
    .sort((a, b) => {
      if (a.sortOrder !== b.sortOrder) return a.sortOrder - b.sortOrder
      return a.id.localeCompare(b.id)
    })
  return {
    providers,
    presets: [],
    excluded: [],
    gateway: { url: '', onNetwork: false, lan: false, models: 0, calls: [], groups: [] },
  }
}

async function sweepExpiredProviderOffs(): Promise<void> {
  const [keys, accounts, configs] = await Promise.all([
    db.select().from(aiRelayKeyPool),
    db.select().from(aiRelayAccountPool).where(isNull(aiRelayAccountPool.ownerUserId)),
    db.select().from(aiModelConfig).where(isNull(aiModelConfig.ownerUuid)),
  ])
  const now = Date.now()
  for (const row of keys) {
    const meta = extraOfKey(row)
    const until = typeof meta.offUntil === 'string' ? Date.parse(meta.offUntil) : NaN
    if (Number.isFinite(until) && until <= now) {
      const next = { ...meta }
      delete next.offUntil
      await db
        .update(aiRelayKeyPool)
        .set({
          isEnabled: true,
          tempUnschedulable: false,
          extraMetadata: next,
          updatedAt: new Date(),
        })
        .where(eq(aiRelayKeyPool.id, row.id))
    }
  }
  for (const row of accounts) {
    const meta = extraOfAccount(row)
    const until = typeof meta.offUntil === 'string' ? Date.parse(meta.offUntil) : NaN
    if (Number.isFinite(until) && until <= now) {
      const next = { ...meta }
      delete next.offUntil
      await db
        .update(aiRelayAccountPool)
        .set({
          isEnabled: true,
          tempUnschedulable: false,
          extraMetadata: next,
          updatedAt: new Date(),
        })
        .where(eq(aiRelayAccountPool.id, row.id))
    }
  }
  for (const row of configs) {
    const admin = readAdminSettings(row.extraConfig)
    const until = admin.defaultKey?.offUntil
    if (typeof until === 'string' && Date.parse(until) <= now) {
      const nextAdmin: MagpieAdminSettings = {
        ...admin,
        defaultKey: { ...(admin.defaultKey ?? {}), offUntil: undefined },
      }
      await db
        .update(aiModelConfig)
        .set({ extraConfig: withAdminSettings(row.extraConfig, nextAdmin), updatedAt: new Date() })
        .where(eq(aiModelConfig.id, row.id))
    }
  }
}

export async function listMagpieProvidersState(): Promise<MagpieProvidersState> {
  await sweepExpiredProviderOffs()
  return providersStateFromData(await loadAll())
}

export async function listMagpieProviders(): Promise<MagpieProviderView[]> {
  return (await listMagpieProvidersState()).providers
}

async function resolveProviderCode(refRaw: unknown): Promise<string> {
  const ref = String(refRaw ?? '').trim()
  if (!ref) throw new MagpieAdminError('缺少供应商 id', 400, 'provider_id_required')
  const direct = await db
    .select({ code: aiModelConfig.providerCode })
    .from(aiModelConfig)
    .where(and(isNull(aiModelConfig.ownerUuid), eq(aiModelConfig.providerCode, ref)))
    .limit(1)
  if (direct[0]) return direct[0].code
  if (/^\d+$/.test(ref)) {
    const byId = await db
      .select({ code: aiModelConfig.providerCode })
      .from(aiModelConfig)
      .where(and(isNull(aiModelConfig.ownerUuid), eq(aiModelConfig.id, Number(ref))))
      .limit(1)
    if (byId[0]) return byId[0].code
  }
  const acct = await db
    .select({ code: aiRelayAccountPool.providerCode })
    .from(aiRelayAccountPool)
    .where(and(isNull(aiRelayAccountPool.ownerUserId), eq(aiRelayAccountPool.providerCode, ref)))
    .limit(1)
  if (acct[0]) return acct[0].code
  throw new MagpieAdminError(`供应商不存在：${ref}`, 404, 'provider_not_found')
}

function providerIdOf(body: JsonRecord): string {
  return String(body.id ?? body.provider ?? body.providerCode ?? '').trim()
}

async function snapshotForId(
  idRaw: unknown,
): Promise<{ snap: ProviderSnapshot; data: Awaited<ReturnType<typeof loadAll>> }> {
  const code = await resolveProviderCode(idRaw)
  const data = await loadAll()
  return { snap: snapshotOf(code, data), data }
}

async function getMagpieProvider(idRaw: unknown): Promise<MagpieProviderView> {
  const { snap } = await snapshotForId(idRaw)
  return providerViewOf(snap)
}

/** 取远程 Magpie Provider 的根地址与解密后的网关 Key（仅供服务端调用远端，绝不回显）。 */
export async function getRemoteMagpieConnection(
  idRaw: unknown,
): Promise<{ rootUrl: string; apiKey: string; providerId: string }> {
  const { snap } = await snapshotForId(idRaw)
  const admin = snap.config ? readAdminSettings(snap.config.extraConfig) : {}
  const rootUrl = admin.remoteMagpie?.rootUrl?.trim()
  if (!rootUrl) {
    throw new MagpieAdminError(
      `供应商 ${snap.code} 不是远程 Magpie Provider`,
      400,
      'remote_magpie_not_configured',
    )
  }
  const apiKey = decryptStored(snap.config?.apiKeyEnc ?? null) ?? ''
  if (!apiKey) {
    throw new MagpieAdminError(
      `远程 Magpie Provider ${snap.code} 没有可用网关 Key`,
      400,
      'remote_magpie_key_missing',
    )
  }
  return { rootUrl, apiKey, providerId: snap.code }
}

export interface MagpieProviderNativeTarget {
  providerId: string
  providerName: string
  baseUrl: string
  apiFormat: string
  apiKey: string
  protocol: 'openai' | 'anthropic' | 'gemini'
  configId: number
  keyPoolId: string | null
  keyName: string
  noModels: boolean
  search: boolean
  isArk: boolean
  disabledModels: string[]
}

/**
 * 原生透传（`/v1/magpie/native/<provider>/<path>`）的目标解析：
 * 只服务已启用、以 API Key 接入的供应商（默认 Key 或启用的 Key 池条目），
 * 账号登录 / OAuth / 远程 Magpie 一律拒绝。返回值仅供服务端转发使用，密钥绝不回显。
 */
export async function getMagpieProviderNativeTarget(
  idRaw: unknown,
): Promise<MagpieProviderNativeTarget> {
  const { snap } = await snapshotForId(idRaw)
  const config = snap.config
  if (!config) {
    if (snap.accounts.length > 0) {
      throw new MagpieAdminError(
        `供应商 ${snap.code} 只有登录账号，没有可用 API Key，不支持原生透传`,
        403,
        'native_key_required',
      )
    }
    throw new MagpieAdminError(`供应商不存在或未配置：${snap.code}`, 404, 'provider_not_found')
  }
  if (config.enabled === false) {
    throw new MagpieAdminError(`供应商 ${snap.code} 未启用`, 404, 'provider_not_found')
  }
  const admin = readAdminSettings(config.extraConfig)
  if (admin.remoteMagpie) {
    throw new MagpieAdminError(
      `供应商 ${snap.code} 是远程 Magpie，不支持原生透传`,
      403,
      'native_remote_unsupported',
    )
  }
  const baseUrl = String(config.baseUrl ?? '').trim()
  let parsedBase: URL
  try {
    parsedBase = new URL(baseUrl)
  } catch {
    throw new MagpieAdminError(
      `供应商 ${snap.code} 的 Base URL 无效`,
      400,
      'provider_base_url_invalid',
    )
  }
  if ((parsedBase.protocol !== 'http:' && parsedBase.protocol !== 'https:') || !parsedBase.host) {
    throw new MagpieAdminError(
      `供应商 ${snap.code} 的 Base URL 无效`,
      400,
      'provider_base_url_invalid',
    )
  }

  const defaultMeta = admin.defaultKey
  const defaultOff =
    Boolean(defaultMeta?.clear) ||
    (typeof defaultMeta?.offUntil === 'string' && isFuture(defaultMeta.offUntil))
  let apiKey: string | null = null
  let protocolRaw = ''
  let keyPoolId: string | null = null
  let keyName = '默认 Key'
  if (config.apiKeyEnc && !defaultOff) {
    const plain = decryptStored(config.apiKeyEnc)
    if (plain) {
      apiKey = plain
      protocolRaw = typeof defaultMeta?.protocol === 'string' ? defaultMeta.protocol : ''
      keyName = defaultMeta?.name || keyName
    }
  }
  if (!apiKey) {
    const sorted = [...snap.keys].sort((a, b) => a.priority - b.priority)
    for (const row of sorted) {
      if (!row.isEnabled || row.tempUnschedulable) continue
      const meta = extraOfKey(row)
      if (typeof meta.offUntil === 'string' && isFuture(meta.offUntil)) continue
      const plain = decryptStored(row.apiKeyEnc)
      if (!plain) continue
      apiKey = plain
      protocolRaw = typeof meta.protocol === 'string' ? meta.protocol : ''
      keyPoolId = row.id
      keyName = row.name || 'Key 池'
      break
    }
  }
  if (!apiKey) {
    if (snap.accounts.length > 0) {
      throw new MagpieAdminError(
        `供应商 ${snap.code} 只有登录账号，没有可用 API Key，不支持原生透传`,
        403,
        'native_key_required',
      )
    }
    throw new MagpieAdminError(
      `供应商 ${snap.code} 没有可用 API Key，无法原生透传`,
      403,
      'native_key_required',
    )
  }

  const apiFormat = String(config.apiFormat ?? 'openai_chat')
  const protoText = protocolRaw.toLowerCase()
  const hostLower = parsedBase.host.toLowerCase()
  let protocol: 'openai' | 'anthropic' | 'gemini' = 'openai'
  if (hostLower === 'generativelanguage.googleapis.com') {
    protocol = 'gemini'
  } else if (protoText.includes('anthropic')) {
    protocol = 'anthropic'
  } else if (protoText.includes('gemini') || protoText.includes('google')) {
    protocol = 'gemini'
  } else if (protoText.includes('openai')) {
    protocol = 'openai'
  } else if (apiFormat === 'anthropic_messages') {
    protocol = 'anthropic'
  } else if (apiFormat === 'gemini' || apiFormat === 'google' || apiFormat.includes('gemini')) {
    protocol = 'gemini'
  }

  const codeLower = snap.code.toLowerCase()
  const isArk =
    hostLower.endsWith('volces.com') ||
    codeLower === 'ark' ||
    codeLower.startsWith('ark-') ||
    codeLower.includes('volcengine')

  const disabledModels: string[] = []
  for (const row of snap.models) {
    if (row.enabled === false && row.modelId) disabledModels.push(row.modelId)
  }

  return {
    providerId: snap.code,
    providerName: config.name || snap.code,
    baseUrl,
    apiFormat,
    apiKey,
    protocol,
    configId: config.id,
    keyPoolId,
    keyName,
    noModels: Boolean(admin.noModels),
    search: Boolean(admin.search),
    isArk,
    disabledModels,
  }
}

async function getMagpieAlphaSearchTargetSingle(
  modelRaw: unknown,
): Promise<MagpieProviderNativeTarget | null> {
  const model = typeof modelRaw === 'string' ? modelRaw.trim() : ''
  if (!model) return null
  const slash = model.indexOf('/')
  if (slash > 0) {
    const prefix = model.slice(0, slash)
    const state = await listMagpieProvidersState()
    const hit = state.providers.find(
      (p) => p.id === prefix && !p.off && p.models.some((m) => m.enabled !== false),
    )
    if (hit) {
      try {
        return await getMagpieProviderNativeTarget(hit.id)
      } catch {
        return null
      }
    }
  }
  const state = await listMagpieProvidersState()
  for (const p of state.providers) {
    if (p.off) continue
    const hasModel = p.models.some(
      (m) =>
        m.enabled !== false &&
        (m.id === model || m.id === `${p.id}/${model}` || m.upstreamModel === model),
    )
    if (!hasModel) continue
    try {
      return await getMagpieProviderNativeTarget(p.id)
    } catch {
      return null
    }
  }
  return null
}

/**
 * `/v1/alpha/search` 的候选供应商解析，按尝试顺序返回：
 * - `group/<slug>`：复用路由组服务解析成员，按本次请求策略（manual/动态/order/rotate/weight）
 *   排序后逐个成员解析供应商，供搜索逐级失败回退；
 * - 其他模型名：保持单候选语义（`provider/model` 或供应商公开的裸模型名）。
 */
export async function getMagpieAlphaSearchTargets(
  modelRaw: unknown,
): Promise<MagpieProviderNativeTarget[]> {
  const model = typeof modelRaw === 'string' ? modelRaw.trim() : ''
  if (!model) return []
  const slug = parseRoutingGroupModel(model)
  if (!slug) {
    const single = await getMagpieAlphaSearchTargetSingle(model)
    return single ? [single] : []
  }
  const group = await resolveRoutingGroup(slug)
  if (!group) return []
  const members = await planRoutingGroupForRequest(group)
  const seen = new Set<string>()
  const targets: MagpieProviderNativeTarget[] = []
  for (const member of members) {
    const memberModel = member.model.trim()
    if (!memberModel || seen.has(memberModel)) continue
    seen.add(memberModel)
    const target = await getMagpieAlphaSearchTargetSingle(memberModel)
    if (target) targets.push(target)
  }
  return targets
}

/**
 * `/v1/alpha/search` 的供应商解析：请求 model 可以是 `provider/model`、
 * 供应商公开的裸模型名或路由组 `group/<slug>`。没有匹配或未启用返回 null。
 */
export async function getMagpieAlphaSearchTarget(
  modelRaw: unknown,
): Promise<MagpieProviderNativeTarget | null> {
  const targets = await getMagpieAlphaSearchTargets(modelRaw)
  return targets[0] ?? null
}

interface RemoteMagpieRediscoverResult {
  provider: MagpieProviderView
  state: MagpieProvidersState
  rootUrl: string
  changed: boolean
}

/** 手动触发局域网重连：扫描本机私网 /24，找到应答同一 Key 的实例后保存新地址。 */
export async function rediscoverRemoteMagpieProvider(
  idRaw: unknown,
  deps: RemoteMagpieRediscoverDeps = {},
): Promise<RemoteMagpieRediscoverResult> {
  const conn = await getRemoteMagpieConnection(idRaw)
  const found = await rediscoverRemoteMagpieOnLan(
    { rootUrl: conn.rootUrl, apiKey: conn.apiKey },
    deps,
  )
  if (!found) {
    throw new MagpieAdminError(
      '未在局域网找到应答该网关 Key 的远程 Magpie',
      404,
      'remote_magpie_not_found',
    )
  }
  const changed = found.rootUrl !== conn.rootUrl
  if (changed) {
    await saveProvider({
      id: conn.providerId,
      baseUrl: found.baseUrl,
      remoteMagpieRoot: found.rootUrl,
    })
  }
  const state = await listMagpieProvidersState()
  const provider = state.providers.find((p) => p.id === slugifyProviderId(conn.providerId))
  if (!provider) {
    throw new MagpieAdminError(
      '重连远程 Magpie 后未找到对应 Provider',
      500,
      'remote_magpie_save_failed',
    )
  }
  return { provider, state, rootUrl: found.rootUrl, changed }
}

const rediscoverCooldown = new Map<string, number>()
const rediscoverInFlight = new Map<string, Promise<string | null>>()
const REDISCOVER_COOLDOWN_MS = 60_000

/** 测试复位：清空远端重连的冷却与在飞状态。 */

/**
 * 转发失败时的自动重连（2026-12-22，对标 Magpie Remote magpie 的 IP 漂移自愈）：
 * 仅当该 Provider 配置了 remoteMagpie 根地址且当前地址是私网 IPv4 时才扫描本机 /24，
 * 60 秒冷却 + 同 Provider 单飞，找到新地址后更新 baseUrl / remoteMagpieRoot 并返回新 baseUrl；
 * 非远端 Provider、扫描无结果或任何失败一律返回 null，不打断原有 failover。
 */
export async function tryRediscoverRemoteMagpie(
  providerCode: string,
  deps: RemoteMagpieRediscoverDeps = {},
): Promise<string | null> {
  const code = slugifyProviderId(providerCode)
  if (!code) return null
  const last = rediscoverCooldown.get(code) ?? 0
  if (Date.now() - last < REDISCOVER_COOLDOWN_MS) return null
  const pending = rediscoverInFlight.get(code)
  if (pending) return pending
  const task = (async (): Promise<string | null> => {
    rediscoverCooldown.set(code, Date.now())
    try {
      const conn = await getRemoteMagpieConnection(code)
      const found = await rediscoverRemoteMagpieOnLan(
        { rootUrl: conn.rootUrl, apiKey: conn.apiKey },
        deps,
      )
      if (!found || found.rootUrl === conn.rootUrl) return null
      await saveProvider({
        id: conn.providerId,
        baseUrl: found.baseUrl,
        remoteMagpieRoot: found.rootUrl,
      })
      return found.baseUrl
    } catch {
      return null
    } finally {
      rediscoverInFlight.delete(code)
    }
  })()
  rediscoverInFlight.set(code, task)
  return task
}

/** 读取 Provider 的 System One 决策接口地址（未配置返回空串，由调用方按 baseUrl 推导）。 */
export async function getProviderSystemOneUrl(providerCode: string): Promise<string> {
  const code = slugifyProviderId(providerCode)
  if (!code) return ''
  const rows = await db
    .select({ extraConfig: aiModelConfig.extraConfig })
    .from(aiModelConfig)
    .where(and(isNull(aiModelConfig.ownerUuid), eq(aiModelConfig.providerCode, code)))
    .limit(1)
  const admin = readAdminSettings(rows[0]?.extraConfig ?? null)
  return typeof admin.systemOneUrl === 'string' ? admin.systemOneUrl.trim() : ''
}

/**
 * 裸 Provider id（如 `office`）在 System One 路由里自动选第一个决策模型：
 * 优先读取保存的 kind=decision，其次按模型名识别；只找启停且公开的模型，找不到返回 null。
 */
export async function getProviderFirstDecisionModel(
  providerCodeRaw: string,
): Promise<string | null> {
  const code = slugifyProviderId(providerCodeRaw)
  if (!code) return null
  let provider: MagpieProviderView
  try {
    provider = await getMagpieProvider(code)
  } catch {
    return null
  }
  for (const row of provider.models ?? []) {
    const id = typeof row.id === 'string' ? row.id.trim() : ''
    if (!id) continue
    if (row.enabled === false || row.isRelayPublic === false || row.exposed === false) continue
    const kind = normalizeStoredModelKind(row.kind)
    const bare = id.startsWith(`${code}/`) ? id.slice(code.length + 1) : id
    if (kind === 'decision' || detectDecisionModel(bare) || detectDecisionModel(id)) return id
  }
  return null
}

function normalizeModelsInput(raw: unknown): ModelInput[] {
  if (!Array.isArray(raw)) return []
  const out: ModelInput[] = []
  const seen = new Set<string>()
  for (const item of raw) {
    if (typeof item === 'string') {
      const id = item.trim()
      if (id && !seen.has(id)) {
        seen.add(id)
        out.push({ id })
      }
      continue
    }
    if (!item || typeof item !== 'object') continue
    const obj = item as JsonRecord
    const id = String(obj.id ?? obj.model ?? obj.value ?? '').trim()
    if (!id || seen.has(id)) continue
    seen.add(id)
    out.push({
      id,
      name: typeof obj.name === 'string' ? obj.name : undefined,
      enabled: typeof obj.enabled === 'boolean' ? obj.enabled : undefined,
      isRelayPublic:
        typeof obj.isRelayPublic === 'boolean'
          ? obj.isRelayPublic
          : typeof obj.exposed === 'boolean'
            ? obj.exposed
            : undefined,
      ...(normalizeStoredModelKind(obj.kind)
        ? { kind: normalizeStoredModelKind(obj.kind) as StoredModelKind }
        : {}),
    })
  }
  return out
}

async function resolveModelPrice(
  modelId: string,
): Promise<{ inputPricePer1k: number; outputPricePer1k: number }> {
  const lower = modelId.toLowerCase()
  const sameModel = await db
    .select({
      inputPricePer1k: aiModelConfigModels.inputPricePer1k,
      outputPricePer1k: aiModelConfigModels.outputPricePer1k,
    })
    .from(aiModelConfigModels)
    .where(
      and(
        sql`lower(${aiModelConfigModels.modelId}) = ${lower}`,
        sql`coalesce(${aiModelConfigModels.inputPricePer1k}, 0) > 0`,
        sql`coalesce(${aiModelConfigModels.outputPricePer1k}, 0) > 0`,
      ),
    )
    .limit(1)
  if (sameModel[0]?.inputPricePer1k && sameModel[0]?.outputPricePer1k) {
    return {
      inputPricePer1k: Number(sameModel[0].inputPricePer1k),
      outputPricePer1k: Number(sameModel[0].outputPricePer1k),
    }
  }
  const priced = await db
    .select({
      inputTokenPrice: aiPricing.inputTokenPrice,
      outputTokenPrice: aiPricing.outputTokenPrice,
      billingMode: aiPricing.billingMode,
    })
    .from(aiPricing)
    .where(and(sql`lower(${aiPricing.modelId}) = ${lower}`, eq(aiPricing.billingMode, 'token')))
    .orderBy(asc(aiPricing.effectiveAt))
    .limit(1)
  if (
    priced[0] &&
    Number(priced[0].inputTokenPrice) > 0 &&
    Number(priced[0].outputTokenPrice) > 0
  ) {
    return {
      inputPricePer1k: Number(priced[0].inputTokenPrice),
      outputPricePer1k: Number(priced[0].outputTokenPrice),
    }
  }
  return {
    inputPricePer1k: FALLBACK_MODEL_PRICE_PER_1K,
    outputPricePer1k: FALLBACK_MODEL_PRICE_PER_1K,
  }
}

async function saveProviderModels(
  configId: number,
  entries: ModelInput[],
  exact: boolean,
): Promise<void> {
  const existing = await db
    .select()
    .from(aiModelConfigModels)
    .where(eq(aiModelConfigModels.configId, configId))
  const byId = new Map(existing.map((m) => [m.modelId, m]))
  const listed = new Set(entries.map((e) => e.id))
  let index = 0
  for (const entry of entries) {
    const had = byId.get(entry.id)
    if (had) {
      await db
        .update(aiModelConfigModels)
        .set({
          displayName: entry.name ?? had.displayName,
          enabled: entry.enabled ?? had.enabled ?? true,
          isRelayPublic: entry.isRelayPublic ?? had.isRelayPublic ?? true,
          sortOrder: index,
          updatedAt: new Date(),
        })
        .where(eq(aiModelConfigModels.id, had.id))
    } else {
      const price = await resolveModelPrice(entry.id)
      await db.insert(aiModelConfigModels).values({
        configId,
        modelId: entry.id,
        displayName: entry.name ?? null,
        enabled: entry.enabled ?? true,
        isRelayPublic: entry.isRelayPublic ?? true,
        inputPricePer1k: price.inputPricePer1k,
        outputPricePer1k: price.outputPricePer1k,
        sortOrder: index,
      })
    }
    index += 1
  }
  if (exact) {
    for (const row of existing) {
      if (!listed.has(row.modelId) && (row.isRelayPublic || row.enabled)) {
        await db
          .update(aiModelConfigModels)
          .set({ isRelayPublic: false, updatedAt: new Date() })
          .where(eq(aiModelConfigModels.id, row.id))
      }
    }
  }
}

async function patchProviderAdmin(
  configId: number,
  mutate: (admin: MagpieAdminSettings) => void,
): Promise<void> {
  const rows = await db
    .select({ extraConfig: aiModelConfig.extraConfig })
    .from(aiModelConfig)
    .where(eq(aiModelConfig.id, configId))
    .limit(1)
  if (!rows[0]) return
  const admin: MagpieAdminSettings = { ...readAdminSettings(rows[0].extraConfig) }
  mutate(admin)
  await db
    .update(aiModelConfig)
    .set({ extraConfig: withAdminSettings(rows[0].extraConfig, admin), updatedAt: new Date() })
    .where(eq(aiModelConfig.id, configId))
}

async function saveProvider(body: JsonRecord): Promise<MagpieProvidersState> {
  const rawId = providerIdOf(body) || String(body.name ?? '')
  const code = slugifyProviderId(rawId)
  if (!code) throw new MagpieAdminError('缺少供应商 id', 400, 'provider_id_required')
  const configs = await db
    .select()
    .from(aiModelConfig)
    .where(and(isNull(aiModelConfig.ownerUuid), eq(aiModelConfig.providerCode, code)))
    .orderBy(asc(aiModelConfig.sortOrder), asc(aiModelConfig.id))
  const existing = configs[0] ?? null
  const baseRaw =
    body.baseUrl ??
    body.baseURL ??
    body.chat ??
    body.apiUrl ??
    body.apiURL ??
    body.url ??
    body.anthropic ??
    body.responses
  let baseUrl = typeof baseRaw === 'string' ? baseRaw.trim() : ''
  if (!baseUrl && typeof body.host === 'string' && body.host.trim()) {
    const host = body.host.trim()
    baseUrl = /^https?:\/\//i.test(host) ? host : `https://${host}`
  }
  if (!baseUrl) baseUrl = existing?.baseUrl ?? ''
  if (!baseUrl)
    throw new MagpieAdminError('缺少供应商接口地址 baseUrl', 400, 'provider_base_url_required')
  const apiFormat = normalizeApiFormat(
    body.apiFormat ??
      body.format ??
      (body.anthropic ? 'anthropic' : body.responses ? 'responses' : undefined),
    existing?.apiFormat ?? 'openai_chat',
  )
  const name =
    typeof body.name === 'string' && body.name.trim() ? body.name.trim() : (existing?.name ?? code)
  const keyRaw = body.key ?? body.apiKey ?? body.apikey
  const clearKey = body.clearKey === true
  const enabled =
    body.off !== undefined
      ? !Boolean(body.off)
      : body.enabled !== undefined
        ? Boolean(body.enabled)
        : (existing?.enabled ?? true)
  const description =
    typeof body.description === 'string' ? body.description : (existing?.description ?? null)
  const sortOrder =
    typeof body.sortOrder === 'number' ? body.sortOrder : (existing?.sortOrder ?? configs.length)
  const adminPatch: Partial<MagpieAdminSettings> = {}
  for (const key of [
    'routing',
    'affinity',
    'sink',
    'search',
    'usefirst',
    'noModels',
    'bestInFamily',
    'freeOnly',
    'listOff',
  ] as const) {
    if (body[key] !== undefined) {
      ;(adminPatch as Record<string, unknown>)[key] =
        key === 'routing' || key === 'affinity' ? String(body[key]) : Boolean(body[key])
    }
  }
  if (typeof body.remoteMagpieRoot === 'string' && body.remoteMagpieRoot.trim()) {
    adminPatch.remoteMagpie = { rootUrl: body.remoteMagpieRoot.trim() }
  }
  if (typeof body.systemOneUrl === 'string') {
    adminPatch.systemOneUrl = body.systemOneUrl.trim().slice(0, 500)
  }
  const modelPrefsPatch = asRecord(body.modelPrefs)
  if (Object.keys(modelPrefsPatch).length > 0) {
    adminPatch.modelPrefs = modelPrefsPatch as Record<string, ModelPref>
  }
  const outputsPatch = asRecord(body.outputs)
  if (Object.keys(outputsPatch).length > 0) {
    const merged = { ...(adminPatch.modelPrefs ?? {}) }
    for (const [modelId, value] of Object.entries(outputsPatch)) {
      const pref = { ...(merged[modelId] ?? {}) }
      pref.output = typeof value === 'number' ? value : Number(value)
      merged[modelId] = pref
    }
    adminPatch.modelPrefs = merged
  }
  const compactsPatch = asRecord(body.compacts)
  if (Object.keys(compactsPatch).length > 0) {
    const merged = { ...(adminPatch.modelPrefs ?? {}) }
    for (const [modelId, value] of Object.entries(compactsPatch)) {
      const pref = { ...(merged[modelId] ?? {}) }
      pref.compact = typeof value === 'number' ? value : Number(value)
      merged[modelId] = pref
    }
    adminPatch.modelPrefs = merged
  }
  let configId: number
  if (existing) {
    const nextExtra = mergeAdminPatch(existing.extraConfig, adminPatch)
    const sets: Partial<typeof aiModelConfig.$inferInsert> = {
      name,
      baseUrl,
      apiFormat,
      enabled,
      description,
      sortOrder,
      extraConfig: nextExtra,
      updatedAt: new Date(),
    }
    if (clearKey) sets.apiKeyEnc = null
    else if (typeof keyRaw === 'string' && keyRaw.trim())
      sets.apiKeyEnc = encryptStored(keyRaw.trim())
    await db.update(aiModelConfig).set(sets).where(eq(aiModelConfig.id, existing.id))
    configId = existing.id
  } else {
    const admin: MagpieAdminSettings = { ...adminPatch }
    const inserted = await db
      .insert(aiModelConfig)
      .values({
        providerCode: code,
        name,
        baseUrl,
        apiFormat,
        enabled,
        description,
        sortOrder,
        ownerUuid: null,
        apiKeyEnc:
          typeof keyRaw === 'string' && keyRaw.trim() ? encryptStored(keyRaw.trim()) : null,
        extraConfig: Object.keys(admin).length ? withAdminSettings(null, admin) : null,
      })
      .returning({ id: aiModelConfig.id })
    configId = inserted[0]!.id
  }
  if (body.noModels === true) {
    await saveProviderModels(configId, [], true)
  } else if (Array.isArray(body.models)) {
    const entries = normalizeModelsInput(body.models)
    const exact = body.exactModels !== false
    await saveProviderModels(configId, entries, exact)
    if (entries.some((e) => e.kind !== undefined)) {
      await patchProviderAdmin(configId, (admin) => {
        const next: Record<string, StoredModelKind> = { ...(admin.modelKinds ?? {}) }
        for (const entry of entries) {
          if (entry.kind) next[entry.id] = entry.kind
          else delete next[entry.id]
        }
        admin.modelKinds = next
      })
    }
  }
  if (typeof body.keyName === 'string' && body.keyName.trim()) {
    await patchProviderAdmin(configId, (admin) => {
      admin.defaultKey = { ...(admin.defaultKey ?? {}), name: body.keyName as string }
    })
  }
  return listMagpieProvidersState()
}

/** 连接另一台 Magpie：探测远端模型并保存为 Provider（对标 Remote magpie）。 */
export async function connectRemoteMagpie(body: JsonRecord): Promise<{
  provider: MagpieProviderView
  state: MagpieProvidersState
  discovered: number
  routingGroups: number
}> {
  const url = body.url ?? body.remoteUrl ?? body.baseUrl ?? body.chat
  const apiKey = String(body.key ?? body.apiKey ?? '').trim()
  let discovery: Awaited<ReturnType<typeof discoverRemoteMagpieModels>>
  try {
    discovery = await discoverRemoteMagpieModels({ rootUrl: String(url ?? ''), apiKey })
  } catch (err) {
    if (err instanceof RemoteMagpieError) {
      throw new MagpieAdminError(err.message, err.statusCode, err.code)
    }
    throw err
  }
  const remoteGroups = await discoverRemoteMagpieRoutingGroups({
    rootUrl: discovery.rootUrl,
    apiKey,
  })
  const host = hostOf(discovery.rootUrl)
  const rawId = body.id ?? body.providerId ?? body.name ?? `remote-${host || 'magpie'}`
  const code = slugifyProviderId(rawId)
  const name =
    typeof body.name === 'string' && body.name.trim()
      ? body.name.trim()
      : `Remote Magpie · ${host || 'magpie'}`
  const state = await saveProvider({
    ...body,
    id: code,
    name,
    baseUrl: discovery.baseUrl,
    apiFormat: 'openai_chat',
    key: apiKey,
    models: [
      ...discovery.models.map((m) => {
        const remoteKind = normalizeStoredModelKind(m.kind)
        return {
          id: namespacedRemoteModelId(code, normalizeDecisionModelAlias(m.id)),
          ...(m.name ? { name: m.name } : {}),
          ...(remoteKind ? { kind: remoteKind } : {}),
          enabled: true,
          isRelayPublic: true,
        }
      }),
      ...remoteGroupModelEntries(code, remoteGroups),
    ],
    remoteMagpieRoot: discovery.rootUrl,
    systemOneUrl: remoteMagpieSystemOneUrl(discovery.rootUrl),
  })
  const provider =
    state.providers.find((p) => p.id === code) ??
    state.providers.find((p) => p.id === slugifyProviderId(name))
  if (!provider) {
    throw new MagpieAdminError(
      '保存远程 Magpie 后未找到对应 Provider',
      500,
      'remote_magpie_save_failed',
    )
  }
  ensureRemoteProviderWire(code)
  return {
    provider,
    state,
    discovered: discovery.models.length,
    routingGroups: remoteGroups.length,
  }
}

/** 把远端路由组登记成本机模型 `office/group/<slug>`，经 Provider 级 * wire 还原为远端 `group/<slug>`。 */
function remoteGroupModelEntries(
  code: string,
  groups: RemoteMagpieRoutingGroup[],
  prevById?: Map<string, Record<string, unknown>>,
): Array<Record<string, unknown>> {
  return groups
    .filter((g) => g.enabled !== false)
    .map((g) => {
      const id = namespacedRemoteModelId(code, `group/${g.slug}`)
      const prev = prevById?.get(id)
      return {
        id,
        name: `group/${g.slug}${g.displayName ? ` · ${g.displayName}` : ''}`,
        enabled: typeof prev?.enabled === 'boolean' ? prev.enabled : true,
        isRelayPublic: typeof prev?.isRelayPublic === 'boolean' ? prev.isRelayPublic : true,
      }
    })
}

/** 远端 Provider 的模型在本机带 `<provider>/` 命名空间；没自定义 wire 时自动配 `*` 还原远端原名。 */
function ensureRemoteProviderWire(providerCode: string): void {
  if (!providerCode) return
  const config = readModelWireConfig()
  const exists = Object.keys(config.providers).some(
    (key) => key.toLowerCase() === providerCode.toLowerCase(),
  )
  if (!exists) setProviderWire(providerCode, '*')
}

/** 刷新远端 Magpie 模型列表（对标 TUI 的 `m`），保留本机已有模型的启停/公开设置。 */
export async function refreshRemoteMagpieModels(idRaw: unknown): Promise<{
  provider: MagpieProviderView
  state: MagpieProvidersState
  discovered: number
  routingGroups: number
}> {
  const conn = await getRemoteMagpieConnection(idRaw)
  const current = await getMagpieProvider(conn.providerId)
  let discovery: Awaited<ReturnType<typeof discoverRemoteMagpieModels>>
  try {
    discovery = await discoverRemoteMagpieModels({ rootUrl: conn.rootUrl, apiKey: conn.apiKey })
  } catch (err) {
    if (err instanceof RemoteMagpieError) {
      throw new MagpieAdminError(err.message, err.statusCode, err.code)
    }
    throw err
  }
  const remoteGroups = await discoverRemoteMagpieRoutingGroups({
    rootUrl: conn.rootUrl,
    apiKey: conn.apiKey,
  })
  const code = slugifyProviderId(conn.providerId)
  const prevById = new Map<string, Record<string, unknown>>()
  for (const row of current.models) {
    if (row && typeof row === 'object' && typeof row.id === 'string') prevById.set(row.id, row)
  }
  const nextSystemOneUrl =
    !current.systemOneUrl || current.systemOneUrl === remoteMagpieSystemOneUrl(conn.rootUrl)
      ? remoteMagpieSystemOneUrl(discovery.rootUrl)
      : current.systemOneUrl
  const state = await saveProvider({
    id: code,
    name: current.name,
    baseUrl: discovery.baseUrl,
    apiFormat: 'openai_chat',
    exactModels: false,
    remoteMagpieRoot: discovery.rootUrl,
    systemOneUrl: nextSystemOneUrl,
    models: [
      ...discovery.models.map((m) => {
        const id = namespacedRemoteModelId(code, normalizeDecisionModelAlias(m.id))
        const prev = prevById.get(id)
        const remoteKind = normalizeStoredModelKind(m.kind)
        return {
          id,
          ...(m.name ? { name: m.name } : {}),
          ...(remoteKind ? { kind: remoteKind } : {}),
          enabled: typeof prev?.enabled === 'boolean' ? prev.enabled : true,
          isRelayPublic: typeof prev?.isRelayPublic === 'boolean' ? prev.isRelayPublic : true,
        }
      }),
      ...remoteGroupModelEntries(code, remoteGroups, prevById),
    ],
  })
  const provider = state.providers.find((p) => p.id === code)
  if (!provider) {
    throw new MagpieAdminError(
      '刷新远程 Magpie 后未找到对应 Provider',
      500,
      'remote_magpie_save_failed',
    )
  }
  ensureRemoteProviderWire(code)
  return {
    provider,
    state,
    discovered: discovery.models.length,
    routingGroups: remoteGroups.length,
  }
}

function mergeAdminPatch(raw: string | null, patch: Partial<MagpieAdminSettings>): string {
  if (Object.keys(patch).length === 0) return raw ?? '{}'
  const current = readAdminSettings(raw)
  const merged: MagpieAdminSettings = { ...current }
  for (const [key, value] of Object.entries(patch)) {
    if (key === 'modelPrefs' && value && typeof value === 'object') {
      const prev = asRecord(current.modelPrefs)
      const incoming = asRecord(value)
      const next: Record<string, ModelPref> = { ...(current.modelPrefs ?? {}) }
      for (const [modelId, pref] of Object.entries(incoming)) {
        next[modelId] = { ...(prev[modelId] ?? {}), ...asRecord(pref) } as ModelPref
      }
      merged.modelPrefs = next
    } else {
      ;(merged as Record<string, unknown>)[key] = value
    }
  }
  return withAdminSettings(raw, merged)
}

async function deleteProvider(
  body: JsonRecord,
): Promise<MagpieProvidersState & { removed: number }> {
  const rawIds = Array.isArray(body.ids) ? body.ids : [providerIdOf(body)]
  const codes: string[] = []
  for (const raw of rawIds) {
    try {
      codes.push(await resolveProviderCode(raw))
    } catch (err) {
      if (!Array.isArray(body.ids)) throw err
    }
  }
  if (codes.length === 0) throw new MagpieAdminError('供应商不存在', 404, 'provider_not_found')
  let removed = 0
  for (const code of codes) {
    const configs = await db
      .select({ id: aiModelConfig.id })
      .from(aiModelConfig)
      .where(and(isNull(aiModelConfig.ownerUuid), eq(aiModelConfig.providerCode, code)))
    if (configs.length === 0) continue
    const ids = configs.map((c) => c.id)
    await db.delete(aiModelConfigModels).where(inArray(aiModelConfigModels.configId, ids))
    await db
      .delete(aiModelConfig)
      .where(and(isNull(aiModelConfig.ownerUuid), eq(aiModelConfig.providerCode, code)))
    await db.delete(aiRelayKeyPool).where(eq(aiRelayKeyPool.providerCode, code))
    removed += 1
  }
  if (removed === 0) throw new MagpieAdminError('供应商不存在', 404, 'provider_not_found')
  return { ...(await listMagpieProvidersState()), removed }
}

function resolveUpstreamKey(snap: ProviderSnapshot, bodyKey?: unknown): string | null {
  if (typeof bodyKey === 'string' && bodyKey.trim()) return bodyKey.trim()
  if (snap.config?.apiKeyEnc) {
    const plain = decryptStored(snap.config.apiKeyEnc)
    if (plain) return plain
  }
  const sorted = [...snap.keys].sort((a, b) => a.priority - b.priority)
  for (const row of sorted) {
    if (!row.isEnabled || row.tempUnschedulable) continue
    const plain = decryptStored(row.apiKeyEnc)
    if (plain) return plain
  }
  return null
}

function modelsUrlFor(baseUrl: string): string {
  const trimmed = baseUrl.trim().replace(/\/+$/, '')
  if (!trimmed) return ''
  if (/\/models$/i.test(trimmed)) return trimmed
  if (/\/chat\/completions$/i.test(trimmed))
    return trimmed.replace(/\/chat\/completions$/i, '/models')
  if (/\/messages$/i.test(trimmed)) return trimmed.replace(/\/messages$/i, '/models')
  if (/\/responses$/i.test(trimmed)) return trimmed.replace(/\/responses$/i, '/models')
  if (/\/v\d+(?:beta)?(?:\/openai)?$/i.test(trimmed)) return `${trimmed}/models`
  return `${trimmed}/v1/models`
}

function classifyIds(ids: UpstreamModel[]): UpstreamListing {
  const chat: UpstreamModel[] = []
  const embedIds: string[] = []
  const rerankIds: string[] = []
  const transcribeIds: string[] = []
  const speechIds: string[] = []
  const imageIds: string[] = []
  const videoIds: string[] = []
  for (const item of ids) {
    const id = item.id
    if (/rerank/i.test(id)) rerankIds.push(id)
    else if (/embed/i.test(id)) embedIds.push(id)
    else if (/whisper|transcri/i.test(id)) transcribeIds.push(id)
    else if (/(?:^|[-_/])tts(?:[-_/]|$)|speech-|gpt-4o-mini-tts/i.test(id)) speechIds.push(id)
    else if (/seedance|sora|veo|video/i.test(id)) videoIds.push(id)
    else if (/dall-e|imagen|seedream|gpt-image|flux|midjourney|image-[a-z]/i.test(id))
      imageIds.push(id)
    else chat.push(item)
  }
  return {
    models: chat,
    embedIds,
    rerankIds,
    transcribeIds,
    speechIds,
    imageIds,
    videoIds,
    apiModels: embedIds.length + rerankIds.length + transcribeIds.length + speechIds.length > 0,
  }
}

async function fetchUpstreamModels(
  baseUrl: string,
  apiFormat: string,
  apiKey: string | null,
): Promise<{ listing: UpstreamListing; status: number; latencyMs: number }> {
  const url = modelsUrlFor(baseUrl)
  if (!url) throw new MagpieAdminError('缺少上游接口地址', 400, 'provider_base_url_required')
  const headers: Record<string, string> = { Accept: 'application/json' }
  if (apiKey) {
    if (apiFormat === 'anthropic_messages') {
      headers['x-api-key'] = apiKey
      headers['anthropic-version'] = '2023-06-01'
    } else {
      headers.Authorization = `Bearer ${apiKey}`
    }
  }
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), 15_000)
  const started = Date.now()
  try {
    const res = await fetch(url, { method: 'GET', headers, signal: controller.signal })
    const latencyMs = Date.now() - started
    if (!res.ok) {
      throw new MagpieAdminError(
        `上游模型列表请求失败：HTTP ${res.status}`,
        502,
        'upstream_models_failed',
      )
    }
    const json = (await res.json()) as JsonRecord
    const dataRaw = Array.isArray(json.data)
      ? json.data
      : Array.isArray(json.models)
        ? json.models
        : []
    const items: UpstreamModel[] = []
    for (const item of dataRaw) {
      if (typeof item === 'string') {
        items.push({ id: item })
        continue
      }
      if (!item || typeof item !== 'object') continue
      const obj = item as JsonRecord
      const id = String(obj.id ?? obj.name ?? '').trim()
      if (!id) continue
      const name = typeof obj.display_name === 'string' ? obj.display_name : undefined
      items.push({ id, name })
    }
    return { listing: classifyIds(items), status: res.status, latencyMs }
  } catch (err) {
    if (err instanceof MagpieAdminError) throw err
    const message = err instanceof Error ? err.message : String(err)
    throw new MagpieAdminError(`无法连接上游：${message}`, 502, 'upstream_unreachable')
  } finally {
    clearTimeout(timer)
  }
}

function chatEndpoint(baseUrl: string, apiFormat: string): string {
  const trimmed = baseUrl.trim().replace(/\/+$/, '')
  if (apiFormat === 'anthropic_messages') {
    if (/\/messages$/i.test(trimmed)) return trimmed
    if (/\/v\d+$/i.test(trimmed)) return `${trimmed}/messages`
    return `${trimmed}/v1/messages`
  }
  if (apiFormat === 'openai_responses') {
    if (/\/responses$/i.test(trimmed)) return trimmed
    if (/\/v\d+$/i.test(trimmed)) return `${trimmed}/responses`
    return `${trimmed}/v1/responses`
  }
  if (/\/chat\/completions$/i.test(trimmed)) return trimmed
  if (/\/v\d+$/i.test(trimmed)) return `${trimmed}/chat/completions`
  return `${trimmed}/v1/chat/completions`
}

async function testUpstreamModel(
  baseUrl: string,
  apiFormat: string,
  apiKey: string | null,
  model: string,
  asAgent?: string,
): Promise<{
  model: string
  ok: boolean
  status: number
  latencyMs: number
  error?: string
}> {
  const url = chatEndpoint(baseUrl, apiFormat)
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    Accept: 'application/json',
  }
  if (apiKey) {
    if (apiFormat === 'anthropic_messages') {
      headers['x-api-key'] = apiKey
      headers['anthropic-version'] = '2023-06-01'
    } else {
      headers.Authorization = `Bearer ${apiKey}`
    }
  }
  if (asAgent) headers['User-Agent'] = asAgent
  const payload =
    apiFormat === 'anthropic_messages'
      ? { model, max_tokens: 1, messages: [{ role: 'user', content: 'ping' }] }
      : apiFormat === 'openai_responses'
        ? { model, input: 'ping', max_output_tokens: 1 }
        : {
            model,
            max_tokens: 1,
            messages: [{ role: 'user', content: 'ping' }],
            stream: false,
          }
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), 12_000)
  const started = Date.now()
  try {
    const res = await fetch(url, {
      method: 'POST',
      headers,
      body: JSON.stringify(payload),
      signal: controller.signal,
    })
    const latencyMs = Date.now() - started
    if (res.ok) return { model, ok: true, status: res.status, latencyMs }
    const text = await res.text().catch(() => '')
    return {
      model,
      ok: false,
      status: res.status,
      latencyMs,
      error: text.slice(0, 300) || `HTTP ${res.status}`,
    }
  } catch (err) {
    return {
      model,
      ok: false,
      status: 0,
      latencyMs: Date.now() - started,
      error: err instanceof Error ? err.message : String(err),
    }
  } finally {
    clearTimeout(timer)
  }
}

async function testProvider(body: JsonRecord): Promise<JsonRecord> {
  const { snap } = await snapshotForId(providerIdOf(body))
  if (!snap.config) {
    throw new MagpieAdminError('该供应商没有 API 配置，无法测试', 400, 'provider_config_missing')
  }
  const baseUrl =
    typeof body.baseUrl === 'string' && body.baseUrl.trim()
      ? body.baseUrl.trim()
      : snap.config.baseUrl
  const apiFormat = normalizeApiFormat(body.apiFormat ?? body.format, snap.config.apiFormat)
  const typedKey =
    typeof body.key === 'string' && body.key.trim()
      ? body.key.trim()
      : typeof body.apiKey === 'string' && body.apiKey.trim()
        ? body.apiKey.trim()
        : undefined
  const apiKey = resolveUpstreamKey(snap, typedKey)
  const rawModels = Array.isArray(body.test)
    ? body.test.filter((v): v is string => typeof v === 'string' && v.trim().length > 0)
    : typeof body.model === 'string' && body.model.trim()
      ? [body.model.trim()]
      : []
  if (rawModels.length === 0) {
    const fetched = await fetchUpstreamModels(baseUrl, apiFormat, apiKey)
    return {
      ok: true,
      status: fetched.status,
      latencyMs: fetched.latencyMs,
      models: fetched.listing.models.map((m) => m.id),
      provider: providerViewOf(snap),
    }
  }
  const results = []
  for (const model of rawModels) {
    results.push(
      await testUpstreamModel(
        baseUrl,
        apiFormat,
        apiKey,
        model,
        typeof body.as === 'string' ? body.as : undefined,
      ),
    )
  }
  return {
    ok: results.every((r) => r.ok),
    results,
    provider: providerViewOf(snap),
  }
}

async function refetchProviderModels(body: JsonRecord): Promise<JsonRecord> {
  const { snap } = await snapshotForId(providerIdOf(body))
  if (!snap.config) {
    throw new MagpieAdminError('该供应商没有 API 配置', 400, 'provider_config_missing')
  }
  const baseUrl =
    typeof body.baseUrl === 'string' && body.baseUrl.trim()
      ? body.baseUrl.trim()
      : snap.config.baseUrl
  const apiFormat = normalizeApiFormat(body.apiFormat ?? body.format, snap.config.apiFormat)
  const typedKey = typeof body.key === 'string' && body.key.trim() ? body.key.trim() : undefined
  const apiKey = resolveUpstreamKey(snap, typedKey)
  const fetched = await fetchUpstreamModels(baseUrl, apiFormat, apiKey)
  const all = [
    ...fetched.listing.models,
    ...fetched.listing.embedIds.map((id) => ({ id })),
    ...fetched.listing.rerankIds.map((id) => ({ id })),
    ...fetched.listing.transcribeIds.map((id) => ({ id })),
    ...fetched.listing.speechIds.map((id) => ({ id })),
  ]
  const existing = snap.models
  const fetchedIds = new Set(all.map((m) => m.id))
  const dropped = existing
    .filter((m) => !fetchedIds.has(m.modelId) && m.isRelayPublic)
    .map((m) => m.modelId)
  const entries: ModelInput[] = fetched.listing.models.map((m) => ({
    id: m.id,
    name: m.name,
  }))
  // 检索/语音模型也入库但不作为聊天模型公开
  const apiEntries: ModelInput[] = all
    .filter((m) => !fetched.listing.models.some((c) => c.id === m.id))
    .map((m) => ({ id: m.id, isRelayPublic: false }))
  await saveProviderModels(snap.config.id, [...entries, ...apiEntries], false)
  if (dropped.length > 0) {
    for (const row of existing) {
      if (!fetchedIds.has(row.modelId) && row.isRelayPublic) {
        await db
          .update(aiModelConfigModels)
          .set({ isRelayPublic: false, updatedAt: new Date() })
          .where(eq(aiModelConfigModels.id, row.id))
      }
    }
  }
  const fresh = await listMagpieProvidersState()
  return {
    count: fetched.listing.models.length,
    dropped,
    provider: fresh.providers.find((p) => p.id === snap.code),
    providers: fresh.providers,
    embedIds: fetched.listing.embedIds,
    rerankIds: fetched.listing.rerankIds,
    transcribeIds: fetched.listing.transcribeIds,
    speechIds: fetched.listing.speechIds,
  }
}

async function listUnsavedModels(body: JsonRecord): Promise<JsonRecord> {
  let baseUrl = String(body.baseUrl ?? body.baseURL ?? body.chat ?? body.url ?? '').trim()
  if (!baseUrl && body.id !== undefined) {
    const { snap } = await snapshotForId(providerIdOf(body))
    baseUrl = snap.config?.baseUrl ?? ''
  }
  if (!baseUrl && typeof body.host === 'string' && body.host.trim()) {
    baseUrl = `https://${body.host.trim()}`
  }
  if (!baseUrl) throw new MagpieAdminError('缺少上游接口地址', 400, 'provider_base_url_required')
  const apiFormat = normalizeApiFormat(body.apiFormat ?? body.format, 'openai_chat')
  const key =
    typeof body.key === 'string' && body.key.trim()
      ? body.key.trim()
      : typeof body.apiKey === 'string' && body.apiKey.trim()
        ? body.apiKey.trim()
        : null
  const fetched = await fetchUpstreamModels(baseUrl, apiFormat, key)
  const l = fetched.listing
  return {
    models: l.models,
    embedIds: l.embedIds,
    rerankIds: l.rerankIds,
    transcribeIds: l.transcribeIds,
    speechIds: l.speechIds,
    imageIds: l.imageIds,
    videoIds: l.videoIds,
    apiModels: l.apiModels,
  }
}

async function setProviderEnabled(idRaw: unknown, enabled: boolean): Promise<MagpieProvidersState> {
  const code = await resolveProviderCode(idRaw)
  const configs = await db
    .select({ id: aiModelConfig.id })
    .from(aiModelConfig)
    .where(and(isNull(aiModelConfig.ownerUuid), eq(aiModelConfig.providerCode, code)))
  if (configs.length > 0) {
    for (const cfg of configs) {
      await db
        .update(aiModelConfig)
        .set({ enabled, updatedAt: new Date() })
        .where(eq(aiModelConfig.id, cfg.id))
    }
  } else {
    await db
      .update(aiRelayAccountPool)
      .set({ isEnabled: enabled, updatedAt: new Date() })
      .where(and(isNull(aiRelayAccountPool.ownerUserId), eq(aiRelayAccountPool.providerCode, code)))
  }
  return listMagpieProvidersState()
}

async function setName(body: JsonRecord): Promise<MagpieProvidersState> {
  const { snap } = await snapshotForId(providerIdOf(body))
  if (typeof body.model === 'string' && body.model.trim()) {
    if (!snap.config)
      throw new MagpieAdminError('该供应商没有 API 配置', 400, 'provider_config_missing')
    const modelId = body.model.trim()
    const modelName = String(body.modelName ?? body.name ?? '').trim()
    await patchProviderAdmin(snap.config.id, (admin) => {
      const prefs = { ...(admin.modelPrefs ?? {}) }
      const pref = { ...(prefs[modelId] ?? {}) }
      if (modelName) pref.name = modelName
      else delete pref.name
      prefs[modelId] = pref
      admin.modelPrefs = prefs
    })
  } else {
    if (!snap.config)
      throw new MagpieAdminError('该供应商没有 API 配置', 400, 'provider_config_missing')
    const name = String(body.name ?? '').trim()
    if (!name) throw new MagpieAdminError('缺少供应商名称', 400, 'provider_name_required')
    await db
      .update(aiModelConfig)
      .set({ name, updatedAt: new Date() })
      .where(eq(aiModelConfig.id, snap.config.id))
  }
  return listMagpieProvidersState()
}

async function setModelCapability(
  action: 'efforts' | 'images',
  body: JsonRecord,
): Promise<MagpieProvidersState> {
  const { snap } = await snapshotForId(providerIdOf(body))
  if (!snap.config)
    throw new MagpieAdminError('该供应商没有 API 配置', 400, 'provider_config_missing')
  const modelId = String(body.model ?? '').trim()
  if (!modelId) throw new MagpieAdminError('缺少模型 id', 400, 'model_required')
  await patchProviderAdmin(snap.config.id, (admin) => {
    const prefs = { ...(admin.modelPrefs ?? {}) }
    const pref = { ...(prefs[modelId] ?? {}) }
    if (action === 'efforts') {
      if (body.efforts === null || body.efforts === undefined) delete pref.efforts
      else if (Array.isArray(body.efforts)) {
        pref.efforts = body.efforts.filter((v): v is string => typeof v === 'string')
      }
    } else {
      if (body.images === null || body.images === undefined) delete pref.images
      else pref.images = Boolean(body.images)
    }
    prefs[modelId] = pref
    admin.modelPrefs = prefs
  })
  return listMagpieProvidersState()
}

async function arrangeProviders(body: JsonRecord): Promise<MagpieProvidersState> {
  const rawOrder = body.providers ?? body.ids ?? body.order
  if (Array.isArray(rawOrder)) {
    const codes = rawOrder.map((v) => slugifyProviderId(v)).filter(Boolean)
    const codeSet = new Set(codes)
    const allConfigs = await db
      .select({ providerCode: aiModelConfig.providerCode, sortOrder: aiModelConfig.sortOrder })
      .from(aiModelConfig)
      .where(isNull(aiModelConfig.ownerUuid))
    const others = allConfigs.filter((c) => !codeSet.has(c.providerCode)).map((c) => c.sortOrder)
    const base = (others.length > 0 ? Math.min(...others) : 0) - codes.length
    let index = 0
    for (const code of codes) {
      await db
        .update(aiModelConfig)
        .set({ sortOrder: base + index, updatedAt: new Date() })
        .where(and(isNull(aiModelConfig.ownerUuid), eq(aiModelConfig.providerCode, code)))
      index += 1
    }
  }
  if (Array.isArray(body.accountOrder)) {
    const order = body.accountOrder.map((v) => String(v ?? '').trim()).filter(Boolean)
    const code = providerIdOf(body) ? await resolveProviderCode(providerIdOf(body)) : null
    if (code) {
      const accounts = await db
        .select({
          id: aiRelayAccountPool.id,
          uid: aiRelayAccountPool.uid,
          name: aiRelayAccountPool.name,
        })
        .from(aiRelayAccountPool)
        .where(
          and(isNull(aiRelayAccountPool.ownerUserId), eq(aiRelayAccountPool.providerCode, code)),
        )
      let index = 0
      for (const ref of order) {
        const acc = accounts.find((a) => a.id === ref || a.uid === ref || a.name === ref)
        if (!acc) continue
        await db
          .update(aiRelayAccountPool)
          .set({ priority: index, updatedAt: new Date() })
          .where(eq(aiRelayAccountPool.id, acc.id))
        index += 1
      }
    }
  }
  if (Array.isArray(body.keyOrder)) {
    const refs = body.keyOrder.map((v) => String(v ?? '').trim()).filter(Boolean)
    let index = 0
    for (const ref of refs) {
      if (ref === 'default') {
        const code = providerIdOf(body) ? await resolveProviderCode(providerIdOf(body)) : null
        if (code) {
          const cfg = await db
            .select({ id: aiModelConfig.id })
            .from(aiModelConfig)
            .where(and(isNull(aiModelConfig.ownerUuid), eq(aiModelConfig.providerCode, code)))
            .limit(1)
          if (cfg[0]) {
            await patchProviderAdmin(cfg[0].id, (admin) => {
              admin.defaultKey = {
                ...(admin.defaultKey ?? {}),
                weight: admin.defaultKey?.weight ?? 1,
              }
              admin.keyOrder = ['default', ...refs.filter((r) => r !== 'default')]
            })
          }
        }
      } else {
        await db
          .update(aiRelayKeyPool)
          .set({ priority: index, updatedAt: new Date() })
          .where(eq(aiRelayKeyPool.id, ref))
      }
      index += 1
    }
  }
  return listMagpieProvidersState()
}

/** 解析供应商「自带搜索」开关的目标值：显式 search/enabled 优先，否则在现有值上取反。 */
export function resolveProviderSearchSetting(body: JsonRecord, current: boolean): boolean {
  if (body.search !== undefined) return Boolean(body.search)
  if (body.enabled !== undefined) return Boolean(body.enabled)
  return !current
}

async function setProviderSetting(
  action: 'route' | 'affinity' | 'sink' | 'usefirst' | 'search',
  body: JsonRecord,
): Promise<MagpieProvidersState> {
  const { snap } = await snapshotForId(providerIdOf(body))
  if (!snap.config)
    throw new MagpieAdminError('该供应商没有 API 配置', 400, 'provider_config_missing')
  if (action === 'route') {
    const routing = String(body.routing ?? body.route ?? body.strategy ?? '').trim()
    await patchProviderAdmin(snap.config.id, (admin) => {
      if (routing) admin.routing = routing
      else delete admin.routing
    })
  } else if (action === 'affinity') {
    const affinity = String(body.affinity ?? body.stays ?? '').trim()
    await patchProviderAdmin(snap.config.id, (admin) => {
      if (affinity) admin.affinity = affinity
      else delete admin.affinity
    })
  } else if (action === 'sink') {
    const sink =
      body.sink !== undefined
        ? Boolean(body.sink)
        : body.enabled !== undefined
          ? Boolean(body.enabled)
          : !readAdminSettings(snap.config.extraConfig).sink
    await patchProviderAdmin(snap.config.id, (admin) => {
      admin.sink = sink
    })
  } else if (action === 'search') {
    const search = resolveProviderSearchSetting(
      body,
      Boolean(readAdminSettings(snap.config.extraConfig).search),
    )
    await patchProviderAdmin(snap.config.id, (admin) => {
      admin.search = search
    })
  } else {
    const first =
      body.first !== undefined
        ? Boolean(body.first)
        : body.enabled !== undefined
          ? Boolean(body.enabled)
          : !readAdminSettings(snap.config.extraConfig).usefirst
    await patchProviderAdmin(snap.config.id, (admin) => {
      admin.usefirst = first
    })
    if (first) {
      const minRow = await db
        .select({ min: sql<number>`coalesce(min(${aiModelConfig.sortOrder}), 0)::int` })
        .from(aiModelConfig)
        .where(isNull(aiModelConfig.ownerUuid))
      const next = (minRow[0]?.min ?? 0) - 1
      await db
        .update(aiModelConfig)
        .set({ sortOrder: next, updatedAt: new Date() })
        .where(eq(aiModelConfig.id, snap.config.id))
    }
  }
  return listMagpieProvidersState()
}

async function handleProviderScopedSetting(
  action: string,
  body: JsonRecord,
): Promise<MagpieProvidersState | null> {
  const targetRef = String(body.account ?? body.ref ?? body.user ?? '').trim()
  const providerRef = providerIdOf(body)
  if (!providerRef) return null
  const { snap } = await snapshotForId(providerRef)
  const keyRow = snap.keys.find(
    (k) => k.id === targetRef || k.name === targetRef || k.keyPrefix === targetRef,
  )
  const accountRow = snap.accounts.find(
    (a) => a.id === targetRef || a.uid === targetRef || a.name === targetRef,
  )
  const config = snap.config
  const needTarget = () => {
    if (!keyRow && !accountRow) {
      if (!targetRef && (action === 'budget' || action === 'accountorder')) return
      throw new MagpieAdminError('找不到目标账号或 Key', 404, 'account_not_found')
    }
  }
  switch (action) {
    case 'accountcap': {
      if (accountRow) {
        const cap = Number(body.cap ?? 0)
        await db
          .update(aiRelayAccountPool)
          .set({
            extraMetadata: {
              ...extraOfAccount(accountRow),
              cap: Number.isFinite(cap) && cap > 0 ? cap : undefined,
            },
            updatedAt: new Date(),
          })
          .where(eq(aiRelayAccountPool.id, accountRow.id))
        return listMagpieProvidersState()
      }
      needTarget()
      break
    }
    case 'windowcap': {
      const target = accountRow ?? keyRow
      if (!target) {
        needTarget()
        break
      }
      const meta = 'uid' in target ? extraOfAccount(target) : extraOfKey(target)
      const windowsRaw = Array.isArray(body.windows)
        ? body.windows.filter((v): v is string => typeof v === 'string')
        : typeof body.window === 'string'
          ? [body.window]
          : []
      const nextCaps = { ...asRecord(meta.windowCaps) }
      for (const win of windowsRaw) {
        if (body.amount !== undefined && body.amount !== null) {
          nextCaps[win] = { amount: Number(body.amount), cap: Number(body.cap ?? 0) }
        } else if (Number(body.cap ?? 0) > 0) {
          nextCaps[win] = { amount: null, cap: Number(body.cap) }
        } else {
          delete nextCaps[win]
        }
      }
      if ('uid' in target) {
        await db
          .update(aiRelayAccountPool)
          .set({ extraMetadata: { ...meta, windowCaps: nextCaps }, updatedAt: new Date() })
          .where(eq(aiRelayAccountPool.id, target.id))
      } else {
        await db
          .update(aiRelayKeyPool)
          .set({ extraMetadata: { ...meta, windowCaps: nextCaps }, updatedAt: new Date() })
          .where(eq(aiRelayKeyPool.id, target.id))
      }
      return listMagpieProvidersState()
    }
    case 'accountweight': {
      const weight = Math.max(0, Math.min(100, Math.trunc(Number(body.weight ?? 1))))
      if (keyRow) {
        await db
          .update(aiRelayKeyPool)
          .set({ weight: Math.max(1, weight), updatedAt: new Date() })
          .where(eq(aiRelayKeyPool.id, keyRow.id))
      } else if (accountRow) {
        await db
          .update(aiRelayAccountPool)
          .set({ weight: Math.max(1, weight), updatedAt: new Date() })
          .where(eq(aiRelayAccountPool.id, accountRow.id))
      } else {
        needTarget()
      }
      return listMagpieProvidersState()
    }
    case 'accountname': {
      if (accountRow) {
        const alias = String(body.alias ?? body.name ?? '').trim()
        await db
          .update(aiRelayAccountPool)
          .set({
            extraMetadata: { ...extraOfAccount(accountRow), alias: alias || undefined },
            updatedAt: new Date(),
          })
          .where(eq(aiRelayAccountPool.id, accountRow.id))
      } else if (keyRow) {
        const name = String(body.alias ?? body.name ?? '').trim()
        if (!name) throw new MagpieAdminError('缺少名称', 400, 'name_required')
        await db
          .update(aiRelayKeyPool)
          .set({ name, updatedAt: new Date() })
          .where(eq(aiRelayKeyPool.id, keyRow.id))
      } else {
        needTarget()
      }
      return listMagpieProvidersState()
    }
    case 'accountmodels': {
      const allow = Array.isArray(body.allow)
        ? body.allow.filter((v): v is string => typeof v === 'string')
        : []
      const target = accountRow ?? keyRow
      if (!target) {
        needTarget()
        break
      }
      if ('uid' in target) {
        await db
          .update(aiRelayAccountPool)
          .set({
            extraMetadata: {
              ...extraOfAccount(target),
              allowedModels: allow.length ? allow : undefined,
            },
            updatedAt: new Date(),
          })
          .where(eq(aiRelayAccountPool.id, target.id))
      } else {
        await db
          .update(aiRelayKeyPool)
          .set({
            extraMetadata: {
              ...extraOfKey(target),
              allowedModels: allow.length ? allow : undefined,
            },
            updatedAt: new Date(),
          })
          .where(eq(aiRelayKeyPool.id, target.id))
      }
      return listMagpieProvidersState()
    }
    case 'accountconcurrency': {
      const limit = body.limit === null || body.limit === undefined ? null : Number(body.limit)
      const target = accountRow ?? keyRow
      if (!target) {
        needTarget()
        break
      }
      if ('uid' in target) {
        await db
          .update(aiRelayAccountPool)
          .set({
            extraMetadata: {
              ...extraOfAccount(target),
              concurrency: limit === null || !Number.isFinite(limit) ? undefined : limit,
            },
            updatedAt: new Date(),
          })
          .where(eq(aiRelayAccountPool.id, target.id))
      } else {
        await db
          .update(aiRelayKeyPool)
          .set({
            extraMetadata: {
              ...extraOfKey(target),
              concurrency: limit === null || !Number.isFinite(limit) ? undefined : limit,
            },
            updatedAt: new Date(),
          })
          .where(eq(aiRelayKeyPool.id, target.id))
      }
      return listMagpieProvidersState()
    }
    case 'accountproxies': {
      if (accountRow) {
        const proxy = typeof body.proxy === 'string' ? body.proxy.trim() : ''
        await db
          .update(aiRelayAccountPool)
          .set({ proxyUrl: proxy || null, updatedAt: new Date() })
          .where(eq(aiRelayAccountPool.id, accountRow.id))
      } else {
        needTarget()
      }
      return listMagpieProvidersState()
    }
    case 'keyspendcap': {
      const target = keyRow ?? (config && targetRef === 'default' ? null : null)
      if (target) {
        await db
          .update(aiRelayKeyPool)
          .set({
            extraMetadata: {
              ...extraOfKey(target),
              spend: body.spend ?? undefined,
            },
            updatedAt: new Date(),
          })
          .where(eq(aiRelayKeyPool.id, target.id))
        return listMagpieProvidersState()
      }
      if (config && (!targetRef || targetRef === 'default')) {
        await patchProviderAdmin(config.id, (admin) => {
          const next = { ...(admin.defaultKey ?? {}) }
          if (body.spend === null || body.spend === undefined) delete next.spend
          else next.spend = body.spend
          admin.defaultKey = next
        })
        return listMagpieProvidersState()
      }
      needTarget()
      break
    }
    case 'budget': {
      if (!config) break
      await patchProviderAdmin(config.id, (admin) => {
        const spend = body.spend
        if (!spend) delete admin.budget
        else admin.budget = { period: String(body.period ?? 'day'), spend }
      })
      return listMagpieProvidersState()
    }
    case 'keyexpiring': {
      const target = keyRow
      if (target) {
        await db
          .update(aiRelayKeyPool)
          .set({
            extraMetadata: {
              ...extraOfKey(target),
              expiring: body.remove ? undefined : (body.expiring ?? undefined),
            },
            updatedAt: new Date(),
          })
          .where(eq(aiRelayKeyPool.id, target.id))
        return listMagpieProvidersState()
      }
      if (config && (!targetRef || targetRef === 'default')) {
        await patchProviderAdmin(config.id, (admin) => {
          const next = { ...(admin.defaultKey ?? {}) }
          if (body.remove || body.expiring === null) delete next.expiring
          else if (body.expiring !== undefined) next.expiring = body.expiring
          admin.defaultKey = next
        })
        return listMagpieProvidersState()
      }
      needTarget()
      break
    }
    case 'accountorder': {
      if (!config) return listMagpieProvidersState()
      const order = Array.isArray(body.accountOrder)
        ? body.accountOrder.map((v) => String(v ?? '').trim())
        : []
      let index = 0
      for (const ref of order) {
        const acc = snap.accounts.find((a) => a.id === ref || a.uid === ref || a.name === ref)
        if (!acc) continue
        await db
          .update(aiRelayAccountPool)
          .set({ priority: index, updatedAt: new Date() })
          .where(eq(aiRelayAccountPool.id, acc.id))
        index += 1
      }
      await patchProviderAdmin(config.id, (admin) => {
        admin.accountOrder = order
      })
      return listMagpieProvidersState()
    }
    case 'agentaccount': {
      if (!config) break
      const agent = String(body.agent ?? '').trim()
      const account = String(body.account ?? '').trim()
      if (!agent) throw new MagpieAdminError('缺少智能体 id', 400, 'agent_required')
      await patchProviderAdmin(config.id, (admin) => {
        const next = { ...(admin.agentAccounts ?? {}) }
        if (account) next[agent] = account
        else delete next[agent]
        admin.agentAccounts = next
      })
      return listMagpieProvidersState()
    }
    case 'quiet':
    case 'tuck': {
      if (accountRow) {
        await db
          .update(aiRelayAccountPool)
          .set({
            extraMetadata: {
              ...extraOfAccount(accountRow),
              [action === 'quiet' ? 'quiet' : 'tucked']: true,
            },
            updatedAt: new Date(),
          })
          .where(eq(aiRelayAccountPool.id, accountRow.id))
        return listMagpieProvidersState()
      }
      needTarget()
      break
    }
    case 'forget': {
      if (accountRow) {
        await db.delete(aiRelayAccountPool).where(eq(aiRelayAccountPool.id, accountRow.id))
        return listMagpieProvidersState()
      }
      needTarget()
      break
    }
    default:
      return null
  }
  return listMagpieProvidersState()
}

export async function handleMagpieProviderAction(
  action: string,
  body: JsonRecord,
): Promise<unknown> {
  switch (action) {
    case 'save': {
      const kind = String(body.type ?? body.kind ?? body.preset ?? '').toLowerCase()
      if (kind === 'remote-magpie' || kind === 'remote_magpie') {
        const result = await connectRemoteMagpie(body)
        return result.state
      }
      return saveProvider(body)
    }
    case 'delete':
      return deleteProvider(body)
    case 'on':
      return setProviderEnabled(providerIdOf(body), true)
    case 'off':
      return setProviderEnabled(providerIdOf(body), false)
    case 'name':
      return setName(body)
    case 'efforts':
    case 'images':
      return setModelCapability(action, body)
    case 'arrange':
      return arrangeProviders(body)
    case 'route':
    case 'affinity':
    case 'sink':
    case 'usefirst':
    case 'search':
      return setProviderSetting(action, body)
    case 'test':
      return testProvider(body)
    case 'models':
      return refetchProviderModels(body)
    case 'list':
      return listUnsavedModels(body)
    default: {
      const scoped = await handleProviderScopedSetting(action, body)
      if (scoped) return scoped
      throw new MagpieAdminError(`未知的供应商操作：${action}`, 404, 'not_found')
    }
  }
}

export async function requireProviderContext(idRaw: unknown): Promise<ProviderSnapshot> {
  return (await snapshotForId(idRaw)).snap
}

export async function reloadProvidersState(): Promise<MagpieProvidersState> {
  return listMagpieProvidersState()
}

export function toJsonRecord(value: unknown): JsonRecord {
  return asRecord(value)
}

export function keyExtra(row: KeyPoolRow): JsonRecord {
  return extraOfKey(row)
}

export function accountExtra(row: AccountPoolRow): JsonRecord {
  return extraOfAccount(row)
}

export async function updateDefaultKeyMeta(
  configId: number,
  mutate: (meta: DefaultKeyMeta) => void,
): Promise<void> {
  await patchProviderAdmin(configId, (admin) => {
    const next: DefaultKeyMeta = { ...(admin.defaultKey ?? {}) }
    mutate(next)
    admin.defaultKey = next
  })
}

export type { JsonRecord, ProviderSnapshot }
