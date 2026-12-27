/**
 * Magpie Artifacts desktop 能力（2026-12-23 第 366 批，对标上游 internal/artifact/desktop_perms.go
 * 与 internal/gateway/artifacts_desktop*.go）。
 *
 * 三层权限：
 * - default：window / os / screen / notification / dialog / clipboard / menu / tray / install，fs 仅限制品自己的 appdata；
 * - app：增加项目目录 fs（.git 与写隐藏文件受限）、shell.openPath/showItemInFolder/trashItem、
 *   globalShortcut；
 * - full：任意路径、childProcess、pty。
 *
 * 只有本机回环 Host 上的查看器外壳可调用（由 API 层校验），命令在收回 Full 或关页 1 分钟后结束。
 * 不另起桌面壳：window/menu/tray/globalShortcut 使用与上游 headless 相同的内存状态控制器；
 * install 的安装态持久化在制品目录的 desktop_install.json，进程重启后由 state 自动恢复，
 * uninstall 删除该记录并回到 available（不写操作系统快捷方式）。
 */
import { spawn, spawnSync, type ChildProcess } from 'node:child_process'
import { createRequire } from 'node:module'
import {
  copyFileSync,
  existsSync,
  lstatSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  realpathSync,
  renameSync,
  rmSync,
  rmdirSync,
  statSync,
  unlinkSync,
  writeFileSync,
} from 'node:fs'
import {
  arch as osArch,
  cpus,
  homedir,
  hostname,
  platform as osPlatform,
  tmpdir,
  totalmem,
  uptime,
  userInfo,
} from 'node:os'
import {
  basename,
  delimiter,
  dirname,
  extname,
  isAbsolute,
  join,
  relative,
  resolve,
  sep,
} from 'node:path'
import { artifactFolder } from './relay-magpie-artifacts.js'

export type DesktopTier = 'default' | 'app' | 'full'

export interface DesktopConfig {
  title: string
  width: number
  height: number
  permissions: string[]
}

export interface DesktopErrorBody {
  code: string
  message: string
}

export type DesktopResponse = { ok: true; value: unknown } | { ok: false; error: DesktopErrorBody }

export interface DesktopEvent {
  id: string
  event: string
  payload: unknown
}

interface DesktopPtyDisposable {
  dispose(): void
}

interface DesktopPtyProc {
  pid: number
  onData(cb: (data: string) => void): DesktopPtyDisposable
  onExit(cb: (ev: { exitCode: number; signal?: number }) => void): DesktopPtyDisposable
  write(data: string): void
  resize(cols: number, rows: number): void
  kill(signal?: string): void
}

interface DesktopPtyModule {
  spawn(
    file: string,
    args: string[] | string,
    options: {
      name?: string
      cols?: number
      rows?: number
      cwd?: string
      env?: Record<string, string>
      useConpty?: boolean
    },
  ): DesktopPtyProc
}

let desktopPtyLoader: (() => Promise<DesktopPtyModule | null>) | null = null

async function loadDesktopPty(): Promise<DesktopPtyModule | null> {
  if (desktopPtyLoader) return desktopPtyLoader().catch(() => null)
  const candidates: Array<() => Promise<unknown>> = [
    () => import('node-pty'),
    async () => createRequire(new URL('../../package.json', import.meta.url))('node-pty'),
    async () => createRequire(join(process.cwd(), 'package.json'))('node-pty'),
  ]
  for (const load of candidates) {
    try {
      const mod = (await load()) as Partial<DesktopPtyModule> & {
        default?: Partial<DesktopPtyModule>
      }
      if (typeof mod.spawn === 'function') return mod as DesktopPtyModule
      if (mod.default && typeof mod.default.spawn === 'function')
        return mod.default as DesktopPtyModule
    } catch {
      // 尝试下一个解析位置；全部失败则回落到管道模拟 PTY
    }
  }
  return null
}

interface DesktopProc {
  child: ChildProcess | null
  stdin: NodeJS.WritableStream | null
  ended: boolean
  pty: boolean
  ptyProc: DesktopPtyProc | null
  ptyDisposables: DesktopPtyDisposable[]
}

interface DesktopState {
  id: string
  options: Record<string, unknown>
  bounds: Record<string, unknown>
  visible: boolean
  regions: Record<string, unknown>[]
  menuID: string
  trayID: string
  dockBadge: string
  shortcuts: Map<string, string>
  procs: Map<string, DesktopProc>
  subs: Set<(ev: DesktopEvent) => void>
  installed: boolean
  watcher: NodeJS.Timeout | null
  aloneSince: number
}

const DESKTOP_PERMS_FILE = 'desktop_perms.json'
const DESKTOP_INSTALL_FILE = 'desktop_install.json'
const DESKTOP_APP_DIR = 'appdata'
const DESKTOP_READ_MOST = 64 << 20
const DESKTOP_COPY_MOST = 512 << 20
const DESKTOP_DATA_MOST = 512 << 20
const DESKTOP_DATA_FILES = 20_000
const DESKTOP_OPTIONS_MOST = 64
const DESKTOP_OPTION_TEXT = 512
const DESKTOP_PROCS_MOST = 64
const DESKTOP_EXEC_MOST = 8 << 20
const DESKTOP_EXEC_TIMEOUT_DEFAULT = 30_000
const DESKTOP_EXEC_TIMEOUT_MAX = 120_000
const DESKTOP_WATCH_EVERY = 5_000
const DESKTOP_ALONE_MS = 60_000
const DESKTOP_EVENT_MAX = 256
const DESKTOP_CLIPBOARD_MOST = 4 << 20
const DESKTOP_DIALOG_TIMEOUT = 5 * 60_000
const DESKTOP_NATIVE_OUT_MOST = 16 << 20
const DESKTOP_DLG_TITLE_ENV = 'MAGPIE_DLG_TITLE'
const DESKTOP_DLG_DEFAULT_ENV = 'MAGPIE_DLG_DEFAULT'

const states = new Map<string, DesktopState>()
const rooms = new Map<string, { bytes: number; files: number; at: number }>()
let callSeq = 0
let desktopDialogBusy = false

interface DesktopNativeRunOpts {
  input?: string | Buffer
  env?: NodeJS.ProcessEnv
  timeoutMs?: number
  maxStdout?: number
}

interface DesktopNativeRunResult {
  ok: boolean
  stdout: Buffer
  stderr: string
  code: number | null
  enoent: boolean
  timedOut: boolean
  overflow: boolean
}

type DesktopNativeRunner = (
  bin: string,
  args: string[],
  opts?: DesktopNativeRunOpts,
) => Promise<DesktopNativeRunResult>
type DesktopNativeFinder = (bin: string) => string | null

let desktopNativePlatform: NodeJS.Platform = process.platform
let desktopNativeRun: DesktopNativeRunner = runDesktopNative
let desktopNativeFind: DesktopNativeFinder = findDesktopExecutable

function runDesktopNative(
  bin: string,
  args: string[],
  opts: DesktopNativeRunOpts = {},
): Promise<DesktopNativeRunResult> {
  return new Promise((resolveRun) => {
    let done = false
    let timedOut = false
    let overflow = false
    let code: number | null = null
    let enoent = false
    let stderr = ''
    let timer: NodeJS.Timeout | null = null
    const out: Buffer[] = []
    let outLen = 0
    const maxOut = opts.maxStdout ?? DESKTOP_NATIVE_OUT_MOST
    const finish = (ok: boolean) => {
      if (done) return
      done = true
      if (timer) clearTimeout(timer)
      resolveRun({
        ok,
        stdout: Buffer.concat(out),
        stderr: stderr.slice(0, 4096),
        code,
        enoent,
        timedOut,
        overflow,
      })
    }
    let child: ChildProcess
    try {
      child = spawn(bin, args, {
        windowsHide: true,
        stdio: ['pipe', 'pipe', 'pipe'],
        env: opts.env ?? process.env,
      })
    } catch (e) {
      enoent = (e as NodeJS.ErrnoException)?.code === 'ENOENT'
      finish(false)
      return
    }
    timer = opts.timeoutMs
      ? setTimeout(() => {
          timedOut = true
          try {
            child.kill()
          } catch {
            // 进程可能已经退出
          }
        }, opts.timeoutMs)
      : null
    child.stdout?.on('data', (chunk: Buffer | string) => {
      const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk)
      const room = maxOut - outLen
      if (room <= 0) {
        overflow = true
        return
      }
      const part = buf.length > room ? buf.subarray(0, room) : buf
      if (part.length < buf.length) overflow = true
      out.push(part)
      outLen += part.length
    })
    child.stderr?.on('data', (chunk: Buffer | string) => {
      if (stderr.length < 4096) stderr += chunk.toString()
    })
    child.on('error', (e: NodeJS.ErrnoException) => {
      if (e && e.code === 'ENOENT') enoent = true
      finish(false)
    })
    child.on('close', (c) => {
      code = c
      finish(c === 0 && !timedOut && !overflow)
    })
    child.stdin?.on('error', () => {
      // 命令不存在或提前退出时写入 stdin 可能 EPIPE
    })
    if (opts.input !== undefined) child.stdin?.end(opts.input)
    else child.stdin?.end()
  })
}

function findDesktopExecutable(bin: string): string | null {
  for (const dir of (process.env.PATH || '').split(delimiter)) {
    if (!dir) continue
    const file = join(dir, bin)
    try {
      if (statSync(file).isFile()) return file
    } catch {
      // 继续查找下一个目录
    }
  }
  return null
}

/** 测试钩子：替换平台、进程执行与可执行文件查找，避免单测打开真实系统弹窗。 */
export function setDesktopNativeHooksForTest(
  hooks: {
    platform?: NodeJS.Platform
    run?: DesktopNativeRunner
    find?: DesktopNativeFinder
  } = {},
): void {
  desktopNativePlatform = hooks.platform ?? process.platform
  desktopNativeRun = hooks.run ?? runDesktopNative
  desktopNativeFind = hooks.find ?? findDesktopExecutable
}

export function parseDesktopTier(raw: string): DesktopTier | null {
  const s = raw.trim().toLowerCase()
  if (s === 'default' || s === 'app' || s === 'full') return s
  return null
}

function tierRank(t: DesktopTier): number {
  return t === 'full' ? 3 : t === 'app' ? 2 : 1
}

