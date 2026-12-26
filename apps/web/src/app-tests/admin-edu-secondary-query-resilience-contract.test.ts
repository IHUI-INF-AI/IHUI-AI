import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
const here = path.dirname(fileURLToPath(import.meta.url))
const repo = path.resolve(here, '../../../..')
const read = (rel: string) => fs.readFileSync(path.join(repo, rel), 'utf8')
const count = (s: string, needle: string) => s.split(needle).length - 1
describe('教育后台次级选项查询容错守护', () => {
  const files = [
    'apps/web/app/(main)/admin/edu/exam/arrangements/page.tsx',
    'apps/web/app/(main)/admin/edu/exam/page.tsx',
    'apps/web/app/(main)/admin/edu/exam/questions/PageClient.tsx',
    'apps/web/app/(main)/admin/edu/exam/ranking/page.tsx',
    'apps/web/app/(main)/admin/edu/exam/records/PageClient.tsx',
    'apps/web/app/(main)/admin/edu/finance/PaymentRecordDialog.tsx',
    'apps/web/app/(main)/admin/edu/certificate/page.tsx',
    'apps/web/app/(main)/admin/edu/course/chapters/page.tsx',
  ]
  it('每个 useQuery 都关闭默认重试', () => {
    for (const rel of files) {
      const s = read(rel)
      expect(count(s, 'useQuery('), rel).toBeGreaterThan(0)
      expect(count(s, 'retry: false'), rel).toBeGreaterThanOrEqual(count(s, 'useQuery('))
    }
  })
  it('缴费登记名册加载失败时展示错误与重试，不冒充空名册', () => {
    const s = read('apps/web/app/(main)/admin/edu/finance/PaymentRecordDialog.tsx')
    expect(s).toContain('rosterQuery.error')
    expect(s).toContain("onClick={() => void rosterQuery.refetch()}")
    expect(s).toContain('!rosterQuery.isLoading && !rosterQuery.error && roster.length === 0')
  })
  it('考试统计加载失败时不显示 0', () => {
    const s = read('apps/web/app/(main)/admin/edu/exam/page.tsx')
    expect(s).toContain('error: statsError')
    expect(s).toContain("statsLoading ? '…' : statsError ? '—' : allPapers.length")
  })
  it('排行页试卷选项失败与章节页课程选项失败均给出重试', () => {
    const rank = read('apps/web/app/(main)/admin/edu/exam/ranking/page.tsx')
    expect(rank).toContain('papersError && !paperId')
    expect(rank).toContain('onRetry={() => void refetchPapers()}')
    const chapters = read('apps/web/app/(main)/admin/edu/course/chapters/page.tsx')
    expect(chapters).toContain('lessonsError && !lessonId')
    expect(chapters).toContain('onRetry={() => void refetchLessons()}')
    expect(chapters).toContain("t('lessonsLoadFailed')")
  })
})
