// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

/**
 * 更新就绪后点「一会再说」保留的重启胶囊状态（Web / RN 共用）。
 *
 * 2026-12-18 李总定稿：重启入口必须保留；桌面侧边栏与移动端抽屉都在左侧底部
 * 用户行内右侧显示它（不再单独占一排）。更新卡与侧边栏/抽屉没有父子关系，卡片收起时
 * 把重启回调写入本 store，侧边栏里的 UpdateReadyMini 订阅后渲染，点下去仍走各自平台同一个更新重启实现。
 * 2026-12-18 李总补充：文字「立即重启」只展示 3 秒，到时自动收回成只显示图标；
 * 计时放在共用 store，抽屉晚打开时也直接是图标态，Web/RN 共用同一份节奏。
 */
import { UPDATE_PROMPT } from '@ihui/design-tokens'
import { useSyncExternalStore } from 'react'
import { notifyListeners } from '../utils/listener-set.js'

export type UpdateMiniState = {
  visible: boolean
  /** 3 秒到点后为 true：只保留重启图标，仍可点击。 */
  compact: boolean
  onRestart: (() => void) | null
}

const HIDDEN: UpdateMiniState = { visible: false, compact: false, onRestart: null }
let state: UpdateMiniState = HIDDEN
let collapseTimer: ReturnType<typeof setTimeout> | null = null
const listeners = new Set<() => void>()

const emit = (): void => {
  notifyListeners(listeners)
}

function clearCollapseTimer(): void {
  if (collapseTimer === null) return
  clearTimeout(collapseTimer)
  collapseTimer = null
}

export function showUpdateMini(onRestart: () => void): void {
  clearCollapseTimer()
  state = { visible: true, compact: false, onRestart }
  emit()
  collapseTimer = setTimeout(() => {
    collapseTimer = null
    if (!state.visible || state.compact) return
    state = { ...state, compact: true }
    emit()
  }, UPDATE_PROMPT.mini.collapseDelayMs)
}

export function hideUpdateMini(): void {
  clearCollapseTimer()
  if (!state.visible && state.onRestart === null) return
  state = HIDDEN
  emit()
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

const getSnapshot = (): UpdateMiniState => state

export function useUpdateMini(): UpdateMiniState {
  return useSyncExternalStore(subscribe, getSnapshot, getSnapshot)
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
