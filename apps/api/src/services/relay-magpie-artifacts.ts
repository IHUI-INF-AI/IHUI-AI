// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * Magpie Artifacts 核心存储与数据面（2026-12-23 第 301 批，对标 internal/artifact/store.go、db.go）。
 *
 * 每个产物一个目录：<config>/artifacts/<26位base32 id>/meta.json、v<N>/、data.json。
 * 版本目录写入后不再修改；更新时上一版文件硬链接（失败回落复制）带入新版本，便于按版本回看。
 * 单进程串行 + `.lock` 文件锁 + 临时文件 rename 原子落盘；默认目录可用 RELAY_MAGPIE_ARTIFACTS_DIR 覆盖。
 */
import { createHash, randomBytes } from 'node:crypto'
import {
  constants as fsConstants,
  createReadStream,
  existsSync,
  lstatSync,
  mkdirSync,
  promises as fs,
  realpathSync,
} from 'node:fs'
import { homedir, tmpdir } from 'node:os'
import { basename, dirname, extname, isAbsolute, join, relative, resolve, sep } from 'node:path'
import { TextDecoder } from 'node:util'
import { fileURLToPath } from 'node:url'
import { ensureStaticHtmlControlsStyleTag } from '@ihui/shared/design/static-html-controls'
import { ensureIhuiStaticFontsStyleTag, IHUI_STATIC_FONT_STACK } from '@ihui/shared/design/static-html-fonts'
import { libraryConfigPath } from './relay-library-paths.js'
import { ArtifactFilesError, resolveArtifactFilesDir } from './relay-magpie-artifacts-files.js'
import { normalizeArtifactMcpManifest } from './relay-magpie-artifacts-mcp-manifest.js'
import { validateEndpointsCapability } from './relay-magpie-artifacts-endpoints-config.js'
import { validateServerCapability } from './relay-magpie-artifacts-server-config.js'
import {
  compileArtifactDbRuleSet,
  parseArtifactDbConfig,
  type ArtifactDbViewer,
} from './relay-magpie-artifacts-db-rules.js'
import {
  emitArtifactDeleted,
  emitArtifactPaths,
  emitArtifactVersion,
} from './relay-magpie-artifacts-events.js'
import { validateCallConfig } from './relay-magpie-artifacts-call-config.js'
import { validateDesktopConfig } from './relay-magpie-artifacts-desktop.js'
import {
  acquireFileLock as acquireSharedFileLock,
  FileLockError,
} from './relay-magpie-file-lock.js'
import {
  ARTIFACT_SCRIPT_MAX_SOURCE,
  isTextScriptBuffer,
  wrapStandaloneReactArtifact,
} from './relay-magpie-artifacts-jsx.js'

export const ARTIFACT_ID_BYTES = 16
export const ARTIFACT_ID_LEN = 26
export const ARTIFACT_ID_RE = /^[a-z2-7]{26}$/
export const ARTIFACT_MAX_PAGE = 16 << 20
export const ARTIFACT_MAX_FILE = 512 << 20
export const ARTIFACT_MAX_VERSION = 1 << 30
export const ARTIFACT_MAX_FILES = 255
export const ARTIFACT_MAX_TITLE = 200
export const ARTIFACT_MAX_DESCRIPTION = 1000
export const ARTIFACT_MAX_LABEL = 60
export const ARTIFACT_MAX_ICON = 32
export const ARTIFACT_MAX_FOLDER = 60
export const ARTIFACT_MAX_SESSION_CONTEXT = 8192
export const ARTIFACT_PAGE_PATH = '/a/'

export const ARTIFACT_DEVICE_CAPABILITIES = [
  'camera',
  'microphone',
  'geolocation',
  'midi',
  'motion',
  'screenshare',
  'speech',
] as const

export const ARTIFACT_CAPABILITIES = [
  'db',
  'user',
  'artifact',
  'self',
  'assets',
  'sample',
  'comments',
  'downloads',
  'tts',
  'dictation',
  'mcp',
  'files',
  'room',
  'network',
  'paste',
  'permissions',
  'embed',
  'reads',
  'trace',
  'endpoints',
  'server',
  'session',
  'call',
  'desktop',
  'ui',
  'notifications',
  ...ARTIFACT_DEVICE_CAPABILITIES,
] as const

interface ArtifactFileEntry {
  path: string
  size: number
}

export interface ArtifactVersion {
  n: number
  time: string
  label?: string
  agent?: string
  cwd?: string
  files: ArtifactFileEntry[]
  capabilities?: Record<string, Record<string, unknown>>
  contract?: string
  filesDir?: string
}

export interface ArtifactMeta {
  id: string
  title: string
  description?: string
  icon?: string
  sessionContext?: string
  pinned?: boolean
  folder?: string
  archived?: boolean
  /**
   * 归属用户 id（2026-12-27 产物统一 P2）。缺省/空串表示历史无主或系统归属：
   * 仅管理员可见可改，普通用户列表/详情/写操作一律不可见（按不存在处理）。
   */
  ownerUserId?: string
  created: string
  updated: string
  versions: ArtifactVersion[]
}

export interface ArtifactPublishFile {
  from?: string
  text?: string
  base64?: string
  artifact?: string
  path?: string
  version?: number
  remove?: boolean
  ifMatch?: string | null
  contentType?: string
}

export interface ArtifactFileEdit {
  path?: string
  oldStr: string
  newStr: string
  replaceAll?: boolean
}

export interface ArtifactPublishInput {
  filePath?: string
  html?: string
  title?: string
  description?: string
  id?: string
  files?: Record<string, ArtifactPublishFile | string | null>
  capabilities?: Record<string, unknown>
  contract?: string
  label?: string
  version?: number
  icon?: string
  sessionContext?: string
  pinned?: boolean
  edits?: ArtifactFileEdit[]
  /** 页面自发布：按路径给出期望的最新版 sha256（null 表示文件应不存在）。 */
  ifMatch?: Record<string, string | null>
  force?: boolean
  overwriteUnread?: boolean
}

export interface ArtifactMetaPatch {
  title?: string
  description?: string
  icon?: string
  sessionContext?: string
  pinned?: boolean
  folder?: string
  archived?: boolean
}

export interface ArtifactCaller {
  dir?: string
  agent?: string
  /** 服务端可信当前用户 id（只允许由鉴权层注入，绝不从请求体/模型参数读取）。 */
  userId?: string
}

function callerOwnerId(caller: ArtifactCaller | undefined): string | undefined {
  const id = String(caller?.userId ?? '').trim()
  return id || undefined
}

function assertCallerMayWriteMeta(meta: ArtifactMeta, caller: ArtifactCaller | undefined): void {
  const userId = callerOwnerId(caller)
  if (!userId) return // 旧内部/管理员路径不携带 userId，保持原行为
  const owner = String(meta.ownerUserId ?? '').trim()
  // 非本人或历史无主：普通用户按不存在处理，防枚举与跨用户覆盖。
  if (!owner || owner !== userId) throw artifactNotFound(meta.id)
}

export interface ArtifactReadResult {
  artifact: ArtifactMeta
  version: ArtifactVersion
  html?: string
  fileBase64?: string
  fileSize?: number
  filePath?: string
  dataCount: number
}

export interface ArtifactDataFilter {
  field: string
  op: string
  value?: unknown
}

export interface ArtifactDataOp {
  op: string
  path: string
  data?: Record<string, unknown>
  if_version?: number
}

export interface ArtifactDataReadCheck {
  path: string
  exists?: boolean
  version?: number
}

interface ArtifactDocMeta {
  version: number
  updated: number
  leaseHolder?: string
  leaseUntil?: number
}

interface ArtifactDataFile {
  version: number
  rev: number
  collections: string[]
  docs: Record<string, Record<string, unknown>>
  docMeta?: Record<string, ArtifactDocMeta>
}

let artifactChain: Promise<unknown> = Promise.resolve()
let tmpSeq = 0

export class ArtifactError extends Error {
  code: string
  extra?: Record<string, unknown>
  constructor(code: string, message: string, extra?: Record<string, unknown>) {
    super(message)
    this.name = 'ArtifactError'
    this.code = code
    if (extra) this.extra = extra
  }
}

export function artifactNotFound(id: string): ArtifactError {
  return new ArtifactError('not_found', `no artifact ${JSON.stringify(id)}`)
}

export function artifactsDir(env: NodeJS.ProcessEnv = process.env): string {
  const override = String(env.RELAY_MAGPIE_ARTIFACTS_DIR ?? '').trim()
  if (override) return resolve(override)
  return join(dirname(libraryConfigPath()), 'artifacts')
}

export function artifactFolder(id: string, env: NodeJS.ProcessEnv = process.env): string {
  if (!ARTIFACT_ID_RE.test(id)) throw artifactNotFound(id)
  return join(artifactsDir(env), id)
}

export function newArtifactId(): string {
  const bytes = randomBytes(ARTIFACT_ID_BYTES)
  // base32 lower no padding，26 位。
  const alphabet = 'abcdefghijklmnopqrstuvwxyz234567'
  let bits = 0
  let value = 0
  let out = ''
  for (const b of bytes) {
    value = (value << 8) | b
    bits += 8
    while (bits >= 5) {
      out += alphabet[(value >>> (bits - 5)) & 31]
      bits -= 5
    }
  }
  if (bits > 0) out += alphabet[(value << (5 - bits)) & 31]
  return out.slice(0, ARTIFACT_ID_LEN)
}

export function parseArtifactRef(input: string): { id: string; version: number } | null {
  const s = input.trim()
  if (!s) return null
  const m = /(?:^|\/a\/)([a-z2-7]{26})(?:@(\d+))?(?:\/|$)/.exec(s)
  if (!m) return null
  const id = m[1]!
  let version = 0
  if (m[2]) {
    const n = Number(m[2])
    if (!Number.isInteger(n) || n < 1) return null
    version = n
  }
  return { id, version }
}

/** 支持文件路径清洗：相对、无 ..、无反斜杠/盘符、不得占用 index.html 与 _api 前缀。 */
export function cleanArtifactPath(raw: string): string {
  const p = raw.trim()
  if (!p) throw new ArtifactError('bad_path', 'a supporting file needs a path')
  if (p.includes('\\') || p.includes('\0')) {
    throw new ArtifactError('bad_path', `file path ${JSON.stringify(raw)} must use forward slashes`)
  }
  if (p.startsWith('/') || /^[a-zA-Z]:/.test(p)) {
    throw new ArtifactError(
      'bad_path',
      `file path ${JSON.stringify(raw)} must be relative to the page`,
    )
  }
  const parts: string[] = []
  for (const seg of p.split('/')) {
    if (!seg || seg === '.') continue
    if (seg === '..')
      throw new ArtifactError(
        'bad_path',
        `file path ${JSON.stringify(raw)} must not climb out with ..`,
      )
    parts.push(seg)
  }
  const clean = parts.join('/')
  if (!clean) throw new ArtifactError('bad_path', `file path ${JSON.stringify(raw)} is empty`)
  if (clean === 'index.html') {
    throw new ArtifactError(
      'bad_path',
      'index.html is the page itself: pass it as html or file_path',
    )
  }
  if (clean === '_api' || clean.startsWith('_api/')) {
    throw new ArtifactError(
      'bad_path',
      `file path ${JSON.stringify(raw)} uses _api, which is reserved`,
    )
  }
  if (clean.length > 512)
    throw new ArtifactError('bad_path', 'file path is too long (max 512 characters)')
  return clean
}

function spellLocalPath(filePath: string): string {
  let raw = filePath.trim()
  if (!raw) throw new ArtifactError('bad_file', 'an empty file path was given')
  if (raw.startsWith('file://')) {
    try {
      raw = fileURLToPath(raw)
    } catch {
      throw new ArtifactError(
        'bad_file',
        `file path ${JSON.stringify(filePath)} isn't a valid file URL`,
      )
    }
  } else if (raw === '~' || raw.startsWith('~/') || raw.startsWith('~\\')) {
    raw = join(homedir(), raw.slice(1))
  }
  return raw
}

