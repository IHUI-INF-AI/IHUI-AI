import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
const here = path.dirname(fileURLToPath(import.meta.url))
const repo = path.resolve(here, '../../../..')
const read = (rel: string) => fs.readFileSync(path.join(repo, rel), 'utf8')
describe('教育后台路径编码与报表卡片口径守护', () => {
  it('章节小节增删改接口路径段全部编码', () => {
    const s = read('apps/web/app/(main)/admin/edu/course/chapters/useSectionCrud.ts')
    expect(s).toContain('encodeURIComponent(lessonId)')
    expect(s).toContain('encodeURIComponent(secChapterId)')
    expect(s).toContain('encodeURIComponent(editingSec.id)')
    expect(s).toContain('encodeURIComponent(chapterId)')
    expect(s).toContain('encodeURIComponent(sectionId)')
    expect(s).not.toContain('lessons/${lessonId}/chapters')
  })
  it('新增试题接口试卷编号编码', () => {
    const s = read('apps/web/app/(main)/admin/edu/exam/questions/PageClient.tsx')
    expect(s).toContain('encodeURIComponent(paperId)}/questions')
    expect(s).not.toContain('papers/${paperId}/questions')
  })
  it('学员学习报表已完成卡片明确为本页口径且五语词条齐备', () => {
    const page = read('apps/web/app/(main)/admin/edu/reports/memberstudy/page.tsx')
    expect(page).toContain("t('pageCompleted')")
    for (const locale of ['zh-CN', 'zh-TW', 'en', 'ja', 'ko']) {
      const messages = JSON.parse(read(`packages/i18n/messages/web/${locale}.json`))
      expect(messages.admin.memberStudyReportPage.pageCompleted, locale).toBeTruthy()
    }
  })
})
