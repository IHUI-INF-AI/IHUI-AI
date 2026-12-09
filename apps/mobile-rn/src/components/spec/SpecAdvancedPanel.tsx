// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * Spec 高级工作流面板（2026-12-06 继续原生接入）。
 *
 * 覆盖移动端真正会用的四类动作：
 *   1. 影响分析：只读，先看拟改动会碰哪些文件/测试/下游 spec；
 *   2. 代码补丁：先生成 patch，再预览，再二次确认应用（写文件但服务端备份）；
 *   3. 评审：提交/通过/拒绝，状态直接写回 spec frontmatter；
 *   4. 分支：列表/创建/合并/废弃，合并与废弃都要二次确认。
 *
 * 请求体与 Web `useSpecHandlers.ts` 完全同形；不复制 Web 的十页签树。
 * 需求生成在主生成面板内完成；流水线/watch 在 `SpecOpsPanel` 内完成。
 */
import { useCallback, useEffect, useState } from 'react'
import { ActivityIndicator, Platform, Pressable, Text, TextInput, View } from 'react-native'
import {
  abandonSpecBranch,
  analyzeSpecImpact,
  approveSpecReview,
  confirmSpecPatch,
  createSpecBranch,
  diffSpecBranch,
  generateSpecPatch,
  listSpecBranches,
  mergeSpecBranch,
  previewSpecPatch,
  rejectSpecReview,
  submitSpecReview,
  type SpecApplyConfirmOutput,
  type SpecApplyOutput,
  type SpecApplyPreviewOutput,
  type SpecBranch,
  type SpecBranchDiffOutput,
  type SpecImpactOutput,
  type SpecScopeType,
} from '@ihui/api-client'
import { toFriendlyOr } from '@ihui/shared/utils'
import type { TFunction } from '@ihui/types'

import { tokens } from '../../theme/active-tokens'

export interface SpecAdvancedPanelProps {
  t: TFunction
  workspacePath: string
  scope: { type: SpecScopeType; path?: string }
  spec: string
  onSpecChange?: (spec: string) => void
}

type SpecAdvancedTool = 'impact' | 'apply' | 'review' | 'branch'

const TOOLS: Array<{ key: SpecAdvancedTool; label: string }> = [
  { key: 'impact', label: 'spec.impactAction' },
  { key: 'apply', label: 'spec.applyAction' },
  { key: 'review', label: 'spec.reviewAction' },
  { key: 'branch', label: 'spec.branchAction' },
]

const STATUS_LABEL: Record<string, string> = {
  draft: 'spec.statusDraft',
  pending_review: 'spec.statusPendingReview',
  approved: 'spec.statusApproved',
  rejected: 'spec.statusRejected',
}

const RISK_LABEL: Record<string, string> = {
  low: 'spec.riskLow',
  medium: 'spec.riskMedium',
  high: 'spec.riskHigh',
}

const BRANCH_STATUS_LABEL: Record<string, string> = {
  active: 'spec.branchStatusActive',
  merged: 'spec.branchStatusMerged',
  abandoned: 'spec.branchStatusAbandoned',
}

/** 与 Web `spec-panel/constants.ts:parseSpecStatus` 同口径 */
function parseSpecStatus(spec: string): string {
  if (!spec.startsWith('---')) return 'draft'
  const parts = spec.split('---', 3)
  if (parts.length < 3) return 'draft'
  for (const line of parts[1]!.split('\n')) {
    const m = line.match(/^status:\s*(.+)/)
    if (m) return m[1]!.trim()
  }
  return 'draft'
}

function Chip({
  label,
  active,
  disabled,
  onPress,
}: {
  label: string
  active: boolean
  disabled: boolean
  onPress: () => void
}) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      className={`mb-2 mr-2 rounded-md border px-3 py-1.5 ${
        active
          ? 'border-neutral-900 bg-neutral-900 dark:border-neutral-100 dark:bg-neutral-100'
          : 'border-neutral-200 bg-white dark:border-neutral-700 dark:bg-neutral-900'
      } ${disabled ? 'opacity-50' : ''}`}
    >
      <Text
        className={`text-xs ${
          active ? 'text-white dark:text-neutral-900' : 'text-neutral-700 dark:text-neutral-300'
        }`}
      >
        {label}
      </Text>
    </Pressable>
  )
}