export function resolveArtifactLocalPath(filePath: string, baseDir?: string): string {
  let raw = spellLocalPath(filePath)
  if (!isAbsolute(raw)) {
    if (!baseDir) {
      throw new ArtifactError(
        'bad_file',
        `file path ${JSON.stringify(filePath)} is relative, and this request didn't say which folder it is relative to: pass an absolute path, inline html/text/base64, or X-Magpie-Cwd`,
      )
    }
    raw = resolve(baseDir, raw)
  }
  return raw
}

export interface ArtifactOutDirOptions {
  tmpDir?: string
  homeDir?: string
  platform?: NodeJS.Platform
}

function pathInsideBase(base: string, p: string): string | null {
  const rel = relative(base, p)
  if (rel === '') return ''
  if (rel === '..' || rel.startsWith(`..${sep}`) || isAbsolute(rel)) return null
  return rel
}

function hiddenPathPart(rel: string): string {
  for (const seg of rel.split(/[\\/]+/)) {
    if (seg.length > 1 && seg.startsWith('.') && seg !== '..') return seg
  }
  return ''
}

function realPathLoose(p: string): string {
  const clean = resolve(p)
  const rest: string[] = []
  let at = clean
  for (;;) {
    try {
      const real = realpathSync(at)
      return rest.length ? join(real, ...rest.reverse()) : real
    } catch (e) {
      if ((e as NodeJS.ErrnoException).code !== 'ENOENT') throw e
      try {
        lstatSync(at)
        throw new ArtifactError('bad_out_dir', `${at} is a link to nothing`)
      } catch (le) {
        if ((le as NodeJS.ErrnoException).code !== 'ENOENT') throw le
      }
      const up = dirname(at)
      if (up === at) return clean
      rest.push(basename(at))
      at = up
    }
  }
}

function inSystemHomeDir(p: string, homeDir: string, platform: NodeJS.Platform): boolean {
  let home = homeDir
  try {
    home = realpathSync(home)
  } catch {
    // 家目录不存在时按原路径判断
  }
  const rel = pathInsideBase(home, p)
  if (rel === null || rel === '') return false
  const first = rel.split(/[\\/]+/)[0] ?? ''
  return (
    (platform === 'win32' && first.toLowerCase() === 'appdata') ||
    (platform === 'darwin' && first.toLowerCase() === 'library')
  )
}

/**
 * `out_dir` 写盘边界（对标上游 artifacts_places.go 的 outDir）：
 * 只允许落在调用方工作目录或系统临时目录（跟随软链接/目录联接后判断），
 * 拒绝隐藏目录（.git/.ssh/.config 等）以及家目录里的 AppData/Library（除非基目录本来就在其中），
 * 不存在时创建目录；返回已解析符号链接的真实目录。
 */
export function resolveArtifactOutDir(
  raw: string,
  callerDir?: string,
  options: ArtifactOutDirOptions = {},
): string {
  const value = spellLocalPath(raw)
  let p = value
  if (!isAbsolute(p)) {
    if (!callerDir) {
      throw new ArtifactError(
        'bad_out_dir',
        `${JSON.stringify(raw)}: give an absolute path; the folder you work in isn't known here`,
      )
    }
    p = resolve(callerDir, p)
  }
  const real = realPathLoose(p)
  const tmpDir = options.tmpDir ?? tmpdir()
  const homeDir = options.homeDir ?? homedir()
  const platform = options.platform ?? process.platform
  const bases = [callerDir, tmpDir].filter((b): b is string => Boolean(b && isAbsolute(b)))
  let hidden = ''
  for (const base of bases) {
    let baseReal: string
    try {
      baseReal = realpathSync(base)
    } catch {
      continue
    }
    if (dirname(baseReal) === baseReal) continue
    const rel = pathInsideBase(baseReal, real)
    if (rel === null) continue
    const h = hiddenPathPart(rel)
    if (h) {
      hidden = h
      continue
    }
    if (inSystemHomeDir(real, homeDir, platform) && !inSystemHomeDir(baseReal, homeDir, platform)) {
      continue
    }
    try {
      mkdirSync(real, { recursive: true, mode: 0o700 })
    } catch (e) {
      throw new ArtifactError('bad_out_dir', `${p}: ${e instanceof Error ? e.message : String(e)}`)
    }
    return real
  }
  if (hidden) {
    throw new ArtifactError(
      'bad_out_dir',
      `${p} is in ${hidden}: nothing is written to a hidden folder. Pick another out_dir`,
    )
  }
  const where = callerDir
    ? `the folder you work in (${callerDir}) or the temporary folder (${tmpDir})`
    : `the temporary folder (${tmpDir})`
  throw new ArtifactError(
    'bad_out_dir',
    `${p}: out_dir is a folder in ${where}. Pick one there, and copy the files on yourself`,
  )
}

export async function readArtifactMeta(
  id: string,
  env: NodeJS.ProcessEnv = process.env,
): Promise<ArtifactMeta> {
  const folder = artifactFolder(id, env)
  let raw: string
  try {
    raw = await fs.readFile(join(folder, 'meta.json'), 'utf8')
  } catch {
    throw artifactNotFound(id)
  }
  let meta: ArtifactMeta
  try {
    meta = JSON.parse(raw) as ArtifactMeta
  } catch (e) {
    throw new ArtifactError(
      'corrupt',
      `artifact ${id} meta.json can't be read: ${e instanceof Error ? e.message : String(e)}`,
    )
  }
  if (!meta || meta.id !== id || !Array.isArray(meta.versions) || meta.versions.length === 0) {
    throw new ArtifactError('corrupt', `artifact ${id} meta.json is not valid`)
  }
  return meta
}

/** 发布前清理崩溃遗留的半成品临时目录与未登记版本目录（此时持有制品锁，无并发写者）。 */
async function cleanupAbandonedArtifactVersions(
  folder: string,
  versions: ArtifactVersion[],
): Promise<void> {
  const named = new Set(versions.map((v) => `v${v.n}`))
  let entries: Array<{ name: string }>
  try {
    entries = await fs.readdir(folder, { withFileTypes: true })
  } catch {
    return
  }
  for (const entry of entries) {
    const name = String(entry.name)
    const abandonedTmp = name.startsWith('.v') && name.endsWith('.tmp')
    const unnamedVersion = /^v\d+$/.test(name) && !named.has(name)
    if (!abandonedTmp && !unnamedVersion) continue
    await fs.rm(join(folder, name), { recursive: true, force: true }).catch(() => undefined)
  }
}

export async function listArtifactMetas(env: NodeJS.ProcessEnv = process.env): Promise<{
  artifacts: ArtifactMeta[]
  broken: Array<{ folder: string; error: string }>
}> {
  const dir = artifactsDir(env)
  let names: string[]
  try {
    names = await fs.readdir(dir)
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code === 'ENOENT') return { artifacts: [], broken: [] }
    throw e
  }
  const artifacts: ArtifactMeta[] = []
  const broken: Array<{ folder: string; error: string }> = []
  for (const name of names) {
    if (!ARTIFACT_ID_RE.test(name)) continue
    const metaPath = join(dir, name, 'meta.json')
    let raw: string
    try {
      raw = await fs.readFile(metaPath, 'utf8')
    } catch (e) {
      if ((e as NodeJS.ErrnoException).code === 'ENOENT') continue // 半途目录跳过
      broken.push({ folder: name, error: e instanceof Error ? e.message : String(e) })
      continue
    }
    try {
      const m = JSON.parse(raw) as ArtifactMeta
      if (!m || m.id !== name || !Array.isArray(m.versions) || m.versions.length === 0) {
        broken.push({ folder: name, error: 'meta.json does not match its folder' })
        continue
      }
      artifacts.push(m)
    } catch (e) {
      broken.push({ folder: name, error: e instanceof Error ? e.message : String(e) })
    }
  }
  artifacts.sort((a, b) =>
    b.updated !== a.updated ? b.updated.localeCompare(a.updated) : b.id.localeCompare(a.id),
  )
  return { artifacts, broken }
}

async function acquireFileLock(lockPath: string) {
  try {
    return await acquireSharedFileLock(lockPath)
  } catch (e) {
    if (e instanceof FileLockError) {
      throw new ArtifactError('busy', 'artifacts store is busy, try again')
    }
    throw e
  }
}

function withArtifactLock<T>(fn: () => Promise<T>): Promise<T> {
  const next = artifactChain.then(fn, fn)
  artifactChain = next.catch(() => {})
  return next
}

async function atomicWrite(path: string, data: string | Buffer, mode = 0o600): Promise<void> {
  await fs.mkdir(dirname(path), { recursive: true, mode: 0o700 })
  tmpSeq += 1
  const tmp = `${path}.${process.pid}.${tmpSeq}.${randomBytes(3).toString('hex')}.tmp`
  try {
    await fs.writeFile(tmp, data, { mode })
    await fs.rename(tmp, path)
  } catch (e) {
    await fs.unlink(tmp).catch(() => {})
    throw e
  }
}

function clipChars(text: string, max: number): string {
  return Array.from(text).slice(0, max).join('')
}

function oneLine(text: string, max: number): string {
  const s = text.replace(/\s+/g, ' ').trim()
  const chars = Array.from(s)
  if (chars.length > max)
    return `${chars
      .slice(0, max - 1)
      .join('')
      .trim()}…`
  return s
}

function cleanSessionContext(text: string): string {
  const trimmed = text.trim()
  if (Buffer.byteLength(trimmed, 'utf8') <= ARTIFACT_MAX_SESSION_CONTEXT) return trimmed
  let out = ''
  for (const ch of trimmed) {
    if (Buffer.byteLength(out + ch, 'utf8') > ARTIFACT_MAX_SESSION_CONTEXT) break
    out += ch
  }
  return out
}

