// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
// i18n-content-exempt-file: 多语言常量数据定义(label/title/description等选项值,内容体系定为中文单语,产品决策2026-11-15) until 2027-05-31

/**
 * npm-mirror-download.ts — 用国内 npm 镜像 CDN 直接搬 APK(2026-12-23 立)。
 *
 * 背景(同机实测):
 *   - 自建快源(fast.aizhs.top:8443)单出口被运营商上行卡在 ~150Mbps,1/4/8/16 路都只有
 *     ~15–18MB/s,Gitee raw 40 路也只有 ~15MB/s,两者相加离千兆宽带还很远;
 *   - 原「快源 + Gitee」混合实测只有 15–18MB/s,不是客户端参数问题。
 *
 * 零成本破局:npm 公共包 `@ihui-ai/mobile-apk` 由发布脚本按 **gzip 存储块** 打包,
 * npmmirror 国内 CDN(阿里云)与 npmjs 同步后,CDN 直链在 433Mbps Wi-Fi 5 真机上单连接
 * 实测 ~26MB/s 且支持 Range。2026-12-23 真机 A/B:4 路固定宽条带会被 CDN 偶发 2-3MB/s 慢连接
 * 拖到 ~22.8MB/s;故原生 OkHttp 路径改为 **8 路并发 × 24 条带(约 3MB/片)共享游标动态抢任务**,
 * 快连接收完立刻接下一片,尾部最多只差一片,稳定吃满空口;16 路反而因空口竞争掉速。
 * 纯 JS 回退仍按 1.5MB 分片兜底。主源直接走 cdn.npmmirror.com,
 * 快源 fast.aizhs.top 与 registry.npmjs.org 只作二级回退(主源 404/失败/单连接 2.5s 读不到 250KB
 * 自动冷却 15 秒切走);就地剥掉 gzip 存储块头与 tar 头,直接写进目标 APK。
 *
 * 为什么客户端要自己剥存储块:
 *   npm 只发 `.tgz`(不能再放一个裸 APK 文件)。发布脚本用 gzip **level 0** 的存储块打包
 *   (每块 BFINAL+LEN+NLEN 5 字节 + 最多 65535 字节原文),APK 在 tar 内固定从偏移 512 开始,
 *   gzip 数据固定从 tarball 偏移 10 开始 ⇒ 每个 APK 字节到 tarball 偏移的映射是纯算术,
 *   不需要解压、不需要整包驻留内存,也不会把 72MB 全塞进 JS 堆。
 *
 * 红线(与整包更新同源):
 *   1. 只接受 206 + 合法 Content-Range;镜像不认 Range(回 200 整包)立即中止,不把整包读进堆;
 *   2. 每片按源逐个回退(镜像 1 → 镜像 2 → 自建快源;快源片区失败回镜像),所有源都失败才抛错,
 *      交由 apk-update 退回既有 Gitee/快腿,绝不产出缺字节的包;
 *   3. 写完按文件大小对账,不把残包交给安装器;
 *   4. 传输层可注入:单测用假传输钉住映射/回退/对账,不碰真网络。
 */

import { log } from '@ihui/ui-native'
import { sleep } from '@ihui/shared/utils/async'
import { File, FileMode } from '@/platform/fs'
import {
  DownloadCancellation,
  DownloadCancelledError,
  parseContentRange,
} from './ranged-download'
import { createOnceCleanupSettler } from './once-cleanup-settler'
import {
  downloadApkWithNativeRange,
  isNativeApkRangeDownloadAvailable,
} from './native-apk-range-download'

export const NPM_MIRROR_PACKAGE = '@ihui-ai/mobile-apk'
export const NPM_MIRROR_GZIP_DATA_OFFSET = 10
export const NPM_MIRROR_STORED_BLOCK_SIZE = 65535
export const NPM_MIRROR_STORED_HEADER_BYTES = 5
export const NPM_MIRROR_APK_TAR_OFFSET = 512
export const NPM_MIRROR_BLOCK_BYTES = NPM_MIRROR_STORED_BLOCK_SIZE + NPM_MIRROR_STORED_HEADER_BYTES
export const NPM_MIRROR_CHUNK_BYTES = 1536 * 1024
/**
 * 2026-12-24 真机复测:Wi-Fi 5(433Mbps 链路)下 CDN 常有个别连接被限到 2-3MB/s,
 * 8 路并发配合原生「并发×3」条带(约 3MB/片)动态抢任务,72MB 可稳定吃满 33MB/s 空口;
 * 路数继续加到 16 反而因空口竞争掉速。JS 纯回退仍按同一并发数跑 1.5MB 分片。
 */
