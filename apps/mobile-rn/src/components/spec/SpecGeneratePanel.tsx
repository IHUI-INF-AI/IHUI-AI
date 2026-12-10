// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * Spec 原生生成面板（2026-12-06 立，同日继续接只读/低风险能力）。
 *
 * 背景：Web 端 `POST /api/spec/generate` 早已接通，移动端过去只做模板浏览，
 * 生成按钮把用户甩到 WebView。这里直接复用同一接口与同一默认工作区：
 *   1. `ensureAgentDefaultWorkspace()` 取当前账号的服务端默认工作区；
 *   2. `generateSpec()` 走 Web 完全同形的请求体；
 *   3. 历史版本、版本对比、任务拆分、智能增强均调 Web 同一路由，结果端内渲染；
 *   4. 需求描述可生成 spec 草稿，确认后直接成为当前 spec，继续走评审/补丁；
 *   5. 结果在端内渲染，不再打开网页。
 * 不复制 Web 的十页签 UI；流水线与 watch 由 `SpecOpsPanel` 原生承载。
 * 没有工作区时如实报错，不伪造本地路径。
 */
import { useCallback, useEffect, useRef, useState } from 'react'
import { Platform, Text, TextInput, View } from 'react-native'
import Clipboard from '@react-native-clipboard/clipboard'
import {
  diffSpec,
  enhanceSpec,
  ensureAgentDefaultWorkspace,
  generateSpec,
  generateSpecFromRequirement,
  listSpecHistory,
  loadSpecVersion,
  splitSpecTasks,
  type SpecDiffOutput,
  type SpecEnhanceOutput,
  type SpecGenerateOutput,
  type SpecHistoryEntry,
  type SpecRequirementFormat,
  type SpecRequirementOutput,
  type SpecScopeType,
  type SpecSplitTasksOutput,
} from '@ihui/api-client'
import { toFriendlyOr } from '@ihui/shared/utils'
import type { TFunction } from '@ihui/types'

import { tokens } from '../../theme/active-tokens'
import { SpecAdvancedPanel } from './SpecAdvancedPanel'
import { SpecOpsPanel } from './SpecOpsPanel'
import { Loading, Tappable } from '@ihui/ui-native'

export interface SpecGeneratePanelProps {
  t: TFunction
}

type SpecTool = 'history' | 'diff' | 'tasks' | 'enhance' | 'requirement'

const SCOPES: Array<{ key: SpecScopeType; label: string }> = [
  { key: 'workspace', label: 'spec.scopeWorkspace' },
  { key: 'dir', label: 'spec.scopeDir' },
  { key: 'file', label: 'spec.scopeFile' },
]

const REQUIREMENT_FORMATS: Array<{ key: SpecRequirementFormat; label: string }> = [
  { key: 'text', label: 'spec.requirementFormatText' },
  { key: 'markdown', label: 'spec.requirementFormatMarkdown' },
  { key: 'image_description', label: 'spec.requirementFormatImage' },
]

const TOOLS: Array<{ key: SpecTool; label: string }> = [
  { key: 'history', label: 'spec.historyTitle' },
  { key: 'diff', label: 'spec.diffAction' },
  { key: 'tasks', label: 'spec.tasksAction' },
  { key: 'enhance', label: 'spec.enhanceAction' },
  { key: 'requirement', label: 'spec.requirementAction' },
]

const EMPTY_STATS = { files: 0, symbols: 0, endpoints: 0, schemas: 0 }

