// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 统一记忆读写端点(2026-10-21 立,G-924 收口:
 * apps/cli 记忆模块两处直连后端改走 api-client)。
 *
 * 对齐 apps/api /api/memory 路由(P0-3 三端记忆同步中枢):
 *  - listMemories  GET  /api/memory?scope=&sessionId=&projectKey=  查询当前用户记忆
 *  - createMemory  POST /api/memory                                写入一条记忆(后端生成 id/时间)
 *
 * 传输统一走 fetchApi(令牌 / CSRF / 超时 / 重试 / 包络校验由本包统一托管)。
 * 本端点只负责契约形状与防御性解包;SSRF 信任(127.0.0.1 自托管)由调用方
 * UnifiedMemoryClient 在调用前用 assertSafeFetchUrl 守门(信任态是其实例态)。
 */

import { fetchApi } from '../client.js'
import type { ApiResult, MemoryEntry as UnifiedMemoryEntry, MemoryScope } from '@ihui/types'

/**
 * 早期记忆库单条记录的对外类型（2026-12-13 补导出）。
 *
 * 总管记忆面板一直按 `import type { MemoryEntry } from '@ihui/api-client'` 引用它，
 * 但本端点只 import 了 `@ihui/types` 的别名、没再导出 —— 面板侧长期是
 * “导出不存在”的类型错误。这里补一个同义导出，两个名字指向同一份形状。
 */
export type MemoryEntry = UnifiedMemoryEntry

/** 列表查询参数(apiBaseUrl 由调用方注入,沿用 UnifiedMemoryClient 的本地自托管基址) */
export interface ListMemoriesParams {
  apiBaseUrl: string
  userId: string
  scope?: MemoryScope
  sessionId?: string
  projectKey?: string
}

/** 创建入参(扁平,与后端 createEntrySchema 对齐) */
export interface CreateMemoryInput {
  apiBaseUrl: string
  userId: string
  entry: Omit<UnifiedMemoryEntry, 'id' | 'createdAt' | 'updatedAt'>
}

/** 从 fetchApi 解出的 data 中防御性提取 entries 数组(兼容 {entries} / {data:{entries}} / 裸数组 / 整段包络) */
function unwrapEntries(raw: unknown): UnifiedMemoryEntry[] {
  if (raw === null || raw === undefined || typeof raw !== 'object') return []
  const o = raw as Record<string, unknown>
  if (Array.isArray(o.entries)) return o.entries as UnifiedMemoryEntry[]
  if (o.data !== null && o.data !== undefined && typeof o.data === 'object') {
    const inner = o.data as Record<string, unknown>
    if (Array.isArray(inner.entries)) return inner.entries as UnifiedMemoryEntry[]
  }
  if (Array.isArray(raw)) return raw as UnifiedMemoryEntry[]
  return []
}

/** 从 fetchApi 解出的 data 中防御性提取单条 entry(兼容 {id} / {data:{id}} / 整段包络) */
function unwrapEntry(raw: unknown): UnifiedMemoryEntry | null {
  if (raw === null || raw === undefined || typeof raw !== 'object') return null
  const o = raw as Record<string, unknown>
  if (typeof o.id === 'string') return o as unknown as UnifiedMemoryEntry
  if (o.data !== null && o.data !== undefined && typeof o.data === 'object') {
    const inner = o.data as Record<string, unknown>
    if (typeof inner.id === 'string') return inner as unknown as UnifiedMemoryEntry
  }
  return null
}

/** 列出统一记忆(聚合全部域或按 scope 过滤)。 */
export async function listMemories(
  params: ListMemoriesParams,
): Promise<ApiResult<UnifiedMemoryEntry[]>> {
  const qs = new URLSearchParams({ userId: params.userId })
  if (params.scope) qs.set('scope', params.scope)
  if (params.sessionId) qs.set('sessionId', params.sessionId)
  if (params.projectKey) qs.set('projectKey', params.projectKey)
  const url = `${params.apiBaseUrl}/api/memory?${qs.toString()}`
  const res = await fetchApi<unknown>(url)
  if (!res.success) {
    return { success: false, error: res.error, status: res.status, errorCode: res.errorCode }
  }
  return { success: true, data: unwrapEntries(res.data) }
}

/** 写入一条统一记忆(后端生成 id / createdAt / updatedAt)。 */
export async function createMemory(
  input: CreateMemoryInput,
): Promise<ApiResult<UnifiedMemoryEntry>> {
  const url = `${input.apiBaseUrl}/api/memory`
  const res = await fetchApi<unknown>(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({ userId: input.userId, entry: input.entry }),
  })
  if (!res.success) {
    return { success: false, error: res.error, status: res.status, errorCode: res.errorCode }
  }
  const entry = unwrapEntry(res.data)
  if (!entry) return { success: false, error: '记忆写入响应缺失条目' }
  return { success: true, data: entry }
}

/** 端内相对路径查询参数(基址由 fetchApi 全局配置托管) */
export type MemoryQuery = Record<string, string | number | boolean | undefined | null>

