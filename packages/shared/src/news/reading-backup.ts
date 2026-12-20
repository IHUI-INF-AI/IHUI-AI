// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 资讯阅读档案备份模型（跨端共享）。
 *
 * 导出内容包含已读文章、收藏与最近搜索；导入只做合并（不删除本地现有记录）。
 * 校验、合并与差异统计集中在此，Web/RN 的备份弹层只负责文件与本地存储适配。
 */
import { parseNewsFavoriteIds, parseNewsReadIds } from './feed'
import {
  NEWS_SEARCH_RECENT_MAX,
  normalizeNewsSearchQuery,
  parseNewsSearchRecent,
} from './search'

export const NEWS_READING_BACKUP_APP = 'ihui-news'
export const NEWS_READING_BACKUP_VERSION = 1
export const NEWS_READING_BACKUP_MAX_BYTES = 1_000_000
export const NEWS_READING_BACKUP_MAX_ITEMS = 5000

export interface NewsReadingSnapshot {
  readIds: string[]
  favoriteIds: string[]
  recentSearches: string[]
}

export interface NewsReadingBackup extends NewsReadingSnapshot {
  app: typeof NEWS_READING_BACKUP_APP
  version: typeof NEWS_READING_BACKUP_VERSION
  exportedAt: string
}

export interface NewsReadingBackupSummary {
  readCount: number
  favoriteCount: number
  recentCount: number
  exportedAt: string
}

export interface NewsReadingMergeDelta {
  readIds: number
  favoriteIds: number
  recentSearches: number
}

export type NewsReadingBackupParseResult =
  | { ok: true; backup: NewsReadingBackup; summary: NewsReadingBackupSummary }
  | { ok: false; error: string }

function sanitizeIdList(raw: unknown, parser: (raw: string | null | undefined) => string[]): string[] | null {
  if (raw === undefined) return []
  if (!Array.isArray(raw)) return null
  if (raw.length > NEWS_READING_BACKUP_MAX_ITEMS) return null
  const strings: string[] = []
  for (const item of raw) {
    if (typeof item !== 'string') return null
    strings.push(item)
  }
  return parser(JSON.stringify(strings))
}

function sanitizeRecentList(raw: unknown): string[] | null {
  if (raw === undefined) return []
  if (!Array.isArray(raw)) return null
  if (raw.length > NEWS_READING_BACKUP_MAX_ITEMS) return null
  for (const item of raw) {
    if (typeof item !== 'string') return null
  }
  return parseNewsSearchRecent(JSON.stringify(raw))
}

function normalizeSnapshot(input: Partial<NewsReadingSnapshot> | null | undefined): NewsReadingSnapshot {
  return {
    readIds: parseNewsReadIds(JSON.stringify(input?.readIds ?? [])),
    favoriteIds: parseNewsFavoriteIds(JSON.stringify(input?.favoriteIds ?? [])),
    recentSearches: parseNewsSearchRecent(JSON.stringify(input?.recentSearches ?? [])),
  }
}

export function buildNewsReadingBackup(
  snapshot: Partial<NewsReadingSnapshot>,
  exportedAt: Date | string = new Date(),
): NewsReadingBackup {
  const normalized = normalizeSnapshot(snapshot)
  const stamp =
    exportedAt instanceof Date && Number.isFinite(exportedAt.getTime())
      ? exportedAt.toISOString()
      : typeof exportedAt === 'string' && Number.isFinite(Date.parse(exportedAt))
        ? new Date(exportedAt).toISOString()
        : new Date().toISOString()
  return {
    app: NEWS_READING_BACKUP_APP,
    version: NEWS_READING_BACKUP_VERSION,
    exportedAt: stamp,
    ...normalized,
  }
}

export function serializeNewsReadingBackup(
  snapshot: Partial<NewsReadingSnapshot>,
  exportedAt: Date | string = new Date(),
): string {
  return JSON.stringify(buildNewsReadingBackup(snapshot, exportedAt), null, 2)
}

