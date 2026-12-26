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

const BASE = 'apps/web/app/(main)/admin/edu/exam/grades'

describe('教育后台成绩批阅页接口对齐守护', () => {
  it('用户列改用后端真实返回的 nickname，不再展示无数据的 userName', () => {
    const types = readRepo(`${BASE}/types.ts`)
    const table = readRepo(`${BASE}/GradesTable.tsx`)
    expect(types).toContain('nickname?: string | null')
    expect(types).not.toContain('userName')
    expect(table).toContain('r.nickname ?? r.userId.slice(0, 8)')
    expect(table).not.toContain('r.userName')
  })

  it('批阅弹窗展示学生作答、加载与失败重试，主观题为空时禁用提交', () => {
    const dialog = readRepo(`${BASE}/GradesDialog.tsx`)
    expect(dialog).toContain('studentAnswer')
    expect(dialog).toContain('formatAnswerText(answerMap.get(q.id))')
    expect(dialog).toContain('ErrorState')
    expect(dialog).toContain(`t('detailLoadFailed')`)
    expect(dialog).toContain(`t('loading')`)
    expect(dialog).toContain('subjectiveQs.length === 0')
    expect(dialog).toContain('disabled={cannotSubmit}')
  })

  it('评分前回填已有得分，提交前校验必填与 0 到满分范围', () => {
    const page = readRepo(`${BASE}/page.tsx`)
    const helpers = readRepo(`${BASE}/helpers.ts`)
    expect(helpers).toContain('buildInitialGrades')
    expect(helpers).toContain('typeof existing === \'number\'')
    expect(page).toContain('buildInitialGrades(subjectiveQs, detail.record.answers)')
    expect(page).toContain(`t('scoreRequired', { index: i + 1 })`)
    expect(page).toContain('score < 0 || score > max')
    expect(page).toContain(`t('scoreInvalid', { index: i + 1, max })`)
    expect(page).toContain('gradeMut.mutate(arr)')
  })

  it('列表格式化提交时间，接口失败支持重试且分页不越界并自动回正', () => {
    const page = readRepo(`${BASE}/page.tsx`)
    const table = readRepo(`${BASE}/GradesTable.tsx`)
    expect(table).toContain('formatDateTime(r.submittedAt)')
    expect(table).toContain('onRetry={onRetry}')
    expect(table).not.toContain('errorState=')
    expect(page).toContain('onRetry={() => void refetch()}')
    expect(page).toContain('retry: false')
    expect(page).toContain('Math.min(totalPages, p + 1)')
    expect(page).toContain('if (page > totalPages) setPage(totalPages)')
  })

  it('五语词库补齐学生作答、加载失败与评分校验词条', () => {
    const keys = [
      'studentAnswer',
      'noAnswer',
      'loadFailed',
      'detailLoadFailed',
      'scoreRequired',
      'scoreInvalid',
    ]
    for (const lang of ['zh-CN', 'zh-TW', 'en', 'ja', 'ko']) {
      const messages = JSON.parse(readRepo(`packages/i18n/messages/web/${lang}.json`)) as {
        admin: { edu: { exam: { grades: Record<string, string> } } }
      }
      for (const key of keys) {
        expect(messages.admin.edu.exam.grades[key], `${lang}.${key}`).toBeTruthy()
      }
    }
  })
})