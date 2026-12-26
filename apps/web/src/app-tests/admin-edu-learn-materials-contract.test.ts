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
const dir = 'apps/web/app/(main)/admin/edu/learn/materials'

describe('教育后台资料学习契约守护', () => {
  it('列表支持标题搜索防抖、错误重试和分页回正', () => {
    const page = read(`${dir}/page.tsx`)
    expect(page).toContain('useDebouncedSearch(search')
    expect(page).toContain('search: debounced')
    expect(page).toContain('retry: false')
    expect(page).toContain('onRetry={() => void refetch()}')
    expect(page).toContain('Math.min(totalPages, p + 1)')
    expect(page).toContain('if (page > totalPages) setPage(totalPages)')
    expect(page).toContain('resetFilters')
    expect(page).toContain("deleteConfirm', { title: m.title }")
  })

  it('表单可设置文件大小并限长，文件可在外链打开', () => {
    const dialog = read(`${dir}/MaterialsDialog.tsx`)
    const helpers = read(`${dir}/helpers.ts`)
    const types = read(`${dir}/types.ts`)
    const table = read(`${dir}/MaterialsTable.tsx`)
    const page = read(`${dir}/page.tsx`)
    expect(dialog).toContain('maxLength={200}')
    expect(dialog).toContain('maxLength={500}')
    expect(dialog).toContain('fieldFileSize')
    expect(helpers).toContain('fileSizeKb')
    expect(types).toContain('fileSizeKb')
    expect(page).toContain('fileSize: Math.round(Number(form.fileSizeKb.trim() || 0) * 1024)')
    expect(page).toContain("t('fileSizeInvalid')")
    expect(table).toContain('target="_blank"')
    expect(table).toContain("t('viewFile')")
  })

  it('筛选补搜索与重置，表格错误可重试并补全无障碍标签', () => {
    const filter = read(`${dir}/MaterialsFilter.tsx`)
    const table = read(`${dir}/MaterialsTable.tsx`)
    expect(filter).toContain('SearchInput')
    expect(filter).toContain("t('reset')")
    expect(table).toContain('ErrorState')
    expect(table).toContain("t('loadFailed')")
    expect(table).toContain('aria-label=')
  })

  it('五语补齐资料管理新增词条并更新删除确认', () => {
    for (const lang of ['zh-CN', 'zh-TW', 'en', 'ja', 'ko']) {
      const m = JSON.parse(read(`packages/i18n/messages/web/${lang}.json`)) as {
        admin: { edu: { learn: { materials: Record<string, string> } } }
      }
      const ns = m.admin.edu.learn.materials
      expect(ns.deleteConfirm, `${lang}:deleteConfirm`).toContain('{title}')
      for (const k of [
        'searchPlaceholder',
        'reset',
        'viewFile',
        'fieldFileSize',
        'fileSizeInvalid',
        'loadFailed',
      ]) {
        expect(ns[k], `${lang}:${k}`).toBeTruthy()
      }
    }
  })
})