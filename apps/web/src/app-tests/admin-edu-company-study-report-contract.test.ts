import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'

const here = path.dirname(fileURLToPath(import.meta.url))
const repo = path.resolve(here, '../../../..')
const read = (rel: string) => fs.readFileSync(path.join(repo, rel), 'utf8')

describe('教育后台公司学习报表可用性守护', () => {
  it('接入后端真实支持的课程搜索与日期区间，并展示报名趋势', () => {
    const page = read('apps/web/app/(main)/admin/edu/reports/companystudy/page.tsx')
    expect(page).toContain('useDebouncedSearch(search)')
    expect(page).toContain('search: debounced || undefined')
    expect(page).toContain('startDate: range.startDate || undefined')
    expect(page).toContain('endDate: range.endDate || undefined')
    expect(page).toContain('const trend = data?.trend ?? []')
    expect(page).toContain('DataTable<TrendRow>')
    expect(page).toContain('hasRange')
    expect(page).toContain("t('rangeBothRequired')")
    expect(page).toContain("t('invalidRange')")
  })

  it('失败可重试、加载有状态播报、移除废弃接口分支并换用准确图标', () => {
    const page = read('apps/web/app/(main)/admin/edu/reports/companystudy/page.tsx')
    expect(page).toContain('retry: false')
    expect(page).toContain('ErrorState')
    expect(page).toContain('onRetry={() => void refetch()}')
    expect(page).toContain('role="status"')
    expect(page).not.toContain('noEndpoint')
    expect(page).not.toContain('isNotFound')
    expect(page).not.toContain('BarChart3')
    expect(page).toContain('RotateCcw')
  })

  it('五语补齐筛选、趋势与重试词条，并修正参与学员口径', () => {
    for (const lang of ['zh-CN', 'zh-TW', 'en', 'ja', 'ko']) {
      const m = JSON.parse(read(`packages/i18n/messages/web/${lang}.json`)) as {
        admin: { companyStudyReportPage: Record<string, string> }
      }
      const ns = m.admin.companyStudyReportPage
      for (const k of [
        'searchPlaceholder', 'startDate', 'endDate', 'apply', 'reset',
        'rangeBothRequired', 'invalidRange', 'loadFailed', 'retry',
        'trendTitle', 'colDate', 'colSignups', 'colCompleted', 'noTrend',
      ]) {
        expect(ns[k], `${lang}:${k}`).toBeTruthy()
      }
      expect(ns.noEndpoint, lang).toBeUndefined()
    }
  })
})