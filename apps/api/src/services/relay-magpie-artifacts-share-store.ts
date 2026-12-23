/**
 * 分享副本存储（2026-12-23 第 380 批，对标 internal/artifact/share_data.go）。
 *
 * 上游把声明 db 的分享数据从第一份声明 db 的版本整体复制到站点自己的存储，
 * 之后访客读写只落在分享副本，不回写作者制品；分享的 server 状态同样在站点侧独立。
 * 本模块只在 <artifact>/share-store/<shareId>/ 下提供目录、首次种子复制与清理，
 * 数据与 server 读写仍复用 relay-magpie-artifacts.ts / relay-magpie-artifacts-server.ts 的
 * ArtifactDataStoreScope / ArtifactServerStoreScope，不另建第二套数据引擎。
 */
import { existsSync, promises as fs } from 'node:fs'
import { join } from 'node:path'
import { artifactFolder } from './relay-magpie-artifacts.js'
import type { ArtifactDataStoreScope } from './relay-magpie-artifacts.js'
import type { ArtifactServerStoreScope } from './relay-magpie-artifacts-server.js'

const SHARE_STORE_DIR = 'share-store'
const SHARE_STORE_ID_RE = /^[A-Za-z0-9_-]{16,86}$/
const EMPTY_DATA = JSON.stringify({ version: 1, rev: 0, collections: [], docs: {}, docMeta: {} })

export function shareStoreFolder(
  artifactId: string,
  shareId: string,
  env: NodeJS.ProcessEnv = process.env,
): string {
  if (!SHARE_STORE_ID_RE.test(shareId)) {
    throw new Error(`invalid share id ${JSON.stringify(shareId)}`)
  }
  return join(artifactFolder(artifactId, env), SHARE_STORE_DIR, shareId)
}

/** 首次声明 db 时把作者当前 data.json 复制成分享自己的数据；已有则不动。 */
export async function ensureSharedDataSeed(
  artifactId: string,
  shareId: string,
  env: NodeJS.ProcessEnv = process.env,
): Promise<boolean> {
  const folder = shareStoreFolder(artifactId, shareId, env)
  await fs.mkdir(folder, { recursive: true, mode: 0o700 })
  const dest = join(folder, 'data.json')
  if (existsSync(dest)) return false
  const src = join(artifactFolder(artifactId, env), 'data.json')
  if (existsSync(src)) await fs.copyFile(src, dest)
  else await fs.writeFile(dest, EMPTY_DATA, { encoding: 'utf8', mode: 0o600 })
  return true
}

export function shareDataStoreScope(
  artifactId: string,
  shareId: string,
  env: NodeJS.ProcessEnv = process.env,
): ArtifactDataStoreScope {
  return {
    folder: shareStoreFolder(artifactId, shareId, env),
    channel: `share:${shareId}`,
    skipCapabilityCheck: true,
  }
}

export function shareServerStoreScope(
  artifactId: string,
  shareId: string,
  env: NodeJS.ProcessEnv = process.env,
): ArtifactServerStoreScope {
  return {
    folder: shareStoreFolder(artifactId, shareId, env),
    channel: `share:${shareId}`,
  }
}

/** 取消分享时清理站点侧副本数据（上游：taking a share down ends its object's data）。 */
export async function removeShareStore(
  artifactId: string,
  shareId: string,
  env: NodeJS.ProcessEnv = process.env,
): Promise<void> {
  const folder = shareStoreFolder(artifactId, shareId, env)
  await fs.rm(folder, { recursive: true, force: true })
}
