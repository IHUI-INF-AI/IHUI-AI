// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * AI 相关 API
 * 合并迁移自旧架构：ai-bot-sites, ai-career, ai-chat-types, ai-community,
 * ai-education, ai-feed, ai-index, ai-models, ai-proxy, ai-team, ai-world,
 * aiChat, aiModelInfo, aigc
 */
import type { ApiResult } from '@ihui/types';

import { fetchApi, fetchWithAuthRefresh, normalizeUrlPublic } from '../client.js';

import { buildQs, type PageData } from '../utils.js';

// ===================== 类型定义 =====================

export interface AiModel {
  id: string
  name: string
  provider: string
  description?: string
  avatar?: string
  type?: string
  status?: number
  sort?: number
  [key: string]: unknown
}

export interface AiChatType {
  id: string
  name: string
  description?: string
  icon?: string
  sort?: number
  [key: string]: unknown
}

export interface AiWorldItem {
  id: string
  name: string
  description?: string
  cover?: string
  url?: string
  [key: string]: unknown
}

export interface AigcTask {
  taskId: string
  status: 'pending' | 'running' | 'succeeded' | 'failed'
  result?: unknown
  error?: string
  createdAt?: string
  updatedAt?: string
}

export interface PageQuery {
  page?: number
  pageSize?: number
  [key: string]: string | number | undefined | null
}

// ===================== ai-models =====================

/** 获取 AI 模型列表 */
export async function getAiModels(query: PageQuery = {}): Promise<ApiResult<PageData<AiModel>>> {
  return fetchApi<PageData<AiModel>>(`/api/ai/models${buildQs(query)}`)
}

/** 获取 AI 模型详情 */

/** 创建 AI 模型 */
export async function createAiModel(input: Partial<AiModel>): Promise<ApiResult<AiModel>> {
  return fetchApi<AiModel>('/api/ai/models', {
    method: 'POST',
    body: JSON.stringify(input),
  })
}

/** 更新 AI 模型 */

/** 删除 AI 模型 */

// ===================== aiModelInfo =====================

/** 获取 AI 模型信息列表 */

/** 获取 AI 模型信息详情 */

/** 创建 AI 模型信息 */

/** 更新 AI 模型信息 */

/** 删除 AI 模型信息 */

// ===================== ai-bot-sites =====================

/** 获取 AI 站点列表 */

/** 获取 AI 站点详情 */

/** 创建 AI 站点 */

/** 更新 AI 站点 */

/** 删除 AI 站点 */

// ===================== ai-career =====================

/** 获取 AI 职业列表 */

/** 获取 AI 职业详情 */

// ===================== ai-chat-types =====================

/** 获取 AI 聊天类型列表 */

/** 创建 AI 聊天类型 —— 2026-09-28 门 8 死调用清账:删除。
 * POST /api/ai/chat-types 后端从未注册(chat-types 面只有 GET 列表/改删,见 ai-modules-routes.ts),
 * 本仓零消费方;留一个必 404 的导出 = 假可用。恢复走 git 历史。 */

/** 更新/删除 AI 聊天类型 —— 2026-10-22 门 8 死调用清账:删除。
 * PUT/DELETE /api/ai/chat-types/:id 后端从未注册(ai-modules-routes.ts 只有 GET),本仓零消费方。
 * 恢复走 git 历史。 */

// ===================== ai-community =====================

/** 获取 AI 社区列表 */

/** 获取 AI 社区详情 —— 2026-10-22 门 8 死调用清账:删除。
 * GET /api/ai/community/:id 后端从未注册(ai-modules-routes.ts 只有列表 GET),本仓零消费方。
 * 恢复走 git 历史。 */

/** 创建 AI 社区帖子 —— 2026-09-28 门 8 死调用清账:删除(POST /api/ai/community 从未注册、零消费方)。 */

// ===================== ai-education =====================

// 2026-10-30 g35-s8 死端点簇清账:删除 getAiEducations —— GET /api/ai-education 两引擎零注册
// (在册近邻是 /api/ai-education/teacher-certification*),全仓零消费方。

/** 获取 AI 教育详情 */

// ===================== ai-feed =====================

/** 获取 AI Feed 列表 */

/** 获取 AI Feed 详情 */

// ===================== ai-index =====================

/** 获取 AI 首页数据 */

// ===================== ai-world =====================

/** 获取 AI 世界列表 */

/** 获取 AI 世界详情 */

// ===================== ai-team =====================

/** 获取 AI 团队列表 */

/** 获取 AI 团队详情 */

/** 创建 AI 团队 —— 2026-09-28 门 8 死调用清账:删除(POST /api/ai/team 从未注册、零消费方)。 */

/** 更新/删除 AI 团队 —— 2026-10-22 门 8 死调用清账:删除。
 * PUT/DELETE /api/ai/team/:id 后端从未注册(ai-modules-routes.ts 只有 GET),本仓零消费方。
 * 恢复走 git 历史。 */

