/**
 * 纯对象判定 —— 脚本层的单一实现。
 *
 * 立因(2026-12-15,§0.6):runtime-feed / runtime-roles / service-claim 三个 lib 各写一份
 * 逐字同体的 isPlainObject(都做原型判定:Object.prototype 或 null 才算纯对象)。
 * 注意与「只判 typeof/Array」的宽松版不同 —— 后者会把 Date/Map 当纯对象,这里刻意不合并。
 */
export function isPlainObject(value) {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) return false
  const proto = Object.getPrototypeOf(value)
  return proto === Object.prototype || proto === null
}