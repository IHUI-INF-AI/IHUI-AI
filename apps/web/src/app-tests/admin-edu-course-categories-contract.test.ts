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
const dir = 'apps/web/app/(main)/admin/edu/course/categories'

describe('教育后台课程分类契约守护', () => {
  it('列表筛选防抖、错误重试与分页回正', () => {
    const page = read(`${dir}/page.tsx`)
    expect(page).toContain('setSettledQ(q)')
    expect(page).toContain('setPage(1)')
    expect(page).toContain('retry: false')
    expect(page).toContain('onRetry={() => void refetch()}')
    expect(page).toContain('Math.min(totalPages, p + 1)')
    expect(page).toContain('if (page > totalPages) setPage(totalPages)')
    expect(page).toContain('...settledQ')
  })

  it('筛选变化清空选中，硬删除确认带名称并提示不可恢复', () => {
    const page = read(`${dir}/page.tsx`)
    const filter = read(`${dir}/CategoryFilter.tsx`)
    expect(page).toContain('setIds([])')
    expect(page).toContain("confirmDelete', { name: r.name || r.code }")
    expect(page).toContain("confirmBatchDelete', { count: ids.length }")
    expect(page).toContain('setIds((prev) => prev.filter((x) => x !== id))')
    expect(filter).toContain('selectionCount')
    expect(filter).toContain('` (${selectionCount})`')
  })

  it('剔除后端不存在的图片与创建人假字段，补齐状态列与校验', () => {
    const table = read(`${dir}/CategoryTable.tsx`)
    const dialog = read(`${dir}/CategoryDialog.tsx`)
    const types = read(`${dir}/types.ts`)
    const helpers = read(`${dir}/helpers.ts`)
    const page = read(`${dir}/page.tsx`)
    for (const src of [table, dialog, types, helpers, page]) {
      expect(src).not.toContain('butImg')
      expect(src).not.toContain('r.img')
      expect(src).not.toContain('r.creator')
    }
    expect(dialog).not.toContain('ImageUpload')
    expect(table).not.toContain("import Image from 'next/image'")
    expect(table).toContain("t('column.status')")
    expect(table).toContain("t('dialog.invalid')")
    expect(table).toContain('aria-label=')
    expect(table).toContain('ErrorState')
    expect(helpers).not.toContain('col.code')
    expect(helpers).toContain("title: 'column.code'")
    expect(helpers).toContain("title: 'column.status'")
    expect(dialog).toContain('maxLength={50}')
    expect(dialog).toContain('maxLength={100}')
    expect(page).toContain("t('parentIdInvalid')")
    expect(page).toContain("t('sortInvalid')")
  })

  it('五语补齐状态筛选与校验词条并清理假字段词条', () => {
    for (const lang of ['zh-CN', 'zh-TW', 'en', 'ja', 'ko']) {
      const m = JSON.parse(read(`packages/i18n/messages/web/${lang}.json`)) as {
        admin: { edu: { course: { categories: Record<string, unknown> } } }
      }
      const ns = m.admin.edu.course.categories as {
        column: Record<string, string>
        dialog: Record<string, string>
        [k: string]: unknown
      }
      expect(ns.confirmDelete, `${lang}:confirmDelete`).toContain('{name}')
      expect(ns.confirmBatchDelete, `${lang}:confirmBatchDelete`).toContain('{count}')
      for (const k of ['loadFailed', 'allStatus', 'sortInvalid', 'parentIdInvalid']) {
        expect(ns[k], `${lang}:${k}`).toBeTruthy()
      }
      expect(ns.column.status, `${lang}:column.status`).toBeTruthy()
      expect(ns.column.code, `${lang}:column.code`).toBeTruthy()
      expect(ns.column.image).toBeUndefined()
      expect(ns.column.buttonImage).toBeUndefined()
      expect(ns.column.creator).toBeUndefined()
      expect(ns.dialog.image).toBeUndefined()
      expect(ns.dialog.buttonImage).toBeUndefined()
    }
  })
})