// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * rn-compat/native-extras.ts —— RN 壳依赖的三件"非 UI 原生件"在小程序端的等价实现。
 *
 * 为什么必须补这三件(2026-10-26 就绪尺现读):
 *   279 屏的 import 闭包里,`react-native-restart` + `expo-file-system` 由
 *   `theme/active-tokens.ts` **一处**带入全部 279 屏,`nativewind` 由
 *   `theme/color-scheme-sync.ts` **一处**带入 267 屏。三枚缺一,共享屏/RN 壳在 mini
 *   构建期就解析失败 —— 于是"一份共享源两端渲染"退化成逐屏重写。
 *
 * 降级口径(每一处都显式点名,不静默):
 *   · react-native-restart:小程序不能重启 JS 运行时 ⇒ 空实现。主题偏好已落盘,_下次冷启动_
 *     即生效;调用方本来就把重启失败当"下轮生效"处理。
 *   · expo-file-system:小程序无同步原生文件 API ⇒ 文本用本地 Storage 承载 `File.textSync/write`(主题偏好这种小文本语义等价);
 *     二进制写入走宿主 `FileSystemManager.writeFileSync` 落真实文件(TTS 音频/上传临时文件可播放可上传),
 *     宿主没有 FS 能力时二进制保留在内存并告警一次。**其余不支持的 API 一律显式抛 `NotSupportedError`**
 *     (`code = ERR_NOT_SUPPORTED`)或显式 `null` 常量,绝不返回空值假装成功(XUI-054)。
 *   · nativewind:`colorScheme` store 只是"把 App 主题同步给 dark: 变体";小程序端主题由
 *     端内 store + Taro 导航栏负责,这里保留读回语义,不做窗口级副作用。
 *
 * 单源纪律:本文件是**唯一**出口,别名表(config/index.ts)三处都指向它。
 */
import { createWarnOnce } from './warn-once.js'
import Taro from '@tarojs/taro'

const MEM = new Map<string, string>()
const BIN = new Map<string, Uint8Array>()
const KEY = (uri: string) => `ihui-compat-fs:${uri}`

const warnOnce = createWarnOnce()

type MiniFsManager = {
  writeFileSync?: (filePath: string, data: string | ArrayBuffer, encoding?: string) => void
  readFileSync?: (filePath: string, encoding?: string) => string | ArrayBuffer
  unlinkSync?: (filePath: string) => void
  mkdirSync?: (dirPath: string, recursive?: boolean) => void
  accessSync?: (filePath: string) => void
}

function getFsManager(): MiniFsManager | null {
  try {
    const fn = (Taro as unknown as { getFileSystemManager?: () => unknown }).getFileSystemManager
    if (typeof fn !== 'function') return null
    const mgr = fn.call(Taro) as MiniFsManager
    return mgr && typeof mgr === 'object' ? mgr : null
  } catch {
    return null
  }
}

function utf8FromBytes(bytes: Uint8Array): string {
  const TextDecoderCtor = (
    globalThis as unknown as {
      TextDecoder?: new (label?: string) => { decode(input: Uint8Array): string }
    }
  ).TextDecoder
  if (TextDecoderCtor) {
    try {
      return new TextDecoderCtor('utf-8').decode(bytes)
    } catch {
      /* 宿主缺 UTF-8 解码器 ⇒ 走逐字节兜底 */
    }
  }
  let out = ''
  for (let i = 0; i < bytes.length; i++) out += String.fromCharCode(bytes[i] as number)
  return out
}

function hostFileExists(uri: string): boolean {
  const mgr = getFsManager()
  if (!mgr?.accessSync) return false
  try {
    mgr.accessSync(uri)
    return true
  } catch {
    return false
  }
}

function fsRead(uri: string): string | null {
  if (MEM.has(uri)) return MEM.get(uri) ?? null
  try {
    const v = Taro.getStorageSync(KEY(uri))
    return typeof v === 'string' && v !== '' ? v : null
  } catch {
    return null
  }
}

function fsWrite(uri: string, text: string): void {
  MEM.set(uri, text)
  try {
    Taro.setStorageSync(KEY(uri), text)
  } catch {
    warnOnce('fs-write', '本地存储不可用,本次写入仅存于内存(冷启动后丢失)')
  }
}

