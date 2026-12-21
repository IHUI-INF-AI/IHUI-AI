export interface TimeoutSlot {
  current: ReturnType<typeof setTimeout> | null
}

/** 创建可清空的定时器槽位（Web 与 RN 轮询/流式超时共用）。 */
export function createTimeoutSlot(): TimeoutSlot {
  return { current: null }
}

/** 清空槽位内定时器并复位；空槽位调用无副作用。 */
export function clearTimeoutSlot(slot: TimeoutSlot): void {
  if (slot.current) {
    clearTimeout(slot.current)
    slot.current = null
  }
}

/** 取消定时器并返回 null,便于调用方原地复位槽位引用。 */
export function cancelTimer(timer: ReturnType<typeof setTimeout> | null): null {
  if (timer) clearTimeout(timer)
  return null
}

/** 周期定时器控制器:start 自动清旧表,stop 幂等清表并复位,unref 兼容 Node/Bun 不阻止进程退出。 */
export interface IntervalController {
  start(callback: () => void, ms: number): void
  stop(): void
  unref(): void
}

export function createIntervalController(): IntervalController {
  let timer: ReturnType<typeof setInterval> | null = null
  return {
    start(callback, ms) {
      if (timer) {
        clearInterval(timer)
        timer = null
      }
      timer = setInterval(callback, ms)
    },
    stop() {
      if (timer) {
        clearInterval(timer)
        timer = null
      }
    },
    unref() {
      ;(timer as { unref?: () => void } | null)?.unref?.()
    },
  }
}
