import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
const here = path.dirname(fileURLToPath(import.meta.url))
const repo = path.resolve(here, '../../../..')
const read = (rel: string) => fs.readFileSync(path.join(repo, rel), 'utf8')
describe('教育后台答题中心失败可重试与状态播报守护', () => {
  it('在线答题试卷/题目加载失败展示可重试错误态，加载期间禁止开始', () => {
    const page = read('apps/web/app/(main)/admin/edu/answer/online/page.tsx')
    const card = read('apps/web/app/(main)/admin/edu/answer/online/PaperSelectCard.tsx')
    expect(page).toContain('retry: false')
    expect(page).toContain("message={t('loadFailed')}")
    expect(page).toContain('onRetry={() => void refetchQuestions()}')
    expect(page).toContain('error={selectError}')
    expect(card).toContain('!!error')
    expect(card).toContain('<ErrorState')
    expect(page).toContain('role="status"')
  })
  it('编程题页面加载失败展示可重试错误态，加载态有状态播报', () => {
    const page = read('apps/web/app/(main)/admin/edu/answer/programming/page.tsx')
    const q = read('apps/web/app/(main)/admin/edu/answer/programming/ProgrammingQuestion.tsx')
    expect(page).toContain('retry: false')
    expect(page).toContain('const loadError = papersError ?? questionsError')
    expect(page).toContain("message={t('loadFailed')}")
    expect(page).toContain('role="status"')
    expect(q).toContain('role="status"')
    for (const lang of ['zh-CN', 'zh-TW', 'en', 'ja', 'ko']) {
      const m = JSON.parse(read(`packages/i18n/messages/web/${lang}.json`))
      for (const ns of ['online', 'programming']) {
        expect(m.admin.edu.answer[ns].retry, `${ns}:${lang}`).toBeTruthy()
        expect(m.admin.edu.answer[ns].loadFailed, `${ns}:${lang}`).toBeTruthy()
      }
    }
  })
})