/**
 * 根目录优先取宿主声明的用户目录(支付宝/微信的 USER_DATA_PATH 前缀不同);
 * 取不到再回落历史微信前缀，保证已有路径不变。
 */
function userDataPath(): string {
  try {
    const envPath = (Taro as unknown as { env?: { USER_DATA_PATH?: string } }).env?.USER_DATA_PATH
    if (typeof envPath === 'string' && envPath.length > 0) return envPath
  } catch {
    /* 宿主未暴露 env ⇒ 回落 */
  }
  return 'wxfile://usr'
}

const USER_DATA_PATH = userDataPath()

/** expo-file-system 的两个根目录常量(与 RN 侧同名,值是小程序内的语义前缀) */
export const Paths = {
  document: USER_DATA_PATH,
  cache: `${USER_DATA_PATH}/cache`,
} as const

const B64_CHARS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/'

/** 二进制字节 → Base64(写真实文件/上传时用;不把字节逐位塞进 Storage)。 */
function bytesToBase64(bytes: Uint8Array): string {
  let out = ''
  for (let i = 0; i < bytes.length; i += 3) {
    const b0 = bytes[i] as number
    const b1 = bytes[i + 1]
    const b2 = bytes[i + 2]
    out += B64_CHARS[b0 >> 2]
    out += B64_CHARS[((b0 & 3) << 4) | ((b1 ?? 0) >> 4)]
    out += b1 === undefined ? '=' : B64_CHARS[((b1 & 15) << 2) | ((b2 ?? 0) >> 6)]
    out += b2 === undefined ? '=' : B64_CHARS[b2 & 63]
  }
  return out
}

/** Base64 → 字节:恢复宿主真实文件内容,供 File.open(ReadWrite) 续写/校验大小。 */
function base64ToBytes(text: string): Uint8Array {
  const clean = text.replace(/[^A-Za-z0-9+/=]/g, '')
  const out: number[] = []
  for (let i = 0; i < clean.length; i += 4) {
    const c0 = B64_CHARS.indexOf(clean[i] ?? '')
    const c1 = B64_CHARS.indexOf(clean[i + 1] ?? '')
    if (c0 < 0 || c1 < 0) break
    const c2 = clean[i + 2] === '=' ? -1 : B64_CHARS.indexOf(clean[i + 2] ?? '')
    const c3 = clean[i + 3] === '=' ? -1 : B64_CHARS.indexOf(clean[i + 3] ?? '')
    out.push((c0 << 2) | (c1 >> 4))
    if (c2 >= 0) {
      out.push(((c1 & 15) << 4) | (c2 >> 2))
      if (c3 >= 0) out.push(((c2 & 3) << 6) | c3)
    }
  }
  return new Uint8Array(out)
}

/** 存储态文本的 UTF-8 → Base64 兜底(真实临时文件走宿主文件系统读取,不经过这里)。 */
function utf8ToBase64(text: string): string {
  const bytes: number[] = []
  for (let i = 0; i < text.length; i++) {
    let code = text.charCodeAt(i)
    if (code >= 0xd800 && code <= 0xdbff && i + 1 < text.length) {
      const next = text.charCodeAt(i + 1)
      if (next >= 0xdc00 && next <= 0xdfff) {
        code = 0x10000 + ((code - 0xd800) << 10) + (next - 0xdc00)
        i++
      }
    }
    if (code < 0x80) bytes.push(code)
    else if (code < 0x800) bytes.push(0xc0 | (code >> 6), 0x80 | (code & 0x3f))
    else if (code < 0x10000)
      bytes.push(0xe0 | (code >> 12), 0x80 | ((code >> 6) & 0x3f), 0x80 | (code & 0x3f))
    else
      bytes.push(
        0xf0 | (code >> 18),
        0x80 | ((code >> 12) & 0x3f),
        0x80 | ((code >> 6) & 0x3f),
        0x80 | (code & 0x3f),
      )
  }
  let out = ''
  for (let i = 0; i < bytes.length; i += 3) {
    const b0 = bytes[i] as number
    const b1 = bytes[i + 1]
    const b2 = bytes[i + 2]
    out += B64_CHARS[b0 >> 2]
    out += B64_CHARS[((b0 & 3) << 4) | ((b1 ?? 0) >> 4)]
    out += b1 === undefined ? '=' : B64_CHARS[((b1 & 15) << 2) | ((b2 ?? 0) >> 6)]
    out += b2 === undefined ? '=' : B64_CHARS[b2 & 63]
  }
  return out
}