export const NPM_MIRROR_CONCURRENCY = 8
/** 前 4 片(~6MB)优先自建 fast 源并带 400ms 对冲，其余分片走 npm 镜像；fast 同时兜底所有失败分片，形成混合加速。 */
export const NPM_MIRROR_FAST_CHUNKS = 4
const MAX_CONCURRENCY = 64
const MIN_APK_BYTES = 50 * 1024 * 1024
const PROBE_TIMEOUT_MS = 8_000
const CHUNK_TIMEOUT_MS = 30_000
const STALL_TIMEOUT_MS = 15_000
const MAX_ATTEMPTS_PER_SOURCE = 2
const RETRY_BASE_MS = 300
/** 快源片区最多先让快源独跑这么久;超时立刻并发镜像一起抢,谁先到用谁,绝不被慢源拖住 */
const FAST_HEDGE_DELAY_MS = 400

const NPM_MIRROR_HOSTS = new Set(['cdn.npmmirror.com', 'registry.npmmirror.com', 'registry.npmjs.org'])
const SELF_HOSTED_HOSTS = new Set(['fast.aizhs.top'])

export function buildNpmMirrorTarballUrl(version: string): string {
  const v = encodeURIComponent(version)
  return `https://cdn.npmmirror.com/packages/%40ihui-ai/mobile-apk/${v}/mobile-apk-${v}.tgz`
}

export function buildNpmJsTarballUrl(version: string): string {
  const v = encodeURIComponent(version)
  return `https://registry.npmjs.org/@ihui-ai/mobile-apk/-/mobile-apk-${v}.tgz`
}

export function buildNpmMirrorRegistryUrl(version: string): string {
  const v = encodeURIComponent(version)
  return `https://registry.npmmirror.com/@ihui-ai/mobile-apk/-/mobile-apk-${v}.tgz`
}

/** 当前 App 可用的 npm 镜像 URL 顺序:npmjs 直出 + npmmirror CDN 两源并行,registry 跳转兜底。 */
export function buildNpmMirrorUrls(version: string): string[] {
  return [
    buildNpmMirrorTarballUrl(version),
    buildNpmJsTarballUrl(version),
    buildNpmMirrorRegistryUrl(version),
  ]
}

/**
 * 最新版本探测入口(2026-12-23 立):除了整包下载腿,更新检查也直接问 npm 镜像要 latest,
 * 避免生产 app-version 元数据尚未登记/缓存未刷新时 App 看不到已经发到 CDN 的新包。
 * 加时间戳 query 穿透 registry 的 300 秒缓存;npmmirror 不可达时再问 npmjs。
 */
export function buildNpmLatestMetaUrls(now = Date.now()): string[] {
  const bust = `?t=${now}`
  return [
    `https://registry.npmmirror.com/@ihui-ai/mobile-apk/latest${bust}`,
    `https://registry.npmjs.org/@ihui-ai/mobile-apk/latest${bust}`,
  ]
}

const APK_VERSION_SHAPE = /^(\d{1,2})\.(\d{1,3})\.(\d)$/

/** 从 npm latest 元数据里取版本号;只认「两点三段、末位个位数」形态,其余一律当不可用。 */
export function parseNpmLatestVersion(payload: unknown): string | null {
  if (!payload || typeof payload !== 'object') return null
  const raw = (payload as { version?: unknown }).version
  if (typeof raw !== 'string') return null
  const v = raw.trim()
  return APK_VERSION_SHAPE.test(v) ? v : null
}

/**
 * 按仓库 `scripts/app-version-code.mjs` 同一公式把版本号换算成 versionCode:
 *   major*100000000 + minor*100000 + patch*1000 (1.35.3 → 103503000)
 * 只用于把 npm 查到的版本拼成自建快源版本化直链,拼不出来就不拼,不影响镜像下载。
 */
export function versionCodeFromVersion(version: string): number | null {
  const m = APK_VERSION_SHAPE.exec(String(version ?? '').trim())
  if (!m) return null
  const code = Number(m[1]) * 100000000 + Number(m[2]) * 100000 + Number(m[3]) * 1000
  return code > 0 && code <= 2100000000 ? code : null
}

export interface FetchNpmLatestOptions {
  fetchImpl?: typeof fetch
  timeoutMs?: number
  now?: number
}

/**
 * 查询 npm 上的最新 APK 版本;任何失败都返回 null(由调用方继续走原服务端结果/报错路径)。
 * 不抛异常是硬约束:更新检查不能因为镜像元数据波动而把「检查更新」变成错误态。
 */
