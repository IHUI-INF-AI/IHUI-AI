// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// Spec 模式面板:事件处理 hooks(从 spec-panel.tsx 抽取)
// 所有 state / setState 由 useSpecPanel 提供,这里只负责声明 useCallback 事件处理器,
// 保持与原组件内联实现完全一致的行为(含 deps 数组),避免逻辑变化。

import * as React from 'react'
import { toast } from '@/components/common'
import { fetchApi } from '@/lib/api'
import type { SpecGenerateOutput } from '@ihui/types'
import type { SpecScopeType } from '@ihui/shared/spec'
import type {
  SpecHistoryEntry,
  SpecDiffResult,
  SpecApplyResult,
  SpecApplyConfirmResult,
  SpecReviewResult,
  SpecSplitTasksResult,
  SpecEnhanceResult,
  SpecWatchStatusResult,
  SpecFullPipelineResult,
  SpecPipelineStatusResult,
  SpecImpactAnalysisResult,
  SpecBranchesResult,
  SpecBranch,
  SpecBranchMergeResult,
  SpecBranchDiffResult,
  SpecPipelineRollbackResult,
  SpecGenerateFromRequirementResult,
} from './types'
import { STATUS_LABEL, RISK_LABEL } from './constants'

type SetState<S> = React.Dispatch<React.SetStateAction<S>>
type RequirementFormat = 'text' | 'markdown' | 'image_description'

export interface SpecPanelDeps {
  t: (key: string, values?: Record<string, string | number | Date>) => string
  activeWorkspacePath?: string
  scopeType: SpecScopeType
  scopePath: string
  result: SpecGenerateOutput | null
  history: SpecHistoryEntry[]
  setHistory: SetState<SpecHistoryEntry[]>
  diffResult: SpecDiffResult | null
  applyResult: SpecApplyResult | null
  applyLoading: boolean
  confirmLoading: boolean
  tasksResult: SpecSplitTasksResult | null
  enhanceResult: SpecEnhanceResult | null
  watchStatus: SpecWatchStatusResult | null
  pipelineResult: SpecFullPipelineResult | null
  pipelineStatus: SpecPipelineStatusResult | null
  branchesResult: SpecBranchesResult | null
  impactResult: SpecImpactAnalysisResult | null
  genResult: SpecGenerateFromRequirementResult | null
  requirementInput: string
  requirementFormat: RequirementFormat
  reviewComment: string
  branchDiffTarget: string
  autoCommit: boolean
  pipelineIdInput: string
  impactInput: string
  newBranchName: string
  branchBaseVersion: string
  tabMode:
    | 'spec'
    | 'diff'
    | 'codegen'
    | 'review'
    | 'tasks'
    | 'enhance'
    | 'pipeline'
    | 'impact'
    | 'branches'
    | 'generate'

  setScopeType: SetState<SpecScopeType>
  setScopePath: SetState<string>
  setResult: SetState<SpecGenerateOutput | null>
  setApplyResult: SetState<SpecApplyResult | null>
  setApplyLoading: SetState<boolean>
  setConfirmLoading: SetState<boolean>
  setTasksResult: SetState<SpecSplitTasksResult | null>
  setEnhanceResult: SetState<SpecEnhanceResult | null>
  setSelectedVersion: SetState<string>
  setDiffResult: SetState<SpecDiffResult | null>
  setDiffLoading: SetState<boolean>
  setTabMode: SetState<
    | 'spec'
    | 'diff'
    | 'codegen'
    | 'review'
    | 'tasks'
    | 'enhance'
    | 'pipeline'
    | 'impact'
    | 'branches'
    | 'generate'
  >
  setLoading: SetState<boolean>
  setReviewComment: SetState<string>
  setReviewLoading: SetState<boolean>
  setTasksLoading: SetState<boolean>
  setEnhanceLoading: SetState<boolean>
  setWatchStatus: SetState<SpecWatchStatusResult | null>
  setWatchLoading: SetState<boolean>
  setPipelineResult: SetState<SpecFullPipelineResult | null>
  setPipelineStatus: SetState<SpecPipelineStatusResult | null>
  setPipelineLoading: SetState<boolean>
  setAutoCommit: SetState<boolean>
  setPipelineIdInput: SetState<string>
  setImpactInput: SetState<string>
  setImpactResult: SetState<SpecImpactAnalysisResult | null>
  setImpactLoading: SetState<boolean>
  setBranchesResult: SetState<SpecBranchesResult | null>
  setBranchLoading: SetState<boolean>
  setNewBranchName: SetState<string>
  setBranchBaseVersion: SetState<string>
  setBranchDiffResult: SetState<SpecBranchDiffResult | null>
  setBranchDiffTarget: SetState<string>
  setMergeConflicts: SetState<string[] | null>
  setRequirementInput: SetState<string>
  setRequirementFormat: SetState<RequirementFormat>
  setGenResult: SetState<SpecGenerateFromRequirementResult | null>
  setGenLoading: SetState<boolean>
}