/**
 * expo-file-system 的 FileMode 位标记:小程序端 `File.open` 按同一套位语义解释
 * (Read/Write 只决定是否写回,Truncate 清空,Append 从尾部续写)。
 */
export const FileMode = {
  Read: 0x1,
  Write: 0x2,
  ReadWrite: 0x3,
  Truncate: 0x4,
  Append: 0x8,
  Create: 0x10,
} as const

export interface MiniFileHandle {
  offset: number
  readonly size: number
  writeBytes(bytes: Uint8Array): void
  readBytes(length: number): Uint8Array
  flush(): void
  close(): void
}

/** `new File(dir, name)` 的等价物:同步读写 + exists/size/uri */
export class File {
  readonly uri: string
  constructor(...parts: Array<string | undefined>) {
    this.uri = parts.filter((p): p is string => typeof p === 'string' && p.length > 0).join('/')
  }

  get exists(): boolean {
    return BIN.has(this.uri) || hostFileExists(this.uri) || fsRead(this.uri) !== null
  }

  get size(): number {
    const binary = BIN.get(this.uri)
    if (binary) return binary.byteLength
    const mgr = getFsManager()
    if (mgr?.readFileSync) {
      try {
        const raw = mgr.readFileSync(this.uri, 'base64')
        if (typeof raw === 'string') return Math.floor((raw.length * 3) / 4)
      } catch {
        /* 非真实文件 ⇒ 回落存储态文本长度 */
      }
    }
    return fsRead(this.uri)?.length ?? 0
  }

  textSync(): string {
    const binary = BIN.get(this.uri)
    if (binary) return utf8FromBytes(binary)
    const mgr = getFsManager()
    if (mgr?.readFileSync) {
      try {
        const raw = mgr.readFileSync(this.uri, 'utf-8')
        if (typeof raw === 'string') return raw
      } catch {
        /* 非真实文件 ⇒ 读内存/Storage */
      }
    }
    return fsRead(this.uri) ?? ''
  }

  async text(): Promise<string> {
    return this.textSync()
  }

  /**
   * 读文件为 Base64(PdfToolsScreen 等上传链使用)。
   * 优先用内存里的二进制写入结果;其次用宿主文件系统读真实临时文件(chooseMessageFile 的 tempFilePath);
   * 非真实路径的内存/存储文本回退为 UTF-8 Base64,避免把无文件静默当空串上传。
   */
  async base64(): Promise<string> {
    const binary = BIN.get(this.uri)
    if (binary) return bytesToBase64(binary)
    const mgr = getFsManager()
    if (mgr) {
      try {
        const res = (await Taro.getFileSystemManager().readFile({
          filePath: this.uri,
          encoding: 'base64',
        })) as unknown as { data?: string }
        if (typeof res?.data === 'string') return res.data
      } catch (err) {
        const stored = fsRead(this.uri)
        if (stored !== null) return utf8ToBase64(stored)
        throw err
      }
    }
    const stored = fsRead(this.uri)
    if (stored !== null) return utf8ToBase64(stored)
    return unsupported('File.base64')
  }

