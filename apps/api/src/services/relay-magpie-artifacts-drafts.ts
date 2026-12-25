/**
 * Magpie Artifacts 评论代理草稿存储（2026-12-25 第 539 批）。
 *
 * 对标上游 internal/artifact/drafts.go 的「代理改稿先审后用」语义，本仓独立实现：
 * - 每次把线程发给代理前，把当前最新版本复制到 `.drafts/<threadId>/`，代理只改这份草稿；
 * - 草稿与基线版本逐文件比较，供 `changes` 抽屉显示差异与 `sum` 指纹；
 * - `use` 把草稿通过既有 publishArtifact 发布成新版本，`discard` 删除草稿目录；
 * - 所有草稿文件只允许位于制品目录内，拒绝符号链接与越界路径。
 */
import { createHash, randomBytes } from 'node:crypto'
import { promises as fs } from 'node:fs'
import { dirname, join } from 'node:path'
import {
  ArtifactError,
  artifactFolder,
  publishArtifact,
  readArtifactMeta,
  type ArtifactMeta,
  type ArtifactPublishInput,
  type ArtifactVersion,
} from './relay-magpie-artifacts.js'

const DRAFT_DIR_NAME = '.drafts'
const THREAD_ID_RE = /^[A-Za-z0-9_-]+$/

function cleanDraftThreadId(tid: string): string {
  if (!THREAD_ID_RE.test(tid)) throw new ArtifactError('bad_request', 'bad thread id')
  return tid
}

function cleanDraftPath(name: string): string {
  const clean = name.replace(/\\/g, '/').trim()
  const parts = clean.split('/')
  if (!clean || clean.startsWith('/') || parts.some((p) => !p || p === '.' || p === '..')) {
    throw new ArtifactError('bad_request', `bad draft path ${JSON.stringify(name)}`)
  }
  return clean
}

function draftRootOf(id: string, tid: string, env: NodeJS.ProcessEnv): string {
  return join(artifactFolder(id, env), DRAFT_DIR_NAME, cleanDraftThreadId(tid))
}

export function artifactDraftDir(
  id: string,
  tid: string,
  env: NodeJS.ProcessEnv = process.env,
): string {
  return draftRootOf(id, tid, env)
}

async function optionalRead(path: string): Promise<Buffer | null> {
  try {
    return await fs.readFile(path)
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code === 'ENOENT') return null
    throw e
  }
}

async function walkDraftFiles(dir: string, rel = ''): Promise<string[]> {
  let entries
  try {
    entries = await fs.readdir(dir, { withFileTypes: true })
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code === 'ENOENT') return []
    throw e
  }
  const out: string[] = []
  for (const entry of entries) {
    const childRel = rel ? `${rel}/${entry.name}` : entry.name
    if (entry.isSymbolicLink()) {
      throw new ArtifactError('bad_request', 'a draft cannot use symbolic links')
    }
    if (entry.isDirectory()) {
      out.push(...(await walkDraftFiles(join(dir, entry.name), childRel)))
    } else if (entry.isFile()) {
      out.push(childRel)
    }
  }
  return out.sort()
}

export async function listArtifactDraftFiles(
  id: string,
  tid: string,
  env: NodeJS.ProcessEnv = process.env,
): Promise<string[]> {
  return walkDraftFiles(draftRootOf(id, tid, env))
}

/** 把当前最新版本复制成线程草稿，返回基线版本号。 */
export async function stageArtifactDraft(
  id: string,
  tid: string,
  env: NodeJS.ProcessEnv = process.env,
): Promise<number> {
  const meta = await readArtifactMeta(id, env)
  const base = meta.versions[meta.versions.length - 1]
  if (!base) throw new ArtifactError('not_found', `artifact ${id} has no version to draft`)
  const folder = artifactFolder(id, env)
  const src = join(folder, `v${base.n}`)
  const root = draftRootOf(id, tid, env)
  const parent = dirname(root)
  const tmp = join(
    parent,
    `.${cleanDraftThreadId(tid)}.${process.pid}.${randomBytes(4).toString('hex')}.tmp`,
  )
  await fs.mkdir(parent, { recursive: true, mode: 0o700 })
  await fs.rm(tmp, { recursive: true, force: true })
  await fs.mkdir(tmp, { recursive: true, mode: 0o700 })
  try {
    const names = ['index.html', ...(base.files ?? []).map((f) => cleanDraftPath(f.path))]
    for (const name of new Set(names)) {
      const dst = join(tmp, ...name.split('/'))
      await fs.mkdir(dirname(dst), { recursive: true, mode: 0o700 })
      await fs.copyFile(join(src, ...name.split('/')), dst)
    }
    await fs.rm(root, { recursive: true, force: true })
    await fs.rename(tmp, root)
  } catch (e) {
    await fs.rm(tmp, { recursive: true, force: true }).catch(() => {})
    throw e
  }
  return base.n
}

export async function removeArtifactDraft(
  id: string,
  tid: string,
  env: NodeJS.ProcessEnv = process.env,
): Promise<void> {
  await fs.rm(draftRootOf(id, tid, env), { recursive: true, force: true })
}

function baseFileNames(version: ArtifactVersion): string[] {
  return ['index.html', ...(version.files ?? []).map((f) => cleanDraftPath(f.path))]
}

