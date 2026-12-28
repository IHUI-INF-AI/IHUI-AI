// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

import { fetchApi } from '@/lib/api'
import type { FileItem } from './file-list'

/** 取文件名主体（保留隐藏文件整体），供副本默认名与重命名弹窗预填。 */
export function fileBaseName(name: string): string {
  const trimmed = name.trim()
  const dot = trimmed.lastIndexOf('.')
  if (dot <= 0 || dot === trimmed.length - 1) return trimmed
  return trimmed.slice(0, dot)
}

/** 取最后一个扩展名（含点），无扩展名返回空串。 */
export function fileExtension(name: string): string {
  const trimmed = name.trim()
  const dot = trimmed.lastIndexOf('.')
  if (dot <= 0 || dot === trimmed.length - 1) return ''
  return trimmed.slice(dot)
}

/** 重命名工作区文件（P16）。只改展示名，保留原扩展名由服务端统一规范化。 */
export async function renameWorkspaceFile(fileId: string, name: string): Promise<FileItem> {
  const res = await fetchApi<{ file: FileItem }>(
    `/api/workspace/files/${encodeURIComponent(fileId)}`,
    { method: 'PATCH', body: JSON.stringify({ name }) },
  )
  if (!res.success || !res.data?.file) throw new Error(res.error || 'RENAME_FAILED')
  return res.data.file
}

/** 创建文件副本（P16）。不传 name 时由服务端生成「原名 副本」并自动避让重名。 */
export async function copyWorkspaceFile(fileId: string, name?: string): Promise<FileItem> {
  const res = await fetchApi<{ file: FileItem }>(
    `/api/workspace/files/${encodeURIComponent(fileId)}/copy`,
    { method: 'POST', body: JSON.stringify(name ? { name } : {}) },
  )
  if (!res.success || !res.data?.file) throw new Error(res.error || 'COPY_FAILED')
  return res.data.file
}