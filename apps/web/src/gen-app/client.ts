// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// 生成式应用平台 Web 端 API 客户端。所有请求走 web 的 fetchApi 包装（401 续期/登录弹窗）。

import { apiOrThrow, fetchApi } from '@/lib/api'
import type {
  GenAppApiCollection,
  GenAppApiRecord,
  GenAppAnalytics,
  GenAppAsset,
  GenAppDetail,
  GenAppExternalRequestItem,
  GenAppNotificationItem,
  GenAppNotifyConfigItem,
  GenAppPermissionItem,
  GenAppPlan,
  GenAppPublicPayload,
  GenAppRecordList,
  GenAppSquareAuthor,
  GenAppSquareList,
  GenAppVersionItem,
} from './types'

const BASE = '/api/gen-apps'
const PUBLIC_BASE = '/api/public/gen-apps'
const SQUARE_BASE = '/api/app-square'

function qs(params: Record<string, string | number | boolean | undefined | null>): string {
  const search = new URLSearchParams()
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === null || value === '') continue
    search.set(key, String(value))
  }
  const out = search.toString()
  return out ? `?${out}` : ''
}

function jsonInit(method: string, body?: unknown): RequestInit {
  return {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  }
}

export async function listMyApps(
  params: {
    page?: number
    pageSize?: number
    status?: string
    q?: string
  } = {},
): Promise<{
  items: GenAppDetail[]
  total: number
  page: number
  pageSize: number
}> {
  return apiOrThrow(`${BASE}${qs(params)}`)
}

export async function getGenApp(id: string): Promise<GenAppDetail> {
  return apiOrThrow(`${BASE}/${encodeURIComponent(id)}`)
}

export async function getGenAppAnalytics(id: string): Promise<GenAppAnalytics> {
  return apiOrThrow(`${BASE}/${encodeURIComponent(id)}/analytics`)
}

/** 软删除到回收站；7 天内可恢复。 */
export async function deleteGenApp(id: string): Promise<{ id: string; recycleDays: number }> {
  return apiOrThrow(`${BASE}/${encodeURIComponent(id)}`, { method: 'DELETE' })
}

export async function restoreGenApp(id: string): Promise<GenAppDetail> {
  return apiOrThrow(`${BASE}/${encodeURIComponent(id)}/restore`, jsonInit('POST'))
}

export async function listTrashApps(): Promise<{
  items: Array<{
    id: string
    name: string
    deletedAt: string
    cover?: string | null
    purgeAt: string
    expired: boolean
  }>
}> {
  return apiOrThrow(`${BASE}/trash`)
}

export async function purgeTrashApps(): Promise<{ purged: number }> {
  return apiOrThrow(`${BASE}/trash/purge`, jsonInit('POST'))
}

/** 编辑态上传文件资产；FormData 交给 fetch 自己生成 boundary。 */
export async function uploadGenAppAsset(id: string, file: File): Promise<GenAppAsset> {
  const form = new FormData()
  form.append('file', file)
  const result = await fetchApi<GenAppAsset>(`${BASE}/${encodeURIComponent(id)}/assets`, {
    method: 'POST',
    body: form,
  })
  if (!result.success) throw new Error(result.error || '文件上传失败')
  return result.data
}

export async function planGenApp(prompt: string): Promise<GenAppPlan> {
  return apiOrThrow(`${BASE}/plan`, jsonInit('POST', { prompt }))
}

export async function createGenApp(input: {
  name: string
  spec?: unknown
  slug?: string
  shortCode?: string
}): Promise<GenAppDetail> {
  return apiOrThrow(`${BASE}`, jsonInit('POST', input))
}

export async function updateGenApp(
  id: string,
  patch: Record<string, unknown>,
): Promise<GenAppDetail> {
  return apiOrThrow(`${BASE}/${encodeURIComponent(id)}`, jsonInit('PATCH', patch))
}

export async function generateGenApp(id: string, prompt: string): Promise<GenAppDetail> {
  return apiOrThrow(`${BASE}/${encodeURIComponent(id)}/generate`, jsonInit('POST', { prompt }))
}

export async function publishGenApp(
  id: string,
  input: { listed?: boolean; category?: string; tags?: string[]; spec?: unknown } = {},
): Promise<{ app: GenAppDetail; version: GenAppVersionItem }> {
  return apiOrThrow(`${BASE}/${encodeURIComponent(id)}/publish`, jsonInit('POST', input))
}

export async function rollbackGenApp(id: string, version: number): Promise<GenAppDetail> {
  return apiOrThrow(`${BASE}/${encodeURIComponent(id)}/rollback`, jsonInit('POST', { version }))
}

export async function listVersions(id: string): Promise<GenAppVersionItem[]> {
  return apiOrThrow(`${BASE}/${encodeURIComponent(id)}/versions`)
}

