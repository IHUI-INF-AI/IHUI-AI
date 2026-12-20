// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/** 可停止的定时任务/调度句柄；node-cron 与自建调度器都满足这一结构。 */
export interface StoppableTask {
  stop(): void
}

/** 停止定时任务并清空引用，返回新的空引用供调用方回写。 */
export function stopScheduledTask<T extends StoppableTask | null>(task: T): null {
  task?.stop()
  return null
}

/** 停止任务并在确实停下时执行收尾回调（用于仅停过一次才打停止日志）。 */
export function stopScheduledTaskWithLog<T extends StoppableTask | null>(
  task: T,
  onStopped: () => void,
): null {
  if (!task) return null
  task.stop()
  onStopped()
  return null
}

/** 停止整组定时任务：有任务时逐个停机、清空数组并按需调用收尾回调。 */
export function stopScheduledTaskList(tasks: StoppableTask[], onStopped?: () => void): void {
  if (tasks.length === 0) return
  for (const task of tasks) task.stop()
  tasks.length = 0
  onStopped?.()
}

type SchedulerTimer = ReturnType<typeof setTimeout> | ReturnType<typeof setInterval>

/** 清理 setTimeout 句柄并返回空引用，供调用方原地回写。 */
export function clearSchedulerTimeout(timer: SchedulerTimer | null): null {
  if (timer) clearTimeout(timer)
  return null
}

/** 清理 setInterval 句柄并返回空引用，供调用方原地回写。 */
export function clearSchedulerInterval(timer: SchedulerTimer | null): null {
  if (timer) clearInterval(timer)
  return null
}