function stripTags(s: string): string {
  return s
    .replace(/<[^>]*>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

function decodeEntities(s: string): string {
  return s
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&apos;/g, "'")
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
}

export function pageTitle(html: string): string {
  const m = /<title[^>]*>([\s\S]*?)<\/title>/i.exec(html)
  if (!m?.[1]) return ''
  return clipChars(decodeEntities(stripTags(m[1])), ARTIFACT_MAX_TITLE)
}

/** HTML 片段补成完整文档（字符集、视口、基础样式），并确保全文档都接入共享控件基座。 */
export function htmlFragment(html: string, title: string): string {
  if (/<!doctype\s+html/i.test(html) || /<html[\s>]/i.test(html)) {
    return ensureIhuiStaticFontsStyleTag(ensureStaticHtmlControlsStyleTag(html))
  }
  const escaped = title.replace(
    /[&<>"]/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c] ?? c,
  )
  return ensureIhuiStaticFontsStyleTag(
    ensureStaticHtmlControlsStyleTag([
      '<!doctype html><html lang="zh-CN"><head><meta charset="utf-8">',
      '<meta name="viewport" content="width=device-width, initial-scale=1">',
      `<title>${escaped}</title>`,
      `<style>html{color-scheme:light dark}body{margin:0;padding:16px;font:15px/1.55 ${IHUI_STATIC_FONT_STACK}}</style>`,
      '</head><body>',
      html,
      '</body></html>',
    ].join(''),
    ),
  )
}

/**
 * 解析 reads 能力声明的别名表：sources 为 {别名: 目标制品 id 或地址}；
 * aliases 为直接可用的目标列表（别名即目标）。与页面运行时 readsAliases 同口径。
 */
export function artifactReadsTargets(raw: unknown): Map<string, string> {
  const out = new Map<string, string>()
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return out
  const r = raw as Record<string, unknown>
  const src = r.sources
  if (src && typeof src === 'object' && !Array.isArray(src)) {
    for (const [alias, target] of Object.entries(src as Record<string, unknown>)) {
      if (alias && typeof target === 'string' && target.trim()) out.set(alias, target.trim())
    }
  }
  if (Array.isArray(r.aliases)) {
    for (const a of r.aliases) {
      if (typeof a === 'string' && a.trim()) out.set(a, a)
    }
  }
  return out
}

function validateCapabilities(
  raw: Record<string, unknown> | undefined,
): Record<string, Record<string, unknown>> | undefined {
  if (raw === undefined) return undefined
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    throw new ArtifactError('bad_capabilities', 'capabilities must be an object like {"db": {}}')
  }
  const out: Record<string, Record<string, unknown>> = {}
  for (const [key, val] of Object.entries(raw)) {
    if (!(ARTIFACT_CAPABILITIES as readonly string[]).includes(key)) {
      throw new ArtifactError(
        'bad_capabilities',
        `unknown capability ${JSON.stringify(key)}: expected one of ${ARTIFACT_CAPABILITIES.join(', ')}`,
      )
    }
    if (val === null || typeof val !== 'object' || Array.isArray(val)) {
      throw new ArtifactError(
        'bad_capabilities',
        `capability ${JSON.stringify(key)} must be an object like {}`,
      )
    }
    if (key === 'mcp') {
      try {
        out[key] = normalizeArtifactMcpManifest(val) as unknown as Record<string, unknown>
      } catch (e) {
        throw new ArtifactError(
          'bad_capabilities',
          e instanceof Error ? e.message : 'mcp capability is invalid',
        )
      }
      continue
    }
    if (key === 'artifact' || key === 'self') {
      const cfg = val as Record<string, unknown>
      const bad =
        (cfg.publish !== undefined && typeof cfg.publish !== 'boolean') ||
        (cfg.search !== undefined && typeof cfg.search !== 'boolean') ||
        (cfg.kind !== undefined &&
          (typeof cfg.kind !== 'string' ||
            cfg.kind.length > 64 ||
            /[\x00-\x1f\x7f]/.test(cfg.kind)))
      if (bad) {
        throw new ArtifactError(
          'bad_capabilities',
          'it is {}, {"publish": false}, or {"search": true} (kind is a short plain name up to 64 chars)',
        )
      }
    }
    if (key === 'network') {
      const origins = (val as Record<string, unknown>).origins
      if (
        origins !== undefined &&
        (!Array.isArray(origins) ||
          origins.length > 100 ||
          origins.some((o) => typeof o !== 'string' || !o.trim() || o.length > 2048))
      ) {
        throw new ArtifactError(
          'bad_capabilities',
          'network.origins must be an array of at most 100 non-empty strings up to 2048 characters',
        )
      }
    }
    if (key === 'db') {
      try {
        parseArtifactDbConfig(val)
      } catch (e) {
        throw new ArtifactError(
          'bad_capabilities',
          e instanceof Error ? e.message : 'db capability is invalid',
        )
      }
    }
    if (key === 'sample') {
      const cfg = val as Record<string, unknown>
      if (cfg.shared !== undefined && typeof cfg.shared !== 'boolean') {
        throw new ArtifactError('bad_capabilities', 'sample.shared must be true or false')
      }
      const ws = cfg.webSearch
      if (ws !== undefined && ws !== null && ws !== false && ws !== true) {
        if (!ws || typeof ws !== 'object' || Array.isArray(ws)) {
          throw new ArtifactError(
            'bad_capabilities',
            'sample.webSearch must be true, false, or {"maxSearches": 1..20}',
          )
        }
        const max = (ws as Record<string, unknown>).maxSearches
        if (
          max !== undefined &&
          max !== null &&
          (typeof max !== 'number' || !Number.isInteger(max) || max < 1 || max > 20)
        ) {
          throw new ArtifactError(
            'bad_capabilities',
            `sample.webSearch.maxSearches is 1 to 20, not ${JSON.stringify(max)}`,
          )
        }
      }
    }
    if (key === 'room') {
      const cfg = val as Record<string, unknown>
      if (cfg.followView !== undefined && typeof cfg.followView !== 'boolean') {
        throw new ArtifactError('bad_capabilities', 'room.followView must be true or false')
      }
    }
    if (key === 'reads') {
      const cfg = val as Record<string, unknown>
      let count = 0
      if (cfg.sources !== undefined) {
        const src = cfg.sources
        const bad =
          !src ||
          typeof src !== 'object' ||
          Array.isArray(src) ||
          Object.entries(src as Record<string, unknown>).some(
            ([alias, target]) =>
              !alias.trim() ||
              alias.length > 200 ||
              typeof target !== 'string' ||
              !target.trim() ||
              target.length > 2048,
          ) ||
          Object.keys(src as Record<string, unknown>).length > 32
        if (bad) {
          throw new ArtifactError(
            'bad_capabilities',
            'reads.sources must be an object of at most 32 entries mapping non-empty aliases to non-empty artifact ids or URLs up to 2048 characters',
          )
        }
        count += Object.keys(src as Record<string, unknown>).length
      }
      if (cfg.aliases !== undefined) {
        const aliases = cfg.aliases
        if (
          !Array.isArray(aliases) ||
          aliases.length > 32 ||
          aliases.some((a) => typeof a !== 'string' || !a.trim() || a.length > 2048)
        ) {
          throw new ArtifactError(
            'bad_capabilities',
            'reads.aliases must be an array of at most 32 non-empty strings up to 2048 characters',
          )
        }
        count += aliases.length
      }
      if (count > 32) {
        throw new ArtifactError('bad_capabilities', 'reads declares at most 32 aliases in total')
      }
    }
    if (key === 'endpoints') {
      try {
        validateEndpointsCapability(val as Record<string, unknown>)
      } catch (e) {
        if (e instanceof ArtifactError) throw e
        throw new ArtifactError(
          'bad_capabilities',
          e instanceof Error ? e.message : 'endpoints capability is invalid',
        )
      }
    }
    if (key === 'server') {
      try {
        validateServerCapability(val as Record<string, unknown>)
      } catch (e) {
        throw new ArtifactError(
          'bad_capabilities',
          e instanceof Error ? e.message : 'server capability is invalid',
        )
      }
    }
    if (key === 'session') {
      const cfg = val as Record<string, unknown>
      if (cfg.model !== undefined && (typeof cfg.model !== 'string' || cfg.model.length > 200)) {
        throw new ArtifactError(
          'bad_capabilities',
          'session.model must be a string up to 200 chars',
        )
      }
      if (
        cfg.system !== undefined &&
        (typeof cfg.system !== 'string' || Buffer.byteLength(cfg.system, 'utf8') > 64 << 10)
      ) {
        throw new ArtifactError('bad_capabilities', 'session.system must be a string up to 64 KiB')
      }
    }
    if (key === 'call') {
      try {
        validateCallConfig(val)
      } catch (e) {
        throw new ArtifactError(
          'bad_capabilities',
          e instanceof Error ? e.message : 'call capability is invalid',
        )
      }
    }
    if (key === 'ui') {
      const cfg = val as Record<string, unknown>
      if (
        cfg.composer !== undefined &&
        cfg.composer !== null &&
        typeof cfg.composer !== 'boolean'
      ) {
        throw new ArtifactError(
          'bad_capabilities',
          'ui.composer must be a boolean, e.g. {"composer": true}',
        )
      }
    }
    if (key === 'desktop') {
      try {
        validateDesktopConfig(val)
      } catch (e) {
        throw new ArtifactError(
          'bad_capabilities',
          e instanceof Error ? e.message : 'desktop capability is invalid',
        )
      }
    }
    if (key === 'embed') {
      const cfg = val as Record<string, unknown>
      if (cfg.pins !== undefined && cfg.pins !== null) {
        if (!Array.isArray(cfg.pins) || cfg.pins.length > 32) {
          throw new ArtifactError(
            'bad_capabilities',
            'it is {}, {"frames": true}, or {"pins": [{"uuid": "...", "path": "_dep/0/"}]} with at most 32 pins',
          )
        }
        for (const [i, pin] of cfg.pins.entries()) {
          const p = pin as Record<string, unknown> | null
          if (!p || typeof p !== 'object' || Array.isArray(p)) {
            throw new ArtifactError('bad_capabilities', `pin ${i} needs a uuid or id`)
          }
          if (p.uuid !== undefined && p.uuid !== null && typeof p.uuid !== 'string') {
            throw new ArtifactError('bad_capabilities', `pin ${i} has an invalid uuid`)
          }
          if (p.id !== undefined && p.id !== null && typeof p.id !== 'string') {
            throw new ArtifactError('bad_capabilities', `pin ${i} has an invalid id`)
          }
          const uuid = typeof p.uuid === 'string' ? p.uuid : ''
          const id = typeof p.id === 'string' ? p.id : ''
          if (!uuid && !id) {
            throw new ArtifactError('bad_capabilities', `pin ${i} needs a uuid or id`)
          }
          if (p.module !== undefined && p.module !== null && typeof p.module !== 'boolean') {
            throw new ArtifactError('bad_capabilities', `pin ${i} has an invalid module flag`)
          }
          const path = p.path
          if (
            typeof path !== 'string' ||
            path === '' ||
            path.includes('..') ||
            path.startsWith('/') ||
            path.includes('\\')
          ) {
            throw new ArtifactError('bad_capabilities', `pin ${i} has an invalid relative path`)
          }
        }
      }
      if (cfg.frames !== undefined && cfg.frames !== null && typeof cfg.frames !== 'boolean') {
        throw new ArtifactError(
          'bad_capabilities',
          'embed.frames must be a boolean, e.g. {"frames": true}',
        )
      }
    }
    out[key] = val as Record<string, unknown>
  }
  return out
}

function decodeBase64Strict(text: string): Buffer {
  const compact = text.replace(/\s+/g, '')
  if (compact.length % 4 === 1 || !/^[A-Za-z0-9+/_-]*={0,2}$/.test(compact)) {
    throw new ArtifactError('bad_file', 'base64 content is not valid base64')
  }
  const norm = compact.replace(/-/g, '+').replace(/_/g, '/')
  const buf = Buffer.from(norm, 'base64')
  if (buf.length * 4 < compact.length - 3)
    throw new ArtifactError('bad_file', 'base64 content is not valid base64')
  return buf
}

async function linkOrCopy(src: string, dst: string): Promise<void> {
  await fs.mkdir(dirname(dst), { recursive: true, mode: 0o700 })
  try {
    await fs.link(src, dst)
  } catch {
    try {
      await fs.copyFile(src, dst, fsConstants.COPYFILE_EXCL)
    } catch {
      await fs.copyFile(src, dst)
    }
  }
}

async function readSourceFile(path: string, max: number): Promise<Buffer> {
  let st
  try {
    st = await fs.stat(path)
  } catch {
    throw new ArtifactError('bad_file', `file ${JSON.stringify(path)} cannot be read`)
  }
  if (!st.isFile())
    throw new ArtifactError('bad_file', `file ${JSON.stringify(path)} is not a file`)
  if (st.size > max) {
    throw new ArtifactError(
      'too_large',
      `file ${JSON.stringify(path)} is ${st.size} bytes, over the ${max} byte limit`,
    )
  }
  return fs.readFile(path)
}

function fileLabel(path: string): string {
  return path.endsWith('.html') || path.endsWith('.htm') ? 'HTML file' : `file ${path}`
}

async function resolvePublishContent(
  input: ArtifactPublishInput,
  callerDir?: string,
): Promise<{ html: string; buffer: Buffer; files: Array<{ path: string; size: number }> } | null> {
  // 返回 null 表示仅更新文件/元数据（上游允许无 html 的更新？保持必须有页面或沿用上一版）
  if (input.html !== undefined) {
    const buf = Buffer.from(input.html, 'utf8')
    if (buf.length > ARTIFACT_MAX_PAGE) {
      throw new ArtifactError(
        'too_large',
        `the page is ${buf.length} bytes, over the ${ARTIFACT_MAX_PAGE} byte limit`,
      )
    }
    return { html: input.html, buffer: buf, files: [] }
  }
  if (input.filePath !== undefined) {
    const path = resolveArtifactLocalPath(input.filePath, callerDir)
    // 独立 React 组件文件：自动包装为离线 React + Tailwind + Lucide 单文件 HTML。
    if (/\.(jsx|tsx)$/i.test(path)) {
      const sourceBuf = await readSourceFile(path, ARTIFACT_SCRIPT_MAX_SOURCE)
      if (!isTextScriptBuffer(path, sourceBuf)) {
        throw new ArtifactError('bad_request', 'a .jsx/.tsx page must be a UTF-8 text file')
      }
      const html = await wrapStandaloneReactArtifact(sourceBuf.toString('utf8'), path)
      const buffer = Buffer.from(html, 'utf8')
      if (buffer.length > ARTIFACT_MAX_PAGE) {
        throw new ArtifactError(
          'too_large',
          `the wrapped page is ${buffer.length} bytes, over the ${ARTIFACT_MAX_PAGE} byte limit`,
        )
      }
      return { html, buffer, files: [] }
    }
    const buf = await readSourceFile(path, ARTIFACT_MAX_PAGE)
    return { html: buf.toString('utf8'), buffer: buf, files: [] }
  }
  return null
}

const BARE_MEDIA_TYPE_RE = /^[a-z0-9][a-z0-9!#$&^_.+-]*\/[a-z0-9][a-z0-9!#$&^_.+-]*$/
const TEXT_MEDIA_TYPES = new Set([
  'application/json',
  'application/javascript',
  'application/xml',
  'image/svg+xml',
  'application/manifest+json',
])

export function artifactTextType(type: string): boolean {
  const bare = String(type).toLowerCase().split(';')[0]!.trim()
  return bare.startsWith('text/') || TEXT_MEDIA_TYPES.has(bare)
}

/** 校验自发布条目的 contentType：必须是无参数小写裸媒体类型，文本只能声明文本类型。 */
export function checkArtifactPublishContentType(
  path: string,
  contentType: string,
  isText: boolean,
): void {
  if (!contentType) return
  if (!BARE_MEDIA_TYPE_RE.test(contentType)) {
    throw new ArtifactError(
      'bad_file',
      `${path}: ${JSON.stringify(contentType)} isn't a bare media type`,
    )
  }
  if (isText && !artifactTextType(contentType)) {
    throw new ArtifactError(
      'bad_file',
      `${path}: text goes as a text type, not ${contentType}; send bytes as a Blob`,
    )
  }
}

/** 读取某版本文件的 sha256；文件不存在返回 null。 */
export async function artifactFileSha(
  id: string,
  version: number,
  path: string,
  env: NodeJS.ProcessEnv = process.env,
): Promise<string | null> {
  const clean = path === 'index.html' ? 'index.html' : cleanArtifactPath(path)
  try {
    const buf = await fs.readFile(join(artifactsDir(env), id, `v${version}`, ...clean.split('/')))
    return createHash('sha256').update(buf).digest('hex')
  } catch (e) {
    if (e && typeof e === 'object' && (e as NodeJS.ErrnoException).code === 'ENOENT') return null
    throw e
  }
}

/** 两个版本之间变动的文件（含页面）；无法比较时返回 null。 */
export async function artifactChangedBetween(
  id: string,
  from: number,
  to: number,
  env: NodeJS.ProcessEnv = process.env,
): Promise<Array<{ path: string; sha256: string | null }> | null> {
  if (from <= 0 || to <= 0) return null
  try {
    const meta = await readArtifactMeta(id, env)
    const fromVer = meta.versions.find((v) => v.n === from)
    const toVer = meta.versions.find((v) => v.n === to)
    if (!fromVer || !toVer) return null
    if (from === to) return []
    const names = new Set<string>(['index.html'])
    for (const f of fromVer.files) names.add(cleanArtifactPath(f.path))
    for (const f of toVer.files) names.add(cleanArtifactPath(f.path))
    const out: Array<{ path: string; sha256: string | null }> = []
    for (const name of [...names].sort()) {
      const was = await artifactFileSha(id, from, name, env).catch(() => undefined)
      const now = await artifactFileSha(id, to, name, env).catch(() => undefined)
      if (was === undefined || now === undefined) return null
      if (was === now) continue
      out.push({ path: name, sha256: now })
    }
    return out
  } catch {
    return null
  }
}

async function prepareSupportingFiles(
  rawFiles: ArtifactPublishInput['files'],
  callerDir?: string,
): Promise<Map<string, { buf: Buffer | null; remove: boolean; size: number }>> {
  const out = new Map<string, { buf: Buffer | null; remove: boolean; size: number }>()
  for (const [rawPath, spec] of Object.entries(rawFiles ?? {})) {
    const path = cleanArtifactPath(rawPath)
    if (spec === null) {
      out.set(path, { buf: null, remove: true, size: 0 })
      continue
    }
    const max = fileLabel(path) === 'HTML file' ? ARTIFACT_MAX_PAGE : ARTIFACT_MAX_FILE
    if (typeof spec !== 'string' && spec.contentType !== undefined) {
      if (typeof spec.contentType !== 'string') {
        throw new ArtifactError('bad_file', `${path}: contentType is a string`)
      }
      checkArtifactPublishContentType(
        path,
        spec.contentType,
        typeof spec.text === 'string' && spec.contentType !== '',
      )
    }
    if (typeof spec === 'string') {
      const buf = await readSourceFile(resolveArtifactLocalPath(spec, callerDir), max)
      out.set(path, { buf, remove: false, size: buf.length })
      continue
    }
    if (typeof spec.from === 'string') {
      const buf = await readSourceFile(resolveArtifactLocalPath(spec.from, callerDir), max)
      out.set(path, { buf, remove: false, size: buf.length })
      continue
    }
    if (typeof spec.text === 'string') {
      const buf = Buffer.from(spec.text, 'utf8')
      if (buf.length > max) {
        throw new ArtifactError(
          'too_large',
          `${fileLabel(path)} is ${buf.length} bytes, over the ${max} byte limit`,
        )
      }
      out.set(path, { buf, remove: false, size: buf.length })
      continue
    }
    if (typeof spec.base64 === 'string') {
      const buf = decodeBase64Strict(spec.base64)
      if (buf.length > max) {
        throw new ArtifactError(
          'too_large',
          `${fileLabel(path)} is ${buf.length} bytes, over the ${max} byte limit`,
        )
      }
      out.set(path, { buf, remove: false, size: buf.length })
      continue
    }
    if (typeof spec.artifact === 'string' && typeof spec.path === 'string') {
      const srcRef = parseArtifactRef(spec.artifact)
      if (!srcRef) {
        throw new ArtifactError(
          'bad_file',
          `files[${JSON.stringify(rawPath)}]: ${JSON.stringify(spec.artifact)} isn't an artifact's id or address`,
        )
      }
      const copyVer = spec.version
      if (copyVer !== undefined && (!Number.isInteger(copyVer) || copyVer < 1)) {
        throw new ArtifactError(
          'bad_request',
          `files[${JSON.stringify(rawPath)}]: version must be a positive integer`,
        )
      }
      const copyPath = spec.path.trim()
      let buf: Buffer
      try {
        if (copyPath === '' || copyPath === 'index.html') {
          const r = await readArtifact(
            spec.artifact,
            copyVer !== undefined ? { version: copyVer } : {},
          )
          buf = Buffer.from(r.html ?? '', 'utf8')
        } else {
          const r = await readArtifact(spec.artifact, {
            path: copyPath,
            ...(copyVer !== undefined ? { version: copyVer } : {}),
          })
          buf = Buffer.from(r.fileBase64 ?? '', 'base64')
        }
      } catch (e) {
        const reason = e instanceof Error ? e.message : String(e)
        throw new ArtifactError(
          e instanceof ArtifactError ? e.code : 'bad_file',
          `files[${JSON.stringify(rawPath)}]: copy from ${srcRef.id}:${spec.path}: ${reason}`,
        )
      }
      if (buf.length > max) {
        throw new ArtifactError(
          'too_large',
          `${fileLabel(path)} is ${buf.length} bytes, over the ${max} byte limit`,
        )
      }
      out.set(path, { buf, remove: false, size: buf.length })
      continue
    }
    throw new ArtifactError(
      'bad_file',
      `files[${JSON.stringify(rawPath)}] must be a path, {from}, {text}, {base64}, {artifact, path, version?}, or null`,
    )
  }
  return out
}

async function applyPublishEdits(
  folder: string,
  prev: ArtifactVersion,
  edits: ArtifactFileEdit[],
): Promise<{
  page?: { html: string; buffer: Buffer }
  files: Map<string, { buf: Buffer | null; remove: boolean; size: number }>
}> {
  if (edits.length > 100) throw new ArtifactError('bad_request', 'at most 100 edits per call')
  const known = new Set<string>(['index.html', ...prev.files.map((f) => f.path)])
  const loaded = new Map<string, string>()
  const load = async (target: string): Promise<string> => {
    const cached = loaded.get(target)
    if (cached !== undefined) return cached
    if (!known.has(target)) {
      throw new ArtifactError('not_found', `${target}: the artifact has no such file`)
    }
    const buf = await readSourceFile(
      join(folder, `v${prev.n}`, ...target.split('/')),
      ARTIFACT_MAX_PAGE,
    )
    if (buf.includes(0)) {
      throw new ArtifactError(
        'bad_request',
        `${target} is binary data and cannot be patched with edits`,
      )
    }
    let text: string
    try {
      text = new TextDecoder('utf-8', { fatal: true }).decode(buf)
    } catch {
      throw new ArtifactError(
        'bad_request',
        `${target} is binary data and cannot be patched with edits`,
      )
    }
    loaded.set(target, text)
    return text
  }
  for (const [i, ed] of edits.entries()) {
    if (!ed || typeof ed !== 'object' || Array.isArray(ed)) {
      throw new ArtifactError('bad_request', `edit ${i} must be an object`)
    }
    if (typeof ed.oldStr !== 'string' || ed.oldStr === '') {
      throw new ArtifactError('bad_request', `edit ${i}: old_str cannot be empty`)
    }
    if (typeof ed.newStr !== 'string') {
      throw new ArtifactError('bad_request', `edit ${i}: new_str must be a string`)
    }
    const rawPath = typeof ed.path === 'string' ? ed.path.trim() : ''
    let target = 'index.html'
    if (rawPath && rawPath !== 'index.html') {
      try {
        target = cleanArtifactPath(rawPath)
      } catch (e) {
        throw new ArtifactError(
          'bad_request',
          `edit ${i}: ${e instanceof Error ? e.message : String(e)}`,
        )
      }
    }
    const cur = await load(target)
    const count = cur.split(ed.oldStr).length - 1
    if (count === 0) {
      throw new ArtifactError('bad_request', `edit ${i} (${target}): old_str not found`)
    }
    if (count > 1 && !ed.replaceAll) {
      throw new ArtifactError(
        'bad_request',
        `edit ${i} (${target}): old_str matched ${count} times; include more context or set replace_all: true`,
      )
    }
    loaded.set(
      target,
      ed.replaceAll
        ? cur.split(ed.oldStr).join(ed.newStr)
        : cur.slice(0, cur.indexOf(ed.oldStr)) +
            ed.newStr +
            cur.slice(cur.indexOf(ed.oldStr) + ed.oldStr.length),
    )
  }
  const files = new Map<string, { buf: Buffer | null; remove: boolean; size: number }>()
  let page: { html: string; buffer: Buffer } | undefined
  for (const [target, text] of loaded) {
    const buf = Buffer.from(text, 'utf8')
    if (target === 'index.html') page = { html: text, buffer: buf }
    else files.set(target, { buf, remove: false, size: buf.length })
  }
  return { ...(page ? { page } : {}), files }
}

/** 仅更新制品级元数据（不产生新版本），供 publish_artifact 的元数据分支和接口复用。 */
export async function setArtifactMeta(
  idInput: string,
  patch: ArtifactMetaPatch,
  env: NodeJS.ProcessEnv = process.env,
  caller?: Pick<ArtifactCaller, 'userId'>,
): Promise<ArtifactMeta> {
  const ref = parseArtifactRef(idInput)
  if (!ref) {
    throw new ArtifactError('bad_ref', `artifact ${JSON.stringify(idInput)} isn't an id or address`)
  }
  return withArtifactLock(async () => {
    const lock = await acquireFileLock(join(artifactsDir(env), '.lock'))
    try {
      const meta = await readArtifactMeta(ref.id, env)
      assertCallerMayWriteMeta(meta, caller)
      if (patch.title !== undefined) {
        const t = oneLine(patch.title, ARTIFACT_MAX_TITLE)
        if (!t) throw new ArtifactError('bad_title', 'title cannot be empty')
        meta.title = t
      }
      if (patch.description !== undefined) {
        const d = oneLine(patch.description, ARTIFACT_MAX_DESCRIPTION)
        if (d) meta.description = d
        else delete meta.description
      }
      if (patch.icon !== undefined) {
        const ic = oneLine(patch.icon, ARTIFACT_MAX_ICON)
        if (ic) meta.icon = ic
        else delete meta.icon
      }
      if (patch.sessionContext !== undefined) {
        const sc = cleanSessionContext(patch.sessionContext)
        if (sc) meta.sessionContext = sc
        else delete meta.sessionContext
      }
      if (patch.pinned !== undefined) {
        if (patch.pinned) meta.pinned = true
        else delete meta.pinned
      }
      if (patch.folder !== undefined) {
        const f = oneLine(patch.folder, ARTIFACT_MAX_FOLDER)
        if (f) meta.folder = f
        else delete meta.folder
      }
      if (patch.archived !== undefined) {
        if (patch.archived) meta.archived = true
        else delete meta.archived
      }
      await atomicWrite(join(artifactsDir(env), ref.id, 'meta.json'), JSON.stringify(meta))
      return meta
    } finally {
      await lock.release()
    }
  })
}

/**
 * 管理员转移制品归属（2026-12-27 产物统一 P2）。
 * `ownerUserId` 传空串 / `system` 表示回收为系统无主（仅管理员可见）。
 * 每次变更向制品目录根 `.owner-audit.jsonl` 追加一条审计记录，含操作者与前后归属。
 */
export async function setArtifactOwner(
  idInput: string,
  ownerUserIdInput: string | null | undefined,
  actorUserId: string,
  env: NodeJS.ProcessEnv = process.env,
): Promise<{ meta: ArtifactMeta; from: string; to: string }> {
  const ref = parseArtifactRef(idInput)
  if (!ref) {
    throw new ArtifactError('bad_ref', `artifact ${JSON.stringify(idInput)} isn't an id or address`)
  }
  const raw = String(ownerUserIdInput ?? '').trim()
  const to = raw === '' || raw.toLowerCase() === 'system' ? '' : raw
  if (to.length > 128) throw new ArtifactError('bad_request', 'ownerUserId is too long')
  return withArtifactLock(async () => {
    const lock = await acquireFileLock(join(artifactsDir(env), '.lock'))
    try {
      const meta = await readArtifactMeta(ref.id, env)
      const from = String(meta.ownerUserId ?? '').trim()
      if (to) meta.ownerUserId = to
      else delete meta.ownerUserId
      await atomicWrite(join(artifactsDir(env), ref.id, 'meta.json'), JSON.stringify(meta))
      const audit = {
        time: new Date().toISOString(),
        id: ref.id,
        from: from || 'system',
        to: to || 'system',
        actor: String(actorUserId ?? '').trim() || 'admin',
      }
      await fs
        .appendFile(join(artifactsDir(env), '.owner-audit.jsonl'), `${JSON.stringify(audit)}\n`, {
          mode: 0o600,
        })
        .catch(() => undefined)
      return { meta, from: audit.from, to: audit.to }
    } finally {
      await lock.release()
    }
  })
}

/** 归一化的归属读取：空值统一返回 null（系统/无主）。 */
export function artifactOwnerUserId(meta: Pick<ArtifactMeta, 'ownerUserId'>): string | null {
  const id = String(meta.ownerUserId ?? '').trim()
  return id || null
}

export async function publishArtifact(
  input: ArtifactPublishInput,
  caller: ArtifactCaller = {},
  env: NodeJS.ProcessEnv = process.env,
): Promise<{ meta: ArtifactMeta; version: ArtifactVersion; html: string }> {
  const titleArg = (input.title ?? '').trim()
  if (Array.from(titleArg).length > ARTIFACT_MAX_TITLE) {
    throw new ArtifactError('bad_title', `title is over ${ARTIFACT_MAX_TITLE} characters`)
  }
  const descArg = (input.description ?? '').trim()
  if (Array.from(descArg).length > ARTIFACT_MAX_DESCRIPTION) {
    throw new ArtifactError(
      'bad_description',
      `description is over ${ARTIFACT_MAX_DESCRIPTION} characters`,
    )
  }
  const label = (input.label ?? '').trim()
  if (Array.from(label).length > ARTIFACT_MAX_LABEL) {
    throw new ArtifactError('bad_label', `label is over ${ARTIFACT_MAX_LABEL} characters`)
  }
  const contract = (input.contract ?? '').trim()
  if (contract && !/^\d+\.\d+\.\d+$/.test(contract)) {
    throw new ArtifactError(
      'bad_contract',
      `contract ${JSON.stringify(contract)} isn't a runtime contract version (e.g. 0.2.110)`,
    )
  }
  const iconArg = input.icon !== undefined ? oneLine(input.icon, ARTIFACT_MAX_ICON) : undefined
  const sessionArg =
    input.sessionContext !== undefined ? cleanSessionContext(input.sessionContext) : undefined
  if (input.edits !== undefined && !Array.isArray(input.edits)) {
    throw new ArtifactError('bad_request', 'edits must be an array')
  }
  const edits = input.edits ?? []
  if (edits.length > 0) {
    if (!input.id?.trim())
      throw new ArtifactError('bad_request', 'edits require an existing artifact id')
    if (input.html !== undefined || input.filePath !== undefined) {
      throw new ArtifactError('bad_request', 'give edits or html/file_path, not both')
    }
  }
  if (input.html !== undefined && input.filePath !== undefined) {
    throw new ArtifactError('bad_request', 'pass html or file_path, not both')
  }
  const capabilities = validateCapabilities(input.capabilities)
  const existingId = input.id?.trim() ? parseArtifactRef(input.id)?.id : ''
  if (input.id?.trim() && !existingId)
    throw new ArtifactError(
      'bad_ref',
      `artifact ${JSON.stringify(input.id)} isn't an id or address`,
    )
  let baseVersion = 0
  if (input.version !== undefined) {
    if (!Number.isInteger(input.version) || input.version < 1) {
      throw new ArtifactError(
        'bad_version',
        'version must be a positive integer (the version you read or published)',
      )
    }
    baseVersion = input.version
  }
  if (input.force || input.overwriteUnread) baseVersion = 0
  return withArtifactLock(async () => {
    const lock = await acquireFileLock(join(artifactsDir(env), '.lock'))
    try {
      let id = existingId
      let existing: ArtifactMeta | null = null
      if (id) {
        existing = await readArtifactMeta(id, env).catch((e) => {
          if (e instanceof ArtifactError && e.code === 'not_found') throw e
          throw e
        })
        assertCallerMayWriteMeta(existing, caller)
        if (existing.versions.length === 0)
          throw new ArtifactError('corrupt', `artifact ${id} has no versions`)
      } else {
        do {
          id = newArtifactId()
        } while (existsSync(join(artifactsDir(env), id)))
      }
      const prev = existing?.versions[existing.versions.length - 1]
      const effectiveCaps = capabilities ?? prev?.capabilities
      let filesDir: string | undefined
      if (effectiveCaps && Object.prototype.hasOwnProperty.call(effectiveCaps, 'files')) {
        try {
          filesDir = resolveArtifactFilesDir(
            effectiveCaps.files ?? {},
            callerDirSafe(caller),
            prev?.filesDir,
          )
        } catch (e) {
          if (e instanceof ArtifactFilesError) throw new ArtifactError(e.code, e.message)
          throw e
        }
      }
      if (baseVersion > 0) {
        if (!existing)
          throw new ArtifactError(
            'bad_version',
            `version ${baseVersion} was given, but no artifact id was`,
          )
        if (baseVersion < prev!.n) {
          throw new ArtifactError(
            'conflict',
            `artifact ${id} is already at version ${prev!.n}: read it again and publish on what is there`,
            { live: prev!.n },
          )
        }
        if (baseVersion !== prev!.n) {
          throw new ArtifactError(
            'conflict',
            `artifact ${id} has no version ${baseVersion} to publish on (newest is ${prev!.n})`,
            { live: prev!.n },
          )
        }
      }
      const ifMatch: Record<string, string | null> = {}
      if (input.ifMatch !== undefined) {
        if (!input.ifMatch || typeof input.ifMatch !== 'object' || Array.isArray(input.ifMatch)) {
          throw new ArtifactError(
            'bad_request',
            'ifMatch must be an object of path → sha256 or null',
          )
        }
        for (const [rawPath, want] of Object.entries(input.ifMatch)) {
          if (want !== null && typeof want !== 'string') {
            throw new ArtifactError('bad_file', `${rawPath}: ifMatch is a sha256 or null`)
          }
          const clean = rawPath === 'index.html' ? 'index.html' : cleanArtifactPath(rawPath)
          ifMatch[clean] = want
        }
      }
      if (existing && prev && Object.keys(ifMatch).length > 0) {
        const bad: Array<{ path: string; expected: string | null; actual: string | null }> = []
        for (const name of Object.keys(ifMatch).sort()) {
          const want = ifMatch[name]!
          const actual = await artifactFileSha(id, prev.n, name, env)
          if (
            (actual !== null && (want === null || want !== actual)) ||
            (actual === null && want !== null)
          ) {
            bad.push({ path: name, expected: want, actual })
          }
        }
        if (bad.length > 0) {
          throw new ArtifactError(
            'conflict',
            `conflict: ${bad.map((p) => p.path).join(', ')} changed in version ${prev.n}`,
            { live: prev.n, paths: bad, fileConflict: true },
          )
        }
      }
      let editedPage: { html: string; buffer: Buffer } | undefined
      let editedFiles:
        Map<string, { buf: Buffer | null; remove: boolean; size: number }> | undefined
      if (edits.length > 0) {
        if (!existing || !prev) throw new ArtifactError('not_found', `there is no artifact ${id}`)
        const edited = await applyPublishEdits(join(artifactsDir(env), id), prev, edits)
        editedPage = edited.page
        editedFiles = edited.files
      }
      const page = editedPage ?? (await resolvePublishContent(input, callerDirSafe(caller)))
      const prepareFiles = await prepareSupportingFiles(input.files, callerDirSafe(caller))
      for (const [path, spec] of editedFiles ?? []) prepareFiles.set(path, spec)
      if (!page && !existing) {
        throw new ArtifactError(
          'bad_request',
          'publishing a new artifact needs the page: pass html or file_path',
        )
      }
      const n = (prev?.n ?? 0) + 1
      const folder = join(artifactsDir(env), id)
      const vdir = join(folder, `v${n}`)
      const tmpDir = join(folder, `.v${n}.${process.pid}.${randomBytes(3).toString('hex')}.tmp`)
      await cleanupAbandonedArtifactVersions(folder, existing?.versions ?? [])
      await fs.mkdir(tmpDir, { recursive: true, mode: 0o700 })
      try {
        // 带入上一版全部文件，再应用删除与新增。
        const entries = new Map<string, number>()
        if (prev) {
          for (const f of prev.files) {
            const clean = cleanArtifactPath(f.path)
            await linkOrCopy(
              join(folder, `v${prev.n}`, ...clean.split('/')),
              join(tmpDir, ...clean.split('/')),
            )
            entries.set(clean, f.size)
          }
          if (page === null) {
            await linkOrCopy(join(folder, `v${prev.n}`, 'index.html'), join(tmpDir, 'index.html'))
          }
        }
        for (const [path, spec] of prepareFiles) {
          const dst = join(tmpDir, ...path.split('/'))
          if (spec.remove) {
            if (entries.has(path)) {
              await fs.unlink(dst).catch(() => {})
              entries.delete(path)
            }
            continue
          }
          await fs.mkdir(dirname(dst), { recursive: true, mode: 0o700 })
          // 新版本沿用硬链接复用上一版文件；覆盖同名文件前必须先摘掉链接，避免改坏旧版内容。
          await fs.unlink(dst).catch(() => {})
          await fs.writeFile(dst, spec.buf!, { mode: 0o600 })
          entries.set(path, spec.size)
        }
        let html = page?.html ?? ''
        if (page) {
          await fs.writeFile(join(tmpDir, 'index.html'), page.buffer, { mode: 0o600 })
        } else {
          const prevHtml = await fs.readFile(join(tmpDir, 'index.html'), 'utf8')
          html = prevHtml
        }
        const fileEntries: ArtifactFileEntry[] = [...entries.entries()]
          .map(([path, size]) => ({ path, size }))
          .sort((a, b) => a.path.localeCompare(b.path))
        if (fileEntries.length > ARTIFACT_MAX_FILES) {
          throw new ArtifactError(
            'too_many_files',
            `a version holds at most ${ARTIFACT_MAX_FILES} files beside its page`,
          )
        }
        const total = (page?.buffer.length ?? 0) + fileEntries.reduce((s, f) => s + f.size, 0)
        if (total > ARTIFACT_MAX_VERSION) {
          throw new ArtifactError(
            'too_large',
            `version is ${total} bytes, over the ${ARTIFACT_MAX_VERSION} byte limit`,
          )
        }
        // 目标版本目录已存在时拒绝覆盖保护。
        try {
          await fs.access(vdir)
          throw new ArtifactError('conflict', `artifact ${id} version ${n} already exists`)
        } catch (e) {
          if (e instanceof ArtifactError) throw e
        }
        await fs.rename(tmpDir, vdir)
        const priorStamps = [existing?.updated, prev?.time]
          .map((s) => (s ? Date.parse(s) : NaN))
          .filter((t) => Number.isFinite(t))
        const now = new Date(Math.max(Date.now(), ...priorStamps.map((t) => t + 1))).toISOString()
        const version: ArtifactVersion = {
          n,
          time: now,
          ...(label ? { label } : {}),
          ...(caller.agent ? { agent: caller.agent } : {}),
          ...(callerDirSafe(caller) ? { cwd: callerDirSafe(caller) } : {}),
          files: fileEntries,
          ...(filesDir ? { filesDir } : {}),
          ...(contract || prev?.contract ? { contract: contract || prev!.contract } : {}),
          ...(capabilities !== undefined
            ? { capabilities }
            : prev?.capabilities !== undefined
              ? { capabilities: prev.capabilities }
              : {}),
        }
        const title = clipChars(
          pageTitle(html) ||
            titleArg ||
            existing?.title ||
            clipChars(basename(input.filePath ?? '') || 'artifact', ARTIFACT_MAX_TITLE),
          ARTIFACT_MAX_TITLE,
        )
        const meta: ArtifactMeta = existing
          ? {
              ...existing,
              title,
              ...(descArg
                ? { description: descArg }
                : existing.description
                  ? { description: existing.description }
                  : {}),
              updated: now,
              versions: [...existing.versions, version],
            }
          : {
              id,
              title,
              ...(descArg ? { description: descArg } : {}),
              ...(callerOwnerId(caller) ? { ownerUserId: callerOwnerId(caller)! } : {}),
              created: now,
              updated: now,
              versions: [version],
            }
        if (iconArg !== undefined) {
          if (iconArg) meta.icon = iconArg
          else delete meta.icon
        }
        if (sessionArg !== undefined) {
          if (sessionArg) meta.sessionContext = sessionArg
          else delete meta.sessionContext
        }
        if (input.pinned !== undefined) {
          if (input.pinned) meta.pinned = true
          else delete meta.pinned
        }
        await atomicWrite(join(folder, 'meta.json'), JSON.stringify(meta))
        emitArtifactVersion(id, version.n)
        // 已分享的制品发布新版本后自动刷新分享记录，避免公开页内容与记录/运行能力版本错位。
        if (existing) {
          const { shareArtifactLatest, shareFileExistsCheck } =
            await import('./relay-magpie-artifacts-share.js')
          if (shareFileExistsCheck(id, env)) {
            try {
              await shareArtifactLatest(id, env)
            } catch {
              // 分享刷新失败不回滚已落盘的新版本，也不扩大发布失败面。
            }
          }
        }
        return { meta, version, html }
      } catch (e) {
        await fs.rm(tmpDir, { recursive: true, force: true }).catch(() => {})
        throw e
      }
    } finally {
      await lock.release()
    }
  })
}

function callerDirSafe(caller: ArtifactCaller): string | undefined {
  const d = caller.dir?.trim()
  return d && isAbsolute(d) ? d : undefined
}

async function readDataFile(folder: string): Promise<ArtifactDataFile> {
  try {
    const raw = await fs.readFile(join(folder, 'data.json'), 'utf8')
    const parsed = JSON.parse(raw) as Partial<ArtifactDataFile>
    return {
      version: 1,
      rev: typeof parsed.rev === 'number' ? parsed.rev : 0,
      collections: Array.isArray(parsed.collections) ? parsed.collections : [],
      docs: parsed.docs && typeof parsed.docs === 'object' ? parsed.docs : {},
      docMeta:
        parsed.docMeta && typeof parsed.docMeta === 'object'
          ? (parsed.docMeta as Record<string, ArtifactDocMeta>)
          : {},
    }
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code === 'ENOENT') {
      return { version: 1, rev: 0, collections: [], docs: {}, docMeta: {} }
    }
    throw new ArtifactError(
      'corrupt',
      `artifact data.json can't be read: ${e instanceof Error ? e.message : String(e)}`,
    )
  }
}

function cleanDataPath(raw: string): string {
  const p = raw.trim().replace(/^\/+|\/+$/g, '')
  if (!p) return ''
  const parts = p.split('/')
  for (const seg of parts) {
    if (!seg || seg === '.' || seg === '..' || /[\0-\x1f]/.test(seg)) {
      throw new ArtifactError('bad_path', `data path ${JSON.stringify(raw)} has an invalid segment`)
    }
    if (seg.length > 128) throw new ArtifactError('bad_path', 'data path segment is too long')
  }
  if (p.length > 1024) throw new ArtifactError('bad_path', 'data path is too long')
  return p
}

function isDocPath(clean: string): boolean {
  return clean.split('/').length % 2 === 0
}

function collectionOf(docPath: string): string {
  return docPath.split('/').slice(0, -1).join('/')
}

async function readArtifactDataCount(id: string, env: NodeJS.ProcessEnv): Promise<number> {
  try {
    const d = await readDataFile(join(artifactsDir(env), id))
    return Object.keys(d.docs).length
  } catch {
    return 0
  }
}

/** 供 artifact_check 统计：db 文档数与 data.json 字节数；任一读取失败都按 0 处理（与上游 Stats 忽略错误一致）。 */
export async function artifactDataStats(
  id: string,
  env: NodeJS.ProcessEnv = process.env,
): Promise<{ docs: number; bytes: number }> {
  try {
    const folder = join(artifactsDir(env), id)
    const [raw, d] = await Promise.all([
      fs.readFile(join(folder, 'data.json'), 'utf8'),
      readDataFile(folder),
    ])
    return { docs: Object.keys(d.docs).length, bytes: Buffer.byteLength(raw, 'utf8') }
  } catch {
    return { docs: 0, bytes: 0 }
  }
}

/** 供外壳数据库浏览器使用：按路径排序导出全部文档；读取失败按空表处理。 */
export async function dumpArtifactDocs(
  id: string,
  env: NodeJS.ProcessEnv = process.env,
): Promise<Array<{ path: string; data: Record<string, unknown> }>> {
  try {
    const d = await readDataFile(join(artifactsDir(env), id))
    return Object.keys(d.docs)
      .sort()
      .map((path) => ({ path, data: d.docs[path]! }))
  } catch {
    return []
  }
}

export async function readArtifactDataRev(
  idInput: string,
  env: NodeJS.ProcessEnv = process.env,
  scope?: Pick<ArtifactDataStoreScope, 'folder'>,
): Promise<number> {
  const ref = parseArtifactRef(idInput)
  if (!ref) return 0
  try {
    return (await readDataFile(scope?.folder ?? artifactFolder(ref.id, env))).rev
  } catch {
    return 0
  }
}

export async function readArtifact(
  refInput: string,
  opts: { path?: string; version?: number } = {},
  env: NodeJS.ProcessEnv = process.env,
): Promise<ArtifactReadResult> {
  const ref = parseArtifactRef(refInput)
  if (!ref)
    throw new ArtifactError(
      'bad_ref',
      `artifact ${JSON.stringify(refInput)} isn't an id or address`,
    )
  const meta = await readArtifactMeta(ref.id, env)
  const n = opts.version || ref.version || meta.versions[meta.versions.length - 1]!.n
  const version = meta.versions.find((v) => v.n === n)
  if (!version) throw new ArtifactError('not_found', `artifact ${ref.id} has no version ${n}`)
  const vdir = join(artifactsDir(env), ref.id, `v${n}`)
  const dataCount = await readArtifactDataCount(ref.id, env)
  if (opts.path === undefined) {
    const html = await fs.readFile(join(vdir, 'index.html'), 'utf8')
    return { artifact: meta, version, html, dataCount }
  }
  const clean = cleanArtifactPath(opts.path)
  const target = join(vdir, ...clean.split('/'))
  const buf = await readSourceFile(target, ARTIFACT_MAX_FILE)
  return {
    artifact: meta,
    version,
    fileBase64: buf.toString('base64'),
    fileSize: buf.length,
    filePath: clean,
    dataCount: Math.max(0, dataCount),
  }
}

export interface ArtifactFileStream {
  meta: ArtifactMeta
  version: ArtifactVersion
  filePath: string
  size: number
  absolutePath: string
  stream: ReturnType<typeof createReadStream>
}

export async function openArtifactFile(
  id: string,
  version: number,
  rel?: string,
  env: NodeJS.ProcessEnv = process.env,
): Promise<ArtifactFileStream> {
  const meta = await readArtifactMeta(id, env)
  const n = version || meta.versions[meta.versions.length - 1]!.n
  const ver = meta.versions.find((v) => v.n === n)
  if (!ver) throw new ArtifactError('not_found', `artifact ${id} has no version ${n}`)
  const filePath = rel === undefined || rel === '' ? 'index.html' : cleanArtifactPath(rel)
  const abs = join(artifactsDir(env), id, `v${n}`, ...filePath.split('/'))
  let st
  try {
    st = await fs.stat(abs)
  } catch {
    throw new ArtifactError('not_found', `artifact ${id} has no file ${JSON.stringify(filePath)}`)
  }
  if (!st.isFile())
    throw new ArtifactError('not_found', `artifact ${id} has no file ${JSON.stringify(filePath)}`)
  return {
    meta,
    version: ver,
    filePath,
    size: st.size,
    absolutePath: abs,
    stream: createReadStream(abs),
  }
}

export async function deleteArtifact(
  idInput: string,
  env: NodeJS.ProcessEnv = process.env,
): Promise<ArtifactMeta> {
  const ref = parseArtifactRef(idInput)
  if (!ref)
    throw new ArtifactError('bad_ref', `artifact ${JSON.stringify(idInput)} isn't an id or address`)
  // 对齐上游：删除已分享制品先下线分享链接并清理分享状态；下线失败（包括 share.json 损坏）则保留制品与分享记录，避免丢令牌。
  const { unshareArtifact } = await import('./relay-magpie-artifacts-share.js')
  await unshareArtifact(ref.id, env)
  return withArtifactLock(async () => {
    const lock = await acquireFileLock(join(artifactsDir(env), '.lock'))
    try {
      const meta = await readArtifactMeta(ref.id, env)
      await fs.rm(artifactFolder(ref.id, env), { recursive: true, force: true })
      emitArtifactDeleted(ref.id)
      return meta
    } finally {
      await lock.release()
    }
  })
}

function deepMerge(
  base: Record<string, unknown>,
  patch: Record<string, unknown>,
): Record<string, unknown> {
  const out: Record<string, unknown> = { ...base }
  for (const [k, v] of Object.entries(patch)) {
    if (v === null) continue
    const prev = out[k]
    if (
      v &&
      typeof v === 'object' &&
      !Array.isArray(v) &&
      prev &&
      typeof prev === 'object' &&
      !Array.isArray(prev)
    ) {
      out[k] = deepMerge(prev as Record<string, unknown>, v as Record<string, unknown>)
    } else {
      out[k] = v
    }
  }
  return out
}

function isDeleteSentinel(v: unknown): boolean {
  if (!v || typeof v !== 'object' || Array.isArray(v)) return false
  const obj = v as Record<string, unknown>
  const keys = Object.keys(obj)
  return keys.length === 1 && keys[0] === '__delete__' && obj.__delete__ === true
}

function hasDeleteSentinel(v: unknown): boolean {
  if (isDeleteSentinel(v)) return true
  if (!v || typeof v !== 'object') return false
  if (Array.isArray(v)) return v.some(hasDeleteSentinel)
  return Object.values(v as Record<string, unknown>).some(hasDeleteSentinel)
}

function isFieldOpSentinel(v: unknown): { op: string; obj: Record<string, unknown> } | undefined {
  if (!v || typeof v !== 'object' || Array.isArray(v)) return undefined
  const obj = v as Record<string, unknown>
  return typeof obj.__magpie_op__ === 'string' && obj.__magpie_op__
    ? { op: obj.__magpie_op__, obj }
    : undefined
}

function jsonValueKey(v: unknown): string {
  try {
    return JSON.stringify(v)
  } catch {
    return ''
  }
}

function finiteNumber(v: unknown): number | undefined {
  return typeof v === 'number' && Number.isFinite(v) ? v : undefined
}

/** 解析 FieldValue 哨兵（increment/arrayUnion/arrayRemove/serverTimestamp/delete）与旧 __delete__ 哨兵，对齐上游 applyFieldOps。 */
function applyFieldOps(
  base: Record<string, unknown>,
  patch: Record<string, unknown>,
  nowMs: number,
  isSet: boolean,
): Record<string, unknown> {
  const out: Record<string, unknown> = isSet ? {} : { ...base }
  for (const [k, v] of Object.entries(patch)) {
    if (isDeleteSentinel(v)) {
      if (isSet) {
        throw new ArtifactError('bad_data', '{"__delete__": true} is for update, not set')
      }
      delete out[k]
      continue
    }
    const sentinel = isFieldOpSentinel(v)
    if (sentinel) {
      const { op, obj } = sentinel
      if (op === 'delete') {
        delete out[k]
      } else if (op === 'serverTimestamp') {
        out[k] = new Date(nowMs).toISOString()
      } else if (op === 'increment') {
        const delta = finiteNumber(obj.by)
        if (delta === undefined) {
          throw new ArtifactError(
            'bad_data',
            `FieldValue.increment requires a finite number (field ${JSON.stringify(k)})`,
          )
        }
        const cur = isSet ? 0 : (finiteNumber(out[k]) ?? 0)
        const sum = cur + delta
        if (!Number.isFinite(sum)) {
          throw new ArtifactError(
            'bad_data',
            `FieldValue.increment overflow on field ${JSON.stringify(k)}`,
          )
        }
        out[k] = sum
      } else if (op === 'arrayUnion') {
        const elems = obj.elements
        if (!Array.isArray(elems)) {
          throw new ArtifactError(
            'bad_data',
            `FieldValue.arrayUnion requires an elements array (field ${JSON.stringify(k)})`,
          )
        }
        const cur = !isSet && Array.isArray(out[k]) ? [...(out[k] as unknown[])] : []
        const seen = new Set(cur.map(jsonValueKey))
        for (const item of elems) {
          const jk = jsonValueKey(item)
          if (!seen.has(jk)) {
            seen.add(jk)
            cur.push(item)
          }
        }
        out[k] = cur
      } else if (op === 'arrayRemove') {
        const elems = obj.elements
        if (!Array.isArray(elems)) {
          throw new ArtifactError(
            'bad_data',
            `FieldValue.arrayRemove requires an elements array (field ${JSON.stringify(k)})`,
          )
        }
        const drop = new Set(elems.map(jsonValueKey))
        const existing = !isSet && Array.isArray(out[k]) ? (out[k] as unknown[]) : []
        out[k] = existing.filter((item) => !drop.has(jsonValueKey(item)))
      } else {
        throw new ArtifactError(
          'bad_data',
          `unknown field operator ${JSON.stringify(op)} on field ${JSON.stringify(k)}`,
        )
      }
      continue
    }
    if (v && typeof v === 'object' && !Array.isArray(v)) {
      const pm = v as Record<string, unknown>
      const prev = isSet ? {} : out[k]
      const bm =
        prev && typeof prev === 'object' && !Array.isArray(prev)
          ? (prev as Record<string, unknown>)
          : {}
      out[k] = applyFieldOps(bm, pm, nowMs, isSet)
      continue
    }
    if (Array.isArray(v) && hasDeleteSentinel(v)) {
      throw new ArtifactError(
        'bad_data',
        `{"__delete__": true} cannot be used inside arrays (field ${JSON.stringify(k)})`,
      )
    }
    out[k] = v
  }
  return out
}

function checkDataIfVersion(data: ArtifactDataFile, p: string, raw: unknown): void {
  if (raw === undefined || raw === null) return
  const want = Number(raw)
  if (!Number.isInteger(want) || want < 0) {
    throw new ArtifactError(
      'bad_data',
      'if_version must be >= 0 (0 requires the document not to exist)',
    )
  }
  const exists = p in data.docs
  const version = data.docMeta?.[p]?.version ?? 0
  if (want === 0 && exists) {
    throw new ArtifactError(
      'conflict',
      `${p} already exists at version ${version} (if_version was 0)`,
    )
  }
  if (want > 0 && (!exists || version !== want)) {
    const cur = exists ? version : 0
    throw new ArtifactError('conflict', `${p} is at version ${cur} (if_version was ${want})`)
  }
}

function fieldValue(doc: Record<string, unknown>, field: string): unknown {
  let cur: unknown = doc
  for (const seg of field.split('.')) {
    if (!cur || typeof cur !== 'object' || Array.isArray(cur)) return undefined
    cur = (cur as Record<string, unknown>)[seg]
  }
  return cur
}

function compareValues(a: unknown, b: unknown): number {
  if (typeof a === 'number' && typeof b === 'number') return a - b
  if (typeof a === 'boolean' && typeof b === 'boolean') return Number(a) - Number(b)
  const sa = a === undefined ? '' : String(a)
  const sb = b === undefined ? '' : String(b)
  return sa < sb ? -1 : sa > sb ? 1 : 0
}

function matchesFilter(doc: Record<string, unknown>, f: ArtifactDataFilter): boolean {
  const v = fieldValue(doc, f.field)
  const target = f.value
  switch (f.op) {
    case '==':
      return JSON.stringify(v) === JSON.stringify(target)
    case '!=':
      return JSON.stringify(v) !== JSON.stringify(target)
    case '<':
      return v !== undefined && compareValues(v, target) < 0
    case '<=':
      return v !== undefined && compareValues(v, target) <= 0
    case '>':
      return v !== undefined && compareValues(v, target) > 0
    case '>=':
      return v !== undefined && compareValues(v, target) >= 0
    case 'in':
      return Array.isArray(target) && target.some((t) => JSON.stringify(t) === JSON.stringify(v))
    case 'not-in':
      return Array.isArray(target) && !target.some((t) => JSON.stringify(t) === JSON.stringify(v))
    case 'array-contains':
      return Array.isArray(v) && v.some((t) => JSON.stringify(t) === JSON.stringify(target))
    default:
      throw new ArtifactError('bad_filter', `unknown filter op ${JSON.stringify(f.op)}`)
  }
}

/** 可选存储作用域：分享页等副本用自己的目录与事件通道，不读写原制品的数据。 */
export interface ArtifactDataStoreScope {
  folder: string
  channel: string
  skipCapabilityCheck?: boolean
  readOnly?: boolean
  /** 分享页显式指定规则来源（分享版本的 capabilities.db），不读制品最新版本。 */
  dbCapabilities?: unknown
  /** 分享页/端点里的查看者身份，按 db 规则过滤读与拒绝写。 */
  viewer?: ArtifactDbViewer | null
}

export async function artifactData(
  idInput: string,
  action: string,
  args: Record<string, unknown> = {},
  env: NodeJS.ProcessEnv = process.env,
  scope?: ArtifactDataStoreScope,
  viewer?: ArtifactDbViewer | null,
): Promise<unknown> {
  const ref = parseArtifactRef(idInput)
  if (!ref)
    throw new ArtifactError('bad_ref', `artifact ${JSON.stringify(idInput)} isn't an id or address`)
  const supported = [
    'get',
    'list',
    'query',
    'count',
    'set',
    'update',
    'str_replace',
    'delete',
    'batch',
    'commit_tx',
    'acquire',
    'meta',
  ]
  if (!supported.includes(action)) {
    throw new ArtifactError('bad_action', `action must be one of ${supported.join(', ')}`)
  }
  return withArtifactLock(async () => {
    const lock = await acquireFileLock(join(artifactsDir(env), '.lock'))
    try {
      const scopedViewer = viewer === undefined ? (scope?.viewer ?? null) : viewer
      let latestCapabilities: Record<string, unknown> | undefined
      if (!scope?.skipCapabilityCheck || (scopedViewer && scope?.dbCapabilities === undefined)) {
        const meta = await readArtifactMeta(ref.id, env)
        const latest = meta.versions[meta.versions.length - 1]!
        latestCapabilities = latest.capabilities
        if (!scope?.skipCapabilityCheck && !latest.capabilities?.db) {
          throw new ArtifactError(
            'no_db',
            `artifact ${ref.id} doesn't declare the db capability: publish it with capabilities {"db": {}} first`,
          )
        }
      }
      const dbRules = scopedViewer
        ? compileArtifactDbRuleSet(
            scope?.dbCapabilities !== undefined ? scope.dbCapabilities : latestCapabilities?.db,
          )
        : null
      const viewerCanRead = (path: string): boolean =>
        !scopedViewer || !dbRules || dbRules.can(scopedViewer, path.split('/'), false)
      const viewerCanWrite = (path: string): boolean =>
        !scopedViewer || !dbRules || dbRules.can(scopedViewer, path.split('/'), true)
      const denyWrite = (path: string): never => {
        throw new ArtifactError('invalid_argument', `this viewer can't write ${path}`)
      }
      const folder = scope?.folder ?? artifactFolder(ref.id, env)
      const channel = scope?.channel ?? ref.id
      const data = await readDataFile(folder)
      if (!data.docMeta) data.docMeta = {}
      const readOnly =
        action === 'get' ||
        action === 'list' ||
        action === 'query' ||
        action === 'count' ||
        action === 'meta'
      if (scope?.readOnly && !readOnly) {
        throw new ArtifactError('forbidden', 'this share gives visitors view access only')
      }
      let result: unknown
      const p = cleanDataPath(String(args.path ?? ''))
      if (action === 'meta') {
        // 查看者只能看到自己有权读取的文档元数据，受限前缀的版本与更新时间同样不暴露。
        const docs = scopedViewer
          ? Object.fromEntries(Object.entries(data.docMeta).filter(([key]) => viewerCanRead(key)))
          : data.docMeta
        result = { docs }
      } else if (action === 'get') {
        if (!isDocPath(p))
          throw new ArtifactError(
            'bad_path',
            'get needs a document path (an even number of segments)',
          )
        if (!viewerCanRead(p)) throw new ArtifactError('not_found', `no document at ${p}`)
        const doc = data.docs[p]
        if (!doc) throw new ArtifactError('not_found', `no document at ${p}`)
        result = { id: p.split('/').pop(), ...doc }
      } else if (action === 'list') {
        if (!p) {
          result = { collections: [...data.collections].sort() }
        } else if (!isDocPath(p)) {
          const rows = Object.entries(data.docs)
            .filter(([k]) => collectionOf(k) === p && viewerCanRead(k))
            .map(([k, doc]) => ({ id: k.split('/').pop(), ...doc }))
          result = { documents: rows }
        } else {
          throw new ArtifactError(
            'bad_path',
            'list needs a collection path (an odd number of segments) or no path',
          )
        }
      } else if (action === 'query') {
        if (isDocPath(p))
          throw new ArtifactError(
            'bad_path',
            'query needs a collection path (an odd number of segments)',
          )
        const where = Array.isArray(args.where) ? (args.where as ArtifactDataFilter[]) : []
        if (where.length > 10)
          throw new ArtifactError('bad_query', 'query takes at most 10 filters')
        const orderBy = typeof args.order_by === 'string' ? args.order_by : ''
        const desc = args.desc === true
        const startAfter =
          typeof args.start_after === 'string'
            ? args.start_after
            : typeof args.startAfter === 'string'
              ? args.startAfter
              : ''
        let limit = Number(args.limit ?? 100)
        if (!Number.isInteger(limit) || limit < 1) limit = 100
        if (limit > 1000) limit = 1000
        let rows = Object.entries(data.docs)
          .filter(([k]) => collectionOf(k) === p && viewerCanRead(k))
          .map(([k, doc]) => ({ id: k.split('/').pop()!, doc }))
          .filter((row) => where.every((f) => matchesFilter(row.doc, f)))
        rows.sort((a, b) => {
          const av = orderBy ? fieldValue(a.doc, orderBy) : a.id
          const bv = orderBy ? fieldValue(b.doc, orderBy) : b.id
          const d = compareValues(av, bv)
          return desc ? -d : d
        })
        if (startAfter) {
          const cut = rows.findIndex((row) => row.id === startAfter)
          rows = cut < 0 ? [] : rows.slice(cut + 1)
        }
        rows = rows.slice(0, limit)
        result = rows.map((r) => ({ id: r.id, ...r.doc }))
      } else if (action === 'count') {
        if (isDocPath(p))
          throw new ArtifactError(
            'bad_path',
            'count needs a collection path (an odd number of segments)',
          )
        const where = Array.isArray(args.where) ? (args.where as ArtifactDataFilter[]) : []
        if (where.length > 10)
          throw new ArtifactError('bad_query', 'count takes at most 10 filters')
        const count = Object.entries(data.docs).filter(
          ([k, doc]) =>
            collectionOf(k) === p && viewerCanRead(k) && where.every((f) => matchesFilter(doc, f)),
        ).length
        result = { count }
      } else {
        if (action === 'batch' || action === 'commit_tx') {
          const ops = Array.isArray(args.ops) ? (args.ops as ArtifactDataOp[]) : null
          if (!ops)
            throw new ArtifactError('bad_batch', `${action} needs an ops array of {op, path, data}`)
          if (ops.length > 500)
            throw new ArtifactError('bad_batch', `${action} takes at most 500 writes`)
          const reads =
            action === 'commit_tx' && Array.isArray(args.reads)
              ? (args.reads as ArtifactDataReadCheck[])
              : []
          if (reads.length > 500)
            throw new ArtifactError('bad_batch', 'a transaction has at most 500 read preconditions')
          for (const rc of reads) {
            const readPath = cleanDataPath(String(rc?.path ?? ''))
            if (!isDocPath(readPath))
              throw new ArtifactError(
                'bad_path',
                'a transaction read needs a document path (an even number of segments)',
              )
            if (!viewerCanRead(readPath))
              throw new ArtifactError('invalid_argument', `this viewer can't read ${readPath}`)
            const exists = readPath in data.docs
            const version = data.docMeta?.[readPath]?.version ?? 0
            const wantExists = rc.exists === true
            const wantVersion = Number(rc.version ?? 0)
            if (exists !== wantExists || (exists && version !== wantVersion)) {
              throw new ArtifactError('aborted', `transaction conflict on ${readPath}`)
            }
          }
          if (ops.length === 0) {
            result = { ok: true, rev: data.rev, count: 0 }
          } else {
            const copy: ArtifactDataFile = {
              version: data.version,
              rev: data.rev,
              collections: [...data.collections],
              docs: { ...data.docs },
              docMeta: { ...(data.docMeta ?? {}) },
            }
            const paths: string[] = []
            const now = Date.now()
            for (const one of ops) {
              const opPath = cleanDataPath(String(one.path ?? ''))
              if (isDocPath(opPath) && !viewerCanWrite(opPath)) denyWrite(opPath)
              checkDataIfVersion(copy, opPath, one.if_version)
              applyDataWrite(copy, one.op, opPath, one.data, {}, now)
              paths.push(opPath)
            }
            copy.rev = data.rev + 1
            await atomicWrite(join(folder, 'data.json'), JSON.stringify(copy))
            emitArtifactPaths(channel, paths)
            result = { ok: true, rev: copy.rev, count: ops.length }
          }
        } else if (action === 'acquire') {
          if (!isDocPath(p))
            throw new ArtifactError(
              'bad_path',
              'acquire needs a document path (an even number of segments)',
            )
          const holder = typeof args.holder === 'string' ? args.holder.trim() : ''
          if (!holder || Buffer.byteLength(holder, 'utf8') > 200) {
            throw new ArtifactError('bad_data', 'acquire names its holder, at most 200 bytes')
          }
          if (!viewerCanWrite(p)) denyWrite(p)
          const rawTtl = Number(args.ttlMs)
          const ttlMs =
            Number.isFinite(rawTtl) && rawTtl > 0
              ? Math.min(Math.max(Math.trunc(rawTtl), 1000), 10 * 60 * 1000)
              : 30_000
          const patch =
            args.data && typeof args.data === 'object' && !Array.isArray(args.data)
              ? (args.data as Record<string, unknown>)
              : {}
          const prevDoc = data.docs[p]
          const prevMeta = data.docMeta[p] ?? { version: 0, updated: 0 }
          const now = Date.now()
          if (
            prevDoc &&
            prevMeta.leaseHolder &&
            prevMeta.leaseHolder !== holder &&
            (prevMeta.leaseUntil ?? 0) > now
          ) {
            result = {
              lease: {
                acquired: false,
                expiresAt: new Date(prevMeta.leaseUntil!).toISOString(),
              },
            }
          } else {
            const merged = deepMerge(prevDoc ?? {}, patch)
            const collection = collectionOf(p)
            if (!data.collections.includes(collection)) data.collections.push(collection)
            data.docs[p] = merged
            const version = (prevMeta.version || 0) + 1
            const expires = now + ttlMs
            data.docMeta[p] = {
              version,
              updated: now,
              leaseHolder: holder,
              leaseUntil: expires,
            }
            data.rev += 1
            await atomicWrite(join(folder, 'data.json'), JSON.stringify(data))
            emitArtifactPaths(channel, [p])
            result = {
              lease: {
                acquired: true,
                version,
                expiresAt: new Date(expires).toISOString(),
                holder,
              },
            }
          }
        } else {
          if (isDocPath(p) && !viewerCanWrite(p)) denyWrite(p)
          checkDataIfVersion(data, p, args.if_version)
          applyDataWrite(data, action, p, args.data as Record<string, unknown> | undefined, args)
          data.rev += 1
          await atomicWrite(join(folder, 'data.json'), JSON.stringify(data))
          emitArtifactPaths(channel, [p])
          result = { ok: true, rev: data.rev, path: p }
        }
      }
      if (readOnly) return result
      return result
    } finally {
      await lock.release()
    }
  })
}

function applyDataWrite(
  data: ArtifactDataFile,
  op: string,
  p: string,
  doc?: Record<string, unknown>,
  args: Record<string, unknown> = {},
  now = Date.now(),
): void {
  if (!isDocPath(p))
    throw new ArtifactError('bad_path', `${op} needs a document path (an even number of segments)`)
  const collection = collectionOf(p)
  if (!data.collections.includes(collection)) data.collections.push(collection)
  if (!data.docMeta) data.docMeta = {}
  const bumpMeta = () => {
    const prev = data.docMeta![p]
    data.docMeta![p] = {
      version: (prev?.version ?? 0) + 1,
      updated: now,
      ...(prev?.leaseHolder ? { leaseHolder: prev.leaseHolder } : {}),
      ...(prev?.leaseUntil ? { leaseUntil: prev.leaseUntil } : {}),
    }
  }
  if (op === 'set' || op === 'update') {
    if (!doc || typeof doc !== 'object' || Array.isArray(doc)) {
      throw new ArtifactError('bad_data', `${op} needs data: a JSON object`)
    }
    if (op === 'set') {
      data.docs[p] = applyFieldOps({}, doc, now, true)
    } else {
      const prev = data.docs[p]
      if (!prev) throw new ArtifactError('not_found', `no document at ${p}`)
      data.docs[p] = applyFieldOps(prev, doc, now, false)
    }
    bumpMeta()
    return
  }
  if (op === 'delete') {
    if (!(p in data.docs)) throw new ArtifactError('not_found', `no document at ${p}`)
    delete data.docs[p]
    delete data.docMeta[p]
    return
  }
  if (op === 'str_replace') {
    const oldStr = typeof args.old_str === 'string' ? args.old_str : null
    const newStr = typeof args.new_str === 'string' ? args.new_str : null
    if (oldStr === null || newStr === null)
      throw new ArtifactError('bad_data', 'str_replace needs old_str and new_str')
    if (!oldStr) throw new ArtifactError('bad_data', 'old_str must not be empty')
    const prev = data.docs[p]
    if (!prev) throw new ArtifactError('not_found', `no document at ${p}`)
    const json = JSON.stringify(prev, null, 2)
    const first = json.indexOf(oldStr)
    if (first < 0) throw new ArtifactError('not_found', 'old_str does not appear in the document')
    if (json.indexOf(oldStr, first + oldStr.length) >= 0) {
      throw new ArtifactError('conflict', 'old_str appears more than once in the document')
    }
    const replaced = json.slice(0, first) + newStr + json.slice(first + oldStr.length)
    let parsed: unknown
    try {
      parsed = JSON.parse(replaced)
    } catch {
      throw new ArtifactError('bad_data', 'replacement does not leave valid JSON')
    }
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      throw new ArtifactError('bad_data', 'document must stay a JSON object')
    }
    data.docs[p] = parsed as Record<string, unknown>
    bumpMeta()
    return
  }
  throw new ArtifactError(
    'bad_action',
    `write action ${JSON.stringify(op)} isn't set, update, delete or str_replace`,
  )
}

