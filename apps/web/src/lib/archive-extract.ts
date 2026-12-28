// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

/**
 * 归档解压/保存单一真相源。
 *
 * - 目录解析仍归 archive-reader.ts；条目读取先走原有同步解析器，7z/RAR/CAB 等压缩内容
 *   解不开时统一回退到 archive-7z-wasm.ts 的按需解码；
 * - 解压计划、路径消毒(防目录穿越)、重名处理、体积上限都只在这里实现一份，
 *   归档预览 UI 与测试共用，不在组件里再写第二套。
 */
import { normalizeArchivePath, type ArchiveKind, type ArchiveListing } from './archive-reader'
import {
  MAX_ARCHIVE_DECODE_BYTES,
  decodeArchiveWithWasm,
  type ArchiveWasmDecoder,
} from './archive-7z-wasm'

export interface ArchiveSource {
  readonly bytes: Uint8Array
  readonly name: string
  readonly kind: ArchiveKind
  readonly listing: ArchiveListing
}

export interface ExtractPlanItem {
  readonly archivePath: string
  readonly targetRelPath: string
  readonly size: number
}

export interface ExtractPlan {
  /** 多文件压缩包自动生成的子目录名；单文件压缩包直接解出文件，不套子目录。 */
  readonly folderName: string | null
  readonly items: readonly ExtractPlanItem[]
  /** 因包含 .. / 非法路径而被跳过的条目数。 */
  readonly skipped: number
  readonly totalBytes: number
}

export interface ExtractOptions {
  readonly plan?: ExtractPlan
  readonly fallback?: ArchiveWasmDecoder
  /** 加密 ZIP 的密码（只在本次调用内存中使用，不落盘） */
  readonly password?: string
  readonly onProgress?: (done: number, total: number) => void
  readonly writeFile: (targetRelPath: string, data: Uint8Array) => Promise<void>
}

export interface ExtractResult {
  readonly written: number
  readonly skipped: number
  readonly totalBytes: number
  readonly folderName: string | null
}

const KNOWN_ARCHIVE_EXT_RE =
  /\.(tar\.(?:gz|bz2|xz|zst|lz4)|tgz|tbz2?|txz|tzst|gz|bz2|xz|zst|zip|7z|rar|iso|cab|cpio|deb|rpm|ar|apk|jar|war|whl|epub|cbz|cbr|kmz|ora|pages|numbers|key|sketch|usdz)$/i

const WINDOWS_RESERVED_NAME_RE = /^(con|prn|aux|nul|com[1-9]|lpt[1-9])(\..*)?$/i

const fallbackCache = new WeakMap<
  ArchiveListing,
  Map<string, Promise<ReadonlyMap<string, Uint8Array>>>
>()

function errorMessage(error: unknown, fallback: string): string {
  if (error instanceof Error && error.message.trim()) return error.message
  return fallback
}

function loadFallbackMap(source: ArchiveSource, fallback: ArchiveWasmDecoder, password?: string) {
  const cacheKey = password ?? ''
  let byPassword = fallbackCache.get(source.listing)
  if (!byPassword) {
    byPassword = new Map()
    fallbackCache.set(source.listing, byPassword)
  }
  const cached = byPassword.get(cacheKey)
  if (cached) return cached
  const promise = fallback(source.bytes, source.name, password)
  byPassword.set(cacheKey, promise)
  promise.catch(() => {
    if (byPassword?.get(cacheKey) === promise) byPassword.delete(cacheKey)
  })
  return promise
}

function findFallbackEntry(
  entries: ReadonlyMap<string, Uint8Array>,
  key: string,
): Uint8Array | null {
  const exact = entries.get(key)
  if (exact) return exact
  const folded = key.toLowerCase()
  for (const [entryKey, data] of entries) {
    if (normalizeArchivePath(entryKey).toLowerCase() === folded) return data
  }
  return null
}

async function readFromFallback(
  source: ArchiveSource,
  key: string,
  fallback: ArchiveWasmDecoder,
  password?: string,
): Promise<Uint8Array> {
  const entries = await loadFallbackMap(source, fallback, password)
  const hit = findFallbackEntry(entries, key)
  if (!hit) throw new Error(`压缩包内未找到条目：${key}`)
  return hit
}

