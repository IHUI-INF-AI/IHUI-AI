/**
 * 系统文件关联唤起 → 主窗统一办公系统打开本地文件。
 *
 * Rust 侧把 `ihui://open-file?path=...` 经现有深链闸门投进来；这里把请求转给
 * 全局 FileViewerDialog 宿主（不依赖路由页面），由它调用桌面壳白名单读取命令取字节。
 */

export interface DesktopOpenedFileRequest {
  path: string
  name: string
}

type DesktopOpenedFileListener = (file: DesktopOpenedFileRequest) => void

const listeners = new Set<DesktopOpenedFileListener>()
let pending: DesktopOpenedFileRequest | null = null

/** 解析 `ihui://open-file?path=<编码后的本地路径>`；非该协议返回 null。 */
export function parseDesktopOpenFileDeepLink(raw: string): DesktopOpenedFileRequest | null {
  try {
    const url = new URL(raw)
    if (url.protocol !== 'ihui:' || url.hostname !== 'open-file') return null
    const path = (url.searchParams.get('path') ?? '').trim()
    if (!path) return null
    const name = path.split(/[\\/]/).filter(Boolean).pop() || 'file'
    return { path, name }
  } catch {
    return null
  }
}

/** 派发打开请求；宿主尚未挂载时保留最后一条，挂载后立即消费。 */
export function requestDesktopOpenedFile(file: DesktopOpenedFileRequest): void {
  if (listeners.size === 0) {
    pending = file
    return
  }
  for (const listener of listeners) listener(file)
}

export function subscribeDesktopOpenedFile(listener: DesktopOpenedFileListener): () => void {
  listeners.add(listener)
  if (pending) {
    const file = pending
    pending = null
    listener(file)
  }
  return () => {
    listeners.delete(listener)
  }
}

/** 双击关联打开的本地文件在保存前发现原文件已被外部修改。 */
export class LocalFileChangedError extends Error {
  constructor() {
    super('LOCAL_FILE_CHANGED')
    this.name = 'LocalFileChangedError'
  }
}

/** 已打开文件最后一次读/写时的内容指纹，用轻量哈希+长度识别外部改动。 */
const knownLocalFingerprints = new Map<string, string>()

function base64ToBytes(base64: string): Uint8Array {
  const binary = atob(base64)
  const bytes = new Uint8Array(binary.length)
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i)
  }
  return bytes
}

function fingerprintBytes(bytes: Uint8Array): string {
  let hash = 0x811c9dc5
  for (let i = 0; i < bytes.length; i += 1) {
    hash ^= bytes[i] ?? 0
    hash = Math.imul(hash, 0x01000193)
  }
  return `${bytes.length}:${(hash >>> 0).toString(16)}`
}

/** 调桌面壳白名单读取命令，把 base64 还原为统一办公系统预览用的 Blob。 */
export async function loadDesktopOpenedFileBlob(path: string): Promise<Blob> {
  const { readOpenedLocalFile } = await import('./tauri-bridge')
  const result = await readOpenedLocalFile(path)
  const bytes = base64ToBytes(result.base64)
  knownLocalFingerprints.set(path, fingerprintBytes(bytes))
  return new Blob([bytes.buffer as ArrayBuffer], { type: result.mime || 'application/octet-stream' })
}

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onerror = () => reject(reader.error ?? new Error('read failed'))
    reader.onload = () => {
      const dataUrl = typeof reader.result === 'string' ? reader.result : ''
      const comma = dataUrl.indexOf(',')
      resolve(comma >= 0 ? dataUrl.slice(comma + 1) : '')
    }
    reader.readAsDataURL(blob)
  })
}

/** 把编辑后的字节写回系统文件关联双击打开的原始本地文件（复用唯一本机写入出口）。 */
export async function saveDesktopOpenedLocalFileBlob(path: string, blob: Blob): Promise<void> {
  const { readOpenedLocalFile, saveLocalBase64File } = await import('./tauri-bridge')
  const known = knownLocalFingerprints.get(path)
  if (known) {
    try {
      const current = await readOpenedLocalFile(path)
      if (fingerprintBytes(base64ToBytes(current.base64)) !== known) {
        throw new LocalFileChangedError()
      }
    } catch (error) {
      if (error instanceof LocalFileChangedError) throw error
      // 原文件被删除/改动导致读不到时同样不盲目写回，避免覆盖外部变化。
      throw new LocalFileChangedError()
    }
  }
  const base64 = await blobToBase64(blob)
  const err = await saveLocalBase64File(path, base64)
  if (err) throw new Error(err)
  knownLocalFingerprints.set(path, fingerprintBytes(base64ToBytes(base64)))
}
