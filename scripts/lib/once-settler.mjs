/** 构造仅生效一次的收口函数：首次调用先执行清理再交给 Promise resolve，重复调用直接忽略。 */
export function makeOnceSettler(resolve, onSettle) {
  let settled = false
  return (value) => {
    if (settled) return
    settled = true
    if (onSettle) onSettle()
    resolve(value)
  }
}
