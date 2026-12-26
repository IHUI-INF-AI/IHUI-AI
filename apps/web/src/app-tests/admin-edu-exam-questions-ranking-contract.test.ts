import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
const here = path.dirname(fileURLToPath(import.meta.url))
const repo = path.resolve(here, '../../../..')
const read = (rel: string) => fs.readFileSync(path.join(repo, rel), 'utf8')
describe('教育后台题库与成绩排名可用性守护', () => {
  it('题库接口标识全部编码，错误态有重试文案与加载播报', () => {
    const page = read('apps/web/app/(main)/admin/edu/exam/questions/PageClient.tsx')
    const table = read('apps/web/app/(main)/admin/edu/exam/questions/QuestionsTable.tsx')
    expect(page).toContain('encodeURIComponent(paperId)')
    expect(page).toContain("encodeURIComponent(editing?.id ?? '')")
    expect(page).toContain('encodeURIComponent(id)')
    expect(page).toContain('role="status"')
    expect(table).toContain("retryLabel={t('retry')}")
  })
  it('成绩排名支持按用户搜索并回到第一页', () => {
    const page = read('apps/web/app/(main)/admin/edu/exam/ranking/page.tsx')
    expect(page).toContain('useDebouncedSearch(search')
    expect(page).toContain('search: debounced || undefined')
    expect(page).toContain('SearchInput')
    expect(page).toContain("retryLabel={t('retry')}")
  })
  it('五语补齐重试与搜索词条', () => {
    for (const lang of ['zh-CN', 'zh-TW', 'en', 'ja', 'ko']) {
      const m = JSON.parse(read(`packages/i18n/messages/web/${lang}.json`))
      expect(m.admin.edu.exam.questions.retry, lang).toBeTruthy()
      expect(m.admin.edu.exam.ranking.searchPlaceholder, lang).toBeTruthy()
      expect(m.admin.edu.exam.ranking.retry, lang).toBeTruthy()
    }
  })
})