export function desktopTierAllows(held: DesktopTier, need: DesktopTier): boolean {
  return tierRank(held) >= tierRank(need)
}

export function requiredDesktopTier(module: string, method: string): DesktopTier {
  if (module === 'childProcess' || module === 'pty') return 'full'
  if (module === 'shell' || module === 'globalShortcut') return 'app'
  if (module === 'window') {
    if (method === 'setIgnoreMouseEvents' || method === 'setVisibleOnAllWorkspaces') return 'app'
    return 'default'
  }
  return 'default'
}

/** 校验 desktop 声明；与上游 json.Unmarshal 到 DesktopConfig 后检查尺寸同口径。 */
export function validateDesktopConfig(raw: unknown): DesktopConfig {
  const cfg: DesktopConfig = { title: '', width: 0, height: 0, permissions: [] }
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    throw new Error('it is {} or {"width": 1000, "height": 700, "permissions": ["app"]}')
  }
  const r = raw as Record<string, unknown>
  if (r.title !== undefined) {
    if (typeof r.title !== 'string') {
      throw new Error('desktop.title must be a string')
    }
    cfg.title = r.title
  }
  for (const key of ['width', 'height'] as const) {
    if (r[key] === undefined) continue
    const v = r[key]
    if (typeof v !== 'number' || !Number.isFinite(v) || !Number.isInteger(v)) {
      throw new Error('it is {} or {"width": 1000, "height": 700, "permissions": ["app"]}')
    }
    cfg[key] = v
  }
  if (r.permissions !== undefined) {
    if (!Array.isArray(r.permissions) || r.permissions.some((p) => typeof p !== 'string')) {
      throw new Error('desktop.permissions must be an array of strings')
    }
    cfg.permissions = r.permissions.slice() as string[]
  }
  if (cfg.width < 0 || cfg.width > 7680 || cfg.height < 0 || cfg.height > 4320) {
    throw new Error('desktop window dimensions must be positive and within screen bounds')
  }
  return cfg
}

export function parseDesktopConfig(raw: unknown): DesktopConfig {
  try {
    return validateDesktopConfig(raw)
  } catch {
    return { title: '', width: 0, height: 0, permissions: [] }
  }
}

function desktopPermsPath(id: string): string {
  return join(artifactFolder(id), DESKTOP_PERMS_FILE)
}

export function readDesktopTier(id: string): DesktopTier {
  let raw: string
  try {
    raw = readFileSync(desktopPermsPath(id), 'utf8')
  } catch {
    return 'default'
  }
  try {
    const rec = JSON.parse(raw) as { tier?: unknown; viewer?: unknown }
    if (rec && rec.viewer === true && typeof rec.tier === 'string') {
      return parseDesktopTier(rec.tier) ?? 'default'
    }
  } catch {
    // 坏记录按默认处理并重新询问
  }
  return 'default'
}

export function writeDesktopTier(id: string, tier: DesktopTier): boolean {
  const folder = artifactFolder(id)
  if (!existsSync(join(folder, 'meta.json'))) return false
  if (!parseDesktopTier(tier)) throw new Error(`invalid desktop tier ${JSON.stringify(tier)}`)
  const body = JSON.stringify(
    {
      tier,
      updatedAt: new Date().toISOString().replace(/\.\d{3}Z$/, 'Z'),
      viewer: true,
    },
    null,
    2,
  )
  const target = join(folder, DESKTOP_PERMS_FILE)
  const tmp = join(folder, `.desktop_perms.${process.pid}.${++callSeq}.tmp`)
  writeFileSync(tmp, body, { mode: 0o600 })
  renameSync(tmp, target)
  return true
}

export function desktopAppDataDir(id: string): string {
  const dir = join(artifactFolder(id), DESKTOP_APP_DIR)
  mkdirSync(dir, { recursive: true, mode: 0o700 })
  return dir
}

export interface DesktopInstallRecord {
  id: string
  title: string
  url: string
  installedAt: string
}

function desktopInstallPath(id: string): string {
  return join(artifactFolder(id), DESKTOP_INSTALL_FILE)
}

export function readDesktopInstallRecord(id: string): DesktopInstallRecord | null {
  try {
    const rec = JSON.parse(
      readFileSync(desktopInstallPath(id), 'utf8'),
    ) as Partial<DesktopInstallRecord>
    if (!rec || rec.id !== id || typeof rec.installedAt !== 'string') return null
    return {
      id,
      title: typeof rec.title === 'string' ? rec.title : 'Artifact',
      url: typeof rec.url === 'string' ? rec.url : `/a/${id}/`,
      installedAt: rec.installedAt,
    }
  } catch {
    return null
  }
}

function writeDesktopInstallRecord(id: string, title: string): DesktopInstallRecord {
  const folder = artifactFolder(id)
  if (!existsSync(join(folder, 'meta.json'))) throw new Error('artifact not found')
  const rec: DesktopInstallRecord = {
    id,
    title: title || 'Artifact',
    url: `/a/${id}/`,
    installedAt: new Date().toISOString().replace(/\.\d{3}Z$/, 'Z'),
  }
  const target = desktopInstallPath(id)
  const tmp = join(folder, `.desktop_install.${process.pid}.${++callSeq}.tmp`)
  writeFileSync(tmp, JSON.stringify(rec, null, 2), { mode: 0o600 })
  renameSync(tmp, target)
  return rec
}

function deleteDesktopInstallRecord(id: string): boolean {
  try {
    unlinkSync(desktopInstallPath(id))
    return true
  } catch {
    return false
  }
}

function desktopErr(code: string, message: string): DesktopResponse {
  return { ok: false, error: { code, message } }
}

function desktopOK(value: unknown): DesktopResponse {
  return { ok: true, value }
}

function argAt(args: unknown[], i: number): unknown {
  return i < args.length ? args[i] : undefined
}

function argStr(args: unknown[], i: number): string {
  const v = argAt(args, i)
  return typeof v === 'string' ? v : ''
}

function argMap(args: unknown[], i: number): Record<string, unknown> | null {
  const v = argAt(args, i)
  return v && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, unknown>) : null
}

function argItems(args: unknown[], i: number): Record<string, unknown>[] {
  const v = argAt(args, i)
  const arr = Array.isArray(v) ? v : []
  const out: Record<string, unknown>[] = []
  for (const it of arr) {
    if (it && typeof it === 'object' && !Array.isArray(it) && out.length < DESKTOP_EVENT_MAX) {
      out.push(it as Record<string, unknown>)
    }
  }
  return out
}

function stripUnicodeFormat(s: string): string {
  return s.replace(/\p{Cf}/gu, '')
}

function errText(e: unknown): string {
  return e instanceof Error ? e.message : String(e)
}

function errCode(e: unknown): string {
  return (e as NodeJS.ErrnoException | null)?.code ?? ''
}

function resolveDeepestSymlink(p: string): string {
  let cur = resolve(p)
  const tail: string[] = []
  for (;;) {
    try {
      const real = realpathSync.native(cur)
      return tail.length ? resolve(real, ...tail.slice().reverse()) : real
    } catch {
      // 继续找最近存在的父目录
    }
    const parent = dirname(cur)
    if (parent === cur) return p
    tail.push(basename(cur))
    cur = parent
  }
}

function withinDir(root: string, target: string): boolean {
  if (!root) return false
  const absRoot = resolveDeepestSymlink(resolve(root))
  const absTarget = resolveDeepestSymlink(resolve(target))
  const rel = relative(absRoot, absTarget)
  return rel === '' || (!rel.startsWith('..') && !isAbsolute(rel))
}

const WIN_RESERVED = /^(con|prn|aux|nul|com[1-9]|lpt[1-9])(\..*)?$/i

