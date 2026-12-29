// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * Web 产物统一页纯函数（2026-12-27 产物统一 P6）。
 * 归一化旧 G3 行、构建列表 URL 与地址栏查询串；判断逻辑全部复用 @ihui/shared/artifact。
 */
import {
  DEFAULT_UNIFIED_ARTIFACT_FILTER,
  DEFAULT_UNIFIED_ARTIFACT_SORT,
  isDeliverableKind,
  unifiedArtifactActions,
  type UnifiedArtifactFilter,
  type UnifiedArtifactItem,
  type UnifiedArtifactKind,
  type UnifiedArtifactSort,
} from '@ihui/shared/artifact'

const PAGE_SIZE = 50

function asString(value: unknown, fallback = ''): string {
  return typeof value === 'string' ? value : fallback
}

/** 把后端统一 DTO 或旧 G3 响应行补全为统一模型（旧行缺 source/actions/title 时从旧字段推导）。 */
export function normalizeUnifiedArtifact(raw: unknown, index = 0): UnifiedArtifactItem {
  const r = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {}
  const legacyKind = asString(r.kind, 'doc')
  const source = r.source === 'magpie' ? 'magpie' : 'g3'
  const kind: UnifiedArtifactKind =
    source === 'g3' ? (isDeliverableKind(legacyKind) ? legacyKind : 'doc') : 'web'
  const title = asString(r.title) || asString(r.name) || `artifact-${index + 1}`
  const created = asString(r.created_at) || new Date(0).toISOString()
  const updated = asString(r.updated_at) || created
  const statusRaw = asString(r.status)
  const status =
    statusRaw === 'final' || statusRaw === 'active' || statusRaw === 'draft'
      ? statusRaw
      : source === 'g3'
        ? 'draft'
        : 'active'
  const sessionId = asString(r.session_id)
  const sharedUrl = asString(r.shared_url) || undefined
  const item: UnifiedArtifactItem = {
    id: asString(r.id) || `artifact-${index + 1}`,
    source,
    kind,
    ...(asString(r.artifact_type) || asString(r.artifactType)
      ? { artifactType: asString(r.artifact_type) || asString(r.artifactType) }
      : {}),
    title,
    name: asString(r.name) || title,
    ...(asString(r.description) ? { description: asString(r.description) } : {}),
    ...(asString(r.icon) ? { icon: asString(r.icon) } : {}),
    version: Number.isFinite(Number(r.version)) ? Number(r.version) : 1,
    created_at: created,
    updated_at: updated,
    status,
    pinned: r.pinned === true,
    archived: r.archived === true,
    folder: asString(r.folder),
    ...(sessionId ? { session_id: sessionId } : {}),
    ...(asString(r.payload_ref) ? { payload_ref: asString(r.payload_ref) } : {}),
    size_bytes: Number.isFinite(Number(r.size_bytes)) ? Number(r.size_bytes) : 0,
    storage_bytes: Number.isFinite(Number(r.storage_bytes))
      ? Number(r.storage_bytes)
      : Number.isFinite(Number(r.size_bytes))
        ? Number(r.size_bytes)
        : 0,
    version_count: Number.isFinite(Number(r.version_count))
      ? Number(r.version_count)
      : Number.isFinite(Number(r.version))
        ? Number(r.version)
        : 1,
    ...(sharedUrl ? { shared_url: sharedUrl } : {}),
    ...(Number.isFinite(Number(r.shared_version))
      ? { shared_version: Number(r.shared_version) }
      : {}),
    ...(asString(r.open_url) ? { open_url: asString(r.open_url) } : {}),
    ...(asString(r.preview_url) ? { preview_url: asString(r.preview_url) } : {}),
    ...(asString(r.download_url) ? { download_url: asString(r.download_url) } : {}),
    actions: [],
  }
  const rawActions = Array.isArray(r.actions)
    ? r.actions.filter((a): a is UnifiedArtifactItem['actions'][number] => typeof a === 'string')
    : null
  item.actions =
    rawActions && rawActions.length > 0
      ? rawActions
      : unifiedArtifactActions({
          source: item.source,
          kind: item.kind,
          archived: item.archived,
          pinned: item.pinned,
          shared_url: item.shared_url,
          hasSession: Boolean(item.session_id),
        })
  return item
}

/** 列表 API URL：无筛选时保持旧串 `?page=1&pageSize=50`，有筛选才追加参数。 */
export function buildArtifactsApiUrl(
  page: number,
  filter: UnifiedArtifactFilter,
  sort: UnifiedArtifactSort,
): string {
  const params = new URLSearchParams()
  params.set('page', String(page))
  params.set('pageSize', String(PAGE_SIZE))
  if (filter.source !== 'all') params.set('source', filter.source)
  if (filter.kind !== 'all') params.set('kind', filter.kind)
  if (filter.status !== 'all') params.set('status', filter.status)
  if (filter.folder.trim()) params.set('folder', filter.folder.trim())
  if (filter.q.trim()) params.set('q', filter.q.trim())
  if (sort !== DEFAULT_UNIFIED_ARTIFACT_SORT) params.set('sort', sort)
  return `/api/artifacts?${params.toString()}`
}

export function buildArtifactsLocationQuery(
  filter: UnifiedArtifactFilter,
  sort: UnifiedArtifactSort,
): string {
  const params = new URLSearchParams()
  if (filter.source !== DEFAULT_UNIFIED_ARTIFACT_FILTER.source) params.set('source', filter.source)
  if (filter.kind !== DEFAULT_UNIFIED_ARTIFACT_FILTER.kind) params.set('kind', filter.kind)
  if (filter.status !== DEFAULT_UNIFIED_ARTIFACT_FILTER.status) params.set('status', filter.status)
  if (filter.folder.trim()) params.set('folder', filter.folder.trim())
  if (filter.q.trim()) params.set('q', filter.q.trim())
  if (sort !== DEFAULT_UNIFIED_ARTIFACT_SORT) params.set('sort', sort)
  const s = params.toString()
  return s ? `?${s}` : ''
}

export function readInitialArtifactsQuery(): {
  filter: UnifiedArtifactFilter
  sort: UnifiedArtifactSort
} {
  const search =
    typeof window !== 'undefined' && window.location && window.location.search
      ? window.location.search
      : ''
  if (!search) {
    return { filter: { ...DEFAULT_UNIFIED_ARTIFACT_FILTER }, sort: DEFAULT_UNIFIED_ARTIFACT_SORT }
  }
  const params = new URLSearchParams(search)
  const sourceRaw = params.get('source')
  const kindRaw = params.get('kind')
  const statusRaw = params.get('status')
  const sortRaw = params.get('sort')
  const sources = ['g3', 'magpie']
  const kinds = ['html_report', 'slides', 'sheet', 'doc', 'video_ref', 'web']
  const statuses = ['all', 'pinned', 'archived', 'draft', 'final', 'active']
  const sorts = ['updated_desc', 'updated_asc', 'created_desc', 'created_asc', 'title_asc']
  return {
    filter: {
      source: sourceRaw && sources.includes(sourceRaw) ? (sourceRaw as 'g3' | 'magpie') : 'all',
      kind: kindRaw && kinds.includes(kindRaw) ? (kindRaw as UnifiedArtifactKind) : 'all',
      status:
        statusRaw && statuses.includes(statusRaw)
          ? (statusRaw as UnifiedArtifactFilter['status'])
          : 'all',
      folder: params.get('folder') ?? '',
      q: params.get('q') ?? '',
    },
    sort: sortRaw && sorts.includes(sortRaw) ? (sortRaw as UnifiedArtifactSort) : 'updated_desc',
  }
}

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '—'
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
