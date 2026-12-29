// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

/**
 * 7z / RAR / CAB 等压缩内容的兜底解码器。
 *
 * 目录解析、未压缩条目直读仍由 archive-reader.ts / sevenzip-reader.ts 负责；
 * 这里只在 JS 读取器解不开压缩流时按需加载随站分发的 7z-wasm 资源(不进入首屏包)，
 * 在内存文件系统中解出全部条目后返回「归档内路径 -> 字节」，不接触用户磁盘。
 */
import { normalizeArchivePath } from './archive-path'
import type { ArchiveEntry } from './archive-reader'

/** 解压后总体积上限(512MB)，超过时提示改用系统解压工具，避免浏览器/桌面端被大文件拖垮。 */
export const MAX_ARCHIVE_DECODE_BYTES = 512 * 1024 * 1024

interface SevenZipFSStat {
  readonly mode: number
  readonly size: number
}

interface SevenZipFS {
  mkdir(path: string): void
  writeFile(path: string, data: Uint8Array): void
  readFile(path: string): Uint8Array
  readdir(path: string): string[]
  stat(path: string): SevenZipFSStat
  isDir(mode: number): boolean
  unlink(path: string): void
  rmdir(path: string): void
}

interface SevenZipModule {
  readonly FS: SevenZipFS
  callMain(args: readonly string[]): void
}

interface SevenZipFactoryOptions {
  readonly wasmBinary: ArrayBuffer
  readonly noInitialRun: boolean
  readonly stdin: () => null
  readonly print: (line: string) => void
  readonly printErr: (line: string) => void
}

type SevenZipFactory = (options: SevenZipFactoryOptions) => Promise<SevenZipModule>

interface WindowWithSevenZipFactory extends Window {
  __IHUI_7Z_FACTORY__?: SevenZipFactory
}

interface SevenZipRuntime {
  readonly module: SevenZipModule
  readonly logs: string[]
}

export type ArchiveWasmDecoder = (
  bytes: Uint8Array,
  sourceName: string,
  password?: string,
) => Promise<ReadonlyMap<string, Uint8Array>>

export interface WasmArchiveListingData {
  readonly entries: ArchiveEntry[]
  readonly totalBytes: number
  readonly hasEncryptedEntries: boolean
  readonly note: string
}

/** 浏览器环境才具备加载随站 7z-wasm 的条件（Node 单测环境不尝试拉取静态资源）。 */
export function canUseWasmArchiveEngine(): boolean {
  return typeof window !== 'undefined' && typeof document !== 'undefined'
}

const VENDOR_DIR = '/vendor/7z'
const FACTORY_EVENT = 'ihui-7z-factory-ready'
const FACTORY_LOAD_TIMEOUT_MS = 30000

let runtimePromise: Promise<SevenZipRuntime> | null = null
let factoryPromise: Promise<SevenZipFactory> | null = null
let queue: Promise<unknown> = Promise.resolve()
let workSeq = 0

function vendorUrl(file: string): string {
  const origin =
    typeof window !== 'undefined' && window.location?.origin ? window.location.origin : ''
  return `${origin}${VENDOR_DIR}/${file}`
}

/**
 * 通过同源 `<script type="module">` 加载随站静态资源里的 7z 引擎包装脚本：
 * 不走打包器动态 import（webpack/Turbopack 都不会把它当依赖解析），
 * 仍受现有 CSP `script-src 'self'` 约束，不引入 eval 或 blob 脚本。
 */
