// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * Spec 运维面板（2026-12-06 继续原生接入）。
 *
 * 覆盖 Web `SpecPipelineTab` 与 watch 操作：
 *   1. 全流程流水线：保存当前 Spec，按阶段执行；默认不自动提交；
 *   2. 流水线状态：按 pipelineId 查询是否执行过；
 *   3. 流水线回滚：按 backupDir 二次确认后恢复；
 *   4. 文件监听：刷新、启动、停止服务端 watcher。
 *
 * 全流程流水线会写工作区；自动提交只在用户显式打开后发生。所有写动作都有
 * 二次确认，避免手机误触直接落盘/提交。
 */
import { useCallback, useEffect, useState } from 'react'
import { Tappable } from '@ihui/ui-native'
import { ActivityIndicator, Text, TextInput, View } from 'react-native'
import {
  getSpecPipelineStatus,
  getSpecWatchStatus,
  loadSpecVersion,
  rollbackSpecPipeline,
  runSpecFullPipeline,
  startSpecWatch,
  stopSpecWatch,
  type SpecFullPipelineOutput,
  type SpecPipelineStatusOutput,
  type SpecPipelineRollbackOutput,
  type SpecScopeType,
  type SpecWatchStatusOutput,
} from '@ihui/api-client'
import { toFriendlyOr } from '@ihui/shared/utils'
import type { TFunction } from '@ihui/types'

import { tokens } from '../../theme/active-tokens'

export interface SpecOpsPanelProps {
  t: TFunction
  workspacePath: string
  scope: { type: SpecScopeType; path?: string }
  spec: string
  onSpecChange?: (spec: string) => void
}

type OpsTool = 'pipeline' | 'watch'

const STAGE_LABEL: Record<string, string> = {
  apply_spec: 'spec.pipelineStageApplySpec',
  apply_patch: 'spec.pipelineStageApplyPatch',
  typecheck: 'spec.pipelineStageTypecheck',
  test: 'spec.pipelineStageTest',
  commit: 'spec.pipelineStageCommit',
}

const STAGE_STATUS_LABEL: Record<string, string> = {
  pending: 'spec.pipelineStatusPending',
  running: 'spec.pipelineStatusRunning',
  success: 'spec.pipelineStatusSuccess',
  failed: 'spec.pipelineStageFailed',
  skipped: 'spec.pipelineStatusSkipped',
}

function PipelineResultView({
  t,
  result,
}: {
  t: TFunction
  result: SpecFullPipelineOutput | SpecPipelineStatusOutput
}) {
  const statusKey =
    result.overallStatus === 'success'
      ? 'spec.pipelineStatusSuccess'
      : result.overallStatus === 'failed'
        ? 'spec.pipelineStageFailed'
        : result.overallStatus === 'partial'
          ? 'spec.pipelineStatusPartial'
          : 'spec.pipelineStatusRunning'
  return (
    <View className="mt-2 rounded-lg bg-neutral-50 p-2.5 dark:bg-neutral-950">
      <Text className="text-xs font-semibold text-neutral-900 dark:text-neutral-100">
        {t('spec.pipelineStages')}: {t(statusKey)}
        {result.pipelineId ? ` · ID ${result.pipelineId}` : ''}
      </Text>
      {result.stages.map((stage) => {
        const stageLabel = STAGE_LABEL[stage.name]
        const stageStatusLabel = STAGE_STATUS_LABEL[stage.status]
        return (
          <View key={stage.name} className="mt-1.5">
            <Text className="text-xs text-neutral-700 dark:text-neutral-300">
              {stageLabel ? t(stageLabel) : stage.name} ·{' '}
              {stageStatusLabel ? t(stageStatusLabel) : stage.status}
            </Text>
            {stage.log ? (
              <Text className="mt-0.5 text-caption text-neutral-500 dark:text-neutral-400">
                {stage.log}
              </Text>
            ) : null}
          </View>
        )
      })}
      {result.backupDir ? (
        <Text selectable className="mt-2 text-caption text-neutral-500 dark:text-neutral-400">
          {t('spec.pipelineBackup')}: {result.backupDir}
        </Text>
      ) : null}
      {result.commitSha ? (
        <Text selectable className="mt-0.5 text-caption text-neutral-500 dark:text-neutral-400">
          {t('spec.pipelineCommit')}: {result.commitSha}
        </Text>
      ) : null}
      {result.error ? (
        <Text className="mt-1 text-xs text-red-600 dark:text-red-400">{result.error}</Text>
      ) : null}
    </View>
  )
}

