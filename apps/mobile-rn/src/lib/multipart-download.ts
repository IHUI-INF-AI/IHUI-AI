// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
// i18n-content-exempt-file: 多语言常量数据定义(label/title/description等选项值,内容体系定为中文单语,产品决策2026-11-15) until 2027-05-31

/**
 * multipart-download.ts — 从 Gitee「多分片」并行下载整包(2026-11-05 立)。
 *
 * 为什么要有它(2026-11-05 同机同网实测,不是推测):
 *   - 站点腿(EdgeOne 免费版)有**套餐吞吐硬顶**:h1 4 连接 4.5–6.4 MB/s,加到 16/24 连接
 *     仍是 ≈4.9 MB/s —— 加并发不再产出任何吞吐,这不是客户端能解的;
 *   - Gitee 单文件**不认 Range**(`Range` 探针回 200 整包 + Content-Length 83310445),
 *     但多连接线性叠加:1/4/8 连接 = 1.92 / 7.23 / 15.36 MB/s,没有 per-IP 封顶;
 *   - 本机出口基准(清华镜像)8 连接 65 MB/s ⇒ 15 MB/s 还远没摸到用户带宽上限。
 * 结论:不花钱想再快,唯一可动的变量是「把一条连接变成 N 条独立连接」。Range 分片做不到
 * (服务端不认),所以在**发布侧把 APK 切成 N 份独立文件**,客户端 8 路并发各拉一份,
 * 用 FileHandle 定位写拼回同一个文件 —— 每份都是一次普通 GET,不需要 Range。
 *
 * 与 ranged-download.ts 的分工(别混):
 *   - ranged-download:单文件 + `Range: bytes=…`,解决的是「单连接慢、但服务端认 Range」;
 *   - 本模块:多文件 + 多连接,解决的是「服务端不认 Range / 套餐把单条连接卡死」。
 *
 * 三条红线(与整包更新同源):
 *   1. **不静默降级**:清单读不到 / 版本不符 / 体积对不上,一律抛错,由 apk-update 退回单文件腿;
 *   2. **不隐瞒速度**:进度回调带 4 秒滚动窗口的 bytesPerSecond,UI 才能说真话;
 *   3. **不留半包**:清单总字节与实际落盘字节不符即报错,绝不把残包交给安装器。
 *
 * 体积口径由**清单**给出,不靠 Content-Length 猜:分片是独立附件,各自长度本来就不同,
 * 只有清单里的 `totalBytes` + 每份 `size` 才能把"拼出来的包"和"服务端要发的包"对齐。
 */

import { sleep } from '@ihui/shared/utils/async'
import { File, FileMode } from '@/platform/fs'
import { createSpeedMeter, DownloadCancellation, DownloadCancelledError } from './ranged-download'
import { createOnceCleanupSettler } from './once-cleanup-settler'

/** 16 路是 2026-12-18 实测档:16 路 16.09 MB/s 零错误;32 路会触发 Gitee 反爬挑战。 */
const DEFAULT_PARTS_CONCURRENCY = 16
/** 首字节看门狗:30s 内一个字节都没到货 ⇒ 撤单回退(Gitee 实测 TTFB 0.32s)。 */
const DEFAULT_PARTS_STALL_TIMEOUT_MS = 30_000
/** 分片份数上限:64 份足够覆盖 85–200MB 的包,也防止清单被塞进几千条请求。 */
const MAX_PARTS = 64
const MAX_PART_ATTEMPTS = 3
const RETRY_BASE_MS = 600
const SPEED_WINDOW_MS = 4000
/** 单份重试时的速率下限:按它折算 XHR 超时,低于它就没必要继续等。 */
const FLOOR_BYTES_PER_SECOND = 30 * 1024
/** 官网签名 APK 的体积下限(与 apk-download-legs 的 APK_MIN_BYTES 同源,此处不 import 以保持模块可单测)。 */
const MIN_TOTAL_BYTES = 50 * 1024 * 1024
/**
 * 单片声明上限 64 MiB。XHR 只能拿整片 ArrayBuffer(见 createXhrPartTransport),
 * 单片多大就要先占多大内存;超过这条线不是"慢",而是低端机直接 OOM。
 */
export const MAX_PART_BYTES = 64 * 1024 * 1024
/**
 * 整包声明上限 256 MiB。8 路并发 × 单片上限的理论峰值由它收紧
 * (真实发布包 85–200MB 在界内);超界一律判"清单不可用",退回单文件腿,不落盘、不降级。
 */