function loadVendorFactory(): Promise<SevenZipFactory> {
  if (factoryPromise) return factoryPromise
  factoryPromise = new Promise<SevenZipFactory>((resolve, reject) => {
    if (typeof document === 'undefined') {
      reject(new Error('当前环境不支持加载解压引擎'))
      return
    }
    const holder = window as WindowWithSevenZipFactory
    const existing = holder.__IHUI_7Z_FACTORY__
    if (typeof existing === 'function') {
      resolve(existing)
      return
    }
    const script = document.createElement('script')
    script.type = 'module'
    script.async = true
    script.src = vendorUrl('7zz.loader.js')
    let settled = false
    const cleanup = () => {
      window.removeEventListener(FACTORY_EVENT, onReady)
      window.clearTimeout(timer)
      script.remove()
    }
    const fail = (message: string) => {
      if (settled) return
      settled = true
      cleanup()
      reject(new Error(message))
    }
    const onReady = () => {
      const factory = holder.__IHUI_7Z_FACTORY__
      if (typeof factory !== 'function') {
        fail('解压引擎脚本格式异常')
        return
      }
      if (settled) return
      settled = true
      cleanup()
      resolve(factory)
    }
    const timer = window.setTimeout(() => fail('解压引擎脚本加载超时'), FACTORY_LOAD_TIMEOUT_MS)
    window.addEventListener(FACTORY_EVENT, onReady)
    script.addEventListener('error', () => fail('解压引擎脚本加载失败'))
    document.head.appendChild(script)
  }).catch((error: unknown) => {
    factoryPromise = null
    throw error
  })
  return factoryPromise
}

async function loadRuntime(): Promise<SevenZipRuntime> {
  if (!runtimePromise) {
    runtimePromise = (async () => {
      const [factory, wasmResponse] = await Promise.all([
        loadVendorFactory(),
        fetch(vendorUrl('7zz.wasm')),
      ])
      if (!wasmResponse.ok) {
        throw new Error(`解压引擎资源加载失败（HTTP ${wasmResponse.status}）`)
      }
      const wasmBinary = await wasmResponse.arrayBuffer()
      const logs: string[] = []
      const module = await factory({
        wasmBinary,
        noInitialRun: true,
        stdin: () => null,
        print: (line) => logs.push(line),
        printErr: (line) => logs.push(line),
      })
      return { module, logs }
    })().catch((error: unknown) => {
      runtimePromise = null
      const message = error instanceof Error ? error.message : String(error)
      throw new Error(message.startsWith('解压引擎') ? message : `解压引擎加载失败：${message}`)
    })
  }
  return runtimePromise
}

function enqueue<T>(task: () => Promise<T>): Promise<T> {
  const run = queue.then(task, task)
  queue = run.catch(() => undefined)
  return run
}

function removeTree(fs: SevenZipFS, target: string): void {
  let names: string[]
  try {
    names = fs.readdir(target)
  } catch {
    try {
      fs.unlink(target)
    } catch {
      /* 文件可能已被 7z 自己清理 */
    }
    return
  }
  for (const name of names) {
    if (name === '.' || name === '..') continue
    const full = `${target}/${name}`
    let isDir = false
    try {
      isDir = fs.isDir(fs.stat(full).mode)
    } catch {
      continue
    }
    if (isDir) removeTree(fs, full)
    else {
      try {
        fs.unlink(full)
      } catch {
        /* 清理失败不影响解压结果 */
      }
    }
  }
  try {
    fs.rmdir(target)
  } catch {
    /* 清理失败不影响解压结果 */
  }
}

function collectFiles(
  fs: SevenZipFS,
  dir: string,
  prefix: string,
  out: Map<string, Uint8Array>,
  budget: { total: number },
): void {
  let names: string[]
  try {
    names = fs.readdir(dir)
  } catch {
    return
  }
  names.sort()
  for (const name of names) {
    if (name === '.' || name === '..') continue
    const full = `${dir}/${name}`
    const stat = fs.stat(full)
    if (fs.isDir(stat.mode)) {
      collectFiles(fs, full, `${prefix}${name}/`, out, budget)
      continue
    }
    budget.total += stat.size
    if (budget.total > MAX_ARCHIVE_DECODE_BYTES) {
      throw new Error('解压后体积超过 512MB，请改用系统解压工具打开这个压缩包')
    }
    const key = normalizeArchivePath(`${prefix}${name}`)
    if (!key) continue
    out.set(key, fs.readFile(full).slice())
  }
}

