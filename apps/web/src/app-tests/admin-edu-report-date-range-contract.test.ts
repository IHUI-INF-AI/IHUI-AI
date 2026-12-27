import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
const here = path.dirname(fileURLToPath(import.meta.url))
const repo = path.resolve(here, '../../../..')
const read = (rel: string) => fs.readFileSync(path.join(repo, rel), 'utf8')
describe('教育后台学习报告日期范围与线下记录口径守护', () => {
  it('报告日期参数校验、北京时区边界与线下发生时间过滤统一生效', () => {
    const service = read('apps/api/src/services/edu-study-stats.ts')
    expect(service).toContain('export const eduReportDateSchema')
    expect(service).toContain('日期格式应为 YYYY-MM-DD')
    expect(service).toContain('开始日期不能晚于结束日期')
    expect(service).toContain('export const eduReportDateRangeSchema')
    const pub = read('apps/api/src/routes/edu-public.ts')
    expect(pub).toContain('eduReportDateRangeSchema')
    expect(pub).toContain('T00:00:00+08:00')
    expect(pub).toContain('T23:59:59.999+08:00')
    expect(pub).toContain('coalesce(${eduOfflineRecords.occurredAt}, ${eduOfflineRecords.createdAt})')
    expect(pub).not.toContain('T23:59:59.999Z')
    expect(pub).toContain("timeZone: 'Asia/Shanghai'")
    const ext = read('apps/api/src/routes/edu-extended.ts')
    expect(ext).toContain('eduReportDateSchema')
    expect(ext).toContain('开始日期和结束日期需同时提供')
    expect(ext).toContain('开始日期不能晚于结束日期')
  })
})