export const MAX_TOTAL_BYTES = 256 * 1024 * 1024
const MANIFEST_TIMEOUT_MS = 10_000
/** 清单协议名:发布脚本写同一串;读到别名或旧格式一律判不可用,不猜。 */
export const PARTS_MANIFEST_SCHEMA = 'ihui-apk-parts/v1'
const PART_NAME_RE = /^ihui-ai-[0-9A-Za-z._+-]+-part-\d{2,3}\.bin$/
const ALLOWED_PART_ORIGINS = new Set([
  'https://gitee.com',
  'https://raw.giteeusercontent.com',
  'https://fast.aizhs.top:8443',
  'https://www.aizhs.top',
])

/** 清单不可用 / 与本次要下的版本对不上 / 体积自相矛盾。属可降级,不是"下载失败"。 */
export class PartsUnavailableError extends Error {
  /** 机器可判错误码;`ERR_PARTS_OVER_LIMIT` = 声明体积越过内存上限,调用方必须退回单文件腿。 */
  readonly code: string
  constructor(message: string, code = 'ERR_PARTS_UNAVAILABLE') {
    super(message)
    this.name = 'PartsUnavailableError'
    this.code = code
  }
}

/** 分片腿在首字节到货前停滞。与"清单不可用"同属可降级,但原因要分开报,便于排查。 */
class PartsStalledError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'PartsStalledError'
  }
}

interface ApkPart {
  /** 附件名(Gitee Release 直链的最后一段) */
  name: string
  /** 该份字节数(清单声明,下载后逐份对账) */
  size: number
}

interface ApkPartsManifest {
  version: string
  versionCode: number | null
  totalBytes: number
  parts: ApkPart[]
}

function isPositiveInt(n: unknown): n is number {
  return typeof n === 'number' && Number.isInteger(n) && n > 0
}

/**
 * 解析并校验清单。**任何一条不满足都抛 PartsUnavailableError**,不返回"差不多能用"的对象:
 * 让残缺清单走到下载层只会拼出校验必挂的包(与桌面端「同名附件冒名旧包」同源教训)。
 */
export function parsePartsManifest(
  raw: string,
  expectedVersion: string,
  minTotalBytes: number = MIN_TOTAL_BYTES,
): ApkPartsManifest {
  let data: unknown
  try {
    data = JSON.parse(raw)
  } catch {
    throw new PartsUnavailableError('清单不是合法 JSON')
  }
  if (!data || typeof data !== 'object') throw new PartsUnavailableError('清单不是对象')
  const obj = data as Record<string, unknown>
  if (obj.schema !== PARTS_MANIFEST_SCHEMA) {
    throw new PartsUnavailableError(`清单 schema 不是 ${PARTS_MANIFEST_SCHEMA}`)
  }
  const version = typeof obj.version === 'string' ? obj.version.trim() : ''
  if (!version) throw new PartsUnavailableError('清单缺少 version')
  if (version !== expectedVersion) {
    throw new PartsUnavailableError(
      `清单版本 ${version} ≠ 目标版本 ${expectedVersion}(可能是旧包冒名)`,
    )
  }
  const totalBytes = obj.totalBytes
  if (!isPositiveInt(totalBytes) || totalBytes < minTotalBytes) {
    throw new PartsUnavailableError(`清单 totalBytes 非法:${String(totalBytes)}`)
  }
  if (totalBytes > MAX_TOTAL_BYTES) {
    throw new PartsUnavailableError(
      `清单 totalBytes ${totalBytes} 超过内存上限 ${MAX_TOTAL_BYTES}(分片腿整片驻留内存)`,
      'ERR_PARTS_OVER_LIMIT',
    )
  }
  const versionCode = obj.versionCode
  if (versionCode !== undefined && versionCode !== null && !isPositiveInt(versionCode)) {
    throw new PartsUnavailableError(`清单 versionCode 非法:${String(versionCode)}`)
  }
  const rawParts = obj.parts
  if (!Array.isArray(rawParts) || rawParts.length === 0 || rawParts.length > MAX_PARTS) {
    throw new PartsUnavailableError('清单 parts 为空或条数越界')
  }
  const parts: ApkPart[] = []
  const seen = new Set<string>()
  let sum = 0
  for (const item of rawParts) {
    if (!item || typeof item !== 'object')
      throw new PartsUnavailableError('清单 parts 条目不是对象')
    const entry = item as Record<string, unknown>
    const name = typeof entry.name === 'string' ? entry.name : ''
    const size = entry.size
    if (!PART_NAME_RE.test(name)) throw new PartsUnavailableError(`分片名非法:${name || '(空)'}`)
    if (seen.has(name)) throw new PartsUnavailableError(`分片名重复:${name}`)
    if (!isPositiveInt(size))
      throw new PartsUnavailableError(`分片 ${name} size 非法:${String(size)}`)
    if (size > MAX_PART_BYTES) {
      throw new PartsUnavailableError(
        `分片 ${name} size ${size} 超过单片内存上限 ${MAX_PART_BYTES}`,
        'ERR_PARTS_OVER_LIMIT',
      )
    }
    seen.add(name)
    parts.push({ name, size })
    sum += size
  }
  if (sum !== totalBytes) {
    throw new PartsUnavailableError(`清单自相矛盾:分片合计 ${sum} ≠ totalBytes ${totalBytes}`)
  }
  return {
    version,
    versionCode: isPositiveInt(versionCode) ? versionCode : null,
    totalBytes,
    parts,
  }
}

