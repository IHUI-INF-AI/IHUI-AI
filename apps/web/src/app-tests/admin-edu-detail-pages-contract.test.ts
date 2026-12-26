import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'

const here = path.dirname(fileURLToPath(import.meta.url))
const repo = path.resolve(here, '../../../..')

function readRepo(rel: string): string {
  return fs.readFileSync(path.join(repo, rel), 'utf8')
}

describe('教育后台讲师/学员详情页可用性与数据真实性守护', () => {
  it('学习时长统一按秒换算为小时，学员详情返回真实课程标题', () => {
    const queries = readRepo('apps/api/src/db/admin-queries.ts')
    const route = readRepo('apps/api/src/routes/admin-extended/user-routes.ts')
    expect(queries).toContain('learnHours: sql<number>')
    expect(queries).toContain('/ 3600')
    expect(route).toContain('leftJoin(lessons, eq(lessons.id, userLearnRecords.lessonId))')
    expect(route).toContain('title: lessons.title')
    expect(route).toContain('title: l.title ?? null')
    expect(route).toContain('/ 3600')
  })

  it('两个详情页对 ID 编码、统一错误提示、加载中保留返回入口并接入空态文案', () => {
    const student = readRepo('apps/web/app/(main)/admin/edu/student/detail/PageClient.tsx')
    const teacher = readRepo('apps/web/app/(main)/admin/edu/teacher/detail/PageClient.tsx')
    for (const page of [student, teacher]) {
      expect(page).toContain('encodeURIComponent(id)')
      expect(page).toContain('toUserFriendlyMessage(error)')
      expect(page).toContain('role="status"')
      expect(page).toContain('emptyState=')
    }
    expect(student).toContain('t(\'noLessons\')')
    expect(student).toContain('/api/admin/edu/students/${encodeURIComponent(id)}/report/export')
    expect(teacher).toContain('t(\'noCourses\')')
    expect(teacher).toContain('joinedAt')
    expect(teacher).toContain('statusActive')
  })

  it('五语补齐讲师详情加入时间词条', () => {
    for (const lang of ['zh-CN', 'zh-TW', 'en', 'ja', 'ko']) {
      const messages = JSON.parse(
        readRepo(`packages/i18n/messages/web/${lang}.json`),
      ) as { admin: { edu: { teacher: { detail: Record<string, string> } } } }
      const detail = messages.admin.edu.teacher.detail
      expect(detail.joinedAt, lang).toContain('{date}')
      expect(detail.noCourses, lang).toBeTruthy()
    }
  })
})