export async function fetchNpmLatestApkVersion(
  opts: FetchNpmLatestOptions = {},
): Promise<string | null> {
  const fetchImpl = opts.fetchImpl ?? globalThis.fetch
  if (typeof fetchImpl !== 'function') return null
  for (const url of buildNpmLatestMetaUrls(opts.now ?? Date.now())) {
    try {
      const controller = new AbortController()
      const timer = setTimeout(() => controller.abort(), Math.max(1000, opts.timeoutMs ?? 6000))
      try {
        const res = await fetchImpl(url, {
          headers: { accept: 'application/json' },
          signal: controller.signal,
        })
        if (!res.ok) continue
        const payload: unknown = await res.json()
        const version = parseNpmLatestVersion(payload)
        if (version) return version
      } finally {
        clearTimeout(timer)
      }
    } catch {
      // 换下一个镜像源;全部失败返回 null
    }
  }
  return null
}

function decodeAscii(bytes: Uint8Array): string {
  let out = ''
  for (let i = 0; i < bytes.length; i += 1) out += String.fromCharCode(bytes[i] ?? 0)
  return out
}

/**
 * 从 tarball 前 1KB 里读出 APK 真实字节数:
 *   - gzip 头 10B + 首个存储块头 5B ⇒ tar 头在偏移 15;
 *   - tar 头偏移 124 的 12 字节是八进制文件大小(发布脚本把 APK 放在第一个条目,固定从 tar 偏移 512 开始)。
 * 顺便验证存储块头合法,避免镜像换过打包格式时算错偏移。
 */
export function parseApkBytesFromNpmTarballHead(headBytes: Uint8Array): number {
  if (headBytes.byteLength < NPM_MIRROR_GZIP_DATA_OFFSET + NPM_MIRROR_STORED_HEADER_BYTES + 512) {
    throw new Error('npm 镜像 tarball 头部长度不足')
  }
  const blockAt = NPM_MIRROR_GZIP_DATA_OFFSET
  const flags = headBytes[blockAt] ?? 0
  const btype = (flags >> 1) & 0x03
  const len = (headBytes[blockAt + 1] ?? 0) | ((headBytes[blockAt + 2] ?? 0) << 8)
  const nlen = (headBytes[blockAt + 3] ?? 0) | ((headBytes[blockAt + 4] ?? 0) << 8)
  if (btype !== 0 || (len ^ 0xffff) !== nlen || len === 0) {
    throw new Error('npm 镜像 tarball 不是零压缩 gzip 存储块格式')
  }
  const tarAt = blockAt + NPM_MIRROR_STORED_HEADER_BYTES
  const name = decodeAscii(headBytes.subarray(tarAt, tarAt + 100))
    .replace(/\0[\s\S]*$/, '')
    .trim()
  if (!name.startsWith('package/ihui-ai-')) {
    throw new Error(`npm 镜像 tarball 首条目不是 APK:${name || '(空)'}`)
  }
  const sizeRaw = decodeAscii(headBytes.subarray(tarAt + 124, tarAt + 136))
    .replace(/\0/g, '')
    .trim()
  if (!/^[0-7]+$/.test(sizeRaw)) throw new Error(`npm 镜像 tar 大小字段非法:${sizeRaw}`)
  return parseInt(sizeRaw, 8)
}

export interface NpmApkRange {
  /** tarball 内 Range 起点(含),落在某个存储块头字节 */
  tgzStart: number
  /** tarball 内 Range 终点(含) */
  tgzEnd: number
  /** 对应 tar 内未压缩起点(含) */
  uStart: number
  /** 对应 tar 内未压缩终点(不含) */
  uEnd: number
  firstBlock: number
  lastBlock: number
}

/** APK 字节区间 → npm tarball 字节区间。纯算术,不含 tar/gzip 读取。 */
export function mapApkRangeToTgzRange(apkStart: number, apkBytes: number): NpmApkRange {
  if (!Number.isInteger(apkStart) || apkStart < 0 || !Number.isInteger(apkBytes) || apkBytes <= 0) {
    throw new Error(`非法 APK 区间 start=${apkStart} bytes=${apkBytes}`)
  }
  const uStart = NPM_MIRROR_APK_TAR_OFFSET + apkStart
  const uEnd = uStart + apkBytes
  const firstBlock = Math.floor(uStart / NPM_MIRROR_STORED_BLOCK_SIZE)
  const lastBlock = Math.floor((uEnd - 1) / NPM_MIRROR_STORED_BLOCK_SIZE)
  const tgzStart = NPM_MIRROR_GZIP_DATA_OFFSET + firstBlock * NPM_MIRROR_BLOCK_BYTES
  const tgzEnd =
    NPM_MIRROR_GZIP_DATA_OFFSET +
    lastBlock * NPM_MIRROR_BLOCK_BYTES +
    NPM_MIRROR_STORED_HEADER_BYTES +
    NPM_MIRROR_STORED_BLOCK_SIZE -
    1
  return { tgzStart, tgzEnd, uStart, uEnd, firstBlock, lastBlock }
}

