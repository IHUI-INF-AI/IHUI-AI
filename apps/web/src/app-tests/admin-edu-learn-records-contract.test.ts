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
const pagePath = 'apps/web/app/(main)/admin/edu/learn/records/page.tsx'
const dbPath = 'apps/api/src/db/edu-extended-queries.ts'

describe('教育后台学习记录契约守护', () => {
  it('后端列表关联用户昵称并让空发生时间排后', () => {
    const db = read(dbPath)
    expect(db).toContain('export interface OfflineRecordListRow')
    expect(db).toContain('leftJoin(users, eq(users.id, eduOfflineRecords.userId))')
    expect(db).toContain('userName: users.nickname')
    expect(db).toContain('DESC NULLS LAST')
    expect(db).toContain('userName: row.userName ?? null')
  })

  it('前端不再假设学员名称必有、空时间可显示，且错误可立即重试', () => {
    const page = read(pagePath)
    expect(page).toContain('retry: false')
    expect(page).toContain('r.userName ?? (r.userId ? r.userId.slice(0, 8) : \'-\')')
    expect(page).toContain('r.occurredAt ? formatLocalDateTime(r.occurredAt, locale) : \'-\'')
    expect(page).toContain('onRetry={() => void refetch()}')
    expect(page).toContain('userId: string | null')
    expect(page).toContain('userName: string | null')
    expect(page).toContain('occurredAt: string | null')
  })

  it('类型切换回第一页并提供重置按钮', () => {
    const page = read(pagePath)
    expect(page).toContain('onValueChange={changeType}')
    expect(page).toContain('resetFilters')
    expect(page).toContain("t('reset')")
    expect(page).toContain('function changeType(value: string) {')
    expect(page).toContain('if (page > totalPages) setPage(totalPages)')
  })

  it('五语补齐重置词条并把搜索占位说明为按标题搜索', () => {
    const titleWord: Record<string, string> = {
      'zh-CN': '标题',
      'zh-TW': '標題',
      en: 'title',
      ja: 'タイトル',
      ko: '제목',
    }
    for (const lang of ['zh-CN', 'zh-TW', 'en', 'ja', 'ko']) {
      const m = JSON.parse(read(`packages/i18n/messages/web/${lang}.json`)) as {
        admin: { edu: { learn: { records: Record<string, string> } } }
      }
      const ns = m.admin.edu.learn.records
      expect(ns.reset, `${lang}:reset`).toBeTruthy()
      expect(ns.searchPlaceholder, `${lang}:searchPlaceholder`).toContain(titleWord[lang])
    }
  })
})