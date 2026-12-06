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
 * - 影响分析/补丁预览确认/评审提交审批拒绝/分支列表与合并废弃(同日再接入)
 * - 需求描述生成 spec 草稿(同日再接入,只读生成)
 * - 全流程流水线/状态查询/回滚、文件监听启停与状态(同日再接入,移动端二次确认)
 * - 完整工作台 WebView 仍承载分屏/终端/轨迹等桌面 IDE 视图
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

export interface SpecApplyOutput {
  patch: string
  affectedFiles: string[]
  summary: string
  error?: string
}

export interface SpecApplyPreviewFile {
  path: string
  originalLines: number
  patchedLines: number
  status: 'modified' | 'unchanged'
}

export interface SpecApplyPreviewOutput {
  files: SpecApplyPreviewFile[]
}

export interface SpecApplyConfirmOutput {
  applied: string[]
  failed: Array<{ path: string; error: string }>
  backupDir: string
}

export interface SpecReviewOutput {
  spec: string
  filePath: string
  status: string
  error?: string
  currentStatus?: string
}

export interface SpecImpactOutput {
  affectedFiles: string[]
  affectedTests: string[]
  downstreamSpecs: string[]
  riskLevel: 'low' | 'medium' | 'high'
  llmAnalysis: {
    summary?: string
    riskReason?: string
    recommendations?: string[]
    error?: string
    message?: string
  }
  recommendations: string[]
}

export interface SpecBranch {
  specId: string
  name: string
  baseVersion: string
  currentVersion: string
  createdAt: string
  status: 'active' | 'merged' | 'abandoned'
  filePath?: string
}

export interface SpecBranchesOutput {
  branches: SpecBranch[]
}

export interface SpecBranchMergeOutput {
  merged: boolean
  conflicts: string[]
  mergedContent: string
  branchName: string
  error?: string
}

export interface SpecBranchAbandonOutput {
  abandoned: boolean
  branchName: string
}