/**
 * 读取归档内单个条目：优先复用原有轻量解析器；7z/RAR/CAB 这类常见压缩内容
 * 先走按需 WASM 解码，原解析器失败时再兜底回退。同一归档的 WASM 结果会缓存复用。
 */
export async function readArchiveEntry(
  source: ArchiveSource,
  path: string,
  fallback: ArchiveWasmDecoder = decodeArchiveWithWasm,
  password?: string,
): Promise<Uint8Array> {
  const key = normalizeArchivePath(path)
  if (source.kind === '7z' || source.kind === 'rar' || source.kind === 'cab') {
    try {
      return await readFromFallback(source, key, fallback, password)
    } catch (fallbackError: unknown) {
      try {
        return await source.listing.read(path, password)
      } catch {
        throw fallbackError instanceof Error ? fallbackError : new Error('条目读取失败')
      }
    }
  }
  try {
    return await source.listing.read(path, password)
  } catch (nativeError: unknown) {
    const nativeMessage = errorMessage(nativeError, '')
    if (nativeMessage.includes('不存在条目')) throw nativeError
    // 加密条目的密码缺失/错误 / 加密方式不支持是明确业务结果，不能被 WASM 兜底覆盖。
    if (nativeMessage.includes('密码') || nativeMessage.includes('加密')) throw nativeError
    try {
      return await readFromFallback(source, key, fallback, password)
    } catch (fallbackError: unknown) {
      const message = errorMessage(fallbackError, nativeMessage || '条目读取失败')
      throw new Error(message)
    }
  }
}

/**
 * 把归档内路径消毒成安全的相对路径：去掉盘符/根前缀，拒绝任何 .. 目录穿越，
 * 替换 Windows 非法字符与保留设备名。返回 null 表示该条目不能安全落盘，应跳过。
 */
