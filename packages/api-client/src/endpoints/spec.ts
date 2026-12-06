// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 规范(Spec)生成器端点(2026-09-05 新增,M3 web→mobile 对齐)。
 *
 * 覆盖:
 * - 模板库(GET /spec/templates,ai-service 不可用时后端降级返回内置模板)
 * - 生成(POST /spec/generate,2026-12-06 起移动端原生接入,不再只做模板浏览)
 * - 历史/加载/对比/任务拆分/智能增强(2026-12-06 继续原生接入,均复用 Web 同一路由)
 * - 评审/代码生成/流水线/分支等写操作仍由完整工作台 WebView 承载
 *
 * 生成仍以服务端工作区路径为输入;移动端先用
 * `/api/workspace/agent/default-workspace` 取当前账号的默认工作区,
 * 用户也可手填服务端路径。请求体与 Web `useSpecHandlers` 完全同形。
 */

import type { ApiResult } from '@ihui/types'

import { fetchApi } from '../client.js'

/** 规格模板(对齐 @ihui/shared SpecTemplate,本地声明避免跨包依赖) */
export interface SpecTemplate {
  id: string
  name: string
  description: string
  sections: string[]
}

/** GET /api/spec/templates — 预置模板列表 */
export async function listSpecTemplates(): Promise<ApiResult<{ templates: SpecTemplate[] }>> {
  return fetchApi('/api/spec/templates')
}

export type SpecScopeType = 'file' | 'dir' | 'workspace'

export interface SpecGenerateInput {
  scope: { type: SpecScopeType; path?: string }
  workspacePath: string
  includeDependencies?: boolean
  languages?: string[]
}

export interface SpecScopeInput {
  scope: { type: SpecScopeType; path?: string }
  workspacePath: string
}

/** 与 apps/api spec-service 返回同形(统计字段名与 shared SpecGenerateResult 不同) */
export interface SpecGenerateOutput {
  spec: string
  sections: Array<{ title: string; content: string; level: number }>
  stats: { files: number; symbols: number; endpoints: number; schemas: number }
  durationMs: number
}

export interface SpecHistoryEntry {
  timestamp: string
  filePath: string
  summary: string
}

export interface SpecHistoryOutput {
  history: SpecHistoryEntry[]
}

export interface SpecLoadedVersion {
  spec: string
  filePath: string
}

export interface SpecDiffOutput {
  oldSpec: string
  newSpec: string
  diff: string
  addedLines: number
  removedLines: number
  changedFiles: string[]
}

export interface SpecSplitTask {
  title: string
  description: string
  priority: string
  estimated_complexity: string
}

export interface SpecSplitTasksOutput {
  tasks: SpecSplitTask[]
  fallback?: boolean
  error?: string
}

export interface SpecEnhanceOutput {
  spec: string
  enhancement: string
  filePath: string
  error?: string
  message?: string
}

/** GET 查询串:workspacePath + scopeType(+ scopePath) */
function specScopeQuery(input: SpecScopeInput): string {
  const params = new URLSearchParams({
    workspacePath: input.workspacePath,
    scopeType: input.scope.type,
  })
  const scopePath = input.scope.path?.trim()
  if (scopePath) params.set('scopePath', scopePath)
  return params.toString()
}

/** POST /api/spec/generate — 生成 spec 文档 */
export async function generateSpec(
  input: SpecGenerateInput,
): Promise<ApiResult<SpecGenerateOutput>> {
  return fetchApi<SpecGenerateOutput>('/api/spec/generate', {
    method: 'POST',
    body: JSON.stringify(input),
  })
}

/** GET /api/spec/history — 当前 scope 的历史版本列表 */
export async function listSpecHistory(
  input: SpecScopeInput,
): Promise<ApiResult<SpecHistoryOutput>> {
  return fetchApi<SpecHistoryOutput>(`/api/spec/history?${specScopeQuery(input)}`)
}

/** GET /api/spec/load — 加载指定历史版本('latest' 取最新) */
export async function loadSpecVersion(
  input: SpecScopeInput & { version: string },
): Promise<ApiResult<SpecLoadedVersion>> {
  const query = `${specScopeQuery(input)}&version=${encodeURIComponent(input.version)}`
  return fetchApi<SpecLoadedVersion>(`/api/spec/load?${query}`)
}

/** POST /api/spec/diff — 重新生成并与上次持久化版本对比 */
export async function diffSpec(input: SpecScopeInput): Promise<ApiResult<SpecDiffOutput>> {
  return fetchApi<SpecDiffOutput>('/api/spec/diff', {
    method: 'POST',
    body: JSON.stringify(input),
  })
}

/** POST /api/spec/split-tasks — 从 spec 章节拆分任务 */
export async function splitSpecTasks(
  input: SpecScopeInput,
): Promise<ApiResult<SpecSplitTasksOutput>> {
  return fetchApi<SpecSplitTasksOutput>('/api/spec/split-tasks', {
    method: 'POST',
    body: JSON.stringify(input),
  })
}

/** POST /api/spec/enhance — 对已持久化的 spec 追加 LLM 智能分析章节 */
export async function enhanceSpec(input: SpecScopeInput): Promise<ApiResult<SpecEnhanceOutput>> {
  return fetchApi<SpecEnhanceOutput>('/api/spec/enhance', {
    method: 'POST',
    body: JSON.stringify(input),
  })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