export function artifactUrlBase(env: NodeJS.ProcessEnv = process.env): string {
  const pub = String(env.RELAY_MAGPIE_PUBLIC_URL ?? env.MAGPIE_PUBLIC_URL ?? '').trim()
  if (pub) return pub.replace(/\/+$/, '')
  return `http://127.0.0.1:${Number(env.PORT ?? 8802)}`
}

export function artifactPageUrl(
  id: string,
  version = 0,
  env: NodeJS.ProcessEnv = process.env,
): string {
  const base = artifactUrlBase(env)
  return `${base}${ARTIFACT_PAGE_PATH}${id}${version > 0 ? `@${version}` : ''}/`
}

export function artifactContentType(path: string): string {
  const ext = extname(path).toLowerCase()
  const types: Record<string, string> = {
    '.html': 'text/html; charset=utf-8',
    '.htm': 'text/html; charset=utf-8',
    '.css': 'text/css; charset=utf-8',
    '.js': 'text/javascript; charset=utf-8',
    '.mjs': 'text/javascript; charset=utf-8',
    '.jsx': 'text/plain; charset=utf-8',
    '.tsx': 'text/plain; charset=utf-8',
    '.ts': 'video/mp2t',
    '.json': 'application/json; charset=utf-8',
    '.svg': 'image/svg+xml',
    '.png': 'image/png',
    '.jpg': 'image/jpeg',
    '.jpeg': 'image/jpeg',
    '.gif': 'image/gif',
    '.webp': 'image/webp',
    '.ico': 'image/x-icon',
    '.txt': 'text/plain; charset=utf-8',
    '.md': 'text/markdown; charset=utf-8',
    '.csv': 'text/csv; charset=utf-8',
    '.pdf': 'application/pdf',
    '.woff': 'font/woff',
    '.woff2': 'font/woff2',
    '.mp3': 'audio/mpeg',
    '.mp4': 'video/mp4',
    '.wasm': 'application/wasm',
  }
  return types[ext] ?? 'application/octet-stream'
}

export function artifactEtag(id: string, version: number): string {
  // 版本不可变，用 id 与版本生成稳定的强 ETag。
  return `"${createHash('sha256').update(`${id}@${version}`).digest('hex').slice(0, 24)}"`
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
