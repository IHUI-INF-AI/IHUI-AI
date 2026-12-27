import { toggleSetValue } from './toggle-set'

type NumberSetUpdater = (updater: (prev: Set<number>) => Set<number>) => void

/** 构造单个数字索引的勾选切换处理器（供会话导入预览等按序号多选清单共用）。 */
export function makeToggleNumberHandler(setSelected: NumberSetUpdater): (index: number) => void {
  return (index) => setSelected((prev) => toggleSetValue(prev, index))
}

/** 构造全选/取消全选处理器；getCount 返回 null 表示当前无可操作预览（保持原 no-op 语义）。 */
export function makeToggleAllNumbersHandler(
  setSelected: NumberSetUpdater,
  getCount: () => number | null,
): () => void {
  return () => {
    const count = getCount()
    if (count === null) return
    setSelected((prev) => {
      if (count <= 0 || prev.size === count) return new Set()
      return new Set(Array.from({ length: count }, (_, i) => i))
    })
  }
}