// ===================== ai-proxy =====================

/** AI 代理请求（通用 POST*/

// ===================== aiChat =====================

/** 用户自定义模型(BYOK)配置条目(服务端不回传明文密钥,仅 mask 后字段) */
export interface AiUserModelConfig {
  id: string
  name: string
  vendor: string
  modelId: string
  enabled: boolean
  baseUrl?: string | null
  temperature?: number | null
  maxTokens?: number | null
  createdAt?: string
  updatedAt?: string
  [key: string]: unknown
}

/** 获取当前用户的 BYOK 模型配置列表(GET /api/ai/configs) */
export async function listAiUserModelConfigs(
  query: PageQuery = {},
): Promise<ApiResult<PageData<AiUserModelConfig>>> {
  return fetchApi<PageData<AiUserModelConfig>>(`/api/ai/configs${buildQs(query)}`)
}

/** 发AI 聊天消息 */
export async function sendAiChat(input: {
  message: string
  model?: string
  conversationId?: string
  [key: string]: unknown
}): Promise<ApiResult<unknown>> {
  return fetchApi<unknown>('/api/ai/chat', {
    method: 'POST',
    body: JSON.stringify(input),
  })
}

/** 获取 AI 聊天历史记录 */

/** 创建 AI 会话 */
export async function createAiConversation(input: {
  title?: string
  model?: string
  [key: string]: unknown
}): Promise<ApiResult<{ conversationId: string }>> {
  return fetchApi<{ conversationId: string }>('/api/ai/chat/conversations', {
    method: 'POST',
    body: JSON.stringify(input),
  })
}

/** 获取 AI 会话列表 */

/** 删除 AI 会话 */
export async function deleteAiConversation(
  conversationId: string,
): Promise<ApiResult<{ success: boolean }>> {
  return fetchApi<{ success: boolean }>(`/api/ai/chat/conversations/${conversationId}`, {
    method: 'DELETE',
  })
}

// ===================== aigc =====================

/** 创建 AIGC 任务 */
export async function createAigcTask(input: {
  type: string
  prompt: string
  model?: string
  params?: Record<string, unknown>
  [key: string]: unknown
}): Promise<ApiResult<AigcTask>> {
  return fetchApi<AigcTask>('/api/ai/aigc/records', {
    method: 'POST',
    body: JSON.stringify(input),
  })
}

/** 查询 AIGC 任务状*/
export async function getAigcTask(taskId: string): Promise<ApiResult<AigcTask>> {
  return fetchApi<AigcTask>(`/api/ai/aigc/records/${taskId}`)
}

/** 获取 AIGC 任务列表 */
export async function getAigcTasks(query: PageQuery = {}): Promise<ApiResult<PageData<AigcTask>>> {
  return fetchApi<PageData<AigcTask>>(`/api/ai/aigc/records${buildQs(query)}`)
}

/** 给已生成的 AIGC 作品写回封面（服务端只更新 output.coverUrl） */
export async function setAigcCover(
  taskId: string,
  coverUrl: string,
): Promise<ApiResult<AigcTask>> {
  return fetchApi<AigcTask>(`/api/ai/aigc/records/${encodeURIComponent(taskId)}/cover`, {
    method: 'PATCH',
    body: JSON.stringify({ coverUrl }),
  })
}

/** 取消 AIGC 任务 */
// 后端缺失

// ===================== ai-career-advice =====================

interface CareerAdviceInput {
  school: string
  classLevel: string
  scoreRange: string
  languageDifficulty: string
  scienceCharacteristics: string
  learningObstacle: string
  hobbies: string
  target: string
}

interface CareerAdviceResult {
  content: string
}

export async function getCareerAdvice(
  input: CareerAdviceInput,
): Promise<ApiResult<CareerAdviceResult>> {
  return fetchApi<CareerAdviceResult>('/api/ai/career-advice', {
    method: 'POST',
    body: JSON.stringify(input),
  })
}

// AI 生涯指导报告导出(PDF / Word / PPT)— 结构化报告,返回二进制文件流
// 复用 exportMyReport 同款鉴权模式(getToken + normalizeUrlPublic + credentials:include)
export type CareerReportFormat = 'pdf' | 'word' | 'ppt'

export async function exportCareerReport(
  input: CareerAdviceInput & { format: CareerReportFormat; content: string },
): Promise<Response> {
  // 2026-10-26:与 exportMyReport 同一条腿同一种病(401 只显示"导出失败")。
  // 走包内唯一裸 fetch 出口:补凭据 + 401 续期后重放一次。
  return fetchWithAuthRefresh(normalizeUrlPublic('/api/ai/career-advice/export'), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(input),
    credentials: 'include',
  })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