export function useSpecHandlers(deps: SpecPanelDeps) {
  const {
    t,
    activeWorkspacePath,
    scopeType,
    scopePath,
    result,
    diffResult,
    applyResult,
    tasksResult,
    pipelineResult,
    pipelineStatus,
    requirementInput,
    requirementFormat,
    reviewComment,
    autoCommit,
    pipelineIdInput,
    impactInput,
    newBranchName,
    branchBaseVersion,
    tabMode,
    setHistory,
    setResult,
    setApplyResult,
    setApplyLoading,
    setConfirmLoading,
    setTasksResult,
    setEnhanceResult,
    setSelectedVersion,
    setDiffResult,
    setDiffLoading,
    setTabMode,
    setLoading,
    setReviewLoading,
    setTasksLoading,
    setEnhanceLoading,
    setWatchStatus,
    setWatchLoading,
    setPipelineResult,
    setPipelineStatus,
    setPipelineLoading,
    setPipelineIdInput,
    setImpactResult,
    setImpactLoading,
    setBranchesResult,
    setBranchLoading,
    setNewBranchName,
    setBranchDiffResult,
    setBranchDiffTarget,
    setMergeConflicts,
    setGenResult,
    setGenLoading,
  } = deps

  // 构造 query string
  const buildQuery = React.useCallback(
    (extra: Record<string, string> = {}) => {
      const params = new URLSearchParams({
        workspacePath: activeWorkspacePath || '',
        scopeType,
        ...extra,
      })
      if (scopePath.trim()) params.set('scopePath', scopePath.trim())
      return params.toString()
    },
    [activeWorkspacePath, scopeType, scopePath, t],
  )

  const currentScope = React.useMemo(
    () => ({ type: scopeType, path: scopePath.trim() || undefined }),
    [scopeType, scopePath],
  )

  // 拉取历史版本列表
  const refreshHistory = React.useCallback(async () => {
    if (!activeWorkspacePath) return
    try {
      const r = await fetchApi<{ history: SpecHistoryEntry[] }>(`/api/spec/history?${buildQuery()}`)
      if (r.success && r.data) {
        setHistory(r.data.history)
      }
    } catch {
      // 静默降级
    }
  }, [activeWorkspacePath, buildQuery, t])

  const handleGenerate = React.useCallback(async () => {
    const workspacePath = activeWorkspacePath
    if (!workspacePath) {
      toast.error(t('unboundWorkspace'), { description: t('unboundWorkspaceDesc') })
      return
    }
    if ((scopeType === 'file' || scopeType === 'dir') && !scopePath.trim()) {
      toast.error(t('pathRequired'), {
        description: t('pathRequiredDesc', {
          scope: scopeType === 'file' ? t('scopeFile') : t('scopeDir'),
        }),
      })
      return
    }

    setLoading(true)
    setDiffResult(null)
    setTabMode('spec')
    try {
      const r = await fetchApi<SpecGenerateOutput>('/api/spec/generate', {
        method: 'POST',
        body: JSON.stringify({ scope: currentScope, workspacePath }),
      })
      if (!r.success || !r.data) {
        toast.error(t('specGenerateFailed'), { description: r.error || t('unknownError') })
        return
      }
      setResult(r.data)
      setApplyResult(null)
      setTasksResult(null)
      setEnhanceResult(null)
      setSelectedVersion('latest')
      toast.success(t('specGenerated'), {
        description: t('scanStatsDesc', {
          files: r.data.stats.files,
          symbols: r.data.stats.symbols,
          duration: r.data.durationMs,
        }),
      })
      void refreshHistory()
    } catch (e) {
      toast.error(t('specGenerateFailed'), { description: e instanceof Error ? e.message : String(e) })
    } finally {
      setLoading(false)
    }
  }, [activeWorkspacePath, scopeType, scopePath, currentScope, refreshHistory, t])

  // 加载历史版本
  const handleLoadVersion = React.useCallback(
    async (version: string) => {
      if (!activeWorkspacePath) return
      setSelectedVersion(version)
      if (version === 'latest') return
      try {
        const r = await fetchApi<{ spec: string; filePath: string }>(
          `/api/spec/load?${buildQuery({ version })}`,
        )
        if (r.success && r.data && r.data.spec) {
          setResult((prev) => (prev ? { ...prev, spec: r.data!.spec } : prev))
          setTabMode('spec')
          toast.success(t('historyLoaded'), { description: version })
        }
      } catch (e) {
        toast.error(t('loadFailed'), { description: e instanceof Error ? e.message : String(e) })
      }
    },
    [activeWorkspacePath, buildQuery, t],
  )

  // 对比当前(生成 diff)
  const handleDiff = React.useCallback(async () => {
    const workspacePath = activeWorkspacePath
    if (!workspacePath) {
      toast.error(t('unboundWorkspace'))
      return
    }
    setDiffLoading(true)
    try {
      const r = await fetchApi<SpecDiffResult>('/api/spec/diff', {
        method: 'POST',
        body: JSON.stringify({ scope: currentScope, workspacePath }),
      })
      if (!r.success || !r.data) {
        toast.error(t('diffGenerateFailed'), { description: r.error || t('unknownError') })
        return
      }
      setDiffResult(r.data)
      setTabMode('diff')
      if (r.data.newSpec) {
        setResult((prev) => (prev ? { ...prev, spec: r.data!.newSpec } : prev))
      }
      toast.success(t('diffGenerated'), {
        description: t('diffLinesDesc', {
          added: r.data.addedLines,
          removed: r.data.removedLines,
        }),
      })
    } catch (e) {
      toast.error(t('diffGenerateFailed'), { description: e instanceof Error ? e.message : String(e) })
    } finally {
      setDiffLoading(false)
    }
  }, [activeWorkspacePath, currentScope, t])

  // 代码生成:调 LLM 生成 patch
  const handleApply = React.useCallback(async () => {
    const workspacePath = activeWorkspacePath
    if (!workspacePath || !result?.spec) {
      toast.error(t('generateSpecFirst'))
      return
    }
    setApplyLoading(true)
    try {
      const r = await fetchApi<SpecApplyResult>('/api/spec/apply', {
        method: 'POST',
        body: JSON.stringify({
          scope: currentScope,
          workspacePath,
          newSpec: result.spec,
        }),
      })
      if (!r.success || !r.data) {
        toast.error(t('codegenFailed'), { description: r.error || t('unknownError') })
        return
      }
      setApplyResult(r.data)
      toast.success(t('patchGenerated'), { description: r.data.summary })
    } catch (e) {
      toast.error(t('codegenFailed'), { description: e instanceof Error ? e.message : String(e) })
    } finally {
      setApplyLoading(false)
    }
  }, [activeWorkspacePath, result, currentScope, t])

  // 代码生成:确认应用 patch
  const handleApplyConfirm = React.useCallback(async () => {
    const workspacePath = activeWorkspacePath
    if (!workspacePath || !applyResult?.patch) return
    setConfirmLoading(true)
    try {
      const r = await fetchApi<SpecApplyConfirmResult>('/api/spec/apply/confirm', {
        method: 'POST',
        body: JSON.stringify({
          workspacePath,
          patch: applyResult.patch,
          affectedFiles: applyResult.affectedFiles,
        }),
      })
      if (!r.success || !r.data) {
        toast.error(t('patchApplyFailed'), { description: r.error || t('unknownError') })
        return
      }
      toast.success(t('patchApplied'), {
        description: t('patchAppliedDesc', {
          applied: r.data.applied.length,
          failed: r.data.failed.length,
          backupDir: r.data.backupDir,
        }),
      })
    } catch (e) {
      toast.error(t('patchApplyFailed'), { description: e instanceof Error ? e.message : String(e) })
    } finally {
      setConfirmLoading(false)
    }
  }, [activeWorkspacePath, applyResult, t])

  // 评审:提交评审
  const handleSubmitReview = React.useCallback(async () => {
    const workspacePath = activeWorkspacePath
    if (!workspacePath) return
    setReviewLoading(true)
    try {
      const r = await fetchApi<SpecReviewResult>('/api/spec/review/submit', {
        method: 'POST',
        body: JSON.stringify({ scope: currentScope, workspacePath }),
      })
      if (!r.success || !r.data) {
        toast.error(t('submitReviewFailed'), { description: r.error || t('unknownError') })
        return
      }
      if (r.data.spec) {
        setResult((prev) => (prev ? { ...prev, spec: r.data!.spec } : prev))
      }
      toast.success(t('reviewSubmitted'), {
        description: t('statusDesc', { status: t(STATUS_LABEL[r.data.status] ?? r.data.status) }),
      })
    } catch (e) {
      toast.error(t('submitReviewFailed'), {
        description: e instanceof Error ? e.message : String(e),
      })
    } finally {
      setReviewLoading(false)
    }
  }, [activeWorkspacePath, currentScope, t])

  // 评审:通过
  const handleApprove = React.useCallback(async () => {
    const workspacePath = activeWorkspacePath
    if (!workspacePath) return
    setReviewLoading(true)
    try {
      const r = await fetchApi<SpecReviewResult>('/api/spec/review/approve', {
        method: 'POST',
        body: JSON.stringify({ scope: currentScope, workspacePath }),
      })
      if (!r.success || !r.data) {
        toast.error(t('approveFailed'), { description: r.error || t('unknownError') })
        return
      }
      if (r.data.spec) {
        setResult((prev) => (prev ? { ...prev, spec: r.data!.spec } : prev))
      }
      toast.success(t('approved'))
    } catch (e) {
      toast.error(t('approveFailed'), { description: e instanceof Error ? e.message : String(e) })
    } finally {
      setReviewLoading(false)
    }
  }, [activeWorkspacePath, currentScope, t])

  // 评审:拒绝
  const handleReject = React.useCallback(async () => {
    const workspacePath = activeWorkspacePath
    if (!workspacePath) return
    setReviewLoading(true)
    try {
      const r = await fetchApi<SpecReviewResult>('/api/spec/review/reject', {
        method: 'POST',
        body: JSON.stringify({
          scope: currentScope,
          workspacePath,
          comment: reviewComment,
        }),
      })
      if (!r.success || !r.data) {
        toast.error(t('rejectFailed'), { description: r.error || t('unknownError') })
        return
      }
      if (r.data.spec) {
        setResult((prev) => (prev ? { ...prev, spec: r.data!.spec } : prev))
      }
      toast.success(t('rejected'))
    } catch (e) {
      toast.error(t('rejectFailed'), { description: e instanceof Error ? e.message : String(e) })
    } finally {
      setReviewLoading(false)
    }
  }, [activeWorkspacePath, currentScope, reviewComment, t])

  // 任务拆分
  const handleSplitTasks = React.useCallback(async () => {
    const workspacePath = activeWorkspacePath
    if (!workspacePath) return
    setTasksLoading(true)
    try {
      const r = await fetchApi<SpecSplitTasksResult>('/api/spec/split-tasks', {
        method: 'POST',
        body: JSON.stringify({ scope: currentScope, workspacePath }),
      })
      if (!r.success || !r.data) {
        toast.error(t('splitTasksFailed'), { description: r.error || t('unknownError') })
        return
      }
      setTasksResult(r.data)
      toast.success(t('tasksSplit', { count: r.data.tasks.length }), {
        description: r.data.fallback ? t('tasksSplitFallbackDesc') : t('tasksSplitSmartDesc'),
      })
    } catch (e) {
      toast.error(t('splitTasksFailed'), { description: e instanceof Error ? e.message : String(e) })
    } finally {
      setTasksLoading(false)
    }
  }, [activeWorkspacePath, currentScope, t])

  // 任务拆分:导出到 PROJECT_PLAN
  const handleExportTasks = React.useCallback(() => {
    if (!tasksResult?.tasks.length) return
    const lines = tasksResult.tasks.map((task) => {
      const priority = task.priority.startsWith('P') ? task.priority : 'P2'
      return `- [ ] **${priority}** ${task.title}(${task.estimated_complexity}) — ${task.description}`
    })
    const heading = t('tasksExportHeading', { date: new Date().toISOString().slice(0, 10) })
    const text = `\n## ${heading}\n\n${lines.join('\n')}\n`
    const blob = new Blob([text], { type: 'text/plain;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `spec-tasks-${Date.now()}.md`
    document.body.appendChild(a)
    a.click()
    document.body.removeChild(a)
    URL.revokeObjectURL(url)
    toast.success(t('tasksExported'), { description: t('tasksExportedDesc') })
  }, [tasksResult, t])

  // 智能分析
  const handleEnhance = React.useCallback(async () => {
    const workspacePath = activeWorkspacePath
    if (!workspacePath) return
    setEnhanceLoading(true)
    try {
      const r = await fetchApi<SpecEnhanceResult>('/api/spec/enhance', {
        method: 'POST',
        body: JSON.stringify({ scope: currentScope, workspacePath }),
      })
      if (!r.success || !r.data) {
        toast.error(t('enhanceFailed'), { description: r.error || t('unknownError') })
        return
      }
      setEnhanceResult(r.data)
      if (r.data.spec) {
        setResult((prev) => (prev ? { ...prev, spec: r.data!.spec } : prev))
      }
      toast.success(t('enhanceGenerated'))
    } catch (e) {
      toast.error(t('enhanceFailed'), { description: e instanceof Error ? e.message : String(e) })
    } finally {
      setEnhanceLoading(false)
    }
  }, [activeWorkspacePath, currentScope, t])

  // Watch:刷新状态
  const refreshWatchStatus = React.useCallback(async () => {
    try {
      const r = await fetchApi<SpecWatchStatusResult>('/api/spec/watch/status')
      if (r.success && r.data) {
        setWatchStatus(r.data)
      }
    } catch {
      // 静默
    }
  }, [])

  // Watch:启动监听
  const handleStartWatch = React.useCallback(async () => {
    const workspacePath = activeWorkspacePath
    if (!workspacePath) {
      toast.error(t('unboundWorkspace'))
      return
    }
    setWatchLoading(true)
    try {
      const r = await fetchApi<{ watchId: string; status: string; watchPath: string }>(
        '/api/spec/watch/start',
        {
          method: 'POST',
          body: JSON.stringify({ scope: currentScope, workspacePath }),
        },
      )
      if (!r.success || !r.data) {
        toast.error(t('watchStartFailed'), { description: r.error || t('unknownError') })
        return
      }
      toast.success(t('watchStarted'), { description: r.data.watchPath })
      void refreshWatchStatus()
    } catch (e) {
      toast.error(t('watchStartFailed'), { description: e instanceof Error ? e.message : String(e) })
    } finally {
      setWatchLoading(false)
    }
  }, [activeWorkspacePath, currentScope, refreshWatchStatus, t])

  // Watch:停止监听
  const handleStopWatch = React.useCallback(
    async (watchId: string) => {
      setWatchLoading(true)
      try {
        const r = await fetchApi<{ watchId: string; status: string }>('/api/spec/watch/stop', {
          method: 'POST',
          body: JSON.stringify({ watchId }),
        })
        if (!r.success || !r.data) {
          toast.error(t('watchStopFailed'), { description: r.error || t('unknownError') })
          return
        }
        toast.success(t('watchStopped'))
        void refreshWatchStatus()
      } catch (e) {
        toast.error(t('watchStopFailed'), { description: e instanceof Error ? e.message : String(e) })
      } finally {
        setWatchLoading(false)
      }
    },
    [refreshWatchStatus, t],
  )

  // -------------------------------------------------------------------------
  // 2026-07-23 超越创新:全流程 / 影响分析 / 版本树 / 智能生成 handlers
  // -------------------------------------------------------------------------

  // 全流程:启动流水线
  const handleRunPipeline = React.useCallback(async () => {
    const workspacePath = activeWorkspacePath
    if (!workspacePath || !result?.spec) {
      toast.error(t('generateSpecFirst'))
      return
    }
    setPipelineLoading(true)
    setPipelineResult(null)
    setPipelineStatus(null)
    try {
      const r = await fetchApi<SpecFullPipelineResult>('/api/spec/full-pipeline', {
        method: 'POST',
        body: JSON.stringify({
          scope: currentScope,
          workspacePath,
          newSpec: result.spec,
          autoCommit,
        }),
      })
      if (!r.success || !r.data) {
        toast.error(t('pipelineFailed'), { description: r.error || t('unknownError') })
        return
      }
      setPipelineResult(r.data)
      setPipelineIdInput(r.data.pipelineId)
      toast.success(t('pipelineCompleted'), {
        description: t('pipelineStatusDesc', {
          status: r.data.overallStatus,
          commit: r.data.commitSha.slice(0, 8) || t('commitNone'),
        }),
      })
    } catch (e) {
      toast.error(t('pipelineFailed'), { description: e instanceof Error ? e.message : String(e) })
    } finally {
      setPipelineLoading(false)
    }
  }, [activeWorkspacePath, result, currentScope, autoCommit, t])

  // 全流程:刷新状态
  const handleRefreshPipelineStatus = React.useCallback(async () => {
    const workspacePath = activeWorkspacePath
    const pid = pipelineIdInput || pipelineResult?.pipelineId
    if (!workspacePath || !pid) {
      toast.error(t('pipelineIdRequired'))
      return
    }
    try {
      const qs = new URLSearchParams({
        workspacePath,
        scopeType,
        pipelineId: pid,
      }).toString()
      if (scopePath.trim()) qs.concat(`&scopePath=${encodeURIComponent(scopePath.trim())}`)
      const r = await fetchApi<SpecPipelineStatusResult>(`/api/spec/pipeline-status?${qs}`)
      if (!r.success || !r.data) {
        toast.error(t('statusQueryFailed'), { description: r.error || t('unknownError') })
        return
      }
      setPipelineStatus(r.data)
    } catch (e) {
      toast.error(t('statusQueryFailed'), { description: e instanceof Error ? e.message : String(e) })
    }
  }, [activeWorkspacePath, pipelineIdInput, pipelineResult, scopeType, scopePath, t])

  // 全流程:回滚
  const handleRollback = React.useCallback(async () => {
    const workspacePath = activeWorkspacePath
    const backupDir = pipelineResult?.backupDir || pipelineStatus?.backupDir
    if (!workspacePath || !backupDir) {
      toast.error(t('noBackupDir'))
      return
    }
    setPipelineLoading(true)
    try {
      const r = await fetchApi<SpecPipelineRollbackResult>('/api/spec/pipeline-rollback', {
        method: 'POST',
        body: JSON.stringify({ workspacePath, backupDir }),
      })
      if (!r.success || !r.data) {
        toast.error(t('rollbackFailed'), { description: r.error || t('unknownError') })
        return
      }
      toast.success(t('rolledBack', { count: r.data.rolled }), {
        description: r.data.errors.length
          ? t('rollbackErrorsDesc', { count: r.data.errors.length })
          : t('noErrors'),
      })
    } catch (e) {
      toast.error(t('rollbackFailed'), { description: e instanceof Error ? e.message : String(e) })
    } finally {
      setPipelineLoading(false)
    }
  }, [activeWorkspacePath, pipelineResult, pipelineStatus, t])

  // 影响分析
  const handleAnalyzeImpact = React.useCallback(async () => {
    const workspacePath = activeWorkspacePath
    if (!workspacePath) {
      toast.error(t('unboundWorkspace'))
      return
    }
    if (!impactInput.trim()) {
      toast.error(t('impactRequired'))
      return
    }
    setImpactLoading(true)
    try {
      const r = await fetchApi<SpecImpactAnalysisResult>('/api/spec/impact-analysis', {
        method: 'POST',
        body: JSON.stringify({
          scope: currentScope,
          workspacePath,
          proposedChanges: impactInput,
        }),
      })
      if (!r.success || !r.data) {
        toast.error(t('impactFailed'), { description: r.error || t('unknownError') })
        return
      }
      setImpactResult(r.data)
      toast.success(t('impactCompleted'), {
        description: t('impactDesc', {
          risk: t(RISK_LABEL[r.data.riskLevel] ?? r.data.riskLevel),
          files: r.data.affectedFiles.length,
        }),
      })
    } catch (e) {
      toast.error(t('impactFailed'), { description: e instanceof Error ? e.message : String(e) })
    } finally {
      setImpactLoading(false)
    }
  }, [activeWorkspacePath, impactInput, currentScope, t])

  // 版本树:刷新分支列表
  const refreshBranches = React.useCallback(async () => {
    const workspacePath = activeWorkspacePath
    if (!workspacePath) return
    try {
      const r = await fetchApi<SpecBranchesResult>(
        `/api/spec/branches?workspacePath=${encodeURIComponent(workspacePath)}`,
      )
      if (r.success && r.data) {
        setBranchesResult(r.data)
      }
    } catch {
      // 静默
    }
  }, [activeWorkspacePath])

  // 版本树:创建分支
  const handleCreateBranch = React.useCallback(async () => {
    const workspacePath = activeWorkspacePath
    if (!workspacePath) {
      toast.error(t('unboundWorkspace'))
      return
    }
    if (!newBranchName.trim()) {
      toast.error(t('branchNameRequired'))
      return
    }
    setBranchLoading(true)
    try {
      const r = await fetchApi<SpecBranch>('/api/spec/branch', {
        method: 'POST',
        body: JSON.stringify({
          scope: currentScope,
          workspacePath,
          branchName: newBranchName.trim(),
          baseVersion: branchBaseVersion,
        }),
      })
      if (!r.success || !r.data) {
        toast.error(t('branchCreateFailed'), { description: r.error || t('unknownError') })
        return
      }
      toast.success(t('branchCreated'), { description: r.data.name })
      setNewBranchName('')
      void refreshBranches()
    } catch (e) {
      toast.error(t('branchCreateFailed'), { description: e instanceof Error ? e.message : String(e) })
    } finally {
      setBranchLoading(false)
    }
  }, [activeWorkspacePath, newBranchName, branchBaseVersion, currentScope, refreshBranches, t])

  // 版本树:合并分支
  const handleMergeBranch = React.useCallback(
    async (branchName: string) => {
      const workspacePath = activeWorkspacePath
      if (!workspacePath) return
      setBranchLoading(true)
      setMergeConflicts(null)
      try {
        const r = await fetchApi<SpecBranchMergeResult>('/api/spec/branch/merge', {
          method: 'POST',
          body: JSON.stringify({ scope: currentScope, workspacePath, branchName }),
        })
        if (!r.success || !r.data) {
          toast.error(t('mergeFailed'), { description: r.error || t('unknownError') })
          return
        }
        if (r.data.conflicts.length > 0) {
          setMergeConflicts(r.data.conflicts)
          toast.warning(t('mergedWithConflicts'), {
            description: t('conflictsResolvedDesc', { count: r.data.conflicts.length }),
          })
        } else {
          toast.success(t('branchMerged'), { description: branchName })
        }
        void refreshBranches()
      } catch (e) {
        toast.error(t('mergeFailed'), { description: e instanceof Error ? e.message : String(e) })
      } finally {
        setBranchLoading(false)
      }
    },
    [activeWorkspacePath, currentScope, refreshBranches, t],
  )

  // 版本树:废弃分支
  const handleAbandonBranch = React.useCallback(
    async (branchName: string) => {
      const workspacePath = activeWorkspacePath
      if (!workspacePath) return
      setBranchLoading(true)
      try {
        const r = await fetchApi<{ abandoned: boolean; branchName: string }>(
          '/api/spec/branch/abandon',
          {
            method: 'POST',
            body: JSON.stringify({ scope: currentScope, workspacePath, branchName }),
          },
        )
        if (!r.success || !r.data) {
          toast.error(t('abandonFailed'), { description: r.error || t('unknownError') })
          return
        }
        toast.success(t('branchAbandoned'), { description: branchName })
        void refreshBranches()
      } catch (e) {
        toast.error(t('abandonFailed'), { description: e instanceof Error ? e.message : String(e) })
      } finally {
        setBranchLoading(false)
      }
    },
    [activeWorkspacePath, currentScope, refreshBranches, t],
  )

  // 版本树:查看分支 diff
  const handleDiffBranch = React.useCallback(
    async (branchName: string) => {
      const workspacePath = activeWorkspacePath
      if (!workspacePath) return
      setBranchLoading(true)
      setBranchDiffTarget(branchName)
      try {
        const qs = new URLSearchParams({
          workspacePath,
          scopeType,
          branchName,
        }).toString()
        if (scopePath.trim()) qs.concat(`&scopePath=${encodeURIComponent(scopePath.trim())}`)
        const r = await fetchApi<SpecBranchDiffResult>(`/api/spec/branch/diff?${qs}`)
        if (!r.success || !r.data) {
          toast.error(t('branchDiffFailed'), { description: r.error || t('unknownError') })
          return
        }
        setBranchDiffResult(r.data)
      } catch (e) {
        toast.error(t('branchDiffFailed'), { description: e instanceof Error ? e.message : String(e) })
      } finally {
        setBranchLoading(false)
      }
    },
    [activeWorkspacePath, scopeType, scopePath, t],
  )

  // 智能生成:从需求生成 spec 草稿
  const handleGenerateFromRequirement = React.useCallback(async () => {
    const workspacePath = activeWorkspacePath
    if (!workspacePath) {
      toast.error(t('unboundWorkspace'))
      return
    }
    if (!requirementInput.trim()) {
      toast.error(t('requirementRequired'))
      return
    }
    setGenLoading(true)
    try {
      const r = await fetchApi<SpecGenerateFromRequirementResult>(
        '/api/spec/generate-from-requirement',
        {
          method: 'POST',
          body: JSON.stringify({
            workspacePath,
            requirement: requirementInput,
            format: requirementFormat,
          }),
        },
      )
      if (!r.success || !r.data) {
        toast.error(t('smartGenerateFailed'), { description: r.error || t('unknownError') })
        return
      }
      setGenResult(r.data)
      toast.success(t('specDraftGenerated'), {
        description: t('sectionsDesc', { count: r.data.sections.length }),
      })
    } catch (e) {
      toast.error(t('smartGenerateFailed'), { description: e instanceof Error ? e.message : String(e) })
    } finally {
      setGenLoading(false)
    }
  }, [activeWorkspacePath, requirementInput, requirementFormat, t])

  // 导出 markdown
  const handleDownload = React.useCallback(() => {
    let content: string | undefined
    if (tabMode === 'diff' && diffResult) {
      content = diffResult.diff
    } else if (tabMode === 'codegen' && applyResult) {
      content = applyResult.patch
    } else {
      content = result?.spec
    }
    if (!content) return
    const ext = tabMode === 'diff' || tabMode === 'codegen' ? 'diff' : 'md'
    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `spec-${Date.now()}.${ext}`
    document.body.appendChild(a)
    a.click()
    document.body.removeChild(a)
    URL.revokeObjectURL(url)
  }, [result, tabMode, diffResult, applyResult])

  return {
    buildQuery,
    currentScope,
    refreshHistory,
    handleGenerate,
    handleLoadVersion,
    handleDiff,
    handleApply,
    handleApplyConfirm,
    handleSubmitReview,
    handleApprove,
    handleReject,
    handleSplitTasks,
    handleExportTasks,
    handleEnhance,
    refreshWatchStatus,
    handleStartWatch,
    handleStopWatch,
    handleRunPipeline,
    handleRefreshPipelineStatus,
    handleRollback,
    handleAnalyzeImpact,
    refreshBranches,
    handleCreateBranch,
    handleMergeBranch,
    handleAbandonBranch,
    handleDiffBranch,
    handleGenerateFromRequirement,
    handleDownload,
  }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
