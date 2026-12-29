import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
const here = path.dirname(fileURLToPath(import.meta.url))
const repo = path.resolve(here, '../../../..')
const read = (rel: string) => fs.readFileSync(path.join(repo, rel), 'utf8')
const dir = 'apps/web/app/(main)/admin/edu/'
describe('教育后台汇总卡片失败态不冒充零值守护', () => {
  it('列表加载失败或加载中时汇总卡片显示占位而不是 0', () => {
    const classPage = read(dir + 'class/page.tsx')
    expect(classPage).toContain("{isLoading ? '…' : error ? '—' : total}")
    expect(classPage).toContain("{isLoading ? '…' : error ? '—' : totalStudents}")
    const learn = read(dir + 'learn/page.tsx')
    expect(learn).toContain("{isLoading ? '…' : error ? '—' : total}")
    expect(learn).toContain("{categoriesLoading ? '…' : categoriesError ? '—' : categories.length}")
    expect(learn).toContain("{isLoading ? '…' : error ? '—' : totalSignups}")
    const student = read(dir + 'student/page.tsx')
    expect(student).toContain("{isLoading ? '…' : error ? '—' : total}")
    expect(student).toContain("{isLoading ? '…' : error ? '—' : rows.reduce((a, s) => a + (s.signupCount ?? 0), 0)}")
    const card = read(dir + 'answer/card/PageClient.tsx')
    expect(card).toContain("{isLoading ? '…' : error ? '—' : total}")
    expect(card).toContain("{isLoading ? '…' : error ? '—' : stats.submitted}")
    expect(card).toContain("{isLoading ? '…' : error ? '—' : stats.graded}")
    expect(card).toContain("{isLoading ? '…' : error ? '—' : stats.passed}")
    const issued = read(dir + 'certificate/issued/page.tsx')
    expect(issued).toContain("{isLoading ? '…' : error ? '—' : total}")
  })
})
