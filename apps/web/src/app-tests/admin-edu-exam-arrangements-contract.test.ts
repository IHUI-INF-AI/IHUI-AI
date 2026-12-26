// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
import fs from 'node:fs'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'

const here = path.dirname(fileURLToPath(import.meta.url))
const repo = path.resolve(here, '../../../..')

function readRepo(rel: string): string {
  return fs.readFileSync(path.join(repo, rel), 'utf8')
}

const BASE = 'apps/web/app/(main)/admin/edu/exam/arrangements'

describe('教育后台考试安排接口对齐守护', () => {
  it('表单提交真实后端字段：名称、ISO 时间、地点与时长，不再发送 room 或原始表单', () => {
    const page = readRepo(`${BASE}/page.tsx`)
    const dialog = readRepo(`${BASE}/ArrangementsDialog.tsx`)
    const types = readRepo(`${BASE}/types.ts`)
    expect(types).toContain('location: string | null')
    expect(types).not.toContain('room:')
    expect(page).not.toContain('{ ...form }')
    expect(page).toContain('title: form.title.trim()')
    expect(page).toContain('startTime,')
    expect(page).toContain('endTime,')
    expect(page).toContain('location: form.location.trim() || null')
    expect(page).toContain('duration,')
    expect(page).toContain('toIsoDateOrNull(form.startTime)')
    expect(page).toContain("t('timeRangeInvalid')")
    expect(page).toContain("t('durationInvalid')")
    expect(dialog).toContain('fieldTitle')
    expect(dialog).toContain('value={form.location}')
    expect(dialog).toContain('value={form.duration}')
  })

  it('编辑回填将 ISO 时间转为本地输入值并保留不在列表中的当前试卷', () => {
    const helpers = readRepo(`${BASE}/helpers.ts`)
    expect(helpers).toContain('formatDateTimeLocalInput(a.startTime)')
    expect(helpers).toContain('formatDateTimeLocalInput(a.endTime)')
    expect(helpers).toContain('location: a.location ??')
    const dialog = readRepo(`${BASE}/ArrangementsDialog.tsx`)
    expect(dialog).toContain('editing?.paperId')
    expect(dialog).toContain('editing.paperTitle')
  })

  it('后端列表补齐试卷标题，更新支持换卷并校验时间顺序与试卷存在', () => {
    const api = readRepo('apps/api/src/routes/edu-extended.ts')
    const schemaBlock = api.slice(
      api.indexOf('const updateArrangementBodySchema'),
      api.indexOf('const templatesListQuerySchema'),
    )
    expect(schemaBlock).toContain('paperId: z.uuid')
    expect(api).toContain('paperTitle: paperTitle ?? null')
    expect(api).toContain('leftJoin(examPapers, eq(eduExamArrangements.paperId, examPapers.id))')
    expect(api).toContain('const nextStart = patch.startTime ?? existing.startTime')
    expect(api).toContain('const nextEnd = patch.endTime ?? existing.endTime')
    expect(api).toContain('if (!paper) return reply.status(404).send(error(404, \'试卷不存在\'))')
    expect(api).toContain('patch.paperId = parsed.data.paperId')
  })

  it('表格格式化时间、展示地点与状态词条，接口异常展示错误重试且分页不越界', () => {
    const table = readRepo(`${BASE}/ArrangementsTable.tsx`)
    const page = readRepo(`${BASE}/page.tsx`)
    expect(table).toContain('formatDateTime(a.startTime)')
    expect(table).toContain('formatDateTime(a.endTime)')
    expect(table).toContain('a.location ||')
    expect(table).toContain('STATUS_MAP[a.status]')
    expect(table).toContain('ErrorState')
    expect(table).toContain('onRetry={onRetry}')
    expect(table).not.toContain('errorState=')
    expect(page).toContain('onRetry={() => void refetch()}')
    expect(page).toContain('Math.min(totalPages, p + 1)')
    expect(page).toContain('if (page > totalPages) setPage(totalPages)')
  })

  it('五语词库补齐考试安排新增校验与加载失败词条', () => {
    const keys = [
      'fieldTitle',
      'titlePlaceholder',
      'fieldDuration',
      'colDuration',
      'titleRequired',
      'timeRequired',
      'timeRangeInvalid',
      'durationInvalid',
      'loadFailed',
    ]
    for (const lang of ['zh-CN', 'zh-TW', 'en', 'ja', 'ko']) {
      const messages = JSON.parse(readRepo(`packages/i18n/messages/web/${lang}.json`)) as {
        admin: { edu: { exam: { arrangements: Record<string, string> } } }
      }
      for (const key of keys) {
        expect(messages.admin.edu.exam.arrangements[key], `${lang}.${key}`).toBeTruthy()
      }
    }
  })
})