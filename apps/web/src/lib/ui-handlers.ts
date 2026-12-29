type IdSetter<T> = (id: T) => void
type FlagSetter = (open: boolean) => void

/** 构造「选中某条并打开详情」处理器，保留原选中态与弹层状态。 */
export function makeDetailOpener<T>(setSelectedId: IdSetter<T>, setDetailOpen: FlagSetter): (id: T) => void {
  return (id) => {
    setSelectedId(id)
    setDetailOpen(true)
  }
}

/** 构造拖拽结束清空起点/悬停位的处理器。 */
export function makeDragEndHandler(
  setDragIndex: (index: number | null) => void,
  setOverIndex: (index: number | null) => void,
): () => void {
  return () => {
    setDragIndex(null)
    setOverIndex(null)
  }
}
