/** 按值切换只读集合成员，返回新集合（供各端多选清单共用，避免重复手写切换逻辑）。 */
export function toggleSetValue<T>(prev: ReadonlySet<T>, value: T): Set<T> {
  const next = new Set(prev)
  if (next.has(value)) next.delete(value)
  else next.add(value)
  return next
}
