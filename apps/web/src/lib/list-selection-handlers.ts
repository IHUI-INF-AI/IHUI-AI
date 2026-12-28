import { toggleAllSelectedIds, toggleSelectedId } from './selection'

/** 构造全选/取消全选处理器：复用当前全选状态与行 ID 列表更新选中集。 */
export function makeToggleAllHandler(
  allChecked: boolean,
  allIds: string[],
  setIds: (ids: string[]) => void,
): () => void {
  return () => setIds(toggleAllSelectedIds(allChecked, allIds))
}

/** 构造单行选中切换处理器：按行 ID 切换并更新选中集。 */
export function makeToggleOneHandler(
  setIds: (updater: (prev: string[]) => string[]) => void,
): (id: string) => void {
  return (id) => setIds((s) => toggleSelectedId(s, id))
}
