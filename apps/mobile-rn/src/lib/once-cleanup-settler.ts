/** 只能落定一次的收尾器：落定时先执行登记的清理函数，再执行结果回调。 */
export interface OnceCleanupSettler {
  setCleanup(cleanup: () => void): void
  settle(run: () => void): void
}

export function createOnceCleanupSettler(): OnceCleanupSettler {
  let settled = false
  let cleanup: () => void = () => {}
  return {
    setCleanup(next) {
      cleanup = next
    },
    settle(run) {
      if (settled) return
      settled = true
      cleanup()
      run()
    },
  }
}