export function summarizeNewsReadingBackup(backup: NewsReadingBackup): NewsReadingBackupSummary {
  return {
    readCount: backup.readIds.length,
    favoriteCount: backup.favoriteIds.length,
    recentCount: backup.recentSearches.length,
    exportedAt: backup.exportedAt,
  }
}

export function parseNewsReadingBackup(rawText: string): NewsReadingBackupParseResult {
  if (typeof rawText !== 'string' || !rawText.trim()) {
    return { ok: false, error: '备份内容为空' }
  }
  if (rawText.length > NEWS_READING_BACKUP_MAX_BYTES) {
    return { ok: false, error: '备份文件过大（上限约 1MB），已拒绝导入' }
  }
  let parsed: unknown
  try {
    parsed = JSON.parse(rawText)
  } catch {
    return { ok: false, error: '备份文件不是有效的 JSON' }
  }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    return { ok: false, error: '这不是 IHUI 资讯阅读档案文件' }
  }
  const row = parsed as Record<string, unknown>
  if (row.app !== NEWS_READING_BACKUP_APP) {
    return { ok: false, error: '这不是 IHUI 资讯阅读档案文件' }
  }
  if (row.version !== NEWS_READING_BACKUP_VERSION) {
    return { ok: false, error: `不支持的备份版本：${String(row.version ?? '未知')}` }
  }
  const readIds = sanitizeIdList(row.readIds, parseNewsReadIds)
  const favoriteIds = sanitizeIdList(row.favoriteIds, parseNewsFavoriteIds)
  const recentSearches = sanitizeRecentList(row.recentSearches)
  if (!readIds || !favoriteIds || !recentSearches) {
    return { ok: false, error: '备份字段格式不正确或数据量超出上限' }
  }
  const exportedAt =
    typeof row.exportedAt === 'string' && Number.isFinite(Date.parse(row.exportedAt))
      ? new Date(row.exportedAt).toISOString()
      : ''
  const backup: NewsReadingBackup = {
    app: NEWS_READING_BACKUP_APP,
    version: NEWS_READING_BACKUP_VERSION,
    exportedAt,
    readIds,
    favoriteIds,
    recentSearches,
  }
  return { ok: true, backup, summary: summarizeNewsReadingBackup(backup) }
}

function mergeRecentSearches(local: readonly string[], incoming: readonly string[]): string[] {
  // 本地最近搜索保持最新在前；备份里的搜索词按原顺序补在尾部，避免打乱当前使用习惯。
  const out = [...local]
  for (const raw of incoming) {
    const query = normalizeNewsSearchQuery(raw)
    if (!query) continue
    const lower = query.toLowerCase()
    if (out.some((item) => item.toLowerCase() === lower)) continue
    out.push(query)
    if (out.length >= NEWS_SEARCH_RECENT_MAX) break
  }
  return out.slice(0, NEWS_SEARCH_RECENT_MAX)
}

export function mergeNewsReadingSnapshots(
  local: Partial<NewsReadingSnapshot>,
  incoming: Partial<NewsReadingSnapshot>,
): { merged: NewsReadingSnapshot; added: NewsReadingMergeDelta } {
  const base = normalizeSnapshot(local)
  const add = normalizeSnapshot(incoming)
  const readIds = [...base.readIds]
  let addedRead = 0
  for (const id of add.readIds) {
    if (!readIds.includes(id)) {
      readIds.push(id)
      addedRead += 1
    }
  }
  const favoriteIds = [...base.favoriteIds]
  let addedFavorite = 0
  for (const id of add.favoriteIds) {
    if (!favoriteIds.includes(id)) {
      favoriteIds.push(id)
      addedFavorite += 1
    }
  }
  const recentSearches = mergeRecentSearches(base.recentSearches, add.recentSearches)
  const addedRecent = recentSearches.filter(
    (item) => !base.recentSearches.some((old) => old.toLowerCase() === item.toLowerCase()),
  ).length
  return {
    merged: { readIds, favoriteIds, recentSearches },
    added: { readIds: addedRead, favoriteIds: addedFavorite, recentSearches: addedRecent },
  }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
