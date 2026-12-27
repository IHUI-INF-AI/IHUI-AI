// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * Magpie Artifacts 管理操作单一实现（2026-12-24 第 488 批）。
 *
 * Work › Artifacts 管理 API、外壳工具条与后续管理页共用这里的统计、复制、清空逻辑，
 * 避免各入口各写一套。所有写操作复用 relay-magpie-artifacts.ts 的 publishArtifact/
 * setArtifactMeta/artifactData 与运行时资产函数，不新增独立存储。
 */
import { promises as fs } from 'node:fs'
import { join } from 'node:path'
import {
  ArtifactError,
  artifactData,
  artifactDataStats,
  artifactFolder,
  artifactPageUrl,
  artifactsDir,
  dumpArtifactDocs,
  listArtifactMetas,
  openArtifactFile,
  publishArtifact,
  readArtifactMeta,
  setArtifactMeta,
  artifactOwnerUserId,
  type ArtifactMeta,
  type ArtifactMetaPatch,
  type ArtifactVersion,
} from './relay-magpie-artifacts.js'
import { deleteArtifactAsset, listArtifactAssets } from './relay-magpie-artifacts-runtime.js'
import { createFromType } from './relay-magpie-artifacts-types.js'
import {
  importSharedArtifact,
  sharedArtifact,
  type ArtifactShareRecord,
} from './relay-magpie-artifacts-share.js'

export interface ArtifactStorageFootprint {
  versionsBytes: number
  dbDocs: number
  dbBytes: number
  assetFiles: number
  assetBytes: number
  totalBytes: number
}

export interface ManagedArtifactVersion {
  n: number
  time: string
  label?: string
  agent?: string
  url: string
}

export interface ManagedArtifactEntry extends ArtifactStorageFootprint {
  id: string
  title: string
  description?: string
  icon?: string
  pinned: boolean
  folder: string
  archived: boolean
  /** 归属用户 id；null 表示历史无主/系统归属，仅管理员可见。 */
  ownerUserId: string | null
  created: string
  updated: string
  shared?: string
  sharedVersion?: number
  versionCount: number
  latestVersion: number
  url: string
  versions: ManagedArtifactVersion[]
}

export interface ManagedArtifactListFilter {
  archived?: boolean
  pinned?: boolean
  folder?: string
  shared?: boolean
  /** 管理员按归属筛选；'system' 表示无主/系统归属。 */
  ownerUserId?: string
}

/** 管理路由共用错误状态映射，避免本机网关路由与管理路由各写一套判断。 */
export function artifactManageErrorStatus(err: ArtifactError): number {
  if (err.code === 'forbidden') return 403
  return err.code === 'not_found'
    ? 404
    : err.code === 'conflict' || err.code === 'not_shared'
      ? 409
      : 400
}

const MAX_COPY_TITLE = 110

function versionBytesSafe(n: number): number {
  return Number.isFinite(n) && n > 0 ? Math.floor(n) : 0
}

function optionalString(body: Record<string, unknown>, field: string): string | undefined {
  const value = body[field]
  if (value === undefined) return undefined
  if (typeof value !== 'string') {
    throw new ArtifactError('bad_request', `${field} must be a string`)
  }
  return value
}

function optionalBoolean(body: Record<string, unknown>, field: string): boolean | undefined {
  const value = body[field]
  if (value === undefined) return undefined
  if (typeof value !== 'boolean') {
    throw new ArtifactError('bad_request', `${field} must be a boolean`)
  }
  return value
}

async function readStreamBytes(stream: AsyncIterable<Buffer | string>): Promise<Buffer> {
  const chunks: Buffer[] = []
  for await (const chunk of stream) {
    chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk))
  }
  return Buffer.concat(chunks)
}

async function fileSizeOrZero(path: string, fallback = 0): Promise<number> {
  try {
    const st = await fs.stat(path)
    if (st.isFile()) return st.size
    return fallback
  } catch {
    return fallback
  }
}

