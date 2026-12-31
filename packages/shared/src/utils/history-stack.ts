// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍‌‌​​‌‌‌​‌​​‌​‌‌‌​‍‍​‌‌​‌‌‌‌‍‍​‌​‌​​‌‌‍‍​‌​​‌​​‌‍‍​‌​​‌‌‌‌‍‍​‌‍‍‌​‌‌‌​‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌​​‌‌‌‌‍‍​‌​​‌​‍‍​‌‌‌​‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​‌‌‌‌‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌‌‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 编辑器撤销 / 重做历史栈(不可变快照)通用纯函数。
 *
 * 服务对象:多维表格(.ibase)、思维笔记(.imind)、画板(.iboard)等 JSON 文档编辑器;
 * Web 面板与 RN 移动端共用同一形态,各端只做原生接线,不再各自抄一份 past/future 模型。
 *
 * 注意:无限画布(packages/shared/src/canvas)有自己的实例化状态栈,面向画布事务与选区,
 * 与这里的不可变快照栈用途不同,不复用也不替换。
 */

export interface HistoryStack<T> {
  /** 已撤销方向的历史快照,末尾为最近一次可回到的状态。 */
  readonly past: readonly T[]
  /** 已重做方向的历史快照,开头为最近一次可重做的状态。 */
  readonly future: readonly T[]
}

/** 默认历史条数上限(与既有面板口径一致)。 */
export const DEFAULT_HISTORY_LIMIT = 50

/** 空历史栈。 */
export function emptyHistoryStack<T>(): HistoryStack<T> {
  return { past: [], future: [] }
}

/**
 * 提交一次编辑变更:变更前的当前快照压入 past,清空 future(新分支不可再重做旧分支)。
 *
 * @param previous 上一轮历史
 * @param current  变更前的当前快照(撤销时可回到的状态)
 * @param limit    past 条数上限,超出丢弃最早的快照
 */
export function pushHistory<T>(
  previous: HistoryStack<T>,
  current: T,
  limit: number = DEFAULT_HISTORY_LIMIT,
): HistoryStack<T> {
  const capped = Math.max(1, Math.floor(limit))
  return {
    past: [...previous.past.slice(-(capped - 1)), current],
    future: [],
  }
}

/**
 * 撤销一步。无可撤销时返回 null;否则返回回到的状态与更新后的历史栈。
 *
 * @param history 当前历史
 * @param current 变更前的当前快照(压入 future,供重做)
 */
export function undoHistory<T>(
  history: HistoryStack<T>,
  current: T,
): { state: T; stack: HistoryStack<T> } | null {
  const previous = history.past[history.past.length - 1]
  if (previous === undefined) return null
  return {
    state: previous,
    stack: {
      past: history.past.slice(0, -1),
      future: [current, ...history.future],
    },
  }
}

/**
 * 重做一步。无可重做时返回 null;否则返回前进到的状态与更新后的历史栈。
 *
 * @param history 当前历史
 * @param current 变更前的当前快照(压入 past,供再次撤销)
 */
export function redoHistory<T>(
  history: HistoryStack<T>,
  current: T,
): { state: T; stack: HistoryStack<T> } | null {
  const next = history.future[0]
  if (next === undefined) return null
  return {
    state: next,
    stack: {
      past: [...history.past, current],
      future: history.future.slice(1),
    },
  }
}

/** 是否可撤销。 */
export function canUndo<T>(history: HistoryStack<T>): boolean {
  return history.past.length > 0
}

/** 是否可重做。 */
export function canRedo<T>(history: HistoryStack<T>): boolean {
  return history.future.length > 0
}
