// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 监控管理 API
 * 对接后端 schedule.ts / admin-sys.ts(job/job_log/online) / admin-extended.ts(online-users),
 * 覆盖定时任务、任务日志、RuoYi 定时任务、在线用户模块 */
import type { ApiResult } from '@ihui/types';


import { fetchApi } from '../client.js';

import { buildQs, type PageData, type PageQuery } from '../utils.js';


// ===================== 类型定义 =====================

export interface ScheduleTask {
  id: string
  name: string
  cronExpression: string
  description?: string | null
  targetService?: string | null
  targetMethod?: string | null
  parameters?: string | null
  priority?: number
  maxRetryCount?: number
  timeout?: number
  enabled: boolean
  createdAt: string
  updatedAt?: string
  lastRunAt?: string | null
  lastRunStatus?: string
  [key: string]: unknown
}

export interface ScheduleLog {
  id: string
  taskId: string
  status: string
  startTime?: string
  endTime?: string
  duration?: number
  result?: string | null
  errorMessage?: string | null
  createdAt: string
  [key: string]: unknown
}

export interface SysJob {
  jobId: number
  jobName: string
  jobGroup?: string
  invokeTarget: string
  cronExpression: string
  misfirePolicy?: string
  concurrent?: string
  status?: string
  remark?: string
  createTime?: string
  [key: string]: unknown
}

export interface SysJobLog {
  jobLogId?: number
  jobName?: string
  jobGroup?: string
  invokeTarget?: string
  jobMessage?: string
  status?: string
  createTime?: string
  [key: string]: unknown
}





// ===================== schedule/tasks（定时任- 公共只读=====================









// ===================== schedule（别名端- 创建/更新/删除/完成=====================



export async function updateScheduleTask(
  id: string,
  body: Partial<ScheduleTask>,
): Promise<ApiResult<{ task: ScheduleTask }>> {
  return fetchApi<{ task: ScheduleTask }>(`/api/schedule/${id}`, {
    method: 'PUT',
    body: JSON.stringify(body),
  })
}





// ===================== admin/schedule/tasks（定时任- 管理员写操作=====================













// ===================== admin/job（RuoYi 定时任务=====================

export async function listJobs(
  query: PageQuery & { jobName?: string; jobGroup?: string; status?: string } = {},
): Promise<ApiResult<PageData<SysJob>>> {
  return fetchApi<PageData<SysJob>>(`/api/admin/job/list${buildQs(query)}`)
}

export async function getJob(jobId: number | string): Promise<ApiResult<{ data: SysJob }>> {
  return fetchApi<{ data: SysJob }>(`/api/admin/job/${jobId}`)
}



export async function updateJob(
  body: Partial<SysJob> & { jobId: number },
): Promise<ApiResult<{ job: SysJob }>> {
  return fetchApi<{ job: SysJob }>('/api/admin/job', {
    method: 'PUT',
    body: JSON.stringify(body),
  })
}



export async function runJob(
  jobId: number,
  jobGroup?: string,
): Promise<ApiResult<{ jobId: number; message: string }>> {
  return fetchApi<{ jobId: number; message: string }>('/api/admin/job/run', {
    method: 'PUT',
    body: JSON.stringify({ jobId, jobGroup }),
  })
}



// ===================== admin/job/log（RuoYi 任务日志=====================

export async function listJobLogs(
  query: PageQuery & { jobName?: string; jobGroup?: string; status?: string } = {},
): Promise<ApiResult<PageData<SysJobLog>>> {
  return fetchApi<PageData<SysJobLog>>(`/api/admin/job/log/list${buildQs(query)}`)
}

export async function cleanJobLogs(): Promise<ApiResult<Record<string, unknown>>> {
  return fetchApi<Record<string, unknown>>('/api/admin/job/log/clean', { method: 'DELETE' })
}

// ===================== admin/online（在线会- refresh_tokens=====================





// ===================== admin/online-users（在线用- online_users 表） =====================




// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