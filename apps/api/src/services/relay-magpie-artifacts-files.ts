/**
 * Magpie Artifacts `files` 能力（2026-12-23 第 313 批）。
 *
 * - 发布时把 `{"files": {...}}` 绑定到一个固定文件夹并写进版本元数据 `filesDir`；
 * - 文件夹不能是磁盘根、用户主目录或主目录的上级，且必须真实存在；
 * - 服务端只按相对路径访问该文件夹，跳过符号链接与 `.git`，不越出根目录；
 * - list 每页最多 500 条带游标，read 最多 25 MiB 并带 revision，download/save 最多 512 MiB 且拒绝程序与脚本。
 */
import { createHash } from 'node:crypto'
import { constants as fsConstants, realpathSync, statSync } from 'node:fs'
import { lstat, open, readdir, realpath, stat } from 'node:fs/promises'
import { homedir } from 'node:os'
import { basename, dirname, isAbsolute, join, parse, resolve, sep } from 'node:path'

export class ArtifactFilesError extends Error {
  constructor(
    public code: string,
    message: string,
  ) {
    super(message)
    this.name = 'ArtifactFilesError'
  }
}

export const ARTIFACT_FILES_PAGE_MAX = 500
export const ARTIFACT_FILES_READ_MAX = 25 << 20
export const ARTIFACT_FILES_SAVE_MAX = 512 << 20
export const ARTIFACT_FILES_RATE_MAX = 600

const BLOCKED_EXTS = new Set([
  'exe',
  'com',
  'bat',
  'cmd',
  'msi',
  'msp',
  'scr',
  'pif',
  'ps1',
  'psm1',
  'vbs',
  'vbe',
  'wsf',
  'wsh',
  'sh',
  'bash',
  'zsh',
  'fish',
  'command',
  'app',
  'dmg',
  'pkg',
  'deb',
  'rpm',
  'apk',
  'ipa',
  'dll',
  'so',
  'dylib',
  'jar',
  'js',
  'mjs',
  'cjs',
  'jsx',
  'ts',
  'tsx',
  'py',
  'rb',
  'pl',
  'php',
  'lua',
])

function normForCompare(p: string): string {
  const n = resolve(p)
  return process.platform === 'win32' ? n.toLowerCase() : n
}

function isSameOrParent(parent: string, child: string): boolean {
  const a = normForCompare(parent)
  const b = normForCompare(child)
  return b === a || b.startsWith(a.endsWith(sep) ? a : a + sep)
}

export function validateArtifactFilesDir(raw: string): string {
  let real: string
  try {
    real = realpathSync.native(raw)
    if (!statSync(real).isDirectory()) {
      throw new ArtifactFilesError('bad_request', `files folder ${raw} isn't a folder`)
    }
  } catch (e) {
    if (e instanceof ArtifactFilesError) throw e
    throw new ArtifactFilesError('bad_request', `files folder ${raw} isn't there`)
  }
  let home = ''
  try {
    home = realpathSync.native(homedir())
  } catch {
    throw new ArtifactFilesError('bad_request', 'files needs a home folder to compare against')
  }
  if (!home) {
    throw new ArtifactFilesError('bad_request', 'files needs a home folder to compare against')
  }
  if (normForCompare(real) === normForCompare(parse(real).root)) {
    throw new ArtifactFilesError('bad_request', 'files cannot read a disk root')
  }
  if (isSameOrParent(real, home)) {
    throw new ArtifactFilesError(
      'bad_request',
      'files cannot read the home folder or one holding it',
    )
  }
  return real
}

export function resolveArtifactFilesDir(
  config: Record<string, unknown>,
  callerDir: string | undefined,
  prevDir: string | undefined,
): string {
  const rawProject = config.project
  let candidate = ''
  if (rawProject !== undefined) {
    if (typeof rawProject !== 'string' || !rawProject.trim()) {
      throw new ArtifactFilesError('bad_request', 'files.project must be a folder path')
    }
    if (isAbsolute(rawProject)) {
      return validateArtifactFilesDir(rawProject)
    }
    candidate = callerDir || prevDir || ''
  } else {
    candidate = callerDir || prevDir || ''
  }
  if (!candidate) {
    throw new ArtifactFilesError(
      'bad_request',
      'files needs a folder: publish with an absolute x-magpie-cwd or {"files":{"project":"/abs"}}',
    )
  }
  return validateArtifactFilesDir(candidate)
}

function parseRelPath(raw: unknown, what = 'path'): string[] {
  if (typeof raw !== 'string' || raw.length > 4096) {
    throw new ArtifactFilesError('bad_request', `${what} is a path string`)
  }
  if (raw === '') return []
  if (raw.includes('\0') || raw.includes('\\') || raw.startsWith('/')) {
    throw new ArtifactFilesError('bad_request', `${what} must be a relative path inside the folder`)
  }
  const parts = raw.split('/')
  for (const part of parts) {
    if (!part || part === '.' || part === '..' || part.includes(':')) {
      throw new ArtifactFilesError('bad_request', `${what} must stay inside the folder`)
    }
  }
  return parts
}

