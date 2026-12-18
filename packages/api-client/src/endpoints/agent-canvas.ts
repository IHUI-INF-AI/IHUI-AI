// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 无限画布持久化端点(RN 与 Web 共用后端 /api/agent-canvas/projects)。
 * 字段与 @ihui/shared/canvas 的 CanvasProject* 结构对齐,供 CanvasSyncAdapter 直接复用。
 */

import type { ApiResult } from '@ihui/types'
import { fetchApi } from '../client.js'

export interface CanvasNodeDto {
  id: string
  type: string
  title: string
  x: number
  y: number
  width: number
  height: number
  z: number
  data: Record<string, unknown>
  createdAt?: string
  updatedAt?: string
}

export interface CanvasEdgeDto {
  id: string
  source: string
  target: string
  sourcePort?: string
  targetPort?: string
  createdAt?: string
}

export interface CanvasViewportDto {
  x: number
  y: number
  zoom: number
}

export interface CanvasDocumentDto {
  schemaVersion: 1
  title: string
  nodes: CanvasNodeDto[]
  edges: CanvasEdgeDto[]
  viewport: CanvasViewportDto
}

export interface CanvasProjectSummaryDto {
  id: string
  title: string
  nodeCount: number
  edgeCount: number
  version: number
  createdAt: string
  updatedAt: string
}

export interface CanvasProjectRecordDto extends CanvasDocumentDto {
  id: string
  version: number
  createdAt: string
  updatedAt: string
}

export interface CanvasProjectCreateDto {
  title?: string
  document: CanvasDocumentDto
}

export interface CanvasProjectSaveDto {
  title?: string
  document: CanvasDocumentDto
  baseVersion?: number
}

type FailureLike = { error: string; status?: number }

function canvasError(res: FailureLike, fallback: string): Error & { status?: number } {
  const err = new Error(res.error || fallback) as Error & { status?: number }
  if (typeof res.status === 'number') err.status = res.status
  return err
}

function unwrap<T>(result: ApiResult<T>, fallback: string): T {
  if (!result.success) throw canvasError(result, fallback)
  return result.data
}

/** GET /api/agent-canvas/projects */
export async function listCanvasProjects(): Promise<CanvasProjectSummaryDto[]> {
  const data = unwrap(
    await fetchApi<{ projects: CanvasProjectSummaryDto[] }>('/api/agent-canvas/projects'),
    '加载画布列表失败',
  )
  return Array.isArray(data.projects) ? data.projects : []
}

/** POST /api/agent-canvas/projects */
export async function createCanvasProject(
  input: CanvasProjectCreateDto,
): Promise<CanvasProjectRecordDto> {
  const data = unwrap(
    await fetchApi<{ project: CanvasProjectRecordDto }>('/agent-canvas/projects', {
      method: 'POST',
      body: JSON.stringify(input),
    }),
    '创建画布失败',
  )
  return data.project
}

/** GET /api/agent-canvas/projects/:id */
export async function getCanvasProject(id: string): Promise<CanvasProjectRecordDto> {
  const data = unwrap(
    await fetchApi<{ project: CanvasProjectRecordDto }>(
      `/api/agent-canvas/projects/${encodeURIComponent(id)}`,
    ),
    '打开画布失败',
  )
  return data.project
}

/** PUT /api/agent-canvas/projects/:id(冲突时 status = 409) */
export async function saveCanvasProject(
  id: string,
  input: CanvasProjectSaveDto,
): Promise<CanvasProjectRecordDto> {
  const data = unwrap(
    await fetchApi<{ project: CanvasProjectRecordDto }>(
      `/agent-canvas/projects/${encodeURIComponent(id)}`,
      { method: 'PUT', body: JSON.stringify(input) },
    ),
    '保存画布失败',
  )
  return data.project
}

/** DELETE /api/agent-canvas/projects/:id */
export async function deleteCanvasProject(id: string): Promise<void> {
  unwrap(
    await fetchApi<{ deleted: boolean }>(`/agent-canvas/projects/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    }),
    '删除画布失败',
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