/**
 * 从 tarball 的一段原始字节里剥出 APK 对应字节。
 * 入参 `raw` 从 `tgzStart`(块头)开始;每块按自己的 LEN 前移,不假设最后一块是满块。
 */
export function extractApkBytesFromStoredGzipRange(
  raw: Uint8Array,
  range: NpmApkRange,
): Uint8Array {
  if (range.tgzStart !== NPM_MIRROR_GZIP_DATA_OFFSET + range.firstBlock * NPM_MIRROR_BLOCK_BYTES) {
    throw new Error('tarball Range 起点不是存储块头')
  }
  const needBytes = range.uEnd - range.uStart
  const out = new Uint8Array(needBytes)
  let rawPos = 0
  let blockIndex = range.firstBlock
  let uPos = blockIndex * NPM_MIRROR_STORED_BLOCK_SIZE
  let written = 0
  while (written < needBytes) {
    if (rawPos + NPM_MIRROR_STORED_HEADER_BYTES > raw.byteLength) {
      throw new Error('npm 镜像 tarball Range 数据提前结束')
    }
    const flags = raw[rawPos] ?? 0
    const btype = (flags >> 1) & 0x03
    const len = (raw[rawPos + 1] ?? 0) | ((raw[rawPos + 2] ?? 0) << 8)
    const nlen = (raw[rawPos + 3] ?? 0) | ((raw[rawPos + 4] ?? 0) << 8)
    if (btype !== 0 || (len ^ 0xffff) !== nlen || len === 0) {
      throw new Error('npm 镜像 tarball 存储块头损坏')
    }
    const payloadPos = rawPos + NPM_MIRROR_STORED_HEADER_BYTES
    if (payloadPos + len > raw.byteLength) {
      throw new Error('npm 镜像 tarball 存储块被截断')
    }
    const blockStart = uPos
    const blockEnd = uPos + len
    const copyStart = Math.max(range.uStart, blockStart)
    const copyEnd = Math.min(range.uEnd, blockEnd)
    if (copyEnd > copyStart) {
      const srcAt = payloadPos + (copyStart - blockStart)
      const dstAt = copyStart - range.uStart
      const take = copyEnd - copyStart
      out.set(raw.subarray(srcAt, srcAt + take), dstAt)
      written += take
    }
    rawPos = payloadPos + len
    uPos = blockEnd
    blockIndex += 1
    if (blockIndex > range.lastBlock + 1) {
      throw new Error('npm 镜像 tarball 块数超出预期')
    }
  }
  return out
}

export interface NpmRangeResponse {
  status: number
  body: ArrayBuffer
  contentRange: string | null
}

export interface NpmRangeTransport {
  getRange(
    url: string,
    start: number,
    end: number,
    timeoutMs: number,
    cancellation: DownloadCancellation,
  ): Promise<NpmRangeResponse>
}

