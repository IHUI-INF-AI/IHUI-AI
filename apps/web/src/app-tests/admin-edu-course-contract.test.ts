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
const dir = 'apps/web/app/(main)/admin/edu/course'

describe('教育后台课程管理契约守护', () => {
  it('课程列表防抖筛选、错误重试与分页回正', () => {
    const page = read(`${dir}/page.tsx`)
    expect(page).toContain('setSettledQ(q)')
    expect(page).toContain('setPage(1)')
    expect(page).toContain('retry: false')
    expect(page).toContain('onRetry={() => void refetch()}')
    expect(page).toContain('Math.min(totalPages, p + 1)')
    expect(page).toContain('if (page > totalPages) setPage(totalPages)')
    expect(page).toContain('params: settledQ')
  })

  it('筛选变化清空选中，软删除提示移入回收站并移除已删选中项', () => {
    const page = read(`${dir}/page.tsx`)
    const filter = read(`${dir}/CourseFilter.tsx`)
    expect(page).toContain('setIds([])')
    expect(page).toContain("confirmDelete', { title: r.title }")
    expect(page).toContain("confirmBatchDelete', { count: ids.length }")
    expect(page).toContain('setIds((prev) => prev.filter((x) => x !== id))')
    expect(filter).toContain('selectionCount')
    expect(filter).toContain('` (${selectionCount})`')
  })

  it('表格错误态可重试，创建人读取真实字段并补全无障碍标签', () => {
    const table = read(`${dir}/CourseTable.tsx`)
    const types = read(`${dir}/types.ts`)
    const dialog = read(`${dir}/CourseDialog.tsx`)
    expect(table).toContain('ErrorState')
    expect(table).toContain("t('loadFailed')")
    expect(table).toContain('r.creator ||')
    expect(table).not.toContain('r.nickname')
    expect(table).toContain('aria-label=')
    expect(types).not.toContain('nickname')
    expect(dialog).toContain('maxLength={200}')
  })

  it('五语补齐课程管理错误与回收站提示词条', () => {
    for (const lang of ['zh-CN', 'zh-TW', 'en', 'ja', 'ko']) {
      const m = JSON.parse(read(`packages/i18n/messages/web/${lang}.json`)) as {
        admin: { edu: { course: { index: Record<string, string> } } }
      }
      const t = m.admin.edu.course.index
      expect(t.confirmDelete, `${lang}:confirmDelete`).toContain('{title}')
      expect(t.confirmBatchDelete, `${lang}:confirmBatchDelete`).toContain('{count}')
      for (const k of ['deleteSuccess', 'loadFailed']) expect(t[k], `${lang}:${k}`).toBeTruthy()
    }
  })
})