  /**
   * 写文件:
   *  · 文本 → 落本地存储(主题偏好这类小文本语义等价);
   *  · 二进制 → 用宿主 FileSystemManager 写真实文件(TTS 语音、上传临时文件需要可播放/可上传的路径);
   *    宿主没有 FS 能力时保留在内存,`base64()`/`size` 仍可读,并显式告警一次不假装落盘。
   */
  write(content: string | Uint8Array): void {
    if (typeof content === 'string') {
      BIN.delete(this.uri)
      fsWrite(this.uri, content)
      return
    }
    if (!(content instanceof Uint8Array)) {
      unsupported('File.write(content)')
    }
    const bytes = new Uint8Array(content)
    BIN.set(this.uri, bytes)
    const mgr = getFsManager()
    if (mgr?.writeFileSync) {
      try {
        const slash = this.uri.lastIndexOf('/')
        if (slash > 0) {
          try {
            mgr.mkdirSync?.(this.uri.slice(0, slash), true)
          } catch {
            /* 目录已存在或无 mkdir 能力时不阻断写入 */
          }
        }
        mgr.writeFileSync(this.uri, bytesToBase64(bytes), 'base64')
        return
      } catch (err) {
        warnOnce(
          'fs-write-binary',
          `二进制写宿主文件失败，仅保留在内存(冷启动后丢失): ${err instanceof Error ? err.message : String(err)}`,
        )
        return
      }
    }
    warnOnce(
      'fs-write-binary-memory',
      '宿主未提供文件系统管理器，二进制仅保留在内存(冷启动后丢失，可读 base64/size)',
    )
  }

  create(): void {
    /* 真实文件写入时按需 mkdir;内存态无需创建 */
  }

  /**
   * 打开写入句柄:小程序没有原生 fd,用内存缓冲承接按偏移写入(分片下载/续传只用到
   * `offset`/`writeBytes`/`size`/`close`),关闭时复用 `write(Uint8Array)` 落宿主真实文件或内存。
   * 只读模式不写回;Truncate 从空缓冲开始,Append 从尾部续写,ReadWrite 读取已落盘内容。
   */
  open(mode: number = FileMode.Read): MiniFileHandle {
    const writable = (mode & (FileMode.Write | FileMode.Truncate | FileMode.Append | FileMode.Create)) !== 0
    let buffer =
      (mode & FileMode.Truncate) !== 0 ? new Uint8Array(0) : this.readBinary()
    let offset = (mode & FileMode.Append) !== 0 ? buffer.byteLength : 0
    let closed = false
    const ensureOpen = (): void => {
      if (closed) throw new Error('文件句柄已关闭')
    }
    const persist = (): void => {
      if (!writable) return
      this.write(new Uint8Array(buffer))
    }
    return {
      get offset(): number {
        return offset
      },
      set offset(value: number) {
        ensureOpen()
        offset = Math.max(0, Math.floor(Number(value) || 0))
      },
      get size(): number {
        return buffer.byteLength
      },
      writeBytes(chunk: Uint8Array): void {
        ensureOpen()
        const bytes = chunk instanceof Uint8Array ? chunk : new Uint8Array(chunk)
        const end = offset + bytes.byteLength
        if (end > buffer.byteLength) {
          const grown = new Uint8Array(end)
          grown.set(buffer)
          buffer = grown
        }
        buffer.set(bytes, offset)
        offset = end
      },
      readBytes(length: number): Uint8Array {
        ensureOpen()
        const end = Math.min(buffer.byteLength, offset + Math.max(0, Math.floor(Number(length) || 0)))
        const out = buffer.slice(offset, end)
        offset = end
        return out
      },
      flush(): void {
        ensureOpen()
        if (writable) persist()
      },
      close(): void {
        if (closed) return
        closed = true
        if (writable) persist()
      },
    }
  }

  /** 读取当前文件字节:优先内存态,其次宿主真实文件,均无则空缓冲。 */
  private readBinary(): Uint8Array {
    const inMemory = BIN.get(this.uri)
    if (inMemory) return new Uint8Array(inMemory)
    const mgr = getFsManager()
    if (mgr?.readFileSync) {
      try {
        const raw = mgr.readFileSync(this.uri, 'base64')
        if (typeof raw === 'string' && raw.length > 0) return base64ToBytes(raw)
      } catch {
        /* 非真实文件 ⇒ 空缓冲起始 */
      }
    }
    return new Uint8Array(0)
  }