function localRelOk(rel: string): boolean {
  if (rel === '.') return true
  if (!rel || rel === '..' || rel.startsWith(`..${sep}`) || isAbsolute(rel)) return false
  if (rel.includes('\0')) return false
  if (process.platform === 'win32') {
    for (const part of rel.split(/[\\/]+/)) {
      if (!part) continue
      if (/[<>:"|?*]/.test(part)) return false
      if (part.endsWith('.') || part.endsWith(' ')) return false
      if (WIN_RESERVED.test(part)) return false
    }
  }
  return true
}

function relInDir(dir: string, target: string): string | null {
  if (!dir || !isAbsolute(dir) || !isAbsolute(target)) return null
  const rel = relative(dir, target)
  if (rel !== '' && localRelOk(rel)) return rel
  if (rel === '') return '.'
  let realDir: string
  try {
    realDir = realpathSync.native(dir)
  } catch {
    return null
  }
  const cleanTarget = resolve(target)
  try {
    if (realpathSync.native(cleanTarget) === realDir) return '.'
  } catch {
    // 目标还未存在，按最深存在的父级展开
  }
  const at = join(resolveDeepestSymlink(dirname(cleanTarget)), basename(cleanTarget))
  const next = relative(realDir, at)
  if (next === '') return '.'
  return localRelOk(next) ? next : null
}

interface DesktopPlace {
  id: string
  root: string
  abs: string
  rel: string
  top: boolean
  full: boolean
}

function desktopAt(
  id: string,
  filesDir: string,
  tier: DesktopTier,
  rawPath: string,
): { ok: true; place: DesktopPlace } | { ok: false; res: DesktopResponse } {
  const raw = rawPath.trim()
  if (!raw || raw.includes('\0'))
    return { ok: false, res: desktopErr('EINVAL', 'EINVAL: path cannot be empty') }
  let appDir: string
  try {
    appDir = desktopAppDataDir(id)
  } catch {
    return { ok: false, res: desktopErr('EIO', "the page's own folder can't be made") }
  }
  let abs: string
  if (isAbsolute(raw)) abs = resolve(raw)
  else if (raw.startsWith('~/')) abs = resolve(join(homedir(), raw.slice(2)))
  else abs = resolve(join(appDir, raw))

  if (withinDir(appDir, abs)) {
    // appdata 自身也在其内
  } else if (filesDir && withinDir(filesDir, abs)) {
    if (!desktopTierAllows(tier, 'app')) {
      return {
        ok: false,
        res: desktopErr('EPERM', 'EPERM: accessing project files requires App Access permission'),
      }
    }
  } else if (!desktopTierAllows(tier, 'full')) {
    return {
      ok: false,
      res: desktopErr(
        'EPERM',
        'EPERM: accessing paths outside the app folder requires Full Computer Access permission',
      ),
    }
  }

  if (tier === 'full') {
    let top = false
    for (const dir of [appDir, filesDir]) {
      if (dir && relInDir(dir, abs) === '.') top = true
    }
    const rel = relative(appDir, abs).split(sep).join('/')
    return {
      ok: true,
      place: {
        id: '',
        root: '',
        abs,
        rel: localRelOk(rel) ? rel : basename(abs),
        top,
        full: true,
      },
    }
  }

  const inApp = withinDir(appDir, abs)
  const root = inApp ? appDir : filesDir
  if (!root) return { ok: false, res: desktopErr('ENOENT', 'the folder can be opened') }
  const rel = relInDir(root, abs)
  if (rel === null) {
    return {
      ok: false,
      res: desktopErr('EPERM', 'EPERM: that path leads out of the folder this page may use'),
    }
  }
  let realRoot: string
  try {
    realRoot = realpathSync.native(root)
  } catch {
    return { ok: false, res: desktopErr('ENOENT', "the folder can't be opened") }
  }
  if (!withinDir(realRoot, resolveDeepestSymlink(abs))) {
    return {
      ok: false,
      res: desktopErr('EPERM', 'EPERM: that path leads out of the folder this page may use'),
    }
  }
  return {
    ok: true,
    place: {
      id: inApp ? id : '',
      root,
      abs: join(root, rel),
      rel: rel.split(sep).join('/'),
      top: rel === '.',
      full: false,
    },
  }
}

function realInsideRoot(place: DesktopPlace): boolean {
  if (place.full || !place.root) return true
  try {
    const realRoot = realpathSync.native(place.root)
    return withinDir(realRoot, resolveDeepestSymlink(place.abs))
  } catch {
    return false
  }
}

function isGitPart(part: string): boolean {
  let p = stripUnicodeFormat(part)
  if (process.platform === 'win32') p = p.replace(/[. ]+$/, '')
  return p.toLowerCase() === '.git'
}

function refused(place: DesktopPlace, write: boolean): DesktopResponse | null {
  if (!place.root || place.id) return null // 非项目目录
  const parts = place.rel.split(/[\\/]+/).filter(Boolean)
  let realBase = ''
  try {
    realBase = realpathSync.native(place.root)
  } catch {
    return desktopErr('EIO', "the project's folder can't be read")
  }
  let q = place.rel
  for (;;) {
    const at = join(place.root, q)
    try {
      const real = realpathSync.native(at)
      const rel = relative(realBase, real)
      if (rel && !localRelOk(rel)) {
        return desktopErr('EPERM', 'EPERM: that path leads out of the project')
      }
      parts.push(...rel.split(/[\\/]+/).filter(Boolean))
      break
    } catch {
      try {
        lstatSync(at)
        if (write) return desktopErr('EPERM', 'EPERM: that path is a broken link')
      } catch (e) {
        if (errCode(e) !== 'ENOENT') {
          // 不存在或无权限时继续向上找到已存在父级
        }
      }
    }
    if (q === '.' || q === '') break
    const parent = dirname(q)
    if (parent === q) break
    q = parent
  }
  for (const rawPart of parts) {
    const part = stripUnicodeFormat(rawPart)
    if (isGitPart(part)) {
      return desktopErr(
        'EPERM',
        "EPERM: .git is out of a page's reach without Full Computer Access",
      )
    }
    if (write && part !== '.' && part.startsWith('.')) {
      return desktopErr(
        'EPERM',
        'EPERM: writing a hidden file or folder of the project requires Full Computer Access permission',
      )
    }
  }
  return null
}

function measureAppData(dir: string): { bytes: number; files: number } {
  let bytes = 0
  let files = 0
  const walk = (cur: string) => {
    let entries: import('node:fs').Dirent[]
    try {
      entries = readdirSync(cur, { withFileTypes: true })
    } catch {
      return
    }
    for (const ent of entries) {
      files++
      const p = join(cur, ent.name)
      try {
        if (ent.isFile()) bytes += statSync(p).size
        else if (ent.isDirectory()) walk(p)
      } catch {
        // 忽略竞态删除
      }
    }
  }
  walk(dir)
  return { bytes, files }
}

function roomFor(place: DesktopPlace, bytes: number): DesktopResponse | null {
  if (!place.id) return null
  const files = place.rel.split('/').length || 1
  let use = rooms.get(place.id)
  const fits = (u: { bytes: number; files: number }) =>
    u.bytes + bytes <= DESKTOP_DATA_MOST && u.files + files <= DESKTOP_DATA_FILES
  if (!use || Date.now() - use.at > 10_000 || !fits(use)) {
    const measured = measureAppData(place.root)
    use = { ...measured, at: Date.now() }
    rooms.set(place.id, use)
  }
  if (!fits(use)) {
    return desktopErr('ENOSPC', "ENOSPC: a page's own folder holds at most 512 MiB in 20,000 files")
  }
  use.bytes += bytes
  use.files += files
  return null
}

function errNo(code: string, message: string): DesktopResponse {
  return desktopErr(code, message)
}

function ensurePlaceReal(place: DesktopPlace): DesktopResponse | null {
  if (!realInsideRoot(place)) {
    return desktopErr('EPERM', 'EPERM: that path leads out of the folder this page may use')
  }
  return null
}

function openRegular(
  place: DesktopPlace,
): { ok: true; size: number } | { ok: false; res: DesktopResponse } {
  const denied = ensurePlaceReal(place)
  if (denied) return { ok: false, res: denied }
  let st: import('node:fs').Stats
  try {
    st = statSync(place.abs)
  } catch (e) {
    return { ok: false, res: errNo('ENOENT', errText(e)) }
  }
  if (st.isDirectory()) return { ok: false, res: errNo('EISDIR', "that isn't a file") }
  if (!st.isFile()) return { ok: false, res: errNo('EINVAL', "that isn't a file") }
  return { ok: true, size: st.size }
}

function writePlace(place: DesktopPlace, data: Buffer, append: boolean): DesktopResponse | null {
  if (place.top) return desktopErr('EINVAL', "that isn't a file")
  const denied = ensurePlaceReal(place)
  if (denied) return denied
  try {
    try {
      const st = statSync(place.abs)
      if (!st.isFile()) return desktopErr('EINVAL', "that isn't a file")
    } catch (e) {
      if (errCode(e) !== 'ENOENT') throw e
    }
    const dir = dirname(place.abs)
    if (dir && dir !== dirname(dir) && place.rel.includes('/')) {
      mkdirSync(dir, { recursive: true, mode: 0o700 })
    }
    if (append) writeFileSync(place.abs, data, { flag: 'a', mode: 0o600 })
    else writeFileSync(place.abs, data, { mode: 0o600 })
    return null
  } catch (e) {
    return desktopErr('EIO', errText(e))
  }
}

function copyPlace(src: DesktopPlace, dst: DesktopPlace): DesktopResponse | null {
  const read = openRegular(src)
  if (!read.ok) return read.res
  if (!dst.full && !src.full && dst.top)
    return desktopErr('EPERM', 'EPERM: the folder itself stays')
  try {
    const a = statSync(src.abs)
    const b = statSync(dst.abs)
    if ((a.dev === b.dev && a.ino === b.ino) || src.abs === dst.abs) return null
  } catch {
    // 目标不存在
  }
  const size = read.size
  if (dst.root && size > DESKTOP_COPY_MOST) {
    return desktopErr('EFBIG', 'a copy is at most 512 MiB')
  }
  const noRoom = roomFor(dst, size)
  if (noRoom) return noRoom
  const denied = ensurePlaceReal(dst)
  if (denied) return denied
  if (dst.top) return desktopErr('EPERM', 'EPERM: the folder itself stays')
  try {
    copyFileSync(src.abs, dst.abs)
    return null
  } catch (e) {
    return desktopErr('EIO', errText(e))
  }
}

function handleDesktopFS(
  id: string,
  filesDir: string,
  tier: DesktopTier,
  method: string,
  args: unknown[],
): DesktopResponse {
  let raw = argStr(args, 0)
  let write = false
  switch (method) {
    case 'readdir':
      raw = raw || '.'
      break
    case 'readFile':
    case 'stat':
    case 'lstat':
    case 'exists':
    case 'realpath':
    case 'copyFile':
      break
    case 'writeFile':
    case 'appendFile':
    case 'mkdir':
    case 'rm':
    case 'rmdir':
    case 'rename':
      write = true
      break
    default:
      return desktopErr('EINVAL', 'unknown fs method ' + method)
  }
  const at = desktopAt(id, filesDir, tier, raw)
  if (!at.ok) return at.res
  const place = at.place
  const no = refused(place, write) ?? ensurePlaceReal(place)
  if (no) return no
  const opts = argMap(args, 1)
  switch (method) {
    case 'readFile': {
      const read = openRegular(place)
      if (!read.ok) return read.res
      if (read.size > DESKTOP_READ_MOST) return desktopErr('EFBIG', 'a file read is at most 64 MiB')
      let buf: Buffer
      try {
        buf = readFileSync(place.abs)
      } catch (e) {
        return desktopErr('EIO', errText(e))
      }
      if (buf.length > DESKTOP_READ_MOST)
        return desktopErr('EFBIG', 'a file read is at most 64 MiB')
      let enc = argStr(args, 1)
      if (opts && typeof opts.encoding === 'string') enc = opts.encoding
      if (enc.toLowerCase() === 'base64') return desktopOK(buf.toString('base64'))
      return desktopOK(buf.toString('utf8'))
    }
    case 'writeFile':
    case 'appendFile': {
      const data = argStr(args, 1)
      if (place.top) return desktopErr('EINVAL', "that isn't a file")
      const bytes = Buffer.byteLength(data, 'utf8')
      const noRoom = roomFor(place, bytes)
      if (noRoom) return noRoom
      const err = writePlace(place, Buffer.from(data, 'utf8'), method === 'appendFile')
      if (err) return err
      return desktopOK(true)
    }
    case 'readdir': {
      let st: import('node:fs').Stats
      try {
        st = statSync(place.abs)
      } catch (e) {
        return desktopErr('ENOENT', errText(e))
      }
      if (!st.isDirectory()) return desktopErr('ENOTDIR', "that isn't a folder")
      let names: string[]
      try {
        names = readdirSync(place.abs)
      } catch (e) {
        return desktopErr('EIO', errText(e))
      }
      const project = Boolean(place.root && !place.id)
      const out = names
        .filter((name) => !project || !isGitPart(name))
        .sort((a, b) => (a < b ? -1 : a > b ? 1 : 0))
      return desktopOK(out)
    }
    case 'stat':
    case 'lstat': {
      let st: import('node:fs').Stats
      try {
        st = method === 'lstat' ? lstatSync(place.abs) : statSync(place.abs)
      } catch (e) {
        return desktopErr('ENOENT', errText(e))
      }
      return desktopOK({
        size: st.size,
        isFile: st.isFile(),
        isDirectory: st.isDirectory(),
        mtimeMs: st.mtimeMs,
      })
    }
    case 'exists': {
      try {
        statSync(place.abs)
        return desktopOK(true)
      } catch {
        return desktopOK(false)
      }
    }
    case 'mkdir': {
      const noRoom = roomFor(place, 0)
      if (noRoom) return noRoom
      try {
        if (opts && opts.recursive === true) {
          if (!place.top) mkdirSync(place.abs, { recursive: true, mode: 0o700 })
        } else {
          mkdirSync(place.abs, { mode: 0o700 })
        }
      } catch (e) {
        return desktopErr('EIO', errText(e))
      }
      return desktopOK(true)
    }
    case 'rm':
    case 'rmdir': {
      if (place.top) return desktopErr('EPERM', 'EPERM: the folder itself stays')
      try {
        if (method === 'rm' && opts && opts.recursive === true) {
          rmSync(place.abs, { recursive: true, force: false })
        } else {
          let isDir = false
          try {
            isDir = lstatSync(place.abs).isDirectory()
          } catch {
            // 交给删除报错
          }
          if (isDir) rmdirSync(place.abs)
          else unlinkSync(place.abs)
        }
      } catch (e) {
        if (!(opts && opts.force === true && errCode(e) === 'ENOENT')) {
          return desktopErr('EIO', errText(e))
        }
      }
      return desktopOK(true)
    }
    case 'rename':
    case 'copyFile': {
      const toAt = desktopAt(id, filesDir, tier, argStr(args, 1))
      if (!toAt.ok) return toAt.res
      const to = toAt.place
      const toNo = refused(to, true) ?? ensurePlaceReal(to)
      if (toNo) return toNo
      if (to.top || place.top) return desktopErr('EPERM', 'EPERM: the folder itself stays')
      if (method === 'copyFile') {
        const err = copyPlace(place, to)
        return err ?? desktopOK(true)
      }
      if (place.root === to.root) {
        try {
          renameSync(place.abs, to.abs)
        } catch (e) {
          return desktopErr('EIO', errText(e))
        }
        return desktopOK(true)
      }
      const err = copyPlace(place, to)
      if (err) return err
      try {
        unlinkSync(place.abs)
      } catch (e) {
        return desktopErr('EIO', errText(e))
      }
      return desktopOK(true)
    }
    default: {
      // realpath
      let real: string
      try {
        real = realpathSync.native(place.abs)
      } catch {
        return desktopErr('ENOENT', 'no such file or folder')
      }
      if (place.id && !desktopTierAllows(tier, 'app')) {
        const rel = relInDir(place.root, real)
        if (rel === null) {
          return desktopErr('EPERM', "EPERM: that path leads out of the page's folder")
        }
        return desktopOK(rel.split(sep).join('/'))
      }
      return desktopOK(real)
    }
  }
}

const DESKTOP_OPENS = new Set([
  '.png',
  '.jpg',
  '.jpeg',
  '.gif',
  '.webp',
  '.bmp',
  '.tif',
  '.tiff',
  '.heic',
  '.avif',
  '.mp3',
  '.m4a',
  '.wav',
  '.flac',
  '.ogg',
  '.mp4',
  '.m4v',
  '.mov',
  '.webm',
  '.mkv',
  '.pdf',
  '.txt',
  '.md',
  '.csv',
  '.tsv',
  '.log',
  '.json',
])

function shellOpenCommand(target: string): boolean {
  try {
    if (process.platform === 'win32') {
      spawn('cmd.exe', ['/C', 'start', '', target], {
        detached: true,
        stdio: 'ignore',
        windowsHide: true,
      }).unref()
    } else if (process.platform === 'darwin') {
      spawn('open', [target], { detached: true, stdio: 'ignore' }).unref()
    } else {
      spawn('xdg-open', [target], { detached: true, stdio: 'ignore' }).unref()
    }
    return true
  } catch {
    return false
  }
}

function shellRevealCommand(target: string): boolean {
  try {
    if (process.platform === 'win32') {
      spawn('explorer.exe', [`/select,${target}`], {
        detached: true,
        stdio: 'ignore',
        windowsHide: true,
      }).unref()
    } else if (process.platform === 'darwin') {
      spawn('open', ['-R', target], { detached: true, stdio: 'ignore' }).unref()
    } else {
      spawn('xdg-open', [dirname(target)], { detached: true, stdio: 'ignore' }).unref()
    }
    return true
  } catch {
    return false
  }
}

function shellTrashCommand(target: string): { ok: boolean; code?: string; message?: string } {
  try {
    if (process.platform === 'win32') {
      const script =
        'Add-Type -AssemblyName Microsoft.VisualBasic; ' +
        '$p=$env:MAGPIE_TRASH_PATH; ' +
        'if ([System.IO.Directory]::Exists($p)) { [Microsoft.VisualBasic.FileIO.FileSystem]::DeleteDirectory($p, "OnlyErrorDialogs", "SendToRecycleBin") } ' +
        'elseif ([System.IO.File]::Exists($p)) { [Microsoft.VisualBasic.FileIO.FileSystem]::DeleteFile($p, "OnlyErrorDialogs", "SendToRecycleBin") } ' +
        'else { exit 2 }'
      const r = spawnSync(
        'powershell.exe',
        ['-NoProfile', '-NonInteractive', '-WindowStyle', 'Hidden', '-Command', script],
        {
          env: { ...process.env, MAGPIE_TRASH_PATH: target },
          windowsHide: true,
          timeout: 15000,
        },
      )
      if (r.status === 0) return { ok: true }
      if (r.status === 2) return { ok: false, code: 'ENOENT', message: 'no such file or folder' }
      return {
        ok: false,
        code: 'ENOTSUP',
        message: 'the system trash is not available, so nothing was removed',
      }
    }
    if (process.platform === 'darwin') {
      const r = spawnSync(
        'osascript',
        [
          '-e',
          'tell application "Finder" to delete POSIX file (system attribute "MAGPIE_TRASH_PATH")',
        ],
        {
          env: { ...process.env, MAGPIE_TRASH_PATH: target },
          timeout: 15000,
        },
      )
      return r.status === 0
        ? { ok: true }
        : {
            ok: false,
            code: 'ENOTSUP',
            message: 'the system trash is not available, so nothing was removed',
          }
    }
    const r = spawnSync('trash-put', ['--', target], { timeout: 15000 })
    return r.status === 0
      ? { ok: true }
      : {
          ok: false,
          code: 'ENOTSUP',
          message: 'the system trash is not available, so nothing was removed',
        }
  } catch {
    return {
      ok: false,
      code: 'ENOTSUP',
      message: 'the system trash is not available, so nothing was removed',
    }
  }
}

function handleDesktopShell(
  id: string,
  filesDir: string,
  tier: DesktopTier,
  method: string,
  args: unknown[],
): DesktopResponse {
  if (method !== 'openPath' && method !== 'showItemInFolder' && method !== 'trashItem') {
    return desktopErr('EINVAL', 'unknown shell method ' + method)
  }
  const at = desktopAt(id, filesDir, tier, argStr(args, 0))
  if (!at.ok) return at.res
  const place = at.place
  const write = method === 'trashItem'
  const no = refused(place, write) ?? ensurePlaceReal(place)
  if (no) return no
  try {
    lstatSync(place.abs)
  } catch (e) {
    return desktopErr('ENOENT', errText(e))
  }
  const atReal = (p: string): { ok: true; real: string } | { ok: false; res: DesktopResponse } => {
    let real: string
    try {
      real = realpathSync.native(p)
    } catch {
      return { ok: false, res: desktopErr('ENOENT', 'no such file or folder') }
    }
    if (place.root && relInDir(place.root, real) === null) {
      return {
        ok: false,
        res: desktopErr('EPERM', 'EPERM: that path leads out of the folder this page may use'),
      }
    }
    return { ok: true, real }
  }
  if (method === 'openPath') {
    const r = atReal(place.abs)
    if (!r.ok) return r.res
    if (place.root) {
      let st: import('node:fs').Stats
      try {
        st = statSync(r.real)
      } catch {
        return desktopErr('ENOENT', 'no such file or folder')
      }
      const ext = extname(r.real).toLowerCase()
      if (st.isDirectory() && ext !== '') {
        if (!shellRevealCommand(r.real)) return desktopErr('EIO', 'could not reveal the folder')
        return desktopOK('')
      } else if (st.isDirectory()) {
        // 目录可打开
      } else if (!st.isFile() || !DESKTOP_OPENS.has(ext) || r.real.endsWith('.')) {
        return desktopErr(
          'EPERM',
          'EPERM: opening this type of file requires Full Computer Access permission',
        )
      }
    }
    if (!shellOpenCommand(r.real)) return desktopErr('EIO', 'could not open the path')
    return desktopOK('')
  }
  if (method === 'showItemInFolder') {
    const r = atReal(place.abs)
    if (!r.ok) return r.res
    if (!shellRevealCommand(r.real)) return desktopErr('EIO', 'could not reveal the item')
    return desktopOK(true)
  }
  if (place.top) return desktopErr('EPERM', 'EPERM: the folder itself stays')
  const parent = atReal(dirname(place.abs))
  if (!parent.ok) return parent.res
  const target = join(parent.real, basename(place.abs))
  const r = shellTrashCommand(target)
  if (!r.ok) {
    if (r.code === 'ENOENT') return desktopErr('ENOENT', r.message || 'no such file or folder')
    return desktopErr(r.code || 'ENOTSUP', r.message || 'nothing was removed')
  }
  return desktopOK(true)
}

function handleDesktopOS(tier: DesktopTier, method: string): DesktopResponse {
  const plat = osPlatform() === 'win32' ? 'win32' : osPlatform()
  const arch =
    osArch() === 'x64'
      ? 'x64'
      : osArch() === 'ia32'
        ? 'ia32'
        : osArch() === 'arm64'
          ? 'arm64'
          : osArch()
  switch (method) {
    case 'platform':
      return desktopOK(plat)
    case 'arch':
      return desktopOK(arch)
    case 'info': {
      let host = ''
      let home = ''
      let tmp = ''
      let username = ''
      if (desktopTierAllows(tier, 'app')) {
        host = hostname()
        home = homedir()
        tmp = tmpdir()
        try {
          username = userInfo().username
        } catch {
          username = ''
        }
      }
      return desktopOK({
        platform: plat,
        arch,
        release: process.version,
        hostname: host,
        homedir: home,
        tmpdir: tmp,
        username,
        cpus: cpus().length,
        totalmem: totalmem(),
        uptime: Math.floor(uptime()),
      })
    }
    default:
      return desktopErr('EINVAL', 'unknown os method ' + method)
  }
}

function cleanOptions(opts: Record<string, unknown> | null): Record<string, unknown> {
  const out: Record<string, unknown> = {}
  if (!opts) return out
  for (const [k, v] of Object.entries(opts)) {
    if (k.length > 64 || Object.keys(out).length >= DESKTOP_OPTIONS_MOST) continue
    if (typeof v === 'boolean' || (typeof v === 'number' && Number.isFinite(v))) out[k] = v
    else if (typeof v === 'string' && v.length <= DESKTOP_OPTION_TEXT) out[k] = v
  }
  return out
}

function cleanBounds(b: Record<string, unknown> | null): Record<string, unknown> {
  const out: Record<string, unknown> = {}
  if (!b) return out
  for (const k of ['x', 'y', 'width', 'height']) {
    const v = b[k]
    if (typeof v !== 'number' || !Number.isFinite(v)) continue
    const lo = k === 'width' || k === 'height' ? 100 : -32768
    const hi = k === 'width' || k === 'height' ? 10000 : 32768
    out[k] = Math.min(Math.max(v, lo), hi)
  }
  return out
}

function handleDesktopWindow(st: DesktopState, method: string, args: unknown[]): DesktopResponse {
  switch (method) {
    case 'setOptions':
    case 'getOptions': {
      if (method === 'setOptions') {
        const opts = cleanOptions(argMap(args, 0))
        for (const [k, v] of Object.entries(opts)) {
          if (
            Object.prototype.hasOwnProperty.call(st.options, k) ||
            Object.keys(st.options).length < DESKTOP_OPTIONS_MOST
          ) {
            st.options[k] = v
          }
        }
      }
      return desktopOK({ ...st.options })
    }
    case 'setBounds':
    case 'getBounds': {
      if (method === 'setBounds') {
        Object.assign(st.bounds, cleanBounds(argMap(args, 0)))
      }
      return desktopOK({ ...st.bounds })
    }
    case 'place':
      return desktopOK(true)
    case 'show':
    case 'hide':
      st.visible = method === 'show'
      return desktopOK(true)
    case 'print':
      return desktopOK(true)
    case 'setIgnoreMouseEvents':
    case 'setVisibleOnAllWorkspaces':
      return desktopOK(true)
    case 'setDraggableRegions':
      st.regions = argItems(args, 0)
      return desktopOK(true)
    default:
      return desktopErr('EINVAL', 'unknown window method ' + method)
  }
}

function handleDesktopScreen(method: string): DesktopResponse {
  switch (method) {
    case 'getCursorScreenPoint':
      return desktopOK({ x: 0, y: 0 })
    case 'getAllDisplays':
      return desktopOK([
        {
          id: 1,
          bounds: { x: 0, y: 0, width: 1440, height: 900 },
          workArea: { x: 0, y: 25, width: 1440, height: 875 },
          scaleFactor: 2,
          primary: true,
        },
      ])
    default:
      return desktopErr('EINVAL', 'unknown screen method ' + method)
  }
}

function handleDesktopShortcuts(
  st: DesktopState,
  method: string,
  args: unknown[],
): DesktopResponse {
  switch (method) {
    case 'register': {
      const cbID = argStr(args, 0)
      const accel = argStr(args, 1).trim()
      if (!cbID || !accel) return desktopErr('EINVAL', 'shortcut accelerator is required')
      if (!st.shortcuts.has(accel) && st.shortcuts.size >= 128) {
        return desktopErr('EAGAIN', 'this page has too many shortcuts')
      }
      st.shortcuts.set(accel, cbID)
      return desktopOK(true)
    }
    case 'unregister': {
      st.shortcuts.delete(argStr(args, 0).trim())
      return desktopOK(true)
    }
    case 'unregisterAll':
      st.shortcuts.clear()
      return desktopOK(true)
    default:
      return desktopErr('EINVAL', 'unknown globalShortcut method ' + method)
  }
}

function handleDesktopMenu(st: DesktopState, method: string, args: unknown[]): DesktopResponse {
  if (method === 'setApplicationMenu') {
    st.menuID = argStr(args, 0)
    return desktopOK(true)
  }
  if (method === 'popup') return desktopOK(true)
  return desktopErr('EINVAL', 'unknown Menu method ' + method)
}

function handleDesktopApp(st: DesktopState, method: string, args: unknown[]): DesktopResponse {
  if (method === 'setDockBadge') {
    st.dockBadge = argStr(args, 0)
    return desktopOK(true)
  }
  if (method === 'setDockIcon') return desktopOK(true)
  return desktopErr('EINVAL', 'unknown app method ' + method)
}

function handleDesktopTray(st: DesktopState, method: string, args: unknown[]): DesktopResponse {
  if (method === 'set') {
    st.trayID = argStr(args, 0)
    return desktopOK(true)
  }
  if (method === 'remove') {
    st.trayID = ''
    return desktopOK(true)
  }
  return desktopErr('EINVAL', 'unknown tray method ' + method)
}

function cleanDialogArg(value: string, max: number): string {
  return value.replace(/\0/g, '').trim().slice(0, max)
}

function kdialogPath(defPath: string): string {
  if (!defPath) return '.'
  if (defPath.startsWith('-')) return './' + defPath
  return defPath
}

interface DesktopNativeCommand {
  bin: string
  args: string[]
  env?: NodeJS.ProcessEnv
}

function desktopOpenDialogCommand(
  title: string,
  defPath: string,
  multiple: boolean,
  directory: boolean,
): DesktopNativeCommand | string {
  const plat = desktopNativePlatform
  if (plat === 'darwin') {
    let script: string
    if (directory) {
      script = `on run argv
set p to item 1 of argv
if p is not "" then
  set picked to choose folder with prompt p
else
  set picked to choose folder
end if
return POSIX path of picked
end run`
    } else if (multiple) {
      script = `on run argv
set p to item 1 of argv
if p is not "" then
  set picked to choose file with prompt p with multiple selections allowed
else
  set picked to choose file with multiple selections allowed
end if
set out to ""
repeat with f in picked
  set out to out & (POSIX path of f) & linefeed
end repeat
return out
end run`
    } else {
      script = `on run argv
set p to item 1 of argv
if p is not "" then
  set picked to choose file with prompt p
else
  set picked to choose file
end if
return POSIX path of picked
end run`
    }
    return { bin: '/usr/bin/osascript', args: ['-e', script, '--', title] }
  }
  if (plat === 'linux') {
    const zenity = desktopNativeFind('zenity')
    if (zenity) {
      const args = ['--file-selection', '--separator=\n']
      if (title) args.push('--title=' + title)
      if (directory) args.push('--directory')
      if (multiple && !directory) args.push('--multiple')
      if (defPath) args.push('--filename=' + defPath)
      return { bin: zenity, args }
    }
    const kdialog = desktopNativeFind('kdialog')
    if (kdialog) {
      const args = ['--getopenfilename']
      if (directory) args[0] = '--getexistingdirectory'
      if (multiple && !directory) args.push('--multiple', '--separate-output')
      args.push(kdialogPath(defPath))
      if (title) args.push('--title', title)
      return { bin: kdialog, args }
    }
    return 'neither zenity nor kdialog is installed'
  }
  if (plat === 'win32') {
    let script: string
    if (directory) {
      script = `Add-Type -AssemblyName System.Windows.Forms; $d = New-Object System.Windows.Forms.FolderBrowserDialog; if ($env:${DESKTOP_DLG_TITLE_ENV}) { $d.Description = $env:${DESKTOP_DLG_TITLE_ENV} }; if ($env:${DESKTOP_DLG_DEFAULT_ENV}) { $d.SelectedPath = $env:${DESKTOP_DLG_DEFAULT_ENV} }; if ($d.ShowDialog() -eq 'OK') { [Console]::Out.Write($d.SelectedPath) } else { exit 1 }`
    } else {
      const multiFlag = multiple ? '$true' : '$false'
      script = `Add-Type -AssemblyName System.Windows.Forms; $d = New-Object System.Windows.Forms.OpenFileDialog; $d.Multiselect = ${multiFlag}; if ($env:${DESKTOP_DLG_TITLE_ENV}) { $d.Title = $env:${DESKTOP_DLG_TITLE_ENV} }; if ($env:${DESKTOP_DLG_DEFAULT_ENV}) { $d.InitialDirectory = $env:${DESKTOP_DLG_DEFAULT_ENV} }; if ($d.ShowDialog() -eq 'OK') { [Console]::Out.Write(($d.FileNames -join [Environment]::NewLine)) } else { exit 1 }`
    }
    return {
      bin: 'powershell.exe',
      args: ['-NoProfile', '-NonInteractive', '-STA', '-WindowStyle', 'Hidden', '-Command', script],
      env: {
        ...process.env,
        [DESKTOP_DLG_TITLE_ENV]: title,
        [DESKTOP_DLG_DEFAULT_ENV]: defPath,
      },
    }
  }
  return 'native dialogs unavailable on ' + plat
}

function desktopSaveDialogCommand(title: string, defPath: string): DesktopNativeCommand | string {
  const plat = desktopNativePlatform
  if (plat === 'darwin') {
    const script = `on run argv
set p to item 1 of argv
set n to item 2 of argv
if p is not "" and n is not "" then
  set picked to choose file name with prompt p default name n
else if p is not "" then
  set picked to choose file name with prompt p
else if n is not "" then
  set picked to choose file name default name n
else
  set picked to choose file name
end if
return POSIX path of picked
end run`
    return { bin: '/usr/bin/osascript', args: ['-e', script, '--', title, defPath] }
  }
  if (plat === 'linux') {
    const zenity = desktopNativeFind('zenity')
    if (zenity) {
      const args = ['--file-selection', '--save', '--confirm-overwrite']
      if (title) args.push('--title=' + title)
      if (defPath) args.push('--filename=' + defPath)
      return { bin: zenity, args }
    }
    const kdialog = desktopNativeFind('kdialog')
    if (kdialog) {
      const args = ['--getsavefilename', kdialogPath(defPath)]
      if (title) args.push('--title', title)
      return { bin: kdialog, args }
    }
    return 'neither zenity nor kdialog is installed'
  }
  if (plat === 'win32') {
    const script = `Add-Type -AssemblyName System.Windows.Forms; $d = New-Object System.Windows.Forms.SaveFileDialog; if ($env:${DESKTOP_DLG_TITLE_ENV}) { $d.Title = $env:${DESKTOP_DLG_TITLE_ENV} }; if ($env:${DESKTOP_DLG_DEFAULT_ENV}) { $d.FileName = $env:${DESKTOP_DLG_DEFAULT_ENV} }; if ($d.ShowDialog() -eq 'OK') { [Console]::Out.Write($d.FileName) } else { exit 1 }`
    return {
      bin: 'powershell.exe',
      args: ['-NoProfile', '-NonInteractive', '-STA', '-WindowStyle', 'Hidden', '-Command', script],
      env: {
        ...process.env,
        [DESKTOP_DLG_TITLE_ENV]: title,
        [DESKTOP_DLG_DEFAULT_ENV]: defPath,
      },
    }
  }
  return 'native dialogs unavailable on ' + plat
}

async function handleDesktopDialog(method: string, args: unknown[]): Promise<DesktopResponse> {
  const opts = argMap(args, 0) || {}
  const rawTitle = typeof opts.title === 'string' ? opts.title : ''
  const rawDefault = typeof opts.defaultPath === 'string' ? opts.defaultPath : ''
  const title = cleanDialogArg(rawTitle, 200)
  const defPath = cleanDialogArg(rawDefault, 1024)
  if (method !== 'showOpenDialog' && method !== 'showSaveDialog') {
    return desktopErr('EINVAL', 'unknown dialog method ' + method)
  }
  if (desktopDialogBusy) return desktopErr('EBUSY', 'a dialog or a menu is open already')
  desktopDialogBusy = true
  try {
    if (method === 'showOpenDialog') {
      let multiple = opts.multiple === true
      let directory = opts.directory === true
      if (Array.isArray(opts.properties)) {
        for (const p of opts.properties) {
          if (p === 'multiSelections') multiple = true
          else if (p === 'openDirectory') directory = true
        }
      }
      const cmd = desktopOpenDialogCommand(title, defPath, multiple, directory)
      if (typeof cmd === 'string') return desktopErr('ENOSYS', cmd)
      const res = await desktopNativeRun(cmd.bin, cmd.args, {
        env: cmd.env,
        timeoutMs: DESKTOP_DIALOG_TIMEOUT,
      })
      if (res.enoent)
        return desktopErr('ENOSYS', `native open dialog unavailable: ${cmd.bin} not found`)
      if (!res.ok) return desktopOK({ canceled: true, filePaths: [] })
      const paths = res.stdout
        .toString('utf8')
        .replace(/\r\n/g, '\n')
        .split('\n')
        .map((s) => s.trim())
        .filter(Boolean)
      if (paths.length === 0) return desktopOK({ canceled: true, filePaths: [] })
      return desktopOK({ canceled: false, filePaths: paths })
    }
    const cmd = desktopSaveDialogCommand(title, defPath)
    if (typeof cmd === 'string') return desktopErr('ENOSYS', cmd)
    const res = await desktopNativeRun(cmd.bin, cmd.args, {
      env: cmd.env,
      timeoutMs: DESKTOP_DIALOG_TIMEOUT,
    })
    if (res.enoent)
      return desktopErr('ENOSYS', `native save dialog unavailable: ${cmd.bin} not found`)
    if (!res.ok) return desktopOK({ canceled: true, filePath: '' })
    const out = res.stdout.toString('utf8').trim()
    if (!out) return desktopOK({ canceled: true, filePath: '' })
    return desktopOK({ canceled: false, filePath: out })
  } finally {
    desktopDialogBusy = false
  }
}

function clipboardErrMessage(res: DesktopNativeRunResult): string {
  if (res.enoent) return 'clipboard command not found'
  const msg = res.stderr.trim()
  if (msg) return msg
  if (res.timedOut) return 'clipboard command timed out'
  return 'clipboard command failed'
}

async function clipboardReadText(): Promise<DesktopResponse> {
  let bin: string
  let args: string[] = []
  if (desktopNativePlatform === 'darwin') {
    bin = 'pbpaste'
  } else if (desktopNativePlatform === 'win32') {
    bin = 'powershell.exe'
    args = [
      '-NoProfile',
      '-NonInteractive',
      '-STA',
      '-WindowStyle',
      'Hidden',
      '-Command',
      'Add-Type -AssemblyName System.Windows.Forms; [Console]::Out.Write([System.Windows.Forms.Clipboard]::GetText())',
    ]
  } else if (desktopNativePlatform === 'linux') {
    const wl = desktopNativeFind('wl-paste')
    if (wl) {
      bin = wl
      args = ['--no-newline']
    } else {
      const xclip = desktopNativeFind('xclip')
      if (!xclip) {
        return desktopErr('EIO', 'clipboard is not available: install wl-clipboard or xclip')
      }
      bin = xclip
      args = ['-selection', 'clipboard', '-o']
    }
  } else {
    return desktopErr('EIO', 'clipboard unavailable on ' + desktopNativePlatform)
  }
  const res = await desktopNativeRun(bin, args, { timeoutMs: 10_000 })
  if (!res.ok) return desktopErr('EIO', clipboardErrMessage(res))
  const buf =
    res.stdout.length > DESKTOP_CLIPBOARD_MOST
      ? res.stdout.subarray(0, DESKTOP_CLIPBOARD_MOST)
      : res.stdout
  return desktopOK(buf.toString('utf8'))
}

async function clipboardWriteText(text: string): Promise<DesktopResponse> {
  if (Buffer.byteLength(text, 'utf8') > DESKTOP_CLIPBOARD_MOST) {
    return desktopErr('EINVAL', 'clipboard text exceeds 4 MiB limit')
  }
  let bin: string
  let args: string[] = []
  if (desktopNativePlatform === 'darwin') {
    bin = 'pbcopy'
  } else if (desktopNativePlatform === 'win32') {
    bin = 'powershell.exe'
    args = [
      '-NoProfile',
      '-NonInteractive',
      '-STA',
      '-WindowStyle',
      'Hidden',
      '-Command',
      'Add-Type -AssemblyName System.Windows.Forms; [System.Windows.Forms.Clipboard]::SetText([Console]::In.ReadToEnd())',
    ]
  } else if (desktopNativePlatform === 'linux') {
    const wl = desktopNativeFind('wl-copy')
    if (wl) {
      bin = wl
    } else {
      const xclip = desktopNativeFind('xclip')
      if (!xclip) {
        return desktopErr('EIO', 'clipboard is not available: install wl-clipboard or xclip')
      }
      bin = xclip
      args = ['-selection', 'clipboard', '-i']
    }
  } else {
    return desktopErr('EIO', 'clipboard unavailable on ' + desktopNativePlatform)
  }
  const res = await desktopNativeRun(bin, args, { input: text, timeoutMs: 10_000 })
  if (!res.ok) return desktopErr('EIO', clipboardErrMessage(res))
  return desktopOK(true)
}

async function clipboardReadImage(): Promise<DesktopResponse> {
  const max = DESKTOP_CLIPBOARD_MOST
  if (desktopNativePlatform === 'win32') {
    const res = await desktopNativeRun(
      'powershell.exe',
      [
        '-NoProfile',
        '-NonInteractive',
        '-STA',
        '-WindowStyle',
        'Hidden',
        '-Command',
        'Add-Type -AssemblyName System.Windows.Forms; $img = [System.Windows.Forms.Clipboard]::GetImage(); if ($img -ne $null) { $ms = New-Object System.IO.MemoryStream; $img.Save($ms, [System.Drawing.Imaging.ImageFormat]::Png); [Convert]::ToBase64String($ms.ToArray()) }',
      ],
      { timeoutMs: 4000, maxStdout: max * 2 },
    )
    if (!res.ok || res.overflow) return desktopOK('')
    const b64 = res.stdout.toString('utf8').trim()
    if (!b64 || b64.length > max * 2) return desktopOK('')
    return desktopOK('data:image/png;base64,' + b64)
  }
  if (desktopNativePlatform === 'linux') {
    let bin: string
    let args: string[]
    const wl = desktopNativeFind('wl-paste')
    if (wl) {
      bin = wl
      args = ['--type', 'image/png']
    } else {
      const xclip = desktopNativeFind('xclip')
      if (!xclip) return desktopOK('')
      bin = xclip
      args = ['-selection', 'clipboard', '-t', 'image/png', '-o']
    }
    const res = await desktopNativeRun(bin, args, { timeoutMs: 4000, maxStdout: max })
    if (!res.ok || res.overflow) return desktopOK('')
    if (res.stdout.length === 0) return desktopOK('')
    return desktopOK('data:image/png;base64,' + res.stdout.toString('base64'))
  }
  if (desktopNativePlatform === 'darwin') {
    const script = `try
set pngData to the clipboard as «class PNGf»
set tmp to (POSIX path of (path to temporary items)) & "magpie-cb-" & (random number from 100000 to 999999) & ".png"
set f to open for access POSIX file tmp with write permission
write pngData to f
close access f
return tmp
on error
return ""
end try`
    const res = await desktopNativeRun('/usr/bin/osascript', ['-e', script], { timeoutMs: 4000 })
    if (!res.ok) return desktopOK('')
    const file = res.stdout.toString('utf8').trim()
    if (!file) return desktopOK('')
    try {
      const data = readFileSync(file)
      if (data.length === 0 || data.length > max) return desktopOK('')
      return desktopOK('data:image/png;base64,' + data.toString('base64'))
    } catch {
      return desktopOK('')
    } finally {
      try {
        unlinkSync(file)
      } catch {
        // 临时文件可能已不存在
      }
    }
  }
  return desktopOK('')
}

async function handleDesktopClipboard(method: string, args: unknown[]): Promise<DesktopResponse> {
  switch (method) {
    case 'readText':
      return clipboardReadText()
    case 'writeText':
      return clipboardWriteText(argStr(args, 0))
    case 'clear':
      return clipboardWriteText('')
    case 'readImage':
      return clipboardReadImage()
    default:
      return desktopErr('EINVAL', 'unknown clipboard method ' + method)
  }
}

function desktopStateOf(id: string, cfg: DesktopConfig): DesktopState {
  let st = states.get(id)
  if (st) return st
  const w = cfg.width > 0 ? cfg.width : 1024
  const h = cfg.height > 0 ? cfg.height : 720
  const title = cfg.title || 'Artifact'
  st = {
    id,
    options: { title, width: w, height: h, alwaysOnTop: false, resizable: true },
    bounds: { x: 120, y: 90, width: w, height: h },
    visible: true,
    regions: [],
    menuID: '',
    trayID: '',
    dockBadge: '',
    shortcuts: new Map(),
    procs: new Map(),
    subs: new Set(),
    installed: false,
    watcher: null,
    aloneSince: Date.now(),
  }
  states.set(id, st)
  return st
}

function emitDesktop(st: DesktopState, ev: DesktopEvent): void {
  for (const sub of st.subs) {
    try {
      sub(ev)
    } catch {
      // 单个订阅者失败不影响其它订阅者
    }
  }
}

function emitProcess(st: DesktopState, id: string, event: string, payload: unknown): void {
  emitDesktop(st, { id, event, payload })
}

function killTree(child: ChildProcess): void {
  const pid = child.pid
  if (!pid) {
    try {
      child.kill('SIGKILL')
    } catch {
      // 已结束
    }
    return
  }
  if (process.platform === 'win32') {
    try {
      spawnSync('taskkill', ['/PID', String(pid), '/T', '/F'], { windowsHide: true })
    } catch {
      try {
        child.kill()
      } catch {
        // 已结束
      }
    }
  } else {
    try {
      process.kill(-pid, 'SIGKILL')
    } catch {
      try {
        child.kill('SIGKILL')
      } catch {
        // 已结束
      }
    }
  }
}

function killDesktopProcs(st: DesktopState, key: string): void {
  for (const [k, dp] of st.procs) {
    if (key && k !== key) continue
    dp.ended = true
    if (dp.ptyProc) {
      const p = dp.ptyProc
      dp.ptyProc = null
      try {
        p.kill()
      } catch {
        // 已结束
      }
    }
    if (dp.child) killTree(dp.child)
  }
}

function ensureDesktopWatcher(st: DesktopState): void {
  if (st.watcher) return
  st.watcher = setInterval(() => {
    if (st.procs.size === 0) {
      if (st.watcher) clearInterval(st.watcher)
      st.watcher = null
      st.aloneSince = Date.now()
      return
    }
    if (st.subs.size > 0) st.aloneSince = Date.now()
    else if (Date.now() - st.aloneSince >= DESKTOP_ALONE_MS) {
      killDesktopProcs(st, '')
      return
    }
    let tier: DesktopTier = 'default'
    try {
      if (existsSync(join(artifactFolder(st.id), 'meta.json'))) tier = readDesktopTier(st.id)
    } catch {
      tier = 'default'
    }
    if (tier !== 'full') killDesktopProcs(st, '')
  }, DESKTOP_WATCH_EVERY)
  if (typeof st.watcher.unref === 'function') st.watcher.unref()
}

function holdProc(
  st: DesktopState,
  key: string,
  pty: boolean,
): { ok: true; dp: DesktopProc } | { ok: false; res: DesktopResponse } {
  if (st.procs.has(key))
    return { ok: false, res: desktopErr('EEXIST', 'a process with this id is running') }
  if (st.procs.size >= DESKTOP_PROCS_MOST) {
    return { ok: false, res: desktopErr('EAGAIN', 'this page has too many processes running') }
  }
  const dp: DesktopProc = {
    child: null,
    stdin: null,
    ended: false,
    pty,
    ptyProc: null,
    ptyDisposables: [],
  }
  st.procs.set(key, dp)
  ensureDesktopWatcher(st)
  return { ok: true, dp }
}

function desktopProcEnv(
  opts: Record<string, unknown> | null,
  pty: boolean,
  cols: number,
  rows: number,
): NodeJS.ProcessEnv {
  const env: NodeJS.ProcessEnv = { ...process.env }
  if (pty) {
    if (!env.TERM) env.TERM = 'xterm-256color'
    env.COLUMNS = String(cols)
    env.LINES = String(rows)
  }
  const extra =
    opts && opts.env && typeof opts.env === 'object' && !Array.isArray(opts.env)
      ? (opts.env as Record<string, unknown>)
      : null
  if (!extra) return env
  let added = 0
  for (const [k, v] of Object.entries(extra)) {
    if (added >= 64) break
    if (typeof v !== 'string' || !k || k.length > 128 || v.length > 4096) continue
    if (k.includes('=') || k.includes('\0') || v.includes('\0')) continue
    env[k] = v
    added++
  }
  return env
}

function desktopArgs(v: unknown): string[] {
  if (!Array.isArray(v)) return []
  const out: string[] = []
  for (const a of v) if (typeof a === 'string') out.push(a)
  return out
}

function desktopShellPath(): string {
  if (process.platform !== 'win32') return '/bin/sh'
  const comspec = process.env.ComSpec
  if (comspec && existsSync(comspec)) return comspec
  const sys = join(process.env.SystemRoot || 'C:\\Windows', 'System32', 'cmd.exe')
  if (existsSync(sys)) return sys
  return 'cmd.exe'
}

async function desktopSpawn(
  st: DesktopState,
  args: unknown[],
  pty: boolean,
): Promise<DesktopResponse> {
  const id = argStr(args, 0)
  let bin = argStr(args, 1)
  if (!bin && pty) bin = desktopShellPath()
  if (!id || id.includes('\0') || !bin) return desktopErr('EINVAL', 'spawn requires id and command')
  const held = holdProc(st, id, pty)
  if (!held.ok) return held.res
  const dp = held.dp
  const opts = argMap(args, 3)
  let cols = 80
  let rows = 24
  if (opts) {
    if (typeof opts.cols === 'number' && opts.cols >= 1 && opts.cols <= 500)
      cols = Math.floor(opts.cols)
    if (typeof opts.rows === 'number' && opts.rows >= 1 && opts.rows <= 500)
      rows = Math.floor(opts.rows)
  }
  const cwd = opts && typeof opts.cwd === 'string' ? opts.cwd : undefined
  const env = desktopProcEnv(opts, pty, cols, rows)
  if (pty) {
    const mod = await loadDesktopPty()
    if (mod) {
      const cleanEnv: Record<string, string> = {}
      for (const [k, v] of Object.entries(env)) if (typeof v === 'string') cleanEnv[k] = v
      const attempts: Array<{ useConpty?: boolean }> =
        process.platform === 'win32' ? [{}, { useConpty: false }] : [{}]
      for (const extra of attempts) {
        try {
          const ptyProc = mod.spawn(bin, desktopArgs(argAt(args, 2)), {
            name: 'xterm-256color',
            cols,
            rows,
            cwd: cwd || process.cwd(),
            env: cleanEnv,
            ...extra,
          })
          dp.ptyProc = ptyProc
          dp.ptyDisposables.push(
            ptyProc.onData((data: string) => {
              if (!dp.ended) emitProcess(st, id, 'data', data)
            }),
          )
          dp.ptyDisposables.push(
            ptyProc.onExit((ev) => {
              st.procs.delete(id)
              dp.ptyProc = null
              const listeners = dp.ptyDisposables
              dp.ptyDisposables = []
              for (const d of listeners) {
                try {
                  d.dispose()
                } catch {
                  // 已释放
                }
              }
              emitProcess(st, id, 'exit', { exitCode: ev.exitCode ?? 1, nativePty: true })
            }),
          )
          if (dp.ended) {
            try {
              ptyProc.kill()
            } catch {
              // 已结束
            }
          }
          return desktopOK({ pid: ptyProc.pid, nativePty: true })
        } catch {
          // Windows ConPTY 不可用时改试 winpty；全部失败再回落管道模拟，页面仍可读写
          dp.ptyProc = null
        }
      }
    }
  }
  let child: ChildProcess
  try {
    child = spawn(bin, desktopArgs(argAt(args, 2)), {
      cwd,
      env,
      stdio: ['pipe', 'pipe', 'pipe'],
      windowsHide: true,
      detached: process.platform !== 'win32',
    })
  } catch (e) {
    st.procs.delete(id)
    return desktopErr('ENOENT', errText(e))
  }
  const started = await new Promise<{ ok: true } | { ok: false; err: string }>((resolveStart) => {
    const onSpawn = () => {
      child.off('error', onError)
      resolveStart({ ok: true })
    }
    const onError = (e: Error) => {
      child.off('spawn', onSpawn)
      resolveStart({ ok: false, err: e.message })
    }
    child.once('spawn', onSpawn)
    child.once('error', onError)
  })
  if (!started.ok) {
    st.procs.delete(id)
    return desktopErr('ENOENT', started.err)
  }
  dp.child = child
  dp.stdin = child.stdin
  if (dp.ended) killTree(child)
  const outEvent = pty ? 'data' : 'stdout'
  child.stdout?.on('data', (chunk: Buffer) => {
    emitProcess(st, id, outEvent, chunk.toString('utf8'))
  })
  child.stderr?.on('data', (chunk: Buffer) => {
    if (pty) emitProcess(st, id, 'data', chunk.toString('utf8'))
    else emitProcess(st, id, 'stderr', chunk.toString('utf8'))
  })
  child.on('error', (e: Error) => {
    emitProcess(st, id, 'error', { message: e.message })
  })
  child.on('close', (code: number | null, signal: NodeJS.Signals | null) => {
    st.procs.delete(id)
    const exitCode = code ?? 1
    const payload = pty ? { exitCode } : { code: exitCode, signal: signal ?? null }
    emitProcess(st, id, 'exit', payload)
  })
  return desktopOK({ pid: child.pid, nativePty: false })
}

async function desktopExec(st: DesktopState, args: unknown[]): Promise<DesktopResponse> {
  const line = argStr(args, 0).trim()
  if (!line) return desktopErr('EINVAL', 'command is required')
  const opts = argMap(args, 1)
  let timeout = DESKTOP_EXEC_TIMEOUT_DEFAULT
  if (
    opts &&
    typeof opts.timeout === 'number' &&
    opts.timeout > 0 &&
    opts.timeout <= DESKTOP_EXEC_TIMEOUT_MAX
  ) {
    timeout = opts.timeout
  }
  const key = `\0exec-${++callSeq}`
  const held = holdProc(st, key, false)
  if (!held.ok) return held.res
  const dp = held.dp
  const bin = desktopShellPath()
  const flag = process.platform === 'win32' ? '/C' : '-c'
  const cwd = opts && typeof opts.cwd === 'string' ? opts.cwd : undefined
  let child: ChildProcess
  try {
    child = spawn(bin, [flag, line], {
      cwd,
      stdio: ['pipe', 'pipe', 'pipe'],
      windowsHide: true,
      detached: process.platform !== 'win32',
    })
  } catch (e) {
    st.procs.delete(key)
    return desktopErr('EIO', errText(e))
  }
  dp.child = child
  dp.stdin = child.stdin
  const outChunks: Buffer[] = []
  const errChunks: Buffer[] = []
  let outBytes = 0
  let errBytes = 0
  let truncated = false
  const pushCapped = (chunks: Buffer[], chunk: Buffer, which: 'out' | 'err') => {
    let left = DESKTOP_EXEC_MOST - (which === 'out' ? outBytes : errBytes)
    if (left <= 0) {
      truncated = true
      return
    }
    let b = chunk
    if (b.length > left) {
      b = b.subarray(0, left)
      truncated = true
    }
    chunks.push(Buffer.from(b))
    if (which === 'out') outBytes += b.length
    else errBytes += b.length
  }
  child.stdout?.on('data', (c: Buffer) => pushCapped(outChunks, c, 'out'))
  child.stderr?.on('data', (c: Buffer) => pushCapped(errChunks, c, 'err'))
  const timer = setTimeout(() => killDesktopProcs(st, key), timeout)
  if (typeof timer.unref === 'function') timer.unref()
  const result = await new Promise<{ code: number; err?: string }>((resolveExec) => {
    child.once('error', (e: Error) => resolveExec({ code: 1, err: e.message }))
    child.once('close', (code) => resolveExec({ code: code ?? 1 }))
  })
  clearTimeout(timer)
  st.procs.delete(key)
  if (result.err) return desktopErr('EIO', result.err)
  const out: Record<string, unknown> = {
    stdout: Buffer.concat(outChunks).toString('utf8'),
    stderr: Buffer.concat(errChunks).toString('utf8'),
    code: result.code,
  }
  if (truncated) out.truncated = true
  return desktopOK(out)
}

function writeProcStdin(
  st: DesktopState,
  method: 'write' | 'end',
  args: unknown[],
): DesktopResponse {
  const id = argStr(args, 0)
  const dp = st.procs.get(id)
  const ptyProc = dp?.ptyProc ?? null
  const stdin = dp?.stdin ?? null
  if (method === 'end') {
    if (ptyProc) return desktopOK(true)
    try {
      stdin?.end()
    } catch {
      // 已关闭
    }
    return desktopOK(true)
  }
  if (ptyProc) {
    if (!dp || dp.ended) return desktopErr('ESRCH', 'process not running')
    try {
      ptyProc.write(argStr(args, 1))
    } catch (e) {
      return desktopErr('EIO', errText(e))
    }
    return desktopOK(true)
  }
  if (!stdin || !dp || dp.ended) return desktopErr('ESRCH', 'process not running')
  try {
    stdin.write(argStr(args, 1))
  } catch (e) {
    return desktopErr('EIO', errText(e))
  }
  return desktopOK(true)
}

async function handleDesktopChildProcess(
  st: DesktopState,
  method: string,
  args: unknown[],
): Promise<DesktopResponse> {
  switch (method) {
    case 'exec':
      return desktopExec(st, args)
    case 'spawn':
      return desktopSpawn(st, args, false)
    case 'write':
    case 'end':
      return writeProcStdin(st, method, args)
    case 'kill':
      if (argStr(args, 0)) killDesktopProcs(st, argStr(args, 0))
      return desktopOK(true)
    default:
      return desktopErr('EINVAL', 'unknown childProcess method ' + method)
  }
}

async function handleDesktopPTY(
  st: DesktopState,
  method: string,
  args: unknown[],
): Promise<DesktopResponse> {
  switch (method) {
    case 'spawn':
      return desktopSpawn(st, args, true)
    case 'write':
      return writeProcStdin(st, 'write', args)
    case 'kill':
      return handleDesktopChildProcess(st, 'kill', args)
    case 'resize': {
      const id = argStr(args, 0)
      const cols = Math.floor(Number(argAt(args, 1)))
      const rows = Math.floor(Number(argAt(args, 2)))
      if (
        !Number.isFinite(cols) ||
        !Number.isFinite(rows) ||
        cols < 1 ||
        rows < 1 ||
        cols > 500 ||
        rows > 500
      )
        return desktopErr('EINVAL', 'resize requires cols and rows between 1 and 500')
      const dp = st.procs.get(id)
      if (!dp) return desktopErr('ESRCH', 'process not running')
      if (dp.ptyProc) {
        try {
          dp.ptyProc.resize(cols, rows)
        } catch (e) {
          return desktopErr('EIO', errText(e))
        }
        return desktopOK({ cols, rows, nativePty: true })
      }
      return desktopOK(true)
    }
    default:
      return desktopErr('EINVAL', 'unknown pty method ' + method)
  }
}

function handleDesktopInstall(st: DesktopState, method: string): DesktopResponse {
  if (method === 'state') {
    if (!st.installed && readDesktopInstallRecord(st.id)) st.installed = true
    return desktopOK(st.installed ? 'installed' : 'available')
  }
  if (method === 'request') {
    try {
      const title = typeof st.options.title === 'string' ? st.options.title : 'Artifact'
      writeDesktopInstallRecord(st.id, title)
    } catch (e) {
      return desktopErr('EIO', e instanceof Error ? e.message : String(e))
    }
    st.installed = true
    return desktopOK('installed')
  }
  if (method === 'uninstall') {
    deleteDesktopInstallRecord(st.id)
    st.installed = false
    return desktopOK('available')
  }
  return desktopErr('EINVAL', 'unknown install method ' + method)
}

function stateHeld(st: DesktopState, tier: DesktopTier): void {
  if (!desktopTierAllows(tier, 'full')) killDesktopProcs(st, '')
  if (!desktopTierAllows(tier, 'app')) {
    st.shortcuts.clear()
    st.trayID = ''
  }
}

export interface DesktopCallInput {
  id: string
  filesDir: string
  tier: DesktopTier
  config: DesktopConfig
  module: string
  method: string
  args: unknown[]
}

export async function handleDesktopCall(input: DesktopCallInput): Promise<DesktopResponse> {
  const { id, filesDir, tier, config, module, method } = input
  const args = input.args
  const st = desktopStateOf(id, config)
  if (module === 'permissions') {
    if (method === 'state') {
      const need = argStr(args, 0)
      if (need) {
        const nt = parseDesktopTier(need)
        if (nt) return desktopOK({ tier, granted: desktopTierAllows(tier, nt) })
      }
      return desktopOK({ tier })
    }
    return desktopErr('EPERM', 'only the viewer sets the desktop tier')
  }
  switch (module) {
    case 'os':
      return handleDesktopOS(tier, method)
    case 'fs':
      return handleDesktopFS(id, filesDir, tier, method, args)
    case 'shell':
      return handleDesktopShell(id, filesDir, tier, method, args)
    case 'window':
      return handleDesktopWindow(st, method, args)
    case 'notification': {
      const opts = argMap(args, 0)
      const title = opts && typeof opts.title === 'string' ? opts.title : ''
      const body = opts && typeof opts.body === 'string' ? opts.body : ''
      return desktopOK({ shown: true, title, body })
    }
    case 'dialog':
      return handleDesktopDialog(method, args)
    case 'clipboard':
      return handleDesktopClipboard(method, args)
    case 'screen':
      return handleDesktopScreen(method)
    case 'childProcess':
      return handleDesktopChildProcess(st, method, args)
    case 'pty':
      return handleDesktopPTY(st, method, args)
    case 'globalShortcut':
      return handleDesktopShortcuts(st, method, args)
    case 'Menu':
      return handleDesktopMenu(st, method, args)
    case 'app':
      return handleDesktopApp(st, method, args)
    case 'tray':
      return handleDesktopTray(st, method, args)
    case 'install':
      return handleDesktopInstall(st, method)
    default:
      return desktopErr('EINVAL', 'unknown desktop module ' + JSON.stringify(module))
  }
}

export function desktopStateHeld(id: string, tier: DesktopTier): void {
  const st = states.get(id)
  if (st) stateHeld(st, tier)
}

export function subscribeDesktopEvents(
  id: string,
  config: DesktopConfig,
  listener: (ev: DesktopEvent) => void,
): () => void {
  const st = desktopStateOf(id, config)
  st.subs.add(listener)
  st.aloneSince = Date.now()
  return () => {
    st.subs.delete(listener)
    if (st.subs.size === 0) st.aloneSince = Date.now()
  }
}

export function resetArtifactDesktopState(): void {
  desktopDialogBusy = false
  setDesktopNativeHooksForTest()
  for (const st of states.values()) {
    if (st.watcher) clearInterval(st.watcher)
    for (const dp of st.procs.values()) {
      dp.ended = true
      if (dp.child) killTree(dp.child)
    }
    st.procs.clear()
    st.subs.clear()
  }
  states.clear()
  rooms.clear()
}