export interface SpecBranchDiffOutput {
  diff: string
  addedLines: number
  removedLines: number
  branchName: string
  specId: string
  error?: string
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

export type SpecRequirementFormat = 'text' | 'markdown' | 'image_description'

export interface SpecRequirementSection {
  title: string
  level: number
}

export interface SpecRequirementOutput {
  spec: string
  sections: SpecRequirementSection[]
  format: string
  error?: string
  message?: string
}

/** POST /api/spec/generate-from-requirement — 从需求描述生成 spec 草稿(只读生成) */
export async function generateSpecFromRequirement(input: {
  workspacePath: string
  requirement: string
  format?: SpecRequirementFormat
}): Promise<ApiResult<SpecRequirementOutput>> {
  return fetchApi<SpecRequirementOutput>('/api/spec/generate-from-requirement', {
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

/** POST /api/spec/apply — 对比新旧 spec,调 LLM 生成代码 patch(不写文件) */
export async function generateSpecPatch(
  input: SpecScopeInput & { newSpec: string; oldSpec?: string },
): Promise<ApiResult<SpecApplyOutput>> {
  return fetchApi<SpecApplyOutput>('/api/spec/apply', {
    method: 'POST',
    body: JSON.stringify(input),
  })
}

/** POST /api/spec/apply/preview — 预览 patch 应用效果(不写文件) */
export async function previewSpecPatch(input: {
  workspacePath: string
  patch: string
  affectedFiles: string[]
}): Promise<ApiResult<SpecApplyPreviewOutput>> {
  return fetchApi<SpecApplyPreviewOutput>('/api/spec/apply/preview', {
    method: 'POST',
    body: JSON.stringify(input),
  })
}

/** POST /api/spec/apply/confirm — 确认应用 patch(写文件并备份) */
export async function confirmSpecPatch(input: {
  workspacePath: string
  patch: string
  affectedFiles: string[]
}): Promise<ApiResult<SpecApplyConfirmOutput>> {
  return fetchApi<SpecApplyConfirmOutput>('/api/spec/apply/confirm', {
    method: 'POST',
    body: JSON.stringify(input),
  })
}

/** POST /api/spec/review/submit — 提交 spec 进入评审 */
export async function submitSpecReview(
  input: SpecScopeInput,
): Promise<ApiResult<SpecReviewOutput>> {
  return fetchApi<SpecReviewOutput>('/api/spec/review/submit', {
    method: 'POST',
    body: JSON.stringify(input),
  })
}

/** POST /api/spec/review/approve — 评审通过 */
export async function approveSpecReview(
  input: SpecScopeInput,
): Promise<ApiResult<SpecReviewOutput>> {
  return fetchApi<SpecReviewOutput>('/api/spec/review/approve', {
    method: 'POST',
    body: JSON.stringify(input),
  })
}

/** POST /api/spec/review/reject — 评审拒绝 */
export async function rejectSpecReview(
  input: SpecScopeInput & { comment?: string },
): Promise<ApiResult<SpecReviewOutput>> {
  return fetchApi<SpecReviewOutput>('/api/spec/review/reject', {
    method: 'POST',
    body: JSON.stringify(input),
  })
}

/** POST /api/spec/impact-analysis — LLM 评估拟修改内容风险 */
export async function analyzeSpecImpact(
  input: SpecScopeInput & { proposedChanges: string },
): Promise<ApiResult<SpecImpactOutput>> {
  return fetchApi<SpecImpactOutput>('/api/spec/impact-analysis', {
    method: 'POST',
    body: JSON.stringify(input),
  })
}

/** GET /api/spec/branches — 版本树分支列表 */
export async function listSpecBranches(
  workspacePath: string,
): Promise<ApiResult<SpecBranchesOutput>> {
  return fetchApi<SpecBranchesOutput>(
    `/api/spec/branches?workspacePath=${encodeURIComponent(workspacePath)}`,
  )
}

/** POST /api/spec/branch — 从当前 spec 派生分支 */
export async function createSpecBranch(
  input: SpecScopeInput & { branchName: string; baseVersion?: string },
): Promise<ApiResult<SpecBranch>> {
  return fetchApi<SpecBranch>('/api/spec/branch', {
    method: 'POST',
    body: JSON.stringify({ ...input, baseVersion: input.baseVersion ?? 'latest' }),
  })
}

/** POST /api/spec/branch/merge — 合并分支(冲突由服务端 LLM 处理) */
export async function mergeSpecBranch(
  input: SpecScopeInput & { branchName: string },
): Promise<ApiResult<SpecBranchMergeOutput>> {
  return fetchApi<SpecBranchMergeOutput>('/api/spec/branch/merge', {
    method: 'POST',
    body: JSON.stringify(input),
  })
}

/** POST /api/spec/branch/abandon — 废弃分支 */
export async function abandonSpecBranch(
  input: SpecScopeInput & { branchName: string },
): Promise<ApiResult<SpecBranchAbandonOutput>> {
  return fetchApi<SpecBranchAbandonOutput>('/api/spec/branch/abandon', {
    method: 'POST',
    body: JSON.stringify(input),
  })
}

/** GET /api/spec/branch/diff — 查看分支相对当前的差异 */
export async function diffSpecBranch(
  input: SpecScopeInput & { branchName: string },
): Promise<ApiResult<SpecBranchDiffOutput>> {
  const query = `${specScopeQuery(input)}&branchName=${encodeURIComponent(input.branchName)}`
  return fetchApi<SpecBranchDiffOutput>(`/api/spec/branch/diff?${query}`)
}

export interface SpecPipelineStage {
  name: string
  status: 'pending' | 'running' | 'success' | 'failed' | 'skipped'
  log: string
  startedAt?: string
  finishedAt?: string
}

export interface SpecFullPipelineOutput {
  pipelineId: string
  stages: SpecPipelineStage[]
  overallStatus: 'running' | 'success' | 'failed' | 'partial'
  backupDir: string
  commitSha: string
  error?: string
}

export interface SpecPipelineStatusOutput extends SpecFullPipelineOutput {
  logs?: string[]
  ran?: boolean
}

export interface SpecPipelineRollbackOutput {
  rolled: number
  errors: string[]
  backupDir: string
  error?: string
}

/** POST /api/spec/full-pipeline — 保存 spec、执行流水线，可选自动提交 */
export async function runSpecFullPipeline(
  input: SpecScopeInput & { newSpec: string; autoCommit?: boolean },
): Promise<ApiResult<SpecFullPipelineOutput>> {
  return fetchApi<SpecFullPipelineOutput>('/api/spec/full-pipeline', {
    method: 'POST',
    body: JSON.stringify({ ...input, autoCommit: input.autoCommit ?? false }),
    timeoutMs: 15 * 60 * 1000,
  })
}

/** GET /api/spec/pipeline-status — 按 pipelineId 查询流水线是否执行过 */
export async function getSpecPipelineStatus(
  input: SpecScopeInput & { pipelineId: string },
): Promise<ApiResult<SpecPipelineStatusOutput>> {
  const query = `${specScopeQuery(input)}&pipelineId=${encodeURIComponent(input.pipelineId)}`
  return fetchApi<SpecPipelineStatusOutput>(`/api/spec/pipeline-status?${query}`)
}

/** POST /api/spec/pipeline-rollback — 按备份目录回滚 spec */
export async function rollbackSpecPipeline(input: {
  workspacePath: string
  backupDir: string
}): Promise<ApiResult<SpecPipelineRollbackOutput>> {
  return fetchApi<SpecPipelineRollbackOutput>('/api/spec/pipeline-rollback', {
    method: 'POST',
    body: JSON.stringify(input),
  })
}

export interface SpecWatcher {
  watchId: string
  scope: { type: string; path?: string } | null
  workspacePath: string
  webhookUrl: string | null
  startedAt: string
  watchPath: string
}

export interface SpecWatchStatusOutput {
  watchers: SpecWatcher[]
}

export interface SpecWatchStartOutput {
  watchId: string
  status: string
  watchPath: string
  webhookUrl: string | null
  error?: string
}

export interface SpecWatchStopOutput {
  watchId: string
  status: string
}

/** POST /api/spec/watch/start — 启动服务端文件监听 */
export async function startSpecWatch(
  input: SpecScopeInput,
): Promise<ApiResult<SpecWatchStartOutput>> {
  return fetchApi<SpecWatchStartOutput>('/api/spec/watch/start', {
    method: 'POST',
    body: JSON.stringify(input),
  })
}

/** POST /api/spec/watch/stop — 停止指定文件监听 */
export async function stopSpecWatch(watchId: string): Promise<ApiResult<SpecWatchStopOutput>> {
  return fetchApi<SpecWatchStopOutput>('/api/spec/watch/stop', {
    method: 'POST',
    body: JSON.stringify({ watchId }),
  })
}

/** GET /api/spec/watch/status — 当前账号活跃的文件监听列表 */
export async function getSpecWatchStatus(): Promise<ApiResult<SpecWatchStatusOutput>> {
  return fetchApi<SpecWatchStatusOutput>('/api/spec/watch/status')
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
