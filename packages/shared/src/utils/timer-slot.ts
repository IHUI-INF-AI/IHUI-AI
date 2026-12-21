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
