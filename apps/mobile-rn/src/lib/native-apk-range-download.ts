// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * native-apk-range-download.ts — 原生多路 Range APK 下载桥(2026-12-23 立)。
 *
 * 走原生模块 ApkRangeDownloader(见 plugins/withApkRangeDownloader.cjs):
 * 分片 Range 拉取、npm 镜像 gzip 存储块剥离、定位写盘都在原生 OkHttp 线程池完成,
 * 数据不经过 JS 桥。原生模块不存在(旧包 / iOS / 单测)时调用方回退纯 JS 实现。
 */

import { DeviceEventEmitter, NativeModules, Platform } from 'react-native'
import { DownloadCancellation, DownloadCancelledError } from './ranged-download'

const PROGRESS_EVENT = 'ApkRangeDownloadProgress'

interface NativeDownloadResult {
  bytes?: number
  connections?: number
  sources?: string[]
}

interface NativeApkRangeDownloader {
  download(options: Record<string, unknown>): Promise<NativeDownloadResult>
  cancel(id: string): void
}

interface NativeProgressEvent {
  id?: string
  downloadedBytes?: number
  totalBytes?: number
  bytesPerSecond?: number
  connections?: number
}

export interface NativeApkRangeDownloadOptions {
  targetPath: string
  totalBytes: number
  chunkBytes: number
  concurrency: number
  fastUrl?: string | null
  fastChunks: number
  npmUrls: string[]
  cancellation: DownloadCancellation
  onProgress?: (p: {
    downloadedBytes: number
    totalBytes: number
    bytesPerSecond: number
    connections: number
  }) => void
}

export interface NativeApkRangeDownloadResult {
  bytes: number
  connections: number
  sources: string[]
}

let seq = 0

function nativeModule(): NativeApkRangeDownloader | null {
  if (Platform.OS !== 'android') return null
  const mod = (NativeModules as Record<string, unknown> | undefined)?.ApkRangeDownloader as
    | NativeApkRangeDownloader
    | undefined
  return mod && typeof mod.download === 'function' ? mod : null
}

export function isNativeApkRangeDownloadAvailable(): boolean {
  return nativeModule() !== null
}

/** 把 file:// 前缀去掉,原生 RandomAccessFile 只接受绝对路径。 */
export function toNativeTargetPath(uri: string): string {
  return uri.startsWith('file://') ? uri.slice('file://'.length) : uri
}

export async function downloadApkWithNativeRange(
  opts: NativeApkRangeDownloadOptions,
): Promise<NativeApkRangeDownloadResult> {
  const mod = nativeModule()
  if (!mod) throw new Error('原生分片下载模块不可用')
  seq += 1
  const id = `native-${Date.now()}-${seq}`
  let cancelled = false
  const offCancel = opts.cancellation.onCancel(() => {
    cancelled = true
    try {
      mod.cancel(id)
    } catch {
      // 取消失败不影响上层状态机
    }
  })
  const sub = DeviceEventEmitter.addListener(PROGRESS_EVENT, (raw: NativeProgressEvent) => {
    if (!raw || raw.id !== id) return
    const totalBytes = Number(raw.totalBytes) || opts.totalBytes
    const downloadedBytes = Number(raw.downloadedBytes) || 0
    opts.onProgress?.({
      downloadedBytes,
      totalBytes,
      bytesPerSecond: Number(raw.bytesPerSecond) || 0,
      connections: Number(raw.connections) || opts.concurrency,
    })
  })
  try {
    const res = await mod.download({
      targetPath: toNativeTargetPath(opts.targetPath),
      totalBytes: opts.totalBytes,
      chunkBytes: opts.chunkBytes,
      concurrency: opts.concurrency,
      fastUrl: opts.fastUrl ?? null,
      fastChunks: opts.fastChunks,
      npmUrls: opts.npmUrls,
    })
    const sources = Array.isArray(res?.sources)
      ? res.sources.filter((s): s is string => typeof s === 'string' && s.length > 0)
      : []
    return {
      bytes: Number(res?.bytes) || opts.totalBytes,
      connections: Number(res?.connections) || opts.concurrency,
      sources,
    }
  } catch (e) {
    const code = (e as { code?: string } | null)?.code
    if (cancelled || opts.cancellation.isCancelled || code === 'E_CANCELLED') {
      throw new DownloadCancelledError()
    }
    throw e instanceof Error ? e : new Error(String(e))
  } finally {
    offCancel()
    sub.remove()
  }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