interface PartPlacement extends ApkPart {
  /** 该份在整包里的起始偏移(写入时 FileHandle.offset) */
  start: number
}

/** 按清单顺序累加偏移。分片必须**按声明的顺序**拼,名字里的序号只是给人看的。 */
export function planPartLayout(parts: ApkPart[]): PartPlacement[] {
  let start = 0
  return parts.map((part) => {
    const at = start
    start += part.size
    return { name: part.name, size: part.size, start: at }
  })
}

interface PartResponse {
  status: number
  body: ArrayBuffer
}

/** 单份下载的传输层接口:单测注入假传输,不去碰 jsdom 的真网络。 */
export interface PartTransport {
  get(
    url: string,
    timeoutMs: number,
    cancellation: DownloadCancellation,
    onBytes: (delta: number) => void,
  ): Promise<PartResponse>
}

/** 清单读取层接口(回归测试用;生产走 XHR)。 */
export interface ManifestTransport {
  get(url: string, timeoutMs: number, cancellation: DownloadCancellation): Promise<string>
}

function isAllowedPartUrl(url: string): boolean {
  try {
    const u = new URL(url)
    return u.protocol === 'https:' && ALLOWED_PART_ORIGINS.has(u.origin)
  } catch {
    return false
  }
}

function partTimeoutMs(size: number): number {
  const raw = (size / FLOOR_BYTES_PER_SECOND) * 1000
  return Math.min(240_000, Math.max(45_000, Math.round(raw)))
}

/**
 * 真机传输层:XHR + `responseType='arraybuffer'`。
 * 与 ranged-download 同因:RN 的 fetch 拿不到裸字节流,而 XHR 在 Android 上稳定且 onprogress
 * 能给出**真实到货字节**(进度条不必等整份下完才跳一格)。
 */
interface XhrPartTransportOptions {
  /** Range 模式下所有虚拟分片都打到同一个直链 */
  directUrl?: string
  /** 虚拟分片名 → 字节区间；存在时给请求加 Range 头 */
  ranges?: Map<string, { start: number; size: number }>
}

function createXhrPartTransport(options: XhrPartTransportOptions = {}): PartTransport {
  return {
    get(url, timeoutMs, cancellation, onBytes) {
      const partName = url.slice(url.lastIndexOf('/') + 1)
      const range = options.ranges?.get(partName)
      const requestUrl = range && options.directUrl ? options.directUrl : url
      return new Promise<PartResponse>((resolve, reject) => {
        const xhr = new XMLHttpRequest()
        let reported = 0
        // 先占位再赋值:令牌若在进入本函数前就已取消,onCancel 会**同步**回调,
        // 此时 settle 里读 off 会撞 TDZ(ReferenceError 而非取消)。
        let off: () => void = () => {}
        const settler = createOnceCleanupSettler()
        const settle = settler.settle
        off = cancellation.onCancel(() => {
          try {
            xhr.abort()
          } catch {
            // abort 在已结束时可能抛,忽略即可
          }
          settle(() => reject(new DownloadCancelledError()))
        })
        settler.setCleanup(off)
        xhr.open('GET', requestUrl, true)
        if (range) {
          xhr.setRequestHeader('Range', `bytes=${range.start}-${range.start + range.size - 1}`)
        }
        xhr.responseType = 'arraybuffer'
        xhr.timeout = Math.max(1000, Math.floor(timeoutMs))
        xhr.onprogress = (e) => {
          const loaded = Number(e?.loaded)
          if (!Number.isFinite(loaded) || loaded <= reported) return
          onBytes(loaded - reported)
          reported = loaded
        }
        xhr.onload = () => {
          const body = xhr.response instanceof ArrayBuffer ? xhr.response : new ArrayBuffer(0)
          if (body.byteLength > reported) {
            onBytes(body.byteLength - reported)
            reported = body.byteLength
          }
          settle(() => resolve({ status: xhr.status, body }))
        }
        xhr.onerror = () => settle(() => reject(new Error('网络错误')))
        xhr.ontimeout = () => settle(() => reject(new Error('请求超时')))
        xhr.onabort = () => settle(() => reject(new DownloadCancelledError()))
        try {
          xhr.send()
        } catch (e) {
          settle(() => reject(e instanceof Error ? e : new Error(String(e))))
        }
      })
    },
  }
}