function ActionButton({
  label,
  busy,
  disabled,
  onPress,
  tone = 'dark',
}: {
  label: string
  busy?: boolean
  disabled?: boolean
  onPress: () => void
  tone?: 'dark' | 'green' | 'red' | 'light'
}) {
  const toneClass =
    tone === 'green'
      ? 'bg-emerald-600 dark:bg-emerald-500'
      : tone === 'red'
        ? 'bg-red-600 dark:bg-red-500'
        : tone === 'light'
          ? 'bg-neutral-100 dark:bg-neutral-800'
          : 'bg-neutral-900 dark:bg-neutral-100'
  const textClass =
    tone === 'light'
      ? 'text-neutral-700 dark:text-neutral-300'
      : tone === 'dark'
        ? 'text-white dark:text-neutral-900'
        : 'text-white'
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled || busy}
      className={`mb-2 mr-2 flex-row items-center justify-center rounded-lg px-4 py-2.5 ${toneClass} ${
        disabled || busy ? 'opacity-50' : ''
      }`}
    >
      {busy ? (
        <ActivityIndicator
          size="small"
          color={tone === 'green' || tone === 'red' ? '#fff' : tokens.brand.DEFAULT}
        />
      ) : null}
      <Text className={`ml-2 text-sm font-semibold ${textClass}`}>{label}</Text>
    </Pressable>
  )
}

