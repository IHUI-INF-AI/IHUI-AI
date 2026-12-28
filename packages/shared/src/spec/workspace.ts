// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * Spec 工作台端点契约类型(2026-12-20 单源收口)。
 * 原 apps/api/src/services/spec-service.ts 与 apps/web/src/components/ai/spec-panel/types.ts
 * 各抄一份同名接口,任何字段演进都会漂移;现统一由本模块承载,两端只转发/消费,禁止再本地复制。
 */
export interface SpecHistoryEntry {
  /** 时间戳(YYYYMMDD-HHMMSS) */
  timestamp: string
  /** 相对工作区的文件路径 */
  filePath: string
  /** 内容摘要(首个标题行) */
  summary: string
}

/** GET /spec/history 响应 data 字段 */
export interface SpecHistoryResult {
  history: SpecHistoryEntry[]
}

/** GET /spec/load 响应 data 字段 */
export interface SpecLoadResult {
  spec: string
  filePath: string
}

/** POST /spec/diff 响应 data 字段 */
export interface SpecDiffResult {
  oldSpec: string
  newSpec: string
  /** unified diff 格式文本 */
  diff: string
  addedLines: number
  removedLines: number
  changedFiles: string[]
}

/** GET /spec/variables 响应 data 字段 */
export interface SpecVariablesResult {
  variables: {
    author: string
    date: string
    version: string
    project: string
  }
}

/** POST /spec/apply 响应 data 字段 */
export interface SpecApplyResult {
  patch: string
  affectedFiles: string[]
  summary: string
  /** LLM 不可用时含 error 字段 */
  error?: string
}

/** POST /spec/apply/preview 响应 data 字段 */
export interface SpecApplyPreviewResult {
  files: Array<{
    path: string
    originalLines: number
    patchedLines: number
    status: 'modified' | 'unchanged'
  }>
}

/** POST /spec/apply/confirm 响应 data 字段 */
export interface SpecApplyConfirmResult {
  applied: string[]
  failed: Array<{ path: string; error: string }>
  backupDir: string
}

/** POST /spec/watch/start 响应 data 字段 */
export interface SpecWatchStartResult {
  watchId: string
  status: string
  watchPath: string
  webhookUrl: string | null
  /** watchdog 未安装时含 error 字段 */
  error?: string
}

/** POST /spec/watch/stop 响应 data 字段 */
export interface SpecWatchStopResult {
  watchId: string
  status: string
}

/** GET /spec/watch/status 响应 data 字段 */
export interface SpecWatchStatusResult {
  watchers: Array<{
    watchId: string
    scope: { type: string; path?: string } | null
    workspacePath: string
    webhookUrl: string | null
    startedAt: string
    watchPath: string
  }>
}

/** POST /spec/review/* 响应 data 字段 */
export interface SpecReviewResult {
  spec: string
  filePath: string
  status: string
  /** 错误时含 error 字段 */
  error?: string
  currentStatus?: string
}

/** GET /spec/pending-reviews 响应 data 字段 */
export interface SpecPendingReviewsResult {
  specs: Array<{
    specId: string
    scope: string
    summary: string
    filePath: string
    reviewer: string
    submittedAt: string
  }>
}

/** POST /spec/split-tasks 响应 data 字段 */
export interface SpecSplitTasksResult {
  tasks: Array<{
    title: string
    description: string
    priority: string
    estimated_complexity: string
  }>
  /** 降级模式时为 true */
  fallback?: boolean
  error?: string
}

/** POST /spec/enhance 响应 data 字段 */
export interface SpecEnhanceResult {
  spec: string
  enhancement: string
  filePath: string
  /** LLM 不可用时含 error 字段 */
  error?: string
  message?: string
}

/** 流水线阶段名(与前端 spec-panel.tsx stageLabel 对齐) */
export type SpecPipelineStageName = 'apply_spec' | 'apply_patch' | 'typecheck' | 'test' | 'commit'

/** 流水线阶段状态 */
export type SpecPipelineStageStatus = 'pending' | 'running' | 'success' | 'failed' | 'skipped'

/** 单个流水线阶段 */
export interface SpecPipelineStage {
  name: SpecPipelineStageName
  status: SpecPipelineStageStatus
  log: string
  startedAt?: string
  finishedAt?: string
}

/** POST /spec/full-pipeline 响应 data 字段 */
export interface SpecFullPipelineResult {
  pipelineId: string
  stages: SpecPipelineStage[]
  overallStatus: 'running' | 'success' | 'failed' | 'partial'
  backupDir: string
  commitSha: string
  error?: string
}

/** POST /spec/pipeline-rollback 响应 data 字段 */
export interface SpecPipelineRollbackResult {
  rolled: number
  errors: string[]
  backupDir: string
  error?: string
}

/** POST /spec/impact-analysis 响应 data 字段 */
export interface SpecImpactAnalysisResult {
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

/** Spec 分支 */
export interface SpecBranch {
  specId: string
  name: string
  baseVersion: string
  currentVersion: string
  createdAt: string
  status: 'active' | 'merged' | 'abandoned'
  filePath?: string
}

/** GET /spec/branches 响应 data 字段 */
export interface SpecBranchesResult {
  branches: SpecBranch[]
}

/** POST /spec/branch/merge 响应 data 字段 */
export interface SpecBranchMergeResult {
  merged: boolean
  conflicts: string[]
  mergedContent: string
  branchName: string
  error?: string
}

/** POST /spec/branch/abandon 响应 data 字段 */
export interface SpecBranchAbandonResult {
  abandoned: boolean
  branchName: string
}

/** POST /spec/generate-from-requirement 响应 data 字段 */
export interface SpecGenerateFromRequirementResult {
  spec: string
  sections: Array<{ title: string; level: number }>
  format: string
  error?: string
  message?: string
}

/** GET /spec/branch/diff 响应 data 字段 */
export interface SpecBranchDiffResult {
  diff: string
  addedLines: number
  removedLines: number
  branchName: string
  specId: string
  error?: string
}

/** GET /spec/pipeline-status 响应 data 字段(extends 全流程结果,含状态查询附加字段) */
export interface SpecPipelineStatusResult extends SpecFullPipelineResult {
  logs?: string[]
  ran?: boolean
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
