// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * B 端内容/运营管理 API
 * 对接后端 apps/api/src/routes/admin/ 下的内容运营与平台管理模块,
 * 覆盖 ai-gc / carousel / comments / comment-logs / video-logs / developer-link /
 * identity-proportion / oss-files / monitor(alerts/alert-rules) / monitoring(logs) /
 * stats(ai-model-config / shop/withdrawal-flow / configs) / system-login-logs(courses /
 * course-videos / learn/homework / developer/agent / oauth/apps) / system-operation-logs /
 * task-developer / user-agent-audio / user-agent-image / news/information /
 * zhs-activity / zhs-agent / zhs-identity / zhs-user 模块。
 */
import type { ApiResult } from '@ihui/types';


import { fetchApi } from '../client.js';

import { buildQs, type PageData, type PageQuery } from '../utils.js';


/** 通用行类型(后端各表结构差异较大,统一用宽松索引签名,与现有 admin-*.ts 一致) */
export interface AdminRow {
  id: string | number
  createdAt?: string
  updatedAt?: string
  [key: string]: unknown
}

/** 通用删除结果(与 admin-auth.ts 的 DeleteResult 同形,局部类型避免 barrel 重导出冲突) */


// ===================== ai-gc(AI 生成内容) =====================









// ===================== carousel(轮播图) =====================

export async function listCarousel(params: PageQuery = {}): Promise<ApiResult<PageData<AdminRow>>> {
  return fetchApi<PageData<AdminRow>>(`/api/admin/carousel${buildQs(params)}`)
}

export async function addCarousel(body: Record<string, unknown>): Promise<ApiResult<AdminRow>> {
  return fetchApi<AdminRow>('/api/admin/carousel', { method: 'POST', body: JSON.stringify(body) })
}

export async function updateCarousel(
  id: string,
  body: Record<string, unknown>,
): Promise<ApiResult<AdminRow>> {
  return fetchApi<AdminRow>(`/api/admin/carousel/${id}`, {
    method: 'PUT',
    body: JSON.stringify(body),
  })
}



// ===================== comments(评论管理) =====================









// ===================== comment-logs(评论日志) =====================







// ===================== video-logs(视频日志) =====================







// ===================== developer-link(开发者链接) =====================





// ===================== identity-proportion(身份比例) =====================









// ===================== oss-files(OSS 文件) =====================









// ===================== monitor/alerts(监控告警) =====================











// ===================== monitor/alert-rules(告警抑制规则) =====================











// ===================== monitoring/logs(API 日志) =====================











// ===================== ai-model-config(AI 模型配置) =====================













// ===================== shop/withdrawal-flow(提现流水) =====================









// ===================== configs(系统配置 upsert) =====================



// ===================== courses(课程管理) =====================











/** 课程临时表详情(审计比较 after 快照) */


/** 课程回收站还原 */


// ===================== course-videos(课程视频审计) =====================





// ===================== learn/homework(课后作业) =====================









// ===================== developer/agent(Agent 变量) =====================









/** Agent 变量状态切换 */


// ===================== oauth/apps(OAuth 应用,admin 侧;用户侧见 developer.ts) =====================









/** OAuth 应用状态切换(active|disabled) */


// ===================== system/operation-logs(操作日志) =====================





// ===================== task-developer(开发者任务) =====================









// ===================== user-agent-audio(用户音频) =====================





// ===================== user-agent-image(用户图片) =====================











// ===================== news/information(资讯文章) =====================









// ===================== zhs-activity(智慧树活动) =====================









// ===================== zhs-agent(智慧树代理) =====================





// ===================== zhs-identity(智慧树身份) =====================









// ===================== zhs-user(智慧树用户) =====================





// ===================== maintenance-notice(维护公告邮件,O29) =====================

/** 维护公告邮件请求(收件人由服务端圈定,请求侧不传邮箱列表) */
interface MaintenanceNoticeEmailInput {
  /** 维护窗口,如 "2026-09-25 02:00–04:00" */
  window: string
  /** 影响范围,如 "API 与控制台" */
  scope: string
  /** 预计停机时长,如 "2 小时" */
  downtime: string
  /** 只统计收件人不发送,默认 false */
  dryRun?: boolean
  /** 首批发送量上限(缺省全量) */
  limit?: number
}

/** 维护公告邮件发送回执 */
export interface MaintenanceNoticeEmailResult {
  dryRun: boolean
  /** 本次纳入范围的收件人数 */
  total: number
  /** 全量可推送收件人池 */
  pool: number
  /** 实发统计(dryRun 时缺省);sent 按通道真实回执计数 */
  stats?: { sent: number; failed: number; stubbed: number }
  /** 邮件主题(结果回执展示用) */
  subject: string
}

/** 群发「智汇通报」维护公告邮件 — POST /api/admin/maintenance-notice/email(admin) */
export async function sendMaintenanceNoticeEmail(
  body: MaintenanceNoticeEmailInput,
): Promise<ApiResult<MaintenanceNoticeEmailResult>> {
  return fetchApi<MaintenanceNoticeEmailResult>('/api/admin/maintenance-notice/email', {
    method: 'POST',
    body: JSON.stringify(body),
  })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