function describeFailure(logs: readonly string[], thrown: unknown, password?: string): string {
  const joined = logs.join('\n')
  if (/Wrong password|Can not open encrypted|Enter password|password is incorrect/i.test(joined)) {
    return '密码错误或未提供密码：请输入正确的压缩包密码后重试'
  }
  if (/Headers Error|Data Error|Unexpected end|Is not archive|CRC Failed/i.test(joined)) {
    return '压缩包已损坏或数据不完整，无法解压'
  }
  if (/Unsupported Method|Cannot open the file as archive|Can't open as archive/i.test(joined)) {
    return '当前内置解压引擎不支持这个压缩包的编码方式'
  }
  if (password) return '密码错误或压缩包已加密，请检查密码后重试'
  const detail = logs
    .map((line) => line.trim())
    .filter((line) => /error/i.test(line))
    .pop()
  if (detail) return `解压失败：${detail.replace(/^(ERR:)?ERROR:\s*/i, '')}`
  if (thrown instanceof Error) return `解压失败：${thrown.message}`
  return '解压失败：压缩包可能已损坏或使用了不支持的编码'
}

function inputExtension(sourceName: string): string {
  const clean = sourceName.split(/[\\/]/).pop() ?? ''
  const match = /\.([A-Za-z0-9]{1,8})$/.exec(clean)
  return match ? match[0].toLowerCase() : '.bin'
}

function passwordArg(password?: string): string {
  // 传空 -p 让 7zz 绝不进入交互式密码输入；有密码时用 -p{密码}（argv 数组直传，不经 shell）。
  return password ? `-p${password}` : '-p'
}

function decodeNow(
  runtime: SevenZipRuntime,
  bytes: Uint8Array,
  sourceName: string,
  password?: string,
): ReadonlyMap<string, Uint8Array> {
  const fs = runtime.module.FS
  const workDir = `/ihui-${++workSeq}`
  const inDir = `${workDir}/in`
  const outDir = `${workDir}/out`
  const inputPath = `${inDir}/archive${inputExtension(sourceName)}`
  fs.mkdir(workDir)
  fs.mkdir(inDir)
  fs.writeFile(inputPath, bytes)
  runtime.logs.length = 0
  let thrown: unknown = null
  const files = new Map<string, Uint8Array>()
  let collectError: unknown = null
  try {
    try {
      runtime.module.callMain(['x', '-y', '-bd', passwordArg(password), `-o${outDir}`, inputPath])
    } catch (error: unknown) {
      thrown = error
    }
    const budget = { total: 0 }
    try {
      collectFiles(fs, outDir, '', files, budget)
    } catch (error: unknown) {
      collectError = error
    }
    if (!collectError && files.size === 0) {
      throw new Error(describeFailure(runtime.logs, thrown, password))
    }
  } finally {
    removeTree(fs, workDir)
  }
  if (collectError) {
    throw collectError instanceof Error ? collectError : new Error('解压失败')
  }
  return files
}

function parseSltBlocks(lines: readonly string[]): Map<string, string>[] {
  const blocks: Map<string, string>[] = []
  let current: Map<string, string> | null = null
  const flush = () => {
    if (current && current.size > 0) blocks.push(current)
    current = null
  }
  for (const rawLine of lines) {
    const line = rawLine.replace(/\r$/, '')
    if (!line.trim()) {
      flush()
      continue
    }
    const sep = line.indexOf(' = ')
    if (sep <= 0) continue
    const key = line.slice(0, sep).trim()
    const value = line.slice(sep + 3)
    if (key === 'Path' && current?.has('Path')) flush()
    if (!current) current = new Map<string, string>()
    current.set(key, value)
  }
  flush()
  return blocks
}

/**
 * 解析 `7zz l -slt -bd` 的纯文本目录输出为统一归档条目。
 * 7z 压缩头、加密头、RAR 加密头无法用轻量 JS 解析器展开时由它接管，
 * 保持与 ArchiveListing 相同字段，供 ArchivePreview 复用同一条预览/解压链路。
 */
