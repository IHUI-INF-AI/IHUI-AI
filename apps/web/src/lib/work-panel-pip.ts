// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { useWorkPanelStore } from '@/stores/work-panel'

/**
 * 「画中画监看」收进右侧工作区的唯一出口(2026-12-15 五入口收编)。
 *
 * 改造前:每个入口各自 `openAiPipWindow()` 开一个置顶系统窗(`ai-browser-pip-*`),
 * AI 一开浏览器最多能弹 5 个窗口盖在用户桌面上。改造后:全部落到工作面的
 * `pip` tab —— 同一套 `AiPipMonitor`,同样的 MJPEG 只读画面、任务条、检查点
 * 与「接管」,只是宿主从独立窗换成右侧面板。
 *
 * 选路口径:
 * - `prefer: 'cdp'`(默认,侧栏/提示条/自动监看用):该会话已有可操作的 CDP tab
 *   就直接聚焦它 —— 能操作的视图优先于只读监看,不重复占一格。
 * - `prefer: 'pip'`(CDP 工具条的监看开关用):强制开只读监看 tab,
 *   即使当前正停在同会话的 CDP tab 上,也要能开/关监看。
 */
export interface WorkPanelPipTarget {
  sessionId: string
  url?: string
  title?: string
  prefer?: 'cdp' | 'pip'
}

export type WorkPanelPipLanding = 'cdp' | 'pip'

export function openSessionInWorkPanel(target: WorkPanelPipTarget): WorkPanelPipLanding {
  const store = useWorkPanelStore.getState()
  const { sessionId, url, title, prefer = 'cdp' } = target

  if (prefer === 'cdp') {
    const cdpTab = store.tabs.find(
      (tab) => tab.state.mode === 'cdp' && tab.state.sessionId === sessionId,
    )
    if (cdpTab) {
      store.setActiveTab(cdpTab.id)
      store.openPanel()
      return 'cdp'
    }
  }

  // openPipSession 内部按 sessionId 去重:已有同会话监看 tab 时只聚焦,不复制连接。
  store.openPipSession(sessionId, url || 'about:blank', title || sessionId)
  return 'pip'
}

/** 该会话是否已有只读监看 tab(组件里要响应式状态请直接用 store 选择器)。 */
export function hasSessionPipTab(sessionId: string): boolean {
  return useWorkPanelStore
    .getState()
    .tabs.some((tab) => tab.state.mode === 'pip' && tab.state.sessionId === sessionId)
}

/** 关掉该会话的只读监看 tab;没有就返回 false(不报错、不弹提示)。 */
export function closeSessionPipTab(sessionId: string): boolean {
  const store = useWorkPanelStore.getState()
  const pipTab = store.tabs.find(
    (tab) => tab.state.mode === 'pip' && tab.state.sessionId === sessionId,
  )
  if (!pipTab) return false
  store.closeTab(pipTab.id)
  return true
}