export function sanitizeArchiveRelativePath(rawPath: string): string | null {
  const normalized = rawPath
    .replace(/\\/g, '/')
    .replace(/^\/+/, '')
    .replace(/^(\.\/)+/, '')
  if (!normalized) return null
  const safe: string[] = []
  for (const segment of normalized.split('/')) {
    if (!segment || segment === '.') continue
    if (segment === '..') return null
    let cleaned = segment
      .replace(/[\u0000-\u001f\u007f<>:"|?*]/g, '_')
      .replace(/[. ]+$/g, '')
      .trim()
    if (!cleaned || cleaned === '.' || cleaned === '..') return null
    if (WINDOWS_RESERVED_NAME_RE.test(cleaned)) cleaned = `_${cleaned}`
    safe.push(cleaned)
  }
  return safe.length > 0 ? safe.join('/') : null
}

/** 从压缩包文件名推导多文件解压子目录名（bundle.tar.xz -> bundle，hello.txt.xz -> hello.txt）。 */
export function archiveExtractionFolderName(archiveName: string): string {
  const file = (archiveName.split(/[\\/]/).pop() ?? '').trim()
  const match = file.match(KNOWN_ARCHIVE_EXT_RE)
  let base = match ? file.slice(0, match.index) : file.replace(/\.[^.]+$/, '')
  if (!base) base = file.replace(/^\.+/, '') || '已解压文件'
  const safe = sanitizeArchiveRelativePath(base)
  const leaf = safe?.split('/').pop()
  return leaf ? leaf.slice(0, 80) : '已解压文件'
}

function uniqueTargetPath(candidate: string, used: Set<string>): string {
  const folded = candidate.toLowerCase()
  if (!used.has(folded)) {
    used.add(folded)
    return candidate
  }
  const slash = candidate.lastIndexOf('/')
  const dir = slash >= 0 ? candidate.slice(0, slash + 1) : ''
  const base = slash >= 0 ? candidate.slice(slash + 1) : candidate
  const dot = base.lastIndexOf('.')
  const stem = dot > 0 ? base.slice(0, dot) : base
  const ext = dot > 0 ? base.slice(dot) : ''
  let index = 2
  while (index < 10000) {
    const next = `${dir}${stem} (${index})${ext}`
    if (!used.has(next.toLowerCase())) {
      used.add(next.toLowerCase())
      return next
    }
    index += 1
  }
  used.add(folded)
  return candidate
}

export function buildExtractPlan(listing: ArchiveListing, archiveName: string): ExtractPlan {
  const files = listing.entries.filter((entry) => !entry.dir)
  const folderName = files.length > 1 ? archiveExtractionFolderName(archiveName) : null
  const used = new Set<string>()
  const items: ExtractPlanItem[] = []
  let skipped = 0
  let totalBytes = 0
  for (const entry of files) {
    const safe = sanitizeArchiveRelativePath(entry.path)
    if (!safe) {
      skipped += 1
      continue
    }
    const candidate = folderName ? `${folderName}/${safe}` : safe
    items.push({
      archivePath: entry.path,
      targetRelPath: uniqueTargetPath(candidate, used),
      size: entry.size,
    })
    totalBytes += entry.size
  }
  return { folderName, items, skipped, totalBytes }
}

export async function extractArchive(
  source: ArchiveSource,
  options: ExtractOptions,
): Promise<ExtractResult> {
  const plan = options.plan ?? buildExtractPlan(source.listing, source.name)
  if (plan.items.length === 0) {
    throw new Error(plan.skipped > 0 ? '压缩包内没有可安全解压的文件' : '压缩包里没有可解压的文件')
  }
  if (Math.max(plan.totalBytes, source.listing.totalBytes) > MAX_ARCHIVE_DECODE_BYTES) {
    throw new Error('解压后体积超过 512MB，请改用系统解压工具打开这个压缩包')
  }
  const total = plan.items.length
  let written = 0
  let totalBytes = 0
  for (const item of plan.items) {
    let data: Uint8Array
    try {
      data = await readArchiveEntry(source, item.archivePath, options.fallback, options.password)
    } catch (error: unknown) {
      throw new Error(`解压 ${item.archivePath} 失败：${errorMessage(error, '条目读取失败')}`)
    }
    totalBytes += data.byteLength
    if (totalBytes > MAX_ARCHIVE_DECODE_BYTES) {
      throw new Error('解压后体积超过 512MB，请改用系统解压工具打开这个压缩包')
    }
    try {
      await options.writeFile(item.targetRelPath, data)
    } catch (error: unknown) {
      throw new Error(`写入 ${item.targetRelPath} 失败：${errorMessage(error, '本地文件写入失败')}`)
    }
    written += 1
    options.onProgress?.(written, total)
  }
  return { written, skipped: plan.skipped, totalBytes, folderName: plan.folderName }
}

/** 归档条目另存/单文件解压时的安全文件名。 */
export function archiveEntrySaveName(path: string): string {
  const leaf = path.split('/').pop() ?? ''
  const safe = sanitizeArchiveRelativePath(leaf)
  return safe ?? '解压文件'
}

/** 桌面端保存通道使用 base64；分块拼接避免大文件展开参数导致调用栈溢出。 */
export function bytesToBase64(bytes: Uint8Array): string {
  if (typeof btoa !== 'function') throw new Error('当前环境不支持保存二进制文件')
  const chunks: string[] = []
  const step = 0x8000
  for (let offset = 0; offset < bytes.length; offset += step) {
    const slice = bytes.subarray(offset, offset + step)
    let piece = ''
    for (let i = 0; i < slice.length; i += 1) piece += String.fromCharCode(slice[i] ?? 0)
    chunks.push(piece)
  }
  return btoa(chunks.join(''))
}

/** 拼接本地展示/保存路径（Windows 用反斜杠，其它系统用斜杠）。 */
export function joinLocalPath(dir: string, relPath: string): string {
  const root = dir.replace(/[\\/]+$/, '')
  const separator = /^[A-Za-z]:[\\/]/.test(root) || root.includes('\\') ? '\\' : '/'
  const rel = relPath.split('/').filter(Boolean).join(separator)
  return root ? `${root}${separator}${rel}` : rel
}

export { MAX_ARCHIVE_DECODE_BYTES }
