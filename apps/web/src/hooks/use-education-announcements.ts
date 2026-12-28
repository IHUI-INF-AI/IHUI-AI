// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

'use client'

import { useQuery } from '@tanstack/react-query'
import { getExams, getLearnCourses, getLiveList } from '@ihui/api-client'
import { api } from '@/lib/content'
import { unwrapApiResultValue as unwrap } from '@/lib/api'
import {
  buildEducationAnnouncementItems,
  type EducationAnnouncementItem,
  type EducationCourseSource,
  type EducationExamSource,
  type EducationLiveSource,
  type EducationNoticeSource,
} from '@/lib/education-announcements'

/** 教育内容实时刷新间隔：后台发布教育公告 / 上新课程 / 新增测验后自动同步，无需手动刷新 */
const REFRESH_INTERVAL_MS = 60 * 1000
const EDUCATION_ANNOUNCEMENTS_QUERY_KEY = ['home', 'education-announcements'] as const

interface PageList<T> {
  list?: T[]
}

async function loadNotices(): Promise<EducationNoticeSource[]> {
  const d = await api<PageList<EducationNoticeSource>>(
    '/api/messages/announcements?page=1&pageSize=6',
  )
  return d.list ?? []
}

async function loadCourses(): Promise<EducationCourseSource[]> {
  return unwrap(await getLearnCourses({ page: 1, pageSize: 4 })).list ?? []
}

async function loadLives(): Promise<EducationLiveSource[]> {
  return unwrap(await getLiveList({ page: 1, pageSize: 4 })).list ?? []
}

async function loadExams(): Promise<EducationExamSource[]> {
  return unwrap(await getExams({ page: 1, pageSize: 4 })).list ?? []
}

/**
 * 教育首页公告栏数据：教育公告 + 课程上新 + 直播课堂 + 热门测验。
 * - 四路并发并用 allSettled 隔离，单个来源失败不影响其余教育内容上条；
 * - 每 60 秒自动刷新 + 切回窗口立即刷新；返回 null 表示首次加载中。
 */
export function useEducationAnnouncements(): EducationAnnouncementItem[] | null {
  const { data } = useQuery<EducationAnnouncementItem[]>({
    queryKey: EDUCATION_ANNOUNCEMENTS_QUERY_KEY,
    queryFn: async () => {
      const [notices, courses, lives, exams] = await Promise.allSettled([
        loadNotices(),
        loadCourses(),
        loadLives(),
        loadExams(),
      ])
      return buildEducationAnnouncementItems({
        notices: notices.status === 'fulfilled' ? notices.value : [],
        courses: courses.status === 'fulfilled' ? courses.value : [],
        lives: lives.status === 'fulfilled' ? lives.value : [],
        exams: exams.status === 'fulfilled' ? exams.value : [],
      })
    },
    staleTime: REFRESH_INTERVAL_MS,
    refetchInterval: REFRESH_INTERVAL_MS,
    refetchOnWindowFocus: true,
    retry: 1,
  })

  return data ?? null
}