function ensureInside(root: string, target: string): void {
  if (!isSameOrParent(root, target)) {
    throw new ArtifactFilesError('bad_request', 'path leaves the files folder')
  }
}

function fullPathOf(root: string, parts: string[]): string {
  const full = parts.length ? join(root, ...parts) : root
  ensureInside(root, full)
  return full
}

const NOFOLLOW = fsConstants.O_NOFOLLOW ?? 0

async function openRegularFile(
  root: string,
  parts: string[],
): Promise<{ fh: Awaited<ReturnType<typeof open>>; full: string; size: number; mtimeMs: number }> {
  if (parts.length === 0) throw new ArtifactFilesError('bad_request', 'a file path is required')
  const full = fullPathOf(root, parts)
  const parentReal = await realpath(dirname(full))
  ensureInside(root, parentReal)
  const lst = await lstat(full).catch(() => null)
  if (!lst || lst.isSymbolicLink() || !lst.isFile()) {
    throw new ArtifactFilesError('not_found', `no file ${parts.join('/')}`)
  }
  const fh = await open(full, fsConstants.O_RDONLY | NOFOLLOW)
  try {
    const st = await fh.stat()
    if (!st.isFile()) throw new ArtifactFilesError('not_found', `no file ${parts.join('/')}`)
    return { fh, full, size: st.size, mtimeMs: st.mtimeMs }
  } catch (e) {
    await fh.close().catch(() => {})
    throw e
  }
}

function revisionOf(size: number, mtimeMs: number): string {
  return createHash('sha256').update(`${size}:${mtimeMs}`).digest('hex').slice(0, 24)
}

function blockedForDownload(name: string): boolean {
  const dot = name.lastIndexOf('.')
  if (dot <= 0) return false
  return BLOCKED_EXTS.has(name.slice(dot + 1).toLowerCase())
}

async function listPage(
  root: string,
  relParts: string[],
  recursive: boolean,
  cursor: string,
): Promise<{
  entries: Array<{ path: string; isDirectory: boolean; size: number }>
  cursor?: string
}> {
  const startAbs = fullPathOf(root, relParts)
  const startReal = await realpath(startAbs)
  ensureInside(root, startReal)
  const st = await stat(startAbs).catch(() => null)
  if (!st || !st.isDirectory()) {
    throw new ArtifactFilesError('not_found', `no folder ${relParts.join('/') || '(top)'}`)
  }
  const out: Array<{ path: string; isDirectory: boolean; size: number }> = []
  let more = false
  const prefixBase = relParts.join('/')

  const pushEntry = (relPath: string, isDirectory: boolean): boolean => {
    if (cursor && relPath <= cursor) return true
    if (out.length >= ARTIFACT_FILES_PAGE_MAX) {
      more = true
      return false
    }
    out.push({ path: relPath, isDirectory, size: 0 })
    return true
  }

  if (!recursive) {
    const dirs = await readdir(startAbs, { withFileTypes: true })
    dirs.sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0))
    for (const d of dirs) {
      if (d.name === '.git') continue
      const relPath = prefixBase ? `${prefixBase}/${d.name}` : d.name
      if (cursor && relPath <= cursor) continue
      let one
      try {
        one = await lstat(join(startAbs, d.name))
      } catch {
        continue
      }
      if (one.isSymbolicLink()) continue
      if (one.isDirectory()) {
        if (!pushEntry(relPath, true)) break
      } else if (one.isFile()) {
        if (out.length >= ARTIFACT_FILES_PAGE_MAX) {
          more = true
          break
        }
        out.push({ path: relPath, isDirectory: false, size: one.size })
      }
    }
  } else {
    type Frame = { abs: string; rel: string; names?: string[]; index?: number }
    const stack: Frame[] = [{ abs: startAbs, rel: prefixBase }]
    while (stack.length > 0 && !more) {
      const frame = stack[stack.length - 1]!
      if (!frame.names) {
        const dirs = await readdir(frame.abs, { withFileTypes: true })
        dirs.sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0))
        frame.names = dirs.map((d) => d.name)
        frame.index = 0
      }
      if (frame.index! >= frame.names.length) {
        stack.pop()
        continue
      }
      const name = frame.names[frame.index!++]
      if (!name || name === '.git') continue
      const relPath = frame.rel ? `${frame.rel}/${name}` : name
      let one
      try {
        one = await lstat(join(frame.abs, name))
      } catch {
        continue
      }
      if (one.isSymbolicLink()) continue
      if (one.isDirectory()) {
        if (!pushEntry(relPath, true)) break
        stack.push({ abs: join(frame.abs, name), rel: relPath })
      } else if (one.isFile()) {
        if (cursor && relPath <= cursor) continue
        if (out.length >= ARTIFACT_FILES_PAGE_MAX) {
          more = true
          break
        }
        out.push({ path: relPath, isDirectory: false, size: one.size })
      }
    }
  }
  if (out.length > 0 && more) return { entries: out, cursor: out[out.length - 1]!.path }
  return { entries: out }
}

