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

const BASE = 'apps/web/app/(main)/admin/edu/exam'

describe('教育后台考试主页接口对齐守护', () => {
  it('移除不落库的题目 ID 伪字段，不再提交或回填 questionIdList', () => {
    const page = readRepo(`${BASE}/page.tsx`)
    const dialogFields = readRepo(`${BASE}/ExamDialogFields.tsx`)
    const types = readRepo(`${BASE}/types.ts`)
    expect(page).not.toContain('questionIdList')
    expect(dialogFields).not.toContain('questionIdList')
    expect(types).not.toContain('questionIdList')
    expect(dialogFields).toContain(`fieldCidList`)
  })

  it('统计卡片基于全量试卷计算，不再把当前页数量标成已发布与随机组卷', () => {
    const page = readRepo(`${BASE}/page.tsx`)
    expect(page).toContain('fetchAllAdminExamPapers<Paper>()')
    expect(page).toContain('allPapers.filter((p) => p.isPublished).length')
    expect(page).toContain('allPapers.filter((p) => p.isRandom).length')
    expect(page).toContain('allPapers.length')
    expect(page).not.toContain('currentPage')
    expect(page).not.toContain('papers.filter((p) => p.isPublished)')
  })

  it('考试时长校验 1-600 整数，不再静默回退默认值', () => {
    const page = readRepo(`${BASE}/page.tsx`)
    expect(page).toContain('duration < 1 || duration > 600')
    expect(page).toContain(`t('durationInvalid')`)
    expect(page).not.toContain('Number(form.duration) || 60')
  })

  it('列表接口失败展示错误态重试，分页不越界并自动回正', () => {
    const page = readRepo(`${BASE}/page.tsx`)
    const table = readRepo(`${BASE}/ExamTable.tsx`)
    expect(table).toContain('ErrorState')
    expect(table).toContain('onRetry={onRetry}')
    expect(table).not.toContain('errorState=')
    expect(page).toContain('onRetry={() => void refetch()}')
    expect(page).toContain('retry: false')
    expect(page).toContain('Math.min(totalPages, p + 1)')
    expect(page).toContain('if (page > totalPages) setPage(totalPages)')
  })

  it('五语词库补齐试卷加载失败与时长校验提示', () => {
    for (const lang of ['zh-CN', 'zh-TW', 'en', 'ja', 'ko']) {
      const messages = JSON.parse(readRepo(`packages/i18n/messages/web/${lang}.json`)) as {
        admin: { edu: { exam: { index: Record<string, string> } } }
      }
      expect(messages.admin.edu.exam.index.loadFailed, `${lang}.loadFailed`).toBeTruthy()
      expect(messages.admin.edu.exam.index.durationInvalid, `${lang}.durationInvalid`).toBeTruthy()
    }
  })
})