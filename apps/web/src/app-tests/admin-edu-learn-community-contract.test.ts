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
const dir = 'apps/web/app/(main)/admin/edu/learn/community'

describe('教育后台学习社区契约守护', () => {
  it('列表支持状态与课程筛选、错误重试和分页回正', () => {
    const page = read(`${dir}/page.tsx`)
    expect(page).toContain("status: status === 'all' ? '' : status")
    expect(page).toContain("lessonId: lessonId === 'all' ? '' : lessonId")
    expect(page).toContain('retry: false')
    expect(page).toContain('onRetry={() => void refetch()}')
    expect(page).toContain('Math.min(totalPages, p + 1)')
    expect(page).toContain('if (page > totalPages) setPage(totalPages)')
    expect(page).toContain('resetFilters')
    expect(page).toContain('fetchAllLearnLessons')
  })

  it('话题表单可编辑关联课程与置顶，标题限长', () => {
    const dialog = read(`${dir}/CommunityDialog.tsx`)
    expect(dialog).toContain('maxLength={200}')
    expect(dialog).toContain("value={form.lessonId || 'none'}")
    expect(dialog).toContain("t('noLesson')")
    expect(dialog).toContain('checked={form.isPinned}')
    expect(dialog).toContain("onCheckedChange={(checked) => setForm({ ...form, isPinned: checked === true })}")
  })

  it('筛选提供状态与课程下拉，表格错误可重试并补全无障碍标签', () => {
    const filter = read(`${dir}/CommunityFilter.tsx`)
    const table = read(`${dir}/CommunityTable.tsx`)
    expect(filter).toContain("t('allStatus')")
    expect(filter).toContain("t('allLessons')")
    expect(filter).toContain('onReset')
    expect(table).toContain('ErrorState')
    expect(table).toContain("t('loadFailed')")
    expect(table).toContain('aria-label=')
  })

  it('全量课程下拉复用 lib/edu 单一实现，五语词条齐全', () => {
    const edu = read('apps/web/src/lib/edu.ts')
    const homework = read('apps/web/app/(main)/admin/edu/learn/homework/page.tsx')
    expect(edu).toContain('export async function fetchAllLearnLessons')
    expect(homework).toContain('fetchAllLearnLessons<LessonOption>()')
    expect(homework).not.toContain('for (let p = 1; p <= 50; p++)')
    for (const lang of ['zh-CN', 'zh-TW', 'en', 'ja', 'ko']) {
      const m = JSON.parse(read(`packages/i18n/messages/web/${lang}.json`)) as {
        admin: { edu: { learn: { community: Record<string, string> } } }
      }
      const ns = m.admin.edu.learn.community
      expect(ns.deleteConfirm, `${lang}:deleteConfirm`).toContain('{title}')
      for (const k of [
        'fieldLesson',
        'selectLesson',
        'noLesson',
        'noLessons',
        'allStatus',
        'allLessons',
        'reset',
        'loadFailed',
      ]) {
        expect(ns[k], `${lang}:${k}`).toBeTruthy()
      }
    }
  })
})

describe('教育后台学习社区筛选后端契约', () => {
  it('列表查询 schema 接受课程筛选并传给查询函数', () => {
    const learn = read('apps/api/src/routes/learn.ts')
    const schemaBody = learn.match(/const communityListQuerySchema = z\.object\(\{([\s\S]*?)\n  \}\)/)?.[1] ?? ''
    expect(schemaBody).toContain('lessonId')
    expect(learn).toContain('findAllCommunityPosts(parsed.data)')
    const queries = read('apps/api/src/db/learn-extended-queries.ts')
    expect(queries).toContain('eq(learnCommunityPost.lessonId, lessonId)')
  })
})
