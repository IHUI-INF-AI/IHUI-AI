// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * Artifact 预览端点(2026-09-01 立,P1-1 Artifact iframe 渲染,对齐 Claude Artifacts)。
 * 对应 ai-service 8803 的产物访问接口:
 *  - GET /api/artifacts/token?file=<相对路径> → 换取 30 分钟签名访问 token(JWT 保护)
 *  - GET /api/artifacts/f/<token>             → iframe 直接加载产物 HTML(无需 Authorization)
 */
import type { ApiResult } from '@ihui/types'

import { buildQs, type PageData, type PageQuery } from '../utils.js'
import { fetchAiServiceJson, fetchApi, fetchText } from '../client.js'

/** 产物 kind 联合(唯一源 @ihui/shared/artifact 的 DeliverableKind;本包零依赖不得
 *  import @ihui/shared —— recovery-gate.ts 同款"同形移植"惯例,消费侧不得再抄第二份)。 */
export type ArtifactKind = 'html_report' | 'slides' | 'sheet' | 'doc' | 'video_ref'

// ===================== 类型定义 =====================

/** 产物访问 token 签发响应 */
interface ArtifactTokenResponse {
  /** 短期签名 token(30 分钟,HS256 + 独立 aud=ihui-artifacts) */
  token: string
  /** iframe 可直接加载的产物地址(/api/artifacts/f/<token>,无需 Authorization header) */
  url: string
  /** token 有效期(秒) */
  expires_in: number
}

// ===================== 接口函数 =====================

/** 为产物相对路径换取签名访问 token(需登录;iframe 用 url 加载,不带 header) */
export async function getArtifactToken(file: string): Promise<ApiResult<ArtifactTokenResponse>> {
  return fetchAiServiceJson<ArtifactTokenResponse>('/api/artifacts/token', { params: { file } })
}

// ===================== 产物中心(对齐 apps/api routes/artifacts.ts,2026-10-31)=====================

/** 枚举端投影行(与 apps/api GET /api/artifacts 的 list 项逐字段对齐,白名单字段) */
export interface ArtifactListItem {
  id: string
  kind: ArtifactKind
  name: string
  version: number
  created_at: string
  session_id: string
  /** 签名预览链指针(ai-service token 端点的 file 参数) */
  payload_ref: string
}

/** 枚举当前用户产物 — GET /api/artifacts?page&pageSize(created_at 倒序分页) */
export async function getArtifacts(
  query: PageQuery = {},
): Promise<ApiResult<PageData<ArtifactListItem>>> {
  return fetchApi<PageData<ArtifactListItem>>(`/api/artifacts${buildQs(query)}`)
}

/** 产物 kind → 允许的导出格式(与 apps/api SUPPORTED_FMTS 逐值一致;video_ref 无导出形态) */
export const ARTIFACT_SUPPORTED_FMTS: Readonly<
  Record<ArtifactKind, readonly ('html' | 'md' | 'csv')[]>
> = {
  html_report: ['html'],
  slides: ['html', 'md'],
  sheet: ['csv'],
  doc: ['md'],
  video_ref: [],
}

/** 导出下载产物 — GET /api/artifacts/:id/download(文本体;非本人一律 404,出口前 sha256 复验)。
 *  fmt 必填:调用方按 item.kind 从 ARTIFACT_SUPPORTED_FMTS 选(video_ref 按钮禁用不发起);
 *  后端默认格式随 kind 走,fetchText 拿不到响应头,不猜。404/400 由 fetchText 抛出带 status。 */
export async function getArtifactDownload(id: string, fmt: 'html' | 'md' | 'csv'): Promise<string> {
  return fetchText(`/api/artifacts/${id}/download?fmt=${fmt}`)
}

// ===================== 统一产物中心(2026-12-27 产物统一 P5) =====================
// 本包零依赖：以下类型与 @ihui/shared/artifact/unified.ts 保持同形移植，消费侧不得再抄第三份。

export type UnifiedArtifactSource = 'g3' | 'magpie'
export type UnifiedArtifactKind = ArtifactKind | 'web'
export type UnifiedArtifactAction =
  | 'open'
  | 'preview'
  | 'download'
  | 'view_session'
  | 'share'
  | 'copy_share_link'
  | 'unshare'
  | 'rename'
  | 'move_folder'
  | 'pin'
  | 'unpin'
  | 'archive'
  | 'unarchive'
  | 'duplicate'
  | 'clear_storage'

export interface UnifiedArtifactItem {
  id: string
  source: UnifiedArtifactSource
  kind: UnifiedArtifactKind
  artifactType?: string
  title: string
  name: string
  description?: string
  icon?: string
  version: number
  created_at: string
  updated_at?: string
  status: 'draft' | 'final' | 'active'
  pinned: boolean
  archived: boolean
  folder: string
  session_id?: string
  payload_ref?: string
  size_bytes: number
  storage_bytes: number
  version_count: number
  shared_url?: string
  shared_version?: number
  open_url?: string
  preview_url?: string
  download_url?: string
  actions: UnifiedArtifactAction[]
}

export interface UnifiedArtifactsPage extends PageData<UnifiedArtifactItem> {
  counts?: { all: number; g3: number; magpie: number }
  folders?: string[]
}

