

/** 共享黑板条目(agent 间共享上下文) */
export interface BlackboardEntry {
  /** 条目 ID */
  id: string
  /** 键(如 "current_design" / "shared_context") */
  key: string
  /** 值 */
  value: string
  /** 写入的 agent 名 */
  writtenBy: string
  /** 关联的子任务 ID */
  subTaskId?: string
  /** 时间戳(ISO) */
  timestamp: string
  /** 读取过的 agent 列表 */
  readBy: string[]
}

/** 失败重试策略 */
export interface RetryPolicy {
  /** 最大重试次数 */
  maxRetries: number
  /** 退避策略 */
  backoff: 'fixed' | 'linear' | 'exponential'
  /** 初始延迟(ms) */
  initialDelayMs: number
  /** 最大延迟(ms) */
  maxDelayMs: number
  /** 可重试的错误类型 */
  retryableErrors: Array<'timeout' | 'rate_limited' | 'overloaded' | 'network' | 'unknown'>
}

/** 故障转移配置 */
export interface FailoverConfig {
  /** 主 agent */
  primary: string
  /** 备用 agent 列表 */
  fallbacks: string[]
  /** 触发转移的条件 */
  triggerOn: Array<'failure' | 'timeout' | 'low_quality'>
  /** 质量阈值(triggerOn 含 low_quality 时) */
  qualityThreshold?: number
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