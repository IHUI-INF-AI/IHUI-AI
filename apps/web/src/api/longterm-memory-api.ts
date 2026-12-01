// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import {
  LONGTERM_MEMORY_TYPES,
  LONGTERM_MEMORY_TYPE_LABELS,
  listLongTermMemories,
  createLongTermMemory,
  deleteLongTermMemory,
  markLongTermMemoryImportant,
  extractLongTermMemories,
} from '@ihui/api-client'
import type {
  LongTermMemoryEntry,
  LongTermMemoryListResult,
  CreateLongTermMemoryPayload,
  ExtractLongTermMemoryResult,
} from '@ihui/api-client'

/**
 * 长期记忆管理(Web 端薄适配层,2026-12-02 改)。
 *
 * 实现已收口到 `@ihui/api-client` 的 `endpoints/longterm-memory.ts` —— 此前五个调用
 * 只存在于本文件,移动端与小程序够不到 `/api/longterm-memory/*`,于是"自动抽取在跑、
 * 用户只能在 web 看和管"。现在三端共用同一份实现,本文件只做**名字兼容**:
 * 页面沿用的 `fetchMemoryEntries` / `createMemoryEntry` / `deleteMemoryEntry` /
 * `markMemoryImportant` / `extractMemoryFromMessages` 在这里一一转发,
 * 页面代码零改动。
 *
 * 服务端契约见 `apps/ai-service/app/routers/agent_memory.py`(prefix="/longterm-memory",
 * main.py 以 prefix="/api" 挂载 → /api/longterm-memory/*)。
 */

export type { LongTermMemoryEntry, LongTermMemoryListResult }
export type MemoryType = (typeof LONGTERM_MEMORY_TYPES)[number]
export type CreateMemoryPayload = CreateLongTermMemoryPayload
export type ExtractMemoryResult = ExtractLongTermMemoryResult

export const MEMORY_TYPES = LONGTERM_MEMORY_TYPES
export const MEMORY_TYPE_LABELS = LONGTERM_MEMORY_TYPE_LABELS

/** 拉取当前用户记忆列表(支持 type / importance_min 过滤)。失败抛错。 */
export const fetchMemoryEntries = listLongTermMemories

/** 新增一条记忆。失败抛错。 */
export const createMemoryEntry = createLongTermMemory

/** 删除一条记忆。失败抛错。 */
export const deleteMemoryEntry = deleteLongTermMemory

/** 提升一条记忆的重要度(+1, 封顶 5)。返回更新后的条目。 */
export const markMemoryImportant = markLongTermMemoryImportant

/** 从会话消息抽取并批量导入长期记忆。返回 imported 计数。 */
export const extractMemoryFromMessages = extractLongTermMemories
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
