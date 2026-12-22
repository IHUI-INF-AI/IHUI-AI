// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/** 发布历史任务卡的共享类型与状态样式（主卡与展开详情共用，避免重复定义）。 */

export interface Target {
  readonly platform: string
  readonly accountId?: number
  readonly status?: string
  readonly url?: string | null
  readonly error?: string | null
  readonly durationMs?: number
}

/** 单平台真实执行结果(GET /tasks 列表 platforms 字段) */
export interface PlatformResult {
  readonly platform: string
  readonly success: boolean
  readonly publishedUrl?: string | null
  readonly platformContentId?: string | null
  readonly errorMessage?: string | null
  readonly durationMs?: number
}

export interface TaskCardTask {
  readonly id: number
  readonly taskId?: string
  readonly title: string
  readonly status: string
  readonly createdAt?: string
  readonly scheduledAt?: string | null
  readonly platformCount?: number
  readonly format?: string
  readonly targets?: ReadonlyArray<Target>
  readonly platforms?: ReadonlyArray<PlatformResult>
  readonly error?: string | null
}

export const STATUS_LABEL: Record<string, string> = {
  success: '成功',
  failed: '失败',
  pending: '待处理',
  draft: '草稿',
  running: '运行中',
  skipped: '跳过',
}

export const STATUS_STYLE: Record<string, string> = {
  success: 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400',
  failed: 'bg-rose-500/10 text-rose-600 dark:text-rose-400',
  pending: 'bg-muted text-muted-foreground',
  draft: 'bg-sky-500/10 text-sky-600 dark:text-sky-400',
  running: 'bg-amber-500/10 text-amber-600 dark:text-amber-400',
  skipped: 'bg-muted text-muted-foreground',
}
