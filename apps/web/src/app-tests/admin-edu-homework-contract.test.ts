// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'

const here = path.dirname(fileURLToPath(import.meta.url))
const repo = path.resolve(here, '../../../..')

function readRepo(rel: string): string {
  return fs.readFileSync(path.join(repo, rel), 'utf8')
}

describe('教育后台作业管理接口对齐守护', () => {
  it('作业弹窗包含课程选择，并携带真实 lessonId 创建/编辑', () => {
    const dialog = readRepo('apps/web/app/(main)/admin/edu/learn/homework/HomeworkDialog.tsx')
    const page = readRepo('apps/web/app/(main)/admin/edu/learn/homework/page.tsx')
    expect(dialog).toContain("form.lessonId")
    expect(dialog).toContain("t('fieldLesson')")
    expect(page).toContain('lessons={lessons}')
    expect(page).toContain('fetchAllLearnLessons<LessonOption>()')
    expect(readRepo('apps/web/src/lib/edu.ts')).toContain('/api/admin/learn/lessons')
    expect(page).toContain('lessonRequired')
  })

  it('编辑回填保留所属课程，并把本地时间控件值转为 ISO 时间', () => {
    const helpers = readRepo('apps/web/app/(main)/admin/edu/learn/homework/helpers.ts')
    expect(helpers).toContain('lessonId: h.lessonId')
    expect(helpers).toContain('formatDateTimeLocalInput(h.dueDate)')
    expect(helpers).toContain('date.toISOString()')
  })

  it('后端列表补齐课程标题与提交数，更新支持换课与清空截止时间', () => {
    const api = readRepo('apps/api/src/routes/learn.ts')
    const queries = readRepo('apps/api/src/db/learn-extended-queries.ts')
    expect(api).toContain('lessonTitle: lessonTitleMap.get(h.lessonId) ?? null')
    expect(api).toContain('submitCount: submitCountMap.get(h.lessonId) ?? 0')
    expect(api).toContain('learnHomeworkRecord')
    expect(api).toContain('updateHomeworkSchema.extend({ lessonId: z.uuid().optional() })')
    expect(api).toContain('parsed.data.dueDate === null')
    expect(queries).toContain('data.lessonId !== undefined ? { lessonId: data.lessonId }')
  })

  it('作业表格展示已格式化截止时间，接口失败走错误重试而非伪装空态', () => {
    const table = readRepo('apps/web/app/(main)/admin/edu/learn/homework/HomeworkTable.tsx')
    const page = readRepo('apps/web/app/(main)/admin/edu/learn/homework/page.tsx')
    expect(table).toContain('formatDateTime(h.dueDate)')
    expect(table).toContain('ErrorState')
    expect(table).toContain('onRetry={onRetry}')
    expect(table).not.toContain('h.dueDate ??')
    expect(page).toContain('onRetry={() => void refetch()}')
    expect(page).toContain('Math.min(totalPages, p + 1)')
  })

  it('五语词库补齐所属课程与加载失败提示', () => {
    for (const lang of ['zh-CN', 'zh-TW', 'en', 'ja', 'ko']) {
      const messages = JSON.parse(
        readRepo(`packages/i18n/messages/web/${lang}.json`),
      ) as { admin: { edu: { learn: { homework: Record<string, string> } } } }
      const ns = messages.admin.edu.learn.homework
      for (const key of ['fieldLesson', 'lessonRequired', 'selectLesson', 'noLessons', 'loadFailed']) {
        expect(ns[key], `${lang}.${key}`).toBeTruthy()
      }
    }
  })
})
