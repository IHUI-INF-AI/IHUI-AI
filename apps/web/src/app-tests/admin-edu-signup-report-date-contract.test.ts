import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
const here = path.dirname(fileURLToPath(import.meta.url))
const repo = path.resolve(here, '../../../..')
const read = (rel: string) => fs.readFileSync(path.join(repo, rel), 'utf8')
describe('教育后台报名报表日期范围口径守护', () => {
  it('报名与企业学习报表共用日期校验并按上海业务日闭区间查询', () => {
    const service = read('apps/api/src/services/edu-study-stats.ts')
    expect(service).toContain('export function refineEduDateRange')
    expect(service).toContain('开始日期和结束日期需同时提供')
    expect(service).toContain('开始日期不能晚于结束日期')
    const route = read('apps/api/src/routes/learn.ts')
    expect(route).toContain('eduReportDateSchema')
    expect(route).toContain('refineEduDateRange')
    expect((route.match(/\.superRefine\(refineEduDateRange\)/g) ?? []).length).toBeGreaterThanOrEqual(2)
    const learn = read('apps/api/src/db/learn-queries.ts')
    expect(learn).toContain("AT TIME ZONE 'Asia/Shanghai'")
    expect(learn).toContain('(((${opts.endDate}::date) + 1)::timestamp AT TIME ZONE')
    expect(learn).not.toContain('<= ${opts.endDate}::timestamptz')
  })
})
