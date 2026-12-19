// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { unwrapApiResult } from '@/lib/api-result'
import { useQuery } from '@tanstack/react-query'
import { fetchApi } from '@/lib/api'
import type { AsyncTask } from '@/lib/ai-media'

export interface AiTaskQueryOptions<TTask = AsyncTask> {
  /** 查询键前缀，默认统一任务接口的 ai-task；不同上游任务用独立键避免串缓存。 */
  key?: string
  /** 任务查询地址；默认统一 /api/ai/tasks/:id。 */
  path?: (taskId: string) => string
  /** 非终态轮询间隔（毫秒），默认 3000。 */
  intervalMs?: number
  /** 附加到查询键的维度（例如上游模型），避免不同参数共用缓存。 */
  extraKey?: unknown
  /** 将接口返回转换为任务对象（例如外层包了一层 data.task）。 */
  transform?: (raw: unknown) => TTask
  /** 判断任务是否已到终态（到达后停止轮询）。 */
  isTerminal?: (task: TTask) => boolean
}

const defaultTaskPath = (taskId: string) => `/api/ai/tasks/${taskId}`

function isDefaultTerminalTask(task: unknown): boolean {
  const status = (task as { status?: string } | null | undefined)?.status
  return status === 'succeeded' || status === 'failed'
}

/** AI 生成组件共用任务轮询：到达终态即停，其余按间隔刷新。 */
export function useAiTask<TTask = AsyncTask>(
  taskId: string | null,
  options: AiTaskQueryOptions<TTask> = {},
) {
  const {
    key = 'ai-task',
    path = defaultTaskPath,
    intervalMs = 3000,
    extraKey,
    transform,
    isTerminal,
  } = options
  const queryKey = extraKey === undefined ? [key, taskId] : [key, taskId, extraKey]
  return useQuery({
    queryKey,
    queryFn: async () => {
      const res = await fetchApi<unknown>(path(taskId as string))
      const data = unwrapApiResult(res)
      return transform ? transform(data) : (data as TTask)
    },
    enabled: !!taskId,
    refetchInterval: (query) => {
      const data = query.state.data
      if (data !== undefined && (isTerminal ? isTerminal(data) : isDefaultTerminalTask(data))) {
        return false
      }
      return intervalMs
    },
  })
}
