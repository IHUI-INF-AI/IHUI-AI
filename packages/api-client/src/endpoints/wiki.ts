// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 知识库 Wiki API 客户端（对应 apps/api /api/wiki 路由）。
 * 两端（Web / RN）共用，禁止各自 fetch。
 */

import { fetchApi } from '../client.js'

export type WikiVisibility = 'private' | 'public'
export type WikiPageVisibility = 'inherit' | 'private' | 'public'

export interface WikiSpaceDTO {
  id: string
  name: string
  description: string | null
  ownerId: string | null
  visibility: WikiVisibility
  createdAt: string
  updatedAt: string
}

export interface WikiPageSummaryDTO {
  id: string
  parentId: string | null
  title: string
  sortOrder: number
  createdAt: string
  updatedAt: string
}

export interface WikiPageDTO extends WikiPageSummaryDTO {
  spaceId: string
  content: string
  visibility: WikiPageVisibility
  createdBy: string | null
  updatedBy: string | null
  deletedAt: string | null
}

export interface WikiTreeNode {
  id: string
  parentId: string | null
  title: string
  sortOrder: number
  children: WikiTreeNode[]
}

export interface WikiSpacePagesResult {
  space: WikiSpaceDTO
  pages: WikiPageSummaryDTO[]
  tree: WikiTreeNode[]
}

export interface WikiTrashItem {
  id: string
  parentId: string | null
  title: string
  deletedAt: string | null
}

export interface WikiSpaceOverviewDTO {
  pageCount: number
  rootCount: number
  maxDepth: number
  totalChars: number
}

export const WIKI_HOME_TEMPLATE_KEYS = ['blank', 'team', 'project'] as const
export type WikiHomeTemplateKey = (typeof WIKI_HOME_TEMPLATE_KEYS)[number]

export interface CreateWikiSpaceInput {
  name: string
  description?: string
  visibility?: WikiVisibility
  template?: WikiHomeTemplateKey
}

export interface UpdateWikiSpaceInput {
  name?: string
  description?: string | null
  visibility?: WikiVisibility
}

export interface CreateWikiPageInput {
  title: string
  parentId?: string | null
  content?: string
}

export interface UpdateWikiPageInput {
  title?: string
  content?: string
  parentId?: string | null
  visibility?: WikiPageVisibility
}

export interface MoveWikiPageInput {
  parentId?: string | null
  sortOrder?: number
}

export interface CopyWikiPageInput {
  parentId?: string | null
}

export interface CopyWikiPageResult {
  page: WikiPageDTO
  copied: number
}

export async function listWikiSpaces(): Promise<WikiSpaceDTO[]> {
  const res = await fetchApi<{ spaces: WikiSpaceDTO[] }>('/api/wiki/spaces')
  if (!res.success) throw new Error(res.error || '加载知识库失败')
  return res.data?.spaces ?? []
}

export async function createWikiSpace(input: CreateWikiSpaceInput): Promise<WikiSpaceDTO> {
  const res = await fetchApi<{ space: WikiSpaceDTO }>('/api/wiki/spaces', {
    method: 'POST',
    body: JSON.stringify(input),
  })
  if (!res.success) throw new Error(res.error || '创建知识库失败')
  return res.data.space
}

export async function updateWikiSpace(
  spaceId: string,
  patch: UpdateWikiSpaceInput,
): Promise<WikiSpaceDTO> {
  const res = await fetchApi<{ space: WikiSpaceDTO }>(
    `/api/wiki/spaces/${encodeURIComponent(spaceId)}`,
    { method: 'PATCH', body: JSON.stringify(patch) },
  )
  if (!res.success) throw new Error(res.error || '更新知识库失败')
  return res.data.space
}

export async function deleteWikiSpace(spaceId: string): Promise<void> {
  const res = await fetchApi<{ deleted: boolean }>(
    `/api/wiki/spaces/${encodeURIComponent(spaceId)}`,
    { method: 'DELETE' },
  )
  if (!res.success) throw new Error(res.error || '删除知识库失败')
}

export async function listWikiPages(spaceId: string): Promise<WikiSpacePagesResult> {
  const res = await fetchApi<WikiSpacePagesResult>(
    `/api/wiki/spaces/${encodeURIComponent(spaceId)}/pages`,
  )
  if (!res.success) throw new Error(res.error || '加载页面列表失败')
  return res.data
}

export async function createWikiPage(
  spaceId: string,
  input: CreateWikiPageInput,
): Promise<WikiPageDTO> {
  const res = await fetchApi<{ page: WikiPageDTO }>(
    `/api/wiki/spaces/${encodeURIComponent(spaceId)}/pages`,
    { method: 'POST', body: JSON.stringify(input) },
  )
  if (!res.success) throw new Error(res.error || '创建页面失败')
  return res.data.page
}

