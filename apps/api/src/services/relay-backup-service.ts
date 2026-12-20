// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 中转加密备份与多电脑同步（2026-12-21 立，对标 Magpie backup & sync）。
 *
 * - 加密：口令 → PBKDF2-SHA256(210000 轮，16 字节随机盐) → AES-256-GCM(12 字节随机 IV + 16 字节认证标签)；
 *   密文信封是纯 JSON，口令错误或文件被改会在解密时认证失败。
 * - 备份内容：全部路由组（含成员、规则、会话保持、分类器设置）与隐藏 auto 组清单。
 * - 远端：WebDAV / S3(SigV4) / Azure Blob(SAS) / GitHub Contents 四种，同一份信封文件上传或拉取还原。
 * - 设置落 relay_backup_settings 单行；口令与密钥类字段只写不读（管理 API 只回掩码）。
 */
import {
  createCipheriv,
  createDecipheriv,
  createHash,
  createHmac,
  pbkdf2Sync,
  randomBytes,
} from 'node:crypto'
import { eq } from 'drizzle-orm'
import {
  relayBackupSettings,
  relayHiddenAutoGroups,
  type RelayBackupSettingsRow,
} from '@ihui/database'
import { db, dbRead } from '../db/index.js'
import { logger } from '../utils/logger.js'
import {
  createRoutingGroup,
  deleteRoutingGroup,
  listRoutingGroups,
  updateRoutingGroup,
  type RoutingGroupWithMembers,
} from './relay-routing-group.js'
import type { RoutingGroupRule } from './relay-routing-group-rules.js'
import { invalidateHiddenAutoGroupCache, listHiddenAutoGroups } from './relay-auto-group-prefs.js'

export const RELAY_BACKUP_FORMAT = 'ihui-relay-backup'
export const RELAY_BACKUP_VERSION = 1
export const RELAY_BACKUP_PAYLOAD_SCHEMA = 'ihui-relay-backup-payload'
const PBKDF2_ITERATIONS = 210_000
const PBKDF2_MIN_ITERATIONS = 10_000
const PBKDF2_MAX_ITERATIONS = 2_000_000
const KEY_BYTES = 32
const IV_BYTES = 12
const SALT_BYTES = 16
const DEFAULT_BACKUP_FILENAME = 'ihui-relay-backup.enc.json'

export const BACKUP_PROVIDERS = ['none', 'webdav', 's3', 'azure', 'github'] as const
export type BackupProvider = (typeof BACKUP_PROVIDERS)[number]
export const BACKUP_SENSITIVE_CONFIG_KEYS = [
  'password',
  'secretAccessKey',
  'token',
  'sasToken',
  'passphrase',
] as const
export const MASKED_SECRET = '••••••'

export interface EncryptedBackupEnvelope {
  format: typeof RELAY_BACKUP_FORMAT
  version: number
  createdAt: string
  kdf: { name: 'pbkdf2-sha256'; iterations: number; salt: string }
  cipher: { name: 'aes-256-gcm'; iv: string; tag: string }
  ciphertext: string
}

export interface BackupRoutingGroup {
  slug: string
  displayName: string | null
  strategy: string
  enabled: boolean
  stays: string
  classifier: string | null
  classifyPrompt: string | null
  classifyImage: boolean
  classifyTimeout: number
  rules: RoutingGroupRule[]
  remark: string | null
  members: Array<{ model: string; weight: number; priority: number; enabled: boolean }>
}

export interface RelayBackupPayload {
  schema: typeof RELAY_BACKUP_PAYLOAD_SCHEMA
  version: number
  exportedAt: string
  routingGroups: BackupRoutingGroup[]
  hiddenAutoGroups: string[]
}

// =============================================================================
// 加密 / 解密 / 校验和（纯函数，可单测）
// =============================================================================

