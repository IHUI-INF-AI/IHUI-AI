/** 切换单个 ID 的选中态：存在则移除，不存在则追加。 */
export function toggleSelectedId(ids: string[], id: string): string[] {
  return ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id]
}

/** 全选/取消全选：已全选时清空，否则选中全部行 ID。 */
export function toggleAllSelectedIds(allChecked: boolean, allIds: string[]): string[] {
  return allChecked ? [] : allIds
}
