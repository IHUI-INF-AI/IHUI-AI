// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

/**
 * 反馈工单、商业化询价、资源库与积分任务跨端词表唯一出口。
 *
 * API 校验、Web 表单/管理页、共享屏与端内页面都从 `@ihui/types` 主入口取值，
 * 各端仅保留旧导出名做类型/数组别名，不再复制第二份取值数组。
 */

/** 用户反馈类型（反馈中心，bug / 功能建议 / 改进 / 其他）。 */
export const FEEDBACK_TICKET_TYPES = ['bug', 'feature', 'improvement', 'other'] as const
export type FeedbackTicketType = (typeof FEEDBACK_TICKET_TYPES)[number]

/** 用户反馈处理状态。 */
export const FEEDBACK_TICKET_STATUSES = ['pending', 'reviewing', 'resolved', 'closed'] as const
export type FeedbackTicketStatus = (typeof FEEDBACK_TICKET_STATUSES)[number]

/** 用户反馈优先级。 */
export const FEEDBACK_TICKET_PRIORITIES = ['low', 'medium', 'high'] as const
export type FeedbackTicketPriority = (typeof FEEDBACK_TICKET_PRIORITIES)[number]

/** 商业化服务询价：服务类型。 */
export const INQUIRY_SERVICE_TYPES = [
  'deployment',
  'training',
  'custom',
  'consulting',
  'other',
] as const
export type InquiryServiceType = (typeof INQUIRY_SERVICE_TYPES)[number]

/** 商业化服务询价：预算范围。 */
export const INQUIRY_BUDGET_RANGES = ['under5k', '5kTo20k', '20kTo50k', 'over50k'] as const
export type InquiryBudgetRange = (typeof INQUIRY_BUDGET_RANGES)[number]

/** 商业化服务询价：期望交付时间。 */
export const INQUIRY_TIMELINES = ['urgent', 'month', 'flexible'] as const
export type InquiryTimeline = (typeof INQUIRY_TIMELINES)[number]

/** 商业化服务询价：后台跟进状态。 */
export const INQUIRY_STATUSES = ['pending', 'contacted', 'quoted', 'won', 'lost'] as const
export type InquiryStatus = (typeof INQUIRY_STATUSES)[number]

/** 资源库资源类型值（顺序与列表筛选/编辑下拉一致）。 */
export const RESOURCE_TYPES = [
  'other',
  'word',
  'excel',
  'ppt',
  'pdf',
  'image',
  'txt',
  'file',
] as const
export type ResourceType = (typeof RESOURCE_TYPES)[number]

/** 资源库资源类型中文档位（Web 与 App 共用，label 为业务中文）。 */
export const RESOURCE_TYPE_OPTIONS = [
  { value: 'other', label: '其他' },
  { value: 'word', label: 'Word' },
  { value: 'excel', label: 'Excel' },
  { value: 'ppt', label: 'PPT' },
  { value: 'pdf', label: 'PDF' },
  { value: 'image', label: '图片' },
  { value: 'txt', label: 'TXT' },
  { value: 'file', label: '文件' },
] as const

/** 积分任务中心任务周期页签。 */
export const POINTS_TASK_TYPES = ['daily', 'weekly', 'newbie'] as const
export type PointsTaskType = (typeof POINTS_TASK_TYPES)[number]
