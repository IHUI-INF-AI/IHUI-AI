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
const dir = 'apps/web/app/(main)/admin/edu/learn/recorded'

describe('教育后台课程视频契约守护', () => {
  it('列表搜索防抖、错误重试、分页回正与删除确认', () => {
    const page = read(`${dir}/page.tsx`)
    expect(page).toContain('useDebouncedSearch(q')
    expect(page).toContain('retry: false')
    expect(page).toContain('onRetry={() => void refetch()}')
    expect(page).toContain('Math.min(totalPages, p + 1)')
    expect(page).toContain('if (page > totalPages) setPage(totalPages)')
    expect(page).toContain('setIds([])')
    expect(page).toContain("t('deleteConfirm', { title: r.title ?? r.id })")
    expect(page).not.toContain('confirmDeleteAction')
    expect(page).toContain("t('courseIdInvalid')")
    expect(page).toContain("t('durationInvalid')")
    expect(page).toContain("t('sortInvalid')")
  })

  it('表单剔除数据库不存在的假字段，标签使用真实扁平词条', () => {
    const helpers = read(`${dir}/helpers.ts`)
    const types = read(`${dir}/types.ts`)
    expect(helpers).not.toContain('agentIds')
    expect(helpers).not.toContain('hot:')
    expect(helpers).not.toContain('collect:')
    expect(helpers).not.toContain("label: 'field.")
    expect(helpers).toContain("label: 'fieldTitle'")
    expect(types).not.toContain('agentIds')
    expect(types).not.toContain('hot?:')
    expect(types).not.toContain('nickname')
  })

  it('筛选支持搜索与清除课程筛选，表格补错误重试与无障碍标签', () => {
    const filter = read(`${dir}/RecordedFilter.tsx`)
    const table = read(`${dir}/RecordedTable.tsx`)
    const dialog = read(`${dir}/RecordedDialog.tsx`)
    expect(filter).toContain('SearchInput')
    expect(filter).toContain("t('clearCourseFilter'")
    expect(table).toContain('ErrorState')
    expect(table).toContain("t('loadFailed')")
    expect(table).not.toContain('noEndpoint')
    expect(table).toContain('aria-label=')
    expect(dialog).toContain('maxLength={f.maxLength}')
    expect(dialog).toContain('id={`v-${f.key}`}')
  })

  it('五语补齐课程视频新增词条并更新批量与单条删除确认', () => {
    for (const lang of ['zh-CN', 'zh-TW', 'en', 'ja', 'ko']) {
      const m = JSON.parse(read(`packages/i18n/messages/web/${lang}.json`)) as {
        admin: { edu: { learn: { recorded: Record<string, unknown> } } }
      }
      const ns = m.admin.edu.learn.recorded
      expect(String(ns.deleteConfirm), `${lang}:deleteConfirm`).toContain('{title}')
      expect(String(ns.batchDeleteConfirm), `${lang}:batchDeleteConfirm`).toContain('{count}')
      for (const k of [
        'fieldCourseId',
        'fieldVideoPath',
        'fieldTitle',
        'fieldSubtitle',
        'fieldLecturer',
        'fieldDuration',
        'fieldAttachmentUrl',
        'fieldAmount',
        'fieldLabel',
        'fieldSort',
        'fieldCreator',
        'loadFailed',
        'selectAll',
        'selectRow',
        'clearCourseFilter',
        'courseIdInvalid',
        'durationInvalid',
        'sortInvalid',
      ]) {
        expect(ns[k], `${lang}:${k}`).toBeTruthy()
      }
      expect(ns.noEndpoint, `${lang}:noEndpoint`).toBeUndefined()
      expect(ns.colHot, `${lang}:colHot`).toBeUndefined()
    }
  })
})