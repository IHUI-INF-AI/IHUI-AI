/** 返回更新了指定字段的新对象(浅拷贝,不修改原对象),供各端表单 setState 复用。 */
export function updateFieldValue<T extends object, K extends keyof T>(
  setState: (updater: (prev: T) => T) => void,
  key: K,
  value: T[K],
): void {
  setState((prev) => ({ ...prev, [key]: value }))
}
