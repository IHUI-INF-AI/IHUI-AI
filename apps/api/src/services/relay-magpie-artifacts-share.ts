// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * Magpie Artifacts 自托管分享（2026-12-23 第 376 批，对标 internal/artifact/share.go、share_assets.go）。
 *
 * 与本机部署共用同一套制品存储：分享记录落在 <artifact>/share.json，索引落在 artifacts 目录
 * shares-index.json；公开读取走 /s/<shareId>/ 与 /api/shares/<shareId>/bundle，导入复用 publishArtifact。
 * 不依赖 usemagpie.ai 或任何付费服务。
 */
import { createHash, createHmac, randomBytes, randomInt, timingSafeEqual } from 'node:crypto'
import { existsSync, promises as fs, readFileSync } from 'node:fs'
import { isIP } from 'node:net'
import { join } from 'node:path'
import { acquireFileLock, FileLockError } from './relay-magpie-file-lock.js'
import {
  ensureSharedDataSeed,
  removeShareStore,
  takeBackShareStore,
} from './relay-magpie-artifacts-share-store.js'
import { clearShareComments, sealShareComments } from './relay-magpie-artifacts-share-comments.js'
import {
  artifactPageToken,
  listArtifactAssets,
  readArtifactAsset,
  uploadArtifactAsset,
} from './relay-magpie-artifacts-runtime.js'
import {
  emitArtifactShareAccessChanged,
  emitArtifactShareStopped,
} from './relay-magpie-artifacts-events.js'
import {
  ArtifactError,
  artifactUrlBase,
  artifactsDir,
  artifactFolder,
  deleteArtifact,
  publishArtifact,
  readArtifactMeta,
  type ArtifactMeta,
} from './relay-magpie-artifacts.js'
import {
  ARTIFACT_LIBS_PATH,
  bundledArtifactLibNames,
  cleanArtifactLibName,
  readArtifactLib,
} from './relay-magpie-artifacts-libs.js'
import {
  ARTIFACT_SCRIPT_MAX_SOURCE,
  compileArtifactScript,
  isCompilableArtifactScript,
  isTextScriptBuffer,
} from './relay-magpie-artifacts-jsx.js'

export const SHARE_FILE_NAME = 'share.json'
export const SHARE_SITE_CONFIG_NAME = 'share_site.json'
export const SHARE_INDEX_NAME = 'shares-index.json'
export const SHARE_ACCOUNTS_NAME = 'visitor-accounts.json'
export const SHARE_VISITOR_NET_NAME = 'share-visitor-net.json'
export const SHARE_ROLES = ['view', 'comment', 'interact', 'edit', 'admin'] as const
export type ShareRole = (typeof SHARE_ROLES)[number]
export const SHARE_ACCESS_MODES = ['anyone', 'invited'] as const
export type ShareAccessMode = (typeof SHARE_ACCESS_MODES)[number]
export const SHARE_CAPABILITIES = ['db', 'user', 'room', 'comments', 'assets'] as const
export const SHARE_MAX_BYTES = 32 << 20

export interface ShareAclEntry {
  subject: string
  role: ShareRole
  label?: string
  created: number
}

export interface ShareAccessRequest {
  id: string
  visitor: string
  name: string
  note?: string
  status: string
  created: number
}

export interface ShareInviteLink {
  token?: string
  id?: string
  url?: string
  role: ShareRole
  maxUses: number
  uses: number
  exp: number
}

export interface ShareAccessState {
  access: ShareAccessMode
  defaultRole: ShareRole
  comments: boolean
  acl: ShareAclEntry[]
  requests: ShareAccessRequest[]
  links: ShareInviteLink[]
}

/** 链接评论开关：显式布尔优先，未设置时沿用上游旧规则（受邀分享默认可评论）。 */
export function shareCommentsOn(share: Pick<ArtifactShareRecord, 'comments' | 'access'>): boolean {
  return typeof share.comments === 'boolean' ? share.comments : share.access === 'invited'
}

export interface ShareEmailChallenge {
  id: string
  emailHash: string
  codeHash: string
  created: number
  exp: number
  tries: number
}

export interface ArtifactShareRecord extends Omit<ShareAccessState, 'comments'> {
  id: string
  url: string
  token: string
  artifactId: string
  version: number
  at: string
  data?: boolean
  comments?: boolean
  note?: string
  /** 已通过邮箱验证的访客：访客 id -> 小写邮箱的 SHA-256（不保存明文邮箱）。 */
  visitorEmails?: Record<string, string>
  emailChallenges?: ShareEmailChallenge[]
  emailSends?: Array<{ emailHash: string; at: number }>
  /** 发码请求时间戳（含来源网络维度，同一网络每小时最多 20 次）。 */
  emailNetSends?: number[]
  /** 店主一次性链接换取的长期访客密钥（该访客即店主，无需 ACL）。 */
  ownerVisitors?: Record<string, { created: number }>
  /** 一次性店主链接的 SHA-256 与过期时间。 */
  ownerLinks?: Array<{ hash: string; exp: number }>
  /** 已退出登录而被撤销的设备密钥标识（最多保留 500 个）。 */
  revokedDevices?: string[]
  /** 访问申请来源网络记录（仅存地址哈希，同一网络每小时最多 20 次，跨进程持久化）。 */
  accessRequestNetSends?: Array<{ ipHash: string; at: number }>
}

interface ShareIndex {
  shares: Record<string, string>
}

export interface ShareAccessPatch {
  access?: string
  defaultRole?: string
  inviteEmail?: string
  inviteVisitor?: string
  denyVisitor?: string
  decideRequestId?: string
  decision?: string
  inviteRole?: string
  remove?: string
  comments?: boolean
}

export interface ShareBundleFile {
  path: string
  contentBase64: string
}

export interface ShareBundleAsset {
  id: string
  contentType: string
  created?: string
  contentBase64: string
}

export interface ShareBundle {
  title: string
  description: string
  version: number
  capabilities: Record<string, unknown>
  files: ShareBundleFile[]
  assets: ShareBundleAsset[]
}

function shareSiteConfigPath(env: NodeJS.ProcessEnv): string {
  return join(artifactsDir(env), SHARE_SITE_CONFIG_NAME)
}

function isPrivateShareHost(hostname: string): boolean {
  const host = hostname
    .toLowerCase()
    .replace(/^\[|\]$/g, '')
    .replace(/\.$/, '')
  if (!host) return false
  const kind = isIP(host)
  if (kind === 4) {
    const parts = host.split('.').map(Number)
    return (
      parts[0] === 127 ||
      parts[0] === 10 ||
      (parts[0] === 172 && parts[1]! >= 16 && parts[1]! <= 31) ||
      (parts[0] === 192 && parts[1] === 168) ||
      (parts[0] === 169 && parts[1] === 254)
    )
  }
  if (kind === 6) return host === '::1' || /^f[cd]/i.test(host) || /^fe[89ab]/i.test(host)
  if (host === 'localhost' || !host.includes('.')) return true
  return ['.localhost', '.local', '.lan', '.internal', '.home.arpa'].some((end) =>
    host.endsWith(end),
  )
}

/** 校验并规范化自定义分享基础地址：https，或本机/局域网 http；拒绝凭据、查询串与片段。 */
export function normalizeShareSite(raw: string): string {
  const value = raw.trim().replace(/\/+$/, '')
  if (!value) return ''
  let url: URL
  try {
    url = new URL(value)
  } catch {
    throw new ArtifactError(
      'bad_request',
      'share site must be an http(s) base URL with a host, e.g. https://share.example.com',
    )
  }
  if (
    (url.protocol !== 'http:' && url.protocol !== 'https:') ||
    !url.host ||
    url.username ||
    url.password ||
    url.search ||
    url.hash
  ) {
    throw new ArtifactError(
      'bad_request',
      'share site must be an http(s) base URL with a host, e.g. https://share.example.com',
    )
  }
  if (url.protocol === 'http:' && !isPrivateShareHost(url.hostname)) {
    throw new ArtifactError(
      'bad_request',
      'a share site is reached over https; plain http is for this computer and the local network only',
    )
  }
  return `${url.protocol}//${url.host}${url.pathname.replace(/\/+$/, '')}`
}

function readConfiguredShareSite(env: NodeJS.ProcessEnv): string {
  const path = shareSiteConfigPath(env)
  let raw: string
  try {
    raw = readFileSync(path, 'utf8')
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code === 'ENOENT') return ''
    throw new ArtifactError(
      'bad_request',
      `${SHARE_SITE_CONFIG_NAME} is unreadable: ${e instanceof Error ? e.message : String(e)}`,
    )
  }
  let parsed: unknown
  try {
    parsed = JSON.parse(raw)
  } catch (e) {
    throw new ArtifactError(
      'bad_request',
      `${SHARE_SITE_CONFIG_NAME} is invalid JSON: ${e instanceof Error ? e.message : String(e)}`,
    )
  }
  if (
    !parsed ||
    typeof parsed !== 'object' ||
    typeof (parsed as { url?: unknown }).url !== 'string'
  ) {
    throw new ArtifactError('bad_request', `${SHARE_SITE_CONFIG_NAME} is missing its url string`)
  }
  try {
    return normalizeShareSite((parsed as { url: string }).url)
  } catch (e) {
    throw new ArtifactError(
      'bad_request',
      `${SHARE_SITE_CONFIG_NAME} is invalid: ${e instanceof Error ? e.message : String(e)}`,
    )
  }
}

/** 读取 share_site.json 中持久化的自定义分享地址；文件缺失或损坏时回落空串。 */
export function ConfiguredShareSite(env: NodeJS.ProcessEnv = process.env): string {
  try {
    return readConfiguredShareSite(env)
  } catch {
    return ''
  }
}

/** 持久化自定义分享基础地址；空串清除配置。只影响之后新建的分享链接，旧链接的 url 不改写。 */
export async function SetShareSite(
  raw: string,
  env: NodeJS.ProcessEnv = process.env,
): Promise<string> {
  const clean = normalizeShareSite(raw)
  const path = shareSiteConfigPath(env)
  if (!clean) {
    try {
      await fs.unlink(path)
    } catch (e) {
      if ((e as NodeJS.ErrnoException).code !== 'ENOENT') throw e
    }
    return ''
  }
  await fs.mkdir(artifactsDir(env), { recursive: true })
  const tmp = `${path}.${process.pid}.${randomBytes(4).toString('hex')}.tmp`
  try {
    await fs.writeFile(tmp, JSON.stringify({ url: clean }, null, 2), 'utf8')
    await fs.rename(tmp, path)
  } catch (e) {
    await fs.rm(tmp, { force: true }).catch(() => undefined)
    throw e
  }
  return clean
}

