import { errorMessage } from '@ihui/shared/utils/error-messages';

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

const PRIORITY_ORDER: Record<WarmerPriority, number> = {
  critical: 0,
  normal: 1,
  lazy: 2,
}

const tasks = new Map<string, ScheduledTask>()
let backend: CacheBackend | null = null

/** 注册一个预热任务。 */
export function registerWarmer(task: WarmerTask): void {
  if (tasks.has(task.name)) {
    throw new Error(`预热任务 "${task.name}" 已存在`)
  }
  tasks.set(task.name, {
    ...task,
    timer: null,
    lastRunAt: null,
    lastKeysWritten: 0,
    lastError: null,
  })
}

/** 执行单个预热任务。 */
async function runTask(task: ScheduledTask): Promise<void> {
  if (!backend) {
    task.lastError = '缓存后端未初始化'
    return
  }
  try {
    const count = await task.load(backend)
    task.lastKeysWritten = count
    task.lastRunAt = new Date()
    task.lastError = null
  } catch (err) {
    task.lastError = errorMessage(err)
  }
}

/** 执行所有预热任务（按优先级排序）。 */
export async function runWarmup(priority?: WarmerPriority): Promise<{
  executed: number
  failed: number
  totalKeys: number
}> {
  const sorted = Array.from(tasks.values()).sort(
    (a, b) => PRIORITY_ORDER[a.priority] - PRIORITY_ORDER[b.priority],
  )
  const filtered = priority ? sorted.filter((t) => t.priority === priority) : sorted

  let executed = 0
  let failed = 0
  let totalKeys = 0
  for (const task of filtered) {
    await runTask(task)
    executed++
    if (task.lastError) failed++
    totalKeys += task.lastKeysWritten
  }
  return { executed, failed, totalKeys }
}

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