export async function listCollections(id: string): Promise<GenAppApiCollection[]> {
  return apiOrThrow(`${BASE}/${encodeURIComponent(id)}/collections`)
}

/** 编辑态/管理方：重新签发资产地址（签名 10 分钟，不长期落库）。 */
export async function getGenAppAssetUrl(
  id: string,
  assetId: string,
): Promise<{ url: string; expiresAt: number }> {
  return apiOrThrow(`${BASE}/${encodeURIComponent(id)}/assets/${encodeURIComponent(assetId)}/url`)
}

/** 公开页：只对已发布应用的资产签发短期地址。 */
export async function getPublicGenAppAssetUrl(
  code: string,
  assetId: string,
): Promise<{ url: string; expiresAt: number }> {
  return apiOrThrow(
    `${PUBLIC_BASE}/${encodeURIComponent(code)}/assets/${encodeURIComponent(assetId)}/url`,
  )
}

export async function listRecords(
  id: string,
  params: {
    collection?: string
    status?: string
    q?: string
    page?: number
    pageSize?: number
  } = {},
): Promise<GenAppRecordList> {
  return apiOrThrow(`${BASE}/${encodeURIComponent(id)}/records${qs(params)}`)
}

export async function createRecord(
  id: string,
  input: { collection: string; data: Record<string, unknown> },
): Promise<GenAppApiRecord> {
  return apiOrThrow(`${BASE}/${encodeURIComponent(id)}/records`, jsonInit('POST', input))
}

export async function reviewRecord(
  id: string,
  recordId: string,
  input: { status: string; reason?: string },
): Promise<GenAppApiRecord> {
  return apiOrThrow(
    `${BASE}/${encodeURIComponent(id)}/records/${encodeURIComponent(recordId)}`,
    jsonInit('PATCH', input),
  )
}

export async function updateOwnRecord(
  id: string,
  recordId: string,
  data: Record<string, unknown>,
): Promise<GenAppApiRecord> {
  return apiOrThrow(
    `${BASE}/${encodeURIComponent(id)}/records/${encodeURIComponent(recordId)}/data`,
    jsonInit('PATCH', { data }),
  )
}

export async function importRecords(
  id: string,
  input: { collection: string; rows: Record<string, unknown>[]; idempotencyKey?: string },
): Promise<{ imported: number; skipped: number; errors: Array<{ row: number; message: string }> }> {
  return apiOrThrow(`${BASE}/${encodeURIComponent(id)}/imports`, jsonInit('POST', input))
}

export async function listPermissions(id: string): Promise<GenAppPermissionItem[]> {
  return apiOrThrow(`${BASE}/${encodeURIComponent(id)}/permissions`)
}

export async function setPermission(
  id: string,
  input: { userId: string; role: 'data_manager' | 'visitor' },
): Promise<GenAppPermissionItem> {
  return apiOrThrow(`${BASE}/${encodeURIComponent(id)}/permissions`, jsonInit('PATCH', input))
}

export async function removePermission(id: string, userId: string): Promise<{ removed: boolean }> {
  return apiOrThrow(
    `${BASE}/${encodeURIComponent(id)}/permissions/${encodeURIComponent(userId)}`,
    jsonInit('DELETE'),
  )
}

export async function listNotifyConfigs(id: string): Promise<GenAppNotifyConfigItem[]> {
  return apiOrThrow(`${BASE}/${encodeURIComponent(id)}/notify-configs`)
}

export async function setNotifyConfig(
  id: string,
  input: {
    role: string
    channel: string
    enabled: boolean
    config?: Record<string, unknown>
  },
): Promise<GenAppNotifyConfigItem> {
  return apiOrThrow(`${BASE}/${encodeURIComponent(id)}/notify-configs`, jsonInit('POST', input))
}

export async function listNotifications(id: string): Promise<GenAppNotificationItem[]> {
  return apiOrThrow(`${BASE}/${encodeURIComponent(id)}/notifications`)
}

export async function markNotificationRead(
  id: string,
  notificationId: string,
): Promise<{ read: boolean }> {
  return apiOrThrow(
    `${BASE}/${encodeURIComponent(id)}/notifications/${encodeURIComponent(notificationId)}/read`,
    jsonInit('POST'),
  )
}

export async function listExternalRequests(id: string): Promise<GenAppExternalRequestItem[]> {
  return apiOrThrow(`${BASE}/${encodeURIComponent(id)}/external-requests`)
}

export async function requestExternal(
  id: string,
  input: { blockId: string; url: string; method?: string },
): Promise<GenAppExternalRequestItem> {
  return apiOrThrow(`${BASE}/${encodeURIComponent(id)}/external-requests`, jsonInit('POST', input))
}

