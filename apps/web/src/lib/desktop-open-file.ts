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

/** 调桌面壳白名单读取命令，把 base64 还原为统一办公系统预览用的 Blob。 */
export async function loadDesktopOpenedFileBlob(path: string): Promise<Blob> {
  const { readOpenedLocalFile } = await import('./tauri-bridge')
  const result = await readOpenedLocalFile(path)
  const binary = atob(result.base64)
  const bytes = new Uint8Array(binary.length)
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i)
  }
  return new Blob([bytes], { type: result.mime || 'application/octet-stream' })
}
