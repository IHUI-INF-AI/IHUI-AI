/** 向有容量上限的 Map 写入键值；达到上限且为新键时淘汰最早插入的键。 */
export function setWithLRU<K, V>(map: Map<K, V>, key: K, value: V, max: number): void {
  if (map.size >= max && !map.has(key)) {
    const firstKey = map.keys().next().value
    if (firstKey !== undefined) map.delete(firstKey)
  }
  map.set(key, value)
}
