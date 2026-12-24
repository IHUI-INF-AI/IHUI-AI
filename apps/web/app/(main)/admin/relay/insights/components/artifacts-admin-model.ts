// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

export const ARTIFACTS_ADMIN_QUERY_KEY = ['admin', 'relay', 'artifacts'] as const
export const ARTIFACTS_SHARE_SITE_QUERY_KEY = [...ARTIFACTS_ADMIN_QUERY_KEY, 'share-site'] as const
export const ARTIFACTS_TYPES_QUERY_KEY = [...ARTIFACTS_ADMIN_QUERY_KEY, 'types'] as const

export type ArtifactFilterChip = 'all' | 'pinned' | 'shared' | 'archived'

export interface AdminArtifact {
  id: string
  title: string
  description?: string
  icon?: string
  pinned: boolean
  folder: string
  archived: boolean
  created: string
  updated: string
  shared?: string
  sharedVersion?: number
  versionCount: number
  latestVersion: number
  url: string
  versionsBytes: number
  dbDocs: number
  dbBytes: number
  assetFiles: number
  assetBytes: number
  totalBytes: number
}

export interface AdminArtifactList {
  artifacts: AdminArtifact[]
  broken: unknown[]
}

/** 制品图标：修剪空白并按字符（而非 UTF-16 码元）截到 32 个，避免把表情符号切成半个。 */
export function artifactIconLabel(icon: string | undefined): string {
  if (typeof icon !== 'string') return ''
  return Array.from(icon.trim()).slice(0, 32).join('')
}

export function folderNamesOf(list: AdminArtifact[]): string[] {
  const names = new Set<string>()
  for (const item of list) {
    const name = item.folder.trim()
    if (name) names.add(name)
  }
  return [...names].sort((a, b) => a.localeCompare(b, 'zh-CN'))
}

function updatedMs(iso: string): number {
  const ms = Date.parse(iso)
  return Number.isNaN(ms) ? 0 : ms
}

/** 置顶优先，其余按更新时间倒序；同时间按标题稳定排序，保证纯函数可测。 */
export function sortAdminArtifacts(list: AdminArtifact[]): AdminArtifact[] {
  return [...list].sort((a, b) => {
    if (a.pinned !== b.pinned) return a.pinned ? -1 : 1
    const delta = updatedMs(b.updated) - updatedMs(a.updated)
    if (delta !== 0) return delta
    return a.title.localeCompare(b.title, 'zh-CN')
  })
}

export function filterAdminArtifacts(
  list: AdminArtifact[],
  chip: ArtifactFilterChip,
  folder: string,
): AdminArtifact[] {
  const targetFolder = folder.trim()
  return sortAdminArtifacts(
    list.filter((item) => {
      if (chip === 'pinned' && !item.pinned) return false
      if (chip === 'shared' && !item.shared) return false
      if (chip === 'archived' && !item.archived) return false
      if (targetFolder && item.folder.trim() !== targetFolder) return false
      return true
    }),
  )
}

export function formatArtifactBytes(bytes: number): string {
  const n = Number.isFinite(bytes) ? Math.max(0, bytes) : 0
  if (n < 1024) return `${n} B`
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`
  if (n < 1024 * 1024 * 1024) return `${(n / 1024 / 1024).toFixed(1)} MB`
  return `${(n / 1024 / 1024 / 1024).toFixed(1)} GB`
}

export function formatArtifactTime(iso: string): string {
  const ms = Date.parse(iso)
  if (Number.isNaN(ms)) return '—'
  try {
    return new Intl.DateTimeFormat('zh-CN', {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date(ms))
  } catch {
    return '—'
  }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