/** 默认清单传输:XHR 文本。体积极小,不需要 arraybuffer。 */
function createXhrManifestTransport(): ManifestTransport {
  return {
    get(url, timeoutMs, cancellation) {
      return new Promise<string>((resolve, reject) => {
        const xhr = new XMLHttpRequest()
        // 同上:onCancel 可能在赋值前同步回调,off 必须先有初值。
        let off: () => void = () => {}
        const settler = createOnceCleanupSettler()
        const settle = settler.settle
        off = cancellation.onCancel(() => {
          try {
            xhr.abort()
          } catch {
            // 同上
          }
          settle(() => reject(new DownloadCancelledError()))
        })
        settler.setCleanup(off)
        xhr.open('GET', url, true)
        xhr.timeout = Math.max(1000, Math.floor(timeoutMs))
        xhr.onload = () => {
          if (xhr.status !== 200) {
            settle(() => reject(new PartsUnavailableError(`清单请求非 200(实际 ${xhr.status})`)))
            return
          }
          settle(() => resolve(String(xhr.responseText ?? '')))
        }
        xhr.onerror = () => settle(() => reject(new Error('清单网络错误')))
        xhr.ontimeout = () => settle(() => reject(new Error('清单请求超时')))
        xhr.onabort = () => settle(() => reject(new DownloadCancelledError()))
        try {
          xhr.send()
        } catch (e) {
          settle(() => reject(e instanceof Error ? e : new Error(String(e))))
        }
      })
    },
  }
}

interface PartsProgress {
  downloadedBytes: number
  totalBytes: number
  bytesPerSecond: number
  connections: number
}

/**
 * 混合加速(2026-12-23 立):生产快源上行被运营商卡在 ~150Mbps(实测单流 16–18MB/s),
 * Gitee 16 路分片另有 ~11–18MB/s。两条腿同时跑、按字节分工写同一份 APK:
 * 快腿用原生 OkHttp Range 下前缀,其余分片由 Gitee 并发拉回后定位写进同一文件。
 * 任一条腿失败就整条抛出,由调用方退回单源,绝不产出缺字节的包。
 */
interface FastPrefixHybrid {
  /** 留给 Gitee 分片的份数(从清单末尾往前数);其余前缀字节由快腿下 */
  giteeParts: number
  /** 原生下载前 bytes 字节写到 uri(覆盖写);onProgress 报已写字节 */
  downloadFastPrefix: (
    uri: string,
    bytes: number,
    onProgress: (writtenBytes: number) => void,
    cancellation: DownloadCancellation,
  ) => Promise<void>
  /**
   * 自适应兜底:快腿前缀落稳后宽限期内 Gitee 分片仍未收齐,立刻放弃分片腿、用快腿 Range
   * 把剩余后缀一次补进同一份文件。保证分片慢/挂起时最多只多等一个宽限期,绝不比单源慢一截。
   */
  downloadFastRemainder?: (
    start: number,
    bytes: number,
    onProgress: (writtenBytes: number) => void,
    cancellation: DownloadCancellation,
  ) => Promise<void>
  /** 等分片收齐的宽限毫秒(默认 350) */
  fastRemainderGraceMs?: number
}

interface PartsDownloadOptions {
  /** 清单直链(固定 tag 下的固定附件名) */
  manifestUrl: string
  /** 服务端下发的目标版本号;清单 version 必须与它逐字相等 */
  expectedVersion: string
  /** 目标文件 uri(已存在会被截断重写) */
  uri: string
  /** 整包体积下限,默认 50MB;调用方传 APK_MIN_BYTES 保持单源(单测注入小值) */
  minTotalBytes?: number
  concurrency?: number
  cancellation?: DownloadCancellation
  onProgress?: (p: PartsProgress) => void
  transport?: PartTransport
  manifestTransport?: ManifestTransport
  stallTimeoutMs?: number
  progressIntervalMs?: number
  hybrid?: FastPrefixHybrid
}

interface PartsDownloadResult {
  uri: string
  bytes: number
  connections: number
}

/**
 * 主入口:读清单 → N 路并发拉每一份 → 按偏移定位写。
 *
 * 抛错口径:
 *   - `DownloadCancelledError` ⇒ 用户取消;
 *   - `PartsUnavailableError` / `PartsStalledError` / 其它 ⇒ 可降级,调用方退回单文件腿。
 */