export function SpecAdvancedPanel({
  t,
  workspacePath,
  scope,
  spec,
  onSpecChange,
}: SpecAdvancedPanelProps) {
  const [tool, setTool] = useState<SpecAdvancedTool | null>(null)
  // 聚焦态:描边换墨档,几何不变(守门 102 要求有 JSX 站点就带 onFocus/focused)。
  const [focusedField, setFocusedField] = useState<string | null>(null)
  const [impactInput, setImpactInput] = useState('')
  const [impactBusy, setImpactBusy] = useState(false)
  const [impactError, setImpactError] = useState('')
  const [impact, setImpact] = useState<SpecImpactOutput | null>(null)
  const [patchBusy, setPatchBusy] = useState(false)
  const [patchError, setPatchError] = useState('')
  const [patch, setPatch] = useState<SpecApplyOutput | null>(null)
  const [previewBusy, setPreviewBusy] = useState(false)
  const [previewError, setPreviewError] = useState('')
  const [preview, setPreview] = useState<SpecApplyPreviewOutput | null>(null)
  const [applyConfirming, setApplyConfirming] = useState(false)
  const [applyBusy, setApplyBusy] = useState(false)
  const [applyError, setApplyError] = useState('')
  const [applied, setApplied] = useState<SpecApplyConfirmOutput | null>(null)
  const [reviewStatus, setReviewStatus] = useState(() => parseSpecStatus(spec))
  const [reviewComment, setReviewComment] = useState('')
  const [reviewBusy, setReviewBusy] = useState(false)
  const [reviewError, setReviewError] = useState('')
  const [reviewNotice, setReviewNotice] = useState('')
  const [branches, setBranches] = useState<SpecBranch[]>([])
  const [branchesBusy, setBranchesBusy] = useState(false)
  const [branchesError, setBranchesError] = useState('')
  const [branchName, setBranchName] = useState('')
  const [branchBaseVersion, setBranchBaseVersion] = useState('latest')
  const [branchBusy, setBranchBusy] = useState(false)
  const [branchError, setBranchError] = useState('')
  const [branchNotice, setBranchNotice] = useState('')
  const [branchDiff, setBranchDiff] = useState<SpecBranchDiffOutput | null>(null)
  const [branchDiffBusy, setBranchDiffBusy] = useState(false)
  const [branchDiffError, setBranchDiffError] = useState('')
  const [branchConfirm, setBranchConfirm] = useState<{
    type: 'merge' | 'abandon'
    name: string
  } | null>(null)

  const scopeKey = `${workspacePath}|${scope.type}|${scope.path ?? ''}`

  useEffect(() => {
    // 工作区或 scope 变了,上一组结果立即失效;不把旧文件/旧分支挂在新 scope 上。
    setTool(null)
    setImpact(null)
    setImpactError('')
    setPatch(null)
    setPatchError('')
    setPreview(null)
    setPreviewError('')
    setApplied(null)
    setApplyError('')
    setBranches([])
    setBranchesError('')
    setBranchName('')
    setBranchBaseVersion('latest')
    setBranchNotice('')
    setBranchDiff(null)
    setBranchDiffError('')
    setBranchConfirm(null)
    setReviewError('')
    setReviewNotice('')
  }, [scopeKey])

  useEffect(() => {
    setReviewStatus(parseSpecStatus(spec))
  }, [spec])

  useEffect(() => {
    // 补丁必须绑定生成时的 spec;父层换版本/评审回写后,旧 patch 不能再应用。
    setPatch(null)
    setPreview(null)
    setApplied(null)
    setPatchError('')
    setPreviewError('')
    setApplyError('')
    setApplyConfirming(false)
  }, [spec])

  const runImpact = useCallback(async () => {
    const path = workspacePath.trim()
    if (!path) {
      setImpactError(t('spec.generateNoWorkspace'))
      return
    }
    if (!impactInput.trim()) {
      setImpactError(t('spec.impactEmpty'))
      return
    }
    setImpactBusy(true)
    setImpactError('')
    try {
      const res = await analyzeSpecImpact({
        workspacePath: path,
        scope,
        proposedChanges: impactInput.trim(),
      })
      if (!res.success || !res.data) {
        setImpactError(res.error || t('spec.impactFailed'))
        return
      }
      setImpact(res.data)
    } catch (e) {
      setImpactError(toFriendlyOr(e, t('spec.impactFailed')))
    } finally {
      setImpactBusy(false)
    }
  }, [impactInput, scope, t, workspacePath])

  const runPatch = useCallback(async () => {
    const path = workspacePath.trim()
    if (!path) {
      setPatchError(t('spec.generateNoWorkspace'))
      return
    }
    if (!spec.trim()) {
      setPatchError(t('spec.applyNoSpec'))
      return
    }
    setPatchBusy(true)
    setPatchError('')
    setPreviewError('')
    setPatch(null)
    setPreview(null)
    setApplied(null)
    setApplyError('')
    setApplyConfirming(false)
    try {
      const res = await generateSpecPatch({ workspacePath: path, scope, newSpec: spec })
      if (!res.success || !res.data?.patch) {
        setPatchError(res.error || t('spec.applyFailed'))
        return
      }
      setPatch(res.data)
      setPreviewBusy(true)
      try {
        const p = await previewSpecPatch({
          workspacePath: path,
          patch: res.data.patch,
          affectedFiles: res.data.affectedFiles,
        })
        if (!p.success || !p.data) {
          setPreviewError(p.error || t('spec.applyPreviewFailed'))
          return
        }
        setPreview(p.data)
      } catch (e) {
        setPreviewError(toFriendlyOr(e, t('spec.applyPreviewFailed')))
      } finally {
        setPreviewBusy(false)
      }
    } catch (e) {
      setPatchError(toFriendlyOr(e, t('spec.applyFailed')))
    } finally {
      setPatchBusy(false)
    }
  }, [scope, spec, t, workspacePath])

  const runApply = useCallback(async () => {
    const path = workspacePath.trim()
    if (!path || !patch || !preview) return
    setApplyBusy(true)
    setApplyError('')
    try {
      const res = await confirmSpecPatch({
        workspacePath: path,
        patch: patch.patch,
        affectedFiles: patch.affectedFiles,
      })
      if (!res.success || !res.data) {
        setApplyError(res.error || t('spec.applyFailed'))
        return
      }
      setApplied(res.data)
      setApplyConfirming(false)
      setPatch(null)
      setPreview(null)
    } catch (e) {
      setApplyError(toFriendlyOr(e, t('spec.applyFailed')))
    } finally {
      setApplyBusy(false)
    }
  }, [patch, preview, t, workspacePath])

  const runReview = useCallback(
    async (action: 'submit' | 'approve' | 'reject') => {
      const path = workspacePath.trim()
      if (!path) {
        setReviewError(t('spec.generateNoWorkspace'))
        return
      }
      if (!spec.trim()) {
        setReviewError(t('spec.reviewNoSpec'))
        return
      }
      setReviewBusy(true)
      setReviewError('')
      setReviewNotice('')
      try {
        const input = { workspacePath: path, scope }
        const res =
          action === 'submit'
            ? await submitSpecReview(input)
            : action === 'approve'
              ? await approveSpecReview(input)
              : await rejectSpecReview({
                  ...input,
                  comment: reviewComment.trim() || undefined,
                })
        if (!res.success || !res.data) {
          setReviewError(res.error || t('spec.reviewFailed'))
          return
        }
        setReviewStatus(
          res.data.status ||
            (action === 'submit'
              ? 'pending_review'
              : action === 'approve'
                ? 'approved'
                : 'rejected'),
        )
        if (res.data.spec) onSpecChange?.(res.data.spec)
        setReviewNotice(
          t(
            action === 'submit'
              ? 'spec.reviewSubmitted'
              : action === 'approve'
                ? 'spec.reviewApproved'
                : 'spec.reviewRejected',
          ),
        )
        setReviewComment('')
      } catch (e) {
        setReviewError(toFriendlyOr(e, t('spec.reviewFailed')))
      } finally {
        setReviewBusy(false)
      }
    },
    [onSpecChange, reviewComment, scope, spec, t, workspacePath],
  )

  const refreshBranches = useCallback(async () => {
    const path = workspacePath.trim()
    if (!path) {
      setBranchesError(t('spec.generateNoWorkspace'))
      return
    }
    setBranchesBusy(true)
    setBranchesError('')
    try {
      const res = await listSpecBranches(path)
      if (!res.success || !res.data) {
        setBranchesError(res.error || t('spec.branchFailed'))
        return
      }
      setBranches(res.data.branches)
    } catch (e) {
      setBranchesError(toFriendlyOr(e, t('spec.branchFailed')))
    } finally {
      setBranchesBusy(false)
    }
  }, [t, workspacePath])

  const runCreateBranch = useCallback(async () => {
    const path = workspacePath.trim()
    if (!path) {
      setBranchError(t('spec.generateNoWorkspace'))
      return
    }
    if (!branchName.trim()) {
      setBranchError(t('spec.branchNamePlaceholder'))
      return
    }
    setBranchBusy(true)
    setBranchError('')
    setBranchNotice('')
    try {
      const res = await createSpecBranch({
        workspacePath: path,
        scope,
        branchName: branchName.trim(),
        baseVersion: branchBaseVersion.trim() || 'latest',
      })
      if (!res.success || !res.data) {
        setBranchError(res.error || t('spec.branchFailed'))
        return
      }
      setBranchName('')
      setBranchBaseVersion('latest')
      setBranchNotice(t('spec.branchCreated', { name: res.data.name }))
      void refreshBranches()
    } catch (e) {
      setBranchError(toFriendlyOr(e, t('spec.branchFailed')))
    } finally {
      setBranchBusy(false)
    }
  }, [branchBaseVersion, branchName, refreshBranches, scope, t, workspacePath])

  const runBranchDiff = useCallback(
    async (name: string) => {
      const path = workspacePath.trim()
      if (!path) {
        setBranchDiffError(t('spec.generateNoWorkspace'))
        return
      }
      setBranchDiffBusy(true)
      setBranchDiffError('')
      setBranchDiff(null)
      try {
        const res = await diffSpecBranch({ workspacePath: path, scope, branchName: name })
        if (!res.success || !res.data) {
          setBranchDiffError(res.error || t('spec.branchDiffFailed'))
          return
        }
        setBranchDiff(res.data)
      } catch (e) {
        setBranchDiffError(toFriendlyOr(e, t('spec.branchDiffFailed')))
      } finally {
        setBranchDiffBusy(false)
      }
    },
    [scope, t, workspacePath],
  )

  const runBranchAction = useCallback(async () => {
    const path = workspacePath.trim()
    if (!path || !branchConfirm) return
    setBranchBusy(true)
    setBranchError('')
    setBranchNotice('')
    try {
      const input = { workspacePath: path, scope, branchName: branchConfirm.name }
      if (branchConfirm.type === 'merge') {
        const res = await mergeSpecBranch(input)
        if (!res.success || !res.data) {
          setBranchError(res.error || t('spec.branchFailed'))
          return
        }
        setBranchNotice(
          res.data.conflicts.length > 0
            ? t('spec.branchMergeConflicts', { count: res.data.conflicts.length })
            : t('spec.branchMerged'),
        )
      } else {
        const res = await abandonSpecBranch(input)
        if (!res.success || !res.data) {
          setBranchError(res.error || t('spec.branchFailed'))
          return
        }
        setBranchNotice(t('spec.branchAbandoned'))
      }
      setBranchConfirm(null)
      void refreshBranches()
    } catch (e) {
      setBranchError(toFriendlyOr(e, t('spec.branchFailed')))
    } finally {
      setBranchBusy(false)
    }
  }, [branchConfirm, refreshBranches, scope, t, workspacePath])

  const onToggleTool = useCallback(
    (next: SpecAdvancedTool) => {
      if (tool === next) {
        setTool(null)
        return
      }
      setTool(next)
      if (next === 'branch') void refreshBranches()
    },
    [refreshBranches, tool],
  )

  return (
    <View className="mt-4 rounded-2xl border border-neutral-200 bg-white p-4 dark:border-neutral-800 dark:bg-neutral-900">
      <Text className="text-base font-semibold text-neutral-900 dark:text-neutral-100">
        {t('spec.advancedTitle')}
      </Text>
      <Text className="mt-1 text-xs leading-5 text-neutral-500 dark:text-neutral-400">
        {t('spec.advancedHint')}
      </Text>

      <View className="mt-3 flex-row flex-wrap">
        {TOOLS.map((item) => (
          <Chip
            key={item.key}
            label={t(item.label)}
            active={tool === item.key}
            disabled={branchBusy}
            onPress={() => onToggleTool(item.key)}
          />
        ))}
      </View>

      {tool === 'impact' ? (
        <View className="mt-1 rounded-lg bg-neutral-50 p-3 dark:bg-neutral-950">
          <Text className="text-xs font-semibold text-neutral-900 dark:text-neutral-100">
            {t('spec.impactTitle')}
          </Text>
          <TextInput
            value={impactInput}
            onChangeText={setImpactInput}
            multiline
            numberOfLines={4}
            textAlignVertical="top"
            placeholder={t('spec.impactPlaceholder')}
            placeholderTextColor={tokens.text.secondary}
            onFocus={() => setFocusedField('impact')}
            onBlur={() => setFocusedField(null)}
            style={focusedField === 'impact' ? { borderColor: tokens.text.primary } : undefined}
            className="mt-2 min-h-24 rounded-lg border border-neutral-200 bg-white px-3 py-2 text-sm text-neutral-900 dark:border-neutral-700 dark:bg-neutral-900 dark:text-neutral-100"
          />
          <View className="mt-2 flex-row flex-wrap">
            <ActionButton
              label={t(impactBusy ? 'spec.impactRunning' : 'spec.impactRun')}
              busy={impactBusy}
              onPress={() => void runImpact()}
            />
          </View>
          {impactError ? (
            <Text className="mt-1 text-xs text-red-600 dark:text-red-400">{impactError}</Text>
          ) : null}
          {impact ? (
            <View className="mt-2">
              <Text className="text-xs font-medium text-neutral-900 dark:text-neutral-100">
                {t('spec.impactRisk', {
                  risk: t(RISK_LABEL[impact.riskLevel] ?? impact.riskLevel),
                })}
              </Text>
              {impact.affectedFiles.length > 0 ? (
                <Text className="mt-1 text-xs text-neutral-500 dark:text-neutral-400">
                  {t('spec.impactAffectedFiles')}: {impact.affectedFiles.join(', ')}
                </Text>
              ) : null}
              {impact.affectedTests.length > 0 ? (
                <Text className="mt-1 text-xs text-neutral-500 dark:text-neutral-400">
                  {t('spec.impactAffectedTests')}: {impact.affectedTests.join(', ')}
                </Text>
              ) : null}
              {impact.downstreamSpecs.length > 0 ? (
                <Text className="mt-1 text-xs text-neutral-500 dark:text-neutral-400">
                  {t('spec.impactDownstreamSpecs')}: {impact.downstreamSpecs.join(', ')}
                </Text>
              ) : null}
              {impact.affectedFiles.length === 0 &&
              impact.affectedTests.length === 0 &&
              impact.downstreamSpecs.length === 0 ? (
                <Text className="mt-1 text-xs text-neutral-500 dark:text-neutral-400">
                  {t('spec.impactNone')}
                </Text>
              ) : null}
              {impact.llmAnalysis.summary ? (
                <Text className="mt-2 text-xs leading-5 text-neutral-700 dark:text-neutral-300">
                  {t('spec.impactSummary')}: {impact.llmAnalysis.summary}
                </Text>
              ) : null}
              {impact.llmAnalysis.riskReason ? (
                <Text className="mt-1 text-xs leading-5 text-neutral-700 dark:text-neutral-300">
                  {t('spec.impactRiskReason')}: {impact.llmAnalysis.riskReason}
                </Text>
              ) : null}
              {impact.recommendations.length > 0 ? (
                <Text className="mt-1 text-xs leading-5 text-neutral-700 dark:text-neutral-300">
                  {t('spec.impactRecommendations')}: {impact.recommendations.join('；')}
                </Text>
              ) : null}
              {impact.llmAnalysis.message ? (
                <Text className="mt-1 text-xs text-neutral-500 dark:text-neutral-400">
                  {impact.llmAnalysis.message}
                </Text>
              ) : null}
            </View>
          ) : null}
        </View>
      ) : null}

      {tool === 'apply' ? (
        <View className="mt-1 rounded-lg bg-neutral-50 p-3 dark:bg-neutral-950">
          <Text className="text-xs font-semibold text-neutral-900 dark:text-neutral-100">
            {t('spec.applyTitle')}
          </Text>
          {!spec.trim() ? (
            <Text className="mt-2 text-xs text-neutral-500 dark:text-neutral-400">
              {t('spec.applyNoSpec')}
            </Text>
          ) : (
            <>
              <View className="mt-2 flex-row flex-wrap">
                <ActionButton
                  label={t(patchBusy ? 'spec.applyGenerating' : 'spec.applyGenerate')}
                  busy={patchBusy}
                  onPress={() => void runPatch()}
                />
              </View>
              {patchError ? (
                <Text className="mt-1 text-xs text-red-600 dark:text-red-400">{patchError}</Text>
              ) : null}
              {previewBusy ? (
                <View className="mt-2 flex-row items-center">
                  <ActivityIndicator size="small" color={tokens.brand.DEFAULT} />
                  <Text className="ml-2 text-xs text-neutral-500 dark:text-neutral-400">
                    {t('spec.applyPreviewing')}
                  </Text>
                </View>
              ) : null}
              {previewError ? (
                <Text className="mt-1 text-xs text-red-600 dark:text-red-400">{previewError}</Text>
              ) : null}
              {patch ? (
                <View className="mt-2">
                  <Text className="text-xs text-neutral-500 dark:text-neutral-400">
                    {t('spec.impactAffectedFiles')}: {patch.affectedFiles.join(', ') || '—'}
                  </Text>
                  {preview ? (
                    <View className="mt-1">
                      {preview.files.map((file) => (
                        <Text
                          key={file.path}
                          className="mt-0.5 text-xs text-neutral-500 dark:text-neutral-400"
                        >
                          {file.path} · {file.originalLines}→{file.patchedLines} ·{' '}
                          {file.status === 'modified'
                            ? t('spec.applyPreviewModified')
                            : t('spec.applyPreviewUnchanged')}
                        </Text>
                      ))}
                    </View>
                  ) : null}
                  <Text
                    selectable
                    className="mt-2 text-xs leading-5 text-neutral-700 dark:text-neutral-300"
                    style={{
                      fontFamily: Platform.select({ ios: 'Menlo', android: 'monospace' }),
                    }}
                  >
                    {patch.patch}
                  </Text>
                  {preview && !applied ? (
                    <>
                      <View className="mt-2 flex-row flex-wrap">
                        <ActionButton
                          label={t('spec.applyConfirm')}
                          onPress={() => setApplyConfirming(true)}
                        />
                      </View>
                      {applyConfirming ? (
                        <View className="mt-1 rounded-md border border-amber-300 bg-amber-50 p-2 dark:border-amber-700 dark:bg-amber-950">
                          <Text className="text-xs text-amber-800 dark:text-amber-200">
                            {t('spec.applyConfirmHint')}
                          </Text>
                          <View className="mt-2 flex-row flex-wrap">
                            <ActionButton
                              label={t(applyBusy ? 'spec.applyApplying' : 'spec.applyConfirmYes')}
                              busy={applyBusy}
                              tone="green"
                              onPress={() => void runApply()}
                            />
                            <ActionButton
                              label={t('spec.applyCancel')}
                              tone="light"
                              onPress={() => setApplyConfirming(false)}
                            />
                          </View>
                        </View>
                      ) : null}
                    </>
                  ) : null}
                </View>
              ) : null}
              {applyError ? (
                <Text className="mt-1 text-xs text-red-600 dark:text-red-400">{applyError}</Text>
              ) : null}
              {applied ? (
                <>
                  <Text className="mt-2 text-xs text-emerald-600 dark:text-emerald-400">
                    {t('spec.applyApplied', {
                      applied: applied.applied.length,
                      failed: applied.failed.length,
                      backup: applied.backupDir,
                    })}
                  </Text>
                  {applied.failed.length > 0 ? (
                    <Text className="mt-1 text-xs text-red-600 dark:text-red-400">
                      {applied.failed.map((item) => `${item.path}: ${item.error}`).join('\n')}
                    </Text>
                  ) : null}
                </>
              ) : null}
            </>
          )}
        </View>
      ) : null}

      {tool === 'review' ? (
        <View className="mt-1 rounded-lg bg-neutral-50 p-3 dark:bg-neutral-950">
          <Text className="text-xs font-semibold text-neutral-900 dark:text-neutral-100">
            {t('spec.reviewTitle')}
          </Text>
          <Text className="mt-1 text-xs text-neutral-500 dark:text-neutral-400">
            {t('spec.reviewStatus', {
              status: t(STATUS_LABEL[reviewStatus] ?? reviewStatus),
            })}
          </Text>
          {!spec.trim() ? (
            <Text className="mt-2 text-xs text-neutral-500 dark:text-neutral-400">
              {t('spec.reviewNoSpec')}
            </Text>
          ) : (
            <>
              <View className="mt-2 flex-row flex-wrap">
                {(reviewStatus === 'draft' || reviewStatus === 'rejected') && (
                  <ActionButton
                    label={t(reviewBusy ? 'spec.reviewSubmitting' : 'spec.reviewSubmit')}
                    busy={reviewBusy}
                    onPress={() => void runReview('submit')}
                  />
                )}
                {reviewStatus === 'pending_review' && (
                  <>
                    <ActionButton
                      label={t('spec.reviewApprove')}
                      busy={reviewBusy}
                      tone="green"
                      onPress={() => void runReview('approve')}
                    />
                    <ActionButton
                      label={t('spec.reviewReject')}
                      busy={reviewBusy}
                      tone="red"
                      onPress={() => void runReview('reject')}
                    />
                  </>
                )}
              </View>
              {reviewStatus === 'pending_review' ? (
                <TextInput
                  value={reviewComment}
                  onChangeText={setReviewComment}
                  placeholder={t('spec.reviewCommentPlaceholder')}
                  placeholderTextColor={tokens.text.secondary}
                  onFocus={() => setFocusedField('reviewComment')}
                  onBlur={() => setFocusedField(null)}
                  style={
                    focusedField === 'reviewComment'
                      ? { borderColor: tokens.text.primary }
                      : undefined
                  }
                  className="mt-1 rounded-lg border border-neutral-200 bg-white px-3 py-2 text-sm text-neutral-900 dark:border-neutral-700 dark:bg-neutral-900 dark:text-neutral-100"
                />
              ) : null}
              {reviewStatus === 'approved' || reviewStatus === 'rejected' ? (
                <Text className="mt-2 text-xs text-neutral-500 dark:text-neutral-400">
                  {t('spec.reviewFinished')}
                </Text>
              ) : null}
              {reviewError ? (
                <Text className="mt-1 text-xs text-red-600 dark:text-red-400">{reviewError}</Text>
              ) : null}
              {reviewNotice ? (
                <Text className="mt-1 text-xs text-emerald-600 dark:text-emerald-400">
                  {reviewNotice}
                </Text>
              ) : null}
            </>
          )}
        </View>
      ) : null}

      {tool === 'branch' ? (
        <View className="mt-1 rounded-lg bg-neutral-50 p-3 dark:bg-neutral-950">
          <Text className="text-xs font-semibold text-neutral-900 dark:text-neutral-100">
            {t('spec.branchTitle')}
          </Text>
          {branchesBusy ? (
            <View className="mt-2 flex-row items-center">
              <ActivityIndicator size="small" color={tokens.brand.DEFAULT} />
              <Text className="ml-2 text-xs text-neutral-500 dark:text-neutral-400">
                {t('common.loading')}
              </Text>
            </View>
          ) : null}
          {branchesError ? (
            <Text className="mt-1 text-xs text-red-600 dark:text-red-400">{branchesError}</Text>
          ) : null}
          {!branchesBusy && branches.length === 0 && !branchesError ? (
            <Text className="mt-1 text-xs text-neutral-500 dark:text-neutral-400">
              {t('spec.branchEmpty')}
            </Text>
          ) : null}
          {branches.map((branch) => (
            <View
              key={branch.specId}
              className="mt-2 rounded-md border border-neutral-200 bg-white p-2 dark:border-neutral-800 dark:bg-neutral-900"
            >
              <View className="flex-row items-center justify-between">
                <Text className="text-xs font-medium text-neutral-900 dark:text-neutral-100">
                  {branch.name}
                </Text>
                <Text className="text-xs text-neutral-500 dark:text-neutral-400">
                  {t(BRANCH_STATUS_LABEL[branch.status] ?? branch.status)}
                </Text>
              </View>
              <Text className="mt-1 text-xs text-neutral-500 dark:text-neutral-400">
                {t('spec.branchCurrent', { version: branch.currentVersion })}
              </Text>
              {branch.status === 'active' ? (
                <View className="mt-1 flex-row flex-wrap">
                  <ActionButton
                    label={t('spec.branchDiff')}
                    busy={branchDiffBusy}
                    tone="light"
                    onPress={() => void runBranchDiff(branch.name)}
                  />
                  <ActionButton
                    label={t('spec.branchMerge')}
                    busy={branchBusy}
                    onPress={() => setBranchConfirm({ type: 'merge', name: branch.name })}
                  />
                  <ActionButton
                    label={t('spec.branchAbandon')}
                    busy={branchBusy}
                    tone="red"
                    onPress={() => setBranchConfirm({ type: 'abandon', name: branch.name })}
                  />
                </View>
              ) : null}
            </View>
          ))}
          {branchDiffBusy ? (
            <View className="mt-2 flex-row items-center">
              <ActivityIndicator size="small" color={tokens.brand.DEFAULT} />
              <Text className="ml-2 text-xs text-neutral-500 dark:text-neutral-400">
                {t('common.loading')}
              </Text>
            </View>
          ) : null}
          {branchDiffError ? (
            <Text className="mt-1 text-xs text-red-600 dark:text-red-400">{branchDiffError}</Text>
          ) : null}
          {branchDiff ? (
            <View className="mt-2 rounded-md border border-neutral-200 bg-white p-2 dark:border-neutral-800 dark:bg-neutral-900">
              <Text className="text-xs font-semibold text-neutral-900 dark:text-neutral-100">
                {t('spec.branchDiffTitle')} · {branchDiff.branchName}
              </Text>
              <Text className="mt-1 text-xs text-neutral-500 dark:text-neutral-400">
                {t('spec.diffSummary', {
                  added: branchDiff.addedLines,
                  removed: branchDiff.removedLines,
                })}
              </Text>
              <Text
                selectable
                className="mt-1 text-xs leading-5 text-neutral-700 dark:text-neutral-300"
                style={{
                  fontFamily: Platform.select({ ios: 'Menlo', android: 'monospace' }),
                }}
              >
                {branchDiff.diff || t('spec.diffEmpty')}
              </Text>
            </View>
          ) : null}
          {branchConfirm ? (
            <View className="mt-2 rounded-md border border-amber-300 bg-amber-50 p-2 dark:border-amber-700 dark:bg-amber-950">
              <Text className="text-xs text-amber-800 dark:text-amber-200">
                {t(
                  branchConfirm.type === 'merge'
                    ? 'spec.branchMergeConfirm'
                    : 'spec.branchAbandonConfirm',
                  { name: branchConfirm.name },
                )}
              </Text>
              <View className="mt-2 flex-row flex-wrap">
                <ActionButton
                  label={t(branchBusy ? 'common.loading' : 'spec.branchConfirmYes')}
                  busy={branchBusy}
                  tone={branchConfirm.type === 'merge' ? 'green' : 'red'}
                  onPress={() => void runBranchAction()}
                />
                <ActionButton
                  label={t('spec.branchCancel')}
                  tone="light"
                  onPress={() => setBranchConfirm(null)}
                />
              </View>
            </View>
          ) : null}
          <TextInput
            value={branchName}
            onChangeText={setBranchName}
            autoCapitalize="none"
            autoCorrect={false}
            placeholder={t('spec.branchNamePlaceholder')}
            placeholderTextColor={tokens.text.secondary}
            onFocus={() => setFocusedField('branchName')}
            onBlur={() => setFocusedField(null)}
            style={focusedField === 'branchName' ? { borderColor: tokens.text.primary } : undefined}
            className="mt-2 rounded-lg border border-neutral-200 bg-white px-3 py-2 text-sm text-neutral-900 dark:border-neutral-700 dark:bg-neutral-900 dark:text-neutral-100"
          />
          <Text className="mt-2 text-xs text-neutral-500 dark:text-neutral-400">
            {t('spec.branchBaseVersion')}
          </Text>
          <TextInput
            value={branchBaseVersion}
            onChangeText={setBranchBaseVersion}
            autoCapitalize="none"
            autoCorrect={false}
            placeholder={t('spec.branchBaseVersionPlaceholder')}
            placeholderTextColor={tokens.text.secondary}
            onFocus={() => setFocusedField('branchBaseVersion')}
            onBlur={() => setFocusedField(null)}
            style={
              focusedField === 'branchBaseVersion'
                ? { borderColor: tokens.text.primary }
                : undefined
            }
            className="mt-1 rounded-lg border border-neutral-200 bg-white px-3 py-2 text-sm text-neutral-900 dark:border-neutral-700 dark:bg-neutral-900 dark:text-neutral-100"
          />
          <View className="mt-2 flex-row flex-wrap">
            <ActionButton
              label={t(branchBusy ? 'spec.branchCreating' : 'spec.branchCreate')}
              busy={branchBusy}
              onPress={() => void runCreateBranch()}
            />
          </View>
          {branchError ? (
            <Text className="mt-1 text-xs text-red-600 dark:text-red-400">{branchError}</Text>
          ) : null}
          {branchNotice ? (
            <Text className="mt-1 text-xs text-emerald-600 dark:text-emerald-400">
              {branchNotice}
            </Text>
          ) : null}
        </View>
      ) : null}
    </View>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
