// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// 生成式应用平台 Web 端类型：API 投影与 UI 状态。

import type {
  GenAppAiConfig,
  GenAppPermissions,
  GenAppRecordStatus,
  GenAppRole,
  GenAppSpec,
} from '@ihui/shared/gen-app'

export type GenAppMode = 'edit' | 'public'

export interface GenAppAsset {
  assetId: string
  mime: string
  sizeBytes: number
  sha256: string
  signedUrl: string
  expiresAt: number
}

export interface GenAppApiRecord {
  id: string
  tenantId: string
  appId: string
  collectionId: string
  submitterId: string | null
  status: GenAppRecordStatus
  data: Record<string, unknown>
  phoneNormalized?: string | null
  reviewReason?: string | null
  reviewedBy?: string | null
  reviewedAt?: string | null
  createdAt: string
  updatedAt: string
}

export interface GenAppApiCollection {
  id: string
  tenantId: string
  appId: string
  key: string
  name: string
  description?: string | null
  schema: Record<string, unknown>
  indexes: string[]
  version: number
  createdAt: string
  updatedAt: string
}

export interface GenAppDetail {
  id: string
  tenantId?: string
  ownerId?: string
  name: string
  slug: string
  shortCode: string
  description?: string | null
  icon?: string | null
  cover?: string | null
  status: 'draft' | 'published' | 'archived' | 'deleted'
  spec: GenAppSpec
  publishedSpec?: GenAppSpec | null
  version: number
  publishedVersion: number
  pageCount: number
  collectionCount: number
  listed?: boolean
  category?: string | null
  tags?: string[]
  aiConfig?: GenAppAiConfig
  settings?: Record<string, unknown>
  publishedAt?: string | null
  createdAt?: string
  updatedAt?: string
}

export interface GenAppPublicPayload {
  app: Pick<
    GenAppDetail,
    | 'id'
    | 'name'
    | 'slug'
    | 'shortCode'
    | 'description'
    | 'icon'
    | 'cover'
    | 'publishedVersion'
    | 'publishedAt'
    | 'spec'
  >
  collections: GenAppApiCollection[]
  viewer: { userId: string; role: GenAppRole }
}

export interface GenAppRecordList {
  items: GenAppApiRecord[]
  total: number
  page: number
  pageSize: number
  canManage?: boolean
}

export interface GenAppPlan {
  prompt: string
  summary: string
  pages: Array<{ id: string; path: string; title: string; kind: string; blocks: string[] }>
  collections: Array<{
    key: string
    name: string
    fields: Array<{ key: string; name: string; type: string; required: boolean }>
  }>
  permissions: GenAppPermissions
  spec: GenAppSpec
  permissionManifest: Record<string, unknown>
}

export interface GenAppVersionItem {
  id: string
  version: number
  createdBy: string | null
  createdAt: string
}

export interface GenAppAnalytics {
  summary: {
    views: number
    publicSubmissions: number
    conversionRate: number | null
    favorites: number
    recordsTotal: number
    pending: number
    approved: number
    rejected: number
    cancelled: number
  }
  trend: Array<{ date: string; count: number }>
  collections: Array<{
    key: string
    name: string
    total: number
    pending: number
    approved: number
    rejected: number
    cancelled: number
  }>
  meta: {
    listed: boolean
    viewsSince: string | null
    generatedAt: string
  }
}

export interface GenAppPermissionItem {
  id: string
  userId: string
  role: GenAppRole
}

export interface GenAppNotificationItem {
  id: string
  appId: string
  userId: string
  type: string
  title: string
  body: string
  readAt: string | null
  createdAt: string
}

export interface GenAppNotifyConfigItem {
  id: string
  role: string
  channel: string
  enabled: boolean
  config: Record<string, unknown>
}

export interface GenAppExternalRequestItem {
  id: string
  appId: string
  blockId: string
  url: string
  method: string
  status: 'pending' | 'approved' | 'rejected' | 'expired'
  createdAt: string
  expiresAt: string
}

export interface GenAppSquareItem {
  id: string
  name: string
  slug: string
  shortCode: string
  shortDescription?: string | null
  cover?: string | null
  icon?: string | null
  category?: string | null
  tags: string[]
  ownerId?: string
  ownerName?: string | null
  viewsCount: number
  favoritesCount: number
  submissionsCount: number
  rankScore: number
  publishedAt?: string | null
  favorited?: boolean
}

export interface GenAppSquareList {
  items: GenAppSquareItem[]
  total: number
  page: number
  pageSize: number
  categories?: string[]
}

export interface GenAppSquareAuthor {
  user: { id: string; name: string; avatar?: string | null }
  items: GenAppSquareItem[]
  total: number
}

export interface GenAppSubRoute {
  mode: GenAppMode
  appId?: string
  code?: string
  pagePath: string
  section: 'app' | 'settings' | 'data'
  collectionKey?: string
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
