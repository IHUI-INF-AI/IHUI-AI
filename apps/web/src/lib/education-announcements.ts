// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

/**
 * 教育首页公告栏数据装配（纯函数，无 React 依赖）。
 *
 * 公告栏只展示教育相关内容，数据全部来自真实接口，不写死运营文案：
 * 1) 教育平台公告 GET /api/messages/announcements（后台发布的教育公告）；
 * 2) 课程上新 GET /api/learn/lessons（按创建时间倒序取最近 2 门）；
 * 3) 直播课堂 GET /api/live/channels（直播中优先，取 1 场）；
 * 4) 热门测验 GET /api/exam/papers（按创建时间倒序取最近 2 套）。
 *
 * 排序：教育公告（后台顺序）→ 课程 → 直播 → 考试；同标题只保留第一条。
 */

export const EDUCATION_ANNOUNCEMENT_LIMIT = 8

export type EducationAnnouncementKind = 'notice' | 'course' | 'live' | 'exam'

export interface EducationAnnouncementItem {
  id: string
  kind: EducationAnnouncementKind
  text: string
  /** 课程/直播/考试详情页；教育公告用 content 在当前页弹出详情 */
  href?: string
  content?: string | null
}

export interface EducationNoticeSource {
  id: string
  title: string
  content?: string | null
}

export interface EducationCourseSource {
  id: string
  title: string
  createdAt?: string | null
}

export interface EducationLiveSource {
  id: string
  title: string
  isLive?: boolean
  startTime?: string | null
}

export interface EducationExamSource {
  id: string
  title: string
  createdAt?: string | null
}

export interface EducationAnnouncementSources {
  notices?: readonly EducationNoticeSource[]
  courses?: readonly EducationCourseSource[]
  lives?: readonly EducationLiveSource[]
  exams?: readonly EducationExamSource[]
}

const MAX_NOTICES = 3
const MAX_COURSES = 2
const MAX_LIVES = 1
const MAX_EXAMS = 2

function toTime(value: string | null | undefined): number {
  const t = value ? Date.parse(value) : Number.NaN
  return Number.isFinite(t) ? t : 0
}

function normalizeTitle(title: string): string {
  return title.trim().toLowerCase()
}

/** 公告栏当前内容的稳定签名：内容变化（新公告/新课程/标题更新）时变化，用于关闭态自动重新出现 */
export function educationAnnouncementSignature(
  items: readonly Pick<EducationAnnouncementItem, 'kind' | 'id' | 'text'>[],
): string {
  return items.map((item) => `${item.kind}:${item.id}:${item.text}`).join('|')
}

export function buildEducationAnnouncementItems(
  sources: EducationAnnouncementSources,
): EducationAnnouncementItem[] {
  const items: EducationAnnouncementItem[] = []
  const seen = new Set<string>()

  const push = (item: EducationAnnouncementItem) => {
    if (items.length >= EDUCATION_ANNOUNCEMENT_LIMIT) return
    const key = normalizeTitle(item.text)
    if (!key || seen.has(key)) return
    seen.add(key)
    items.push(item)
  }

  for (const notice of sources.notices ?? []) {
    if (items.filter((item) => item.kind === 'notice').length >= MAX_NOTICES) break
    const title = notice.title?.trim()
    if (!title) continue
    push({
      id: `notice-${notice.id}`,
      kind: 'notice',
      text: title,
      content: notice.content ?? null,
    })
  }

  const courses = [...(sources.courses ?? [])].sort(
    (a, b) => toTime(b.createdAt) - toTime(a.createdAt),
  )
  for (const course of courses.slice(0, MAX_COURSES)) {
    const title = course.title?.trim()
    if (!title) continue
    push({
      id: `course-${course.id}`,
      kind: 'course',
      text: title,
      href: `/learn/${course.id}`,
    })
  }

  const lives = [...(sources.lives ?? [])].sort(
    (a, b) => Number(!!b.isLive) - Number(!!a.isLive) || toTime(b.startTime) - toTime(a.startTime),
  )
  for (const live of lives.slice(0, MAX_LIVES)) {
    const title = live.title?.trim()
    if (!title) continue
    push({
      id: `live-${live.id}`,
      kind: 'live',
      text: title,
      href: `/live/${live.id}`,
    })
  }

  const exams = [...(sources.exams ?? [])].sort((a, b) => toTime(b.createdAt) - toTime(a.createdAt))
  for (const exam of exams.slice(0, MAX_EXAMS)) {
    const title = exam.title?.trim()
    if (!title) continue
    push({
      id: `exam-${exam.id}`,
      kind: 'exam',
      text: title,
      href: `/exam/${exam.id}`,
    })
  }

  return items
}
