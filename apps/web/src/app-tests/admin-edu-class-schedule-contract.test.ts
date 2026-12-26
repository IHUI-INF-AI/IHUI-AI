// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'

const here = path.dirname(fileURLToPath(import.meta.url))
const repo = path.resolve(here, '../../../..')
const read = (rel: string) => fs.readFileSync(path.join(repo, rel), 'utf8')
const dir = 'apps/web/app/(main)/admin/edu/class/schedule'

describe('教育后台班级排课契约守护', () => {
  it('后端排课列表支持状态筛选，前端提交真实状态字段', () => {
    const api = read('apps/api/src/routes/admin-auth-edu-routes.ts')
    const page = read(`${dir}/page.tsx`)
    const types = read(`${dir}/types.ts`)
    expect(api).toContain('scheduleQuerySchema')
    expect(api).toContain("eq(eduClassesSchedules.status, status)")
    expect(api).toContain('conditions.length ? and(...conditions) : undefined')
    expect(types).toContain("status: ScheduleStatus")
    expect(page).toContain('status: form.status')
    expect(page).toContain("status !== 'all' ? { status } : {}")
  })

  it('排课表单可编辑状态并校验 24 小时时长上限', () => {
    const dialog = read(`${dir}/ScheduleDialog.tsx`)
    const helpers = read(`${dir}/helpers.ts`)
    const page = read(`${dir}/page.tsx`)
    for (const st of ['scheduled', 'ongoing', 'completed', 'cancelled']) {
      expect(helpers).toContain(st)
    }
    expect(dialog).toContain("t('fieldStatus')")
    expect(dialog).toContain('STATUSES.map')
    expect(page).toContain("t('durationInvalid')")
    expect(page).toContain('24 * 60 * 60 * 1000')
    expect(page).toContain('status: row.status')
  })

  it('排课列表支持搜索防抖、错误重试、分页回正与状态徽标', () => {
    const page = read(`${dir}/page.tsx`)
    const table = read(`${dir}/ScheduleTable.tsx`)
    expect(page).toContain('useDebouncedSearch(search')
    expect(page).toContain("t('searchPlaceholder')")
    expect(page).toContain('retry: false')
    expect(page).toContain('onRetry={() => void refetch()}')
    expect(page).toContain('Math.min(totalPages, p + 1)')
    expect(page).toContain('if (page > totalPages) setPage(totalPages)')
    expect(table).toContain('ErrorState')
    expect(table).toContain("t('loadFailed')")
    expect(table).toContain('STATUS_TONE')
    expect(table).toContain("t('colStatus')")
  })

  it('五语补排课筛选、状态与校验词条并清理废弃词条', () => {
    for (const lang of ['zh-CN', 'zh-TW', 'en', 'ja', 'ko']) {
      const m = JSON.parse(read(`packages/i18n/messages/web/${lang}.json`)) as {
        admin: { eduClassSchedule: Record<string, string> }
      }
      const t = m.admin.eduClassSchedule
      for (const k of ['searchPlaceholder', 'allStatus', 'fieldStatus', 'colStatus', 'statusScheduled', 'statusOngoing', 'statusCompleted', 'statusCancelled', 'loadFailed', 'durationInvalid']) {
        expect(t[k], `${lang}:${k}`).toBeTruthy()
      }
      expect(t.endpointNotConfigured, `${lang}:endpointNotConfigured`).toBeUndefined()
    }
  })
})
