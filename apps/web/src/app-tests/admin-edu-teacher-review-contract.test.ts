import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'

const here = path.dirname(fileURLToPath(import.meta.url))
const repo = path.resolve(here, '../../../..')
const read = (rel: string) => fs.readFileSync(path.join(repo, rel), 'utf8')

describe('教育后台讲师审核页可用性守护', () => {
  it('待审核列表接入防抖搜索，翻页由搜索条件变化归位', () => {
    const page = read('apps/web/app/(main)/admin/edu/teacher/review/page.tsx')
    const api = read('apps/api/src/routes/admin-extended/edu-routes.ts')
    expect(api).toContain('if (query.search)')
    expect(page).toContain('useDebouncedSearch(search, () => setPage(1))')
    expect(page).toContain("status: 0")
    expect(page).toContain('search: debounced || undefined')
    expect(page).toContain('SearchInput')
    expect(page).toContain("t('searchPlaceholder')")
  })

  it('拒绝申请需二次确认、ID 编码、时间本地化、失败可重试', () => {
    const page = read('apps/web/app/(main)/admin/edu/teacher/review/page.tsx')
    expect(page).toContain('confirmDialog')
    expect(page).toContain("t('rejectConfirm', { name: a.nickname })")
    expect(page).toContain('encodeURIComponent(id)')
    expect(page).toContain('formatDateOnly(a.createdAt)')
    expect(page).toContain("retryLabel={t('retry')}")
    expect(page).toContain('retry: false')
  })

  it('五语补齐搜索、拒绝确认与重试词条，清理废弃端点文案并修正日语病句', () => {
    for (const lang of ['zh-CN', 'zh-TW', 'en', 'ja', 'ko']) {
      const m = JSON.parse(read(`packages/i18n/messages/web/${lang}.json`)) as {
        admin: { edu: { teacher: { review: Record<string, string> } } }
      }
      const ns = m.admin.edu.teacher.review
      for (const k of ['searchPlaceholder', 'rejectConfirm', 'retry', 'noApplicants']) {
        expect(ns[k], `${lang}:${k}`).toBeTruthy()
      }
      expect(ns.rejectConfirm, lang).toContain('{name}')
      expect(ns.endpointNotConfigured, lang).toBeUndefined()
      if (lang === 'ja') {
        expect(ns.reject).toBe('拒否')
        expect(ns.noApplicants).toBe('審査待ちの申請はありません')
      }
    }
  })
})