// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * Web「我的任务」宿主的取数层（2026-12-10 O76 第十四刀）：
 * 列表与层级状态、5 秒轮询、主题同步、精确控制定位、清除确认，从宿主原样搬出。
 */
'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  isTestDefinition,
  toMasterRunView,
  type MasterHierarchyView,
  type MasterRunView,
} from '@ihui/shared'

import { describeMasterError } from './master-error-text'
import { masterApi as api } from './master-api'
import {
  clearMasterSession,
  hideTaskRuns,
  latestHierarchyParent,
  loadRunSteps,
  readHidden,
  writeHidden,
} from './shared-master-tasks-store'
import { TERMINAL, t } from './shared-master-tasks-texts'

export function useMasterTasksFeed() {
  const [runs, setRuns] = useState<MasterRunView[]>([])
  const [hierarchy, setHierarchy] = useState<MasterHierarchyView | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [controlRunId, setControlRunId] = useState('')
  const [detailRun, setDetailRun] = useState<MasterRunView | null>(null)
  const [clearOpen, setClearOpen] = useState(false)
  const [clearBusy, setClearBusy] = useState(false)
  const [notice, setNotice] = useState('')
  const [dispatchOpen, setDispatchOpen] = useState(false)
  const [colorScheme, setColorScheme] = useState<'light' | 'dark'>('light')
  const hiddenRef = useRef<Set<string>>(new Set())
  const controlRef = useRef<HTMLDetailsElement>(null)

  useEffect(() => {
    hiddenRef.current = readHidden()
    // 主题跟站点一致：html.dark 由主题切换器维护。
    const sync = () =>
      setColorScheme(
        document.documentElement.classList.contains('dark') ||
          document.documentElement.dataset.theme === 'dark'
          ? 'dark'
          : 'light',
      )
    sync()
    const observer = new MutationObserver(sync)
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['class', 'data-theme'],
    })
    return () => observer.disconnect()
  }, [])

  const load = useCallback(async (silent = false) => {
    if (!silent) setLoading(true)
    try {
      const result = await api<{ items?: unknown[] }>(
        '/api/agent-registry/runs?limit=100&excludeHidden=1',
      )
      const mapped = (result.items ?? [])
        .map((row) => toMasterRunView(row as Parameters<typeof toMasterRunView>[0]))
        .filter(
          (run) =>
            !isTestDefinition(run.definitionName) &&
            !/\be2e[-_]/i.test(run.goal) &&
            !hiddenRef.current.has(run.id),
        )
      setRuns(mapped)
      setError(null)

      const parent = latestHierarchyParent(mapped)
      if (!parent) {
        setHierarchy(null)
      } else {
        const children = mapped
          .filter((run) => run.parentRunId === parent.id)
          .sort(
            (a, b) =>
              ((a.metadata?.conversationTaskIndex ?? 99) as number) -
                ((b.metadata?.conversationTaskIndex ?? 99) as number) ||
              a.createdAt.localeCompare(b.createdAt),
          )
        const loaded = await Promise.all(
          children.map(async (run) => {
            const result2 = await loadRunSteps(run.id)
            return { run, steps: result2.steps, stepsError: result2.error }
          }),
        )
        setHierarchy({ parent, children: loaded })
      }
    } catch (err) {
      setError(describeMasterError(err, t('masterTasks.loadFailed')))
    } finally {
      if (!silent) setLoading(false)
    }
  }, [])

  useEffect(() => {
    void load(false)
    const timer = window.setInterval(() => void load(true), 5000)
    return () => window.clearInterval(timer)
  }, [load])

  const hierarchyFinished = useMemo(() => {
    if (!hierarchy) return false
    if (!TERMINAL.has(hierarchy.parent.status)) return false
    return hierarchy.children.every((child) => TERMINAL.has(child.run.status))
  }, [hierarchy])

  const openControl = useCallback((runId: string) => {
    setControlRunId(runId)
    window.requestAnimationFrame(() => {
      const element = controlRef.current
      if (!element) return
      element.open = true
      element.scrollIntoView?.({ behavior: 'smooth', block: 'center' })
    })
  }, [])

  const confirmClear = useCallback(async () => {
    if (!hierarchy || clearBusy) return
    const target = hierarchy
    const sessionId = target.parent.metadata?.masterSessionId
    const ids = [target.parent.id, ...target.children.map((child) => child.run.id)]
    setClearBusy(true)
    let memoryError = ''
    if (sessionId) {
      try {
        await clearMasterSession(sessionId)
      } catch (err) {
        memoryError = describeMasterError(err, '清空对话记录失败')
      }
    }
    let hideError = ''
    try {
      const hidden = await hideTaskRuns(ids)
      if (hidden !== ids.length) hideError = `服务器只收起了 ${hidden}/${ids.length} 条`
    } catch (err) {
      hideError = describeMasterError(err, '服务器隐藏失败')
    }
    for (const id of ids) hiddenRef.current.add(id)
    writeHidden(hiddenRef.current)
    setRuns((current) => current.filter((run) => !ids.includes(run.id)))
    setHierarchy(null)
    setClearOpen(false)
    setClearBusy(false)
    const notes = ['已从「我的任务」收起这组记录。']
    notes.push(
      hideError ? `服务器同步失败，本次只在本机收起：${hideError}` : '服务器也已同步收起。',
    )
    if (memoryError) notes.push(`对话记忆没清掉：${memoryError}`)
    else if (sessionId) notes.push('这次对话的上下文记忆已清空。')
    notes.push('已经生成的文件和审计记录都保留。')
    setNotice(notes.join(' '))
  }, [clearBusy, hierarchy])
  const onlyHierarchy =
    hierarchy !== null && runs.length > 0 && runs.every((run) => !run.parentRunId)
  return {
    clearBusy,
    clearOpen,
    colorScheme,
    confirmClear,
    controlRef,
    controlRunId,
    detailRun,
    dispatchOpen,
    error,
    hierarchy,
    hierarchyFinished,
    load,
    loading,
    notice,
    onlyHierarchy,
    openControl,
    runs,
    setClearBusy,
    setClearOpen,
    setDetailRun,
    setDispatchOpen,
    setNotice,
  }
}
