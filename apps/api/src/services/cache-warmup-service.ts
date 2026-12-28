

type WarmerPriority = 'critical' | 'normal' | 'lazy'

/** 缓存后端接口（与 ioredis 兼容）。 */
interface CacheBackend {
  get(key: string): Promise<string | null>
  set(key: string, value: string, ttlSec?: number): Promise<void>
  del(key: string): Promise<void>
}

interface WarmerTask {
  name: string
  priority: WarmerPriority
  /** 加载并写入缓存的函数。返回写入的键数。 */
  load: (cache: CacheBackend) => Promise<number>
  /** 预热间隔（毫秒），undefined 表示仅启动时执行一次。 */
  intervalMs?: number
}

interface ScheduledTask extends WarmerTask {
  timer: NodeJS.Timeout | null
  lastRunAt: Date | null
  lastKeysWritten: number
  lastError: string | null
}



const tasks = new Map<string, ScheduledTask>()


/** 注册一个预热任务。 */


/** 执行单个预热任务。 */


/** 执行所有预热任务（按优先级排序）。 */


/** 停止所有定时预热任务。 */
export function stopScheduledWarmup(): void {
  for (const task of tasks.values()) {
    if (task.timer) {
      clearInterval(task.timer)
      task.timer = null
    }
  }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