/** 统计单个制品全部版本页面与辅助文件、数据库文档、上传资产的占用。 */
export async function artifactStorageFootprint(
  idInput: string,
  env: NodeJS.ProcessEnv = process.env,
): Promise<ArtifactStorageFootprint> {
  const meta = await readArtifactMeta(idInput, env)
  const root = join(artifactsDir(env), meta.id)
  let versionsBytes = 0
  for (const v of meta.versions) {
    const vdir = join(root, `v${v.n}`)
    versionsBytes += await fileSizeOrZero(join(vdir, 'index.html'))
    for (const f of v.files ?? []) {
      const clean = String(f.path ?? '').replace(/\\/g, '/')
      if (!clean || clean.includes('..')) {
        versionsBytes += versionBytesSafe(Number(f.size ?? 0))
        continue
      }
      versionsBytes += await fileSizeOrZero(join(vdir, ...clean.split('/')), Number(f.size ?? 0))
    }
  }
  const [db, assets] = await Promise.all([
    artifactDataStats(meta.id, env),
    listArtifactAssets(meta.id),
  ])
  const dbBytes = versionBytesSafe(db.bytes)
  const assetBytes = versionBytesSafe(assets.usage.bytes)
  return {
    versionsBytes,
    dbDocs: db.docs,
    dbBytes,
    assetFiles: assets.usage.count,
    assetBytes,
    totalBytes: versionsBytes + dbBytes + assetBytes,
  }
}

function managedVersions(meta: ArtifactMeta, env: NodeJS.ProcessEnv): ManagedArtifactVersion[] {
  return [...meta.versions].reverse().map((v: ArtifactVersion) => ({
    n: v.n,
    time: v.time,
    ...(v.label ? { label: v.label } : {}),
    ...(v.agent ? { agent: v.agent } : {}),
    url: artifactPageUrl(meta.id, v.n, env),
  }))
}

function managedEntry(
  meta: ArtifactMeta,
  footprint: ArtifactStorageFootprint,
  env: NodeJS.ProcessEnv,
  share: ArtifactShareRecord | null = null,
): ManagedArtifactEntry {
  const latest = meta.versions[meta.versions.length - 1]
  return {
    id: meta.id,
    title: meta.title,
    ...(meta.description ? { description: meta.description } : {}),
    ...(meta.icon ? { icon: meta.icon } : {}),
    pinned: meta.pinned === true,
    folder: meta.folder ?? '',
    archived: meta.archived === true,
    ownerUserId: artifactOwnerUserId(meta),
    ...(share ? { shared: share.url, sharedVersion: share.version } : {}),
    created: meta.created,
    updated: meta.updated,
    versionCount: meta.versions.length,
    latestVersion: latest?.n ?? 0,
    url: artifactPageUrl(meta.id, 0, env),
    versions: managedVersions(meta, env),
    ...footprint,
  }
}

/** 管理列表：置顶优先、其余按更新时间倒序，附带版本地址与存储占用。 */
export async function listManagedArtifacts(
  env: NodeJS.ProcessEnv = process.env,
  filter: ManagedArtifactListFilter = {},
): Promise<{
  artifacts: ManagedArtifactEntry[]
  broken: Array<{ folder: string; error: string }>
}> {
  const { artifacts, broken } = await listArtifactMetas(env)
  const filtered = artifacts.filter((m) => {
    if (filter.archived !== undefined && (m.archived === true) !== filter.archived) return false
    if (filter.pinned !== undefined && (m.pinned === true) !== filter.pinned) return false
    if (filter.folder !== undefined && (m.folder ?? '') !== filter.folder) return false
    if (filter.ownerUserId !== undefined) {
      const want = filter.ownerUserId.trim()
      const owner = artifactOwnerUserId(m)
      if (want === '' || want.toLowerCase() === 'system') {
        if (owner !== null) return false
      } else if (owner !== want) {
        return false
      }
    }
    return true
  })
  const entries = (
    await Promise.all(
      filtered.map(async (m) => {
        const [footprint, share] = await Promise.all([
          artifactStorageFootprint(m.id, env),
          sharedArtifact(m.id, env).catch(() => null),
        ])
        return managedEntry(m, footprint, env, share)
      }),
    )
  ).filter((entry) => filter.shared === undefined || Boolean(entry.shared) === filter.shared)
  entries.sort((a, b) => {
    if (a.pinned !== b.pinned) return a.pinned ? -1 : 1
    const byUpdated = b.updated.localeCompare(a.updated)
    return byUpdated !== 0 ? byUpdated : a.id.localeCompare(b.id)
  })
  return { artifacts: entries, broken }
}