export async function getWikiPage(
  pageId: string,
): Promise<{ page: WikiPageDTO; space: WikiSpaceDTO }> {
  const res = await fetchApi<{ page: WikiPageDTO; space: WikiSpaceDTO }>(
    `/api/wiki/pages/${encodeURIComponent(pageId)}`,
  )
  if (!res.success) throw new Error(res.error || '加载页面失败')
  return res.data
}

export async function updateWikiPage(
  pageId: string,
  patch: UpdateWikiPageInput,
): Promise<WikiPageDTO> {
  const res = await fetchApi<{ page: WikiPageDTO }>(
    `/api/wiki/pages/${encodeURIComponent(pageId)}`,
    { method: 'PUT', body: JSON.stringify(patch) },
  )
  if (!res.success) throw new Error(res.error || '保存页面失败')
  return res.data.page
}

export async function deleteWikiPage(pageId: string): Promise<void> {
  const res = await fetchApi<{ deleted: number }>(`/api/wiki/pages/${encodeURIComponent(pageId)}`, {
    method: 'DELETE',
  })
  if (!res.success) throw new Error(res.error || '删除页面失败')
}

export async function moveWikiPage(pageId: string, input: MoveWikiPageInput): Promise<void> {
  const res = await fetchApi<{ moved: boolean }>(
    `/api/wiki/pages/${encodeURIComponent(pageId)}/move`,
    { method: 'POST', body: JSON.stringify(input) },
  )
  if (!res.success) throw new Error(res.error || '移动页面失败')
}

/** 复制页面（含子页面），副本追加到目标同级末尾，默认放在原页面的同级位置。 */
export async function copyWikiPage(
  pageId: string,
  input: CopyWikiPageInput = {},
): Promise<CopyWikiPageResult> {
  const res = await fetchApi<CopyWikiPageResult>(
    `/api/wiki/pages/${encodeURIComponent(pageId)}/copy`,
    { method: 'POST', body: JSON.stringify(input) },
  )
  if (!res.success) throw new Error(res.error || '复制页面失败')
  return res.data
}

export async function getWikiSpaceOverview(spaceId: string): Promise<WikiSpaceOverviewDTO> {
  const res = await fetchApi<{ overview: WikiSpaceOverviewDTO }>(
    `/api/wiki/spaces/${encodeURIComponent(spaceId)}/overview`,
  )
  if (!res.success) throw new Error(res.error || '加载数据概览失败')
  return res.data.overview
}

export async function listWikiTrash(spaceId: string): Promise<WikiTrashItem[]> {
  const res = await fetchApi<{ pages: WikiTrashItem[] }>(
    `/api/wiki/spaces/${encodeURIComponent(spaceId)}/trash`,
  )
  if (!res.success) throw new Error(res.error || '加载回收站失败')
  return res.data?.pages ?? []
}

export async function emptyWikiTrash(spaceId: string): Promise<number> {
  const res = await fetchApi<{ deleted: number }>(
    `/api/wiki/spaces/${encodeURIComponent(spaceId)}/trash`,
    { method: 'DELETE' },
  )
  if (!res.success) throw new Error(res.error || '清空回收站失败')
  return res.data?.deleted ?? 0
}

export async function restoreWikiPage(pageId: string): Promise<WikiPageDTO> {
  const res = await fetchApi<{ page: WikiPageDTO }>(
    `/api/wiki/pages/${encodeURIComponent(pageId)}/restore`,
    { method: 'POST', body: JSON.stringify({}) },
  )
  if (!res.success) throw new Error(res.error || '恢复页面失败')
  return res.data.page
}

export interface WikiPageVersionSummaryDTO {
  id: string
  pageId: string
  title: string
  editedBy: string | null
  createdAt: string
}

export interface WikiPageVersionDTO extends WikiPageVersionSummaryDTO {
  spaceId: string
  content: string
}

export async function listWikiPageVersions(pageId: string): Promise<WikiPageVersionSummaryDTO[]> {
  const res = await fetchApi<{ versions: WikiPageVersionSummaryDTO[] }>(
    `/api/wiki/pages/${encodeURIComponent(pageId)}/versions`,
  )
  if (!res.success) throw new Error(res.error || '加载历史版本失败')
  return res.data?.versions ?? []
}

export async function getWikiPageVersion(
  pageId: string,
  versionId: string,
): Promise<WikiPageVersionDTO> {
  const res = await fetchApi<{ version: WikiPageVersionDTO }>(
    `/api/wiki/pages/${encodeURIComponent(pageId)}/versions/${encodeURIComponent(versionId)}`,
  )
  if (!res.success) throw new Error(res.error || '加载历史版本失败')
  return res.data.version
}

export async function restoreWikiPageVersion(
  pageId: string,
  versionId: string,
): Promise<WikiPageDTO> {
  const res = await fetchApi<{ page: WikiPageDTO }>(
    `/api/wiki/pages/${encodeURIComponent(pageId)}/versions/${encodeURIComponent(versionId)}/restore`,
    { method: 'POST', body: JSON.stringify({}) },
  )
  if (!res.success) throw new Error(res.error || '回滚历史版本失败')
  return res.data.page
}
