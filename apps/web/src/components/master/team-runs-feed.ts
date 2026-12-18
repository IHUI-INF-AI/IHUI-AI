// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/** 总管 · 团队运行的取数层（2026-12-10 O76 第二十一刀），从面板原样抽出。 */
'use client'

import * as React from 'react'
import {
  cancelSubagentDispatch,
  getAllSubagentDispatches,
  getSubagentStats,
  resumeSubagentDispatch,
  type SubagentDispatch,
  type SubagentGlobalStats,
} from '@ihui/api-client'
import { useSmartPoll } from './master-poll'
import { RUNNING_STATUS, matchesFilter, type StatusFilter } from './team-runs-meta'

export function useTeamRuns() {
  const [dispatches, setDispatches] = React.useState<SubagentDispatch[]>([])
  const [stats, setStats] = React.useState<SubagentGlobalStats | null>(null)
  const [filter, setFilter] = React.useState<StatusFilter>('all')
  const [selected, setSelected] = React.useState<SubagentDispatch | null>(null)
  const [loading, setLoading] = React.useState(true)
  const [error, setError] = React.useState('')
  const [busyId, setBusyId] = React.useState<string | null>(null)
  const [actionError, setActionError] = React.useState('')
  const [confirmCancel, setConfirmCancel] = React.useState<SubagentDispatch | null>(null)

  const refresh = React.useCallback(async (silent = false) => {
    if (!silent) setLoading(true)
    try {
      const [all, global] = await Promise.all([
        getAllSubagentDispatches({ limit: 60 }),
        getSubagentStats().catch(() => null),
      ])
      const rows = all.dispatches ?? []
      setDispatches(rows)
      // 详情页开着的时候停止/继续，卡片必须跟着换成新状态，不能停在旧快照上。
      setSelected((prev) => (prev ? (rows.find((row) => row.id === prev.id) ?? prev) : null))
      setStats(global)
      // 轮询成功就把上一轮的手动错误收掉，不让人一直看着已经恢复的报错。
      setError('')
    } catch (cause) {
      // 轮询失败不打扰已经看到的结果；手动刷新才把错误摆到台面上。
      if (!silent) setError((cause as Error).message || '团队运行暂时读不到')
    } finally {
      setLoading(false)
    }
  }, [])

  // 有任务在跑时 2.5 秒一拍，全静止后 12 秒一拍；页面隐藏时自动停。
  useSmartPoll(() => refresh(true), {
    active: dispatches.some((dispatch) => RUNNING_STATUS.has(dispatch.status)),
  })

  async function stopDispatch(dispatch: SubagentDispatch) {
    setBusyId(dispatch.id)
    setActionError('')
    try {
      await cancelSubagentDispatch(dispatch.id)
      setConfirmCancel(null)
      await refresh()
    } catch (cause) {
      setActionError((cause as Error).message || '停止失败，任务可能已经结束')
    } finally {
      setBusyId(null)
    }
  }

  async function continueDispatch(dispatch: SubagentDispatch) {
    setBusyId(dispatch.id)
    setActionError('')
    try {
      await resumeSubagentDispatch(dispatch.id)
      await refresh()
    } catch (cause) {
      setActionError((cause as Error).message || '这条任务没有可用的检查点，无法继续')
    } finally {
      setBusyId(null)
    }
  }

  const filtered = React.useMemo(
    () => dispatches.filter((dispatch) => matchesFilter(dispatch, filter)),
    [dispatches, filter],
  )

  return {
    actionError,
    busyId,
    confirmCancel,
    continueDispatch,
    dispatches,
    error,
    filter,
    filtered,
    loading,
    refresh,
    selected,
    setActionError,
    setConfirmCancel,
    setFilter,
    setSelected,
    stats,
    stopDispatch,
  }
}
