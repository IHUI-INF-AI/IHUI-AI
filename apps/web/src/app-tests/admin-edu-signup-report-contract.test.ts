import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'

const here = path.dirname(fileURLToPath(import.meta.url))
const repo = path.resolve(here, '../../../..')
const read = (rel: string) => fs.readFileSync(path.join(repo, rel), 'utf8')

describe('教育后台报名统计报表可用性守护', () => {
  it('日期区间筛选接入后端真实参数，并校验半填与倒置区间', () => {
    const page = read('apps/web/app/(main)/admin/edu/reports/signup/page.tsx')
    const route = read('apps/api/src/routes/learn.ts')
    expect(route).toContain("server.get('/learn/reports/signup'")
    expect(route).toContain('startDate: parsed.data.startDate')
    expect(route).toContain('endDate: parsed.data.endDate')
    expect(page).toContain('startDate: range.startDate || undefined')
    expect(page).toContain('endDate: range.endDate || undefined')
    expect(page).toContain("t('rangeBothRequired')")
    expect(page).toContain("t('invalidRange')")
    expect(page).toContain("t('apply')")
    expect(page).toContain("t('reset')")
  })

  it('失败可重试、加载有状态播报、指标图标符合业务含义', () => {
    const page = read('apps/web/app/(main)/admin/edu/reports/signup/page.tsx')
    expect(page).toContain('retry: false')
    expect(page).toContain('ErrorState')
    expect(page).toContain('onRetry={() => void refetch()}')
    expect(page).toContain('role="status"')
    expect(page).toContain('BookOpen')
    expect(page).toContain('RotateCcw')
    expect(page).not.toContain('DollarSign')
    expect(page).not.toContain('noEndpoint')
  })

  it('五语补齐筛选、校验与失败重试词条并移除废弃接口缺失文案', () => {
    for (const lang of ['zh-CN', 'zh-TW', 'en', 'ja', 'ko']) {
      const m = JSON.parse(read(`packages/i18n/messages/web/${lang}.json`)) as {
        admin: { eduSignupReport: Record<string, string> }
      }
      for (const k of [
        'startDate',
        'endDate',
        'apply',
        'reset',
        'rangeBothRequired',
        'invalidRange',
        'loadFailed',
        'retry',
      ]) {
        expect(m.admin.eduSignupReport[k], `${lang}:${k}`).toBeTruthy()
      }
      expect(m.admin.eduSignupReport.noEndpoint, lang).toBeUndefined()
    }
  })
})