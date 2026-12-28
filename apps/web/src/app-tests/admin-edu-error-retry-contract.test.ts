import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
const here = path.dirname(fileURLToPath(import.meta.url))
const repo = path.resolve(here, '../../../..')
const read = (rel: string) => fs.readFileSync(path.join(repo, rel), 'utf8')
const files = ["apps/web/app/(main)/admin/edu/answer/card/PageClient.tsx","apps/web/app/(main)/admin/edu/certificate/CertificateTable.tsx","apps/web/app/(main)/admin/edu/certificate/issued/page.tsx","apps/web/app/(main)/admin/edu/certificate/templates/CertTemplateTable.tsx","apps/web/app/(main)/admin/edu/class/EduClassTable.tsx","apps/web/app/(main)/admin/edu/class/members/MemberTable.tsx","apps/web/app/(main)/admin/edu/class/schedule/ScheduleTable.tsx","apps/web/app/(main)/admin/edu/course/CourseTable.tsx","apps/web/app/(main)/admin/edu/course/categories/CategoryTable.tsx","apps/web/app/(main)/admin/edu/course/chapters/ChapterList.tsx","apps/web/app/(main)/admin/edu/course/trash/page.tsx","apps/web/app/(main)/admin/edu/exam/ExamTable.tsx","apps/web/app/(main)/admin/edu/exam/categories/CategoriesTable.tsx","apps/web/app/(main)/admin/edu/finance/invoices/page.tsx","apps/web/app/(main)/admin/edu/learn/LearnTable.tsx","apps/web/app/(main)/admin/edu/learn/community/CommunityTable.tsx","apps/web/app/(main)/admin/edu/learn/homework/HomeworkTable.tsx","apps/web/app/(main)/admin/edu/learn/maps/MapsTable.tsx","apps/web/app/(main)/admin/edu/learn/materials/MaterialsTable.tsx","apps/web/app/(main)/admin/edu/learn/recorded/RecordedTable.tsx","apps/web/app/(main)/admin/edu/learn/records/page.tsx","apps/web/app/(main)/admin/edu/learn/remind/LearnRemindTable.tsx","apps/web/app/(main)/admin/edu/learn/topics/TopicsTable.tsx","apps/web/app/(main)/admin/edu/reports/lessonstudy/page.tsx","apps/web/app/(main)/admin/edu/reports/memberstudy/page.tsx","apps/web/app/(main)/admin/edu/student/StudentTable.tsx","apps/web/app/(main)/admin/edu/student/levels/LevelTable.tsx","apps/web/app/(main)/admin/edu/teacher/TeacherTable.tsx"]
const namespaces = ["admin.edu.answer.card","admin.edu.certificate","admin.eduCertTemplate","admin.edu.class","admin.eduClassMembers","admin.eduClassSchedule","admin.edu.course.index","admin.edu.course.categories","admin.edu.course.chapters","admin.edu.course.trash","admin.edu.exam.index","admin.edu.exam.categories","admin.edu.finance.invoices","admin.edu.learn.index","admin.edu.learn.community","admin.edu.learn.homework","admin.edu.learn.maps","admin.edu.learn.materials","admin.edu.learn.recorded","admin.edu.learn.records","admin.edu.learn.remind","admin.edu.learn.topics","admin.lessonStudyReportPage","admin.memberStudyReportPage","admin.edu.student","admin.edu.student.levels","admin.edu.teacher"]
describe('教育后台错误态重试文案守护', () => {
  it('所有整改文件不再有缺少重试文案的错误态', () => {
    for (const rel of files) {
      const s = read(rel)
      for (const m of s.matchAll(/<ErrorState\b/g)) {
        const end = s.indexOf('/>', m.index ?? 0)
        expect(s.slice(m.index ?? 0, end + 2), rel).toContain('retryLabel')
      }
    }
  })
  it('涉及的命名空间五语均补齐 retry 词条', () => {
    for (const lang of ['zh-CN', 'zh-TW', 'en', 'ja', 'ko']) {
      const m = JSON.parse(read(`packages/i18n/messages/web/${lang}.json`))
      for (const ns of namespaces) {
        let node = m
        for (const k of ns.split('.')) node = node?.[k]
        expect(node?.retry, `${lang}:${ns}`).toBeTruthy()
      }
    }
  })
})