/** 草稿相对基线版本有变化的文件名（index.html 排最前）。 */
export async function artifactDraftChangedNames(
  id: string,
  tid: string,
  baseVersion: number,
  env: NodeJS.ProcessEnv = process.env,
): Promise<string[]> {
  const meta = await readArtifactMeta(id, env)
  const base = meta.versions.find((v) => v.n === baseVersion)
  if (!base) throw new ArtifactError('not_found', `artifact ${id} has no version ${baseVersion}`)
  const folder = artifactFolder(id, env)
  const root = draftRootOf(id, tid, env)
  const draftNames = await walkDraftFiles(root)
  const names = new Set<string>([...baseFileNames(base), ...draftNames])
  const changed: string[] = []
  for (const name of names) {
    const clean = cleanDraftPath(name)
    const was = await optionalRead(join(folder, `v${baseVersion}`, ...clean.split('/')))
    const now = await optionalRead(join(root, ...clean.split('/')))
    if (was === null && now === null) continue
    if (was === null || now === null || !was.equals(now)) changed.push(clean)
  }
  return changed.sort((a, b) => {
    if (a === 'index.html') return -1
    if (b === 'index.html') return 1
    return a.localeCompare(b)
  })
}

export async function artifactDraftHasChanges(
  id: string,
  tid: string,
  baseVersion: number,
  env: NodeJS.ProcessEnv = process.env,
): Promise<boolean> {
  return (await artifactDraftChangedNames(id, tid, baseVersion, env)).length > 0
}

/** 草稿指纹：供 changes 返回、use/discard 核对草稿在审阅期间没有被换掉。 */
export async function artifactDraftFingerprint(
  id: string,
  tid: string,
  baseVersion: number,
  env: NodeJS.ProcessEnv = process.env,
): Promise<string> {
  const root = draftRootOf(id, tid, env)
  const files = await walkDraftFiles(root)
  const hash = createHash('sha256')
  hash.update(`base:${baseVersion}\n`)
  for (const name of files) {
    const buf = await fs.readFile(join(root, ...name.split('/')))
    const fileHash = createHash('sha256').update(buf).digest('hex')
    hash.update(`${name}\0${buf.length}\0${fileHash}\n`)
  }
  return hash.digest('hex')
}

export interface DraftSource {
  had: boolean
  bin: boolean
  text: string
}

/** 读取草稿文件文本（与 shell-api 的 readVersionSource 返回同形）。 */
export async function readArtifactDraftSource(
  id: string,
  tid: string,
  name: string,
  maxBytes: number,
  env: NodeJS.ProcessEnv = process.env,
): Promise<DraftSource> {
  const clean = cleanDraftPath(name)
  const path = join(draftRootOf(id, tid, env), ...clean.split('/'))
  let st
  try {
    st = await fs.lstat(path)
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code === 'ENOENT') {
      return { had: false, bin: false, text: '' }
    }
    throw e
  }
  if (st.isSymbolicLink())
    throw new ArtifactError('bad_request', 'a draft cannot use symbolic links')
  if (!st.isFile()) return { had: false, bin: false, text: '' }
  if (st.size > maxBytes) return { had: true, bin: true, text: '' }
  const buf = await fs.readFile(path)
  if (buf.includes(0)) return { had: true, bin: true, text: '' }
  try {
    return {
      had: true,
      bin: false,
      text: new TextDecoder('utf-8', { fatal: true }).decode(buf),
    }
  } catch {
    return { had: true, bin: true, text: '' }
  }
}

export interface PublishDraftOptions {
  baseVersion: number
  agent?: string
  label?: string
}

function publisherAgentOf(agent: string | undefined): string | undefined {
  if (!agent) return undefined
  return agent === 'claude' ? 'claude-cli' : agent
}

/** 把草稿按基线版本乐观锁发布成新版本（复用既有 publishArtifact）。 */
export async function publishArtifactDraft(
  id: string,
  tid: string,
  opts: PublishDraftOptions,
  env: NodeJS.ProcessEnv = process.env,
): Promise<{ meta: ArtifactMeta; version: ArtifactVersion; html: string }> {
  const meta = await readArtifactMeta(id, env)
  const base = meta.versions.find((v) => v.n === opts.baseVersion)
  if (!base) {
    throw new ArtifactError(
      'conflict',
      `artifact ${id} has no version ${opts.baseVersion} to publish the draft on`,
    )
  }
  const latest = meta.versions[meta.versions.length - 1]?.n ?? 0
  if (latest !== base.n) {
    throw new ArtifactError(
      'conflict',
      `artifact ${id} is already at version ${latest}: the page changed since this draft`,
    )
  }
  const root = draftRootOf(id, tid, env)
  const draftFiles = await walkDraftFiles(root)
  if (!draftFiles.includes('index.html')) {
    throw new ArtifactError('bad_request', 'the draft has no index.html to publish')
  }
  const html = (await fs.readFile(join(root, 'index.html'))).toString('utf8')
  const files: Record<string, string | null> = {}
  const draftSet = new Set(draftFiles)
  for (const name of baseFileNames(base)) {
    if (name !== 'index.html' && !draftSet.has(name)) files[name] = null
  }
  for (const name of draftFiles) {
    if (name === 'index.html') continue
    files[name] = join(root, ...name.split('/'))
  }
  const input: ArtifactPublishInput = {
    id,
    html,
    version: opts.baseVersion,
    files,
    ...(opts.label ? { label: opts.label } : {}),
  }
  const agent = publisherAgentOf(opts.agent)
  return publishArtifact(input, agent ? { agent } : {}, env)
}

export function artifactDraftLabel(thread: {
  label?: string
  comments?: Array<{ text?: string; agent?: string }>
}): string {
  const asked = [...(thread.comments ?? [])].reverse().find((c) => !c.agent && c.text)
  const raw = thread.label || asked?.text || 'Agent change'
  const line = raw.replace(/\s+/g, ' ').trim()
  const chars = [...line]
  return chars.length > 60 ? `${chars.slice(0, 59).join('')}…` : line
}
