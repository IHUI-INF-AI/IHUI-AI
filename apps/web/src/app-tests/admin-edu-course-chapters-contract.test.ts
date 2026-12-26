import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
const here = path.dirname(fileURLToPath(import.meta.url))
const repo = path.resolve(here, '../../../..')
const read = (rel: string) => fs.readFileSync(path.join(repo, rel), 'utf8')
describe('教育后台课程章节可用性守护', () => {
  it('章节与小节接口标识全部编码', () => {
    const page = read('apps/web/app/(main)/admin/edu/course/chapters/page.tsx')
    const list = read('apps/web/app/(main)/admin/edu/course/chapters/ChapterList.tsx')
    expect(page).toContain('encodeURIComponent(lessonId)')
    expect(list).toContain('encodeURIComponent(lessonId)')
    expect(list).toContain('encodeURIComponent(chapterId)')
  })
  it('移除废弃接口不存在分支，章节加载与小节加载有关闭重试与状态播报', () => {
    const list = read('apps/web/app/(main)/admin/edu/course/chapters/ChapterList.tsx')
    expect(list).not.toContain('isNotFound')
    expect(list).not.toContain('noEndpoint')
    expect(list).not.toContain('endpointNotConfigured')
    expect(list).toContain('retry: false')
    expect(list).toContain('role="status"')
  })
  it('五语移除废弃接口词条', () => {
    for (const lang of ['zh-CN', 'zh-TW', 'en', 'ja', 'ko']) {
      const m = JSON.parse(read(`packages/i18n/messages/web/${lang}.json`))
      expect(m.admin.edu.course.chapters.endpointNotConfigured, lang).toBeUndefined()
    }
  })
})
