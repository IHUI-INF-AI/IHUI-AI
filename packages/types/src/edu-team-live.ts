// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

/**
 * 教学、直播间与团队域跨端词表唯一出口。
 *
 * API 校验、Web 表单、共享屏、RN 与小程序筛选都从 `@ihui/types` 主入口取值，
 * 各端仅保留旧导出名做别名，不再复制第二份取值数组。
 */

/** 考勤状态协议码（与 edu_attendance_record.status 列词表逐字一致）。 */
export const EDU_ATTENDANCE_STATUS_CODES = ['present', 'late', 'early', 'absent', 'leave'] as const
export type EduAttendanceStatusCode = (typeof EDU_ATTENDANCE_STATUS_CODES)[number]

/** 教学业务线（与 edu_class.business_line 列对齐，顺序即接口枚举顺序）。 */
export const EDU_BUSINESS_LINES = [
  'after_school_care',
  'kindergarten',
  'academic',
  'ai_course',
  'other',
] as const
export type EduBusinessLine = (typeof EDU_BUSINESS_LINES)[number]

/** 教学 AI 一键视频成片步骤（脚本 → 素材 → 合成 → 字幕）。 */
export const EDU_VIDEO_COMPOSE_STEPS = ['script', 'material', 'compose', 'subtitle'] as const
export type EduVideoComposeStep = (typeof EDU_VIDEO_COMPOSE_STEPS)[number]

/** 直播列表全量页签（含未开播的 upcoming，共享屏口径）。 */
export const LIVE_LIST_STATUS_TABS = ['all', 'upcoming', 'ongoing', 'ended'] as const

/** 直播列表三档页签（仅已发布直播，`/live/list` 与 `/live/channels` 口径）。 */
export const LIVE_LIST_PUBLISHED_TABS = ['all', 'ongoing', 'ended'] as const
export type LiveListPublishedTab = (typeof LIVE_LIST_PUBLISHED_TABS)[number]

/** 团队 / 分销团队页签（全部 / 直推 / 间推）。 */
export const TEAM_TABS = ['all', 'direct', 'indirect'] as const

/** 团队记忆类型（决策 / 约定 / 踩坑 / 数据指纹）。 */
export const TEAM_MEMORY_KINDS = ['decision', 'convention', 'pitfall', 'fingerprint'] as const

/** 团队知识条目类型（记忆 / 百科 / 卡片）。 */
export const TEAM_KNOWLEDGE_KINDS = ['memory', 'wiki', 'card'] as const

/** 教育域星期键（排课序号 1..7 依次对应 mon..sun，与 eduSchedule.weekday.* 词条同名）。 */
export const EDU_WEEKDAY_KEYS = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'] as const
export type EduWeekdayKey = (typeof EDU_WEEKDAY_KEYS)[number]