export async function decideExternal(
  id: string,
  requestId: string,
  decision: 'approve' | 'reject',
): Promise<GenAppExternalRequestItem> {
  return apiOrThrow(
    `${BASE}/${encodeURIComponent(id)}/external-requests/${encodeURIComponent(requestId)}/${decision}`,
    jsonInit('POST'),
  )
}

export async function proxyExternal(
  id: string,
  requestId: string,
  input: { url: string; method?: string; body?: string },
): Promise<{ status: number; contentType: string; body: string }> {
  return apiOrThrow(
    `${BASE}/${encodeURIComponent(id)}/external-requests/${encodeURIComponent(requestId)}/proxy`,
    jsonInit('POST', input),
  )
}

export async function saveCodeBlock(
  id: string,
  input: {
    blockId: string
    kind: 'html' | 'react'
    source: string
    manifest: Record<string, unknown>
    pagePath?: string
  },
): Promise<{
  id: string
  checkStatus: string
  checkResult: Record<string, unknown>
  signature: string
}> {
  return apiOrThrow(`${BASE}/${encodeURIComponent(id)}/code-blocks`, jsonInit('POST', input))
}

export async function compileCodeBlock(
  id: string,
  blockId: string,
): Promise<{ compiledCode: string; checkStatus: string; signature: string }> {
  return apiOrThrow(
    `${BASE}/${encodeURIComponent(id)}/code-blocks/${encodeURIComponent(blockId)}/compile`,
    jsonInit('POST'),
  )
}

export async function listCodeBlocks(id: string): Promise<
  Array<{
    id: string
    blockId: string
    kind: 'html' | 'react'
    source: string
    manifest: Record<string, unknown>
    checkStatus: string
    checkResult: Record<string, unknown>
    signature: string | null
    updatedAt: string
  }>
> {
  return apiOrThrow(`${BASE}/${encodeURIComponent(id)}/code-blocks`)
}

export async function getPublicGenApp(code: string): Promise<GenAppPublicPayload> {
  return apiOrThrow(`${PUBLIC_BASE}/${encodeURIComponent(code)}`)
}

export async function listPublicRecords(
  code: string,
  collectionKey: string,
  params: { status?: string; page?: number; pageSize?: number } = {},
): Promise<GenAppRecordList> {
  return apiOrThrow(
    `${PUBLIC_BASE}/${encodeURIComponent(code)}/records/${encodeURIComponent(collectionKey)}${qs(params)}`,
  )
}

export async function submitPublicRecord(
  code: string,
  collectionKey: string,
  data: Record<string, unknown>,
): Promise<GenAppApiRecord> {
  return apiOrThrow(
    `${PUBLIC_BASE}/${encodeURIComponent(code)}/records/${encodeURIComponent(collectionKey)}`,
    jsonInit('POST', { data }),
  )
}

export async function updatePublicRecord(
  code: string,
  collectionKey: string,
  recordId: string,
  data: Record<string, unknown>,
): Promise<GenAppApiRecord> {
  return apiOrThrow(
    `${PUBLIC_BASE}/${encodeURIComponent(code)}/records/${encodeURIComponent(collectionKey)}/${encodeURIComponent(recordId)}`,
    jsonInit('PATCH', { data }),
  )
}

export async function listPublicMine(
  code: string,
  collectionKey: string,
  params: { page?: number; pageSize?: number } = {},
): Promise<GenAppRecordList> {
  return apiOrThrow(
    `${PUBLIC_BASE}/${encodeURIComponent(code)}/records/${encodeURIComponent(collectionKey)}/mine${qs(params)}`,
  )
}

export async function getSquare(
  params: {
    q?: string
    category?: string
    sort?: 'recommend' | 'rank' | 'new'
    page?: number
    pageSize?: number
  } = {},
): Promise<GenAppSquareList> {
  return apiOrThrow(`${SQUARE_BASE}${qs(params)}`)
}

export async function toggleFavorite(
  appId: string,
): Promise<{ favorited: boolean; favoritesCount: number }> {
  return apiOrThrow(`${SQUARE_BASE}/${encodeURIComponent(appId)}/favorite`, jsonInit('POST'))
}

export async function reportSquareApp(
  appId: string,
  reason: string,
): Promise<{ reportId: string | null }> {
  return apiOrThrow(
    `${SQUARE_BASE}/${encodeURIComponent(appId)}/report`,
    jsonInit('POST', { reason }),
  )
}

export async function takeDownSquareApp(
  appId: string,
  reason?: string,
): Promise<{ listed: boolean }> {
  return apiOrThrow(
    `${SQUARE_BASE}/${encodeURIComponent(appId)}/take-down`,
    jsonInit('POST', { reason }),
  )
}

export async function getSquareAuthor(userId: string): Promise<GenAppSquareAuthor> {
  return apiOrThrow(`${SQUARE_BASE}/authors/${encodeURIComponent(userId)}`)
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
