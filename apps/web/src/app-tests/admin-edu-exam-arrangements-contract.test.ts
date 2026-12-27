import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'

const here = path.dirname(fileURLToPath(import.meta.url))
const repo = path.resolve(here, '../../../..')
const read = (rel: string) => fs.readFileSync(path.join(repo, rel), 'utf8')

describe('教育后台考试安排可用性守护', () => {
  it('接入后端支持的考试名称搜索与试卷筛选，并展示考试名称列', () => {
    const page = read('apps/web/app/(main)/admin/edu/exam/arrangements/page.tsx')
    const filter = read('apps/web/app/(main)/admin/edu/exam/arrangements/ArrangementsFilter.tsx')
    const table = read('apps/web/app/(main)/admin/edu/exam/arrangements/ArrangementsTable.tsx')
    expect(page).toContain('useDebouncedSearch(search')
    expect(page).toContain('search: debounced || undefined')
    expect(page).toContain("paperId: paperId === 'all' ? undefined : paperId")
    expect(filter).toContain('SearchInput')
    expect(table).toContain("t('colTitle')")
    expect(table).toContain('a.title')
  })
  it('接口标识编码，错误态提供重试文案', () => {
    const page = read('apps/web/app/(main)/admin/edu/exam/arrangements/page.tsx')
    const table = read('apps/web/app/(main)/admin/edu/exam/arrangements/ArrangementsTable.tsx')
    expect(page).toContain('encodeURIComponent(editing.id)')
    expect(page).toContain('encodeURIComponent(id)')
    expect(table).toContain("retryLabel={t('retry')}")
  })
  it('五语补齐搜索与筛选词条并移除废弃文案', () => {
    for (const lang of ['zh-CN', 'zh-TW', 'en', 'ja', 'ko']) {
      const m = JSON.parse(read(`packages/i18n/messages/web/${lang}.json`)) as {
        admin: { edu: { exam: { arrangements: Record<string, string> } } }
      }
      const ns = m.admin.edu.exam.arrangements
      for (const k of ['searchPlaceholder', 'allPapers', 'colTitle', 'retry', 'loadFailed']) {
        expect(ns[k], `${lang}:${k}`).toBeTruthy()
      }
      expect(ns.noDataError, lang).toBeUndefined()
    }
  })
})
