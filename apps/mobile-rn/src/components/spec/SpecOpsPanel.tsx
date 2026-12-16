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
import { Button, Loading, Tappable } from '@ihui/ui-native'
import { Text, TextInput, View } from 'react-native'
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
    <View className="mt-2 rounded-lg p-2.5">
      <Text className="text-xs font-semibold text-foreground">
        {t('spec.pipelineStages')}: {t(statusKey)}
        {result.pipelineId ? ` · ID ${result.pipelineId}` : ''}
      </Text>
      {result.stages.map((stage) => {
        const stageLabel = STAGE_LABEL[stage.name]
        const stageStatusLabel = STAGE_STATUS_LABEL[stage.status]
        return (
          <View key={stage.name} className="mt-1.5">
            <Text className="text-xs text-foreground">
              {stageLabel ? t(stageLabel) : stage.name} ·{' '}
              {stageStatusLabel ? t(stageStatusLabel) : stage.status}
            </Text>
            {stage.log ? (
              <Text className="mt-0.5 text-caption text-muted-foreground">
                {stage.log}
              </Text>
            ) : null}
          </View>
        )
      })}
      {result.backupDir ? (
        <Text selectable className="mt-2 text-caption text-muted-foreground">
          {t('spec.pipelineBackup')}: {result.backupDir}
        </Text>
      ) : null}
      {result.commitSha ? (
        <Text selectable className="mt-0.5 text-caption text-muted-foreground">
          {t('spec.pipelineCommit')}: {result.commitSha}
        </Text>
      ) : null}
      {result.error ? (
        <Text className="mt-1 text-xs text-danger-text">{result.error}</Text>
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
    <View className="mt-4 rounded-xl border border-stroke-default bg-card p-4">
      <Text className="text-sm font-semibold text-foreground">
        {t('spec.opsTitle')}
      </Text>
      <Text className="mt-1 text-xs leading-5 text-muted-foreground">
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
            <Button
              key={item.key}
              onPress={() => setTool(item.key)}
              className={`mb-2 mr-2 h-auto rounded-md px-3 py-1.5 ${
                active ? 'bg-cta' : 'bg-muted'
              }`}
            >
              <Text
                className={`text-xs ${
                  active
                    ? 'text-cta-foreground'
                    : 'text-foreground'
                }`}
              >
                {t(item.label)}
              </Text>
            </Button>
          )
        })}
      </View>

      {tool === 'pipeline' ? (
        <View className="mt-1">
          <Text className="text-xs leading-5 text-muted-foreground">
            {t('spec.pipelineHint')}
          </Text>
          <Tappable
            onPress={() => setAutoCommit((prev) => !prev)}
            disabled={pipelineBusy}
            className="mt-2 flex-row items-center"
          >
            <View
              className={`h-5 w-9 rounded-full px-0.5 ${
                autoCommit ? 'bg-success' : 'bg-muted'
              }`}
            >
              <View
                className={`mt-0.5 h-4 w-4 rounded-full bg-cta-foreground ${autoCommit ? 'self-end' : 'self-start'}`}
              />
            </View>
            <Text className="ml-2 text-xs text-foreground">
              {t('spec.pipelineAutoCommit')}
            </Text>
          </Tappable>
          <Text className="mt-1 text-caption text-muted-foreground">
            {t('spec.pipelineAutoCommitHint')}
          </Text>
          <Button
            onPress={() => void runPipeline()}
            disabled={pipelineBusy}
            className={`mt-2 h-auto flex-row items-center justify-center rounded-md px-4 py-2.5 ${
              pipelineBusy
                ? 'bg-muted'
                : pipelineConfirm
                  ? 'bg-warning'
                  : 'bg-cta'
            }`}
          >
            {pipelineBusy ? <Loading size={20} color={tokens.text.inverse} /> : null}
            <Text className="ml-2 text-sm font-semibold text-cta-foreground">
              {t(
                pipelineBusy
                  ? 'spec.pipelineRunning'
                  : pipelineConfirm
                    ? 'spec.pipelineConfirm'
                    : 'spec.pipelineRun',
              )}
            </Text>
          </Button>
          {pipelineConfirm ? (
            <Text className="mt-1 text-xs leading-5 text-warning-text">
              {t('spec.pipelineConfirmHint')}
              {autoCommit ? ` ${t('spec.pipelineAutoCommitHint')}` : ''}
            </Text>
          ) : null}
          {pipelineError ? (
            <Text className="mt-1 text-xs text-danger-text">{pipelineError}</Text>
          ) : null}
          {pipelineResult ? <PipelineResultView t={t} result={pipelineResult} /> : null}
          {pipelineResult?.backupDir ? (
            <>
              <Button
                onPress={() => void rollback()}
                disabled={rollbackBusy}
                className={`mt-2 h-auto flex-row items-center justify-center rounded-md border px-4 py-2 ${
                  rollbackConfirm
                    ? 'border-warning bg-warning/10'
                    : 'border-stroke-default bg-card'
                }`}
              >
                {rollbackBusy ? <Loading size={20} color={tokens.brand.DEFAULT} /> : null}
                <Text className="ml-1 text-xs font-semibold text-foreground">
                  {t(
                    rollbackBusy
                      ? 'spec.pipelineRunning'
                      : rollbackConfirm
                        ? 'spec.pipelineRollbackConfirm'
                        : 'spec.pipelineRollback',
                  )}
                </Text>
              </Button>
              {rollbackConfirm ? (
                <Text className="mt-1 text-xs text-warning-text">
                  {t('spec.pipelineRollbackHint')}
                </Text>
              ) : null}
              {rollbackError ? (
                <Text className="mt-1 text-xs text-danger-text">{rollbackError}</Text>
              ) : null}
              {rollbackResult ? (
                <Text className="mt-1 text-xs text-success-text">
                  {t('spec.pipelineRollbackDone', { count: rollbackResult.rolled })}
                  {rollbackResult.errors.length ? ` · ${rollbackResult.errors.join(' · ')}` : ''}
                </Text>
              ) : null}
            </>
          ) : null}

          <View className="mt-3 border-t border-stroke-default pt-3">
            <Text className="text-xs font-semibold text-foreground">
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
                style={{
                  backgroundColor: tokens.surface.inputBg,
                  borderColor:
                    focusedField === 'statusId' ? tokens.stroke.focus : tokens.stroke.field,
                }}
                className="mr-2 flex-1 rounded-md border border-stroke-default px-3 py-2 text-xs text-foreground"
              />
              <Button
                onPress={() => void queryStatus()}
                disabled={statusBusy}
                className="h-auto rounded-md bg-muted px-3 py-2"
              >
                {statusBusy ? (
                  <Loading size={20} color={tokens.brand.DEFAULT} />
                ) : (
                  <Text className="text-xs font-semibold text-foreground">
                    {t('spec.pipelineStatusQuery')}
                  </Text>
                )}
              </Button>
            </View>
            {statusError ? (
              <Text className="mt-1 text-xs text-danger-text">{statusError}</Text>
            ) : null}
            {statusResult ? <PipelineResultView t={t} result={statusResult} /> : null}
          </View>
        </View>
      ) : (
        <View className="mt-1">
          <Text className="text-xs leading-5 text-muted-foreground">
            {t('spec.watchHint')}
          </Text>
          <View className="mt-2 flex-row flex-wrap">
            <Button
              onPress={() => void loadWatch()}
              disabled={watchBusy}
              className="mb-2 mr-2 h-auto rounded-md bg-muted px-3 py-2"
            >
              {watchBusy ? (
                <Loading size={20} color={tokens.brand.DEFAULT} />
              ) : (
                <Text className="text-xs font-semibold text-foreground">
                  {t('spec.watchRefresh')}
                </Text>
              )}
            </Button>
            <Tappable
              onPress={() => void startWatch()}
              disabled={watchBusy}
              className="mb-2 rounded-lg bg-cta px-3 py-2"
            >
              <Text className="text-xs font-semibold text-cta-foreground">
                {t(watchBusy ? 'spec.watchStarting' : 'spec.watchStart')}
              </Text>
            </Tappable>
          </View>
          {watchError ? (
            <Text className="mt-1 text-xs text-danger-text">{watchError}</Text>
          ) : null}
          {watchStatus?.watchers.length ? (
            watchStatus.watchers.map((watcher) => (
              <View key={watcher.watchId} className="mt-2 rounded-lg p-2.5">
                <View className="flex-row items-center justify-between">
                  <Text className="flex-1 text-xs font-semibold text-foreground">
                    {watcher.watchId} · {t('spec.watchActive')}
                  </Text>
                  <Tappable
                    onPress={() => void stopWatch(watcher.watchId)}
                    disabled={watchStopId === watcher.watchId}
                    className="rounded-md bg-destructive/10 px-2 py-1"
                  >
                    <Text className="text-caption font-semibold text-danger-text">
                      {t(watchStopId === watcher.watchId ? 'spec.watchStopping' : 'spec.watchStop')}
                    </Text>
                  </Tappable>
                </View>
                <Text
                  selectable
                  className="mt-1 text-caption text-muted-foreground"
                >
                  {t('spec.watchStartedAt')}: {watcher.startedAt}
                </Text>
                <Text
                  selectable
                  className="mt-0.5 text-caption text-muted-foreground"
                >
                  {t('spec.watchPath')}: {watcher.watchPath}
                </Text>
              </View>
            ))
          ) : !watchBusy ? (
            <Text className="mt-2 text-xs text-muted-foreground">
              {t('spec.watchEmpty')}
            </Text>
          ) : null}
        </View>
      )}
    </View>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
