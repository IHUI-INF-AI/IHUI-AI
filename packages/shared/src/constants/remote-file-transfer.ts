// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE).

/** 远程文件传输共享边界（远程体验 P3）：与 host.py 中 FILE_MAX_BYTES 保持一致。 */
export const REMOTE_FILE_MAX_BYTES = 200 * 1024 * 1024
export const REMOTE_FILE_CHUNK_BYTES = 64 * 1024
export const REMOTE_FILE_NAME_MAX_CHARS = 180

export function isRemoteFileSizeAllowed(size: number): boolean {
  return Number.isFinite(size) && size > 0 && size <= REMOTE_FILE_MAX_BYTES
}

/**
 * 清洗展示/传输用文件名：去路径分隔符、控制字符与 Windows 保留字符，截断过长名字；
 * 仅在 UI 侧做统一兜底，被控端仍会再次清洗并生成唯一落盘路径。
 */
export function sanitizeRemoteFileName(raw: unknown, fallback = 'upload.bin'): string {
  const input = typeof raw === 'string' ? raw : ''
  const base = input.split(/[\\/]/).pop() ?? ''
  const cleaned = Array.from(base)
    .filter((ch) => ch >= ' ' && !':*?"<>|'.includes(ch))
    .join('')
    .trim()
    .replace(/^\.+|\.+$/g, '')
  if (!cleaned) return fallback
  return cleaned.slice(0, REMOTE_FILE_NAME_MAX_CHARS)
}