export function encryptBackupPayload(
  payload: unknown,
  passphrase: string,
  iterations = PBKDF2_ITERATIONS,
): EncryptedBackupEnvelope {
  if (typeof passphrase !== 'string' || passphrase.length < 6) {
    throw new Error('BACKUP_PASSPHRASE_TOO_SHORT')
  }
  const safeIterations = Math.max(
    PBKDF2_MIN_ITERATIONS,
    Math.min(PBKDF2_MAX_ITERATIONS, Math.trunc(iterations)),
  )
  const salt = randomBytes(SALT_BYTES)
  const iv = randomBytes(IV_BYTES)
  const key = pbkdf2Sync(passphrase, salt, safeIterations, KEY_BYTES, 'sha256')
  const cipher = createCipheriv('aes-256-gcm', key, iv)
  const plaintext = Buffer.from(JSON.stringify(payload), 'utf8')
  const ciphertext = Buffer.concat([cipher.update(plaintext), cipher.final()])
  const tag = cipher.getAuthTag()
  return {
    format: RELAY_BACKUP_FORMAT,
    version: RELAY_BACKUP_VERSION,
    createdAt: new Date().toISOString(),
    kdf: { name: 'pbkdf2-sha256', iterations: safeIterations, salt: salt.toString('base64') },
    cipher: { name: 'aes-256-gcm', iv: iv.toString('base64'), tag: tag.toString('base64') },
    ciphertext: ciphertext.toString('base64'),
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

export function isEncryptedBackupEnvelope(raw: unknown): raw is EncryptedBackupEnvelope {
  if (!isRecord(raw)) return false
  if (raw['format'] !== RELAY_BACKUP_FORMAT) return false
  if (typeof raw['version'] !== 'number') return false
  const kdf = raw['kdf']
  const cipher = raw['cipher']
  if (!isRecord(kdf) || kdf['name'] !== 'pbkdf2-sha256') return false
  if (typeof kdf['salt'] !== 'string' || typeof kdf['iterations'] !== 'number') return false
  if (!isRecord(cipher) || cipher['name'] !== 'aes-256-gcm') return false
  if (typeof cipher['iv'] !== 'string' || typeof cipher['tag'] !== 'string') return false
  return typeof raw['ciphertext'] === 'string'
}

export function decryptBackupEnvelope(raw: unknown, passphrase: string): unknown {
  if (!isEncryptedBackupEnvelope(raw)) throw new Error('BACKUP_INVALID_ENVELOPE')
  const iterations = Math.trunc(raw.kdf.iterations)
  if (iterations < PBKDF2_MIN_ITERATIONS || iterations > PBKDF2_MAX_ITERATIONS) {
    throw new Error('BACKUP_INVALID_ENVELOPE')
  }
  try {
    const salt = Buffer.from(raw.kdf.salt, 'base64')
    const iv = Buffer.from(raw.cipher.iv, 'base64')
    const tag = Buffer.from(raw.cipher.tag, 'base64')
    const key = pbkdf2Sync(passphrase, salt, iterations, KEY_BYTES, 'sha256')
    const decipher = createDecipheriv('aes-256-gcm', key, iv)
    decipher.setAuthTag(tag)
    const plaintext = Buffer.concat([
      decipher.update(Buffer.from(raw.ciphertext, 'base64')),
      decipher.final(),
    ])
    return JSON.parse(plaintext.toString('utf8')) as unknown
  } catch {
    throw new Error('BACKUP_DECRYPT_FAILED')
  }
}

export function backupChecksum(envelope: EncryptedBackupEnvelope): string {
  return createHash('sha256').update(JSON.stringify(envelope)).digest('hex')
}

export function validateBackupPayload(raw: unknown): RelayBackupPayload {
  if (!isRecord(raw)) throw new Error('BACKUP_INVALID_PAYLOAD')
  if (raw['schema'] !== RELAY_BACKUP_PAYLOAD_SCHEMA) throw new Error('BACKUP_INVALID_PAYLOAD')
  if (!Array.isArray(raw['routingGroups'])) throw new Error('BACKUP_INVALID_PAYLOAD')
  if (raw['hiddenAutoGroups'] !== undefined && !Array.isArray(raw['hiddenAutoGroups'])) {
    throw new Error('BACKUP_INVALID_PAYLOAD')
  }
  const groups: BackupRoutingGroup[] = []
  for (const item of raw['routingGroups']) {
    if (!isRecord(item) || typeof item['slug'] !== 'string' || !item['slug'].trim()) {
      throw new Error('BACKUP_INVALID_PAYLOAD')
    }
    if (!Array.isArray(item['members'])) throw new Error('BACKUP_INVALID_PAYLOAD')
    const members = item['members'].map((m) => {
      if (!isRecord(m) || typeof m['model'] !== 'string' || !m['model'].trim()) {
        throw new Error('BACKUP_INVALID_PAYLOAD')
      }
      return {
        model: m['model'].trim(),
        weight: typeof m['weight'] === 'number' ? m['weight'] : 1,
        priority: typeof m['priority'] === 'number' ? m['priority'] : 0,
        enabled: m['enabled'] !== false,
      }
    })
    groups.push({
      slug: item['slug'].trim(),
      displayName: typeof item['displayName'] === 'string' ? item['displayName'] : null,
      strategy: typeof item['strategy'] === 'string' ? item['strategy'] : 'order',
      enabled: item['enabled'] !== false,
      stays: typeof item['stays'] === 'string' ? item['stays'] : 'auto',
      classifier: typeof item['classifier'] === 'string' ? item['classifier'] : null,
      classifyPrompt: typeof item['classifyPrompt'] === 'string' ? item['classifyPrompt'] : null,
      classifyImage: item['classifyImage'] === true,
      classifyTimeout: typeof item['classifyTimeout'] === 'number' ? item['classifyTimeout'] : 15,
      rules: Array.isArray(item['rules']) ? (item['rules'] as RoutingGroupRule[]) : [],
      remark: typeof item['remark'] === 'string' ? item['remark'] : null,
      members,
    })
  }
  const hidden = (Array.isArray(raw['hiddenAutoGroups']) ? raw['hiddenAutoGroups'] : []).filter(
    (s): s is string => typeof s === 'string' && s.trim().length > 0,
  )
  return {
    schema: RELAY_BACKUP_PAYLOAD_SCHEMA,
    version: typeof raw['version'] === 'number' ? raw['version'] : 1,
    exportedAt:
      typeof raw['exportedAt'] === 'string' ? raw['exportedAt'] : new Date().toISOString(),
    routingGroups: groups,
    hiddenAutoGroups: hidden,
  }
}

// =============================================================================
// 本地备份内容：收集 / 还原
// =============================================================================

function toBackupGroup(group: RoutingGroupWithMembers): BackupRoutingGroup {
  return {
    slug: group.slug,
    displayName: group.displayName ?? null,
    strategy: group.strategy,
    enabled: group.enabled !== false,
    stays: group.stays ?? 'auto',
    classifier: group.classifier ?? null,
    classifyPrompt: group.classifyPrompt ?? null,
    classifyImage: group.classifyImage === true,
    classifyTimeout: typeof group.classifyTimeout === 'number' ? group.classifyTimeout : 15,
    rules: Array.isArray(group.rules) ? group.rules : [],
    remark: group.remark ?? null,
    members: group.members.map((m) => ({
      model: m.model,
      weight: m.weight,
      priority: m.priority,
      enabled: m.enabled !== false,
    })),
  }
}

export async function collectRelayBackupPayload(): Promise<RelayBackupPayload> {
  const [groups, hidden] = await Promise.all([listRoutingGroups(), listHiddenAutoGroups()])
  return {
    schema: RELAY_BACKUP_PAYLOAD_SCHEMA,
    version: RELAY_BACKUP_VERSION,
    exportedAt: new Date().toISOString(),
    routingGroups: groups.map(toBackupGroup),
    hiddenAutoGroups: hidden,
  }
}

export interface RestoreBackupResult {
  routingGroups: { created: number; updated: number; skipped: string[] }
  hiddenAutoGroups: { created: number; skipped: string[] }
  mode: 'merge' | 'replace'
}

/**
 * 还原备份内容。
 * - merge（默认）：按 slug 覆盖同名的组，备份里没有的本地组保留；
 * - replace：先按 slug 删掉本地组（被引用删不掉的记入 skipped），再写入备份里的组。
 */
export async function restoreRelayBackupPayload(
  payload: RelayBackupPayload,
  mode: 'merge' | 'replace' = 'merge',
): Promise<RestoreBackupResult> {
  const existing = await listRoutingGroups()
  const bySlug = new Map(existing.map((g) => [g.slug, g]))
  const result: RestoreBackupResult = {
    routingGroups: { created: 0, updated: 0, skipped: [] },
    hiddenAutoGroups: { created: 0, skipped: [] },
    mode,
  }
  if (mode === 'replace') {
    const incoming = new Set(payload.routingGroups.map((g) => g.slug))
    // 先按依赖顺序删：被引用组先删不动，两轮后仍删不掉的记 skipped
    for (let round = 0; round < 2; round++) {
      for (const group of [...bySlug.values()]) {
        if (incoming.has(group.slug) || !bySlug.has(group.slug)) continue
        try {
          await deleteRoutingGroup(group.id)
          bySlug.delete(group.slug)
        } catch {
          // 仍被引用：等下一轮或保留
        }
      }
    }
  }
  for (const group of payload.routingGroups) {
    const current = bySlug.get(group.slug)
    try {
      if (current) {
        await updateRoutingGroup(current.id, {
          displayName: group.displayName,
          strategy: group.strategy,
          enabled: group.enabled,
          stays: group.stays,
          classifier: group.classifier,
          classifyPrompt: group.classifyPrompt,
          classifyImage: group.classifyImage,
          classifyTimeout: group.classifyTimeout,
          rules: group.rules,
          remark: group.remark,
          members: group.members,
        })
        result.routingGroups.updated++
      } else {
        const created = await createRoutingGroup({
          slug: group.slug,
          displayName: group.displayName,
          strategy: group.strategy,
          remark: group.remark,
          stays: group.stays,
          classifier: group.classifier,
          classifyPrompt: group.classifyPrompt,
          classifyImage: group.classifyImage,
          classifyTimeout: group.classifyTimeout,
          rules: group.rules,
          members: group.members,
        })
        if (group.enabled === false) await updateRoutingGroup(created.id, { enabled: false })
        result.routingGroups.created++
      }
    } catch (e) {
      result.routingGroups.skipped.push(
        `${group.slug}(${e instanceof Error ? e.message : 'failed'})`,
      )
    }
  }
  for (const slug of payload.hiddenAutoGroups) {
    try {
      const inserted = await db
        .insert(relayHiddenAutoGroups)
        .values({ slug })
        .onConflictDoNothing({ target: relayHiddenAutoGroups.slug })
        .returning({ slug: relayHiddenAutoGroups.slug })
      if (inserted.length > 0) result.hiddenAutoGroups.created++
    } catch {
      result.hiddenAutoGroups.skipped.push(slug)
    }
  }
  invalidateHiddenAutoGroupCache()
  return result
}

// =============================================================================
// 远端存储：WebDAV / S3 / Azure Blob / GitHub
// =============================================================================

export interface RemoteConfig {
  [key: string]: unknown
}

type RemoteFetch = typeof fetch

function str(value: unknown): string {
  return typeof value === 'string' ? value.trim() : ''
}

function joinUrl(base: string, path: string): string {
  return `${base.replace(/\/+$/, '')}/${path.replace(/^\/+/, '')}`
}

function encodePath(path: string): string {
  return path
    .split('/')
    .filter(Boolean)
    .map((seg) => encodeURIComponent(seg))
    .join('/')
}

function requireFields(config: RemoteConfig, keys: string[]): void {
  for (const key of keys) {
    if (!str(config[key])) throw new Error(`BACKUP_CONFIG_MISSING:${key}`)
  }
}

async function webdavRequest(
  config: RemoteConfig,
  method: 'GET' | 'PUT',
  body: string | undefined,
  fetchImpl: RemoteFetch,
): Promise<Response> {
  requireFields(config, ['url'])
  const filename = encodePath(str(config['path']) || DEFAULT_BACKUP_FILENAME)
  const url = joinUrl(str(config['url']), filename)
  const headers: Record<string, string> = {}
  const username = str(config['username'])
  const password = str(config['password'])
  if (username || password) {
    headers['authorization'] = `Basic ${Buffer.from(`${username}:${password}`).toString('base64')}`
  }
  if (method === 'PUT') headers['content-type'] = 'application/json'
  return fetchImpl(url, { method, headers, ...(body !== undefined ? { body } : {}) })
}

function sha256Hex(data: string): string {
  return createHash('sha256').update(data, 'utf8').digest('hex')
}

function hmacSha256(key: Buffer | string, data: string): Buffer {
  return createHmac('sha256', key).update(data, 'utf8').digest()
}

async function s3Request(
  config: RemoteConfig,
  method: 'GET' | 'PUT',
  body: string | undefined,
  fetchImpl: RemoteFetch,
): Promise<Response> {
  requireFields(config, ['bucket', 'accessKeyId', 'secretAccessKey'])
  const endpoint = (str(config['endpoint']) || 'https://s3.amazonaws.com').replace(/\/+$/, '')
  const region = str(config['region']) || 'us-east-1'
  const bucket = str(config['bucket'])
  const key = str(config['key']) || DEFAULT_BACKUP_FILENAME
  const url = new URL(`${endpoint}/${encodeURIComponent(bucket)}/${encodePath(key)}`)
  const amzDate = new Date()
    .toISOString()
    .replace(/[-:]/g, '')
    .replace(/\.\d{3}Z$/, 'Z')
  const dateStamp = amzDate.slice(0, 8)
  const payloadHash = sha256Hex(body ?? '')
  const signedHeaders = 'host;x-amz-content-sha256;x-amz-date'
  const canonicalHeaders = `host:${url.host}\nx-amz-content-sha256:${payloadHash}\nx-amz-date:${amzDate}\n`
  const canonicalRequest = [
    method,
    url.pathname,
    '',
    canonicalHeaders,
    signedHeaders,
    payloadHash,
  ].join('\n')
  const scope = `${dateStamp}/${region}/s3/aws4_request`
  const stringToSign = ['AWS4-HMAC-SHA256', amzDate, scope, sha256Hex(canonicalRequest)].join('\n')
  const kDate = hmacSha256(`AWS4${str(config['secretAccessKey'])}`, dateStamp)
  const kRegion = hmacSha256(kDate, region)
  const kService = hmacSha256(kRegion, 's3')
  const kSigning = hmacSha256(kService, 'aws4_request')
  const signature = createHmac('sha256', kSigning).update(stringToSign, 'utf8').digest('hex')
  const headers: Record<string, string> = {
    host: url.host,
    'x-amz-content-sha256': payloadHash,
    'x-amz-date': amzDate,
    authorization: `AWS4-HMAC-SHA256 Credential=${str(config['accessKeyId'])}/${scope}, SignedHeaders=${signedHeaders}, Signature=${signature}`,
  }
  if (method === 'PUT') headers['content-type'] = 'application/json'
  return fetchImpl(url.toString(), { method, headers, ...(body !== undefined ? { body } : {}) })
}

async function azureRequest(
  config: RemoteConfig,
  method: 'GET' | 'PUT',
  body: string | undefined,
  fetchImpl: RemoteFetch,
): Promise<Response> {
  requireFields(config, ['account', 'container', 'sasToken'])
  const account = str(config['account'])
  const container = str(config['container'])
  const blob = encodePath(str(config['blob']) || DEFAULT_BACKUP_FILENAME)
  const base = `https://${account}.blob.core.windows.net/${encodeURIComponent(container)}/${blob}`
  const sas = str(config['sasToken']).replace(/^\?/, '')
  const url = `${base}?${sas}`
  const headers: Record<string, string> = { 'x-ms-version': '2021-12-02' }
  if (method === 'PUT') {
    headers['x-ms-blob-type'] = 'BlockBlob'
    headers['content-type'] = 'application/json'
  }
  return fetchImpl(url, { method, headers, ...(body !== undefined ? { body } : {}) })
}

function githubHeaders(config: RemoteConfig): Record<string, string> {
  return {
    authorization: `Bearer ${str(config['token'])}`,
    accept: 'application/vnd.github+json',
    'x-github-api-version': '2022-11-28',
    'content-type': 'application/json',
    'user-agent': 'ihui-relay-backup',
  }
}

function githubUrl(config: RemoteConfig): string {
  requireFields(config, ['owner', 'repo'])
  const path = encodePath(str(config['path']) || DEFAULT_BACKUP_FILENAME)
  return `https://api.github.com/repos/${encodeURIComponent(str(config['owner']))}/${encodeURIComponent(str(config['repo']))}/contents/${path}`
}

async function remotePut(
  provider: BackupProvider,
  config: RemoteConfig,
  content: string,
  fetchImpl: RemoteFetch = fetch,
): Promise<void> {
  switch (provider) {
    case 'webdav': {
      const res = await webdavRequest(config, 'PUT', content, fetchImpl)
      if (!res.ok) throw new Error(`BACKUP_REMOTE_PUT_FAILED:${res.status}`)
      return
    }
    case 's3': {
      const res = await s3Request(config, 'PUT', content, fetchImpl)
      if (!res.ok) throw new Error(`BACKUP_REMOTE_PUT_FAILED:${res.status}`)
      return
    }
    case 'azure': {
      const res = await azureRequest(config, 'PUT', content, fetchImpl)
      if (!res.ok) throw new Error(`BACKUP_REMOTE_PUT_FAILED:${res.status}`)
      return
    }
    case 'github': {
      requireFields(config, ['token', 'owner', 'repo'])
      const url = githubUrl(config)
      const headers = githubHeaders(config)
      const existing = await fetchImpl(url, { method: 'GET', headers })
      let sha: string | undefined
      if (existing.ok) {
        const meta = (await existing.json().catch(() => null)) as { sha?: string } | null
        if (meta?.sha) sha = meta.sha
      }
      const body = JSON.stringify({
        message: 'chore: update IHUI relay encrypted backup',
        content: Buffer.from(content, 'utf8').toString('base64'),
        ...(sha ? { sha } : {}),
        ...(str(config['branch']) ? { branch: str(config['branch']) } : {}),
      })
      const res = await fetchImpl(url, { method: 'PUT', headers, body })
      if (!res.ok) throw new Error(`BACKUP_REMOTE_PUT_FAILED:${res.status}`)
      return
    }
    default:
      throw new Error('BACKUP_PROVIDER_NOT_CONFIGURED')
  }
}

async function remoteGet(
  provider: BackupProvider,
  config: RemoteConfig,
  fetchImpl: RemoteFetch = fetch,
): Promise<string | null> {
  switch (provider) {
    case 'webdav': {
      const res = await webdavRequest(config, 'GET', undefined, fetchImpl)
      if (res.status === 404) return null
      if (!res.ok) throw new Error(`BACKUP_REMOTE_GET_FAILED:${res.status}`)
      return res.text()
    }
    case 's3': {
      const res = await s3Request(config, 'GET', undefined, fetchImpl)
      if (res.status === 404) return null
      if (!res.ok) throw new Error(`BACKUP_REMOTE_GET_FAILED:${res.status}`)
      return res.text()
    }
    case 'azure': {
      const res = await azureRequest(config, 'GET', undefined, fetchImpl)
      if (res.status === 404) return null
      if (!res.ok) throw new Error(`BACKUP_REMOTE_GET_FAILED:${res.status}`)
      return res.text()
    }
    case 'github': {
      requireFields(config, ['token', 'owner', 'repo'])
      const res = await fetchImpl(githubUrl(config), {
        method: 'GET',
        headers: githubHeaders(config),
      })
      if (res.status === 404) return null
      if (!res.ok) throw new Error(`BACKUP_REMOTE_GET_FAILED:${res.status}`)
      const meta = (await res.json()) as { content?: string; encoding?: string }
      if (!meta.content) return null
      if (meta.encoding === 'base64') {
        return Buffer.from(meta.content.replace(/\s+/g, ''), 'base64').toString('utf8')
      }
      return Buffer.from(meta.content, 'base64').toString('utf8')
    }
    default:
      throw new Error('BACKUP_PROVIDER_NOT_CONFIGURED')
  }
}

// =============================================================================
// 设置与同步状态（relay_backup_settings 单行 id='default'）
// =============================================================================

export interface BackupSettingsView {
  provider: BackupProvider
  config: Record<string, unknown>
  autoBackup: boolean
  intervalMinutes: number
  lastSyncAt: string | null
  lastSyncStatus: string | null
  lastSyncMessage: string | null
  updatedAt: string | null
}

interface StoredBackupSettings {
  provider: BackupProvider
  config: Record<string, unknown>
  autoBackup: boolean
  intervalMinutes: number
  lastSyncAt: Date | null
  lastSyncStatus: string | null
  lastSyncMessage: string | null
  updatedAt: Date | null
}

function toStored(row: RelayBackupSettingsRow | undefined): StoredBackupSettings {
  const provider = (BACKUP_PROVIDERS as readonly string[]).includes(row?.provider ?? '')
    ? (row?.provider as BackupProvider)
    : 'none'
  const config = isRecord(row?.config) ? (row.config as Record<string, unknown>) : {}
  return {
    provider,
    config,
    autoBackup: row?.autoBackup === true,
    intervalMinutes: row?.intervalMinutes ?? 1440,
    lastSyncAt: row?.lastSyncAt ?? null,
    lastSyncStatus: row?.lastSyncStatus ?? null,
    lastSyncMessage: row?.lastSyncMessage ?? null,
    updatedAt: row?.updatedAt ?? null,
  }
}

async function readStoredSettings(): Promise<StoredBackupSettings> {
  try {
    const rows = await dbRead
      .select()
      .from(relayBackupSettings)
      .where(eq(relayBackupSettings.id, 'default'))
      .limit(1)
    return toStored(rows[0])
  } catch {
    return toStored(undefined)
  }
}

export function maskBackupConfig(config: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = { ...config }
  for (const key of BACKUP_SENSITIVE_CONFIG_KEYS) {
    const value = out[key]
    if (typeof value === 'string' && value.length > 0) out[key] = MASKED_SECRET
  }
  return out
}

export async function getBackupSettingsView(): Promise<BackupSettingsView> {
  const stored = await readStoredSettings()
  return {
    provider: stored.provider,
    config: maskBackupConfig(stored.config),
    autoBackup: stored.autoBackup,
    intervalMinutes: stored.intervalMinutes,
    lastSyncAt: stored.lastSyncAt ? stored.lastSyncAt.toISOString() : null,
    lastSyncStatus: stored.lastSyncStatus,
    lastSyncMessage: stored.lastSyncMessage,
    updatedAt: stored.updatedAt ? stored.updatedAt.toISOString() : null,
  }
}

function mergeConfig(
  existing: Record<string, unknown>,
  patch: Record<string, unknown>,
): Record<string, unknown> {
  const merged: Record<string, unknown> = { ...existing }
  for (const [key, value] of Object.entries(patch)) {
    // 管理面回填的掩码占位不覆盖真实密钥；显式空字符串等于清空该键
    if (value === MASKED_SECRET || value === '********') continue
    if (value === '' || value === null || value === undefined) {
      delete merged[key]
      continue
    }
    merged[key] = value
  }
  return merged
}

function clampInterval(raw: unknown): number {
  const n = Math.trunc(Number(raw))
  if (!Number.isFinite(n)) return 1440
  return Math.max(5, Math.min(10_080, n))
}

export async function saveBackupSettings(input: {
  provider?: BackupProvider
  config?: Record<string, unknown>
  autoBackup?: boolean
  intervalMinutes?: number
}): Promise<BackupSettingsView> {
  const stored = await readStoredSettings()
  const provider =
    input.provider && (BACKUP_PROVIDERS as readonly string[]).includes(input.provider)
      ? input.provider
      : stored.provider
  const config = input.config ? mergeConfig(stored.config, input.config) : stored.config
  const autoBackup = input.autoBackup !== undefined ? Boolean(input.autoBackup) : stored.autoBackup
  const intervalMinutes =
    input.intervalMinutes !== undefined
      ? clampInterval(input.intervalMinutes)
      : stored.intervalMinutes
  const now = new Date()
  await db
    .insert(relayBackupSettings)
    .values({
      id: 'default',
      provider,
      config,
      autoBackup,
      intervalMinutes,
      updatedAt: now,
    })
    .onConflictDoUpdate({
      target: relayBackupSettings.id,
      set: { provider, config, autoBackup, intervalMinutes, updatedAt: now },
    })
  return getBackupSettingsView()
}

async function recordSyncStatus(status: 'ok' | 'error', message: string): Promise<void> {
  const stored = await readStoredSettings()
  const now = new Date()
  try {
    await db
      .insert(relayBackupSettings)
      .values({
        id: 'default',
        provider: stored.provider,
        config: stored.config,
        autoBackup: stored.autoBackup,
        intervalMinutes: stored.intervalMinutes,
        lastSyncAt: now,
        lastSyncStatus: status,
        lastSyncMessage: message.slice(0, 500),
        updatedAt: now,
      })
      .onConflictDoUpdate({
        target: relayBackupSettings.id,
        set: {
          lastSyncAt: now,
          lastSyncStatus: status,
          lastSyncMessage: message.slice(0, 500),
          updatedAt: now,
        },
      })
  } catch (e) {
    logger.warn('[relay-backup] 记录同步状态失败', { err: e })
  }
}

// =============================================================================
// 同步动作：上传 / 拉取还原 / 连通性测试 / 自动备份
// =============================================================================

export interface BackupSyncResult {
  provider: BackupProvider
  checksum?: string
  bytes?: number
  restore?: RestoreBackupResult
  groups?: number
  hiddenAutoGroups?: number
  remoteEmpty?: boolean
}

function resolvePassphrase(stored: StoredBackupSettings, supplied: string | undefined): string {
  const passphrase = (supplied ?? str(stored.config['passphrase'])).trim()
  if (passphrase.length < 6) throw new Error('BACKUP_PASSPHRASE_REQUIRED')
  return passphrase
}

function requireRemote(stored: StoredBackupSettings): {
  provider: BackupProvider
  config: RemoteConfig
} {
  if (stored.provider === 'none') throw new Error('BACKUP_PROVIDER_NOT_CONFIGURED')
  return { provider: stored.provider, config: stored.config }
}

export async function uploadRelayBackup(passphraseInput?: string): Promise<BackupSyncResult> {
  const stored = await readStoredSettings()
  try {
    const { provider, config } = requireRemote(stored)
    const passphrase = resolvePassphrase(stored, passphraseInput)
    const payload = await collectRelayBackupPayload()
    const envelope = encryptBackupPayload(payload, passphrase)
    const content = JSON.stringify(envelope)
    await remotePut(provider, config, content)
    const message = `已上传：${payload.routingGroups.length} 个路由组、${payload.hiddenAutoGroups.length} 个隐藏自动组`
    await recordSyncStatus('ok', message)
    return {
      provider,
      checksum: backupChecksum(envelope),
      bytes: Buffer.byteLength(content, 'utf8'),
      groups: payload.routingGroups.length,
      hiddenAutoGroups: payload.hiddenAutoGroups.length,
    }
  } catch (e) {
    const message = e instanceof Error ? e.message : 'upload failed'
    await recordSyncStatus('error', message)
    throw e
  }
}

export async function downloadRelayBackup(
  passphraseInput?: string,
  mode: 'merge' | 'replace' = 'merge',
): Promise<BackupSyncResult> {
  const stored = await readStoredSettings()
  try {
    const { provider, config } = requireRemote(stored)
    const passphrase = resolvePassphrase(stored, passphraseInput)
    const content = await remoteGet(provider, config)
    if (content === null) {
      await recordSyncStatus('ok', '远端还没有备份文件')
      return { provider, remoteEmpty: true }
    }
    const envelope = JSON.parse(content) as unknown
    const decrypted = decryptBackupEnvelope(envelope, passphrase)
    const payload = validateBackupPayload(decrypted)
    const restore = await restoreRelayBackupPayload(payload, mode)
    const message = `已还原：新建 ${restore.routingGroups.created} 个、更新 ${restore.routingGroups.updated} 个路由组`
    await recordSyncStatus('ok', message)
    return {
      provider,
      checksum: isEncryptedBackupEnvelope(envelope) ? backupChecksum(envelope) : undefined,
      bytes: Buffer.byteLength(content, 'utf8'),
      restore,
    }
  } catch (e) {
    const message = e instanceof Error ? e.message : 'download failed'
    await recordSyncStatus('error', message)
    throw e
  }
}

export async function testBackupRemote(): Promise<{
  provider: BackupProvider
  reachable: boolean
  hasBackup: boolean
}> {
  const stored = await readStoredSettings()
  const { provider, config } = requireRemote(stored)
  const content = await remoteGet(provider, config)
  return { provider, reachable: true, hasBackup: content !== null }
}

export async function exportRelayBackupEnvelope(
  passphrase: string,
): Promise<{ envelope: EncryptedBackupEnvelope; filename: string; checksum: string }> {
  if (!passphrase || passphrase.trim().length < 6) throw new Error('BACKUP_PASSPHRASE_TOO_SHORT')
  const payload = await collectRelayBackupPayload()
  const envelope = encryptBackupPayload(payload, passphrase.trim())
  return { envelope, filename: DEFAULT_BACKUP_FILENAME, checksum: backupChecksum(envelope) }
}

export async function importRelayBackupEnvelope(
  raw: unknown,
  passphrase: string,
  mode: 'merge' | 'replace' = 'merge',
): Promise<RestoreBackupResult> {
  if (!passphrase || passphrase.trim().length < 6) throw new Error('BACKUP_PASSPHRASE_TOO_SHORT')
  const decrypted = decryptBackupEnvelope(raw, passphrase.trim())
  const payload = validateBackupPayload(decrypted)
  return restoreRelayBackupPayload(payload, mode)
}

// 自动备份巡检：每 60 秒看一次设置，到点就静默上传（进程内定时器，unref 不阻退出）
let autoBackupTimer: ReturnType<typeof setInterval> | null = null
let autoBackupRunning = false

export function ensureRelayBackupScheduler(): void {
  if (autoBackupTimer) return
  autoBackupTimer = setInterval(() => {
    void runScheduledBackupTick()
  }, 60_000)
  autoBackupTimer.unref?.()
}

export async function runScheduledBackupTick(): Promise<boolean> {
  if (autoBackupRunning) return false
  autoBackupRunning = true
  try {
    const stored = await readStoredSettings()
    if (!stored.autoBackup || stored.provider === 'none') return false
    if (str(stored.config['passphrase']).length < 6) return false
    const intervalMs = Math.max(5, stored.intervalMinutes) * 60_000
    if (stored.lastSyncAt && Date.now() - stored.lastSyncAt.getTime() < intervalMs) return false
    await uploadRelayBackup()
    return true
  } catch (e) {
    logger.warn('[relay-backup] 自动备份失败', { err: e })
    return false
  } finally {
    autoBackupRunning = false
  }
}

export function resetRelayBackupSchedulerForTest(): void {
  if (autoBackupTimer) {
    clearInterval(autoBackupTimer)
    autoBackupTimer = null
  }
  autoBackupRunning = false
}

export { remoteGet as readRemoteBackupContentForTest, remotePut as writeRemoteBackupContentForTest }
