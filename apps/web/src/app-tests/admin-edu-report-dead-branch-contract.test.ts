import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
const here = path.dirname(fileURLToPath(import.meta.url))
const repo = path.resolve(here, '../../../..')
const read = (rel: string) => fs.readFileSync(path.join(repo, rel), 'utf8')
const files = ['apps/web/app/(main)/admin/edu/reports/lessonstudy/page.tsx', 'apps/web/app/(main)/admin/edu/reports/memberstudy/page.tsx']
describe('教育后台学习报表去除废弃接口分支守护', () => {
  it('课程与学员学习报表彻底移除 isNotFound 死分支', () => {
    for (const rel of files) {
      const s = read(rel)
      expect(s, rel).not.toContain('isNotFound')
      expect(s, rel).not.toContain('noEndpoint')
      expect(s, rel).not.toContain('endpointMissing')
      expect(s, rel).toContain('retry: false')
    }
  })
  it('五语移除已废弃的接口不存在词条', () => {
    for (const lang of ['zh-CN', 'zh-TW', 'en', 'ja', 'ko']) {
      const m = JSON.parse(read(`packages/i18n/messages/web/${lang}.json`))
      expect(m.admin.lessonStudyReportPage.endpointMissing, lang).toBeUndefined()
      expect(m.admin.memberStudyReportPage.noEndpoint, lang).toBeUndefined()
    }
  })
})
