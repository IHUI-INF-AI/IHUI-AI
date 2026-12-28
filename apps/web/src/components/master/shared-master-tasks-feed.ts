// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * Web「我的任务」宿主的取数层（2026-12-10 O76 第十四刀）：
 * 列表与层级状态、5 秒轮询、主题同步、精确控制定位、清除确认，从宿主原样搬出。
 */
'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { useTranslations } from 'next-intl'
import {
  hierarchyChildrenOf,
  isHierarchyFinished,
  isMasterTaskNoise,
  latestHierarchyParent,
  toMasterRunView,
  type MasterHierarchyView,
  type MasterRunView,
} from '@ihui/shared'

import { describeMasterError } from './master-error-text'
import { masterApi as api } from './master-api'
import { useDocumentColorScheme } from '@/hooks/use-document-color-scheme'
import {
  clearMasterSession,
  hideTaskRuns,
  loadRunSteps,
  readHidden,
  writeHidden,
} from './shared-master-tasks-store'

export function useMasterTasksFeed() {
  const t = useTranslations('sharedMasterTasks')
  // 翻译函数走 ref：轮询回调与清除确认的依赖保持稳定，翻译函数换新不再触发重复拉取。
  const tRef = useRef(t)
  tRef.current = t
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
  const colorScheme = useDocumentColorScheme()
  const hiddenRef = useRef<Set<string>>(new Set())
  const controlRef = useRef<HTMLDetailsElement>(null)
  /** 2026-12-23 性能：5 秒轮询内容没变就不换 runs / hierarchy 引用，免整页空转重渲染。 */
  const runsKeyRef = useRef('')
  const hierarchyKeyRef = useRef('')

  useEffect(() => {
    hiddenRef.current = readHidden()
  }, [])

  const load = useCallback(async (silent = false) => {
    if (!silent) setLoading(true)
    try {
      const result = await api<{ items?: unknown[] }>(
        '/api/agent-registry/runs?limit=100&excludeHidden=1',
      )
      const mapped = (result.items ?? [])
        .map((row) => toMasterRunView(row as Parameters<typeof toMasterRunView>[0]))
        .filter((run) => !isMasterTaskNoise(run) && !hiddenRef.current.has(run.id))
      const runsKey = JSON.stringify(mapped)
      if (runsKey !== runsKeyRef.current) {
        runsKeyRef.current = runsKey
        setRuns(mapped)
      }
      setError(null)

      const parent = latestHierarchyParent(mapped)
      if (!parent) {
        hierarchyKeyRef.current = ''
        setHierarchy(null)
      } else {
        const children = hierarchyChildrenOf(mapped, parent)
        const loaded = await Promise.all(
          children.map(async (run) => {
            const result2 = await loadRunSteps(run.id, tRef.current('loadStepsFailed'))
            return { run, steps: result2.steps, stepsError: result2.error }
          }),
        )
        const nextHierarchy = { parent, children: loaded }
        const hierarchyKey = JSON.stringify(nextHierarchy)
        if (hierarchyKey !== hierarchyKeyRef.current) {
          hierarchyKeyRef.current = hierarchyKey
          setHierarchy(nextHierarchy)
        }
      }
    } catch (err) {
      setError(describeMasterError(err, tRef.current('loadFailed')))
    } finally {
      if (!silent) setLoading(false)
    }
  }, [])

  useEffect(() => {
    void load(false)
    const timer = window.setInterval(() => {
      if (document.visibilityState !== 'visible') return
      void load(true)
    }, 5000)
    return () => window.clearInterval(timer)
  }, [load])

  const hierarchyFinished = hierarchy ? isHierarchyFinished(hierarchy) : false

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
        memoryError = describeMasterError(err, tRef.current('clearMemoryFailed'))
      }
    }
    let hideError = ''
    try {
      const hidden = await hideTaskRuns(ids)
      if (hidden !== ids.length) {
        hideError = tRef.current('hidePartial', { hidden, total: ids.length })
      }
    } catch (err) {
      hideError = describeMasterError(err, tRef.current('hideFailed'))
    }
    for (const id of ids) hiddenRef.current.add(id)
    writeHidden(hiddenRef.current)
    setRuns((current) => current.filter((run) => !ids.includes(run.id)))
    setHierarchy(null)
    setClearOpen(false)
    setClearBusy(false)
    const notes = [tRef.current('hiddenLocal')]
    notes.push(
      hideError
        ? tRef.current('hiddenLocalOnly', { error: hideError })
        : tRef.current('hiddenSynced'),
    )
    if (memoryError) notes.push(tRef.current('memoryError', { error: memoryError }))
    else if (sessionId) notes.push(tRef.current('memoryCleared'))
    notes.push(tRef.current('artifactsKept'))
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
