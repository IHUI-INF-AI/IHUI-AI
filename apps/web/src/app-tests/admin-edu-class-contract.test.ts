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
const dir = 'apps/web/app/(main)/admin/edu/class'

describe('教育后台班级管理契约守护', () => {
  it('后端班级列表支持学期、业务线筛选并返回学员总数', () => {
    const api = read('apps/api/src/routes/admin-auth-edu-routes.ts')
    expect(api).toContain('classQuerySchema')
    expect(api).toContain('eq(eduClass.termId, termId)')
    expect(api).toContain('eq(eduClass.businessLine, businessLine)')
    expect(api).toContain('conditions.length ? and(...conditions) : undefined')
    expect(api).toContain('totalStudents')
    expect(api).toContain('.innerJoin(eduClass, eq(eduClassesMembers.classId, eduClass.id))')
  })

  it('班级页接入筛选、错误重试、分页回正与准确统计', () => {
    const page = read(`${dir}/page.tsx`)
    const filter = read(`${dir}/EduClassFilter.tsx`)
    const types = read(`${dir}/types.ts`)
    expect(page).toContain('useDebouncedSearch(search')
    expect(page).toContain("termId !== 'all' ? termId : undefined")
    expect(page).toContain("businessLine !== 'all' ? businessLine : undefined")
    expect(page).toContain('retry: false')
    expect(page).toContain('onRetry={() => void refetch()}')
    expect(page).toContain('Math.min(totalPages, p + 1)')
    expect(page).toContain('if (page > totalPages) setPage(totalPages)')
    expect(page).toContain("t('totalStudents')")
    expect(page).not.toContain('isNotFound(error)')
    expect(types).toContain('ClassListData')
    expect(filter).toContain("t('allTerms')")
    expect(filter).toContain("t('allBusinessLines')")
  })

  it('表格错误态可重试，删除确认带班级名，表单限制长度', () => {
    const page = read(`${dir}/page.tsx`)
    const table = read(`${dir}/EduClassTable.tsx`)
    const dialog = read(`${dir}/EduClassDialog.tsx`)
    expect(table).toContain('ErrorState')
    expect(table).toContain("t('loadFailed')")
    expect(table).toContain('aria-label=')
    expect(page).toContain("t('deleteConfirm', { name: c.name })")
    expect(page).toContain("t('nameTooLong')")
    expect(page).toContain("t('gradeTooLong')")
    expect(dialog).toContain('maxLength={100}')
    expect(dialog).toContain('maxLength={50}')
  })

  it('五语补齐班级词条并清理废弃词条', () => {
    for (const lang of ['zh-CN', 'zh-TW', 'en', 'ja', 'ko']) {
      const m = JSON.parse(read(`packages/i18n/messages/web/${lang}.json`)) as {
        admin: { edu: { class: Record<string, string> } }
      }
      const t = m.admin.edu.class
      for (const k of ['totalStudents', 'allTerms', 'allBusinessLines', 'loadFailed', 'nameTooLong', 'gradeTooLong']) {
        expect(t[k], `${lang}:${k}`).toBeTruthy()
      }
      expect(t.deleteConfirm, `${lang}:deleteConfirm`).toContain('{name}')
      expect(t.currentPageStudents, `${lang}:currentPageStudents`).toBeUndefined()
      expect(t.endpointNotConfigured, `${lang}:endpointNotConfigured`).toBeUndefined()
    }
  })
})