export function SpecGeneratePanel({ t }: SpecGeneratePanelProps) {
  const [workspacePath, setWorkspacePath] = useState('')
  // 聚焦态:描边换墨档,几何不变(守门 102 要求有 JSX 站点就带 onFocus/focused)。
  const [focusedField, setFocusedField] = useState<string | null>(null)
  const [preparing, setPreparing] = useState(true)
  const [scopeType, setScopeType] = useState<SpecScopeType>('workspace')
  const [scopePath, setScopePath] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [result, setResult] = useState<SpecGenerateOutput | null>(null)
  const [tool, setTool] = useState<SpecTool | null>(null)
  const [history, setHistory] = useState<SpecHistoryEntry[]>([])
  const [historyBusy, setHistoryBusy] = useState(false)
  const [historyError, setHistoryError] = useState('')
  const [versionBusy, setVersionBusy] = useState('')
  const [loadedVersion, setLoadedVersion] = useState('')
  const [diff, setDiff] = useState<SpecDiffOutput | null>(null)
  const [diffBusy, setDiffBusy] = useState(false)
  const [diffError, setDiffError] = useState('')
  const [tasks, setTasks] = useState<SpecSplitTasksOutput | null>(null)
  const [tasksBusy, setTasksBusy] = useState(false)
  const [tasksError, setTasksError] = useState('')
  const [tasksNotice, setTasksNotice] = useState('')
  const [copyNotice, setCopyNotice] = useState('')
  const [copyError, setCopyError] = useState('')
  const [enhancement, setEnhancement] = useState<SpecEnhanceOutput | null>(null)
  const [enhanceBusy, setEnhanceBusy] = useState(false)
  const [enhanceError, setEnhanceError] = useState('')
  const [requirement, setRequirement] = useState('')
  const [requirementFormat, setRequirementFormat] = useState<SpecRequirementFormat>('text')
  const [requirementBusy, setRequirementBusy] = useState(false)
  const [requirementError, setRequirementError] = useState('')
  const [requirementResult, setRequirementResult] = useState<SpecRequirementOutput | null>(null)
  const [requirementAdopted, setRequirementAdopted] = useState(false)
  const workspacePromiseRef = useRef<ReturnType<typeof ensureAgentDefaultWorkspace> | null>(null)

  useEffect(() => {
    // 语言切换会换 t 引用;默认工作区请求只发一次,但每次挂载都重新挂回调,
    // 避免 StrictMode 的「挂载→清理→再挂载」把首次结果丢掉后一直停在 preparing。
    let alive = true
    const pending =
      workspacePromiseRef.current ?? (workspacePromiseRef.current = ensureAgentDefaultWorkspace())
    void pending
      .then((res) => {
        if (!alive) return
        if (res.success && res.data?.workspacePath) {
          // 用户手填的路径优先,不用异步返回覆盖。
          setWorkspacePath((prev) => prev || res.data!.workspacePath)
        } else {
          setError(res.error || t('spec.workspaceFailed'))
        }
      })
      .catch((e) => {
        if (alive) setError(toFriendlyOr(e, t('spec.workspaceFailed')))
      })
      .finally(() => {
        if (alive) setPreparing(false)
      })
    return () => {
      alive = false
    }
  }, [t])

  useEffect(() => {
    // 需求草稿绑定当前工作区/scope;换目标后旧草稿不能再被“采用”。
    setRequirementResult(null)
    setRequirementError('')
    setRequirementAdopted(false)
    setTasksNotice('')
    setCopyNotice('')
    setCopyError('')
  }, [scopePath, scopeType, workspacePath])

  const currentScope = useCallback(
    (type: SpecScopeType = scopeType, relPath: string = scopePath) => ({
      type,
      path: type === 'workspace' ? undefined : relPath.trim(),
    }),
    [scopePath, scopeType],
  )

  const requireWorkspace = useCallback((): string | null => {
    const path = workspacePath.trim()
    if (!path) {
      setError(t('spec.generateNoWorkspace'))
      return null
    }
    return path
  }, [t, workspacePath])

  const applySpecText = useCallback((next: string) => {
    setResult((prev) =>
      prev
        ? { ...prev, spec: next }
        : { spec: next, sections: [], stats: EMPTY_STATS, durationMs: 0 },
    )
    setLoadedVersion('')
    setCopyNotice('')
    setCopyError('')
  }, [])

  const copySpec = useCallback(async () => {
    const text = result?.spec ?? ''
    if (!text) return
    setCopyNotice('')
    setTasksNotice('')
    setCopyError('')
    try {
      await Clipboard.setString(text)
      setCopyNotice(t('spec.copySpecDone'))
    } catch (e) {
      setCopyError(toFriendlyOr(e, t('spec.copyFailed')))
    }
  }, [result?.spec, t])

  const copyTasks = useCallback(async () => {
    const items = tasks?.tasks ?? []
    if (items.length === 0) return
    // 与 Web `handleExportTasks` 同格式，移动端落到剪贴板，由用户粘贴进 PROJECT_PLAN。
    const date = new Intl.DateTimeFormat('en-CA').format(new Date())
    const lines = items.map((task) => {
      const priority = task.priority.startsWith('P') ? task.priority : 'P2'
      return `- [ ] **${priority}** ${task.title}(${task.estimated_complexity}) — ${task.description ?? ''}`
    })
    const text = `\n## Spec 拆分任务(${date})\n\n${lines.join('\n')}\n`
    setTasksNotice('')
    setCopyNotice('')
    setCopyError('')
    try {
      await Clipboard.setString(text)
      setTasksNotice(t('spec.tasksCopied'))
    } catch (e) {
      setCopyError(toFriendlyOr(e, t('spec.copyFailed')))
    }
  }, [tasks?.tasks, t])

  const refreshHistory = useCallback(
    async (pathArg?: string, typeArg?: SpecScopeType, relArg?: string) => {
      const path = (pathArg ?? workspacePath).trim()
      if (!path) {
        setHistoryError(t('spec.generateNoWorkspace'))
        return
      }
      setHistoryBusy(true)
      setHistoryError('')
      try {
        const res = await listSpecHistory({
          workspacePath: path,
          scope: currentScope(typeArg, relArg ?? scopePath),
        })
        if (!res.success || !res.data) {
          setHistoryError(res.error || t('spec.loadFailed'))
          return
        }
        setHistory(res.data.history)
      } catch (e) {
        setHistoryError(toFriendlyOr(e, t('spec.loadFailed')))
      } finally {
        setHistoryBusy(false)
      }
    },
    [currentScope, scopePath, t, workspacePath],
  )

  const onGenerate = useCallback(async () => {
    const path = workspacePath.trim()
    if (!path) {
      setError(t('spec.generateNoWorkspace'))
      return
    }
    if (scopeType !== 'workspace' && !scopePath.trim()) {
      setError(t('spec.generateNoScopePath'))
      return
    }
    setBusy(true)
    setCopyNotice('')
    setCopyError('')
    setError('')
    setNotice('')
    try {
      const res = await generateSpec({
        workspacePath: path,
        scope: currentScope(),
      })
      if (!res.success || !res.data) {
        setError(res.error || t('spec.generateFailed'))
        return
      }
      setResult(res.data)
      setLoadedVersion('')
      setDiff(null)
      setDiffError('')
      setTasks(null)
      setTasksError('')
      setEnhancement(null)
      setEnhanceError('')
      setNotice(t('spec.generateSuccess'))
      void refreshHistory(path, scopeType, scopeType === 'workspace' ? '' : scopePath)
    } catch (e) {
      setError(toFriendlyOr(e, t('spec.generateFailed')))
    } finally {
      setBusy(false)
    }
  }, [currentScope, refreshHistory, scopePath, scopeType, t, workspacePath])

  const onLoadVersion = useCallback(
    async (version: string) => {
      const path = requireWorkspace()
      if (!path) return
      setVersionBusy(version)
      setHistoryError('')
      try {
        const res = await loadSpecVersion({
          workspacePath: path,
          scope: currentScope(),
          version,
        })
        if (!res.success || !res.data?.spec) {
          setHistoryError(res.error || t('spec.loadFailed'))
          return
        }
        applySpecText(res.data.spec)
        setLoadedVersion(version)
      } catch (e) {
        setHistoryError(toFriendlyOr(e, t('spec.loadFailed')))
      } finally {
        setVersionBusy('')
      }
    },
    [applySpecText, currentScope, requireWorkspace, t],
  )

  const runDiff = useCallback(async () => {
    const path = requireWorkspace()
    if (!path) return
    setDiffBusy(true)
    setDiffError('')
    try {
      const res = await diffSpec({ workspacePath: path, scope: currentScope() })
      if (!res.success || !res.data) {
        setDiffError(res.error || t('spec.diffFailed'))
        return
      }
      setDiff(res.data)
      void refreshHistory(path, scopeType, scopeType === 'workspace' ? '' : scopePath)
    } catch (e) {
      setDiffError(toFriendlyOr(e, t('spec.diffFailed')))
    } finally {
      setDiffBusy(false)
    }
  }, [currentScope, refreshHistory, requireWorkspace, scopePath, scopeType, t])

  const runTasks = useCallback(async () => {
    const path = requireWorkspace()
    if (!path) return
    setTasksBusy(true)
    setTasksError('')
    setTasksNotice('')
    setCopyError('')
    try {
      const res = await splitSpecTasks({ workspacePath: path, scope: currentScope() })
      if (!res.success || !res.data) {
        setTasksError(res.error || t('spec.tasksFailed'))
        return
      }
      setTasks(res.data)
    } catch (e) {
      setTasksError(toFriendlyOr(e, t('spec.tasksFailed')))
    } finally {
      setTasksBusy(false)
    }
  }, [currentScope, requireWorkspace, t])

  const runEnhance = useCallback(async () => {
    const path = requireWorkspace()
    if (!path) return
    setEnhanceBusy(true)
    setEnhanceError('')
    try {
      const res = await enhanceSpec({ workspacePath: path, scope: currentScope() })
      if (!res.success || !res.data) {
        setEnhanceError(res.error || t('spec.enhanceFailed'))
        return
      }
      setEnhancement(res.data)
      if (res.data.spec) {
        applySpecText(res.data.spec)
      }
      void refreshHistory(path, scopeType, scopeType === 'workspace' ? '' : scopePath)
    } catch (e) {
      setEnhanceError(toFriendlyOr(e, t('spec.enhanceFailed')))
    } finally {
      setEnhanceBusy(false)
    }
  }, [applySpecText, currentScope, refreshHistory, requireWorkspace, scopePath, scopeType, t])

  const runRequirement = useCallback(async () => {
    const path = requireWorkspace()
    if (!path) return
    if (!requirement.trim()) {
      setRequirementError(t('spec.requirementEmpty'))
      return
    }
    setRequirementBusy(true)
    setRequirementError('')
    setRequirementAdopted(false)
    try {
      const res = await generateSpecFromRequirement({
        workspacePath: path,
        requirement: requirement.trim(),
        format: requirementFormat,
      })
      if (!res.success || !res.data?.spec) {
        setRequirementError(res.error || t('spec.requirementFailed'))
        return
      }
      setRequirementResult(res.data)
    } catch (e) {
      setRequirementError(toFriendlyOr(e, t('spec.requirementFailed')))
    } finally {
      setRequirementBusy(false)
    }
  }, [requireWorkspace, requirement, requirementFormat, t])

  const adoptRequirement = useCallback(() => {
    if (!requirementResult?.spec) return
    applySpecText(requirementResult.spec)
    setRequirementAdopted(true)
  }, [applySpecText, requirementResult])

  const onToggleTool = useCallback(
    (next: SpecTool) => {
      if (tool === next) {
        setTool(null)
        return
      }
      setTool(next)
      if (next === 'history') void refreshHistory()
      else if (next === 'diff') void runDiff()
      else if (next === 'tasks') void runTasks()
      else if (next === 'enhance') void runEnhance()
    },
    [refreshHistory, runDiff, runEnhance, runTasks, tool],
  )

  return (
    <>
      <View className="mt-5 rounded-2xl border border-neutral-200 bg-white p-4 dark:border-neutral-800 dark:bg-neutral-900">
        <Text className="text-base font-semibold text-neutral-900 dark:text-neutral-100">
          {t('spec.nativeTitle')}
        </Text>
        <Text className="mt-1 text-xs leading-5 text-neutral-500 dark:text-neutral-400">
          {t('spec.nativeHint')}
        </Text>

        <Text className="mt-3 text-xs font-medium text-neutral-500 dark:text-neutral-400">
          {t('spec.workspaceLabel')}
        </Text>
        {/* input-exempt: nativewind className 型(样式走 Tailwind 类,与 TextField 的内联 style 互相压制),随 className 统一方向一并收编 */}
        <TextInput
          value={workspacePath}
          onChangeText={setWorkspacePath}
          editable={!preparing && !busy}
          autoCapitalize="none"
          autoCorrect={false}
          placeholder={t('spec.workspacePlaceholder')}
          placeholderTextColor={tokens.text.secondary}
          onFocus={() => setFocusedField('workspace')}
          onBlur={() => setFocusedField(null)}
          style={focusedField === 'workspace' ? { borderColor: tokens.text.primary } : undefined}
          className="mt-1 rounded-lg border border-neutral-200 bg-neutral-50 px-3 py-2 text-sm text-neutral-900 dark:border-neutral-700 dark:bg-neutral-950 dark:text-neutral-100"
        />
        {preparing ? (
          <View className="mt-2 flex-row items-center">
            <Loading size={20} color={tokens.brand.DEFAULT} />
            <Text className="ml-2 text-xs text-neutral-500 dark:text-neutral-400">
              {t('spec.workspacePreparing')}
            </Text>
          </View>
        ) : null}

        <View className="mt-3 flex-row flex-wrap">
          {SCOPES.map((s) => {
            const active = scopeType === s.key
            return (
              <Tappable
                key={s.key}
                onPress={() => setScopeType(s.key)}
                disabled={busy}
                className={`mb-2 mr-2 rounded-md px-3 py-1.5 ${
                  active
                    ? 'bg-neutral-900 dark:bg-neutral-100'
                    : 'bg-neutral-100 dark:bg-neutral-800'
                }`}
              >
                <Text
                  className={`text-xs ${
                    active
                      ? 'text-white dark:text-neutral-900'
                      : 'text-neutral-700 dark:text-neutral-300'
                  }`}
                >
                  {t(s.label)}
                </Text>
              </Tappable>
            )
          })}
        </View>

        {/* input-exempt: nativewind className 型(样式走 Tailwind 类,与 TextField 的内联 style 互相压制),随 className 统一方向一并收编 */}
        {scopeType !== 'workspace' ? (
          <TextInput
            value={scopePath}
            onChangeText={setScopePath}
            editable={!busy}
            autoCapitalize="none"
            autoCorrect={false}
            placeholder={t('spec.scopePathPlaceholder')}
            placeholderTextColor={tokens.text.secondary}
            onFocus={() => setFocusedField('scopePath')}
            onBlur={() => setFocusedField(null)}
            style={focusedField === 'scopePath' ? { borderColor: tokens.text.primary } : undefined}
            className="rounded-lg border border-neutral-200 bg-neutral-50 px-3 py-2 text-sm text-neutral-900 dark:border-neutral-700 dark:bg-neutral-950 dark:text-neutral-100"
          />
        ) : null}

        {error ? (
          <Text className="mt-2 text-xs text-red-600 dark:text-red-400">{error}</Text>
        ) : null}
        {notice ? (
          <Text className="mt-2 text-xs text-emerald-600 dark:text-emerald-400">{notice}</Text>
        ) : null}

        <Tappable
          onPress={() => void onGenerate()}
          disabled={busy || preparing}
          className={`mt-3 flex-row items-center justify-center rounded-lg px-4 py-2.5 ${
            busy || preparing
              ? 'bg-neutral-300 dark:bg-neutral-700'
              : 'bg-neutral-900 dark:bg-neutral-100'
          }`}
        >
          {busy ? <Loading size={20} color={tokens.text.inverse} /> : null}
          <Text className="ml-2 text-sm font-semibold text-white dark:text-neutral-900">
            {busy ? t('spec.generating') : t('spec.generate')}
          </Text>
        </Tappable>

        {result ? (
          <View className="mt-4 border-t border-neutral-200 pt-3 dark:border-neutral-800">
            <View className="flex-row items-center justify-between">
              <Text className="text-sm font-semibold text-neutral-900 dark:text-neutral-100">
                {t('spec.resultTitle')}
              </Text>
              <Tappable
                onPress={() => void copySpec()}
                className="rounded-md border border-neutral-200 px-2 py-1 dark:border-neutral-700"
              >
                <Text className="text-xs text-neutral-700 dark:text-neutral-300">
                  {t('spec.copySpec')}
                </Text>
              </Tappable>
            </View>
            {copyNotice ? (
              <Text className="mt-1 text-xs text-emerald-600 dark:text-emerald-400">
                {copyNotice}
              </Text>
            ) : null}
            {copyError ? (
              <Text className="mt-1 text-xs text-red-600 dark:text-red-400">{copyError}</Text>
            ) : null}
            <Text
              className={`mt-1 text-xs ${
                loadedVersion
                  ? 'text-emerald-600 dark:text-emerald-400'
                  : 'text-neutral-500 dark:text-neutral-400'
              }`}
            >
              {loadedVersion
                ? t('spec.historyLoaded', { version: loadedVersion })
                : t('spec.stats', {
                    files: result.stats.files,
                    symbols: result.stats.symbols,
                    duration: result.durationMs,
                  })}
            </Text>
            <Text
              selectable
              className="mt-2 text-xs leading-5 text-neutral-700 dark:text-neutral-300"
              style={{
                fontFamily: Platform.select({ ios: 'Menlo', android: 'monospace' }),
              }}
            >
              {result.spec}
            </Text>
          </View>
        ) : null}

        <View className="mt-4 border-t border-neutral-200 pt-3 dark:border-neutral-800">
          <Text className="text-xs font-medium text-neutral-500 dark:text-neutral-400">
            {t('spec.toolsTitle')}
          </Text>
          <View className="mt-2 flex-row flex-wrap">
            {TOOLS.map((item) => {
              const active = tool === item.key
              return (
                <Tappable
                  key={item.key}
                  onPress={() => onToggleTool(item.key)}
                  disabled={preparing || busy}
                  className={`mb-2 mr-2 rounded-md border px-3 py-1.5 ${
                    active
                      ? 'border-neutral-900 bg-neutral-900 dark:border-neutral-100 dark:bg-neutral-100'
                      : 'border-neutral-200 bg-white dark:border-neutral-700 dark:bg-neutral-900'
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

          {tool === 'history' ? (
            <View className="mt-1 rounded-lg bg-neutral-50 p-3 dark:bg-neutral-950">
              <View className="flex-row items-center justify-between">
                <Text className="text-xs font-semibold text-neutral-900 dark:text-neutral-100">
                  {t('spec.historyTitle')}
                </Text>
                <Tappable onPress={() => void refreshHistory()} disabled={historyBusy}>
                  <Text className="text-xs text-neutral-500 dark:text-neutral-400">
                    {t(historyBusy ? 'common.loading' : 'common.retry')}
                  </Text>
                </Tappable>
              </View>
              {historyError ? (
                <Text className="mt-2 text-xs text-red-600 dark:text-red-400">{historyError}</Text>
              ) : null}
              {historyBusy && history.length === 0 ? (
                <View className="mt-2 flex-row items-center">
                  <Loading size={20} color={tokens.brand.DEFAULT} />
                  <Text className="ml-2 text-xs text-neutral-500 dark:text-neutral-400">
                    {t('common.loading')}
                  </Text>
                </View>
              ) : null}
              {!historyBusy && history.length === 0 && !historyError ? (
                <Text className="mt-2 text-xs text-neutral-500 dark:text-neutral-400">
                  {t('spec.historyEmpty')}
                </Text>
              ) : null}
              {history.map((entry) => (
                <Tappable
                  key={entry.timestamp}
                  onPress={() => void onLoadVersion(entry.timestamp)}
                  disabled={versionBusy !== ''}
                  className="mt-2 rounded-md border border-neutral-200 bg-white p-2 dark:border-neutral-800 dark:bg-neutral-900"
                >
                  <View className="flex-row items-center justify-between">
                    <Text className="text-xs font-medium text-neutral-900 dark:text-neutral-100">
                      {entry.timestamp}
                    </Text>
                    {versionBusy === entry.timestamp ? (
                      <Loading size={20} color={tokens.brand.DEFAULT} />
                    ) : null}
                  </View>
                  {entry.summary ? (
                    <Text
                      numberOfLines={2}
                      className="mt-1 text-xs text-neutral-500 dark:text-neutral-400"
                    >
                      {entry.summary}
                    </Text>
                  ) : null}
                </Tappable>
              ))}
              {loadedVersion ? (
                <Text className="mt-2 text-xs text-emerald-600 dark:text-emerald-400">
                  {t('spec.historyLoaded', { version: loadedVersion })}
                </Text>
              ) : null}
            </View>
          ) : null}

          {tool === 'diff' ? (
            <View className="mt-1 rounded-lg bg-neutral-50 p-3 dark:bg-neutral-950">
              <Text className="text-xs font-semibold text-neutral-900 dark:text-neutral-100">
                {t('spec.diffTitle')}
              </Text>
              {diffBusy ? (
                <View className="mt-2 flex-row items-center">
                  <Loading size={20} color={tokens.brand.DEFAULT} />
                  <Text className="ml-2 text-xs text-neutral-500 dark:text-neutral-400">
                    {t('spec.diffRunning')}
                  </Text>
                </View>
              ) : null}
              {diffError ? (
                <Text className="mt-2 text-xs text-red-600 dark:text-red-400">{diffError}</Text>
              ) : null}
              {diff ? (
                <>
                  <Text className="mt-1 text-xs text-neutral-500 dark:text-neutral-400">
                    {t('spec.diffSummary', {
                      added: diff.addedLines,
                      removed: diff.removedLines,
                    })}
                  </Text>
                  {diff.changedFiles.length > 0 ? (
                    <Text className="mt-1 text-xs text-neutral-500 dark:text-neutral-400">
                      {diff.changedFiles.join(', ')}
                    </Text>
                  ) : null}
                  <Text
                    selectable
                    className="mt-2 text-xs leading-5 text-neutral-700 dark:text-neutral-300"
                    style={{
                      fontFamily: Platform.select({ ios: 'Menlo', android: 'monospace' }),
                    }}
                  >
                    {diff.diff || t('spec.diffEmpty')}
                  </Text>
                </>
              ) : null}
            </View>
          ) : null}

          {tool === 'tasks' ? (
            <View className="mt-1 rounded-lg bg-neutral-50 p-3 dark:bg-neutral-950">
              <View className="flex-row items-center justify-between">
                <Text className="text-xs font-semibold text-neutral-900 dark:text-neutral-100">
                  {t('spec.tasksTitle')}
                </Text>
                {tasks?.tasks.length ? (
                  <Tappable
                    onPress={() => void copyTasks()}
                    className="rounded-md border border-neutral-200 px-2 py-1 dark:border-neutral-700"
                  >
                    <Text className="text-xs text-neutral-700 dark:text-neutral-300">
                      {t('spec.tasksCopy')}
                    </Text>
                  </Tappable>
                ) : null}
              </View>
              {tasksNotice ? (
                <Text className="mt-1 text-xs text-emerald-600 dark:text-emerald-400">
                  {tasksNotice}
                </Text>
              ) : null}
              {!result && copyError ? (
                <Text className="mt-1 text-xs text-red-600 dark:text-red-400">{copyError}</Text>
              ) : null}
              {tasksBusy ? (
                <View className="mt-2 flex-row items-center">
                  <Loading size={20} color={tokens.brand.DEFAULT} />
                  <Text className="ml-2 text-xs text-neutral-500 dark:text-neutral-400">
                    {t('common.loading')}
                  </Text>
                </View>
              ) : null}
              {tasksError ? (
                <Text className="mt-2 text-xs text-red-600 dark:text-red-400">{tasksError}</Text>
              ) : null}
              {tasks && tasks.tasks.length === 0 ? (
                <Text className="mt-2 text-xs text-neutral-500 dark:text-neutral-400">
                  {t('spec.tasksEmpty')}
                </Text>
              ) : null}
              {tasks?.tasks.map((task, index) => (
                <View
                  key={`${task.title}-${index}`}
                  className="mt-2 rounded-md border border-neutral-200 bg-white p-2 dark:border-neutral-800 dark:bg-neutral-900"
                >
                  <Text className="text-xs font-medium text-neutral-900 dark:text-neutral-100">
                    {task.priority} · {task.estimated_complexity}
                  </Text>
                  <Text className="mt-1 text-xs text-neutral-700 dark:text-neutral-300">
                    {task.title}
                  </Text>
                  {task.description ? (
                    <Text className="mt-1 text-xs text-neutral-500 dark:text-neutral-400">
                      {task.description}
                    </Text>
                  ) : null}
                </View>
              ))}
              {tasks?.fallback ? (
                <Text className="mt-2 text-xs text-amber-600 dark:text-amber-400">
                  {t('spec.tasksFallback')}
                </Text>
              ) : null}
            </View>
          ) : null}

          {tool === 'enhance' ? (
            <View className="mt-1 rounded-lg bg-neutral-50 p-3 dark:bg-neutral-950">
              <Text className="text-xs font-semibold text-neutral-900 dark:text-neutral-100">
                {t('spec.enhanceTitle')}
              </Text>
              {enhanceBusy ? (
                <View className="mt-2 flex-row items-center">
                  <Loading size={20} color={tokens.brand.DEFAULT} />
                  <Text className="ml-2 text-xs text-neutral-500 dark:text-neutral-400">
                    {t('common.loading')}
                  </Text>
                </View>
              ) : null}
              {enhanceError ? (
                <Text className="mt-2 text-xs text-red-600 dark:text-red-400">{enhanceError}</Text>
              ) : null}
              {enhancement?.enhancement ? (
                <Text
                  selectable
                  className="mt-2 text-xs leading-5 text-neutral-700 dark:text-neutral-300"
                >
                  {enhancement.enhancement}
                </Text>
              ) : null}
              {enhancement?.message ? (
                <Text className="mt-2 text-xs text-neutral-500 dark:text-neutral-400">
                  {enhancement.message}
                </Text>
              ) : null}
            </View>
          ) : null}

          {tool === 'requirement' ? (
            <View className="mt-1 rounded-lg bg-neutral-50 p-3 dark:bg-neutral-950">
              <Text className="text-xs font-semibold text-neutral-900 dark:text-neutral-100">
                {t('spec.requirementTitle')}
              </Text>
              <Text className="mt-1 text-xs leading-5 text-neutral-500 dark:text-neutral-400">
                {t('spec.requirementHint')}
              </Text>
              <View className="mt-2 flex-row flex-wrap">
                {REQUIREMENT_FORMATS.map((item) => {
                  const active = requirementFormat === item.key
                  return (
                    <Tappable
                      key={item.key}
                      onPress={() => setRequirementFormat(item.key)}
                      disabled={requirementBusy}
                      className={`mb-2 mr-2 rounded-md px-3 py-1.5 ${
                        active
                          ? 'bg-neutral-900 dark:bg-neutral-100'
                          : 'bg-neutral-100 dark:bg-neutral-800'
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
              {/* input-exempt: nativewind className 型(样式走 Tailwind 类,与 TextField 的内联 style 互相压制),随 className 统一方向一并收编 */}
              <TextInput
                value={requirement}
                onChangeText={setRequirement}
                editable={!requirementBusy}
                multiline
                numberOfLines={5}
                textAlignVertical="top"
                placeholder={t('spec.requirementPlaceholder')}
                placeholderTextColor={tokens.text.secondary}
                onFocus={() => setFocusedField('requirement')}
                onBlur={() => setFocusedField(null)}
                style={
                  focusedField === 'requirement' ? { borderColor: tokens.text.primary } : undefined
                }
                className="mt-1 min-h-28 rounded-lg border border-neutral-200 bg-white px-3 py-2 text-sm text-neutral-900 dark:border-neutral-700 dark:bg-neutral-900 dark:text-neutral-100"
              />
              <Tappable
                onPress={() => void runRequirement()}
                disabled={requirementBusy}
                className={`mt-2 flex-row items-center justify-center rounded-lg px-4 py-2.5 ${
                  requirementBusy
                    ? 'bg-neutral-300 dark:bg-neutral-700'
                    : 'bg-neutral-900 dark:bg-neutral-100'
                }`}
              >
                {requirementBusy ? <Loading size={20} color={tokens.text.inverse} /> : null}
                <Text className="ml-2 text-sm font-semibold text-white dark:text-neutral-900">
                  {t(requirementBusy ? 'spec.requirementRunning' : 'spec.requirementRun')}
                </Text>
              </Tappable>
              {requirementError ? (
                <Text className="mt-1 text-xs text-red-600 dark:text-red-400">
                  {requirementError}
                </Text>
              ) : null}
              {requirementResult ? (
                <View className="mt-2">
                  {requirementResult.sections.length > 0 ? (
                    <Text className="text-xs text-neutral-500 dark:text-neutral-400">
                      {t('spec.requirementSections', {
                        count: requirementResult.sections.length,
                      })}
                      : {requirementResult.sections.map((item) => item.title).join(' · ')}
                    </Text>
                  ) : null}
                  <Text
                    selectable
                    className="mt-2 text-xs leading-5 text-neutral-700 dark:text-neutral-300"
                  >
                    {requirementResult.spec}
                  </Text>
                  <Tappable
                    onPress={adoptRequirement}
                    className="mt-2 flex-row items-center justify-center rounded-lg bg-emerald-600 px-4 py-2.5 dark:bg-emerald-500"
                  >
                    <Text className="text-sm font-semibold text-white">
                      {t('spec.requirementAdopt')}
                    </Text>
                  </Tappable>
                  {requirementAdopted ? (
                    <Text className="mt-1 text-xs text-emerald-600 dark:text-emerald-400">
                      {t('spec.requirementAdopted')}
                    </Text>
                  ) : null}
                </View>
              ) : null}
            </View>
          ) : null}
        </View>
      </View>
      <SpecAdvancedPanel
        t={t}
        workspacePath={workspacePath.trim()}
        scope={currentScope()}
        spec={result?.spec ?? ''}
        onSpecChange={applySpecText}
      />
      <SpecOpsPanel
        t={t}
        workspacePath={workspacePath.trim()}
        scope={currentScope()}
        spec={result?.spec ?? ''}
        onSpecChange={applySpecText}
      />
    </>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