export interface ArtifactFilesResult {
  list?: { entries: Array<{ path: string; isDirectory: boolean; size: number }>; cursor?: string }
  read?: { bytes: Buffer; size: number; revision: string }
  info?: { name: string; size: number; revision: string }
  file?: { filePath: string; name: string; size: number; revision: string }
}

export async function runArtifactFilesOp(
  root: string,
  body: Record<string, unknown>,
): Promise<ArtifactFilesResult> {
  const op = typeof body.op === 'string' ? body.op : ''
  if (op === 'list') {
    const parts = parseRelPath(body.path === undefined ? '' : body.path)
    const recursive = body.recursive === true
    const cursor = typeof body.cursor === 'string' ? body.cursor : ''
    if (cursor.length > 4096) throw new ArtifactFilesError('bad_request', 'cursor is too long')
    return { list: await listPage(root, parts, recursive, cursor) }
  }
  if (op === 'read') {
    const parts = parseRelPath(body.path)
    const offsetRaw = body.offset === undefined ? 0 : body.offset
    const lengthRaw = body.length === undefined ? undefined : body.length
    if (
      typeof offsetRaw !== 'number' ||
      !Number.isInteger(offsetRaw) ||
      offsetRaw < 0 ||
      offsetRaw > Number.MAX_SAFE_INTEGER
    ) {
      throw new ArtifactFilesError('bad_request', 'offset is a whole number')
    }
    if (
      lengthRaw !== undefined &&
      (typeof lengthRaw !== 'number' ||
        !Number.isInteger(lengthRaw) ||
        lengthRaw < 0 ||
        lengthRaw > ARTIFACT_FILES_READ_MAX)
    ) {
      throw new ArtifactFilesError('bad_request', 'length is a whole number within 25 MiB')
    }
    const opened = await openRegularFile(root, parts)
    try {
      if (opened.size > ARTIFACT_FILES_READ_MAX) {
        throw new ArtifactFilesError('too_large', 'a read is at most 25 MiB; download larger files')
      }
      const offset = Math.min(offsetRaw, opened.size)
      const want =
        lengthRaw === undefined ? opened.size - offset : Math.min(lengthRaw, opened.size - offset)
      const buf = Buffer.alloc(want)
      let got = 0
      while (got < want) {
        const r = await opened.fh.read(buf, got, want - got, offset + got)
        if (r.bytesRead === 0) break
        got += r.bytesRead
      }
      return {
        read: {
          bytes: buf.subarray(0, got),
          size: opened.size,
          revision: revisionOf(opened.size, opened.mtimeMs),
        },
      }
    } finally {
      await opened.fh.close().catch(() => {})
    }
  }
  if (op === 'download' || op === 'save') {
    const parts = parseRelPath(body.path)
    const opened = await openRegularFile(root, parts)
    await opened.fh.close().catch(() => {})
    const name = basename(opened.full)
    if (blockedForDownload(name)) {
      throw new ArtifactFilesError('bad_request', 'programs and scripts are not downloaded')
    }
    if (opened.size > ARTIFACT_FILES_SAVE_MAX) {
      throw new ArtifactFilesError('too_large', 'a download is at most 512 MiB')
    }
    const revision = revisionOf(opened.size, opened.mtimeMs)
    if (op === 'download') return { info: { name, size: opened.size, revision } }
    if (typeof body.revision !== 'string' || body.revision !== revision) {
      throw new ArtifactFilesError('changed', 'the file changed since the viewer confirmed it')
    }
    return { file: { filePath: opened.full, name, size: opened.size, revision } }
  }
  throw new ArtifactFilesError(
    'bad_request',
    `${JSON.stringify(op)} isn't list, read, download or save`,
  )
}

const rateBuckets = new Map<string, number[]>()

export function checkArtifactFilesRate(id: string, now = Date.now()): void {
  const cutoff = now - 60_000
  const list = (rateBuckets.get(id) ?? []).filter((t) => t > cutoff)
  if (list.length >= ARTIFACT_FILES_RATE_MAX) {
    rateBuckets.set(id, list)
    throw new ArtifactFilesError('rate_limited', 'files calls are limited to 600 a minute')
  }
  list.push(now)
  rateBuckets.set(id, list)
}