/** 默认传输:XHR + arraybuffer;收到 200 整包立刻 abort,绝不把 72MB 读进 JS 堆。 */
function createXhrRangeTransport(): NpmRangeTransport {
  return {
    getRange(url, start, end, timeoutMs, cancellation) {
      return new Promise<NpmRangeResponse>((resolve, reject) => {
        const xhr = new XMLHttpRequest()
        let off: () => void = () => {}
        const settler = createOnceCleanupSettler()
        const settle = settler.settle
        off = cancellation.onCancel(() => {
          try {
            xhr.abort()
          } catch {
            // 已结束时 abort 可能抛,忽略
          }
          settle(() => reject(new DownloadCancelledError()))
        })
        settler.setCleanup(off)
        xhr.open('GET', url, true)
        xhr.responseType = 'arraybuffer'
        xhr.timeout = Math.max(1000, Math.floor(timeoutMs))
        xhr.setRequestHeader('Range', `bytes=${start}-${end}`)
        xhr.onreadystatechange = () => {
          if (xhr.readyState !== 2) return
          if (xhr.status !== 206) {
            const status = xhr.status
            // 2026-12-29 根治:必须先 settle 成 HTTP 错误再 abort。
            // 之前顺序写反:abort() 同步触发 onabort ⇒ settle 成 DownloadCancelledError,
            // 上层当成"用户按了取消"直接终止整条更新(镜像包缺失 404 时表现为 0% 永远不动,
            // 也不会回退快腿);改成先落 HTTP 错误,abort 触发的 onabort 因已 settle 被忽略。
            settle(() => reject(new Error(`镜像不支持 Range 或请求失败(HTTP ${status})`)))
            try {
              xhr.abort()
            } catch {
              // 同上
            }
          }
        }
        xhr.onload = () => {
          const body = xhr.response instanceof ArrayBuffer ? xhr.response : new ArrayBuffer(0)
          settle(() =>
            resolve({
              status: xhr.status,
              body,
              contentRange: xhr.getResponseHeader('Content-Range'),
            }),
          )
        }
        xhr.onerror = () => settle(() => reject(new Error('镜像网络错误')))
        xhr.ontimeout = () => settle(() => reject(new Error('镜像请求超时')))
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

function isAllowedNpmUrl(raw: string): boolean {
  try {
    const u = new URL(raw)
    return u.protocol === 'https:' && NPM_MIRROR_HOSTS.has(u.hostname)
  } catch {
    return false
  }
}

function isAllowedFastUrl(raw: string): boolean {
  try {
    const u = new URL(raw)
    return u.protocol === 'https:' && SELF_HOSTED_HOSTS.has(u.hostname)
  } catch {
    return false
  }
}

export interface ApkChunkPlan {
  start: number
  length: number
  preferFast: boolean
}

export function planNpmMirrorChunks(
  totalBytes: number,
  chunkBytes: number = NPM_MIRROR_CHUNK_BYTES,
  fastChunkCount: number = NPM_MIRROR_FAST_CHUNKS,
): ApkChunkPlan[] {
  if (!Number.isInteger(totalBytes) || totalBytes <= 0) throw new Error('APK 体积非法')
  if (!Number.isInteger(chunkBytes) || chunkBytes <= 0) throw new Error('切片大小非法')
  const count = Math.ceil(totalBytes / chunkBytes)
  const fastCount = Math.max(0, Math.min(count, Math.floor(fastChunkCount)))
  const chunks: ApkChunkPlan[] = []
  for (let i = 0; i < count; i += 1) {
    const start = i * chunkBytes
    chunks.push({
      start,
      length: Math.min(chunkBytes, totalBytes - start),
      preferFast: i < fastCount,
    })
  }
  return chunks
}

export interface NpmMirrorProgress {
  downloadedBytes: number
  totalBytes: number
  bytesPerSecond: number
  connections: number
}

export interface NpmMirrorDownloadOptions {
  version: string
  uri: string
  /** 自建快源直链(可选);用来并行扛前几片,失败自动回镜像 */
  fastUrl?: string | null
  /** 已知整包字节数(单测注入);生产为空 ⇒ 先向镜像探测 1KB 读 tar 头 */
  totalBytes?: number
  /** 仅单测用的体积下限覆盖;生产不传,恒用 MIN_APK_BYTES 拒绝小包/错包 */
  minTotalBytes?: number
  concurrency?: number
  chunkBytes?: number
  fastChunkCount?: number
  cancellation?: DownloadCancellation
  onProgress?: (p: NpmMirrorProgress) => void
  transport?: NpmRangeTransport
  npmUrls?: string[]
}

export interface NpmMirrorDownloadResult {
  uri: string
  bytes: number
  connections: number
  sources: string[]
}

interface RangeSource {
  kind: 'npm' | 'fast'
  url: string
}

/**
 * 并发探测所有镜像:谁先返回合法 tar 头就用谁。
 * 不再串行等慢源(单个 CDN 抖动时串行会白等 8 秒),失败/取消语义不变。
 */
async function probeTotalBytes(
  transport: NpmRangeTransport,
  npmUrls: string[],
  cancellation: DownloadCancellation,
  minApkBytes: number,
): Promise<number> {
  if (npmUrls.length === 0) throw new Error('npm 镜像探测失败')
  return new Promise<number>((resolve, reject) => {
    let settled = false
    let remaining = npmUrls.length
    let lastError: Error | null = null
    for (const url of npmUrls) {
      void (async () => {
        try {
          const res = await transport.getRange(url, 0, 1023, PROBE_TIMEOUT_MS, cancellation)
          if (res.status !== 206) throw new Error(`HTTP ${res.status}`)
          const total = parseApkBytesFromNpmTarballHead(new Uint8Array(res.body))
          if (total < minApkBytes) throw new Error(`APK 体积异常:${total}`)
          return total
        } catch (e) {
          throw e instanceof Error ? e : new Error(String(e))
        }
      })().then(
        (total) => {
          if (settled) return
          settled = true
          resolve(total)
        },
        (e: unknown) => {
          if (e instanceof DownloadCancelledError) {
            if (!settled) {
              settled = true
              reject(e)
            }
            return
          }
          lastError = e instanceof Error ? e : new Error(String(e))
          remaining -= 1
          if (remaining === 0 && !settled) {
            settled = true
            reject(lastError ?? new Error('npm 镜像探测失败'))
          }
        },
      )
    }
  })
}

export async function downloadApkFromNpmMirror(
  opts: NpmMirrorDownloadOptions,
): Promise<NpmMirrorDownloadResult> {
  const external = opts.cancellation ?? new DownloadCancellation()
  const stop = new DownloadCancellation()
  const unlinkExternal = external.onCancel(() => stop.cancel())
  const transport = opts.transport ?? createXhrRangeTransport()
  const npmUrls = (opts.npmUrls ?? buildNpmMirrorUrls(opts.version)).filter(isAllowedNpmUrl)
  if (npmUrls.length === 0) throw new Error('npm 镜像地址不在允许域')
  const fastUrl = opts.fastUrl && isAllowedFastUrl(opts.fastUrl) ? opts.fastUrl : null
  const concurrency = Math.max(
    1,
    Math.min(MAX_CONCURRENCY, Math.floor(opts.concurrency ?? NPM_MIRROR_CONCURRENCY) || NPM_MIRROR_CONCURRENCY),
  )
  const chunkBytes = Math.max(
    64 * 1024,
    Math.floor(opts.chunkBytes ?? NPM_MIRROR_CHUNK_BYTES) || NPM_MIRROR_CHUNK_BYTES,
  )

  let handle: ReturnType<File['open']> | null = null
  let watchdog: ReturnType<typeof setTimeout> | null = null
  let stalled = false
  try {
    const nativeAvailable = !opts.transport && isNativeApkRangeDownloadAvailable()
    const probeStartedAt = Date.now()
    const minTotalBytes = opts.minTotalBytes ?? MIN_APK_BYTES
    const explicitTotal = Number.isInteger(opts.totalBytes) && (opts.totalBytes ?? 0) > 0
      ? (opts.totalBytes as number)
      : 0
    // 原生路径在 native 侧用同一 OkHttp 连接池探针(1KB Range 读 tar 头),省掉 JS XHR 探测的 ~380ms
    let totalBytes = explicitTotal > 0
      ? explicitTotal
      : nativeAvailable ? 0 : await probeTotalBytes(transport, npmUrls, stop, minTotalBytes)
    const probeMs = Date.now() - probeStartedAt
    if (external.isCancelled) throw new DownloadCancelledError()
    const fastChunks = Math.max(0, Math.floor(opts.fastChunkCount ?? NPM_MIRROR_FAST_CHUNKS))

    // 真机首选:原生 OkHttp 多路 Range 直写盘,数据不进 JS 桥。单测传了 transport、
    // 或旧包没有原生模块时自动跳过,走下面纯 JS 实现(逻辑/回退完全一致)。
    if (nativeAvailable) {
      try {
        opts.onProgress?.({
          downloadedBytes: 0,
          totalBytes,
          bytesPerSecond: 0,
          connections: concurrency,
        })
        const nativeStartedAt = Date.now()
        const result = await downloadApkWithNativeRange({
          targetPath: opts.uri,
          totalBytes,
          chunkBytes,
          concurrency,
          fastUrl,
          fastChunks,
          npmUrls,
          cancellation: external,
          onProgress: opts.onProgress,
        })
        log.info('[npm-mirror] native ok probeMs=' + probeMs + ' nativeMs=' + (Date.now() - nativeStartedAt))
        const actualTotal = result.bytes > 0 ? result.bytes : totalBytes
        const size = new File(opts.uri).size
        if (size === null || actualTotal <= 0 || size !== actualTotal) {
          throw new Error(`原生分片下载不完整:期望 ${actualTotal} 字节,落地 ${size ?? 0} 字节`)
        }
        return {
          uri: opts.uri,
          bytes: actualTotal,
          connections: result.connections,
          sources: result.sources,
        }
      } catch (e) {
        if (e instanceof DownloadCancelledError || external.isCancelled || stop.isCancelled) {
          throw new DownloadCancelledError()
        }
        // 原生失败(模块异常/请求失败)回退纯 JS 分片实现,保证更新不断路
      }
    }

    if (totalBytes <= 0) {
      totalBytes = await probeTotalBytes(transport, npmUrls, stop, minTotalBytes)
      if (external.isCancelled) throw new DownloadCancelledError()
    }

    const chunks = planNpmMirrorChunks(
      totalBytes,
      chunkBytes,
      fastUrl ? fastChunks : 0,
    )
    const workerCount = Math.min(16, concurrency, chunks.length)
    handle = new File(opts.uri).open(FileMode.Truncate)

    let cursor = 0
    let downloaded = 0
    const startedAt = Date.now()
    const sources = new Set<string>()
    const emit = (force = false): void => {
      const elapsed = Math.max(1, Date.now() - startedAt)
      opts.onProgress?.({
        downloadedBytes: force ? totalBytes : Math.min(totalBytes, downloaded),
        totalBytes,
        bytesPerSecond: Math.round((downloaded / elapsed) * 1000),
        connections: workerCount,
      })
    }
    emit(true)

    watchdog = setTimeout(() => {
      if (downloaded > 0) return
      stalled = true
      stop.cancel()
    }, Math.max(1000, STALL_TIMEOUT_MS))

    const fetchChunk = async (
      source: RangeSource,
      chunk: ApkChunkPlan,
      cancellation: DownloadCancellation,
    ): Promise<Uint8Array> => {
      if (source.kind === 'fast') {
        const start = chunk.start
        const end = chunk.start + chunk.length - 1
        const res = await transport.getRange(source.url, start, end, CHUNK_TIMEOUT_MS, cancellation)
        if (res.status !== 206) throw new Error(`快源 Range 返回 ${res.status}`)
        const cr = parseContentRange(res.contentRange)
        if (!cr || cr.start !== start) throw new Error('快源 Content-Range 不符')
        const bytes = new Uint8Array(res.body)
        if (bytes.byteLength !== chunk.length) {
          throw new Error(`快源分片长度不符:期望 ${chunk.length},实际 ${bytes.byteLength}`)
        }
        return bytes
      }
      const range = mapApkRangeToTgzRange(chunk.start, chunk.length)
      const res = await transport.getRange(
        source.url,
        range.tgzStart,
        range.tgzEnd,
        CHUNK_TIMEOUT_MS,
        cancellation,
      )
      if (res.status !== 206) throw new Error(`镜像 Range 返回 ${res.status}`)
      const cr = parseContentRange(res.contentRange)
      if (!cr || cr.start !== range.tgzStart) throw new Error('镜像 Content-Range 不符')
      const raw = new Uint8Array(res.body)
      const out = extractApkBytesFromStoredGzipRange(raw, range)
      if (out.byteLength !== chunk.length) throw new Error('镜像长度不符')
      return out
    }

    const fetchFromSources = async (
      sources: RangeSource[],
      chunk: ApkChunkPlan,
      cancellation: DownloadCancellation,
    ): Promise<{ bytes: Uint8Array; source: RangeSource }> => {
      let lastError: Error | null = null
      for (const source of sources) {
        for (let attempt = 1; attempt <= MAX_ATTEMPTS_PER_SOURCE; attempt += 1) {
          if (cancellation.isCancelled || stop.isCancelled) throw new DownloadCancelledError()
          try {
            const bytes = await fetchChunk(source, chunk, cancellation)
            if (cancellation.isCancelled || stop.isCancelled) throw new DownloadCancelledError()
            return { bytes, source }
          } catch (e) {
            if (e instanceof DownloadCancelledError) throw e
            lastError = e instanceof Error ? e : new Error(String(e))
            if (cancellation.isCancelled || stop.isCancelled) throw new DownloadCancelledError()
            if (attempt < MAX_ATTEMPTS_PER_SOURCE) await sleep(RETRY_BASE_MS * attempt)
          }
        }
      }
      throw lastError ?? new Error('所有下载源均失败')
    }

    /**
     * 快源片区:先让快源独自跑最多 400ms;400ms 内没完成(或先失败)就同时启动镜像抢同一片,
     * 谁先下完用谁并取消另一路 —— 快源快时白赚一个独立出口,快源慢/失败时最多多等 400ms。
     */
    const fetchPreferredChunk = (chunk: ApkChunkPlan, fastUrlValue: string): Promise<Uint8Array> =>
      new Promise<Uint8Array>((resolve, reject) => {
        const cancelFast = new DownloadCancellation()
        const cancelNpm = new DownloadCancellation()
        let settled = false
        let npmStarted = false
        let failures = 0
        let lastError: Error | null = null
        let timer: ReturnType<typeof setTimeout> | null = null
        const unlinkStop = stop.onCancel(() => {
          cancelFast.cancel()
          cancelNpm.cancel()
          finishError(new DownloadCancelledError())
        })
        const cleanup = (): void => {
          if (timer) clearTimeout(timer)
          unlinkStop()
        }
        const finishOk = (bytes: Uint8Array): void => {
          if (settled) return
          settled = true
          cleanup()
          cancelFast.cancel()
          cancelNpm.cancel()
          resolve(bytes)
        }
        const finishError = (err: Error): void => {
          if (settled) return
          settled = true
          cleanup()
          cancelFast.cancel()
          cancelNpm.cancel()
          reject(err)
        }
        const strategyFail = (e: unknown): void => {
          if (settled) return
          if (e instanceof DownloadCancelledError) {
            if (!stop.isCancelled) failures += 1
            lastError = e
          } else {
            failures += 1
            lastError = e instanceof Error ? e : new Error(String(e))
          }
          if (npmStarted && failures >= 2) finishError(lastError ?? new Error('快源与镜像均失败'))
        }
        const startNpm = (): void => {
          if (npmStarted || settled) return
          npmStarted = true
          const npmSources: RangeSource[] = npmUrls.map((url) => ({ kind: 'npm', url }))
          fetchFromSources(npmSources, chunk, cancelNpm).then((r) => finishOk(r.bytes), strategyFail)
        }
        const fast: RangeSource = { kind: 'fast', url: fastUrlValue }
        fetchFromSources([fast], chunk, cancelFast).then((r) => finishOk(r.bytes), (e: unknown) => {
          strategyFail(e)
          startNpm()
        })
        timer = setTimeout(startNpm, FAST_HEDGE_DELAY_MS)
      })

    const writeChunk = (chunk: ApkChunkPlan, bytes: Uint8Array, source: RangeSource): void => {
      const writable = handle
      if (!writable) throw new Error('文件句柄未就绪')
      writable.offset = chunk.start
      writable.writeBytes(bytes)
      downloaded += chunk.length
      sources.add(source.kind === 'fast' ? 'fast.aizhs.top' : new URL(source.url).host)
      emit()
    }

    const worker = async (): Promise<void> => {
      for (;;) {
        if (stop.isCancelled) throw new DownloadCancelledError()
        const index = cursor
        cursor += 1
        if (index >= chunks.length) return
        const chunk = chunks[index]
        if (!chunk) return
        if (chunk.preferFast && fastUrl) {
          const bytes = await fetchPreferredChunk(chunk, fastUrl)
          if (stop.isCancelled) throw new DownloadCancelledError()
          writeChunk(chunk, bytes, { kind: 'fast', url: fastUrl })
          continue
        }
        const npmSources: RangeSource[] = npmUrls.map((url) => ({ kind: 'npm', url }))
        const fallbackSources: RangeSource[] = fastUrl
          ? [...npmSources, { kind: 'fast', url: fastUrl }]
          : npmSources
        const { bytes, source } = await fetchFromSources(fallbackSources, chunk, stop)
        if (stop.isCancelled) throw new DownloadCancelledError()
        writeChunk(chunk, bytes, source)
      }
    }

    const settled = await Promise.allSettled(
      Array.from({ length: workerCount }, () =>
        worker().catch((e) => {
          if (!stop.isCancelled) stop.cancel()
          throw e
        }),
      ),
    )
    if (stalled) throw new Error(`镜像下载 ${Math.round(STALL_TIMEOUT_MS / 1000)} 秒内无数据到货`)
    if (external.isCancelled) throw new DownloadCancelledError()
    const failure =
      settled.find(
        (r): r is PromiseRejectedResult =>
          r.status === 'rejected' && !(r.reason instanceof DownloadCancelledError),
      ) ?? settled.find((r): r is PromiseRejectedResult => r.status === 'rejected')
    if (failure) throw failure.reason
    const size = new File(opts.uri).size
    if (size === null || size !== totalBytes) {
      throw new Error(`镜像下载不完整:期望 ${totalBytes} 字节,落地 ${size ?? 0} 字节`)
    }
    emit(true)
    return { uri: opts.uri, bytes: totalBytes, connections: workerCount, sources: [...sources] }
  } finally {
    if (watchdog) clearTimeout(watchdog)
    unlinkExternal()
    try {
      handle?.close()
    } catch {
      // 关闭失败不掩盖真实错误
    }
  }
}

export const __test__ = {
  decodeAscii,
  createXhrRangeTransport,
  parseApkBytesFromNpmTarballHead,
  mapApkRangeToTgzRange,
  extractApkBytesFromStoredGzipRange,
  planNpmMirrorChunks,
}
