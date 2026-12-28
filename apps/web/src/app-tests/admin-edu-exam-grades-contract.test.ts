import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
const here = path.dirname(fileURLToPath(import.meta.url))
const repo = path.resolve(here, '../../../..')
const read = (rel: string) => fs.readFileSync(path.join(repo, rel), 'utf8')
describe('教育后台成绩批阅可用性守护', () => {
  it('详情与提交接口标识均编码', () => {
    const page = read('apps/web/app/(main)/admin/edu/exam/grades/page.tsx')
    expect(page).toContain("encodeURIComponent(gradeId ?? '')}")
    expect(page.match(/encodeURIComponent\(gradeId \?\? ''\)/g)?.length).toBe(2)
  })
  it('批阅弹窗有加载状态播报、重试文案与提交中防误关', () => {
    const dialog = read('apps/web/app/(main)/admin/edu/exam/grades/GradesDialog.tsx')
    expect(dialog).toContain('role="status"')
    expect(dialog).toContain("retryLabel={t('retry')}")
    expect(dialog).toContain('!pending')
    expect(dialog).toContain('disabled={pending}')
  })
  it('列表错误态与五语词条补齐重试', () => {
    const table = read('apps/web/app/(main)/admin/edu/exam/grades/GradesTable.tsx')
    expect(table).toContain("retryLabel={t('retry')}")
    for (const lang of ['zh-CN', 'zh-TW', 'en', 'ja', 'ko']) {
      const m = JSON.parse(read(`packages/i18n/messages/web/${lang}.json`))
      expect(m.admin.edu.exam.grades.retry, lang).toBeTruthy()
    }
  })
})