/**
 * 当前生效的分享基础地址：MAGPIE_SHARE_SITE 环境变量 > share_site.json > 本部署公共地址。
 * 显式配置损坏或不合规时直接拒绝，避免把页面和令牌发到用户没有指定的站点。
 */
export function EffectiveShareSite(env: NodeJS.ProcessEnv = process.env): string {
  const fromEnv = String(env.MAGPIE_SHARE_SITE ?? '').trim()
  if (fromEnv) {
    try {
      return normalizeShareSite(fromEnv)
    } catch (e) {
      throw new ArtifactError(
        'bad_request',
        `MAGPIE_SHARE_SITE is invalid: ${e instanceof Error ? e.message : String(e)}`,
      )
    }
  }
  return readConfiguredShareSite(env) || artifactUrlBase(env).replace(/\/+$/, '')
}

function shareBase(env: NodeJS.ProcessEnv = process.env): string {
  return EffectiveShareSite(env)
}

export function isShareRole(v: unknown): v is ShareRole {
  return typeof v === 'string' && (SHARE_ROLES as readonly string[]).includes(v)
}

export function isShareAccessMode(v: unknown): v is ShareAccessMode {
  return typeof v === 'string' && (SHARE_ACCESS_MODES as readonly string[]).includes(v)
}

export function validShareId(id: string): boolean {
  return /^[A-Za-z0-9_-]{16,64}$/.test(id)
}

function sharePath(artifactId: string, env: NodeJS.ProcessEnv): string {
  return join(artifactFolder(artifactId, env), SHARE_FILE_NAME)
}

function indexConfigPath(env: NodeJS.ProcessEnv): string {
  return join(artifactsDir(env), SHARE_INDEX_NAME)
}

async function withShareLock<T>(env: NodeJS.ProcessEnv, fn: () => Promise<T>): Promise<T> {
  const dir = artifactsDir(env)
  await fs.mkdir(dir, { recursive: true })
  let lock
  try {
    lock = await acquireFileLock(join(dir, '.share-lock'), {
      timeoutMs: 15_000,
      staleMs: 30_000,
    })
  } catch (e) {
    if (e instanceof FileLockError) throw new ArtifactError('busy', e.message)
    throw e
  }
  try {
    return await fn()
  } finally {
    await lock.release()
  }
}

async function atomicWrite(path: string, text: string): Promise<void> {
  const tmp = `${path}.${process.pid}.${randomBytes(4).toString('hex')}.tmp`
  await fs.writeFile(tmp, text, 'utf8')
  await fs.rename(tmp, path)
}

async function readIndex(env: NodeJS.ProcessEnv): Promise<ShareIndex> {
  try {
    const raw = await fs.readFile(indexConfigPath(env), 'utf8')
    const parsed = JSON.parse(raw) as { shares?: unknown }
    if (parsed && parsed.shares && typeof parsed.shares === 'object') {
      const shares: Record<string, string> = {}
      for (const [k, v] of Object.entries(parsed.shares as Record<string, unknown>)) {
        if (validShareId(k) && typeof v === 'string' && v) shares[k] = v
      }
      return { shares }
    }
  } catch {
    // 首次分享前无索引
  }
  return { shares: {} }
}

async function writeIndex(index: ShareIndex, env: NodeJS.ProcessEnv): Promise<void> {
  const dir = artifactsDir(env)
  await fs.mkdir(dir, { recursive: true })
  await atomicWrite(indexConfigPath(env), JSON.stringify(index, null, 2))
}

function shareRecordUrl(shareId: string, env: NodeJS.ProcessEnv): string {
  return `${shareBase(env)}/s/${shareId}`
}

async function readShareRecord(
  artifactId: string,
  env: NodeJS.ProcessEnv,
): Promise<ArtifactShareRecord | null> {
  let raw: string
  try {
    raw = await fs.readFile(sharePath(artifactId, env), 'utf8')
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code === 'ENOENT') return null
    throw e
  }
  let parsed: Partial<ArtifactShareRecord>
  try {
    parsed = JSON.parse(raw) as Partial<ArtifactShareRecord>
  } catch {
    throw new ArtifactError('bad_share', 'share.json does not read as JSON')
  }
  if (
    !parsed ||
    typeof parsed.id !== 'string' ||
    !validShareId(parsed.id) ||
    typeof parsed.token !== 'string' ||
    !parsed.token ||
    typeof parsed.url !== 'string' ||
    !parsed.url
  ) {
    throw new ArtifactError('bad_share', 'share.json is incomplete')
  }
  const role = isShareRole(parsed.defaultRole) ? parsed.defaultRole : 'view'
  return {
    id: parsed.id,
    url: parsed.url,
    token: parsed.token,
    artifactId,
    version: Number(parsed.version ?? 0) || 0,
    at: typeof parsed.at === 'string' ? parsed.at : new Date().toISOString(),
    ...(parsed.data ? { data: true } : {}),
    ...(typeof parsed.note === 'string' && parsed.note ? { note: parsed.note } : {}),
    access: isShareAccessMode(parsed.access) ? parsed.access : 'anyone',
    defaultRole: role,
    ...(typeof parsed.comments === 'boolean' ? { comments: parsed.comments } : {}),
    acl: Array.isArray(parsed.acl) ? parsed.acl : [],
    requests: Array.isArray(parsed.requests) ? parsed.requests : [],
    links: Array.isArray(parsed.links) ? parsed.links : [],
    ...(parsed.visitorEmails && typeof parsed.visitorEmails === 'object'
      ? { visitorEmails: parsed.visitorEmails }
      : {}),
    ...(Array.isArray(parsed.emailChallenges) ? { emailChallenges: parsed.emailChallenges } : {}),
    ...(Array.isArray(parsed.emailSends) ? { emailSends: parsed.emailSends } : {}),
    ...(Array.isArray(parsed.emailNetSends)
      ? { emailNetSends: parsed.emailNetSends.filter((n: unknown) => typeof n === 'number') }
      : {}),
    ...(parsed.ownerVisitors && typeof parsed.ownerVisitors === 'object'
      ? { ownerVisitors: parsed.ownerVisitors }
      : {}),
    ...(Array.isArray(parsed.ownerLinks) ? { ownerLinks: parsed.ownerLinks } : {}),
    ...(Array.isArray(parsed.revokedDevices)
      ? { revokedDevices: parsed.revokedDevices.filter((v: unknown) => typeof v === 'string') }
      : {}),
    ...(Array.isArray(parsed.accessRequestNetSends)
      ? {
          accessRequestNetSends: parsed.accessRequestNetSends.filter(
            (entry: unknown): entry is { ipHash: string; at: number } =>
              Boolean(entry) &&
              typeof entry === 'object' &&
              typeof (entry as { ipHash?: unknown }).ipHash === 'string' &&
              /^[0-9a-f]{64}$/.test((entry as { ipHash: string }).ipHash) &&
              typeof (entry as { at?: unknown }).at === 'number',
          ),
        }
      : {}),
  }
}

async function writeShareRecord(
  artifactId: string,
  record: ArtifactShareRecord | null,
  env: NodeJS.ProcessEnv,
): Promise<void> {
  const path = sharePath(artifactId, env)
  if (!record) {
    await fs.rm(path, { force: true })
    return
  }
  await fs.mkdir(artifactFolder(artifactId, env), { recursive: true })
  await atomicWrite(path, JSON.stringify(record, null, 2))
}