/** 管理元信息更新：按类型严格校验后复用 setArtifactMeta 原子写入。 */
export async function updateManagedArtifactMeta(
  body: Record<string, unknown>,
  env: NodeJS.ProcessEnv = process.env,
): Promise<ManagedArtifactEntry> {
  const id = typeof body.id === 'string' ? body.id.trim() : ''
  if (!id) throw new ArtifactError('bad_request', 'id is required')
  const title = optionalString(body, 'title')
  const description = optionalString(body, 'description')
  const icon = optionalString(body, 'icon')
  const folder = optionalString(body, 'folder')
  const pinned = optionalBoolean(body, 'pinned')
  const archived = optionalBoolean(body, 'archived')
  const patch: ArtifactMetaPatch = {
    ...(title !== undefined ? { title } : {}),
    ...(description !== undefined ? { description } : {}),
    ...(icon !== undefined ? { icon } : {}),
    ...(folder !== undefined ? { folder } : {}),
    ...(pinned !== undefined ? { pinned } : {}),
    ...(archived !== undefined ? { archived } : {}),
  }
  const meta = await setArtifactMeta(id, patch, env)
  return managedEntry(meta, await artifactStorageFootprint(meta.id, env), env)
}

/** 复制制品：读取最新版本页面与全部辅助文件，复用 publishArtifact 生成副本。 */
export async function duplicateManagedArtifact(
  idInput: string,
  env: NodeJS.ProcessEnv = process.env,
  options: { ownerUserId?: string; agent?: string } = {},
): Promise<{ id: string; title: string; url: string; meta: ArtifactMeta }> {
  const meta = await readArtifactMeta(idInput, env)
  const latest = meta.versions[meta.versions.length - 1]
  if (!latest) throw new ArtifactError('not_found', `artifact ${meta.id} has no versions`)
  const title = `${Array.from(meta.title).slice(0, MAX_COPY_TITLE).join('')} (copy)`
  const page = await openArtifactFile(meta.id, latest.n, undefined, env)
  const pageBytes = await readStreamBytes(page.stream)
  const files: Record<string, { base64: string }> = {}
  for (const f of latest.files ?? []) {
    if (!f.path) continue
    const file = await openArtifactFile(meta.id, latest.n, f.path, env)
    const bytes = await readStreamBytes(file.stream)
    files[f.path] = { base64: bytes.toString('base64') }
  }
  const created = await publishArtifact(
    {
      html: pageBytes.toString('utf8'),
      title,
      description: meta.description ?? '',
      ...(meta.icon ? { icon: meta.icon } : {}),
      capabilities: latest.capabilities,
      ...(latest.contract ? { contract: latest.contract } : {}),
      ...(Object.keys(files).length > 0 ? { files } : {}),
      label: 'duplicate',
    },
    {
      agent: options.agent ?? 'magpie-artifacts',
      ...(options.ownerUserId ? { userId: options.ownerUserId } : {}),
    },
    env,
  )
  const dupMeta = await setArtifactMeta(
    created.meta.id,
    {
      title,
      ...(meta.description ? { description: meta.description } : {}),
      ...(meta.icon ? { icon: meta.icon } : {}),
      ...(meta.folder ? { folder: meta.folder } : {}),
      ...(meta.archived ? { archived: true } : {}),
    },
    env,
  )
  const url = artifactPageUrl(dupMeta.id, 0, env)
  return { id: dupMeta.id, title: dupMeta.title, url, meta: dupMeta }
}