  /** 上传任务(createUploadTask):小程序用 Taro.uploadFile 承载 multipart 上传。 */
  createUploadTask(url: string, options: CreateUploadTaskOptions = {}): MiniUploadTask {
    const method = (options.httpMethod ?? 'POST').toUpperCase()
    const uploadType = options.uploadType ?? UploadType.MULTIPART
    const unsupportedReason =
      method !== 'POST'
        ? `createUploadTask(httpMethod=${method})`
        : uploadType !== UploadType.MULTIPART
          ? `createUploadTask(uploadType=${uploadType})`
          : typeof Taro.uploadFile !== 'function'
            ? 'createUploadTask(Taro.uploadFile)'
            : null
    if (unsupportedReason) {
      return {
        uploadAsync: async (): Promise<UploadAsyncResult> => {
          throw new NotSupportedError(unsupportedReason)
        },
        cancelAsync: async (): Promise<void> => {},
      }
    }
    let nativeTask: { abort?: () => void } | null = null
    return {
      uploadAsync: () =>
        new Promise<UploadAsyncResult>((resolve, reject) => {
          try {
            const task = Taro.uploadFile({
              url,
              filePath: this.uri,
              name: options.fieldName || 'file',
              header: options.headers ?? {},
              formData: options.parameters,
              success: (res) => {
                const raw = (res as unknown as { data?: unknown }).data
                const body =
                  typeof raw === 'string' ? raw : raw === undefined ? '' : JSON.stringify(raw)
                const status = Number((res as unknown as { statusCode?: number }).statusCode)
                resolve({ status: Number.isFinite(status) && status > 0 ? status : 200, body })
              },
              fail: (err) => {
                const msg = String((err as unknown as { errMsg?: string })?.errMsg ?? '')
                reject(new Error(msg || 'uploadFile:fail'))
              },
            }) as unknown as {
              abort?: () => void
              onProgressUpdate?: (cb: (p: UploadProgressLike) => void) => void
              progress?: (cb: (p: UploadProgressLike) => void) => void
            }
            nativeTask = task
            const onProgress = (p: UploadProgressLike): void => {
              options.onProgress?.({
                bytesSent: Number(p.totalBytesSent ?? 0),
                totalBytes: Number(p.totalBytesExpectedToSend ?? 0),
              })
            }
            if (typeof task?.onProgressUpdate === 'function') task.onProgressUpdate(onProgress)
            else if (typeof task?.progress === 'function') task.progress(onProgress)
          } catch (err) {
            reject(err instanceof Error ? err : new Error(String(err)))
          }
        }),
      cancelAsync: async (): Promise<void> => {
        try {
          nativeTask?.abort?.()
        } catch {
          /* 任务可能已结束，中止失败不抛 */
        }
      },
    }
  }

  delete(): void {
    BIN.delete(this.uri)
    const mgr = getFsManager()
    if (mgr?.unlinkSync && hostFileExists(this.uri)) {
      try {
        mgr.unlinkSync(this.uri)
      } catch {
        /* 真实文件可能已被宿主清理，删除失败不抛 */
      }
    }
    MEM.delete(this.uri)
    try {
      Taro.removeStorageSync(KEY(this.uri))
    } catch {
      /* 未落盘过即无需删 */
    }
  }
}

/** `new Directory(...)` 的等价物(闭包里只出现构造与 create) */
export class Directory {
  readonly uri: string
  constructor(...parts: Array<string | undefined>) {
    this.uri = parts.filter((p): p is string => typeof p === 'string' && p.length > 0).join('/')
  }

  get exists(): boolean {
    return true
  }

  create(): void {
    const mgr = getFsManager()
    if (!mgr?.mkdirSync) return
    try {
      mgr.mkdirSync(this.uri, true)
    } catch (err) {
      warnOnce(
        'fs-mkdir',
        `创建目录失败(继续使用宿主默认目录): ${err instanceof Error ? err.message : String(err)}`,
      )
    }
  }
}

/**
 * 能力探测出口:调用方先判 `supported`,不要拿"没抛错"当能力存在。
 * 下载续传/内容 URI 仍不支持;`File.open` 只是内存缓冲句柄,关闭时落同一宿主文件。
 */
export const fileSystemSupport = {
  supported: false,
  reason:
    '下载/断点续传/内容 URI 不支持;文本走本地存储,二进制走宿主文件系统或内存,File.open 为内存缓冲并在 flush/close 落盘,上传走 Taro.uploadFile',
} as const

export const NOT_SUPPORTED_CODE = 'ERR_NOT_SUPPORTED'

