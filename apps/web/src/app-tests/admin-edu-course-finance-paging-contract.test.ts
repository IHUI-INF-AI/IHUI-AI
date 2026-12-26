import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
const here = path.dirname(fileURLToPath(import.meta.url))
const repo = path.resolve(here, '../../../..')
const read = (rel: string) => fs.readFileSync(path.join(repo, rel), 'utf8')
describe('教育后台课程与财务列表失败重试及页码回退守护', () => {
  it('课程付费记录失败可重试，补卡不显示旧空态', () => {
    const page = read('apps/web/app/(main)/admin/edu/course/pay/page.tsx')
    const table = read('apps/web/app/(main)/admin/edu/course/pay/CoursePayTable.tsx')
    expect(page).toContain('retry: false')
    expect(page).toContain('onRetry={() => void refetch()}')
    expect(page).toContain('if (page > totalPages) setPage(totalPages)')
    expect(table).toContain('<ErrorState')
    expect(table).toContain("retryLabel={t('retry')}")
    for (const lang of ['zh-CN', 'zh-TW', 'en', 'ja', 'ko']) {
      const m = JSON.parse(read(`packages/i18n/messages/web/${lang}.json`))
      expect(m.admin.edu.course.pay.retry, lang).toBeTruthy()
      expect(m.admin.edu.course.pay.loadFailed, lang).toBeTruthy()
    }
  })
  it('回收站与发票列表关闭自动重试并在页码越界时回退', () => {
    for (const rel of ['apps/web/app/(main)/admin/edu/course/trash/page.tsx', 'apps/web/app/(main)/admin/edu/finance/invoices/page.tsx']) {
      const s = read(rel)
      expect(s, rel).toContain('retry: false')
      expect(s, rel).toContain('if (page > totalPages) setPage(totalPages)')
      expect(s).toContain('<ErrorState')
    }
  })
})