export interface UnifiedArtifactsQuery extends PageQuery {
  source?: UnifiedArtifactSource | 'all'
  kind?: UnifiedArtifactKind | 'all'
  status?: 'all' | 'pinned' | 'archived' | 'draft' | 'final' | 'active'
  folder?: string
  q?: string
  sort?: 'updated_desc' | 'updated_asc' | 'created_desc' | 'created_asc' | 'title_asc'
}

/** 统一产物列表 — GET /api/artifacts（G3 + 当前用户 Magpie 聚合，兼容旧分页字段）。 */
export async function getUnifiedArtifacts(
  query: UnifiedArtifactsQuery = {},
): Promise<ApiResult<UnifiedArtifactsPage>> {
  return fetchApi<UnifiedArtifactsPage>(`/api/artifacts${buildQs(query)}`)
}

export interface MagpieArtifactTypeInfo {
  id: string
  name: string
  description: string
  icon: string
  kind?: string
  capabilities?: Record<string, unknown>
  designNotes?: string
}

/** Magpie 模板类型目录 + 使用指南 — GET /api/artifacts/magpie/types。 */
export async function getMagpieArtifactTypes(
  type?: string,
): Promise<ApiResult<{ types: MagpieArtifactTypeInfo[]; guide: string }>> {
  return fetchApi<{ types: MagpieArtifactTypeInfo[]; guide: string }>(
    `/api/artifacts/magpie/types${type ? buildQs({ type }) : ''}`,
  )
}

export interface MagpieArtifactMetaPatch {
  id: string
  title?: string
  description?: string
  folder?: string
  pinned?: boolean
  archived?: boolean
  icon?: string
}

/** 更新当前用户 Magpie 产物元信息（改名/移动/置顶/归档）— POST /api/artifacts/magpie/meta。 */
export async function updateMagpieArtifactMeta(
  input: MagpieArtifactMetaPatch,
): Promise<ApiResult<{ item: Record<string, unknown> }>> {
  return fetchApi<{ item: Record<string, unknown> }>('/api/artifacts/magpie/meta', {
    method: 'POST',
    body: JSON.stringify(input),
  })
}

/** 复制当前用户的 Magpie 产物 — POST /api/artifacts/magpie/duplicate。 */
export async function duplicateMagpieArtifact(
  id: string,
): Promise<ApiResult<{ id: string; title: string; url: string }>> {
  return fetchApi<{ id: string; title: string; url: string }>('/api/artifacts/magpie/duplicate', {
    method: 'POST',
    body: JSON.stringify({ id }),
  })
}

/** 清理当前用户 Magpie 产物的数据库文档或上传资产（需 confirm:true 二次确认）。 */
export async function clearMagpieArtifactStorage(
  id: string,
  what: 'db' | 'assets',
): Promise<ApiResult<{ cleared: number; stats: Record<string, number> }>> {
  return fetchApi<{ cleared: number; stats: Record<string, number> }>(
    '/api/artifacts/magpie/clear',
    {
      method: 'POST',
      body: JSON.stringify({ id, what, confirm: true }),
    },
  )
}

/** 用内置模板新建当前用户的 Magpie 产物 — POST /api/artifacts/magpie/new。 */
export async function createMagpieArtifactFromType(input: {
  type: string
  title?: string
  description?: string
}): Promise<ApiResult<{ id: string; title: string; version: number; url: string }>> {
  return fetchApi<{ id: string; title: string; version: number; url: string }>(
    '/api/artifacts/magpie/new',
    {
      method: 'POST',
      body: JSON.stringify(input),
    },
  )
}

/** 导入分享制品到当前用户 — POST /api/artifacts/magpie/import。 */
export async function importSharedMagpieArtifact(input: {
  url: string
  invite?: string
}): Promise<
  ApiResult<{ imported: true; id: string; title: string; version: number; url: string }>
> {
  return fetchApi<{ imported: true; id: string; title: string; version: number; url: string }>(
    '/api/artifacts/magpie/import',
    {
      method: 'POST',
      body: JSON.stringify(input),
    },
  )
}

export interface MagpieShareState {
  id: string
  url?: string
  version?: number
  comments?: boolean
  [key: string]: unknown
}

/** 分享 / 取消分享 / 访问设置 — POST /api/artifacts/magpie/share。 */
export async function shareMagpieArtifact(input: {
  id: string
  action?: 'share' | 'unshare' | 'access' | 'get' | 'set' | 'set_access' | 'invite' | 'revoke'
  comments?: boolean
  [key: string]: unknown
}): Promise<ApiResult<MagpieShareState>> {
  return fetchApi<MagpieShareState>('/api/artifacts/magpie/share', {
    method: 'POST',
    body: JSON.stringify(input),
  })
}

/** 读取当前用户 Magpie 产物分享访问状态 — GET /api/artifacts/magpie/share-access?id=。 */
export async function getMagpieArtifactShareAccess(
  id: string,
): Promise<ApiResult<MagpieShareState>> {
  return fetchApi<MagpieShareState>(`/api/artifacts/magpie/share-access${buildQs({ id })}`)
}
