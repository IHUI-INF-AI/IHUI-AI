// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
/** 「我的任务」的三个动作：精确控制定位、忽略清空提示、清空整组任务（组合式，无自持状态）。 */
'use client'

import type { Dispatch, RefObject, SetStateAction } from 'react'

import type { MasterRunView as AgentRunView } from './master-types'
import type { HierarchyView } from './my-tasks-types'

import {
  DISMISSED_CLEAR_KEY,
  HIDDEN_RUNS_KEY,
  clearMasterSession,
  hideTaskRuns,
  writeStoredSet,
} from './my-tasks-api'

export interface MyTasksActionDeps {
  controlRef: RefObject<HTMLDetailsElement | null>
  hiddenRunIdsRef: RefObject<Set<string>>
  dismissedClearRef: RefObject<Set<string>>
  clearPrompt: HierarchyView | null
  clearBusy: boolean
  setControlRunId: (runId: string) => void
  setClearPrompt: (value: HierarchyView | null) => void
  setClearBusy: (value: boolean) => void
  setRuns: Dispatch<SetStateAction<AgentRunView[]>>
  setHierarchy: (value: HierarchyView | null) => void
  setNotice: (value: string) => void
}

export function createMyTasksActions({
  controlRef,
  hiddenRunIdsRef,
  dismissedClearRef,
  clearPrompt,
  clearBusy,
  setControlRunId,
  setClearPrompt,
  setClearBusy,
  setRuns,
  setHierarchy,
  setNotice,
}: MyTasksActionDeps) {
  function openControl(runId: string) {
    setControlRunId(runId)
    window.requestAnimationFrame(() => {
      const element = controlRef.current
      if (!element) return
      element.open = true
      element.scrollIntoView?.({ behavior: 'smooth', block: 'center' })
    })
  }

  function dismissClearPrompt() {
    if (!clearPrompt) return
    dismissedClearRef.current.add(clearPrompt.parent.id)
    writeStoredSet(DISMISSED_CLEAR_KEY, dismissedClearRef.current)
    setClearPrompt(null)
  }

  async function clearHierarchy() {
    if (!clearPrompt || clearBusy) return
    const target = clearPrompt
    const sessionId = target.parent.metadata?.masterSessionId
    const ids = [target.parent.id, ...target.children.map((child) => child.run.id)]
    setClearBusy(true)

    let memoryError = ''
    if (sessionId) {
      try {
        await clearMasterSession(sessionId)
      } catch (err) {
        memoryError = err instanceof Error ? err.message : '清空对话记录失败，请稍后重试'
      }
    }

    let hideError = ''
    try {
      const hidden = await hideTaskRuns(ids)
      if (hidden !== ids.length) {
        hideError = `服务器只收起了 ${hidden}/${ids.length} 条任务`
      }
    } catch (err) {
      hideError = err instanceof Error ? err.message : '服务器隐藏失败，请稍后重试'
    }

    for (const id of ids) hiddenRunIdsRef.current.add(id)
    writeStoredSet(HIDDEN_RUNS_KEY, hiddenRunIdsRef.current)
    setRuns((current) => current.filter((run) => !ids.includes(run.id)))
    setHierarchy(null)
    setClearPrompt(null)
    setClearBusy(false)

    const notes = ['已从「我的任务」收起这组任务记录。']
    if (hideError) {
      notes.push(`服务器同步失败，本次只在本机收起：${hideError}`)
    } else {
      notes.push('服务器也同步收起，换浏览器不会再出现。')
    }
    if (memoryError) {
      notes.push(`这次对话的上下文记忆没清掉：${memoryError}`)
    } else if (sessionId) {
      notes.push('这次对话的上下文记忆已清空。')
    }
    notes.push('已经生成的文件和审计记录都保留。')
    setNotice(notes.join(' '))
  }

  return { openControl, dismissClearPrompt, clearHierarchy }
}
