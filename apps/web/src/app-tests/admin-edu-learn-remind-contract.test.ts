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
const dir = 'apps/web/app/(main)/admin/edu/learn/remind'

describe('教育后台学习提醒契约守护', () => {
  it('列表支持标题搜索防抖、错误重试和分页回正', () => {
    const page = read(`${dir}/page.tsx`)
    expect(page).toContain('useDebouncedSearch(search')
    expect(page).toContain('search: debounced')
    expect(page).toContain('retry: false')
    expect(page).toContain('onRetry={() => void refetch()}')
    expect(page).toContain('Math.min(totalPages, p + 1)')
    expect(page).toContain('if (page > totalPages) setPage(totalPages)')
    expect(page).toContain('resetFilters')
    expect(page).toContain("deleteConfirm', { title: r.title }")
  })

  it('表格展示接收会员，错误可重试并补全无障碍标签', () => {
    const table = read(`${dir}/LearnRemindTable.tsx`)
    expect(table).toContain("t('colUser')")
    expect(table).toContain('r.userName ?? r.userId')
    expect(table).toContain('ErrorState')
    expect(table).toContain("t('loadFailed')")
    expect(table).toContain('aria-label=')
  })

  it('筛选补搜索与重置，弹窗限长并按编辑态提示提醒时间', () => {
    const filter = read(`${dir}/LearnRemindFilter.tsx`)
    const dialog = read(`${dir}/LearnRemindDialog.tsx`)
    expect(filter).toContain('SearchInput')
    expect(filter).toContain("t('reset')")
    expect(dialog).toContain('maxLength={200}')
    expect(dialog).toContain('maxLength={5000}')
    expect(dialog).toContain("editing ? t('remindAtHintEdit') : t('remindAtHint')")
  })

  it('五语补齐提醒管理新增词条并更新删除确认', () => {
    for (const lang of ['zh-CN', 'zh-TW', 'en', 'ja', 'ko']) {
      const m = JSON.parse(read(`packages/i18n/messages/web/${lang}.json`)) as {
        admin: { edu: { learn: { remind: Record<string, string> } } }
      }
      const ns = m.admin.edu.learn.remind
      expect(ns.deleteConfirm, `${lang}:deleteConfirm`).toContain('{title}')
      for (const k of [
        'searchPlaceholder',
        'reset',
        'colUser',
        'loadFailed',
        'remindAtHintEdit',
      ]) {
        expect(ns[k], `${lang}:${k}`).toBeTruthy()
      }
    }
  })
})