import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
const here = path.dirname(fileURLToPath(import.meta.url))
const repo = path.resolve(here, '../../../..')
const read = (rel: string) => fs.readFileSync(path.join(repo, rel), 'utf8')
describe('教育后台答题记录可用性守护', () => {
  it('接入试卷与状态筛选并把搜索提到顶部工具栏', () => {
    const page = read('apps/web/app/(main)/admin/edu/exam/records/PageClient.tsx')
    expect(page).toContain("paperId: paperId === 'all' ? undefined : paperId")
    expect(page).toContain("status: status === 'all' ? undefined : status")
    expect(page).toContain("t('allPapers')")
    expect(page).toContain("t('allStatuses')")
    expect(page).not.toContain('extraRight={\n          <SearchInput')
  })
  it('错误态可重试、加载有状态播报', () => {
    const page = read('apps/web/app/(main)/admin/edu/exam/records/PageClient.tsx')
    expect(page).toContain("retryLabel={t('retry')}")
    expect(page).toContain('role="status"')
  })
  it('五语补齐筛选与重试词条', () => {
    for (const lang of ['zh-CN', 'zh-TW', 'en', 'ja', 'ko']) {
      const m = JSON.parse(read(`packages/i18n/messages/web/${lang}.json`))
      const ns = m.admin.edu.exam.records
      for (const k of ['allPapers', 'allStatuses', 'fieldPaper', 'fieldStatus', 'retry']) {
        expect(ns[k], `${lang}:${k}`).toBeTruthy()
      }
    }
  })
})