export async function downloadApkParts(opts: PartsDownloadOptions): Promise<PartsDownloadResult> {
  const external = opts.cancellation ?? new DownloadCancellation()
  const stop = new DownloadCancellation()
  const giteeCancel = new DownloadCancellation()
  const unlinkCancel = external.onCancel(() => stop.cancel())
  const unlinkGiteeExternal = stop.onCancel(() => giteeCancel.cancel())
  const transport = opts.transport ?? createXhrPartTransport()
  const manifestTransport = opts.manifestTransport ?? createXhrManifestTransport()
  const progressInterval = Math.max(50, opts.progressIntervalMs ?? 250)
  const stallMs = Math.max(1000, opts.stallTimeoutMs ?? DEFAULT_PARTS_STALL_TIMEOUT_MS)

  let handle: ReturnType<File['open']> | null = null
  let fastCancel: DownloadCancellation | null = null
  let unlinkFastStop: (() => void) | null = null
  let fastGate: Promise<void> | null = null
  let fastPrefixFull = false
  let fastAborted = false
  let giteeAbandoned = false
  let giteeDone = 0
  try {
    if (!isAllowedPartUrl(opts.manifestUrl)) {
      throw new PartsUnavailableError('清单不在允许域(gitee.com / raw.giteeusercontent.com)')
    }
    const raw = await manifestTransport.get(opts.manifestUrl, MANIFEST_TIMEOUT_MS, stop)
    const manifest = parsePartsManifest(
      raw,
      opts.expectedVersion,
      opts.minTotalBytes ?? MIN_TOTAL_BYTES,
    )
    const baseDir = opts.manifestUrl.slice(0, opts.manifestUrl.lastIndexOf('/'))
    const placements = planPartLayout(manifest.parts)
    const partUrls = placements.map((p) => `${baseDir}/${p.name}`)
    for (const url of partUrls) {
      if (!isAllowedPartUrl(url)) throw new PartsUnavailableError(`分片地址不在允许域:${url}`)
    }

    const hybrid = opts.hybrid
    let prefixCount = 0
    let fastBytes = 0
    if (hybrid) {
      const giteeParts = Math.floor(hybrid.giteeParts)
      if (!Number.isFinite(giteeParts) || giteeParts < 1 || giteeParts >= placements.length) {
        throw new PartsUnavailableError(`混合下载分片份数不合法:${String(hybrid.giteeParts)}`)
      }
      prefixCount = placements.length - giteeParts
      const lastPrefix = placements[prefixCount - 1]
      fastBytes = lastPrefix ? lastPrefix.start + lastPrefix.size : 0
      if (fastBytes <= 0 || fastBytes >= manifest.totalBytes) {
        throw new PartsUnavailableError('混合下载前缀长度越界')
      }
    }
    const workPlacements = prefixCount > 0 ? placements.slice(prefixCount) : placements
    const workUrls = workPlacements.map((p) => `${baseDir}/${p.name}`)
    const concurrency = Math.max(
      1,
      Math.min(
        workPlacements.length,
        Math.floor(opts.concurrency ?? DEFAULT_PARTS_CONCURRENCY) || DEFAULT_PARTS_CONCURRENCY,
      ),
    )
    const totalConnections = concurrency + (prefixCount > 0 ? 1 : 0)

    let meter = createSpeedMeter(SPEED_WINDOW_MS)
    let downloaded = 0
    let lastEmit = 0
    let resolveAllGitee: (() => void) | null = null
    const allGiteeReady = new Promise<void>((resolve) => {
      resolveAllGitee = resolve
    })
    const markGiteeWritten = (): void => {
      giteeDone += 1
      if (giteeDone >= workPlacements.length) resolveAllGitee?.()
    }
    const emit = (force: boolean): void => {
      const now = Date.now()
      if (!force && now - lastEmit < progressInterval) return
      lastEmit = now
      opts.onProgress?.({
        downloadedBytes: Math.min(downloaded, manifest.totalBytes),
        totalBytes: manifest.totalBytes,
        bytesPerSecond: meter.bytesPerSecond(now),
        connections: totalConnections,
      })
    }
    /** 到货计账:成功与失败都要能加减,否则失败重试会把进度算重。 */
    const account = (delta: number, refund = false): void => {
      downloaded += refund ? -delta : delta
      if (downloaded < 0) downloaded = 0
      if (!refund) meter.push(delta)
      emit(false)
    }

    if (prefixCount > 0 && hybrid) {
      const innerCancel = new DownloadCancellation()
      fastCancel = innerCancel
      unlinkFastStop = stop.onCancel(() => innerCancel.cancel())
      let fastReported = 0
      const runFast = (async (): Promise<void> => {
        await hybrid.downloadFastPrefix(
          opts.uri,
          fastBytes,
          (written) => {
            const clamped = Math.min(fastBytes, Math.max(0, Math.floor(written)))
            if (clamped <= fastReported) return
            const delta = clamped - fastReported
            fastReported = clamped
            account(delta)
          },
          innerCancel,
        )
        if (innerCancel.isCancelled || stop.isCancelled) throw new DownloadCancelledError()
        if (fastReported < fastBytes) {
          account(fastBytes - fastReported)
          fastReported = fastBytes
        }
        const opened = new File(opts.uri).open(FileMode.ReadWrite)
        handle = opened
        // 极端情况:快腿服务端不认 Range 返回了 200 整包 ⇒ 已是完整文件,分片只做校验不覆盖
        if (opened.size === manifest.totalBytes) {
          fastPrefixFull = true
          return
        }
        if (opened.size !== fastBytes) {
          throw new Error(`快腿前缀长度不符:期望 ${fastBytes},实际 ${opened.size ?? 0}`)
        }
      })()
      fastGate = runFast.catch((e) => {
        // 外部取消保留取消语义;其余失败立即撤掉 Gitee 工作线程
        if (e instanceof DownloadCancelledError && !stop.isCancelled) {
          // 分片侧主动撤快腿(例如 Gitee 反爬 405 立即失败):快腿静默让路,由分片侧抛真实原因
          fastAborted = true
          return
        }
        if (!stop.isCancelled) stop.cancel()
        throw e
      })
    } else {
      handle = new File(opts.uri).open(FileMode.Truncate)
    }

    let cursor = 0
    const takePart = (): { placement: PartPlacement; url: string } | null => {
      if (cursor >= workPlacements.length) return null
      const index = cursor
      cursor += 1
      const placement = workPlacements[index]
      const url = workUrls[index]
      // 游标永远落在 [0, length) 内,但 noUncheckedIndexedAccess 下 TS 不认,显式收口
      return placement && url ? { placement, url } : null
    }

    const fetchPart = async (placement: PartPlacement, url: string): Promise<void> => {
      let lastError: Error | null = null
      let body: ArrayBuffer | null = null
      for (let attempt = 1; attempt <= MAX_PART_ATTEMPTS; attempt += 1) {
        if (giteeCancel.isCancelled || stop.isCancelled) throw new DownloadCancelledError()
        let reported = 0
        try {
          const res = await transport.get(url, partTimeoutMs(placement.size), giteeCancel, (delta) => {
            if (delta <= 0) return
            reported += delta
            account(delta)
          })
          if (giteeAbandoned) throw new DownloadCancelledError()
          if (giteeCancel.isCancelled || stop.isCancelled) throw new DownloadCancelledError()
          if (res.status !== 200 && res.status !== 206) {
            const err = new Error(`分片 ${placement.name} 返回 ${res.status}`) as Error & {
              permanent?: boolean
            }
            // 403/404/405(含 Gitee 反爬挑战页)重试只会白等,立即失败让上层改走单源
            err.permanent = res.status === 403 || res.status === 404 || res.status === 405
            throw err
          }
          if (res.body.byteLength !== placement.size) {
            throw new Error(
              `分片 ${placement.name} 长度不符:期望 ${placement.size},实际 ${res.body.byteLength}`,
            )
          }
          body = res.body
          break
        } catch (e) {
          if (e instanceof DownloadCancelledError) throw e
          if (giteeAbandoned) throw new DownloadCancelledError()
          if (giteeCancel.isCancelled || stop.isCancelled) throw new DownloadCancelledError()
          // 这一趟已计入的字节要退回,否则重试会让 downloaded > totalBytes,进度条越界
          if (reported > 0) account(reported, true)
          lastError = e instanceof Error ? e : new Error(String(e))
          if ((e as { permanent?: boolean }).permanent) break
          if (attempt < MAX_PART_ATTEMPTS) await sleep(RETRY_BASE_MS * attempt)
        }
      }
      if (!body) throw lastError ?? new Error(`分片 ${placement.name} 下载失败`)
      // 分片可以在快腿写前缀的同时先并发拉进内存;写盘必须等快腿把前缀落稳之后
      if (fastGate) await fastGate
      if (fastAborted) throw new DownloadCancelledError()
      if (fastPrefixFull) return
      if (giteeAbandoned) throw new DownloadCancelledError()
      const writable = handle
      if (!writable) throw new Error('文件句柄未就绪')
      // 定位写:FileChannel.position()+write,越界自动补零扩展
      writable.offset = placement.start
      writable.writeBytes(new Uint8Array(body))
      markGiteeWritten()
    }

    const worker = async (): Promise<void> => {
      try {
        for (;;) {
          if (giteeAbandoned) return
          if (giteeCancel.isCancelled || stop.isCancelled) throw new DownloadCancelledError()
          const next = takePart()
          if (!next) return
          await fetchPart(next.placement, next.url)
        }
      } catch (e) {
        // 自适应兜底主动放弃分片腿:worker 静默退出,由快源 Range 补拉剩余字节
        if (giteeAbandoned) return
        // 分片腿失败(反爬/断网/长度不符)立刻停掉其它分片与仍在跑的快腿前缀,马上回退整源重下。
        // 只撤快腿不撤 stop 时,其余 worker 会继续把 20 份拉完才轮到失败判定,回退被白拖一轮。
        if (!(e instanceof DownloadCancelledError)) stop.cancel()
        if (fastCancel && !fastCancel.isCancelled) {
          fastCancel.cancel()
        }
        throw e
      }
    }

    // 自适应兜底:快腿前缀落稳后若宽限期内分片腿仍未收齐,立刻放弃分片、用快腿 Range 补拉剩余后缀。
    // 实测分片域一旦被限速/反爬,等它把 30MB 爬完会拖到几十秒;宽限期最多只多花 ~0.35s。
    let fallbackPromise: Promise<'fallback'> | null = null
    if (fastGate && hybrid?.downloadFastRemainder) {
      const remainderFn = hybrid.downloadFastRemainder
      const graceMs = Math.max(0, Math.floor(hybrid.fastRemainderGraceMs ?? 350))
      let rejectFallback: ((e: Error) => void) | null = null
      fallbackPromise = new Promise<'fallback'>((resolve, reject) => {
        rejectFallback = reject
        void (async () => {
          try {
            try {
              await fastGate
            } catch {
              return // 快腿自己失败由主流程上报,不在这里抢答
            }
            if (fastPrefixFull || fastAborted || stop.isCancelled) return
            if (giteeDone >= workPlacements.length) return
            await Promise.race([allGiteeReady, sleep(graceMs)])
            if (stop.isCancelled || giteeDone >= workPlacements.length) return
            // 放弃分片腿:撤销在途请求,清掉分片已计入的进度(后缀将被整段重写)
            giteeAbandoned = true
            giteeCancel.cancel()
            downloaded = fastBytes
            meter = createSpeedMeter(SPEED_WINDOW_MS)
            try {
              handle?.close()
            } catch {
              // 关闭旧句柄失败不阻断接管
            }
            handle = null
            const remainderBytes = manifest.totalBytes - fastBytes
            let remainderReported = 0
            const remainderCancel = new DownloadCancellation()
            const unlinkRemainder = stop.onCancel(() => remainderCancel.cancel())
            try {
              await remainderFn(
                fastBytes,
                remainderBytes,
                (written) => {
                  const clamped = Math.min(remainderBytes, Math.max(0, Math.floor(written)))
                  if (clamped <= remainderReported) return
                  const delta = clamped - remainderReported
                  remainderReported = clamped
                  account(delta)
                },
                remainderCancel,
              )
              if (stop.isCancelled) throw new DownloadCancelledError()
              if (remainderReported < remainderBytes) {
                account(remainderBytes - remainderReported)
                remainderReported = remainderBytes
              }
              handle = new File(opts.uri).open(FileMode.ReadWrite)
              emit(true)
              resolve('fallback')
            } catch (e) {
              rejectFallback?.(e instanceof Error ? e : new Error(String(e)))
            } finally {
              unlinkRemainder()
            }
          } catch (e) {
            rejectFallback?.(e instanceof Error ? e : new Error(String(e)))
          }
        })()
      })
      // 主流程若已正常完成,这个 promise 可能永远 pending;挂一个空 catch 防未来拒绝变未处理拒绝
      fallbackPromise.catch(() => {})
    }

    let rejectStall: ((e: Error) => void) | null = null
    const stallPromise = new Promise<never>((_, reject) => {
      rejectStall = reject
    })
    const watchdog = setTimeout(() => {
      if (downloaded > 0) return
      stop.cancel()
      rejectStall?.(new PartsStalledError(`分片腿 ${Math.round(stallMs / 1000)}s 内 0 字节到货`))
    }, stallMs)

    try {
      emit(true)
      const jobs = Array.from({ length: concurrency }, () => worker())
      if (fastGate) jobs.push(fastGate)
      // 与 workers 赛跑:替身/极端网络下一条永不回调的请求不能把"撤单"也一起卡死。
      const settled = await Promise.race([
        Promise.allSettled(jobs),
        ...(fallbackPromise ? [fallbackPromise] : []),
        stallPromise,
      ])
      // 用户取消是最高优先级语义:哪怕同时有别的下载错误也不能当成普通失败去重试
      if (external.isCancelled) throw new DownloadCancelledError()
      if (settled === 'fallback') {
        const actual = handle?.size ?? null
        if (actual === null || actual !== manifest.totalBytes) {
          throw new Error(`下载不完整:期望 ${manifest.totalBytes} 字节,落地 ${actual ?? 0} 字节`)
        }
        emit(true)
        return {
          uri: opts.uri,
          bytes: manifest.totalBytes,
          connections: totalConnections,
        }
      }
      const results = settled as PromiseSettledResult<void>[]
      const failure =
        results.find(
          (r): r is PromiseRejectedResult =>
            r.status === 'rejected' && !(r.reason instanceof DownloadCancelledError),
        ) ?? results.find((r): r is PromiseRejectedResult => r.status === 'rejected')
      if (failure) throw failure.reason
      if (stop.isCancelled) throw new DownloadCancelledError()
      if (!handle) throw new Error('文件句柄未就绪')
      const written = handle.size
      if (written === null || written !== manifest.totalBytes) {
        throw new Error(`下载不完整:期望 ${manifest.totalBytes} 字节,落地 ${written ?? 0} 字节`)
      }
      emit(true)
      return {
        uri: opts.uri,
        bytes: manifest.totalBytes,
        connections: totalConnections,
      }
    } finally {
      clearTimeout(watchdog)
    }
  } finally {
    unlinkCancel()
    unlinkFastStop?.()
    unlinkGiteeExternal()
    try {
      handle?.close()
    } catch {
      // 关闭失败不影响结论(句柄随 GC 释放),但绝不能因此掩盖真正的错误
    }
  }
}
/**
 * 以既有分片下载引擎消费自建 fast 直链：不依赖外部清单，按 4MB 虚拟分片发起 8 路 Range 并发，
 * 复用分片调度、重试、取消、进度汇总与逐片长度对账；返回与清单式分片相同的整包结果。
 */