/** 清空制品的数据库文档或上传资产，返回清理条数与清理后的占用。 */
export async function clearManagedArtifactStorage(
  idInput: string,
  what: string,
  env: NodeJS.ProcessEnv = process.env,
): Promise<{ cleared: number; stats: ArtifactStorageFootprint }> {
  if (what !== 'db' && what !== 'assets') {
    throw new ArtifactError('bad_request', 'what must be db or assets')
  }
  const meta = await readArtifactMeta(idInput, env)
  let cleared = 0
  if (what === 'db') {
    for (const doc of await dumpArtifactDocs(meta.id, env)) {
      await artifactData(meta.id, 'delete', { path: doc.path }, env, {
        skipCapabilityCheck: true,
        folder: artifactFolder(meta.id),
        channel: meta.id,
      })
      cleared++
    }
  } else {
    const listed = await listArtifactAssets(meta.id)
    for (const asset of listed.assets) {
      const out = await deleteArtifactAsset(meta.id, asset.id)
      if (out.deleted) cleared++
    }
  }
  return { cleared, stats: await artifactStorageFootprint(meta.id, env) }
}

/**
 * 用户态对象级归属闸（2026-12-27 产物统一 P3）。
 * 非本人、历史无主、ID 非法一律抛 `not_found`，对外与「不存在」不可分辨。
 */
export async function assertArtifactOwnedBy(
  idInput: string,
  userId: string,
  env: NodeJS.ProcessEnv = process.env,
): Promise<ArtifactMeta> {
  const uid = String(userId ?? '').trim()
  if (!uid) throw new ArtifactError('not_found', `no artifact ${JSON.stringify(idInput)}`)
  const meta = await readArtifactMeta(idInput, env)
  if (artifactOwnerUserId(meta) !== uid) {
    throw new ArtifactError('not_found', `no artifact ${JSON.stringify(idInput)}`)
  }
  return meta
}

/** 用户态列表：只返回 ownerUserId 严格等于当前用户的行；无主/他人不出现。 */
export async function listUserManagedArtifacts(
  userId: string,
  env: NodeJS.ProcessEnv = process.env,
  filter: Omit<ManagedArtifactListFilter, 'ownerUserId'> = {},
): Promise<{
  artifacts: ManagedArtifactEntry[]
  broken: Array<{ folder: string; error: string }>
}> {
  const uid = String(userId ?? '').trim()
  if (!uid) return { artifacts: [], broken: [] }
  return listManagedArtifacts(env, { ...filter, ownerUserId: uid })
}

export async function updateUserManagedArtifactMeta(
  userId: string,
  body: Record<string, unknown>,
  env: NodeJS.ProcessEnv = process.env,
): Promise<ManagedArtifactEntry> {
  const id = typeof body.id === 'string' ? body.id.trim() : ''
  if (!id) throw new ArtifactError('bad_request', 'id is required')
  await assertArtifactOwnedBy(id, userId, env)
  return updateManagedArtifactMeta(body, env)
}

export async function duplicateUserManagedArtifact(
  userId: string,
  idInput: string,
  env: NodeJS.ProcessEnv = process.env,
): Promise<{ id: string; title: string; url: string; meta: ArtifactMeta }> {
  await assertArtifactOwnedBy(idInput, userId, env)
  return duplicateManagedArtifact(idInput, env, { ownerUserId: userId, agent: 'user-artifact' })
}

export async function clearUserManagedArtifactStorage(
  userId: string,
  idInput: string,
  what: string,
  env: NodeJS.ProcessEnv = process.env,
): Promise<{ cleared: number; stats: ArtifactStorageFootprint }> {
  await assertArtifactOwnedBy(idInput, userId, env)
  return clearManagedArtifactStorage(idInput, what, env)
}

export async function createUserArtifactFromType(
  userId: string,
  typeID: string,
  title: string,
  description: string,
  env: NodeJS.ProcessEnv = process.env,
): Promise<Awaited<ReturnType<typeof createFromType>>> {
  if (!String(userId ?? '').trim()) throw new ArtifactError('not_found', 'unknown user')
  return createFromType(typeID, title, description, {
    agent: 'user-artifact',
    env,
    userId,
  })
}

export async function importUserSharedArtifact(
  userId: string,
  rawUrl: string,
  invite: string,
  env: NodeJS.ProcessEnv = process.env,
  fetchImpl: typeof fetch = fetch,
): Promise<{ meta: ArtifactMeta; version: number }> {
  if (!String(userId ?? '').trim()) throw new ArtifactError('not_found', 'unknown user')
  return importSharedArtifact(rawUrl, invite, 'user-artifact', env, fetchImpl, { userId })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
