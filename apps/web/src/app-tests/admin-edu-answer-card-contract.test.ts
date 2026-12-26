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

const pageRel = 'apps/web/app/(main)/admin/edu/answer/card/PageClient.tsx'

describe('教育后台答题卡页面接口对齐守护', () => {
  it('答题卡使用管理员全站答题记录接口，不再调用只查当前登录用户的我的记录接口', () => {
    const page = readRepo(pageRel)
    expect(page).not.toContain('getMyRecords')
    expect(page).toContain('/api/admin/exam/records')
    expect(page).toContain('buildQs')
    expect(page).toContain('pageSize: PAGE_SIZE')
  })

  it('统计使用后端返回的全量汇总，不再拿当前页记录冒充全量统计', () => {
    const page = readRepo(pageRel)
    expect(page).toContain('const stats = data?.stats ?? { submitted: 0, graded: 0, passed: 0 }')
    expect(page).not.toContain("records.filter((r: AnswerRecord) => r.status !== 'pending')")
    expect(page).not.toContain("records.filter((r) => r.status === 'graded')")
    expect(page).not.toContain('records.filter((r) => r.isPassed)')
  })

  it('展示用户昵称与试卷标题，开始和提交时间统一格式化', () => {
    const page = readRepo(pageRel)
    expect(page).toContain('nickname?: string | null')
    expect(page).toContain('paperTitle?: string | null')
    expect(page).toContain('r.nickname ??')
    expect(page).toContain('r.paperTitle ??')
    expect(page).toContain('formatDateTime(r.startedAt)')
    expect(page).toContain('formatDateTime(r.submittedAt)')
  })

  it('加载失败展示错误态可重试并关闭自动重试，分页不越界且自动回正', () => {
    const page = readRepo(pageRel)
    expect(page).toContain('ErrorState')
    expect(page).toContain(`t('loadFailed')`)
    expect(page).toContain('onRetry={() => void refetch()}')
    expect(page).not.toContain('errorState=')
    expect(page).toContain('retry: false')
    expect(page).toContain('Math.min(totalPages, p + 1)')
    expect(page).toContain('if (page > totalPages) setPage(totalPages)')
  })

  it('后端全站答题记录接口返回全量统计汇总，五语词库补齐答题卡词条', () => {
    const queries = readRepo('apps/api/src/db/exam-queries.ts')
    const route = readRepo('apps/api/src/routes/exam.ts')
    expect(queries).toContain("COUNT(*) FILTER (WHERE ${examRecords.status} <> 'pending')")
    expect(queries).toContain("COUNT(*) FILTER (WHERE ${examRecords.status} = 'graded')")
    expect(queries).toContain('stats: {')
    expect(route).toContain('const { list, total, stats } = await findAdminExamRecordsRich')
    expect(route).toContain('stats,')
    for (const lang of ['zh-CN', 'zh-TW', 'en', 'ja', 'ko']) {
      const messages = JSON.parse(readRepo(`packages/i18n/messages/web/${lang}.json`)) as {
        admin: { edu: { answer: { card: Record<string, string> } } }
      }
      const c = messages.admin.edu.answer.card
      expect(c.colUser, `${lang}.colUser`).toBeTruthy()
      expect(c.colPaper, `${lang}.colPaper`).toBeTruthy()
      expect(c.loadFailed, `${lang}.loadFailed`).toBeTruthy()
    }
  })
})
