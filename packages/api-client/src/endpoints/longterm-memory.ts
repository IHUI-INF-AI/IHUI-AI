// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 长期记忆端点(2026-12-02 立,端间数据一致性第一刀)。
 *
 * 立因:`/api/longterm-memory/*` 是自动记忆抽取的落库面(ai-service 的
 * `agent_memory.py`,prefix="/longterm-memory"),此前**只有 web 有客户端**
 * (`apps/web/src/api/longterm-memory-api.ts`),移动端与小程序完全够不到 ——
 * 自动抽取在跑、用户却只能在 web 看和管,这正是"端间同一份数据不一致"的
 * 一个具体形态。这里把五个调用收进 api-client 单一源,三端共用同一份契约。
 *
 * 服务端契约(apps/ai-service/app/routers/agent_memory.py):
 *  - GET    /api/longterm-memory/entries                      列表(type/importance_min/分页)
 *  - POST   /api/longterm-memory/entries                      手动新增
 *  - DELETE /api/longterm-memory/entries/{id}                 删除本用户一条
 *  - POST   /api/longterm-memory/entries/{id}/important       提升重要度(+1,封顶 5)
 *  - POST   /api/longterm-memory/extract                      从会话消息抽取并批量导入
 *
 * 传输统一走 fetchApi(令牌 / CSRF / 超时 / 重试 / 包络校验由本包托管)。
 * 失败语义沿用原 web 封装:**抛错**(调用方直接 catch 后显示提示),不返回 result 对象。
 */

import { fetchApi } from '../client.js'

/** 合法记忆类型(与后端 MEMORY_TYPES 逐字对齐) */
export const LONGTERM_MEMORY_TYPES = [
  'user_preference',
  'project_convention',
  'lesson_learned',
  'resolved_issue',
  'goal',
] as const

export type LongTermMemoryType = (typeof LONGTERM_MEMORY_TYPES)[number]

/** 类型 → 中文标签(与后端 TYPE_LABELS 对齐) */
export const LONGTERM_MEMORY_TYPE_LABELS: Record<string, string> = {
  user_preference: '用户偏好',
  project_convention: '项目约定',
  lesson_learned: '踩坑教训',
  resolved_issue: '已解决问题',
  goal: '用户目标',
}

/** 单条长期记忆条目(与后端 LongTermMemory 字段对齐) */
export interface LongTermMemoryEntry {
  memory_id: string
  type: string
  content: string
  source_session_id: string
  keywords: string[]
  tags: string[]
  user_id: string
  importance: number
  created_at: string
  updated_at: string
  last_accessed_at: string
  access_count: number
}

/** GET /api/longterm-memory/entries 响应 data */
export interface LongTermMemoryListResult {
  total: number
  page: number
  page_size: number
  items: LongTermMemoryEntry[]
}

/** POST /api/longterm-memory/entries 请求体 */
export interface CreateLongTermMemoryPayload {
  type?: string
  content: string
  keywords?: string[]
  tags?: string[]
}

/** POST /api/longterm-memory/extract 响应 data */
export interface ExtractLongTermMemoryResult {
  imported: number
  candidates: Array<Record<string, unknown>>
  stats: { added: number; merged: number; skipped: number; total: number }
}

/**
 * 拉取当前用户长期记忆列表。
 * @param type 记忆类型过滤(空串 = 不过滤)
 * @param importanceMin 最低重要度(0 = 不过滤)
 */
export async function listLongTermMemories(
  type = '',
  importanceMin = 0,
): Promise<LongTermMemoryListResult> {
  const qs = new URLSearchParams()
  if (type) qs.set('type', type)
  if (importanceMin > 0) qs.set('importance_min', String(importanceMin))
  qs.set('page', '1')
  qs.set('page_size', '100')
  const r = await fetchApi<LongTermMemoryListResult>(
    `/api/longterm-memory/entries?${qs.toString()}`,
  )
  if (!r.success) throw new Error(r.error || '加载长期记忆失败')
  return r.data
}

/** 新增一条长期记忆。 */
export async function createLongTermMemory(
  payload: CreateLongTermMemoryPayload,
): Promise<{ memory_id: string; entry: LongTermMemoryEntry }> {
  const r = await fetchApi<{ memory_id: string; entry: LongTermMemoryEntry }>(
    '/api/longterm-memory/entries',
    { method: 'POST', body: JSON.stringify(payload) },
  )
  if (!r.success) throw new Error(r.error || '新增记忆失败')
  return r.data
}

/** 删除一条长期记忆。 */
export async function deleteLongTermMemory(memoryId: string): Promise<void> {
  const r = await fetchApi<{ deleted: string }>(
    `/api/longterm-memory/entries/${encodeURIComponent(memoryId)}`,
    { method: 'DELETE' },
  )
  if (!r.success) throw new Error(r.error || '删除记忆失败')
}

/** 提升一条记忆的重要度(+1,封顶 5),返回更新后的条目。 */
export async function markLongTermMemoryImportant(
  memoryId: string,
): Promise<LongTermMemoryEntry> {
  const r = await fetchApi<LongTermMemoryEntry>(
    `/api/longterm-memory/entries/${encodeURIComponent(memoryId)}/important`,
    { method: 'POST' },
  )
  if (!r.success) throw new Error(r.error || '提升重要度失败')
  return r.data
}

/** 从会话消息抽取并批量导入长期记忆,返回导入统计。 */
export async function extractLongTermMemories(
  messages: Array<{ role: string; content: string }>,
): Promise<ExtractLongTermMemoryResult> {
  const r = await fetchApi<ExtractLongTermMemoryResult>('/api/longterm-memory/extract', {
    method: 'POST',
    body: JSON.stringify({ messages }),
  })
  if (!r.success) throw new Error(r.error || '归纳本会话失败')
  return r.data
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
