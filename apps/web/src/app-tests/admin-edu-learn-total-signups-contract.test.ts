import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
const here = path.dirname(fileURLToPath(import.meta.url))
const repo = path.resolve(here, '../../../..')
const read = (rel: string) => fs.readFileSync(path.join(repo, rel), 'utf8')
describe('学习课程总览报名总数口径守护', () => {
  it('报名总数来自后端全量筛选统计，不再累加当前页课程', () => {
    const page = read('apps/web/app/(main)/admin/edu/learn/page.tsx')
    expect(page).toContain('totalSignups?: number')
    expect(page).toContain('const totalSignups = Number(data?.totalSignups ?? 0)')
    expect(page).not.toContain('lessons.reduce((a, l) => a + Number(l.signupCount ?? 0), 0)')
  })
  it('后端课程列表统计查询同时聚合报名总数', () => {
    const q = read('apps/api/src/db/learn-queries.ts')
    expect(q).toContain('signups: sql<number>')
    expect(q).toContain('totalSignups: number')
    expect(q).toContain('return { list, total, totalSignups, page, pageSize }')
  })
})