function parseIdInput(idInput: string): string {
  const trimmed = idInput.trim()
  // 接受 /a/<id> 或 /s/<id> 形式，与 parseArtifactRef 保持一致
  const match = trimmed.match(/\/(?:a|s)\/([a-z2-7]{26})(?:[/@?#]|$)/i)
  if (match) return match[1]!
  const at = trimmed.split(/[/@?#]/)[0] ?? ''
  if (/^[a-z2-7]{26}$/i.test(at)) return at
  throw new ArtifactError('bad_ref', `artifact ${JSON.stringify(idInput)} isn't an id or address`)
}

export async function sharedArtifact(
  idInput: string,
  env: NodeJS.ProcessEnv = process.env,
): Promise<ArtifactShareRecord | null> {
  const id = parseIdInput(idInput)
  await readArtifactMeta(id, env)
  return readShareRecord(id, env)
}

export async function resolveSharedArtifact(
  shareId: string,
  env: NodeJS.ProcessEnv = process.env,
): Promise<ArtifactShareRecord | null> {
  if (!validShareId(shareId)) return null
  const index = await readIndex(env)
  let artifactId = index.shares[shareId]
  if (!artifactId) {
    // 索引丢失时回扫各制品目录，避免误判为未分享
    let entries: string[] = []
    try {
      entries = await fs.readdir(artifactsDir(env))
    } catch {
      return null
    }
    for (const entry of entries) {
      if (!/^[a-z2-7]{26}$/.test(entry)) continue
      try {
        const rec = await readShareRecord(entry, env)
        if (rec?.id === shareId) {
          artifactId = entry
          break
        }
      } catch {
        // 跳过损坏记录
      }
    }
    if (!artifactId) return null
  }
  const rec = await readShareRecord(artifactId, env)
  if (!rec || rec.id !== shareId) return null
  return rec
}

export async function shareArtifactLatest(
  idInput: string,
  env: NodeJS.ProcessEnv = process.env,
  existing?: ArtifactShareRecord | null,
  options: { comments?: boolean; version?: number } = {},
): Promise<ArtifactShareRecord> {
  const id = parseIdInput(idInput)
  return withShareLock(env, async () => {
    const meta = await readArtifactMeta(id, env)
    const latest = meta.versions[meta.versions.length - 1]
    if (!latest) throw new ArtifactError('not_found', `artifact ${id} has no version to share`)
    const target =
      options.version && options.version > 0
        ? meta.versions.find((v) => v.n === options.version)
        : latest
    if (!target)
      throw new ArtifactError('not_found', `artifact ${id} has no version ${options.version}`)
    const old = existing === undefined ? await readShareRecord(id, env) : existing
    const now = new Date().toISOString()
    const wasNew = !old
    const shareId = old?.id ?? randomBytes(16).toString('base64url')
    const token = old?.token ?? randomBytes(24).toString('base64url')
    const record: ArtifactShareRecord = {
      id: shareId,
      url: old?.url ?? shareRecordUrl(shareId, env),
      token,
      artifactId: id,
      version: target.n,
      at: now,
      ...(target.capabilities?.db ? { data: true } : {}),
      access: old?.access ?? 'anyone',
      defaultRole: old?.defaultRole ?? 'view',
      comments:
        typeof options.comments === 'boolean'
          ? options.comments
          : old
            ? shareCommentsOn(old)
            : false,
      acl: old?.acl ?? [],
      requests: old?.requests ?? [],
      links: old?.links ?? [],
      ...(old?.visitorEmails ? { visitorEmails: old.visitorEmails } : {}),
      ...(old?.emailChallenges ? { emailChallenges: old.emailChallenges } : {}),
      ...(old?.emailSends ? { emailSends: old.emailSends } : {}),
      ...(old?.emailNetSends ? { emailNetSends: old.emailNetSends } : {}),
      ...(old?.ownerVisitors ? { ownerVisitors: old.ownerVisitors } : {}),
      ...(old?.ownerLinks ? { ownerLinks: old.ownerLinks } : {}),
      ...(old?.revokedDevices ? { revokedDevices: old.revokedDevices } : {}),
    }
    if (target.capabilities?.db) await ensureSharedDataSeed(id, shareId, env)
    await writeShareRecord(id, record, env)
    if (wasNew || !old?.url) {
      const index = await readIndex(env)
      index.shares[shareId] = id
      await writeIndex(index, env)
    }
    return record
  })
}

export async function unshareArtifact(
  idInput: string,
  env: NodeJS.ProcessEnv = process.env,
  options: { expectedCommentsSeq?: number } = {},
): Promise<{ removed: boolean; id: string; previous?: ArtifactShareRecord }> {
  const id = parseIdInput(idInput)
  return withShareLock(env, async () => {
    await readArtifactMeta(id, env)
    const old = await readShareRecord(id, env)
    if (!old) return { removed: false, id }
    try {
      await sealShareComments(id, options.expectedCommentsSeq)
    } catch (e) {
      if (
        e &&
        typeof e === 'object' &&
        'code' in e &&
        (e as { code: unknown }).code === 'conflict'
      ) {
        throw new ArtifactError(
          'conflict',
          e instanceof Error ? e.message : 'a comment was written since',
        )
      }
      throw e
    }
    await writeShareRecord(id, null, env)
    const index = await readIndex(env)
    if (index.shares[old.id] === id) {
      delete index.shares[old.id]
      await writeIndex(index, env)
    }
    if (old.data) await takeBackShareStore(id, old.id, env)
    await removeShareStore(id, old.id, env)
    await clearShareComments(id)
    emitArtifactShareStopped(id)
    return { removed: true, id, previous: old }
  })
}

function publicAccessState(record: ArtifactShareRecord): ShareAccessState {
  return {
    access: record.access,
    defaultRole: record.defaultRole,
    comments: shareCommentsOn(record),
    acl: record.acl,
    requests: record.requests,
    links: record.links.map((link) => ({
      ...(link.id ? { id: link.id } : {}),
      ...(link.url ? { url: link.url } : {}),
      role: link.role,
      maxUses: link.maxUses,
      uses: link.uses,
      exp: link.exp,
    })),
  }
}

export async function getShareAccess(
  idInput: string,
  env: NodeJS.ProcessEnv = process.env,
): Promise<ShareAccessState> {
  const share = await sharedArtifact(idInput, env)
  if (!share) throw new ArtifactError('not_shared', "it isn't shared")
  return publicAccessState(share)
}

/** 访客申请访问：按 visitor id 去重；已在 ACL 中直接返回 approved，否则落 pending 等主人审批。 */
export const ACCESS_REQUEST_NET_SENDS_PER_HOUR = 20
const ACCESS_REQUEST_NET_WINDOW_MS = 3600_000
const ACCESS_REQUEST_NET_LOG_LIMIT = 1000

export async function createShareAccessRequest(
  shareId: string,
  visitor: string,
  name: string,
  note = '',
  env: NodeJS.ProcessEnv = process.env,
  options: { ip?: string; now?: number } = {},
): Promise<ShareAccessRequest> {
  const vid = visitor.trim()
  if (!/^[A-Za-z0-9_-]{16,64}$/.test(vid)) {
    throw new ArtifactError('bad_request', 'visitor id is not valid')
  }
  const cleanName = name.trim().slice(0, 80)
  const cleanNote = note.trim().slice(0, 500)
  if (!cleanName) throw new ArtifactError('bad_request', 'name is required')
  return withShareLock(env, async () => {
    const index = await readIndex(env)
    const artifactId = index.shares[shareId]
    if (!artifactId) throw new ArtifactError('not_found', 'there is no such shared artifact')
    const record = await readShareRecord(artifactId, env)
    if (!record || record.id !== shareId) {
      throw new ArtifactError('not_found', 'there is no such shared artifact')
    }
    const now = options.now ?? Date.now()
    const ipHash = createHash('sha256')
      .update(String(options.ip ?? 'unknown').trim() || 'unknown')
      .digest('hex')
    const netSends = (record.accessRequestNetSends ?? []).filter(
      (entry) => now - entry.at < ACCESS_REQUEST_NET_WINDOW_MS,
    )
    if (
      netSends.filter((entry) => entry.ipHash === ipHash).length >=
      ACCESS_REQUEST_NET_SENDS_PER_HOUR
    ) {
      throw new ArtifactError('too_many_requests', 'too many access requests from this address')
    }
    netSends.push({ ipHash, at: now })
    record.accessRequestNetSends = netSends.slice(-ACCESS_REQUEST_NET_LOG_LIMIT)
    const existing = record.requests.find((r) => r.visitor === vid)
    if (record.access !== 'invited') {
      await writeShareRecord(artifactId, record, env)
      return {
        id: existing?.id ?? `open-${vid.slice(0, 8)}`,
        visitor: vid,
        name: cleanName,
        ...(cleanNote ? { note: cleanNote } : {}),
        status: 'approved',
        created: existing?.created ?? now,
      }
    }
    const aclEntry = record.acl.find((entry) => entry.subject === vid)
    if (aclEntry) {
      if (existing) {
        existing.status = 'approved'
        await writeShareRecord(artifactId, record, env)
        return existing
      }
      await writeShareRecord(artifactId, record, env)
      return {
        id: `acl-${vid.slice(0, 8)}`,
        visitor: vid,
        name: cleanName,
        ...(cleanNote ? { note: cleanNote } : {}),
        status: 'approved',
        created: now,
      }
    }
    const pendingCount = record.requests.filter((r) => r.status === 'pending').length
    if (!existing && pendingCount >= 100) {
      throw new ArtifactError(
        'too_many_requests',
        'this share has too many pending access requests',
      )
    }
    if (existing) {
      existing.name = cleanName
      if (cleanNote) existing.note = cleanNote
      else delete existing.note
      existing.status = 'pending'
      await writeShareRecord(artifactId, record, env)
      return existing
    }
    const request: ShareAccessRequest = {
      id: randomBytes(9).toString('hex'),
      visitor: vid,
      name: cleanName,
      ...(cleanNote ? { note: cleanNote } : {}),
      status: 'pending',
      created: now,
    }
    record.requests.push(request)
    if (record.requests.length > 500) {
      record.requests = record.requests
        .slice()
        .sort((a, b) => a.created - b.created)
        .slice(-500)
    }
    await writeShareRecord(artifactId, record, env)
    return request
  })
}

/** ACL 中某个访客（按 visitor id）被授予的角色。 */
export function shareEmailHash(email: string): string {
  return createHash('sha256').update(email.trim().toLowerCase()).digest('hex')
}

function isShareEmailSubject(subject: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(subject)
}

export function shareAclRole(record: ArtifactShareRecord, visitor: string): ShareRole | null {
  if (!visitor) return null
  const direct = record.acl.find((entry) => entry.subject === visitor)
  if (direct) return direct.role
  const emailHash = record.visitorEmails?.[visitor]
  if (!emailHash) return null
  const byEmail = record.acl.find(
    (entry) => isShareEmailSubject(entry.subject) && shareEmailHash(entry.subject) === emailHash,
  )
  return byEmail?.role ?? null
}

export interface VisitorEmailSendRequest {
  to: string
  subject: string
  html: string
  text: string
  scene: string
  metadata?: Record<string, unknown>
}

export interface VisitorEmailSendResult {
  sent: boolean
  stub?: boolean
  provider?: string
}

export type VisitorEmailSender = (opts: VisitorEmailSendRequest) => Promise<VisitorEmailSendResult>

const VISITOR_EMAIL_CODE_TTL_MS = 10 * 60_000
const VISITOR_EMAIL_MAX_TRIES = 5
const VISITOR_EMAIL_SENDS_PER_HOUR = 5
const VISITOR_EMAIL_NET_SENDS_PER_HOUR = 20
const VISITOR_EMAIL_NET_CHECKS_PER_HOUR = 60

interface ShareVisitorNetBucket {
  codes: number[]
  checks: number[]
  bundles: number[]
  assets: number[]
}

interface ShareVisitorNetState {
  version: number
  networks: Record<string, ShareVisitorNetBucket>
}

export type ShareAddressRateKind = 'codes' | 'checks' | 'bundles' | 'assets'

function visitorNetPath(env: NodeJS.ProcessEnv): string {
  return join(artifactsDir(env), SHARE_VISITOR_NET_NAME)
}

/**
 * 全网验证码发送次数与核对次数共享计数（必须在 withShareLock 内调用）。
 * 只存网络地址的 SHA-256 摘要，不落原始地址；保留 24 小时窗口。
 */
async function consumeShareVisitorNet(
  env: NodeJS.ProcessEnv,
  ipInput: string,
  kind: ShareAddressRateKind,
  limit: number,
  now: number,
): Promise<void> {
  const ip = ipInput.trim()
  if (!ip) return
  const key = createHash('sha256').update(ip).digest('hex')
  const state: ShareVisitorNetState = {
    version: 1,
    networks: {},
  }
  const numberList = (v: unknown): number[] =>
    Array.isArray(v)
      ? v.filter((n): n is number => typeof n === 'number' && Number.isFinite(n))
      : []
  try {
    const parsed = JSON.parse(await fs.readFile(visitorNetPath(env), 'utf8')) as {
      networks?: Record<string, Record<string, unknown>>
    }
    if (
      parsed &&
      typeof parsed === 'object' &&
      parsed.networks &&
      typeof parsed.networks === 'object'
    ) {
      for (const [netKey, bucket] of Object.entries(parsed.networks)) {
        state.networks[netKey] = {
          codes: numberList(bucket?.codes),
          checks: numberList(bucket?.checks),
          bundles: numberList(bucket?.bundles),
          assets: numberList(bucket?.assets),
        }
      }
    }
  } catch {
    // 首次发送或文件损坏时从空计数开始
  }
  const cutoffDay = now - 24 * 3600_000
  const cutoffHour = now - 3600_000
  for (const [netKey, bucket] of Object.entries(state.networks)) {
    bucket.codes = bucket.codes.filter((at) => at > cutoffDay)
    bucket.checks = bucket.checks.filter((at) => at > cutoffDay)
    bucket.bundles = bucket.bundles.filter((at) => at > cutoffHour)
    bucket.assets = bucket.assets.filter((at) => at > cutoffHour)
    if (
      bucket.codes.length === 0 &&
      bucket.checks.length === 0 &&
      bucket.bundles.length === 0 &&
      bucket.assets.length === 0
    )
      delete state.networks[netKey]
  }
  const bucket = state.networks[key] ?? { codes: [], checks: [], bundles: [], assets: [] }
  const recent = bucket[kind].filter((at) => at > cutoffHour).length
  if (recent >= limit) {
    const message =
      kind === 'codes'
        ? 'too many verification codes from this network'
        : kind === 'checks'
          ? 'too many verification code checks from this network'
          : kind === 'bundles'
            ? 'too many bundle requests from this network this hour; try again later'
            : 'too many asset requests from this network this hour; try again later'
    throw new ArtifactError('too_many_requests', message)
  }
  bucket[kind].push(now)
  state.networks[key] = bucket
  await atomicWrite(visitorNetPath(env), JSON.stringify(state))
}

/** 分享公开请求按地址每小时限额（落盘共享 withShareLock，只存地址摘要）。 */
export async function allowShareAddressRate(
  ipInput: string,
  kind: 'bundles' | 'assets',
  limit: number,
  now = Date.now(),
  env: NodeJS.ProcessEnv = process.env,
): Promise<boolean> {
  try {
    await withShareLock(env, async () => {
      await consumeShareVisitorNet(env, ipInput, kind, limit, now)
    })
    return true
  } catch (e) {
    if (e instanceof ArtifactError && e.code === 'too_many_requests') return false
    throw e
  }
}

function visitorEmailSenderDefault(): VisitorEmailSender {
  return async (opts) => {
    const { sendEmail } = await import('./email-service.js')
    return sendEmail({
      to: opts.to,
      subject: opts.subject,
      html: opts.html,
      text: opts.text,
      scene: opts.scene,
      ...(opts.metadata ? { metadata: opts.metadata } : {}),
    })
  }
}

function visitorEmailCodeHash(
  record: ArtifactShareRecord,
  challengeId: string,
  code: string,
): string {
  return createHmac('sha256', record.token).update(`${challengeId}:${code}`).digest('hex')
}

export interface RequestVisitorEmailResult {
  sent: boolean
  mail: boolean
  expiresIn: number
  challengeId: string
}

export async function requestShareVisitorEmailCode(
  shareId: string,
  visitor: string,
  emailInput: string,
  send: VisitorEmailSender = visitorEmailSenderDefault(),
  env: NodeJS.ProcessEnv = process.env,
  options: { ip?: string } = {},
): Promise<RequestVisitorEmailResult> {
  if (!/^[A-Za-z0-9_-]{16,64}$/.test(visitor)) {
    throw new ArtifactError('bad_request', 'visitor id is not valid')
  }
  const email = emailInput.trim().toLowerCase()
  if (!isShareEmailSubject(email)) {
    throw new ArtifactError('bad_request', 'email is not a valid email address')
  }
  const emailHash = shareEmailHash(email)
  const code = String(randomInt(0, 1_000_000)).padStart(6, '0')
  const challengeId = randomBytes(9).toString('hex')
  const now = Date.now()
  await withShareLock(env, async () => {
    const record = await resolveSharedArtifact(shareId, env)
    if (!record) throw new ArtifactError('not_found', 'there is no such shared artifact')
    const cutoffHour = now - 3600_000
    const cutoffDay = now - 24 * 3600_000
    const sends = (record.emailSends ?? []).filter((s) => s.at > cutoffDay)
    const perEmail = sends.filter((s) => s.emailHash === emailHash && s.at > cutoffHour).length
    if (perEmail >= VISITOR_EMAIL_SENDS_PER_HOUR) {
      throw new ArtifactError('too_many_requests', 'too many verification codes for this email')
    }
    record.emailSends = [...sends, { emailHash, at: now }].slice(-500)
    const netSends = (record.emailNetSends ?? []).filter((at) => at > cutoffDay)
    const netIp = String(options.ip ?? '').trim()
    if (netIp) {
      const perNet = netSends.filter((at) => at > cutoffHour).length
      if (perNet >= VISITOR_EMAIL_NET_SENDS_PER_HOUR) {
        throw new ArtifactError(
          'too_many_requests',
          'too many verification codes from this network',
        )
      }
      await consumeShareVisitorNet(env, netIp, 'codes', VISITOR_EMAIL_NET_SENDS_PER_HOUR, now)
      record.emailNetSends = [...netSends, now].slice(-2000)
    } else {
      record.emailNetSends = netSends
    }
    const challenges = (record.emailChallenges ?? []).filter((c) => c.created > cutoffDay)
    record.emailChallenges = [
      ...challenges.filter((c) => c.emailHash !== emailHash),
      {
        id: challengeId,
        emailHash,
        codeHash: visitorEmailCodeHash(record, challengeId, code),
        created: now,
        exp: now + VISITOR_EMAIL_CODE_TTL_MS,
        tries: 0,
      },
    ].slice(-200)
    await writeShareRecord(record.artifactId, record, env)
  })
  let sent = false
  try {
    const result = await send({
      to: email,
      subject: 'Your share verification code',
      html: `<p>Your verification code is <strong>${code}</strong>.</p><p>It expires in 10 minutes. If you didn't ask for this, ignore this email.</p>`,
      text: `Your verification code is ${code}. It expires in 10 minutes. If you didn't ask for this, ignore this email.`,
      scene: 'login',
      metadata: { shareId },
    })
    sent = Boolean(result.sent)
  } catch {
    sent = false
  }
  if (!sent) {
    await withShareLock(env, async () => {
      const record = await resolveSharedArtifact(shareId, env)
      if (!record?.emailChallenges) return
      record.emailChallenges = record.emailChallenges.filter((c) => c.id !== challengeId)
      await writeShareRecord(record.artifactId, record, env)
    })
    return { sent: false, mail: false, expiresIn: 0, challengeId: '' }
  }
  return {
    sent: true,
    mail: true,
    expiresIn: Math.floor(VISITOR_EMAIL_CODE_TTL_MS / 1000),
    challengeId,
  }
}

export interface VerifyVisitorEmailResult {
  visitor: string
  emailHash: string
}

export async function verifyShareVisitorEmailCode(
  shareId: string,
  visitor: string,
  emailInput: string,
  code: string,
  challengeId: string,
  env: NodeJS.ProcessEnv = process.env,
  options: { ip?: string } = {},
): Promise<VerifyVisitorEmailResult> {
  if (!/^[A-Za-z0-9_-]{16,64}$/.test(visitor)) {
    throw new ArtifactError('bad_request', 'visitor id is not valid')
  }
  const email = emailInput.trim().toLowerCase()
  if (!isShareEmailSubject(email)) {
    throw new ArtifactError('bad_request', 'email is not a valid email address')
  }
  const cleanCode = code.trim()
  if (!/^\d{6}$/.test(cleanCode)) {
    throw new ArtifactError('bad_request', 'code must be 6 digits')
  }
  const wantedChallenge = challengeId.trim()
  if (!wantedChallenge || !/^[a-f0-9]{8,64}$/i.test(wantedChallenge)) {
    throw new ArtifactError('bad_request', 'challenge id is not valid')
  }
  const emailHash = shareEmailHash(email)
  return withShareLock(env, async () => {
    const record = await resolveSharedArtifact(shareId, env)
    if (!record) throw new ArtifactError('not_found', 'there is no such shared artifact')
    const now = Date.now()
    await consumeShareVisitorNet(
      env,
      String(options.ip ?? ''),
      'checks',
      VISITOR_EMAIL_NET_CHECKS_PER_HOUR,
      now,
    )
    const challenges = record.emailChallenges ?? []
    const challenge = challenges.find((c) => c.id === wantedChallenge && c.emailHash === emailHash)
    if (!challenge) {
      throw new ArtifactError('bad_request', 'verification code is invalid or expired')
    }
    if (challenge.exp <= now || challenge.tries >= VISITOR_EMAIL_MAX_TRIES) {
      record.emailChallenges = challenges.filter((c) => c.id !== challenge.id)
      await writeShareRecord(record.artifactId, record, env)
      throw new ArtifactError('bad_request', 'verification code is invalid or expired')
    }
    const expected = Buffer.from(visitorEmailCodeHash(record, challenge.id, cleanCode), 'hex')
    const actual = Buffer.from(challenge.codeHash, 'hex')
    const matched = expected.length === actual.length && timingSafeEqual(expected, actual)
    if (!matched) {
      challenge.tries += 1
      if (challenge.tries >= VISITOR_EMAIL_MAX_TRIES) {
        record.emailChallenges = challenges.filter((c) => c.id !== challenge.id)
      }
      await writeShareRecord(record.artifactId, record, env)
      throw new ArtifactError('bad_request', 'verification code is invalid or expired')
    }
    record.emailChallenges = challenges.filter((c) => c.id !== challenge.id)
    const existingAccount = Object.entries(record.visitorEmails ?? {}).find(
      ([, hash]) => hash === emailHash,
    )?.[0]
    const account = existingAccount ?? visitor
    record.visitorEmails = { ...(record.visitorEmails ?? {}), [account]: emailHash }
    await writeShareRecord(record.artifactId, record, env)
    emitArtifactShareAccessChanged(record.id)
    return { visitor: account, emailHash }
  })
}

export function shareVisitorIsOwner(record: ArtifactShareRecord, visitor: string): boolean {
  if (!visitor) return false
  return Boolean(record.ownerVisitors?.[visitor])
}

/** 店主 magpie 持有的分享 bearer 令牌：常量时间比较，不向外暴露存储值。 */
export function shareTokenMatches(record: ArtifactShareRecord, candidate: string): boolean {
  if (!candidate || !record.token) return false
  const a = Buffer.from(record.token)
  const b = Buffer.from(candidate)
  return a.length === b.length && timingSafeEqual(a, b)
}

export async function createShareOwnerLink(
  idInput: string,
  env: NodeJS.ProcessEnv = process.env,
): Promise<{ url: string; expiresIn: number }> {
  const id = parseIdInput(idInput)
  return withShareLock(env, async () => {
    const record = await readShareRecord(id, env)
    if (!record) throw new ArtifactError('not_shared', "it isn't shared")
    const now = Date.now()
    const code = randomBytes(18).toString('base64url')
    const hash = createHash('sha256').update(code).digest('hex')
    const exp = now + 24 * 3600_000
    record.ownerLinks = [
      ...(record.ownerLinks ?? []).filter((link) => link.exp > now),
      { hash, exp },
    ].slice(-20)
    await writeShareRecord(id, record, env)
    return {
      url: `${record.url}?owner=1#owner=${code}`,
      expiresIn: Math.floor((exp - now) / 1000),
    }
  })
}

export async function exchangeShareOwnerCode(
  shareId: string,
  codeInput: string,
  env: NodeJS.ProcessEnv = process.env,
): Promise<{ visitor: string }> {
  const code = codeInput.trim()
  if (!code || code.length < 16 || code.length > 128) {
    throw new ArtifactError('bad_request', 'owner link code is not valid')
  }
  const hash = createHash('sha256').update(code).digest('hex')
  return withShareLock(env, async () => {
    const record = await resolveSharedArtifact(shareId, env)
    if (!record) throw new ArtifactError('not_found', 'there is no such shared artifact')
    const now = Date.now()
    const links = (record.ownerLinks ?? []).filter((link) => link.exp > now)
    const index = links.findIndex((link) => {
      const a = Buffer.from(link.hash, 'hex')
      const b = Buffer.from(hash, 'hex')
      return a.length === b.length && timingSafeEqual(a, b)
    })
    if (index < 0) {
      throw new ArtifactError('bad_request', 'owner link is invalid or expired')
    }
    links.splice(index, 1)
    record.ownerLinks = links
    const visitor = randomBytes(24).toString('base64url')
    record.ownerVisitors = { ...(record.ownerVisitors ?? {}), [visitor]: { created: now } }
    await writeShareRecord(record.artifactId, record, env)
    return { visitor }
  })
}

export async function revokeShareDevice(
  shareId: string,
  deviceId: string,
  env: NodeJS.ProcessEnv = process.env,
): Promise<{ revoked: boolean }> {
  const id = String(deviceId ?? '').trim()
  if (!/^[A-Za-z0-9_-]{16,64}$/.test(id)) return { revoked: false }
  return withShareLock(env, async () => {
    const record = await resolveSharedArtifact(shareId, env)
    if (!record) throw new ArtifactError('not_found', 'there is no such shared artifact')
    const list = (record.revokedDevices ?? []).filter((v) => v !== id)
    record.revokedDevices = [...list, id].slice(-500)
    await writeShareRecord(record.artifactId, record, env)
    return { revoked: true }
  })
}
interface ShareAccountEntry {
  created: number
}
interface ShareAccountSession {
  emailHash: string
  created: number
}
interface ShareAccountStore {
  accounts: Record<string, ShareAccountEntry>
  sessions: Record<string, ShareAccountSession>
}

const ACCOUNT_ID_RE = /^[0-9a-f]{64}$/
const ACCOUNT_SESSION_RE = /^[A-Za-z0-9_-]{16,64}$/
const MAX_ACCOUNT_SESSIONS = 5000

function accountsPath(env: NodeJS.ProcessEnv): string {
  return join(artifactsDir(env), SHARE_ACCOUNTS_NAME)
}

async function readAccountStore(env: NodeJS.ProcessEnv): Promise<ShareAccountStore> {
  try {
    const raw = await fs.readFile(accountsPath(env), 'utf8')
    const parsed = JSON.parse(raw) as { accounts?: unknown; sessions?: unknown }
    const accounts: Record<string, ShareAccountEntry> = {}
    const sessions: Record<string, ShareAccountSession> = {}
    if (parsed && parsed.accounts && typeof parsed.accounts === 'object') {
      for (const [k, v] of Object.entries(parsed.accounts as Record<string, unknown>)) {
        if (ACCOUNT_ID_RE.test(k) && v && typeof v === 'object') {
          const created = Number((v as { created?: unknown }).created ?? Date.now())
          accounts[k] = { created: Number.isFinite(created) ? created : Date.now() }
        }
      }
    }
    if (parsed && parsed.sessions && typeof parsed.sessions === 'object') {
      for (const [k, v] of Object.entries(parsed.sessions as Record<string, unknown>)) {
        if (!ACCOUNT_SESSION_RE.test(k) || !v || typeof v !== 'object') continue
        const emailHash = String((v as { emailHash?: unknown }).emailHash ?? '')
        if (!ACCOUNT_ID_RE.test(emailHash) || !accounts[emailHash]) continue
        const created = Number((v as { created?: unknown }).created ?? Date.now())
        sessions[k] = {
          emailHash,
          created: Number.isFinite(created) ? created : Date.now(),
        }
      }
    }
    return { accounts, sessions }
  } catch {
    return { accounts: {}, sessions: {} }
  }
}

async function writeAccountStore(env: NodeJS.ProcessEnv, store: ShareAccountStore): Promise<void> {
  await fs.mkdir(artifactsDir(env), { recursive: true })
  await atomicWrite(accountsPath(env), JSON.stringify(store, null, 2))
}

/** 全局邮箱账号 Cookie 令牌（所有分享共用，签名绑定邮箱哈希与设备会话 id）。 */
export async function shareAccountToken(
  emailHash: string,
  sessionId: string,
  env: NodeJS.ProcessEnv = process.env,
): Promise<string> {
  const sig = await artifactPageToken(`visitor-account\0${emailHash}\0${sessionId}`, env)
  return `${emailHash}.${sessionId}.${sig}`
}

/** 验证全局邮箱账号 Cookie，返回已验证邮箱哈希；会话已退出、未登记或签名不符返回 null。 */
export async function verifyShareAccountToken(
  tokenInput: string,
  env: NodeJS.ProcessEnv = process.env,
): Promise<string | null> {
  const token = String(tokenInput ?? '').trim()
  const parts = token.split('.')
  if (parts.length !== 3) return null
  const [emailHash, sessionId, sig] = parts
  if (!emailHash || !sessionId || !sig) return null
  if (!ACCOUNT_ID_RE.test(emailHash) || !ACCOUNT_SESSION_RE.test(sessionId)) return null
  const expect = await artifactPageToken(`visitor-account\0${emailHash}\0${sessionId}`, env)
  const a = Buffer.from(expect, 'utf8')
  const b = Buffer.from(sig, 'utf8')
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null
  const store = await readAccountStore(env)
  if (!store.accounts[emailHash]) return null
  if (store.sessions[sessionId]?.emailHash !== emailHash) return null
  return emailHash
}

/** 登记全局邮箱账号并创建一个可单独退出的会话，返回可直接写入 Cookie 的签名令牌。 */
export async function registerShareAccount(
  emailHash: string,
  env: NodeJS.ProcessEnv = process.env,
): Promise<{ token: string }> {
  if (!ACCOUNT_ID_RE.test(emailHash)) {
    throw new ArtifactError('bad_request', 'email account hash is not valid')
  }
  const sessionId = randomBytes(18).toString('base64url')
  await withShareLock(env, async () => {
    const store = await readAccountStore(env)
    if (!store.accounts[emailHash]) store.accounts[emailHash] = { created: Date.now() }
    store.sessions[sessionId] = { emailHash, created: Date.now() }
    const sessions = Object.entries(store.sessions)
    if (sessions.length > MAX_ACCOUNT_SESSIONS) {
      sessions.sort((a, b) => a[1].created - b[1].created)
      const keep = sessions.slice(-MAX_ACCOUNT_SESSIONS)
      store.sessions = Object.fromEntries(keep)
    }
    await writeAccountStore(env, store)
  })
  return { token: await shareAccountToken(emailHash, sessionId, env) }
}

/** 退出登录时撤销该设备对应的全局账号会话；不影响同一账号的其他设备。 */
export async function revokeShareAccountToken(
  tokenInput: string,
  env: NodeJS.ProcessEnv = process.env,
): Promise<boolean> {
  const parts = String(tokenInput ?? '')
    .trim()
    .split('.')
  if (parts.length !== 3) return false
  const [emailHash, sessionId, sig] = parts
  if (!emailHash || !sessionId || !sig) return false
  if (!ACCOUNT_ID_RE.test(emailHash) || !ACCOUNT_SESSION_RE.test(sessionId)) return false
  const expect = await artifactPageToken(`visitor-account\0${emailHash}\0${sessionId}`, env)
  const a = Buffer.from(expect, 'utf8')
  const b = Buffer.from(sig, 'utf8')
  if (a.length !== b.length || !timingSafeEqual(a, b)) return false
  return withShareLock(env, async () => {
    const store = await readAccountStore(env)
    if (store.sessions[sessionId]?.emailHash !== emailHash) return false
    delete store.sessions[sessionId]
    await writeAccountStore(env, store)
    return true
  })
}

/** 将全局邮箱账号绑定到某分享的当前访客，使其立即获得该分享的邮箱 ACL 角色。 */
export async function bindShareVisitorAccount(
  shareId: string,
  visitorId: string,
  emailHash: string,
  env: NodeJS.ProcessEnv = process.env,
): Promise<ArtifactShareRecord> {
  if (!/^[0-9a-f]{64}$/.test(emailHash)) {
    throw new ArtifactError('bad_request', 'email account hash is not valid')
  }
  if (!/^[A-Za-z0-9_-]{16,64}$/.test(visitorId)) {
    throw new ArtifactError('bad_request', 'visitor id is not valid')
  }
  return withShareLock(env, async () => {
    const record = await resolveSharedArtifact(shareId, env)
    if (!record) throw new ArtifactError('not_found', 'there is no such shared artifact')
    if (record.visitorEmails?.[visitorId] === emailHash) return record
    record.visitorEmails = { ...(record.visitorEmails ?? {}), [visitorId]: emailHash }
    await writeShareRecord(record.artifactId, record, env)
    return record
  })
}
function requireRole(raw: unknown, fallback: ShareRole, field: string): ShareRole {
  if (raw === undefined || raw === null || raw === '') return fallback
  if (!isShareRole(raw)) {
    throw new ArtifactError('bad_request', `${field} must be one of ${SHARE_ROLES.join(', ')}`)
  }
  return raw
}

export async function setShareAccess(
  idInput: string,
  patch: ShareAccessPatch,
  env: NodeJS.ProcessEnv = process.env,
): Promise<ShareAccessState> {
  const id = parseIdInput(idInput)
  return withShareLock(env, async () => {
    const record = await readShareRecord(id, env)
    if (!record) throw new ArtifactError('not_shared', "it isn't shared")
    if (patch.comments !== undefined && typeof patch.comments !== 'boolean') {
      throw new ArtifactError('bad_request', 'comments must be true or false')
    }
    record.comments = typeof patch.comments === 'boolean' ? patch.comments : shareCommentsOn(record)
    if (patch.access !== undefined && patch.access !== '') {
      if (!isShareAccessMode(patch.access)) {
        throw new ArtifactError('bad_request', 'access must be anyone or invited')
      }
      record.access = patch.access
    }
    if (patch.defaultRole !== undefined && patch.defaultRole !== '') {
      record.defaultRole = requireRole(patch.defaultRole, record.defaultRole, 'default_role')
    }
    const email =
      typeof patch.inviteEmail === 'string' ? patch.inviteEmail.trim().toLowerCase() : ''
    if (email) {
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        throw new ArtifactError('bad_request', 'invite_email is not an email address')
      }
      const role = requireRole(patch.inviteRole, 'view', 'invite_role')
      const existing = record.acl.find((entry) => entry.subject === email)
      if (existing) {
        existing.role = role
        existing.label = email
      } else {
        record.acl.push({ subject: email, role, label: email, created: Date.now() })
      }
    }
    const decideId = typeof patch.decideRequestId === 'string' ? patch.decideRequestId.trim() : ''
    if (decideId) {
      if (patch.inviteVisitor || patch.denyVisitor) {
        throw new ArtifactError(
          'bad_request',
          'cannot decide a request together with invite_visitor or deny_visitor',
        )
      }
      const decision = typeof patch.decision === 'string' ? patch.decision.trim() : ''
      if (decision !== 'approve' && decision !== 'deny') {
        throw new ArtifactError('bad_request', 'decision must be approve or deny')
      }
      const accessRequest = record.requests.find((req) => req.id === decideId)
      if (!accessRequest) throw new ArtifactError('not_found', 'there is no such access request')
      if (decision === 'approve') {
        const role = requireRole(patch.inviteRole, 'view', 'invite_role')
        const existing = record.acl.find((entry) => entry.subject === accessRequest.visitor)
        if (existing) {
          existing.role = role
        } else {
          record.acl.push({
            subject: accessRequest.visitor,
            role,
            label: accessRequest.name || accessRequest.visitor,
            created: Date.now(),
          })
        }
        accessRequest.status = 'approved'
      } else {
        record.acl = record.acl.filter((entry) => entry.subject !== accessRequest.visitor)
        accessRequest.status = 'denied'
      }
    }
    const denyVisitor = typeof patch.denyVisitor === 'string' ? patch.denyVisitor.trim() : ''
    if (denyVisitor) {
      if (!/^[A-Za-z0-9_-]{16,64}$/.test(denyVisitor)) {
        throw new ArtifactError('bad_request', 'deny_visitor is not a valid visitor id')
      }
      if (patch.inviteVisitor) {
        throw new ArtifactError('bad_request', 'cannot invite and deny the same visitor together')
      }
      for (const req of record.requests) {
        if (
          req.visitor === denyVisitor &&
          (req.status === 'pending' || req.status === 'approved')
        ) {
          req.status = 'denied'
        }
      }
      record.acl = record.acl.filter((entry) => entry.subject !== denyVisitor)
    }
    const visitor = typeof patch.inviteVisitor === 'string' ? patch.inviteVisitor.trim() : ''
    if (visitor) {
      if (!/^[A-Za-z0-9_-]{16,64}$/.test(visitor)) {
        throw new ArtifactError('bad_request', 'invite_visitor is not a valid visitor id')
      }
      const role = requireRole(patch.inviteRole, 'view', 'invite_role')
      const existing = record.acl.find((entry) => entry.subject === visitor)
      if (existing) {
        existing.role = role
      } else {
        record.acl.push({ subject: visitor, role, label: visitor, created: Date.now() })
      }
      for (const req of record.requests) {
        if (req.visitor === visitor) req.status = 'approved'
      }
    }
    const remove = typeof patch.remove === 'string' ? patch.remove.trim() : ''
    if (remove) {
      const lower = remove.toLowerCase()
      record.acl = record.acl.filter(
        (entry) => entry.subject !== remove && entry.subject.toLowerCase() !== lower,
      )
    }
    await writeShareRecord(id, record, env)
    emitArtifactShareAccessChanged(id)
    return publicAccessState(record)
  })
}

export interface CreateInviteOptions {
  role?: string
  maxUses?: number
  ttlHours?: number
}

export async function createShareInviteLink(
  idInput: string,
  opts: CreateInviteOptions = {},
  env: NodeJS.ProcessEnv = process.env,
): Promise<ShareInviteLink> {
  const id = parseIdInput(idInput)
  const role = requireRole(opts.role, 'interact', 'role')
  let maxUses = opts.maxUses === undefined ? 1 : Number(opts.maxUses)
  if (!Number.isInteger(maxUses) || maxUses < 0) {
    throw new ArtifactError('bad_request', 'max_uses must be a positive integer')
  }
  if (maxUses === 0) maxUses = 1
  if (maxUses > 1_000_000) throw new ArtifactError('bad_request', 'max_uses is too large')
  const ttlHours = opts.ttlHours === undefined ? 0 : Number(opts.ttlHours)
  if (!Number.isInteger(ttlHours) || ttlHours < 0) {
    throw new ArtifactError('bad_request', 'ttl_hours must be a positive integer')
  }
  return withShareLock(env, async () => {
    const record = await readShareRecord(id, env)
    if (!record) throw new ArtifactError('not_shared', "it isn't shared")
    const token = randomBytes(18).toString('base64url')
    const linkId = randomBytes(8).toString('hex')
    const link: ShareInviteLink = {
      token,
      id: linkId,
      url: `${record.url}?invite=${token}`,
      role,
      maxUses,
      uses: 0,
      exp: ttlHours > 0 ? Date.now() + ttlHours * 3600_000 : 0,
    }
    record.links.push(link)
    await writeShareRecord(id, record, env)
    return link
  })
}

export async function revokeShareInviteLink(
  idInput: string,
  linkId: string,
  env: NodeJS.ProcessEnv = process.env,
): Promise<{ revoked: boolean }> {
  const id = parseIdInput(idInput)
  const wanted = linkId.trim()
  if (!wanted) throw new ArtifactError('bad_request', 'link id is required')
  return withShareLock(env, async () => {
    const record = await readShareRecord(id, env)
    if (!record) throw new ArtifactError('not_shared', "it isn't shared")
    const before = record.links.length
    record.links = record.links.filter((link) => link.id !== wanted && link.token !== wanted)
    const revoked = record.links.length !== before
    if (revoked) {
      await writeShareRecord(id, record, env)
      emitArtifactShareAccessChanged(id)
    }
    return { revoked }
  })
}

export function shareInviteTokenValid(
  record: ArtifactShareRecord,
  token: string,
  now = Date.now(),
): boolean {
  const wanted = token.trim()
  if (!wanted) return false
  const link = record.links.find((l) => l.token === wanted)
  if (!link) return false
  if (link.exp > 0 && link.exp < now) return false
  if (link.maxUses > 0 && link.uses >= link.maxUses) return false
  return true
}

/** 页面只看链接是否仍有效（未过期、未超过最大使用次数），导入时用过的最后 1 次仍可查看。 */
export function shareInviteUsableForView(
  record: ArtifactShareRecord,
  token: string,
  now = Date.now(),
): boolean {
  const wanted = token.trim()
  if (!wanted) return false
  const link = record.links.find((l) => l.token === wanted)
  if (!link) return false
  if (link.exp > 0 && link.exp < now) return false
  if (link.maxUses > 0 && link.uses > link.maxUses) return false
  return true
}

/** 邀请链接当前授予的角色：链接存在、未过期且未超出查看次数时生效，否则回落到 defaultRole。 */
export function shareInviteRole(
  record: ArtifactShareRecord,
  token: string,
  now = Date.now(),
): ShareRole | null {
  if (!shareInviteUsableForView(record, token, now)) return null
  const link = record.links.find((l) => l.token === token.trim())
  return link?.role ?? null
}

export async function consumeShareInviteToken(
  shareId: string,
  token: string,
  env: NodeJS.ProcessEnv = process.env,
): Promise<boolean> {
  if (!token.trim()) return false
  return withShareLock(env, async () => {
    const index = await readIndex(env)
    const artifactId = index.shares[shareId]
    if (!artifactId) return false
    const record = await readShareRecord(artifactId, env)
    if (!record || record.id !== shareId) return false
    const link = record.links.find((l) => l.token === token.trim())
    if (!link) return false
    const now = Date.now()
    if ((link.exp > 0 && link.exp < now) || (link.maxUses > 0 && link.uses >= link.maxUses)) {
      return false
    }
    link.uses += 1
    await writeShareRecord(artifactId, record, env)
    return true
  })
}

export function filterSharedCapabilities(
  caps: Record<string, unknown> | undefined,
): Record<string, unknown> {
  const out: Record<string, unknown> = {}
  if (!caps) return out
  for (const name of SHARE_CAPABILITIES) {
    if (Object.prototype.hasOwnProperty.call(caps, name)) out[name] = caps[name]
  }
  return out
}

function shareLibRefs(text: string): string[] {
  const out: string[] = []
  const re = /\/a\/_libs\/([A-Za-z0-9._-]+)/g
  let m: RegExpExecArray | null
  while ((m = re.exec(text))) {
    const name = cleanArtifactLibName(m[1] ?? '')
    if (name && name !== 'manifest.json' && !out.includes(name)) {
      out.push(name)
    }
  }
  // 相对路径写法（分享页 _libs/ 或页面内 ./_libs/）同样算离线库依赖。
  const relative = /(?:^|["'`(\s])_libs\/([A-Za-z0-9._-]+)/g
  while ((m = relative.exec(text))) {
    const name = cleanArtifactLibName(m[1] ?? '')
    if (name && name !== 'manifest.json' && !out.includes(name)) {
      out.push(name)
    }
  }
  return out
}

function escapeRegExp(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

/**
 * 动态拼接的离线库引用（如 `` `/a/_libs/${name}.js` ``、`"/a/_libs/" + lib`、
 * manifest.json 驱动加载）不会被字面正则命中。这里保守补全：
 * 1. 文本里出现 `/a/_libs/` 或 `_libs/` 且带模板/拼接痕迹时，收集同文本中出现过的库名
 *    （含不带扩展名的基名，如 `const names = ['chart', 'pele.js']`）；
 * 2. 若动态入口是 manifest.json 或找不到任何具体名字，则收入全部捆绑离线库，
 *    保证分享页离线加载不出现 404。
 */
function shareDynamicLibRefs(text: string, known: string[]): string[] {
  if (!/\/a\/_libs\/|(?:^|["'`(\s])_libs\//.test(text)) return []
  const dynamic =
    /\/a\/_libs\/(?:\$\{|["'`]\s*\+)|(?:^|["'`(\s])_libs\/(?:\$\{|["'`]\s*\+)|`[^`]*\/a\/_libs\/[^`]*\$\{/.test(
      text,
    )
  const usesManifest = /\/a\/_libs\/manifest\.json|(?:^|["'`(\s])_libs\/manifest\.json/.test(text)
  if (!dynamic && !usesManifest) return []
  const out: string[] = []
  for (const name of known) {
    const base = name.replace(/\.(?:js|css|mjs)$/, '')
    const quoted = new RegExp(`["'\`]${escapeRegExp(name)}["'\`]`)
    const quotedBase = new RegExp(`["'\`]${escapeRegExp(base)}["'\`]`)
    const literal = new RegExp(`(?:^|[^A-Za-z0-9._-])${escapeRegExp(name)}(?:$|[^A-Za-z0-9._-])`)
    if (quoted.test(text) || quotedBase.test(text) || literal.test(text)) out.push(name)
  }
  if (usesManifest || out.length === 0) return [...known]
  return out
}

/** 文本类文件按 UTF-8 解码；二进制（含 NUL 或非文本扩展名）返回 null。 */
function isEsmShimName(name: string): boolean {
  return /^esm-[A-Za-z0-9._-]+\.mjs$/.test(name)
}

function collectShareShimMap(text: string, map: Map<string, string>): void {
  const re = /"([^"\\]+)"\s*:\s*"\/a\/_libs\/(esm-[A-Za-z0-9._-]+\.mjs)"/g
  let m: RegExpExecArray | null
  while ((m = re.exec(text))) {
    const shim = cleanArtifactLibName(m[2] ?? '')
    if (m[1] && shim && isEsmShimName(shim)) map.set(m[1], shim)
  }
}

function shareImportSpecifiers(text: string): string[] {
  const out: string[] = []
  const re = /(?:from\s*|import\s*\(\s*|import\s+)["']([^"']+)["']/g
  let m: RegExpExecArray | null
  while ((m = re.exec(text))) {
    if (m[1] && !out.includes(m[1])) out.push(m[1])
  }
  return out
}

function shareShimDependencies(text: string): string[] {
  const out: string[] = []
  const re = /__loadScript\(\s*["']([A-Za-z0-9._-]+)["']\s*\)/g
  let m: RegExpExecArray | null
  while ((m = re.exec(text))) {
    const name = cleanArtifactLibName(m[1] ?? '')
    if (name && !out.includes(name)) out.push(name)
  }
  return out
}

function shareTextContent(path: string, bytes: Buffer): string | null {
  if (
    !/\.(?:html?|css|m?js|cjs|jsx|tsx?|json|svg|txt|xml|map|md)$/i.test(path) ||
    bytes.includes(0)
  ) {
    return null
  }
  return bytes.toString('utf8')
}

/**
 * 按文件在包内深度把 `/a/_libs/` 改为相对路径，导入后从制品自己的 `_libs/` 加载。
 * 只替换前缀，`` `/a/_libs/${name}.js` `` 这类动态拼接同样会被改写到分享包内。
 */
function rewriteShareLibRefs(text: string, path: string): string {
  const depth = Math.max(0, path.split('/').length - 1)
  const prefix = `${'../'.repeat(depth)}_libs/`
  return text.replace(/\/a\/_libs\//g, prefix)
}

export async function readShareBundle(
  shareId: string,
  opts: { inviteToken?: string; consumeInvite?: boolean } = {},
  env: NodeJS.ProcessEnv = process.env,
): Promise<ShareBundle> {
  const share = await resolveSharedArtifact(shareId, env)
  if (!share) throw new ArtifactError('not_found', `there is no shared artifact ${shareId}`)
  const invite = String(opts.inviteToken ?? '').trim()
  if (share.access === 'invited') {
    if (!shareInviteTokenValid(share, invite)) {
      throw new ArtifactError('invite_required', 'this shared artifact needs a valid invite link')
    }
    if (opts.consumeInvite) {
      const ok = await consumeShareInviteToken(shareId, invite, env)
      if (!ok) throw new ArtifactError('invite_required', 'this invite link cannot be used')
    }
  }
  const meta = await readArtifactMeta(share.artifactId, env)
  const version = meta.versions[meta.versions.length - 1]
  if (!version) throw new ArtifactError('not_found', `artifact ${share.artifactId} has no version`)
  const paths = [
    'index.html',
    ...version.files.map((f) => f.path).filter((p) => p !== 'index.html'),
  ]
  const files: ShareBundleFile[] = []
  let total = 0
  const dir = join(artifactsDir(env), share.artifactId, `v${version.n}`)
  const rawFiles: { path: string; bytes: Buffer }[] = []
  for (const rel of paths) {
    const abs = join(dir, ...rel.split('/'))
    const bytes = await fs.readFile(abs)
    total += bytes.length
    if (total > SHARE_MAX_BYTES) {
      throw new ArtifactError(
        'too_large',
        `this artifact is over the ${SHARE_MAX_BYTES >> 20} MB share limit`,
      )
    }
    rawFiles.push({ path: rel, bytes })
  }
  const textFiles = rawFiles.map(({ path, bytes }) => shareTextContent(path, bytes))
  const rawTexts = textFiles.filter((t): t is string => t !== null)
  const knownLibs = bundledArtifactLibNames()
  const initialRefs = [
    ...new Set(
      rawTexts.flatMap((text) => [...shareLibRefs(text), ...shareDynamicLibRefs(text, knownLibs)]),
    ),
  ].filter((name) => !isEsmShimName(name))
  const shimMapTexts = [...rawTexts]
  for (const ref of initialRefs) {
    if (!/^importmap(?:-[A-Za-z0-9._-]+)?\.json$/.test(ref)) continue
    const lib = readArtifactLib(ref, ARTIFACT_LIBS_PATH, false, env)
    if (lib) shimMapTexts.push(lib.data.toString('utf8'))
  }
  const shimMap = new Map<string, string>()
  for (const text of shimMapTexts) collectShareShimMap(text, shimMap)
  const selectedShims = new Set<string>()
  for (const text of rawTexts) {
    for (const spec of shareImportSpecifiers(text)) {
      const shim = shimMap.get(spec)
      if (shim) selectedShims.add(shim)
    }
    const withoutMap = text.replace(/"([^"]+)"\s*:\s*"\/a\/_libs\/esm-[A-Za-z0-9._-]+\.mjs"/g, '')
    const direct = /\/a\/_libs\/(esm-[A-Za-z0-9._-]+\.mjs)/g
    let dm: RegExpExecArray | null
    while ((dm = direct.exec(withoutMap))) {
      const shim = cleanArtifactLibName(dm[1] ?? '')
      if (shim && isEsmShimName(shim)) selectedShims.add(shim)
    }
  }
  const queue = [...new Set([...initialRefs, ...selectedShims])]
  const seenLibs = new Set<string>()
  const libData = new Map<string, Buffer>()
  while (queue.length > 0 && seenLibs.size < 64) {
    const name = queue.shift()!
    if (seenLibs.has(name)) continue
    seenLibs.add(name)
    const lib = readArtifactLib(name, ARTIFACT_LIBS_PATH, false, env)
    if (!lib) continue
    libData.set(name, lib.data)
    if (/^text\/(?:css|javascript)/.test(lib.contentType)) {
      const text = lib.data.includes(0) ? null : lib.data.toString('utf8')
      if (text) {
        for (const next of [
          ...shareLibRefs(text),
          ...shareDynamicLibRefs(text, knownLibs),
          ...shareShimDependencies(text),
        ]) {
          if (!isEsmShimName(next) || selectedShims.has(next)) {
            if (!seenLibs.has(next)) queue.push(next)
          }
        }
      }
    }
  }
  const originalPaths = new Set(paths)
  for (const { path, bytes } of rawFiles) {
    const text = shareTextContent(path, bytes)
    let out = text === null ? bytes : Buffer.from(rewriteShareLibRefs(text, path), 'utf8')
    if (
      text !== null &&
      isCompilableArtifactScript(path) &&
      bytes.length <= ARTIFACT_SCRIPT_MAX_SOURCE &&
      isTextScriptBuffer(path, bytes)
    ) {
      try {
        const compiled = await compileArtifactScript(text, path)
        out = Buffer.from(rewriteShareLibRefs(compiled, path), 'utf8')
      } catch {
        // 编译失败时保留原文件，导入后仍由页面路由按原样报错
      }
    }
    total += Math.max(0, out.length - bytes.length)
    if (total > SHARE_MAX_BYTES) {
      throw new ArtifactError(
        'too_large',
        `this artifact is over the ${SHARE_MAX_BYTES >> 20} MB share limit`,
      )
    }
    files.push({ path, contentBase64: out.toString('base64') })
  }
  for (const name of [...libData.keys()].sort()) {
    const path = `_libs/${name}`
    if (originalPaths.has(path)) continue
    const bytes = libData.get(name)!
    const text = shareTextContent(path, bytes)
    const out = text === null ? bytes : Buffer.from(rewriteShareLibRefs(text, path), 'utf8')
    total += out.length
    if (total > SHARE_MAX_BYTES) {
      throw new ArtifactError(
        'too_large',
        `this artifact is over the ${SHARE_MAX_BYTES >> 20} MB share limit`,
      )
    }
    files.push({ path, contentBase64: out.toString('base64') })
  }
  const assets: ShareBundleAsset[] = []
  for (const listed of (await listArtifactAssets(share.artifactId, env)).assets) {
    let loaded: Awaited<ReturnType<typeof readArtifactAsset>>
    try {
      loaded = await readArtifactAsset(share.artifactId, listed.id, env)
    } catch {
      // 已从磁盘删除的资产不阻断页面和其它资产导出
      continue
    }
    total += loaded.bytes.length
    if (total > SHARE_MAX_BYTES) {
      throw new ArtifactError(
        'too_large',
        `this artifact is over the ${SHARE_MAX_BYTES >> 20} MB share limit`,
      )
    }
    assets.push({
      id: listed.id,
      contentType: loaded.asset.contentType,
      ...(listed.created ? { created: listed.created } : {}),
      contentBase64: loaded.bytes.toString('base64'),
    })
  }
  return {
    title: meta.title,
    description: meta.description ?? '',
    version: version.n,
    capabilities: filterSharedCapabilities(version.capabilities as Record<string, unknown>),
    files,
    assets,
  }
}

export interface ParsedShareUrl {
  origin: string
  shareId: string
  inviteToken: string
  pathKind: 's' | 'a'
}

export function parseShareUrl(raw: string): ParsedShareUrl {
  let url: URL
  try {
    url = new URL(raw.trim())
  } catch {
    throw new ArtifactError(
      'bad_request',
      'give a valid shared artifact URL (e.g. https://host/s/<share-id>)',
    )
  }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') {
    throw new ArtifactError('bad_request', 'shared artifact URL must be http or https')
  }
  if (url.protocol === 'http:' && !isPrivateShareHost(url.hostname)) {
    throw new ArtifactError(
      'bad_request',
      'a share site is reached over https; plain http is for this computer and the local network only',
    )
  }
  const m = url.pathname.match(/^\/(s|a)\/([^/]+)\/?$/)
  if (!m || !validShareId(m[2]!)) {
    throw new ArtifactError('bad_request', 'shared artifact URL must have path /s/<share-id>')
  }
  let inviteToken = ''
  const frag = url.hash.replace(/^#/, '')
  for (const kv of frag.split('&')) {
    const [k, ...rest] = kv.split('=')
    if (k === 'invite' && rest.length > 0) inviteToken = decodeURIComponent(rest.join('='))
  }
  if (!inviteToken) inviteToken = url.searchParams.get('invite') ?? ''
  return {
    origin: url.origin,
    shareId: m[2]!,
    inviteToken,
    pathKind: m[1] as 's' | 'a',
  }
}

function shareOriginAllowed(origin: string, env: NodeJS.ProcessEnv): boolean {
  try {
    const own = new URL(shareBase(env)).origin
    if (origin === own) return true
    const pub = String(env.RELAY_MAGPIE_PUBLIC_URL ?? env.MAGPIE_PUBLIC_URL ?? '').trim()
    if (pub) {
      try {
        if (new URL(pub).origin === origin) return true
      } catch {
        // ignore malformed public url
      }
    }
    const u = new URL(origin)
    const host = u.hostname.toLowerCase()
    const local = host === 'localhost' || host === '127.0.0.1' || host === '::1' || host === '[::1]'
    if (local && env.RELAY_MAGPIE_ARTIFACTS_SHARE_ALLOW_LOCAL === '1') return true
    return false
  } catch {
    return false
  }
}

export async function fetchShareBundle(
  rawUrl: string,
  inviteToken: string,
  env: NodeJS.ProcessEnv = process.env,
  fetchImpl: typeof fetch = fetch,
): Promise<ShareBundle> {
  const parsed = parseShareUrl(rawUrl)
  if (!shareOriginAllowed(parsed.origin, env)) {
    throw new ArtifactError(
      'bad_request',
      `shared artifact URL must point at this deployment (${new URL(shareBase(env)).origin})`,
    )
  }
  const token = inviteToken.trim() || parsed.inviteToken
  let bundleUrl = `${parsed.origin}/api/shares/${parsed.shareId}/bundle`
  let res: Response
  let hops = 0
  for (;;) {
    try {
      res = await fetchImpl(bundleUrl, {
        redirect: 'manual',
        headers: token ? { 'X-Magpie-Invite': token } : {},
      })
    } catch (e) {
      throw new ArtifactError(
        'share_unreachable',
        `the share site didn't answer: ${e instanceof Error ? e.message : String(e)}`,
      )
    }
    if (![301, 302, 303, 307, 308].includes(res.status)) break
    const location = res.headers.get('location')
    if (!location) break
    let next: URL
    try {
      next = new URL(location, bundleUrl)
    } catch {
      throw new ArtifactError('share_failed', 'the share site redirected to a bad address')
    }
    if (next.origin !== parsed.origin) {
      throw new ArtifactError('share_failed', 'the share site redirected off its host')
    }
    if (hops >= 5) {
      throw new ArtifactError('share_failed', 'the share site redirected too many times')
    }
    hops += 1
    bundleUrl = next.toString()
  }
  const body = await res.text().catch(() => '')
  let parsedBody: unknown
  try {
    parsedBody = body ? JSON.parse(body) : null
  } catch {
    parsedBody = null
  }
  if (!res.ok) {
    const msg =
      parsedBody &&
      typeof parsedBody === 'object' &&
      typeof (parsedBody as { error?: unknown }).error === 'string'
        ? (parsedBody as { error: string }).error
        : `the share site answered ${res.status}`
    throw new ArtifactError('share_failed', msg)
  }
  if (!parsedBody || typeof parsedBody !== 'object') {
    throw new ArtifactError('share_failed', "the share site's bundle doesn't read")
  }
  const b = parsedBody as Partial<ShareBundle>
  if (!Array.isArray(b.files))
    throw new ArtifactError('share_failed', 'the shared bundle has no files')
  return {
    title: typeof b.title === 'string' ? b.title : '',
    description: typeof b.description === 'string' ? b.description : '',
    version: Number(b.version ?? 0) || 0,
    capabilities:
      b.capabilities && typeof b.capabilities === 'object' && !Array.isArray(b.capabilities)
        ? (b.capabilities as Record<string, unknown>)
        : {},
    files: b.files.filter(
      (f): f is ShareBundleFile =>
        !!f && typeof f.path === 'string' && typeof f.contentBase64 === 'string',
    ),
    assets: (Array.isArray(b.assets) ? b.assets : []).filter(
      (a): a is ShareBundleAsset =>
        !!a &&
        typeof a.id === 'string' &&
        /^[a-f0-9]{40}$/.test(a.id) &&
        typeof a.contentType === 'string' &&
        typeof a.contentBase64 === 'string',
    ),
  }
}

export async function importSharedArtifact(
  rawUrl: string,
  inviteToken: string,
  agent: string | undefined,
  env: NodeJS.ProcessEnv = process.env,
  fetchImpl: typeof fetch = fetch,
  options: { userId?: string } = {},
): Promise<{ meta: ArtifactMeta; version: number }> {
  const bundle = await fetchShareBundle(rawUrl, inviteToken, env, fetchImpl)
  const index = bundle.files.find((f) => f.path === 'index.html')
  if (!index) throw new ArtifactError('share_failed', 'shared bundle has no index.html')
  const page = Buffer.from(index.contentBase64, 'base64').toString('utf8')
  const files: Record<string, { base64: string }> = {}
  for (const f of bundle.files) {
    if (f.path === 'index.html') continue
    files[f.path] = { base64: f.contentBase64 }
  }
  const caps = filterSharedCapabilities(bundle.capabilities)
  const published = await publishArtifact(
    {
      html: page,
      ...(bundle.title ? { title: bundle.title } : {}),
      ...(bundle.description ? { description: bundle.description } : {}),
      label: 'imported',
      ...(Object.keys(files).length > 0 ? { files } : {}),
      ...(Object.keys(caps).length > 0 ? { capabilities: caps } : {}),
    },
    {
      ...(agent ? { agent } : {}),
      ...(options.userId ? { userId: options.userId } : {}),
    },
    env,
  )
  for (const asset of bundle.assets) {
    try {
      await uploadArtifactAsset(
        published.meta.id,
        Buffer.from(asset.contentBase64, 'base64'),
        asset.contentType,
        env,
        { assetId: asset.id, ...(asset.created ? { created: asset.created } : {}) },
      )
    } catch (e) {
      await deleteArtifact(published.meta.id, env).catch(() => {})
      const why = e instanceof Error ? e.message : String(e)
      throw new ArtifactError('share_failed', `couldn't copy the shared asset ${asset.id}: ${why}`)
    }
  }
  return { meta: published.meta, version: published.version.n }
}

export function shareFileExistsCheck(id: string, env: NodeJS.ProcessEnv): boolean {
  return existsSync(sharePath(id, env))
}

/**
 * 解析分享访问更新请求体（2026-12-27 产物统一 P3）。
 * 管理员路由与用户态分享 API 共用同一份解析，避免两套字段名/校验漂移。
 */
export function parseShareAccessPatchInput(raw: Record<string, unknown>): ShareAccessPatch {
  const pick = (...keys: string[]): string => {
    for (const key of keys) {
      const value = raw[key]
      if (typeof value === 'string' && value.trim()) return value.trim()
    }
    return ''
  }
  const patch: ShareAccessPatch = {}
  const access = pick('access')
  const defaultRole = pick('defaultRole', 'default_role')
  const inviteEmail = pick('inviteEmail', 'invite_email')
  const inviteVisitor = pick('inviteVisitor', 'invite_visitor')
  const denyVisitor = pick('denyVisitor', 'deny_visitor')
  const decideRequestId = pick('decideRequestId', 'decide_request_id', 'requestId', 'request_id')
  const decision = pick('decision')
  const inviteRole = pick('inviteRole', 'invite_role')
  const remove = pick('remove')
  if (access) patch.access = access
  if (defaultRole) patch.defaultRole = defaultRole
  if (inviteEmail) patch.inviteEmail = inviteEmail
  if (inviteVisitor) patch.inviteVisitor = inviteVisitor
  if (denyVisitor) patch.denyVisitor = denyVisitor
  if (decideRequestId) patch.decideRequestId = decideRequestId
  if (decision) patch.decision = decision
  if (inviteRole) patch.inviteRole = inviteRole
  if (remove) patch.remove = remove
  if (raw.comments !== undefined) {
    if (typeof raw.comments !== 'boolean') {
      throw new ArtifactError('bad_request', 'comments must be true or false')
    }
    patch.comments = raw.comments
  }
  return patch
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