export interface FastRangeDownloadOptions {
  directUrl: string
  version: string
  totalBytes: number
  uri: string
  minTotalBytes?: number
  concurrency?: number
  cancellation?: DownloadCancellation
  onProgress?: (p: PartsProgress) => void
  stallTimeoutMs?: number
}

export async function downloadApkByFastRange(
  opts: FastRangeDownloadOptions,
): Promise<PartsDownloadResult> {
  const total = opts.totalBytes
  const min = opts.minTotalBytes ?? MIN_TOTAL_BYTES
  if (!Number.isInteger(total) || total < min || total > MAX_TOTAL_BYTES) {
    throw new PartsUnavailableError(`整包体积非法: ${String(total)}`)
  }
  let origin = ''
  try {
    origin = new URL(opts.directUrl).origin
  } catch {
    throw new PartsUnavailableError('直链地址非法')
  }
  if (!ALLOWED_PART_ORIGINS.has(origin)) {
    throw new PartsUnavailableError('直链不在允许域')
  }
  const partCount = Math.max(1, Math.min(MAX_PARTS, Math.ceil(total / (4 * 1024 * 1024))))
  const baseSize = Math.floor(total / partCount)
  const safeVersion = String(opts.version || '0').replace(/[^0-9A-Za-z._+-]/g, '_') || '0'
  const parts: ApkPart[] = []
  const ranges = new Map<string, { start: number; size: number }>()
  let start = 0
  for (let i = 0; i < partCount; i += 1) {
    const size = i === partCount - 1 ? total - start : baseSize
    if (!isPositiveInt(size) || size > MAX_PART_BYTES) {
      throw new PartsUnavailableError(`虚拟分片尺寸非法: ${String(size)}`)
    }
    const name = `ihui-ai-${safeVersion}-part-${String(i).padStart(2, '0')}.bin`
    parts.push({ name, size })
    ranges.set(name, { start, size })
    start += size
  }
  const manifest = {
    schema: PARTS_MANIFEST_SCHEMA,
    version: opts.version,
    totalBytes: total,
    parts,
  }
  return downloadApkParts({
    manifestUrl: `${origin}/__fast_range_parts__/manifest.json`,
    expectedVersion: opts.version,
    uri: opts.uri,
    minTotalBytes: min,
    concurrency: opts.concurrency ?? 8,
    cancellation: opts.cancellation,
    onProgress: opts.onProgress,
    stallTimeoutMs: opts.stallTimeoutMs,
    manifestTransport: {
      get: async () => JSON.stringify(manifest),
    },
    transport: createXhrPartTransport({ directUrl: opts.directUrl, ranges }),
  })
}

// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