export function parseSevenZipSltOutput(
  output: string,
  sourceName = 'archive',
): WasmArchiveListingData {
  const lines = output.split(/\r?\n/)
  const separator = lines.findIndex((line) => line.trim() === '----------')
  const headerBlocks = parseSltBlocks(lines.slice(0, separator >= 0 ? separator : 0))
  const header = headerBlocks[0] ?? new Map<string, string>()
  const blocks = separator >= 0 ? parseSltBlocks(lines.slice(separator + 1)) : []
  const entries: ArchiveEntry[] = []
  let encryptedCount = 0
  const seen = new Set<string>()
  for (const block of blocks) {
    const rawPath = block.get('Path') ?? ''
    const path = normalizeArchivePath(rawPath)
    if (!path || seen.has(path)) continue
    // 7-Zip 的 `-slt` 会为所有 HFS/APFS 条目输出 `Alternate Stream = -`；
    // 只有真正的 NTFS 附加流条目才是 `+`，按值判断，不能按键存在过滤。
    if (block.get('Alternate Stream') === '+') continue
    const dir = block.get('Folder') === '+' || /^D/.test(block.get('Attributes') ?? '')
    const size = dir ? 0 : Math.max(0, Number.parseInt(block.get('Size') ?? '0', 10) || 0)
    const encrypted = block.get('Encrypted') === '+'
    if (encrypted) encryptedCount += 1
    seen.add(path)
    entries.push({ path, size, dir, ...(encrypted ? { encrypted: true } : {}) })
  }
  const type = header.get('Type') || (/\.rar$/i.test(sourceName) ? 'Rar' : '7z')
  const isDmg = type.toLowerCase() === 'dmg' || /\.dmg$/i.test(sourceName)
  return {
    entries,
    totalBytes: entries.reduce((sum, entry) => sum + (entry.dir ? 0 : entry.size), 0),
    hasEncryptedEntries: encryptedCount > 0,
    note: `${isDmg ? 'DMG 磁盘映像' : `${type} 压缩包`} · 已通过内置解压引擎解析目录${
      encryptedCount > 0 ? ` · 含 ${encryptedCount} 个加密条目` : ''
    }`,
  }
}

function listNow(
  runtime: SevenZipRuntime,
  bytes: Uint8Array,
  sourceName: string,
  password?: string,
): WasmArchiveListingData {
  const fs = runtime.module.FS
  const workDir = `/ihui-list-${++workSeq}`
  const inDir = `${workDir}/in`
  const inputPath = `${inDir}/archive${inputExtension(sourceName)}`
  fs.mkdir(workDir)
  fs.mkdir(inDir)
  fs.writeFile(inputPath, bytes)
  runtime.logs.length = 0
  let thrown: unknown = null
  try {
    try {
      runtime.module.callMain(['l', '-slt', '-bd', passwordArg(password), inputPath])
    } catch (error: unknown) {
      thrown = error
    }
    if (thrown !== null && thrown !== undefined) {
      throw new Error(describeFailure(runtime.logs, thrown, password))
    }
    return parseSevenZipSltOutput(runtime.logs.join('\n'), sourceName)
  } finally {
    removeTree(fs, workDir)
  }
}

/** 用随站 7z-wasm 读取目录（支持压缩头、加密头与 RAR/7z 加密条目标记）。 */
export async function listArchiveWithWasm(
  bytes: Uint8Array,
  sourceName: string,
  password?: string,
): Promise<WasmArchiveListingData> {
  return enqueue(async () => {
    const runtime = await loadRuntime()
    return listNow(runtime, bytes, sourceName, password)
  })
}

/**
 * 用随站分发的 7z-wasm 在内存中解出归档的全部文件。
 * 同一时刻只跑一个任务(单实例 WASM FS)；每次任务使用独立工作目录并在结束时递归清理。
 */
export const decodeArchiveWithWasm: ArchiveWasmDecoder = (bytes, sourceName, password) =>
  enqueue(async () => {
    const runtime = await loadRuntime()
    return decodeNow(runtime, bytes, sourceName, password)
  })
