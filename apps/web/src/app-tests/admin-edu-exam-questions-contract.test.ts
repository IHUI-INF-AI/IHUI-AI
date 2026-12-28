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

const dir = 'apps/web/app/(main)/admin/edu/exam/questions'

describe('教育后台题库管理接口对齐守护', () => {
  it('题型选项与后端数据库枚举一致，不再提供不支持的编程题', () => {
    const types = readRepo(`${dir}/types.ts`)
    const helpers = readRepo(`${dir}/helpers.ts`)
    expect(types).not.toContain('programming')
    expect(helpers).not.toContain('programming')
    expect(helpers).toContain("value: 'single_choice'")
    expect(helpers).toContain("value: 'subjective'")
  })

  it('编辑时清空选项、答案、解析会显式提交空值，而不是静默保留旧值', () => {
    const page = readRepo(`${dir}/PageClient.tsx`)
    expect(page).toContain('else if (editing) body.options = null')
    expect(page).toContain('else if (editing) body.answer = null')
    expect(page).toContain('else if (editing) body.analysis = null')
  })

  it('提交前校验分值大于零与排序为非负整数，参数不再静默回退', () => {
    const page = readRepo(`${dir}/PageClient.tsx`)
    expect(page).toContain(`t('scoreInvalid')`)
    expect(page).toContain(`t('sortInvalid')`)
    expect(page).toContain('Number.isInteger(sort)')
    expect(page).not.toContain('Number(form.sortOrder) || 0')
    expect(page).toContain('score: String(Number(form.score))')
  })

  it('题目列表加载失败展示错误态并可重试，不再重复自动重试', () => {
    const page = readRepo(`${dir}/PageClient.tsx`)
    const table = readRepo(`${dir}/QuestionsTable.tsx`)
    expect(page).toContain('retry: false')
    expect(page).toContain('onRetry={() => void refetch()}')
    expect(table).toContain('ErrorState')
    expect(table).toContain(`t('loadFailed')`)
    expect(table).not.toContain('errorState=')
  })

  it('五语词库补齐题库管理加载失败与分值和排序校验词条，并同步五种题型说明', () => {
    for (const lang of ['zh-CN', 'zh-TW', 'en', 'ja', 'ko']) {
      const messages = JSON.parse(readRepo(`packages/i18n/messages/web/${lang}.json`)) as {
        admin: { edu: { exam: { questions: Record<string, string> } } }
      }
      const q = messages.admin.edu.exam.questions
      expect(q.loadFailed, `${lang}.loadFailed`).toBeTruthy()
      expect(q.scoreInvalid, `${lang}.scoreInvalid`).toBeTruthy()
      expect(q.sortInvalid, `${lang}.sortInvalid`).toBeTruthy()
      expect(q.subtitle, `${lang}.subtitle`).not.toMatch(/编程|編程|programming|プログラミング|프로그래밍/i)
    }
  })
})