/** 显式 not-supported:错误码固定,调用方按 `code` 判,不要匹配 message。 */
export class NotSupportedError extends Error {
  readonly code = NOT_SUPPORTED_CODE
  constructor(api: string) {
    super(`[rn-compat] expo-file-system.${api} 在小程序端不支持(无原生文件系统)`)
    this.name = 'NotSupportedError'
  }
}

function unsupported(api: string): never {
  throw new NotSupportedError(api)
}

export const UploadType = {
  MULTIPART: 'multipart',
  BINARY_CONTENT: 'binary_content',
} as const

interface UploadProgressLike {
  totalBytesSent?: number
  totalBytesExpectedToSend?: number
}

interface UploadAsyncResult {
  status: number
  body: string
}

interface MiniUploadTask {
  uploadAsync(): Promise<UploadAsyncResult>
  cancelAsync(): Promise<void>
}

interface CreateUploadTaskOptions {
  httpMethod?: string
  uploadType?: string
  fieldName?: string
  mimeType?: string
  headers?: Record<string, string>
  parameters?: Record<string, unknown>
  onProgress?: (progress: { bytesSent: number; totalBytes: number }) => void
}

/**
 * 目录常量:小程序没有这两个目录,显式 `null`(不是空串),调用方必须判空后降级。
 */
export const cacheDirectory: string | null = null
export const documentDirectory: string | null = null

export function createDownloadResumable(..._args: unknown[]): never {
  return unsupported('createDownloadResumable')
}

/**
 * expo-file-system/legacy 的异步目录/复制/删除成员 —— 小程序端没有原生文件系统,
 * 与 createDownloadResumable 保持同一口径:显式抛 NotSupportedError,不静默成功。
 * 端侧调用方(on-device/model-store)均已包 try/catch,缺文件时按不可用降级。
 */
export async function makeDirectoryAsync(..._args: unknown[]): Promise<never> {
  return unsupported('makeDirectoryAsync')
}

export async function copyAsync(..._args: unknown[]): Promise<never> {
  return unsupported('copyAsync')
}

export async function deleteAsync(..._args: unknown[]): Promise<never> {
  return unsupported('deleteAsync')
}

export async function getContentUriAsync(..._args: unknown[]): Promise<never> {
  return unsupported('getContentUriAsync')
}

/** nativewind 的 colorScheme store:保留读回语义,不做窗口级副作用 */
let scheme: 'light' | 'dark' | null = null

export const colorScheme = {
  get: (): 'light' | 'dark' | null => scheme,
  set: (value: 'light' | 'dark' | 'system'): void => {
    // 'system' 表示把控制权交还系统;小程序端跟随系统由 Taro 主题事件负责
    scheme = value === 'system' ? scheme : value
  },
}

export function useColorScheme(): 'light' | 'dark' | null {
  return scheme
}

/** nativewind 的其余导出口(闭包里未用到,给出同形空实现防"缺导出即编译失败") */
export function cssInterop<C>(component: C): C {
  return component
}

export function vars(values: Record<string, string>): Record<string, string> {
  return values
}

export function styled<C>(component: C): C {
  return component
}

/**
 * react-native-restart 的默认导出:`restart()` 在小程序端无对应能力。
 * 主题偏好已在 commitRnTheme 里落盘,空实现 = "本次不重载、下次冷启动生效"。
 */
const Restart = {
  restart(reason?: string): void {
    warnOnce(
      'restart',
      `运行时重载在小程序端不支持(${reason ?? 'restart'})⇒ 按"下次冷启动生效"降级,偏好已落盘`,
    )
  },
}

export default Restart
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/** expo-device:闭包只取 modelId(设备指纹的输入);取不到系统信息时给常量 unknown,绝不抛 */
function systemInfo(): Record<string, unknown> {
  try {
    return Taro.getSystemInfoSync() as unknown as Record<string, unknown>
  } catch {
    return {}
  }
}

export const modelId: string = String(systemInfo().model ?? 'unknown')
export const modelName: string = String(systemInfo().model ?? 'unknown')
export const osName: string = String(systemInfo().system ?? 'unknown')
export const osVersion: string = String(systemInfo().system ?? '')
/** expo 的 DeviceType.PHONE = 1;小程序只运行在手机/平板,不做设备类型细分 */
export async function getDeviceTypeAsync(): Promise<number> {
  return 1
}