/** 列出统一记忆 — GET /api/memory */
export async function listMemoryEntries<T = { entries: UnifiedMemoryEntry[] }>(
  params: MemoryQuery = {},
): Promise<ApiResult<T>> {
  return fetchApi<T>('/api/memory', { params })
}

/** 写入统一记忆 — POST /api/memory */
export async function createMemoryEntry<T = { entry: UnifiedMemoryEntry }>(
  body: object,
): Promise<ApiResult<T>> {
  return fetchApi<T>('/api/memory', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })
}

/** 单条记忆 — GET /api/memory/:id */
export async function getMemoryEntry<T = unknown>(
  id: string,
  params: MemoryQuery = {},
): Promise<ApiResult<T>> {
  return fetchApi<T>(`/api/memory/${encodeURIComponent(id)}`, { params })
}

/** 删除记忆 — DELETE /api/memory/:id */
export async function deleteMemoryEntry<T = unknown>(
  id: string,
  params: MemoryQuery = {},
): Promise<ApiResult<T>> {
  return fetchApi<T>(`/api/memory/${encodeURIComponent(id)}`, { method: 'DELETE', params })
}

/** 记忆状态 — GET /api/memory/status */
export async function getMemoryStatus<T = unknown>(
  params: MemoryQuery = {},
): Promise<ApiResult<T>> {
  return fetchApi<T>('/api/memory/status', { params })
}

/** 记忆图谱 — GET /api/memory/graph */
export async function getMemoryGraph<T = unknown>(params: MemoryQuery = {}): Promise<ApiResult<T>> {
  return fetchApi<T>('/api/memory/graph', { params })
}

/** 引擎记忆层标识（与后端 /memory/layers 的 layer 白名单一一对应）。 */
export type MemoryLayerKey = 'semantic' | 'episodic' | 'procedural' | 'user'

/** 记忆来源定性（2026-12-13）：真对话 / 评测自检 / 不可考，三档不许混。 */
export type MemorySourceKind = 'conversation' | 'internal' | 'unknown'

export interface MemorySource {
  kind: MemorySourceKind
  /** kind=conversation 时可拿来回看那次对话 */
  conversationId?: string
  /** 那次对话的标题；会话在但标题为空时缺省 */
  title?: string
}

export interface MemoryLayerItem {
  id: string
  /** 展示文本（语义层=内容、情景层=摘要优先、程序层=模式） */
  text: string
  /** 0-1 之间的重要度 */
  importance?: number
  createdAt?: string
  lastAccessedAt?: string
  /** 后端判定为"模型没提炼出内容也落了库"的空话 */
  noise?: boolean
  /** 这条记忆是从哪来的：真对话 / 评测自检 / 不可考 */
  source?: MemorySource
  toolName?: string | null
  successCount?: number
  failureCount?: number
  memoryType?: string
}

export interface MemoryLayerGroup {
  key: MemoryLayerKey
  label: string
  hint: string
  /** 该层总数（不受 limit 截断） */
  total: number
  items: MemoryLayerItem[]
}

export interface MemoryLayersPayload {
  total: number
  noiseCount: number
  /** 其中来自评测/自检（不是用户真说过的话）的条数；全量口径 */
  internalSourceCount?: number
  layers: MemoryLayerGroup[]
}

/**
 * 引擎真实记忆层 — GET /api/memory/layers（2026-12-13 立）。
 *
 * 与 listMemoryEntries 的区别：那条读 Redis MemoryEntry（总管对话从不写，恒空），
 * 这条读引擎真正在写的 agent_memory_semantic / episodic / procedural 与 user_memories。
 */
export async function getMemoryLayers<T = MemoryLayersPayload>(
  params: MemoryQuery = {},
): Promise<ApiResult<T>> {
  return fetchApi<T>('/api/memory/layers', { params })
}

/** 改写某层某条引擎记忆 — PATCH /api/memory/layers/:layer/:id */
export async function updateMemoryLayerItem<
  T = { id: string; layer: string; text: string; noise: boolean },
>(layer: MemoryLayerKey, id: string, text: string): Promise<ApiResult<T>> {
  return fetchApi<T>(`/api/memory/layers/${encodeURIComponent(layer)}/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    body: JSON.stringify({ text }),
  })
}

/** 删除某层某条引擎记忆 — DELETE /api/memory/layers/:layer/:id */
export async function deleteMemoryLayerItem<T = { id: string; layer: string }>(
  layer: MemoryLayerKey,
  id: string,
): Promise<ApiResult<T>> {
  return fetchApi<T>(`/api/memory/layers/${encodeURIComponent(layer)}/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  })
}

/**
 * 清掉评测/自检写进来的记忆 — POST /api/memory/layers/purge-internal（2026-12-13 立）。
 *
 * 只删来源命中"内部会话前缀"的条目（task-suite-* 等），不碰真对话。必须显式 confirm。
 */
export async function purgeInternalMemories<T = { removed: number }>(): Promise<ApiResult<T>> {
  return fetchApi<T>('/api/memory/layers/purge-internal', {
    method: 'POST',
    body: JSON.stringify({ confirm: true }),
  })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