export function SpecOpsPanel({ t, workspacePath, scope, spec, onSpecChange }: SpecOpsPanelProps) {
  const [tool, setTool] = useState<OpsTool>('pipeline')
  // 聚焦态:描边换墨档,几何不变(守门 102 要求有 JSX 站点就带 onFocus/focused)。
  const [focusedField, setFocusedField] = useState<string | null>(null)
  const [autoCommit, setAutoCommit] = useState(false)
  const [pipelineConfirm, setPipelineConfirm] = useState(false)
  const [pipelineBusy, setPipelineBusy] = useState(false)
  const [pipelineError, setPipelineError] = useState('')
  const [pipelineResult, setPipelineResult] = useState<SpecFullPipelineOutput | null>(null)
  const [statusId, setStatusId] = useState('')
  const [statusBusy, setStatusBusy] = useState(false)
  const [statusError, setStatusError] = useState('')
  const [statusResult, setStatusResult] = useState<SpecPipelineStatusOutput | null>(null)
  const [rollbackConfirm, setRollbackConfirm] = useState(false)
  const [rollbackBusy, setRollbackBusy] = useState(false)
  const [rollbackError, setRollbackError] = useState('')
  const [rollbackResult, setRollbackResult] = useState<SpecPipelineRollbackOutput | null>(null)
  const [watchBusy, setWatchBusy] = useState(false)
  const [watchError, setWatchError] = useState('')
  const [watchStatus, setWatchStatus] = useState<SpecWatchStatusOutput | null>(null)
  const [watchStopId, setWatchStopId] = useState('')

  const requireWorkspace = useCallback((): string | null => {
    const path = workspacePath.trim()
    if (!path) {
      setPipelineError(t('spec.generateNoWorkspace'))
      return null
    }
    return path
  }, [t, workspacePath])

  const loadWatch = useCallback(async () => {
    if (!workspacePath.trim()) {
      setWatchError(t('spec.generateNoWorkspace'))
      return
    }
    setWatchBusy(true)
    setWatchError('')
    try {
      const res = await getSpecWatchStatus()
      if (!res.success || !res.data) {
        setWatchError(res.error || t('spec.watchFailed'))
        return
      }
      setWatchStatus(res.data)
    } catch (e) {
      setWatchError(toFriendlyOr(e, t('spec.watchFailed')))
    } finally {
      setWatchBusy(false)
    }
  }, [t, workspacePath])

  useEffect(() => {
    if (tool === 'watch') void loadWatch()
  }, [loadWatch, tool])

  useEffect(() => {
    // 流水线/监听结果绑定当前工作区与 scope，换目标后不能拿旧备份回滚新工作区。
    setPipelineResult(null)
    setStatusResult(null)
    setStatusId('')
    setRollbackResult(null)
    setWatchStatus(null)
    setPipelineError('')
    setWatchError('')
    setPipelineConfirm(false)
    setRollbackConfirm(false)
  }, [scope.path, scope.type, workspacePath])

  const runPipeline = useCallback(async () => {
    const path = requireWorkspace()
    if (!path) return
    if (!spec.trim()) {
      setPipelineError(t('spec.pipelineEmpty'))
      return
    }
    if (!pipelineConfirm) {
      setPipelineConfirm(true)
      setPipelineError('')
      return
    }
    setPipelineConfirm(false)
    setPipelineBusy(true)
    setPipelineError('')
    setRollbackConfirm(false)
    setRollbackResult(null)
    try {
      const res = await runSpecFullPipeline({
        workspacePath: path,
        scope,
        newSpec: spec,
        autoCommit,
      })
      if (!res.success || !res.data) {
        setPipelineError(res.error || t('spec.pipelineFailed'))
        return
      }
      setPipelineResult(res.data)
      setStatusId(res.data.pipelineId)
    } catch (e) {
      setPipelineError(toFriendlyOr(e, t('spec.pipelineFailed')))
    } finally {
      setPipelineBusy(false)
    }
  }, [autoCommit, pipelineConfirm, requireWorkspace, scope, spec, t])

  const queryStatus = useCallback(async () => {
    const path = requireWorkspace()
    if (!path) return
    if (!statusId.trim()) {
      setStatusError(t('spec.pipelineStatusEmpty'))
      return
    }
    setStatusBusy(true)
    setStatusError('')
    try {
      const res = await getSpecPipelineStatus({
        workspacePath: path,
        scope,
        pipelineId: statusId.trim(),
      })
      if (!res.success || !res.data) {
        setStatusError(res.error || t('spec.pipelineStatusFailed'))
        return
      }
      setStatusResult(res.data)
    } catch (e) {
      setStatusError(toFriendlyOr(e, t('spec.pipelineStatusFailed')))
    } finally {
      setStatusBusy(false)
    }
  }, [requireWorkspace, scope, statusId, t])

  const rollback = useCallback(async () => {
    const path = requireWorkspace()
    if (!path) return
    const backupDir = pipelineResult?.backupDir
    if (!backupDir) {
      setRollbackError(t('spec.pipelineRollbackFailed'))
      return
    }
    if (!rollbackConfirm) {
      setRollbackConfirm(true)
      setRollbackError('')
      return
    }
    setRollbackConfirm(false)
    setRollbackBusy(true)
    setRollbackError('')
    try {
      const res = await rollbackSpecPipeline({ workspacePath: path, backupDir })
      if (!res.success || !res.data) {
        setRollbackError(res.error || t('spec.pipelineRollbackFailed'))
        return
      }
      setRollbackResult(res.data)
      if (res.data.rolled > 0) {
        const loaded = await loadSpecVersion({
          workspacePath: path,
          scope,
          version: 'latest',
        })
        if (loaded.success && loaded.data?.spec) {
          onSpecChange?.(loaded.data.spec)
        } else {
          setRollbackError(loaded.error || t('spec.loadFailed'))
        }
      }
    } catch (e) {
      setRollbackError(toFriendlyOr(e, t('spec.pipelineRollbackFailed')))
    } finally {
      setRollbackBusy(false)
    }
  }, [pipelineResult?.backupDir, requireWorkspace, rollbackConfirm, scope, onSpecChange, t])

  const startWatch = useCallback(async () => {
    const path = requireWorkspace()
    if (!path) return
    setWatchBusy(true)
    setWatchError('')
    try {
      const res = await startSpecWatch({ workspacePath: path, scope })
      if (!res.success || !res.data) {
        setWatchError(res.error || t('spec.watchFailed'))
        return
      }
      if (res.data.error) {
        setWatchError(res.data.error)
        return
      }
      await loadWatch()
    } catch (e) {
      setWatchError(toFriendlyOr(e, t('spec.watchFailed')))
    } finally {
      setWatchBusy(false)
    }
  }, [loadWatch, requireWorkspace, scope, t])

  const stopWatch = useCallback(
    async (watchId: string) => {
      setWatchStopId(watchId)
      setWatchError('')
      try {
        const res = await stopSpecWatch(watchId)
        if (!res.success) {
          setWatchError(res.error || t('spec.watchFailed'))
          return
        }
        await loadWatch()
      } catch (e) {
        setWatchError(toFriendlyOr(e, t('spec.watchFailed')))
      } finally {
        setWatchStopId('')
      }
    },
    [loadWatch, t],
  )

  return (
    <View className="mt-4 rounded-xl border border-neutral-200 bg-white p-4 dark:border-neutral-800 dark:bg-neutral-900">
      <Text className="text-sm font-semibold text-neutral-900 dark:text-neutral-100">
        {t('spec.opsTitle')}
      </Text>
      <Text className="mt-1 text-xs leading-5 text-neutral-500 dark:text-neutral-400">
        {t('spec.opsHint')}
      </Text>
      <View className="mt-2 flex-row flex-wrap">
        {(
          [
            { key: 'pipeline', label: 'spec.opsPipeline' },
            { key: 'watch', label: 'spec.opsWatch' },
          ] as Array<{ key: OpsTool; label: string }>
        ).map((item) => {
          const active = tool === item.key
          return (
            <Tappable
              key={item.key}
              onPress={() => setTool(item.key)}
              className={`mb-2 mr-2 rounded-md px-3 py-1.5 ${
                active ? 'bg-neutral-900 dark:bg-neutral-100' : 'bg-neutral-100 dark:bg-neutral-800'
              }`}
            >
              <Text
                className={`text-xs ${
                  active
                    ? 'text-white dark:text-neutral-900'
                    : 'text-neutral-700 dark:text-neutral-300'
                }`}
              >
                {t(item.label)}
              </Text>
            </Tappable>
          )
        })}
      </View>

      {tool === 'pipeline' ? (
        <View className="mt-1">
          <Text className="text-xs leading-5 text-neutral-500 dark:text-neutral-400">
            {t('spec.pipelineHint')}
          </Text>
          <Tappable
            onPress={() => setAutoCommit((prev) => !prev)}
            disabled={pipelineBusy}
            className="mt-2 flex-row items-center"
          >
            <View
              className={`h-5 w-9 rounded-full px-0.5 ${
                autoCommit ? 'bg-emerald-600' : 'bg-neutral-300 dark:bg-neutral-700'
              }`}
            >
              <View
                className={`mt-0.5 h-4 w-4 rounded-full bg-white ${
                  autoCommit ? 'self-end' : 'self-start'
                }`}
              />
            </View>
            <Text className="ml-2 text-xs text-neutral-700 dark:text-neutral-300">
              {t('spec.pipelineAutoCommit')}
            </Text>
          </Tappable>
          <Text className="mt-1 text-caption text-neutral-500 dark:text-neutral-400">
            {t('spec.pipelineAutoCommitHint')}
          </Text>
          <Tappable
            onPress={() => void runPipeline()}
            disabled={pipelineBusy}
            className={`mt-2 flex-row items-center justify-center rounded-lg px-4 py-2.5 ${
              pipelineBusy
                ? 'bg-neutral-300 dark:bg-neutral-700'
                : pipelineConfirm
                  ? 'bg-amber-600 dark:bg-amber-500'
                  : 'bg-neutral-900 dark:bg-neutral-100'
            }`}
          >
            {pipelineBusy ? <ActivityIndicator size="small" color={tokens.text.inverse} /> : null}
            <Text className="ml-2 text-sm font-semibold text-white dark:text-neutral-900">
              {t(
                pipelineBusy
                  ? 'spec.pipelineRunning'
                  : pipelineConfirm
                    ? 'spec.pipelineConfirm'
                    : 'spec.pipelineRun',
              )}
            </Text>
          </Tappable>
          {pipelineConfirm ? (
            <Text className="mt-1 text-xs leading-5 text-amber-700 dark:text-amber-400">
              {t('spec.pipelineConfirmHint')}
              {autoCommit ? ` ${t('spec.pipelineAutoCommitHint')}` : ''}
            </Text>
          ) : null}
          {pipelineError ? (
            <Text className="mt-1 text-xs text-red-600 dark:text-red-400">{pipelineError}</Text>
          ) : null}
          {pipelineResult ? <PipelineResultView t={t} result={pipelineResult} /> : null}
          {pipelineResult?.backupDir ? (
            <>
              <Tappable
                onPress={() => void rollback()}
                disabled={rollbackBusy}
                className={`mt-2 flex-row items-center justify-center rounded-lg border px-4 py-2 ${
                  rollbackConfirm
                    ? 'border-amber-600 bg-amber-50 dark:border-amber-500 dark:bg-amber-950'
                    : 'border-neutral-300 bg-white dark:border-neutral-700 dark:bg-neutral-900'
                }`}
              >
                {rollbackBusy ? (
                  <ActivityIndicator size="small" color={tokens.brand.DEFAULT} />
                ) : null}
                <Text className="ml-1 text-xs font-semibold text-neutral-700 dark:text-neutral-300">
                  {t(
                    rollbackBusy
                      ? 'spec.pipelineRunning'
                      : rollbackConfirm
                        ? 'spec.pipelineRollbackConfirm'
                        : 'spec.pipelineRollback',
                  )}
                </Text>
              </Tappable>
              {rollbackConfirm ? (
                <Text className="mt-1 text-xs text-amber-700 dark:text-amber-400">
                  {t('spec.pipelineRollbackHint')}
                </Text>
              ) : null}
              {rollbackError ? (
                <Text className="mt-1 text-xs text-red-600 dark:text-red-400">{rollbackError}</Text>
              ) : null}
              {rollbackResult ? (
                <Text className="mt-1 text-xs text-emerald-600 dark:text-emerald-400">
                  {t('spec.pipelineRollbackDone', { count: rollbackResult.rolled })}
                  {rollbackResult.errors.length ? ` · ${rollbackResult.errors.join(' · ')}` : ''}
                </Text>
              ) : null}
            </>
          ) : null}

          <View className="mt-3 border-t border-neutral-200 pt-3 dark:border-neutral-800">
            <Text className="text-xs font-semibold text-neutral-900 dark:text-neutral-100">
              {t('spec.pipelineStatusQuery')}
            </Text>
            <View className="mt-1 flex-row items-center">
              {/* input-exempt: nativewind className 型(样式走 Tailwind 类,与 TextField 的内联 style 互相压制),随 className 统一方向一并收编 */}
              <TextInput
                value={statusId}
                onChangeText={setStatusId}
                editable={!statusBusy}
                autoCapitalize="none"
                autoCorrect={false}
                placeholder={t('spec.pipelineStatusPlaceholder')}
                placeholderTextColor={tokens.text.secondary}
                onFocus={() => setFocusedField('statusId')}
                onBlur={() => setFocusedField(null)}
                style={
                  focusedField === 'statusId' ? { borderColor: tokens.text.primary } : undefined
                }
                className="mr-2 flex-1 rounded-lg border border-neutral-200 bg-white px-3 py-2 text-xs text-neutral-900 dark:border-neutral-700 dark:bg-neutral-900 dark:text-neutral-100"
              />
              <Tappable
                onPress={() => void queryStatus()}
                disabled={statusBusy}
                className="rounded-lg bg-neutral-100 px-3 py-2 dark:bg-neutral-800"
              >
                {statusBusy ? (
                  <ActivityIndicator size="small" color={tokens.brand.DEFAULT} />
                ) : (
                  <Text className="text-xs font-semibold text-neutral-700 dark:text-neutral-300">
                    {t('spec.pipelineStatusQuery')}
                  </Text>
                )}
              </Tappable>
            </View>
            {statusError ? (
              <Text className="mt-1 text-xs text-red-600 dark:text-red-400">{statusError}</Text>
            ) : null}
            {statusResult ? <PipelineResultView t={t} result={statusResult} /> : null}
          </View>
        </View>
      ) : (
        <View className="mt-1">
          <Text className="text-xs leading-5 text-neutral-500 dark:text-neutral-400">
            {t('spec.watchHint')}
          </Text>
          <View className="mt-2 flex-row flex-wrap">
            <Tappable
              onPress={() => void loadWatch()}
              disabled={watchBusy}
              className="mb-2 mr-2 rounded-lg bg-neutral-100 px-3 py-2 dark:bg-neutral-800"
            >
              {watchBusy ? (
                <ActivityIndicator size="small" color={tokens.brand.DEFAULT} />
              ) : (
                <Text className="text-xs font-semibold text-neutral-700 dark:text-neutral-300">
                  {t('spec.watchRefresh')}
                </Text>
              )}
            </Tappable>
            <Tappable
              onPress={() => void startWatch()}
              disabled={watchBusy}
              className="mb-2 rounded-lg bg-neutral-900 px-3 py-2 dark:bg-neutral-100"
            >
              <Text className="text-xs font-semibold text-white dark:text-neutral-900">
                {t(watchBusy ? 'spec.watchStarting' : 'spec.watchStart')}
              </Text>
            </Tappable>
          </View>
          {watchError ? (
            <Text className="mt-1 text-xs text-red-600 dark:text-red-400">{watchError}</Text>
          ) : null}
          {watchStatus?.watchers.length ? (
            watchStatus.watchers.map((watcher) => (
              <View
                key={watcher.watchId}
                className="mt-2 rounded-lg bg-neutral-50 p-2.5 dark:bg-neutral-950"
              >
                <View className="flex-row items-center justify-between">
                  <Text className="flex-1 text-xs font-semibold text-neutral-900 dark:text-neutral-100">
                    {watcher.watchId} · {t('spec.watchActive')}
                  </Text>
                  <Tappable
                    onPress={() => void stopWatch(watcher.watchId)}
                    disabled={watchStopId === watcher.watchId}
                    className="rounded-md bg-red-50 px-2 py-1 dark:bg-red-950"
                  >
                    <Text className="text-caption font-semibold text-red-600 dark:text-red-400">
                      {t(watchStopId === watcher.watchId ? 'spec.watchStopping' : 'spec.watchStop')}
                    </Text>
                  </Tappable>
                </View>
                <Text
                  selectable
                  className="mt-1 text-caption text-neutral-500 dark:text-neutral-400"
                >
                  {t('spec.watchStartedAt')}: {watcher.startedAt}
                </Text>
                <Text
                  selectable
                  className="mt-0.5 text-caption text-neutral-500 dark:text-neutral-400"
                >
                  {t('spec.watchPath')}: {watcher.watchPath}
                </Text>
              </View>
            ))
          ) : !watchBusy ? (
            <Text className="mt-2 text-xs text-neutral-500 dark:text-neutral-400">
              {t('spec.watchEmpty')}
            </Text>
          ) : null}
        </View>
      )}
    </View>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
