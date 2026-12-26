import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
const here = path.dirname(fileURLToPath(import.meta.url))
const repo = path.resolve(here, '../../../..')
const read = (rel: string) => fs.readFileSync(path.join(repo, rel), 'utf8')
const dir = 'apps/web/app/(main)/admin/edu/'
const tables: Array<[string, string | null, string]> = [
  ['certificate/CertificateTable.tsx', null, 'delete'],
  ['certificate/templates/CertTemplateTable.tsx', 'edit', 'delete'],
  ['class/members/MemberTable.tsx', null, 'remove'],
  ['class/schedule/ScheduleTable.tsx', 'edit', 'delete'],
  ['course/chapters/ChapterList.tsx', 'edit', 'delete'],
  ['course/pay/CoursePayTable.tsx', 'edit', 'delete'],
  ['exam/ExamTable.tsx', 'editTitle', 'deleteTitle'],
  ['exam/arrangements/ArrangementsTable.tsx', 'edit', 'delete'],
  ['exam/questions/QuestionsTable.tsx', 'edit', 'delete'],
  ['finance/PayLogTable.tsx', 'edit', 'delete'],
  ['learn/LearnTable.tsx', 'edit', 'delete'],
  ['learn/topics/TopicsTable.tsx', 'edit', 'delete'],
  ['student/StudentTable.tsx', 'edit', 'delete'],
  ['student/levels/LevelTable.tsx', 'edit', 'delete'],
  ['teacher/TeacherTable.tsx', 'edit', 'delete'],
]
describe('教育后台表格行内图标按钮无障碍名称守护', () => {
  it('编辑/删除/移除图标按钮均带 aria-label', () => {
    for (const [file, editKey, deleteKey] of tables) {
      const s = read(dir + file)
      expect(s, file + ' 删除按钮缺少可读名称').toContain(`aria-label={t('${deleteKey}')}`)
      expect(s, file + ' 仍存在未命名单行删除按钮').not.toMatch(/<RowDeleteButton onClick=\{/)
      if (editKey) {
        expect(s, file + ' 编辑按钮缺少可读名称').toContain(`aria-label={t('${editKey}')} onClick={() => onEdit(`)
      }
    }
  })
})
