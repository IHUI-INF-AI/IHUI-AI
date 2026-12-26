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
const dir = 'apps/web/app/(main)/admin/edu/learn/maps'

describe('教育后台学习地图契约守护', () => {
  it('列表支持标题搜索、发布状态筛选、错误重试和分页回正', () => {
    const page = read(`${dir}/page.tsx`)
    expect(page).toContain('useDebouncedSearch(search')
    expect(page).toContain('search: debounced')
    expect(page).toContain("isPublished: published === '' ? undefined : published")
    expect(page).toContain('retry: false')
    expect(page).toContain('onRetry={() => void refetch()}')
    expect(page).toContain('Math.min(totalPages, p + 1)')
    expect(page).toContain('if (page > totalPages) setPage(totalPages)')
    expect(page).toContain('resetFilters')
    expect(page).toContain("deleteConfirm', { title: m.title }")
    expect(page).toContain("t('sortInvalid')")
  })

  it('筛选补齐搜索框、状态下拉与重置按钮', () => {
    const filter = read(`${dir}/MapsFilter.tsx`)
    expect(filter).toContain('SearchInput')
    expect(filter).toContain("t('allStatus')")
    expect(filter).toContain('onPublishedChange')
    expect(filter).toContain("t('reset')")
  })

  it('表格补全无障碍标签，弹窗限长并校验排序为整数输入', () => {
    const table = read(`${dir}/MapsTable.tsx`)
    const dialog = read(`${dir}/MapsDialog.tsx`)
    expect(table).toContain('aria-label=')
    expect(table).toContain('ErrorState')
    expect(table).toContain("t('loadFailed')")
    expect(table).not.toContain('noEndpoint')
    expect(dialog).toContain('maxLength={200}')
    expect(dialog).toContain('maxLength={500}')
    expect(dialog).toContain('step={1}')
  })

  it('五语补齐学习地图新增词条并更新删除确认', () => {
    for (const lang of ['zh-CN', 'zh-TW', 'en', 'ja', 'ko']) {
      const m = JSON.parse(read(`packages/i18n/messages/web/${lang}.json`)) as {
        admin: { edu: { learn: { maps: Record<string, string> } } }
      }
      const ns = m.admin.edu.learn.maps
      expect(ns.deleteConfirm, `${lang}:deleteConfirm`).toContain('{title}')
      for (const k of ['searchPlaceholder', 'allStatus', 'reset', 'sortInvalid']) {
        expect(ns[k], `${lang}:${k}`).toBeTruthy()
      }
    }
  })
})