/**
 * expo-device 的内存总量字段。小程序拿不到可靠物理内存,显式给 undefined(未知),
 * 不伪造数值;getMaxMemoryAsync 返回 0 表示未知,调用方按「读不到」降级。
 */
export const totalMemory: number | undefined = undefined

export async function getMaxMemoryAsync(): Promise<number> {
  return 0
}

/**
 * expo-web-browser:小程序没有"应用内浏览器会话",deep link 回跳这条链在小程序端不可用。
 *   · openBrowserAsync:打开普通网页 ⇒ 走端内 web-view 页(与「关于我们」的外链同一出口);
 *   · openAuthSessionAsync:**显式按取消返回**,绝不假装 success —— 假装成功会让调用方
 *     等一个永远不会到的回跳,卡在 loading(错比慢更难查)。
 */
export const WebBrowserResultType = {
  CANCEL: 'cancel',
  DISMISS: 'dismiss',
  LOCKED: 'locked',
  OPENED: 'opened',
} as const

export async function openBrowserAsync(url: string): Promise<{ type: 'opened' | 'cancel' }> {
  try {
    await Taro.navigateTo({ url: `/pages/webview/index?url=${encodeURIComponent(url)}` })
    return { type: 'opened' }
  } catch {
    return { type: 'cancel' }
  }
}

export async function openAuthSessionAsync(
  _url: string,
  _redirectUrl?: string,
): Promise<{ type: 'cancel' }> {
  warnOnce(
    'auth-session',
    '小程序端无应用内认证会话(deep link 回跳不可用)⇒ 本流程按取消处理,请走端内登录',
  )
  return { type: 'cancel' }
}

export function maybeCompleteAuthSession(): void {
  /* 无弹出窗口需要收尾 */
}

export async function dismissBrowser(): Promise<void> {
  /* 无浏览器会话可收尾 */
}

export async function dismissAuthSession(): Promise<void> {
  /* 无认证会话可收尾 */
}

/**
 * expo-linking:小程序的自定义 scheme 深链由平台托管。
 * 初始 URL 用启动参数合成(路径 + query),不猜 scheme 的主机段;监听为空实现并返回可 remove 的句柄。
 */
export function createURL(path: string): string {
  return `ihui-miniapp://${String(path ?? '').replace(/^\/+/, '')}`
}

export async function getInitialURL(): Promise<string | null> {
  try {
    const opts = Taro.getLaunchOptionsSync()
    const query = (opts?.query ?? {}) as Record<string, string>
    const qs = Object.keys(query)
      .map((k) => `${k}=${encodeURIComponent(String(query[k]))}`)
      .join('&')
    return `ihui-miniapp://${opts?.path ?? ''}${qs ? `?${qs}` : ''}`
  } catch {
    return null
  }
}

export function addEventListener(
  _type: 'url',
  _handler: (event: { url: string }) => void,
): { remove: () => void } {
  return {
    remove(): void {
      /* 小程序没有运行中深链回调 */
    },
  }
}

export function parse(url: string): {
  scheme?: string
  path?: string
  queryParams: Record<string, string>
} {
  const m = /^([a-z][\w+.-]*):\/\/([^?#]*)(?:\?([^#]*))?/i.exec(String(url ?? ''))
  const queryParams: Record<string, string> = {}
  if (m?.[3]) {
    for (const kv of m[3].split('&')) {
      const [k, v] = kv.split('=')
      // 深链 query 里可能出现非合法百分号编码(如 `?discount=100%`)⇒ 解码失败按原样回落
      // (与 native-asset.ts decodeName 同型防御,炸整页不炸一个参数)
      if (k) {
        let decoded = v ?? ''
        try {
          decoded = decodeURIComponent(v ?? '')
        } catch {
          decoded = v ?? ''
        }
        queryParams[k] = decoded
      }
    }
  }
  return { scheme: m?.[1], path: m?.[2] ?? '', queryParams }
}

export async function canOpenURL(): Promise<boolean> {
  return false
}

export async function openURL(url: string): Promise<void> {
  await Taro.navigateTo({ url: `/pages/webview/index?url=${encodeURIComponent(url)}` })
}
