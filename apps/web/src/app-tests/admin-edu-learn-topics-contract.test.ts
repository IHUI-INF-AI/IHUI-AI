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
const dir = 'apps/web/app/(main)/admin/edu/learn/topics'

describe('教育后台学习话题管理契约守护', () => {
  it('专题表单不再提交后端不接收的分类与层级 ID 字段', () => {
    const types = read(`${dir}/types.ts`)
    const helpers = read(`${dir}/helpers.ts`)
    const dialog = read(`${dir}/TopicsDialog.tsx`)
    const page = read(`${dir}/page.tsx`)
    for (const src of [types, helpers, dialog, page]) {
      expect(src).not.toContain('cidList')
      expect(src).not.toContain('lidList')
    }
    expect(page).toContain('slug ? { slug } : editing ? { slug: null } : {}')
    expect(dialog).not.toContain('splitIds')
  })

  it('话题列表支持搜索与状态筛选，失败可重试且分页不越界', () => {
    const page = read(`${dir}/page.tsx`)
    const filter = read(`${dir}/TopicsFilter.tsx`)
    const table = read(`${dir}/TopicsTable.tsx`)
    expect(filter).toContain("t('searchPlaceholder')")
    expect(filter).toContain("value=\"all\"")
    expect(page).toContain('useDebouncedSearch(search')
    expect(page).toContain("status !== 'all' ? { status } : {}")
    expect(page).toContain('retry: false')
    expect(page).toContain('onRetry={() => void refetch()}')
    expect(page).toContain('Math.min(totalPages, p + 1)')
    expect(page).toContain('if (page > totalPages) setPage(totalPages)')
    expect(table).toContain('ErrorState')
    expect(table).toContain("t('loadFailed')")
  })

  it('专题提交前校验标题、价格、原价与排序', () => {
    const page = read(`${dir}/page.tsx`)
    expect(page).toContain("t('titleRequired')")
    expect(page).toContain("t('priceInvalid')")
    expect(page).toContain("t('originalPriceInvalid')")
    expect(page).toContain("t('sortInvalid')")
    expect(page).toContain('Number.isInteger(form.sort)')
  })

  it('五语话题词条补齐筛选与校验提示并清理无效字段词条', () => {
    for (const lang of ['zh-CN', 'zh-TW', 'en', 'ja', 'ko']) {
      const m = JSON.parse(read(`packages/i18n/messages/web/${lang}.json`)) as {
        admin: { edu: { learn: { topics: Record<string, string> } } }
      }
      const tt = m.admin.edu.learn.topics
      for (const k of ['searchPlaceholder', 'allStatus', 'priceInvalid', 'originalPriceInvalid', 'sortInvalid', 'loadFailed']) {
        expect(tt[k], `${lang}:${k}`).toBeTruthy()
      }
      for (const k of ['cidListPlaceholder', 'fieldCidList', 'fieldLidList', 'lidListPlaceholder', 'noEndpoint']) {
        expect(tt[k], `${lang}:${k}`).toBeUndefined()
      }
    }
  })
})
